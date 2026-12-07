import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Vector2, Vector3, Vector4 } from 'three';
import { chipFragment, chipVertex, dustFragment, dustVertex } from './planetDebrisShaders';

const composition = {
  saturn: { seed: 9743, dust: 9300, chips: 340, size: .051, colour: '#dec49c' },
  neptune: { seed: 4921, dust: 4200, chips: 135, size: .045, colour: '#73a5d0' },
  mars: { seed: 8219, dust: 2600, chips: 370, size: .078, colour: '#c17b56' },
};

const turn = 2 * Math.PI;
// Raised faces on an uneven five-sided rim catch the light as a shard tumbles.
const shardPoints = [
  [-.55,-.22,.02], [-.08,-.43,-.04], [.70,-.14,.04], [.42,.30,.10], [-.32,.40,.06],
  [.10,.03,.36], [-.12,-.04,-.34],
];
const shardFaces = [0,1,2,3,4].flatMap((i) => [[i,(i+1)%5,5],[(i+1)%5,i,6]]);
const faceGeometry = shardFaces.flatMap((face) => {
  const [a,b,c] = face.map((index) => new Vector3(...shardPoints[index]));
  const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
  return [a,b,c].map((corner) => ({ corner, normal }));
});

function makeDebris(id, solid) {
  const profile = composition[id];
  const count = solid ? profile.chips : profile.dust;
  const stride = solid ? faceGeometry.length : 1;
  const vertices = count * stride;
  const position = new Float32Array(vertices * 3);
  const materialUV = new Float32Array(vertices * 2);
  const grain = new Float32Array(vertices * 4);
  const corner = solid ? new Float32Array(vertices * 3) : null;
  const facet = solid ? new Float32Array(vertices * 3) : null;

  let seed = profile.seed + (solid ? 1 : 0);
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  // Fissures and storm cells release groups of grains together. Distribute some
  // around common sources so the fully dispersed planet retains knots of dense dust.
  const pockets = Array.from({ length: 32 }, () => ({
    angle: random(), latitude: Math.asin(random() * 2 - 1),
    spread: .045 + .11 * random(), speed: random(), mass: random(),
  }));
  const source = new Vector3();
  for (let i = 0; i < count; i++) {
    let longitude = random();
    const ring = id === 'saturn' && random() < (solid ? .55 : .41);
    const pocket = !ring && !solid && random() < .44 ? pockets[Math.floor(random() * pockets.length)] : null;
    if (pocket) {
      longitude = (pocket.angle + (random() + random() - 1) * pocket.spread /
        (turn * Math.max(.16, Math.cos(pocket.latitude))) + 1) % 1;
    }
    const angle = longitude * turn;
    let u = longitude, v = .5;
    if (ring) {
      // Sample the same annulus, optical-depth texture and axial tilt as the visible rings.
      const orbit = random() < .73 ? 1.20 + .70 * random() : 1.944 + .186 * random();
      source.set(Math.cos(angle) * orbit, (random() - .5) * .005, Math.sin(angle) * orbit);
      u = (orbit - 1.2) / .93;
    } else {
      const height = pocket ? Math.sin(pocket.latitude + (random() + random() - 1) * pocket.spread) : random() * 2 - 1;
      const latitudeRadius = Math.sqrt(1 - height * height);
      source.set(-Math.cos(angle) * latitudeRadius, height, Math.sin(angle) * latitudeRadius);
      v = .5 + Math.asin(height) / Math.PI;
    }
    const size = profile.size * (.22 + 1.05 * random() ** 2) * (ring ? .69 : 1);
    const width = .40 + .60 * random();
    const thickness = ring ? .35 : .55 + .45 * random();
    const seeds = [random(), random(), random(), Number(ring)];
    if (pocket) {
      seeds[0] = .82 * pocket.speed + .18 * seeds[0];
      seeds[1] = .85 * pocket.mass + .15 * seeds[1];
    }
    for (let part = 0; part < stride; part++) {
      const index = i * stride + part;
      source.toArray(position, index * 3);
      materialUV.set([u,v], index * 2);
      grain.set(seeds, index * 4);
      if (solid) {
        const face = faceGeometry[part];
        corner.set([face.corner.x * size, face.corner.y * size * width, face.corner.z * size * thickness], index * 3);
        facet.set([face.normal.x, face.normal.y / width, face.normal.z / thickness], index * 3);
      }
    }
  }
  return { position, materialUV, grain, corner, facet };
}

function makeUniforms(id) {
  return {
    phase: { value: 0 }, age: { value: 0 }, longitude: { value: 0 }, flattening: { value: 1 },
    pixelRatio: { value: 1 }, viewport: { value: new Vector2(1,1) },
    pointer: { value: new Vector2() }, pointerStrength: { value: 0 },
    strokes: { value: Array.from({ length: 5 }, () => new Vector4()) },
    strokeStrength: { value: new Float32Array(5) },
    fallbackColour: { value: new Color(composition[id].colour) },
    albedo: { value: null }, ringMap: { value: null },
    hasAlbedo: { value: false }, hasRingMap: { value: false },
  };
}

function updateBrush(brush, pointer, uniforms, dt) {
  const energy = uniforms.strokeStrength.value;
  const decay = Math.exp(-dt * 3.2);
  for (let i = 0; i < energy.length; i++) energy[i] *= decay;
  const active = Boolean(pointer?.active);
  const strength = uniforms.pointerStrength;
  strength.value += (Number(active) - strength.value) * (1 - Math.exp(-dt * 9));
  if (!active) {
    brush.down = false;
    return;
  }
  uniforms.pointer.value.set(pointer.x, pointer.y);
  if (!brush.down) {
    brush.down = true;
    brush.x = pointer.x;
    brush.y = pointer.y;
    brush.interval = 0;
    return;
  }

  brush.interval += dt;
  if (brush.interval < .065) return;
  const dx = (pointer.x - brush.x) * uniforms.viewport.value.x / 2;
  const dy = (pointer.y - brush.y) * uniforms.viewport.value.y / 2;
  const distance = Math.hypot(dx,dy);
  // Hold recent impulses briefly after the pointer leaves. No screen-space sprite
  // is ever drawn here: only a grain projected near an impulse can pick up velocity.
  if (distance > 1.5) {
    const gain = Math.min(2.5, 75 / distance);
    uniforms.strokes.value[brush.index].set((brush.x + pointer.x) / 2, (brush.y + pointer.y) / 2, dx * gain, dy * gain);
    energy[brush.index] = 1;
    brush.index = (brush.index + 1) % energy.length;
  }
  brush.x = pointer.x;
  brush.y = pointer.y;
  brush.interval = 0;
}

function DebrisGeometry({ data }) {
  return (
    <bufferGeometry>
      <bufferAttribute attach="attributes-position" args={[data.position, 3]} />
      <bufferAttribute attach="attributes-grain" args={[data.grain, 4]} />
      <bufferAttribute attach="attributes-materialUV" args={[data.materialUV, 2]} />
      {data.corner && <bufferAttribute attach="attributes-corner" args={[data.corner, 3]} />}
      {data.facet && <bufferAttribute attach="attributes-facet" args={[data.facet, 3]} />}
    </bufferGeometry>
  );
}

export default function PlanetBurst({ world, radius, burstRef, activeRef, pointerRef, sourceRef }) {
  const group = useRef(null);
  const dustMaterial = useRef(null);
  const chipMaterial = useRef(null);
  const brush = useRef({ age: 0, down: false, interval: 0, index: 0 });
  const dust = useMemo(() => makeDebris(world.id, false), [world.id]);
  const chips = useMemo(() => makeDebris(world.id, true), [world.id]);
  const uniforms = useMemo(() => makeUniforms(world.id), [world.id]);

  useFrame(({ gl, size }, delta) => {
    if (!group.current || !dustMaterial.current || !chipMaterial.current) return;
    const phase = burstRef.current;
    const visible = activeRef.current && phase > 0 && phase < 1;
    const state = brush.current;
    const u = dustMaterial.current.uniforms;
    if (!visible) {
      if (group.current.visible) {
        state.age = 0;
        state.down = false;
        u.pointerStrength.value = 0;
        u.strokeStrength.value.fill(0);
      }
      group.current.visible = false;
      return;
    }
    group.current.visible = true;
    const dt = Math.min(delta, .1);
    state.age += dt;
    u.phase.value = phase;
    u.age.value = state.age;
    u.pixelRatio.value = gl.getPixelRatio();
    u.viewport.value.set(Math.max(size.width, 1), Math.max(size.height, 1));
    updateBrush(state, pointerRef?.current, u, dt);
    const source = sourceRef?.current;
    if (source) {
      // Borrow the exact maps already decoded by this globe, including its fallback
      // state. Their lifetime belongs to the surface even while it is hidden.
      group.current.quaternion.copy(source.parent.quaternion);
      u.longitude.value = source.rotation.y;
      u.flattening.value = source.scale.y;
      const surface = source.material.uniforms;
      u.albedo.value = surface.albedo.value;
      u.hasAlbedo.value = surface.hasAlbedo.value;
      u.ringMap.value = surface.ringMap.value;
      u.hasRingMap.value = surface.hasRingMap.value;
    }
    // R3F gives each ShaderMaterial its own uniforms map. Both draw calls must see
    // the exact same brush and trajectory or chips slide through the dust as it moves.
    const chip = chipMaterial.current.uniforms;
    for (const name in u) chip[name].value = u[name].value;
  });

  return (
    <group ref={group} visible={false} scale={radius}>
      <mesh frustumCulled={false} renderOrder={2}>
        <DebrisGeometry data={chips} />
        <shaderMaterial ref={chipMaterial} uniforms={uniforms} vertexShader={chipVertex} fragmentShader={chipFragment}
          transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <points frustumCulled={false} renderOrder={3}>
        <DebrisGeometry data={dust} />
        <shaderMaterial ref={dustMaterial} uniforms={uniforms} vertexShader={dustVertex} fragmentShader={dustFragment}
          transparent depthWrite={false} toneMapped={false} />
      </points>
    </group>
  );
}

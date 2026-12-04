import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping,
  RGBAFormat, TextureLoader, Vector2, Vector3,
} from 'three';

const radii = [8, 7.2, 8.6, 6.5, 7.8];
const textures = new Map();
const size = 384;
const tau = Math.PI * 2;
const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

// Sample coherent noise on a sphere so the texture closes at both poles and the longitude seam.
const lattice = new Float32Array(32 ** 3);
let seed = 74125;
for (let i = 0; i < lattice.length; i++) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  lattice[i] = seed / 4294967296;
}
function corner(x, y, z) { return lattice[(x & 31) + ((y & 31) << 5) + ((z & 31) << 10)]; }
function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const u = smooth(x - i), v = smooth(y - j), w = smooth(z - k);
  const a = mix(corner(i, j, k), corner(i + 1, j, k), u);
  const b = mix(corner(i, j + 1, k), corner(i + 1, j + 1, k), u);
  const c = mix(corner(i, j, k + 1), corner(i + 1, j, k + 1), u);
  const d = mix(corner(i, j + 1, k + 1), corner(i + 1, j + 1, k + 1), u);
  return mix(mix(a, b, v), mix(c, d, v), w);
}

const craters = Array.from({ length: 63 }, (_, i) => {
  const y = 2 * (i + .5) / 63 - 1;
  const angle = 2.399963 * i + lattice[i] * .45;
  const r = Math.sqrt(1 - y * y);
  const width = .045 + .105 * lattice[i + 63];
  return [Math.cos(angle) * r, y, Math.sin(angle) * r, 1 / (width * width)];
});

function sampleSurface(kind, x, y, z) {
  const land = noise(x * 3 + kind, y * 3, z * 3);
  const detail = noise(x * 14 + land, y * 14, z * 14) - .5;
  const grain = noise(x * 78, y * 78, z * 78) - .5;
  if (kind === 1) {
    const continent = smooth(clamp((land + detail * .32 - .55) * 12));
    const cloud = smooth(clamp((noise(x * 9 + y * 6 + land, y * 14, z * 9) + .19 * detail - .60) * 4.4));
    return [
      mix(11 + 68 * continent + 13 * detail, 195, cloud * .71),
      mix(46 + 93 * continent + 35 * land, 223, cloud * .73),
      mix(66 + 59 * land + 17 * continent, 220, cloud * .69),
    ];
  }
  if (kind === 2) {
    const strata = Math.sin(31 * y + 9 * land + 4 * detail);
    const relief = 48 * land + 27 * detail + 15 * grain + 11 * strata;
    return [141 + relief, 58 + .75 * relief, 46 + .53 * relief];
  }
  if (kind === 4) {
    let relief = 0;
    for (const [cx, cy, cz, inverseWidth] of craters) {
      const distance = 2 * (1 - (x * cx + y * cy + z * cz)) * inverseWidth;
      if (distance < 1.38) {
        relief -= 25 * (1 - smooth(clamp(distance)));
        relief += 44 * clamp(1 - Math.abs(distance - .88) * 3.2);
      }
    }
    const shade = 93 + 68 * land + 28 * detail + 17 * grain + relief;
    return [shade * 1.02, shade, shade * 1.04];
  }
  const band = .5 + .5 * Math.sin(y * 33 + 5.7 * land + 2 * detail);
  const veins = 13 * Math.sin(y * 147 + 11 * land) + 19 * grain;
  if (kind === 3) return [164 + 48 * band + veins, 77 + 71 * band + veins, 42 + 58 * band];
  if (kind === 5) return [42 + 73 * band + veins, 79 + 82 * band + veins, 152 + 63 * band];
  return [106 + 77 * band + veins, 76 + 53 * band + veins, 134 + 70 * band];
}

function surfaceMap(kind) {
  if (textures.has(kind)) return textures.get(kind);
  const height = size / 2;
  const pixels = new Uint8Array(size * height * 4);
  for (let row = 0; row < height; row++) {
    const latitude = ((row + .5) / height - .5) * Math.PI;
    const radius = Math.cos(latitude);
    const y = Math.sin(latitude);
    for (let col = 0; col < size; col++) {
      const longitude = (col + .5) / size * tau;
      const colour = sampleSurface(kind, radius * Math.cos(longitude), y, radius * Math.sin(longitude));
      const p = 4 * (row * size + col);
      for (let c = 0; c < 3; c++) pixels[p + c] = clamp(colour[c], 0, 255);
      pixels[p + 3] = 255;
    }
  }
  const texture = new DataTexture(pixels, size, height, RGBAFormat);
  texture.wrapS = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  textures.set(kind, texture);
  return texture;
}

const surfaceVertex = `
  varying vec2 surfaceUV;
  varying vec3 worldNormal, worldPoint;
  void main() {
    surfaceUV = uv;
    worldNormal = normalize(mat3(modelMatrix) * normal);
    worldPoint = (modelMatrix * vec4(position, 1.)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(worldPoint, 1.);
  }`;

const surfaceFragment = `
  uniform sampler2D albedo;
  uniform vec2 texel;
  uniform vec3 sunlight, rimTint;
  uniform float relief, air;
  varying vec2 surfaceUV;
  varying vec3 worldNormal, worldPoint;
  void main() {
    vec3 colour = texture2D(albedo, surfaceUV).rgb;
    vec3 normal = normalize(worldNormal);
    vec3 tangent = normalize(cross(vec3(.001,1.,.001),normal));
    float dx = texture2D(albedo, surfaceUV + vec2(texel.x,0.)).g - colour.g;
    float dy = texture2D(albedo, surfaceUV + vec2(0.,texel.y)).g - colour.g;
    normal = normalize(normal - relief * (dx * tangent + dy * cross(normal,tangent)));
    vec3 viewDir = normalize(cameraPosition - worldPoint);
    float incidence = dot(normal,sunlight);
    float lit = smoothstep(-.15, .88, incidence);
    float limb = pow(1. - clamp(dot(normal, viewDir), 0., 1.), 3.1);
    vec3 shaded = colour * (.09 + 1.04 * lit) + .024 * colour.bgr;
    shaded += rimTint * limb * air * (.14 + .86 * smoothstep(-.42,.7,incidence));
    gl_FragColor = vec4(shaded,1.);
  }`;

const rimColours = [[.72,.58,1.],[.31,.83,.92],[1.,.50,.24],[1.,.72,.45],[.63,.66,.74],[.49,.68,1.]];

function Surface({ kind, radius, activeRef, spin = .027, small = false }) {
  const sphere = useRef(null);
  const uniforms = useMemo(() => ({
    albedo: { value: surfaceMap(kind) }, texel: { value: new Vector2(1 / size, 2 / size) },
    sunlight: { value: new Vector3(1, .78, kind === 2 ? -1.35 : .23).normalize() },
    rimTint: { value: new Vector3(...rimColours[kind]) },
    relief: { value: kind === 4 ? 1.3 : .37 },
    air: { value: kind === 4 ? .18 : kind === 2 ? 1.2 : .72 },
  }), [kind]);
  useEffect(() => {
    if (kind !== 0) return;
    let disposed = false;
    // An unavailable albedo leaves the banded procedural giant visible for the entire flight.
    const replacement = new TextureLoader().load('/space/giant-surface.webp', (texture) => {
      if (disposed) return;
      texture.wrapS = RepeatWrapping;
      texture.needsUpdate = true;
      uniforms.albedo.value = texture;
      uniforms.texel.value.set(1 / texture.image.width, 1 / texture.image.height);
    }, undefined, () => {
      if (disposed) return;
      uniforms.albedo.value = surfaceMap(kind);
      uniforms.texel.value.set(1 / size, 2 / size);
    });
    return () => {
      disposed = true;
      uniforms.albedo.value = surfaceMap(kind);
      replacement.dispose();
    };
  }, [kind, uniforms]);
  useFrame((_, delta) => {
    if (activeRef.current && sphere.current) sphere.current.rotation.y += Math.min(delta, .08) * spin;
  });
  return (
    <mesh ref={sphere} scale={radius}>
      <sphereGeometry args={small ? [1, 32, 20] : [1, 76, 48]} />
      <shaderMaterial vertexShader={surfaceVertex} fragmentShader={surfaceFragment} uniforms={uniforms} />
    </mesh>
  );
}

const ringsVertex = `
  varying vec3 point, centre;
  varying float orbit;
  void main() {
    orbit = length(position.xy);
    point = (modelMatrix * vec4(position,1.)).xyz;
    centre = (modelMatrix * vec4(0.,0.,0.,1.)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(point,1.);
  }`;
const ringsFragment = `
  uniform float radius;
  varying vec3 point, centre;
  varying float orbit;
  void main() {
    float r = (orbit - 1.16) / .83;
    float filament = .5 + .5*sin(891.*r + 1.6*sin(41.*r));
    float layers = .5 + .5*sin(89.*r + 1.2*cos(13.*r));
    float gap = smoothstep(.007,.021,abs(r-.65)) * smoothstep(.002,.007,abs(r-.87));
    float a = (.31 + .35*layers + .18*filament) * gap * smoothstep(0.,.035,r) * smoothstep(0.,.042,1.-r);
    if (a < .035) discard;
    vec3 ray = normalize(vec3(1.,.78,.23));
    vec3 local = point-centre;
    float closest = max(0.,-dot(local,ray));
    float shadow = smoothstep(.94,1.04,length(local + closest*ray)/radius);
    vec3 dust = mix(vec3(.51,.42,.53),vec3(.96,.79,.65),.18+.44*layers+.27*filament);
    gl_FragColor = vec4(dust * mix(.20,1.,shadow),a);
  }`;

function Rings({ radius }) {
  const uniforms = useMemo(() => ({ radius: { value: radius } }), [radius]);
  return (
    <group rotation={[0, 0, .33]}>
      <mesh rotation={[-1.19, .02, -.05]} scale={radius} renderOrder={1}>
        <ringGeometry args={[1.16, 1.99, 160, 1]} />
        <shaderMaterial vertexShader={ringsVertex} fragmentShader={ringsFragment} uniforms={uniforms}
          transparent depthWrite={false} side={DoubleSide} />
      </mesh>
    </group>
  );
}

function Satellite({ activeRef, radius, kind, phase, orbit, speed }) {
  const pivot = useRef(null);
  useFrame((_, delta) => {
    if (activeRef.current && pivot.current) pivot.current.rotation.y += Math.min(delta, .08) * speed;
  });
  return (
    <group rotation={[.18, 0, -.15]}>
      <group ref={pivot} rotation={[0, phase, 0]}>
        <group position={[orbit, 0, 0]}>
          <Surface kind={kind} radius={radius} activeRef={activeRef} spin={.055} small />
        </group>
      </group>
    </group>
  );
}

export default function PlanetSystem({ positions, activeRef }) {
  return positions.map((position, index) => (
    <group key={index} position={position}>
      <Surface kind={index} radius={radii[index]} activeRef={activeRef} />
      {index === 0 && <>
        <Rings radius={radii[index]} />
        <Satellite activeRef={activeRef} radius={.68} kind={4} phase={2.4} orbit={17.7} speed={.052} />
      </>}
      {index === 1 && <Satellite activeRef={activeRef} radius={.95} kind={4} phase={5.3} orbit={9.7} speed={.062} />}
      {index === 2 && <Satellite activeRef={activeRef} radius={2.3} kind={4} phase={4.45} orbit={10.7} speed={.037} />}
      {index === 3 && <Satellite activeRef={activeRef} radius={3.7} kind={5} phase={2.72} orbit={10.5} speed={.042} />}
    </group>
  ));
}

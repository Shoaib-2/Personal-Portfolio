import { useEffect, useRef } from 'react';
import { applyProps, Canvas, useFrame, useThree } from '@react-three/fiber';
import { Color, EquirectangularReflectionMapping, MathUtils, Quaternion, SRGBColorSpace, TextureLoader, Vector3 } from 'three';
import { flightPath, worldPositions } from '../lib/spaceFlight';
import PlanetSystem from './PlanetSystem';
import SpaceTraveller from './SpaceTraveller';

const up = new Vector3(0, 1, 0);
const forward = new Vector3(0, 0, -1);

function makeStars() {
  let seed = 2749;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const count = 2350;
  const positions = new Float32Array(count * 3);
  const colours = new Float32Array(count * 3);
  const colour = new Color();
  for (let i = 0; i < count; i++) {
    positions.set([(random() - .5) * 320, (random() - .5) * 180, 35 - random() * 460], i * 3);
    colour.setHSL(random() > .84 ? .09 : .66, .22 + random() * .26, .36 + random() * .55);
    colours.set([colour.r, colour.g, colour.b], i * 3);
  }
  return { positions, colours };
}

const stars = makeStars();

function JourneyWorld({ progressRef, steeringRef, onAvailability }) {
  const avatar = useRef(null);
  const active = useRef(false);
  const flight = useRef({ initial: true, progress: 0, time: 0, lateral: 0, lift: 0, ready: false });
  const { gl, invalidate, camera, scene, size } = useThree();
  const vectors = useRef(null);
  if (vectors.current === null) {
    // These scratch vectors belong to the flight loop and are reused across frames.
    vectors.current = {
      point: new Vector3(), tangent: new Vector3(), right: new Vector3(), ahead: new Vector3(),
      eye: new Vector3(), gaze: new Vector3(), gazeTarget: new Vector3(), facing: new Quaternion(),
    };
  }

  useEffect(() => {
    let live = true;
    const fallback = scene.background;
    const sky = new TextureLoader().load('/space/sky.webp', (texture) => {
      if (!live) return;
      texture.mapping = EquirectangularReflectionMapping;
      texture.colorSpace = SRGBColorSpace;
      scene.background = texture;
      invalidate();
    }, undefined, () => {
      // The world-space stars and solid sky still render if the distant panorama cannot load.
      if (live) scene.background = fallback;
    });
    return () => {
      live = false;
      if (scene.background === sky) scene.background = fallback;
      sky.dispose();
    };
  }, [scene, invalidate]);

  useEffect(() => {
    const wide = size.width / size.height > 1.4;
    const offset = wide ? .12 : .015;
    // Offset the optical centre so the avatar flies beside the introduction on a wide screen.
    applyProps(camera, { fov: wide ? 46 : 58 });
    camera.setViewOffset(size.width, size.height, -size.width * offset, 0, size.width, size.height);
    invalidate();
  }, [camera, size.width, size.height, invalidate]);

  useEffect(() => {
    const canvas = gl.domElement;
    let visible = false;
    let contextAvailable = !gl.getContext().isContextLost();
    function update() {
      active.current = visible && !document.hidden && contextAvailable;
      if (active.current) invalidate();
    }
    function lost(event) {
      event.preventDefault();
      contextAvailable = false;
      canvas.style.setProperty('opacity', '0');
      flight.current.ready = false;
      onAvailability(false);
      update();
    }
    function restored() {
      contextAvailable = true;
      update();
    }
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); });
    observer.observe(canvas);
    document.addEventListener('visibilitychange', update);
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    return () => {
      active.current = false;
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      onAvailability(false);
    };
  }, [gl, invalidate, onAvailability]);

  useFrame((_, elapsed) => {
    if (!active.current || !avatar.current) return;
    const state = flight.current;
    const dt = Math.min(elapsed, .16);
    const target = MathUtils.clamp(progressRef.current, 0, 1);
    state.time += dt;
    // Do not teleport the person when a visitor jumps several stops or reverses direction.
    const approach = (target - state.progress) * (1 - Math.exp(-3.6 * dt));
    state.progress = state.initial ? target : state.progress + MathUtils.clamp(approach, -.34 * dt, .34 * dt);

    const { point, tangent, right, ahead, eye, gaze, gazeTarget, facing } = vectors.current;
    flightPath.getPoint(state.progress, point);
    flightPath.getTangent(state.progress, tangent);
    flightPath.getTangent(Math.min(1, state.progress + .025), ahead);
    right.crossVectors(tangent, up).normalize();
    state.lateral = MathUtils.damp(state.lateral, steeringRef.current.x, 3.8, dt);
    state.lift = MathUtils.damp(state.lift, steeringRef.current.y, 3.8, dt);
    point.addScaledVector(right, state.lateral * 2.4);
    point.addScaledVector(up, state.lift * 1.15 + .065 * Math.sin(state.time * .64));
    avatar.current.position.copy(point);
    facing.setFromUnitVectors(forward, tangent);
    avatar.current.quaternion.copy(facing);
    avatar.current.rotateZ(MathUtils.clamp((ahead.x - tangent.x) * 1.05 - state.lateral * .30, -.55, .55) + .046 * Math.sin(state.time * .47));

    // Chase the person's actual world position. The spring and look-ahead let the camera bank into bends.
    eye.copy(point).addScaledVector(tangent, -8.2).addScaledVector(right, -.75).addScaledVector(up, 1.65);
    gazeTarget.copy(point).addScaledVector(tangent, 5).addScaledVector(right, 1.1).addScaledVector(up, .12);
    if (state.initial) {
      camera.position.copy(eye);
      gaze.copy(gazeTarget);
      state.initial = false;
    } else {
      camera.position.lerp(eye, 1 - Math.exp(-6 * dt));
      gaze.lerp(gazeTarget, 1 - Math.exp(-7.5 * dt));
    }
    camera.lookAt(gaze);
    camera.rotateZ(MathUtils.clamp((ahead.x - tangent.x) * .24, -.11, .11));
    if (!state.ready) {
      state.ready = true;
      gl.domElement.style.setProperty('opacity', '1');
      onAvailability(true);
    }
    // Demand rendering stops as soon as the canvas leaves view, the tab hides or the context is lost.
    invalidate();
  });

  return (
    <>
      <color attach="background" args={['#090914']} />
      <hemisphereLight args={['#f0eaff', '#55506c', 1.55]} />
      <directionalLight position={[30, 40, 28]} intensity={2.6} color="#fff0da" />
      <directionalLight position={[-25, -9, -25]} intensity={1.8} color="#9b8cfe" />
      <points frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[stars.positions, 3]} />
          <bufferAttribute attach="attributes-color" args={[stars.colours, 3]} />
        </bufferGeometry>
        <pointsMaterial size={.115} vertexColors sizeAttenuation transparent opacity={.92} depthWrite={false} toneMapped={false} />
      </points>
      <PlanetSystem positions={worldPositions} activeRef={active} />
      <group name="traveller" ref={avatar}><SpaceTraveller /></group>
    </>
  );
}

export default function BackgroundCanvas({ progressRef, steeringRef, onAvailability }) {
  return (
    <Canvas frameloop="demand" dpr={[1, 1.5]} camera={{ position: [0, 2, 7], fov: 46, near: .18, far: 480 }}
      gl={{ alpha: false, antialias: true, powerPreference: 'low-power' }} style={{ pointerEvents: 'none' }}>
      <JourneyWorld progressRef={progressRef} steeringRef={steeringRef} onAvailability={onAvailability} />
    </Canvas>
  );
}

import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { debrisPhase, fieldOfView, homeDistance, planets } from '../lib/planetScene';
import Planet from './PlanetSystem';
import PlanetBurst from './PlanetBurst';
import { createPilot, makePicker } from './planetFlight';

function PlanetBody({ world, entries, activeRef, targetsRef, pointerRef }) {
  const burstRef = useRef(-1);
  const sourceRef = useRef(null);
  const center = useMemo(() => new Vector3(...world.position), [world]);
  const projected = useMemo(() => new Vector3(), []);
  const previous = useRef('');

  useFrame(({ camera, size }) => {
    burstRef.current = debrisPhase(entries.current[world.id], performance.now());
    const node = targetsRef.current[world.id];
    if (!node) { previous.current = ''; return; }
    // Native controls track the perspective projection rather than a static poster.
    // Quantising subpixels avoids pointless DOM writes while the camera is at rest.
    const depth = -projected.copy(center).applyMatrix4(camera.matrixWorldInverse).z;
    projected.copy(center).project(camera);
    const diameter = world.radius * size.height * camera.projectionMatrix.elements[5] / Math.max(.1, depth);
    const x = (projected.x + 1) * size.width / 2;
    const y = (1 - projected.y) * size.height / 2;
    const edge = diameter / 2;
    const offscreen = depth <= 0 || x + edge < 0 || x - edge > size.width || y + edge < 0 || y - edge > size.height;
    const key = `${x.toFixed(1)},${y.toFixed(1)},${diameter.toFixed(1)},${offscreen}`;
    if (key === previous.current) return;
    previous.current = key;
    node.hidden = offscreen;
    node.style.left = x.toFixed(1) + 'px';
    node.style.top = y.toFixed(1) + 'px';
    node.style.width = diameter.toFixed(1) + 'px';
  }, -1);

  return (
    <group position={world.position}>
      <Planet world={world} radius={world.radius} burstRef={burstRef} entries={entries} activeRef={activeRef} sourceRef={sourceRef} />
      <PlanetBurst world={world} radius={world.radius} burstRef={burstRef} activeRef={activeRef} pointerRef={pointerRef} sourceRef={sourceRef} />
    </group>
  );
}

function FlightStars() {
  const positions = useMemo(() => {
    const values = [];
    // Deterministic depth references make the bank legible against the fixed distant sky.
    for (let i = 0; i < 680; i++) {
      const angle = i * 2.399963;
      const radius = 17 + (i * 97 % 401) / 16;
      values.push(Math.cos(angle) * radius, Math.sin(angle) * radius, 8 - (i * 73 % 601) / 7);
    }
    return new Float32Array(values);
  }, []);
  return <points>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
    <pointsMaterial size={.044} color="#9eafc9" transparent opacity={.62} depthWrite={false} toneMapped={false} />
  </points>;
}

function PlanetField({ entries, hovered, focusedPlanetRef, pickRef, targetsRef, pointerRef, paused, onAvailability, onSceneHidden }) {
  const { gl, invalidate, camera } = useThree();
  const inView = useRef(false);
  const active = useRef(false);
  const rendered = useRef(false);
  const exitScroll = useRef(1);
  const pilot = useMemo(() => createPilot(), []);
  const picker = useMemo(() => makePicker(camera), [camera]);

  useEffect(() => {
    pickRef.current = picker;
    return () => { pickRef.current = null; };
  }, [pickRef, picker]);

  useEffect(() => { invalidate(); }, [paused, invalidate]);

  useEffect(() => {
    const canvas = gl.domElement;
    let visible = false;
    let healthy = !gl.getContext().isContextLost();
    function measureFlight() {
      // Cache document-space geometry on resize. Each frame only samples scrollY,
      // so tracking the camera never forces layout after updating the hit targets.
      exitScroll.current = Math.max(1, canvas.getBoundingClientRect().bottom + window.scrollY);
    }
    function update() {
      const next = visible && healthy && !document.hidden;
      if (inView.current && !next) onSceneHidden();
      inView.current = next;
      if (next) { measureFlight(); invalidate(); }
    }
    function onLost(event) {
      event.preventDefault();
      healthy = false;
      rendered.current = false;
      onAvailability(false);
      update();
    }
    function onRestored() { healthy = true; update(); }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(canvas);
    const sizeObserver = new ResizeObserver(measureFlight);
    sizeObserver.observe(canvas);
    document.addEventListener('visibilitychange', update);
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    return () => {
      inView.current = false;
      active.current = false;
      observer.disconnect();
      sizeObserver.disconnect();
      document.removeEventListener('visibilitychange', update);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      onAvailability(false);
    };
  }, [gl, invalidate, onAvailability, onSceneHidden]);

  useFrame((_, delta) => {
    active.current = inView.current && !paused;
    if (!inView.current) return;
    if (!rendered.current) { rendered.current = true; onAvailability(true); }
    if (!active.current) return;
    const progress = Math.max(0, Math.min(1, window.scrollY / exitScroll.current));
    const inspecting = Boolean(hovered.current) || focusedPlanetRef.current;
    pilot(camera, delta, progress, inspecting, pointerRef.current);
    invalidate();
  }, -2);

  return <>
    <FlightStars />
    {planets.map((world) => <PlanetBody key={world.id} world={world} entries={entries} targetsRef={targetsRef}
      activeRef={active} pointerRef={pointerRef} />)}
  </>;
}

export default function BackgroundCanvas(props) {
  return (
    <Canvas frameloop="demand" dpr={[1, 1.65]}
      camera={{ position: [0, 0, homeDistance], fov: fieldOfView, near: .12, far: 115 }}
      gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}>
      <PlanetField {...props} />
    </Canvas>
  );
}

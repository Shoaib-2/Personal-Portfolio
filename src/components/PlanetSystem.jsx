import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { DoubleSide, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector3 } from 'three';
import { ringFragment, ringVertex, surfaceFragment, surfaceVertex } from './planetShaders';

const bodies = {
  saturn: { type: 0, spin: .037, longitude: .55 },
  neptune: { type: 1, spin: .052, longitude: 1.4 },
  mars: { type: 2, spin: .033, longitude: .24 },
};

// One distant star lights the bodies and casts the shadow from the globe onto Saturn's rings.
const sunlight = new Vector3(-.87, .49, .58).normalize();

function uniformsFor(type) {
  return {
    sunlight: { value: sunlight }, bodyType: { value: type }, burst: { value: -1 },
    impact: { value: new Vector3(0, 0, 1) },
    albedo: { value: null }, hasAlbedo: { value: false },
    ringMap: { value: null }, hasRingMap: { value: false },
  };
}

export default function Planet({ world, radius, burstRef, entries, activeRef, sourceRef: globeRef }) {
  const profile = bodies[world.id];
  const rings = useRef(null);
  const surfaceMaterial = useRef(null);
  const ringMaterial = useRef(null);
  const invalidate = useThree((state) => state.invalidate);
  const surfaceUniforms = useMemo(() => uniformsFor(profile.type), [profile]);
  const ringUniforms = useMemo(() => uniformsFor(profile.type), [profile]);

  useEffect(() => {
    const surface = surfaceMaterial.current;
    const ring = ringMaterial.current;
    let mounted = true;
    const loader = new TextureLoader();
    // Until a map has decoded successfully the shader uses a seamless procedural surface.
    // Both the visible rings and their shadow use the same optical-depth profile.
    const map = loader.load(`/space/${world.id}-map.webp`, (texture) => {
      if (!mounted) return;
      texture.colorSpace = SRGBColorSpace;
      texture.wrapS = RepeatWrapping;
      texture.needsUpdate = true;
      surface.uniforms.albedo.value = texture;
      surface.uniforms.hasAlbedo.value = true;
      invalidate();
    }, undefined, () => { if (mounted) invalidate(); });

    const ringMap = ring && loader.load('/space/saturn-ring.webp', (texture) => {
      if (!mounted) return;
      texture.colorSpace = SRGBColorSpace;
      texture.needsUpdate = true;
      for (const material of [surface, ring]) {
        material.uniforms.ringMap.value = texture;
        material.uniforms.hasRingMap.value = true;
      }
      invalidate();
    }, undefined, () => { if (mounted) invalidate(); });

    return () => {
      mounted = false;
      surface.uniforms.hasAlbedo.value = false;
      surface.uniforms.albedo.value = null;
      for (const material of [surface, ring]) {
        if (!material) continue;
        material.uniforms.hasRingMap.value = false;
        material.uniforms.ringMap.value = null;
      }
      map.dispose();
      ringMap?.dispose();
    };
  }, [world.id, invalidate]);

  useFrame((_, delta) => {
    if (!globeRef.current) return;
    const phase = burstRef.current;
    // Once the fragments are fully detached, skip drawing either the globe or its ring system.
    const materialVisible = phase < .3 || phase > .6;
    globeRef.current.visible = materialVisible;
    if (activeRef.current) globeRef.current.rotation.y += Math.min(delta, .1) * profile.spin;
    surfaceMaterial.current.uniforms.burst.value = phase;
    const impact = entries.current[world.id]?.impact;
    if (impact) surfaceMaterial.current.uniforms.impact.value.fromArray(impact);
    if (rings.current) {
      rings.current.visible = materialVisible;
      ringMaterial.current.uniforms.burst.value = phase;
      if (impact) ringMaterial.current.uniforms.impact.value.fromArray(impact);
    }
  });

  return (
    <group rotation={world.tilt} scale={radius}>
      <mesh ref={globeRef} scale={[1, world.flattening, 1]} rotation={[0, profile.longitude, 0]}>
        <sphereGeometry args={[1, 88, 56]} />
        <shaderMaterial ref={surfaceMaterial} uniforms={surfaceUniforms}
          vertexShader={surfaceVertex} fragmentShader={surfaceFragment} toneMapped={false} />
      </mesh>
      {world.id === 'saturn' && (
        <mesh ref={rings} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
          <ringGeometry args={[1.2, 2.13, 192, 1]} />
          <shaderMaterial ref={ringMaterial} uniforms={ringUniforms}
            vertexShader={ringVertex} fragmentShader={ringFragment} side={DoubleSide}
            transparent depthWrite={false} forceSinglePass toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

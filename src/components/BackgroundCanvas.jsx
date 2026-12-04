import { useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Vector3 } from 'three';

const StarField = () => {
  const ref = useRef();
  
  const sphere = useMemo(() => {
    const count = 1667;
    const positions = new Float32Array(count * 3);
    const star = new Vector3();
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    // A Fibonacci sphere gives each remount the same sky, with stars at varying depths.
    for (let index = 0; index < count; index++) {
      const latitude = Math.acos(1 - (2 * (index + 0.5)) / count);
      const radialFraction = ((index + 0.5) * Math.SQRT2) % 1;
      star.setFromSphericalCoords(1.2 * Math.cbrt(radialFraction), latitude, index * goldenAngle);
      star.toArray(positions, index * 3);
    }
    return positions;
  }, []);

  useFrame((_, delta) => {
    if (ref.current) {
      ref.current.rotation.x -= delta / 10;
      ref.current.rotation.y -= delta / 15;
    }
  });

  return (
    <group rotation={[0, 0, Math.PI / 4]}>
      <points ref={ref}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[sphere, 3]} />
        </bufferGeometry>
        <pointsMaterial
          transparent
          color="#846e35"
          size={0.002}
          sizeAttenuation={true}
          depthWrite={false}
        />
      </points>
    </group>
  );
};

const BackgroundCanvas = () => {
  return (
    <div className="w-full h-full absolute inset-0 z-0">
      <Canvas camera={{ position: [0, 0, 1] }}>
        <StarField />
      </Canvas>
    </div>
  );
};

export default BackgroundCanvas;

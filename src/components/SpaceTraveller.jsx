import { CatmullRomCurve3, Vector3 } from 'three';

const suit = '#e4e3e7';
const joints = '#333548';
const trim = '#a28bca';
const serviceHose = new CatmullRomCurve3([
  new Vector3(.17, -.14, .50),
  new Vector3(.27, -.18, .53),
  new Vector3(.39, -.12, .46),
  new Vector3(.38, .06, .365),
]);

function Shell({ position, scale, color = suit, rotation, metal = .18 }) {
  return (
    <mesh position={position} scale={scale} rotation={rotation}>
      <sphereGeometry args={[1, 20, 14]} />
      <meshStandardMaterial color={color} roughness={.54} metalness={metal} />
    </mesh>
  );
}

function Limb({ side }) {
  return (
    <>
      <group position={[side * .49, .3, 0]} rotation={[.12, 0, side * .42]}>
        <Shell position={[0, -.16, 0]} scale={[.15, .31, .16]} />
        <Shell position={[0, -.42, .03]} scale={[.14, .12, .14]} color={joints} />
        <group position={[0, -.43, 0]} rotation={[.59, 0, side * .2]}>
          <Shell position={[0, -.18, 0]} scale={[.13, .23, .14]} />
          <Shell position={[0, -.39, 0]} scale={[.125, .145, .135]} color="#9590a5" />
        </group>
      </group>
      <group position={[side * .2, -.43, 0]} rotation={[-.16, 0, side * .13]}>
        <Shell position={[0, -.22, 0]} scale={[.18, .33, .18]} />
        <Shell position={[0, -.51, .01]} scale={[.16, .14, .16]} color={joints} />
        <group position={[0, -.54, 0]} rotation={[.52 + side * .12, 0, 0]}>
          <Shell position={[0, -.17, 0]} scale={[.155, .25, .16]} />
          <Shell position={[0, -.39, -.045]} scale={[.17, .16, .225]} color="#9b99aa" />
        </group>
      </group>
    </>
  );
}

function LifeSupportPack() {
  return (
    <group>
      <mesh position={[0, .06, .32]}>
        <boxGeometry args={[.59, .74, .27]} />
        <meshStandardMaterial color="#b1acbd" metalness={.42} roughness={.52} />
      </mesh>
      <mesh position={[0, .22, .466]}>
        <boxGeometry args={[.46, .25, .032]} />
        <meshStandardMaterial color="#282a38" roughness={.72} />
      </mesh>
      {[.14, .19, .24, .29].map((y) => (
        <mesh key={y} position={[0, y, .498]} rotation={[-.3, 0, 0]}>
          <boxGeometry args={[.39, .023, .038]} />
          <meshStandardMaterial color="#b7b5c4" metalness={.48} roughness={.52} />
        </mesh>
      ))}
      <mesh position={[-.105, -.105, .469]}>
        <boxGeometry args={[.27, .18, .035]} />
        <meshStandardMaterial color="#4d5062" roughness={.62} />
      </mesh>
      <mesh position={[-.14, -.085, .491]}>
        <boxGeometry args={[.13, .027, .014]} />
        <meshBasicMaterial color="#d9bb86" />
      </mesh>
      <mesh position={[.17, -.14, .48]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[.053, .053, .065, 8]} />
        <meshStandardMaterial color="#434251" metalness={.55} roughness={.48} />
      </mesh>
      <mesh>
        <tubeGeometry args={[serviceHose, 12, .024, 8, false]} />
        <meshStandardMaterial color="#ae8e59" metalness={.22} roughness={.62} />
      </mesh>
    </group>
  );
}

export default function SpaceTraveller() {
  // Forward is local -Z. The following camera sees the life-support pack, boots and helmet rim.
  return (
    <group rotation={[-.66, -.16, -.12]}>
      <Shell position={[0, 0, 0]} scale={[.49, .59, .34]} />
      <Shell position={[0, -.39, 0]} scale={[.39, .2, .31]} color={joints} />
      <Shell position={[0, .48, 0]} scale={[.35, .13, .32]} color={joints} />
      <Shell position={[0, .78, 0]} scale={[.39, .39, .37]} />
      <mesh position={[0, .78, 0]} scale={[.394, .394, .374]}>
        <sphereGeometry args={[1, 28, 4, 0, Math.PI * 2, 1.65, .09]} />
        <meshStandardMaterial color="#58556b" metalness={.3} roughness={.55} />
      </mesh>
      <mesh position={[0, .8, -.17]} scale={[.365, .30, .26]}>
        <sphereGeometry args={[1, 28, 18]} />
        <meshPhysicalMaterial color="#9a6a39" metalness={.52} roughness={.19} clearcoat={1} />
      </mesh>
      <Shell position={[.37, .77, 0]} scale={[.055, .13, .12]} color={trim} />
      <Shell position={[-.37, .77, 0]} scale={[.055, .13, .12]} color={trim} />
      <LifeSupportPack />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Limb side={side} />
          <mesh position={[side * .35, .02, .30]}>
            <capsuleGeometry args={[.09, .49, 5, 12]} />
            <meshStandardMaterial color={trim} metalness={.48} roughness={.42} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

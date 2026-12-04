import React, { useRef, useMemo, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import styles from './NotebookSections.module.css';

// Each particle system owns a repeatable sequence so rendering never changes its layout.
function particleRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

// Portal ring with ripple effect
const PortalRing = () => {
  const meshRef = useRef();
  const mouseRef = useRef({ x: 0, y: 0 });
  
  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uMouse: { value: new THREE.Vector2(0, 0) },
        uColor1: { value: new THREE.Color('#E4AA34') },
        uColor2: { value: new THREE.Color('#EFAC7A') },
        uColor3: { value: new THREE.Color('#AACE99') },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vPosition;
        uniform float uTime;
        uniform vec2 uMouse;
        
        void main() {
          vUv = uv;
          vPosition = position;
          
          vec3 pos = position;
          float dist = length(pos.xy);
          
          // Ripple waves
          float ripple = sin(dist * 8.0 - uTime * 3.0) * 0.03;
          ripple += sin(dist * 12.0 - uTime * 4.0) * 0.02;
          
          // Mouse influence
          float mouseInfluence = (uMouse.x * pos.x + uMouse.y * pos.y) * 0.1;
          
          pos.z += ripple + mouseInfluence;
          
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor1;
        uniform vec3 uColor2;
        uniform vec3 uColor3;
        varying vec2 vUv;
        varying vec3 vPosition;
        
        void main() {
          float dist = length(vPosition.xy);
          
          // Create portal hole in center
          if (dist < 0.6) {
            // Inner portal void with gradient
            float voidGradient = smoothstep(0.3, 0.6, dist);
            vec3 voidColor = mix(vec3(0.02, 0.02, 0.05), uColor1 * 0.3, voidGradient);
            
            // Swirling pattern inside
            float angle = atan(vPosition.y, vPosition.x);
            float swirl = sin(angle * 5.0 + uTime * 2.0 + dist * 10.0) * 0.5 + 0.5;
            voidColor += swirl * uColor2 * 0.15 * (1.0 - voidGradient);
            
            gl_FragColor = vec4(voidColor, 0.95);
            return;
          }
          
          // Ring gradient
          float ringDist = (dist - 0.6) / 0.5;
          
          // Energy waves
          float wave1 = sin(dist * 15.0 - uTime * 4.0) * 0.5 + 0.5;
          float wave2 = sin(dist * 20.0 - uTime * 5.0) * 0.5 + 0.5;
          float wave3 = cos(dist * 10.0 - uTime * 3.0) * 0.5 + 0.5;
          
          // Angle-based color variation
          float angle = atan(vPosition.y, vPosition.x);
          float angleVar = sin(angle * 3.0 + uTime) * 0.5 + 0.5;
          
          // Mix colors
          vec3 color = mix(uColor1, uColor2, wave1 * angleVar);
          color = mix(color, uColor3, wave2 * 0.3);
          
          // Glow intensity
          float glow = wave1 * 0.4 + wave2 * 0.3 + wave3 * 0.3;
          glow *= (1.0 - ringDist); // Fade toward edges
          
          // Edge glow
          float edgeGlow = smoothstep(0.6, 0.65, dist) * smoothstep(1.1, 0.9, dist);
          
          color += uColor1 * edgeGlow * 0.5;
          
          float alpha = glow * 0.8 + edgeGlow * 0.5;
          alpha *= smoothstep(1.1, 0.8, dist);
          
          gl_FragColor = vec4(color * (1.0 + glow * 0.5), alpha);
        }
      `,
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }, []);

  const pointer = useThree((state) => state.pointer);

  useFrame((state) => {
    if (!meshRef.current) return;
    mouseRef.current.x += (pointer.x - mouseRef.current.x) * 0.05;
    mouseRef.current.y += (pointer.y - mouseRef.current.y) * 0.05;
    
    const uniforms = meshRef.current.material.uniforms;
    uniforms.uTime.value = state.clock.elapsedTime;
    uniforms.uMouse.value.set(mouseRef.current.x, mouseRef.current.y);
  });

  return (
    <mesh ref={meshRef} material={material}>
      <circleGeometry args={[1.1, 64]} />
    </mesh>
  );
};

// Portal edge sparks
const PortalSparks = () => {
  const particlesRef = useRef();
  const count = 80;
  
  const { positions, velocities, colors } = useMemo(() => {
    const random = particleRandom(857);
    const positions = new Float32Array(count * 3);
    const velocities = [];
    const colors = new Float32Array(count * 3);
    
    const palette = [
      new THREE.Color('#E4AA34'),
      new THREE.Color('#EFAC7A'),
      new THREE.Color('#AACE99'),
      new THREE.Color('#E8D6A4'),
    ];
    
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const radius = 0.65 + random() * 0.1;
      
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = Math.sin(angle) * radius;
      positions[i * 3 + 2] = (random() - 0.5) * 0.2;
      
      velocities.push({
        baseAngle: angle,
        orbitSpeed: 0.5 + random() * 0.5,
      });
      
      const color = palette[Math.floor(random() * palette.length)];
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }
    
    return { positions, velocities, colors };
  }, []);

  useFrame((state) => {
    if (!particlesRef.current) return;
    
    const time = state.clock.elapsedTime;
    const positionArray = particlesRef.current.geometry.attributes.position.array;
    
    for (let i = 0; i < count; i++) {
      const v = velocities[i];
      
      // Orbit around portal edge
      const angle = v.baseAngle + time * v.orbitSpeed;
      const radius = 0.62 + Math.sin(time * 2 + i) * 0.08;
      
      positionArray[i * 3] = Math.cos(angle) * radius + Math.sin(time * 3 + i) * 0.03;
      positionArray[i * 3 + 1] = Math.sin(angle) * radius + Math.cos(time * 2.5 + i) * 0.03;
      positionArray[i * 3 + 2] = Math.sin(time * 4 + i * 0.5) * 0.1;
    }
    
    particlesRef.current.geometry.attributes.position.needsUpdate = true;
  });

  return (
    <points ref={particlesRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.04}
        vertexColors
        transparent
        opacity={0.9}
        sizeAttenuation
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  );
};

// Message that emerges from portal
const PortalMessage = ({ triggered }) => {
  const groupRef = useRef();
  const progressRef = useRef(0);
  const startTime = useRef(null);
  const lastTriggered = useRef(false);
  const isAnimatingOut = useRef(false);

  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 200;
    const ctx = canvas.getContext('2d');
    
    ctx.clearRect(0, 0, 1024, 200);
    
    // Glow
    ctx.shadowColor = '#EFAC7A';
    ctx.shadowBlur = 20;
    
    ctx.font = 'bold 32px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    // Outline
    ctx.strokeStyle = '#153D32';
    ctx.lineWidth = 4;
    ctx.strokeText('If this is what I can make,', 512, 70);
    ctx.strokeText('Imagine if you hire me!', 512, 120);
    
    // Fill
    ctx.fillStyle = '#F7F0DE';
    ctx.fillText('If this is what I can make,', 512, 70);
    ctx.fillText('Imagine if you hire me!', 512, 120);
    
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }, []);

  useFrame((state) => {
    if (!groupRef.current) return;
    const time = state.clock.elapsedTime;
    
    // Detect state change
    if (triggered !== lastTriggered.current) {
      lastTriggered.current = triggered;
      startTime.current = time;
      isAnimatingOut.current = !triggered;
    }
    
    if (startTime.current === null) {
      startTime.current = time;
    }
    
    const elapsed = time - startTime.current;
    
    if (triggered && !isAnimatingOut.current) {
      // Animate IN
      progressRef.current = Math.min(elapsed / 1.2, 1);
      const p = progressRef.current;
      
      // Ease out cubic
      const ease = 1 - Math.pow(1 - p, 3);
      
      groupRef.current.position.z = -1.5 + 2.5 * ease;
      groupRef.current.position.y = 0.1;
      
      const scale = ease * 1.2;
      groupRef.current.scale.setScalar(scale);
      
      // Gentle float after fully emerged
      if (p >= 1) {
        groupRef.current.position.y += Math.sin(time * 0.8) * 0.03;
      }
    } else if (isAnimatingOut.current) {
      // Animate OUT - reverse animation back into portal
      progressRef.current = Math.min(elapsed / 1.0, 1);
      const p = progressRef.current;
      
      // Ease in cubic (reverse of ease out)
      const ease = Math.pow(p, 2);
      
      // Go from current position back to portal center
      groupRef.current.position.z = 1 - 2.5 * ease;
      groupRef.current.position.y = 0.1 * (1 - ease);
      
      const scale = 1.2 * (1 - ease);
      groupRef.current.scale.setScalar(scale);
      
      // Reset after animation completes
      if (p >= 1) {
        groupRef.current.position.z = -3;
        groupRef.current.scale.setScalar(0);
        isAnimatingOut.current = false;
      }
    } else {
      // Hidden state
      groupRef.current.position.z = -3;
      groupRef.current.scale.setScalar(0);
    }
  });

  return (
    <group ref={groupRef}>
      <sprite scale={[2, 0.4, 1]}>
        <spriteMaterial 
          map={texture} 
          transparent 
          opacity={1}
          depthTest={false}
        />
      </sprite>
    </group>
  );
};

// Inner scene with message
const InnerScene = ({ triggered }) => {
  return (
    <group>
      <PortalMessage triggered={triggered} />
      <InnerParticles />
    </group>
  );
};

// Particles inside portal
const InnerParticles = () => {
  const ref = useRef();
  
  const particles = useMemo(() => {
    const random = particleRandom(317);
    const arr = new Float32Array(30 * 3);
    for (let i = 0; i < 30; i++) {
      arr[i * 3] = (random() - 0.5) * 2;
      arr[i * 3 + 1] = (random() - 0.5) * 2;
      arr[i * 3 + 2] = (random() - 0.5) * 2;
    }
    return arr;
  }, []);

  useFrame((state) => {
    if (ref.current) {
      ref.current.rotation.y = state.clock.elapsedTime * 0.1;
      ref.current.rotation.z = state.clock.elapsedTime * 0.05;
    }
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[particles, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.08}
        color="#EFAC7A"
        transparent
        opacity={0.7}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
};

// Outer glow ring
const GlowRing = () => {
  const ringRef = useRef();
  
  useFrame((state) => {
    if (ringRef.current) {
      ringRef.current.rotation.z = state.clock.elapsedTime * 0.1;
    }
  });

  return (
    <mesh ref={ringRef} position={[0, 0, -0.05]}>
      <ringGeometry args={[0.95, 1.2, 64]} />
      <meshBasicMaterial
        color="#E4AA34"
        transparent
        opacity={0.15}
        blending={THREE.AdditiveBlending}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
};

// Ambient background particles
const BackgroundParticles = () => {
  const ref = useRef();
  
  const particles = useMemo(() => {
    const random = particleRandom(751);
    const arr = new Float32Array(40 * 3);
    for (let i = 0; i < 40; i++) {
      arr[i * 3] = (random() - 0.5) * 5;
      arr[i * 3 + 1] = (random() - 0.5) * 4;
      arr[i * 3 + 2] = (random() - 0.5) * 2 - 2;
    }
    return arr;
  }, []);

  useFrame((state) => {
    if (ref.current) {
      ref.current.rotation.y = state.clock.elapsedTime * 0.01;
    }
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[particles, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.02} color="#DBC895" transparent opacity={0.4} />
    </points>
  );
};

// Main component
const TimeRipplePortal = ({ className = '' }) => {
  const [triggered, setTriggered] = useState(false);

  const handleClick = () => {
    setTriggered((open) => !open);
  };

  return (
    <div className={`${className} relative`}>
      <Canvas
        aria-hidden="true"
        camera={{ position: [0, 0, 2.5], fov: 50 }}
        gl={{ antialias: true, alpha: true }}
        style={{ background: 'transparent', cursor: 'pointer' }}
        onClick={handleClick}
      >
        <ambientLight intensity={0.2} />
        <pointLight position={[0, 0, 2]} intensity={1} color="#E4AA34" />
        <pointLight position={[-2, 1, 1]} intensity={0.5} color="#EFAC7A" />
        <pointLight position={[2, -1, 1]} intensity={0.4} color="#AACE99" />
        
        {/* Background glow */}
        <GlowRing />
        
        {/* Inner scene visible through portal */}
        <InnerScene triggered={triggered} />
        
        {/* Main portal with ripples */}
        <PortalRing />
        
        {/* Sparks around edge */}
        <PortalSparks />
        
        {/* Background particles */}
        <BackgroundParticles />
      </Canvas>
      
      <button
        type="button"
        className={styles.portalAction}
        aria-expanded={triggered}
        aria-controls="portal-message"
        onClick={handleClick}
      >
        {triggered ? 'Close portal' : 'Open portal'}
      </button>
      <span id="portal-message" className="sr-only" role="status">
        {triggered && 'If this is what I can make, imagine if you hire me!'}
      </span>
    </div>
  );
};

export default TimeRipplePortal;

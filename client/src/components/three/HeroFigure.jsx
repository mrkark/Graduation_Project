import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Стилизованная 3D-скульптура каратиста в каратэги слоновой кости с чёрным поясом
 * и орбитальными векторами движения (Кинцуги Gold + Ханко Red) в стиле Modern Dark Budo Minimalism.
 */
export default function HeroFigure() {
  const group = useRef();
  const goldArcRef = useRef();

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (group.current) {
      group.current.rotation.y = Math.sin(t * 0.35) * 0.35 + t * 0.14;
      group.current.position.y = Math.sin(t * 0.9) * 0.06;
    }
    if (goldArcRef.current) {
      goldArcRef.current.rotation.z = t * 0.25;
    }
  });

  const giMat = { color: '#ede6d8', roughness: 0.85, metalness: 0.03 };
  const beltMat = { color: '#12171f', roughness: 0.78, metalness: 0.05 };
  const skinMat = { color: '#dfb192', roughness: 0.62, metalness: 0.02 };
  const hairMat = { color: '#181614', roughness: 0.75, metalness: 0.05 };

  return (
    <group ref={group} position={[0, -0.35, 0]}>
      {/* Орбитальный вектор движения Кинцуги Gold */}
      <mesh ref={goldArcRef} position={[0, 0.95, 0]} rotation={[0.45, 0.3, 0]}>
        <torusGeometry args={[1.38, 0.012, 12, 72, Math.PI * 1.35]} />
        <meshStandardMaterial color="#eef4fa" emissive="#c8d6e6" emissiveIntensity={0.85} roughness={0.2} metalness={0.6} />
      </mesh>
      {/* Фоновое кольцо Ханко Red */}
      <mesh position={[0, 1.05, -0.15]} rotation={[0.15, -0.25, 0.8]}>
        <torusGeometry args={[1.1, 0.016, 12, 64, Math.PI * 1.15]} />
        <meshStandardMaterial color="#c93b32" emissive="#c93b32" emissiveIntensity={0.65} roughness={0.3} />
      </mesh>

      {/* Куртка кимоно */}
      <mesh position={[0, 0.9, 0]} castShadow>
        <capsuleGeometry args={[0.36, 0.68, 12, 24]} />
        <meshStandardMaterial {...giMat} />
      </mesh>
      {/* Голова + волосы */}
      <mesh position={[0, 1.72, 0]} castShadow>
        <sphereGeometry args={[0.21, 24, 24]} />
        <meshStandardMaterial {...skinMat} />
      </mesh>
      <mesh position={[0, 1.80, -0.04]} castShadow>
        <sphereGeometry args={[0.205, 24, 24, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshStandardMaterial {...hairMat} />
      </mesh>

      {/* Пояс Куро-Оби */}
      <mesh position={[0, 0.58, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.38, 0.045, 12, 32]} />
        <meshStandardMaterial {...beltMat} />
      </mesh>

      {/* Рука в ударе сюто */}
      <mesh position={[0.62, 1.18, 0.16]} rotation={[0.15, 0, -1.05]} castShadow>
        <capsuleGeometry args={[0.105, 0.66, 8, 16]} />
        <meshStandardMaterial {...giMat} />
      </mesh>
      {/* Кулак в хикитэ */}
      <mesh position={[-0.48, 0.78, 0.12]} rotation={[0.3, 0, 0.72]} castShadow>
        <capsuleGeometry args={[0.105, 0.55, 8, 16]} />
        <meshStandardMaterial {...giMat} />
      </mesh>

      {/* Ноги в динамической стойке / прыжке */}
      <mesh position={[0.24, -0.08, -0.05]} rotation={[0.1, 0, -0.18]} castShadow>
        <capsuleGeometry args={[0.145, 0.75, 8, 16]} />
        <meshStandardMaterial {...giMat} />
      </mesh>
      <mesh position={[-0.36, 0.18, 0.28]} rotation={[0.85, 0, 0.25]} castShadow>
        <capsuleGeometry args={[0.14, 0.68, 8, 16]} />
        <meshStandardMaterial {...giMat} />
      </mesh>
    </group>
  );
}

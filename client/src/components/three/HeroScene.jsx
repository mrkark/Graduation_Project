import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { Environment } from '@react-three/drei';
import HeroFigure from './HeroFigure';
import SakuraPetals from './SakuraPetals';
import './three.css';

// 3D-сцена в стиле Modern Dark Budo Minimalism (#090b0a холст Суми, тёплый золотой и ханко свет).
export default function HeroScene() {
  return (
    <div className="hero-scene">
      <Canvas camera={{ position: [0, 1.15, 4.1], fov: 40 }} dpr={[1, 1.5]}>
        <color attach="background" args={['#090b0a']} />
        <fog attach="fog" args={['#090b0a', 4.5, 11]} />
        <ambientLight intensity={0.6} />
        <directionalLight position={[3, 4.5, 3]} intensity={1.35} color="#a7f3d0" />
        <directionalLight position={[-3, 2, -2]} intensity={0.55} color="#d13830" />
        <Suspense fallback={null}>
          <HeroFigure />
          <SakuraPetals />
          <Environment preset="night" />
        </Suspense>
      </Canvas>
    </div>
  );
}

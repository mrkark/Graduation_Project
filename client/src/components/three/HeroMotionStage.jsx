import React, { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import { motion, AnimatePresence } from 'framer-motion';
import * as THREE from 'three';
import KaratekaLowpolyModel from '../../three/KaratekaLowpolyModel';
import TraditionalDojo from '../../three/TraditionalDojo';
import { HankoSeal } from '../ui/JapaneseDecor';
import { Play, Pause, RotateCcw } from 'lucide-react';

const MOTION_PHASES = [
  {
    id: 'entering',
    code: '01 · МИГИ-КАМАЭ (右構え)',
    label: 'Плавный выход в правостороннюю боевую стойку',
  },
  {
    id: 'kamae',
    code: '02 · ДЗАНСИН (残心)',
    label: 'Боевая готовность — фиксация миги-камаэ',
  },
];

/**
 * Однократный плавный наезд камеры при заходе на главную страницу.
 * После завершения выхода в стойку (или при вращении пользователем) отдаёт управление OrbitControls.
 */
function HeroMotionCameraRig({ replayNonce, userInteractedRef, modelReady = true, isPlaying = true }) {
  const animElapsedRef = useRef(0);
  const finishedRef = useRef(false);
  const startVec = useRef(new THREE.Vector3(0.48, 1.44, 3.50));
  const endVec = useRef(new THREE.Vector3(0.28, 1.24, 3.06));
  const targetVec = useRef(new THREE.Vector3(0, 0.90, 0));

  useEffect(() => {
    animElapsedRef.current = 0;
    finishedRef.current = false;
    userInteractedRef.current = false;
  }, [replayNonce, userInteractedRef]);

  useFrame((state, delta) => {
    if (!modelReady || !isPlaying || finishedRef.current || userInteractedRef.current) return;

    const dt = Math.min(delta, 0.05);
    animElapsedRef.current += dt;
    const duration = 3.8;
    const rawT = Math.min(1, animElapsedRef.current / duration);
    // Плавное замедление камеры к моменту фиксации миги-камаэ (easeOutCubic)
    const eased = 1 - Math.pow(1 - rawT, 3);

    state.camera.position.lerpVectors(startVec.current, endVec.current, eased);
    state.camera.lookAt(targetVec.current);

    if (rawT >= 1) {
      finishedRef.current = true;
    }
  });
  return null;
}

/**
 * HeroMotionStage — живая 3D-сцена в стиле Modern Dark Budo Minimalism.
 * Использует новую скульптурную модель каратеки (karateka_fighter_sculpted.glb)
 * и анимации v4. При заходе на главную модель плавно выходит из Сидзэнтай
 * в Миги-камаэ (правая нога и рука впереди) и фиксируется в стойке.
 */
export default function HeroMotionStage() {
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [replayNonce, setReplayNonce] = useState(0);
  const [heroModelReady, setHeroModelReady] = useState(false);
  const userInteractedRef = useRef(false);

  const handleHeroReady = useCallback(() => {
    setHeroModelReady(true);
  }, []);

  const handleEntranceEnd = useCallback(() => {
    setPhaseIdx(1);
  }, []);

  const handleRestart = () => {
    setPhaseIdx(0);
    setIsPlaying(true);
    setReplayNonce((n) => n + 1);
  };

  const currentPhase = MOTION_PHASES[phaseIdx] || MOTION_PHASES[0];

  return (
    <div className="hero-dojo__stage-box">
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ position: [0.48, 1.44, 3.50], fov: 40 }}
        gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
        style={{ width: '100%', height: '100%', display: 'block' }}
      >
        <color attach="background" args={['#0a0908']} />
        <ambientLight intensity={0.52} color="#fff2de" />
        <directionalLight
          position={[3.5, 5.5, 3.5]}
          intensity={1.5}
          color="#fff4e0"
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0003}
        />
        <directionalLight position={[-3.5, 3.2, -2.5]} intensity={0.9} color="#d8ae56" />

        <Suspense fallback={null}>
          {/* Зал Додзё с тёплым сёдзи-свечением */}
          <TraditionalDojo variant="hall" />

          <KaratekaLowpolyModel
            key="hero-solo"
            role="solo"
            giStyle="solo"
            heroFastLoad={true}
            onReady={handleHeroReady}
            stance="kumite_kamae"
            activeClip="kumite_kamae_enter"
            lockInPlace={true}
            isPlaying={isPlaying}
            modularLoop={false}
            speed={1.0}
            replayTrigger={replayNonce}
            onClipEnd={handleEntranceEnd}
            position={[0, 0, 0]}
            rotation={[0, 0.34, 0]}
          />

          <ContactShadows position={[0, 0.008, 0]} opacity={0.68} scale={6} blur={1.6} far={2.4} resolution={256} />
          <HeroMotionCameraRig
            replayNonce={replayNonce}
            userInteractedRef={userInteractedRef}
            modelReady={heroModelReady}
            isPlaying={isPlaying}
          />
          <OrbitControls
            enableZoom={false}
            enablePan={false}
            minPolarAngle={0.42}
            maxPolarAngle={Math.PI / 2 - 0.06}
            target={[0, 0.90, 0]}
            onStart={() => {
              userInteractedRef.current = true;
            }}
          />
        </Suspense>
      </Canvas>

      {/* Тонкие угловые метки кадра — без кругов и полукруглых линий */}
      <svg className="hero-dojo__vector-hud" viewBox="0 0 632 424" fill="none" aria-hidden="true">
        <path d="M 24 44 L 24 24 L 44 24" stroke="#D8AE56" strokeOpacity="0.7" strokeWidth="1.5" />
        <path d="M 24 380 L 24 400 L 44 400" stroke="#D8AE56" strokeOpacity="0.7" strokeWidth="1.5" />
        <path d="M 588 400 L 608 400 L 608 380" stroke="#D8AE56" strokeOpacity="0.7" strokeWidth="1.5" />
      </svg>

      {!heroModelReady && (
        <div className="hero-dojo__stage-loading">
          <span className="hero-dojo__motion-dot" />
          <span>Загрузка 3D-сцены…</span>
        </div>
      )}

      {/* Верхний левый тег статуса */}
      <div className="hero-dojo__motion-tag">
        <span className="hero-dojo__motion-dot" />
        <span>МИГИ-КАМАЭ · 3D КУМИТЭ</span>
      </div>

      {/* Верхний правый свиток Какедзику */}
      <div className="hero-dojo__kakejiku-plate" aria-label="Свиток Шотокан">
        <span>松濤館</span>
        <HankoSeal text="道" size="sm" variant="vermilion" shape="square" />
      </div>

      {/* Нижняя панель управления Motion-графикой */}
      <div className="hero-dojo__motion-controls">
        <div className="hero-dojo__phase-pill">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentPhase.id}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.22 }}
              className="hero-dojo__phase-text"
            >
              <strong>{currentPhase.code}</strong>
              <span>{currentPhase.label}</span>
            </motion.div>
          </AnimatePresence>
          <div
            className="hero-dojo__phase-progress"
            style={{ gridTemplateColumns: `repeat(${MOTION_PHASES.length}, 1fr)` }}
          >
            {MOTION_PHASES.map((ph, idx) => (
              <button
                key={ph.id}
                type="button"
                className={`hero-dojo__phase-seg ${idx === phaseIdx ? 'active' : idx < phaseIdx ? 'done' : ''}`}
                onClick={() => {
                  if (idx === 0) handleRestart();
                }}
                title={ph.label}
                aria-label={ph.label}
              />
            ))}
          </div>
        </div>

        <div className="hero-dojo__motion-btns">
          <button
            type="button"
            className="hero-dojo__ctrl-icon-btn"
            onClick={() => setIsPlaying((p) => !p)}
            title={isPlaying ? 'Пауза' : 'Воспроизвести'}
            aria-label={isPlaying ? 'Пауза' : 'Воспроизвести'}
          >
            {isPlaying ? <Pause size={14} /> : <Play size={14} />}
          </button>
          <button
            type="button"
            className="hero-dojo__ctrl-icon-btn"
            onClick={handleRestart}
            title="Повторить выход в миги-камаэ"
            aria-label="Повторить выход в миги-камаэ"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}

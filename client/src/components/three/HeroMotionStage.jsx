import React, { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import { motion, AnimatePresence } from 'framer-motion';
import * as THREE from 'three';
import KaratekaLowpolyModel from '../../three/KaratekaLowpolyModel';
import TraditionalDojo from '../../three/TraditionalDojo';
import { HankoSeal } from '../ui/JapaneseDecor';
import { Play, Pause, RotateCcw, User, Users } from 'lucide-react';

const MOTION_PHASES = [
  {
    id: 'entering',
    code: '01 · КАМАЭ (構え)',
    label: 'Медленный выход в стойку кумитэ',
  },
  {
    id: 'kamae',
    code: '02 · ДЗАНСИН (残心)',
    label: 'Боевая готовность — фиксация камаэ',
  },
];

/**
 * Анимированные золотые кольца Эмбусэн/Ма-ай и кинетические дуги движения в 3D-сцене.
 */
function KineticBudoRings({ mode, phaseIdx }) {
  const outerRingRef = useRef();
  const arcRef = useRef();
  const pulseRef = useRef();

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z = t * 0.08;
    }
    if (arcRef.current) {
      arcRef.current.rotation.z = -t * 0.22;
    }
    if (pulseRef.current) {
      const s = 1 + Math.sin(t * 2.2) * 0.03;
      pulseRef.current.scale.set(s, s, 1);
    }
  });

  const radius = mode === 'duel' ? 1.38 : 1.02;

  return (
    <group position={[0, 0.014, 0]}>
      {/* Внешнее кольцо Эмбусэн (Кинцуги Gold) */}
      <mesh ref={outerRingRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[radius - 0.015, radius + 0.015, 72]} />
        <meshBasicMaterial color="#f0d594" transparent opacity={0.78} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>

      {/* Внутренняя кинетическая дуга */}
      <mesh ref={arcRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry
          args={[radius * 0.72, radius * 0.745, 64, 1, 0, phaseIdx >= 1 ? Math.PI * 1.45 : Math.PI * 0.9]}
        />
        <meshBasicMaterial color="#d8ae56" transparent opacity={0.62} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>

      {/* Красный сектор Ханко при фиксации боевой стойки Камаэ */}
      {phaseIdx >= 1 && (
        <mesh
          ref={pulseRef}
          position={[mode === 'duel' ? 0.62 : 0, 0.002, 0]}
          rotation={[-Math.PI / 2, 0, Math.PI * 0.25]}
        >
          <ringGeometry args={[0.32, 0.355, 48, 1, 0, Math.PI * 0.95]} />
          <meshBasicMaterial color="#ff5b52" transparent opacity={0.85} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

/**
 * Однократный плавный наезд камеры при заходе на главную страницу.
 * После завершения выхода в стойку (или при вращении пользователем) отдаёт управление OrbitControls.
 */
function HeroMotionCameraRig({ mode, replayNonce, userInteractedRef, modelReady = true, isPlaying = true }) {
  const animElapsedRef = useRef(0);
  const finishedRef = useRef(false);
  const startVec = useRef(new THREE.Vector3());
  const endVec = useRef(new THREE.Vector3());
  const targetVec = useRef(new THREE.Vector3(0, 0.92, 0));

  useEffect(() => {
    animElapsedRef.current = 0;
    finishedRef.current = false;
    userInteractedRef.current = false;
    if (mode === 'duel') {
      startVec.current.set(0.24, 1.46, 3.55);
      endVec.current.set(0.0, 1.28, 3.12);
    } else {
      startVec.current.set(0.56, 1.38, 3.05);
      endVec.current.set(0.32, 1.22, 2.46);
    }
  }, [mode, replayNonce, userInteractedRef]);

  useFrame((state, delta) => {
    if (!modelReady || !isPlaying || finishedRef.current || userInteractedRef.current) return;

    const dt = Math.min(delta, 0.05);
    animElapsedRef.current += dt;
    const duration = 3.8;
    const rawT = Math.min(1, animElapsedRef.current / duration);
    // Плавное замедление камеры к моменту фиксации камаэ (easeOutCubic)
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
 * HeroMotionStage — Живая 3D Motion-графика в стиле Modern Dark Budo Minimalism.
 * При заходе пользователя на главную страницу 3D-модель 1 раз медленно выходит
 * из спокойной стойки (Сидзэнтай) в боевую стойку кумитэ (Камаэ) и фиксируется в ней.
 */
export default function HeroMotionStage() {
  const [fighterMode, setFighterMode] = useState('solo'); // 'solo' | 'duel'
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

  const handleSwitchMode = (nextMode) => {
    setFighterMode(nextMode);
    setPhaseIdx(0);
    setHeroModelReady(false);
    setIsPlaying(true);
    setReplayNonce((n) => n + 1);
  };

  const handleRestart = () => {
    setPhaseIdx(0);
    setIsPlaying(true);
    setReplayNonce((n) => n + 1);
  };

  const currentPhase = MOTION_PHASES[phaseIdx] || MOTION_PHASES[0];

  return (
    <div className="hero-dojo__stage-box">
      {/* 3D WebGL Motion Graphics Canvas */}
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ position: [0.56, 1.38, 3.05], fov: 40 }}
        gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
        style={{ width: '100%', height: '100%', display: 'block' }}
      >
        <color attach="background" args={['#0a0908']} />
        <ambientLight intensity={0.48} color="#fff2de" />
        <directionalLight
          position={[3.5, 5.5, 3.5]}
          intensity={1.45}
          color="#fff4e0"
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0003}
        />
        <directionalLight position={[-3.5, 3.2, -2.5]} intensity={0.85} color="#d8ae56" />

        <Suspense fallback={null}>
          {/* Зал Додзё с тёплым сёдзи-свечением */}
          <TraditionalDojo variant="hall" />

          {/* Кинетические кольца Эмбусэн / Ма-ай */}
          <KineticBudoRings mode={fighterMode} phaseIdx={phaseIdx} />

          {fighterMode === 'solo' ? (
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
          ) : (
            <>
              <KaratekaLowpolyModel
                key="hero-tori"
                role="tori"
                giStyle="tori"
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
                position={[-0.68, 0, 0]}
                rotation={[0, Math.PI / 2, 0]}
              />
              <KaratekaLowpolyModel
                key="hero-uke"
                role="uke1"
                giStyle="uke1"
                heroFastLoad={true}
                stance="kumite_kamae"
                activeClip="kumite_kamae_enter"
                lockInPlace={true}
                isPlaying={isPlaying}
                modularLoop={false}
                speed={1.0}
                replayTrigger={replayNonce}
                position={[0.68, 0, 0]}
                rotation={[0, -Math.PI / 2, 0]}
              />
            </>
          )}

          <ContactShadows position={[0, 0.008, 0]} opacity={0.68} scale={6} blur={1.6} far={2.4} resolution={256} />
          <HeroMotionCameraRig
            mode={fighterMode}
            replayNonce={replayNonce}
            userInteractedRef={userInteractedRef}
            modelReady={heroModelReady}
            isPlaying={isPlaying}
          />
          <OrbitControls
            enableZoom={false}
            enablePan={false}
            minPolarAngle={0.35}
            maxPolarAngle={Math.PI / 2 - 0.08}
            target={[0, 0.92, 0]}
            onStart={() => {
              userInteractedRef.current = true;
            }}
          />
        </Suspense>
      </Canvas>

      {/* SVG Motion Vector Overlay (Framer Motion animated corner brackets & telemetry ticks) */}
      <svg className="hero-dojo__vector-hud" viewBox="0 0 632 424" fill="none" aria-hidden="true">
        <motion.circle
          cx="316"
          cy="212"
          r="168"
          stroke="#D8AE56"
          strokeOpacity="0.24"
          strokeWidth="1"
          strokeDasharray="4 6"
          animate={{ rotate: 360 }}
          transition={{ duration: 42, repeat: Infinity, ease: 'linear' }}
          style={{ originX: '316px', originY: '212px' }}
        />
        <circle cx="316" cy="212" r="196" stroke="#D8AE56" strokeOpacity="0.1" strokeWidth="1" />
        <path d="M 24 44 L 24 24 L 44 24" stroke="#D8AE56" strokeOpacity="0.7" strokeWidth="1.5" />
        <path d="M 24 380 L 24 400 L 44 400" stroke="#D8AE56" strokeOpacity="0.7" strokeWidth="1.5" />
        <path d="M 588 400 L 608 400 L 608 380" stroke="#D8AE56" strokeOpacity="0.7" strokeWidth="1.5" />
      </svg>

      {/* Верхний левый тег статуса Motion Graphics */}
      <div className="hero-dojo__motion-tag">
        <span className="hero-dojo__motion-dot" />
        <span>КУМИТЭ КАМАЭ · {fighterMode === 'duel' ? 'ПОЕДИНОК 2 БОЙЦА' : 'СОЛО 3D'}</span>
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
              />
            ))}
          </div>
        </div>

        <div className="hero-dojo__motion-btns">
          <div className="hero-dojo__mode-seg" role="group" aria-label="Количество бойцов">
            <button
              type="button"
              className={fighterMode === 'solo' ? 'active' : ''}
              onClick={() => handleSwitchMode('solo')}
              title="1 каратист: выход в стойку кумитэ-камаэ"
            >
              <User size={12} /> 1 Боец
            </button>
            <button
              type="button"
              className={fighterMode === 'duel' ? 'active' : ''}
              onClick={() => handleSwitchMode('duel')}
              title="2 каратиста: выход в боевую стойку кумитэ"
            >
              <Users size={12} /> 2 Бойца
            </button>
          </div>

          <button
            type="button"
            className="hero-dojo__ctrl-icon-btn"
            onClick={() => setIsPlaying((p) => !p)}
            title={isPlaying ? 'Пауза' : 'Воспроизвести'}
          >
            {isPlaying ? <Pause size={13} /> : <Play size={13} />}
          </button>
          <button
            type="button"
            className="hero-dojo__ctrl-icon-btn"
            onClick={handleRestart}
            title="Повторить выход в стойку камаэ"
          >
            <RotateCcw size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}

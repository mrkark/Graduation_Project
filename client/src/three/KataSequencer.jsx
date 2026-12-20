import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import KaratekaLowpolyModel from './KaratekaLowpolyModel';
import TraditionalDojo from './TraditionalDojo';
import { animationRegistry } from './animationRegistry';
import { Camera, Zap, RotateCcw, Repeat, Play, Pause, AlertTriangle, ListOrdered, Compass, Maximize2, Minimize2, ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Непрерывный секвенсер Ката Шотокан (Kata Sequencer v4).
 * 
 * Особенности:
 * - Пошаговый разбор канонических движений Heian Shodan на базе точной MoCap-анимации.
 * - Извлечение точных подклипов шагов [startTime, endTime] из 60 FPS мастер-анимации.
 * - Полноразмерный непрерывный мастер-прогон всей формы с live-трекингом шагов.
 * - Отображение реальной траектории эмбусэна (H/I-форма) с кликабельными маркерами на татами.
 * - Маркеры боевого духа КИАЙ на 9-м и 17-м шагах.
 * - Интеллектуальная камера (следование за мастером или общий обзор додзё).
 * - Скраббинг времени, изменение скорости (0.5x, 1x, 1.5x, 2x), повтор и зацикливание шагов.
 */

import {
  ALL_KATA_SLUGS,
  resolveKataSlug,
  CANONICAL_EMBUSEN,
  HEIAN_SHODAN_CANONICAL_EVENTS,
  normalizeAngleDeg,
  parseStepOrientation,
  computeTrajectory,
} from './kataMotionUtils';

import {
  compileKataScenario,
  resolveComposedClip,
  TECHNIQUE_REGISTRY,
} from './kataCompositionEngine';

export {
  ALL_KATA_SLUGS,
  resolveKataSlug,
  CANONICAL_EMBUSEN,
  HEIAN_SHODAN_CANONICAL_EVENTS,
  normalizeAngleDeg,
  parseStepOrientation,
  computeTrajectory,
  compileKataScenario,
  resolveComposedClip,
  TECHNIQUE_REGISTRY,
};

/**
 * Интерактивная 3D-траектория эмбусэна на татами:
 * - Золотая каноническая линия между точками шагов
 * - Маркеры шагов с подсветкой текущего положения и точек КИАЙ
 * - Поддержка клика по маркеру для перехода к нужному шагу
 */
function EmbusenTrajectory({ points = [], currentIdx = 0, onSelectStep = null, events = [] }) {
  const linePoints = useMemo(() => {
    if (!points || points.length === 0) return [];
    return points.map((p) => new THREE.Vector3(p[0], 0.02, p[2]));
  }, [points]);

  const lineGeometry = useMemo(() => {
    if (linePoints.length < 2) return null;
    return new THREE.BufferGeometry().setFromPoints(linePoints);
  }, [linePoints]);

  return (
    <group>
      {lineGeometry && (
        <line geometry={lineGeometry}>
          <lineBasicMaterial color="#c5a059" opacity={0.65} transparent linewidth={2} />
        </line>
      )}
      {points.map((p, idx) => {
        const isCurrent = idx === currentIdx;
        const isKiai = Boolean(events[idx]?.kiai);
        const isYoi = Boolean(events[idx]?.isYoi || idx === 0 || idx === points.length - 1);
        const markerColor = isCurrent ? '#eef4fa' : (isKiai ? '#c93b32' : (isYoi ? '#ede6d8' : '#c8d6e6'));
        const markerRadius = isCurrent ? 0.085 : (isYoi ? 0.06 : 0.045);

        return (
          <mesh
            key={idx}
            position={[p[0], 0.025, p[2]]}
            rotation={[-Math.PI / 2, 0, 0]}
            onClick={(e) => {
              e.stopPropagation();
              if (onSelectStep) onSelectStep(idx);
            }}
          >
            <circleGeometry args={[markerRadius, 24]} />
            <meshBasicMaterial color={markerColor} opacity={isCurrent ? 0.95 : (isYoi ? 0.8 : 0.65)} transparent />
          </mesh>
        );
      })}
    </group>
  );
}

/**
 * Плавный кинематографический риг камеры с физическими границами Додзё:
 * - Исключает рывки, резкие скачки и непроизвольные сбросы ракурса.
 * - Ограничивает перемещение камеры (clamping): камера НЕ может вылететь за пределы додзё
 *   ни при автоматическом следовании, ни при ручном вращении/панорамировании (Задача 11).
 */
const DOJO_LIMITS = {
  minX: -7.2,
  maxX: 7.2,
  minZ: -7.2,
  maxZ: 7.2,
  minY: 0.25,
  maxY: 3.8,
  targetMinX: -4.8,
  targetMaxX: 4.8,
  targetMinZ: -4.8,
  targetMaxZ: 4.8,
  targetMinY: 0.4,
  targetMaxY: 1.8,
};

function SmoothCameraRig({ targetPosition, avatarRealPosRef, isFullMode, follow, hasStarted, controlsRef }) {
  useFrame((state, delta) => {
    if (!controlsRef.current) return;
    const controls = controlsRef.current;

    if (hasStarted && follow) {
      const currentPos = avatarRealPosRef?.current || targetPosition;

      if (currentPos) {
        const tx = currentPos[0];
        const tz = currentPos[2];
        const ty = 0.95;

        // Плавное слежение с естественной инерцией, чтобы боковое и продольное перемещение мастера по татами было отчетливо видно
        const factor = 1.0 - Math.exp(-2.2 * Math.min(delta, 0.1));
        const dx = (tx - controls.target.x) * factor;
        const dy = (ty - controls.target.y) * factor;
        const dz = (tz - controls.target.z) * factor;

        controls.target.x += dx;
        controls.target.y += dy;
        controls.target.z += dz;

        // Позиция камеры следует с мягким отставанием для выразительного параллакса перемещения
        state.camera.position.x += dx * 0.75;
        state.camera.position.y += dy * 0.75;
        state.camera.position.z += dz * 0.75;
      }
    }

    // Задача 11: жестко ограничиваем координаты камеры и фокуса в пределах стен и потолка Додзё
    controls.target.x = THREE.MathUtils.clamp(controls.target.x, DOJO_LIMITS.targetMinX, DOJO_LIMITS.targetMaxX);
    controls.target.y = THREE.MathUtils.clamp(controls.target.y, DOJO_LIMITS.targetMinY, DOJO_LIMITS.targetMaxY);
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, DOJO_LIMITS.targetMinZ, DOJO_LIMITS.targetMaxZ);

    state.camera.position.x = THREE.MathUtils.clamp(state.camera.position.x, DOJO_LIMITS.minX, DOJO_LIMITS.maxX);
    state.camera.position.y = THREE.MathUtils.clamp(state.camera.position.y, DOJO_LIMITS.minY, DOJO_LIMITS.maxY);
    state.camera.position.z = THREE.MathUtils.clamp(state.camera.position.z, DOJO_LIMITS.minZ, DOJO_LIMITS.maxZ);

    controls.update();
  });

  return null;
}

export default function KataSequencer({
  kataTitle = 'Хэйан Шодан',
  steps = [],
  height = 500,
  activeStepIndex = 0,
  onStepChange = null,
}) {
  const [hasStarted, setHasStarted] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(activeStepIndex);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLooping, setIsLooping] = useState(true);
  const [isContinuous, setIsContinuous] = useState(false);
  const [speed, setSpeed] = useState(1.0);
  const [cameraFollow, setCameraFollow] = useState(true);
  const [warningMessage, setWarningMessage] = useState(null);
  const [playbackMode, setPlaybackMode] = useState('steps'); // 'steps' | 'full'
  const kataSlug = useMemo(() => resolveKataSlug(kataTitle), [kataTitle]);
  const [kataJsonData, setKataJsonData] = useState(null);
  const [replayTrigger, setReplayTrigger] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(29.48);
  const [actualStepDurations, setActualStepDurations] = useState(null);
  const [scrubProgress, setScrubProgress] = useState(null);

  const controlsRef = useRef();
  const avatarRealPosRef = useRef([0, 0, 0]);
  const autoAdvanceTimeoutRef = useRef(null);

  const clearAutoAdvanceTimer = useCallback(() => {
    if (autoAdvanceTimeoutRef.current !== null) {
      clearTimeout(autoAdvanceTimeoutRef.current);
      autoAdvanceTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => () => clearAutoAdvanceTimer(), [clearAutoAdvanceTimer]);

  // Загружаем канонические метаданные ката из /kata_data/*.json
  useEffect(() => {
    if (!kataSlug) return;
    fetch(`/kata_data/${kataSlug}.json`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        setKataJsonData(data);
        if (data?.duration) setTotalDuration(data.duration);
      })
      .catch(() => {});
  }, [kataSlug]);

  // Синхронизация внешнего индекса шага: немедленный перезапуск одиночного действия
  useEffect(() => {
    if (activeStepIndex !== undefined && activeStepIndex !== currentIdx) {
      setCurrentIdx(activeStepIndex);
      setHasStarted(true);
      setIsPlaying(true);
      setReplayTrigger((prev) => prev + 1);
    }
  }, [activeStepIndex]);

  const rawJsonSteps = kataJsonData?.steps || kataJsonData?.events || [];

  // Единая компиляция сценария ката через kataCompositionEngine
  const composedScenario = useMemo(() => {
    const rawSteps = (steps && steps.length > 0) ? steps : rawJsonSteps;
    return compileKataScenario(rawSteps, kataSlug);
  }, [steps, rawJsonSteps, kataSlug]);

  useEffect(() => {
    if (composedScenario?.totalDuration > 0) {
      setTotalDuration(composedScenario.totalDuration);
    }
  }, [composedScenario?.totalDuration]);

  const composedSteps = composedScenario.steps;
  const embusenPoints = composedScenario.embusenPoints;
  const totalStepsCount = composedSteps.length || 21;

  useEffect(() => {
    setActualStepDurations(null);
  }, [kataSlug, composedSteps]);

  const handleStepDurationsResolved = useCallback((durations) => {
    if (Array.isArray(durations) && durations.length > 0) {
      setActualStepDurations(durations);
    }
  }, []);

  const { timelineSteps, actualTotalDuration } = useMemo(() => {
    if (!Array.isArray(composedSteps) || composedSteps.length === 0) {
      return { timelineSteps: [], actualTotalDuration: totalDuration || 29.48 };
    }
    let cum = 0;
    const nextSteps = composedSteps.map((st, idx) => {
      const resolvedDur = actualStepDurations && actualStepDurations[idx] > 0
        ? actualStepDurations[idx]
        : (st.duration || 2.0);
      const startTime = +cum.toFixed(3);
      cum += resolvedDur;
      const endTime = +cum.toFixed(3);
      return {
        ...st,
        duration: +resolvedDur.toFixed(3),
        startTime,
        endTime,
      };
    });
    return {
      timelineSteps: nextSteps,
      actualTotalDuration: Math.max(0.1, +cum.toFixed(2)),
    };
  }, [composedSteps, actualStepDurations, totalDuration]);

  const techniqueCount = useMemo(() => {
    const techs = composedSteps.filter((s) => !s.isYoi && !s.isYoiStart && !s.isYoiEnd);
    return techs.length > 0 ? techs.length : totalStepsCount;
  }, [composedSteps, totalStepsCount]);
  const currentStep = timelineSteps[currentIdx] || composedSteps[currentIdx] || {};
  const currentPosData = currentStep.position
    ? { position: currentStep.position, rotation: currentStep.rotation }
    : { position: [0, 0, 0], rotation: [0, 0, 0] };

  // Временной диапазон текущего шага в канонической анимации Ката
  const kataTimeRange = useMemo(() => {
    const sTime = currentStep.mocapStartTime !== undefined ? currentStep.mocapStartTime : currentStep.startTime;
    const eTime = currentStep.mocapEndTime !== undefined ? currentStep.mocapEndTime : currentStep.endTime;
    if (sTime !== undefined && eTime !== undefined) {
      return [sTime, eTime];
    }
    return null;
  }, [currentStep]);

  // Длительность текущего шага в секундах
  const stepDurationSec = useMemo(() => {
    if (currentStep.duration !== undefined) {
      return Number(currentStep.duration).toFixed(2);
    }
    return (currentStep.Duration || 2.0).toFixed(2);
  }, [currentStep]);

  // Ката всегда собирается из библиотеки клипов (composed)
  const effectiveExecutionMode = 'composed';

  // При первом переходе из стойки Йой к изучению ката однократно плавно фокусируем мастера
  useEffect(() => {
    if (hasStarted && controlsRef.current) {
      const pos = currentPosData.position;
      controlsRef.current.target.set(pos[0], 0.95, pos[2]);
      controlsRef.current.update();
    }
  }, [hasStarted]);

  const selectStep = useCallback((idx) => {
    clearAutoAdvanceTimer();
    setCurrentIdx(idx);
    setHasStarted(true);
    setIsPlaying(true);
    setScrubProgress(null);
    setReplayTrigger((prev) => prev + 1);
    if (onStepChange) onStepChange(idx);
  }, [onStepChange, clearAutoAdvanceTimer]);

  const handleStepEnd = useCallback(() => {
    if (playbackMode === 'full') {
      if (currentIdx < totalStepsCount - 1) {
        // Мгновенный бесшовный переход между шагами без искусственных пауз:
        // создает органичную непрерывную анимацию ката
        selectStep(currentIdx + 1);
      } else if (isLooping) {
        setCurrentTime(0);
        selectStep(0);
      } else {
        setIsPlaying(false);
        setCurrentTime(actualTotalDuration);
      }
    } else if (playbackMode === 'steps') {
      if (isContinuous && !isLooping) {
        if (currentIdx < totalStepsCount - 1) {
          // При включенном непрерывном автопереходе выдерживаем естественную паузу фиксации удара (кимэ)
          clearAutoAdvanceTimer();
          autoAdvanceTimeoutRef.current = setTimeout(() => {
            autoAdvanceTimeoutRef.current = null;
            selectStep(currentIdx + 1);
          }, 240);
        } else {
          setIsPlaying(false);
          setIsContinuous(false);
        }
      } else if (!isLooping) {
        setIsPlaying(false);
      }
    }
  }, [playbackMode, isLooping, isContinuous, currentIdx, totalStepsCount, selectStep, actualTotalDuration, clearAutoAdvanceTimer]);

  // Синхронизация времени в реальном времени при полном мастер-прогоне
  const handleTimeUpdate = useCallback((time, dur, rootPos) => {
    if (rootPos) {
      avatarRealPosRef.current = rootPos;
    }

    if (dur > 0 && currentIdx >= 0 && composedSteps.length > 0) {
      const knownDur = actualStepDurations?.[currentIdx];
      if (!knownDur || Math.abs(knownDur - dur) > 0.02) {
        setActualStepDurations((prev) => {
          const base = Array.isArray(prev) && prev.length === composedSteps.length
            ? [...prev]
            : composedSteps.map((s) => s.duration || 2.0);
          if (Math.abs((base[currentIdx] || 0) - dur) <= 0.02) return prev;
          base[currentIdx] = +dur.toFixed(3);
          return base;
        });
      }
    }

    if (playbackMode === 'full') {
      // Режим клиповой композиции (composed):
      // time - локальное время клипа текущего шага, суммируем с базовым startTime шага
      const step = timelineSteps[currentIdx];
      const stepBaseTime = step?.startTime || 0;
      const globalTime = Math.min(actualTotalDuration, +(stepBaseTime + time).toFixed(2));
      setCurrentTime(globalTime);
    } else {
      setCurrentTime(time);
    }
  }, [playbackMode, timelineSteps, composedSteps, actualStepDurations, currentIdx, actualTotalDuration]);

  function resetCamera() {
    if (controlsRef.current) {
      controlsRef.current.reset();
      const pos = currentPosData.position || [0, 0, 0];
      controlsRef.current.target.set(pos[0], 0.95, pos[2]);
      controlsRef.current.update();
    }
  }

  const isCurrentKiai = Boolean(currentStep.kiai);
  const stageRootRef = useRef(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = useCallback(() => {
    const next = !isFullscreen;
    setIsFullscreen(next);
    if (next) {
      stageRootRef.current?.requestFullscreen?.().catch(() => {});
    } else if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  }, [isFullscreen]);

  useEffect(() => {
    function handleFsChange() {
      if (!document.fullscreenElement) {
        setIsFullscreen((prev) => (prev ? false : prev));
      }
    }
    function handleKeyDown(e) {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) {
        return;
      }
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
        if (document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => {});
        }
      } else if (isFullscreen && e.key === 'ArrowLeft') {
        e.preventDefault();
        selectStep(Math.max(0, currentIdx - 1));
      } else if (isFullscreen && e.key === 'ArrowRight') {
        e.preventDefault();
        selectStep(Math.min(totalStepsCount - 1, currentIdx + 1));
      } else if (isFullscreen && e.code === 'Space') {
        e.preventDefault();
        if (!hasStarted) {
          setHasStarted(true);
          if (composedSteps.length > 0) selectStep(0);
          else setIsPlaying(true);
        } else {
          setScrubProgress(null);
          setIsPlaying((p) => !p);
        }
      }
    }
    document.addEventListener('fullscreenchange', handleFsChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullscreen, currentIdx, totalStepsCount, selectStep, hasStarted, composedSteps.length]);

  useEffect(() => {
    if (!isFullscreen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isFullscreen]);

  return (
    <div
      ref={stageRootRef}
      style={isFullscreen ? {
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        width: '100vw',
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        background: '#0b1017',
        borderRadius: 0,
        overflow: 'hidden',
        border: '1px solid #243244',
      } : {
        position: 'relative',
        width: '100%',
        background: '#0b1017',
        borderRadius: 8,
        overflow: 'hidden',
        border: '1px solid #243244',
        boxShadow: '0 8px 32px rgba(0,0,0,0.65)',
      }}
    >
      {/* 3D Сцена Додзё */}
      <div style={isFullscreen ? { width: '100%', flex: 1, minHeight: 0, position: 'relative' } : { width: '100%', height, position: 'relative' }}>
        <Canvas
          shadows
          dpr={[1, 1.5]}
          camera={{ position: [0.0, 1.5, 3.8], fov: 42 }}
          gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
        >
          <color attach="background" args={['#1c1610']} />
          <ambientLight intensity={0.95} color="#fff5e6" />
          <directionalLight
            position={[3.5, 6.0, 3.5]}
            intensity={1.85}
            color="#fff6e5"
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-bias={-0.0002}
          />
          <directionalLight position={[-3.5, 3.5, -2.5]} intensity={0.95} color="#eef4fa" />

          {/* Традиционное деревянное додзё и татами */}
          <TraditionalDojo />

          {/* Аватар мастера Шотокан: в стойке Йой до старта (Задача 9), далее клиповая композиция/MoCap */}
          <KaratekaLowpolyModel
            role="tori"
            kataMode={hasStarted}
            stance={!hasStarted ? 'ready' : (currentStep.stance || 'ready')}
            stepClip={!hasStarted ? null : currentStep.clipName}
            blendDuration={0.12}
            kataExecutionMode={effectiveExecutionMode}
            kataClipName={kataSlug}
            kataTimeRange={kataTimeRange}
            kataScrubProgress={scrubProgress}
            speed={speed}
            isPlaying={hasStarted && isPlaying}
            isLooping={playbackMode === 'steps' ? (isLooping && !isContinuous) : false}
            replayTrigger={replayTrigger}
            currentStep={currentStep}
            prevStep={timelineSteps[currentIdx - 1] || composedSteps[currentIdx - 1] || null}
            steps={composedSteps}
            onStepDurationsResolved={handleStepDurationsResolved}
            position={[0, 0, 0]}
            rotation={[0, 0, 0]}
            onStepEnd={handleStepEnd}
            onTimeUpdate={handleTimeUpdate}
          />

          <ContactShadows
            position={[0, 0.01, 0]}
            opacity={0.6}
            scale={6.5}
            blur={1.5}
            far={3.0}
            resolution={256}
          />

          <SmoothCameraRig
            targetPosition={currentPosData.position}
            avatarRealPosRef={avatarRealPosRef}
            isFullMode={false}
            follow={cameraFollow}
            hasStarted={hasStarted}
            controlsRef={controlsRef}
          />

          <OrbitControls
            ref={controlsRef}
            minDistance={1.2}
            maxDistance={6.4}
            maxPolarAngle={Math.PI / 2 - 0.06}
            minPolarAngle={0.12}
            enablePan
            enableDamping
            dampingFactor={0.08}
          />
        </Canvas>

        {/* Оверлей приглашения к началу изучения в стойке Йой */}
        {!hasStarted && currentIdx === 0 && (
          <div
            style={{
              position: 'absolute',
              bottom: 24,
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 20,
              pointerEvents: 'auto',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 8,
              textAlign: 'center',
            }}
          >
            <div
              style={{
                background: 'rgba(12, 10, 8, 0.92)',
                backdropFilter: 'blur(10px)',
                border: '1.5px solid var(--color-gold, #c5a059)',
                borderRadius: 12,
                padding: '12px 24px',
                boxShadow: '0 8px 32px rgba(0,0,0,0.7)',
              }}
            >
              <div style={{ fontSize: '0.85rem', color: 'var(--color-gold, #c5a059)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 }}>
                Начало формы · Поклон Рэй
              </div>
              <div style={{ fontSize: '0.84rem', color: '#fff', marginBottom: 10 }}>
                Мастер готов. Нажмите для поклона Рэй и начала изучения формы:
              </div>
              <button
                className="btn btn-primary"
                onClick={() => {
                  setHasStarted(true);
                  if (composedSteps.length > 0) {
                    selectStep(0); // Начинаем форму с полного поклона Рэй (Хэйко -> Мусуби -> Рэй -> Хэйко)
                  } else {
                    setIsPlaying(true);
                  }
                }}
                style={{
                  padding: '8px 24px',
                  fontSize: '0.92rem',
                  fontWeight: 700,
                  background: 'linear-gradient(135deg, #c5a059, #dfba73)',
                  color: '#1a140b',
                  border: 'none',
                  borderRadius: 8,
                  cursor: 'pointer',
                  boxShadow: '0 4px 16px rgba(197, 160, 89, 0.4)',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Play size={15} fill="currentColor" /> Начать изучение (Поклон Рэй)
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Кнопки камеры и полноэкранного режима справа сверху (без текстовой плашки слева) */}
        <div
          style={{
            position: 'absolute',
            top: 12,
            left: 12,
            right: 12,
            display: 'flex',
            justifyContent: 'flex-end',
            alignItems: 'flex-start',
            pointerEvents: 'none',
            zIndex: 10,
          }}
        >
          {/* Быстрые кнопки камеры и полноэкранного режима */}
          <div
            style={{
              display: 'flex',
              gap: 6,
              pointerEvents: 'auto',
            }}
          >
            <button
              type="button"
              onClick={() => setCameraFollow(!cameraFollow)}
              style={{
                background: 'rgba(13, 11, 9, 0.9)',
                backdropFilter: 'blur(8px)',
                border: cameraFollow ? '1px solid #d2a84e' : '1px solid #3a2c1e',
                borderRadius: 2,
                padding: '6px 10px',
                color: cameraFollow ? '#d2a84e' : '#a8a29e',
                fontSize: '0.74rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
              title="Переключить слежение камеры за мастером"
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Camera size={13} /> {cameraFollow ? 'Слежение' : 'Статика'}</span>
            </button>
            <button
              type="button"
              onClick={resetCamera}
              style={{
                background: 'rgba(13, 11, 9, 0.9)',
                backdropFilter: 'blur(8px)',
                border: '1px solid #3a2c1e',
                borderRadius: 2,
                padding: '6px 10px',
                color: '#efe6d5',
                fontSize: '0.74rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
              title="Сбросить ракурс камеры"
            >
              Сброс
            </button>
            <button
              type="button"
              data-testid="kata-fullscreen-toggle"
              onClick={toggleFullscreen}
              style={{
                background: isFullscreen ? '#c93b32' : 'rgba(17, 24, 34, 0.94)',
                backdropFilter: 'blur(8px)',
                border: isFullscreen ? '1px solid #e0473f' : '1px solid #c8d6e6',
                borderRadius: 6,
                padding: '6px 11px',
                color: isFullscreen ? '#ffffff' : '#c8d6e6',
                fontSize: '0.74rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
              title={isFullscreen ? 'Свернуть из полноэкранного режима (Esc)' : 'Открыть демонстрацию во весь экран'}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                {isFullscreen ? 'Свернуть' : 'Во весь экран'}
              </span>
            </button>
          </div>
        </div>

        {/* Индикатор предупреждений */}
        {warningMessage && (
          <div
            style={{
              position: 'absolute',
              bottom: 16,
              left: 14,
              right: 14,
              background: 'rgba(217, 119, 6, 0.94)',
              color: '#fff',
              padding: '8px 14px',
              borderRadius: 8,
              fontSize: '0.8rem',
              maxWidth: 600,
              boxShadow: '0 4px 12px rgba(0,0,0,0.6)',
              zIndex: 10,
            }}
          >
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><AlertTriangle size={15} color='#f59e0b' /> Зафиксировано требование:</strong> {warningMessage}
          </div>
        )}
      </div>

      {/* Панель управления 3D-воспроизведением (Стиль Будо-минимализм) */}
      <div style={{ background: '#111822', padding: '12px 16px', borderTop: '1px solid #243244', flexShrink: 0 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
          {/* Режимы: Пошагово / Всё ката */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: 4, background: '#0b1017', border: '1px solid #243244', padding: 3, borderRadius: 6 }}>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  clearAutoAdvanceTimer();
                  setPlaybackMode('steps');
                  setHasStarted(true);
                  setIsPlaying(true);
                  setScrubProgress(null);
                  setReplayTrigger((prev) => prev + 1);
                }}
                style={{
                  padding: '5px 12px',
                  fontSize: '0.8rem',
                  borderRadius: 5,
                  border: playbackMode === 'steps' ? '1px solid #c8d6e6' : '1px solid transparent',
                  background: playbackMode === 'steps' ? 'rgba(156, 177, 201, 0.16)' : 'transparent',
                  color: playbackMode === 'steps' ? '#c8d6e6' : '#74859a',
                  fontWeight: playbackMode === 'steps' ? 700 : 500,
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><ListOrdered size={13} /> Пошагово</span>
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  clearAutoAdvanceTimer();
                  setPlaybackMode('full');
                  setIsContinuous(false);
                  setHasStarted(true);
                  setIsPlaying(true);
                  setCurrentIdx(0);
                  if (onStepChange) onStepChange(0);
                  setCurrentTime(0);
                  setScrubProgress(null);
                  setReplayTrigger((prev) => prev + 1);
                }}
                style={{
                  padding: '5px 12px',
                  fontSize: '0.8rem',
                  borderRadius: 5,
                  border: playbackMode === 'full' ? '1px solid #c93b32' : '1px solid transparent',
                  background: playbackMode === 'full' ? 'rgba(201, 59, 50, 0.2)' : 'transparent',
                  color: playbackMode === 'full' ? '#ff9e96' : '#74859a',
                  fontWeight: playbackMode === 'full' ? 700 : 500,
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Zap size={13} /> Всё ката</span>
              </button>
            </div>

            {/* Навигация по шагам в полноэкранном режиме */}
            {isFullscreen && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 4 }}>
                <button
                  type="button"
                  className="btn"
                  disabled={currentIdx <= 0}
                  onClick={() => selectStep(Math.max(0, currentIdx - 1))}
                  style={{
                    padding: '5px 10px',
                    fontSize: '0.8rem',
                    borderRadius: 6,
                    background: '#0b1017',
                    border: '1px solid #243244',
                    color: '#eef2f6',
                    opacity: currentIdx <= 0 ? 0.45 : 1,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                  title="Предыдущий шаг (←)"
                >
                  <ChevronLeft size={14} /> Пред.
                </button>
                <select
                  value={currentIdx}
                  onChange={(e) => selectStep(Number(e.target.value))}
                  style={{
                    background: '#0b1017',
                    border: '1px solid #c8d6e6',
                    borderRadius: 6,
                    color: '#c8d6e6',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    padding: '5px 8px',
                    maxWidth: 220,
                    cursor: 'pointer',
                  }}
                  aria-label="Выбор шага ката"
                >
                  {composedSteps.map((st, idx) => {
                    const label = st.isYoiStart
                      ? 'Нач: Поклон Рэй'
                      : st.isYoiEnd
                      ? 'Кон: Поклон Рэй'
                      : `${st.techniqueNumber || idx}. ${st.technique || st.title || 'Шаг'}`;
                    return (
                      <option key={idx} value={idx}>
                        {label}
                      </option>
                    );
                  })}
                </select>
                <button
                  type="button"
                  className="btn"
                  disabled={currentIdx >= totalStepsCount - 1}
                  onClick={() => selectStep(Math.min(totalStepsCount - 1, currentIdx + 1))}
                  style={{
                    padding: '5px 10px',
                    fontSize: '0.8rem',
                    borderRadius: 6,
                    background: '#0b1017',
                    border: '1px solid #243244',
                    color: '#eef2f6',
                    opacity: currentIdx >= totalStepsCount - 1 ? 0.45 : 1,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                  title="Следующий шаг (→)"
                >
                  След. <ChevronRight size={14} />
                </button>
              </div>
            )}
          </div>

          {/* Кнопки воспроизведения, паузы и повтора */}
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              style={{ minWidth: 140, padding: '6px 14px', fontSize: '0.85rem' }}
              onClick={() => {
                clearAutoAdvanceTimer();
                setScrubProgress(null);
                if (!hasStarted) {
                  setHasStarted(true);
                  if (composedSteps.length > 0) {
                    selectStep(0);
                  } else {
                    setIsPlaying(true);
                  }
                } else {
                  if (playbackMode === 'full' && currentTime >= actualTotalDuration - 0.1) {
                    setCurrentIdx(0);
                    if (onStepChange) onStepChange(0);
                    setCurrentTime(0);
                    setReplayTrigger((prev) => prev + 1);
                    setIsPlaying(true);
                  } else {
                    setIsPlaying(!isPlaying);
                  }
                }
              }}
            >
              {!hasStarted ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <Play size={13} fill="currentColor" /> Начать изучение
                </span>
              ) : isPlaying ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <Pause size={13} fill="currentColor" /> Пауза
                </span>
              ) : (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <Play size={13} fill="currentColor" /> Воспроизвести
                </span>
              )}
            </button>
            <button
              type="button"
              className="btn"
              style={{ padding: '6px 12px', fontSize: '0.85rem' }}
              onClick={() => {
                clearAutoAdvanceTimer();
                setScrubProgress(null);
                setHasStarted(true);
                setIsPlaying(true);
                if (playbackMode === 'full') {
                  setCurrentIdx(0);
                  if (onStepChange) onStepChange(0);
                  setCurrentTime(0);
                }
                setReplayTrigger((prev) => prev + 1);
              }}
              title="Повторить текущее движение с начала"
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><RotateCcw size={13} /> С начала</span>
            </button>
            {/* Кнопка "В стойку Йой" (Задача 12) — стабильно присутствует, исключая скачки верстки (Задача 13) */}
            <button
              type="button"
              className="btn"
              style={{
                padding: '6px 12px',
                fontSize: '0.85rem',
                color: hasStarted ? '#c5a059' : 'rgba(197, 160, 89, 0.4)',
                borderColor: hasStarted ? 'rgba(197, 160, 89, 0.4)' : 'rgba(255, 255, 255, 0.1)',
                opacity: hasStarted ? 1 : 0.45,
                pointerEvents: hasStarted ? 'auto' : 'none',
              }}
              onClick={() => {
                clearAutoAdvanceTimer();
                setHasStarted(false);
                setIsPlaying(false);
                setIsContinuous(false);
                setCurrentIdx(0);
                setScrubProgress(null);
                setCurrentTime(0);
                if (onStepChange) onStepChange(0);
                if (controlsRef.current) {
                  controlsRef.current.target.set(0, 0.95, 0);
                  controlsRef.current.update();
                }
              }}
              title="Вернуться к началу формы"
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Compass size={13} /> К началу формы</span>
            </button>
            {playbackMode === 'steps' && (
              <button
                type="button"
                className="btn"
                data-testid="kata-continuous-toggle"
                style={{
                  padding: '6px 12px',
                  fontSize: '0.85rem',
                  border: isContinuous ? '1px solid #10b981' : '1px solid rgba(255, 255, 255, 0.16)',
                  background: isContinuous ? 'rgba(16, 185, 129, 0.18)' : undefined,
                  color: isContinuous ? '#6ee7b7' : 'var(--color-text-muted, #a0a0a0)',
                  fontWeight: isContinuous ? 700 : 500,
                }}
                onClick={() => {
                  clearAutoAdvanceTimer();
                  const next = !isContinuous;
                  setIsContinuous(next);
                  if (next) {
                    setIsLooping(false);
                    setScrubProgress(null);
                    setHasStarted(true);
                    setIsPlaying(true);
                    if (!hasStarted || currentIdx >= totalStepsCount - 1) {
                      selectStep(0);
                    } else {
                      setReplayTrigger((prev) => prev + 1);
                    }
                  }
                }}
                title={isContinuous ? 'Непрерывный автопереход по шагам включен' : 'Включить непрерывный автопереход от шага к шагу'}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <Play size={13} fill={isContinuous ? 'currentColor' : 'none'} /> Непрерывно
                </span>
              </button>
            )}
            <button
              type="button"
              className="btn"
              data-testid="kata-loop-toggle"
              style={{
                padding: '6px 12px',
                fontSize: '0.85rem',
                border: isLooping ? '1px solid var(--color-gold, #c5a059)' : '1px solid rgba(255, 255, 255, 0.16)',
                background: isLooping ? 'rgba(197, 160, 89, 0.16)' : undefined,
                color: isLooping ? 'var(--color-gold, #c5a059)' : 'var(--color-text-muted, #a0a0a0)',
                fontWeight: isLooping ? 700 : 500,
              }}
              onClick={() => {
                clearAutoAdvanceTimer();
                const next = !isLooping;
                setIsLooping(next);
                if (next) {
                  setIsContinuous(false);
                  setScrubProgress(null);
                  setHasStarted(true);
                  setIsPlaying(true);
                }
              }}
              title={
                playbackMode === 'full'
                  ? (isLooping ? 'Непрерывный повтор всего ката по кругу включен' : 'Повторять всё ката по кругу')
                  : (isLooping ? 'Зацикливание текущего шага включено' : 'Включить зацикливание текущего шага')
              }
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Repeat size={13} /> Зациклить</span>
            </button>
          </div>

          {/* Селектор скорости (Slow-Mo / Fast) — Задача 10: четкий контрастный дизайн, без "черного на черном" */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: '0.8rem', color: '#cbd5e1', marginRight: 2, fontWeight: 600 }}>Скорость:</span>
            {[0.5, 1.0, 1.5, 2.0].map((s) => {
              const isActive = speed === s;
              return (
                <button
                  key={s}
                  type="button"
                  style={{
                    padding: '5px 10px',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    borderRadius: 6,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    border: isActive ? '1px solid #c8d6e6' : '1px solid rgba(255, 255, 255, 0.2)',
                    background: isActive ? '#c5a059' : 'rgba(255, 255, 255, 0.08)',
                    color: isActive ? '#14110b' : '#f1f5f9',
                    boxShadow: isActive ? '0 0 10px rgba(197, 160, 89, 0.5)' : 'none',
                  }}
                  onClick={() => setSpeed(s)}
                >
                  {s}x
                </button>
              );
            })}
          </div>
        </div>

        {/* Слайдер таймлайна в режиме полного ката */}
        {playbackMode === 'full' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 10 }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--color-text-muted, #a0a0a0)', minWidth: 44 }}>
              {Math.min(currentTime, actualTotalDuration).toFixed(1)}с
            </span>
            <input
              type="range"
              min="0"
              max={actualTotalDuration}
              step="0.05"
              value={Math.min(currentTime, actualTotalDuration)}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                setCurrentTime(val);
                // Поиск шага по времени в режиме клиповой композиции с реальными длительностями клипов
                const targetIdx = timelineSteps.findIndex((s) => val >= s.startTime && val <= s.endTime);
                const activeIdx = targetIdx !== -1 ? targetIdx : (val < (timelineSteps[0]?.startTime || 0) ? 0 : Math.max(0, timelineSteps.length - 1));
                if (activeIdx !== currentIdx) {
                  setCurrentIdx(activeIdx);
                  if (onStepChange) onStepChange(activeIdx);
                }
                const activeStep = timelineSteps[activeIdx];
                const stepDuration = activeStep?.duration || 1.0;
                const stepProgress = stepDuration > 0 ? (val - (activeStep.startTime || 0)) / stepDuration : 0;
                setScrubProgress(Math.max(0, Math.min(1, stepProgress)));
              }}
              style={{ flex: 1, accentColor: 'var(--color-gold, #c5a059)', cursor: 'pointer' }}
            />
            <span style={{ fontSize: '0.78rem', color: 'var(--color-text-muted, #a0a0a0)', minWidth: 44, textAlign: 'right' }}>
              {actualTotalDuration.toFixed(1)}с
            </span>
          </div>
        )}
      </div>
    </div>
  );
}


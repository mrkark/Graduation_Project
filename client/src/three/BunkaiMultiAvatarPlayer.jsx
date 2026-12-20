import {
  Trophy, Swords, MapPin, Target, Shield, AlertTriangle,
  Ruler, Compass, CheckCircle2, RotateCcw, Play, Pause,
  ChevronLeft, ChevronRight, Zap, Eye, Footprints, Sliders, ListOrdered,
  Maximize2, Minimize2
} from 'lucide-react';
import React, { useState, useRef, useMemo, useEffect, useLayoutEffect, useCallback } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import MultiAvatarModel from './MultiAvatarModel';
import TraditionalDojo from './TraditionalDojo';
import BunkaiVisualAids from './BunkaiVisualAids';
import BunkaiMotionControlPanel from './BunkaiMotionControlPanel';
import {
  HEIAN_SHODAN_BUNKAI_18_STEPS,
  CANONICAL_BUNKAI_EPISODES,
  normalizeBunkaiEpisode,
  computeAvatarPlacement,
  chainBunkaiEpisodes,
  resolveBunkaiClip,
  isTechniqueStationary,
  SHOTOKAN_STANCES,
} from './bunkaiScenarioEngine';
import { resolveBodyInteractions } from './bodyColliderSystem';
import { animationRegistry } from './animationRegistry';

export const BUNKAI_ATTACK_STRIKES = [
  { value: 'oi_zuki_right', label: 'Ой-цуки (Прямой выпад кулаком вперед)' },
  { value: 'gyaku_zuki_right', label: 'Гяку-цуки (Реверсивный удар кулаком)' },
  { value: 'gyaku_zuki_left', label: 'Гяку-цуки левой рукой' },
  { value: 'choku_zuki', label: 'Чоку-цуки (Прямой удар на месте)' },
  { value: 'kizami_zuki', label: 'Кизами-цуки (Встречный джеб)' },
  { value: 'mae_geri_right', label: 'Маэ-гэри (Прямой удар правой ногой)' },
  { value: 'mae_geri_left', label: 'Маэ-гэри левой (Прямой удар ногой)' },
  { value: 'mawashi_geri', label: 'Маваси-гэри (Круговой удар ногой)' },
  { value: 'yoko_geri', label: 'Ёко-гэри (Боковой пробивающий удар)' },
  { value: 'ushiro_geri', label: 'Усиро-гэри (Удар пяткой назад)' },
  { value: 'uraken_uchi', label: 'Уракэн-учи (Бэкфист в висок)' },
  { value: 'tetsui_uchi', label: 'Тэтцуи-учи (Удар-молот)' },
  { value: 'empi_uchi', label: 'Эмпи-учи (Сокрушительный удар локтем)' },
  { value: 'shuto_uchi', label: 'Сюто-учи (Секущий удар ребром ладони)' },
  { value: 'hook', label: 'Хук / Боковой с размаха' },
  { value: 'ren_zuki', label: 'Рэн-цуки (Двойка кулаками)' },
  { value: 'sanbon_zuki', label: 'Санбон-цуки (Тройной пробивающий)' },
  { value: 'rei_bow', label: 'Поклон Рэй (Хэйко → Мусуби → Поклон → Хэйко)' },
];

export const BUNKAI_DEFENSE_BLOCKS = [
  { value: 'age_uke_right', label: 'Гяку Агэ-укэ (правой рукой, без захвата)' },
  { value: 'age_uke_left', label: 'Агэ-укэ левой рукой' },
  { value: 'soto_uke', label: 'Сото-укэ (Блок снаружи-внутрь)' },
  { value: 'uchi_uke', label: 'Ути-укэ (Блок изнутри-наружу)' },
  { value: 'gedan_barai_left', label: 'Гэдан-барай (Нижний смет)' },
  { value: 'gedan_barai_right', label: 'Гэдан-барай правой рукой' },
  { value: 'shuto_uke', label: 'Сюто-укэ (Блок ребром ладони)' },
  { value: 'manji_uke', label: 'Манджи-укэ (Двойной блок)' },
  { value: 'gyaku_zuki_right', label: 'Контрудар Гяку-цуки (Реверсивный)' },
  { value: 'mae_geri_right', label: 'Контрудар Маэ-гэри (Навстречу)' },
  { value: 'empi_uchi', label: 'Контрудар Эмпи-учи (Локтем)' },
  { value: 'uraken_uchi', label: 'Контрудар Уракэн-учи (Бэкфист)' },
  { value: 'deashi_harai', label: 'Дэаси-харай (Сметающая подсечка)' },
  { value: 'ippon_seoi_nage', label: 'Иппон Сэои-нагэ (Бросок через плечо)' },
  { value: 'rei_bow', label: 'Поклон Рэй (Хэйко → Мусуби → Поклон → Хэйко)' },
];

// Физические границы Додзё в симуляции бункай
const BUNKAI_DOJO_LIMITS = {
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

function BunkaiPlaybackClock({
  isPlaying,
  speed,
  duration,
  phraseRef,
  phraseStepRef,
  zanshinTimerRef,
  isLoopingStep,
  autoAdvance,
  currentStepIdx,
  totalSteps,
  replayTrigger,
  onStepComplete,
  onLoopRestart,
  onAutoAdvance,
}) {
  const lastStepRef = useRef(currentStepIdx);
  const lastReplayRef = useRef(replayTrigger);

  // Сброс фазы происходит строго внутри <Canvas> в одном R3F-коммите с MultiAvatarModel,
  // чтобы модели никогда не читали phrase = 0 со старыми координатами предыдущего шага
  useLayoutEffect(() => {
    const stepChanged = lastStepRef.current !== currentStepIdx;
    const replayChanged = lastReplayRef.current !== replayTrigger;
    if (stepChanged || replayChanged) {
      lastStepRef.current = currentStepIdx;
      lastReplayRef.current = replayTrigger;
      phraseRef.current = 0;
      zanshinTimerRef.current = 0;
      if (phraseStepRef) phraseStepRef.current = currentStepIdx;
    }
  }, [currentStepIdx, replayTrigger, phraseRef, phraseStepRef, zanshinTimerRef]);

  useFrame((_, delta) => {
    if (!isPlaying) return;
    if (phraseStepRef && phraseStepRef.current !== currentStepIdx) return;
    const dt = Math.min(Math.max(delta, 0), 0.05);
    const dur = Math.max(1.8, duration || 2.4);

    if (phraseRef.current < 1.0) {
      const nextPhrase = Math.min(1.0, phraseRef.current + (dt * speed) / dur);
      phraseRef.current = nextPhrase;
      if (nextPhrase >= 1.0) {
        onStepComplete();
      }
    } else if (isLoopingStep) {
      zanshinTimerRef.current += dt * speed;
      if (zanshinTimerRef.current >= 0.6) {
        zanshinTimerRef.current = 0;
        phraseRef.current = 0;
        onLoopRestart();
      }
    } else if (autoAdvance) {
      zanshinTimerRef.current += dt * speed;
      if (zanshinTimerRef.current >= 1.4) {
        zanshinTimerRef.current = 0;
        onAutoAdvance(currentStepIdx, totalSteps);
      }
    }
  });
  return null;
}

const INITIAL_CAMERA_CONFIG = { position: [2.15, 1.52, 2.65], fov: 38 };

function BunkaiCameraRig({ controlsRef, rootsRef }) {
  const isUserDraggingRef = useRef(false);
  const smoothedFocusRef = useRef(new THREE.Vector3(0, 0.95, 0));
  const initializedRef = useRef(false);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return undefined;
    const onStart = () => { isUserDraggingRef.current = true; };
    const onEnd = () => {
      isUserDraggingRef.current = false;
      smoothedFocusRef.current.copy(controls.target);
    };
    controls.addEventListener('start', onStart);
    controls.addEventListener('end', onEnd);
    return () => {
      controls.removeEventListener('start', onStart);
      controls.removeEventListener('end', onEnd);
    };
  }, [controlsRef]);

  useFrame((state, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (rootsRef?.current?.tori && rootsRef?.current?.uke1 && !isUserDraggingRef.current) {
      const t = rootsRef.current.tori;
      const u = rootsRef.current.uke1;
      const midX = (t[0] + u[0]) * 0.5;
      const midZ = (t[2] + u[2]) * 0.5;

      if (!initializedRef.current) {
        initializedRef.current = true;
        const dx = midX - controls.target.x;
        const dz = midZ - controls.target.z;
        controls.target.set(midX, 0.95, midZ);
        state.camera.position.x += dx;
        state.camera.position.z += dz;
        smoothedFocusRef.current.set(midX, 0.95, midZ);
      } else {
        const dt = Math.min(Math.max(delta, 0), 0.05);
        const alpha = 1 - Math.exp(-3.0 * dt);
        const nextX = THREE.MathUtils.lerp(smoothedFocusRef.current.x, midX, alpha);
        const nextZ = THREE.MathUtils.lerp(smoothedFocusRef.current.z, midZ, alpha);
        const dx = nextX - controls.target.x;
        const dz = nextZ - controls.target.z;
        smoothedFocusRef.current.set(nextX, 0.95, nextZ);
        if (Math.abs(dx) > 1e-5 || Math.abs(dz) > 1e-5) {
          controls.target.x += dx;
          controls.target.z += dz;
          state.camera.position.x += dx;
          state.camera.position.z += dz;
        }
      }
    }

    controls.target.x = THREE.MathUtils.clamp(controls.target.x, BUNKAI_DOJO_LIMITS.targetMinX, BUNKAI_DOJO_LIMITS.targetMaxX);
    controls.target.y = THREE.MathUtils.clamp(controls.target.y, BUNKAI_DOJO_LIMITS.targetMinY, BUNKAI_DOJO_LIMITS.targetMaxY);
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, BUNKAI_DOJO_LIMITS.targetMinZ, BUNKAI_DOJO_LIMITS.targetMaxZ);

    state.camera.position.x = THREE.MathUtils.clamp(state.camera.position.x, BUNKAI_DOJO_LIMITS.minX, BUNKAI_DOJO_LIMITS.maxX);
    state.camera.position.y = THREE.MathUtils.clamp(state.camera.position.y, BUNKAI_DOJO_LIMITS.minY, BUNKAI_DOJO_LIMITS.maxY);
    state.camera.position.z = THREE.MathUtils.clamp(state.camera.position.z, BUNKAI_DOJO_LIMITS.minZ, BUNKAI_DOJO_LIMITS.maxZ);
  });
  return null;
}

// Вспомогательное переключение стороны стойки (Левая ⇄ Правая)
function toggleStanceSide(st, defaultSt) {
  const current = st || defaultSt || 'zenkutsu_dachi_left';
  if (current.includes('left')) return current.replace('left', 'right');
  if (current.includes('right')) return current.replace('right', 'left');
  if (current === 'zenkutsu') return 'zenkutsu_dachi_right';
  if (current === 'kokutsu') return 'kokutsu_dachi_right';
  if (current === 'fudo' || current === 'fudo_dachi') return 'fudo_dachi_right';
  if (current === 'fudo_dachi_right') return 'fudo_dachi';
  return current;
}

/**
 * Плеер боевого применения (Бункай) Шотокан с динамическим контролем дистанции и анти-проникновением.
 * 
 * Особенности:
 * - Полноценная 18-шаговая последовательность Бункая «Хэйан Шодан» (1 — Тори атакующий, 2 — Укэ защищающийся).
 * - Динамическое изменение дистанции в зависимости от техники (То-ма, Иссоку-итто, Чика-ма, партер).
 * - Система анатомических коллайдеров и анти-проникновения:
 *   - Исключено прорезание кулака/стопы внутрь корпуса партнера.
 *   - Исключено взаимопроникновение тел (Torso Separation min 0.50м).
 *   - Фиксация допустимого контакта (блок, захват, болевой прием, удар в горло, добивание).
 * - Непрерывность боя: конечное положение каждого шага становится точным началом следующего.
 */
export default function BunkaiMultiAvatarPlayer({
  steps = null,
  defaultParticipantMode = '2-person',
  height = 540,
  onStepChange = null,
  activeStepIndex = 0,
  onStepParamChange = null,
  canEdit = true,
  hideEditorPanel = false,
  dojoVariant = 'studio',
  studioMode = false,
  hidePlaybackBar = false,
  playerApiRef = null,
  onPlaybackTelemetry = null,
}) {
  const [currentStepIdx, setCurrentStepIdx] = useState(activeStepIndex || 0);
  const [showUke2, setShowUke2] = useState(defaultParticipantMode === '3-person');

  const resetLocalStepOverrides = useCallback(() => {
    setStepCompleted(false);
    zanshinTimerRef.current = 0;
    setScrubProgress(null);
    setCustomDistance(null);
    setToriAngleOffsetDeg(0);
    setUkeEvasionAngleDeg(0);
    setCustomUkeClip('');
    setCustomToriClip('');
    setCustomToriStance('');
    setCustomToriFinalStance('');
    setToriLandingMode('auto');
    setCustomUkeStance('');
    setCustomUkeFinalStance('');
    setUkeLandingMode('auto');
    setCustomToriEndYawDeg(null);
    setCustomUkeEndYawDeg(null);
    setOrientationModeTori(undefined);
    setOrientationModeUke(undefined);
    setCustomToriPosX(undefined);
    setCustomToriPosZ(undefined);
    setCustomUkePosX(undefined);
    setCustomUkePosZ(undefined);
  }, []);

  useLayoutEffect(() => {
    if (activeStepIndex !== undefined && activeStepIndex !== currentStepIdx) {
      if (lastEmittedStepRef.current === activeStepIndex) return;
      lastEmittedStepRef.current = activeStepIndex;
      resetLocalStepOverrides();
      setCurrentStepIdx(activeStepIndex);
      setIsPlaying(true);
    }
  }, [activeStepIndex, resetLocalStepOverrides]);

  useEffect(() => {
    setShowUke2(defaultParticipantMode === '3-person');
  }, [defaultParticipantMode]);

  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1.0);
  const [scrubProgress, setScrubProgress] = useState(null);
  const [stepCompleted, setStepCompleted] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(false);
  const [isLoopingStep, setIsLoopingStep] = useState(false);
  const zanshinTimerRef = useRef(0);

  const notifyParamChange = useCallback((field, value) => {
    if (typeof onStepParamChange === 'function') {
      onStepParamChange(currentStepIdx, field, value);
    }
  }, [onStepParamChange, currentStepIdx]);

  // Режим: 'continuous' (непрерывный боевой поток) | 'standalone' (центрированный изолированный шаг)
  const [stateMode, setStateMode] = useState('continuous');

  // Пользовательские интерактивные настройки управления движениями:
  // 1. Дистанция боя (Ма-ай)
  const [customDistance, setCustomDistance] = useState(null);

  // 2. Угол атаки Тори (Синий / Атакующий) и Угол ухода Укэ (Белый / Защищающийся / Тай-сабаки)
  const [toriAngleOffsetDeg, setToriAngleOffsetDeg] = useState(0);
  const [ukeEvasionAngleDeg, setUkeEvasionAngleDeg] = useState(0);

  // 3. Техники удара и блока
  const [customUkeClip, setCustomUkeClip] = useState('');
  const [customToriClip, setCustomToriClip] = useState('');

  // 4. Стойки и постановка ноги
  const [customToriStance, setCustomToriStance] = useState('');
  const [customToriFinalStance, setCustomToriFinalStance] = useState('');
  const [toriLandingMode, setToriLandingMode] = useState('auto'); // 'auto' | 'back' | 'forward'

  const [customUkeStance, setCustomUkeStance] = useState('');
  const [customUkeFinalStance, setCustomUkeFinalStance] = useState('');
  const [ukeLandingMode, setUkeLandingMode] = useState('auto'); // 'auto' | 'back' | 'forward'

  // Конечный угол поворота (End Yaw) для Тори и Укэ на текущем шаге
  const [customToriEndYawDeg, setCustomToriEndYawDeg] = useState(null);
  const [customUkeEndYawDeg, setCustomUkeEndYawDeg] = useState(null);
  const [orientationModeTori, setOrientationModeTori] = useState(undefined);
  const [orientationModeUke, setOrientationModeUke] = useState(undefined);
  const [customToriPosX, setCustomToriPosX] = useState(undefined);
  const [customToriPosZ, setCustomToriPosZ] = useState(undefined);
  const [customUkePosX, setCustomUkePosX] = useState(undefined);
  const [customUkePosZ, setCustomUkePosZ] = useState(undefined);
  const [showCoordinateHUD, setShowCoordinateHUD] = useState(true);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const [missingClips, setMissingClips] = useState([]);

  // Режим отображения панели управления: 'universal' (9 групп настроек) | 'compact' (быстрые карточки)
  const [panelViewMode, setPanelViewMode] = useState('universal');
  const [visualAidSettings, setVisualAidSettings] = useState({
    showCoordinateSystem: false,
    showTorsoVector: false,
    showFootVectors: false,
    showAttackLine: false,
    showDistanceLine: false,
    showContactPoint: false,
    showSafeBoundaries: false,
  });

  const [showGridOverlay, setShowGridOverlay] = useState(false);
  const [activeCamPreset, setActiveCamPreset] = useState('3/4');
  const [replayNonce, setReplayNonce] = useState(0);

  const handleVisualAidToggle = useCallback((key, value) => {
    setVisualAidSettings((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleScrubStep = useCallback((progress) => {
    setScrubProgress(progress);
    phraseRef.current = progress;
    setIsPlaying(false);
  }, []);

  const handleUniversalParamChange = useCallback((stepIdx, field, value) => {
    setHasUnsavedChanges(true);
    let isRotationOrPositionField = false;

    const isControlledByParent = typeof onStepParamChange === 'function';

    if (field === 'combatDistance') {
      if (!isControlledByParent) setCustomDistance(value);
      isRotationOrPositionField = true;
    } else if (field === 'toriAngleOffsetDeg' || field === 'attackAngleDeg') {
      if (!isControlledByParent) setToriAngleOffsetDeg(value);
      isRotationOrPositionField = true;
    } else if (field === 'ukeEvasionAngleDeg' || field === 'retreatAngleDeg' || field === 'taiSabakiAngleDeg') {
      if (!isControlledByParent) setUkeEvasionAngleDeg(value);
      isRotationOrPositionField = true;
    } else if (field === 'toriEvasionAngleDeg') {
      if (!isControlledByParent) setUkeEvasionAngleDeg(value);
      isRotationOrPositionField = true;
    } else if (field === 'toriEndAngleDeg' || field === 'customToriYawDeg' || field === 'toriYaw' || field === 'toriEndYaw') {
      if (!isControlledByParent) setCustomToriEndYawDeg(Number(value));
      isRotationOrPositionField = true;
    } else if (field === 'ukeEndAngleDeg' || field === 'customUkeYawDeg' || field === 'ukeYaw' || field === 'ukeEndYaw') {
      if (!isControlledByParent) setCustomUkeEndYawDeg(Number(value));
      isRotationOrPositionField = true;
    } else if (field === 'orientationModeTori') {
      if (!isControlledByParent) setOrientationModeTori(value);
      isRotationOrPositionField = true;
    } else if (field === 'orientationModeUke') {
      if (!isControlledByParent) setOrientationModeUke(value);
      isRotationOrPositionField = true;
    } else if (field === 'customToriPosX') {
      if (!isControlledByParent) setCustomToriPosX(value);
      isRotationOrPositionField = true;
    } else if (field === 'customToriPosZ') {
      if (!isControlledByParent) setCustomToriPosZ(value);
      isRotationOrPositionField = true;
    } else if (field === 'customUkePosX') {
      if (!isControlledByParent) setCustomUkePosX(value);
      isRotationOrPositionField = true;
    } else if (field === 'customUkePosZ') {
      if (!isControlledByParent) setCustomUkePosZ(value);
      isRotationOrPositionField = true;
    } else if (field === 'toriClip') {
      if (!isControlledByParent) setCustomToriClip(value);
    } else if (field === 'ukeClip') {
      if (!isControlledByParent) setCustomUkeClip(value);
    } else if (field === 'toriStance') {
      if (!isControlledByParent) setCustomToriStance(value);
    } else if (field === 'ukeStance') {
      if (!isControlledByParent) setCustomUkeStance(value);
    } else if (field === 'toriFinalStance') {
      if (!isControlledByParent) setCustomToriFinalStance(value);
    } else if (field === 'ukeFinalStance') {
      if (!isControlledByParent) setCustomUkeFinalStance(value);
    } else if (field === 'toriLandingMode') {
      if (!isControlledByParent) setToriLandingMode(value);
    } else if (field === 'ukeLandingMode') {
      if (!isControlledByParent) setUkeLandingMode(value);
    }

    if (isRotationOrPositionField) {
      // При интерактивной регулировке угла поворота (Yaw) и координат модели:
      // НЕ сбрасываем фазу движения в 0; если плеер на паузе в начале шага — сразу показываем конечную позу (phrase=1.0),
      // чтобы пользователь мгновенно видел поворот/позицию прямо под курсором ползунка.
      if (!isPlaying && (phraseRef.current < 0.85 || scrubProgress !== null)) {
        setScrubProgress(1.0);
        phraseRef.current = 1.0;
      }
      notifyParamChange(field, value);
      return;
    }

    // Быстрый перезапуск движения при смене боевых техник (клипы, стойки)
    setScrubProgress(null);
    setStepCompleted(false);
    zanshinTimerRef.current = 0;
    setIsPlaying(true);
    setReplayNonce((n) => n + 1);
    notifyParamChange(field, value);
  }, [notifyParamChange, onStepParamChange]);

  // Трекинг сочленений и коллизий
  const trackedJointsRef = useRef({ tori: null, uke1: null, uke2: null });
  const [bodyInteraction, setBodyInteraction] = useState({
    collided: false,
    penetrationPrevented: false,
    validContact: false,
    statusText: '',
    clampedIkTargetA: null,
    clampedIkTargetB: null,
  });

  const controlsRef = useRef();

  // Нормализуем шаги: если переданы пользовательские шаги, используем их, иначе 18 канонических шагов Хэйан Шодан
  const baseEpisodes = useMemo(() => {
    if (Array.isArray(steps) && steps.length > 0) {
      return steps.map((s, idx) => normalizeBunkaiEpisode(s, idx));
    }
    return HEIAN_SHODAN_BUNKAI_18_STEPS.map((s, idx) => normalizeBunkaiEpisode(s, idx));
  }, [steps]);

  // Обогащаем шаги динамическими настройками стоек, ударов, блоков, дистанции и конечного разворота
  const effectiveEpisodes = useMemo(() => {
    return baseEpisodes.map((ep, idx) => {
      if (idx !== currentStepIdx) return ep;
      const parts = (ep.participants || []).map((p) => {
        if (p.role === 'tori') {
          return {
            ...p,
            clipName: customToriClip || p.clipName,
            stance: customToriStance || p.stance,
            finalStance: customToriFinalStance || p.finalStance,
            landingMode: toriLandingMode !== 'auto' ? toriLandingMode : (p.landingMode || 'auto'),
            customStanceApplied: Boolean(customToriStance || customToriFinalStance),
          };
        }
        if (p.role === 'uke' || p.role === 'uke1') {
          return {
            ...p,
            clipName: customUkeClip || p.clipName,
            stance: customUkeStance || p.stance,
            finalStance: customUkeFinalStance || p.finalStance,
            landingMode: ukeLandingMode !== 'auto' ? ukeLandingMode : (p.landingMode || 'auto'),
            customStanceApplied: Boolean(customUkeStance || customUkeFinalStance),
          };
        }
        return p;
      });

      const effectiveToriYawDeg = customToriEndYawDeg !== null ? customToriEndYawDeg : ep.toriEndAngleDeg;
      const effectiveUkeYawDeg = customUkeEndYawDeg !== null ? customUkeEndYawDeg : ep.ukeEndAngleDeg;

      return {
        ...ep,
        optimalDistance: customDistance !== null ? customDistance : (ep.optimalDistance || 1.45),
        toriEndAngleDeg: effectiveToriYawDeg,
        ukeEndAngleDeg: effectiveUkeYawDeg,
        toriEndYaw: effectiveToriYawDeg !== undefined && effectiveToriYawDeg !== null ? (effectiveToriYawDeg * Math.PI) / 180 : ep.toriEndYaw,
        ukeEndYaw: effectiveUkeYawDeg !== undefined && effectiveUkeYawDeg !== null ? (effectiveUkeYawDeg * Math.PI) / 180 : ep.ukeEndYaw,
        toriTrajectory: effectiveToriYawDeg !== undefined && effectiveToriYawDeg !== null ? {
          ...(ep.toriTrajectory || {}),
          endYaw: (effectiveToriYawDeg * Math.PI) / 180,
        } : ep.toriTrajectory,
        ukeTrajectory: effectiveUkeYawDeg !== undefined && effectiveUkeYawDeg !== null ? {
          ...(ep.ukeTrajectory || {}),
          endYaw: (effectiveUkeYawDeg * Math.PI) / 180,
        } : ep.ukeTrajectory,
        participants: parts,
      };
    });
  }, [baseEpisodes, currentStepIdx, customDistance, customToriClip, customUkeClip, customToriStance, customToriFinalStance, toriLandingMode, customUkeStance, customUkeFinalStance, ukeLandingMode, customToriEndYawDeg, customUkeEndYawDeg]);

  // Вычисляем цепочку эпизодов с непрерывным сохранением позиций
  const chainedEpisodes = useMemo(() => {
    return chainBunkaiEpisodes(effectiveEpisodes, stateMode);
  }, [effectiveEpisodes, stateMode]);

  const currentEpisode = chainedEpisodes[currentStepIdx] || chainedEpisodes[0];

  // При работе в режиме редактора (onStepParamChange) родительский steps является единым источником истины
  useEffect(() => {
    if (typeof onStepParamChange === 'function') {
      setCustomDistance(null);
      setToriAngleOffsetDeg(0);
      setUkeEvasionAngleDeg(0);
      setCustomUkeClip('');
      setCustomToriClip('');
      setCustomToriStance('');
      setCustomToriFinalStance('');
      setToriLandingMode('auto');
      setCustomUkeStance('');
      setCustomUkeFinalStance('');
      setUkeLandingMode('auto');
      setCustomToriEndYawDeg(null);
      setCustomUkeEndYawDeg(null);
      setOrientationModeTori(undefined);
      setOrientationModeUke(undefined);
      setCustomToriPosX(undefined);
      setCustomToriPosZ(undefined);
      setCustomUkePosX(undefined);
      setCustomUkePosZ(undefined);
    }
  }, [steps, onStepParamChange]);

  // Сброс локальных кастомных параметров при смене шага
  useEffect(() => {
    setCustomToriEndYawDeg(null);
    setCustomUkeEndYawDeg(null);
    setOrientationModeTori(undefined);
    setOrientationModeUke(undefined);
    setCustomToriPosX(undefined);
    setCustomToriPosZ(undefined);
    setCustomUkePosX(undefined);
    setCustomUkePosZ(undefined);
  }, [currentStepIdx]);

  // Расчет взаимного пространственного расположения участников
  const placement = useMemo(() => {
    return computeAvatarPlacement({
      episode: currentEpisode,
      distanceOffset: 0,
      customDistance,
      toriAngleOffsetDeg,
      ukeEvasionAngleDeg,
      showUke2,
      baseToriPos: currentEpisode.toriStartPos || [0, 0, -1.0],
      targetRole: 'uke1',
      customToriClip,
      customUkeClip,
      toriLandingMode,
      ukeLandingMode,
      customToriYawDeg: customToriEndYawDeg !== null ? customToriEndYawDeg : undefined,
      customUkeYawDeg: customUkeEndYawDeg !== null ? customUkeEndYawDeg : undefined,
      orientationModeTori: orientationModeTori || (customToriEndYawDeg !== null ? 'mode1_free' : undefined),
      orientationModeUke: orientationModeUke || (customUkeEndYawDeg !== null ? 'mode1_free' : undefined),
      relativeAngleDegTori: currentEpisode.relativeAngleDegTori,
      relativeAngleDegUke: currentEpisode.relativeAngleDegUke,
      customToriPosX,
      customToriPosZ,
      customUkePosX,
      customUkePosZ,
    });
  }, [
    currentEpisode,
    customDistance,
    toriAngleOffsetDeg,
    ukeEvasionAngleDeg,
    showUke2,
    customToriClip,
    customUkeClip,
    toriLandingMode,
    ukeLandingMode,
    customToriEndYawDeg,
    customUkeEndYawDeg,
    orientationModeTori,
    orientationModeUke,
    customToriPosX,
    customToriPosZ,
    customUkePosX,
    customUkePosZ,
  ]);

  const resetAngles = useCallback(() => {
    setToriAngleOffsetDeg(0);
    setUkeEvasionAngleDeg(0);
  }, []);

  // Проверка клипов в библиотеке
  useEffect(() => {
    currentEpisode.participants.forEach((p) => {
      if (p.clipName) {
        const resolved = resolveBunkaiClip(p.clipName);
        if (!resolved.isKnown) {
          setMissingClips((prev) => Array.from(new Set([...prev, p.clipName])));
        }
      }
    });
  }, [currentEpisode]);

  const handleMissingClipDetected = useCallback((clipName) => {
    setMissingClips((prev) => Array.from(new Set([...prev, clipName])));
  }, []);

  // Трекинг сочленений для анатомической системы BodyColliderSystem
  const lastInteractionUpdateRef = useRef(0);
  const handleTrackJoints = useCallback((role, joints) => {
    trackedJointsRef.current[role] = joints;
    const now = performance.now();
    if (now - lastInteractionUpdateRef.current > 100) {
      lastInteractionUpdateRef.current = now;
      if (trackedJointsRef.current.tori && trackedJointsRef.current.uke1) {
        const inter = resolveBodyInteractions(
          trackedJointsRef.current.tori,
          trackedJointsRef.current.uke1,
          {
            contactType: currentEpisode.contactType,
            stepNumber: currentEpisode.stepNumber,
            isGroundStep: Boolean(currentEpisode.isGround || currentEpisode.participants?.[0]?.isGround),
            minTorsoDistance: (currentEpisode.contactType === 'sweep_fall' || currentEpisode.isGround) ? 0.38 : 0.52,
            isEvaded: placement.isEvaded,
            attackDirectrix: placement.attackDirectrix,
          }
        );
        setBodyInteraction((prev) => {
          if (
            prev.statusText === inter.statusText &&
            prev.validContact === inter.validContact &&
            prev.collided === inter.collided
          ) {
            return prev;
          }
          return inter;
        });
      }
    }
  }, [currentEpisode]);

  function handlePrevStep() {
    resetLocalStepOverrides();
    const next = Math.max(0, currentStepIdx - 1);
    lastEmittedStepRef.current = next;
    setCurrentStepIdx(next);
    setIsPlaying(true);
    if (onStepChange) onStepChange(next);
  }

  function handleNextStep() {
    resetLocalStepOverrides();
    const next = Math.min(chainedEpisodes.length - 1, currentStepIdx + 1);
    lastEmittedStepRef.current = next;
    setCurrentStepIdx(next);
    setIsPlaying(true);
    if (onStepChange) onStepChange(next);
  }

  const handleReplayStep = useCallback(() => {
    setScrubProgress(null);
    setStepCompleted(false);
    zanshinTimerRef.current = 0;
    setIsPlaying(true);
    setReplayNonce((n) => n + 1);
  }, []);

  const handlePlayEntireBunkai = useCallback(() => {
    resetLocalStepOverrides();
    lastEmittedStepRef.current = 0;
    phraseRef.current = 0;
    zanshinTimerRef.current = 0;
    setScrubProgress(null);
    setStepCompleted(false);
    setCurrentStepIdx(0);
    if (onStepChange) onStepChange(0);
    setStateMode('continuous');
    setAutoAdvance(true);
    setIsLoopingStep(false);
    setIsPlaying(true);
    setReplayNonce((n) => n + 1);
  }, [onStepChange, resetLocalStepOverrides]);

  const handleStepSelect = useCallback((idx) => {
    resetLocalStepOverrides();
    lastEmittedStepRef.current = idx;
    setCurrentStepIdx(idx);
    if (onStepChange) onStepChange(idx);
    setIsPlaying(true);
  }, [onStepChange, resetLocalStepOverrides]);

  const handleTogglePlay = useCallback(() => {
    setScrubProgress(null);
    const isActivelyPlaying = isPlaying && (!stepCompleted || autoAdvance || isLoopingStep);
    if (isActivelyPlaying) {
      setIsPlaying(false);
    } else if (autoAdvance && currentStepIdx >= chainedEpisodes.length - 1 && (phraseRef.current >= 0.99 || stepCompleted)) {
      handlePlayEntireBunkai();
    } else if (phraseRef.current >= 0.99 || stepCompleted) {
      setStepCompleted(false);
      zanshinTimerRef.current = 0;
      phraseRef.current = 0;
      setIsPlaying(true);
      setReplayNonce((n) => n + 1);
    } else {
      setIsPlaying(true);
    }
  }, [isPlaying, stepCompleted, autoAdvance, isLoopingStep, currentStepIdx, chainedEpisodes.length, handlePlayEntireBunkai]);

  // Быстрые горячие клавиши для тестирования: R — повторить шаг, Space — пауза/воспроизведение
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) {
        return;
      }
      if (e.code === 'KeyR') {
        e.preventDefault();
        handleReplayStep();
      } else if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleReplayStep, handleTogglePlay]);

  function resetCamera() {
    setActiveCamPreset('3/4');
    if (controlsRef.current) {
      controlsRef.current.reset();
      const targetPos = placement.posTori;
      controlsRef.current.target.set(targetPos[0], 0.95, targetPos[2]);
    }
  }

  const applyCameraPreset = useCallback((presetKey) => {
    setActiveCamPreset(presetKey);
    const controls = controlsRef.current;
    if (!controls || !controls.object) return;
    const tPos = placement.posTori || [0, 0, 0];
    const uPos = placement.posUke1 || [0, 0, 1.15];
    const midX = (tPos[0] + uPos[0]) * 0.5;
    const midZ = (tPos[2] + uPos[2]) * 0.5;

    if (presetKey === 'top') {
      controls.target.set(midX, 0.25, midZ);
      controls.object.position.set(midX + 0.04, 4.75, midZ + 0.35);
    } else if (presetKey === 'side') {
      controls.target.set(midX, 0.92, midZ);
      controls.object.position.set(midX + 3.45, 1.38, midZ + 0.15);
    } else if (presetKey === 'uke') {
      controls.target.set(tPos[0], 1.0, tPos[2]);
      controls.object.position.set(uPos[0] - 0.55, 1.56, uPos[2] + 2.35);
    } else {
      controls.target.set(midX, 0.95, midZ);
      controls.object.position.set(midX + 2.4, 1.72, midZ + 2.75);
    }
    controls.update();
  }, [placement.posTori, placement.posUke1]);

  const toriPart = currentEpisode.participants.find((p) => p.role === 'tori') || {};
  const sharedCombatOptions = useMemo(() => ({
    stepNumber: currentEpisode?.stepNumber,
    contactType: currentEpisode?.contactType,
    interactionType: currentEpisode?.interactionType,
    ikContactTime: currentEpisode?.tContact || 0.48,
    isEvaded: placement.isEvaded,
    attackDirectrix: placement.attackDirectrix,
    isBow: Boolean(currentEpisode?.isBow),
    isGroundStep: Boolean(currentEpisode?.isGround || toriPart.isGround),
  }), [
    currentEpisode?.stepNumber,
    currentEpisode?.contactType,
    currentEpisode?.interactionType,
    currentEpisode?.tContact,
    currentEpisode?.isBow,
    currentEpisode?.isGround,
    toriPart.isGround,
    placement.isEvaded,
    placement.attackDirectrix,
  ]);
  const uke1Part = currentEpisode.participants.find((p) => p.role === 'uke1') || {};
  const uke2Part = currentEpisode.participants.find((p) => p.role === 'uke2') || {};

  // При редактировании стойки или клипа на текущем шаге из внешней формы (BunkaiFormPage)
  // перезапускаем воспроизведение этого шага, чтобы изменения сразу проигрывались в 3D
  const activeStepVisualKey = `${currentStepIdx}|${toriPart.clipName || ''}|${toriPart.stance || ''}|${toriPart.finalStance || ''}|${toriPart.landingMode || ''}|${uke1Part.clipName || ''}|${uke1Part.stance || ''}|${uke1Part.finalStance || ''}|${uke1Part.landingMode || ''}`;
  const prevStepVisualKeyRef = useRef(activeStepVisualKey);
  useEffect(() => {
    if (prevStepVisualKeyRef.current !== activeStepVisualKey) {
      const prevIdx = Number(String(prevStepVisualKeyRef.current).split('|')[0]);
      prevStepVisualKeyRef.current = activeStepVisualKey;
      if (prevIdx === currentStepIdx) {
        setScrubProgress(null);
        setStepCompleted(false);
        zanshinTimerRef.current = 0;
        setIsPlaying(true);
        setReplayNonce((n) => n + 1);
      }
    }
  }, [activeStepVisualKey, currentStepIdx]);

  const activeToriClip = customToriClip || toriPart.clipName || '';
  const activeUkeClip = customUkeClip || uke1Part.clipName || '';

  const isToriKick = Boolean(
    activeToriClip && (
      activeToriClip.includes('mae_geri') ||
      activeToriClip.includes('mawashi_geri') ||
      activeToriClip.includes('yoko_geri') ||
      activeToriClip.includes('ushiro_geri') ||
      activeToriClip.includes('kick') ||
      activeToriClip.includes('geri')
    )
  );

  const isUkeKick = Boolean(
    activeUkeClip && (
      activeUkeClip.includes('mae_geri') ||
      activeUkeClip.includes('mawashi_geri') ||
      activeUkeClip.includes('yoko_geri') ||
      activeUkeClip.includes('ushiro_geri') ||
      activeUkeClip.includes('kick') ||
      activeUkeClip.includes('geri')
    )
  );

  const isToriMaeGeri = isToriKick;
  const isUkeMaeGeri = isUkeKick;

  const phraseRef = useRef(0);
  const phraseStepRef = useRef(currentStepIdx);
  const lastEmittedStepRef = useRef(activeStepIndex || 0);
  const rootsRef = useRef({ tori: placement.posTori, uke1: placement.posUke1 });

  const handleClockComplete = useCallback(() => {
    setStepCompleted(true);
    if (!isLoopingStep && !autoAdvance) {
      setIsPlaying(false);
    }
  }, [isLoopingStep, autoAdvance]);

  const handleClockLoopRestart = useCallback(() => {
    setStepCompleted(false);
    setReplayNonce((n) => n + 1);
  }, []);

  const handleClockAutoAdvance = useCallback((idx, total) => {
    setStepCompleted(false);
    if (idx < total - 1) {
      resetLocalStepOverrides();
      const next = idx + 1;
      lastEmittedStepRef.current = next;
      setCurrentStepIdx(next);
      if (onStepChange) onStepChange(next);
    } else {
      setIsPlaying(false);
    }
  }, [onStepChange, resetLocalStepOverrides]);

  // Описание дистанции (Ма-ай)
  const maaiInfo = useMemo(() => {
    const d = placement.finalDist;
    if (d < 1.0) {
      return { label: 'Чика-ма (近間)', desc: 'Ближний бой, захват, залом сустава / партер', color: '#f59e0b' };
    }
    if (d <= 1.85) {
      return { label: 'Иссоку-итто (一足一刀)', desc: 'Дистанция одного шага и удара (основная боевая)', color: '#10b981' };
    }
    return { label: 'То-ма (遠間)', desc: 'Дальняя дистанция маневрирования и поклона', color: '#cbd5e1' };
  }, [placement.finalDist]);

  const stageRootRef = useRef(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Экспонируем управляющее API наружу (для Bunkai Studio 3-column IDE и bottom timeline)
  useEffect(() => {
    if (!playerApiRef) return;
    playerApiRef.current = {
      togglePlay: handleTogglePlay,
      replay: handleReplayStep,
      setScrubProgress: handleScrubStep,
      setStepIndex: handleStepSelect,
      setCameraPreset: applyCameraPreset,
      resetCamera,
      setSpeed,
      toggleLoop: () => setIsLoopingStep((v) => !v),
      toggleAutoAdvance: () => setAutoAdvance((v) => !v),
    };
  }, [playerApiRef, handleTogglePlay, handleReplayStep, handleScrubStep, handleStepSelect, applyCameraPreset]);

  useEffect(() => {
    if (typeof onPlaybackTelemetry !== 'function') return undefined;
    const emit = () => {
      onPlaybackTelemetry({
        isPlaying,
        stepIdx: currentStepIdx,
        totalSteps: chainedEpisodes.length,
        progress: scrubProgress !== null ? scrubProgress : (phraseRef.current || 0),
        duration: currentEpisode?.duration || 2.4,
        speed,
        placement,
      });
    };
    emit();
    const timer = isPlaying ? setInterval(emit, 90) : null;
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [onPlaybackTelemetry, isPlaying, currentStepIdx, chainedEpisodes.length, scrubProgress, currentEpisode?.duration, speed, placement]);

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
        handleStepSelect(Math.max(0, currentStepIdx - 1));
      } else if (isFullscreen && e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepSelect(Math.min(chainedEpisodes.length - 1, currentStepIdx + 1));
      }
    }
    document.addEventListener('fullscreenchange', handleFsChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullscreen, currentStepIdx, chainedEpisodes.length, handleStepSelect]);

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
        height: studioMode ? '100%' : undefined,
        display: studioMode ? 'flex' : undefined,
        flexDirection: studioMode ? 'column' : undefined,
        background: '#0b1017',
        borderRadius: studioMode ? 0 : 8,
        overflow: 'hidden',
        border: studioMode ? 'none' : '1px solid #243244',
        boxShadow: studioMode ? 'none' : '0 8px 32px rgba(0,0,0,0.65)',
      }}
    >
      {/* 3D Canvas арены Бункая */}
      <div
        style={
          isFullscreen || studioMode
            ? { width: '100%', flex: 1, minHeight: studioMode ? 420 : 0, position: 'relative' }
            : { width: '100%', height, position: 'relative' }
        }
      >
        <Canvas
          shadows
          dpr={[1, 1.5]}
          camera={INITIAL_CAMERA_CONFIG}
          gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener('webglcontextlost', (e) => {
              e.preventDefault();
              console.warn('[BunkaiPlayer] WebGL Context Lost handled.');
            }, false);
            gl.domElement.addEventListener('webglcontextrestored', () => {
              console.info('[BunkaiPlayer] WebGL Context Restored.');
            }, false);
          }}
        >
          <color attach="background" args={[dojoVariant === 'hall' ? '#101824' : '#0b1017']} />
          <ambientLight intensity={0.9} color="#fff5e6" />
          <directionalLight
            position={[4, 6, 4]}
            intensity={1.85}
            color="#fff6e5"
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-camera-near={0.5}
            shadow-camera-far={18}
            shadow-camera-left={-6}
            shadow-camera-right={6}
            shadow-camera-top={6}
            shadow-camera-bottom={-6}
          />
          <directionalLight position={[-4, 3.5, -3]} intensity={0.95} color="#eef4fa" />

          {/* Традиционное японское додзё или студия с разметкой татами */}
          <TraditionalDojo
            variant={dojoVariant}
            showGrid={showGridOverlay || Boolean(visualAidSettings.showSafeBoundaries)}
          />

          {/* Внутрисценовые часы шага: запускаются только после загрузки GLB-моделей */}
          <BunkaiPlaybackClock
            isPlaying={isPlaying}
            speed={speed}
            duration={currentEpisode.duration || 2.4}
            phraseRef={phraseRef}
            phraseStepRef={phraseStepRef}
            zanshinTimerRef={zanshinTimerRef}
            isLoopingStep={isLoopingStep}
            autoAdvance={autoAdvance}
            currentStepIdx={currentStepIdx}
            totalSteps={chainedEpisodes.length}
            replayTrigger={replayNonce}
            onStepComplete={handleClockComplete}
            onLoopRestart={handleClockLoopRestart}
            onAutoAdvance={handleClockAutoAdvance}
          />

          {/* Аватар 1: Тори — Атакующий (Синее доги) */}
          <MultiAvatarModel
            role="tori"
            clipName={customToriClip || toriPart.clipName}
            stance={customToriStance || toriPart.stance || 'zenkutsu'}
            finalStance={customToriFinalStance || toriPart.finalStance}
            landingMode={toriLandingMode !== 'auto' ? toriLandingMode : (toriPart.landingMode || 'auto')}
            position={placement.endPosTori}
            startPosition={placement.startPosTori}
            waypoint={placement.waypointTori}
            rotation={placement.rotTori}
            startRotation={placement.startRotTori}
            turnDirection={currentEpisode.toriTurnDir || 0}
            isStationary={placement.isStationaryTori}
            phraseRef={phraseRef}
            phraseStepRef={phraseStepRef}
            rootsRef={rootsRef}
            speed={speed}
            stepDuration={currentEpisode.duration || 2.0}
            stepKey={currentStepIdx}
            isPlaying={isPlaying}
            replayTrigger={replayNonce}
            scrubProgress={scrubProgress}
            timelineTime={null}
            delaySeconds={toriPart.delaySeconds || 0}
            holdPunchClip={toriPart.holdPunchClip || null}
            ikTarget={bodyInteraction.clampedIkTargetA}
            ikContactTime={currentEpisode.tContact}
            interactionType={currentEpisode.interactionType}
            isGround={Boolean(currentEpisode.isGround || toriPart.isGround)}
            isRising={Boolean(currentEpisode.isRising || toriPart.isRising)}
            onMissingClip={handleMissingClipDetected}
            onTrackJoints={handleTrackJoints}
            trackedJointsRef={trackedJointsRef}
            combatOptions={sharedCombatOptions}
          />

          {/* Аватар 2: Укэ 1 — Защищающийся (Белое доги) */}
          <MultiAvatarModel
            role="uke1"
            clipName={customUkeClip || uke1Part.clipName}
            stance={customUkeStance || uke1Part.stance || 'zenkutsu'}
            finalStance={customUkeFinalStance || uke1Part.finalStance}
            landingMode={ukeLandingMode !== 'auto' ? ukeLandingMode : (uke1Part.landingMode || 'auto')}
            position={placement.endPosUke1}
            startPosition={placement.startPosUke1}
            waypoint={placement.waypointUke}
            rotation={placement.rotUke1}
            startRotation={placement.startRotUke1}
            turnDirection={currentEpisode.ukeTurnDir || 0}
            fullTurn={Boolean(currentEpisode.ukeFullTurn)}
            isStationary={placement.isStationaryUke}
            phraseRef={phraseRef}
            phraseStepRef={phraseStepRef}
            rootsRef={rootsRef}
            speed={speed}
            stepDuration={currentEpisode.duration || 2.0}
            stepKey={currentStepIdx}
            isPlaying={isPlaying}
            replayTrigger={replayNonce}
            scrubProgress={scrubProgress}
            timelineTime={null}
            delaySeconds={uke1Part.delaySeconds || 0}
            holdPunchClip={uke1Part.holdPunchClip || null}
            ikTarget={bodyInteraction.clampedIkTargetB}
            ikContactTime={currentEpisode.tContact}
            interactionType={currentEpisode.interactionType}
            isGround={false}
            onMissingClip={handleMissingClipDetected}
            onTrackJoints={handleTrackJoints}
            trackedJointsRef={trackedJointsRef}
            combatOptions={sharedCombatOptions}
          />

          {/* Аватар 3: Укэ 2 (если включен командный режим) */}
          {showUke2 && (
            <MultiAvatarModel
              role="uke2"
              clipName={uke2Part.clipName}
              stance={uke2Part.stance || 'ready'}
              position={placement.posUke2}
              rotation={placement.rotUke2}
              speed={speed}
              isPlaying={isPlaying}
              replayTrigger={replayNonce}
              timelineTime={null}
              delaySeconds={uke2Part.delaySeconds || 0}
              interactionType="body_contact"
              onMissingClip={handleMissingClipDetected}
              onTrackJoints={handleTrackJoints}
            />
          )}

          <ContactShadows position={[0, 0, 0]} opacity={0.65} scale={10} blur={1.5} far={4} resolution={256} />

          {/* Визуальные 3D индикаторы и манипуляторы в Додзё (направление корпуса, стопы, линия атаки, дистанция) */}
          <BunkaiVisualAids
            placement={placement}
            showCoordinateSystem={visualAidSettings.showCoordinateSystem !== false}
            showTorsoVector={visualAidSettings.showTorsoVector}
            showFootVectors={visualAidSettings.showFootVectors}
            showAttackLine={visualAidSettings.showAttackLine}
            showDistanceLine={visualAidSettings.showDistanceLine}
            showContactPoint={visualAidSettings.showContactPoint}
            showSafeBoundaries={visualAidSettings.showSafeBoundaries}
            contactPoint={bodyInteraction.contactPoint}
            isContactActive={bodyInteraction.validContact}
            bodyInteraction={bodyInteraction}
          />

          <BunkaiCameraRig controlsRef={controlsRef} rootsRef={rootsRef} />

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

        {/* Верхняя планка сцены: в studioMode — пресеты камер и гизмо из макета, иначе шаг + сброс/fullscreen */}
        {studioMode ? (
          <>
            <div
              style={{
                position: 'absolute',
                top: 14,
                left: 14,
                right: 14,
                zIndex: 10,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                pointerEvents: 'none',
                flexWrap: 'wrap',
              }}
            >
              {/* Пресеты камеры (Поединок 3/4, Сверху, Сбоку, От Укэ) */}
              <div style={{ display: 'flex', gap: 6, pointerEvents: 'auto', flexWrap: 'wrap' }}>
                {[
                  { key: '3/4', label: 'Поединок 3/4' },
                  { key: 'top', label: 'Сверху' },
                  { key: 'side', label: 'Сбоку' },
                  { key: 'uke', label: 'От Укэ' },
                ].map((camBtn) => {
                  const active = activeCamPreset === camBtn.key;
                  return (
                    <button
                      key={camBtn.key}
                      type="button"
                      onClick={() => applyCameraPreset(camBtn.key)}
                      style={{
                        background: active ? '#c8d6e6' : 'rgba(17, 24, 34, 0.88)',
                        backdropFilter: 'blur(8px)',
                        border: active ? '1px solid #c8d6e6' : '1px solid #243244',
                        borderRadius: 6,
                        padding: '5px 11px',
                        color: active ? '#0b1017' : '#E8E3DC',
                        fontSize: '0.73rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {camBtn.label}
                    </button>
                  );
                })}
              </div>

              {/* Гизмо и сетка (Поворот R, Вектор G, Сетка 1×1м) */}
              <div style={{ display: 'flex', gap: 6, pointerEvents: 'auto', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => {
                    const next = !visualAidSettings.showCoordinateSystem;
                    setVisualAidSettings((prev) => ({
                      ...prev,
                      showCoordinateSystem: next,
                      showTorsoVector: next,
                    }));
                  }}
                  style={{
                    background: visualAidSettings.showCoordinateSystem ? 'rgba(156, 177, 201, 0.16)' : 'rgba(17, 24, 34, 0.88)',
                    backdropFilter: 'blur(8px)',
                    border: visualAidSettings.showCoordinateSystem ? '1px solid #c8d6e6' : '1px solid #243244',
                    borderRadius: 6,
                    padding: '5px 10px',
                    color: visualAidSettings.showCoordinateSystem ? '#c8d6e6' : '#E8E3DC',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Поворот (R)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !visualAidSettings.showAttackLine;
                    setVisualAidSettings((prev) => ({
                      ...prev,
                      showAttackLine: next,
                      showDistanceLine: next,
                      showFootVectors: next,
                    }));
                  }}
                  style={{
                    background: visualAidSettings.showAttackLine ? 'rgba(156, 177, 201, 0.16)' : 'rgba(17, 24, 34, 0.88)',
                    backdropFilter: 'blur(8px)',
                    border: visualAidSettings.showAttackLine ? '1px solid #c8d6e6' : '1px solid #243244',
                    borderRadius: 6,
                    padding: '5px 10px',
                    color: visualAidSettings.showAttackLine ? '#c8d6e6' : '#E8E3DC',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Вектор (G)
                </button>
                <button
                  type="button"
                  onClick={() => setShowGridOverlay((v) => !v)}
                  style={{
                    background: showGridOverlay ? 'rgba(156, 177, 201, 0.16)' : 'rgba(17, 24, 34, 0.88)',
                    backdropFilter: 'blur(8px)',
                    border: showGridOverlay ? '1px solid #c8d6e6' : '1px solid #243244',
                    borderRadius: 6,
                    padding: '5px 10px',
                    color: showGridOverlay ? '#c8d6e6' : '#E8E3DC',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Сетка 1×1м
                </button>
              </div>
            </div>

            {/* Нижние плашки телеметрии внутри 3D сцены */}
            <div
              style={{
                position: 'absolute',
                left: 16,
                right: 16,
                bottom: 14,
                zIndex: 10,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                pointerEvents: 'none',
              }}
            >
              {(() => {
                const toriDeg = Math.round(placement.coordinates?.tori?.yawDeg ?? ((placement.angles?.toriYaw ?? placement.rotTori?.[1] ?? 0) * 180) / Math.PI);
                const ukeDeg = Math.round(currentEpisode?.ukeSideAngleDeg ?? placement.evasionDeg ?? -45);
                const toriFmt = toriDeg > 0 ? `+${toriDeg}° CW` : toriDeg < 0 ? `${toriDeg}° CCW` : '0°';
                const ukeFmt = ukeDeg > 0 ? `+${ukeDeg}° CW` : ukeDeg < 0 ? `${ukeDeg}° CCW` : '0°';
                return (
                  <>
                    <div style={{
                      background: 'rgba(11, 16, 23, 0.90)',
                      border: '1px solid #243244',
                      borderRadius: 6,
                      padding: '4px 10px',
                      fontFamily: 'var(--font-mono, monospace)',
                      fontSize: '0.70rem',
                      fontWeight: 700,
                      color: '#E8E3DC',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}>
                      <span style={{ width: 6, height: 6, borderRadius: 99, background: '#c8d6e6' }} />
                      ТОРИ · {toriFmt}
                    </div>
                    <div style={{
                      background: 'rgba(11, 16, 23, 0.90)',
                      border: '1px solid #243244',
                      borderRadius: 6,
                      padding: '4px 12px',
                      fontFamily: 'var(--font-mono, monospace)',
                      fontSize: '0.70rem',
                      fontWeight: 700,
                      color: '#F4EFE6',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}>
                      <span style={{ width: 6, height: 6, borderRadius: 99, background: '#c8d6e6' }} />
                      МА-АЙ · {placement.finalDist.toFixed(2)} М
                    </div>
                    <div style={{
                      background: 'rgba(11, 16, 23, 0.90)',
                      border: '1px solid #243244',
                      borderRadius: 6,
                      padding: '4px 10px',
                      fontFamily: 'var(--font-mono, monospace)',
                      fontSize: '0.70rem',
                      fontWeight: 700,
                      color: '#E8E3DC',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}>
                      <span style={{ width: 6, height: 6, borderRadius: 99, background: '#c93b32' }} />
                      УКЭ · {ukeFmt}
                    </div>
                  </>
                );
              })()}
            </div>
          </>
        ) : (
        <div
          style={{
            position: 'absolute',
            top: 12,
            left: 12,
            right: 12,
            zIndex: 10,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 8,
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              background: 'rgba(11, 16, 23, 0.90)',
              backdropFilter: 'blur(8px)',
              border: '1px solid #243244',
              borderRadius: 6,
              padding: '6px 12px',
              color: '#eef2f6',
              fontSize: '0.78rem',
              fontWeight: 600,
              pointerEvents: 'auto',
              maxWidth: '68%',
            }}
          >
            <span style={{ color: '#c8d6e6', fontFamily: 'var(--font-mono, monospace)', marginRight: 8 }}>
              ШАГ {currentStepIdx + 1}/{chainedEpisodes.length}
            </span>
            <span>{currentEpisode.title?.replace(/^Шаг\s*\d+:\s*/i, '') || ''}</span>
          </div>

          <div style={{ display: 'flex', gap: 6, pointerEvents: 'auto' }}>
            <button
              type="button"
              onClick={resetCamera}
              style={{
                background: 'rgba(11, 16, 23, 0.9)',
                backdropFilter: 'blur(8px)',
                border: '1px solid #243244',
                borderRadius: 6,
                padding: '6px 10px',
                color: '#eef2f6',
                fontSize: '0.74rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
              title="Сбросить ракурс камеры"
            >
              Сброс камеры
            </button>
            <button
              type="button"
              data-testid="bunkai-fullscreen-toggle"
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
              title={isFullscreen ? 'Свернуть (Esc)' : 'Открыть демонстрацию во весь экран'}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                {isFullscreen ? 'Свернуть' : 'Во весь экран'}
              </span>
            </button>
          </div>
        </div>
        )}

        {/* Баннер обнаруженных отсутствующих клипов */}
        {missingClips.length > 0 && (
          <div
            style={{
              position: 'absolute',
              top: 48,
              left: 12,
              background: 'rgba(217, 119, 6, 0.92)',
              color: '#fff',
              padding: '6px 12px',
              borderRadius: 6,
              fontSize: '0.76rem',
              maxWidth: 440,
              boxShadow: '0 4px 12px rgba(0,0,0,0.6)',
              zIndex: 10,
            }}
          >
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <AlertTriangle size={14} color="#f59e0b" /> Отсутствуют клипы:
            </strong> {missingClips.join(', ')}.
          </div>
        )}
      </div>

      {/* Панель управления воспроизведением */}
      {!(hidePlaybackBar || studioMode) && (
      <div
        style={{
          background: '#111822',
          padding: '10px 14px',
          borderTop: '1px solid #243244',
          overflowX: 'hidden',
          flexShrink: 0,
          ...(isFullscreen ? { maxHeight: '38vh', overflowY: 'auto' } : {}),
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
          {/* Переключение шагов */}
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-subtle"
              disabled={currentStepIdx === 0}
              onClick={handlePrevStep}
              style={{
                padding: '6px 10px',
                fontSize: '0.82rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                background: '#0b1017',
                border: '1px solid #243244',
                color: '#eef2f6',
                opacity: currentStepIdx === 0 ? 0.45 : 1,
              }}
            >
              <ChevronLeft size={14} /> Предыдущий
            </button>
            {isFullscreen ? (
              <select
                value={currentStepIdx}
                onChange={(e) => handleStepSelect(Number(e.target.value))}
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
                aria-label="Выбор шага бункай"
              >
                {chainedEpisodes.map((ep, idx) => (
                  <option key={idx} value={idx}>
                    {idx + 1}/{chainedEpisodes.length}: {(ep.title || `Шаг ${idx + 1}`).replace(/^Шаг\s*\d+:\s*/i, '')}
                  </option>
                ))}
              </select>
            ) : (
              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#c8d6e6', minWidth: 56, textAlign: 'center' }}>
                {currentStepIdx + 1} / {chainedEpisodes.length}
              </span>
            )}
            <button
              type="button"
              className="btn btn-subtle"
              disabled={currentStepIdx === chainedEpisodes.length - 1}
              onClick={handleNextStep}
              style={{
                padding: '6px 10px',
                fontSize: '0.82rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                background: '#0b1017',
                border: '1px solid #243244',
                color: '#eef2f6',
                opacity: currentStepIdx === chainedEpisodes.length - 1 ? 0.45 : 1,
              }}
            >
              Следующий <ChevronRight size={14} />
            </button>
          </div>

          {/* Основные кнопки плеера */}
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              style={{
                minWidth: 130,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
                fontWeight: 700,
                fontSize: '0.82rem',
                cursor: 'pointer',
              }}
              onClick={handleTogglePlay}
            >
              {isPlaying && (!stepCompleted || autoAdvance || isLoopingStep) ? (
                <><Pause size={13} fill="currentColor" /> Пауза</>
              ) : (
                <><Play size={13} fill="currentColor" /> Воспроизведение</>
              )}
            </button>
            {/* Режимы демонстрации: Пошагово / Цельно (Весь бункай) */}
            <div style={{ display: 'flex', gap: 4, background: '#0b1017', border: '1px solid #243244', padding: 3, borderRadius: 6 }}>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setAutoAdvance(false);
                  setScrubProgress(null);
                  setStepCompleted(false);
                  zanshinTimerRef.current = 0;
                  setIsPlaying(true);
                  setReplayNonce((n) => n + 1);
                }}
                style={{
                  padding: '5px 12px',
                  fontSize: '0.8rem',
                  borderRadius: 5,
                  border: !autoAdvance ? '1px solid #c8d6e6' : '1px solid transparent',
                  background: !autoAdvance ? 'rgba(156, 177, 201, 0.16)' : 'transparent',
                  color: !autoAdvance ? '#c8d6e6' : '#74859a',
                  fontWeight: !autoAdvance ? 700 : 500,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
                title="Пошаговая демонстрация (по одному шагу)"
              >
                <ListOrdered size={13} />
                Пошагово
              </button>
              <button
                type="button"
                className="btn"
                onClick={handlePlayEntireBunkai}
                style={{
                  padding: '5px 12px',
                  fontSize: '0.8rem',
                  borderRadius: 5,
                  border: autoAdvance ? '1px solid #c93b32' : '1px solid transparent',
                  background: autoAdvance ? 'rgba(201, 59, 50, 0.2)' : 'transparent',
                  color: autoAdvance ? '#ff9e96' : '#74859a',
                  fontWeight: autoAdvance ? 700 : 500,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
                title="Цельная демонстрация всего бункая"
              >
                <Swords size={13} />
                Весь бункай
              </button>
            </div>
            <button
              type="button"
              className="btn btn-subtle"
              onClick={handleReplayStep}
              title="Повторить текущий шаг"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                background: '#0b1017',
                border: '1px solid #243244',
                color: '#eef2f6',
              }}
            >
              <RotateCcw size={13} /> Повтор
            </button>
            <button
              type="button"
              className="btn"
              data-testid="bunkai-loop-toggle"
              style={{
                borderColor: isLoopingStep ? '#10b981' : undefined,
                background: isLoopingStep ? 'rgba(16, 185, 129, 0.22)' : undefined,
                color: isLoopingStep ? '#6ee7b7' : undefined,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
              onClick={() => {
                const next = !isLoopingStep;
                setIsLoopingStep(next);
                if (next) {
                  setAutoAdvance(false);
                  if (stepCompleted || !isPlaying || phraseRef.current >= 0.99) {
                    setScrubProgress(null);
                    setStepCompleted(false);
                    zanshinTimerRef.current = 0;
                    phraseRef.current = 0;
                    setIsPlaying(true);
                    setReplayNonce((n) => n + 1);
                  }
                }
              }}
              title={isLoopingStep ? 'Зацикливание текущего шага включено' : 'Включить зацикливание текущего шага'}
            >
              <RotateCcw size={13} color={isLoopingStep ? '#34d399' : undefined} />
              {isLoopingStep ? 'Цикл: ВКЛ' : 'Цикл: ВЫКЛ'}
            </button>
            <button
              type="button"
              className="btn"
              data-testid="bunkai-auto-toggle"
              style={{
                borderColor: autoAdvance ? '#10b981' : undefined,
                background: autoAdvance ? 'rgba(16, 185, 129, 0.20)' : undefined,
                color: autoAdvance ? '#6ee7b7' : undefined,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
              onClick={() => {
                const next = !autoAdvance;
                setAutoAdvance(next);
                if (next) {
                  setIsLoopingStep(false);
                  if (stepCompleted || !isPlaying || phraseRef.current >= 0.99) {
                    setScrubProgress(null);
                    setStepCompleted(false);
                    zanshinTimerRef.current = 0;
                    phraseRef.current = 0;
                    setIsPlaying(true);
                    setReplayNonce((n) => n + 1);
                  }
                }
              }}
              title={autoAdvance ? 'Автопереход к следующим шагам включен' : 'Включить автопереход по всем шагам'}
            >
              <Swords size={13} color={autoAdvance ? '#34d399' : undefined} />
              {autoAdvance ? 'Авто: ВКЛ' : 'Авто: ВЫКЛ'}
            </button>
            <button
              type="button"
              className="btn"
              data-testid="bunkai-continuous-toggle"
              style={{
                borderColor: stateMode === 'continuous' ? '#c8d6e6' : 'rgba(238, 242, 246, 0.18)',
                background: stateMode === 'continuous' ? 'rgba(156, 177, 201, 0.16)' : 'rgba(255, 255, 255, 0.04)',
                color: stateMode === 'continuous' ? '#eef4fa' : '#b4c0cf',
                fontWeight: stateMode === 'continuous' ? 700 : 500,
              }}
              onClick={() => {
                const nextMode = stateMode === 'continuous' ? 'standalone' : 'continuous';
                setStateMode(nextMode);
                setScrubProgress(null);
                setStepCompleted(false);
                zanshinTimerRef.current = 0;
                phraseRef.current = 0;
                setIsPlaying(true);
                setReplayNonce((n) => n + 1);
              }}
              title={
                stateMode === 'continuous'
                  ? 'Непрерывный поток боя: каждый шаг начинается из конечной позиции и стойки предыдущего'
                  : 'Изолированный режим: текущий шаг выполняется отдельно по центру татами'
              }
            >
              {stateMode === 'continuous' ? 'Непрерывно' : 'Изолированно'}
            </button>
            {canEdit && (
              <button
                type="button"
                className="btn"
                onClick={() => setShowUke2(!showUke2)}
              >
                {showUke2 ? '2 Участника' : '+ Укэ 2'}
              </button>
            )}
            <button
              type="button"
              className="btn btn-subtle"
              onClick={resetCamera}
              style={{ background: '#0b1017', border: '1px solid #243244', color: '#eef2f6' }}
            >
              Сброс камеры
            </button>
          </div>

          {/* Скорость воспроизведения */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            {[0.5, 1.0, 1.5, 2.0].map((s) => {
              const isActive = speed === s;
              return (
                <button
                  key={s}
                  type="button"
                  style={{
                    padding: '5px 9px',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    borderRadius: 5,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    border: isActive ? '1px solid #c8d6e6' : '1px solid #243244',
                    background: isActive ? '#c8d6e6' : '#0b1017',
                    color: isActive ? '#0b1017' : '#eef2f6',
                  }}
                  onClick={() => setSpeed(s)}
                >
                  {s}x
                </button>
              );
            })}
          </div>
        </div>

        {canEdit && !hideEditorPanel ? (
          <>
            {/* ПЕРЕКЛЮЧАТЕЛЬ РЕЖИМА ПАНЕЛИ: УНИВЕРСАЛЬНАЯ ПАНЕЛЬ (9 ГРУПП) vs КОМПАКТНЫЕ КАРТОЧКИ */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 14, alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn"
            onClick={() => setPanelViewMode('universal')}
            style={{
              padding: '6px 14px',
              fontSize: '0.82rem',
              fontWeight: 700,
              background: panelViewMode === 'universal' ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.05)',
              border: panelViewMode === 'universal' ? '1.5px solid #f8fafc' : '1px solid #334155',
              color: panelViewMode === 'universal' ? '#f8fafc' : '#cbd5e1',
              borderRadius: 6,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Sliders size={14} color={panelViewMode === 'universal' ? '#f8fafc' : '#cbd5e1'} />
            Универсальная панель управления движениями (7 групп)
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setPanelViewMode('compact')}
            style={{
              padding: '6px 14px',
              fontSize: '0.82rem',
              fontWeight: 700,
              background: panelViewMode === 'compact' ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.05)',
              border: panelViewMode === 'compact' ? '1.5px solid #f8fafc' : '1px solid #334155',
              color: panelViewMode === 'compact' ? '#f8fafc' : '#cbd5e1',
              borderRadius: 6,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Zap size={14} color={panelViewMode === 'compact' ? '#f8fafc' : '#cbd5e1'} />
            Компактные карточки
          </button>
        </div>

        {panelViewMode === 'universal' ? (
          <BunkaiMotionControlPanel
            currentStepIndex={currentStepIdx}
            currentEpisode={currentEpisode}
            placement={placement}
            showUke2={showUke2}
            onParamChange={handleUniversalParamChange}
            onReplayStep={handleReplayStep}
            onScrubStep={handleScrubStep}
            visualAidSettings={visualAidSettings}
            onVisualAidToggle={handleVisualAidToggle}
          />
        ) : (
          /* ПАНЕЛЬ УПРАВЛЕНИЯ ДВИЖЕНИЯМИ БУНКАЙ (ДИСТАНЦИЯ, УГЛЫ, СТОЙКИ, УДАРЫ, БЛОКИ) */
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: 14,
              background: '#121217',
              padding: '14px 16px',
              borderRadius: 8,
              border: '1px solid #272732',
            }}
          >
          {/* КАРТОЧКА 1: ДИСТАНЦИЯ МА-АЙ И УГЛЫ ВЗАИМОДЕЙСТВИЯ */}
          <div
            style={{
              background: 'rgba(255, 255, 255, 0.03)',
              padding: '12px 14px',
              borderRadius: 8,
              border: '1px solid rgba(255, 255, 255, 0.08)',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            {/* 1.1 Боевая дистанция (Ма-ай) */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', marginBottom: 6 }}>
                <span style={{ color: '#c5a059', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <Ruler size={14} /> Дистанция боя (Ма-ай):
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span
                    style={{
                      background: (maaiInfo.color || '#10b981') + '22',
                      color: maaiInfo.color || '#10b981',
                      border: `1px solid ${(maaiInfo.color || '#10b981')}55`,
                      padding: '2px 7px',
                      borderRadius: 4,
                      fontSize: '0.74rem',
                      fontWeight: 700,
                    }}
                  >
                    {placement.finalDist.toFixed(2)} м · {maaiInfo.label.split(' ')[0]}
                  </span>
                  {customDistance !== null && (
                    <button
                      type="button"
                      onClick={() => setCustomDistance(null)}
                      title="Сбросить дистанцию в сценарную"
                      style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 0 }}
                    >
                      <RotateCcw size={12} />
                    </button>
                  )}
                </div>
              </div>
              <input
                type="range"
                min="0.80"
                max="2.80"
                step="0.05"
                value={customDistance !== null ? customDistance : (currentEpisode.optimalDistance || 1.45)}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setCustomDistance(val);
                  notifyParamChange('combatDistance', val);
                }}
                style={{ width: '100%', accentColor: '#c5a059', cursor: 'pointer' }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: '#94a3b8', marginTop: 2 }}>
                <span>0.8м (Чика-ма)</span>
                <span>1.45м (Иссоку)</span>
                <span>2.8м (То-ма)</span>
              </div>
            </div>

            {/* 1.2 Направление атаки Тори (Угольное доги) - сохраняет вектор, не доворачивается к защитнику */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', marginBottom: 4 }}>
                <span style={{ color: '#eef4fa', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <Compass size={14} color="#c8d6e6" /> Направление атаки Тори:
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ color: '#eef4fa', fontWeight: 700, fontFamily: 'var(--font-mono, monospace)' }}>
                    {toriAngleOffsetDeg > 0 ? `+${toriAngleOffsetDeg}` : toriAngleOffsetDeg}°
                    {toriAngleOffsetDeg === 0 ? ' (Прямо)' : toriAngleOffsetDeg < 0 ? ' (Слева)' : ' (Справа)'}
                  </span>
                  {toriAngleOffsetDeg !== 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setToriAngleOffsetDeg(0);
                        notifyParamChange('attackAngleDeg', 0);
                        notifyParamChange('toriAngleOffsetDeg', 0);
                      }}
                      title="Сбросить направление атаки"
                      style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 0 }}
                    >
                      <RotateCcw size={12} />
                    </button>
                  )}
                </div>
              </div>
              <div style={{ fontSize: '0.70rem', color: '#94a3b8', marginBottom: 4 }}>
                Траектория атаки Тори строго зафиксирована (не доворачивается к защитнику)
              </div>
              <input
                type="range"
                min="-90"
                max="90"
                step="5"
                value={toriAngleOffsetDeg}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  setToriAngleOffsetDeg(val);
                  notifyParamChange('toriAngleOffsetDeg', val);
                }}
                style={{ width: '100%', accentColor: '#c8d6e6', cursor: 'pointer' }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: '#94a3b8', marginTop: 2 }}>
                <span>-90° (Слева)</span>
                <span>Фронт (0°)</span>
                <span>+90° (Справа)</span>
              </div>
            </div>

            {/* 1.3 Угол ухода защищающегося (Укэ / Тай-сабаки) - модель всегда смотрит на противника */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', marginBottom: 4 }}>
                <span style={{ color: '#f8fafc', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <Shield size={14} color="#f8fafc" /> Угол ухода Укэ (Белый / Тай-сабаки):
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ color: '#f8fafc', fontWeight: 700, fontFamily: 'monospace' }}>
                    {ukeEvasionAngleDeg > 0 ? `+${ukeEvasionAngleDeg}` : ukeEvasionAngleDeg}°
                    {ukeEvasionAngleDeg === 0 ? ' (По линии)' : ukeEvasionAngleDeg < 0 ? ' (Влево)' : ' (Вправо)'}
                  </span>
                  {ukeEvasionAngleDeg !== 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setUkeEvasionAngleDeg(0);
                        notifyParamChange('ukeEvasionAngleDeg', 0);
                      }}
                      title="Сбросить угол ухода"
                      style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 0 }}
                    >
                      <RotateCcw size={12} />
                    </button>
                  )}
                </div>
              </div>
              <div style={{ fontSize: '0.70rem', color: '#94a3b8', marginBottom: 6 }}>
                Уход с линии атаки (Тай-сабаки) · <strong style={{ color: '#f8fafc' }}>Укэ всем телом смотрит на Тори</strong>
              </div>

              {/* Быстрые пресеты Тай-сабаки для проверки взаимодействия */}
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 6 }}>
                {[
                  { label: 'Диаг. влево (-45°)', deg: -45 },
                  { label: 'Влево (-35°)', deg: -35 },
                  { label: 'Линия (0°)', deg: 0 },
                  { label: 'Вправо (+35°)', deg: 35 },
                  { label: 'Диаг. вправо (+45°)', deg: 45 },
                ].map((preset) => {
                  const isCurrent = ukeEvasionAngleDeg === preset.deg;
                  return (
                    <button
                      key={preset.deg}
                      type="button"
                      onClick={() => {
                        setUkeEvasionAngleDeg(preset.deg);
                        notifyParamChange('ukeEvasionAngleDeg', preset.deg);
                      }}
                      style={{
                        padding: '2px 7px',
                        borderRadius: 4,
                        fontSize: '0.70rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        border: isCurrent ? '1px solid #f8fafc' : '1px solid #334155',
                        background: isCurrent ? 'rgba(255, 255, 255, 0.16)' : '#1e293b',
                        color: isCurrent ? '#ffffff' : '#cbd5e1',
                      }}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <input
                type="range"
                min="-90"
                max="90"
                step="5"
                value={ukeEvasionAngleDeg}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  setUkeEvasionAngleDeg(val);
                  notifyParamChange('ukeEvasionAngleDeg', val);
                }}
                style={{ width: '100%', accentColor: '#f8fafc', cursor: 'pointer' }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: '#94a3b8', marginTop: 2 }}>
                <span>-90° (Влево)</span>
                <span>0° (Прямо)</span>
                <span>+90° (Вправо)</span>
              </div>
            </div>
          </div>

          {/* КАРТОЧКА 2: АТАКУЮЩИЙ (ТОРИ — УГОЛЬНОЕ ДОГИ) */}
          <div
            style={{
              background: 'rgba(156, 177, 201, 0.05)',
              padding: '12px 14px',
              borderRadius: 8,
              border: '1px solid #40546f',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: '#eef4fa', fontWeight: 700, fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <Zap size={15} color="#c8d6e6" /> Тори — Атакующий (Угольное доги / 攻撃)
              </span>
              {customToriClip && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomToriClip('');
                    notifyParamChange('toriClip', '');
                  }}
                  style={{ background: 'transparent', border: 'none', color: '#94a3b8', fontSize: '0.7rem', cursor: 'pointer' }}
                >
                  Сбросить атаку
                </button>
              )}
            </div>

            {/* Выбор удара Тори */}
            <div>
              <label style={{ fontSize: '0.75rem', color: '#cbd5e1', fontWeight: 600, display: 'block', marginBottom: 3 }}>
                Удар / Атака кулаком или ногой:
              </label>
              <select
                value={customToriClip || toriPart.clipName || 'oi_zuki_right'}
                onChange={(e) => {
                  setCustomToriClip(e.target.value);
                  notifyParamChange('toriClip', e.target.value);
                }}
                style={{
                  width: '100%',
                  padding: '6px 8px',
                  borderRadius: 6,
                  background: '#1a1a24',
                  color: '#f8fafc',
                  border: '1px solid #475569',
                  fontSize: '0.79rem',
                  cursor: 'pointer',
                }}
              >
                {BUNKAI_ATTACK_STRIKES.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>

            {/* Стойки Тори: Начальная и Конечная */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                  <label style={{ fontSize: '0.73rem', color: '#cbd5e1' }}>Нач. стойка Тори:</label>
                  <button
                    type="button"
                    onClick={() => {
                      const next = toggleStanceSide(customToriStance, toriPart.stance);
                      setCustomToriStance(next);
                      notifyParamChange('toriStance', next);
                    }}
                    title="Сменить сторону"
                    style={{ background: '#1e293b', border: '1px solid #334155', color: '#f8fafc', borderRadius: 3, padding: '1px 5px', fontSize: '0.68rem', cursor: 'pointer' }}
                  >
                    ⇄
                  </button>
                </div>
                <select
                  value={customToriStance}
                  onChange={(e) => {
                    setCustomToriStance(e.target.value);
                    notifyParamChange('toriStance', e.target.value);
                  }}
                  style={{ width: '100%', padding: '5px 6px', borderRadius: 6, background: '#1a1a24', color: '#f8fafc', border: '1px solid #334155', fontSize: '0.76rem', cursor: 'pointer' }}
                >
                  <option value="">По сценарию ({toriPart.stance || 'zenkutsu'})</option>
                  <optgroup label="Дзэнкуцу-дати">
                    <option value="zenkutsu_dachi_left">Левая Дзэнкуцу (Хидари)</option>
                    <option value="zenkutsu_dachi_right">Правая Дзэнкуцу (Миги)</option>
                  </optgroup>
                  <optgroup label="Кокуцу-дати">
                    <option value="kokutsu_dachi_left">Левая Кокуцу (Хидари)</option>
                    <option value="kokutsu_dachi_right">Правая Кокуцу (Миги)</option>
                  </optgroup>
                  <optgroup label="Фудо-дати">
                    <option value="fudo_dachi">Левая Фудо (Хидари)</option>
                    <option value="fudo_dachi_right">Правая Фудо (Миги)</option>
                  </optgroup>
                  <optgroup label="Симметричные">
                    <option value="kiba_dachi">Киба-дати (Всадник)</option>
                    <option value="stance_shiko">Сико-дати (Квадрат)</option>
                    <option value="heiko_dachi">Хэйко-дати (Готовность)</option>
                    <option value="stance_musubi">Мусуби-дати (Поклон)</option>
                  </optgroup>
                </select>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                  <label style={{ fontSize: '0.73rem', color: '#cbd5e1' }}>Кон. стойка Тори:</label>
                  {customToriFinalStance && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomToriFinalStance('');
                        notifyParamChange('toriFinalStance', '');
                      }}
                      style={{ background: 'transparent', border: 'none', color: '#94a3b8', fontSize: '0.68rem', cursor: 'pointer', padding: 0 }}
                    >
                      Сброс
                    </button>
                  )}
                </div>
                <select
                  value={customToriFinalStance}
                  onChange={(e) => {
                    setCustomToriFinalStance(e.target.value);
                    notifyParamChange('toriFinalStance', e.target.value);
                  }}
                  style={{ width: '100%', padding: '5px 6px', borderRadius: 6, background: '#1a1a24', color: '#f8fafc', border: '1px solid #334155', fontSize: '0.76rem', cursor: 'pointer' }}
                >
                  <option value="">Авто (по сценарию)</option>
                  <optgroup label="Дзэнкуцу-дати">
                    <option value="zenkutsu_dachi_left">Левая Дзэнкуцу</option>
                    <option value="zenkutsu_dachi_right">Правая Дзэнкуцу</option>
                  </optgroup>
                  <optgroup label="Кокуцу-дати">
                    <option value="kokutsu_dachi_left">Левая Кокуцу</option>
                    <option value="kokutsu_dachi_right">Правая Кокуцу</option>
                  </optgroup>
                  <optgroup label="Фудо-дати">
                    <option value="fudo_dachi">Левая Фудо</option>
                    <option value="fudo_dachi_right">Правая Фудо</option>
                  </optgroup>
                  <optgroup label="Симметричные">
                    <option value="kiba_dachi">Киба-дати</option>
                    <option value="stance_shiko">Сико-дати</option>
                    <option value="heiko_dachi">Хэйко-дати</option>
                  </optgroup>
                </select>
              </div>
            </div>

            {/* Контекстная постановка ноги при ударе ногой Тори */}
            {isToriKick && (
              <div style={{ padding: '8px 10px', background: 'rgba(156, 177, 201, 0.08)', borderRadius: 6, border: '1px solid rgba(156, 177, 201, 0.28)' }}>
                <div style={{ fontSize: '0.73rem', color: '#eef4fa', fontWeight: 600, marginBottom: 5 }}>
                  Постановка ноги при ударе ногой Тори:
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <button
                    type="button"
                    style={{
                      padding: '5px 8px',
                      borderRadius: 5,
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      background: (toriLandingMode === 'back' || (toriLandingMode === 'auto' && toriPart.landingMode === 'back')) ? '#c8d6e6' : '#182230',
                      color: (toriLandingMode === 'back' || (toriLandingMode === 'auto' && toriPart.landingMode === 'back')) ? '#0b1017' : '#eef2f6',
                      border: (toriLandingMode === 'back' || (toriLandingMode === 'auto' && toriPart.landingMode === 'back')) ? '1px solid #eef4fa' : '1px solid #243244',
                    }}
                    onClick={() => {
                      setToriLandingMode('back');
                      notifyParamChange('toriLandingMode', 'back');
                      const finalSt = customToriStance || toriPart.stance || 'zenkutsu_dachi_left';
                      setCustomToriFinalStance(finalSt);
                      notifyParamChange('toriFinalStance', finalSt);
                    }}
                  >
                    🔙 Ногу назад (в исходную)
                  </button>
                  <button
                    type="button"
                    style={{
                      padding: '5px 8px',
                      borderRadius: 5,
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      background: (toriLandingMode === 'forward' || (toriLandingMode === 'auto' && toriPart.landingMode === 'forward')) ? '#c8d6e6' : '#182230',
                      color: (toriLandingMode === 'forward' || (toriLandingMode === 'auto' && toriPart.landingMode === 'forward')) ? '#0b1017' : '#eef2f6',
                      border: (toriLandingMode === 'forward' || (toriLandingMode === 'auto' && toriPart.landingMode === 'forward')) ? '1px solid #eef4fa' : '1px solid #243244',
                    }}
                    onClick={() => {
                      setToriLandingMode('forward');
                      notifyParamChange('toriLandingMode', 'forward');
                      const nextStance = (customToriStance || toriPart.stance || '').includes('left') ? 'zenkutsu_dachi_right' : 'zenkutsu_dachi_left';
                      setCustomToriFinalStance(nextStance);
                      notifyParamChange('toriFinalStance', nextStance);
                    }}
                  >
                    🔜 Ногу вперед (со сменой)
                  </button>
                </div>
              </div>
            )}

            {/* Конечный угол поворота Тори (End Yaw) */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                <label style={{ fontSize: '0.73rem', color: '#cbd5e1', fontWeight: 600 }}>Конечный угол поворота Тори:</label>
                <span style={{ fontSize: '0.75rem', color: '#f8fafc', fontWeight: 700, fontFamily: 'monospace' }}>
                  {(() => {
                    const dispToriAngle = customToriEndYawDeg !== null
                      ? customToriEndYawDeg
                      : (placement.coordinates?.tori?.yawDeg ?? Math.round(((placement.angles?.toriYaw ?? placement.rotTori[1]) * 180) / Math.PI));
                    return `${dispToriAngle > 0 ? `+${dispToriAngle}` : dispToriAngle}°`;
                  })()}
                </span>
              </div>
              <input
                type="range"
                min="-180"
                max="180"
                step="5"
                value={customToriEndYawDeg !== null
                  ? customToriEndYawDeg
                  : (placement.coordinates?.tori?.yawDeg ?? Math.round(((placement.angles?.toriYaw ?? placement.rotTori[1]) * 180) / Math.PI))}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  setCustomToriEndYawDeg(val);
                  notifyParamChange('toriEndAngleDeg', val);
                  notifyParamChange('customToriYawDeg', val);
                }}
                style={{ width: '100%', accentColor: '#c8d6e6', cursor: 'pointer' }}
              />
              <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                {[0, 45, 90, 180, -90, -45].map((ang) => {
                  const currentVal = customToriEndYawDeg !== null
                    ? customToriEndYawDeg
                    : (placement.coordinates?.tori?.yawDeg ?? Math.round(((placement.angles?.toriYaw ?? placement.rotTori[1]) * 180) / Math.PI));
                  return (
                    <button
                      key={ang}
                      type="button"
                      onClick={() => {
                        setCustomToriEndYawDeg(ang);
                        notifyParamChange('toriEndAngleDeg', ang);
                        notifyParamChange('customToriYawDeg', ang);
                      }}
                      style={{
                        flex: 1,
                        padding: '2px 4px',
                        fontSize: '0.67rem',
                        fontWeight: 600,
                        borderRadius: 4,
                        background: currentVal === ang ? '#f8fafc' : '#1e293b',
                        color: currentVal === ang ? '#0f172a' : '#cbd5e1',
                        border: '1px solid #334155',
                        cursor: 'pointer',
                      }}
                    >
                      {ang}°
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* КАРТОЧКА 3: ЗАЩИЩАЮЩИЙСЯ (УКЭ 1 — БЕЛОЕ ДОГИ) */}
          <div
            style={{
              background: 'rgba(248, 250, 252, 0.04)',
              padding: '12px 14px',
              borderRadius: 8,
              border: '1px solid rgba(248, 250, 252, 0.25)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: '#f8fafc', fontWeight: 700, fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <Shield size={15} color="#f8fafc" /> Укэ 1 — Защищающийся (Белое доги / 防御)
              </span>
              {customUkeClip && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomUkeClip('');
                    notifyParamChange('ukeClip', '');
                  }}
                  style={{ background: 'transparent', border: 'none', color: '#94a3b8', fontSize: '0.7rem', cursor: 'pointer' }}
                >
                  Сбросить блок
                </button>
              )}
            </div>

            {/* Выбор блока / защиты Укэ */}
            <div>
              <label style={{ fontSize: '0.75rem', color: '#cbd5e1', fontWeight: 600, display: 'block', marginBottom: 3 }}>
                Блок / Защитное действие или контрудар:
              </label>
              <select
                value={customUkeClip || uke1Part.clipName || 'age_uke_left'}
                onChange={(e) => {
                  setCustomUkeClip(e.target.value);
                  notifyParamChange('ukeClip', e.target.value);
                }}
                style={{
                  width: '100%',
                  padding: '6px 8px',
                  borderRadius: 6,
                  background: '#1a1a24',
                  color: '#f8fafc',
                  border: '1px solid #475569',
                  fontSize: '0.79rem',
                  cursor: 'pointer',
                }}
              >
                {BUNKAI_DEFENSE_BLOCKS.map((b) => (
                  <option key={b.value} value={b.value}>{b.label}</option>
                ))}
              </select>
            </div>

            {/* Стойки Укэ: Начальная и Конечная */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                  <label style={{ fontSize: '0.73rem', color: '#cbd5e1' }}>Нач. стойка Укэ:</label>
                  <button
                    type="button"
                    onClick={() => {
                      const next = toggleStanceSide(customUkeStance, uke1Part.stance);
                      setCustomUkeStance(next);
                      notifyParamChange('ukeStance', next);
                    }}
                    title="Сменить сторону"
                    style={{ background: '#1e293b', border: '1px solid #334155', color: '#f8fafc', borderRadius: 3, padding: '1px 5px', fontSize: '0.68rem', cursor: 'pointer' }}
                  >
                    ⇄
                  </button>
                </div>
                <select
                  value={customUkeStance}
                  onChange={(e) => {
                    setCustomUkeStance(e.target.value);
                    notifyParamChange('ukeStance', e.target.value);
                  }}
                  style={{ width: '100%', padding: '5px 6px', borderRadius: 6, background: '#1a1a24', color: '#f8fafc', border: '1px solid #334155', fontSize: '0.76rem', cursor: 'pointer' }}
                >
                  <option value="">По сценарию ({uke1Part.stance || 'zenkutsu'})</option>
                  <optgroup label="Дзэнкуцу-дати">
                    <option value="zenkutsu_dachi_left">Левая Дзэнкуцу (Хидари)</option>
                    <option value="zenkutsu_dachi_right">Правая Дзэнкуцу (Миги)</option>
                  </optgroup>
                  <optgroup label="Кокуцу-дати">
                    <option value="kokutsu_dachi_left">Левая Кокуцу (Хидари)</option>
                    <option value="kokutsu_dachi_right">Правая Кокуцу (Миги)</option>
                  </optgroup>
                  <optgroup label="Фудо-дати">
                    <option value="fudo_dachi">Левая Фудо (Хидари)</option>
                    <option value="fudo_dachi_right">Правая Фудо (Миги)</option>
                  </optgroup>
                  <optgroup label="Симметричные">
                    <option value="kiba_dachi">Киба-дати (Всадник)</option>
                    <option value="stance_shiko">Сико-дати (Квадрат)</option>
                    <option value="heiko_dachi">Хэйко-дати (Готовность)</option>
                    <option value="stance_musubi">Мусуби-дати (Поклон)</option>
                  </optgroup>
                </select>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                  <label style={{ fontSize: '0.73rem', color: '#cbd5e1' }}>Кон. стойка Укэ:</label>
                  {customUkeFinalStance && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomUkeFinalStance('');
                        notifyParamChange('ukeFinalStance', '');
                      }}
                      style={{ background: 'transparent', border: 'none', color: '#94a3b8', fontSize: '0.68rem', cursor: 'pointer', padding: 0 }}
                    >
                      Сброс
                    </button>
                  )}
                </div>
                <select
                  value={customUkeFinalStance}
                  onChange={(e) => {
                    setCustomUkeFinalStance(e.target.value);
                    notifyParamChange('ukeFinalStance', e.target.value);
                  }}
                  style={{ width: '100%', padding: '5px 6px', borderRadius: 6, background: '#1a1a24', color: '#f8fafc', border: '1px solid #334155', fontSize: '0.76rem', cursor: 'pointer' }}
                >
                  <option value="">Авто (по сценарию)</option>
                  <optgroup label="Дзэнкуцу-дати">
                    <option value="zenkutsu_dachi_left">Левая Дзэнкуцу</option>
                    <option value="zenkutsu_dachi_right">Правая Дзэнкуцу</option>
                  </optgroup>
                  <optgroup label="Кокуцу-дати">
                    <option value="kokutsu_dachi_left">Левая Кокуцу</option>
                    <option value="kokutsu_dachi_right">Правая Кокуцу</option>
                  </optgroup>
                  <optgroup label="Фудо-дати">
                    <option value="fudo_dachi">Левая Фудо</option>
                    <option value="fudo_dachi_right">Правая Фудо</option>
                  </optgroup>
                  <optgroup label="Симметричные">
                    <option value="kiba_dachi">Киба-дати</option>
                    <option value="stance_shiko">Сико-дати</option>
                    <option value="heiko_dachi">Хэйко-дати</option>
                  </optgroup>
                </select>
              </div>
            </div>

            {/* Контекстная постановка ноги при ударе ногой Укэ */}
            {isUkeKick && (
              <div style={{ padding: '8px 10px', background: 'rgba(255, 255, 255, 0.06)', borderRadius: 6, border: '1px solid rgba(255, 255, 255, 0.20)' }}>
                <div style={{ fontSize: '0.73rem', color: '#f8fafc', fontWeight: 600, marginBottom: 5 }}>
                  Постановка ноги при ударе ногой Укэ:
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <button
                    type="button"
                    style={{
                      padding: '5px 8px',
                      borderRadius: 4,
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      background: (ukeLandingMode === 'back' || (ukeLandingMode === 'auto' && uke1Part.landingMode === 'back')) ? '#f8fafc' : '#1e293b',
                      color: (ukeLandingMode === 'back' || (ukeLandingMode === 'auto' && uke1Part.landingMode === 'back')) ? '#0f172a' : '#f8fafc',
                      border: (ukeLandingMode === 'back' || (ukeLandingMode === 'auto' && uke1Part.landingMode === 'back')) ? '1px solid #ffffff' : '1px solid #334155',
                    }}
                    onClick={() => {
                      setUkeLandingMode('back');
                      notifyParamChange('ukeLandingMode', 'back');
                      const finalSt = customUkeStance || uke1Part.stance || 'zenkutsu_dachi_left';
                      setCustomUkeFinalStance(finalSt);
                      notifyParamChange('ukeFinalStance', finalSt);
                    }}
                  >
                    🔙 Ногу назад (в исходную)
                  </button>
                  <button
                    type="button"
                    style={{
                      padding: '5px 8px',
                      borderRadius: 4,
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      background: (ukeLandingMode === 'forward' || (ukeLandingMode === 'auto' && uke1Part.landingMode === 'forward')) ? '#f8fafc' : '#1e293b',
                      color: (ukeLandingMode === 'forward' || (ukeLandingMode === 'auto' && uke1Part.landingMode === 'forward')) ? '#0f172a' : '#f8fafc',
                      border: (ukeLandingMode === 'forward' || (ukeLandingMode === 'auto' && uke1Part.landingMode === 'forward')) ? '1px solid #ffffff' : '1px solid #334155',
                    }}
                    onClick={() => {
                      setUkeLandingMode('forward');
                      notifyParamChange('ukeLandingMode', 'forward');
                      const nextStance = (customUkeStance || uke1Part.stance || '').includes('left') ? 'zenkutsu_dachi_right' : 'zenkutsu_dachi_left';
                      setCustomUkeFinalStance(nextStance);
                      notifyParamChange('ukeFinalStance', nextStance);
                    }}
                  >
                    🔜 Ногу вперед (со сменой)
                  </button>
                </div>
              </div>
            )}

            {/* Конечный угол поворота Укэ 1 (End Yaw) */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                <label style={{ fontSize: '0.73rem', color: '#cbd5e1', fontWeight: 600 }}>Конечный угол поворота Укэ:</label>
                <span style={{ fontSize: '0.75rem', color: '#f8fafc', fontWeight: 700, fontFamily: 'monospace' }}>
                  {(() => {
                    const dispUkeAngle = customUkeEndYawDeg !== null
                      ? customUkeEndYawDeg
                      : (placement.coordinates?.uke1?.yawDeg ?? Math.round(((placement.angles?.uke1Yaw ?? placement.rotUke1[1]) * 180) / Math.PI));
                    return `${dispUkeAngle > 0 ? `+${dispUkeAngle}` : dispUkeAngle}°`;
                  })()}
                </span>
              </div>
              <input
                type="range"
                min="-180"
                max="180"
                step="5"
                value={customUkeEndYawDeg !== null
                  ? customUkeEndYawDeg
                  : (placement.coordinates?.uke1?.yawDeg ?? Math.round(((placement.angles?.uke1Yaw ?? placement.rotUke1[1]) * 180) / Math.PI))}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  setCustomUkeEndYawDeg(val);
                  notifyParamChange('ukeEndAngleDeg', val);
                  notifyParamChange('customUkeYawDeg', val);
                }}
                style={{ width: '100%', accentColor: '#cbd5e1', cursor: 'pointer' }}
              />
              <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                {[180, 0, 90, -90, 45, -45].map((ang) => {
                  const currentVal = customUkeEndYawDeg !== null
                    ? customUkeEndYawDeg
                    : (placement.coordinates?.uke1?.yawDeg ?? Math.round(((placement.angles?.uke1Yaw ?? placement.rotUke1[1]) * 180) / Math.PI));
                  return (
                    <button
                      key={ang}
                      type="button"
                      onClick={() => {
                        setCustomUkeEndYawDeg(ang);
                        notifyParamChange('ukeEndAngleDeg', ang);
                        notifyParamChange('customUkeYawDeg', ang);
                      }}
                      style={{
                        flex: 1,
                        padding: '2px 4px',
                        fontSize: '0.67rem',
                        fontWeight: 600,
                        borderRadius: 4,
                        background: currentVal === ang ? '#f8fafc' : '#1e293b',
                        color: currentVal === ang ? '#0f172a' : '#cbd5e1',
                        border: '1px solid #334155',
                        cursor: 'pointer',
                      }}
                    >
                      {ang}°
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
        )}
          </>
        ) : (
          currentEpisode.description && (
            <div
              style={{
                marginTop: 10,
                padding: '8px 12px',
                background: 'rgba(255, 255, 255, 0.03)',
                borderRadius: 6,
                border: '1px solid rgba(255, 255, 255, 0.08)',
                fontSize: '0.82rem',
                color: '#cbd5e1',
                lineHeight: 1.45,
              }}
            >
              {currentEpisode.description}
            </div>
          )
        )}
      </div>
      )}
    </div>
  );
}

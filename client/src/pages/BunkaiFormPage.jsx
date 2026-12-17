import { useEffect, useState, useMemo, lazy, Suspense } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import { getBunkai, createBunkai, updateBunkai, getBunkaiSteps, saveBunkaiSteps } from '../api/bunkai';
import { listKata } from '../api/kata';
import { listClips } from '../api/animations';
import { useAuthStore } from '../store/authStore';
import TechniquePicker from '../components/TechniquePicker';
import {
  X, Swords, Layers, Plus, Trash2, Zap, Shield, BookOpen, Ruler,
  AlertTriangle, ChevronLeft, ChevronRight, ChevronUp, ChevronDown,
  Copy, ArrowLeft, ArrowRight, Save, Sliders, FileText,
} from 'lucide-react';
import { buildStepsFromDb, HEIAN_SHODAN_BUNKAI_18_STEPS, formEpisodeToEngineStep, episodeToDbStep } from '../three/bunkaiScenarioEngine';
const BunkaiMultiAvatarPlayer = lazy(() => import('../three/BunkaiMultiAvatarPlayer'));
import './BunkaiEditor.css';

// Атакующие техники Тори (Угольное доги — атакующий / нападающий)
import BunkaiStudioIdeShell from './BunkaiStudioIdeShell';

const TORI_CLIPS = [
  { id: 'tech_oi_zuki_right', label: 'Ой-цуки правой (Прямой выпад в голову / Дзёдан)' },
  { id: 'oi_zuki_jodan_right', label: 'Ой-цуки Дзёдан правой (удар в голову)' },
  { id: 'oi_zuki_jodan_left', label: 'Ой-цуки Дзёдан левой (удар в голову)' },
  { id: 'oi_zuki_right', label: 'Ой-цуки правой (Классический выпад)' },
  { id: 'oi_zuki_left', label: 'Ой-цуки левой (Классический выпад)' },
  { id: 'tech_jodan_zuki_right', label: 'Дзёдан-дзуки правой (Полный клип)' },
  { id: 'gyaku_zuki_left', label: 'Гяку-цуки левой (Реверсивный удар)' },
  { id: 'gyaku_zuki_right', label: 'Гяку-цуки правой (Реверсивный удар)' },
  { id: 'jodan_zuki_right', label: 'Кидзами / Дзёдан-дзуки правой' },
  { id: 'jodan_zuki_left', label: 'Кидзами / Дзёдан-дзуки левой' },
  { id: 'kick_mae_geri_right', label: 'Маэ-гэри правой (Прямой удар ногой)' },
  { id: 'mae_geri_right', label: 'Маэ-гэри правой (Удар ногой)' },
  { id: 'mae_geri_left', label: 'Маэ-гэри левой (Прямой удар ногой)' },
  { id: 'choku_zuki', label: 'Чоку-цуки (Прямой удар кулаком)' },
  { id: 'mawashi_geri', label: 'Маваси-гэри (Круговой удар ногой)' },
  { id: 'yoko_geri', label: 'Ёко-гэри (Боковой пробивающий удар)' },
  { id: 'ushiro_geri', label: 'Усиро-гэри (Удар пяткой назад)' },
  { id: 'ren_zuki', label: 'Рэн-цуки (Двойка кулаками)' },
  { id: 'sanbon_zuki', label: 'Санбон-цуки (Тройной пробивающий)' },
  { id: 'kizami_zuki', label: 'Кизами-цуки (Встречный джеб)' },
  { id: 'hook', label: 'Хук / Боковой с размаха' },
  { id: 'enter_zenkutsu_left', label: 'Вход в Хидари Дзэнкуцу-дати' },
  { id: 'turn_into_zenkutsu_right', label: 'Разворот 180° в Миги Дзэнкуцу-дати' },
  { id: 'step_backward_left', label: 'Шаг назад левой ногой' },
  { id: 'step_backward_right', label: 'Шаг назад правой ногой' },
  { id: 'step_backward', label: 'Отход шагом назад в Хэйко-дати' },
  { id: 'zenkutsu_dachi_right', label: 'Стойка Миги Дзэнкуцу-дати (Фиксация)' },
  { id: 'zenkutsu_dachi_left', label: 'Стойка Хидари Дзэнкуцу-дати (Фиксация)' },
  { id: 'rei_bow', label: 'Поклон Рэй (Хэйко → Мусуби → Поклон → Хэйко)' },
  { id: 'stance_musubi', label: 'Мусуби-дати (Стойка поклона Рэй)' },
  { id: 'heiko_dachi', label: 'Хэйко-дати (Стойка готовности)' },
  { id: 'idle_shizentai', label: 'Сидзэнтай / Укэми (Ожидание / партер)' },
];

// Защитные блоки и контратаки Укэ (Белое доги — защищающийся / контратакующий)
const UKE_CLIPS = [
  { id: 'age_uke_left', label: 'Агэ-укэ левой (Верхний восходящий блок)' },
  { id: 'age_uke_right', label: 'Гяку Агэ-укэ правой (Верхний блок / рычаг локтя)' },
  { id: 'tech_age_uke_left', label: 'Агэ-укэ левой (Полный клип)' },
  { id: 'gedan_barai_left', label: 'Гэдан-барай левой (Нижний смет)' },
  { id: 'gedan_barai_right', label: 'Гэдан-барай правой (Нижний смет)' },
  { id: 'tech_gedan_barai_left', label: 'Гэдан-барай левой (Полный клип)' },
  { id: 'tech_haishu_uke_left', label: 'Хайван / Хайсю-укэ левой' },
  { id: 'tech_uchi_uke_left', label: 'Нагаси / Ути-укэ левой (Отводящий блок)' },
  { id: 'tech_uchi_uke_right', label: 'Нагаси / Ути-укэ правой (Отводящий блок)' },
  { id: 'tech_shuto_uke_right', label: 'Сюто-укэ правой (Блок ребром ладони)' },
  { id: 'tech_shuto_uke_left', label: 'Сюто-укэ левой (Удар/блок ребром ладони)' },
  { id: 'tech_shuto_uchi_right', label: 'Дзёдан Сюто-учи правой (Удар ребром ладони)' },
  { id: 'tech_shuto_uchi_left', label: 'Дзёдан Сюто-учи левой (Удар ребром ладони)' },
  { id: 'tech_haishu_uke_right', label: 'Хайван / Хайсю-укэ правой' },
  { id: 'tech_tettsui_right', label: 'Тэтцуи правой (Удар основанием кулака)' },
  { id: 'tech_tate_zuki_right', label: 'Отоши / Татэ-дзуки правой (Добивание в партере)' },
  { id: 'tech_tate_zuki_left', label: 'Отоши / Татэ-дзуки левой (Добивание)' },
  { id: 'gyaku_zuki_right', label: 'Гяку-цуки правой (Реверсивный контрудар)' },
  { id: 'gyaku_zuki_left', label: 'Гяку-цуки левой (Реверсивный контрудар)' },
  { id: 'tech_gyaku_zuki_right', label: 'Гяку-цуки правой (Полный клип)' },
  { id: 'shuto_uke', label: 'Сюто-укэ (Блок ребром ладони)' },
  { id: 'soto_uke', label: 'Сото-укэ (Блок снаружи-внутрь)' },
  { id: 'uchi_uke', label: 'Ути-укэ (Блок изнутри-наружу)' },
  { id: 'kick_nami_gaeshi_right', label: 'Аши-барай (Подсечка правой ногой)' },
  { id: 'kick_nami_gaeshi_left', label: 'Аши-барай (Подсечка левой ногой)' },
  { id: 'enter_zenkutsu_right', label: 'Вход в Миги Дзэнкуцу-дати' },
  { id: 'step_forward_right', label: 'Проход вперёд в Миги Дзэнкуцу-дати' },
  { id: 'turn_into_zenkutsu_left', label: 'Разворот в Хидари Дзэнкуцу-дати' },
  { id: 'step_backward_right', label: 'Шаг назад правой ногой' },
  { id: 'step_backward', label: 'Отход шагом назад в Хэйко-дати' },
  { id: 'zenkutsu_dachi_left', label: 'Стойка Хидари Дзэнкуцу-дати (Фиксация)' },
  { id: 'zenkutsu_dachi_right', label: 'Стойка Миги Дзэнкуцу-дати (Фиксация)' },
  { id: 'strike_above_elbow', label: 'Удар выше локтя (Болевой прием на руку)' },
  { id: 'strike_throat_left', label: 'Удар в горло (Атэми в шею)' },
  { id: 'empi_uchi', label: 'Эмпи-учи (Сокрушительный удар локтем)' },
  { id: 'uraken_uchi', label: 'Уракэн-учи (Бэкфист в висок)' },
  { id: 'tetsui_uchi', label: 'Тэтцуи-учи (Удар-молот)' },
  { id: 'step_turn_shiko', label: 'Разворот в стойку Сико-дати' },
  { id: 'otoshi_zuki_ground', label: 'Отоши-дзуки (Добивание в партере)' },
  { id: 'fallen_ukemi', label: 'Укэми (Падение со страховкой на татами)' },
  { id: 'standup_to_zenkutsu', label: 'Подъем с татами в Дзэнкуцу-дати' },
  { id: 'ippon_seoi_nage', label: 'Иппон Сэои-нагэ (Бросок через плечо)' },
  { id: 'deashi_harai', label: 'Дэаси-харай (Сметающая подсечка)' },
  { id: 'rei_bow', label: 'Поклон Рэй (Хэйко → Мусуби → Поклон → Хэйко)' },
  { id: 'stance_musubi', label: 'Мусуби-дати (Стойка поклона Рэй)' },
  { id: 'heiko_dachi', label: 'Хэйко-дати (Стойка готовности)' },
  { id: 'idle_shizentai', label: 'Сидзэнтай (Естественная позиция)' },
];

const STANCE_OPTIONS = [
  {
    group: 'Дзэнкуцу-дати',
    options: [
      { value: 'zenkutsu_dachi_left', label: 'Левая Дзэнкуцу-дати' },
      { value: 'zenkutsu_dachi_right', label: 'Правая Дзэнкуцу-дати' },
    ],
  },
  {
    group: 'Кокуцу-дати',
    options: [
      { value: 'kokutsu_dachi_left', label: 'Левая Кокуцу-дати' },
      { value: 'kokutsu_dachi_right', label: 'Правая Кокуцу-дати' },
    ],
  },
  {
    group: 'Фудо-дати',
    options: [
      { value: 'fudo_dachi', label: 'Левая Фудо-дати' },
      { value: 'fudo_dachi_right', label: 'Правая Фудо-дати' },
    ],
  },
  {
    group: 'Симметричные и специальные',
    options: [
      { value: 'kiba_dachi', label: 'Киба-дати' },
      { value: 'stance_shiko', label: 'Сико-дати' },
      { value: 'heiko_dachi', label: 'Хэйко-дати' },
      { value: 'stance_heisoku', label: 'Хэйсоку-дати' },
      { value: 'stance_musubi', label: 'Мусуби-дати' },
      { value: 'stance_neko_left', label: 'Нэкоаси-дати' },
      { value: 'fallen_ukemi', label: 'Укэми (Партер)' },
      { value: 'idle_shizentai', label: 'Сидзэнтай' },
    ],
  },
];

const PHASES = [
  'Атака и реакция',
  'Встречный сбив (Укэ)',
  'Уход с линии (Тайсабаки)',
  'Залом сустава (Кансэцу)',
  'Бросок / сваливание (Нагэ)',
  'Контрудар (Атэми)',
  'Фиксация и контроль (Дзансин)',
];

const emptyEpisode = () => ({
  attacker: '1 (Тори — атакующий)',
  attackAngle: '0°',
  attackAngleDeg: 0,
  combatDistance: 1.45,
  toriEndAngleDeg: 0,
  ukeEndAngleDeg: 180,
  toriClip: 'tech_oi_zuki_right',
  toriStance: 'zenkutsu_dachi_right',
  toriFinalStance: '',
  toriLandingMode: 'auto',
  ukeClip: 'tech_age_uke_left',
  ukeStance: 'zenkutsu_dachi_left',
  ukeFinalStance: '',
  ukeLandingMode: 'auto',
  uke2Clip: 'idle_shizentai',
  attackTechnique: 'Ой-цуки дзёдан (прямой выпад Тори)',
  toriMovement: 'Выпад вперёд по оси Z',
  toriCounter: 'Уход 35° (Тай-сабаки) + блок Агэ-укэ',
  phase: 'Встречный сбив (Укэ)',
  outcome: 'Блокирование и контроль дистанции',
});

function getMaaiInfo(dist) {
  if (dist < 1.10) {
    return { name: 'Чика-ма', className: 'maai-zone--chika' };
  }
  if (dist <= 1.80) {
    return { name: 'Иссоку-итто', className: 'maai-zone--issoku' };
  }
  return { name: 'То-ма', className: 'maai-zone--toma' };
}

function engineStepToFormEpisode(st, idx, participantCount = 2) {
  const toriPart = st.participants?.find((p) => p.role === 'tori') || {};
  const ukePart = st.participants?.find((p) => p.role === 'uke' || p.role === 'uke1') || {};
  const uke2Part = st.participants?.find((p) => p.role === 'uke2') || {};

  let phase = st.phase || 'Атака и реакция';
  if (!st.phase) {
    if (st.contactType === 'block_gedan' || st.contactType === 'block_haivan' || st.contactType === 'block_jodan' || st.contactType === 'block_gyaku_age_uke') phase = 'Встречный сбив (Укэ)';
    if (st.contactType === 'joint_lock') phase = 'Залом сустава (Кансэцу)';
    if (st.contactType === 'sweep_fall') phase = 'Бросок / сваливание (Нагэ)';
    if (st.contactType === 'strike_chudan' || st.contactType === 'strike_throat' || st.contactType === 'punch_body' || st.contactType === 'punch_head') phase = 'Контрудар (Атэми)';
  }

  return {
    attacker: participantCount === 3 ? 'Укэ 1 и Укэ 2' : '1 (Тори — атакующий)',
    attackAngle: `${st.attackAngleDeg || 0}°`,
    attackAngleDeg: st.attackAngleDeg || 0,
    toriAngleOffsetDeg: st.toriAngleOffsetDeg || 0,
    ukeEvasionAngleDeg: st.ukeEvasionAngleDeg || 0,
    combatDistance: st.optimalDistance || 1.45,
    isCustomDistance: Boolean(st.isCustomDistance),
    toriEndAngleDeg: st.toriEndAngleDeg !== undefined ? st.toriEndAngleDeg : (st.scenarioAngles?.toriAngleDeg ?? (st.toriTrajectory?.endYaw !== undefined ? Math.round((st.toriTrajectory.endYaw * 180) / Math.PI) : 0)),
    ukeEndAngleDeg: st.ukeEndAngleDeg !== undefined ? st.ukeEndAngleDeg : (st.scenarioAngles?.ukeAngleDeg ?? (st.ukeTrajectory?.endYaw !== undefined ? Math.round((st.ukeTrajectory.endYaw * 180) / Math.PI) : 180)),
    orientationModeTori: st.orientationModeTori,
    orientationModeUke: st.orientationModeUke,
    customToriPosX: st.customToriPosX,
    customToriPosZ: st.customToriPosZ,
    customUkePosX: st.customUkePosX,
    customUkePosZ: st.customUkePosZ,
    toriClip: toriPart.clipName || 'heiko_dachi',
    toriStance: toriPart.stance || 'zenkutsu_dachi_right',
    toriFinalStance: toriPart.finalStance || '',
    toriLandingMode: toriPart.landingMode || 'auto',
    toriDelaySeconds: toriPart.delaySeconds ?? 0.0,
    toriActionType: st.toriActionType || toriPart.actionType || 'stance',
    ukeClip: ukePart.clipName || 'heiko_dachi',
    ukeStance: ukePart.stance || 'zenkutsu_dachi_left',
    ukeFinalStance: ukePart.finalStance || '',
    ukeLandingMode: ukePart.landingMode || 'auto',
    ukeDelaySeconds: ukePart.delaySeconds ?? 0.08,
    ukeActionType: st.ukeActionType || ukePart.actionType || 'stance',
    ukeIsGround: Boolean(ukePart.isGround),
    uke2Clip: uke2Part.clipName || 'idle_shizentai',
    uke2AngleDeg: st.uke2AngleDeg,
    attackTechnique: st.title || `Шаг ${idx + 1}`,
    toriMovement: st.toriMovement || (st.displacementTori ? `Смещение: [${st.displacementTori.join(', ')}]` : 'Выпад вперёд'),
    toriCounter: st.description || 'Защита и контратака',
    phase,
    outcome: st.outcome || st.notes || st.description || 'Контроль дистанции',
    notes: st.notes || '',
    duration: st.duration,
    contactType: st.contactType,
    interactionType: st.interactionType,
    tContact: st.tContact,
    isGround: Boolean(st.isGround || toriPart.isGround),
    isRising: Boolean(st.isRising || toriPart.isRising),
    isBow: Boolean(st.isBow),
    backToOpponent: Boolean(st.backToOpponent),
    preserveScenarioYaw: Boolean(st.preserveScenarioYaw),
    toriTurnDir: st.toriTurnDir || 0,
    ukeTurnDir: st.ukeTurnDir || 0,
    scenarioAngles: st.scenarioAngles || null,
    toriTrajectory: st.toriTrajectory || null,
    ukeTrajectory: st.ukeTrajectory || null,
    displacementTori: st.displacementTori || null,
    displacementUke: st.displacementUke || null,
  };
}

export default function BunkaiFormPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const isEdit = !!id && !isNaN(Number(id)) && Number(id) > 0;
  const navigate = useNavigate();

  const [form, setForm] = useState({
    kataId: searchParams.get('kataId') || '',
    title: '',
    description: '',
    application: '',
    difficulty: 'beginner',
    videoUrl: '',
    thumbnailUrl: '',
  });

  const [participantMode, setParticipantMode] = useState('2-person');
  const [episodes, setEpisodes] = useState([emptyEpisode()]);
  const [activeEpisodeIdx, setActiveEpisodeIdx] = useState(0);
  const [inspectorTab, setInspectorTab] = useState('tech'); // 'tech' | 'spatial' | 'text'
  const [activeFighter, setActiveFighter] = useState('tori'); // 'tori' | 'uke'
  const [showMoreMeta, setShowMoreMeta] = useState(false);

  const [isDirty, setIsDirty] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);

  const { user } = useAuthStore();
  const [notCreatorError, setNotCreatorError] = useState(false);
  const [kataOptions, setKataOptions] = useState([]);
  const [clipsList, setClipsList] = useState([]);
  const [mocapTakes, setMocapTakes] = useState([]);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [pickerTarget, setPickerTarget] = useState(null);

  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  function handleExitAttempt() {
    if (isDirty) {
      setShowExitModal(true);
    } else {
      navigate(-1);
    }
  }

  const clipIdMap = useMemo(() => {
    const map = new Map();
    clipsList.forEach((c) => {
      if (c.Clip_Name && c.Clip_ID) map.set(c.Clip_Name, c.Clip_ID);
    });
    return map;
  }, [clipsList]);

  useEffect(() => {
    Promise.all([
      listKata({ pageSize: 100, sort: 'title' }),
      listClips().catch(() => []),
      fetch('/api/record/list')
        .then((r) => (r.ok ? r.json() : { recordings: [] }))
        .catch(() => ({ recordings: [] })),
    ]).then(([kataRes, clipsRes, recRes]) => {
      setKataOptions(kataRes.data || []);
      setClipsList(clipsRes || []);
      setMocapTakes(Array.isArray(recRes?.recordings) ? recRes.recordings : []);
    });
  }, []);

  useEffect(() => {
    if (!isEdit) return;
    Promise.all([
      getBunkai(id),
      getBunkaiSteps(id).catch(() => []),
    ])
      .then(([b, steps]) => {
        const currentUserId = user?.User_ID ?? user?.userId ?? user?.id;
        const authorId = b?.Author_ID ?? b?.Author?.User_ID;
        const isCreator = Boolean(currentUserId && authorId && Number(currentUserId) === Number(authorId));

        if (!isCreator) {
          setNotCreatorError(true);
          setError('Доступ ограничен: редактировать может только автор бункая.');
          setLoading(false);
          return;
        }

        setForm({
          kataId: b.Kata_ID,
          title: b.Title,
          description: b.Description || '',
          application: b.Application || '',
          difficulty: b.Difficulty,
          videoUrl: b.Video_URL || '',
          thumbnailUrl: b.Thumbnail_URL || '',
        });

        if (Array.isArray(steps) && steps.length > 0) {
          const unifiedSteps = buildStepsFromDb(steps);
          const loadedEpisodes = unifiedSteps.map((st, idx) =>
            engineStepToFormEpisode(st, idx, steps[idx]?.participantCount || 2)
          );
          setEpisodes(loadedEpisodes);
          setIsDirty(false);
          if (steps.some((s) => s.participantCount === 3 || s.participants?.some((p) => p.role === 'uke2'))) {
            setParticipantMode('3-person');
          }
        }
      })
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  function update(field) {
    return (e) => {
      setIsDirty(true);
      setForm((f) => ({ ...f, [field]: e.target.value }));
    };
  }

  function isStanceOnlyClip(clip) {
    const s = String(clip || '').trim().toLowerCase();
    return (
      s === 'heiko_dachi' ||
      s === 'idle_shizentai' ||
      s === 'kiba_dachi' ||
      s === 'fudo_dachi' ||
      s === 'fudo_dachi_right' ||
      s === 'fallen_ukemi' ||
      s.startsWith('zenkutsu_dachi') ||
      s.startsWith('kokutsu_dachi') ||
      s.startsWith('stance_')
    );
  }

  function updateEpisode(index, field, value) {
    setIsDirty(true);
    let normalizedField = field;
    if (field === 'retreatAngleDeg' || field === 'taiSabakiAngleDeg' || field === 'toriEvasionAngleDeg') {
      normalizedField = 'ukeEvasionAngleDeg';
    } else if (field === 'customToriYawDeg' || field === 'toriYaw' || field === 'toriEndYaw') {
      normalizedField = 'toriEndAngleDeg';
    } else if (field === 'customUkeYawDeg' || field === 'ukeYaw' || field === 'ukeEndYaw') {
      normalizedField = 'ukeEndAngleDeg';
    }

    setEpisodes((prev) =>
      prev.map((ep, idx) => {
        if (idx !== index) return ep;
        const patch = { [normalizedField]: value };
        if (normalizedField === 'combatDistance') patch.isCustomDistance = true;
        if (normalizedField === 'toriEndAngleDeg') patch.orientationModeTori = 'mode1_free';
        if (normalizedField === 'ukeEndAngleDeg') patch.orientationModeUke = 'mode1_free';
        if (normalizedField === 'attackAngleDeg') patch.attackAngle = `${value}°`;

        if (normalizedField === 'toriStance' && isStanceOnlyClip(ep.toriClip)) {
          patch.toriClip = value;
          if (!ep.toriFinalStance || ep.toriFinalStance === ep.toriStance) {
            patch.toriFinalStance = value;
          }
        }
        if (normalizedField === 'toriFinalStance' && value && isStanceOnlyClip(ep.toriClip)) {
          patch.toriClip = value;
        }
        if (normalizedField === 'ukeStance' && isStanceOnlyClip(ep.ukeClip)) {
          patch.ukeClip = value;
          if (!ep.ukeFinalStance || ep.ukeFinalStance === ep.ukeStance) {
            patch.ukeFinalStance = value;
          }
        }
        if (normalizedField === 'ukeFinalStance' && value && isStanceOnlyClip(ep.ukeClip)) {
          patch.ukeClip = value;
        }
        return { ...ep, ...patch };
      })
    );
  }

  function addEpisode() {
    setIsDirty(true);
    setEpisodes((prev) => {
      const nextEp = {
        ...emptyEpisode(),
        attacker: participantMode === '3-person' && prev.length % 2 !== 0 ? 'Укэ 2 (фланговый)' : '1 (Тори — атакующий)',
      };
      return [...prev, nextEp];
    });
    setActiveEpisodeIdx(episodes.length);
  }

  function removeEpisode(index) {
    if (episodes.length <= 1) return;
    setIsDirty(true);
    setEpisodes((prev) => prev.filter((_, idx) => idx !== index));
    if (activeEpisodeIdx >= episodes.length - 1) {
      setActiveEpisodeIdx(Math.max(0, episodes.length - 2));
    }
  }

  function duplicateEpisode(index) {
    setIsDirty(true);
    const epToCopy = { ...episodes[index] };
    setEpisodes((prev) => {
      const next = [...prev];
      next.splice(index + 1, 0, epToCopy);
      return next;
    });
    setActiveEpisodeIdx(index + 1);
  }

  function moveEpisode(index, direction) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= episodes.length) return;
    setIsDirty(true);
    setEpisodes((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIndex];
      next[targetIndex] = temp;
      return next;
    });
    setActiveEpisodeIdx(targetIndex);
  }

  function prevStep() {
    if (activeEpisodeIdx > 0) setActiveEpisodeIdx(activeEpisodeIdx - 1);
  }

  function nextStep() {
    if (activeEpisodeIdx < episodes.length - 1) {
      setActiveEpisodeIdx(activeEpisodeIdx + 1);
    } else {
      addEpisode();
    }
  }

  function handleTechniquePicked(tech) {
    if (!pickerTarget) return;
    const { index, field } = pickerTarget;
    if (field === 'attack') {
      updateEpisode(index, 'attackTechnique', `${tech.nameRu} (${tech.kanji}) · ${tech.level}`);
      const matched = TORI_CLIPS.find((c) =>
        c.id.includes(tech.id.replace(/-/g, '_')) ||
        tech.nameRomaji?.toLowerCase().includes(c.id.replace(/_/g, ''))
      );
      if (matched) updateEpisode(index, 'toriClip', matched.id);
    } else {
      updateEpisode(index, 'toriCounter', `${tech.nameRu} (${tech.kanji}) · ${tech.description}`);
      const matched = UKE_CLIPS.find((c) =>
        c.id.includes(tech.id.replace(/-/g, '_')) ||
        tech.nameRomaji?.toLowerCase().includes(c.id.replace(/_/g, ''))
      );
      if (matched) updateEpisode(index, 'ukeClip', matched.id);
    }
    setPickerTarget(null);
  }

  const previewSteps = useMemo(() => {
    return episodes.map((ep, idx) => formEpisodeToEngineStep(ep, idx, episodes.length));
  }, [episodes]);

  function loadHeianShodanCanonicalTemplate() {
    const heianKata = kataOptions.find((k) =>
      (k.Title || '').toLowerCase().includes('хэйан шодан') ||
      (k.Title || '').toLowerCase().includes('heian shodan') ||
      (k.Title || '').toLowerCase().includes('хейан шодан') ||
      (k.Code || '').toLowerCase().includes('heian_shodan')
    );

    setForm((f) => ({
      ...f,
      kataId: heianKata ? String(heianKata.Kata_ID) : f.kataId,
      title: `Канонический Бункай: Хэйан Шодан (${HEIAN_SHODAN_BUNKAI_18_STEPS.length} шага)`,
      description: 'Пошаговый разбор боевого применения ката Хэйан Шодан: 1 — Тори (синий), 2 — Укэ (белый).',
      difficulty: 'beginner',
    }));

    setParticipantMode('2-person');
    const mappedEpisodes = HEIAN_SHODAN_BUNKAI_18_STEPS.map((step, idx) =>
      engineStepToFormEpisode(step, idx, 2)
    );
    setEpisodes(mappedEpisodes);
    setIsDirty(true);
    setActiveEpisodeIdx(0);
    setError(null);
  }

  async function onSubmit(e) {
    if (e) e.preventDefault();
    setError(null);

    if (!form.kataId || isNaN(Number(form.kataId)) || Number(form.kataId) <= 0) {
      setError('Выберите связанное ката Шотокан.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (!form.title || form.title.trim().length < 2) {
      setError('Укажите название разбора бункая (от 2 символов).');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setSaving(true);

    const modeLabel =
      participantMode === '3-person'
        ? 'Командный бункай (3 участника: Тори + Укэ 1 + Укэ 2)'
        : 'Парный бункай (2 участника: Тори + Укэ)';

    let formattedApplication = `${modeLabel}\n\n`;
    episodes.forEach((ep, i) => {
      formattedApplication += `[Шаг ${i + 1}] ${ep.phase || ''}\n`;
      formattedApplication += `• Тори (${ep.toriClip}): ${ep.attackTechnique}\n`;
      formattedApplication += `• Укэ (${ep.ukeClip}): ${ep.toriCounter}\n`;
      formattedApplication += `• Дистанция: ${ep.combatDistance}м | Итог: ${ep.outcome}\n\n`;
    });

    if (form.application.trim()) {
      formattedApplication += `Примечания:\n${form.application}`;
    }

    try {
      const payload = {
        kataId: Number(form.kataId),
        title: form.title.trim(),
        description: form.description?.trim() || null,
        application: formattedApplication.trim(),
        difficulty: form.difficulty || 'beginner',
        videoUrl: form.videoUrl?.trim() || null,
        thumbnailUrl: form.thumbnailUrl?.trim() || null,
      };
      const bunkai = isEdit ? await updateBunkai(id, payload) : await createBunkai(payload);
      const bunkaiId = bunkai.Bunkai_ID || id;

      const is3Person = participantMode === '3-person';
      const structuredSteps = episodes.map((ep, idx) =>
        episodeToDbStep(ep, idx, clipIdMap, is3Person, episodes.length)
      );

      await saveBunkaiSteps(bunkaiId, structuredSteps).catch((err) => {
        console.warn('Ошибка сохранения структурированных шагов:', err);
      });

      setIsDirty(false);
      navigate(`/bunkai/${bunkaiId}`);
    } catch (err) {
      const apiErr = err.response?.data?.error;
      if (apiErr?.details && Array.isArray(apiErr.details) && apiErr.details.length > 0) {
        const detailList = apiErr.details.map((d) => d.msg || `${d.path}: некорректное значение`).filter(Boolean);
        setError(detailList.length > 0 ? detailList.join('. ') : apiErr.message);
      } else {
        setError(apiErr?.message || err.message || 'Не удалось сохранить бункай');
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="loading">Загрузка студии бункай…</p>;

  if (notCreatorError) {
    return (
      <div className="container" style={{ padding: '3.5rem 1.5rem', textAlign: 'center' }}>
        <div className="bunkai-access-denied">
          <AlertTriangle size={44} color="#ef4444" style={{ marginBottom: '0.8rem' }} />
          <h2>Доступ ограничен</h2>
          <p>Редактировать разбор может только его создатель.</p>
          <Link to={`/bunkai/${id}`} className="btn btn-subtle">
            Вернуться к бункай
          </Link>
        </div>
      </div>
    );
  }

  const currentEp = episodes[activeEpisodeIdx] || episodes[0] || emptyEpisode();
  const currentMaai = getMaaiInfo(currentEp.combatDistance);

  return (
    <BunkaiStudioIdeShell
      isEdit={isEdit}
      form={form}
      onUpdateFormField={update}
      kataOptions={kataOptions}
      participantMode={participantMode}
      onParticipantModeChange={(mode) => {
        setIsDirty(true);
        setParticipantMode(mode);
      }}
      episodes={episodes}
      activeEpisodeIdx={activeEpisodeIdx}
      onSelectEpisode={setActiveEpisodeIdx}
      previewSteps={previewSteps}
      onUpdateEpisode={updateEpisode}
      onAddEpisode={addEpisode}
      onRemoveEpisode={removeEpisode}
      onDuplicateEpisode={duplicateEpisode}
      onPlayerStepParamChange={(stepIdx, field, val) => updateEpisode(stepIdx, field, val)}
      onLoadCanonicalTemplate={loadHeianShodanCanonicalTemplate}
      onSubmit={onSubmit}
      onExitAttempt={handleExitAttempt}
      saving={saving}
      error={error}
      toriClips={TORI_CLIPS}
      ukeClips={UKE_CLIPS}
      stanceOptions={STANCE_OPTIONS}
      mocapTakes={mocapTakes}
      showExitModal={showExitModal}
      onCloseExitModal={() => setShowExitModal(false)}
      onConfirmExit={() => navigate(-1)}
      onSaveAndExit={async () => {
        setShowExitModal(false);
        await onSubmit();
      }}
    />
  );
}

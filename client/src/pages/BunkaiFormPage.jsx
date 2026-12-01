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

// Атакующие техники Тори (Синее доги — атакующий / нападающий)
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
    <div className="bunkai-studio">
      {/* 1. КОМПАКТНАЯ ВЕРХНЯЯ ПАНЕЛЬ */}
      <header className="bunkai-studio__header">
        <div>
          <h1 className="bunkai-studio__title">
            {isEdit ? 'Редактор бункай' : 'Студия бункай'}
          </h1>
          <p className="bunkai-studio__subtitle">
            3D-конструктор боевого сценария · {episodes.length} {episodes.length === 1 ? 'шаг' : episodes.length < 5 ? 'шага' : 'шагов'}
          </p>
        </div>

        <div className="bunkai-studio__header-actions">
          {isDirty && (
            <span className="bunkai-dirty-pill">
              <span className="bunkai-dirty-dot" /> Несохранено
            </span>
          )}

          {!isEdit && (
            <button
              type="button"
              className="btn btn-subtle"
              onClick={loadHeianShodanCanonicalTemplate}
              title="Загрузить готовый шаблон Хэйан Шодан"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem' }}
            >
              <Zap size={14} /> Шаблон Хэйан Шодан
            </button>
          )}

          <button type="button" className="btn btn-subtle" onClick={handleExitAttempt} disabled={saving}>
            Выйти
          </button>

          <button type="button" className="btn btn-primary" onClick={onSubmit} disabled={saving} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Save size={15} />
            {saving ? 'Сохранение…' : isEdit ? 'Сохранить' : 'Опубликовать'}
          </button>
        </div>
      </header>

      {error && (
        <div className="bunkai-studio__error">
          <AlertTriangle size={15} /> {error}
        </div>
      )}

      {/* 2. КОМПАКТНАЯ СТРОКА ОСНОВНЫХ ПАРАМЕТРОВ */}
      <section className="bunkai-studio__meta-strip">
        <div className="bunkai-studio__meta-row">
          <div className="bunkai-meta-field">
            <label>Ката *</label>
            <select required value={form.kataId} onChange={update('kataId')} disabled={isEdit}>
              <option value="">Выберите ката…</option>
              {kataOptions.map((k) => (
                <option key={k.Kata_ID} value={k.Kata_ID}>
                  {k.Title}
                </option>
              ))}
            </select>
          </div>

          <div className="bunkai-meta-field bunkai-meta-field--grow">
            <label>Название бункая *</label>
            <input
              required
              value={form.title}
              onChange={update('title')}
              placeholder="Например: Разбор начальной связки Хэйан Шодан"
            />
          </div>

          <div className="bunkai-meta-field">
            <label>Уровень</label>
            <select value={form.difficulty} onChange={update('difficulty')}>
              <option value="beginner">Начальный</option>
              <option value="intermediate">Средний</option>
              <option value="advanced">Продвинутый</option>
              <option value="master">Мастер</option>
            </select>
          </div>

          <div className="bunkai-meta-field">
            <label>Участники</label>
            <div className="bunkai-participants-seg">
              <button
                type="button"
                className={participantMode === '2-person' ? 'active' : ''}
                onClick={() => setParticipantMode('2-person')}
              >
                2 · Дуэт
              </button>
              <button
                type="button"
                className={participantMode === '3-person' ? 'active' : ''}
                onClick={() => setParticipantMode('3-person')}
              >
                3 · Трио
              </button>
            </div>
          </div>

          <div className="bunkai-meta-field bunkai-meta-field--btn">
            <button
              type="button"
              className={`btn btn-subtle bunkai-more-btn ${showMoreMeta ? 'active' : ''}`}
              onClick={() => setShowMoreMeta((v) => !v)}
            >
              <span>Описание и видео</span>
              {showMoreMeta ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          </div>
        </div>

        {showMoreMeta && (
          <div className="bunkai-studio__meta-drawer">
            <div className="bunkai-meta-field">
              <label>Тактическое описание</label>
              <textarea
                rows={2}
                value={form.description}
                onChange={update('description')}
                placeholder="Краткий контекст боевой ситуации..."
              />
            </div>
            <div className="bunkai-studio__meta-media">
              <div className="bunkai-meta-field">
                <label>Видео (YouTube URL)</label>
                <input value={form.videoUrl} onChange={update('videoUrl')} placeholder="https://youtube.com/watch?v=…" />
              </div>
              <div className="bunkai-meta-field">
                <label>Превью (URL изображения)</label>
                <input value={form.thumbnailUrl} onChange={update('thumbnailUrl')} placeholder="https://…" />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 3. ОСНОВНАЯ РАБОЧАЯ ОБЛАСТЬ: 3D СЦЕНА СЛЕВА + ИНСПЕКТОР ШАГА СПРАВА */}
      <div className="bunkai-studio__workbench">
        {/* ЛЕВАЯ ЧАСТЬ: 3D-АРЕНА + ЛЕНТА ШАГОВ */}
        <div className="bunkai-studio__stage-col">
          <div className="bunkai-studio__arena-wrap">
            <Suspense fallback={<div className="bunkai-preview-stage" style={{ height: 480, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--gold)' }}>Загрузка 3D сцены…</div>}>
              <BunkaiMultiAvatarPlayer
                steps={previewSteps}
                defaultParticipantMode={participantMode}
                height={480}
                activeStepIndex={activeEpisodeIdx}
                onStepChange={setActiveEpisodeIdx}
                onStepParamChange={(stepIdx, field, val) => updateEpisode(stepIdx, field, val)}
                canEdit={true}
                hideEditorPanel={true}
              />
            </Suspense>
          </div>

          {/* ЛЕНТА ШАГОВ И УПРАВЛЕНИЕ СЦЕНАРИЕМ */}
          <div className="bunkai-timeline-bar">
            <div className="bunkai-stepper-tabs">
              {episodes.map((ep, idx) => {
                const isActive = idx === activeEpisodeIdx;
                const shortName = ep.attackTechnique ? ep.attackTechnique.split('·')[0].split('(')[0].trim() : `Шаг ${idx + 1}`;
                return (
                  <button
                    key={idx}
                    type="button"
                    className={`bunkai-step-tab ${isActive ? 'active' : ''}`}
                    onClick={() => setActiveEpisodeIdx(idx)}
                    title={`Шаг ${idx + 1}: ${ep.attackTechnique}`}
                  >
                    <span className="bunkai-step-tab__num">{idx + 1}</span>
                    <span className="bunkai-step-tab__title">{shortName}</span>
                    {episodes.length > 1 && (
                      <span
                        className="bunkai-step-tab__del"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeEpisode(idx);
                        }}
                        title="Удалить шаг"
                      >
                        <X size={12} />
                      </span>
                    )}
                  </button>
                );
              })}

              <button type="button" className="bunkai-step-tab bunkai-step-tab--add" onClick={addEpisode}>
                <Plus size={14} />
                <span>Шаг</span>
              </button>
            </div>

            <div className="bunkai-timeline-actions">
              <div className="bunkai-timeline-group">
                <button type="button" className="btn btn-subtle" onClick={() => duplicateEpisode(activeEpisodeIdx)} title="Дублировать шаг">
                  <Copy size={13} /> Дубль
                </button>
                <button type="button" className="btn btn-subtle" onClick={() => moveEpisode(activeEpisodeIdx, -1)} disabled={activeEpisodeIdx === 0} title="Сдвинуть левее">
                  <ArrowLeft size={13} />
                </button>
                <button type="button" className="btn btn-subtle" onClick={() => moveEpisode(activeEpisodeIdx, 1)} disabled={activeEpisodeIdx === episodes.length - 1} title="Сдвинуть правее">
                  <ArrowRight size={13} />
                </button>
                {episodes.length > 1 && (
                  <button type="button" className="btn btn-danger" onClick={() => removeEpisode(activeEpisodeIdx)} title="Удалить текущий шаг">
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
              <span className="bunkai-timeline-summary">
                Активный: <strong>Шаг {activeEpisodeIdx + 1}</strong> из {episodes.length}
              </span>
            </div>
          </div>
        </div>

        {/* ПРАВАЯ ЧАСТЬ: КОМПАКТНЫЙ ТАБ-ИНСПЕКТОР ШАГА */}
        <aside className="bunkai-inspector-panel">
          <div className="bunkai-inspector-panel__head">
            <div>
              <span className="bunkai-inspector-eyebrow">Шаг {activeEpisodeIdx + 1} из {episodes.length}</span>
              <h2 className="bunkai-inspector-title">Настройка эпизода</h2>
            </div>
            <span className={`maai-zone-pill ${currentMaai.className}`}>
              {currentMaai.name} · {currentEp.combatDistance.toFixed(2)}м
            </span>
          </div>

          {/* Фиксированная панель навигации по шагам */}
          <div className="bunkai-inspector-nav">
            <button type="button" className="btn btn-subtle" onClick={prevStep} disabled={activeEpisodeIdx === 0}>
              <ChevronLeft size={15} /> Пред. шаг
            </button>
            <button type="button" className="btn btn-primary" onClick={nextStep}>
              {activeEpisodeIdx < episodes.length - 1 ? (
                <>След. шаг <ChevronRight size={15} /></>
              ) : (
                <>+ Новый шаг <Plus size={15} /></>
              )}
            </button>
          </div>

          {/* 3 чистые вкладки инспектора */}
          <div className="bunkai-inspector-tabs">
            <button
              type="button"
              className={inspectorTab === 'tech' ? 'active' : ''}
              onClick={() => setInspectorTab('tech')}
            >
              <Swords size={13} /> Техники
            </button>
            <button
              type="button"
              className={inspectorTab === 'spatial' ? 'active' : ''}
              onClick={() => setInspectorTab('spatial')}
            >
              <Sliders size={13} /> Дистанция и углы
            </button>
            <button
              type="button"
              className={inspectorTab === 'text' ? 'active' : ''}
              onClick={() => setInspectorTab('text')}
            >
              <FileText size={13} /> Описание
            </button>
          </div>

          <div className="bunkai-inspector-body">
            {inspectorTab === 'tech' && (
              <div className="bunkai-tab-stack">
                <div className="bunkai-meta-field">
                  <label>Фаза боя</label>
                  <select
                    value={currentEp.phase || 'Встречный сбив (Укэ)'}
                    onChange={(e) => updateEpisode(activeEpisodeIdx, 'phase', e.target.value)}
                  >
                    {PHASES.map((ph) => (
                      <option key={ph} value={ph}>{ph}</option>
                    ))}
                  </select>
                </div>

                {/* Переключатель Тори / Укэ */}
                <div className="bunkai-fighter-switch">
                  <button
                    type="button"
                    className={`tori ${activeFighter === 'tori' ? 'active' : ''}`}
                    onClick={() => setActiveFighter('tori')}
                  >
                    <Zap size={13} /> Тори (Синий)
                  </button>
                  <button
                    type="button"
                    className={`uke ${activeFighter === 'uke' ? 'active' : ''}`}
                    onClick={() => setActiveFighter('uke')}
                  >
                    <Shield size={13} /> Укэ (Белый)
                  </button>
                </div>

                {activeFighter === 'tori' ? (
                  <>
                    <div className="bunkai-meta-field">
                      <label>3D-анимация Тори</label>
                      <select
                        value={currentEp.toriClip}
                        onChange={(e) => updateEpisode(activeEpisodeIdx, 'toriClip', e.target.value)}
                      >
                        {currentEp.toriClip && !TORI_CLIPS.some((c) => c.id === currentEp.toriClip) && (
                          <option value={currentEp.toriClip}>{currentEp.toriClip}</option>
                        )}
                        {TORI_CLIPS.map((tc) => (
                          <option key={tc.id} value={tc.id}>{tc.label}</option>
                        ))}
                        {clipsList.length > 0 && (
                          <optgroup label="Библиотека клипов">
                            {clipsList
                              .map((c) => c.Clip_Name)
                              .filter((name, idx, arr) => name && arr.indexOf(name) === idx && !TORI_CLIPS.some((t) => t.id === name))
                              .map((name) => (
                                <option key={name} value={name}>{name}</option>
                              ))}
                          </optgroup>
                        )}
                        {mocapTakes.length > 0 && (
                          <optgroup label="Мои записи MoCap (Студия)">
                            {mocapTakes.map((m) => (
                              <option key={`tori_mocap_${m.filename}`} value={`mocap:${m.filename}`}>
                                {m.filename} ({m.duration ? `${Number(m.duration).toFixed(1)}с` : `${m.frames || 0} к.`})
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                    </div>

                    <div className="bunkai-field-grid-2">
                      <div className="bunkai-meta-field">
                        <label>Нач. стойка</label>
                        <select
                          value={currentEp.toriStance || 'zenkutsu_dachi_right'}
                          onChange={(e) => updateEpisode(activeEpisodeIdx, 'toriStance', e.target.value)}
                        >
                          {STANCE_OPTIONS.map((g) => (
                            <optgroup key={g.group} label={g.group}>
                              {g.options.map((o) => (
                                <option key={o.value} value={o.value}>{o.label}</option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                      </div>
                      <div className="bunkai-meta-field">
                        <label>Кон. стойка</label>
                        <select
                          value={currentEp.toriFinalStance || ''}
                          onChange={(e) => updateEpisode(activeEpisodeIdx, 'toriFinalStance', e.target.value)}
                        >
                          <option value="">Авто</option>
                          {STANCE_OPTIONS.map((g) => (
                            <optgroup key={g.group} label={g.group}>
                              {g.options.map((o) => (
                                <option key={o.value} value={o.value}>{o.label}</option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                      </div>
                    </div>

                    {(currentEp.toriClip || '').includes('mae_geri') && (
                      <div className="bunkai-kick-box">
                        <span>Постановка ноги после удара:</span>
                        <div className="bunkai-field-grid-2">
                          <button
                            type="button"
                            className={currentEp.toriLandingMode === 'back' ? 'active' : ''}
                            onClick={() => {
                              updateEpisode(activeEpisodeIdx, 'toriLandingMode', 'back');
                              updateEpisode(activeEpisodeIdx, 'toriFinalStance', currentEp.toriStance || 'zenkutsu_dachi_right');
                            }}
                          >
                            Ногу назад
                          </button>
                          <button
                            type="button"
                            className={currentEp.toriLandingMode === 'forward' ? 'active' : ''}
                            onClick={() => {
                              updateEpisode(activeEpisodeIdx, 'toriLandingMode', 'forward');
                              updateEpisode(activeEpisodeIdx, 'toriFinalStance', (currentEp.toriStance || '').includes('left') ? 'zenkutsu_dachi_right' : 'zenkutsu_dachi_left');
                            }}
                          >
                            Ногу вперёд
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="bunkai-meta-field">
                      <label>3D-анимация Укэ 1</label>
                      <select
                        value={currentEp.ukeClip}
                        onChange={(e) => updateEpisode(activeEpisodeIdx, 'ukeClip', e.target.value)}
                      >
                        {currentEp.ukeClip && !UKE_CLIPS.some((c) => c.id === currentEp.ukeClip) && (
                          <option value={currentEp.ukeClip}>{currentEp.ukeClip}</option>
                        )}
                        {UKE_CLIPS.map((uc) => (
                          <option key={uc.id} value={uc.id}>{uc.label}</option>
                        ))}
                        {clipsList.length > 0 && (
                          <optgroup label="Библиотека клипов">
                            {clipsList
                              .map((c) => c.Clip_Name)
                              .filter((name, idx, arr) => name && arr.indexOf(name) === idx && !UKE_CLIPS.some((u) => u.id === name))
                              .map((name) => (
                                <option key={name} value={name}>{name}</option>
                              ))}
                          </optgroup>
                        )}
                        {mocapTakes.length > 0 && (
                          <optgroup label="Мои записи MoCap (Студия)">
                            {mocapTakes.map((m) => (
                              <option key={`uke_mocap_${m.filename}`} value={`mocap:${m.filename}`}>
                                {m.filename} ({m.duration ? `${Number(m.duration).toFixed(1)}с` : `${m.frames || 0} к.`})
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                    </div>

                    <div className="bunkai-field-grid-2">
                      <div className="bunkai-meta-field">
                        <label>Нач. стойка</label>
                        <select
                          value={currentEp.ukeStance || 'zenkutsu_dachi_left'}
                          onChange={(e) => updateEpisode(activeEpisodeIdx, 'ukeStance', e.target.value)}
                        >
                          {STANCE_OPTIONS.map((g) => (
                            <optgroup key={g.group} label={g.group}>
                              {g.options.map((o) => (
                                <option key={o.value} value={o.value}>{o.label}</option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                      </div>
                      <div className="bunkai-meta-field">
                        <label>Кон. стойка</label>
                        <select
                          value={currentEp.ukeFinalStance || ''}
                          onChange={(e) => updateEpisode(activeEpisodeIdx, 'ukeFinalStance', e.target.value)}
                        >
                          <option value="">Авто</option>
                          {STANCE_OPTIONS.map((g) => (
                            <optgroup key={g.group} label={g.group}>
                              {g.options.map((o) => (
                                <option key={o.value} value={o.value}>{o.label}</option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                      </div>
                    </div>

                    {(currentEp.ukeClip || '').includes('mae_geri') && (
                      <div className="bunkai-kick-box">
                        <span>Постановка ноги после удара:</span>
                        <div className="bunkai-field-grid-2">
                          <button
                            type="button"
                            className={currentEp.ukeLandingMode === 'back' ? 'active' : ''}
                            onClick={() => {
                              updateEpisode(activeEpisodeIdx, 'ukeLandingMode', 'back');
                              updateEpisode(activeEpisodeIdx, 'ukeFinalStance', currentEp.ukeStance || 'zenkutsu_dachi_left');
                            }}
                          >
                            Ногу назад
                          </button>
                          <button
                            type="button"
                            className={currentEp.ukeLandingMode === 'forward' ? 'active' : ''}
                            onClick={() => {
                              updateEpisode(activeEpisodeIdx, 'ukeLandingMode', 'forward');
                              updateEpisode(activeEpisodeIdx, 'ukeFinalStance', (currentEp.ukeStance || '').includes('left') ? 'zenkutsu_dachi_right' : 'zenkutsu_dachi_left');
                            }}
                          >
                            Ногу вперёд
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {participantMode === '3-person' && (
                  <div className="bunkai-trio-box">
                    <div className="bunkai-meta-field">
                      <label>Атакующий</label>
                      <select
                        value={currentEp.attacker}
                        onChange={(e) => updateEpisode(activeEpisodeIdx, 'attacker', e.target.value)}
                      >
                        <option value="1 (Тори — атакующий)">Тори (фронт)</option>
                        <option value="Укэ 2 (фланговый)">Укэ 2 (фланг)</option>
                        <option value="Тори и Укэ 2">Тори + Укэ 2</option>
                      </select>
                    </div>
                    <div className="bunkai-meta-field">
                      <label>Анимация Укэ 2</label>
                      <select
                        value={currentEp.uke2Clip}
                        onChange={(e) => updateEpisode(activeEpisodeIdx, 'uke2Clip', e.target.value)}
                      >
                        {currentEp.uke2Clip && !UKE_CLIPS.some((c) => c.id === currentEp.uke2Clip) && (
                          <option value={currentEp.uke2Clip}>{currentEp.uke2Clip}</option>
                        )}
                        {UKE_CLIPS.map((uc) => (
                          <option key={uc.id} value={uc.id}>{uc.label}</option>
                        ))}
                        {mocapTakes.length > 0 && (
                          <optgroup label="Мои записи MoCap (Студия)">
                            {mocapTakes.map((m) => (
                              <option key={`uke2_mocap_${m.filename}`} value={`mocap:${m.filename}`}>
                                {m.filename} ({m.duration ? `${Number(m.duration).toFixed(1)}с` : `${m.frames || 0} к.`})
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                    </div>
                  </div>
                )}
              </div>
            )}

            {inspectorTab === 'spatial' && (
              <div className="bunkai-tab-stack">
                {/* Дистанция Ма-ай */}
                <div className="bunkai-slider-card">
                  <div className="bunkai-slider-head">
                    <span><Ruler size={13} /> Дистанция (Ма-ай)</span>
                    <strong>{currentEp.combatDistance.toFixed(2)} м</strong>
                  </div>
                  <input
                    type="range"
                    min="0.35"
                    max="2.50"
                    step="0.05"
                    value={currentEp.combatDistance}
                    onChange={(e) => updateEpisode(activeEpisodeIdx, 'combatDistance', parseFloat(e.target.value))}
                  />
                  <div className="bunkai-slider-scale">
                    <span>0.35м (Клинч)</span>
                    <span>1.45м (Боевая)</span>
                    <span>2.50м (Дальняя)</span>
                  </div>
                </div>

                {/* Тори: углы и позиция */}
                <div className="bunkai-slider-card">
                  <div className="bunkai-slider-head">
                    <span style={{ color: '#93c5fd' }}>Угол атаки Тори</span>
                    <strong>{currentEp.attackAngleDeg}°</strong>
                  </div>
                  <input
                    type="range"
                    min="-60"
                    max="60"
                    step="5"
                    value={currentEp.attackAngleDeg}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      updateEpisode(activeEpisodeIdx, 'attackAngleDeg', val);
                    }}
                  />

                  <div className="bunkai-slider-head" style={{ marginTop: 8 }}>
                    <span style={{ color: '#93c5fd' }}>Поворот Тори (Yaw)</span>
                    <strong>{currentEp.toriEndAngleDeg ?? 0}°</strong>
                  </div>
                  <input
                    type="range"
                    min="-180"
                    max="180"
                    step="5"
                    value={currentEp.toriEndAngleDeg ?? 0}
                    onChange={(e) => updateEpisode(activeEpisodeIdx, 'toriEndAngleDeg', parseInt(e.target.value, 10))}
                  />
                  <div className="bunkai-angle-chips">
                    {[0, 45, 90, 180, -90, -45].map((ang) => (
                      <button
                        key={ang}
                        type="button"
                        className={(currentEp.toriEndAngleDeg ?? 0) === ang ? 'active' : ''}
                        onClick={() => updateEpisode(activeEpisodeIdx, 'toriEndAngleDeg', ang)}
                      >
                        {ang}°
                      </button>
                    ))}
                  </div>
                </div>

                {/* Укэ: уход и поворот */}
                <div className="bunkai-slider-card">
                  <div className="bunkai-slider-head">
                    <span>Уход Укэ (Тай-сабаки)</span>
                    <strong>{currentEp.ukeEvasionAngleDeg || 0}°</strong>
                  </div>
                  <input
                    type="range"
                    min="-90"
                    max="90"
                    step="5"
                    value={currentEp.ukeEvasionAngleDeg || 0}
                    onChange={(e) => updateEpisode(activeEpisodeIdx, 'ukeEvasionAngleDeg', parseInt(e.target.value, 10))}
                  />

                  <div className="bunkai-slider-head" style={{ marginTop: 8 }}>
                    <span>Поворот Укэ (Yaw)</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        className="bunkai-mini-btn"
                        onClick={() => updateEpisode(activeEpisodeIdx, 'orientationModeUke', 'mode2_look_at')}
                      >
                        На Тори
                      </button>
                      <strong>{currentEp.ukeEndAngleDeg ?? 180}°</strong>
                    </div>
                  </div>
                  <input
                    type="range"
                    min="-180"
                    max="180"
                    step="5"
                    value={currentEp.ukeEndAngleDeg ?? 180}
                    onChange={(e) => updateEpisode(activeEpisodeIdx, 'ukeEndAngleDeg', parseInt(e.target.value, 10))}
                  />
                  <div className="bunkai-angle-chips">
                    {[180, 0, 90, -90, 45, -45].map((ang) => (
                      <button
                        key={ang}
                        type="button"
                        className={(currentEp.ukeEndAngleDeg ?? 180) === ang ? 'active' : ''}
                        onClick={() => updateEpisode(activeEpisodeIdx, 'ukeEndAngleDeg', ang)}
                      >
                        {ang}°
                      </button>
                    ))}
                  </div>
                </div>

                {/* Координаты X / Z */}
                <div className="bunkai-slider-card">
                  <div className="bunkai-slider-head">
                    <span>Смещение X / Z (м)</span>
                    {(currentEp.customToriPosX !== undefined || currentEp.customToriPosZ !== undefined || currentEp.customUkePosX !== undefined || currentEp.customUkePosZ !== undefined) && (
                      <button
                        type="button"
                        className="bunkai-mini-btn"
                        onClick={() => {
                          updateEpisode(activeEpisodeIdx, 'customToriPosX', undefined);
                          updateEpisode(activeEpisodeIdx, 'customToriPosZ', undefined);
                          updateEpisode(activeEpisodeIdx, 'customUkePosX', undefined);
                          updateEpisode(activeEpisodeIdx, 'customUkePosZ', undefined);
                        }}
                      >
                        Сброс
                      </button>
                    )}
                  </div>
                  <div className="bunkai-field-grid-2">
                    <div className="bunkai-meta-field">
                      <label>Тори X</label>
                      <input
                        type="number"
                        step="0.05"
                        placeholder="Авто"
                        value={currentEp.customToriPosX ?? ''}
                        onChange={(e) => {
                          const raw = e.target.value;
                          updateEpisode(activeEpisodeIdx, 'customToriPosX', raw === '' ? undefined : Number(raw));
                        }}
                      />
                    </div>
                    <div className="bunkai-meta-field">
                      <label>Тори Z</label>
                      <input
                        type="number"
                        step="0.05"
                        placeholder="Авто"
                        value={currentEp.customToriPosZ ?? ''}
                        onChange={(e) => {
                          const raw = e.target.value;
                          updateEpisode(activeEpisodeIdx, 'customToriPosZ', raw === '' ? undefined : Number(raw));
                        }}
                      />
                    </div>
                    <div className="bunkai-meta-field">
                      <label>Укэ X</label>
                      <input
                        type="number"
                        step="0.05"
                        placeholder="Авто"
                        value={currentEp.customUkePosX ?? ''}
                        onChange={(e) => {
                          const raw = e.target.value;
                          updateEpisode(activeEpisodeIdx, 'customUkePosX', raw === '' ? undefined : Number(raw));
                        }}
                      />
                    </div>
                    <div className="bunkai-meta-field">
                      <label>Укэ Z</label>
                      <input
                        type="number"
                        step="0.05"
                        placeholder="Авто"
                        value={currentEp.customUkePosZ ?? ''}
                        onChange={(e) => {
                          const raw = e.target.value;
                          updateEpisode(activeEpisodeIdx, 'customUkePosZ', raw === '' ? undefined : Number(raw));
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {inspectorTab === 'text' && (
              <div className="bunkai-tab-stack">
                <div className="bunkai-meta-field">
                  <div className="bunkai-label-row">
                    <label>Атака Тори</label>
                    <button
                      type="button"
                      className="bunkai-mini-btn"
                      onClick={() => setPickerTarget({ index: activeEpisodeIdx, field: 'attack' })}
                    >
                      <BookOpen size={12} /> Справочник
                    </button>
                  </div>
                  <input
                    value={currentEp.attackTechnique}
                    onChange={(e) => updateEpisode(activeEpisodeIdx, 'attackTechnique', e.target.value)}
                    placeholder="Ой-цуки в голову"
                  />
                </div>

                <div className="bunkai-meta-field">
                  <label>Траектория Тори</label>
                  <input
                    value={currentEp.toriMovement}
                    onChange={(e) => updateEpisode(activeEpisodeIdx, 'toriMovement', e.target.value)}
                    placeholder="Выпад вперёд"
                  />
                </div>

                <div className="bunkai-meta-field">
                  <div className="bunkai-label-row">
                    <label>Защита и контрудар Укэ</label>
                    <button
                      type="button"
                      className="bunkai-mini-btn"
                      onClick={() => setPickerTarget({ index: activeEpisodeIdx, field: 'counter' })}
                    >
                      <BookOpen size={12} /> Справочник
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={currentEp.toriCounter}
                    onChange={(e) => updateEpisode(activeEpisodeIdx, 'toriCounter', e.target.value)}
                    placeholder="Тай-сабаки + блок Агэ-укэ"
                  />
                </div>

                <div className="bunkai-meta-field">
                  <label>Итог эпизода</label>
                  <input
                    value={currentEp.outcome}
                    onChange={(e) => updateEpisode(activeEpisodeIdx, 'outcome', e.target.value)}
                    placeholder="Выведение из равновесия"
                  />
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Модальное окно напоминания о сохранении */}
      {showExitModal && (
        <div className="bunkai-modal-backdrop">
          <div className="bunkai-modal-card">
            <h3>Сохранить изменения перед выходом?</h3>
            <p>В сценарии бункая есть несохранённые правки.</p>
            <div className="bunkai-modal-actions">
              <button type="button" className="btn btn-subtle" onClick={() => setShowExitModal(false)}>
                Остаться
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  setIsDirty(false);
                  setShowExitModal(false);
                  navigate(-1);
                }}
              >
                Выйти без сохранения
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={async () => {
                  setShowExitModal(false);
                  await onSubmit();
                }}
              >
                <Save size={14} /> Сохранить
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Справочник приемов */}
      {pickerTarget !== null && (
        <div className="bunkai-modal-backdrop" onClick={() => setPickerTarget(null)}>
          <div style={{ width: '100%', maxWidth: 880 }} onClick={(e) => e.stopPropagation()}>
            <TechniquePicker
              onSelect={handleTechniquePicked}
              onCancel={() => setPickerTarget(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * ============================================================================
 * CUSTOM MOTION MANAGER — Управление созданием и записью анимаций по частям
 * ============================================================================
 * 
 * Предоставляет функционал для:
 * 1. Генерации Three.js AnimationClip из интерактивных поз (Keyframe Pose Studio)
 * 2. Преобразования кадров живого веб-мокапа с камеры в модульные слои (MoCap Layer Recorder)
 * 3. Локального сохранения и управления библиотекой кастомных частей (My Custom Layers)
 * 4. Экспорта в JSON и регистрации в кэше Three.js
 */

import * as THREE from 'three';

// Карта алиасов костей для совместимости с любыми ригами (Mixamo / Blender / Shotokan)
export const BONE_ALIASES = {
  'UpperArm.L': ['UpperArm.L', 'UpperArmL', 'mixamorigLeftArm'],
  'LowerArm.L': ['LowerArm.L', 'LowerArmL', 'mixamorigLeftForeArm'],
  'Hand.L': ['Hand.L', 'HandL', 'mixamorigLeftHand'],
  'UpperArm.R': ['UpperArm.R', 'UpperArmR', 'mixamorigRightArm'],
  'LowerArm.R': ['LowerArm.R', 'LowerArmR', 'mixamorigRightForeArm'],
  'Hand.R': ['Hand.R', 'HandR', 'mixamorigRightHand'],
  'Spine': ['Spine', 'mixamorigSpine'],
  'Chest': ['Chest', 'mixamorigSpine2', 'Spine1', 'mixamorigSpine1'],
  'Neck': ['Neck', 'mixamorigNeck'],
  'Head': ['Head', 'mixamorigHead'],
  'UpperLeg.L': ['UpperLeg.L', 'UpperLegL', 'mixamorigLeftUpLeg'],
  'LowerLeg.L': ['LowerLeg.L', 'LowerLegL', 'mixamorigLeftLeg'],
  'Foot.L': ['Foot.L', 'FootL', 'mixamorigLeftFoot'],
  'UpperLeg.R': ['UpperLeg.R', 'UpperLegR', 'mixamorigRightUpLeg'],
  'LowerLeg.R': ['LowerLeg.R', 'LowerLegR', 'mixamorigRightLeg'],
  'Foot.R': ['Foot.R', 'FootR', 'mixamorigRightFoot'],
  'Hips': ['Hips', 'mixamorigHips'],
};

const STORAGE_KEY = 'bunkai_custom_motion_layers';
const ADMIN_OVERRIDES_KEY = 'bunkai_admin_animation_overrides';

/**
 * Загрузить переопределения и правки анимаций от администратора
 */
export function loadAdminAnimationOverrides() {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(ADMIN_OVERRIDES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (err) {
    console.warn('Ошибка загрузки правок анимаций администратора:', err);
    return {};
  }
}

/**
 * Сохранить отредактированную администратором анимацию
 */
export function saveAdminAnimationOverride(animId, data) {
  if (!animId) return false;
  try {
    const existing = loadAdminAnimationOverrides();
    existing[animId] = {
      ...data,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(ADMIN_OVERRIDES_KEY, JSON.stringify(existing));
    return true;
  } catch (err) {
    console.error('Ошибка сохранения правки администратора:', err);
    return false;
  }
}

/**
 * Сбросить правки администратора для анимации
 */
export function resetAdminAnimationOverride(animId) {
  try {
    const existing = loadAdminAnimationOverrides();
    delete existing[animId];
    localStorage.setItem(ADMIN_OVERRIDES_KEY, JSON.stringify(existing));
    return true;
  } catch (err) {
    console.error('Ошибка сброса правок:', err);
    return false;
  }
}

/**
 * Сгенерировать канонический 3D клип прыжка Унсу 360° (Кээтоби-гэри / Keetobi-geri)
 * Включает взрывной присед, прыжок в воздух на 1.62м с разворотом на 360°,
 * горизонтальный удар ногой в полете и приземление в низкий партерный смет на татами.
 */
export function generateUnsuJump360Clip(name = 'jump_turn_360') {
  const duration = 2.0;
  const times = [0.0, 0.35, 0.70, 1.05, 1.40, 1.70, 2.0];
  const tracks = [];
  const deg2rad = Math.PI / 180;

  // 1. Траектория таза (Hips): взлет в воздух на 1.62м и посадка в партер на 0.42м (In-Place, без смещения к камере)
  const hipsPos = [
    0, 0.76, 0.00,  // t=0.0s: Камаэ готовности
    0, 0.50, 0.00,  // t=0.35s: Глубокий компрессионный присед перед прыжком
    0, 1.45, 0.00,  // t=0.70s: Взрывной отрыв в воздух!
    0, 1.62, 0.00,  // t=1.05s: Апогей прыжка (максимальная высота в полете!)
    0, 0.95, 0.00,  // t=1.40s: Снижение и завершение удара ногой
    0, 0.42, 0.00,  // t=1.70s: Низкое приземление с упором рукой в пол (партер Унсу)
    0, 0.74, 0.00,  // t=2.00s: Подъем в устойчивую корневую стойку
  ];

  for (const hAlias of BONE_ALIASES['Hips']) {
    tracks.push(new THREE.VectorKeyframeTrack(`${hAlias}.position`, times, hipsPos));
  }

  // 2. Вращение тела на 360° в воздухе (Hips.quaternion)
  const hipsQuats = [];
  const rotYAngles = [0, -0.25, Math.PI, Math.PI * 1.55, Math.PI * 2, Math.PI * 2, Math.PI * 2];
  const pitchAngles = [0, 0.2, -0.15, -0.1, 0.25, 0.4, 0.05];
  for (let i = 0; i < times.length; i++) {
    const q = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(pitchAngles[i], rotYAngles[i], 0, 'YXZ')
    );
    hipsQuats.push(q.x, q.y, q.z, q.w);
  }
  for (const hAlias of BONE_ALIASES['Hips']) {
    tracks.push(new THREE.QuaternionKeyframeTrack(`${hAlias}.quaternion`, times, hipsQuats));
  }

  // 3. Правая нога (Ударная нога в воздухе)
  const rightLegQuats = [];
  const rightLegEulers = [
    new THREE.Euler(Math.PI, 0, 0),                        // t=0.0s
    new THREE.Euler(Math.PI - 35 * deg2rad, 0, -10 * deg2rad), // t=0.35s (присед)
    new THREE.Euler(Math.PI - 70 * deg2rad, 0, 25 * deg2rad),  // t=0.70s (вынос бедра)
    new THREE.Euler(Math.PI - 95 * deg2rad, 0, 45 * deg2rad),  // t=1.05s (удар ногой в воздухе!)
    new THREE.Euler(Math.PI - 45 * deg2rad, 0, 15 * deg2rad),  // t=1.40s (складывание ноги)
    new THREE.Euler(Math.PI - 15 * deg2rad, 0, -40 * deg2rad), // t=1.70s (стелющийся смет)
    new THREE.Euler(Math.PI + 10 * deg2rad, 0, -10 * deg2rad), // t=2.00s (стойка)
  ];
  for (const e of rightLegEulers) {
    const q = new THREE.Quaternion().setFromEuler(e);
    rightLegQuats.push(q.x, q.y, q.z, q.w);
  }
  for (const alias of BONE_ALIASES['UpperLeg.R']) {
    tracks.push(new THREE.QuaternionKeyframeTrack(`${alias}.quaternion`, times, rightLegQuats));
  }

  // 4. Правое колено
  const rightKneeQuats = [];
  const rightKneeAngles = [20, 80, 100, 15, 60, 30, 20];
  for (const ang of rightKneeAngles) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-ang * deg2rad, 0, 0, 'YXZ'));
    rightKneeQuats.push(q.x, q.y, q.z, q.w);
  }
  for (const alias of BONE_ALIASES['LowerLeg.R']) {
    tracks.push(new THREE.QuaternionKeyframeTrack(`${alias}.quaternion`, times, rightKneeQuats));
  }

  // 5. Левая нога (Толчковая и опорная)
  const leftLegQuats = [];
  const leftLegEulers = [
    new THREE.Euler(Math.PI, 0, 0),
    new THREE.Euler(Math.PI - 40 * deg2rad, 0, 10 * deg2rad),
    new THREE.Euler(Math.PI - 30 * deg2rad, 0, 15 * deg2rad),
    new THREE.Euler(Math.PI - 45 * deg2rad, 0, 10 * deg2rad),
    new THREE.Euler(Math.PI - 60 * deg2rad, 0, 15 * deg2rad),
    new THREE.Euler(Math.PI - 80 * deg2rad, 0, 20 * deg2rad),
    new THREE.Euler(Math.PI - 20 * deg2rad, 0, 10 * deg2rad),
  ];
  for (const e of leftLegEulers) {
    const q = new THREE.Quaternion().setFromEuler(e);
    leftLegQuats.push(q.x, q.y, q.z, q.w);
  }
  for (const alias of BONE_ALIASES['UpperLeg.L']) {
    tracks.push(new THREE.QuaternionKeyframeTrack(`${alias}.quaternion`, times, leftLegQuats));
  }

  // 6. Левое колено
  const leftKneeQuats = [];
  const leftKneeAngles = [30, 75, 45, 60, 80, 110, 35];
  for (const ang of leftKneeAngles) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-ang * deg2rad, 0, 0, 'YXZ'));
    leftKneeQuats.push(q.x, q.y, q.z, q.w);
  }
  for (const alias of BONE_ALIASES['LowerLeg.L']) {
    tracks.push(new THREE.QuaternionKeyframeTrack(`${alias}.quaternion`, times, leftKneeQuats));
  }

  // 7. Корпус и руки (Торс и упор рукой в пол при приземлении)
  const spineQuats = [];
  const spineEulers = [
    new THREE.Euler(0, 0, 0),
    new THREE.Euler(20 * deg2rad, -15 * deg2rad, 0),
    new THREE.Euler(-10 * deg2rad, 0, 0),
    new THREE.Euler(-15 * deg2rad, 20 * deg2rad, 0),
    new THREE.Euler(15 * deg2rad, 0, 0),
    new THREE.Euler(35 * deg2rad, 10 * deg2rad, 0),
    new THREE.Euler(5 * deg2rad, 0, 0),
  ];
  for (const e of spineEulers) {
    const q = new THREE.Quaternion().setFromEuler(e);
    spineQuats.push(q.x, q.y, q.z, q.w);
  }
  for (const alias of BONE_ALIASES['Spine']) {
    tracks.push(new THREE.QuaternionKeyframeTrack(`${alias}.quaternion`, times, spineQuats));
  }

  return new THREE.AnimationClip(name, duration, tracks);
}

/**
 * Загрузить сохраненные пользователем кастомные слои из LocalStorage
 */
export function loadCustomLayers() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (err) {
    console.warn('Ошибка загрузки кастомных слоев анимации:', err);
    return [];
  }
}

/**
 * Сохранить новый кастомный слой в LocalStorage
 */
export function saveCustomLayer(layer) {
  if (!layer || !layer.id) return false;
  try {
    const existing = loadCustomLayers();
    const updated = [layer, ...existing.filter((item) => item.id !== layer.id)];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    return true;
  } catch (err) {
    console.error('Ошибка сохранения кастомного слоя анимации:', err);
    return false;
  }
}

/**
 * Удалить кастомный слой по ID
 */
export function deleteCustomLayer(id) {
  try {
    const existing = loadCustomLayers();
    const updated = existing.filter((item) => item.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    return true;
  } catch (err) {
    console.error('Ошибка удаления кастомного слоя:', err);
    return false;
  }
}

/**
 * Построить THREE.AnimationClip из ключевых фаз интерактивного конструктора поз
 * 
 * @param {Object} params
 * @param {string} params.name - Уникальное имя клипа
 * @param {'upper'|'lower'} params.layerType - Тип создаваемого слоя
 * @param {Array<Object>} params.keyframes - Массив фаз: [{ time: 0, pose: {...} }, ...]
 * @param {number} params.duration - Общая длительность клипа в секундах
 * @returns {THREE.AnimationClip}
 */
export function buildClipFromPoseKeyframes({ name, layerType, keyframes, duration = 1.0 }) {
  if (!keyframes || keyframes.length === 0) return null;

  const tracks = [];
  const times = keyframes.map((k) => k.time);

  // Вспомогательный расчет кватерниона из углов в градусах
  const deg2rad = Math.PI / 180;

  if (layerType === 'upper') {
    // ВЕРХНИЙ СЛОЙ: Торс, Плечи, Локти, Запястья
    const boneDef = [
      {
        bone: 'Spine',
        getEuler: (p) => new THREE.Euler(0, (p.hanmiAngle || 0) * deg2rad * 0.5, 0, 'YXZ'),
      },
      {
        bone: 'Chest',
        getEuler: (p) => new THREE.Euler(
          (p.torsoPitch || 0) * deg2rad,
          (p.hanmiAngle || 0) * deg2rad * 0.5,
          0,
          'YXZ'
        ),
      },
      {
        bone: 'UpperArm.L',
        getEuler: (p) => new THREE.Euler(
          (p.leftShoulderPitch || 0) * deg2rad,
          0,
          (p.leftShoulderAbduct ?? 38) * deg2rad,
          'YXZ'
        ),
      },
      {
        bone: 'LowerArm.L',
        getEuler: (p) => new THREE.Euler(
          0,
          (p.leftForearmTwist || 0) * deg2rad,
          (p.leftElbowFlex || 60) * deg2rad,
          'YXZ'
        ),
      },
      {
        bone: 'UpperArm.R',
        getEuler: (p) => new THREE.Euler(
          (p.rightShoulderPitch || 0) * deg2rad,
          0,
          -(p.rightShoulderAbduct ?? 28) * deg2rad,
          'YXZ'
        ),
      },
      {
        bone: 'LowerArm.R',
        getEuler: (p) => new THREE.Euler(
          0,
          -(p.rightForearmTwist || 0) * deg2rad,
          -(p.rightElbowFlex || 60) * deg2rad,
          'YXZ'
        ),
      },
    ];

    for (const def of boneDef) {
      const qValues = [];
      for (const kf of keyframes) {
        const euler = def.getEuler(kf.pose || {});
        const q = new THREE.Quaternion().setFromEuler(euler);
        qValues.push(q.x, q.y, q.z, q.w);
      }

      const aliases = BONE_ALIASES[def.bone] || [def.bone];
      for (const alias of aliases) {
        tracks.push(
          new THREE.QuaternionKeyframeTrack(`${alias}.quaternion`, times, qValues)
        );
      }
    }
  } else {
    // НИЖНИЙ СЛОЙ: Таз In-Place, Бедра, Колени, Стопы
    const boneDef = [
      {
        bone: 'UpperLeg.L',
        getEuler: (p) => new THREE.Euler(
          Math.PI - (p.leftKneeFlex || 30) * deg2rad * 0.6,
          0,
          (p.leftHipSpread || 10) * deg2rad,
          'YXZ'
        ),
      },
      {
        bone: 'LowerLeg.L',
        getEuler: (p) => new THREE.Euler(
          -(p.leftKneeFlex || 30) * deg2rad,
          0,
          0,
          'YXZ'
        ),
      },
      {
        bone: 'UpperLeg.R',
        getEuler: (p) => new THREE.Euler(
          Math.PI + (p.rightKneeFlex || 20) * deg2rad * 0.4,
          0,
          -(p.rightHipSpread || 10) * deg2rad,
          'YXZ'
        ),
      },
      {
        bone: 'LowerLeg.R',
        getEuler: (p) => new THREE.Euler(
          -(p.rightKneeFlex || 20) * deg2rad,
          0,
          0,
          'YXZ'
        ),
      },
    ];

    for (const def of boneDef) {
      const qValues = [];
      for (const kf of keyframes) {
        const euler = def.getEuler(kf.pose || {});
        const q = new THREE.Quaternion().setFromEuler(euler);
        qValues.push(q.x, q.y, q.z, q.w);
      }

      const aliases = BONE_ALIASES[def.bone] || [def.bone];
      for (const alias of aliases) {
        tracks.push(
          new THREE.QuaternionKeyframeTrack(`${alias}.quaternion`, times, qValues)
        );
      }
    }

    // Таз In-Place (X/Z = 0, Y регулирует глубину стойки: 0.90м + dropMeters)
    const baseHipsY = 0.90;
    const posValues = [];
    for (const kf of keyframes) {
      const dropMeters = (kf.pose?.hipsDrop || 0) / 100;
      posValues.push(0, baseHipsY + dropMeters, 0);
    }
    for (const hAlias of BONE_ALIASES['Hips']) {
      tracks.push(new THREE.VectorKeyframeTrack(`${hAlias}.position`, times, posValues));
    }
  }

  return new THREE.AnimationClip(name, duration, tracks);
}

/**
 * Построить THREE.AnimationClip из записанной с веб-камеры последовательности кадров
 * 
 * @param {Object} params
 * @param {string} params.name - Уникальное название клипа
 * @param {'upper'|'lower'|'full'} params.layerType - Записываемый слой
 * @param {Array<Object>} params.recordedFrames - Массив захваченных кадров: [{ t, bones }, ...]
 * @param {number} params.totalDuration - Длительность записи в секундах
 * @returns {THREE.AnimationClip}
 */
export function buildClipFromRecordedFrames({ name, layerType, recordedFrames, totalDuration }) {
  if (!recordedFrames || recordedFrames.length < 2) return null;

  const duration = Math.max(totalDuration || 1.0, 0.4);
  const times = recordedFrames.map((f) => f.t);

  // Сбор названий всех затронутых костей
  const allBones = new Set();
  recordedFrames.forEach((f) => {
    if (f.bones) {
      Object.keys(f.bones).forEach((b) => allBones.add(b));
    }
  });

  const tracks = [];

  for (const boneName of allBones) {
    const isUpper = boneName.includes('Arm') || boneName.includes('Hand') || boneName.includes('Spine') || boneName.includes('Chest') || boneName.includes('Neck') || boneName.includes('Head');
    const isLower = boneName.includes('Leg') || boneName.includes('Foot') || boneName === 'Hips';

    if (layerType === 'upper' && !isUpper) continue;
    if (layerType === 'lower' && !isLower) continue;

    const qValues = [];
    for (const frame of recordedFrames) {
      const bData = frame.bones?.[boneName] || { x: 0, y: 0, z: 0 };
      const euler = new THREE.Euler(bData.x || 0, bData.y || 0, bData.z || 0, 'YXZ');
      const q = new THREE.Quaternion().setFromEuler(euler);
      qValues.push(q.x, q.y, q.z, q.w);
    }

    const aliases = BONE_ALIASES[boneName] || [boneName];
    for (const alias of aliases) {
      tracks.push(new THREE.QuaternionKeyframeTrack(`${alias}.quaternion`, times, qValues));
    }
  }

  // Если нижний слой или полный — фиксируем In-Place позицию таза
  if (layerType === 'lower' || layerType === 'full') {
    const posValues = [];
    for (const frame of recordedFrames) {
      const hipsYOffset = frame.bones?.Hips?.yOffset || 0;
      posValues.push(0, 0.85 + hipsYOffset, 0);
    }
    for (const hAlias of BONE_ALIASES['Hips']) {
      tracks.push(new THREE.VectorKeyframeTrack(`${hAlias}.position`, times, posValues));
    }
  }

  return new THREE.AnimationClip(name, duration, tracks);
}

const CUSTOM_MOCAP_STORAGE_KEY = 'bunkai_imported_mocap_clips';

const KARATEKA_GLB_REST = {
  Hips: { pos: [0, 0.90, 0], rot: [0, 0, 0, 1], parent: null },
  Spine: { pos: [0, 0.14, 0], rot: [0, 0, 0, 1], parent: 'Hips' },
  Spine1: { pos: [0, 0.14, 0], rot: [0, 0, 0, 1], parent: 'Spine' },
  Chest: { pos: [0, 0.14, 0], rot: [0, 0, 0, 1], parent: 'Spine1' },
  Neck: { pos: [0, 0.13, 0], rot: [0, 0, 0, 1], parent: 'Chest' },
  Head: { pos: [0, 0.09, 0], rot: [0, 0, 0, 1], parent: 'Neck' },
  'Shoulder.L': { pos: [0.04, 0.12, 0.01], rot: [-0.51636207, -0.48308414, -0.48308417, 0.51636201], parent: 'Chest' },
  'UpperArm.L': { pos: [0, 0.15033297, 0], rot: [0, 0, -0.03327794, 0.99944609], parent: 'Shoulder.L' },
  'LowerArm.L': { pos: [0, 0.27, 0], rot: [0, 0, 0, 1], parent: 'UpperArm.L' },
  'Hand.L': { pos: [0, 0.26, 0], rot: [0, 0, 0, 1], parent: 'LowerArm.L' },
  'Shoulder.R': { pos: [-0.04, 0.12, 0.01], rot: [-0.51636207, 0.48308414, 0.48308417, 0.51636201], parent: 'Chest' },
  'UpperArm.R': { pos: [0, 0.15033297, 0], rot: [0, 0, 0.03327794, 0.99944609], parent: 'Shoulder.R' },
  'LowerArm.R': { pos: [0, 0.27, 0], rot: [0, 0, 0, 1], parent: 'UpperArm.R' },
  'Hand.R': { pos: [0, 0.26, 0], rot: [0, 0, 0, 1], parent: 'LowerArm.R' },
  'UpperLeg.L': { pos: [0.105, 0, 0], rot: [1, 0, 0, 0], parent: 'Hips' },
  'LowerLeg.L': { pos: [0, 0.40, 0], rot: [0, 0, 0, 1], parent: 'UpperLeg.L' },
  'Foot.L': { pos: [0, 0.42, 0], rot: [-0.44721359, 0, 0, 0.89442724], parent: 'LowerLeg.L' },
  'UpperLeg.R': { pos: [-0.105, 0, 0], rot: [1, 0, 0, 0], parent: 'Hips' },
  'LowerLeg.R': { pos: [0, 0.40, 0], rot: [0, 0, 0, 1], parent: 'UpperLeg.R' },
  'Foot.R': { pos: [0, 0.42, 0], rot: [-0.44721359, 0, 0, 0.89442724], parent: 'LowerLeg.R' },
};

const FINGER_REST_QUATS = {
  'Thumb1.L': [-0.21242161, -0.21242163, -0.33385843, 0.89347225],
  'Thumb2.L': [0.01774797, 0.01958851, 0.02546972, 0.99932605],
  'Thumb3.L': [0, 0, 0, 1],
  'Thumb1.R': [-0.21242161, 0.21242163, 0.33385843, 0.89347225],
  'Thumb2.R': [0.01774797, -0.01958851, -0.02546972, 0.99932605],
  'Thumb3.R': [0, 0, 0, 1],
};

function createVirtualKaratekaRig() {
  const root = new THREE.Group();
  const bones = {};

  for (const [name, cfg] of Object.entries(KARATEKA_GLB_REST)) {
    const node = new THREE.Object3D();
    node.name = name;
    node.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    node.quaternion.set(cfg.rot[0], cfg.rot[1], cfg.rot[2], cfg.rot[3]).normalize();
    node.userData.restLocalQ = node.quaternion.clone();
    node.userData.restPos = node.position.clone();
    bones[name] = node;
  }

  for (const [name, cfg] of Object.entries(KARATEKA_GLB_REST)) {
    if (cfg.parent && bones[cfg.parent]) {
      bones[cfg.parent].add(bones[name]);
    } else {
      root.add(bones[name]);
    }
  }

  root.updateMatrixWorld(true);
  for (const node of Object.values(bones)) {
    const wq = new THREE.Quaternion();
    node.getWorldQuaternion(wq);
    node.userData.restWorldQ = wq;
  }

  return { root, bones };
}

function makeBasisQuat(x, y, z) {
  const m = new THREE.Matrix4().makeBasis(x, y, z);
  return new THREE.Quaternion().setFromRotationMatrix(m).normalize();
}

function solveVirtualBoneToWorldQ(bone, targetWorldQ) {
  if (!bone || !targetWorldQ) return;
  const parentWorldQ = new THREE.Quaternion();
  if (bone.parent) {
    bone.parent.updateMatrixWorld(true);
    bone.parent.getWorldQuaternion(parentWorldQ);
  }
  bone.quaternion.copy(parentWorldQ.invert().multiply(targetWorldQ)).normalize();
  bone.updateMatrixWorld(true);
}

function solveVirtualArm(bUpper, bLower, vArm, vForearm, torsoFwd, sideKey) {
  if (!bUpper || !vArm || vArm.lengthSq() < 1e-4) return;
  const isLeft = sideKey === 'L';
  const uArm = vArm.clone().normalize();

  const hNat = isLeft
    ? new THREE.Vector3().crossVectors(torsoFwd, uArm)
    : new THREE.Vector3().crossVectors(torsoFwd, uArm).negate();
  if (hNat.lengthSq() < 1e-4) {
    hNat.set(0, 1, 0);
  } else {
    hNat.normalize();
  }

  const hasForearm = Boolean(bLower && vForearm && vForearm.lengthSq() > 1e-4);
  const zHinge = hNat.clone();
  let flexAngle = 0;

  if (hasForearm) {
    const uForearm = vForearm.clone().normalize();
    const dotCollinear = Math.max(-1, Math.min(1, uArm.dot(uForearm)));
    flexAngle = Math.max(0, Math.min(Math.PI * 0.86, Math.acos(dotCollinear)));
    if (flexAngle > 0.08) {
      const nBend = isLeft
        ? new THREE.Vector3().crossVectors(vForearm, vArm)
        : new THREE.Vector3().crossVectors(vArm, vForearm);
      if (nBend.lengthSq() > 1e-4) {
        nBend.normalize();
        if (nBend.dot(hNat) < 0) nBend.negate();
        const blendW = Math.min(1, (flexAngle - 0.08) / 0.25);
        zHinge.lerp(nBend, blendW).normalize();
      }
    }
  }

  let zUpper = zHinge.clone().sub(uArm.clone().multiplyScalar(zHinge.dot(uArm)));
  if (zUpper.lengthSq() < 1e-4) zUpper.copy(hNat);
  else zUpper.normalize();

  const xUpper = new THREE.Vector3().crossVectors(uArm, zUpper).normalize();
  zUpper.crossVectors(xUpper, uArm).normalize();

  solveVirtualBoneToWorldQ(bUpper, makeBasisQuat(xUpper, uArm, zUpper));

  if (hasForearm && bLower) {
    const bendAxis = isLeft ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 0, 1);
    bLower.quaternion.setFromAxisAngle(bendAxis, flexAngle).normalize();
    bLower.updateMatrixWorld(true);
  }
}

function solveVirtualLeg(bUpper, bLower, vThigh, vShin, pelvisLateral) {
  if (!bUpper || !vThigh || vThigh.lengthSq() < 1e-4) return;
  const uThigh = vThigh.clone().normalize();

  const xLat = pelvisLateral && pelvisLateral.lengthSq() >= 1e-4
    ? pelvisLateral.clone().normalize()
    : new THREE.Vector3(1, 0, 0);

  let xUpper = xLat.clone().sub(uThigh.clone().multiplyScalar(xLat.dot(uThigh)));
  if (xUpper.lengthSq() < 1e-4) xUpper.copy(xLat);
  else xUpper.normalize();

  const zUpper = new THREE.Vector3().crossVectors(xUpper, uThigh).normalize();
  xUpper.crossVectors(uThigh, zUpper).normalize();

  solveVirtualBoneToWorldQ(bUpper, makeBasisQuat(xUpper, uThigh, zUpper));

  if (bLower && vShin && vShin.lengthSq() > 1e-4) {
    const uShin = vShin.clone().normalize();
    const dotCollinear = Math.max(-1, Math.min(1, uThigh.dot(uShin)));
    let kneeFlex = Math.acos(dotCollinear);
    if (dotCollinear > 0.5) {
      const tExt = Math.max(0, Math.min(1, (dotCollinear - 0.5) / 0.35));
      const easeExt = tExt * tExt * (3 - 2 * tExt);
      kneeFlex *= (1 - easeExt);
    }
    kneeFlex = Math.max(0, Math.min(Math.PI * 0.86, kneeFlex));
    bLower.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), kneeFlex).normalize();
    bLower.updateMatrixWorld(true);
  }
}

function solveVirtualFoot(bFoot, vFoot, pelvisLateral) {
  if (!bFoot || !vFoot || vFoot.lengthSq() < 1e-4) return;
  const curYaw = Math.atan2(vFoot.x, vFoot.z);
  const lenXZ = Math.hypot(vFoot.x, vFoot.z);
  const curPitch = Math.max(-0.85, Math.min(0.25, Math.atan2(vFoot.y, Math.max(0.04, lenXZ))));
  const cosP = Math.cos(curPitch);
  const yFoot = new THREE.Vector3(Math.sin(curYaw) * cosP, Math.sin(curPitch), Math.cos(curYaw) * cosP).normalize();

  const xLat = pelvisLateral ? pelvisLateral.clone() : new THREE.Vector3(1, 0, 0);
  let xFoot = xLat.clone().sub(yFoot.clone().multiplyScalar(xLat.dot(yFoot)));
  if (xFoot.lengthSq() < 1e-4) xFoot.set(1, 0, 0);
  else xFoot.normalize();

  const zFoot = new THREE.Vector3().crossVectors(xFoot, yFoot).normalize();
  xFoot.crossVectors(yFoot, zFoot).normalize();
  solveVirtualBoneToWorldQ(bFoot, makeBasisQuat(xFoot, yFoot, zFoot));
}

function computeFingerLocalQuat(ftype, idx, sideKey, fData) {
  const key = ftype.toLowerCase();
  let curl = 0.15;
  if (fData && fData.detected && typeof fData[key] === 'number') {
    curl = fData[key];
  } else if (fData && typeof fData.general_curl === 'number') {
    curl = fData.general_curl;
  } else if (fData && typeof fData[key] === 'number') {
    curl = fData[key];
  }

  let closedCurl = curl;
  if (closedCurl > 0.25) {
    const u = Math.min(1, (closedCurl - 0.25) / 0.45);
    closedCurl = 0.25 + 0.75 * Math.sin(u * Math.PI * 0.5);
  }

  const bname = `${ftype}${idx}.${sideKey}`;
  const restArr = FINGER_REST_QUATS[bname] || [0, 0, 0, 1];
  const restQ = new THREE.Quaternion(restArr[0], restArr[1], restArr[2], restArr[3]).normalize();

  if (ftype === 'Thumb') {
    const sideSign = sideKey === 'L' ? 1 : -1;
    let axis;
    let ang;
    if (idx === 1) {
      axis = new THREE.Vector3(-0.7575, 0.3361 * sideSign, 0.5597 * sideSign).normalize();
      ang = closedCurl * 1.38;
    } else if (idx === 2) {
      axis = new THREE.Vector3(-1.0, 0.2 * sideSign, 0.15 * sideSign).normalize();
      ang = closedCurl * 1.3;
    } else {
      axis = new THREE.Vector3(-1.0, 0, 0);
      ang = closedCurl * 0.9;
    }
    return restQ.multiply(new THREE.Quaternion().setFromAxisAngle(axis, ang)).normalize();
  }

  const maxAngles =
    ftype === 'Index' ? [1.45, 1.75, 1.2] :
    ftype === 'Middle' ? [1.42, 1.72, 1.2] :
    ftype === 'Ring' ? [1.43, 1.65, 1.15] : [1.42, 1.65, 1.15];
  const rawFlex = fData?.detected && fData?.phalanges?.[key]?.[idx - 1] !== undefined
    ? Math.min(maxAngles[idx - 1], fData.phalanges[key][idx - 1] * (1 + 0.45 * closedCurl))
    : closedCurl * maxAngles[idx - 1];
  const flexAng = Math.max(0, Math.min(1.95, rawFlex));
  return restQ.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-1, 0, 0), flexAng)).normalize();
}

/**
 * Преобразует JSON-файл анимации (либо стандартный Three.js AnimationClip,
 * либо запись MoCap студии { metadata, frames, rotations }) в готовый THREE.AnimationClip.
 */
export function convertMocapJsonToAnimationClip(jsonData, clipName = 'mocap_custom') {
  if (!jsonData || typeof jsonData !== 'object') {
    throw new Error('Некорректный JSON-файл анимации');
  }

  // Формат 1: уже готовый Three.js AnimationClip ({ duration, tracks })
  if (Array.isArray(jsonData.tracks)) {
    const parsed = THREE.AnimationClip.parse(jsonData);
    if (!parsed || !parsed.tracks || parsed.tracks.length === 0) {
      throw new Error('В JSON-файле не найдены анимационные треки');
    }
    if (clipName) parsed.name = clipName;
    return parsed;
  }

  // Формат 2: запись MoCap студии ({ metadata, frames, rotations })
  const rawFrames = Array.isArray(jsonData.frames) ? jsonData.frames : [];
  const rawRotations = Array.isArray(jsonData.rotations) ? jsonData.rotations : [];
  const frameCount = Math.max(rawFrames.length, rawRotations.length);

  if (frameCount === 0) {
    throw new Error('В JSON-файле нет ни треков, ни кадров захвата движения');
  }

  const meta = jsonData.metadata || {};
  const fallbackDt = 1 / Math.max(1, Number(meta.fps) || 30);

  // Нормализация временной шкалы (строго >= 0 и монотонно возрастает)
  const times = [];
  const t0 = rawFrames.length > 0 && typeof rawFrames[0]?.time === 'number' ? rawFrames[0].time : 0;
  for (let i = 0; i < frameCount; i++) {
    const rawT = rawFrames[i] && typeof rawFrames[i].time === 'number'
      ? rawFrames[i].time - t0
      : i * fallbackDt;
    const safeT = i === 0 ? Math.max(0, rawT) : Math.max(times[i - 1] + 0.004, rawT);
    times.push(safeT);
  }

  const duplicatedSingle = frameCount === 1;
  if (duplicatedSingle) {
    times.push(Math.max(0.5, Number(meta.duration) || 0.5));
  }

  const { root, bones } = createVirtualKaratekaRig();
  const boneSamples = {};
  for (const name of Object.keys(KARATEKA_GLB_REST)) {
    boneSamples[name] = [];
  }
  const fingerBoneNames = [];
  for (const side of ['L', 'R']) {
    for (const ftype of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) {
      for (let idx = 1; idx <= 3; idx++) {
        const fn = `${ftype}${idx}.${side}`;
        fingerBoneNames.push(fn);
        boneSamples[fn] = [];
      }
    }
  }
  const hipsPosSamples = [];

  let lastPelvisRawYaw = null;
  let continuousPelvisYaw = 0;
  const minConf = 0.08;

  const processIndex = (i) => {
    const frame = rawFrames[i] || {};
    const rotFrame = rawRotations[i] || {};
    const pts = frame.joints || {};
    const vis = frame.confidence || {};
    const conf = (k) => (vis[k] !== undefined ? vis[k] : 1.0);

    // Сбрасываем виртуальный риг в позу покоя перед кадром
    for (const node of Object.values(bones)) {
      node.quaternion.copy(node.userData.restLocalQ);
      node.position.copy(node.userData.restPos);
    }
    root.updateMatrixWorld(true);

    const hasLandmarks = Object.keys(pts).length >= 4;
    let torsoFwdNormal = new THREE.Vector3(0, 0, 1);
    let pelvisLateral = new THREE.Vector3(1, 0, 0);

    if (hasLandmarks) {
      const hipsConfident =
        pts.left_hip && pts.right_hip && conf('left_hip') >= minConf && conf('right_hip') >= minConf;
      const shConfident =
        pts.left_shoulder && pts.right_shoulder && conf('left_shoulder') >= minConf && conf('right_shoulder') >= minConf;

      if (hipsConfident && shConfident) {
        const midHip = new THREE.Vector3(...pts.left_hip).add(new THREE.Vector3(...pts.right_hip)).multiplyScalar(0.5);
        const midSh = new THREE.Vector3(...pts.left_shoulder).add(new THREE.Vector3(...pts.right_shoulder)).multiplyScalar(0.5);
        const vSpine = midSh.clone().sub(midHip);

        const vHipsLat = new THREE.Vector3(...pts.left_hip).sub(new THREE.Vector3(...pts.right_hip));
        if (vHipsLat.lengthSq() > 1e-4) {
          pelvisLateral.copy(vHipsLat).normalize();
          const nPelvisFwd = new THREE.Vector3(-vHipsLat.z, 0, vHipsLat.x).normalize();
          const rawHipYaw = Math.atan2(nPelvisFwd.x, nPelvisFwd.z);
          if (lastPelvisRawYaw !== null) {
            let dYaw = rawHipYaw - lastPelvisRawYaw;
            while (dYaw > Math.PI) dYaw -= 2 * Math.PI;
            while (dYaw < -Math.PI) dYaw += 2 * Math.PI;
            continuousPelvisYaw += dYaw;
          } else {
            continuousPelvisYaw = rawHipYaw;
          }
          lastPelvisRawYaw = rawHipYaw;

          const trunkPitch = Math.atan2(vSpine.z, Math.max(0.08, vSpine.y));
          const pelvicTilt = Math.max(-0.5, Math.min(0.5, trunkPitch * 0.35));
          const pelvicRoll = Math.max(-0.4, Math.min(0.4, Math.atan2(vHipsLat.y, Math.hypot(vHipsLat.x, vHipsLat.z))));
          const qDelta = new THREE.Quaternion().setFromEuler(new THREE.Euler(-pelvicTilt, continuousPelvisYaw, pelvicRoll, 'YXZ'));
          const targetHipsWorldQ = qDelta.multiply(bones.Hips.userData.restWorldQ);
          solveVirtualBoneToWorldQ(bones.Hips, targetHipsWorldQ);
        }

        if (vSpine.lengthSq() > 1e-4) {
          const uy = vSpine.clone().normalize();
          const vLat = new THREE.Vector3(...pts.left_shoulder).sub(new THREE.Vector3(...pts.right_shoulder));
          if (vLat.lengthSq() > 1e-4) {
            vLat.normalize();
            const ux = vLat.clone().sub(uy.clone().multiplyScalar(vLat.dot(uy)));
            if (ux.lengthSq() > 1e-4) {
              ux.normalize();
              const uz = new THREE.Vector3().crossVectors(ux, uy).normalize();
              torsoFwdNormal.copy(uz);
              ux.crossVectors(uy, uz).normalize();
              const targetTorsoWorldQ = makeBasisQuat(ux, uy, uz);
              const hipsWorldQ = new THREE.Quaternion();
              bones.Hips.getWorldQuaternion(hipsWorldQ);

              solveVirtualBoneToWorldQ(bones.Spine, hipsWorldQ.clone().slerp(targetTorsoWorldQ, 0.35));
              solveVirtualBoneToWorldQ(bones.Spine1, hipsWorldQ.clone().slerp(targetTorsoWorldQ, 0.7));
              solveVirtualBoneToWorldQ(bones.Chest, targetTorsoWorldQ);
            }
          }
        }
      } else if (shConfident) {
        // Запись только верхней части тела (например, за столом перед камерой)
        const vLat = new THREE.Vector3(...pts.left_shoulder).sub(new THREE.Vector3(...pts.right_shoulder));
        if (vLat.lengthSq() > 1e-4) {
          const uy = new THREE.Vector3(0, 1, 0);
          const ux = vLat.clone().normalize();
          const uz = new THREE.Vector3().crossVectors(ux, uy).normalize();
          torsoFwdNormal.copy(uz);
          ux.crossVectors(uy, uz).normalize();
          const targetTorsoWorldQ = makeBasisQuat(ux, uy, uz);
          const hipsWorldQ = new THREE.Quaternion();
          bones.Hips.getWorldQuaternion(hipsWorldQ);
          solveVirtualBoneToWorldQ(bones.Spine, hipsWorldQ.clone().slerp(targetTorsoWorldQ, 0.35));
          solveVirtualBoneToWorldQ(bones.Spine1, hipsWorldQ.clone().slerp(targetTorsoWorldQ, 0.7));
          solveVirtualBoneToWorldQ(bones.Chest, targetTorsoWorldQ);
        }
      }

      // Руки (Правая и Левая)
      if (pts.right_shoulder && pts.right_elbow && conf('right_shoulder') >= minConf && conf('right_elbow') >= minConf) {
        const vArm = new THREE.Vector3(...pts.right_elbow).sub(new THREE.Vector3(...pts.right_shoulder));
        const vFore = pts.right_wrist && conf('right_wrist') >= minConf
          ? new THREE.Vector3(...pts.right_wrist).sub(new THREE.Vector3(...pts.right_elbow))
          : null;
        solveVirtualArm(bones['UpperArm.R'], bones['LowerArm.R'], vArm, vFore, torsoFwdNormal, 'R');
      }
      if (pts.left_shoulder && pts.left_elbow && conf('left_shoulder') >= minConf && conf('left_elbow') >= minConf) {
        const vArm = new THREE.Vector3(...pts.left_elbow).sub(new THREE.Vector3(...pts.left_shoulder));
        const vFore = pts.left_wrist && conf('left_wrist') >= minConf
          ? new THREE.Vector3(...pts.left_wrist).sub(new THREE.Vector3(...pts.left_elbow))
          : null;
        solveVirtualArm(bones['UpperArm.L'], bones['LowerArm.L'], vArm, vFore, torsoFwdNormal, 'L');
      }

      // Ноги (только при достаточной уверенности распознавания нижней части)
      if (pts.right_hip && pts.right_knee && conf('right_hip') >= minConf && conf('right_knee') >= minConf) {
        const vThigh = new THREE.Vector3(...pts.right_knee).sub(new THREE.Vector3(...pts.right_hip));
        const anklePt = pts.right_ankle && conf('right_ankle') >= minConf ? pts.right_ankle : pts.right_heel;
        const vShin = anklePt && conf('right_ankle') >= minConf
          ? new THREE.Vector3(...anklePt).sub(new THREE.Vector3(...pts.right_knee))
          : null;
        solveVirtualLeg(bones['UpperLeg.R'], bones['LowerLeg.R'], vThigh, vShin, pelvisLateral);
        if (anklePt && pts.right_foot_index && conf('right_foot_index') >= minConf) {
          solveVirtualFoot(bones['Foot.R'], new THREE.Vector3(...pts.right_foot_index).sub(new THREE.Vector3(...anklePt)), pelvisLateral);
        }
      }
      if (pts.left_hip && pts.left_knee && conf('left_hip') >= minConf && conf('left_knee') >= minConf) {
        const vThigh = new THREE.Vector3(...pts.left_knee).sub(new THREE.Vector3(...pts.left_hip));
        const anklePt = pts.left_ankle && conf('left_ankle') >= minConf ? pts.left_ankle : pts.left_heel;
        const vShin = anklePt && conf('left_ankle') >= minConf
          ? new THREE.Vector3(...anklePt).sub(new THREE.Vector3(...pts.left_knee))
          : null;
        solveVirtualLeg(bones['UpperLeg.L'], bones['LowerLeg.L'], vThigh, vShin, pelvisLateral);
        if (anklePt && pts.left_foot_index && conf('left_foot_index') >= minConf) {
          solveVirtualFoot(bones['Foot.L'], new THREE.Vector3(...pts.left_foot_index).sub(new THREE.Vector3(...anklePt)), pelvisLateral);
        }
      }

      // Голова (Metsuke)
      if (frame.head) {
        const h = frame.head;
        const euler = new THREE.Euler(-(h.pitch || 0), h.yaw || 0, h.roll || 0, 'YXZ');
        bones.Head.quaternion.copy(bones.Head.userData.restLocalQ.clone().multiply(new THREE.Quaternion().setFromEuler(euler))).normalize();
        bones.Head.updateMatrixWorld(true);
      }

      // Заземление таза на татами по нижней стопе
      root.updateMatrixWorld(true);
      const footLPos = new THREE.Vector3();
      const footRPos = new THREE.Vector3();
      bones['Foot.L'].getWorldPosition(footLPos);
      bones['Foot.R'].getWorldPosition(footRPos);
      const lowestAnkleY = Math.min(footLPos.y, footRPos.y);
      let hipsY = 0.9;
      if (Number.isFinite(lowestAnkleY) && lowestAnkleY < 2.5 && lowestAnkleY > -2.5) {
        hipsY = Math.max(0.35, Math.min(1.45, 0.9 + (0.08 - lowestAnkleY)));
      }
      hipsPosSamples.push(0, hipsY, 0);
    } else {
      // Фолбэк на precomputed rotations (если landmarks отсутствуют)
      for (const [bName, node] of Object.entries(bones)) {
        const rq = rotFrame[bName];
        if (Array.isArray(rq) && rq.length === 4) {
          node.quaternion.set(rq[0], rq[1], rq[2], rq[3]).normalize();
        }
      }
      const rp = Array.isArray(frame.rootPosition) ? frame.rootPosition : [0, 0.9, 0];
      hipsPosSamples.push(0, Math.max(0.35, Math.min(1.45, Number(rp[1]) || 0.9)), 0);
    }

    // Сохраняем семплы основных костей с коррекцией знака кватерниона (antipodal continuity)
    for (const [bName, node] of Object.entries(bones)) {
      const q = node.quaternion.clone().normalize();
      const arr = boneSamples[bName];
      if (arr.length >= 4) {
        const dot = arr[arr.length - 4] * q.x + arr[arr.length - 3] * q.y + arr[arr.length - 2] * q.z + arr[arr.length - 1] * q.w;
        if (dot < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      }
      arr.push(q.x, q.y, q.z, q.w);
    }

    // Пальцы рук
    for (const side of ['left', 'right']) {
      const sideKey = side === 'left' ? 'L' : 'R';
      const fData = frame.fingers?.[side];
      for (const ftype of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) {
        for (let idx = 1; idx <= 3; idx++) {
          const fn = `${ftype}${idx}.${sideKey}`;
          let q;
          if (fData) {
            q = computeFingerLocalQuat(ftype, idx, sideKey, fData);
          } else if (Array.isArray(rotFrame[fn]) && rotFrame[fn].length === 4) {
            q = new THREE.Quaternion(rotFrame[fn][0], rotFrame[fn][1], rotFrame[fn][2], rotFrame[fn][3]).normalize();
          } else {
            const restArr = FINGER_REST_QUATS[fn] || [0, 0, 0, 1];
            q = new THREE.Quaternion(restArr[0], restArr[1], restArr[2], restArr[3]).normalize();
          }
          const arr = boneSamples[fn];
          if (arr.length >= 4) {
            const dot = arr[arr.length - 4] * q.x + arr[arr.length - 3] * q.y + arr[arr.length - 2] * q.z + arr[arr.length - 1] * q.w;
            if (dot < 0) q.set(-q.x, -q.y, -q.z, -q.w);
          }
          arr.push(q.x, q.y, q.z, q.w);
        }
      }
    }
  };

  for (let i = 0; i < frameCount; i++) {
    processIndex(i);
  }
  if (duplicatedSingle) {
    processIndex(0);
  }

  const tracks = [
    new THREE.VectorKeyframeTrack('Hips.position', times, hipsPosSamples),
  ];
  for (const [bName, values] of Object.entries(boneSamples)) {
    if (values.length === times.length * 4) {
      tracks.push(new THREE.QuaternionKeyframeTrack(`${bName}.quaternion`, times, values));
    }
  }

  const duration = Math.max(0.4, times[times.length - 1] || Number(meta.duration) || 1.0);
  return new THREE.AnimationClip(clipName || meta.project_name || 'mocap_custom', duration, tracks);
}

/**
 * Загружает MoCap JSON-файл с сервера по имени файла или URL и конвертирует в THREE.AnimationClip.
 */
export async function fetchAndConvertMocapClip(filenameOrUrl, clipName = null) {
  const clean = String(filenameOrUrl || '').replace(/^mocap:/, '').trim();
  if (!clean) throw new Error('Не указано имя файла анимации');

  const urls = clean.startsWith('http') || clean.startsWith('/')
    ? [clean]
    : [
        `/api/record/download/${encodeURIComponent(clean)}`,
        `/anims/${encodeURIComponent(clean)}`,
        `/uploads/recordings/${encodeURIComponent(clean)}`,
      ];

  let lastErr = null;
  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const jsonData = await res.json();
      const clip = convertMocapJsonToAnimationClip(jsonData, clipName || `mocap:${clean}`);
      return { clip, jsonData, url };
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr || new Error(`Не удалось загрузить файл анимации: ${clean}`);
}

/**
 * Экспортирует THREE.AnimationClip в JSON-формат Three.js (совместимый с /anims/*.json).
 */
export function exportClipToThreeJson(clip) {
  if (!clip) return null;
  return THREE.AnimationClip.toJSON(clip);
}

/**
 * Локальный каталог загруженных с ПК пользовательских MoCap JSON-анимаций.
 */
export function loadImportedMocapClips() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CUSTOM_MOCAP_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveImportedMocapClip(entry) {
  if (!entry || !entry.id) return false;
  try {
    const existing = loadImportedMocapClips();
    const updated = [entry, ...existing.filter((x) => x.id !== entry.id)].slice(0, 12);
    localStorage.setItem(CUSTOM_MOCAP_STORAGE_KEY, JSON.stringify(updated));
    return true;
  } catch {
    return false;
  }
}

export function deleteImportedMocapClip(id) {
  try {
    const existing = loadImportedMocapClips();
    localStorage.setItem(CUSTOM_MOCAP_STORAGE_KEY, JSON.stringify(existing.filter((x) => x.id !== id)));
    return true;
  } catch {
    return false;
  }
}

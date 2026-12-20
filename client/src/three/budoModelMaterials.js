import * as THREE from 'three';

/**
 * Единая система PBR-материалов, процедурных микротекстур и скульптурного пояса Оби
 * в стиле «Modern Dark Budo Minimalism» для всех 3D-аватаров
 * (Hero Motion Stage, Kata Solo, Bunkai Duet/Trio, MoCap Studio).
 *
 * Визуальный канон Figma:
 * - Solo / MoCap / Hero: тёплое некрашеное хлопковое кимоно (#EDE5D5), чёрный пояс с узлом (#141210),
 *   чистая матовая скульптурная кожа (#DFAF8E) с тёмными волосами (#181614) без грубых 2D-глаз.
 * - Bunkai Tori (Атакующий): глубокое угольное кимоно Суми (#252321) и матовая обсидиановая кожа (#353230).
 * - Bunkai Uke 1 (Защищающийся): тёплое слоновое кимоно (#EDE5D5) и матовая обсидиановая кожа (#353230).
 * - Bunkai Uke 2 (Фланговый): глубокое бордово-умбровое кимоно Ханко (#56231F) и обсидиановая кожа (#353230).
 */

export const BUDO_AVATAR_PALETTES = {
  solo: {
    giColor: '#ecefee',
    giSheen: '#f6faf8',
    beltColor: '#121614',
    skinColor: '#2d3531',
    mannequinColor: '#2d3531',
    hairColor: '#121614',
    skinShade: '#1c221f',
  },
  mocap: {
    giColor: '#ecefee',
    giSheen: '#f6faf8',
    beltColor: '#121614',
    skinColor: '#2d3531',
    mannequinColor: '#2d3531',
    hairColor: '#121614',
    skinShade: '#1c221f',
  },
  tori: {
    giColor: '#181e1b',
    giSheen: '#364d42',
    beltColor: '#0c0f0e',
    skinColor: '#262d2a',
    mannequinColor: '#262d2a',
    hairColor: '#121614',
    skinShade: '#161b18',
  },
  uke: {
    giColor: '#ecefee',
    giSheen: '#f6faf8',
    beltColor: '#121614',
    skinColor: '#323b37',
    mannequinColor: '#323b37',
    hairColor: '#121614',
    skinShade: '#1c221f',
  },
  uke1: {
    giColor: '#ecefee',
    giSheen: '#f6faf8',
    beltColor: '#121614',
    skinColor: '#323b37',
    mannequinColor: '#323b37',
    hairColor: '#121614',
    skinShade: '#1c221f',
  },
  uke2: {
    giColor: '#144535',
    giSheen: '#10b981',
    beltColor: '#121614',
    skinColor: '#2b332f',
    mannequinColor: '#2b332f',
    hairColor: '#121614',
    skinShade: '#181f1c',
  },
};

const skinTextureCache = new Map();
let cachedFabricBumpTex = null;
let cachedBeltBumpTex = null;

/**
 * Процедурная микротекстура плетения плотного хлопкового каратэги (сашико/канвас).
 */
export function getBudoGiBumpTexture() {
  if (cachedFabricBumpTex) return cachedFabricBumpTex;
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Мелкое переплетение хлопковых нитей + диагональная саржа
  for (let y = 0; y < size; y += 4) {
    ctx.fillStyle = (y / 4) % 2 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(0, y, size, 2);
  }
  for (let x = 0; x < size; x += 4) {
    ctx.fillStyle = (x / 4) % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, 0, 2, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.needsUpdate = true;
  cachedFabricBumpTex = tex;
  return tex;
}

/**
 * Процедурная продольная прострочка пояса Куро-Оби.
 */
export function getBudoBeltBumpTexture() {
  if (cachedBeltBumpTex) return cachedBeltBumpTex;
  if (typeof document === 'undefined') return null;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let y = 12; y < size; y += 16) {
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(0, y, size, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.needsUpdate = true;
  cachedBeltBumpTex = tex;
  return tex;
}

/**
 * Генерирует чистую скульптурную CanvasTexture под UV-разметку Karateka_Mesh_Data.003:
 * - Лицо расположено в центре верхней полосы: u ∈ [0.42, 0.58], v ∈ [0.14, 0.34]
 * - Волосы/затылок покрывают верхнюю полосу вне овала лица
 * - Нижняя область (v > 0.38) — шея, торс, руки и стопы
 */
export function getBudoSkinTexture(modeKey = 'solo') {
  const pal = BUDO_AVATAR_PALETTES[modeKey] || BUDO_AVATAR_PALETTES.solo;
  const cacheKey = `${pal.skinColor}_${pal.hairColor}_${pal.skinShade}`;
  if (skinTextureCache.has(cacheKey)) {
    return skinTextureCache.get(cacheKey);
  }

  if (typeof document === 'undefined') {
    return null;
  }

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Базовый тон тела и лица
  ctx.fillStyle = pal.skinColor;
  ctx.fillRect(0, 0, size, size);

  // Мягкое объёмное затенение для нижней части (стопы/ладони/торс)
  const bodyGrad = ctx.createLinearGradient(0, size * 0.45, 0, size);
  bodyGrad.addColorStop(0, pal.skinColor);
  bodyGrad.addColorStop(1, pal.skinShade);
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(0, size * 0.45, size, size * 0.55);

  // Зона волос (верхняя и боковые области головы, v < 0.35 вне овала лица)
  ctx.fillStyle = pal.hairColor;
  ctx.fillRect(0, 0, size, size * 0.35);

  // Трапеция шеи и плеч (плавный переход от лица к телу)
  ctx.fillStyle = pal.skinShade;
  ctx.beginPath();
  ctx.moveTo(size * 0.25, size * 0.35);
  ctx.lineTo(size * 0.36, size * 0.24);
  ctx.lineTo(size * 0.64, size * 0.24);
  ctx.lineTo(size * 0.75, size * 0.35);
  ctx.closePath();
  ctx.fill();

  // Овал лица и ушей с мягким краем линии роста волос (скульптурный матовый финиш)
  const faceGrad = ctx.createRadialGradient(
    size * 0.5, size * 0.225, size * 0.03,
    size * 0.5, size * 0.23, size * 0.145
  );
  faceGrad.addColorStop(0, pal.skinColor);
  faceGrad.addColorStop(0.76, pal.skinColor);
  faceGrad.addColorStop(1, pal.skinShade);
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.ellipse(size * 0.5, size * 0.245, size * 0.115, size * 0.125, 0, 0, Math.PI * 2);
  ctx.fill();

  // Чистая линия волос на лбу
  ctx.fillStyle = pal.hairColor;
  ctx.beginPath();
  ctx.ellipse(size * 0.5, size * 0.085, size * 0.13, size * 0.065, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false; // GLTF UV convention
  tex.needsUpdate = true;

  skinTextureCache.set(cacheKey, tex);
  return tex;
}

/**
 * Прикрепляет объёмный скульптурный узел пояса Оби и два свисающих конца к кости таза/поясницы,
 * чтобы модель выглядела как в референсе Figma (bunkai_combat.jpg / kata_gedan.jpg).
 */
export function attachSculptedObiKnot(rootClone, { beltColor = '#141210', xrayMode = false } = {}) {
  if (!rootClone || rootClone.getObjectByName('Budo_Obi_Knot_Group')) return;

  // Ищем кость таза / поясницы, чтобы узел двигался вместе с корпусом
  let anchorBone = null;
  rootClone.traverse((obj) => {
    if (anchorBone) return;
    if (obj.isBone && /^(mixamorig)?hips$/i.test(obj.name)) {
      anchorBone = obj;
    }
  });
  if (!anchorBone) {
    rootClone.traverse((obj) => {
      if (anchorBone) return;
      if (obj.isBone && /spine/i.test(obj.name)) {
        anchorBone = obj;
      }
    });
  }
  if (!anchorBone) return;

  // Вычисляем габариты исходной ленты пояса, чтобы точно посадить узел спереди
  const beltMesh = rootClone.getObjectByName('Karateka_Belt_Obi_Mesh.012');
  let knotY = 0.03;
  let knotZ = 0.145;
  if (beltMesh) {
    const box = new THREE.Box3().setFromObject(beltMesh);
    const center = new THREE.Vector3();
    box.getCenter(center);
    anchorBone.worldToLocal(center);
    knotY = center.y;
    knotZ = Math.max(0.11, (box.max.z - box.min.z) * 0.48);
  }

  const beltBump = getBudoBeltBumpTexture();
  const obiMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(beltColor),
    roughness: 0.72,
    metalness: 0.04,
    sheen: 0.35,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color('#2b2723'),
    bumpMap: beltBump || null,
    bumpScale: 0.002,
    transparent: xrayMode,
    opacity: xrayMode ? 0.75 : 1,
  });

  const knotGroup = new THREE.Group();
  knotGroup.name = 'Budo_Obi_Knot_Group';
  knotGroup.position.set(0, knotY, knotZ);

  // Центральный объёмный узел
  const knotGeo = new THREE.BoxGeometry(0.052, 0.048, 0.036);
  const knotMesh = new THREE.Mesh(knotGeo, obiMat);
  knotMesh.castShadow = !xrayMode;
  knotMesh.receiveShadow = true;
  knotGroup.add(knotMesh);

  // Левый свисающий конец пояса
  const tailGeo = new THREE.BoxGeometry(0.038, 0.25, 0.012);
  const leftTail = new THREE.Mesh(tailGeo, obiMat);
  leftTail.position.set(-0.028, -0.13, 0.016);
  leftTail.rotation.set(-0.16, 0.08, -0.14);
  leftTail.castShadow = !xrayMode;
  leftTail.receiveShadow = true;
  knotGroup.add(leftTail);

  // Правый свисающий конец пояса
  const rightTail = new THREE.Mesh(tailGeo, obiMat);
  rightTail.position.set(0.026, -0.14, 0.014);
  rightTail.rotation.set(-0.12, -0.06, 0.12);
  rightTail.castShadow = !xrayMode;
  rightTail.receiveShadow = true;
  knotGroup.add(rightTail);

  anchorBone.add(knotGroup);
}

/**
 * Применяет материалы Budo Minimalism (MeshPhysicalMaterial со смягчённой тканью и матовой скульптурной кожей)
 * к клонированной 3D-модели каратиста.
 * @param {THREE.Object3D} rootClone - результат SkeletonUtils.clone(scene)
 * @param {object} opts - { styleKey: 'solo'|'mocap'|'tori'|'uke'|'uke1'|'uke2', xrayMode?: boolean, attachBeltKnot?: boolean }
 */
export function applyBudoMaterialsToAvatar(
  rootClone,
  { styleKey = 'solo', xrayMode = false, attachBeltKnot = false } = {}
) {
  const pal = BUDO_AVATAR_PALETTES[styleKey] || BUDO_AVATAR_PALETTES.solo;
  const giBump = getBudoGiBumpTexture();
  const beltBump = getBudoBeltBumpTexture();
  const hasNativeSculptedBelt = Boolean(rootClone.getObjectByName('Karate_Belt_Mesh.007'));

  rootClone.traverse((child) => {
    if (!child.isMesh) return;
    child.frustumCulled = false;
    child.castShadow = !xrayMode;
    child.receiveShadow = true;

    const hasUV = Boolean(child.geometry?.attributes?.uv);

    // Сохраняем гладкие нормали из Blender; пересчитываем только если их нет
    if (child.geometry && !child.geometry.attributes?.normal && !child.geometry.userData?.budoNormalsSmoothed) {
      const geo = child.geometry.clone();
      geo.computeVertexNormals();
      geo.userData.budoNormalsSmoothed = true;
      child.geometry = geo;
    }

    if (!child.material) return;
    const matName = child.material.name || '';
    const meshName = child.name || '';

    if (
      matName.includes('Mannequin') ||
      meshName.includes('Mannequin') ||
      matName.includes('Skin') ||
      meshName.includes('Karateka_Mesh') ||
      meshName.includes('Body') ||
      meshName.includes('Head') ||
      meshName.includes('Face')
    ) {
      const isMannequin = matName.includes('Mannequin') || meshName.includes('Mannequin') || !hasUV;
      const skinTex = !isMannequin && hasUV ? getBudoSkinTexture(styleKey) : null;
      const baseColor = isMannequin
        ? (pal.mannequinColor || '#363330')
        : (skinTex ? 0xffffff : pal.skinColor);
      const skinMat = new THREE.MeshPhysicalMaterial({
        map: skinTex || null,
        color: new THREE.Color(baseColor),
        roughness: isMannequin ? 0.56 : 0.84,
        metalness: isMannequin ? 0.14 : 0.0,
        specularIntensity: isMannequin ? 0.32 : 0.12,
        clearcoat: isMannequin ? 0.18 : 0.0,
        clearcoatRoughness: 0.38,
        sheen: isMannequin ? 0.08 : 0.06,
        sheenRoughness: 0.78,
        sheenColor: new THREE.Color(isMannequin ? '#4f9c7f' : '#3a4640'),
        side: THREE.FrontSide,
        shadowSide: THREE.FrontSide,
        transparent: xrayMode,
        opacity: xrayMode ? 0.55 : 1,
      });
      child.material = skinMat;
    } else if (matName.includes('Belt') || meshName.includes('Belt') || meshName.includes('Obi')) {
      const beltMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(pal.beltColor),
        roughness: 0.88,
        metalness: 0.0,
        specularIntensity: 0.1,
        sheen: 0.08,
        sheenRoughness: 0.9,
        sheenColor: new THREE.Color('#1c2622'),
        bumpMap: hasUV ? (beltBump || null) : null,
        bumpScale: 0.002,
        side: THREE.DoubleSide,
        shadowSide: THREE.FrontSide,
        transparent: xrayMode,
        opacity: xrayMode ? 0.75 : 1,
      });
      child.material = beltMat;
    } else {
      // Каратэги (Куртка и брюки): плотный матовый хлопок без пластикового блеска
      const giMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(pal.giColor),
        roughness: 0.94,
        metalness: 0.0,
        specularIntensity: 0.08,
        sheen: 0.14,
        sheenRoughness: 0.92,
        sheenColor: new THREE.Color(pal.giSheen || '#f2f5f3'),
        bumpMap: hasUV ? (giBump || null) : null,
        bumpScale: 0.003,
        side: THREE.DoubleSide,
        shadowSide: THREE.FrontSide,
        transparent: xrayMode,
        opacity: xrayMode ? 0.42 : 1,
      });
      child.material = giMat;
    }
  });

  if (attachBeltKnot && !hasNativeSculptedBelt) {
    attachSculptedObiKnot(rootClone, { beltColor: pal.beltColor, xrayMode });
  }
}

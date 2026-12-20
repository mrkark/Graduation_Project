import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';

let cachedStudioTatamiTex = null;
let cachedHallTatamiTex = null;
let cachedHinokiTex = null;

/**
 * Процедурная текстура тёмного 1×1 м татами в стиле Budo Studio (bunkai_combat.jpg / uploaded screenshot).
 */
function getStudioTatamiTexture() {
  if (cachedStudioTatamiTex) return cachedStudioTatamiTex;
  if (typeof document === 'undefined') return null;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Умеренно тёплый графитовый оттенок Суми-татами (хорошо читается тёмное и светлое доги)
  ctx.fillStyle = '#26231f';
  ctx.fillRect(0, 0, size, size);

  // Мелкое продольное плетение татами (игуса)
  for (let y = 0; y < size; y += 3) {
    ctx.fillStyle = (y / 3) % 2 === 0 ? 'rgba(255,245,225,0.038)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y, size, 1.5);
  }

  // Тонкий шов мата 1×1 м
  ctx.strokeStyle = '#0b1017';
  ctx.lineWidth = 5;
  ctx.strokeRect(2.5, 2.5, size - 5, size - 5);

  ctx.strokeStyle = 'rgba(156, 177, 201, 0.12)';
  ctx.lineWidth = 1;
  ctx.strokeRect(6, 6, size - 12, size - 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cachedStudioTatamiTex = tex;
  return tex;
}

/**
 * Процедурная текстура татами традиционного зала (тёплый тёмно-оливковый/графитовый игуса).
 */
function getHallTatamiTexture() {
  if (cachedHallTatamiTex) return cachedHallTatamiTex;
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#4c4534';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 3) {
    ctx.fillStyle = (y / 3) % 2 === 0 ? 'rgba(248, 232, 195, 0.065)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y, size, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  tex.needsUpdate = true;
  cachedHallTatamiTex = tex;
  return tex;
}

/**
 * Тёмный полированный кипарис Хиноки (dojo_hall.jpg).
 */
function getDarkHinokiTexture() {
  if (cachedHinokiTex) return cachedHinokiTex;
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#6e4e32';
  ctx.fillRect(0, 0, size, size);
  for (let x = 0; x < size; x += 32) {
    ctx.fillStyle = x % 64 === 0 ? 'rgba(255, 224, 178, 0.075)' : 'rgba(0,0,0,0.10)';
    ctx.fillRect(x, 0, 30, size);
    ctx.fillStyle = '#3d2a19';
    ctx.fillRect(x + 30, 0, 2, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.needsUpdate = true;
  cachedHinokiTex = tex;
  return tex;
}

/**
 * Budo Minimalism 3D Додзё (dojo_hall.jpg & bunkai_combat.jpg референсы из Figma).
 *
 * Режимы (`variant`):
 * - `'studio'` (по умолчанию для Бункая / Мокапа):
 *   Глубокий тёмный татами-настил 14×14 м без отвлекающих стен, мягкий прожектор над бойцами,
 *   опциональная метрическая сетка 1×1 м (`showGrid`) и плавное растворение в сумрак Суми (`#0b1017`).
 * - `'hall'` (традиционный зал Додзё с архитектурой):
 *   Модель dojo.glb в тёмной палитре Хиноки + тёплое янтарное свечение экранов Сёдзи (#FFE2B0),
 *   тёмный сиккуй без белых пятен и полосатых теней, ниша Камидза и фонари Андон.
 */
export default function TraditionalDojo({
  variant = 'hall',
  showGrid = false,
  ...props
}) {
  const { scene } = useGLTF('/models/dojo.glb');

  const studioTatamiTex = useMemo(() => getStudioTatamiTexture(), []);
  const hallTatamiTex = useMemo(() => getHallTatamiTexture(), []);
  const darkHinokiTex = useMemo(() => getDarkHinokiTexture(), []);

  // Клонируем и настраиваем материалы dojo.glb строго под палитру Figma (тёплый сёдзи + тёмное дерево)
  const clonedHallScene = useMemo(() => {
    if (variant === 'studio') return null;

    const clone = scene.clone(true);
    clone.traverse((child) => {
      const lowerName = (child.name || '').toLowerCase();
      if (
        lowerName.includes('karateka') ||
        lowerName.includes('armature') ||
        lowerName.includes('spine') ||
        lowerName.includes('neck') ||
        lowerName.includes('head') ||
        lowerName.includes('embusen') ||
        lowerName.includes('circle')
      ) {
        child.visible = false;
        return;
      }

      if (child.isLight) {
        child.visible = false;
        return;
      }

      if (child.isMesh) {
        // Исключаем резкие полосатые тени от потолочных балок на татами
        if (
          lowerName.includes('ceiling') ||
          lowerName.includes('beam') ||
          lowerName.includes('track') ||
          lowerName.includes('wall') ||
          lowerName.includes('pillar') ||
          lowerName.includes('floor') ||
          lowerName.includes('tatami') ||
          lowerName.includes('shoji')
        ) {
          child.castShadow = false;
        } else {
          child.castShadow = true;
        }
        child.receiveShadow = true;

        if (child.material) {
          const matName = (child.material.name || '').toLowerCase();
          let mat = child.material.clone();
          mat.side = THREE.FrontSide;

          // Тёплый янтарный свет сёдзи и фонарей Андон
          if (lowerName.includes('lantern_washi') || lowerName.includes('andon_light')) {
            mat = new THREE.MeshStandardMaterial({
              color: new THREE.Color('#fff1d2'),
              emissive: new THREE.Color('#f5b85c'),
              emissiveIntensity: 1.55,
              roughness: 0.85,
            });
          } else if (matName.includes('shojipaper') || lowerName.includes('shoji')) {
            mat = new THREE.MeshStandardMaterial({
              color: new THREE.Color('#fff0d4'),
              emissive: new THREE.Color('#e6b267'),
              emissiveIntensity: 0.92,
              roughness: 0.9,
            });
          } else if (matName.includes('shikkui') || lowerName.includes('wall')) {
            // Тёплый светло-песочный оттенок традиционной штукатурки сиккуй
            mat = new THREE.MeshStandardMaterial({
              color: new THREE.Color('#8c7a64'),
              roughness: 0.92,
              metalness: 0.02,
            });
          } else if (matName.includes('tatamiborder') || lowerName.includes('tatami_border')) {
            mat = new THREE.MeshStandardMaterial({
              color: new THREE.Color('#201b16'),
              roughness: 0.86,
            });
          } else if (matName.includes('tatami')) {
            mat = new THREE.MeshStandardMaterial({
              map: hallTatamiTex || null,
              color: new THREE.Color('#ffffff'),
              roughness: 0.85,
              metalness: 0.03,
            });
          } else if (matName.includes('dojowood') || lowerName.includes('floor_hinoki') || lowerName.includes('hinoki')) {
            mat = new THREE.MeshStandardMaterial({
              map: darkHinokiTex || null,
              color: new THREE.Color('#ffffff'),
              roughness: 0.42,
              metalness: 0.08,
            });
          } else if (matName.includes('darkwood') || lowerName.includes('beam') || lowerName.includes('pillar') || lowerName.includes('ceiling_')) {
            mat = new THREE.MeshStandardMaterial({
              color: new THREE.Color('#4a3728'),
              roughness: 0.65,
              metalness: 0.05,
            });
          }

          // Защита от Z-fighting полов
          if (lowerName.includes('floor_hinoki') || lowerName.includes('hinoki')) {
            child.renderOrder = 0;
            mat.polygonOffset = true;
            mat.polygonOffsetFactor = 3;
            mat.polygonOffsetUnits = 3;
          } else if (lowerName.includes('tatami_base') || lowerName.includes('tatami')) {
            child.renderOrder = 1;
            mat.polygonOffset = true;
            mat.polygonOffsetFactor = 1;
            mat.polygonOffsetUnits = 1;
          } else if (lowerName.includes('tatami_border')) {
            child.renderOrder = 2;
            mat.polygonOffset = true;
            mat.polygonOffsetFactor = -1;
            mat.polygonOffsetUnits = -1;
          }

          child.material = mat;
        }
      }
    });
    return clone;
  }, [scene, variant, hallTatamiTex, darkHinokiTex]);

  if (variant === 'studio') {
    return (
      <group {...props}>
        {/* Мягкий атмосферный переход дальнего края татами в фон */}
        <fog attach="fog" args={['#0b1017', 10, 26]} />

        {/* Главный татами-настил 28×28м */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <planeGeometry args={[28, 28]} />
          <meshStandardMaterial
            map={studioTatamiTex || null}
            color="#ffffff"
            roughness={0.82}
            metalness={0.08}
          />
        </mesh>

        {/* Мягкий центральный ореол подсветки татами под бойцами */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
          <circleGeometry args={[3.6, 64]} />
          <meshBasicMaterial color="#c8d6e6" transparent opacity={0.06} depthWrite={false} />
        </mesh>

        {/* Опциональная метрическая сетка 1×1 м (тумблер «Сетка 1×1м» в студии) */}
        {showGrid && (
          <gridHelper
            args={[14, 14, '#40546f', '#3a3126']}
            position={[0, 0.003, 0]}
          />
        )}

        {/* Скульптурное трёхточечное освещение студии Будо */}
        <hemisphereLight skyColor="#fff6e8" groundColor="#2e2720" intensity={0.95} />
        <spotLight
          position={[0, 6.5, 1.5]}
          angle={0.78}
          penumbra={0.85}
          intensity={48}
          distance={22}
          decay={1.3}
          color="#f6f9fc"
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0004}
        />
        <directionalLight position={[-4.5, 3.8, -3.5]} intensity={1.25} color="#f5dc9e" />
        <directionalLight position={[4.5, 3.2, 3.0]} intensity={0.95} color="#ffe8c8" />
      </group>
    );
  }

  return (
    <group {...props}>
      <fog attach="fog" args={['#2b2219', 16, 38]} />
      <primitive object={clonedHallScene} />

      {showGrid && (
        <gridHelper
          args={[10, 10, '#c8d6e6', '#4a3d2e']}
          position={[0, 0.012, 0]}
        />
      )}

      {/* Яркое, но тёплое и естественное освещение зала Додзё (Three.js physical light units) */}
      <hemisphereLight skyColor="#fff6e5" groundColor="#5c4734" intensity={1.35} />
      <pointLight position={[0, 4.4, 0.8]} intensity={36} distance={24} decay={1.2} color="#fff3dc" />
      <pointLight position={[0, 3.8, -5.8]} intensity={24} distance={16} decay={1.2} color="#ffe3b8" />
      <pointLight position={[-4.8, 3.3, 0]} intensity={18} distance={16} decay={1.2} color="#ffdaa8" />
      <pointLight position={[4.8, 3.3, 0]} intensity={18} distance={16} decay={1.2} color="#ffdaa8" />
      <pointLight position={[0, 3.5, 5.2]} intensity={18} distance={16} decay={1.2} color="#ffe8c8" />
    </group>
  );
}

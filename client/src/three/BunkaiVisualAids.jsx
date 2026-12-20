import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Html } from '@react-three/drei';

/**
 * Вспомогательный 3D-компонент стрелки направления
 */
function DirectionArrow3D({ position, yaw, color = '#c8d6e6', length = 0.75, radius = 0.018, headLength = 0.14, headRadius = 0.048 }) {
  const rotation = useMemo(() => [0, yaw, 0], [yaw]);
  const shaftLength = length - headLength;

  return (
    <group position={position} rotation={rotation}>
      {/* Стержень стрелки */}
      <mesh position={[0, 0, shaftLength / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[radius, radius, shaftLength, 12]} />
        <meshStandardMaterial color={color} roughness={0.3} metalness={0.7} emissive={color} emissiveIntensity={0.35} />
      </mesh>
      {/* Наконечник стрелки */}
      <mesh position={[0, 0, shaftLength + headLength / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[headRadius, headLength, 12]} />
        <meshStandardMaterial color={color} roughness={0.2} metalness={0.8} emissive={color} emissiveIntensity={0.5} />
      </mesh>
    </group>
  );
}

/**
 * Вспомогательный 3D-компонент линии взгляда и соосности
 */
function LineOfSight3D({ posTori, posUke, isEvaded }) {
  const linePoints = useMemo(() => {
    return [
      new THREE.Vector3(posUke[0], 1.05, posUke[2]),
      new THREE.Vector3(posTori[0], 1.05, posTori[2]),
    ];
  }, [posTori, posUke]);

  const lineGeo = useMemo(() => {
    return new THREE.BufferGeometry().setFromPoints(linePoints);
  }, [linePoints]);

  if (!isEvaded) return null;

  return (
    <group>
      <line geometry={lineGeo}>
        <lineBasicMaterial color="#10b981" linewidth={2} transparent opacity={0.65} />
      </line>
    </group>
  );
}

/**
 * 3D-компонент системы координат Бункай (Bunkai 3D Coordinate System)
 * Отображение канонических осей: X (красная), Y (зеленая), Z (синяя)
 * и вектор для поворотов: круговая дуга вращения (+Yaw) и направляющие векторы поворота
 */
function BunkaiCoordinateSystem3D({
  yawTori = 0,
  yawUke = Math.PI,
  startYawTori = 0,
  endYawTori = 0,
  startYawUke = Math.PI,
  endYawUke = Math.PI,
}) {
  return (
    <group name="bunkai-coordinate-system">
      {/* 1. Центр (Origin 0,0,0) */}
      <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.055, 0.085, 32]} />
        <meshBasicMaterial color="#c8d6e6" transparent opacity={0.75} side={THREE.DoubleSide} />
      </mesh>

      {/* 2. Ось X (Ханко — Латеральная ось / Боковое смещение) */}
      <group>
        <mesh position={[0, 0.006, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.006, 0.006, 3.8, 12]} />
          <meshStandardMaterial color="#c93b32" roughness={0.3} metalness={0.7} emissive="#c93b32" emissiveIntensity={0.35} />
        </mesh>
        <mesh position={[1.95, 0.006, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <coneGeometry args={[0.03, 0.11, 12]} />
          <meshStandardMaterial color="#c93b32" roughness={0.2} metalness={0.8} emissive="#c93b32" emissiveIntensity={0.55} />
        </mesh>
        <mesh position={[-1.95, 0.006, 0]} rotation={[0, 0, Math.PI / 2]}>
          <coneGeometry args={[0.03, 0.11, 12]} />
          <meshStandardMaterial color="#c93b32" roughness={0.2} metalness={0.8} emissive="#c93b32" emissiveIntensity={0.55} />
        </mesh>
        <Html position={[2.08, 0.04, 0]} center distanceFactor={10} zIndexRange={[10, 0]}>
          <span
            style={{
              background: 'rgba(11, 16, 23, 0.92)',
              color: '#ff9e96',
              border: '1px solid #c93b32',
              padding: '1px 5px',
              borderRadius: 4,
              fontSize: '9px',
              fontWeight: 700,
              fontFamily: 'var(--font-mono, monospace)',
              pointerEvents: 'none',
              userSelect: 'none',
            }}
          >
            +X
          </span>
        </Html>
      </group>

      {/* 3. Ось Y (Нефрит — Вертикальная ось / Высота) */}
      <group>
        <mesh position={[0, 0.85, 0]}>
          <cylinderGeometry args={[0.006, 0.006, 1.7, 12]} />
          <meshStandardMaterial color="#5da89a" roughness={0.3} metalness={0.7} emissive="#5da89a" emissiveIntensity={0.35} />
        </mesh>
        <mesh position={[0, 1.75, 0]}>
          <coneGeometry args={[0.03, 0.11, 12]} />
          <meshStandardMaterial color="#5da89a" roughness={0.2} metalness={0.8} emissive="#5da89a" emissiveIntensity={0.55} />
        </mesh>
        <Html position={[0, 1.86, 0]} center distanceFactor={10} zIndexRange={[10, 0]}>
          <span
            style={{
              background: 'rgba(11, 16, 23, 0.92)',
              color: '#86efac',
              border: '1px solid #5da89a',
              padding: '1px 5px',
              borderRadius: 4,
              fontSize: '9px',
              fontWeight: 700,
              fontFamily: 'var(--font-mono, monospace)',
              pointerEvents: 'none',
              userSelect: 'none',
            }}
          >
            +Y
          </span>
        </Html>
      </group>

      {/* 4. Ось Z (Кинцуги Gold — Продольная ось / Директриса атаки) */}
      <group>
        <mesh position={[0, 0.006, 0.4]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.006, 0.006, 4.2, 12]} />
          <meshStandardMaterial color="#c8d6e6" roughness={0.3} metalness={0.7} emissive="#c8d6e6" emissiveIntensity={0.35} />
        </mesh>
        <mesh position={[0, 0.006, 2.55]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.03, 0.11, 12]} />
          <meshStandardMaterial color="#c8d6e6" roughness={0.2} metalness={0.8} emissive="#c8d6e6" emissiveIntensity={0.55} />
        </mesh>
        <mesh position={[0, 0.006, -1.75]} rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.03, 0.11, 12]} />
          <meshStandardMaterial color="#c8d6e6" roughness={0.2} metalness={0.8} emissive="#c8d6e6" emissiveIntensity={0.55} />
        </mesh>
        <Html position={[0, 0.04, 2.68]} center distanceFactor={10} zIndexRange={[10, 0]}>
          <span
            style={{
              background: 'rgba(11, 16, 23, 0.92)',
              color: '#eef4fa',
              border: '1px solid #c8d6e6',
              padding: '1px 5px',
              borderRadius: 4,
              fontSize: '9px',
              fontWeight: 700,
              fontFamily: 'var(--font-mono, monospace)',
              pointerEvents: 'none',
              userSelect: 'none',
            }}
          >
            +Z
          </span>
        </Html>
      </group>

      {/* 5. Вектор поворота вокруг вертикальной оси Y (Yaw Rotation Arc) */}
      <group position={[0, 0.007, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.55, 0.006, 8, 36, Math.PI * 0.75]} />
          <meshStandardMaterial color="#eef4fa" roughness={0.3} metalness={0.7} emissive="#c8d6e6" emissiveIntensity={0.6} />
        </mesh>
        <mesh
          position={[Math.cos(Math.PI * 0.75) * 0.55, 0, -Math.sin(Math.PI * 0.75) * 0.55]}
          rotation={[0, Math.PI * 0.75, 0]}
        >
          <coneGeometry args={[0.024, 0.075, 12]} />
          <meshStandardMaterial color="#eef4fa" roughness={0.2} metalness={0.8} emissive="#c8d6e6" emissiveIntensity={0.75} />
        </mesh>
        <Html position={[0.42, 0.04, -0.22]} center distanceFactor={10} zIndexRange={[10, 0]}>
          <span
            style={{
              background: 'rgba(11, 16, 23, 0.92)',
              color: '#eef4fa',
              border: '1px solid #c8d6e6',
              padding: '2px 6px',
              borderRadius: 4,
              fontSize: '9px',
              fontWeight: 700,
              fontFamily: 'var(--font-mono, monospace)',
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
              userSelect: 'none',
            }}
          >
            ⟲ Вектор (+Yaw)
          </span>
        </Html>
      </group>

      {/* 6. Направляющий вектор ориентации Тори (Золотой) */}
      <group rotation={[0, yawTori, 0]}>
        <mesh position={[0, 0.008, 0.35]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.006, 0.006, 0.58, 12]} />
          <meshStandardMaterial color="#c8d6e6" roughness={0.3} metalness={0.7} emissive="#c8d6e6" emissiveIntensity={0.5} />
        </mesh>
        <mesh position={[0, 0.008, 0.68]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.024, 0.085, 12]} />
          <meshStandardMaterial color="#eef4fa" roughness={0.2} metalness={0.8} emissive="#c8d6e6" emissiveIntensity={0.65} />
        </mesh>
        <Html position={[0, 0.04, 0.74]} center distanceFactor={10} zIndexRange={[10, 0]}>
          <span
            style={{
              background: 'rgba(11, 16, 23, 0.92)',
              color: '#eef4fa',
              border: '1px solid #c8d6e6',
              padding: '1px 5px',
              borderRadius: 4,
              fontSize: '9px',
              fontWeight: 700,
              fontFamily: 'var(--font-mono, monospace)',
              pointerEvents: 'none',
              userSelect: 'none',
            }}
          >
            Тори {Math.round((yawTori * 180) / Math.PI)}°
          </span>
        </Html>
      </group>

      {/* 7. Направляющий вектор ориентации Укэ (Ханко) */}
      <group rotation={[0, yawUke, 0]}>
        <mesh position={[0, 0.008, 0.35]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.006, 0.006, 0.58, 12]} />
          <meshStandardMaterial color="#c93b32" roughness={0.3} metalness={0.7} emissive="#c93b32" emissiveIntensity={0.5} />
        </mesh>
        <mesh position={[0, 0.008, 0.68]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.024, 0.085, 12]} />
          <meshStandardMaterial color="#f29a94" roughness={0.2} metalness={0.8} emissive="#c93b32" emissiveIntensity={0.65} />
        </mesh>
        <Html position={[0, 0.04, 0.74]} center distanceFactor={10} zIndexRange={[10, 0]}>
          <span
            style={{
              background: 'rgba(11, 16, 23, 0.92)',
              color: '#ff9e96',
              border: '1px solid #c93b32',
              padding: '1px 5px',
              borderRadius: 4,
              fontSize: '9px',
              fontWeight: 700,
              fontFamily: 'var(--font-mono, monospace)',
              pointerEvents: 'none',
              userSelect: 'none',
            }}
          >
            Укэ {Math.round((yawUke * 180) / Math.PI)}°
          </span>
        </Html>
      </group>

      {/* 8. Индикатор активного разворота */}
      {(() => {
        const deltaTori = Math.atan2(Math.sin(endYawTori - startYawTori), Math.cos(endYawTori - startYawTori));
        const deltaUke = Math.atan2(Math.sin(endYawUke - startYawUke), Math.cos(endYawUke - startYawUke));
        const hasToriTurn = Math.abs(deltaTori) > 0.08;
        const hasUkeTurn = Math.abs(deltaUke) > 0.08;

        if (!hasToriTurn && !hasUkeTurn) return null;

        const activeDelta = hasToriTurn ? deltaTori : deltaUke;
        const activeColor = hasToriTurn ? '#c8d6e6' : '#c93b32';
        const activeRole = hasToriTurn ? 'Тори' : 'Укэ';
        const turnDeg = Math.round((Math.abs(activeDelta) * 180) / Math.PI);

        return (
          <group position={[0, 0.012, 0]}>
            <Html position={[0, 0.06, 0.94]} center distanceFactor={10} zIndexRange={[10, 0]}>
              <span
                style={{
                  background: 'rgba(11, 16, 23, 0.92)',
                  color: hasToriTurn ? '#eef4fa' : '#ff9e96',
                  border: `1px solid ${activeColor}`,
                  padding: '2px 7px',
                  borderRadius: 4,
                  fontSize: '10px',
                  fontWeight: 700,
                  fontFamily: 'var(--font-mono, monospace)',
                  whiteSpace: 'nowrap',
                  pointerEvents: 'none',
                  userSelect: 'none',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.5)',
                }}
              >
                ⤾ Разворот {activeRole}: {turnDeg}° {activeDelta > 0 ? '(влево)' : '(вправо)'}
              </span>
            </Html>
          </group>
        );
      })()}
    </group>
  );
}

/**
 * Стрелка стопы на татами
 */
function FootArrow3D({ position, yaw, color = '#10b981', label = '' }) {
  const rotation = useMemo(() => [0, yaw, 0], [yaw]);

  return (
    <group position={position} rotation={rotation}>
      {/* Плоская стрелка подошвы */}
      <mesh position={[0, 0.015, 0.12]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.07, 0.22]} />
        <meshBasicMaterial color={color} side={THREE.DoubleSide} transparent opacity={0.85} />
      </mesh>
      {/* Треугольный носок */}
      <mesh position={[0, 0.016, 0.27]} rotation={[-Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.055, 0.09, 3]} />
        <meshBasicMaterial color={color} transparent opacity={0.95} />
      </mesh>
    </group>
  );
}

/**
 * Визуальные манипуляторы и индикаторы Бункая в 3D сцене:
 * 1. Индикатор направления корпуса (Chest vector): СИНИЙ для Тори (Атакующий), БЕЛЫЙ для Укэ (Защищающийся)
 * 2. Индикаторы направления стоп (Foot alignment vector)
 * 3. Исходная линия направления атаки (Directrix) — не поворачивается при уходе Укэ!
 * 4. Линия боевой дистанции с бейджем метров (Ма-ай)
 * 5. Точка контакта и зона анти-проникновения
 * 6. Диагностический статус боя
 */
/**
 * Концентрические золотые кольца Ма-ай с радиальной градусной шкалой (72 деления)
 * и красной дугой Ханко у опорной стопы Укэ — визуальный канон из Figma (bunkai_combat.jpg).
 */
function TatamiMaaiRings3D({ midX, midZ, distMeters, posUke, yawUke }) {
  const outerR = Math.max(0.95, distMeters * 0.72);
  const innerR = Math.max(0.72, outerR * 0.74);
  const tickMidR = (outerR + innerR) * 0.5;

  const ticks = useMemo(() => {
    const arr = [];
    const count = 72;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const isMajor = i % 6 === 0;
      arr.push({
        ang,
        len: isMajor ? (outerR - innerR) * 0.55 : (outerR - innerR) * 0.28,
        w: isMajor ? 0.012 : 0.006,
        op: isMajor ? 0.85 : 0.48,
      });
    }
    return arr;
  }, [outerR, innerR]);

  return (
    <group>
      {/* Внешнее светящееся золотое кольцо */}
      <mesh position={[midX, 0.006, midZ]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[outerR - 0.012, outerR + 0.012, 96]} />
        <meshBasicMaterial color="#eef4fa" transparent opacity={0.82} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      {/* Мягкий золотой ореол внешнего кольца */}
      <mesh position={[midX, 0.004, midZ]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[outerR - 0.045, outerR + 0.045, 96]} />
        <meshBasicMaterial color="#c8d6e6" transparent opacity={0.16} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>

      {/* Внутреннее кольцо шкалы */}
      <mesh position={[midX, 0.006, midZ]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[innerR - 0.007, innerR + 0.007, 96]} />
        <meshBasicMaterial color="#c8d6e6" transparent opacity={0.55} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>

      {/* 72 радиальные градусные метки между кольцами */}
      <group position={[midX, 0.006, midZ]}>
        {ticks.map((tk, idx) => (
          <mesh
            key={idx}
            position={[Math.sin(tk.ang) * tickMidR, 0, Math.cos(tk.ang) * tickMidR]}
            rotation={[-Math.PI / 2, 0, tk.ang]}
          >
            <planeGeometry args={[tk.w, tk.len]} />
            <meshBasicMaterial color="#eef4fa" transparent opacity={tk.op} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
        ))}
      </group>

      {/* Красный сектор Ханко под опорной стопой Укэ */}
      <group position={[posUke[0], 0.008, posUke[2]]}>
        <mesh rotation={[-Math.PI / 2, 0, yawUke - Math.PI * 0.42]}>
          <ringGeometry args={[0.28, 0.315, 48, 1, 0, Math.PI * 0.85]} />
          <meshBasicMaterial color="#ff5b52" transparent opacity={0.9} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, yawUke - Math.PI * 0.42]}>
          <ringGeometry args={[0.25, 0.35, 48, 1, 0, Math.PI * 0.85]} />
          <meshBasicMaterial color="#c93b32" transparent opacity={0.22} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

export default function BunkaiVisualAids({
  placement,
  showCoordinateSystem = true,
  showTorsoVector = true,
  showFootVectors = true,
  showAttackLine = true,
  showDistanceLine = true,
  showContactPoint = true,
  showSafeBoundaries = false,
  showFloatingBadges = false,
  contactPoint = null,
  isContactActive = false,
  bodyInteraction = null,
}) {
  if (!placement) return null;

  const posTori = placement.posTori || [0, 0, 0];
  const posUke = placement.posUke1 || [0, 0, 1.45];
  const yawTori = placement.angles?.toriYaw ?? placement.rotTori?.[1] ?? 0;
  const yawUke = placement.angles?.uke1Yaw ?? placement.rotUke1?.[1] ?? Math.PI;

  const footTori = placement.footAnglesTori || { lead: yawTori, rear: yawTori + 0.78, spec: {} };
  const footUke = placement.footAnglesUke || { lead: yawUke, rear: yawUke - 0.78, spec: {} };

  const distMeters = placement.finalDist || 1.45;
  const midX = (posTori[0] + posUke[0]) / 2;
  const midZ = (posTori[2] + posUke[2]) / 2;

  // Относительные координаты стоп для Тори и Укэ
  const stanceWidthT = footTori.spec?.feetWidth || 0.35;
  const stanceDistT = (footTori.spec?.feetDistance || 1.25) * 0.35;
  const stanceWidthU = footUke.spec?.feetWidth || 0.35;
  const stanceDistU = (footUke.spec?.feetDistance || 1.25) * 0.35;

  const cosT = Math.cos(yawTori);
  const sinT = Math.sin(yawTori);
  const cosU = Math.cos(yawUke);
  const sinU = Math.sin(yawUke);

  const toriLeadPos = [
    posTori[0] - sinT * stanceDistT - cosT * (stanceWidthT / 2),
    0.01,
    posTori[2] + cosT * stanceDistT - sinT * (stanceWidthT / 2),
  ];
  const toriRearPos = [
    posTori[0] + sinT * stanceDistT + cosT * (stanceWidthT / 2),
    0.01,
    posTori[2] - cosT * stanceDistT + sinT * (stanceWidthT / 2),
  ];

  const ukeLeadPos = [
    posUke[0] - sinU * stanceDistU - cosU * (stanceWidthU / 2),
    0.01,
    posUke[2] + cosU * stanceDistU - sinU * (stanceWidthU / 2),
  ];
  const ukeRearPos = [
    posUke[0] + sinU * stanceDistU + cosU * (stanceWidthU / 2),
    0.01,
    posUke[2] - cosU * stanceDistU + sinU * (stanceWidthU / 2),
  ];

  // Директриса атаки (исходный неизменный вектор атаки Синего Тори)
  const directrix = placement.attackDirectrix;
  const attackPoints = useMemo(() => {
    if (directrix && directrix.start && directrix.end) {
      return [
        new THREE.Vector3(directrix.start[0], directrix.start[1], directrix.start[2]),
        new THREE.Vector3(directrix.end[0], directrix.end[1], directrix.end[2]),
      ];
    }
    return [
      new THREE.Vector3(posTori[0], 0.95, posTori[2]),
      new THREE.Vector3(posTori[0], 0.95, posTori[2] + 2.2),
    ];
  }, [directrix, posTori]);

  const attackLineGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry().setFromPoints(attackPoints);
    return geo;
  }, [attackPoints]);

  // Линия смещения ухода Тай-сабаки (если Укэ сошел с линии атаки)
  const isEvaded = Boolean(placement.isEvaded);

  // Линия боевой дистанции на полу
  const distPoints = useMemo(() => {
    return [
      new THREE.Vector3(posTori[0], 0.02, posTori[2]),
      new THREE.Vector3(posUke[0], 0.02, posUke[2]),
    ];
  }, [posTori, posUke]);

  const distLineGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry().setFromPoints(distPoints);
    return geo;
  }, [distPoints]);

  return (
    <group name="bunkai-visual-aids">
      {/* 0. Пространственная 3D-система координат Бункай (Оси X/Y/Z и вектор поворотов) */}
      {showCoordinateSystem && (
        <BunkaiCoordinateSystem3D
          posTori={posTori}
          posUke={posUke}
          yawTori={yawTori}
          yawUke={yawUke}
          startYawTori={placement.startRotTori?.[1] ?? yawTori}
          endYawTori={placement.rotTori?.[1] ?? yawTori}
          startYawUke={placement.startRotUke1?.[1] ?? yawUke}
          endYawUke={placement.rotUke1?.[1] ?? yawUke}
          isEvaded={isEvaded}
          isFacingOpponent={placement?.coordinates?.uke1?.isFacingOpponent}
        />
      )}

      {/* Линия прямого взгляда и соосности при уходе с линии атаки */}
      {showCoordinateSystem && isEvaded && (
        <LineOfSight3D posTori={posTori} posUke={posUke} isEvaded={isEvaded} />
      )}

      {/* 1. Индикаторы направления корпуса (Torso vector) */}
      {showTorsoVector && (
        <>
          {/* Вектор Тори (Кинцуги Gold — Атакующий) */}
          <DirectionArrow3D
            position={[posTori[0], 1.05, posTori[2]]}
            yaw={yawTori}
            color="#c8d6e6"
            length={0.76}
          />
          {/* Вектор Укэ (Ханко / Слоновая кость — Защищающийся) */}
          <DirectionArrow3D
            position={[posUke[0], 1.05, posUke[2]]}
            yaw={yawUke}
            color="#eef2f6"
            length={0.76}
          />
        </>
      )}

      {/* 2. Индикаторы направления стоп на татами */}
      {showFootVectors && (
        <>
          <FootArrow3D position={toriLeadPos} yaw={footTori.lead} color="#c8d6e6" label="Передняя Тори" />
          <FootArrow3D position={toriRearPos} yaw={footTori.rear} color="#667b94" label="Задняя Тори" />

          <FootArrow3D position={ukeLeadPos} yaw={footUke.lead} color="#eef2f6" label="Передняя Укэ" />
          <FootArrow3D position={ukeRearPos} yaw={footUke.rear} color="#b4c0cf" label="Задняя Укэ" />
        </>
      )}

      {/* 3. Исходная линия направления атаки (директриса Тори) */}
      {showAttackLine && (
        <group>
          <line geometry={attackLineGeo}>
            <lineBasicMaterial color="#c8d6e6" linewidth={2} transparent opacity={0.75} />
          </line>
          {showFloatingBadges && (
            <Html position={[attackPoints[1].x, 0.95, attackPoints[1].z]} center distanceFactor={9} zIndexRange={[10, 0]}>
              <div
                style={{
                  background: 'rgba(11, 16, 23, 0.92)',
                  color: '#eef4fa',
                  border: '1px solid #40546f',
                  padding: '2px 7px',
                  borderRadius: 4,
                  fontSize: '10px',
                  fontWeight: 600,
                  fontFamily: 'var(--font-mono, monospace)',
                  whiteSpace: 'nowrap',
                  pointerEvents: 'none',
                }}
              >
                Директриса Тори
              </div>
            </Html>
          )}
        </group>
      )}

      {/* 4. Концентрические кольца Ма-ай (показываются только при включенном индикаторе дистанции) */}
      {showDistanceLine && (
        <TatamiMaaiRings3D
          midX={midX}
          midZ={midZ}
          distMeters={distMeters}
          posUke={posUke}
          yawUke={yawUke}
        />
      )}

      {showDistanceLine && (
        <group>
          <line geometry={distLineGeo}>
            <lineBasicMaterial color="#c8d6e6" linewidth={2} transparent opacity={0.55} />
          </line>
          {showFloatingBadges && (
            <Html position={[midX, 0.08, midZ]} center distanceFactor={8} zIndexRange={[10, 0]}>
              <div
                style={{
                  background: 'rgba(11, 16, 23, 0.92)',
                  color: '#eef4fa',
                  border: '1px solid #c8d6e6',
                  padding: '2px 8px',
                  borderRadius: 4,
                  fontSize: '10.5px',
                  fontWeight: 700,
                  fontFamily: 'var(--font-mono, monospace)',
                  whiteSpace: 'nowrap',
                  pointerEvents: 'none',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.6)',
                }}
              >
                МА-АЙ · {distMeters.toFixed(2)} М
              </div>
            </Html>
          )}
        </group>
      )}

      {/* 6. Границы безопасности анти-проникновения */}
      {showSafeBoundaries && (
        <>
          <mesh position={[posTori[0], 0.008, posTori[2]]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.26, 0.278, 32]} />
            <meshBasicMaterial color="#c8d6e6" transparent opacity={0.45} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[posUke[0], 0.008, posUke[2]]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.26, 0.278, 32]} />
            <meshBasicMaterial color="#c93b32" transparent opacity={0.48} side={THREE.DoubleSide} />
          </mesh>
        </>
      )}
    </group>
  );
}

import React, { useMemo } from 'react';

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function formatSignedDeg(deg) {
  const n = Math.round(Number(deg) || 0);
  if (n > 0) return `+${n}°`;
  return `${n}°`;
}

/**
 * TatamiRadarWidget — компактный интерактивный радар Ма-ай и Тай-сабаки (по макету Figma).
 * Отображает позиции Тори (золото), Укэ 1 (красный Ханко), опционально Укэ 2 (бронзовый/лазурный)
 * и нефритовый вектор входа (Тай-сабаки) на тёмных концентрических кругах татами.
 */
export default function TatamiRadarWidget({
  distanceM = 1.15,
  entryAngleDeg = -45,
  toriYawDeg = 0,
  ukeYawDeg = 180,
  uke2AngleDeg = null,
  uke2DistanceM = null,
  participantMode = '2-person',
  toriLabel = 'Тори · Сёмэн',
  ukeLabel = 'Укэ',
  uke2Label = 'Укэ 2 · Фланг',
  title = 'ТАТАМИ-РАДАР · МА-АЙ',
  maxRangeM = 2.6,
  compact = false,
  onSelectVector = null,
}) {
  const size = compact ? 96 : 112;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.42;

  const { ukePt, uke2Pt, curvePath, dirLabel } = useMemo(() => {
    const dist = clamp(Number(distanceM) || 1.15, 0.2, maxRangeM);
    const ratio = dist / maxRangeM;
    const rad = ((Number(entryAngleDeg) || 0) - 90) * (Math.PI / 180);
    const ux = cx + Math.cos(rad) * (ratio * maxR);
    const uy = cy + Math.sin(rad) * (ratio * maxR);

    // Нефритовая дуга Тай-сабаки от Тори к точке входа
    const ctrlAngle = rad - 0.42 * Math.sign((Number(entryAngleDeg) || -45) || -1);
    const ctrlR = ratio * maxR * 0.62;
    const kx = cx + Math.cos(ctrlAngle) * ctrlR;
    const ky = cy + Math.sin(ctrlAngle) * ctrlR;
    const dPath = `M ${cx.toFixed(1)} ${cy.toFixed(1)} Q ${kx.toFixed(1)} ${ky.toFixed(1)} ${ux.toFixed(1)} ${uy.toFixed(1)}`;

    let u2 = null;
    if (participantMode === '3-person' || uke2AngleDeg !== null) {
      const a2 = ((uke2AngleDeg ?? 90) - 90) * (Math.PI / 180);
      const r2 = clamp(Number(uke2DistanceM ?? 1.45), 0.3, maxRangeM) / maxRangeM;
      u2 = {
        x: cx + Math.cos(a2) * (r2 * maxR),
        y: cy + Math.sin(a2) * (r2 * maxR),
      };
    }

    const ang = Math.round(Number(entryAngleDeg) || 0);
    const dir = ang < 0 ? 'CCW' : ang > 0 ? 'CW' : 'Сёмэн';

    return {
      ukePt: { x: ux, y: uy },
      uke2Pt: u2,
      curvePath: dPath,
      dirLabel: `${formatSignedDeg(ang)} ${dir}`,
    };
  }, [cx, cy, maxR, distanceM, entryAngleDeg, uke2AngleDeg, uke2DistanceM, participantMode, maxRangeM]);

  const handleSvgClick = (e) => {
    if (typeof onSelectVector !== 'function') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left - cx;
    const py = e.clientY - rect.top - cy;
    const r = Math.hypot(px, py);
    const nextDist = Number(clamp((r / maxR) * maxRangeM, 0.45, maxRangeM).toFixed(2));
    let deg = Math.round((Math.atan2(py, px) * 180) / Math.PI + 90);
    if (deg > 180) deg -= 360;
    onSelectVector({ distanceM: nextDist, entryAngleDeg: deg });
  };

  return (
    <div
      style={{
        background: '#111822',
        border: '1px solid #243244',
        borderRadius: 8,
        padding: compact ? '10px 12px' : '12px 14px',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          marginBottom: 10,
        }}
      >
        <span
          style={{
            fontFamily: 'var(--font-mono, monospace)',
            fontSize: '0.68rem',
            fontWeight: 700,
            letterSpacing: '0.08em',
            color: '#9A9082',
            textTransform: 'uppercase',
          }}
        >
          {title}
        </span>
        <span
          style={{
            fontFamily: 'var(--font-mono, monospace)',
            fontSize: '0.72rem',
            fontWeight: 700,
            color: '#F4EFE6',
          }}
        >
          {Number(distanceM || 0).toFixed(2)} м · {formatSignedDeg(entryAngleDeg)}
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          onClick={handleSvgClick}
          style={{
            flexShrink: 0,
            cursor: onSelectVector ? 'crosshair' : 'default',
            userSelect: 'none',
          }}
        >
          <circle cx={cx} cy={cy} r={maxR * 1.04} fill="#0b1017" stroke="#243244" strokeWidth="1" />
          <circle cx={cx} cy={cy} r={maxR * 0.72} fill="none" stroke="#243244" strokeDasharray="3 3" strokeWidth="1" />
          <circle cx={cx} cy={cy} r={maxR * 0.42} fill="none" stroke="#243244" strokeWidth="1" />
          <line x1={cx} y1={4} x2={cx} y2={size - 4} stroke="#231E18" strokeWidth="1" />
          <line x1={4} y1={cy} x2={size - 4} y2={cy} stroke="#231E18" strokeWidth="1" />

          {/* Нефритовый вектор Тай-сабаки */}
          <path
            d={curvePath}
            fill="none"
            stroke="#5da89a"
            strokeWidth="1.5"
            strokeDasharray="3 2"
            opacity="0.88"
          />

          {/* Линия связи Тори — Укэ */}
          <line
            x1={cx}
            y1={cy}
            x2={ukePt.x}
            y2={ukePt.y}
            stroke="#c8d6e6"
            strokeWidth="1.25"
            strokeDasharray="3 3"
            opacity="0.7"
          />

          {/* Укэ 2 (фланговый боец, если активен режим 3 бойцов) */}
          {uke2Pt && (
            <>
              <line
                x1={cx}
                y1={cy}
                x2={uke2Pt.x}
                y2={uke2Pt.y}
                stroke="#4C7BD9"
                strokeWidth="1"
                strokeDasharray="2 3"
                opacity="0.7"
              />
              <circle cx={uke2Pt.x} cy={uke2Pt.y} r={5.5} fill="rgba(76, 123, 217, 0.25)" />
              <circle cx={uke2Pt.x} cy={uke2Pt.y} r={3.5} fill="#4C7BD9" stroke="#0b1017" strokeWidth="1" />
            </>
          )}

          {/* Укэ 1 (Ханко красный) */}
          <circle cx={ukePt.x} cy={ukePt.y} r={6.5} fill="rgba(201, 59, 50, 0.28)" />
          <circle cx={ukePt.x} cy={ukePt.y} r={4} fill="#c93b32" stroke="#0b1017" strokeWidth="1.2" />

          {/* Тори (Кинпаку золото) */}
          <circle cx={cx} cy={cy} r={6} fill="rgba(156, 177, 201, 0.24)" />
          <circle cx={cx} cy={cy} r={4} fill="#c8d6e6" stroke="#0b1017" strokeWidth="1.2" />
        </svg>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.72rem', color: '#E8E3DC' }}>
            <span style={{ width: 7, height: 7, borderRadius: 99, background: '#c8d6e6', flexShrink: 0 }} />
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {toriLabel} · {formatSignedDeg(toriYawDeg)}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.72rem', color: '#E8E3DC' }}>
            <span style={{ width: 7, height: 7, borderRadius: 99, background: '#c93b32', flexShrink: 0 }} />
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {ukeLabel} · {dirLabel} ({formatSignedDeg(ukeYawDeg)})
            </span>
          </div>
          {uke2Pt ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.72rem', color: '#E8E3DC' }}>
              <span style={{ width: 7, height: 7, borderRadius: 99, background: '#4C7BD9', flexShrink: 0 }} />
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {uke2Label} · {formatSignedDeg(uke2AngleDeg)}
              </span>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.72rem', color: '#9A9082' }}>
              <span style={{ width: 7, height: 7, borderRadius: 99, background: '#5da89a', flexShrink: 0 }} />
              <span>Вектор Тай-сабаки</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

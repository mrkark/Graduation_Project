import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, Play, Pause, Plus, ArrowLeftRight, Diamond,
  SlidersHorizontal, Upload, Copy, Trash2, Search, X, Sparkles,
  CheckCircle2, AlertCircle, Film
} from 'lucide-react';
import BunkaiMultiAvatarPlayer from '../three/BunkaiMultiAvatarPlayer';
import TatamiRadarWidget from '../components/ui/TatamiRadarWidget';

const VECTOR_PAD = [
  { label: '↖ -45°', angle: -45 },
  { label: '↑ 0°', angle: 0 },
  { label: '↗ +45°', angle: 45 },
  { label: '← -90°', angle: -90 },
  { label: '● Центр', angle: 0, isCenter: true },
  { label: '→ +90°', angle: 90 },
  { label: '↙ -135°', angle: -135 },
  { label: '↓ 180°', angle: 180 },
  { label: '↘ +135°', angle: 135 },
];

function flipClipSide(clip) {
  if (!clip) return clip;
  if (clip.includes('_left')) return clip.replace('_left', '_right');
  if (clip.includes('_right')) return clip.replace('_right', '_left');
  if (clip.includes('.L')) return clip.replace('.L', '.R');
  if (clip.includes('.R')) return clip.replace('.R', '.L');
  return clip;
}

function getClipBadge(clipId, category) {
  const s = String(clipId || '').toLowerCase();
  if (s.includes('barai') || s.includes('uke') || category === 'blocks') {
    return s.includes('gyaku') ? 'КОНТРА' : 'УКЭ';
  }
  if (s.includes('sweep') || s.includes('throw') || s.includes('ashi_barai')) return 'БРОСОК';
  if (category === 'stances' || s.includes('dachi') || s.includes('stance')) return 'СТОЙКА';
  return 'ТОРИ';
}

export default function BunkaiStudioIdeShell({
  isEdit,
  form,
  onUpdateFormField,
  kataOptions,
  participantMode,
  onParticipantModeChange,
  episodes,
  activeEpisodeIdx,
  onSelectEpisode,
  previewSteps,
  onUpdateEpisode,
  onAddEpisode,
  onRemoveEpisode,
  onDuplicateEpisode,
  onPlayerStepParamChange,
  onLoadCanonicalTemplate,
  onSubmit,
  onExitAttempt,
  saving,
  error,
  toriClips = [],
  ukeClips = [],
  stanceOptions = [],
  mocapTakes = [],
  showExitModal,
  onCloseExitModal,
  onConfirmExit,
  onSaveAndExit,
}) {
  const [arsenalTab, setArsenalTab] = useState('blocks'); // 'blocks' | 'strikes' | 'stances' | 'mocap'
  const [arsenalQuery, setArsenalQuery] = useState('');
  const [activeFighter, setActiveFighter] = useState('uke1'); // 'tori' | 'uke1' | 'uke2'
  const [dojoVariant, setDojoVariant] = useState('hall'); // 'studio' | 'hall'
  const [paramsOpen, setParamsOpen] = useState(false);

  const playerApiRef = useRef(null);
  const searchInputRef = useRef(null);

  const [telemetry, setTelemetry] = useState({
    isPlaying: true,
    stepIdx: 0,
    totalSteps: episodes.length,
    progress: 0,
    duration: 2.4,
    speed: 1.0,
    placement: null,
  });

  const handleTelemetry = useCallback((next) => {
    setTelemetry(next);
  }, []);

  // Горячая клавиша ⌘K / Ctrl+K для фокуса поиска в Арсенале
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const currentEp = episodes[activeEpisodeIdx] || episodes[0] || {};
  const selectedKata = useMemo(
    () => kataOptions.find((k) => Number(k.Kata_ID) === Number(form.kataId)) || null,
    [kataOptions, form.kataId]
  );

  // Если переключились обратно в 2 Бойца с Укэ 2 — возвращаемся на Укэ 1
  useEffect(() => {
    if (participantMode !== '3-person' && activeFighter === 'uke2') {
      setActiveFighter('uke1');
    }
  }, [participantMode, activeFighter]);

  const flatStances = useMemo(
    () =>
      (stanceOptions || [])
        .flatMap((g) => (Array.isArray(g?.options) ? g.options : [g]))
        .filter((s) => s && (s.value || s.id)),
    [stanceOptions]
  );

  // Построение отфильтрованного списка Арсенала Шотокан
  const arsenalItems = useMemo(() => {
    const q = arsenalQuery.trim().toLowerCase();
    let base = [];
    if (arsenalTab === 'blocks') {
      base = ukeClips.map((c) => {
        const lbl = String(c.label || c.id || '');
        return {
          id: c.id,
          title: lbl.split(' (')[0],
          desc: lbl,
          badge: getClipBadge(c.id, 'blocks'),
          kind: 'clip',
        };
      });
    } else if (arsenalTab === 'strikes') {
      base = toriClips.map((c) => {
        const lbl = String(c.label || c.id || '');
        return {
          id: c.id,
          title: lbl.split(' (')[0],
          desc: lbl,
          badge: getClipBadge(c.id, 'strikes'),
          kind: 'clip',
        };
      });
    } else if (arsenalTab === 'stances') {
      base = flatStances.map((s) => {
        const val = s.value || s.id;
        const lbl = String(s.label || val || '');
        return {
          id: val,
          title: lbl.split(' (')[0],
          desc: lbl,
          badge: 'СТОЙКА',
          kind: 'stance',
        };
      });
    } else {
      base = mocapTakes.map((rec) => {
        const takeId = rec.id || rec.filename || rec.name;
        return {
          id: `mocap:${takeId}`,
          title: rec.title || rec.technique || rec.name || `Запись #${takeId}`,
          desc: `MoCap запись · ${rec.duration ? `${Number(rec.duration).toFixed(1)}s` : '3D захват'}`,
          badge: 'MOCAP',
          kind: 'clip',
        };
      });
    }

    if (!q) return base;
    return base.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.desc.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q)
    );
  }, [arsenalTab, arsenalQuery, ukeClips, toriClips, flatStances, mocapTakes]);

  const activeFighterClip =
    activeFighter === 'tori'
      ? currentEp.toriClip
      : activeFighter === 'uke2'
        ? currentEp.uke2Clip
        : currentEp.ukeClip;

  const activeFighterStance =
    activeFighter === 'tori'
      ? currentEp.toriStance
      : activeFighter === 'uke2'
        ? 'ready'
        : currentEp.ukeStance;

  function applyArsenalItem(item) {
    if (item.kind === 'stance') {
      if (activeFighter === 'tori') {
        onUpdateEpisode(activeEpisodeIdx, 'toriStance', item.id);
        onUpdateEpisode(activeEpisodeIdx, 'toriFinalStance', item.id);
      } else if (activeFighter === 'uke1') {
        onUpdateEpisode(activeEpisodeIdx, 'ukeStance', item.id);
        onUpdateEpisode(activeEpisodeIdx, 'ukeFinalStance', item.id);
      }
    } else {
      if (activeFighter === 'tori') {
        onUpdateEpisode(activeEpisodeIdx, 'toriClip', item.id);
      } else if (activeFighter === 'uke2') {
        onUpdateEpisode(activeEpisodeIdx, 'uke2Clip', item.id);
      } else {
        onUpdateEpisode(activeEpisodeIdx, 'ukeClip', item.id);
      }
    }
    playerApiRef.current?.replay?.();
  }

  function handleMirrorActiveEpisode() {
    onUpdateEpisode(activeEpisodeIdx, 'toriClip', flipClipSide(currentEp.toriClip));
    onUpdateEpisode(activeEpisodeIdx, 'ukeClip', flipClipSide(currentEp.ukeClip));
    onUpdateEpisode(activeEpisodeIdx, 'toriStance', flipClipSide(currentEp.toriStance));
    onUpdateEpisode(activeEpisodeIdx, 'ukeStance', flipClipSide(currentEp.ukeStance));
    onUpdateEpisode(activeEpisodeIdx, 'ukeEvasionAngleDeg', -(Number(currentEp.ukeEvasionAngleDeg) || 0));
    onUpdateEpisode(activeEpisodeIdx, 'toriEndAngleDeg', -(Number(currentEp.toriEndAngleDeg) || 0));
    playerApiRef.current?.replay?.();
  }

  function handleSetKeyframeContact() {
    const p = Math.max(0.2, Math.min(0.85, Number((telemetry.progress || 0.54).toFixed(2))));
    onUpdateEpisode(activeEpisodeIdx, 'tContact', p);
    playerApiRef.current?.setScrubProgress?.(p);
  }

  function handleSelectVectorPad(item) {
    if (item.isCenter) {
      onUpdateEpisode(activeEpisodeIdx, 'ukeEvasionAngleDeg', 0);
      if (activeFighter === 'tori') {
        onUpdateEpisode(activeEpisodeIdx, 'toriEndAngleDeg', 0);
      } else if (activeFighter === 'uke1') {
        onUpdateEpisode(activeEpisodeIdx, 'ukeEndAngleDeg', 180);
      }
      return;
    }
    if (activeFighter === 'tori') {
      onUpdateEpisode(activeEpisodeIdx, 'toriEndAngleDeg', item.angle);
    } else {
      onUpdateEpisode(activeEpisodeIdx, 'ukeEvasionAngleDeg', item.angle);
    }
  }

  // Читаем текущие значения для правого инспектора
  const maaiMeters = Number(currentEp.combatDistance ?? 1.15);
  const taiSabakiDeg = Number(currentEp.ukeEvasionAngleDeg ?? -45);
  const bodyYawDeg =
    activeFighter === 'tori'
      ? Number(currentEp.toriEndAngleDeg ?? 0)
      : activeFighter === 'uke2'
        ? Number(currentEp.uke2YawDeg ?? 90)
        : Number(currentEp.ukeEndAngleDeg ?? 180);

  // Расчет времени для строки статуса таймлайна
  const timingSummary = useMemo(() => {
    let total = 0;
    let elapsedBefore = 0;
    episodes.forEach((ep, i) => {
      const d = Number(ep.duration) || 2.0;
      if (i < activeEpisodeIdx) elapsedBefore += d;
      total += d;
    });
    const curDur = Number(currentEp.duration) || 2.0;
    const curElapsed = elapsedBefore + (telemetry.progress || 0) * curDur;
    return { curElapsed, total };
  }, [episodes, activeEpisodeIdx, currentEp.duration, telemetry.progress]);

  const handlePublishClick = () => {
    if (!form.kataId || !form.title?.trim()) {
      setParamsOpen(true);
      return;
    }
    onSubmit();
  };

  return (
    <div className="bunkai-studio-ide">
      {/* 52px TOP BAR */}
      <header className="bunkai-ide-topbar">
        <div className="bunkai-ide-topbar__left">
          <button type="button" className="bunkai-ide-back-btn" onClick={onExitAttempt}>
            <ArrowLeft size={14} /> Каталог Бункай
          </button>
          <div className="bunkai-ide-title-wrap">
            <span className="bunkai-ide-title">
              Студия: {selectedKata?.Title || 'Хэйан Шодан'} · {form.title?.trim() || (isEdit ? 'Редактирование' : 'Перехват и Контратака')}
            </span>
            <span className="bunkai-ide-kanji">
              {selectedKata?.Japanese_Title || '平安初段'} · 分解
            </span>
          </div>
        </div>

        <div className="bunkai-ide-mode-seg" role="group" aria-label="Режим участников">
          <button
            type="button"
            className={participantMode === '2-person' ? 'active' : ''}
            onClick={() => onParticipantModeChange('2-person')}
          >
            2 Бойца
          </button>
          <button
            type="button"
            className={participantMode === '3-person' ? 'active' : ''}
            onClick={() => onParticipantModeChange('3-person')}
          >
            3 Бойца (+Фланг)
          </button>
          <button
            type="button"
            className={arsenalTab === 'mocap' ? 'active' : ''}
            onClick={() => setArsenalTab('mocap')}
          >
            <Upload size={12} /> MoCap-импорт
          </button>
        </div>

        <div className="bunkai-ide-topbar__right">
          <button
            type="button"
            className={`bunkai-ide-params-btn ${(!form.kataId || !form.title?.trim()) ? 'needs-attention' : ''}`}
            onClick={() => setParamsOpen(true)}
          >
            <SlidersHorizontal size={13} /> Параметры
          </button>
          <button
            type="button"
            className="bunkai-ide-publish-btn"
            onClick={handlePublishClick}
            disabled={saving}
          >
            {saving ? 'Сохранение...' : isEdit ? 'Сохранить в Додзё' : 'Опубликовать в Додзё'}
          </button>
        </div>
      </header>

      {error && (
        <div className="bunkai-ide-error-banner">
          <AlertCircle size={15} />
          <span>{error}</span>
          {(!form.kataId || !form.title?.trim()) && (
            <button type="button" onClick={() => setParamsOpen(true)}>Заполнить в Параметрах</button>
          )}
        </div>
      )}

      {/* MAIN 3-COLUMN WORKBENCH */}
      <div className="bunkai-ide-grid">
        {/* LEFT RAIL: Арсенал Шотокан (276px) */}
        <aside className="bunkai-ide-rail bunkai-ide-rail--left">
          <div className="bunkai-rail-header">
            <h3>Арсенал Шотокан</h3>
            <span className="bunkai-rail-kanji">技</span>
          </div>

          <div className="bunkai-arsenal-search">
            <Search size={13} className="bunkai-arsenal-search__icon" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Поиск техники..."
              value={arsenalQuery}
              onChange={(e) => setArsenalQuery(e.target.value)}
            />
            <kbd>⌘K</kbd>
          </div>

          <div className="bunkai-arsenal-tabs">
            {[
              { id: 'blocks', label: 'Блоки' },
              { id: 'strikes', label: 'Удары' },
              { id: 'stances', label: 'Стойки' },
              { id: 'mocap', label: 'MoCap' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                className={arsenalTab === t.id ? 'active' : ''}
                onClick={() => setArsenalTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="bunkai-arsenal-target-hint">
            Назначить на:{' '}
            <strong style={{ color: activeFighter === 'tori' ? '#D8AE56' : activeFighter === 'uke2' ? '#4C7BD9' : '#E05A52' }}>
              {activeFighter === 'tori' ? 'Тори (Атака)' : activeFighter === 'uke2' ? 'Укэ 2 (Фланг)' : 'Укэ 1 (Защита)'}
            </strong>
          </div>

          <div className="bunkai-arsenal-list">
            {arsenalItems.length === 0 ? (
              <div className="bunkai-arsenal-empty">
                {arsenalTab === 'mocap'
                  ? 'Сохранённых MoCap записей пока нет. Запишите движение в MoCap 3D Dojo Lab.'
                  : 'Ничего не найдено по запросу.'}
              </div>
            ) : (
              arsenalItems.map((item) => {
                const isSelected =
                  (item.kind === 'clip' && activeFighterClip === item.id) ||
                  (item.kind === 'stance' && activeFighterStance === item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`bunkai-arsenal-card ${isSelected ? 'active' : ''}`}
                    onClick={() => applyArsenalItem(item)}
                  >
                    <div className="bunkai-arsenal-card__info">
                      <span className="bunkai-arsenal-card__title">{item.title}</span>
                      <span className="bunkai-arsenal-card__sub">{item.desc}</span>
                    </div>
                    <span className={`bunkai-arsenal-badge badge-${item.badge.toLowerCase()}`}>
                      {item.badge}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* CENTER 3D VIEWPORT */}
        <section className="bunkai-ide-viewport">
          <BunkaiMultiAvatarPlayer
            studioMode={true}
            dojoVariant={dojoVariant}
            steps={previewSteps}
            defaultParticipantMode={participantMode}
            activeStepIndex={activeEpisodeIdx}
            onStepChange={onSelectEpisode}
            onStepParamChange={onPlayerStepParamChange}
            playerApiRef={playerApiRef}
            onPlaybackTelemetry={handleTelemetry}
            canEdit={true}
            hideEditorPanel={true}
            height="100%"
          />
        </section>

        {/* RIGHT RAIL: Пространство и Поворот (344px) */}
        <aside className="bunkai-ide-rail bunkai-ide-rail--right">
          <div className="bunkai-rail-header">
            <h3>Пространство и Поворот</h3>
            <span className="bunkai-rail-kanji">空間</span>
          </div>

          {/* Селектор активного бойца */}
          <div className="bunkai-fighter-seg">
            <button
              type="button"
              className={activeFighter === 'tori' ? 'active gold' : ''}
              onClick={() => setActiveFighter('tori')}
            >
              Тори
            </button>
            <button
              type="button"
              className={activeFighter === 'uke1' ? 'active red' : ''}
              onClick={() => setActiveFighter('uke1')}
            >
              Укэ 1
            </button>
            {participantMode === '3-person' && (
              <button
                type="button"
                className={activeFighter === 'uke2' ? 'active blue' : ''}
                onClick={() => setActiveFighter('uke2')}
              >
                Укэ 2
              </button>
            )}
          </div>

          {/* Интерактивный Tatami Radar */}
          <TatamiRadarWidget
            distanceM={maaiMeters}
            entryAngleDeg={taiSabakiDeg}
            toriYawDeg={currentEp.toriEndAngleDeg ?? 0}
            ukeYawDeg={currentEp.ukeEndAngleDeg ?? 180}
            uke2AngleDeg={participantMode === '3-person' ? (currentEp.uke2YawDeg ?? 90) : null}
            uke2DistanceM={participantMode === '3-person' ? (currentEp.uke2Dist ?? 1.45) : null}
            participantMode={participantMode}
            onSelectVector={({ distanceM, entryAngleDeg }) => {
              onUpdateEpisode(activeEpisodeIdx, 'combatDistance', distanceM);
              onUpdateEpisode(activeEpisodeIdx, 'ukeEvasionAngleDeg', entryAngleDeg);
            }}
          />

          {/* 3x3 Вектор Входа (Тэмплейт) */}
          <div className="bunkai-vector-box">
            <div className="bunkai-vector-box__head">
              <span>ВЕКТОР ВХОДА (ТЭМПЛЕЙТ)</span>
              <span className="bunkai-mono-accent">
                {taiSabakiDeg > 0 ? `+${taiSabakiDeg}° CW` : `${taiSabakiDeg}° ${taiSabakiDeg < 0 ? 'CCW' : 'Сёмэн'}`}
              </span>
            </div>
            <div className="bunkai-vector-grid">
              {VECTOR_PAD.map((vp) => {
                const isActive = vp.isCenter
                  ? taiSabakiDeg === 0
                  : activeFighter === 'tori'
                    ? Number(currentEp.toriEndAngleDeg ?? 0) === vp.angle
                    : Number(taiSabakiDeg) === vp.angle;
                return (
                  <button
                    key={vp.label}
                    type="button"
                    className={`bunkai-vector-btn ${isActive ? 'active' : ''}`}
                    onClick={() => handleSelectVectorPad(vp)}
                  >
                    {vp.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3 ключевых слайдера */}
          <div className="bunkai-sliders-box">
            <div className="bunkai-slider-row">
              <div className="bunkai-slider-row__head">
                <span>Дистанция Ма-ай</span>
                <strong>{maaiMeters.toFixed(2)} м</strong>
              </div>
              <input
                type="range"
                min="0.65"
                max="2.80"
                step="0.05"
                value={maaiMeters}
                onChange={(e) => onUpdateEpisode(activeEpisodeIdx, 'combatDistance', parseFloat(e.target.value))}
              />
            </div>

            <div className="bunkai-slider-row">
              <div className="bunkai-slider-row__head">
                <span>Угол входа (Тай-сабаки)</span>
                <strong>
                  {taiSabakiDeg > 0 ? `+${taiSabakiDeg}° Вправо` : taiSabakiDeg < 0 ? `${taiSabakiDeg}° Влево` : '0° Центр'}
                </strong>
              </div>
              <input
                type="range"
                min="-180"
                max="180"
                step="5"
                value={taiSabakiDeg}
                onChange={(e) => onUpdateEpisode(activeEpisodeIdx, 'ukeEvasionAngleDeg', parseInt(e.target.value, 10))}
              />
            </div>

            <div className="bunkai-slider-row">
              <div className="bunkai-slider-row__head">
                <span>Поворот корпуса (Yaw)</span>
                <strong>{bodyYawDeg > 0 ? `+${bodyYawDeg}°` : `${bodyYawDeg}°`}</strong>
              </div>
              <input
                type="range"
                min="-180"
                max="180"
                step="5"
                value={bodyYawDeg}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  if (activeFighter === 'tori') onUpdateEpisode(activeEpisodeIdx, 'toriEndAngleDeg', val);
                  else if (activeFighter === 'uke2') onUpdateEpisode(activeEpisodeIdx, 'uke2YawDeg', val);
                  else onUpdateEpisode(activeEpisodeIdx, 'ukeEndAngleDeg', val);
                }}
              />
            </div>

            {/* Компактная настройка стойки и длительности шага */}
            <div className="bunkai-micro-grid">
              <label>
                <span>Стойка</span>
                <select
                  value={activeFighter === 'tori' ? (currentEp.toriStance || 'zenkutsu') : (currentEp.ukeStance || 'kokutsu')}
                  disabled={activeFighter === 'uke2'}
                  onChange={(e) => {
                    const key = activeFighter === 'tori' ? 'toriStance' : 'ukeStance';
                    onUpdateEpisode(activeEpisodeIdx, key, e.target.value);
                  }}
                >
                  {flatStances.map((st) => {
                    const val = st.value || st.id;
                    const lbl = String(st.label || val || '');
                    return (
                      <option key={val} value={val}>{lbl.split(' (')[0]}</option>
                    );
                  })}
                </select>
              </label>
              <label>
                <span>Длит. (сек)</span>
                <input
                  type="number"
                  min="0.6"
                  max="8"
                  step="0.1"
                  value={currentEp.duration || 2.0}
                  onChange={(e) => onUpdateEpisode(activeEpisodeIdx, 'duration', parseFloat(e.target.value) || 2.0)}
                />
              </label>
            </div>
          </div>
        </aside>
      </div>

      {/* BOTTOM 180px 3-TRACK TIMELINE */}
      <footer className="bunkai-ide-timeline">
        <div className="bunkai-timeline-bar">
          <div className="bunkai-timeline-bar__actions">
            <button
              type="button"
              className="bunkai-tl-play-btn"
              onClick={() => playerApiRef.current?.togglePlay?.()}
            >
              {telemetry.isPlaying ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
              {telemetry.isPlaying ? 'Пауза 3D' : 'Воспроизвести 3D'}
            </button>
            <button type="button" className="bunkai-tl-tool-btn" onClick={onAddEpisode}>
              <Plus size={13} /> Фаза
            </button>
            <button type="button" className="bunkai-tl-tool-btn" onClick={handleMirrorActiveEpisode}>
              <ArrowLeftRight size={13} /> Отразить
            </button>
            <button type="button" className="bunkai-tl-tool-btn" onClick={handleSetKeyframeContact}>
              <Diamond size={12} /> Keyframe
            </button>
            <button
              type="button"
              className="bunkai-tl-icon-btn"
              title="Дублировать фазу"
              onClick={() => onDuplicateEpisode?.(activeEpisodeIdx)}
            >
              <Copy size={12} />
            </button>
            {episodes.length > 1 && (
              <button
                type="button"
                className="bunkai-tl-icon-btn danger"
                title="Удалить фазу"
                onClick={() => onRemoveEpisode?.(activeEpisodeIdx)}
              >
                <Trash2 size={12} />
              </button>
            )}
          </div>

          <div className="bunkai-timeline-bar__status">
            ФАЗА {String(activeEpisodeIdx + 1).padStart(2, '0')} / {String(episodes.length).padStart(2, '0')}
            {' · '}
            {timingSummary.curElapsed.toFixed(2)}s / {timingSummary.total.toFixed(2)}s
            {' · '}
            <span className="sync-ok">СИНХРОННО</span>
          </div>
        </div>

        <div className="bunkai-timeline-tracks">
          {/* Дорожка 1: Тори · Атака */}
          <div className="bunkai-track-row">
            <div className="bunkai-track-label">
              <span className="dot gold" /> Тори · Атака
            </div>
            <div className="bunkai-track-cells">
              {episodes.map((ep, idx) => {
                const isAct = idx === activeEpisodeIdx;
                return (
                  <button
                    key={`t-${idx}`}
                    type="button"
                    className={`bunkai-track-clip ${isAct ? 'active gold' : ''}`}
                    style={{ flex: Math.max(1, Number(ep.duration) || 2) }}
                    onClick={() => onSelectEpisode(idx)}
                  >
                    <span>{(ep.toriClip || 'oi_zuki').replace(/^tech_/, '').replace(/_/g, '-')}</span>
                    <small>{(Number(ep.duration) || 2).toFixed(1)}s</small>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Дорожка 2: Укэ · Защита */}
          <div className="bunkai-track-row">
            <div className="bunkai-track-label">
              <span className="dot red" /> Укэ · Защита
            </div>
            <div className="bunkai-track-cells">
              {episodes.map((ep, idx) => {
                const isAct = idx === activeEpisodeIdx;
                const ang = Number(ep.ukeEvasionAngleDeg || 0);
                return (
                  <button
                    key={`u-${idx}`}
                    type="button"
                    className={`bunkai-track-clip ${isAct ? 'active red' : ''}`}
                    style={{ flex: Math.max(1, Number(ep.duration) || 2) }}
                    onClick={() => onSelectEpisode(idx)}
                  >
                    <span>
                      {(ep.ukeClip || 'gedan_barai').replace(/^tech_/, '').replace(/_/g, '-')} ({ang > 0 ? `+${ang}` : ang}°)
                    </span>
                    <small>{(Number(ep.duration) || 2).toFixed(1)}s</small>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Дорожка 3: Укэ 2 / Контакт Кимэ */}
          <div className="bunkai-track-row">
            <div className="bunkai-track-label">
              <span className={`dot ${participantMode === '3-person' ? 'blue' : 'jade'}`} />
              {participantMode === '3-person' ? 'Укэ 2 · Фланг' : 'Контакт · Кимэ'}
            </div>
            <div className="bunkai-track-cells">
              {episodes.map((ep, idx) => {
                const isAct = idx === activeEpisodeIdx;
                const kimeSec = ((Number(ep.tContact) || 0.48) * (Number(ep.duration) || 2)).toFixed(2);
                return (
                  <button
                    key={`k-${idx}`}
                    type="button"
                    className={`bunkai-track-clip ${isAct ? 'active kime' : ''}`}
                    style={{ flex: Math.max(1, Number(ep.duration) || 2) }}
                    onClick={() => onSelectEpisode(idx)}
                  >
                    <span>
                      {participantMode === '3-person'
                        ? (ep.uke2Clip || 'фланг').replace(/^tech_/, '').replace(/_/g, '-')
                        : `◆ Кимэ ${kimeSec}s · ${Number(ep.combatDistance || 1.15).toFixed(2)}м`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </footer>

      {/* МОДАЛЬНОЕ ОКНО ПАРАМЕТРОВ ПУБЛИКАЦИИ И ШАБЛОНОВ */}
      {paramsOpen && (
        <div className="bunkai-ide-modal-backdrop" onClick={() => setParamsOpen(false)}>
          <div className="bunkai-ide-modal" onClick={(e) => e.stopPropagation()}>
            <div className="bunkai-ide-modal__head">
              <h3>Параметры Бункай и Сцена</h3>
              <button type="button" onClick={() => setParamsOpen(false)}><X size={16} /></button>
            </div>
            <div className="bunkai-ide-modal__body">
              <div className="bunkai-modal-grid2">
                <label>
                  <span>Ката Шотокан *</span>
                  <select value={form.kataId} onChange={onUpdateFormField('kataId')}>
                    <option value="">Выберите ката...</option>
                    {kataOptions.map((k) => (
                      <option key={k.Kata_ID} value={k.Kata_ID}>{k.Title}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Сложность</span>
                  <select value={form.difficulty} onChange={onUpdateFormField('difficulty')}>
                    <option value="beginner">Базовый уровень (Кю)</option>
                    <option value="intermediate">Средний (Коричневый пояс)</option>
                    <option value="advanced">Мастерский (Дан)</option>
                  </select>
                </label>
              </div>

              <label>
                <span>Название разбора Бункай *</span>
                <input
                  type="text"
                  placeholder="Напр.: Перехват Гэдан-барай от Ой-цуки"
                  value={form.title}
                  onChange={onUpdateFormField('title')}
                />
              </label>

              <label>
                <span>Биомеханическое описание / Заметка по фазе</span>
                <textarea
                  rows={2}
                  placeholder="Ключевой принцип ухода с линии атаки (Тай-сабаки) и контроля баланса..."
                  value={form.description}
                  onChange={onUpdateFormField('description')}
                />
              </label>

              <div className="bunkai-modal-grid2">
                <label>
                  <span>Практическое применение (Сёбу-хо)</span>
                  <input
                    type="text"
                    placeholder="Контроль локтя + контратака"
                    value={form.application}
                    onChange={onUpdateFormField('application')}
                  />
                </label>
                <label>
                  <span>Окружение 3D Додзё</span>
                  <select value={dojoVariant} onChange={(e) => setDojoVariant(e.target.value)}>
                    <option value="studio">Тёмная 3D Студия Будо (по умолчанию)</option>
                    <option value="hall">Традиционный зал Додзё с Сёдзи</option>
                  </select>
                </label>
              </div>

              <label>
                <span>URL видео-разбора (опционально)</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Film size={14} color="#9A9082" />
                  <input
                    type="url"
                    placeholder="https://..."
                    value={form.videoUrl}
                    onChange={onUpdateFormField('videoUrl')}
                  />
                </div>
              </label>

              <div className="bunkai-modal-template-row">
                <button
                  type="button"
                  className="bunkai-tl-tool-btn"
                  onClick={() => {
                    onLoadCanonicalTemplate();
                    setParamsOpen(false);
                  }}
                >
                  <Sparkles size={13} color="#D8AE56" /> Загрузить каноничный шаблон (Хэйан Шодан · 18 фаз)
                </button>
                <button
                  type="button"
                  className="bunkai-ide-publish-btn"
                  onClick={() => setParamsOpen(false)}
                >
                  <CheckCircle2 size={14} /> Готово
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ПОДТВЕРЖДЕНИЕ ВЫХОДА ПРИ НЕСОХРАНЁННЫХ ИЗМЕНЕНИЯХ */}
      {showExitModal && (
        <div className="bunkai-ide-modal-backdrop" onClick={onCloseExitModal}>
          <div className="bunkai-ide-modal" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="bunkai-ide-modal__head">
              <h3>Несохранённые изменения</h3>
              <button type="button" onClick={onCloseExitModal}><X size={16} /></button>
            </div>
            <div className="bunkai-ide-modal__body">
              <p style={{ margin: 0, color: '#C9BFB0', fontSize: '0.88rem', lineHeight: 1.5 }}>
                В студии есть несохранённые изменения фаз. Сохранить перед выходом в каталог?
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
                <button type="button" className="bunkai-tl-tool-btn" onClick={onConfirmExit}>
                  Выйти без сохранения
                </button>
                <button type="button" className="bunkai-ide-publish-btn" onClick={onSaveAndExit}>
                  Сохранить и выйти
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

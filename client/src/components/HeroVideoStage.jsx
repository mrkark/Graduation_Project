import { useState, useRef, useEffect, useCallback } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { HankoSeal } from './ui/JapaneseDecor';

const VIDEO_PHASES = [
  {
    id: 'gedan',
    start: 0,
    end: 2.1,
    code: '01 · ГЭДАН-БАРАЙ (下段払)',
    label: 'Выход из стойки Ёй и нижний сметяющий блок',
  },
  {
    id: 'oizuki',
    start: 2.1,
    end: 3.7,
    code: '02 · ОЙ-ЦУКИ · КИМЭ (極)',
    label: 'Прямой выпад кулаком с концентрацией импульса',
  },
  {
    id: 'kamae',
    start: 3.7,
    end: 10,
    code: '03 · КАМАЭ · ДЗАНСИН (構え)',
    label: 'Фиксация боевой стойки на дугах Эмбусэн',
  },
];

export default function HeroVideoStage() {
  const videoRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [phaseIdx, setPhaseIdx] = useState(0);

  const handleTimeUpdate = useCallback(() => {
    const vid = videoRef.current;
    if (!vid) return;
    const t = vid.currentTime || 0;
    const idx = VIDEO_PHASES.findIndex((p) => t >= p.start && t < p.end);
    if (idx !== -1) {
      setPhaseIdx((prev) => (prev !== idx ? idx : prev));
    }
  }, []);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (isPlaying) {
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  }, [isPlaying]);

  const handleSeekPhase = (idx) => {
    const vid = videoRef.current;
    const target = VIDEO_PHASES[idx];
    if (!vid || !target) return;
    vid.currentTime = target.start;
    setPhaseIdx(idx);
    if (!isPlaying) setIsPlaying(true);
  };

  const handleRestart = () => {
    const vid = videoRef.current;
    if (vid) {
      vid.currentTime = 0;
      vid.play().catch(() => {});
    }
    setPhaseIdx(0);
    setIsPlaying(true);
  };

  const currentPhase = VIDEO_PHASES[phaseIdx] || VIDEO_PHASES[0];

  return (
    <div className="hero-dojo__stage-box">
      <video
        ref={videoRef}
        className="hero-dojo__bg-img"
        src="/assets/budo/hero_kata_showcase.mp4"
        poster="/assets/budo/hero_kata_poster.jpg"
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        onTimeUpdate={handleTimeUpdate}
        aria-label="Видеодемонстрация ката и стойки Камаэ в светлом Додзё с золотыми дугами Эмбусэн"
      />

      {/* Тонкая рамка HUD без WebGL */}
      <svg className="hero-dojo__vector-hud" viewBox="0 0 632 424" fill="none" aria-hidden="true">
        <path d="M 24 44 L 24 24 L 44 24" stroke="#D8AE56" strokeOpacity="0.68" strokeWidth="1.5" />
        <path d="M 24 380 L 24 400 L 44 400" stroke="#D8AE56" strokeOpacity="0.68" strokeWidth="1.5" />
        <path d="M 588 400 L 608 400 L 608 380" stroke="#D8AE56" strokeOpacity="0.68" strokeWidth="1.5" />
      </svg>

      {/* Верхний левый бейдж */}
      <div className="hero-dojo__motion-tag">
        <span className="hero-dojo__motion-dot" />
        <span>ДОДЗЁ ШОТОКАН · КАТА → КАМАЭ</span>
      </div>

      {/* Верхний правый свиток Какедзику */}
      <div className="hero-dojo__kakejiku-plate" aria-label="Свиток Шотокан">
        <span>松濤館</span>
        <HankoSeal text="道" size="sm" variant="vermilion" shape="square" />
      </div>

      {/* Нижняя панель управления видео */}
      <div className="hero-dojo__motion-controls">
        <div className="hero-dojo__phase-pill">
          <div className="hero-dojo__phase-text">
            <strong>{currentPhase.code}</strong>
            <span>{currentPhase.label}</span>
          </div>
          <div
            className="hero-dojo__phase-progress"
            style={{ gridTemplateColumns: `repeat(${VIDEO_PHASES.length}, 1fr)` }}
          >
            {VIDEO_PHASES.map((ph, idx) => (
              <button
                key={ph.id}
                type="button"
                className={`hero-dojo__phase-seg ${idx === phaseIdx ? 'active' : idx < phaseIdx ? 'done' : ''}`}
                onClick={() => handleSeekPhase(idx)}
                title={ph.label}
              />
            ))}
          </div>
        </div>

        <div className="hero-dojo__motion-btns">
          <button
            type="button"
            className="hero-dojo__ctrl-icon-btn"
            onClick={() => setIsPlaying((p) => !p)}
            title={isPlaying ? 'Пауза' : 'Воспроизвести'}
          >
            {isPlaying ? <Pause size={13} /> : <Play size={13} />}
          </button>
          <button
            type="button"
            className="hero-dojo__ctrl-icon-btn"
            onClick={handleRestart}
            title="Смотреть сначала"
          >
            <RotateCcw size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}

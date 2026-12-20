import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { HankoSeal } from '../ui/JapaneseDecor';
import HeroSumiCanvas from './HeroSumiCanvas';

const KAMAE_PHASES = [
  {
    id: 'shizentai',
    start: 0,
    end: 0.72,
    jp: '01 · 自然体',
    title: 'Сидзэнтай',
    label: 'Свободная стойка готовности и дыхание',
  },
  {
    id: 'transition',
    start: 0.72,
    end: 3.45,
    jp: '02 · 移行',
    title: 'Выход',
    label: 'Плавный шаг в миги-камаэ и подъём гарда',
  },
  {
    id: 'kamae',
    start: 3.45,
    end: 9.0,
    jp: '03 · 右構え · 残心',
    title: 'Камаэ',
    label: 'Боевая готовность — фиксация стойки',
  },
];

function getReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * HeroKamaeMotion — non-Three.js hero motion graphics stage.
 * Pairs a pre-rendered Blender EEVEE sequence of the faceless obsidian karateka
 * stepping from Shizentai into Migi-Kamae (WebM + H.264 MP4 + JPG poster)
 * with a non-interactive Canvas 2D sumi-e overlay (ensō, kintsugi arcs, embusen).
 *
 * Zero Three.js / WebGL overhead on the landing route.
 * Fully respects prefers-reduced-motion and provides accessible Pause/Replay controls.
 */
export default function HeroKamaeMotion() {
  const videoRef = useRef(null);
  const [prefersReduced, setPrefersReduced] = useState(getReducedMotion);
  const [isPlaying, setIsPlaying] = useState(() => !getReducedMotion());
  const [phaseIdx, setPhaseIdx] = useState(() => (getReducedMotion() ? 2 : 0));
  const [videoReady, setVideoReady] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e) => {
      setPrefersReduced(e.matches);
      if (e.matches) {
        setIsPlaying(false);
        setPhaseIdx(2);
      }
    };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (prefersReduced || !isPlaying) {
      vid.pause();
    } else {
      vid.play().catch(() => {
        setIsPlaying(false);
      });
    }
  }, [isPlaying, prefersReduced]);

  const handleTimeUpdate = useCallback(() => {
    const vid = videoRef.current;
    if (!vid) return;
    const t = vid.currentTime || 0;
    const nextIdx = KAMAE_PHASES.findIndex((p) => t >= p.start && t < p.end);
    if (nextIdx !== -1) {
      setPhaseIdx((prev) => (prev !== nextIdx ? nextIdx : prev));
    }
  }, []);

  const handleSeek = (idx) => {
    const vid = videoRef.current;
    const target = KAMAE_PHASES[idx];
    if (!vid || !target) return;
    vid.currentTime = target.start + 0.05;
    setPhaseIdx(idx);
    if (!isPlaying && !prefersReduced) {
      setIsPlaying(true);
    }
  };

  const handleTogglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (isPlaying) {
      vid.pause();
      setIsPlaying(false);
    } else {
      setPrefersReduced(false);
      vid.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const handleRestart = () => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.currentTime = 0;
    setPhaseIdx(0);
    setPrefersReduced(false);
    vid.play().then(() => setIsPlaying(true)).catch(() => {});
  };

  const currentPhase = KAMAE_PHASES[phaseIdx] || KAMAE_PHASES[2];

  return (
    <figure className="hx-motion" aria-label="Анимация безличной модели каратэки: выход из сидзэнтай в стойку миги-камаэ">
      <div className="hx-motion__frame">
        <video
          ref={videoRef}
          className={`hx-motion__video ${videoReady ? 'is-ready' : ''}`}
          poster="/assets/budo/hero_kamae_poster.jpg"
          autoPlay={!prefersReduced}
          loop
          muted
          playsInline
          preload="metadata"
          width={960}
          height={696}
          onLoadedData={() => setVideoReady(true)}
          onTimeUpdate={handleTimeUpdate}
        >
          <source src="/assets/budo/hero_kamae_motion.webm" type="video/webm" />
          <source src="/assets/budo/hero_kamae_motion.mp4" type="video/mp4" />
        </video>

        {/* Subtle non-interactive sumi-e Canvas 2D layer (ensō, gold arcs, embusen dust) */}
        <HeroSumiCanvas className="hx-motion__canvas" paused={!isPlaying || prefersReduced} />
        <div className="hx-motion__grain" aria-hidden="true" />
        <div className="hx-motion__scrim" aria-hidden="true" />

        {/* Top-left editorial badge */}
        <div className="hx-motion__tag hx-motion__tag--tl" aria-hidden="true">
          <span className={`hx-motion__dot ${isPlaying ? 'is-live' : ''}`} />
          <span>Миги-камаэ · Motion</span>
        </div>

        {/* Top-right vertical calligraphy scroll */}
        <div className="hx-motion__scroll" aria-hidden="true">
          <span className="hx-motion__kanji-v">空手道</span>
          <HankoSeal text="道" size="sm" variant="vermilion" shape="square" />
        </div>

        {/* Subtle corner ticks */}
        <span className="hx-motion__corner hx-motion__corner--a" aria-hidden="true" />
        <span className="hx-motion__corner hx-motion__corner--b" aria-hidden="true" />

        {/* Accessible bottom overlay controls */}
        <div className="hx-motion__overlay-bar">
          <div className="hx-motion__phase-live">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentPhase.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.22 }}
                className="hx-motion__phase-text"
              >
                <strong>{currentPhase.jp}</strong>
                <span>{currentPhase.label}</span>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="hx-motion__controls">
            <button
              type="button"
              className="hx-motion__ctrl-btn"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? 'Пауза анимации стойки' : 'Воспроизвести анимацию стойки'}
              title={isPlaying ? 'Пауза' : 'Воспроизвести'}
            >
              {isPlaying ? <Pause size={14} /> : <Play size={14} />}
            </button>
            <button
              type="button"
              className="hx-motion__ctrl-btn"
              onClick={handleRestart}
              aria-label="Повторить выход в миги-камаэ"
              title="Повторить выход в миги-камаэ"
            >
              <RotateCcw size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Interactive 3-step caption strip */}
      <figcaption className="hx-motion__caption">
        {KAMAE_PHASES.map((ph, idx) => (
          <button
            key={ph.id}
            type="button"
            className={`hx-motion__phase-tab ${idx === phaseIdx ? 'is-active' : idx < phaseIdx ? 'is-done' : ''}`}
            onClick={() => handleSeek(idx)}
          >
            <span className="hx-motion__caption-k">{ph.jp}</span>
            <strong>{ph.title}</strong>
          </button>
        ))}
      </figcaption>
    </figure>
  );
}

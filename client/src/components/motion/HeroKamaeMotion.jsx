import { useState, useRef, useEffect } from 'react';
import { Play, Pause } from 'lucide-react';
import HeroSumiCanvas from './HeroSumiCanvas';

function getReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * HeroKamaeMotion — large, captionless, non-Three.js hero motion graphics stage.
 * Pure Blender EEVEE sequence (faceless charcoal-obsidian karateka entering migi-kamae
 * in a neutral dark charcoal + emerald-jade studio) paired with a subtle Canvas 2D layer.
 * Zero visible labels, pills, or phase captions. A single discrete Pause/Play toggle
 * appears only on hover or keyboard focus (WCAG 2.2.2), and prefers-reduced-motion is respected.
 */
export default function HeroKamaeMotion() {
  const videoRef = useRef(null);
  const [prefersReduced, setPrefersReduced] = useState(getReducedMotion);
  const [isPlaying, setIsPlaying] = useState(() => !getReducedMotion());
  const [videoReady, setVideoReady] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e) => {
      setPrefersReduced(e.matches);
      if (e.matches) setIsPlaying(false);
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
      vid.play().catch(() => setIsPlaying(false));
    }
  }, [isPlaying, prefersReduced]);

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

  return (
    <div
      className="hx-motion"
      role="img"
      aria-label="Безликая модель каратэки плавно выходит из свободной стойки в миги-камаэ"
    >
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
          width={1280}
          height={820}
          onLoadedData={() => setVideoReady(true)}
        >
          <source src="/assets/budo/hero_kamae_motion.webm" type="video/webm" />
          <source src="/assets/budo/hero_kamae_motion.mp4" type="video/mp4" />
        </video>

        <HeroSumiCanvas className="hx-motion__canvas" paused={!isPlaying || prefersReduced} />
        <div className="hx-motion__scrim" aria-hidden="true" />

        <button
          type="button"
          className="hx-motion__discrete-ctrl"
          onClick={handleTogglePlay}
          aria-label={isPlaying ? 'Пауза анимации' : 'Воспроизвести анимацию'}
          title={isPlaying ? 'Пауза' : 'Воспроизвести'}
        >
          {isPlaying ? <Pause size={14} /> : <Play size={14} />}
        </button>
      </div>
    </div>
  );
}

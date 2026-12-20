import { useEffect, useRef } from 'react';

/**
 * HeroSumiCanvas — non-interactive 2D motion graphics for the home hero.
 * Pure Canvas 2D (no Three.js, no pointer handlers, no controls): animated enso
 * brush arc, kintsugi gold energy ring, embusen compass path and drifting dust.
 * Respects prefers-reduced-motion by drawing one calm static frame.
 */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function rnd() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export default function HeroSumiCanvas({ className = '', paused = false }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const reduceMotion = paused || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    const start = performance.now();

    const rnd = mulberry32(2604);
    const dust = Array.from({ length: 46 }, () => ({
      x: rnd(),
      y: rnd(),
      r: 0.7 + rnd() * 1.9,
      speed: 0.006 + rnd() * 0.018,
      sway: 0.012 + rnd() * 0.035,
      phase: rnd() * Math.PI * 2,
      alpha: 0.16 + rnd() * 0.5,
      warm: rnd() > 0.32,
    }));
    const brushMarks = Array.from({ length: 9 }, (_, i) => ({
      offset: (i - 4) * 2.4,
      alpha: 0.05 + rnd() * 0.08,
      width: 0.7 + rnd() * 1.5,
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };

    const draw = (now) => {
      const t = reduceMotion ? 0.35 : Math.max(0, (now - start) / 1000);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.44;
      const baseR = Math.min(width * 0.34, height * 0.39);
      if (baseR < 10) return;

      // 1. Deep Aizome indigo wash behind the figure
      const wash = ctx.createRadialGradient(cx, cy, baseR * 0.12, cx, cy, baseR * 1.95);
      wash.addColorStop(0, 'rgba(72, 114, 170, 0.16)');
      wash.addColorStop(0.42, 'rgba(32, 56, 92, 0.10)');
      wash.addColorStop(0.75, 'rgba(201, 59, 50, 0.022)');
      wash.addColorStop(1, 'rgba(11, 16, 23, 0)');
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, width, height);

      // 2. Ensō — living sumi-e brush circle (slowly breathes, never controlled by cursor)
      const breathe = 1 + Math.sin(t * 0.35) * 0.018;
      const ensoR = baseR * breathe;
      const rot = t * 0.055;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      brushMarks.forEach((mark, idx) => {
        const arcStart = -Math.PI * 0.62 + idx * 0.025;
        const arcLen = Math.PI * (1.48 + Math.sin(t * 0.22 + idx) * 0.05);
        const r = ensoR + mark.offset * (baseR / 170);
        ctx.beginPath();
        ctx.arc(0, 0, r, arcStart, arcStart + arcLen);
        ctx.lineCap = 'round';
        ctx.lineWidth = (baseR * 0.028) * mark.width;
        ctx.strokeStyle = idx < 6
          ? `rgba(238, 242, 246, ${mark.alpha * 0.55})`
          : `rgba(201, 59, 50, ${mark.alpha * 0.95})`;
        ctx.stroke();
      });
      // dry-brush tail at the gap of the enso
      const tailAngle = -Math.PI * 0.62 - 0.05;
      ctx.beginPath();
      ctx.arc(0, 0, ensoR * 1.015, tailAngle, tailAngle + 0.16);
      ctx.lineWidth = baseR * 0.045;
      ctx.strokeStyle = 'rgba(238, 242, 246, 0.07)';
      ctx.stroke();
      ctx.restore();

      // 3. Kintsugi energy arcs — thin gold lines orbiting slowly with breathing opacity
      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalCompositeOperation = 'lighter';
      const arcs = [
        { r: baseR * 1.22, start: -0.35, len: 1.45, speed: 0.085, width: 1.4, alpha: 0.42 },
        { r: baseR * 1.36, start: 1.2, len: 0.85, speed: -0.06, width: 0.9, alpha: 0.26 },
        { r: baseR * 0.84, start: 2.15, len: 0.7, speed: 0.11, width: 0.8, alpha: 0.22 },
      ];
      arcs.forEach((a, i) => {
        const pulse = 0.72 + 0.28 * Math.sin(t * 0.55 + i * 1.7);
        const a0 = a.start + t * a.speed;
        const grad = ctx.createLinearGradient(-a.r, -a.r, a.r, a.r);
        grad.addColorStop(0, `rgba(111, 149, 198, 0)`);
        grad.addColorStop(0.35, `rgba(220, 231, 243, ${a.alpha * pulse})`);
        grad.addColorStop(0.72, `rgba(92, 134, 186, ${a.alpha * pulse * 0.85})`);
        grad.addColorStop(1, `rgba(111, 149, 198, 0)`);
        ctx.beginPath();
        ctx.arc(0, 0, a.r, a0, a0 + a.len);
        ctx.lineCap = 'round';
        ctx.lineWidth = a.width;
        ctx.strokeStyle = grad;
        ctx.shadowColor = 'rgba(92, 134, 186, 0.55)';
        ctx.shadowBlur = 12;
        ctx.stroke();
      });
      ctx.restore();

      // 4. Embusen compass path — outer cardinal diamond framing the stance (clear of head/face)
      const rx = Math.min(width * 0.41, height * 0.52);
      const ryTop = cy - height * 0.06;
      const ryBot = height * 0.88 - cy;
      const points = [
        { x: cx, y: cy - ryTop },      // Сёмэн (над головой)
        { x: cx + rx, y: cy },         // Миги
        { x: cx, y: cy + ryBot },      // Усиро (ниже стоп)
        { x: cx - rx, y: cy },         // Хидари
      ];
      ctx.save();
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = 'rgba(156, 177, 201, 0.14)';
      ctx.beginPath();
      points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.stroke();

      // traveling light along the embusen perimeter
      const trace = ((t * 0.11) % 1 + 1) % 1;
      const seg = Math.min(3, Math.max(0, Math.floor(trace * 4)));
      const local = Math.min(1, Math.max(0, trace * 4 - seg));
      const p0 = points[seg];
      const p1 = points[(seg + 1) % 4];
      const lx = p0.x + (p1.x - p0.x) * local;
      const ly = p0.y + (p1.y - p0.y) * local;
      const trail = ctx.createRadialGradient(lx, ly, 0, lx, ly, 36);
      trail.addColorStop(0, 'rgba(220, 231, 243, 0.42)');
      trail.addColorStop(0.35, 'rgba(156, 177, 201, 0.14)');
      trail.addColorStop(1, 'rgba(156, 177, 201, 0)');
      ctx.fillStyle = trail;
      ctx.beginPath();
      ctx.arc(lx, ly, 36, 0, Math.PI * 2);
      ctx.fill();

      points.forEach((p, i) => {
        if (i === 0) return; // keep upper center clear over the faceless mannequin head across aspect ratios
        const isLit = i === seg || i === (seg + 1) % 4;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = isLit ? 'rgba(156, 177, 201, 0.72)' : 'rgba(17, 24, 34, 0.85)';
        ctx.strokeStyle = isLit ? 'rgba(220, 231, 243, 0.65)' : 'rgba(156, 177, 201, 0.30)';
        ctx.lineWidth = 1;
        const size = 4;
        ctx.fillRect(-size / 2, -size / 2, size, size);
        ctx.strokeRect(-size / 2, -size / 2, size, size);
        ctx.restore();
      });
      ctx.restore();

      // 5. Gold / washi dust drifting slowly upward (clamped loop)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      dust.forEach((d) => {
        const yy = ((d.y - t * d.speed) % 1 + 1) % 1;
        const xx = d.x + Math.sin(t * d.sway + d.phase) * 0.018;
        const px = xx * width;
        const py = yy * height;
        const twinkle = 0.55 + 0.45 * Math.sin(t * 0.8 + d.phase);
        ctx.beginPath();
        ctx.arc(px, py, d.r, 0, Math.PI * 2);
        ctx.fillStyle = d.warm
          ? `rgba(180, 201, 224, ${d.alpha * twinkle * 0.85})`
          : `rgba(238, 242, 246, ${d.alpha * twinkle * 0.42})`;
        ctx.fill();
      });
      ctx.restore();

      // 6. Subtle drifting ink particles on the left for depth
      ctx.save();
      for (let i = 0; i < 8; i += 1) {
        const px = width * ((i * 0.137 + 0.06) % 0.38) + Math.sin(t * 0.12 + i) * 14;
        const py = height * (((i * 0.219 + t * 0.004) % 1));
        const rr = 26 + (i % 3) * 18;
        const g = ctx.createRadialGradient(px, py, 0, px, py, rr);
        g.addColorStop(0, 'rgba(238, 242, 246, 0.025)');
        g.addColorStop(1, 'rgba(238, 242, 246, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, rr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const loop = (now) => {
      draw(now);
      rafId = window.requestAnimationFrame(loop);
    };

    resize();
    const observer = new ResizeObserver(() => {
      resize();
      if (reduceMotion) draw(performance.now());
    });
    observer.observe(canvas);

    if (reduceMotion) {
      draw(performance.now());
    } else {
      rafId = window.requestAnimationFrame(loop);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [paused]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}

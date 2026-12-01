'use client';

import { useEffect, useRef } from 'react';

export type BackdropMood = 'lobby' | 'arena' | 'calm';

interface AmbientArenaBackdropProps {
  mood?: BackdropMood;
}

const MOOD_COLORS: Record<
  BackdropMood,
  {
    primary: string;
    secondary: string;
    grid: string;
    horizon: string;
  }
> = {
  lobby: {
    primary: 'rgba(16, 185, 129, 0.32)', // emerald
    secondary: 'rgba(56, 189, 248, 0.24)', // sky
    grid: 'rgba(56, 189, 248, 0.16)',
    horizon: 'rgba(16, 185, 129, 0.14)',
  },
  arena: {
    primary: 'rgba(244, 63, 94, 0.28)', // rose
    secondary: 'rgba(56, 189, 248, 0.28)', // sky
    grid: 'rgba(251, 191, 36, 0.15)',
    horizon: 'rgba(244, 63, 94, 0.14)',
  },
  calm: {
    primary: 'rgba(56, 189, 248, 0.1)',
    secondary: 'rgba(148, 163, 184, 0.08)',
    grid: 'rgba(148, 163, 184, 0.06)',
    horizon: 'rgba(56, 189, 248, 0.05)',
  },
};

interface Ember {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
  isPrimary: boolean;
}

export default function AmbientArenaBackdrop({ mood = 'lobby' }: AmbientArenaBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const moodRef = useRef<BackdropMood>(mood);

  useEffect(() => {
    moodRef.current = mood;
  }, [mood]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let frame = 0;
    let width = 0;
    let height = 0;
    let lastDraw = 0;

    const embers: Ember[] = Array.from({ length: 34 }, (_, idx) => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.2 + (idx % 4) * 0.65,
      vy: 0.025 + (idx % 5) * 0.012,
      vx: ((idx % 3) - 1) * 0.008,
      alpha: 0.22 + (idx % 5) * 0.12,
      isPrimary: idx % 2 === 0,
    }));

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      width = w;
      height = h;
      canvas.width = w;
      canvas.height = h;
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const drawFrame = (nowMs: number) => {
      frame = requestAnimationFrame(drawFrame);

      // Cap at ~30fps so background loop uses minimal battery & CPU alongside WebGL
      if (!reducedMotion && nowMs - lastDraw < 32) return;
      const dt = lastDraw === 0 ? 0.032 : Math.min((nowMs - lastDraw) / 1000, 0.1);
      lastDraw = nowMs;

      const t = nowMs * 0.001;
      const palette = MOOD_COLORS[moodRef.current];

      ctx.clearRect(0, 0, width, height);

      // Top atmospheric glow spots
      const leftGlow = ctx.createRadialGradient(
        width * 0.18,
        height * 0.15,
        0,
        width * 0.18,
        height * 0.15,
        Math.max(width, height) * 0.45
      );
      leftGlow.addColorStop(0, palette.secondary);
      leftGlow.addColorStop(1, 'rgba(11, 17, 32, 0)');
      ctx.fillStyle = leftGlow;
      ctx.fillRect(0, 0, width, height);

      const rightGlow = ctx.createRadialGradient(
        width * 0.84,
        height * 0.22,
        0,
        width * 0.84,
        height * 0.22,
        Math.max(width, height) * 0.42
      );
      rightGlow.addColorStop(0, palette.primary);
      rightGlow.addColorStop(1, 'rgba(11, 17, 32, 0)');
      ctx.fillStyle = rightGlow;
      ctx.fillRect(0, 0, width, height);

      // Perspective cyber-grid floor scrolling continuously toward viewer
      const horizonY = height * 0.62;
      const horizonGlow = ctx.createLinearGradient(0, horizonY - 80, 0, horizonY + 120);
      horizonGlow.addColorStop(0, 'rgba(11, 17, 32, 0)');
      horizonGlow.addColorStop(0.5, palette.horizon);
      horizonGlow.addColorStop(1, 'rgba(11, 17, 32, 0)');
      ctx.fillStyle = horizonGlow;
      ctx.fillRect(0, horizonY - 80, width, 200);

      ctx.save();
      ctx.strokeStyle = palette.grid;
      ctx.lineWidth = 1;

      const vanishX = width * 0.5;
      const floorH = height - horizonY;
      const verticalLines = 14;
      for (let i = -verticalLines; i <= verticalLines; i += 1) {
        const bottomX = vanishX + (i / verticalLines) * width * 1.4;
        ctx.beginPath();
        ctx.moveTo(vanishX + i * 16, horizonY);
        ctx.lineTo(bottomX, height);
        ctx.stroke();
      }

      const speed = reducedMotion ? 0 : 0.45;
      const scrollOffset = (t * speed) % 1;
      const horizontalLines = 10;
      for (let j = 0; j < horizontalLines; j += 1) {
        const progress = (j + scrollOffset) / horizontalLines;
        const curved = progress * progress; // perspective foreshortening
        const y = horizonY + curved * floorH;
        ctx.globalAlpha = 0.25 + curved * 0.75;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      ctx.restore();

      // Rising luminous particles
      if (moodRef.current !== 'calm') {
        for (let i = 0; i < embers.length; i += 1) {
          const ember = embers[i];
          if (!reducedMotion) {
            ember.y -= ember.vy * dt;
            ember.x += (ember.vx + Math.sin(t * 1.2 + i) * 0.004) * dt;
            if (ember.y < -0.05) {
              ember.y = 1.04;
              ember.x = Math.random();
            }
            if (ember.x < -0.05) ember.x = 1.04;
            if (ember.x > 1.05) ember.x = -0.04;
          }

          ctx.fillStyle = ember.isPrimary ? palette.primary : palette.secondary;
          ctx.globalAlpha = ember.alpha;
          ctx.beginPath();
          ctx.arc(ember.x * width, ember.y * height, ember.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    };

    if (reducedMotion) {
      drawFrame(0);
      cancelAnimationFrame(frame);
    } else {
      frame = requestAnimationFrame(drawFrame);
    }

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full opacity-90"
    />
  );
}

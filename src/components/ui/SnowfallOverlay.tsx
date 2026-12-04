import React, { useEffect, useRef } from 'react';

interface SnowfallOverlayProps {
  active: boolean;
  theme: 'dark' | 'light';
}

interface Flake {
  x: number;
  y: number;
  r: number;
  speedY: number;
  speedX: number;
  opacity: number;
  swayPhase: number;
}

export function SnowfallOverlay({ active, theme }: SnowfallOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motionQuery.matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const count = width < 640 ? 28 : 48;
    const flakes: Flake[] = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.2 + Math.random() * 2.4,
      speedY: 0.35 + Math.random() * 0.65,
      speedX: -0.2 + Math.random() * 0.4,
      opacity: 0.18 + Math.random() * 0.35,
      swayPhase: Math.random() * Math.PI * 2,
    }));

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        f.swayPhase += 0.012;
        f.y += f.speedY;
        f.x += f.speedX + Math.sin(f.swayPhase) * 0.25;

        if (f.y > height + 6) {
          f.y = -6;
          f.x = Math.random() * width;
        }
        if (f.x > width + 6) f.x = -6;
        if (f.x < -6) f.x = width + 6;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle =
          theme === 'dark'
            ? `rgba(226, 238, 255, ${f.opacity})`
            : `rgba(100, 145, 200, ${f.opacity * 0.85})`;
        ctx.fill();
      }
      animId = window.requestAnimationFrame(draw);
    };

    animId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [active, theme]);

  if (!active) return null;

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 right-0 h-[3px] z-50 bg-gradient-to-r from-emerald-600 via-amber-400 to-rose-600 opacity-85"
      />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-20"
      />
    </>
  );
}

import React, { useEffect, useRef } from 'react';
import { WeatherData } from '../types';

export type SeasonMode = 'auto' | 'winter' | 'spring' | 'summer' | 'autumn' | 'rain';
export type ActiveSeason = Exclude<SeasonMode, 'auto'>;

export function resolveActiveSeason(mode: SeasonMode, weather: WeatherData | null): ActiveSeason {
  if (mode !== 'auto') return mode;
  if (weather?.condition === 'rain' || weather?.condition === 'storm') return 'rain';
  if (weather?.condition === 'snow' || (weather && weather.tempC <= 13)) return 'winter';
  if (weather && weather.tempC >= 27) return 'summer';

  const month = new Date().getMonth(); // 0 = Jan, 11 = Dec
  if (month === 11 || month <= 1) return 'winter';
  if (month >= 2 && month <= 4) return 'spring';
  if (month >= 5 && month <= 7) return 'summer';
  return 'autumn';
}

export const SEASON_LABELS: Record<SeasonMode, string> = {
  auto: 'Auto',
  winter: 'Invierno',
  spring: 'Primavera',
  summer: 'Verano',
  autumn: 'Otoño',
  rain: 'Lluvia',
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  angle: number;
  spin: number;
  burst?: boolean;
  life?: number;
  maxLife?: number;
}

interface SeasonalEffectsProps {
  season: ActiveSeason;
  enabled: boolean;
}

export const SeasonalEffects: React.FC<SeasonalEffectsProps> = ({ season, enabled }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);

  useEffect(() => {
    if (!enabled) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const count = season === 'rain' ? 38 : 26;
    const makeAmbient = (randomY: boolean): Particle => {
      if (season === 'rain') {
        return {
          x: Math.random() * width,
          y: randomY ? Math.random() * height : -20,
          vx: -1.4 - Math.random() * 0.8,
          vy: 7 + Math.random() * 5,
          size: 8 + Math.random() * 10,
          alpha: 0.16 + Math.random() * 0.24,
          angle: 0,
          spin: 0,
        };
      }
      if (season === 'summer') {
        return {
          x: Math.random() * width,
          y: randomY ? Math.random() * height : height + 10,
          vx: (Math.random() - 0.5) * 0.45,
          vy: -0.35 - Math.random() * 0.55,
          size: 1.8 + Math.random() * 2.6,
          alpha: 0.2 + Math.random() * 0.35,
          angle: Math.random() * Math.PI * 2,
          spin: 0.02,
        };
      }
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -16,
        vx: (Math.random() - 0.5) * 0.65,
        vy: 0.55 + Math.random() * 0.9,
        size: season === 'winter' ? 2 + Math.random() * 3.4 : 3.5 + Math.random() * 4,
        alpha: 0.22 + Math.random() * 0.42,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.03,
      };
    };

    particlesRef.current = Array.from({ length: count }, () => makeAmbient(true));

    // Spawn frost / seasonal micro-crystals near whatever input the user is typing in
    const spawnTypingSpark = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return;
      const rect = target.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const burstCount = 3;
      for (let i = 0; i < burstCount; i++) {
        const edgeX = rect.left + Math.random() * rect.width;
        const edgeY = Math.random() > 0.5 ? rect.top + 2 : rect.bottom - 2;
        particlesRef.current.push({
          x: edgeX,
          y: edgeY,
          vx: (Math.random() - 0.5) * 1.4,
          vy: season === 'summer' ? -0.9 - Math.random() * 0.8 : 0.4 + Math.random() * 0.9,
          size: 2.2 + Math.random() * 2.6,
          alpha: 0.85,
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.08,
          burst: true,
          life: 0,
          maxLife: 34 + Math.random() * 18,
        });
      }
      if (particlesRef.current.length > 90) {
        particlesRef.current = particlesRef.current.slice(-90);
      }
    };

    const handleInput = (e: Event) => spawnTypingSpark(e.target);
    const handleFocusIn = (e: FocusEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        spawnTypingSpark(e.target);
      }
    };

    document.addEventListener('input', handleInput, true);
    document.addEventListener('focusin', handleFocusIn, true);

    let rafId = 0;
    const drawSnowflake = (x: number, y: number, r: number, angle: number, alpha: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.strokeStyle = `rgba(214, 240, 255, ${alpha})`;
      ctx.lineWidth = 1.1;
      for (let k = 0; k < 3; k++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(-r, 0);
        ctx.lineTo(r, 0);
        ctx.stroke();
      }
      ctx.restore();
    };

    const render = () => {
      if (document.hidden) {
        rafId = requestAnimationFrame(render);
        return;
      }
      ctx.clearRect(0, 0, width, height);

      const next: Particle[] = [];
      for (const p of particlesRef.current) {
        p.x += p.vx;
        p.y += p.vy;
        p.angle += p.spin;

        if (p.burst) {
          p.life = (p.life ?? 0) + 1;
          const maxLife = p.maxLife ?? 40;
          if (p.life >= maxLife) continue;
          const fade = p.alpha * (1 - p.life / maxLife);
          if (season === 'winter') {
            drawSnowflake(p.x, p.y, p.size * 1.4, p.angle, fade);
          } else {
            ctx.fillStyle =
              season === 'rain'
                ? `rgba(110, 139, 255, ${fade})`
                : season === 'autumn'
                ? `rgba(255, 107, 66, ${fade})`
                : season === 'spring'
                ? `rgba(168, 85, 247, ${fade})`
                : `rgba(253, 224, 71, ${fade})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
          }
          next.push(p);
          continue;
        }

        if (season === 'summer') {
          p.x += Math.sin(p.angle) * 0.25;
          if (p.y < -12) {
            Object.assign(p, makeAmbient(false));
          }
        } else if (p.y > height + 16 || p.x < -20 || p.x > width + 20) {
          Object.assign(p, makeAmbient(false));
        }

        if (season === 'winter') {
          if (p.size > 3.6) {
            drawSnowflake(p.x, p.y, p.size, p.angle, p.alpha * 0.85);
          } else {
            ctx.fillStyle = `rgba(224, 244, 255, ${p.alpha})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * 0.55, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (season === 'rain') {
          ctx.strokeStyle = `rgba(110, 139, 255, ${p.alpha})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + p.vx * 1.4, p.y + p.size);
          ctx.stroke();
        } else if (season === 'autumn') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.fillStyle =
            p.size > 5.5
              ? `rgba(255, 107, 66, ${p.alpha})`
              : `rgba(245, 180, 65, ${p.alpha})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 0.85, p.size * 0.42, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (season === 'spring') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.fillStyle =
            p.size > 5.5
              ? `rgba(244, 168, 212, ${p.alpha})`
              : `rgba(168, 85, 247, ${p.alpha * 0.85})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 0.7, p.size * 0.4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          // summer golden motes
          ctx.fillStyle = `rgba(253, 212, 95, ${p.alpha})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }

        next.push(p);
      }

      particlesRef.current = next;
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('input', handleInput, true);
      document.removeEventListener('focusin', handleFocusIn, true);
    };
  }, [season, enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-20 pointer-events-none"
    />
  );
};

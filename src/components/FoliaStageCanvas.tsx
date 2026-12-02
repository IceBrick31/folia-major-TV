import { useEffect, useRef } from 'react';
import type { LyricTheme, PerformanceMode } from '../shared/types';

interface FoliaStageCanvasProps {
  theme: LyricTheme;
  palette: [string, string, string];
  isPlaying: boolean;
  performanceMode: PerformanceMode;
  activeLineIndex: number;
  lineProgress: number; // 0..1 across current line
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  hueShift: number;
}

interface Star3D {
  x: number;
  y: number;
  z: number;
  size: number;
}

/**
 * Dedicated lightweight 24fps Folia-Major PV visual effects canvas:
 * - 流光 (fluid / Lumiere): flowing luminous silk light-trails + comet glow head + golden sparks
 * - 浮名 (float / Fume): kinetic architectural hairlines, rotating orbital arcs & drifting poster dust
 * - 镜台 (mirror / Diorama): 3D flying point-cloud starfield + perspective mirror horizon floor grid
 * Automatically disabled in low-spec Android 5.0 TV mode for guaranteed 60fps.
 */
export function FoliaStageCanvas({
  theme,
  palette,
  isPlaying,
  performanceMode,
  activeLineIndex,
  lineProgress,
}: FoliaStageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressRef = useRef(lineProgress);
  const lineIdxRef = useRef(activeLineIndex);
  progressRef.current = lineProgress;
  lineIdxRef.current = activeLineIndex;

  useEffect(() => {
    if (performanceMode === 'low') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const W = 720;
    const H = 450;
    canvas.width = W;
    canvas.height = H;

    // Seed deterministic sparks for 流光 / 浮名
    const sparks: Spark[] = Array.from({ length: 42 }, (_, i) => ({
      x: ((i * 73) % 100) / 100 * W,
      y: ((i * 41 + 17) % 100) / 100 * H,
      vx: 0.35 + ((i * 19) % 10) * 0.08,
      vy: (((i * 29) % 11) - 5) * 0.04,
      size: 1.0 + ((i * 13) % 5) * 0.55,
      alpha: 0.2 + ((i * 7) % 6) * 0.1,
      hueShift: i % 3,
    }));

    // Seed 3D point-cloud stars for 镜台 (Diorama)
    const stars: Star3D[] = Array.from({ length: 84 }, (_, i) => ({
      x: (((i * 97) % 200) - 100) * 4.2,
      y: (((i * 53) % 140) - 85) * 2.8,
      z: 80 + ((i * 37) % 920),
      size: 0.9 + (i % 4) * 0.45,
    }));

    let phase = 0;
    let rafId = 0;

    const drawFluidLumiere = () => {
      ctx.clearRect(0, 0, W, H);
      const prog = progressRef.current;

      // 1. Flowing luminous silk light ribbons (流光光轨)
      const ribbons = [
        { yBase: H * 0.48, amp: 24, freq: 0.0065, speed: 1.0, width: 2.2, color: palette[0], alpha: 0.55 },
        { yBase: H * 0.52, amp: 32, freq: 0.0052, speed: -0.78, width: 1.4, color: '#FFF4DC', alpha: 0.42 },
        { yBase: H * 0.45, amp: 18, freq: 0.008, speed: 0.62, width: 1.2, color: palette[1], alpha: 0.48 },
      ];

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (const r of ribbons) {
        ctx.beginPath();
        for (let x = 0; x <= W; x += 14) {
          const y =
            r.yBase +
            Math.sin(x * r.freq + phase * r.speed) * r.amp +
            Math.cos(x * r.freq * 0.6 - phase * 0.5) * (r.amp * 0.45);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        const grad = ctx.createLinearGradient(0, 0, W, 0);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(Math.max(0.08, Math.min(0.85, prog * 0.8 + 0.1)), r.color);
        grad.addColorStop(Math.min(0.98, prog * 0.8 + 0.25), '#FFFFFF');
        grad.addColorStop(1, 'rgba(255,255,255,0)');

        ctx.strokeStyle = grad;
        ctx.lineWidth = r.width;
        ctx.globalAlpha = r.alpha;
        ctx.stroke();
      }

      // 2. Comet light-head sweep gliding smoothly beneath the sung syllable
      const headX = W * (0.14 + prog * 0.72);
      const headY = H * 0.49 + Math.sin(phase * 1.1) * 8;
      const flare = ctx.createRadialGradient(headX, headY, 0, headX, headY, 96);
      flare.addColorStop(0, 'rgba(255, 244, 214, 0.52)');
      flare.addColorStop(0.35, `${palette[0]}44`);
      flare.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = flare;
      ctx.fillRect(headX - 96, headY - 96, 192, 192);

      // 3. Floating luminous light motes trailing across the stage
      for (const s of sparks) {
        if (isPlaying && !prefersReduced) {
          s.x += s.vx;
          s.y += s.vy + Math.sin(phase + s.x * 0.02) * 0.12;
          if (s.x > W + 12) {
            s.x = -12;
            s.y = H * 0.2 + ((s.y * 1.37) % (H * 0.6));
          }
        }
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fillStyle = s.hueShift === 0 ? '#FFF6E0' : s.hueShift === 1 ? palette[0] : '#FFFFFF';
        ctx.globalAlpha = s.alpha * (0.65 + 0.35 * Math.sin(phase * 1.6 + s.x * 0.04));
        ctx.fill();
      }
      ctx.restore();
    };

    const drawFloatFume = () => {
      ctx.clearRect(0, 0, W, H);
      const lineIdx = lineIdxRef.current;
      const cx = W * (lineIdx % 2 === 0 ? 0.54 : 0.46);
      const cy = H * 0.48;

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Architectural orbital ring + subtle editorial crosshairs
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(cx, cy, 148 + Math.sin(phase * 0.6) * 6, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating dashed orbital arc
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(phase * 0.14);
      ctx.strokeStyle = `${palette[0]}88`;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([28, 18, 6, 18]);
      ctx.beginPath();
      ctx.arc(0, 0, 174, 0, Math.PI * 1.65);
      ctx.stroke();
      ctx.restore();

      // Diagonal kinetic editorial accent rule
      ctx.strokeStyle = 'rgba(255, 245, 224, 0.12)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(W * 0.08, H * 0.82);
      ctx.lineTo(W * 0.34, H * 0.16);
      ctx.stroke();

      // Soft drifting ambient dust
      for (let i = 0; i < 24; i++) {
        const s = sparks[i];
        if (isPlaying && !prefersReduced) {
          s.y -= 0.25;
          if (s.y < -8) s.y = H + 8;
        }
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * 0.85, 0, Math.PI * 2);
        ctx.fillStyle = '#FFF5E4';
        ctx.globalAlpha = s.alpha * 0.55;
        ctx.fill();
      }
      ctx.restore();
    };

    const drawMirrorDiorama = () => {
      ctx.clearRect(0, 0, W, H);
      const horizonY = H * 0.63;
      const vanishX = W * 0.5 + Math.sin(phase * 0.38) * 34;

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // 1. 3D Perspective Mirror Horizon Glow
      const horizonGlow = ctx.createRadialGradient(
        vanishX,
        horizonY,
        4,
        vanishX,
        horizonY,
        W * 0.56
      );
      horizonGlow.addColorStop(0, 'rgba(255, 240, 212, 0.32)');
      horizonGlow.addColorStop(0.32, `${palette[0]}3A`);
      horizonGlow.addColorStop(0.7, `${palette[1]}18`);
      horizonGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = horizonGlow;
      ctx.fillRect(0, 0, W, H);

      // 2. Perspective 3D Mirror Floor Grid (镜台空间地面与景深线)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 0.75;

      // Horizon baseline
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(W, horizonY);
      ctx.stroke();

      // Horizontal depth lines gliding forward toward viewer
      const gridRows = 9;
      const zScroll = (phase * 0.65) % 1;
      for (let i = 0; i < gridRows; i++) {
        const t = (i + zScroll) / gridRows;
        const y = horizonY + Math.pow(t, 2.2) * (H - horizonY);
        ctx.globalAlpha = 0.08 + t * 0.2;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      // Radiating perspective rails from vanishing point
      ctx.globalAlpha = 0.14;
      for (let i = -7; i <= 7; i++) {
        const bottomX = vanishX + i * 96;
        ctx.beginPath();
        ctx.moveTo(vanishX, horizonY);
        ctx.lineTo(bottomX, H);
        ctx.stroke();
      }

      // 3. Flying 3D Point-Cloud / Starfield rushing softly past camera
      const focal = 260;
      const speedZ = isPlaying && !prefersReduced ? 3.2 : 0.7;
      for (const st of stars) {
        st.z -= speedZ;
        if (st.z <= 24) {
          st.z = 960;
        }
        const sx = vanishX + (st.x / st.z) * focal;
        const sy = horizonY - 40 + (st.y / st.z) * focal;
        if (sx < -10 || sx > W + 10 || sy < -10 || sy > H + 10) continue;

        const depthFactor = Math.max(0.1, Math.min(1, 1 - st.z / 960));
        const r = Math.max(0.6, st.size * depthFactor * 2.1);

        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fillStyle = depthFactor > 0.65 ? '#FFF7E6' : palette[0];
        ctx.globalAlpha = depthFactor * 0.72;
        ctx.fill();

        // Subtle mirror reflection of bright stars below horizon
        if (sy < horizonY && depthFactor > 0.45) {
          const mirrorY = horizonY + (horizonY - sy) * 0.45;
          if (mirrorY < H) {
            ctx.beginPath();
            ctx.arc(sx, mirrorY, r * 0.85, 0, Math.PI * 2);
            ctx.globalAlpha = depthFactor * 0.24;
            ctx.fill();
          }
        }
      }

      ctx.restore();
    };

    const render = () => {
      if (theme === 'fluid') drawFluidLumiere();
      else if (theme === 'float') drawFloatFume();
      else drawMirrorDiorama();
    };

    render();
    if (prefersReduced) return;

    let last = performance.now();
    let lastDraw = last;
    const loop = (now: number) => {
      if (now - lastDraw >= 40) {
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        lastDraw = now;
        phase += dt * (isPlaying ? 1.15 : 0.3);
        render();
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [theme, palette, isPlaying, performanceMode]);

  if (performanceMode === 'low') {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="folia-pv-canvas"
      className="fixed inset-0 z-10 w-full h-full object-cover pointer-events-none"
    />
  );
}

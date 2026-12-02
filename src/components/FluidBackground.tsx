import { useEffect, useRef } from 'react';
import type { PerformanceMode } from '../shared/types';

interface FluidBackgroundProps {
  coverUrl?: string;
  palette: [string, string, string];
  performanceMode: PerformanceMode;
  isPlaying: boolean;
  immersive?: boolean;
}

/**
 * Folia-Major / Apple Music-inspired Dynamic Album-Art Fluid Mesh Background.
 * Performance-engineered:
 * - Pre-softens the album cover ONCE onto a tiny 48x48 offscreen texture (hardware bilinear upscaling
 *   produces a silky-smooth Apple Music liquid blur with ZERO expensive per-frame CSS blur(56px)).
 * - Renders onto a lightweight 192x108 canvas at a smooth 24fps cadence so even TV SoCs and
 *   software compositors stay completely responsive while 60fps word-by-word lyrics glide smoothly.
 * - In low-spec Android 5.0+ TV mode, halts the loop completely and renders a static album gradient.
 */
export function FluidBackground({
  coverUrl,
  palette,
  performanceMode,
  isPlaying,
  immersive = false,
}: FluidBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const softTileRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (performanceMode === 'low' || !coverUrl) {
      softTileRef.current = null;
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      // Two-pass downsample (16x16 -> 48x48) creates an organic optical blur with zero runtime filter cost
      const tiny = document.createElement('canvas');
      tiny.width = 16;
      tiny.height = 16;
      const tCtx = tiny.getContext('2d');
      if (!tCtx) return;
      tCtx.drawImage(img, 0, 0, 16, 16);

      const tile = document.createElement('canvas');
      tile.width = 48;
      tile.height = 48;
      const tileCtx = tile.getContext('2d');
      if (!tileCtx) return;
      tileCtx.imageSmoothingEnabled = true;
      tileCtx.imageSmoothingQuality = 'high';
      tileCtx.drawImage(tiny, 0, 0, 48, 48);

      softTileRef.current = tile;
    };
    img.onerror = () => {
      softTileRef.current = null;
    };
    img.src = coverUrl;

    return () => {
      cancelled = true;
    };
  }, [coverUrl, performanceMode]);

  useEffect(() => {
    if (performanceMode === 'low') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let phase = 0.65;

    canvas.width = 192;
    canvas.height = 108;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const drawFrame = () => {
      const w = canvas.width;
      const h = canvas.height;

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = immersive ? '#0B0914' : '#090A0F';
      ctx.fillRect(0, 0, w, h);

      // Layer 1: Pre-softened swirling album-art mesh
      const tile = softTileRef.current;
      if (tile) {
        const layers = immersive
          ? [
              { x: w * 0.24, y: h * 0.3, scale: 1.6, rot: phase * 0.16, alpha: 0.56 },
              { x: w * 0.78, y: h * 0.68, scale: 1.8, rot: -phase * 0.13 + 1.9, alpha: 0.48 },
              { x: w * 0.52, y: h * 0.46, scale: 1.45, rot: phase * 0.1 + 3.4, alpha: 0.34 },
            ]
          : [
              { x: w * 0.32, y: h * 0.36, scale: 1.45, rot: phase * 0.08, alpha: 0.36 },
              { x: w * 0.74, y: h * 0.66, scale: 1.5, rot: -phase * 0.07 + 2.0, alpha: 0.28 },
            ];

        for (const layer of layers) {
          ctx.save();
          ctx.translate(
            layer.x + Math.sin(phase * 0.3 + layer.rot) * 16,
            layer.y + Math.cos(phase * 0.26 + layer.rot) * 12
          );
          ctx.rotate(layer.rot);
          ctx.globalAlpha = layer.alpha;
          const size = Math.max(w, h) * layer.scale;
          ctx.drawImage(tile, -size / 2, -size / 2, size, size);
          ctx.restore();
        }
      }

      // Layer 2: Organic luminous album palette blooms
      const orbs = [
        {
          color: palette[0],
          x: w * (0.2 + Math.sin(phase * 0.4) * 0.18),
          y: h * (0.24 + Math.cos(phase * 0.34) * 0.16),
          r: w * (immersive ? 0.66 : 0.48),
          alpha: immersive ? 0.46 : 0.26,
        },
        {
          color: palette[1],
          x: w * (0.8 + Math.cos(phase * 0.32) * 0.16),
          y: h * (0.68 + Math.sin(phase * 0.38) * 0.16),
          r: w * (immersive ? 0.68 : 0.5),
          alpha: immersive ? 0.44 : 0.22,
        },
        {
          color: palette[2],
          x: w * (0.5 + Math.sin(phase * 0.24 + 1.5) * 0.2),
          y: h * (0.5 + Math.cos(phase * 0.22 + 0.8) * 0.18),
          r: w * (immersive ? 0.66 : 0.46),
          alpha: immersive ? 0.52 : 0.2,
        },
      ];

      ctx.globalCompositeOperation = 'screen';
      for (const orb of orbs) {
        const grad = ctx.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, orb.r);
        grad.addColorStop(0, orb.color);
        grad.addColorStop(1, 'rgba(10, 9, 18, 0)');
        ctx.globalAlpha = orb.alpha;
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    };

    drawFrame();
    if (prefersReduced) return;

    let last = performance.now();
    let lastRender = last;
    const animate = (now: number) => {
      // Smooth 24fps fluid drift cadence keeps CPU/GPU load minimal
      if (now - lastRender >= 42) {
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        lastRender = now;
        phase += dt * (isPlaying ? 0.55 : 0.18);
        drawFrame();
      }
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [palette, performanceMode, isPlaying, immersive]);

  if (performanceMode === 'low') {
    return (
      <div
        aria-hidden="true"
        data-testid="static-low-spec-bg"
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          background: immersive
            ? `radial-gradient(circle at 24% 30%, ${palette[0]}42 0%, ${palette[1]}34 38%, ${palette[2]} 72%, #080910 100%)`
            : `linear-gradient(155deg, ${palette[2]} 0%, #090A0F 58%, #090A0F 100%)`,
        }}
      />
    );
  }

  return (
    <div aria-hidden="true" className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
      <canvas
        ref={canvasRef}
        data-testid="fluid-canvas-bg"
        className="w-full h-full object-cover scale-110"
      />
      <div
        className={
          immersive
            ? 'absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(10,8,18,0.28)_0%,rgba(6,7,12,0.72)_100%)]'
            : 'absolute inset-0 bg-gradient-to-b from-[#090A0F]/62 via-[#090A0F]/76 to-[#090A0F]/95'
        }
      />
    </div>
  );
}

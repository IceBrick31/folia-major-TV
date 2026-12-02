/**
 * Pure math & kinetic typography layout helpers for Folia-Major PV stages:
 * - 浮名 (Fume): editorial clause splitting + virtual camera tracking poses
 * - 镜台 (Diorama): 3D Z-corridor plane poses & camera banking
 */

export interface FumeClauseLayout {
  primary: string;
  secondary: string | null;
  watermark: string;
}

export interface FumeCameraPose {
  xPx: number;
  yPx: number;
  scale: number;
  rotateDeg: number;
  align: 'left' | 'center' | 'right';
}

export interface DioramaPlanePose {
  zPx: number;
  xPx: number;
  yPx: number;
  scale: number;
  opacity: number;
  blurPx: number;
  visible: boolean;
}

/**
 * Splits a lyric sentence into dramatic stacked clauses for Folia's 浮名 (Fume)
 * kinetic poster layout and extracts an iconic background watermark glyph pair.
 */
export function splitFumeClauses(text: string): FumeClauseLayout {
  const cleaned = text.trim();
  if (!cleaned) {
    return { primary: '', secondary: null, watermark: '辞' };
  }

  // Prefer natural space / Chinese punctuation split
  const parts = cleaned.split(/\s+|，|、|·/).filter(Boolean);
  if (parts.length >= 2) {
    const mid = Math.ceil(parts.length / 2);
    const primary = parts.slice(0, mid).join(' ');
    const secondary = parts.slice(mid).join(' ');
    const watermark = extractWatermarkGlyphs(primary);
    return { primary, secondary, watermark };
  }

  // Split long unpunctuated Chinese sentences smoothly into two balanced phrases
  if (cleaned.length >= 11) {
    const splitAt = Math.ceil(cleaned.length * 0.52);
    const primary = cleaned.slice(0, splitAt);
    const secondary = cleaned.slice(splitAt);
    return { primary, secondary, watermark: extractWatermarkGlyphs(primary) };
  }

  return {
    primary: cleaned,
    secondary: null,
    watermark: extractWatermarkGlyphs(cleaned),
  };
}

function extractWatermarkGlyphs(source: string): string {
  const cjk = source.match(/[\u4e00-\u9fff]/g);
  if (cjk && cjk.length >= 2) {
    return `${cjk[0]}${cjk[cjk.length - 1]}`;
  }
  if (cjk && cjk.length === 1) {
    return cjk[0];
  }
  return source.slice(0, 2).toUpperCase() || 'FM';
}

/**
 * Computes deterministic cinematic camera tracking poses for Folia's 浮名 (Fume) theme.
 * Each lyric line pans, zooms, and subtly tilts the virtual poster canvas.
 */
export function getFumeCameraPose(lineIndex: number, lineProgress: number): FumeCameraPose {
  const safeIdx = Math.max(0, lineIndex);
  const presets: Array<{ x: number; y: number; scale: number; rot: number; align: FumeCameraPose['align'] }> = [
    { x: 0, y: 4, scale: 1.0, rot: 0, align: 'center' },
    { x: -34, y: -12, scale: 1.03, rot: -0.9, align: 'left' },
    { x: 32, y: 14, scale: 1.04, rot: 0.85, align: 'right' },
    { x: -16, y: -18, scale: 1.02, rot: -0.5, align: 'center' },
    { x: 26, y: -8, scale: 1.05, rot: 0.7, align: 'left' },
    { x: -24, y: 12, scale: 1.03, rot: -0.75, align: 'right' },
  ];

  const base = presets[safeIdx % presets.length];
  const drift = Math.max(0, Math.min(1, lineProgress));

  return {
    xPx: Number((base.x + (drift - 0.5) * 18).toFixed(1)),
    yPx: Number((base.y - drift * 8).toFixed(1)),
    scale: Number((base.scale + drift * 0.025).toFixed(3)),
    rotateDeg: Number((base.rot * (1 - drift * 0.25)).toFixed(2)),
    align: base.align,
  };
}

/**
 * Computes 3D Z-corridor plane position for Folia's 镜台 (Diorama) theme.
 * relativeIndex = lineIdx - activeLineIndex:
 *   0  -> focal lock at Z = 0
 *  +1  -> approaching from deep Z = -360px
 *  +2  -> further horizon Z = -720px
 *  -1  -> passed camera gently Z = +220px
 */
export function getDioramaPlanePose(
  relativeIndex: number,
  lineProgress: number,
  performanceMode: 'high' | 'low'
): DioramaPlanePose {
  if (relativeIndex < -1 || relativeIndex > 3) {
    return { zPx: -1200, xPx: 0, yPx: 0, scale: 0.5, opacity: 0, blurPx: 0, visible: false };
  }

  const clampedProg = Math.max(0, Math.min(1, lineProgress));
  // Smooth forward camera travel along Z as current line plays
  const zAdvance = clampedProg * 56;
  const zPx = Math.round(-relativeIndex * 340 + zAdvance);

  // Subtle alternating lateral parallax along the 3D spatial corridor
  const lateralSign = relativeIndex === 0 ? 0 : relativeIndex % 2 === 0 ? -1 : 1;
  const xPx = Math.round(lateralSign * Math.min(110, Math.abs(relativeIndex) * 48));
  const yPx = Math.round(relativeIndex < 0 ? -128 : -relativeIndex * 74);

  const scale =
    relativeIndex === 0
      ? 1.0
      : relativeIndex < 0
        ? 1.12
        : Number(Math.max(0.62, 1 - relativeIndex * 0.14).toFixed(3));

  const opacity =
    relativeIndex === 0
      ? 1
      : relativeIndex === -1
        ? Number(Math.max(0, 0.24 * (1 - clampedProg)).toFixed(2))
        : Number(Math.max(0.14, 0.54 - (relativeIndex - 1) * 0.17).toFixed(2));

  const blurPx =
    performanceMode === 'low' || relativeIndex === 0
      ? 0
      : Number(Math.min(3.5, Math.abs(relativeIndex) * 1.1).toFixed(2));

  return {
    zPx,
    xPx,
    yPx,
    scale,
    opacity,
    blurPx,
    visible: true,
  };
}

export interface RectBox {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

export type SpatialMoveDirection = 'up' | 'down' | 'left' | 'right';

/**
 * Computes the best next focusable element in a 2D spatial layout (Android TV Leanback style)
 * using primary-axis alignment and perpendicular penalty weighting.
 */
export function findNextFocusable(
  current: RectBox,
  candidates: RectBox[],
  direction: SpatialMoveDirection
): string | null {
  const curCenterX = current.left + current.width / 2;
  const curCenterY = current.top + current.height / 2;

  let bestId: string | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const cand of candidates) {
    if (cand.id === current.id) continue;
    if (cand.width <= 0 || cand.height <= 0) continue;

    const candCenterX = cand.left + cand.width / 2;
    const candCenterY = cand.top + cand.height / 2;

    const dx = candCenterX - curCenterX;
    const dy = candCenterY - curCenterY;

    let primaryDist = 0;
    let secondaryDist = 0;

    switch (direction) {
      case 'right':
        if (dx <= 4) continue;
        primaryDist = dx;
        secondaryDist = Math.abs(dy);
        break;
      case 'left':
        if (dx >= -4) continue;
        primaryDist = Math.abs(dx);
        secondaryDist = Math.abs(dy);
        break;
      case 'down':
        if (dy <= 4) continue;
        primaryDist = dy;
        secondaryDist = Math.abs(dx);
        break;
      case 'up':
        if (dy >= -4) continue;
        primaryDist = Math.abs(dy);
        secondaryDist = Math.abs(dx);
        break;
    }

    // Weight perpendicular misalignment more strongly so rows/columns feel crisp on a TV remote
    const score = primaryDist + secondaryDist * 2.4;
    if (score < bestScore) {
      bestScore = score;
      bestId = cand.id;
    }
  }

  return bestId;
}

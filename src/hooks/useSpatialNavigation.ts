import { useCallback, useEffect } from 'react';
import { findNextFocusable, type RectBox, type SpatialMoveDirection } from '../shared/spatial';
import type { DpadDirection } from '../shared/types';

interface SpatialNavOptions {
  enabled: boolean;
  onBack?: () => void;
  onToggleQr?: () => void;
  onPlayPause?: () => void;
  onNextTrack?: () => void;
  onPrevTrack?: () => void;
}

function getFocusableElements(): HTMLElement[] {
  const modalRoot = document.querySelector<HTMLElement>('[data-tv-modal-scope="true"]');
  const scope: ParentNode = modalRoot ?? document;
  const nodes = Array.from(scope.querySelectorAll<HTMLElement>('[data-tv-focusable="true"]'));
  return nodes.filter((el) => {
    if (el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
}

function clearFocusedAttr() {
  document.querySelectorAll<HTMLElement>('[data-tv-focused="true"]').forEach((el) => {
    el.removeAttribute('data-tv-focused');
  });
}

export function focusElementWithRing(el: HTMLElement) {
  clearFocusedAttr();
  el.setAttribute('data-tv-focused', 'true');
  el.focus({ preventScroll: false });
  el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
}

export function useSpatialNavigation(options: SpatialNavOptions) {
  const { enabled, onBack, onToggleQr, onPlayPause, onNextTrack, onPrevTrack } = options;

  const moveFocus = useCallback(
    (direction: DpadDirection) => {
      if (!enabled) return;

      if (direction === 'back') {
        onBack?.();
        return;
      }

      const elements = getFocusableElements();
      if (elements.length === 0) return;

      const active = document.activeElement as HTMLElement | null;
      const isActiveFocusable = active && elements.includes(active);

      if (direction === 'enter') {
        if (isActiveFocusable && active) {
          active.click();
        } else {
          focusElementWithRing(elements[0]);
        }
        return;
      }

      if (!isActiveFocusable || !active) {
        focusElementWithRing(elements[0]);
        return;
      }

      const candidates: RectBox[] = elements.map((el, idx) => {
        const rect = el.getBoundingClientRect();
        return {
          id: String(idx),
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
        };
      });

      const activeIndex = elements.indexOf(active);
      const nextId = findNextFocusable(
        candidates[activeIndex],
        candidates,
        direction as SpatialMoveDirection
      );

      if (nextId !== null) {
        const target = elements[Number(nextId)];
        if (target) {
          focusElementWithRing(target);
        }
      }
    },
    [enabled, onBack]
  );

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if (e.key === 'MediaPlayPause') {
        e.preventDefault();
        onPlayPause?.();
        return;
      }
      if (e.key === 'MediaTrackNext') {
        e.preventDefault();
        onNextTrack?.();
        return;
      }
      if (e.key === 'MediaTrackPrevious') {
        e.preventDefault();
        onPrevTrack?.();
        return;
      }

      if (isTextInput) {
        if (e.key === 'Escape') {
          target.blur();
          onBack?.();
        }
        return;
      }

      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault();
          moveFocus('up');
          break;
        case 'ArrowDown':
          e.preventDefault();
          moveFocus('down');
          break;
        case 'ArrowLeft':
          e.preventDefault();
          moveFocus('left');
          break;
        case 'ArrowRight':
          e.preventDefault();
          moveFocus('right');
          break;
        case 'Enter': {
          const active = document.activeElement as HTMLElement | null;
          if (active && active.getAttribute('data-tv-focusable') === 'true') {
            e.preventDefault();
            active.click();
          }
          break;
        }
        case 'Escape':
        case 'Backspace':
          e.preventDefault();
          onBack?.();
          break;
        case ' ':
          e.preventDefault();
          onPlayPause?.();
          break;
        case 'm':
        case 'M':
          e.preventDefault();
          onToggleQr?.();
          break;
        default:
          break;
      }
    };

    const handlePointerDown = () => {
      clearFocusedAttr();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('pointerdown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [enabled, moveFocus, onBack, onToggleQr, onPlayPause, onNextTrack, onPrevTrack]);

  return { moveFocus };
}

import { useEffect } from 'react';
import type { RefObject } from 'react';

/**
 * Fires `onOutside` for a pointerdown anywhere outside `ref`'s element — used to let popovers
 * (Add Next Step / Add Alternative / Build a Transfer) close on a click into the surrounding
 * canvas, not just a second click on their own trigger button (the toggle-on-trigger behaviour
 * isn't discoverable on its own). Listens on `pointerdown` rather than `click` so the popover
 * closes before a click on canvas content underneath fires its own handler on the same
 * interaction. Only attaches while `active` is true, so idle popovers cost nothing.
 */
export function useClickOutside(ref: RefObject<HTMLElement | null>, active: boolean, onOutside: (event: PointerEvent) => void): void {
  useEffect(() => {
    if (!active) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        onOutside(event);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [active, ref, onOutside]);
}

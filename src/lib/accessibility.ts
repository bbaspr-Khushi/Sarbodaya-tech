/**
 * Accessibility utility functions for focus management, reduced motion detection,
 * and screen reader live-region coordination.
 */

export function isReducedMotionPreferred(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

export function getScrollBehavior(): ScrollBehavior {
  return isReducedMotionPreferred() ? 'auto' : 'smooth';
}

export const FOCUSABLE_SELECTORS = [
  'button:not([disabled])',
  '[href]',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  const nodes = container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTORS);
  return Array.from(nodes).filter((el) => {
    if (typeof el.offsetWidth === 'undefined' && typeof el.offsetHeight === 'undefined') {
      return true;
    }
    const hasDimensions = (el.offsetWidth ?? 0) > 0 || (el.offsetHeight ?? 0) > 0;
    const isActive = typeof document !== 'undefined' && el === document.activeElement;
    return hasDimensions || isActive;
  });
}

/**
 * Traps Tab and Shift+Tab keyboard focus within a modal or drawer container.
 * Returns true if the event was handled and default was prevented.
 */
export function trapFocusInContainer(e: KeyboardEvent, container: HTMLElement | null): boolean {
  if (e.key !== 'Tab' || !container) return false;

  const focusables = getFocusableElements(container);
  if (focusables.length === 0) {
    e.preventDefault();
    return true;
  }

  const firstElement = focusables[0];
  const lastElement = focusables[focusables.length - 1];
  const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
  const isInsideContainer = container.contains ? container.contains(activeEl) : true;

  if (e.shiftKey) {
    if (activeEl === firstElement || !isInsideContainer) {
      e.preventDefault();
      lastElement?.focus();
      return true;
    }
  } else {
    if (activeEl === lastElement || !isInsideContainer) {
      e.preventDefault();
      firstElement?.focus();
      return true;
    }
  }

  return false;
}

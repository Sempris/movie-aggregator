import { useResizeObserver } from '@vueuse/core';
import { nextTick, ref } from 'vue';
import { useReducedMotion } from '@/composables/useReducedMotion';

// Scroll positions can be fractional on scaled displays; treat this close to an edge as at the edge.
const EDGE_TOLERANCE_PX = 2;

/**
 * Left/right arrows for a horizontally scrolling track (movie rails, the header's browse rows).
 * Each arrow is meant to render only while the track can scroll that way. Bind `track`,
 * `leftButton` and `rightButton` as template refs and call `update` on the track's scroll event.
 */
export function useScrollArrows() {
  const track = ref<HTMLElement | null>(null);
  const leftButton = ref<HTMLButtonElement | null>(null);
  const rightButton = ref<HTMLButtonElement | null>(null);
  const canScrollLeft = ref(false);
  const canScrollRight = ref(false);
  const reducedMotion = useReducedMotion();

  async function update() {
    const el = track.value;
    const focused = document.activeElement;
    const leftHadFocus = focused !== null && focused === leftButton.value;
    const rightHadFocus = focused !== null && focused === rightButton.value;

    canScrollLeft.value = !!el && el.scrollLeft > EDGE_TOLERANCE_PX;
    canScrollRight.value =
      !!el && el.scrollLeft + el.clientWidth < el.scrollWidth - EDGE_TOLERANCE_PX;

    // A focused arrow that disappears would drop keyboard focus to the page; hand it to the other one.
    if ((leftHadFocus && !canScrollLeft.value) || (rightHadFocus && !canScrollRight.value)) {
      await nextTick();
      (leftHadFocus ? rightButton : leftButton).value?.focus();
    }
  }

  /** Scrolls most of a screen, so the edge item stays in view for context. */
  function scrollPage(direction: -1 | 1) {
    const el = track.value;
    if (!el) return;
    el.scrollBy({
      left: direction * Math.max(el.clientWidth * 0.8, 160),
      behavior: reducedMotion.value ? 'auto' : 'smooth',
    });
  }

  useResizeObserver(track, () => void update());

  return { track, leftButton, rightButton, canScrollLeft, canScrollRight, update, scrollPage };
}

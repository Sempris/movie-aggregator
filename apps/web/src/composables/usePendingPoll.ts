import { onScopeDispose, ref } from 'vue';

const POLL_INTERVAL_MS = 4000;

/**
 * While movies in a list wait for sources to be fetched, checks back every few seconds (like a
 * movie page) so their dots and scores fill in without a reload. Stops after about a minute, or
 * after `maxPolls` checks.
 */
export function usePendingPoll(
  isPending: () => boolean,
  refresh: () => Promise<void>,
  maxPolls = 15,
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let polls = 0;
  /** True while there is something to wait for and checks are left. */
  const polling = ref(false);

  /** Call after every load; plans the next check if one is needed. */
  function schedule() {
    clearTimeout(timer);
    polling.value = polls < maxPolls && isPending();
    if (!polling.value) return;
    timer = setTimeout(() => {
      polls += 1;
      void refresh();
    }, POLL_INTERVAL_MS);
  }

  /** Call when the list changes to something else. */
  function reset() {
    clearTimeout(timer);
    polls = 0;
    polling.value = false;
  }

  onScopeDispose(() => clearTimeout(timer));
  return { polling, schedule, reset };
}

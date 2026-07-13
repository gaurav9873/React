import { useEffect, useRef, type DependencyList, type EffectCallback } from 'react';

/**
 * Like `useEffect`, but skipped on the first run (mount). Only fires on UPDATES.
 *
 * WHEN IT IS LEGITIMATE
 *   - "Whenever the selected category CHANGES, reset the page to 1" — on mount there is
 *     nothing to reset, and running it would stomp a page number restored from the URL.
 *   - "When the theme changes, persist it" — on mount you would immediately re-persist the
 *     value you just read, which is harmless but pointless, and occasionally not harmless
 *     (it can overwrite a value another tab wrote a millisecond earlier).
 *
 * WHY REACHING FOR IT IS OFTEN A SMELL — say this part out loud in an interview:
 *   If you need an effect to *not* run on mount, the effect is usually not reacting to data —
 *   it is reacting to an EVENT ("the user changed the category"). The idiomatic fix is to do
 *   the work in the event handler where the change originated, not in an effect that watches
 *   for the change after the fact. `useEffect` is for SYNCHRONISING with an external system;
 *   "do X when the user does Y" is just… Y's handler.
 *
 *   The other frequent cause is derived state: an effect that sets state from other state.
 *   That should be computed during render, not synchronised in an effect.
 *
 *   And note it interacts badly with StrictMode's double-invoke and with any future
 *   remount-preserving-state feature: the "first" run is a fuzzier concept than it looks.
 *
 * So: use it, but know that its presence is a prompt to ask "should this be an effect at all?"
 */
export function useUpdateEffect(effect: EffectCallback, deps?: DependencyList): void {
  const isFirstRun = useRef(true);

  useEffect(() => {
    if (isFirstRun.current) {
      isFirstRun.current = false;
      return;
    }
    return effect();
    // The caller owns the dep list; forwarding it verbatim is the whole contract.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

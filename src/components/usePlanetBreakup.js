import { useCallback, useEffect, useRef, useState } from 'react';
import { breakMs, debrisPhase, returnMs, returnStart } from '../lib/planetScene';

export default function usePlanetBreakup() {
  const entries = useRef({});
  const hovered = useRef(null);
  const timers = useRef(new Map());
  const [states, setStates] = useState({});

  const clear = useCallback(() => {
    for (const timer of timers.current.values()) clearTimeout(timer);
    timers.current.clear();
    hovered.current = null;
    entries.current = {};
    setStates(entries.current);
  }, []);
  useEffect(() => {
    const pending = timers.current;
    return () => { for (const timer of pending.values()) clearTimeout(timer); };
  }, []);

  function update(id, entry) {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    const next = { ...entries.current };
    if (entry) next[id] = entry;
    else delete next[id];
    entries.current = next;
    setStates(next);
    if (entry && entry.leave !== null) {
      timers.current.set(id, setTimeout(() => update(id, null),
        Math.max(0, returnStart(entry) + returnMs - performance.now())));
    }
  }

  function hover(id, contact) {
    if (hovered.current === id) return;
    const now = performance.now();
    const previous = hovered.current;
    hovered.current = id;
    if (previous && entries.current[previous]) {
      update(previous, { ...entries.current[previous], leave: now });
    }
    if (!id) return;
    const entry = entries.current[id];
    const phase = debrisPhase(entry, now);
    // Reverse a returning cloud at its current spread when the pointer comes back.
    const start = phase > .55 ? now - breakMs * (1 - phase) / .45 : entry?.start ?? now;
    update(id, { start, leave: null, impact: entry?.impact ?? [...contact] });
  }

  function pulse(id) {
    if (entries.current[id]) return;
    const now = performance.now();
    update(id, { start: now, leave: now + 1200, impact: [0, 0, 1] });
  }
  return { entries, hovered, states, hover, pulse, clear };
}

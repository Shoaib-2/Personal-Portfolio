'use client';

import { useSyncExternalStore } from 'react';

// Each stamp has its own versioned key. Marking different pages in two tabs cannot
// overwrite either stamp, as it could with a read-modify-write of a shared array.
const stampPrefix = 'shoaib.portfolio.notebook.v1.stamp.';
const stampValue = 'explored';
const initial = { ready: false, stamps: new Set(), temporary: false, resetMayReappear: false };
const listeners = new Set();
let snapshot = initial;

function publish(stamps, temporary = false, resetMayReappear = false) {
  snapshot = { ready: true, stamps, temporary, resetMayReappear };
  for (const listener of listeners) listener();
}

function stampKeys(storage) {
  const keys = [];
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (key?.startsWith(stampPrefix)) keys.push(key);
  }
  return keys;
}

function readStamps(storage) {
  const stamps = new Set();
  for (const key of stampKeys(storage)) {
    if (storage.getItem(key) === stampValue) stamps.add(key.slice(stampPrefix.length));
  }
  return stamps;
}

function refreshFromStorage() {
  // Once storage fails, later reads could undo a temporary stamp or restore a
  // failed reset. Keep this tab's memory authoritative until the next full load.
  if (snapshot.temporary) return;
  try {
    publish(readStamps(window.localStorage));
  } catch {
    publish(snapshot.stamps, true);
  }
}

function onStorage(event) {
  // A null key means the origin's storage was cleared. Re-read current values
  // because another tab may have already changed them again since this event.
  if (event.key === null || event.key.startsWith(stampPrefix)) refreshFromStorage();
}

function subscribe(listener) {
  listeners.add(listener);
  if (listeners.size === 1) {
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', refreshFromStorage);
    refreshFromStorage();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', refreshFromStorage);
    }
  };
}

function mark(slug) {
  if (!snapshot.ready || snapshot.stamps.has(slug)) return;
  const stamps = new Set(snapshot.stamps).add(slug);
  if (snapshot.temporary) {
    publish(stamps, true, snapshot.resetMayReappear);
    return;
  }
  try {
    const storage = window.localStorage;
    storage.setItem(stampPrefix + slug, stampValue);
    publish(readStamps(storage));
  } catch {
    publish(stamps, true);
  }
}

function resetProgress() {
  if (!snapshot.ready) return;
  try {
    const storage = window.localStorage;
    // Collect keys before removing: deletion shifts Storage.key() indexes.
    // This also clears retired stamps without touching another feature's keys.
    for (const key of stampKeys(storage)) storage.removeItem(key);
    publish(readStamps(storage), snapshot.temporary);
  } catch {
    // A refused or partial deletion can leave stamps on disk after this visit.
    publish(new Set(), true, true);
  }
}

const getSnapshot = () => snapshot;
const getServerSnapshot = () => initial;

function isValidSlug(slug) {
  return typeof slug === 'string' && slug.trim().length > 0;
}

export function selectNotebookProgress(publishedSlugs, stamps) {
  const published = new Set(publishedSlugs.filter(isValidSlug));
  // Derive completion from today's catalogue so retired pages never count and
  // a newly published page can be explored even after an earlier completion.
  const explored = [...published].filter((slug) => stamps.has(slug));
  const total = published.size;
  return { explored, total, complete: total > 0 && explored.length === total };
}

export function useNotebookProgress(publishedSlugs) {
  // The build and the first hydration render see the same empty snapshot.
  // Subscription is the first access to browser storage.
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return {
    ...selectNotebookProgress(publishedSlugs, state.stamps),
    ready: state.ready,
    temporary: state.temporary,
    resetMayReappear: state.resetMayReappear,
    markExplored(slug) {
      if (isValidSlug(slug) && publishedSlugs.includes(slug)) mark(slug);
    },
    resetProgress,
  };
}

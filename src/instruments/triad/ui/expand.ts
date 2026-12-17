import { useSyncExternalStore } from "react";

/** Viewport expansion only. Toggling it must not pause, rewind, or restore the ride. */
let full = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((fn) => fn());
}

export function getExpanded() {
  return full;
}

export function setExpanded(next: boolean) {
  if (next === full) return;
  full = next;
  emit();
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useExpanded() {
  return useSyncExternalStore(subscribe, getExpanded, getExpanded);
}

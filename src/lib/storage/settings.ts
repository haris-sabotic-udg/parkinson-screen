import { useSyncExternalStore } from 'react';

export type Consent = 'granted' | 'denied' | null;
const KEY = 'ps-consent';
const listeners = new Set<() => void>();

export function getConsent(): Consent {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'granted' || v === 'denied' ? v : null;
  } catch {
    return null;
  }
}

export function setConsent(c: Exclude<Consent, null>): void {
  localStorage.setItem(KEY, c);
  listeners.forEach((l) => l());
}

export function useConsent(): Consent {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    getConsent,
    () => null,
  );
}

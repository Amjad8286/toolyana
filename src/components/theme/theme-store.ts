// Client-only. THEME_SCRIPT (src/lib/theme.ts) applies the theme before first paint; this store keeps
// <html> in sync afterwards: the switches, other tabs and, on "System", the OS setting.
import { useSyncExternalStore } from 'react';
import {
  parseThemePreference,
  resolveTheme,
  THEME_STORAGE_KEY,
  type ResolvedTheme,
  type ThemePreference,
} from '@/lib/theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';
const listeners = new Set<() => void>();
// The live preference. Read from storage on first use; kept in memory too, so the switches still
// work for this visit when storage is blocked.
let preference: ThemePreference | null = null;

function getPreference(): ThemePreference {
  if (preference === null) {
    try {
      preference = parseThemePreference(window.localStorage.getItem(THEME_STORAGE_KEY));
    } catch {
      preference = 'system';
    }
  }
  return preference;
}

function getResolved(): ResolvedTheme {
  return resolveTheme(getPreference(), window.matchMedia(DARK_QUERY).matches);
}

/** Sets the class and color-scheme on <html>, with transitions off so nothing fades mid-switch. */
function applyTheme() {
  const resolved = getResolved();
  const root = document.documentElement;
  const pause = document.createElement('style');
  pause.textContent = '*,*::before,*::after{transition:none!important}';
  document.head.appendChild(pause);
  root.classList.toggle('dark', resolved === 'dark');
  root.style.colorScheme = resolved;
  void window.getComputedStyle(root).colorScheme; // flush styles before transitions come back
  requestAnimationFrame(() => pause.remove());
}

function emit() {
  listeners.forEach((l) => l());
}

function onSystemChange() {
  if (getPreference() !== 'system') return;
  applyTheme();
  emit();
}

function onStorage(e: StorageEvent) {
  if (e.key !== THEME_STORAGE_KEY && e.key !== null) return;
  preference = parseThemePreference(e.newValue);
  applyTheme();
  emit();
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  if (listeners.size === 1) {
    window.matchMedia(DARK_QUERY).addEventListener('change', onSystemChange);
    window.addEventListener('storage', onStorage);
  }
  return () => {
    listeners.delete(onChange);
    if (listeners.size === 0) {
      window.matchMedia(DARK_QUERY).removeEventListener('change', onSystemChange);
      window.removeEventListener('storage', onStorage);
    }
  };
}

/** The saved choice: 'light', 'dark' or 'system' ('system' on the server and during hydration). */
export function useThemePreference(): ThemePreference {
  return useSyncExternalStore(subscribe, getPreference, () => 'system');
}

/** The theme actually showing ('light' on the server and during hydration). */
export function useResolvedTheme(): ResolvedTheme {
  return useSyncExternalStore(subscribe, getResolved, () => 'light');
}

export function setThemePreference(p: ThemePreference): void {
  preference = p;
  try {
    if (p === 'system') window.localStorage.removeItem(THEME_STORAGE_KEY);
    else window.localStorage.setItem(THEME_STORAGE_KEY, p);
  } catch {
    // Storage blocked: the choice lasts for this visit only.
  }
  applyTheme();
  emit();
}

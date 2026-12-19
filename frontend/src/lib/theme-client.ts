"use client";

import { useSyncExternalStore } from "react";
import { THEME_COLORS, THEME_STORAGE_KEY, type Theme } from "@/lib/theme";

const listeners = new Set<() => void>();
let fallbackTheme: Theme | null = null;
let stopExternalSync: (() => void) | null = null;

function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark";
}

function readSavedTheme(): Theme | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(raw) ? raw : null;
  } catch {
    return fallbackTheme;
  }
}

function getOsTheme(): Theme {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "light";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function resolveTheme(): Theme {
  return readSavedTheme() ?? getOsTheme();
}

export function applyThemeToDocument(theme: Theme): void {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", theme === "dark");
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", THEME_COLORS[theme]);
  }
}

function notify(): void {
  listeners.forEach((listener) => listener());
}

function startExternalSync(): void {
  if (typeof window === "undefined" || stopExternalSync !== null) return;

  const onStorage = (event: StorageEvent) => {
    if (event.key !== THEME_STORAGE_KEY && event.key !== null) return;
    if (event.key === null) fallbackTheme = null;
    applyThemeToDocument(resolveTheme());
    notify();
  };

  window.addEventListener("storage", onStorage);

  const media =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-color-scheme: dark)")
      : null;

  const onMediaChange = () => {
    if (readSavedTheme() !== null) return;
    applyThemeToDocument(getOsTheme());
    notify();
  };

  media?.addEventListener?.("change", onMediaChange);

  stopExternalSync = () => {
    window.removeEventListener("storage", onStorage);
    media?.removeEventListener?.("change", onMediaChange);
    stopExternalSync = null;
  };
}

export const themeStore = {
  getSnapshot(): Theme {
    return resolveTheme();
  },
  getServerSnapshot(): Theme {
    return "light";
  },
  set(theme: Theme): void {
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, theme);
        fallbackTheme = null;
      } catch {
        fallbackTheme = theme;
      }
    }
    applyThemeToDocument(theme);
    notify();
  },
  toggle(): Theme {
    const next: Theme = resolveTheme() === "dark" ? "light" : "dark";
    themeStore.set(next);
    return next;
  },
  clear(): void {
    fallbackTheme = null;
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(THEME_STORAGE_KEY);
      } catch {
        /* ignore blocked storage */
      }
    }
    applyThemeToDocument(resolveTheme());
    notify();
  },
  sync(): void {
    applyThemeToDocument(resolveTheme());
  },
  subscribe(listener: () => void): () => void {
    if (listeners.size === 0) {
      startExternalSync();
    }
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) {
        stopExternalSync?.();
      }
    };
  },
};

export function useTheme(): Theme {
  return useSyncExternalStore(
    themeStore.subscribe,
    themeStore.getSnapshot,
    themeStore.getServerSnapshot,
  );
}

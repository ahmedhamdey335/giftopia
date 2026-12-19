import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { THEME_STORAGE_KEY } from "./theme";

type ThemeClient = typeof import("./theme-client");

describe("themeStore", () => {
  let themeClient: ThemeClient;
  let osDark: boolean;
  let mediaListener: ((event: MediaQueryListEvent) => void) | null;

  beforeEach(async () => {
    vi.resetModules();
    osDark = false;
    mediaListener = null;

    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn().mockImplementation(() => ({
        matches: osDark,
        media: "(prefers-color-scheme: dark)",
        onchange: null,
        addEventListener: vi.fn((_type: string, listener: (event: MediaQueryListEvent) => void) => {
          mediaListener = listener;
        }),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
    themeClient = await import("./theme-client");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("uses a saved explicit choice", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    osDark = false;

    expect(themeClient.themeStore.getSnapshot()).toBe("dark");
  });

  it("falls back to the OS theme", () => {
    osDark = true;
    expect(themeClient.themeStore.getSnapshot()).toBe("dark");

    osDark = false;
    expect(themeClient.themeStore.getSnapshot()).toBe("light");
  });

  it("follows OS changes before an explicit choice", () => {
    const unsubscribe = themeClient.themeStore.subscribe(() => {});

    osDark = true;
    mediaListener?.({ matches: true } as MediaQueryListEvent);

    expect(themeClient.themeStore.getSnapshot()).toBe("dark");
    unsubscribe();
  });

  it("keeps an explicit choice when the OS changes", () => {
    themeClient.themeStore.set("light");
    const unsubscribe = themeClient.themeStore.subscribe(() => {});

    osDark = true;
    mediaListener?.({ matches: true } as MediaQueryListEvent);

    expect(themeClient.themeStore.getSnapshot()).toBe("light");
    unsubscribe();
  });

  it("keeps theme changes in memory when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });

    themeClient.themeStore.set("dark");

    expect(themeClient.themeStore.getSnapshot()).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });
});

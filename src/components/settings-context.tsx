"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { CATEGORIES, type Category } from "@/lib/demo/content";
import type { VerificationMode } from "@/lib/verification/types";

export interface VerifySettings {
  /** Master switch. When false, no verification requests are made and no indicators are shown. */
  enabled: boolean;
  mode: VerificationMode;
  categories: Category[];
}

const STORAGE_KEY = "verifeye.settings.v1";

/** Passive Mode is the default, as the spec requires. */
export const DEFAULT_SETTINGS: VerifySettings = {
  enabled: true,
  mode: "passive",
  categories: [...CATEGORIES],
};

interface SettingsContextValue {
  settings: VerifySettings;
  ready: boolean;
  update: (patch: Partial<VerifySettings>) => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

function readStored(): VerifySettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<VerifySettings>;
    return {
      enabled: typeof parsed.enabled === "boolean" ? parsed.enabled : DEFAULT_SETTINGS.enabled,
      mode: parsed.mode === "enhanced" || parsed.mode === "research" ? parsed.mode : "passive",
      categories: Array.isArray(parsed.categories)
        ? parsed.categories.filter((c): c is Category => (CATEGORIES as readonly string[]).includes(c))
        : DEFAULT_SETTINGS.categories,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<VerifySettings>(DEFAULT_SETTINGS);
  const [ready, setReady] = useState(false);

  // Read storage after mount so server and client markup match.
  useEffect(() => {
    setSettings(readStored());
    setReady(true);
  }, []);

  const update = useCallback((patch: Partial<VerifySettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Storage may be unavailable (private mode). Settings still apply for this session.
      }
      return next;
    });
  }, []);

  const value = useMemo(() => ({ settings, ready, update }), [settings, ready, update]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used inside SettingsProvider");
  return ctx;
}

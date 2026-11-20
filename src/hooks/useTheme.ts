import { useEffect, useState } from 'react';

export type ThemeMode = 'system' | 'dark' | 'light';

const THEME_KEY = 'themeMode';

function readStoredMode(): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    return stored === 'dark' || stored === 'light' || stored === 'system' ? stored : 'system';
  } catch {
    return 'system';
  }
}

/**
 * Explicit light/dark override on top of the OS-level `prefers-color-scheme` the app already
 * respects — see index.css's `:root[data-theme]` rules. 'system' (the default) removes the
 * attribute entirely so the media query decides; 'dark' ("Night theme") and 'light' both win over
 * whatever the OS says. Not a context — this is simple global DOM state with one consumer
 * (AppShell's toggle button), so a plain hook avoids the ceremony of a provider.
 */
export function useTheme() {
  const [mode, setMode] = useState<ThemeMode>(readStoredMode);

  useEffect(() => {
    const root = document.documentElement;
    if (mode === 'system') {
      delete root.dataset.theme;
    } else {
      root.dataset.theme = mode;
    }
    try {
      localStorage.setItem(THEME_KEY, mode);
    } catch {
      // Private browsing / storage disabled — the toggle still works for this session.
    }
  }, [mode]);

  const cycle = () => setMode((prev) => (prev === 'system' ? 'dark' : prev === 'dark' ? 'light' : 'system'));

  return { mode, setMode, cycle };
}

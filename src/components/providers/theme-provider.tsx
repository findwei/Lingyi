/**
 * 灵译 主题 Provider
 *
 * 管理 light / dark / system 三种主题模式。
 * 从 storage.local 读取主题偏好，写入 <html> class。
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { storage } from "#imports";

const THEME_STORAGE_KEY = "theme";
type ThemeMode = "system" | "light" | "dark";

interface ThemeContextValue {
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  themeMode: "system",
  setThemeMode: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeMode, setThemeMode] = useState<ThemeMode>("system");

  useEffect(() => {
    storage.getItem<ThemeMode>(`local:${THEME_STORAGE_KEY}`).then((stored) => {
      if (stored) setThemeMode(stored);
    });
  }, []);

  const updateTheme = (mode: ThemeMode) => {
    setThemeMode(mode);
    storage.setItem(`local:${THEME_STORAGE_KEY}`, mode);
  };

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    if (themeMode === "system") {
      const preferDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      root.classList.add(preferDark ? "dark" : "light");
    } else {
      root.classList.add(themeMode);
    }
  }, [themeMode]);

  return (
    <ThemeContext.Provider value={{ themeMode, setThemeMode: updateTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

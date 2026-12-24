"use client";

import { useEffect, useRef, useState } from "react";
import { Moon, Sun } from "lucide-react";

const storageKey = "pencatat-keuanganku:theme";

export default function ThemeToggle() {
  const [dark, setDark] = useState(false);
  const preference = useRef<string | null>(null);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");

    function syncTheme() {
      try {
        preference.current = localStorage.getItem(storageKey);
      } catch {
        // Keep the in-memory preference when browser storage is unavailable.
      }
      const nextDark = preference.current === "dark" ||
        (preference.current !== "light" && media.matches);
      document.documentElement.dataset.theme = nextDark ? "dark" : "light";
      setDark(nextDark);
    }

    syncTheme();
    media.addEventListener("change", syncTheme);
    window.addEventListener("storage", syncTheme);
    return () => {
      media.removeEventListener("change", syncTheme);
      window.removeEventListener("storage", syncTheme);
    };
  }, []);

  function toggleTheme() {
    const nextTheme = dark ? "light" : "dark";
    preference.current = nextTheme;
    document.documentElement.dataset.theme = nextTheme;
    setDark(!dark);
    try {
      localStorage.setItem(storageKey, nextTheme);
    } catch {
      // Theme switching still works for this visit without persistent storage.
    }
  }

  return (
    <button
      type="button"
      className="icon-button theme-toggle"
      onClick={toggleTheme}
      aria-label="Mode gelap"
      aria-pressed={dark}
      title={dark ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
    >
      <Moon className="theme-moon" size={18} aria-hidden="true" />
      <Sun className="theme-sun" size={18} aria-hidden="true" />
    </button>
  );
}

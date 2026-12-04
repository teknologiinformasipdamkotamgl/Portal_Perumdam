"use client";

import { useEffect, useState } from "react";
import { Sun, Moon } from "lucide-react";

function applyTheme(theme: "dark" | "light") {
  document.documentElement.setAttribute("data-theme", theme);
  if (theme === "dark") {
    document.documentElement.classList.add("dark");
    document.documentElement.classList.remove("light");
  } else {
    document.documentElement.classList.add("light");
    document.documentElement.classList.remove("dark");
  }
}

export default function ThemeToggle({ className = "" }: { className?: string }) {
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  useEffect(() => {
    let saved: "dark" | "light" = "dark";
    try {
      const stored = localStorage.getItem("perumdam-theme");
      if (stored === "light" || stored === "dark") {
        saved = stored;
      }
    } catch {}
    setTheme(saved);
    applyTheme(saved);
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    try {
      localStorage.setItem("perumdam-theme", next);
    } catch {}
    applyTheme(next);
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`p-2 rounded-xl border transition-colors cursor-pointer flex items-center justify-center ${
        theme === "dark"
          ? "bg-slate-800/80 hover:bg-slate-700 border-slate-700 text-amber-400"
          : "bg-slate-100 hover:bg-slate-200 border-slate-300 text-indigo-600"
      } ${className}`}
      title={theme === "dark" ? "Ubah ke Mode Terang" : "Ubah ke Mode Gelap"}
      aria-label={theme === "dark" ? "Ubah ke Mode Terang" : "Ubah ke Mode Gelap"}
    >
      {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { Sun, Moon } from 'lucide-react';

function applyTheme(theme: 'dark' | 'light') {
  document.documentElement.setAttribute('data-theme', theme);
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.documentElement.classList.toggle('light', theme === 'light');
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    let saved: 'dark' | 'light' = 'dark';
    try {
      const stored = localStorage.getItem('perumdam-theme');
      if (stored === 'light' || stored === 'dark') {
        saved = stored;
      }
    } catch {}
    setTheme(saved);
    applyTheme(saved);
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try {
      localStorage.setItem('perumdam-theme', next);
    } catch {}
    applyTheme(next);
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="p-2 rounded-xl border border-white/10 bg-slate-900/60 hover:bg-slate-800/80 transition-colors cursor-pointer flex items-center justify-center"
      title={theme === 'dark' ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap'}
      aria-label={theme === 'dark' ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap'}
    >
      {theme === 'dark' ? (
        <Sun className="w-4 h-4 text-amber-400" />
      ) : (
        <Moon className="w-4 h-4 text-indigo-300" />
      )}
    </button>
  );
}

"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { PORTAL_URL, PRESENSI_URL, KEPEGAWAIAN_URL, TETE_URL } from "@/lib/urls";
import {
  Grid,
  Sun,
  Moon,
  Clock,
  Users,
  FileText,
  ExternalLink,
  Droplets,
  ChevronDown,
} from "lucide-react";

interface AdminHeaderProps {
  title?: string;
  subtitle?: string;
}

export default function AdminHeader({
  title = "Modul Kepegawaian",
  subtitle = "Manajemen Data Pegawai & Struktur",
}: AdminHeaderProps) {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [isAppSwitcherOpen, setIsAppSwitcherOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Initialize theme from localStorage or document
  useEffect(() => {
    const saved = (localStorage.getItem("perumdam-theme") as "dark" | "light" | null) || "dark";
    setTheme(saved);
    document.documentElement.setAttribute("data-theme", saved);
    document.documentElement.classList.toggle("dark", saved === "dark");
    document.documentElement.classList.toggle("light", saved === "light");
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsAppSwitcherOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    localStorage.setItem("perumdam-theme", next);
    document.documentElement.setAttribute("data-theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
    document.documentElement.classList.toggle("light", next === "light");
  };

  const apps = [
    {
      name: "Portal SSO",
      desc: "Pusat Akses & Kredensial",
      port: "Port 3000",
      url: PORTAL_URL,
      icon: <Droplets className="w-5 h-5 text-cyan-400" />,
      bg: "bg-cyan-500/10 border-cyan-500/20",
      active: false,
    },
    {
      name: "PresPAM (Presensi)",
      desc: "Presensi GPS & Rekap Harian",
      port: "Port 3001",
      url: PRESENSI_URL,
      icon: <Clock className="w-5 h-5 text-cyan-400" />,
      bg: "bg-cyan-500/10 border-cyan-500/20",
      active: false,
    },
    {
      name: "HRIS Kepegawaian",
      desc: "Data Pegawai & Struktur",
      port: "Port 3002",
      url: KEPEGAWAIAN_URL,
      icon: <Users className="w-5 h-5 text-emerald-400" />,
      bg: "bg-emerald-500/20 border-emerald-500/40",
      active: true,
    },
    {
      name: "AetherSign (TTE)",
      desc: "Tanda Tangan Elektronik",
      port: "Port 3003",
      url: TETE_URL,
      icon: <FileText className="w-5 h-5 text-violet-400" />,
      bg: "bg-violet-500/10 border-violet-500/20",
      active: false,
    },
  ];

  return (
    <header
      className="h-14 sm:h-16 flex items-center justify-between px-3 sm:px-6 shrink-0 transition-colors"
    >
      {/* Left Title */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="min-w-0">
          <h1 className="text-sm font-bold leading-tight truncate" style={{ color: "var(--text-primary)" }}>
            {title}
          </h1>
          <p className="hidden sm:block text-xs truncate" style={{ color: "var(--text-muted)" }}>
            {subtitle}
          </p>
        </div>
      </div>

      {/* Right Controls: App Switcher + Theme Toggle */}
      <div className="flex items-center gap-2">
        {/* Bento Grid App Switcher */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setIsAppSwitcherOpen(!isAppSwitcherOpen)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors hover:border-[var(--accent)]"
            style={{
              background: "var(--bg-card)",
              borderColor: isAppSwitcherOpen ? "var(--accent)" : "var(--border)",
              color: "var(--text-secondary)",
            }}
            title="Beralih Aplikasi (Ecosystem Switcher)"
          >
            <Grid className="w-4 h-4 text-cyan-400" />
            <span className="hidden sm:inline">Aplikasi</span>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isAppSwitcherOpen ? "rotate-180" : ""}`} />
          </button>

          {isAppSwitcherOpen && (
            <div
              className="absolute right-0 mt-2 w-80 rounded-2xl shadow-2xl border p-3 z-50 animate-in fade-in slide-in-from-top-2 duration-150"
              style={{
                background: "var(--bg-surface)",
                borderColor: "var(--border)",
              }}
            >
              <div className="px-3 py-2 border-b mb-2 flex items-center justify-between" style={{ borderColor: "var(--border)" }}>
                <div>
                  <p className="text-xs font-bold" style={{ color: "var(--text-primary)" }}>
                    PERUMDAM Ecosystem
                  </p>
                  <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    Pilih aplikasi untuk navigasi
                  </p>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 font-semibold">
                  Unified SSO
                </span>
              </div>

              <div className="grid grid-cols-1 gap-1.5">
                {apps.map((app) => (
                  <Link
                    key={app.name}
                    href={app.url}
                    onClick={() => setIsAppSwitcherOpen(false)}
                    className={`flex items-center justify-between p-2.5 rounded-xl border transition-all ${
                      app.active
                        ? "bg-cyan-500/10 border-cyan-500/30 text-cyan-400"
                        : "hover:bg-[var(--bg-card)] border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center border ${app.bg}`}>
                        {app.icon}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-semibold text-[var(--text-primary)]">
                            {app.name}
                          </p>
                          {app.active && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-400 font-bold">
                              Aktif
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {app.desc}
                        </p>
                      </div>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 opacity-40 shrink-0" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Theme Toggle (Dark / Light) */}
        <button
          onClick={toggleTheme}
          className="p-2 rounded-lg border transition-colors hover:border-[var(--accent)]"
          style={{
            background: "var(--bg-card)",
            borderColor: "var(--border)",
            color: "var(--text-secondary)",
          }}
          title={theme === "dark" ? "Ganti ke Mode Terang (Light Mode)" : "Ganti ke Mode Gelap (Dark Mode)"}
        >
          {theme === "dark" ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-indigo-400" />
          )}
        </button>
      </div>
    </header>
  );
}


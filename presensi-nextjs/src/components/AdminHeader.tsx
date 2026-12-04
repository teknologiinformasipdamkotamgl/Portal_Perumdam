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
  Fingerprint,
  ChevronDown,
  Sparkles,
} from "lucide-react";

interface AdminHeaderProps {
  title?: string;
  subtitle?: string;
}

export default function AdminHeader({
  title = "Modul Presensi",
  subtitle = "Pencatatan Kehadiran & Rekapitulasi",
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
      bg: "bg-cyan-500/20 border-cyan-500/40",
      active: true,
    },
    {
      name: "HRIS Kepegawaian",
      desc: "Data Pegawai & Struktur",
      port: "Port 3002",
      url: KEPEGAWAIAN_URL,
      icon: <Users className="w-5 h-5 text-emerald-400" />,
      bg: "bg-emerald-500/10 border-emerald-500/20",
      active: false,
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
      {/* Title & Status */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-bold leading-tight truncate" style={{ color: "var(--text-primary)" }}>
              {title}
            </h1>
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>Terhubung</span>
            </span>
          </div>
          <p className="hidden sm:block text-[11px] leading-tight mt-0.5 truncate" style={{ color: "var(--text-muted)" }}>
            {subtitle}
          </p>
        </div>
      </div>

      {/* Right Controls: App Switcher, Theme Switcher, Quick Links */}
      <div className="flex items-center gap-2.5">
        {/* Shortcut Presensi Mandiri */}
        <Link
          href="/pegawai"
          className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors hover:border-cyan-500"
          style={{
            background: "var(--bg-surface)",
            borderColor: "var(--border)",
            color: "var(--text-secondary)",
          }}
          title="Buka Halaman Presensi Mandiri Pegawai"
        >
          <Fingerprint className="w-3.5 h-3.5 text-cyan-400" />
          <span>Presensi Mandiri</span>
        </Link>

        {/* Theme Toggle Button */}
        <button
          type="button"
          onClick={toggleTheme}
          className="p-2 rounded-xl border transition-colors hover:border-cyan-500 text-xs flex items-center justify-center"
          style={{
            background: "var(--bg-surface)",
            borderColor: "var(--border)",
            color: "var(--text-primary)",
          }}
          title={`Ubah ke Tema ${theme === "dark" ? "Terang" : "Gelap"}`}
        >
          {theme === "dark" ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-indigo-500" />
          )}
        </button>

        {/* Universal App Switcher (Bento Grid 9-Dots) */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setIsAppSwitcherOpen(!isAppSwitcherOpen)}
            className={`p-2 rounded-xl border transition-colors flex items-center justify-center gap-1 ${
              isAppSwitcherOpen ? "border-cyan-500" : "hover:border-cyan-500"
            }`}
            style={{
              background: "var(--bg-surface)",
              borderColor: isAppSwitcherOpen ? "var(--accent)" : "var(--border)",
              color: "var(--text-primary)",
            }}
            title="Pindah Aplikasi Perumdam"
          >
            <Grid className="w-4 h-4 text-cyan-400" />
          </button>

          {/* App Switcher Dropdown */}
          {isAppSwitcherOpen && (
            <div
              className="absolute right-0 mt-2 w-80 p-3 rounded-2xl border shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-150"
              style={{
                background: "var(--bg-surface)",
                borderColor: "var(--border)",
              }}
            >
              <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b" style={{ borderColor: "var(--border)" }}>
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-primary)" }}>
                    Ekosistem Perumdam
                  </span>
                </div>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-400 border border-cyan-800">
                  SSO v2.0
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2">
                {apps.map((app) => (
                  <a
                    key={app.name}
                    href={app.url}
                    className={`group p-2.5 rounded-xl border transition-all flex items-center justify-between ${
                      app.active
                        ? "border-cyan-500/50 bg-cyan-500/5"
                        : "hover:border-cyan-500/40 hover:bg-white/[0.03]"
                    }`}
                    style={{
                      borderColor: app.active ? "var(--accent)" : "var(--border)",
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-lg border flex items-center justify-center ${app.bg}`}>
                        {app.icon}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                            {app.name}
                          </p>
                          {app.active && (
                            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                          )}
                        </div>
                        <p className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                          {app.desc}
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                      {app.port}
                    </span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}


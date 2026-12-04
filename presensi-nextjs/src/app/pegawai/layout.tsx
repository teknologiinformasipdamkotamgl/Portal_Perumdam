"use client";

import { useSession } from "next-auth/react";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Home, Clock, User, LogOut, LayoutGrid, Shield, QrCode, Sun, Moon, Fingerprint } from "lucide-react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { getCurrentPegawaiProfile } from "@/app/actions/get_pegawai_profile";
import { PORTAL_URL, PRESENSI_URL } from "@/lib/urls";

export default function PegawaiLayout({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [profile, setProfile] = useState<any>(null);
  const [imgError, setImgError] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  useEffect(() => {
    if (status === "unauthenticated") {
      const callbackUrl = encodeURIComponent(`${PRESENSI_URL}/pegawai`);
      window.location.href = `${PORTAL_URL}/login?callbackUrl=${callbackUrl}`;
    }
  }, [status, router]);

  useEffect(() => {
    // Initialize theme from localStorage or default to dark
    let savedTheme: "dark" | "light" = "dark";
    try {
      const stored = localStorage.getItem("perumdam-theme");
      if (stored === "light" || stored === "dark") {
        savedTheme = stored;
      }
    } catch (_) {}
    setTheme(savedTheme);
    document.documentElement.setAttribute("data-theme", savedTheme);
    if (savedTheme === "dark") {
      document.documentElement.classList.add("dark");
      document.documentElement.classList.remove("light");
    } else {
      document.documentElement.classList.add("light");
      document.documentElement.classList.remove("dark");
    }
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    try {
      localStorage.setItem("perumdam-theme", next);
    } catch (_) {}
    document.documentElement.setAttribute("data-theme", next);
    if (next === "dark") {
      document.documentElement.classList.add("dark");
      document.documentElement.classList.remove("light");
    } else {
      document.documentElement.classList.add("light");
      document.documentElement.classList.remove("dark");
    }
  };

  useEffect(() => {
    if (status === "authenticated") {
      getCurrentPegawaiProfile().then((p) => {
        if (p) {
          setProfile(p);
          setImgError(false);
        }
      });
    }
  }, [status]);

  useEffect(() => {
    if (profile?.foto) {
      setImgError(false);
    }
  }, [profile?.foto]);

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-[#0b1120]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-cyan-500"></div>
      </div>
    );
  }

  if (!session) return null;

  const isWidePage = pathname?.startsWith('/pegawai/penugasan');

  return (
    <div 
      data-theme={theme}
      className={`min-h-screen flex flex-col relative pb-24 font-sans transition-colors duration-200 ${
        theme === "dark" 
          ? "dark bg-[#0b1120] text-slate-100" 
          : "light bg-slate-100 text-slate-800"
      }`}
    >
      {/* Top Header */}
      <header className={`px-5 py-3.5 flex justify-between items-center sticky top-0 z-50 border-b transition-colors duration-200 backdrop-blur-md ${
        theme === "dark"
          ? "bg-slate-900/90 border-slate-800 shadow-md"
          : "bg-white/95 border-slate-200 shadow-sm"
      }`}>
        {/* App Branding */}
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-sky-600 flex items-center justify-center text-white shrink-0">
            <Fingerprint size={18} strokeWidth={1.75} />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
                PresPAM
              </span>
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60">
                Pegawai
              </span>
            </div>
            <p className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
              Perumda Air Minum Kota Magelang
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {Boolean(session.user.role && ["admin", "superadmin"].includes(session.user.role)) && (
            <Link
              href="/admin/presensi"
              className="h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-bold text-cyan-700 dark:text-cyan-300 bg-cyan-100 dark:bg-cyan-950/80 hover:bg-cyan-200 dark:hover:bg-cyan-900 border border-cyan-300 dark:border-cyan-700/60 transition-colors shadow-xs"
              title="Kembali ke Panel Admin"
            >
              <Shield size={14} className="stroke-[2.5]" />
              <span>Admin</span>
            </Link>
          )}

          {/* Theme Toggle Button */}
          <button
            onClick={toggleTheme}
            className="h-9 w-9 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700/60 border border-slate-200 dark:border-slate-700/80 flex items-center justify-center transition-all shadow-xs"
            title={theme === "dark" ? "Ubah ke Mode Terang" : "Ubah ke Mode Gelap"}
          >
            {theme === "dark" ? (
              <Sun size={18} className="text-amber-400" />
            ) : (
              <Moon size={18} className="text-indigo-600" />
            )}
          </button>

          {pathname !== '/pegawai' && (
            <Link 
              href="/pegawai/qrcode"
              className="h-9 w-9 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-cyan-600/30 border border-slate-200 dark:border-slate-700/80 flex items-center justify-center text-cyan-600 dark:text-cyan-300 transition-all shadow-xs"
              title="Kartu Identitas Digital & QR Code"
            >
              <QrCode size={18} />
            </Link>
          )}

          <a 
            href={`${PORTAL_URL}?from_module=1`}
            className="h-9 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700/60 border border-slate-200 dark:border-slate-700/80 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-all shadow-xs"
            title="Kembali ke Portal SSO"
          >
            <LayoutGrid size={16} />
            <span className="hidden sm:inline">Portal</span>
          </a>
          <button 
            onClick={() => signOut({ callbackUrl: `${PORTAL_URL}/login` })}
            className="h-9 w-9 rounded-xl bg-slate-100 hover:bg-rose-100 dark:bg-slate-800/80 dark:hover:bg-rose-600/30 border border-slate-200 dark:border-slate-700/80 flex items-center justify-center text-rose-500 dark:text-rose-400 transition-all shadow-xs"
            title="Keluar"
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className={`flex-1 overflow-x-hidden p-4 sm:p-5 ${isWidePage ? 'max-w-5xl' : 'max-w-md'} mx-auto w-full transition-all`}>
        {children}
      </main>

      {/* Bottom Navigation */}
      <nav className={`fixed bottom-0 left-0 w-full backdrop-blur-xl border-t shadow-xl pb-safe z-50 transition-colors duration-200 ${
        theme === "dark"
          ? "bg-slate-900/95 border-slate-800"
          : "bg-white/95 border-slate-200"
      }`}>
        <div className={`${isWidePage ? 'max-w-5xl' : 'max-w-md'} mx-auto px-6 h-[72px] flex justify-around items-center transition-all`}>
          <Link 
            href="/pegawai" 
            className={`flex flex-col items-center justify-center py-1.5 px-4 rounded-2xl transition-all ${
              pathname === '/pegawai' 
                ? 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/50 border border-cyan-200 dark:border-cyan-800/40 shadow-xs' 
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Home size={22} strokeWidth={pathname === '/pegawai' ? 2.5 : 2} />
            <span className={`text-[11px] mt-1 ${pathname === '/pegawai' ? 'font-bold' : 'font-medium'}`}>
              Beranda
            </span>
          </Link>
          
          <Link 
            href="/pegawai/riwayat" 
            className={`flex flex-col items-center justify-center py-1.5 px-4 rounded-2xl transition-all ${
              pathname === '/pegawai/riwayat' 
                ? 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/50 border border-cyan-200 dark:border-cyan-800/40 shadow-xs' 
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Clock size={22} strokeWidth={pathname === '/pegawai/riwayat' ? 2.5 : 2} />
            <span className={`text-[11px] mt-1 ${pathname === '/pegawai/riwayat' ? 'font-bold' : 'font-medium'}`}>
              Riwayat
            </span>
          </Link>

          <Link 
            href="/pegawai/profil" 
            className={`flex flex-col items-center justify-center py-1.5 px-4 rounded-2xl transition-all ${
              pathname === '/pegawai/profil' 
                ? 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/50 border border-cyan-200 dark:border-cyan-800/40 shadow-xs' 
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <User size={22} strokeWidth={pathname === '/pegawai/profil' ? 2.5 : 2} />
            <span className={`text-[11px] mt-1 ${pathname === '/pegawai/profil' ? 'font-bold' : 'font-medium'}`}>
              Profil
            </span>
          </Link>
        </div>
      </nav>
    </div>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  FileText, 
  MapPin, 
  Clock, 
  CalendarDays, 
  ChevronDown, 
  ChevronRight,
  ChevronLeft,
  CalendarCheck,
  ClipboardList,
  Shield,
  Layers,
  Fingerprint,
  Briefcase,
  Sparkles
} from "lucide-react";
import { useState } from "react";
import { PORTAL_URL } from "@/lib/urls";

export default function AdminSidebarNav() {
  const pathname = usePathname();
  const [jamKerjaOpen, setJamKerjaOpen] = useState(
    pathname.startsWith("/admin/jam-kerja") || pathname.startsWith("/admin/tipe-jadwal")
  );

  const presensiItems = [
    { name: "Rekap Harian", href: "/admin/presensi", icon: FileText, exact: true },
    { name: "Rekap Bulanan", href: "/admin/presensi/bulanan", icon: CalendarCheck },
    { name: "Rekap Event", href: "/admin/presensi/event", icon: Sparkles },
    { name: "Laporan Lembur & Dinas", href: "/admin/laporan-tugas", icon: Briefcase },
    { name: "Persetujuan & Rekap Izin", href: "/admin/izin", icon: ClipboardList },
    { name: "Lokasi Presensi", href: "/admin/lokasi-presensi", icon: MapPin },
  ];

  const jamKerjaItems = [
    { name: "Jam Kerja Kantor", href: "/admin/jam-kerja/kantor", icon: Clock },
    { name: "Jam Kerja Shift", href: "/admin/jam-kerja/shift", icon: Clock },
    { name: "Jadwal Sumber Air", href: "/admin/jam-kerja/jadwal-sumber", icon: CalendarDays },
    { name: "Jadwal Shift Satpam", href: "/admin/jam-kerja/jadwal-satpam", icon: Shield },
    { name: "Tipe Jadwal", href: "/admin/tipe-jadwal", icon: Layers },
  ];

  const isJamKerjaActive = pathname.startsWith("/admin/jam-kerja") || pathname.startsWith("/admin/tipe-jadwal");

  return (
    <nav className="flex-1 py-4 px-3 space-y-0.5 overflow-y-auto">
      <a
        href={`${PORTAL_URL}?from_module=1`}
        className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors mb-3 border border-cyan-500/30 bg-cyan-50 dark:bg-cyan-950/20 text-cyan-700 dark:text-cyan-400 hover:bg-cyan-100 dark:hover:bg-cyan-900/30"
      >
        <ChevronLeft className="w-4 h-4 shrink-0 text-cyan-600 dark:text-cyan-400" />
        Kembali ke Portal
      </a>

      <p className="px-3 text-xs font-semibold uppercase tracking-wider mb-2 text-[var(--text-muted)]">Presensi</p>

      {presensiItems.map((item) => {
        const isActive = item.exact 
          ? pathname === item.href 
          : pathname.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors"
            style={{
              background: isActive ? "var(--accent-muted)" : "transparent",
              color: isActive ? "var(--accent)" : "var(--text-secondary)",
              borderLeft: isActive ? "2px solid var(--accent)" : "2px solid transparent",
            }}
          >
            <Icon className="w-4 h-4 shrink-0" style={{ color: isActive ? "var(--accent)" : "var(--text-muted)" }} />
            {item.name}
          </Link>
        );
      })}

      {/* Jam Kerja Group */}
      <p className="px-3 text-xs font-semibold uppercase tracking-wider mt-5 mb-1 text-[var(--text-muted)]">Pengaturan</p>
      <button
        onClick={() => setJamKerjaOpen(!jamKerjaOpen)}
        className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors"
        style={{
          background: isJamKerjaActive ? "var(--accent-muted)" : "transparent",
          color: isJamKerjaActive ? "var(--accent)" : "var(--text-secondary)",
          borderLeft: isJamKerjaActive ? "2px solid var(--accent)" : "2px solid transparent",
        }}
      >
        <span className="flex items-center gap-3">
          <Clock className="w-4 h-4" style={{ color: isJamKerjaActive ? "var(--accent)" : "#fbbf24" }} />
          Jadwal & Jam Kerja
        </span>
        {jamKerjaOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
      </button>

      {jamKerjaOpen && (
        <div className="ml-4 space-y-0.5 border-l pl-3 my-1" style={{ borderColor: "var(--border)" }}>
          {jamKerjaItems.map((sub) => {
            const isActive = pathname === sub.href;
            const Icon = sub.icon;
            return (
              <Link
                key={sub.href}
                href={sub.href}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors"
                style={{
                  color: isActive ? "var(--accent)" : "var(--text-secondary)",
                  background: isActive ? "var(--accent-muted)" : "transparent",
                }}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                {sub.name}
              </Link>
            );
          })}
        </div>
      )}

      {/* Mode Pegawai */}
      <p className="px-3 text-xs font-semibold uppercase tracking-wider mt-5 mb-1 text-[var(--text-muted)]">Mode Presensi</p>
      <Link
        href="/pegawai"
        className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all text-cyan-400 hover:text-cyan-300 hover:bg-cyan-500/10 border border-cyan-500/20"
      >
        <Fingerprint className="w-4 h-4 shrink-0 text-cyan-400" />
        <span>Presensi Mandiri</span>
      </Link>
    </nav>
  );
}

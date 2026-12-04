"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { withBasePath } from "@/lib/urls";
import {
  ArrowLeft,
  Users,
  Calendar,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
  User,
  Loader2,
} from "lucide-react";
import { getTeamAttendanceRecap, TeamMemberRecap } from "@/app/actions/rekapTim";

export default function RekapTimPage() {
  const [loading, setLoading] = useState(true);
  const [isLeader, setIsLeader] = useState(false);
  const [unitLabel, setUnitLabel] = useState("-");
  const [date, setDate] = useState("");
  const [summary, setSummary] = useState({ total: 0, hadir: 0, izinCuti: 0, belumPresensi: 0 });
  const [rows, setRows] = useState<TeamMemberRecap[]>([]);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<"semua" | "Hadir" | "Izin / Cuti" | "Belum Presensi">("semua");

  const loadData = async (targetDate?: string) => {
    setLoading(true);
    const res = await getTeamAttendanceRecap(targetDate);
    if (res.success) {
      setIsLeader(res.isLeader);
      setUnitLabel(res.unitLabel);
      setDate(res.date);
      setSummary(res.summary);
      setRows(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filterStatus !== "semua" && r.status_kehadiran !== filterStatus) return false;
      if (!q) return true;
      return (
        r.nama.toLowerCase().includes(q) ||
        r.nik.toLowerCase().includes(q) ||
        r.bagian.toLowerCase().includes(q)
      );
    });
  }, [rows, search, filterStatus]);

  return (
    <div className="space-y-5 pb-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/pegawai"
            className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors shadow-xs"
          >
            <ArrowLeft size={20} className="stroke-[2.5]" />
          </Link>
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-cyan-500/15 dark:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 flex items-center justify-center shadow-xs">
              <Users size={20} className="stroke-[2.5]" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">Rekap Kehadiran Tim</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">{unitLabel}</p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => loadData(date)}
          disabled={loading}
          className="text-xs font-bold px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 flex items-center gap-1.5 shadow-xs"
        >
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
          <span>Refresh</span>
        </button>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-cyan-500" />
          <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">Memuat data kehadiran tim...</p>
        </div>
      ) : !isLeader ? (
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-3 shadow-md">
          <ShieldCheck className="w-12 h-12 text-slate-400 mx-auto" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Akses Pimpinan Diperlukan</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            Halaman ini khusus untuk Asisten Manajer, Manajer, atau Pimpinan Unit untuk memantau kehadiran timnya.
          </p>
        </div>
      ) : (
        <>
          {/* Summary 4 Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 text-center">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase block">Total Tim</span>
              <span className="text-2xl font-black font-mono text-slate-900 dark:text-white">{summary.total}</span>
            </div>
            <div className="bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-2xl p-3.5 text-center">
              <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 uppercase block">Hadir</span>
              <span className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">{summary.hadir}</span>
            </div>
            <div className="bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-2xl p-3.5 text-center">
              <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400 uppercase block">Izin / Cuti</span>
              <span className="text-2xl font-black font-mono text-amber-600 dark:text-amber-400">{summary.izinCuti}</span>
            </div>
            <div className="bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-2xl p-3.5 text-center">
              <span className="text-[11px] font-bold text-rose-700 dark:text-rose-400 uppercase block">Belum Absen</span>
              <span className="text-2xl font-black font-mono text-rose-600 dark:text-rose-400">{summary.belumPresensi}</span>
            </div>
          </div>

          {/* Date, Search & Filter */}
          <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="relative">
                <Calendar size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-cyan-500" />
                <input
                  type="date"
                  value={date}
                  onChange={(e) => loadData(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl py-2 pl-10 pr-3 text-xs font-bold text-slate-900 dark:text-white"
                />
              </div>
              <div className="relative">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama, NIK, atau bagian..."
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl py-2 pl-10 pr-3 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(["semua", "Hadir", "Izin / Cuti", "Belum Presensi"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterStatus(st)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    filterStatus === st
                      ? "bg-cyan-600 text-white shadow-xs"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {st === "semua" ? "Semua" : st}
                </button>
              ))}
            </div>
          </div>

          {/* List */}
          <div className="space-y-2.5">
            {filtered.length === 0 ? (
              <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Tidak ada data pegawai yang sesuai dengan filter.
              </div>
            ) : (
              filtered.map((item) => (
                <div
                  key={item.id}
                  className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-400 overflow-hidden shrink-0">
                      {item.foto ? (
                        <img
                          src={withBasePath(item.foto.startsWith("/") ? item.foto : `/foto_pegawai/${encodeURI(item.foto)}`)}
                          alt={item.nama}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User size={20} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white truncate">{item.nama}</h4>
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-cyan-600 dark:text-cyan-400">
                          {item.nik}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {item.jabatan} &bull; {item.bagian}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800 pt-2.5 sm:pt-0">
                    {item.status_kehadiran === "Hadir" ? (
                      <div className="text-left sm:text-right text-xs font-mono">
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                          Masuk {item.jam_masuk || "--:--"}
                        </span>
                        <span className="text-slate-400 mx-1.5">|</span>
                        <span className="text-slate-600 dark:text-slate-300 font-semibold">
                          Pulang {item.jam_keluar || "--:--"}
                        </span>
                      </div>
                    ) : item.keterangan ? (
                      <span className="text-xs font-semibold text-amber-600 dark:text-amber-300">
                        {item.keterangan}
                      </span>
                    ) : null}

                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${
                        item.status_kehadiran === "Hadir"
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                          : item.status_kehadiran === "Izin / Cuti"
                          ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                          : "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30"
                      }`}
                    >
                      {item.status_kehadiran === "Hadir" ? (
                        <CheckCircle2 size={12} />
                      ) : item.status_kehadiran === "Izin / Cuti" ? (
                        <Clock size={12} />
                      ) : (
                        <AlertCircle size={12} />
                      )}
                      {item.status_kehadiran}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}

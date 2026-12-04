"use client";

import { useState, useEffect } from "react";
import { getRiwayatPresensi } from "@/app/actions/presensi";
import { Calendar, Clock, CheckCircle2, History, ArrowLeft } from "lucide-react";
import Link from "next/link";

interface RiwayatItem {
  tanggal: string;
  status: string;
  jam_masuk: string | null;
  jam_keluar: string | null;
  jam_masuk_lembur: string | null;
  jam_keluar_lembur: string | null;
}

export default function RiwayatPage() {
  const [riwayat, setRiwayat] = useState<RiwayatItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getRiwayatPresensi().then((data) => {
      setRiwayat(data);
      setLoading(false);
    });
  }, []);

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "Selesai":
      case "Lembur Selesai":
        return "bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/40";
      case "Sedang Bekerja":
      case "Belum Pulang":
        return "bg-cyan-50 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border-cyan-300 dark:border-cyan-500/40";
      case "Sedang Lembur":
        return "bg-amber-50 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-500/40";
      default:
        return "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700";
    }
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link
          href="/pegawai"
          className="p-2 rounded-xl bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors shadow-xs"
        >
          <ArrowLeft size={20} className="stroke-[2.5]" />
        </Link>
        <div className="flex items-center gap-2.5">
          <div className="h-10 w-10 rounded-xl bg-cyan-500/15 dark:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 flex items-center justify-center shadow-xs">
            <History size={20} className="stroke-[2.5]" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Riwayat Presensi</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Rekapitulasi 30 hari terakhir</p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col justify-center items-center py-20 text-slate-400">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-500 mb-3"></div>
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">Memuat riwayat presensi...</p>
        </div>
      ) : riwayat.length === 0 ? (
        <div className="bg-white dark:bg-slate-900/90 rounded-3xl p-8 text-center shadow-md dark:shadow-lg border border-slate-200 dark:border-slate-800">
          <div className="w-14 h-14 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-3 text-slate-400">
            <Calendar size={28} />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">Belum Ada Riwayat</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-xs mx-auto">
            Data presensi Anda dalam 30 hari terakhir belum tercatat.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {riwayat.map((item, idx) => (
            <div key={idx} className="bg-white dark:bg-slate-900/90 rounded-3xl p-4 shadow-sm dark:shadow-lg border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-all">
              {/* Header Card */}
              <div className="flex justify-between items-center mb-3 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                <h3 className="font-bold text-slate-900 dark:text-white text-sm">{formatDate(item.tanggal)}</h3>
                <div className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${getStatusBadge(item.status)}`}>
                  <CheckCircle2 size={12} className="stroke-[2.5]" />
                  <span>{item.status}</span>
                </div>
              </div>

              {/* Body Card */}
              <div className="grid grid-cols-2 gap-3 text-left">
                {/* Jam Kerja Regular */}
                <div className="bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-2xl p-2.5">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider mb-0.5">Masuk</p>
                  <div className="flex items-center gap-1.5">
                    <Clock size={14} className="text-cyan-600 dark:text-cyan-400 stroke-[2.5]" />
                    <span className="font-bold text-slate-900 dark:text-white font-mono text-sm">{item.jam_masuk || '--:--'}</span>
                  </div>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-2xl p-2.5">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider mb-0.5">Pulang</p>
                  <div className="flex items-center gap-1.5">
                    <Clock size={14} className="text-emerald-600 dark:text-emerald-400 stroke-[2.5]" />
                    <span className="font-bold text-slate-900 dark:text-white font-mono text-sm">{item.jam_keluar || '--:--'}</span>
                  </div>
                </div>

                {/* Jam Lembur */}
                {(item.jam_masuk_lembur || item.jam_keluar_lembur) && (
                  <>
                    <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 rounded-2xl p-2.5">
                      <p className="text-[10px] text-amber-700 dark:text-amber-400 font-bold uppercase tracking-wider mb-0.5">Mulai Lembur</p>
                      <div className="flex items-center gap-1.5">
                        <Clock size={14} className="text-amber-600 dark:text-amber-400 stroke-[2.5]" />
                        <span className="font-bold text-slate-900 dark:text-white font-mono text-sm">{item.jam_masuk_lembur || '--:--'}</span>
                      </div>
                    </div>

                    <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 rounded-2xl p-2.5">
                      <p className="text-[10px] text-rose-700 dark:text-rose-400 font-bold uppercase tracking-wider mb-0.5">Selesai Lembur</p>
                      <div className="flex items-center gap-1.5">
                        <Clock size={14} className="text-rose-600 dark:text-rose-400 stroke-[2.5]" />
                        <span className="font-bold text-slate-900 dark:text-white font-mono text-sm">{item.jam_keluar_lembur || '--:--'}</span>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

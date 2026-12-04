"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle, AlertCircle, User, Calendar, Check, X, ShieldCheck, Loader2, RefreshCw, ExternalLink, FileSignature } from "lucide-react";
import { getPendingIzinForLeader, processApprovalIzin } from "@/app/actions/persetujuanIzin";
import { TETE_URL, withBasePath } from "@/lib/urls";

export default function KonfirmasiIzinPage() {
  const [loading, setLoading] = useState(true);
  const [isLeader, setIsLeader] = useState(false);
  const [pendingList, setPendingList] = useState<any[]>([]);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [alert, setAlert] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const loadData = async () => {
    setLoading(true);
    const res = await getPendingIzinForLeader();
    if (res.success) {
      setIsLeader(res.isLeader);
      setPendingList(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAction = async (item: any, action: "terima" | "tolak") => {
    if (!confirm(`Apakah Anda yakin ingin ${action === "terima" ? "menyetujui" : "menolak"} pengajuan izin ${item.nama}?`)) {
      return;
    }

    setProcessingId(item.id);
    setAlert(null);

    const res = await processApprovalIzin(item.id_pegawai, item.tanggal_absen, action);
    if (res.success) {
      setAlert({ type: "success", message: res.message });
      setPendingList((prev) => prev.filter((p) => p.id !== item.id));
    } else {
      setAlert({ type: "error", message: res.message });
    }
    setProcessingId(null);
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/pegawai"
            className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors shadow-xs"
          >
            <ArrowLeft size={20} className="stroke-[2.5]" />
          </Link>
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shadow-xs">
              <ShieldCheck size={20} className="stroke-[2.5]" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Persetujuan Izin Staf</h1>
              <p className="text-xs text-slate-400 font-medium">Verifikasi izin bawahan unit/divisi Anda</p>
            </div>
          </div>
        </div>
        <button
          onClick={loadData}
          disabled={loading}
          className="text-xs font-bold px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white transition-colors shadow-xs flex items-center gap-1.5"
        >
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Alert Notification */}
      {alert && (
        <div
          className={`p-4 rounded-xl flex items-center space-x-3 border shadow-xs ${
            alert.type === "success"
              ? "bg-emerald-950/80 border-emerald-700/60 text-emerald-300"
              : "bg-red-950/80 border-red-700/60 text-red-300"
          }`}
        >
          {alert.type === "success" ? (
            <CheckCircle className="w-5 h-5 shrink-0 text-emerald-400 stroke-[2.5]" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0 text-red-400 stroke-[2.5]" />
          )}
          <span className="text-sm font-bold">{alert.message}</span>
        </div>
      )}

      {/* Main Content */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
          <p className="text-sm font-semibold text-slate-400">Memuat permohonan izin staf...</p>
        </div>
      ) : !isLeader ? (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-8 text-center space-y-3 shadow-xl">
          <ShieldCheck className="w-12 h-12 text-slate-600 mx-auto" />
          <h3 className="text-base font-bold text-white">Akses Pimpinan Diperlukan</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Halaman ini khusus untuk Asisten Manajer, Manajer, atau Pimpinan Unit yang memiliki wewenang persetujuan izin staf.
          </p>
          <div className="pt-2">
            <Link
              href="/pegawai"
              className="inline-block px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition-all border border-slate-700"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      ) : pendingList.length === 0 ? (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-8 text-center space-y-3 shadow-xl">
          <div className="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto">
            <Check className="w-6 h-6 stroke-[3]" />
          </div>
          <h3 className="text-base font-bold text-white">Semua Pengajuan Selesai</h3>
          <p className="text-xs text-slate-400 max-w-xs mx-auto">
            Tidak ada permohonan izin dari staf di unit/divisi Anda yang menunggu persetujuan saat ini.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-400 px-1">
            <span>{pendingList.length} Pengajuan Menunggu Verifikasi</span>
          </div>

          <div className="grid gap-3">
            {pendingList.map((item) => {
              const isItemProcessing = processingId === item.id;
              const photoSrc = item.foto
                ? withBasePath(item.foto.startsWith("/") ? item.foto : `/foto_pegawai/${item.foto}`)
                : null;
              const dates: string[] = Array.isArray(item.tanggal_list) && item.tanggal_list.length > 0
                ? item.tanggal_list
                : [item.tanggal_absen];
              const dateLabel =
                dates.length > 1
                  ? `${dates[0]} s/d ${dates[dates.length - 1]} (${dates.length} hari)`
                  : dates[0];

              return (
                <div
                  key={item.tte_document_id ? `tte-${item.tte_document_id}` : `row-${item.id}`}
                  className="bg-slate-900/90 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 shadow-xl transition-all flex flex-col gap-4 overflow-hidden"
                >
                  {/* Top: Profile & Leave Info */}
                  <div className="flex items-start space-x-3.5 min-w-0">
                    {photoSrc ? (
                      <img
                        src={photoSrc}
                        alt={item.nama}
                        className="w-12 h-12 rounded-xl object-cover border border-slate-700 shrink-0 shadow-xs"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-400 shrink-0">
                        <User className="w-6 h-6" />
                      </div>
                    )}

                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-bold text-white text-sm leading-tight">{item.nama}</h4>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-cyan-300 font-mono font-bold">
                          NIK: {item.nik}
                        </span>
                        {item.tte_document_id && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/20 border border-blue-500/40 text-blue-300 font-bold uppercase tracking-wider">
                            Proses TTE
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-400 font-medium">
                        {item.jabatan} &bull; <span className="text-slate-200 font-semibold">{item.bagian}</span>
                      </p>

                      <div className="pt-1 flex flex-wrap items-center gap-2 text-xs">
                        <div className="flex items-center gap-1.5 text-amber-300 bg-amber-950/60 border border-amber-800/60 px-2.5 py-0.5 rounded-lg font-bold">
                          <Calendar className="w-3.5 h-3.5 text-amber-400 stroke-[2.5]" />
                          <span>{dateLabel}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-300 bg-slate-800 px-2.5 py-0.5 rounded-lg border border-slate-700 font-semibold">
                          <span className="text-slate-400">Tipe:</span>
                          <span className="font-bold text-white">{item.keterangan}</span>
                        </div>
                        {item.nomor_surat && (
                          <span className="text-[11px] px-2.5 py-0.5 rounded-lg bg-slate-800/80 border border-slate-700 text-slate-300 font-mono">
                            {item.nomor_surat}
                          </span>
                        )}
                      </div>

                      {item.info && item.info !== "-" && (
                        <p className="text-xs text-slate-300 italic bg-slate-950/60 p-2.5 rounded-lg border border-slate-800 mt-1 break-words">
                          &ldquo;{item.info}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Bottom: Actions */}
                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-800 pt-3">
                    {item.tte_document_id ? (
                      <a
                        href={`${TETE_URL}/documents/${item.tte_document_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs shadow-sm transition-all"
                      >
                        <FileSignature className="w-4 h-4 stroke-[2.5]" />
                        <span>Buka &amp; Tandatangani di TTE</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    ) : (
                      <>
                        <button
                          onClick={() => handleAction(item, "terima")}
                          disabled={isItemProcessing}
                          className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-xs transition-all disabled:opacity-50"
                        >
                          {isItemProcessing ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Check className="w-4 h-4 stroke-[3]" />
                          )}
                          Setujui
                        </button>

                        <button
                          onClick={() => handleAction(item, "tolak")}
                          disabled={isItemProcessing}
                          className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/80 text-rose-300 border border-rose-800/60 font-bold text-xs transition-all disabled:opacity-50"
                        >
                          {isItemProcessing ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <X className="w-4 h-4 stroke-[3]" />
                          )}
                          Tolak
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

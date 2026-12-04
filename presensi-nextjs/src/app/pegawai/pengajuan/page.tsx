"use client";

import { useState, useEffect } from "react";
import { 
  ArrowLeft, 
  Send, 
  FileText, 
  Calendar, 
  Clock, 
  Loader2, 
  CheckCircle2, 
  XCircle,
  AlertCircle, 
  Palmtree, 
  Coffee, 
  CalendarDays,
  Info,
  RefreshCw,
  Phone,
  ExternalLink,
  ShieldCheck
} from "lucide-react";
import Link from "next/link";
import {
  submitPengajuanCutiIzin,
  getRiwayatPengajuanPegawai,
  getInfoHakCutiPegawai,
  RiwayatPengajuanItem,
  InfoHakCuti,
} from "@/app/actions/pengajuan";
import KalenderNasionalPicker from "@/components/KalenderNasionalPicker";
import { TETE_URL } from "@/lib/urls";

type KategoriType = "cuti" | "ijin";

export default function PengajuanPage() {
  const [activeTab, setActiveTab] = useState<"form" | "riwayat">("form");
  const [loading, setLoading] = useState(false);
  const [loadingRiwayat, setLoadingRiwayat] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [lastSubmittedTte, setLastSubmittedTte] = useState<{ nomor_surat?: string | null; tte_document_id?: string | null } | null>(null);

  const todayStr = new Date().toISOString().split("T")[0];

  // Form State
  const [kategori, setKategori] = useState<KategoriType>("cuti");
  const [jenis, setJenis] = useState("Cuti Tahunan");
  const [selectedDates, setSelectedDates] = useState<string[]>([todayStr]);
  const [jam, setJam] = useState("08:00");
  const [keterangan, setKeterangan] = useState("");
  const [kontakDarurat, setKontakDarurat] = useState("");

  // Riwayat & Sisa Hak Cuti State
  const [riwayat, setRiwayat] = useState<RiwayatItemDisplay[]>([]);
  const [infoCuti, setInfoCuti] = useState<InfoHakCuti | null>(null);
  const [filterKategori, setFilterKategori] = useState<"semua" | "cuti" | "ijin">("semua");
  const [filterStatus, setFilterStatus] = useState<"semua" | "approved" | "pending" | "rejected">("semua");

  interface RiwayatItemDisplay extends RiwayatPengajuanItem {}

  // List of Jenis options
  const jenisCutiOptions = [
    { value: "Cuti Tahunan", label: "Cuti Tahunan", desc: "Hak cuti tahunan reguler pegawai" },
    { value: "Cuti Penting", label: "Cuti Alasan Penting", desc: "Keluarga inti sakit keras, menikah, atau berduka" },
    { value: "Cuti Sakit", label: "Cuti Sakit", desc: "Kondisi kesehatan tidak memungkinkan bekerja" },
    { value: "Cuti Bersalin", label: "Cuti Bersalin / Melahirkan", desc: "Cuti menjelang & pasca persalinan" },
    { value: "Cuti Besar", label: "Cuti Besar / Panjang", desc: "Cuti masa kerja pengabdian panjang" },
  ];

  const jenisIzinOptions = [
    { value: "Ijin Libur", label: "Ijin Libur (Lepas Piket / Shift)", desc: "Penggantian jadwal libur / tukar shift" },
    { value: "Ijin Tidak Masuk", label: "Ijin Tidak Masuk Kerja", desc: "Izin berhalangan hadir dengan alasan tertentu" },
    { value: "Ijin Pribadi", label: "Ijin Keperluan Pribadi / Keluarga", desc: "Keperluan mendesak keluarga di jam kerja" },
    { value: "Ijin Terlambat", label: "Ijin Datang Terlambat", desc: "Toleransi datang setelah jam masuk resmi" },
    { value: "Ijin Pulang Cepat", label: "Ijin Pulang Sebelum Waktu", desc: "Keperluan mendadak sebelum jam kantor selesai" },
    { value: "Dinas Luar", label: "Dinas Luar / Tugas Kantor", desc: "Penugasan operasional di luar lingkungan kantor" },
  ];

  // Auto update default jenis when switching kategori
  const handleKategoriChange = (kat: KategoriType) => {
    setKategori(kat);
    if (kat === "cuti") {
      setJenis("Cuti Tahunan");
    } else {
      setJenis("Ijin Libur");
    }
  };

  // Total hari berdasarkan tanggal yang diklik di kalender
  const totalHari = selectedDates.length;

  // Load Riwayat & Info Hak Cuti
  const loadRiwayat = async () => {
    setLoadingRiwayat(true);
    try {
      const [resRiwayat, resCuti] = await Promise.all([
        getRiwayatPengajuanPegawai(),
        getInfoHakCutiPegawai(),
      ]);
      if (resRiwayat.success) {
        setRiwayat(resRiwayat.data);
      }
      if (resCuti.success && resCuti.data) {
        setInfoCuti(resCuti.data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingRiwayat(false);
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("tab") === "riwayat") {
        setActiveTab("riwayat");
      }
    }
    loadRiwayat();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    setLastSubmittedTte(null);

    if (totalHari <= 0) {
      setErrorMsg("Pilih minimal 1 tanggal pada kalender terlebih dahulu.");
      return;
    }

    if (totalHari > 31) {
      setErrorMsg("Maksimal pemilihan adalah 31 hari per permohonan.");
      return;
    }

    if (!keterangan.trim()) {
      setErrorMsg("Keterangan atau alasan pengajuan wajib diisi.");
      return;
    }

    setLoading(true);

    const sortedSelected = [...selectedDates].sort();
    try {
      const res = await submitPengajuanCutiIzin({
        kategori,
        jenis,
        tipe_durasi: sortedSelected.length > 1 ? "rentang" : "satu_hari",
        tanggal_mulai: sortedSelected[0],
        tanggal_selesai: sortedSelected[sortedSelected.length - 1],
        tanggal_list: sortedSelected,
        jam,
        keterangan,
        kontak_darurat: kontakDarurat || undefined,
      });

      if (!res.success) {
        throw new Error(res.message);
      }

      setSuccessMsg(res.message);
      if (res.tte_document_id || res.nomor_surat) {
        setLastSubmittedTte({
          nomor_surat: res.nomor_surat,
          tte_document_id: res.tte_document_id,
        });
      }

      setKeterangan("");
      setKontakDarurat("");
      loadRiwayat();

      // Switch to riwayat tab after short delay
      setTimeout(() => {
        setActiveTab("riwayat");
      }, 2000);
    } catch (err: any) {
      setErrorMsg(err.message || "Gagal mengirim pengajuan");
    } finally {
      setLoading(false);
    }
  };

  const formatDateDisplay = (dStr: string) => {
    try {
      const d = new Date(dStr);
      return d.toLocaleDateString("id-ID", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return dStr;
    }
  };

  const getStatusBadge = (status: "pending" | "approved" | "rejected") => {
    switch (status) {
      case "approved":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 size={12} className="stroke-[2.5]" />
            Disetujui
          </span>
        );
      case "rejected":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
            <XCircle size={12} className="stroke-[2.5]" />
            Ditolak
          </span>
        );
      case "pending":
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
            <Clock size={12} className="stroke-[2.5]" />
            Menunggu
          </span>
        );
    }
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/pegawai"
            className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors shadow-xs"
          >
            <ArrowLeft size={20} className="stroke-[2.5]" />
          </Link>
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center shadow-md shadow-emerald-950/20">
              <FileText size={20} className="stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900 dark:text-white">Pengajuan Cuti & Ijin</h1>
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/30 flex items-center gap-1">
                  <ShieldCheck size={11} /> TTE Aktif
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Permohonan cuti tahunan & ijin libur kerja terintegrasi AetherSign Vault</p>
            </div>
          </div>
        </div>

        {activeTab === "riwayat" && (
          <button
            onClick={loadRiwayat}
            disabled={loadingRiwayat}
            className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors shadow-xs"
            title="Refresh Riwayat"
          >
            <RefreshCw size={18} className={loadingRiwayat ? "animate-spin text-cyan-500" : ""} />
          </button>
        )}
      </div>

      {/* Kartu Sisa Hak Cuti Tahunan */}
      {infoCuti && (
        <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-4 sm:p-5 shadow-sm dark:shadow-lg border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Palmtree size={16} className="stroke-[2.5]" />
              </div>
              <div>
                <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                  Sisa Hak Cuti Tahunan ({infoCuti.tahun})
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Jatah tahunan {infoCuti.jatah_tahunan} hari kerja
                </p>
              </div>
            </div>

            <div className="text-right">
              <span
                className={`text-xl sm:text-2xl font-black font-mono ${
                  infoCuti.sisa_hak_cuti <= 0
                    ? "text-rose-600 dark:text-rose-400"
                    : infoCuti.sisa_hak_cuti <= 3
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {infoCuti.sisa_hak_cuti}
              </span>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                {" "}
                / {infoCuti.jatah_tahunan} Hari
              </span>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                infoCuti.sisa_hak_cuti <= 0
                  ? "bg-rose-500"
                  : infoCuti.sisa_hak_cuti <= 3
                  ? "bg-amber-500"
                  : "bg-emerald-500"
              }`}
              style={{
                width: `${Math.min(100, Math.round((infoCuti.sisa_hak_cuti / infoCuti.jatah_tahunan) * 100))}%`,
              }}
            />
          </div>

          {/* Breakdown 3 kolom */}
          <div className="grid grid-cols-3 gap-2 pt-1 text-center">
            <div className="bg-slate-50 dark:bg-slate-800/70 rounded-xl p-2 border border-slate-200/70 dark:border-slate-700/60">
              <span className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                Terpakai
              </span>
              <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white font-mono">
                {infoCuti.terpakai_disetujui} Hari
              </span>
            </div>
            <div className="bg-amber-50/70 dark:bg-amber-500/10 rounded-xl p-2 border border-amber-200/70 dark:border-amber-500/20">
              <span className="block text-[10px] font-bold text-amber-700 dark:text-amber-400 uppercase">
                Menunggu
              </span>
              <span className="text-xs sm:text-sm font-extrabold text-amber-700 dark:text-amber-300 font-mono">
                {infoCuti.menunggu_persetujuan} Hari
              </span>
            </div>
            <div className="bg-emerald-50/70 dark:bg-emerald-500/10 rounded-xl p-2 border border-emerald-200/70 dark:border-emerald-500/20">
              <span className="block text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase">
                Est. Tersedia
              </span>
              <span className="text-xs sm:text-sm font-extrabold text-emerald-700 dark:text-emerald-300 font-mono">
                {infoCuti.sisa_setelah_pending} Hari
              </span>
            </div>
          </div>

          {(infoCuti.cuti_lainnya_disetujui > 0 || infoCuti.izin_disetujui > 0) && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
              Catatan tahun {infoCuti.tahun}: {infoCuti.cuti_lainnya_disetujui} hari cuti lainnya &{" "}
              {infoCuti.izin_disetujui} hari izin disetujui (tidak memotong jatah Cuti Tahunan).
            </p>
          )}
        </div>
      )}

      {/* Tabs */}
      <div className="flex p-1 bg-slate-200/80 dark:bg-slate-800/80 rounded-2xl border border-slate-300/60 dark:border-slate-700/60">
        <button
          onClick={() => setActiveTab("form")}
          className={`flex-1 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 ${
            activeTab === "form"
              ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm border border-slate-200/50 dark:border-slate-800"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <FileText size={16} />
          Form Pengajuan
        </button>
        <button
          onClick={() => setActiveTab("riwayat")}
          className={`flex-1 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 ${
            activeTab === "riwayat"
              ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm border border-slate-200/50 dark:border-slate-800"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <Clock size={16} />
          Riwayat Pengajuan
          {riwayat.some((r) => r.status === "pending") && (
            <span className="h-2 w-2 rounded-full bg-amber-500"></span>
          )}
        </button>
      </div>

      {/* TAB 1: FORM PENGAJUAN */}
      {activeTab === "form" && (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 1. Pilih Kategori Utama (Cuti vs Ijin Libur) */}
          <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-4 sm:p-5 shadow-sm dark:shadow-lg border border-slate-200 dark:border-slate-800 space-y-3">
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider block">
              1. Pilih Kategori Permohonan
            </label>
            <div className="grid grid-cols-2 gap-3">
              {/* Card Kategori Cuti */}
              <button
                type="button"
                onClick={() => handleKategoriChange("cuti")}
                className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between gap-2.5 ${
                  kategori === "cuti"
                    ? "bg-emerald-500/10 dark:bg-emerald-500/20 border-emerald-500 text-emerald-900 dark:text-emerald-200 shadow-sm"
                    : "bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className={`p-2 rounded-lg ${kategori === "cuti" ? "bg-emerald-500 text-white" : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300"}`}>
                    <Palmtree size={18} />
                  </div>
                  {kategori === "cuti" && (
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-500 text-white">
                      Aktif
                    </span>
                  )}
                </div>
                <div>
                  <h3 className="font-bold text-sm">Cuti Pegawai</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Tahunan, penting, sakit, bersalin</p>
                </div>
              </button>

              {/* Card Kategori Ijin Libur */}
              <button
                type="button"
                onClick={() => handleKategoriChange("ijin")}
                className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between gap-2.5 ${
                  kategori === "ijin"
                    ? "bg-cyan-500/10 dark:bg-cyan-500/20 border-cyan-500 text-cyan-900 dark:text-cyan-200 shadow-sm"
                    : "bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className={`p-2 rounded-lg ${kategori === "ijin" ? "bg-cyan-500 text-white" : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300"}`}>
                    <Coffee size={18} />
                  </div>
                  {kategori === "ijin" && (
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-cyan-500 text-white">
                      Aktif
                    </span>
                  )}
                </div>
                <div>
                  <h3 className="font-bold text-sm">Ijin Libur / Izin</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Lepas piket, keperluan pribadi, dinas</p>
                </div>
              </button>
            </div>

            {/* Dropdown Jenis Spesifik */}
            <div className="pt-2">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5 block">
                Jenis {kategori === "cuti" ? "Cuti" : "Izin"}
              </label>
              <div className="relative">
                <select
                  value={jenis}
                  onChange={(e) => setJenis(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-slate-900 dark:text-white text-sm font-bold outline-none appearance-none focus:border-cyan-500 transition-all cursor-pointer"
                >
                  {(kategori === "cuti" ? jenisCutiOptions : jenisIzinOptions).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label} — {opt.desc}
                    </option>
                  ))}
                </select>
                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 font-bold text-xs">
                  ▼
                </div>
              </div>
            </div>
          </div>

          {/* 2. Durasi & Kalender Nasional Indonesia */}
          <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-4 sm:p-5 shadow-sm dark:shadow-lg border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                2. Kalender & Waktu Pelaksanaan
              </label>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-blue-500/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/30 flex items-center gap-1">
                <CalendarDays size={12} />
                Dipilih: {totalHari} Hari
              </span>
            </div>

            <KalenderNasionalPicker
              selectedDates={selectedDates}
              onChange={setSelectedDates}
              allowHolidayInRange={kategori === "ijin" && jenis === "Ijin Libur"}
              todayStr={todayStr}
            />

            <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                <Clock size={13} className="text-cyan-500 stroke-[2.5]" />
                Jam Mulai / Rujukan (Opsional)
              </label>
              <input
                type="time"
                value={jam}
                onChange={(e) => setJam(e.target.value)}
                className="w-full sm:w-56 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-slate-900 dark:text-white text-sm font-semibold outline-none focus:border-cyan-500 transition-all"
              />
            </div>
          </div>

          {/* 3. Detail Keterangan & Kontak */}
          <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-4 sm:p-5 shadow-sm dark:shadow-lg border border-slate-200 dark:border-slate-800 space-y-3">
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <FileText size={15} className="text-emerald-500 stroke-[2.5]" />
                3. Alasan / Keterangan Keperluan <span className="text-rose-500">*</span>
              </label>
              <textarea
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                rows={3}
                placeholder="Tuliskan keterangan lengkap alasan pengajuan cuti atau ijin libur Anda..."
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3.5 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm font-medium outline-none focus:border-cyan-500 transition-all resize-none"
                required
              ></textarea>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Phone size={14} className="text-blue-500 stroke-[2.5]" />
                Alamat / Kontak Selama Cuti (Opsional)
              </label>
              <input
                type="text"
                value={kontakDarurat}
                onChange={(e) => setKontakDarurat(e.target.value)}
                placeholder="Contoh: Magelang / 08123456789"
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm font-medium outline-none focus:border-cyan-500 transition-all"
              />
            </div>
          </div>

          {/* Feedback Messages */}
          {kategori === "cuti" &&
            jenis === "Cuti Tahunan" &&
            infoCuti &&
            totalHari > infoCuti.sisa_setelah_pending && (
              <div className="bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-700/60 text-amber-800 dark:text-amber-300 p-3.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2">
                <AlertCircle size={18} className="shrink-0 stroke-[2.5]" />
                <span>
                  Perhatian: Jumlah hari yang dipilih ({totalHari} hari) melebihi estimasi sisa hak cuti tahunan Anda ({infoCuti.sisa_setelah_pending} hari).
                </span>
              </div>
            )}

          {errorMsg && (
            <div className="bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-700/60 text-rose-700 dark:text-rose-300 p-3.5 rounded-xl text-sm font-bold flex items-center gap-2">
              <AlertCircle size={18} className="shrink-0 stroke-[2.5]" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-700/60 text-emerald-700 dark:text-emerald-300 p-3.5 rounded-xl text-sm font-bold space-y-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={18} className="shrink-0 stroke-[2.5]" />
                <span>{successMsg}</span>
              </div>
              {lastSubmittedTte?.tte_document_id && (
                <div className="pt-1 flex items-center gap-2">
                  <a
                    href={`${TETE_URL}/documents/${lastSubmittedTte.tte_document_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-xs transition-all"
                  >
                    <ExternalLink size={13} />
                    Buka Dokumen TTE di AetherSign Vault
                  </a>
                </div>
              )}
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-blue-600 via-cyan-600 to-teal-500 hover:from-blue-500 hover:to-teal-400 text-white py-3.5 rounded-xl font-bold text-base shadow-lg shadow-cyan-950/30 border border-cyan-400/30 active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 size={20} className="animate-spin" /> Mengirim & Menerbitkan Dokumen TTE...
              </>
            ) : (
              <>
                <Send size={18} className="stroke-[2.5]" /> Kirim Pengajuan {kategori === "cuti" ? "Cuti" : "Ijin"} ({totalHari > 0 ? `${totalHari} Hari` : "0 Hari"})
              </>
            )}
          </button>
        </form>
      )}

      {/* TAB 2: RIWAYAT PENGAJUAN SAYA */}
      {activeTab === "riwayat" && (
        <div className="space-y-3">
          {loadingRiwayat ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin text-cyan-500 mb-2" />
              <p className="text-sm font-semibold">Memuat riwayat pengajuan Anda...</p>
            </div>
          ) : riwayat.length === 0 ? (
            <div className="bg-white dark:bg-slate-900/90 rounded-3xl p-8 text-center shadow-sm dark:shadow-lg border border-slate-200 dark:border-slate-800">
              <div className="w-14 h-14 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-3 text-slate-400">
                <Coffee size={26} />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">Belum Ada Pengajuan</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-xs mx-auto mb-4">
                Anda belum pernah mengajukan cuti atau ijin libur sebelumnya.
              </p>
              <button
                onClick={() => setActiveTab("form")}
                className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition-all shadow-sm"
              >
                Buat Pengajuan Baru
              </button>
            </div>
          ) : (() => {
            const filteredRiwayat = riwayat.filter((item) => {
              const isCuti = String(item.keterangan || "").toLowerCase().includes("cuti");
              if (filterKategori === "cuti" && !isCuti) return false;
              if (filterKategori === "ijin" && isCuti) return false;
              if (filterStatus !== "semua" && item.status !== filterStatus) return false;
              return true;
            });

            return (
              <div className="space-y-3">
                {/* Filter Bar */}
                <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-3 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(["semua", "cuti", "ijin"] as const).map((kat) => (
                      <button
                        key={kat}
                        type="button"
                        onClick={() => setFilterKategori(kat)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                          filterKategori === kat
                            ? "bg-cyan-600 text-white shadow-xs"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                        }`}
                      >
                        {kat === "semua" ? "Semua Jenis" : kat === "cuti" ? "Cuti" : "Ijin"}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: "semua", label: "Semua Status" },
                        { id: "approved", label: "Disetujui" },
                        { id: "pending", label: "Menunggu" },
                        { id: "rejected", label: "Ditolak" },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setFilterStatus(st.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                          filterStatus === st.id
                            ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredRiwayat.length === 0 ? (
                  <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-6 text-center border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                    Tidak ada data pengajuan yang sesuai dengan filter yang dipilih.
                  </div>
                ) : (
                  filteredRiwayat.map((item) => (
                <div
                  key={item.id}
                  className="bg-white dark:bg-slate-900/90 rounded-2xl p-4 shadow-sm dark:shadow-md border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-all space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                          {item.keterangan || "Ijin / Cuti"}
                        </span>
                        {item.nomor_surat && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                            {item.nomor_surat}
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 flex items-center gap-1 mt-0.5">
                        <Calendar size={12} />
                        {formatDateDisplay(item.tanggal_absen)}
                        {item.jam_absen && ` • ${item.jam_absen} WIB`}
                      </span>
                    </div>
                    {getStatusBadge(item.status)}
                  </div>

                  {item.info && (
                    <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-2.5 text-xs text-slate-600 dark:text-slate-300 border border-slate-100 dark:border-slate-700/60 leading-relaxed">
                      <span className="font-semibold text-slate-500 dark:text-slate-400 block text-[10px] uppercase tracking-wider mb-0.5">
                        Keterangan / Alasan:
                      </span>
                      {item.info}
                    </div>
                  )}

                  <div className="pt-1 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-100 dark:border-slate-800">
                    <span className="flex items-center gap-1">
                      <Info size={11} />
                      {item.status === "approved"
                        ? "Telah disetujui & disinkronkan ke rekap presensi"
                        : item.status === "rejected"
                        ? "Pengajuan tidak disetujui oleh atasan"
                        : "Sedang menunggu verifikasi atasan / admin"}
                    </span>

                    {item.tte_document_id && (
                      <a
                        href={`${TETE_URL}/documents/${item.tte_document_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 font-bold border border-blue-500/30 transition-colors"
                      >
                        <FileText size={12} />
                        <span>Dokumen TTE</span>
                        <ExternalLink size={10} />
                      </a>
                    )}
                  </div>
                </div>
                  ))
                )}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}

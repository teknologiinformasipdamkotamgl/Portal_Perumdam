"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { 
  ArrowLeft, Clock, Car, Users, Check, Calendar, 
  FileText, Loader2, CheckCircle2, AlertCircle, History, 
  ShieldCheck, Search, ChevronRight, Briefcase, Receipt, FileCheck2
} from "lucide-react";
import Link from "next/link";
import { 
  getLeaderAndSubordinates, 
  createPenugasanLembur, 
  createPenugasanDinasLuar, 
  getRiwayatPenugasanAtasan 
} from "@/app/actions/penugasan";
import PengajuanUpahLemburSection from "./PengajuanUpahLemburSection";

export default function PenugasanPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isLeader, setIsLeader] = useState(false);
  const [leader, setLeader] = useState<any>(null);
  const [subordinates, setSubordinates] = useState<any[]>([]);

  // Active Tab: 'lembur' | 'dinas' | 'pengajuan_lembur' | 'riwayat'
  const [activeTab, setActiveTab] = useState<"lembur" | "dinas" | "pengajuan_lembur" | "riwayat">("lembur");

  // Selection state
  const [selectedPegawaiIds, setSelectedPegawaiIds] = useState<number[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  // Form Lembur
  const [lemburData, setLemburData] = useState({
    tanggal: new Date().toISOString().split("T")[0],
    jam_mulai: "16:30",
    jam_selesai: "20:00",
    keterangan: "",
  });

  // Form Dinas
  const [dinasData, setDinasData] = useState({
    tanggal: new Date().toISOString().split("T")[0],
    jam_keluar: "09:00",
    jam_masuk: "11:30",
    keterangan: "dinas",
    keperluan: "",
  });

  // Riwayat
  const [riwayatLembur, setRiwayatLembur] = useState<any[]>([]);
  const [riwayatDinas, setRiwayatDinas] = useState<any[]>([]);
  const [loadingRiwayat, setLoadingRiwayat] = useState(false);

  // Messages
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Load Leader & Subordinates
  useEffect(() => {
    getLeaderAndSubordinates().then((res) => {
      if (res.success && res.isLeader) {
        setIsLeader(true);
        setLeader(res.leader);
        setSubordinates(res.subordinates || []);
      } else {
        setIsLeader(false);
      }
      setLoading(false);
    });
  }, []);

  // Fetch Riwayat when activeTab === 'riwayat'
  useEffect(() => {
    if (activeTab === "riwayat") {
      setLoadingRiwayat(true);
      getRiwayatPenugasanAtasan().then((res) => {
        if (res.success) {
          setRiwayatLembur(res.lemburList || []);
          setRiwayatDinas(res.dinasList || []);
        }
        setLoadingRiwayat(false);
      });
    }
  }, [activeTab]);

  const toggleSelectPegawai = (id: number) => {
    if (selectedPegawaiIds.includes(id)) {
      setSelectedPegawaiIds(selectedPegawaiIds.filter((item) => item !== id));
    } else {
      setSelectedPegawaiIds([...selectedPegawaiIds, id]);
    }
  };

  const handleSelectAll = () => {
    if (selectedPegawaiIds.length === filteredSubordinates.length) {
      setSelectedPegawaiIds([]);
    } else {
      setSelectedPegawaiIds(filteredSubordinates.map((s) => s.id));
    }
  };

  const filteredSubordinates = subordinates.filter((s) => {
    const q = searchQuery.toLowerCase();
    return (
      (s.nama || "").toLowerCase().includes(q) ||
      (s.nik || "").toLowerCase().includes(q) ||
      (s.jabatan || "").toLowerCase().includes(q)
    );
  });

  const handleSubmitLembur = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedPegawaiIds.length === 0) {
      setErrorMsg("Harap pilih minimal 1 orang staf yang ditugaskan.");
      return;
    }
    if (!lemburData.keterangan.trim()) {
      setErrorMsg("Uraian tugas lembur wajib diisi.");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");
    setSuccessMsg("");

    const res = await createPenugasanLembur({
      id_pegawai_list: selectedPegawaiIds,
      tanggal: lemburData.tanggal,
      jam_mulai: lemburData.jam_mulai,
      jam_selesai: lemburData.jam_selesai,
      keterangan: lemburData.keterangan,
    });

    setSubmitting(false);

    if (res.success) {
      setSuccessMsg(res.message);
      setSelectedPegawaiIds([]);
      setLemburData({
        ...lemburData,
        keterangan: "",
      });
      setTimeout(() => setSuccessMsg(""), 4000);
    } else {
      setErrorMsg(res.message);
    }
  };

  const handleSubmitDinas = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedPegawaiIds.length === 0) {
      setErrorMsg("Harap pilih minimal 1 orang staf yang izin keluar dinas.");
      return;
    }
    if (!dinasData.keperluan.trim()) {
      setErrorMsg("Keperluan / rincian dinas luar kantor wajib diisi.");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");
    setSuccessMsg("");

    const res = await createPenugasanDinasLuar({
      id_pegawai_list: selectedPegawaiIds,
      tanggal: dinasData.tanggal,
      jam_keluar: dinasData.jam_keluar,
      jam_masuk: dinasData.jam_masuk,
      keterangan: dinasData.keterangan,
      keperluan: dinasData.keperluan,
    });

    setSubmitting(false);

    if (res.success) {
      setSuccessMsg(res.message);
      setSelectedPegawaiIds([]);
      setDinasData({
        ...dinasData,
        keperluan: "",
      });
      setTimeout(() => setSuccessMsg(""), 4000);
    } else {
      setErrorMsg(res.message);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-slate-400 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-cyan-500" />
        <p className="text-sm">Memuat hak akses penugasan atasan...</p>
      </div>
    );
  }

  if (!isLeader) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 text-center shadow-md space-y-4 max-w-md mx-auto my-12">
        <div className="w-16 h-16 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto border border-amber-200 dark:border-amber-800">
          <ShieldCheck size={36} />
        </div>
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Akses Khusus Atasan</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Menu ini diperuntukkan bagi Pimpinan / Atasan Langsung untuk memberikan perintah tugas lembur dan izin keluar dinas kepada staf.
        </p>
        <Link
          href="/pegawai"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 transition-colors"
        >
          Kembali ke Beranda
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-in fade-in pb-12">
      {/* Top Header */}
      <div className="flex items-center gap-3">
        <Link
          href="/pegawai"
          className="w-9 h-9 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs flex items-center justify-center text-slate-700 dark:text-slate-200 hover:text-cyan-600 transition-colors"
        >
          <ArrowLeft size={18} />
        </Link>
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white leading-tight">
            Penugasan Staf
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Pemberian Tugas Lembur & Izin Keluar Dinas Luar
          </p>
        </div>
      </div>

      {/* Leader Badge Info */}
      <div className="bg-gradient-to-r from-cyan-600 via-blue-600 to-indigo-700 rounded-3xl p-4 sm:p-5 text-white shadow-lg flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center text-white font-extrabold text-xl shrink-0">
            <Briefcase size={22} />
          </div>
          <div>
            <span className="text-[11px] font-bold text-cyan-200 uppercase tracking-wider block">
              Atasan Penanggung Jawab
            </span>
            <h2 className="text-base font-extrabold leading-tight">
              {leader?.nama}
            </h2>
            <p className="text-xs text-blue-100 font-medium mt-0.5">
              {leader?.jabatan} • {leader?.bagian}
            </p>
          </div>
        </div>
        <span className="text-xs font-bold bg-white/20 border border-white/30 px-3 py-1.5 rounded-full hidden sm:inline-block">
          {subordinates.length} Staf Terdaftar
        </span>
      </div>

      {/* Tabs */}
      <div className="flex bg-slate-100 dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 gap-1.5">
        <button
          type="button"
          onClick={() => { setActiveTab("lembur"); setErrorMsg(""); setSuccessMsg(""); }}
          className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 ${
            activeTab === "lembur"
              ? "bg-white dark:bg-slate-800 text-cyan-600 dark:text-cyan-400 shadow-sm border border-slate-200 dark:border-slate-700"
              : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <Clock size={15} className="stroke-[2.5]" />
          <span>Tugas Lembur</span>
        </button>

        <button
          type="button"
          onClick={() => { setActiveTab("dinas"); setErrorMsg(""); setSuccessMsg(""); }}
          className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 ${
            activeTab === "dinas"
              ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm border border-slate-200 dark:border-slate-700"
              : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <Car size={15} className="stroke-[2.5]" />
          <span>Dinas Luar</span>
        </button>

        <button
          type="button"
          onClick={() => { setActiveTab("pengajuan_lembur"); setErrorMsg(""); setSuccessMsg(""); }}
          className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 ${
            activeTab === "pengajuan_lembur"
              ? "bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-400 shadow-sm border border-slate-200 dark:border-slate-700"
              : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <Receipt size={15} className="stroke-[2.5]" />
          <span>Pengajuan Upah Lembur</span>
        </button>

        <button
          type="button"
          onClick={() => { setActiveTab("riwayat"); setErrorMsg(""); setSuccessMsg(""); }}
          className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 ${
            activeTab === "riwayat"
              ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm border border-slate-200 dark:border-slate-700"
              : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <History size={15} className="stroke-[2.5]" />
          <span>Riwayat Penugasan</span>
        </button>
      </div>

      {/* Notifications */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs flex items-center gap-2.5 shadow-xs">
          <AlertCircle size={16} className="shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-2.5 shadow-xs">
          <CheckCircle2 size={16} className="shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* TAB 1: FORM TUGAS LEMBUR */}
      {activeTab === "lembur" && (
        <form onSubmit={handleSubmitLembur} className="space-y-5">
          {/* Card Multi-Select Staf */}
          <div className="bg-white dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-md space-y-3.5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-[15px] flex items-center gap-2">
                  <Users size={18} className="text-cyan-600 dark:text-cyan-400 stroke-[2.5]" />
                  Pilih Staf yang Ditugaskan
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  Bisa memilih 1 orang atau banyak pegawai sekaligus
                </p>
              </div>
              <button
                type="button"
                onClick={handleSelectAll}
                className="text-xs font-bold text-cyan-600 dark:text-cyan-400 hover:underline px-2 py-1 rounded-lg"
              >
                {selectedPegawaiIds.length === filteredSubordinates.length ? "Batal Semua" : "Pilih Semua"}
              </button>
            </div>

            {/* Search Box */}
            <div className="relative">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nama atau NIK staf..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-cyan-500 transition-all"
              />
            </div>

            {/* Staf Checklist Grid */}
            <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
              {filteredSubordinates.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">Tidak ada staf yang ditemukan.</p>
              ) : (
                filteredSubordinates.map((sub) => {
                  const isChecked = selectedPegawaiIds.includes(sub.id);
                  return (
                    <div
                      key={sub.id}
                      onClick={() => toggleSelectPegawai(sub.id)}
                      className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                        isChecked
                          ? "bg-cyan-50 dark:bg-cyan-950/40 border-cyan-400 dark:border-cyan-600 shadow-xs"
                          : "bg-slate-50/70 dark:bg-slate-800/60 border-slate-200/80 dark:border-slate-700/60 hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-5 h-5 rounded-lg border flex items-center justify-center transition-colors shrink-0 ${
                          isChecked
                            ? "bg-cyan-600 border-cyan-600 text-white"
                            : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                        }`}>
                          {isChecked && <Check size={13} className="stroke-[3]" />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {sub.nama}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            NIK: {sub.nik || "-"} • {sub.jabatan}
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0 ml-2">
                        {sub.bagian}
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400 font-medium">Staf Terpilih:</span>
              <span className="font-extrabold text-cyan-600 dark:text-cyan-400 bg-cyan-100 dark:bg-cyan-950/80 px-2.5 py-0.5 rounded-full border border-cyan-300 dark:border-cyan-800">
                {selectedPegawaiIds.length} Orang
              </span>
            </div>
          </div>

          {/* Form Detail Waktu & Tugas Lembur */}
          <div className="bg-white dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-md space-y-4">
            <h3 className="font-bold text-slate-900 dark:text-white text-[15px] flex items-center gap-2">
              <Clock size={18} className="text-cyan-600 dark:text-cyan-400 stroke-[2.5]" />
              Jadwal & Rincian Tugas Lembur
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1 block">
                  Tanggal Lembur
                </label>
                <input
                  type="date"
                  value={lemburData.tanggal}
                  onChange={(e) => setLemburData({ ...lemburData, tanggal: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-xs text-slate-900 dark:text-white font-semibold outline-none focus:border-cyan-500"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1 block">
                  Jam Mulai
                </label>
                <input
                  type="time"
                  value={lemburData.jam_mulai}
                  onChange={(e) => setLemburData({ ...lemburData, jam_mulai: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-xs text-slate-900 dark:text-white font-semibold outline-none focus:border-cyan-500"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1 block">
                  Jam Selesai
                </label>
                <input
                  type="time"
                  value={lemburData.jam_selesai}
                  onChange={(e) => setLemburData({ ...lemburData, jam_selesai: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-xs text-slate-900 dark:text-white font-semibold outline-none focus:border-cyan-500"
                  required
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1 block">
                Uraian Pekerjaan / Tugas Lembur
              </label>
              <textarea
                rows={3}
                placeholder="Contoh: Perbaikan pipa distribusi bocor di Jalan Pahlawan atau lembur tutup buku akhir bulan..."
                value={lemburData.keterangan}
                onChange={(e) => setLemburData({ ...lemburData, keterangan: e.target.value })}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs text-slate-900 dark:text-white font-medium outline-none focus:border-cyan-500"
                required
              />
            </div>

            <button
              type="submit"
              disabled={submitting || selectedPegawaiIds.length === 0}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-cyan-600 via-blue-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white text-xs font-extrabold shadow-md shadow-cyan-900/30 transition-all flex items-center justify-center gap-2 active:scale-98 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <CheckCircle2 size={16} className="stroke-[2.5]" />
              )}
              <span>Kirim Surat Perintah Lembur ({selectedPegawaiIds.length} Staf)</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: FORM DINAS LUAR (IZIN KELUAR KANTOR SAAT JAM DINAS) */}
      {activeTab === "dinas" && (
        <form onSubmit={handleSubmitDinas} className="space-y-5">
          {/* Card Multi-Select Staf */}
          <div className="bg-white dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-md space-y-3.5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-[15px] flex items-center gap-2">
                  <Users size={18} className="text-indigo-600 dark:text-indigo-400 stroke-[2.5]" />
                  Pilih Staf Izin Dinas Luar
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  Pilih staf yang ditugaskan keluar kantor untuk keperluan kedinasan
                </p>
              </div>
              <button
                type="button"
                onClick={handleSelectAll}
                className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline px-2 py-1 rounded-lg"
              >
                {selectedPegawaiIds.length === filteredSubordinates.length ? "Batal Semua" : "Pilih Semua"}
              </button>
            </div>

            {/* Search Box */}
            <div className="relative">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nama atau NIK staf..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500 transition-all"
              />
            </div>

            {/* Staf Checklist Grid */}
            <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
              {filteredSubordinates.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">Tidak ada staf yang ditemukan.</p>
              ) : (
                filteredSubordinates.map((sub) => {
                  const isChecked = selectedPegawaiIds.includes(sub.id);
                  return (
                    <div
                      key={sub.id}
                      onClick={() => toggleSelectPegawai(sub.id)}
                      className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                        isChecked
                          ? "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-400 dark:border-indigo-600 shadow-xs"
                          : "bg-slate-50/70 dark:bg-slate-800/60 border-slate-200/80 dark:border-slate-700/60 hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-5 h-5 rounded-lg border flex items-center justify-center transition-colors shrink-0 ${
                          isChecked
                            ? "bg-indigo-600 border-indigo-600 text-white"
                            : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                        }`}>
                          {isChecked && <Check size={13} className="stroke-[3]" />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {sub.nama}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            NIK: {sub.nik || "-"} • {sub.jabatan}
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0 ml-2">
                        {sub.bagian}
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400 font-medium">Staf Terpilih:</span>
              <span className="font-extrabold text-indigo-600 dark:text-indigo-400 bg-indigo-100 dark:bg-indigo-950/80 px-2.5 py-0.5 rounded-full border border-indigo-300 dark:border-indigo-800">
                {selectedPegawaiIds.length} Orang
              </span>
            </div>
          </div>

          {/* Form Detail Waktu Keluar & Keperluan Dinas */}
          <div className="bg-white dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-md space-y-4">
            <h3 className="font-bold text-slate-900 dark:text-white text-[15px] flex items-center gap-2">
              <Car size={18} className="text-indigo-600 dark:text-indigo-400 stroke-[2.5]" />
              Waktu Keluar Kantor & Keperluan Dinas
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1 block">
                  Tanggal
                </label>
                <input
                  type="date"
                  value={dinasData.tanggal}
                  onChange={(e) => setDinasData({ ...dinasData, tanggal: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-xs text-slate-900 dark:text-white font-semibold outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1 block">
                  Jam Keluar Kantor
                </label>
                <input
                  type="time"
                  value={dinasData.jam_keluar}
                  onChange={(e) => setDinasData({ ...dinasData, jam_keluar: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-xs text-slate-900 dark:text-white font-semibold outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1 block">
                  Jam Masuk / Kembali
                </label>
                <input
                  type="time"
                  value={dinasData.jam_masuk}
                  onChange={(e) => setDinasData({ ...dinasData, jam_masuk: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-xs text-slate-900 dark:text-white font-semibold outline-none focus:border-indigo-500"
                  required
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1 block">
                Keperluan / Instansi Tujuan Dinas
              </label>
              <textarea
                rows={3}
                placeholder="Contoh: Rapat koordinasi teknis di Dinas PUPR Kota Magelang atau survei lapangan pipa..."
                value={dinasData.keperluan}
                onChange={(e) => setDinasData({ ...dinasData, keperluan: e.target.value })}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs text-slate-900 dark:text-white font-medium outline-none focus:border-indigo-500"
                required
              />
            </div>

            <button
              type="submit"
              disabled={submitting || selectedPegawaiIds.length === 0}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-700 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-extrabold shadow-md shadow-indigo-900/30 transition-all flex items-center justify-center gap-2 active:scale-98 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <CheckCircle2 size={16} className="stroke-[2.5]" />
              )}
              <span>Terbitkan Izin Keluar Dinas ({selectedPegawaiIds.length} Staf)</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: PENGAJUAN UPAH LEMBUR (SPKL) */}
      {activeTab === "pengajuan_lembur" && (
        <PengajuanUpahLemburSection currentLeader={leader} />
      )}

      {/* TAB 4: RIWAYAT PENUGASAN YANG DIBUAT ATASAN */}
      {activeTab === "riwayat" && (
        <div className="space-y-6">
          {loadingRiwayat ? (
            <div className="flex justify-center py-12 text-slate-400 gap-2">
              <Loader2 size={24} className="animate-spin text-cyan-500" />
              <span className="text-xs">Memuat rekap penugasan...</span>
            </div>
          ) : (
            <>
              {/* Rekap Lembur */}
              <div className="bg-white dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-md space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900 dark:text-white text-[15px] flex items-center gap-2">
                    <Clock size={17} className="text-cyan-600 dark:text-cyan-400" />
                    Penugasan Lembur Terbaru
                  </h3>
                  <span className="text-xs font-bold text-slate-400">
                    {riwayatLembur.length} Penugasan
                  </span>
                </div>

                {riwayatLembur.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">Belum ada penugasan lembur yang dibuat.</p>
                ) : (
                  <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                    {riwayatLembur.map((item) => (
                      <div
                        key={item.id}
                        className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {item.nama_pegawai}
                          </span>
                          <span className="text-[11px] font-mono text-cyan-600 dark:text-cyan-400 font-bold bg-cyan-100 dark:bg-cyan-950/80 px-2 py-0.5 rounded-md">
                            {item.jam_mulai} - {item.jam_selesai}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          {item.keterangan}
                        </p>
                        <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-200/50 dark:border-slate-700/50">
                          <span>Tanggal: {item.tanggal}</span>
                          <span className="capitalize text-emerald-600 dark:text-emerald-400 font-bold">
                            {item.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Rekap Dinas Luar */}
              <div className="bg-white dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-md space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900 dark:text-white text-[15px] flex items-center gap-2">
                    <Car size={17} className="text-indigo-600 dark:text-indigo-400" />
                    Izin Dinas Luar Kantor Terbaru
                  </h3>
                  <span className="text-xs font-bold text-slate-400">
                    {riwayatDinas.length} Izin Dinas
                  </span>
                </div>

                {riwayatDinas.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">Belum ada izin dinas luar yang dibuat.</p>
                ) : (
                  <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                    {riwayatDinas.map((item) => (
                      <div
                        key={item.id}
                        className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {item.nama_pegawai}
                          </span>
                          <span className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 font-bold bg-indigo-100 dark:bg-indigo-950/80 px-2 py-0.5 rounded-md">
                            {item.jam_keluar} - {item.jam_masuk}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          {item.keperluan || item.keterangan}
                        </p>
                        <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-200/50 dark:border-slate-700/50">
                          <span>Tanggal: {item.tanggal}</span>
                          <span className="capitalize text-indigo-600 dark:text-indigo-400 font-bold">
                            {item.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}


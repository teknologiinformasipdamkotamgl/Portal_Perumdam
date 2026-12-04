"use client";

import { useState, useEffect } from "react";
import { TETE_URL } from "@/lib/urls";
import { 
  FileCheck2, 
  Calendar, 
  Clock, 
  Users, 
  Search, 
  Check, 
  Printer, 
  Send, 
  Trash2, 
  ExternalLink, 
  AlertCircle, 
  CheckCircle2, 
  Loader2, 
  Building2, 
  FileText,
  X,
  FileSignature,
  ShieldCheck,
  ChevronRight,
  Receipt
} from "lucide-react";
import { 
  getDataLemburSiapAjukan, 
  createPengajuanUpahLembur, 
  getRiwayatPengajuanUpahLembur, 
  getDetailPengajuanLembur, 
  batalkanPengajuanLembur,
  kirimPengajuanKeTTE,
} from "@/app/actions/pengajuanLembur";

interface Props {
  currentLeader: any;
}

export default function PengajuanUpahLemburSection({ currentLeader }: Props) {
  const [subTab, setSubTab] = useState<"buat" | "riwayat">("buat");

  // State Periode Bulan
  const now = new Date();
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthStr);

  // State Buat Pengajuan
  const [loadingData, setLoadingData] = useState(true);
  const [lemburList, setLemburList] = useState<any[]>([]);
  const [selectedLemburIds, setSelectedLemburIds] = useState<number[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [nomorSurat, setNomorSurat] = useState("");
  const [tanggalPengajuan, setTanggalPengajuan] = useState(now.toISOString().split("T")[0]);
  const [catatan, setCatatan] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // State Riwayat Pengajuan
  const [riwayatList, setRiwayatList] = useState<any[]>([]);
  const [loadingRiwayat, setLoadingRiwayat] = useState(false);

  // State Modal Cetak SPKL
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedPengajuanDetail, setSelectedPengajuanDetail] = useState<any | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Messages
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [syncingTteId, setSyncingTteId] = useState<number | null>(null);

  const handleSyncToTTE = async (id: number) => {
    setSyncingTteId(id);
    setErrorMsg("");
    setSuccessMsg("");
    const res = await kirimPengajuanKeTTE(id);
    if (res.success) {
      setSuccessMsg(res.message || "Berhasil dikirim ke TTE.");
      await loadRiwayat(selectedMonth);
    } else {
      setErrorMsg(res.message || "Gagal menerbitkan ke TTE.");
    }
    setSyncingTteId(null);
  };

  // Load Data Lembur Siap Ajukan
  const loadDataLembur = async (month: string) => {
    setLoadingData(true);
    setErrorMsg("");
    const res = await getDataLemburSiapAjukan(month);
    if (res.success && res.data) {
      setLemburList(res.data.lemburSiapAjukan || []);
      setNomorSurat(res.data.suggestedNomorSurat || "");
      setSelectedLemburIds([]); // reset selection
    } else {
      setErrorMsg(res.message || "Gagal memuat data lembur.");
      setLemburList([]);
    }
    setLoadingData(false);
  };

  // Load Riwayat
  const loadRiwayat = async (month?: string) => {
    setLoadingRiwayat(true);
    const res = await getRiwayatPengajuanUpahLembur(month);
    if (res.success) {
      setRiwayatList(res.list || []);
    }
    setLoadingRiwayat(false);
  };

  useEffect(() => {
    loadDataLembur(selectedMonth);
    loadRiwayat(selectedMonth);
  }, [selectedMonth]);

  useEffect(() => {
    if (subTab === "buat") {
      loadDataLembur(selectedMonth);
    } else {
      loadRiwayat(selectedMonth);
    }
  }, [subTab]);

  // Filter Search
  const filteredLembur = lemburList.filter((item) => {
    const q = searchQuery.toLowerCase();
    return (
      (item.nama_pegawai || "").toLowerCase().includes(q) ||
      (item.nik || "").toLowerCase().includes(q) ||
      (item.keterangan || "").toLowerCase().includes(q) ||
      (item.tanggal || "").includes(q)
    );
  });

  // Toggle Selection
  const toggleSelect = (id: number) => {
    if (selectedLemburIds.includes(id)) {
      setSelectedLemburIds(selectedLemburIds.filter((item) => item !== id));
    } else {
      setSelectedLemburIds([...selectedLemburIds, id]);
    }
  };

  const handleSelectAll = () => {
    if (selectedLemburIds.length === filteredLembur.length && filteredLembur.length > 0) {
      setSelectedLemburIds([]);
    } else {
      setSelectedLemburIds(filteredLembur.map((item) => item.id));
    }
  };

  // Ringkasan Terpilih
  const selectedLemburItems = lemburList.filter((l) => selectedLemburIds.includes(l.id));
  const totalMenitTerpilih = selectedLemburItems.reduce((acc, curr) => acc + (curr.durasi_menit || 0), 0);
  const totalJamTerpilih = Math.floor(totalMenitTerpilih / 60);
  const sisaMenitTerpilih = totalMenitTerpilih % 60;
  const uniqueStafTerpilih = new Set(selectedLemburItems.map((l) => l.id_pegawai)).size;

  // Submit Pengajuan
  const handleSubmitPengajuan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedLemburIds.length === 0) {
      setErrorMsg("Pilih minimal 1 sesi lembur staf untuk diajukan.");
      return;
    }
    if (!nomorSurat.trim()) {
      setErrorMsg("Nomor surat pengajuan / SPKL wajib diisi.");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");
    setSuccessMsg("");

    const res = await createPengajuanUpahLembur({
      nomor_surat: nomorSurat.trim(),
      tanggal_pengajuan: tanggalPengajuan,
      periode_bulan: selectedMonth,
      catatan: catatan.trim(),
      id_lembur_list: selectedLemburIds,
    });

    setSubmitting(false);

    if (res.success) {
      setSuccessMsg(res.message);
      // Buka modal preview cetak langsung untuk pengajuan yang baru dibuat
      if (res.pengajuanId) {
        handleOpenDetail(res.pengajuanId);
      }
      // Reload data
      loadDataLembur(selectedMonth);
    } else {
      setErrorMsg(res.message);
    }
  };

  // Open Detail / Print Preview Modal
  const handleOpenDetail = async (id_pengajuan: number) => {
    setLoadingDetail(true);
    setModalOpen(true);
    const res = await getDetailPengajuanLembur(id_pengajuan);
    if (res.success && res.data) {
      setSelectedPengajuanDetail(res.data);
    } else {
      alert("Gagal memuat rincian berkas pengajuan.");
      setModalOpen(false);
    }
    setLoadingDetail(false);
  };

  // Batalkan Pengajuan
  const handleBatalkan = async (id_pengajuan: number, nomor: string) => {
    if (!confirm(`Apakah Anda yakin ingin membatalkan pengajuan ${nomor}? Data lembur akan dikembalikan ke status belum diajukan.`)) {
      return;
    }
    const res = await batalkanPengajuanLembur(id_pengajuan);
    if (res.success) {
      alert(res.message);
      loadRiwayat(selectedMonth);
    } else {
      alert(res.message);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Alert Notifikasi Pesan */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-3 text-rose-600 dark:text-rose-400">
          <AlertCircle size={20} className="shrink-0 mt-0.5" />
          <div className="text-sm font-medium">{errorMsg}</div>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-emerald-600 dark:text-emerald-400">
          <div className="flex items-center gap-3">
            <CheckCircle2 size={20} className="shrink-0" />
            <div className="text-sm font-medium">{successMsg}</div>
          </div>
          <button
            type="button"
            onClick={() => setSubTab("riwayat")}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shrink-0 self-start sm:self-auto cursor-pointer shadow-sm flex items-center gap-1.5"
          >
            <FileText size={14} />
            Buka Riwayat Berkas Terbit &rarr;
          </button>
        </div>
      )}

      {/* Header & Sub-Nav: Buat Pengajuan vs Riwayat */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
              <FileCheck2 className="text-amber-500" size={22} />
              Pengajuan Upah Kerja Lembur (SPKL)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Klaim dan usulkan upah kerja lembur bawahan berdasarkan data lembur yang telah selesai dan terverifikasi pos.
            </p>
          </div>

          {/* Filter Bulan */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
              <Calendar size={14} /> Periode:
            </span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
        </div>

        {/* Sub-tab Navigation */}
        <div className="flex bg-slate-100 dark:bg-slate-800/70 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab("buat")}
            className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
              subTab === "buat"
                ? "bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400 shadow-sm border border-slate-200 dark:border-slate-700 font-extrabold"
                : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            <Receipt size={16} />
            <span>Buat Pengajuan Baru</span>
            {lemburList.length > 0 && (
              <span className="bg-amber-500 text-slate-950 font-black text-[10px] px-2 py-0.5 rounded-full">
                {lemburList.length} Siap
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSubTab("riwayat")}
            className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
              subTab === "riwayat"
                ? "bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400 shadow-sm border border-slate-200 dark:border-slate-700 font-extrabold"
                : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            <FileText size={16} />
            <span>Riwayat Berkas Pengajuan</span>
            <span className={`font-black text-[10px] px-2.5 py-0.5 rounded-full ${
              riwayatList.length > 0 
                ? "bg-emerald-600 text-white shadow-xs" 
                : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
            }`}>
              {riwayatList.length} Terbit
            </span>
          </button>
        </div>
      </div>

      {/* ============================== */}
      {/* SUB-TAB 1: BUAT PENGAJUAN BARU */}
      {/* ============================== */}
      {subTab === "buat" && (
        <div className="space-y-6">
          {loadingData ? (
            <div className="p-12 text-center text-slate-400 flex flex-col items-center gap-3">
              <Loader2 className="animate-spin text-amber-500" size={32} />
              <p className="text-xs">Memuat data lembur staf yang siap diajukan...</p>
            </div>
          ) : lemburList.length === 0 ? (
            <div className="p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl space-y-3">
              <CheckCircle2 className="mx-auto text-emerald-500" size={42} />
              <h3 className="font-bold text-slate-800 dark:text-white text-base">
                Tidak Ada Data Lembur yang Perlu Diajukan
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Semua data lembur staf bawahan pada bulan ini telah diajukan atau belum ada tugas lembur baru yang tercatat.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmitPengajuan} className="space-y-6">
              {/* Form Metadata Pengajuan (Nomor Surat & Catatan) */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm space-y-4">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800/80 pb-3">
                  <FileText className="text-amber-500" size={18} />
                  Informasi Berkas Surat Pengajuan (SPKL)
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Nomor Surat */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      Nomor Surat / SPKL <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={nomorSurat}
                      onChange={(e) => setNomorSurat(e.target.value)}
                      placeholder="Contoh: 001/SPKL/TI/XI/2026"
                      className="w-full bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">Dibuat otomatis, dapat disesuaikan dengan nomor agenda.</p>
                  </div>

                  {/* Tanggal Pengajuan */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      Tanggal Pengajuan <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={tanggalPengajuan}
                      onChange={(e) => setTanggalPengajuan(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>

                  {/* Diajukan Oleh (Atasan) */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      Atasan Pengusul
                    </label>
                    <div className="bg-slate-100 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-700 dark:text-slate-300 font-bold truncate">
                      {currentLeader?.nama || "Atasan Langsung"}
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1 truncate">{currentLeader?.jabatan || "Pejabat Bagian"}</p>
                  </div>
                </div>

                {/* Catatan / Keterangan Keperluan */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Catatan / Keperluan Lembur Khusus (Opsional)
                  </label>
                  <input
                    type="text"
                    value={catatan}
                    onChange={(e) => setCatatan(e.target.value)}
                    placeholder="Contoh: Pengajuan upah kerja lembur pemeliharaan server & jaringan bulanan..."
                    className="w-full bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              {/* Tabel Pemilihan Data Lembur */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Clock className="text-amber-500" size={17} />
                      Pilih Sesi Lembur Staf yang Akan Diajukan
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Centang sesi kerja lembur staf yang valid untuk dimasukkan ke dalam surat pengajuan ini.
                    </p>
                  </div>

                  {/* Search Bar */}
                  <div className="relative w-full sm:w-64">
                    <Search className="absolute left-3 top-2.5 text-slate-400" size={14} />
                    <input
                      type="text"
                      placeholder="Cari nama atau tugas..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>

                {/* Tombol Pilih Semua */}
                <div className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    className="font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1.5"
                  >
                    <Check size={14} />
                    {selectedLemburIds.length === filteredLembur.length && filteredLembur.length > 0
                      ? "Batal Pilih Semua"
                      : `Pilih Semua (${filteredLembur.length} Sesi)`}
                  </button>

                  <span className="text-slate-400 font-medium">
                    Terpilih: <strong className="text-amber-500">{selectedLemburIds.length}</strong> dari {filteredLembur.length} sesi
                  </span>
                </div>

                {/* Table Data Lembur */}
                <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase font-bold border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2.5 px-3 w-10 text-center">Pilih</th>
                          <th className="py-2.5 px-3">Tanggal</th>
                          <th className="py-2.5 px-3">Nama Staf &amp; Keterangan Lembur</th>
                          <th className="py-2.5 px-3">Rencana</th>
                          <th className="py-2.5 px-3">Aktual (Pos)</th>
                          <th className="py-2.5 px-3 text-right">Durasi Aktual</th>
                          <th className="py-2.5 px-3 text-center">Verifikasi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredLembur.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-6 text-center text-slate-400">
                              Tidak ada data lembur yang cocok dengan pencarian.
                            </td>
                          </tr>
                        ) : (
                          filteredLembur.map((item) => {
                            const isSelected = selectedLemburIds.includes(item.id);
                            return (
                              <tr
                                key={item.id}
                                onClick={() => toggleSelect(item.id)}
                                className={`cursor-pointer transition-colors ${
                                  isSelected
                                    ? "bg-amber-500/10 dark:bg-amber-500/15"
                                    : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                                }`}
                              >
                                <td className="py-3 px-3 text-center align-top" onClick={(e) => e.stopPropagation()}>
                                  <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={() => toggleSelect(item.id)}
                                    className="w-4 h-4 rounded text-amber-500 focus:ring-amber-400 accent-amber-500 cursor-pointer mt-1"
                                  />
                                </td>
                                <td className="py-3 px-3 font-mono font-bold whitespace-nowrap text-slate-800 dark:text-slate-200 align-top">
                                  <div>{item.tanggal}</div>
                                  <div className="text-[10px] text-slate-400 font-normal font-sans mt-0.5">
                                    {item.durasi_label}
                                  </div>
                                </td>
                                <td className="py-3 px-3 min-w-[220px] align-top">
                                  <div className="font-bold text-slate-900 dark:text-white">
                                    {item.nama_pegawai}
                                  </div>
                                  <div className="text-[10px] text-slate-400">
                                    NIK: {item.nik} • {item.jabatan}
                                  </div>

                                  {/* Keterangan Tugas Lembur */}
                                  <div className="mt-1.5 p-2 rounded-xl bg-amber-500/10 dark:bg-amber-500/15 border border-amber-500/25 text-amber-900 dark:text-amber-200 text-xs">
                                    <div className="text-[9px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1 mb-0.5">
                                      <FileText size={11} className="shrink-0" />
                                      Keterangan Lembur:
                                    </div>
                                    <div className="font-medium leading-relaxed">
                                      {item.keterangan || "-"}
                                    </div>
                                  </div>
                                </td>
                                <td className="py-3 px-3 font-mono text-slate-500 whitespace-nowrap align-top">
                                  {item.jam_mulai} - {item.jam_selesai}
                                </td>
                                <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap align-top">
                                  {item.jam_mulai_aktual ? (
                                    <div>
                                      <span>{item.jam_mulai_aktual} - {item.jam_selesai_aktual || "..."}</span>
                                      <div className="text-[10px] font-normal text-slate-400 font-sans">Aktual Pos</div>
                                    </div>
                                  ) : (
                                    <span className="text-slate-400 font-normal italic">Belum Scan</span>
                                  )}
                                </td>
                                <td className="py-3 px-3 font-mono font-bold text-amber-600 dark:text-amber-400 text-right whitespace-nowrap align-top">
                                  {item.durasi_label}
                                </td>
                                <td className="py-3 px-3 text-center whitespace-nowrap align-top">
                                  {item.is_scanned ? (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/30">
                                      <ShieldCheck size={11} /> Scan Pos
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-400 bg-slate-500/10 px-2 py-0.5 rounded-full">
                                      Terencana
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Floating Summary Bar & Submit Button */}
              <div className="sticky bottom-4 z-20 bg-slate-950 text-white border border-slate-800 rounded-3xl p-4 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">
                      Staf Terpilih
                    </span>
                    <span className="font-bold text-amber-400 text-sm">
                      {uniqueStafTerpilih} Orang
                    </span>
                  </div>

                  <div className="h-7 w-[1px] bg-slate-800 hidden sm:block" />

                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">
                      Sesi Lembur
                    </span>
                    <span className="font-bold text-white text-sm">
                      {selectedLemburIds.length} Sesi
                    </span>
                  </div>

                  <div className="h-7 w-[1px] bg-slate-800 hidden sm:block" />

                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">
                      Total Jam Lembur Diajukan
                    </span>
                    <span className="font-mono font-bold text-emerald-400 text-base">
                      {totalJamTerpilih} jam {sisaMenitTerpilih} mnt
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 w-full md:w-auto">
                  <button
                    type="submit"
                    disabled={submitting || selectedLemburIds.length === 0}
                    className="w-full md:w-auto px-6 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 disabled:opacity-50 transition-all cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="animate-spin" size={16} />
                        Menyimpan Pengajuan...
                      </>
                    ) : (
                      <>
                        <Send size={15} />
                        Simpan & Terbitkan SPKL
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      )}

      {/* ================================== */}
      {/* SUB-TAB 2: RIWAYAT BERKAS PENGAJUAN */}
      {/* ================================== */}
      {subTab === "riwayat" && (
        <div className="space-y-4">
          {loadingRiwayat ? (
            <div className="p-12 text-center text-slate-400 flex flex-col items-center gap-3">
              <Loader2 className="animate-spin text-amber-500" size={32} />
              <p className="text-xs">Memuat riwayat pengajuan...</p>
            </div>
          ) : riwayatList.length === 0 ? (
            <div className="p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl space-y-3">
              <FileText className="mx-auto text-slate-400" size={42} />
              <h3 className="font-bold text-slate-800 dark:text-white text-base">
                Belum Ada Riwayat Pengajuan
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Anda belum pernah mengajukan upah kerja lembur untuk periode {selectedMonth}. Silakan gunakan tab &quot;Buat Pengajuan Baru&quot;.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {riwayatList.map((item) => (
                <div
                  key={item.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm space-y-4 hover:border-amber-500/50 transition-all"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">
                        Nomor SPKL
                      </span>
                      <h4 className="font-mono font-bold text-sm text-slate-900 dark:text-white">
                        {item.nomor_surat}
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Tanggal: {item.tanggal_pengajuan} • Periode: {item.periode_bulan}
                      </p>
                    </div>

                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      item.status === "disetujui"
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                        : item.status === "diajukan"
                        ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                        : "bg-slate-500/10 text-slate-400 border border-slate-500/30"
                    }`}>
                      {item.status}
                    </span>
                  </div>

                  {/* Detail Info Ringkas */}
                  <div className="grid grid-cols-3 gap-2 py-3 px-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl text-center">
                    <div>
                      <div className="text-[10px] text-slate-400 font-bold uppercase">Staf</div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-200">{item.jumlah_pegawai} Orang</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 font-bold uppercase">Sesi Lembur</div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-200">{item.total_sesi} Sesi</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 font-bold uppercase">Total Waktu</div>
                      <div className="text-xs font-mono font-bold text-amber-600 dark:text-amber-400">{item.total_durasi_label}</div>
                    </div>
                  </div>

                  {item.catatan && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 italic bg-amber-500/5 border-l-2 border-amber-500 pl-2 py-0.5">
                      &quot;{item.catatan}&quot;
                    </p>
                  )}

                  <div className="text-[11px] text-slate-400 truncate">
                    <strong>Pegawai:</strong> {item.nama_pegawai_preview}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      {/* Tombol Cetak / Preview SPKL */}
                      <button
                        type="button"
                        onClick={() => handleOpenDetail(item.id)}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                      >
                        <Printer size={13} className="text-amber-500" />
                        Cetak SPKL
                      </button>

                      {/* Tombol Integrasi TTE */}
                      {item.tte_document_id ? (
                        <a
                          href={`${TETE_URL}/documents/${item.tte_document_id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm"
                          title="Buka Dokumen SPKL langsung di AetherSign Vault untuk tanda tangan digital"
                        >
                          <ShieldCheck size={13} className="text-emerald-500" />
                          Buka di TTE
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSyncToTTE(item.id)}
                          disabled={syncingTteId === item.id}
                          className="px-3 py-1.5 rounded-xl bg-purple-500/10 hover:bg-purple-500/20 text-purple-600 dark:text-purple-400 border border-purple-500/30 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                          title="Terbitkan dokumen SPKL ini ke AetherSign Vault (TTE)"
                        >
                          {syncingTteId === item.id ? (
                            <>
                              <Loader2 size={13} className="animate-spin" />
                              Menerbitkan...
                            </>
                          ) : (
                            <>
                              <FileSignature size={13} />
                              Kirim ke TTE
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    {/* Tombol Batalkan */}
                    {item.status === "diajukan" && (
                      <button
                        type="button"
                        onClick={() => handleBatalkan(item.id, item.nomor_surat)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-all cursor-pointer"
                        title="Batalkan pengajuan"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL PREVIEW & CETAK SURAT PENGAJUAN UPAH LEMBUR (SPKL) */}
      {/* ======================================================== */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-sm overflow-y-auto print:p-0 print:bg-white">
          <div className="relative w-full max-w-4xl bg-white text-slate-900 rounded-3xl shadow-2xl overflow-hidden my-auto print:shadow-none print:rounded-none print:w-full">
            
            {/* Header Modal (Disembunyikan saat print) */}
            <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white print:hidden">
              <div className="flex items-center gap-2">
                <FileCheck2 size={20} className="text-amber-400" />
                <h3 className="font-bold text-sm">Preview Dokumen Pengajuan Upah Lembur (SPKL)</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
                >
                  <Printer size={14} /> Cetak / Unduh PDF
                </button>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-all cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Konten Dokumen Resmi SPKL */}
            {loadingDetail ? (
              <div className="p-16 text-center text-slate-400 flex flex-col items-center gap-3">
                <Loader2 className="animate-spin text-amber-500" size={32} />
                <p className="text-xs">Memuat berkas SPKL...</p>
              </div>
            ) : selectedPengajuanDetail ? (
              <div className="p-8 sm:p-12 space-y-6 text-slate-900 font-sans leading-relaxed text-xs">
                
                {/* KOP SURAT */}
                <div className="border-b-2 border-slate-900 pb-4 text-center space-y-1">
                  <h1 className="font-bold text-base tracking-wider uppercase">
                    PERUSAHAAN UMUM DAERAH AIR MINUM
                  </h1>
                  <h2 className="font-black text-lg tracking-wider text-cyan-800 uppercase">
                    KOTA MAGELANG
                  </h2>
                  <p className="text-[11px] text-slate-600">
                    Jl. Veteran No. 34 Kota Magelang, Jawa Tengah 56117 • Telp. (0293) 362489
                  </p>
                </div>

                {/* JUDUL DOKUMEN */}
                <div className="text-center space-y-1 pt-2">
                  <h3 className="font-black text-sm uppercase underline tracking-wider">
                    SURAT PERINTAH KERJA LEMBUR & PENGAJUAN UPAH LEMBUR (SPKL)
                  </h3>
                  <p className="font-mono text-xs font-bold">
                    Nomor: {selectedPengajuanDetail.nomor_surat}
                  </p>
                </div>

                {/* METADATA DOKUMEN */}
                <div className="grid grid-cols-2 gap-4 text-xs pt-2">
                  <div>
                    <table className="w-full">
                      <tbody>
                        <tr>
                          <td className="w-32 py-1 text-slate-500 font-medium">Bagian / Unit Kerja</td>
                          <td className="py-1 font-bold">: {selectedPengajuanDetail.atasan?.bagian || "-"}</td>
                        </tr>
                        <tr>
                          <td className="w-32 py-1 text-slate-500 font-medium">Pejabat Pengusul</td>
                          <td className="py-1 font-bold">: {selectedPengajuanDetail.atasan?.nama} ({selectedPengajuanDetail.atasan?.jabatan})</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div>
                    <table className="w-full">
                      <tbody>
                        <tr>
                          <td className="w-32 py-1 text-slate-500 font-medium">Periode Kerja Lembur</td>
                          <td className="py-1 font-bold">: Bulan {selectedPengajuanDetail.periode_bulan}</td>
                        </tr>
                        <tr>
                          <td className="w-32 py-1 text-slate-500 font-medium">Tanggal Pengajuan</td>
                          <td className="py-1 font-bold">: {selectedPengajuanDetail.tanggal_pengajuan}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {selectedPengajuanDetail.catatan && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs">
                    <strong>Catatan Pekerjaan:</strong> {selectedPengajuanDetail.catatan}
                  </div>
                )}

                {/* TABEL RINCIAN LEMBUR */}
                <div className="space-y-2 pt-2">
                  <div className="font-bold text-xs uppercase tracking-wider text-slate-700">
                    Daftar Pelaksanaan Kerja Lembur Staf:
                  </div>

                  <table className="w-full text-left border-collapse border border-slate-300 text-[11px]">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 border-b border-slate-300 text-center font-bold">
                        <th className="border border-slate-300 p-2 w-8">No</th>
                        <th className="border border-slate-300 p-2">Tanggal</th>
                        <th className="border border-slate-300 p-2">Nama Pegawai & NIK</th>
                        <th className="border border-slate-300 p-2">Uraian Tugas Lembur</th>
                        <th className="border border-slate-300 p-2">Rencana</th>
                        <th className="border border-slate-300 p-2">Aktual (Pos)</th>
                        <th className="border border-slate-300 p-2 text-right">Durasi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedPengajuanDetail.items.map((row: any, idx: number) => (
                        <tr key={row.id} className="border-b border-slate-200">
                          <td className="border border-slate-300 p-2 text-center">{idx + 1}</td>
                          <td className="border border-slate-300 p-2 font-mono whitespace-nowrap">{row.tanggal}</td>
                          <td className="border border-slate-300 p-2">
                            <div className="font-bold">{row.nama}</div>
                            <div className="text-[10px] text-slate-500">{row.nik} • {row.jabatan}</div>
                          </td>
                          <td className="border border-slate-300 p-2">{row.keterangan}</td>
                          <td className="border border-slate-300 p-2 font-mono text-center whitespace-nowrap">{row.jam_mulai} - {row.jam_selesai}</td>
                          <td className="border border-slate-300 p-2 font-mono font-bold text-center whitespace-nowrap">
                            {row.jam_mulai_aktual ? `${row.jam_mulai_aktual} - ${row.jam_selesai_aktual || "-"}` : "-"}
                          </td>
                          <td className="border border-slate-300 p-2 font-mono font-bold text-right whitespace-nowrap">
                            {row.durasi_label}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-100 font-bold border-t-2 border-slate-400">
                        <td colSpan={6} className="border border-slate-300 p-2.5 text-right uppercase tracking-wider">
                          TOTAL AKUMULASI JAM LEMBUR DIAJUKAN:
                        </td>
                        <td className="border border-slate-300 p-2.5 font-mono text-right text-cyan-900 font-black">
                          {selectedPengajuanDetail.total_durasi_label}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* CATATAN KEUANGAN */}
                <p className="text-[10px] text-slate-500 italic pt-1">
                  * Berkas pengajuan ini dibuat berdasarkan rekaman presensi / pos pengamanan yang sah untuk diproses perhitungan upah lembur dan uang makan oleh Bagian Keuangan & SDM sesuai ketentuan yang berlaku.
                </p>

                {/* KOLOM TANDA TANGAN */}
                <div className="grid grid-cols-3 gap-6 pt-8 text-center text-xs">
                  {/* Kolom 1: Pemohon */}
                  <div className="space-y-16">
                    <div>
                      <p className="text-slate-500">Magelang, {selectedPengajuanDetail.tanggal_pengajuan}</p>
                      <p className="font-bold">Pejabat Pengusul,</p>
                    </div>
                    <div>
                      <p className="font-bold underline uppercase">{selectedPengajuanDetail.atasan?.nama}</p>
                      <p className="text-[10px] text-slate-500">NIK: {selectedPengajuanDetail.atasan?.nik || "-"}</p>
                    </div>
                  </div>

                  {/* Kolom 2: Verifikasi SDM */}
                  <div className="space-y-16">
                    <div>
                      <p className="text-slate-500">Diverifikasi Oleh,</p>
                      <p className="font-bold">Kasubag Umum & Kepegawaian</p>
                    </div>
                    <div>
                      <p className="font-bold underline uppercase">( ........................................ )</p>
                      <p className="text-[10px] text-slate-500">Bagian SDM & Umum</p>
                    </div>
                  </div>

                  {/* Kolom 3: Menyetujui */}
                  <div className="space-y-16">
                    <div>
                      <p className="text-slate-500">Menyetujui,</p>
                      <p className="font-bold">Manajer Keuangan / Direksi</p>
                    </div>
                    <div>
                      <p className="font-bold underline uppercase">( ........................................ )</p>
                      <p className="text-[10px] text-slate-500">Tanda Tangan & Cap</p>
                    </div>
                  </div>
                </div>

              </div>
            ) : null}

          </div>
        </div>
      )}

    </div>
  );
}


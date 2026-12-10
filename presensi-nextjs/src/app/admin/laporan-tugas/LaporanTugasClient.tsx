"use client";

import { useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { 
  Clock, 
  Briefcase, 
  Calendar, 
  Download, 
  Printer, 
  Search, 
  Users, 
  CheckCircle2, 
  Building2, 
  Car,
  UserCheck,
  FileText,
  X,
  ExternalLink,
  ChevronRight,
  FileSpreadsheet,
  AlertTriangle,
  Timer
} from "lucide-react";
import { downloadStyledExcel } from "@/lib/exportExcelClient";

interface Props {
  initialData: any;
  bagianList: { id: number; bagian: string }[];
  selectedMonth: string;
  selectedBagian: string;
  searchQuery: string;
}

export default function LaporanTugasClient({
  initialData,
  bagianList,
  selectedMonth,
  selectedBagian,
  searchQuery,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // 5 Tab Utama: 'lembur' | 'dinas' | 'pribadi' | 'terlambat' | 'overtime'
  const [activeTab, setActiveTab] = useState<"lembur" | "dinas" | "pribadi" | "terlambat" | "overtime">("lembur");
  const [subView, setSubView] = useState<"rekap" | "detail">("rekap");
  const [searchTerm, setSearchTerm] = useState(searchQuery);

  // Modal State untuk Rincian Per Pegawai
  const [modalPegawai, setModalPegawai] = useState<any | null>(null);
  const [modalTab, setModalTab] = useState<"lembur" | "dinas" | "pribadi" | "terlambat" | "overtime">("lembur");

  const summary = initialData?.summary || {
    totalSesiLembur: 0,
    totalMenitLembur: 0,
    totalDurasiLemburLabel: "0 jam 0 mnt",
    totalDinasLuar: 0,
    totalMenitDinas: 0,
    totalDurasiDinasLabel: "0 jam 0 mnt",
    totalIzinPribadi: 0,
    totalMenitPribadi: 0,
    totalDurasiPribadiLabel: "0 jam 0 mnt",
    totalTerlambat: 0,
    totalMenitTerlambat: 0,
    totalDurasiTerlambatLabel: "0 jam 0 mnt",
    totalPulangAwal: 0,
    totalMenitPulangAwal: 0,
    totalDurasiPulangAwalLabel: "0 jam 0 mnt",
    totalOvertime: 0,
    totalMenitOvertime: 0,
    totalDurasiOvertimeLabel: "0 jam 0 mnt",
    totalPegawaiTerlibat: 0,
  };

  const lemburList = initialData?.lemburList || [];
  const dinasLuarList = initialData?.dinasLuarList || [];
  const izinPribadiList = initialData?.izinPribadiList || [];
  const terlambatList = initialData?.terlambatList || [];
  const pulangAwalList = initialData?.pulangAwalList || [];
  const overtimeList = initialData?.overtimeList || [];

  const rekapLemburPegawai = initialData?.rekapLemburPegawai || [];
  const rekapDinasPegawai = initialData?.rekapDinasPegawai || [];
  const rekapPribadiPegawai = initialData?.rekapPribadiPegawai || [];
  const rekapTerlambatPegawai = initialData?.rekapTerlambatPegawai || [];
  const rekapOvertimePegawai = initialData?.rekapOvertimePegawai || [];

  // Update query params
  const handleFilterChange = (newParams: { month?: string; bagian?: string; search?: string }) => {
    const params = new URLSearchParams(searchParams.toString());
    if (newParams.month !== undefined) params.set("month", newParams.month);
    if (newParams.bagian !== undefined) {
      if (newParams.bagian) params.set("bagian", newParams.bagian);
      else params.delete("bagian");
    }
    if (newParams.search !== undefined) {
      if (newParams.search) params.set("search", newParams.search);
      else params.delete("search");
    }
    router.push(`${pathname}?${params.toString()}`);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleFilterChange({ search: searchTerm });
  };

  // Format month for display
  const formatMonthTitle = (monthStr: string) => {
    const [y, m] = monthStr.split("-").map(Number);
    const date = new Date(Date.UTC(y, m - 1, 1));
    return date.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  };

  // Buka Modal Rincian Pegawai
  const handleOpenDetailModal = (peg: any) => {
    setModalPegawai(peg);
    setModalTab(activeTab);
  };

  // Filter Data Khusus Pegawai yang Sedang Dibuka di Modal
  const currentPegawaiLembur = modalPegawai
    ? lemburList.filter((l: any) => l.id_pegawai === modalPegawai.id_pegawai)
    : [];
  const currentPegawaiDinas = modalPegawai
    ? dinasLuarList.filter((d: any) => d.id_pegawai === modalPegawai.id_pegawai)
    : [];
  const currentPegawaiPribadi = modalPegawai
    ? izinPribadiList.filter((p: any) => p.id_pegawai === modalPegawai.id_pegawai)
    : [];
  const currentPegawaiTerlambat = modalPegawai
    ? terlambatList.filter((t: any) => t.id_pegawai === modalPegawai.id_pegawai)
    : [];
  const currentPegawaiPulangAwal = modalPegawai
    ? pulangAwalList.filter((p: any) => p.id_pegawai === modalPegawai.id_pegawai)
    : [];
  const currentPegawaiOvertime = modalPegawai
    ? overtimeList.filter((o: any) => o.id_pegawai === modalPegawai.id_pegawai)
    : [];

  // Total durasi khusus pegawai yang sedang dipilih di modal
  const modalTotalMenitLembur = currentPegawaiLembur.reduce((a: number, c: any) => a + (c.durasi_menit || 0), 0);
  const modalTotalMenitDinas = currentPegawaiDinas.reduce((a: number, c: any) => a + (c.durasi_menit || 0), 0);
  const modalTotalMenitPribadi = currentPegawaiPribadi.reduce((a: number, c: any) => a + (c.durasi_menit || 0), 0);
  const modalTotalMenitTerlambat = currentPegawaiTerlambat.reduce((a: number, c: any) => a + (c.durasi_menit || 0), 0);
  const modalTotalMenitOvertime = currentPegawaiOvertime.reduce((a: number, c: any) => a + (c.durasi_menit || 0), 0);

  const formatMinToLabel = (m: number) => {
    if (m <= 0) return "0 jam 0 mnt";
    const h = Math.floor(m / 60);
    const rem = m % 60;
    if (h === 0) return `${rem} mnt`;
    if (rem === 0) return `${h} jam`;
    return `${h} jam ${rem} mnt`;
  };

  // Badge pembanding AKTUAL (POS) vs RENCANA (Terlambat, Overtime, Selesai Awal)
  const renderTimingBadges = (item: any, kind: "lembur" | "dinas" | "pribadi") => {
    const telat = item?.telat_mulai_menit;
    const selisihSelesai = item?.selisih_selesai_menit;
    if (telat === null && selisihSelesai === null) return null;

    const badges: React.ReactNode[] = [];
    if (typeof telat === "number" && telat > 0) {
      badges.push(
        <span
          key="telat"
          className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20"
        >
          Terlambat +{telat} mnt
        </span>
      );
    }

    if (typeof selisihSelesai === "number") {
      if (selisihSelesai > 0) {
        badges.push(
          <span
            key="over"
            className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
              kind === "pribadi"
                ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20"
                : "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20"
            }`}
          >
            {kind === "pribadi" ? `Telat Kembali +${selisihSelesai} mnt` : `Overtime +${selisihSelesai} mnt`}
          </span>
        );
      } else if (selisihSelesai < 0) {
        badges.push(
          <span
            key="awal"
            className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
          >
            {kind === "pribadi" ? `Kembali Awal ${Math.abs(selisihSelesai)} mnt` : `Selesai Awal ${Math.abs(selisihSelesai)} mnt`}
          </span>
        );
      }
    }

    if (badges.length === 0 && (typeof telat === "number" || typeof selisihSelesai === "number")) {
      badges.push(
        <span
          key="ontime"
          className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
        >
          Tepat Waktu
        </span>
      );
    }

    return badges.length > 0 ? <div className="flex flex-wrap gap-1 mt-1 font-sans">{badges}</div> : null;
  };

  // Export to CSV
  const handleExportCSV = () => {
    let csvContent = "\uFEFF"; // UTF-8 BOM
    if (activeTab === "lembur") {
      if (subView === "rekap") {
        csvContent += "No,NIK,Nama Pegawai,Bagian,Jabatan,Jumlah Penugasan,Total Durasi Lembur,Total Menit\n";
        rekapLemburPegawai.forEach((item: any, idx: number) => {
          csvContent += `"${idx + 1}","${item.nik}","${item.nama}","${item.bagian}","${item.jabatan}","${item.jumlah_sesi}","${item.total_durasi_label}","${item.total_menit}"\n`;
        });
      } else {
        csvContent += "No,Tanggal,NIK,Nama Pegawai,Bagian,Uraian Tugas,Rencana Mulai,Rencana Selesai,Aktual Mulai,Aktual Selesai,Durasi Aktual,Pemberi Tugas,Status,Petugas Pos Scan\n";
        lemburList.forEach((item: any, idx: number) => {
          csvContent += `"${idx + 1}","${item.tanggal}","${item.nik}","${item.nama_pegawai}","${item.bagian}","${item.keterangan.replace(/"/g, '""')}","${item.jam_mulai}","${item.jam_selesai}","${item.jam_mulai_aktual || "-"}","${item.jam_selesai_aktual || "-"}","${item.durasi_label}","${item.nama_pemberi_tugas}","${item.status}","${item.petugas_scan}"\n`;
        });
      }
    } else if (activeTab === "dinas") {
      if (subView === "rekap") {
        csvContent += "No,NIK,Nama Pegawai,Bagian,Jabatan,Jumlah Tugas Dinas Luar,Total Durasi Dinas Luar,Total Menit\n";
        rekapDinasPegawai.forEach((item: any, idx: number) => {
          csvContent += `"${idx + 1}","${item.nik}","${item.nama}","${item.bagian}","${item.jabatan}","${item.jumlah_dinas}","${item.total_durasi_label}","${item.total_menit_dinas}"\n`;
        });
      } else {
        csvContent += "No,Tanggal,NIK,Nama Pegawai,Bagian,Keperluan Tugas Dinas,Rencana Keluar,Rencana Masuk,Aktual Keluar,Aktual Masuk,Durasi Dinas,Atasan,Status,Petugas Pos Scan\n";
        dinasLuarList.forEach((item: any, idx: number) => {
          csvContent += `"${idx + 1}","${item.tanggal}","${item.nik}","${item.nama_pegawai}","${item.bagian}","${item.keperluan.replace(/"/g, '""')}","${item.jam_keluar}","${item.jam_masuk || "-"}","${item.jam_keluar_aktual || "-"}","${item.jam_masuk_aktual || "-"}","${item.durasi_label}","${item.nama_atasan}","${item.status}","${item.petugas_scan}"\n`;
        });
      }
    } else {
      if (subView === "rekap") {
        csvContent += "No,NIK,Nama Pegawai,Bagian,Jabatan,Jumlah Izin Pribadi,Total Waktu Izin Pribadi,Total Menit\n";
        rekapPribadiPegawai.forEach((item: any, idx: number) => {
          csvContent += `"${idx + 1}","${item.nik}","${item.nama}","${item.bagian}","${item.jabatan}","${item.jumlah_pribadi}","${item.total_durasi_label}","${item.total_menit_pribadi}"\n`;
        });
      } else {
        csvContent += "No,Tanggal,NIK,Nama Pegawai,Bagian,Keperluan Izin Pribadi,Rencana Keluar,Rencana Masuk,Aktual Keluar,Aktual Masuk,Durasi di Luar,Atasan,Status,Petugas Pos Scan\n";
        izinPribadiList.forEach((item: any, idx: number) => {
          csvContent += `"${idx + 1}","${item.tanggal}","${item.nik}","${item.nama_pegawai}","${item.bagian}","${item.keperluan.replace(/"/g, '""')}","${item.jam_keluar}","${item.jam_masuk || "-"}","${item.jam_keluar_aktual || "-"}","${item.jam_masuk_aktual || "-"}","${item.durasi_label}","${item.nama_atasan}","${item.status}","${item.petugas_scan}"\n`;
        });
      }
    }

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Laporan_${activeTab.toUpperCase()}_${selectedMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportExcel = async () => {
    let headers: string[] = [];
    let rows: (string | number)[][] = [];
    if (activeTab === "lembur") {
      if (subView === "rekap") {
        headers = ["No", "NIK", "Nama Pegawai", "Bagian", "Jabatan", "Jumlah Penugasan", "Total Durasi Lembur", "Total Menit"];
        rows = rekapLemburPegawai.map((item: any, idx: number) => [
          idx + 1, item.nik, item.nama, item.bagian, item.jabatan, item.jumlah_sesi, item.total_durasi_label, item.total_menit,
        ]);
      } else {
        headers = ["No", "Tanggal", "NIK", "Nama Pegawai", "Bagian", "Uraian Tugas", "Rencana Mulai", "Rencana Selesai", "Aktual Mulai", "Aktual Selesai", "Durasi Aktual", "Pemberi Tugas", "Status", "Petugas Pos Scan"];
        rows = lemburList.map((item: any, idx: number) => [
          idx + 1, item.tanggal, item.nik, item.nama_pegawai, item.bagian, item.keterangan, item.jam_mulai, item.jam_selesai, item.jam_mulai_aktual || "-", item.jam_selesai_aktual || "-", item.durasi_label, item.nama_pemberi_tugas, item.status, item.petugas_scan,
        ]);
      }
    } else if (activeTab === "dinas") {
      if (subView === "rekap") {
        headers = ["No", "NIK", "Nama Pegawai", "Bagian", "Jabatan", "Jumlah Tugas Dinas Luar", "Total Durasi Dinas Luar", "Total Menit"];
        rows = rekapDinasPegawai.map((item: any, idx: number) => [
          idx + 1, item.nik, item.nama, item.bagian, item.jabatan, item.jumlah_dinas, item.total_durasi_label, item.total_menit_dinas,
        ]);
      } else {
        headers = ["No", "Tanggal", "NIK", "Nama Pegawai", "Bagian", "Keperluan Tugas Dinas", "Rencana Keluar", "Rencana Masuk", "Aktual Keluar", "Aktual Masuk", "Durasi Dinas", "Atasan", "Status", "Petugas Pos Scan"];
        rows = dinasLuarList.map((item: any, idx: number) => [
          idx + 1, item.tanggal, item.nik, item.nama_pegawai, item.bagian, item.keperluan, item.jam_keluar, item.jam_masuk || "-", item.jam_keluar_aktual || "-", item.jam_masuk_aktual || "-", item.durasi_label, item.nama_atasan, item.status, item.petugas_scan,
        ]);
      }
    } else if (activeTab === "pribadi") {
      if (subView === "rekap") {
        headers = ["No", "NIK", "Nama Pegawai", "Bagian", "Jabatan", "Jumlah Izin Pribadi", "Total Waktu Izin Pribadi", "Total Menit"];
        rows = rekapPribadiPegawai.map((item: any, idx: number) => [
          idx + 1, item.nik, item.nama, item.bagian, item.jabatan, item.jumlah_pribadi, item.total_durasi_label, item.total_menit_pribadi,
        ]);
      } else {
        headers = ["No", "Tanggal", "NIK", "Nama Pegawai", "Bagian", "Keperluan Izin Pribadi", "Rencana Keluar", "Rencana Masuk", "Aktual Keluar", "Aktual Masuk", "Durasi di Luar", "Atasan", "Status", "Petugas Pos Scan"];
        rows = izinPribadiList.map((item: any, idx: number) => [
          idx + 1, item.tanggal, item.nik, item.nama_pegawai, item.bagian, item.keperluan, item.jam_keluar, item.jam_masuk || "-", item.jam_keluar_aktual || "-", item.jam_masuk_aktual || "-", item.durasi_label, item.nama_atasan, item.status, item.petugas_scan,
        ]);
      }
    } else if (activeTab === "terlambat") {
      if (subView === "rekap") {
        headers = ["No", "NIK", "Nama Pegawai", "Bagian", "Jabatan", "Jml Terlambat", "Total Durasi Terlambat", "Jml Pulang Awal", "Total Pulang Awal"];
        rows = rekapTerlambatPegawai.map((item: any, idx: number) => [
          idx + 1, item.nik, item.nama, item.bagian, item.jabatan, item.jumlah_terlambat, item.total_durasi_terlambat_label, item.jumlah_pulang_awal, item.total_durasi_pulang_awal_label,
        ]);
      } else {
        headers = ["No", "Tanggal", "NIK", "Nama Pegawai", "Bagian", "Jadwal Masuk", "Jam Masuk Aktual", "Durasi Terlambat", "Shift"];
        rows = terlambatList.map((item: any, idx: number) => [
          idx + 1, item.tanggal_str, item.nik, item.nama_pegawai, item.bagian, item.jam_jadwal, item.jam_aktual, item.durasi_label, item.shift,
        ]);
      }
    } else if (activeTab === "overtime") {
      if (subView === "rekap") {
        headers = ["No", "NIK", "Nama Pegawai", "Bagian", "Jabatan", "Jumlah Overtime", "Total Durasi Overtime", "Total Menit"];
        rows = rekapOvertimePegawai.map((item: any, idx: number) => [
          idx + 1, item.nik, item.nama, item.bagian, item.jabatan, item.jumlah_overtime, item.total_durasi_label, item.total_menit_overtime,
        ]);
      } else {
        headers = ["No", "Tanggal", "NIK", "Nama Pegawai", "Bagian", "Jadwal Pulang", "Jam Pulang Aktual", "Durasi Overtime", "Shift"];
        rows = overtimeList.map((item: any, idx: number) => [
          idx + 1, item.tanggal_str, item.nik, item.nama_pegawai, item.bagian, item.jam_jadwal, item.jam_aktual, item.durasi_label, item.shift,
        ]);
      }
    }

    await downloadStyledExcel({
      title: `Laporan ${activeTab.toUpperCase()} (${subView === "rekap" ? "Rekapitulasi" : "Detail"}) - ${selectedMonth}`,
      filename: `Laporan_${activeTab.toUpperCase()}_${selectedMonth}.xlsx`,
      headers,
      rows,
    });
  };

  return (
    <div className="space-y-6">
      {/* 1. Header & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] flex items-center gap-2.5">
            <Briefcase className="w-7 h-7 text-indigo-500" />
            Laporan Lembur, Dinas Luar & Izin
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Rekapitulasi terpisah untuk penugasan lembur, tugas dinas luar kantor, dan izin keluar pribadi pegawai.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition-all shadow-xs"
          >
            <Printer size={15} />
            <span>Cetak PDF</span>
          </button>
          <button
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md shadow-emerald-900/20 active:scale-95"
          >
            <FileSpreadsheet size={15} />
            <span>Export Excel (.xlsx)</span>
          </button>
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition-all shadow-xs"
          >
            <Download size={15} />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Kop Surat Khusus Cetak (Hanya tampil saat print) */}
      <div className="hidden print:block text-center border-b-2 border-black pb-4 mb-6">
        <h2 className="text-lg font-bold tracking-wider uppercase">PERUMDA AIR MINUM KOTA MAGELANG</h2>
        <h3 className="text-base font-extrabold uppercase mt-0.5">
          LAPORAN REKAPITULASI PENUGASAN{" "}
          {activeTab === "lembur"
            ? "LEMBUR"
            : activeTab === "dinas"
            ? "DINAS LUAR KANTOR"
            : "IZIN KELUAR PRIBADI"}
        </h3>
        <p className="text-xs mt-1">
          Periode: <b>{formatMonthTitle(selectedMonth)}</b> | Bagian: <b>{selectedBagian || "Semua Bagian / Unit Kerja"}</b>
        </p>
      </div>

      {/* 2. Filter Bar */}
      <div className="bg-white dark:bg-slate-900/90 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-800 print:hidden space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Pilih Bulan */}
          <div>
            <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1.5">
              <Calendar size={13} className="text-indigo-500" />
              Periode Bulan
            </label>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => handleFilterChange({ month: e.target.value })}
              className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          {/* Pilih Bagian / Divisi */}
          <div>
            <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1.5">
              <Building2 size={13} className="text-indigo-500" />
              Bagian / Unit Kerja
            </label>
            <select
              value={selectedBagian}
              onChange={(e) => handleFilterChange({ bagian: e.target.value })}
              className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">Semua Bagian / Unit Kerja</option>
              {bagianList.map((b) => (
                <option key={b.id} value={b.bagian}>
                  {b.bagian}
                </option>
              ))}
            </select>
          </div>

          {/* Cari Pegawai */}
          <div>
            <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1.5">
              <Search size={13} className="text-indigo-500" />
              Cari Nama Pegawai
            </label>
            <form onSubmit={handleSearchSubmit} className="flex gap-2">
              <input
                type="text"
                placeholder="Ketik nama pegawai..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <button
                type="submit"
                className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-colors"
              >
                Cari
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* 3. KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 print:grid-cols-6">
        {/* Kartu Lembur */}
        <div className="bg-white dark:bg-slate-900/90 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Sesi Lembur</span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Clock size={16} />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
            {summary.totalSesiLembur} <span className="text-xs font-normal text-slate-500">kali</span>
          </p>
          <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
            Total {summary.totalDurasiLemburLabel}
          </span>
        </div>

        {/* Kartu Dinas Luar */}
        <div className="bg-white dark:bg-slate-900/90 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Tugas Dinas Luar</span>
            <div className="p-2 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <Car size={16} />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
            {summary.totalDinasLuar} <span className="text-xs font-normal text-slate-500">tugas</span>
          </p>
          <span className="text-[11px] text-sky-600 dark:text-sky-400 font-medium">
            Total {summary.totalDurasiDinasLabel}
          </span>
        </div>

        {/* Kartu Izin Pribadi */}
        <div className="bg-white dark:bg-slate-900/90 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Izin Keluar Pribadi</span>
            <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
              <UserCheck size={16} />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
            {summary.totalIzinPribadi} <span className="text-xs font-normal text-slate-500">izin</span>
          </p>
          <span className="text-[11px] text-purple-600 dark:text-purple-400 font-medium">
            Total {summary.totalDurasiPribadiLabel}
          </span>
        </div>

        {/* Kartu Terlambat */}
        <div className="bg-white dark:bg-slate-900/90 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Terlambat Masuk</span>
            <div className="p-2 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
              <AlertTriangle size={16} />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
            {summary.totalTerlambat} <span className="text-xs font-normal text-slate-500">kali</span>
          </p>
          <span className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">
            Total {summary.totalDurasiTerlambatLabel}
          </span>
        </div>

        {/* Kartu Overtime Harian */}
        <div className="bg-white dark:bg-slate-900/90 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Overtime Harian</span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Timer size={16} />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
            {summary.totalOvertime} <span className="text-xs font-normal text-slate-500">kali</span>
          </p>
          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
            Total {summary.totalDurasiOvertimeLabel}
          </span>
        </div>

        {/* Kartu Pegawai Terlibat */}
        <div className="bg-white dark:bg-slate-900/90 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Pegawai Terlibat</span>
            <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <Users size={16} />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
            {summary.totalPegawaiTerlibat} <span className="text-xs font-normal text-slate-500">orang</span>
          </p>
          <span className="text-[11px] text-slate-500">Bulan {formatMonthTitle(selectedMonth)}</span>
        </div>
      </div>

      {/* 4. Tab Switcher (3 Tab Terpisah Sesuai Permintaan) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden border-b border-slate-200 dark:border-slate-800 pb-3">
        {/* Main Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Tab 1: Lembur */}
          <button
            onClick={() => setActiveTab("lembur")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === "lembur"
                ? "bg-amber-600 text-white shadow-md shadow-amber-900/20"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Clock size={14} />
            <span>Rekap Lembur ({lemburList.length})</span>
          </button>

          {/* Tab 2: Dinas Luar */}
          <button
            onClick={() => setActiveTab("dinas")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === "dinas"
                ? "bg-sky-600 text-white shadow-md shadow-sky-900/20"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Car size={14} />
            <span>Rekap Dinas Luar ({dinasLuarList.length})</span>
          </button>

          {/* Tab 3: Izin Pribadi */}
          <button
            onClick={() => setActiveTab("pribadi")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === "pribadi"
                ? "bg-purple-600 text-white shadow-md shadow-purple-900/20"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <UserCheck size={14} />
            <span>Rekap Izin Pribadi ({izinPribadiList.length})</span>
          </button>

          {/* Tab 4: Terlambat & Pulang Awal */}
          <button
            onClick={() => setActiveTab("terlambat")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === "terlambat"
                ? "bg-rose-600 text-white shadow-md shadow-rose-900/20"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <AlertTriangle size={14} />
            <span>Terlambat ({terlambatList.length})</span>
          </button>

          {/* Tab 5: Overtime Harian */}
          <button
            onClick={() => setActiveTab("overtime")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === "overtime"
                ? "bg-emerald-600 text-white shadow-md shadow-emerald-900/20"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Timer size={14} />
            <span>Overtime Harian ({overtimeList.length})</span>
          </button>
        </div>

        {/* Sub-view: Akumulasi per Pegawai vs Log Detail */}
        <div className="flex items-center bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl text-xs font-semibold">
          <button
            onClick={() => setSubView("rekap")}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              subView === "rekap"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-bold"
                : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            Rekap Total Per Pegawai
          </button>
          <button
            onClick={() => setSubView("detail")}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              subView === "detail"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-bold"
                : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            Log Rincian Lengkap
          </button>
        </div>
      </div>

      {/* Petunjuk Interaktif */}
      <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 px-1 print:hidden">
        <Users size={14} className="text-indigo-500" />
        <span>Tips: <b>Klik pada nama pegawai</b> untuk membuka popup rincian kegiatan lengkap lembur, dinas, dan izin pribadinya.</span>
      </div>

      {/* 5. Content Tables */}
      <div className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {/* ============================================================ */}
        {/* TAB 1: REKAP LEMBUR */}
        {/* ============================================================ */}
        {activeTab === "lembur" && (
          <div>
            {subView === "rekap" ? (
              // SUB-VIEW A: REKAP TOTAL PER PEGAWAI (LEMBUR)
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 uppercase font-bold border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-3 px-4 w-12 text-center">No</th>
                      <th className="py-3 px-4">Nama Pegawai & NIK</th>
                      <th className="py-3 px-4">Bagian / Unit</th>
                      <th className="py-3 px-4">Jabatan</th>
                      <th className="py-3 px-4 text-center">Frekuensi Lembur</th>
                      <th className="py-3 px-4 text-right">Total Durasi Lembur</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {rekapLemburPegawai.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-400">
                          Tidak ada data penugasan lembur pada periode bulan yang dipilih.
                        </td>
                      </tr>
                    ) : (
                      rekapLemburPegawai.map((item: any, idx: number) => (
                        <tr 
                          key={item.id_pegawai} 
                          onClick={() => handleOpenDetailModal(item)}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors cursor-pointer group"
                        >
                          <td className="py-3 px-4 text-center font-bold text-slate-400">{idx + 1}</td>
                          <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                            <div className="flex items-center gap-1.5 group-hover:text-amber-500 transition-colors">
                              <span className="font-bold underline decoration-transparent group-hover:decoration-amber-500 underline-offset-2">
                                {item.nama}
                              </span>
                              <ExternalLink size={12} className="opacity-0 group-hover:opacity-100 text-amber-500 transition-opacity" />
                            </div>
                            <div className="text-[11px] font-mono text-slate-400">NIK: {item.nik}</div>
                          </td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{item.bagian}</td>
                          <td className="py-3 px-4 text-slate-500">{item.jabatan}</td>
                          <td className="py-3 px-4 text-center font-bold">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 font-mono text-xs">
                              {item.jumlah_sesi} kali
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono text-xs bg-emerald-500/10 px-2.5 py-1 rounded-lg">
                              {item.total_durasi_label}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              // SUB-VIEW B: LOG RINCIAN LENGKAP LEMBUR
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 uppercase font-bold border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-3 px-4">Tanggal</th>
                      <th className="py-3 px-4">Pegawai</th>
                      <th className="py-3 px-4">Uraian Tugas Lembur</th>
                      <th className="py-3 px-4">Rencana</th>
                      <th className="py-3 px-4">Aktual (Pos)</th>
                      <th className="py-3 px-4">Durasi</th>
                      <th className="py-3 px-4">Pemberi Tugas</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {lemburList.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-10 text-center text-slate-400">
                          Tidak ada log tugas lembur pada filter ini.
                        </td>
                      </tr>
                    ) : (
                      lemburList.map((item: any) => (
                        <tr 
                          key={item.id} 
                          onClick={() => handleOpenDetailModal({
                            id_pegawai: item.id_pegawai,
                            nama: item.nama_pegawai,
                            nik: item.nik,
                            bagian: item.bagian,
                            jabatan: item.jabatan
                          })}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors cursor-pointer group"
                        >
                          <td className="py-3 px-4 font-mono font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {item.tanggal}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="font-bold text-slate-900 dark:text-white group-hover:text-amber-500 flex items-center gap-1.5 transition-colors">
                              <span>{item.nama_pegawai}</span>
                              <ExternalLink size={11} className="opacity-0 group-hover:opacity-100 text-amber-500 transition-opacity" />
                            </div>
                            <div className="text-[11px] text-slate-400">{item.bagian}</div>
                          </td>
                          <td className="py-3 px-4 max-w-xs text-slate-700 dark:text-slate-300">
                            {item.keterangan}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                            {item.jam_mulai} - {item.jam_selesai}
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                            {item.jam_mulai_aktual ? (
                              <span>
                                {item.jam_mulai_aktual} - {item.jam_selesai_aktual || "..."}
                              </span>
                            ) : (
                              <span className="text-slate-400 font-normal italic">Belum Scan</span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                            <div>{item.durasi_label}</div>
                            {renderTimingBadges(item, "lembur")}
                          </td>
                          <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                            <div>{item.nama_pemberi_tugas}</div>
                            <div className="text-[10px] text-slate-400">Petugas: {item.petugas_scan}</div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              item.status === "selesai_lembur"
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                                : item.status === "sedang_lembur"
                                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                                : "bg-slate-500/10 text-slate-500 border border-slate-500/30"
                            }`}>
                              {item.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 2: REKAP DINAS LUAR KANTOR */}
        {/* ============================================================ */}
        {activeTab === "dinas" && (
          <div>
            {subView === "rekap" ? (
              // SUB-VIEW A: REKAP TOTAL PER PEGAWAI (DINAS LUAR)
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 uppercase font-bold border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-3 px-4 w-12 text-center">No</th>
                      <th className="py-3 px-4">Nama Pegawai & NIK</th>
                      <th className="py-3 px-4">Bagian / Unit</th>
                      <th className="py-3 px-4">Jabatan</th>
                      <th className="py-3 px-4 text-center">Jumlah Tugas Dinas</th>
                      <th className="py-3 px-4 text-right">Total Durasi Dinas Luar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {rekapDinasPegawai.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-400">
                          Tidak ada data penugasan dinas luar pada periode yang dipilih.
                        </td>
                      </tr>
                    ) : (
                      rekapDinasPegawai.map((item: any, idx: number) => (
                        <tr 
                          key={item.id_pegawai} 
                          onClick={() => handleOpenDetailModal(item)}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors cursor-pointer group"
                        >
                          <td className="py-3 px-4 text-center font-bold text-slate-400">{idx + 1}</td>
                          <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                            <div className="flex items-center gap-1.5 group-hover:text-sky-500 transition-colors">
                              <span className="font-bold underline decoration-transparent group-hover:decoration-sky-500 underline-offset-2">
                                {item.nama}
                              </span>
                              <ExternalLink size={12} className="opacity-0 group-hover:opacity-100 text-sky-500 transition-opacity" />
                            </div>
                            <div className="text-[11px] font-mono text-slate-400">NIK: {item.nik}</div>
                          </td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{item.bagian}</td>
                          <td className="py-3 px-4 text-slate-500">{item.jabatan}</td>
                          <td className="py-3 px-4 text-center font-bold">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400 font-mono text-xs">
                              {item.jumlah_dinas} kali
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <span className="font-bold text-sky-600 dark:text-sky-400 font-mono text-xs bg-sky-500/10 px-2.5 py-1 rounded-lg">
                              {item.total_durasi_label}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              // SUB-VIEW B: LOG RINCIAN LENGKAP DINAS LUAR
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 uppercase font-bold border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-3 px-4">Tanggal</th>
                      <th className="py-3 px-4">Pegawai</th>
                      <th className="py-3 px-4">Keperluan / Tugas Dinas</th>
                      <th className="py-3 px-4">Rencana</th>
                      <th className="py-3 px-4">Aktual (Pos)</th>
                      <th className="py-3 px-4">Durasi Dinas</th>
                      <th className="py-3 px-4">Atasan</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {dinasLuarList.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-10 text-center text-slate-400">
                          Tidak ada log tugas dinas luar pada filter ini.
                        </td>
                      </tr>
                    ) : (
                      dinasLuarList.map((item: any) => (
                        <tr 
                          key={item.id} 
                          onClick={() => handleOpenDetailModal({
                            id_pegawai: item.id_pegawai,
                            nama: item.nama_pegawai,
                            nik: item.nik,
                            bagian: item.bagian,
                            jabatan: item.jabatan
                          })}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors cursor-pointer group"
                        >
                          <td className="py-3 px-4 font-mono font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {item.tanggal}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="font-bold text-slate-900 dark:text-white group-hover:text-sky-500 flex items-center gap-1.5 transition-colors">
                              <span>{item.nama_pegawai}</span>
                              <ExternalLink size={11} className="opacity-0 group-hover:opacity-100 text-sky-500 transition-opacity" />
                            </div>
                            <div className="text-[11px] text-slate-400">{item.bagian}</div>
                          </td>
                          <td className="py-3 px-4 max-w-xs text-slate-700 dark:text-slate-300">
                            {item.keperluan}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                            {item.jam_keluar} - {item.jam_masuk || "-"}
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                            {item.jam_keluar_aktual ? (
                              <span>
                                {item.jam_keluar_aktual} - {item.jam_masuk_aktual || "..."}
                              </span>
                            ) : (
                              <span className="text-slate-400 font-normal italic">Belum Scan</span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-sky-600 dark:text-sky-400 whitespace-nowrap">
                            <div>{item.durasi_label}</div>
                            {renderTimingBadges(item, "dinas")}
                          </td>
                          <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                            <div>{item.nama_atasan}</div>
                            <div className="text-[10px] text-slate-400">Petugas: {item.petugas_scan}</div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              item.status === "selesai"
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                                : item.status === "keluar_kantor"
                                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                                : "bg-slate-500/10 text-slate-500 border border-slate-500/30"
                            }`}>
                              {item.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 3: REKAP IZIN KELUAR PRIBADI */}
        {/* ============================================================ */}
        {activeTab === "pribadi" && (
          <div>
            {subView === "rekap" ? (
              // SUB-VIEW A: REKAP TOTAL PER PEGAWAI (IZIN PRIBADI)
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 uppercase font-bold border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-3 px-4 w-12 text-center">No</th>
                      <th className="py-3 px-4">Nama Pegawai & NIK</th>
                      <th className="py-3 px-4">Bagian / Unit</th>
                      <th className="py-3 px-4">Jabatan</th>
                      <th className="py-3 px-4 text-center">Jumlah Izin Pribadi</th>
                      <th className="py-3 px-4 text-right">Total Waktu di Luar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {rekapPribadiPegawai.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-400">
                          Tidak ada data izin pribadi pada periode yang dipilih.
                        </td>
                      </tr>
                    ) : (
                      rekapPribadiPegawai.map((item: any, idx: number) => (
                        <tr 
                          key={item.id_pegawai} 
                          onClick={() => handleOpenDetailModal(item)}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors cursor-pointer group"
                        >
                          <td className="py-3 px-4 text-center font-bold text-slate-400">{idx + 1}</td>
                          <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                            <div className="flex items-center gap-1.5 group-hover:text-purple-500 transition-colors">
                              <span className="font-bold underline decoration-transparent group-hover:decoration-purple-500 underline-offset-2">
                                {item.nama}
                              </span>
                              <ExternalLink size={12} className="opacity-0 group-hover:opacity-100 text-purple-500 transition-opacity" />
                            </div>
                            <div className="text-[11px] font-mono text-slate-400">NIK: {item.nik}</div>
                          </td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{item.bagian}</td>
                          <td className="py-3 px-4 text-slate-500">{item.jabatan}</td>
                          <td className="py-3 px-4 text-center font-bold">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 font-mono text-xs">
                              {item.jumlah_pribadi} kali
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <span className="font-bold text-purple-600 dark:text-purple-400 font-mono text-xs bg-purple-500/10 px-2.5 py-1 rounded-lg">
                              {item.total_durasi_label}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              // SUB-VIEW B: LOG RINCIAN LENGKAP IZIN PRIBADI
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 uppercase font-bold border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-3 px-4">Tanggal</th>
                      <th className="py-3 px-4">Pegawai</th>
                      <th className="py-3 px-4">Keperluan Izin Pribadi</th>
                      <th className="py-3 px-4">Rencana</th>
                      <th className="py-3 px-4">Aktual (Pos)</th>
                      <th className="py-3 px-4">Durasi di Luar</th>
                      <th className="py-3 px-4">Atasan yang Mengizinkan</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {izinPribadiList.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-10 text-center text-slate-400">
                          Tidak ada log izin keluar pribadi pada filter ini.
                        </td>
                      </tr>
                    ) : (
                      izinPribadiList.map((item: any) => (
                        <tr 
                          key={item.id} 
                          onClick={() => handleOpenDetailModal({
                            id_pegawai: item.id_pegawai,
                            nama: item.nama_pegawai,
                            nik: item.nik,
                            bagian: item.bagian,
                            jabatan: item.jabatan
                          })}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors cursor-pointer group"
                        >
                          <td className="py-3 px-4 font-mono font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {item.tanggal}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="font-bold text-slate-900 dark:text-white group-hover:text-purple-500 flex items-center gap-1.5 transition-colors">
                              <span>{item.nama_pegawai}</span>
                              <ExternalLink size={11} className="opacity-0 group-hover:opacity-100 text-purple-500 transition-opacity" />
                            </div>
                            <div className="text-[11px] text-slate-400">{item.bagian}</div>
                          </td>
                          <td className="py-3 px-4 max-w-xs text-slate-700 dark:text-slate-300">
                            {item.keperluan}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                            {item.jam_keluar} - {item.jam_masuk || "-"}
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                            {item.jam_keluar_aktual ? (
                              <span>
                                {item.jam_keluar_aktual} - {item.jam_masuk_aktual || "..."}
                              </span>
                            ) : (
                              <span className="text-slate-400 font-normal italic">Belum Scan</span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-purple-600 dark:text-purple-400 whitespace-nowrap">
                            <div>{item.durasi_label}</div>
                            {renderTimingBadges(item, "pribadi")}
                          </td>
                          <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                            <div>{item.nama_atasan}</div>
                            <div className="text-[10px] text-slate-400">Petugas: {item.petugas_scan}</div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              item.status === "selesai"
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                                : item.status === "keluar_kantor"
                                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                                : "bg-slate-500/10 text-slate-500 border border-slate-500/30"
                            }`}>
                              {item.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 4: REKAP TERLAMBAT & PULANG AWAL */}
        {/* ============================================================ */}
        {activeTab === "terlambat" && (
          <div>
            {subView === "rekap" ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                      <th className="py-3.5 px-4 w-12 text-center">No</th>
                      <th className="py-3.5 px-4">Pegawai</th>
                      <th className="py-3.5 px-4">Bagian & Jabatan</th>
                      <th className="py-3.5 px-4 text-center">Terlambat</th>
                      <th className="py-3.5 px-4 text-right">Total Durasi Terlambat</th>
                      <th className="py-3.5 px-4 text-center">Pulang Awal</th>
                      <th className="py-3.5 px-4 text-right">Total Pulang Awal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {rekapTerlambatPegawai.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-400">
                          Tidak ada data keterlambatan atau pulang awal di bulan {formatMonthTitle(selectedMonth)}.
                        </td>
                      </tr>
                    ) : (
                      rekapTerlambatPegawai.map((item: any, idx: number) => (
                        <tr
                          key={item.id_pegawai}
                          onClick={() => handleOpenDetailModal(item)}
                          className="hover:bg-rose-50/50 dark:hover:bg-rose-950/10 transition-colors cursor-pointer group"
                        >
                          <td className="py-3 px-4 text-center text-slate-400 font-mono">{idx + 1}</td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900 dark:text-white group-hover:text-rose-500 flex items-center gap-1.5 transition-colors">
                              <span>{item.nama}</span>
                              <ChevronRight size={14} className="opacity-0 group-hover:opacity-100 transition-opacity text-rose-500" />
                            </div>
                            <div className="text-[11px] font-mono text-slate-400">NIK: {item.nik}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-700 dark:text-slate-300">{item.bagian}</div>
                            <div className="text-[11px] text-slate-400">{item.jabatan}</div>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                              {item.jumlah_terlambat} kali
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-rose-600 dark:text-rose-400">
                            {item.total_durasi_terlambat_label}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20">
                              {item.jumlah_pulang_awal} kali
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-orange-600 dark:text-orange-400">
                            {item.total_durasi_pulang_awal_label}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                      <th className="py-3.5 px-4 w-12 text-center">No</th>
                      <th className="py-3.5 px-4">Tanggal</th>
                      <th className="py-3.5 px-4">Pegawai</th>
                      <th className="py-3.5 px-4">Jadwal Masuk</th>
                      <th className="py-3.5 px-4">Jam Masuk Aktual</th>
                      <th className="py-3.5 px-4 text-right">Durasi Terlambat</th>
                      <th className="py-3.5 px-4 text-center">Shift</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {terlambatList.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-400">
                          Tidak ada log keterlambatan pada bulan {formatMonthTitle(selectedMonth)}.
                        </td>
                      </tr>
                    ) : (
                      terlambatList.map((item: any, idx: number) => (
                        <tr key={`${item.id}-${idx}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                          <td className="py-3 px-4 text-center text-slate-400 font-mono">{idx + 1}</td>
                          <td className="py-3 px-4 font-mono font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">{item.tanggal_str}</td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900 dark:text-white">{item.nama_pegawai}</div>
                            <div className="text-[11px] text-slate-400">{item.bagian} • {item.nik}</div>
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-500">{item.jam_jadwal}</td>
                          <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">{item.jam_aktual}</td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-rose-600 dark:text-rose-400">{item.durasi_label}</td>
                          <td className="py-3 px-4 text-center font-mono text-slate-500">{item.shift}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 5: REKAP OVERTIME HARIAN (>= 30 MENIT) */}
        {/* ============================================================ */}
        {activeTab === "overtime" && (
          <div>
            {subView === "rekap" ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                      <th className="py-3.5 px-4 w-12 text-center">No</th>
                      <th className="py-3.5 px-4">Pegawai</th>
                      <th className="py-3.5 px-4">Bagian & Jabatan</th>
                      <th className="py-3.5 px-4 text-center">Frekuensi Overtime</th>
                      <th className="py-3.5 px-4 text-right">Total Durasi Overtime</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {rekapOvertimePegawai.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-slate-400">
                          Tidak ada data overtime harian (&ge; 30 menit) di bulan {formatMonthTitle(selectedMonth)}.
                        </td>
                      </tr>
                    ) : (
                      rekapOvertimePegawai.map((item: any, idx: number) => (
                        <tr
                          key={item.id_pegawai}
                          onClick={() => handleOpenDetailModal(item)}
                          className="hover:bg-emerald-50/50 dark:hover:bg-emerald-950/10 transition-colors cursor-pointer group"
                        >
                          <td className="py-3 px-4 text-center text-slate-400 font-mono">{idx + 1}</td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900 dark:text-white group-hover:text-emerald-500 flex items-center gap-1.5 transition-colors">
                              <span>{item.nama}</span>
                              <ChevronRight size={14} className="opacity-0 group-hover:opacity-100 transition-opacity text-emerald-500" />
                            </div>
                            <div className="text-[11px] font-mono text-slate-400">NIK: {item.nik}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-700 dark:text-slate-300">{item.bagian}</div>
                            <div className="text-[11px] text-slate-400">{item.jabatan}</div>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                              {item.jumlah_overtime} kali
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            {item.total_durasi_label}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                      <th className="py-3.5 px-4 w-12 text-center">No</th>
                      <th className="py-3.5 px-4">Tanggal</th>
                      <th className="py-3.5 px-4">Pegawai</th>
                      <th className="py-3.5 px-4">Jadwal Pulang</th>
                      <th className="py-3.5 px-4">Jam Pulang Aktual</th>
                      <th className="py-3.5 px-4 text-right">Durasi Overtime</th>
                      <th className="py-3.5 px-4 text-center">Shift</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {overtimeList.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-400">
                          Tidak ada log overtime harian (&ge; 30 menit) di bulan {formatMonthTitle(selectedMonth)}.
                        </td>
                      </tr>
                    ) : (
                      overtimeList.map((item: any, idx: number) => (
                        <tr key={`${item.id}-${idx}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                          <td className="py-3 px-4 text-center text-slate-400 font-mono">{idx + 1}</td>
                          <td className="py-3 px-4 font-mono font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">{item.tanggal_str}</td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900 dark:text-white">{item.nama_pegawai}</div>
                            <div className="text-[11px] text-slate-400">{item.bagian} • {item.nik}</div>
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-500">{item.jam_jadwal}</td>
                          <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">{item.jam_aktual}</td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">{item.durasi_label}</td>
                          <td className="py-3 px-4 text-center font-mono text-slate-500">{item.shift}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 6. Tanda Tangan Khusus Cetak (Print View) */}
      <div className="hidden print:grid grid-cols-2 gap-8 pt-12 text-center text-xs">
        <div>
          <p className="font-semibold text-slate-500">Mengetahui,</p>
          <p className="font-bold text-slate-900 mt-0.5">Manajer Bagian / Atasan</p>
          <div className="h-20"></div>
          <p className="font-bold underline text-slate-900">( .................................................... )</p>
          <p className="text-[10px] text-slate-500">NIP / NIK : ......................................</p>
        </div>
        <div>
          <p className="font-semibold text-slate-500">Magelang, {new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}</p>
          <p className="font-bold text-slate-900 mt-0.5">Petugas Pembuat Laporan</p>
          <div className="h-20"></div>
          <p className="font-bold underline text-slate-900">( .................................................... )</p>
          <p className="text-[10px] text-slate-500">Bagian Umum & Kepegawaian</p>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 7. MODAL POPUP RINCIAN AKTIVITAS PER PEGAWAI (3 TAB TERPISAH) */}
      {/* ============================================================ */}
      {modalPegawai && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-5xl shadow-2xl overflow-hidden my-auto">
            {/* Header Modal */}
            <div className="px-6 py-5 bg-gradient-to-r from-slate-900 via-slate-850 to-indigo-950 text-white border-b border-slate-800 flex items-start justify-between">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-indigo-600/30 border border-indigo-400/40 flex items-center justify-center text-indigo-300 font-extrabold text-lg">
                  {modalPegawai.nama ? modalPegawai.nama.charAt(0) : "P"}
                </div>
                <div>
                  <h3 className="text-lg font-bold leading-tight">{modalPegawai.nama}</h3>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-300">
                    <span className="font-mono bg-white/10 px-2 py-0.5 rounded-md font-semibold">NIK: {modalPegawai.nik}</span>
                    <span>•</span>
                    <span className="text-indigo-300">{modalPegawai.bagian}</span>
                    <span>•</span>
                    <span className="text-slate-400">{modalPegawai.jabatan}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalPegawai(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              {/* Ringkasan 5 Kategori untuk Pegawai Ini */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
                {/* Lembur */}
                <div 
                  onClick={() => setModalTab("lembur")}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                    modalTab === "lembur"
                      ? "bg-amber-500/20 border-amber-500/50 shadow-xs"
                      : "bg-amber-500/10 border-amber-500/20 hover:border-amber-500/40"
                  }`}
                >
                  <span className="text-slate-500 dark:text-slate-400 block font-medium flex items-center gap-1">
                    <Clock size={12} className="text-amber-500" />
                    Tugas Lembur:
                  </span>
                  <span className="text-base font-extrabold text-amber-600 dark:text-amber-400 font-mono mt-0.5 block">
                    {currentPegawaiLembur.length} kali
                  </span>
                  <span className="text-[11px] text-slate-500 block">
                    {formatMinToLabel(modalTotalMenitLembur)}
                  </span>
                </div>

                {/* Dinas Luar */}
                <div 
                  onClick={() => setModalTab("dinas")}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                    modalTab === "dinas"
                      ? "bg-sky-500/20 border-sky-500/50 shadow-xs"
                      : "bg-sky-500/10 border-sky-500/20 hover:border-sky-500/40"
                  }`}
                >
                  <span className="text-slate-500 dark:text-slate-400 block font-medium flex items-center gap-1">
                    <Car size={12} className="text-sky-500" />
                    Dinas Luar:
                  </span>
                  <span className="text-base font-extrabold text-sky-600 dark:text-sky-400 font-mono mt-0.5 block">
                    {currentPegawaiDinas.length} tugas
                  </span>
                  <span className="text-[11px] text-slate-500 block">
                    {formatMinToLabel(modalTotalMenitDinas)}
                  </span>
                </div>

                {/* Izin Pribadi */}
                <div 
                  onClick={() => setModalTab("pribadi")}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                    modalTab === "pribadi"
                      ? "bg-purple-500/20 border-purple-500/50 shadow-xs"
                      : "bg-purple-500/10 border-purple-500/20 hover:border-purple-500/40"
                  }`}
                >
                  <span className="text-slate-500 dark:text-slate-400 block font-medium flex items-center gap-1">
                    <UserCheck size={12} className="text-purple-500" />
                    Izin Pribadi:
                  </span>
                  <span className="text-base font-extrabold text-purple-600 dark:text-purple-400 font-mono mt-0.5 block">
                    {currentPegawaiPribadi.length} kali
                  </span>
                  <span className="text-[11px] text-slate-500 block">
                    {formatMinToLabel(modalTotalMenitPribadi)}
                  </span>
                </div>

                {/* Terlambat */}
                <div 
                  onClick={() => setModalTab("terlambat")}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                    modalTab === "terlambat"
                      ? "bg-rose-500/20 border-rose-500/50 shadow-xs"
                      : "bg-rose-500/10 border-rose-500/20 hover:border-rose-500/40"
                  }`}
                >
                  <span className="text-slate-500 dark:text-slate-400 block font-medium flex items-center gap-1">
                    <AlertTriangle size={12} className="text-rose-500" />
                    Terlambat:
                  </span>
                  <span className="text-base font-extrabold text-rose-600 dark:text-rose-400 font-mono mt-0.5 block">
                    {currentPegawaiTerlambat.length} kali
                  </span>
                  <span className="text-[11px] text-slate-500 block">
                    {formatMinToLabel(modalTotalMenitTerlambat)}{currentPegawaiPulangAwal.length > 0 ? ` • ${currentPegawaiPulangAwal.length} plg awal` : ""}
                  </span>
                </div>

                {/* Overtime Harian */}
                <div 
                  onClick={() => setModalTab("overtime")}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer col-span-2 sm:col-span-1 ${
                    modalTab === "overtime"
                      ? "bg-emerald-500/20 border-emerald-500/50 shadow-xs"
                      : "bg-emerald-500/10 border-emerald-500/20 hover:border-emerald-500/40"
                  }`}
                >
                  <span className="text-slate-500 dark:text-slate-400 block font-medium flex items-center gap-1">
                    <Timer size={12} className="text-emerald-500" />
                    Overtime:
                  </span>
                  <span className="text-base font-extrabold text-emerald-600 dark:text-emerald-400 font-mono mt-0.5 block">
                    {currentPegawaiOvertime.length} kali
                  </span>
                  <span className="text-[11px] text-slate-500 block">
                    {formatMinToLabel(modalTotalMenitOvertime)}
                  </span>
                </div>
              </div>

              {/* 5 Tab Selector di dalam Modal */}
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                <button
                  type="button"
                  onClick={() => setModalTab("lembur")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                    modalTab === "lembur"
                      ? "bg-amber-600 text-white shadow-xs"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <Clock size={14} />
                  <span>Rincian Lembur ({currentPegawaiLembur.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setModalTab("dinas")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                    modalTab === "dinas"
                      ? "bg-sky-600 text-white shadow-xs"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <Car size={14} />
                  <span>Rincian Dinas Luar ({currentPegawaiDinas.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setModalTab("pribadi")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                    modalTab === "pribadi"
                      ? "bg-purple-600 text-white shadow-xs"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <UserCheck size={14} />
                  <span>Rincian Izin Pribadi ({currentPegawaiPribadi.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setModalTab("terlambat")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                    modalTab === "terlambat"
                      ? "bg-rose-600 text-white shadow-xs"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <AlertTriangle size={14} />
                  <span>Terlambat &amp; Plg Awal ({currentPegawaiTerlambat.length + currentPegawaiPulangAwal.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setModalTab("overtime")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                    modalTab === "overtime"
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <Timer size={14} />
                  <span>Overtime Harian ({currentPegawaiOvertime.length})</span>
                </button>
              </div>

              {/* Konten Tab Modal: 1. LEMBUR */}
              {modalTab === "lembur" && (
                <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase font-bold border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2.5 px-3">Tanggal</th>
                          <th className="py-2.5 px-3">Uraian Tugas Lembur</th>
                          <th className="py-2.5 px-3">Rencana</th>
                          <th className="py-2.5 px-3">Aktual (Pos)</th>
                          <th className="py-2.5 px-3 text-right">Durasi</th>
                          <th className="py-2.5 px-3">Pemberi Tugas</th>
                          <th className="py-2.5 px-3 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {currentPegawaiLembur.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-8 text-center text-slate-400">
                              Tidak ada riwayat penugasan lembur untuk pegawai ini di bulan {formatMonthTitle(selectedMonth)}.
                            </td>
                          </tr>
                        ) : (
                          currentPegawaiLembur.map((l: any) => (
                            <tr key={l.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                              <td className="py-2.5 px-3 font-mono font-bold whitespace-nowrap text-slate-800 dark:text-slate-200">
                                {l.tanggal}
                              </td>
                              <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 font-medium">
                                {l.keterangan}
                              </td>
                              <td className="py-2.5 px-3 font-mono text-slate-500 whitespace-nowrap">
                                {l.jam_mulai} - {l.jam_selesai}
                              </td>
                              <td className="py-2.5 px-3 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                {l.jam_mulai_aktual ? (
                                  <span>{l.jam_mulai_aktual} - {l.jam_selesai_aktual || "..."}</span>
                                ) : (
                                  <span className="text-slate-400 font-normal italic">Belum Scan</span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-mono font-bold text-emerald-600 dark:text-emerald-400 text-right whitespace-nowrap">
                                <div>{l.durasi_label}</div>
                                <div className="flex justify-end">{renderTimingBadges(l, "lembur")}</div>
                              </td>
                              <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                                <div>{l.nama_pemberi_tugas}</div>
                                <div className="text-[10px] text-slate-400">Pos: {l.petugas_scan}</div>
                              </td>
                              <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  l.status === "selesai_lembur"
                                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                                    : l.status === "sedang_lembur"
                                    ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                                    : "bg-slate-500/10 text-slate-500 border border-slate-500/30"
                                }`}>
                                  {l.status}
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Konten Tab Modal: 2. DINAS LUAR */}
              {modalTab === "dinas" && (
                <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase font-bold border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2.5 px-3">Tanggal</th>
                          <th className="py-2.5 px-3">Keperluan / Tugas Dinas Luar</th>
                          <th className="py-2.5 px-3">Rencana</th>
                          <th className="py-2.5 px-3">Aktual (Pos)</th>
                          <th className="py-2.5 px-3 text-right">Durasi Dinas</th>
                          <th className="py-2.5 px-3">Atasan</th>
                          <th className="py-2.5 px-3 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {currentPegawaiDinas.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-8 text-center text-slate-400">
                              Tidak ada riwayat penugasan dinas luar untuk pegawai ini di bulan {formatMonthTitle(selectedMonth)}.
                            </td>
                          </tr>
                        ) : (
                          currentPegawaiDinas.map((d: any) => (
                            <tr key={d.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                              <td className="py-2.5 px-3 font-mono font-bold whitespace-nowrap text-slate-800 dark:text-slate-200">
                                {d.tanggal}
                              </td>
                              <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 font-medium">
                                {d.keperluan}
                              </td>
                              <td className="py-2.5 px-3 font-mono text-slate-500 whitespace-nowrap">
                                {d.jam_keluar} - {d.jam_masuk || "-"}
                              </td>
                              <td className="py-2.5 px-3 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                {d.jam_keluar_aktual ? (
                                  <span>{d.jam_keluar_aktual} - {d.jam_masuk_aktual || "..."}</span>
                                ) : (
                                  <span className="text-slate-400 font-normal italic">Belum Scan</span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-mono font-bold text-sky-600 dark:text-sky-400 text-right whitespace-nowrap">
                                <div>{d.durasi_label}</div>
                                <div className="flex justify-end">{renderTimingBadges(d, "dinas")}</div>
                              </td>
                              <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                                <div>{d.nama_atasan}</div>
                                <div className="text-[10px] text-slate-400">Pos: {d.petugas_scan}</div>
                              </td>
                              <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  d.status === "selesai"
                                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                                    : d.status === "keluar_kantor"
                                    ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                                    : "bg-slate-500/10 text-slate-500 border border-slate-500/30"
                                }`}>
                                  {d.status}
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Konten Tab Modal: 3. IZIN PRIBADI */}
              {modalTab === "pribadi" && (
                <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase font-bold border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2.5 px-3">Tanggal</th>
                          <th className="py-2.5 px-3">Keperluan Izin Pribadi</th>
                          <th className="py-2.5 px-3">Rencana</th>
                          <th className="py-2.5 px-3">Aktual (Pos)</th>
                          <th className="py-2.5 px-3 text-right">Durasi di Luar</th>
                          <th className="py-2.5 px-3">Atasan yang Mengizinkan</th>
                          <th className="py-2.5 px-3 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {currentPegawaiPribadi.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-8 text-center text-slate-400">
                              Tidak ada riwayat izin keluar pribadi untuk pegawai ini di bulan {formatMonthTitle(selectedMonth)}.
                            </td>
                          </tr>
                        ) : (
                          currentPegawaiPribadi.map((p: any) => (
                            <tr key={p.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                              <td className="py-2.5 px-3 font-mono font-bold whitespace-nowrap text-slate-800 dark:text-slate-200">
                                {p.tanggal}
                              </td>
                              <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 font-medium">
                                {p.keperluan}
                              </td>
                              <td className="py-2.5 px-3 font-mono text-slate-500 whitespace-nowrap">
                                {p.jam_keluar} - {p.jam_masuk || "-"}
                              </td>
                              <td className="py-2.5 px-3 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                {p.jam_keluar_aktual ? (
                                  <span>{p.jam_keluar_aktual} - {p.jam_masuk_aktual || "..."}</span>
                                ) : (
                                  <span className="text-slate-400 font-normal italic">Belum Scan</span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-mono font-bold text-purple-600 dark:text-purple-400 text-right whitespace-nowrap">
                                <div>{p.durasi_label}</div>
                                <div className="flex justify-end">{renderTimingBadges(p, "pribadi")}</div>
                              </td>
                              <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                                <div>{p.nama_atasan}</div>
                                <div className="text-[10px] text-slate-400">Pos: {p.petugas_scan}</div>
                              </td>
                              <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  p.status === "selesai"
                                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                                    : p.status === "keluar_kantor"
                                    ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                                    : "bg-slate-500/10 text-slate-500 border border-slate-500/30"
                                }`}>
                                  {p.status}
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Konten Tab Modal: 4. TERLAMBAT & PULANG AWAL */}
              {modalTab === "terlambat" && (
                <div className="space-y-4">
                  <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                    <div className="px-4 py-2.5 bg-rose-50 dark:bg-rose-950/20 border-b border-slate-200 dark:border-slate-800 text-xs font-bold text-rose-700 dark:text-rose-400">
                      Rincian Keterlambatan Masuk ({currentPegawaiTerlambat.length} kali)
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase font-bold border-b border-slate-200 dark:border-slate-800">
                          <tr>
                            <th className="py-2.5 px-3">Tanggal</th>
                            <th className="py-2.5 px-3">Jadwal Masuk</th>
                            <th className="py-2.5 px-3">Jam Aktual</th>
                            <th className="py-2.5 px-3 text-right">Durasi Terlambat</th>
                            <th className="py-2.5 px-3 text-center">Shift</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {currentPegawaiTerlambat.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-6 text-center text-slate-400">
                                Tidak ada keterlambatan di bulan {formatMonthTitle(selectedMonth)}.
                              </td>
                            </tr>
                          ) : (
                            currentPegawaiTerlambat.map((t: any, idx: number) => (
                              <tr key={`${t.id}-${idx}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                <td className="py-2.5 px-3 font-mono font-bold text-slate-700 dark:text-slate-300">{t.tanggal_str}</td>
                                <td className="py-2.5 px-3 font-mono text-slate-500">{t.jam_jadwal}</td>
                                <td className="py-2.5 px-3 font-mono font-bold text-slate-900 dark:text-white">{t.jam_aktual}</td>
                                <td className="py-2.5 px-3 font-mono font-bold text-rose-600 dark:text-rose-400 text-right">{t.durasi_label}</td>
                                <td className="py-2.5 px-3 font-mono text-slate-500 text-center">{t.shift}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {currentPegawaiPulangAwal.length > 0 && (
                    <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                      <div className="px-4 py-2.5 bg-orange-50 dark:bg-orange-950/20 border-b border-slate-200 dark:border-slate-800 text-xs font-bold text-orange-700 dark:text-orange-400">
                        Rincian Pulang Awal ({currentPegawaiPulangAwal.length} kali)
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase font-bold border-b border-slate-200 dark:border-slate-800">
                            <tr>
                              <th className="py-2.5 px-3">Tanggal</th>
                              <th className="py-2.5 px-3">Jadwal Pulang</th>
                              <th className="py-2.5 px-3">Jam Aktual</th>
                              <th className="py-2.5 px-3 text-right">Lebih Awal</th>
                              <th className="py-2.5 px-3 text-center">Shift</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {currentPegawaiPulangAwal.map((pa: any, idx: number) => (
                              <tr key={`${pa.id}-${idx}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                <td className="py-2.5 px-3 font-mono font-bold text-slate-700 dark:text-slate-300">{pa.tanggal_str}</td>
                                <td className="py-2.5 px-3 font-mono text-slate-500">{pa.jam_jadwal}</td>
                                <td className="py-2.5 px-3 font-mono font-bold text-slate-900 dark:text-white">{pa.jam_aktual}</td>
                                <td className="py-2.5 px-3 font-mono font-bold text-orange-600 dark:text-orange-400 text-right">{pa.durasi_label}</td>
                                <td className="py-2.5 px-3 font-mono text-slate-500 text-center">{pa.shift}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Konten Tab Modal: 5. OVERTIME HARIAN */}
              {modalTab === "overtime" && (
                <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                  <div className="px-4 py-2.5 bg-emerald-50 dark:bg-emerald-950/20 border-b border-slate-200 dark:border-slate-800 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    Rincian Overtime Harian (&ge; 30 menit setelah jam pulang kantor)
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase font-bold border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2.5 px-3">Tanggal</th>
                          <th className="py-2.5 px-3">Jadwal Pulang</th>
                          <th className="py-2.5 px-3">Jam Pulang Aktual</th>
                          <th className="py-2.5 px-3 text-right">Durasi Overtime</th>
                          <th className="py-2.5 px-3 text-center">Shift</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {currentPegawaiOvertime.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-slate-400">
                              Tidak ada catatan overtime harian (&ge; 30 menit) di bulan {formatMonthTitle(selectedMonth)}.
                            </td>
                          </tr>
                        ) : (
                          currentPegawaiOvertime.map((o: any, idx: number) => (
                            <tr key={`${o.id}-${idx}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                              <td className="py-2.5 px-3 font-mono font-bold text-slate-700 dark:text-slate-300">{o.tanggal_str}</td>
                              <td className="py-2.5 px-3 font-mono text-slate-500">{o.jam_jadwal}</td>
                              <td className="py-2.5 px-3 font-mono font-bold text-slate-900 dark:text-white">{o.jam_aktual}</td>
                              <td className="py-2.5 px-3 font-mono font-bold text-emerald-600 dark:text-emerald-400 text-right">{o.durasi_label}</td>
                              <td className="py-2.5 px-3 font-mono text-slate-500 text-center">{o.shift}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Modal */}
            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-850 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-500">
                Periode: <b>{formatMonthTitle(selectedMonth)}</b>
              </span>
              <button
                type="button"
                onClick={() => setModalPegawai(null)}
                className="px-5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-xs hover:opacity-90 transition-opacity"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

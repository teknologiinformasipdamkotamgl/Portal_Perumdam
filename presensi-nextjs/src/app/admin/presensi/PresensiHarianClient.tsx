"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { withBasePath } from "@/lib/urls";
import {
  FileSpreadsheet,
  Plus,
  Edit3,
  Trash2,
  Eye,
  X,
  CheckCircle,
  AlertCircle,
  Clock,
  User,
  Users,
  Calendar,
  Search,
  ArrowUpDown,
  Building2,
  Shield,
  Droplet,
  FileText,
  PartyPopper,
  BarChart3,
  CheckCircle2,
  AlertTriangle,
  UserX,
  ChevronRight,
  RefreshCw,
} from "lucide-react";
import {
  updatePresensiAdmin,
  deletePresensiAdmin,
  createPresensiManualAdmin,
} from "@/app/actions/presensi";

export interface PresensiRow {
  id: number;
  id_pegawai: number;
  nama: string;
  nik: string;
  bagian: string;
  jabatan: string;
  kategori_pegawai: "kantor" | "satpam" | "sumber";
  tanggal_masuk: string;
  jam_masuk: string | null;
  jam_masuk_kantor: string | null;
  jam_keluar: string | null;
  jam_pulang_kantor: string | null;
  terlambat_detik: number;
  pulang_awal_detik: number;
  foto_masuk: string | null;
  foto_keluar: string | null;
  keterangan: string | null;
  shift: string | null;
  status: "hadir" | "terlambat" | "pulang-awal" | "izin" | "belum-presensi";
}

export interface EventRow {
  id: number;
  id_pegawai: number;
  nama: string;
  nik: string;
  bagian: string;
  jabatan: string;
  tanggal: string;
  jam: string | null;
  foto: string | null;
}

interface PresensiHarianClientProps {
  initialRows: PresensiRow[];
  eventRows: EventRow[];
  allPegawai: { id: number; nama: string; nik: string; bagian: string }[];
  bagianList: { id: number; bagian: string }[];
  tanggalDari: string;
  tanggalSampai: string;
  initialKategori?: string;
  initialStatus?: string;
  initialBagian?: string;
  initialSearch?: string;
}

// Hierarki Jabatan Legacy PDAM
function getJabatanRank(jabatan: string | null | undefined): number {
  if (!jabatan) return 10;
  const j = jabatan.toLowerCase().trim();
  if (j.includes("direktur utama")) return 1;
  if (j.includes("direktur")) return 2;
  if (j.includes("ketua")) return 3;
  if (j.includes("asisten manajer")) return 6;
  if (j.includes("manajer")) return 4;
  if (j.includes("pengawas")) return 5;
  if (j.includes("kepala unit")) return 7;
  if (j.includes("komandan regu") || j.includes("danru")) return 8;
  if (j.includes("staf") || j.includes("staff")) return 9;
  return 10;
}

export default function PresensiHarianClient({
  initialRows,
  eventRows,
  allPegawai,
  bagianList,
  tanggalDari,
  tanggalSampai,
  initialKategori = "all",
  initialStatus = "all",
  initialBagian = "",
  initialSearch = "",
}: PresensiHarianClientProps) {
  const router = useRouter();

  // State Filter
  const [kategori, setKategori] = useState<string>(initialKategori);
  const [statusFilter, setStatusFilter] = useState<string>(initialStatus);
  const [selectedBagian, setSelectedBagian] = useState<string>(initialBagian);
  const [search, setSearch] = useState<string>(initialSearch);
  const [dateFrom, setDateFrom] = useState<string>(tanggalDari);
  const [dateTo, setDateTo] = useState<string>(tanggalSampai);

  // Sorting
  const [sortField, setSortField] = useState<"jabatan" | "nama" | "jam_masuk" | "terlambat">("jabatan");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  // Modals state
  const [activePhoto, setActivePhoto] = useState<{ url: string; title: string } | null>(null);
  const [editingItem, setEditingItem] = useState<PresensiRow | null>(null);
  const [editJamMasuk, setEditJamMasuk] = useState("");
  const [editJamKeluar, setEditJamKeluar] = useState("");
  const [editKeterangan, setEditKeterangan] = useState("");

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addPegawaiId, setAddPegawaiId] = useState<number | "">("");
  const [addTanggal, setAddTanggal] = useState(tanggalDari);
  const [addJamMasuk, setAddJamMasuk] = useState("07:30");
  const [addJamKeluar, setAddJamKeluar] = useState("16:00");
  const [addKeterangan, setAddKeterangan] = useState("Hadir Manual");
  const [addShift, setAddShift] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [alertMsg, setAlertMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Helper format durasi detik ke format HH:MM:SS atau jam & menit
  const formatDuration = (totalSeconds: number) => {
    if (totalSeconds <= 0) return "-";
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  };

  // Helper resolver path foto
  const getPhotoUrl = (p: string | null) => {
    if (!p) return "";
    if (p.startsWith("http://") || p.startsWith("https://")) return p;
    const clean = p.startsWith("/") ? p.slice(1) : p;
    if (clean.startsWith("foto/")) return withBasePath(`/${clean}`);
    return withBasePath(`/foto/${clean}`);
  };

  // Navigasi Filter Tanggal
  const handleApplyDate = (dFrom: string, dTo: string) => {
    router.push(`?tanggal_dari=${dFrom}&tanggal_sampai=${dTo}&kategori=${kategori}&status=${statusFilter}&bagian=${encodeURIComponent(selectedBagian)}`);
  };

  const setDatePreset = (preset: "hari-ini" | "kemarin") => {
    const d = new Date();
    if (preset === "kemarin") {
      d.setDate(d.getDate() - 1);
    }
    const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    setDateFrom(val);
    setDateTo(val);
    handleApplyDate(val, val);
  };

  // Format tanggal Indonesia untuk banner tanggal
  const formatDateIndo = (dStr: string) => {
    try {
      const parts = dStr.split("-");
      if (parts.length === 3) {
        const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
        return d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
      }
      return dStr;
    } catch {
      return dStr;
    }
  };

  // Filter Kategori (Row 1)
  const categoryFilteredRows = useMemo(() => {
    if (kategori === "all") return initialRows;
    if (kategori === "kantor") return initialRows.filter((r) => r.kategori_pegawai === "kantor");
    if (kategori === "satpam") return initialRows.filter((r) => r.kategori_pegawai === "satpam");
    if (kategori === "sumber") return initialRows.filter((r) => r.kategori_pegawai === "sumber");
    if (kategori === "izin") return initialRows.filter((r) => r.status === "izin");
    return initialRows;
  }, [initialRows, kategori]);

  // Hitung jumlah untuk Status Pills (Row 3)
  const statusCounts = useMemo(() => {
    let all = 0;
    let belumPresensi = 0;
    let izin = 0;
    let hadir = 0;
    let terlambat = 0;
    let pulangAwal = 0;

    for (const r of categoryFilteredRows) {
      all++;
      if (r.status === "belum-presensi") belumPresensi++;
      else if (r.status === "izin") izin++;
      else if (r.status === "terlambat") terlambat++;
      else if (r.status === "pulang-awal") pulangAwal++;
      else if (r.status === "hadir") hadir++;
    }

    return { all, belumPresensi, izin, hadir, terlambat, pulangAwal };
  }, [categoryFilteredRows]);

  // Filter data akhir (Status, Bagian, Search)
  const displayedRows = useMemo(() => {
    let rows = [...categoryFilteredRows];

    // Filter Status Kehadiran
    if (statusFilter !== "all") {
      rows = rows.filter((r) => r.status === statusFilter);
    }

    // Filter Bagian
    if (selectedBagian) {
      rows = rows.filter((r) => r.bagian.toLowerCase() === selectedBagian.toLowerCase());
    }

    // Filter Search Nama / NIK
    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter((r) => r.nama.toLowerCase().includes(q) || r.nik.toLowerCase().includes(q));
    }

    // Sorting
    rows.sort((a, b) => {
      if (sortField === "jabatan") {
        const rankA = getJabatanRank(a.jabatan);
        const rankB = getJabatanRank(b.jabatan);
        if (rankA !== rankB) return sortOrder === "asc" ? rankA - rankB : rankB - rankA;

        const bagA = a.bagian.toLowerCase();
        const bagB = b.bagian.toLowerCase();
        if (bagA !== bagB) return sortOrder === "asc" ? bagA.localeCompare(bagB) : bagB.localeCompare(bagA);

        return sortOrder === "asc" ? a.id_pegawai - b.id_pegawai : b.id_pegawai - a.id_pegawai;
      }

      if (sortField === "nama") {
        return sortOrder === "asc" ? a.nama.localeCompare(b.nama) : b.nama.localeCompare(a.nama);
      }

      if (sortField === "jam_masuk") {
        const jamA = a.jam_masuk || "99:99";
        const jamB = b.jam_masuk || "99:99";
        return sortOrder === "asc" ? jamA.localeCompare(jamB) : jamB.localeCompare(jamA);
      }

      if (sortField === "terlambat") {
        return sortOrder === "asc" ? a.terlambat_detik - b.terlambat_detik : b.terlambat_detik - a.terlambat_detik;
      }

      return 0;
    });

    return rows;
  }, [categoryFilteredRows, statusFilter, selectedBagian, search, sortField, sortOrder]);

  // Export Data ke format CSV/Excel
  const handleExportCSV = () => {
    const headers = [
      "No",
      "Nama Pegawai",
      "NIK",
      "Jabatan",
      "Bagian",
      "Kelompok",
      "Tanggal",
      "Jam Masuk",
      "Jam Masuk Kantor",
      "Keterlambatan",
      "Jam Pulang",
      "Jam Pulang Kantor",
      "Pulang Awal",
      "Status",
      "Keterangan",
    ];

    const csvRows = [headers.join(",")];

    displayedRows.forEach((r, idx) => {
      const values = [
        idx + 1,
        `"${r.nama.replace(/"/g, '""')}"`,
        `"${r.nik}"`,
        `"${r.jabatan}"`,
        `"${r.bagian}"`,
        `"${r.kategori_pegawai.toUpperCase()}"`,
        `"${r.tanggal_masuk}"`,
        `"${r.jam_masuk || "-"}"`,
        `"${r.jam_masuk_kantor || "-"}"`,
        `"${r.terlambat_detik > 0 ? formatDuration(r.terlambat_detik) : "On Time"}"`,
        `"${r.jam_keluar || "-"}"`,
        `"${r.jam_pulang_kantor || "-"}"`,
        `"${r.pulang_awal_detik > 0 ? formatDuration(r.pulang_awal_detik) : "-"}"`,
        `"${r.status.toUpperCase()}"`,
        `"${(r.keterangan || "").replace(/"/g, '""')}"`,
      ];
      csvRows.push(values.join(","));
    });

    const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `Rekap_Presensi_${dateFrom}_sd_${dateTo}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Modal Actions
  const handleOpenEdit = (item: PresensiRow) => {
    setEditingItem(item);
    setEditJamMasuk(item.jam_masuk || "");
    setEditJamKeluar(item.jam_keluar || "");
    setEditKeterangan(item.keterangan || "");
  };

  const handleSaveEdit = async () => {
    if (!editingItem) return;
    setIsSubmitting(true);
    setAlertMsg(null);
    try {
      const res = await updatePresensiAdmin({
        id: editingItem.id,
        jam_masuk: editJamMasuk || null,
        jam_keluar: editJamKeluar || null,
        keterangan: editKeterangan || null,
      });
      if (res.success) {
        setAlertMsg({ type: "success", text: res.message });
        setEditingItem(null);
        router.refresh();
      } else {
        setAlertMsg({ type: "error", text: res.message });
      }
    } catch {
      setAlertMsg({ type: "error", text: "Terjadi kesalahan saat menyimpan perubahan." });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!id) return;
    if (!confirm("Apakah Anda yakin ingin menghapus data presensi ini? Data akan dipindahkan ke arsip presensi_deleted.")) {
      return;
    }
    setIsSubmitting(true);
    setAlertMsg(null);
    try {
      const res = await deletePresensiAdmin(id);
      if (res.success) {
        setAlertMsg({ type: "success", text: res.message });
        router.refresh();
      } else {
        setAlertMsg({ type: "error", text: res.message });
      }
    } catch {
      setAlertMsg({ type: "error", text: "Gagal menghapus data presensi." });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addPegawaiId) {
      alert("Silakan pilih pegawai terlebih dahulu.");
      return;
    }
    setIsSubmitting(true);
    setAlertMsg(null);
    try {
      const res = await createPresensiManualAdmin({
        id_pegawai: Number(addPegawaiId),
        tanggal_masuk: addTanggal,
        jam_masuk: addJamMasuk,
        jam_keluar: addJamKeluar || undefined,
        keterangan: addKeterangan || undefined,
        shift: addShift || undefined,
      });
      if (res.success) {
        setAlertMsg({ type: "success", text: res.message });
        setIsAddModalOpen(false);
        router.refresh();
      } else {
        setAlertMsg({ type: "error", text: res.message });
      }
    } catch {
      setAlertMsg({ type: "error", text: "Gagal menambahkan presensi manual." });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenCatatForPegawai = (pegawaiId: number) => {
    setAddPegawaiId(pegawaiId);
    setAddTanggal(dateFrom);
    setIsAddModalOpen(true);
  };

  return (
    <div className="space-y-5">
      {/* Alert Banner */}
      {alertMsg && (
        <div
          className={`p-4 rounded-xl flex items-center justify-between text-sm ${
            alertMsg.type === "success"
              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30"
              : "bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/30"
          }`}
        >
          <div className="flex items-center gap-2">
            {alertMsg.type === "success" ? <CheckCircle className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            <span>{alertMsg.text}</span>
          </div>
          <button onClick={() => setAlertMsg(null)} className="p-1 hover:bg-white/10 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 5-KPI Metric Stats Ribbon (Interactive Cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {/* Card 1: Total Pegawai */}
        <button
          type="button"
          onClick={() => {
            setKategori("all");
            setStatusFilter("all");
          }}
          className={`p-4 rounded-2xl border text-left transition-all group ${
            kategori === "all" && statusFilter === "all"
              ? "border-cyan-500 bg-cyan-500/10 shadow-lg shadow-cyan-500/10"
              : "border-[var(--border)] bg-[var(--bg-surface)] hover:border-cyan-500/50 hover:bg-[var(--bg-card)]"
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">Total Pegawai</span>
            <div className="w-8 h-8 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-600 dark:text-cyan-400 group-hover:scale-110 transition-transform">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-[var(--text-primary)] font-mono">{statusCounts.all}</span>
            <span className="text-xs text-[var(--text-muted)]">orang</span>
          </div>
          <p className="text-[10px] text-cyan-600 dark:text-cyan-400 mt-1 flex items-center gap-1 font-medium">
            <span>Lihat semua</span>
            <ChevronRight className="w-3 h-3" />
          </p>
        </button>

        {/* Card 2: Hadir Tepat Waktu */}
        <button
          type="button"
          onClick={() => setStatusFilter("hadir")}
          className={`p-4 rounded-2xl border text-left transition-all group ${
            statusFilter === "hadir"
              ? "border-emerald-500 bg-emerald-500/10 shadow-lg shadow-emerald-500/10"
              : "border-[var(--border)] bg-[var(--bg-surface)] hover:border-emerald-500/50 hover:bg-[var(--bg-card)]"
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">Tepat Waktu</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">{statusCounts.hadir}</span>
            <span className="text-xs text-emerald-700 dark:text-emerald-500/80 font-semibold">
              {statusCounts.all > 0 ? `${Math.round((statusCounts.hadir / statusCounts.all) * 100)}%` : "0%"}
            </span>
          </div>
          <p className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-1 font-medium">
            <span>Filter hadir</span>
            <ChevronRight className="w-3 h-3" />
          </p>
        </button>

        {/* Card 3: Terlambat */}
        <button
          type="button"
          onClick={() => setStatusFilter("terlambat")}
          className={`p-4 rounded-2xl border text-left transition-all group ${
            statusFilter === "terlambat"
              ? "border-amber-500 bg-amber-500/10 shadow-lg shadow-amber-500/10"
              : "border-[var(--border)] bg-[var(--bg-surface)] hover:border-amber-500/50 hover:bg-[var(--bg-card)]"
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">Terlambat</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600 dark:text-amber-400 group-hover:scale-110 transition-transform">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">{statusCounts.terlambat}</span>
            <span className="text-xs text-amber-700 dark:text-amber-500/80 font-medium">pegawai</span>
          </div>
          <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-1 flex items-center gap-1 font-medium">
            <span>Filter terlambat</span>
            <ChevronRight className="w-3 h-3" />
          </p>
        </button>

        {/* Card 4: Belum Presensi */}
        <button
          type="button"
          onClick={() => setStatusFilter("belum-presensi")}
          className={`p-4 rounded-2xl border text-left transition-all group ${
            statusFilter === "belum-presensi"
              ? "border-rose-500 bg-rose-500/10 shadow-lg shadow-rose-500/10"
              : "border-[var(--border)] bg-[var(--bg-surface)] hover:border-rose-500/50 hover:bg-[var(--bg-card)]"
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">Belum Presensi</span>
            <div className="w-8 h-8 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-600 dark:text-rose-400 group-hover:scale-110 transition-transform">
              <UserX className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-rose-600 dark:text-rose-400 font-mono">{statusCounts.belumPresensi}</span>
            <span className="text-xs text-rose-700 dark:text-rose-500/80 font-medium">belum absen</span>
          </div>
          <p className="text-[10px] text-rose-600 dark:text-rose-400 mt-1 flex items-center gap-1 font-medium">
            <span>Pantau absensi</span>
            <ChevronRight className="w-3 h-3" />
          </p>
        </button>

        {/* Card 5: Izin / Cuti */}
        <button
          type="button"
          onClick={() => setStatusFilter("izin")}
          className={`p-4 rounded-2xl border text-left transition-all group ${
            statusFilter === "izin"
              ? "border-indigo-500 bg-indigo-500/10 shadow-lg shadow-indigo-500/10"
              : "border-[var(--border)] bg-[var(--bg-surface)] hover:border-indigo-500/50 hover:bg-[var(--bg-card)]"
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">Izin / Cuti</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-600 dark:text-indigo-400 group-hover:scale-110 transition-transform">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-indigo-600 dark:text-indigo-400 font-mono">{statusCounts.izin}</span>
            <span className="text-xs text-indigo-700 dark:text-indigo-500/80 font-medium">pengajuan</span>
          </div>
          <p className="text-[10px] text-indigo-600 dark:text-indigo-400 mt-1 flex items-center gap-1 font-medium">
            <span>Lihat izin</span>
            <ChevronRight className="w-3 h-3" />
          </p>
        </button>
      </div>

      {/* Control Toolbar: Date Range, Bagian, Search, & Actions */}
      <div className="bg-[var(--bg-surface)] p-5 rounded-2xl border border-[var(--border)] shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Date Range Inputs */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Tanggal:</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="px-3 py-1.5 text-xs font-medium bg-[var(--bg-card)] border border-[var(--border)] rounded-lg text-[var(--text-primary)] focus:ring-2 focus:ring-cyan-500 focus:outline-none"
              />
              <span className="text-xs text-[var(--text-muted)]">s/d</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="px-3 py-1.5 text-xs font-medium bg-[var(--bg-card)] border border-[var(--border)] rounded-lg text-[var(--text-primary)] focus:ring-2 focus:ring-cyan-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleApplyDate(dateFrom, dateTo)}
                className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
              >
                Terapkan
              </button>
            </div>

            {/* Quick Date Shortcuts */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDatePreset("hari-ini")}
                className="px-2.5 py-1 text-xs font-medium rounded-md bg-[var(--bg-card)] hover:bg-[var(--border)] text-[var(--text-secondary)] border border-[var(--border)] transition-colors"
              >
                Hari Ini
              </button>
              <button
                type="button"
                onClick={() => setDatePreset("kemarin")}
                className="px-2.5 py-1 text-xs font-medium rounded-md bg-[var(--bg-card)] hover:bg-[var(--border)] text-[var(--text-secondary)] border border-[var(--border)] transition-colors"
              >
                Kemarin
              </button>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 self-end lg:self-auto">
            <button
              onClick={() => {
                setAddPegawaiId("");
                setAddTanggal(dateFrom);
                setIsAddModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white rounded-xl text-xs font-semibold shadow-sm transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Presensi Manual</span>
            </button>

            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[var(--border)] hover:border-emerald-500/50 bg-[var(--bg-card)] hover:bg-emerald-500/10 text-[var(--text-primary)] hover:text-emerald-400 rounded-xl text-xs font-semibold transition-all shadow-sm"
              title="Ekspor ke Excel / CSV"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              <span>Export Excel</span>
            </button>
          </div>
        </div>

        {/* Search & Bagian Dropdown */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-3 border-t border-[var(--border)]">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="🔍 Cari berdasarkan nama pegawai atau NIK..."
              className="w-full pl-9 pr-4 py-2 text-xs bg-[var(--bg-card)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:ring-2 focus:ring-cyan-500 focus:outline-none"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="sm:w-64">
            <select
              value={selectedBagian}
              onChange={(e) => setSelectedBagian(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[var(--bg-card)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] focus:ring-2 focus:ring-cyan-500 focus:outline-none"
            >
              <option value="">Semua Bagian / Unit</option>
              {bagianList.map((b) => (
                <option key={b.id} value={b.bagian}>
                  {b.bagian}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* BARIS 1: Tab / Kategori Kelompok Kerja (Sesuai Gambar Legacy) */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setKategori("all")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all shadow-sm ${
            kategori === "all"
              ? "bg-blue-600 text-white shadow-blue-500/20 shadow-md"
              : "bg-white dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60"
          }`}
        >
          <span>📊</span>
          <span>Semua</span>
        </button>

        <button
          type="button"
          onClick={() => setKategori("kantor")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all shadow-sm ${
            kategori === "kantor"
              ? "bg-blue-600 text-white shadow-blue-500/20 shadow-md"
              : "bg-white dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60"
          }`}
        >
          <span>🏢</span>
          <span>Kantor</span>
        </button>

        <button
          type="button"
          onClick={() => setKategori("satpam")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all shadow-sm ${
            kategori === "satpam"
              ? "bg-blue-600 text-white shadow-blue-500/20 shadow-md"
              : "bg-white dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60"
          }`}
        >
          <span>👮</span>
          <span>Satpam</span>
        </button>

        <button
          type="button"
          onClick={() => setKategori("sumber")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all shadow-sm ${
            kategori === "sumber"
              ? "bg-blue-600 text-white shadow-blue-500/20 shadow-md"
              : "bg-white dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60"
          }`}
        >
          <span>💧</span>
          <span>Sumber</span>
        </button>

        <button
          type="button"
          onClick={() => setKategori("izin")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all shadow-sm ${
            kategori === "izin"
              ? "bg-blue-600 text-white shadow-blue-500/20 shadow-md"
              : "bg-white dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60"
          }`}
        >
          <span>📝</span>
          <span>Izin</span>
        </button>

        <button
          type="button"
          onClick={() => setKategori("event")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all shadow-sm ${
            kategori === "event"
              ? "bg-blue-600 text-white shadow-blue-500/20 shadow-md"
              : "bg-white dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60"
          }`}
        >
          <span>🎉</span>
          <span>Event</span>
          {eventRows.length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-cyan-500/20 text-cyan-700 dark:text-cyan-400 text-[10px] font-mono">
              {eventRows.length}
            </span>
          )}
        </button>

        <Link
          href={`/admin/presensi/bulanan?month=${dateFrom.substring(0, 7)}`}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60 transition-all shadow-sm"
        >
          <span>📈</span>
          <span>Rekap</span>
        </Link>

        <Link
          href={`/admin/izin?month=${dateFrom.substring(0, 7)}`}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60 transition-all shadow-sm"
        >
          <span>📈</span>
          <span>Izin/Cuti</span>
        </Link>
      </div>

      {/* BARIS 2: Banner Rentang Tanggal (Sesuai Gambar Legacy) */}
      <div className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center justify-between shadow-inner">
        <div className="flex items-center gap-2">
          <span>📅</span>
          <span>
            Presensi Tanggal: <strong className="text-slate-900 dark:text-white">{formatDateIndo(dateFrom)}</strong> sampai{" "}
            <strong className="text-slate-900 dark:text-white">{formatDateIndo(dateTo)}</strong>
          </span>
        </div>
        <div className="text-[11px] text-slate-600 dark:text-slate-400">
          Total Tampil: <strong className="text-cyan-700 dark:text-cyan-400 font-semibold">{kategori === "event" ? eventRows.length : displayedRows.length}</strong> Data
        </div>
      </div>

      {/* BARIS 3: Filter Status Kehadiran (Pills Sesuai Gambar Legacy) */}
      {kategori !== "event" && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              statusFilter === "all"
                ? "bg-blue-600 text-white shadow-blue-500/20 shadow-md"
                : "bg-white dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60"
            }`}
          >
            <span>📊</span>
            <span>Semua Status</span>
            <span className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
              statusFilter === "all" ? "bg-white/20 text-white" : "bg-slate-200 dark:bg-white/15 text-slate-700 dark:text-slate-200"
            }`}>
              {statusCounts.all}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter("belum-presensi")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              statusFilter === "belum-presensi"
                ? "bg-rose-600 text-white shadow-rose-500/20 shadow-md"
                : "bg-white dark:bg-slate-800/80 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-700 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-300 border border-slate-200 dark:border-slate-700/60 hover:border-rose-400/50"
            }`}
          >
            <span>❌</span>
            <span>Belum Presensi</span>
            <span className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
              statusFilter === "belum-presensi" ? "bg-white/20 text-white" : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
            }`}>
              {statusCounts.belumPresensi}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter("izin")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              statusFilter === "izin"
                ? "bg-amber-600 text-white shadow-amber-500/20 shadow-md"
                : "bg-white dark:bg-slate-800/80 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-slate-700 dark:text-slate-300 hover:text-amber-700 dark:hover:text-amber-300 border border-slate-200 dark:border-slate-700/60 hover:border-amber-400/50"
            }`}
          >
            <span>📝</span>
            <span>Izin</span>
            <span className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
              statusFilter === "izin" ? "bg-white/20 text-white" : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
            }`}>
              {statusCounts.izin}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter("hadir")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              statusFilter === "hadir"
                ? "bg-emerald-600 text-white shadow-emerald-500/20 shadow-md"
                : "bg-white dark:bg-slate-800/80 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-slate-700 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-300 border border-slate-200 dark:border-slate-700/60 hover:border-emerald-400/50"
            }`}
          >
            <span>✅</span>
            <span>Hadir</span>
            <span className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
              statusFilter === "hadir" ? "bg-white/20 text-white" : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
            }`}>
              {statusCounts.hadir}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter("terlambat")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              statusFilter === "terlambat"
                ? "bg-amber-600 text-white shadow-amber-500/20 shadow-md"
                : "bg-white dark:bg-slate-800/80 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-slate-700 dark:text-slate-300 hover:text-amber-700 dark:hover:text-amber-300 border border-slate-200 dark:border-slate-700/60 hover:border-amber-400/50"
            }`}
          >
            <span>⏰</span>
            <span>Terlambat</span>
            <span className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
              statusFilter === "terlambat" ? "bg-white/20 text-white" : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
            }`}>
              {statusCounts.terlambat}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter("pulang-awal")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              statusFilter === "pulang-awal"
                ? "bg-orange-600 text-white shadow-orange-500/20 shadow-md"
                : "bg-white dark:bg-slate-800/80 hover:bg-orange-50 dark:hover:bg-orange-950/40 text-slate-700 dark:text-slate-300 hover:text-orange-700 dark:hover:text-orange-300 border border-slate-200 dark:border-slate-700/60 hover:border-orange-400/50"
            }`}
          >
            <span>🏃</span>
            <span>Pulang Awal</span>
            <span className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
              statusFilter === "pulang-awal" ? "bg-white/20 text-white" : "bg-orange-500/15 text-orange-700 dark:text-orange-300"
            }`}>
              {statusCounts.pulangAwal}
            </span>
          </button>
        </div>
      )}

      {/* Main Data Table */}
      <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border)] shadow-sm overflow-hidden">
        {kategori === "event" ? (
          /* TABEL EVENT KHUSUS */
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-secondary)] font-semibold uppercase tracking-wider text-[11px]">
                  <th className="py-3.5 px-4 w-12 text-center">No</th>
                  <th className="py-3.5 px-4">Nama Pegawai</th>
                  <th className="py-3.5 px-4">Jabatan & Bagian</th>
                  <th className="py-3.5 px-4 text-center">Tanggal Event</th>
                  <th className="py-3.5 px-4 text-center">Jam Event</th>
                  <th className="py-3.5 px-4 text-center">Foto Event</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {eventRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-[var(--text-muted)]">
                      Tidak ada rekaman data presensi event pada periode ini.
                    </td>
                  </tr>
                ) : (
                  eventRows.map((ev, idx) => (
                    <tr key={ev.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3 px-4 text-center text-[var(--text-muted)]">{idx + 1}</td>
                      <td className="py-3 px-4 font-semibold text-[var(--text-primary)]">
                        {ev.nama}
                        <span className="block text-[10px] text-[var(--text-muted)] font-mono">{ev.nik}</span>
                      </td>
                      <td className="py-3 px-4 text-[var(--text-secondary)]">
                        <div>{ev.jabatan}</div>
                        <div className="text-[10px] text-[var(--text-muted)]">{ev.bagian}</div>
                      </td>
                      <td className="py-3 px-4 text-center font-mono">{ev.tanggal}</td>
                      <td className="py-3 px-4 text-center font-mono font-semibold text-cyan-400">
                        {ev.jam || "-"}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {ev.foto ? (
                          <button
                            onClick={() => setActivePhoto({ url: getPhotoUrl(ev.foto), title: `Foto Event - ${ev.nama}` })}
                            className="inline-flex items-center p-1.5 rounded-lg border border-[var(--border)] hover:border-cyan-500 hover:text-cyan-400 transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        ) : (
                          <span className="text-[var(--text-muted)]">-</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          /* TABEL REKAP PRESENSI UTAMA */
          <div className="overflow-x-auto max-h-[75vh] overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-[var(--bg-card)] shadow-sm backdrop-blur-sm">
                <tr className="border-b border-[var(--border)] text-[var(--text-secondary)] font-semibold uppercase tracking-wider text-[11px]">
                  <th className="py-3.5 px-4 w-12 text-center">No</th>
                  <th className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => {
                        if (sortField === "jabatan") {
                          setSortField("nama");
                          setSortOrder("asc");
                        } else {
                          setSortField("jabatan");
                          setSortOrder("asc");
                        }
                      }}
                      className="flex items-center gap-1.5 hover:text-cyan-400 transition-colors"
                      title="Urut Hierarki Jabatan / Nama"
                    >
                      <span>Nama Pegawai</span>
                      <ArrowUpDown className="w-3 h-3 text-cyan-400" />
                    </button>
                  </th>
                  <th className="py-3.5 px-4">Kelompok</th>
                  <th className="py-3.5 px-4 text-center">Tanggal</th>
                  <th className="py-3.5 px-4 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setSortField("jam_masuk");
                        setSortOrder(sortOrder === "asc" ? "desc" : "asc");
                      }}
                      className="inline-flex items-center gap-1 hover:text-cyan-400 transition-colors"
                    >
                      <span>Masuk</span>
                      <ArrowUpDown className="w-3 h-3 text-cyan-400" />
                    </button>
                  </th>
                  <th className="py-3.5 px-4 text-center">Jadwal Masuk</th>
                  <th className="py-3.5 px-4 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setSortField("terlambat");
                        setSortOrder(sortOrder === "asc" ? "desc" : "asc");
                      }}
                      className="inline-flex items-center gap-1 hover:text-cyan-400 transition-colors"
                    >
                      <span>Terlambat</span>
                      <ArrowUpDown className="w-3 h-3 text-cyan-400" />
                    </button>
                  </th>
                  <th className="py-3.5 px-4 text-center">Pulang</th>
                  <th className="py-3.5 px-4 text-center">Jadwal Pulang</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-center">Foto</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[var(--border)]">
                {displayedRows.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="py-12 text-center text-[var(--text-muted)]">
                      Tidak ada data pegawai yang sesuai dengan filter yang dipilih.
                    </td>
                  </tr>
                ) : (
                  displayedRows.map((r, idx) => {
                    const isBelumPresensi = r.status === "belum-presensi";
                    const isLate = r.terlambat_detik > 0;
                    const isEarly = r.pulang_awal_detik > 0;

                    return (
                      <tr
                        key={`${r.id_pegawai}_${r.id}`}
                        className={`transition-colors ${
                          isBelumPresensi
                            ? "bg-rose-500/[0.02] hover:bg-rose-500/[0.05]"
                            : "hover:bg-white/[0.02]"
                        }`}
                      >
                        {/* No */}
                        <td className="py-3 px-4 text-center text-[var(--text-muted)] font-mono">{idx + 1}</td>

                        {/* Nama, Jabatan & Bagian */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 bg-gradient-to-tr from-cyan-600 to-blue-600 shadow-sm">
                              {r.nama ? r.nama.charAt(0).toUpperCase() : "P"}
                            </div>
                            <div>
                              <div className="font-semibold text-[var(--text-primary)] leading-tight">{r.nama}</div>
                              <div className="text-[11px] text-[var(--text-muted)] mt-0.5 flex items-center gap-1.5 flex-wrap">
                                <span className="font-medium text-slate-600 dark:text-slate-300">{r.jabatan}</span>
                                <span>•</span>
                                <span>{r.bagian}</span>
                                {r.nik && <span className="font-mono text-[10px]">({r.nik})</span>}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Kelompok Kerja */}
                        <td className="py-3 px-4">
                          {r.kategori_pegawai === "satpam" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-violet-500/10 text-violet-700 dark:text-violet-400 border border-violet-500/20">
                              👮 Satpam
                            </span>
                          ) : r.kategori_pegawai === "sumber" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-500/10 text-sky-700 dark:text-sky-400 border border-sky-500/20">
                              💧 Sumber
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                              🏢 Kantor
                            </span>
                          )}
                        </td>

                        {/* Tanggal */}
                        <td className="py-3 px-4 text-center font-mono text-[11px] text-[var(--text-secondary)]">
                          {r.tanggal_masuk}
                        </td>

                        {/* Jam Masuk */}
                        <td className="py-3 px-4 text-center font-mono font-semibold">
                          {r.jam_masuk ? (
                            <span className="text-slate-900 dark:text-white">{r.jam_masuk}</span>
                          ) : (
                            <span className="text-rose-600 dark:text-rose-400/80 text-[11px]">-</span>
                          )}
                        </td>

                        {/* Jam Masuk Kantor */}
                        <td className="py-3 px-4 text-center font-mono text-[11px] text-[var(--text-muted)]">
                          {r.jam_masuk_kantor || "-"}
                        </td>

                        {/* Keterlambatan */}
                        <td className="py-3 px-4 text-center font-mono">
                          {isBelumPresensi ? (
                            <span className="text-[var(--text-muted)] text-[11px]">-</span>
                          ) : isLate ? (
                            <span className="font-bold text-rose-600 dark:text-rose-400 text-xs">
                              {formatDuration(r.terlambat_detik)}
                            </span>
                          ) : r.jam_masuk ? (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                              On Time
                            </span>
                          ) : (
                            <span className="text-[var(--text-muted)] text-[11px]">-</span>
                          )}
                        </td>

                        {/* Jam Pulang */}
                        <td className="py-3 px-4 text-center font-mono">
                          {r.jam_keluar ? (
                            <span className="text-slate-900 dark:text-white font-semibold">{r.jam_keluar}</span>
                          ) : (
                            <span className="text-[var(--text-muted)] text-[11px]">-</span>
                          )}
                        </td>

                        {/* Jam Pulang Kantor */}
                        <td className="py-3 px-4 text-center font-mono text-[11px] text-[var(--text-muted)]">
                          {r.jam_pulang_kantor || "-"}
                        </td>

                        {/* Status Kehadiran (Badge) */}
                        <td className="py-3 px-4 text-center">
                          {isBelumPresensi ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30">
                              ❌ Belum Presensi
                            </span>
                          ) : r.status === "izin" ? (
                            <span
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30"
                              title={r.keterangan || "Izin"}
                            >
                              📝 {r.keterangan || "Izin"}
                            </span>
                          ) : isLate ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                              ⏰ Terlambat
                            </span>
                          ) : isEarly ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-orange-500/15 text-orange-700 dark:text-orange-400 border border-orange-500/30">
                              🏃 Pulang Awal
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                              ✅ Hadir
                            </span>
                          )}
                        </td>

                        {/* Foto Masuk / Pulang Preview */}
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-1">
                            {r.foto_masuk ? (
                              <button
                                onClick={() =>
                                  setActivePhoto({
                                    url: getPhotoUrl(r.foto_masuk),
                                    title: `Foto Masuk - ${r.nama}`,
                                  })
                                }
                                className="p-1 rounded-lg border border-[var(--border)] hover:border-cyan-500 text-[var(--text-muted)] hover:text-cyan-400 transition-colors"
                                title="Lihat Foto Masuk"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                            ) : null}

                            {r.foto_keluar ? (
                              <button
                                onClick={() =>
                                  setActivePhoto({
                                    url: getPhotoUrl(r.foto_keluar),
                                    title: `Foto Pulang - ${r.nama}`,
                                  })
                                }
                                className="p-1 rounded-lg border border-[var(--border)] hover:border-cyan-500 text-[var(--text-muted)] hover:text-cyan-400 transition-colors"
                                title="Lihat Foto Pulang"
                              >
                                <Eye className="w-3.5 h-3.5 text-blue-400" />
                              </button>
                            ) : null}

                            {!r.foto_masuk && !r.foto_keluar && (
                              <span className="text-[var(--text-muted)] text-[10px]">-</span>
                            )}
                          </div>
                        </td>

                        {/* Aksi */}
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {isBelumPresensi ? (
                              <button
                                onClick={() => handleOpenCatatForPegawai(r.id_pegawai)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-400 border border-cyan-500/30 text-[11px] font-medium transition-colors"
                                title="Catat Hadir Manual"
                              >
                                <Plus className="w-3 h-3" />
                                <span>Catat</span>
                              </button>
                            ) : (
                              <>
                                <button
                                  onClick={() => handleOpenEdit(r)}
                                  className="p-1.5 rounded-lg text-cyan-400 hover:bg-cyan-500/10 border border-transparent hover:border-cyan-500/30 transition-colors"
                                  title="Edit Presensi"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDelete(r.id)}
                                  className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/30 transition-colors"
                                  title="Hapus Presensi"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Foto Masuk/Pulang */}
      {activePhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl max-w-lg w-full p-6 shadow-2xl relative">
            <div className="flex items-center justify-between pb-4 border-b border-[var(--border)] mb-4">
              <h3 className="font-semibold text-sm text-[var(--text-primary)]">{activePhoto.title}</h3>
              <button onClick={() => setActivePhoto(null)} className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-white hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="aspect-[4/3] rounded-xl overflow-hidden bg-slate-900 flex items-center justify-center border border-[var(--border)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activePhoto.url}
                alt={activePhoto.title}
                className="w-full h-full object-contain"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = withBasePath("/foto/LogoBW.png");
                }}
              />
            </div>
            <div className="mt-4 flex justify-end">
              <button
                onClick={() => setActivePhoto(null)}
                className="px-4 py-2 bg-[var(--bg-card)] hover:bg-[var(--border)] text-[var(--text-primary)] rounded-xl text-xs font-semibold"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Edit Presensi */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
              <div>
                <h3 className="font-bold text-sm text-[var(--text-primary)]">Edit Data Presensi</h3>
                <p className="text-xs text-[var(--text-muted)]">{editingItem.nama}</p>
              </div>
              <button onClick={() => setEditingItem(null)} className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[var(--text-secondary)] mb-1">Jam Masuk (HH:mm)</label>
                <input
                  type="time"
                  step="1"
                  value={editJamMasuk}
                  onChange={(e) => setEditJamMasuk(e.target.value)}
                  className="w-full px-3 py-2 bg-[var(--bg-card)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] focus:ring-2 focus:ring-cyan-500 focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-[var(--text-secondary)] mb-1">Jam Pulang (HH:mm)</label>
                <input
                  type="time"
                  step="1"
                  value={editJamKeluar}
                  onChange={(e) => setEditJamKeluar(e.target.value)}
                  className="w-full px-3 py-2 bg-[var(--bg-card)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] focus:ring-2 focus:ring-cyan-500 focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-[var(--text-secondary)] mb-1">Keterangan / Izin</label>
                <input
                  type="text"
                  value={editKeterangan}
                  onChange={(e) => setEditKeterangan(e.target.value)}
                  placeholder="Contoh: Hadir Kantor, Izin Dinas, dsb."
                  className="w-full px-3 py-2 bg-[var(--bg-card)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="px-4 py-2 bg-[var(--bg-card)] hover:bg-[var(--border)] text-[var(--text-primary)] rounded-xl text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleSaveEdit}
                className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-50"
              >
                {isSubmitting ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Presensi Manual */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
              <div>
                <h3 className="font-bold text-sm text-[var(--text-primary)]">Catat Presensi Manual</h3>
                <p className="text-xs text-[var(--text-muted)]">Input manual untuk pegawai yang belum terdata</p>
              </div>
              <button onClick={() => setIsAddModalOpen(false)} className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateManual} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[var(--text-secondary)] mb-1">Pilih Pegawai *</label>
                <select
                  value={addPegawaiId}
                  onChange={(e) => setAddPegawaiId(Number(e.target.value))}
                  required
                  className="w-full px-3 py-2 bg-[var(--bg-card)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                >
                  <option value="">-- Pilih Pegawai --</option>
                  {allPegawai.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama} ({p.nik} - {p.bagian})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[var(--text-secondary)] mb-1">Tanggal *</label>
                <input
                  type="date"
                  value={addTanggal}
                  onChange={(e) => setAddTanggal(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-[var(--bg-card)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--text-secondary)] mb-1">Jam Masuk</label>
                  <input
                    type="time"
                    value={addJamMasuk}
                    onChange={(e) => setAddJamMasuk(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--bg-card)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] focus:ring-2 focus:ring-cyan-500 focus:outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--text-secondary)] mb-1">Jam Pulang</label>
                  <input
                    type="time"
                    value={addJamKeluar}
                    onChange={(e) => setAddJamKeluar(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--bg-card)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] focus:ring-2 focus:ring-cyan-500 focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[var(--text-secondary)] mb-1">Keterangan</label>
                <input
                  type="text"
                  value={addKeterangan}
                  onChange={(e) => setAddKeterangan(e.target.value)}
                  placeholder="Contoh: Hadir Manual, Dinas Luar, dll."
                  className="w-full px-3 py-2 bg-[var(--bg-card)] border border-[var(--border)] rounded-xl text-[var(--text-primary)] focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 bg-[var(--bg-card)] hover:bg-[var(--border)] text-[var(--text-primary)] rounded-xl text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  {isSubmitting ? "Menyimpan..." : "Tambah Presensi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

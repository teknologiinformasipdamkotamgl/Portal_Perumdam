"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { withBasePath } from "@/lib/urls";
import { 
  Check, 
  X, 
  FileSpreadsheet, 
  Plus, 
  Search, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  AlertCircle,
  Users,
  Calendar,
  Loader2
} from "lucide-react";
import MonthPicker from "@/components/MonthPicker";
import { updateStatusIzin, createIzinCutiMassal, IzinRecord } from "@/app/actions/izin";

interface IzinClientProps {
  izinList: IzinRecord[];
  allPegawai: { id: number; nama: string; nik: string | null; bagian: string | null }[];
  bagianList: { id: number; bagian: string }[];
  selectedMonth: string;
  selectedBagian: string;
}

export default function IzinClient({
  izinList,
  allPegawai,
  bagianList,
  selectedMonth,
  selectedBagian,
}: IzinClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"pending" | "history">("pending");
  const [search, setSearch] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadingRowId, setLoadingRowId] = useState<number | null>(null);
  const [alertMsg, setAlertMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Modal Massal state
  const [isModalMassalOpen, setIsModalMassalOpen] = useState(false);
  const [selectedPegawaiIds, setSelectedPegawaiIds] = useState<number[]>([]);
  const [tanggalDari, setTanggalDari] = useState(new Date().toISOString().split("T")[0]);
  const [tanggalSampai, setTanggalSampai] = useState(new Date().toISOString().split("T")[0]);
  const [jenisIzin, setJenisIzin] = useState("Cuti Bersama");
  const [keteranganMassal, setKeteranganMassal] = useState("");

  const handleMonthSelect = (val: string) => {
    router.push(`?month=${val}&bagian=${encodeURIComponent(selectedBagian)}`);
  };

  const handleBagianChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    router.push(`?month=${selectedMonth}&bagian=${encodeURIComponent(e.target.value)}`);
  };

  const handleAction = async (item: IzinRecord, action: "terima" | "tolak") => {
    if (!confirm(`Apakah Anda yakin ingin ${action === "terima" ? "menyetujui" : "menolak"} izin ini?`)) {
      return;
    }
    setLoadingRowId(item.id);
    setAlertMsg(null);
    try {
      const res = await updateStatusIzin(item.id_pegawai, item.tanggal_absen, action);
      if (res.success) {
        setAlertMsg({ type: "success", text: res.message });
        router.refresh();
      } else {
        setAlertMsg({ type: "error", text: res.message });
      }
    } catch {
      setAlertMsg({ type: "error", text: "Terjadi kesalahan saat memproses izin." });
    } finally {
      setLoadingRowId(null);
    }
  };

  const handleSelectAllPegawai = (checked: boolean) => {
    if (checked) {
      setSelectedPegawaiIds(allPegawai.map((p) => p.id));
    } else {
      setSelectedPegawaiIds([]);
    }
  };

  const toggleSelectPegawai = (id: number) => {
    setSelectedPegawaiIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const handleSubmitMassal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedPegawaiIds.length === 0) {
      alert("Pilih minimal 1 pegawai!");
      return;
    }
    setIsSubmitting(true);
    setAlertMsg(null);
    try {
      const res = await createIzinCutiMassal({
        pegawaiIds: selectedPegawaiIds,
        tanggal_dari: tanggalDari,
        tanggal_sampai: tanggalSampai,
        keterangan: jenisIzin,
        info: keteranganMassal || undefined,
      });
      if (res.success) {
        setAlertMsg({ type: "success", text: res.message });
        setIsModalMassalOpen(false);
        setSelectedPegawaiIds([]);
        router.refresh();
      } else {
        setAlertMsg({ type: "error", text: res.message });
      }
    } catch {
      setAlertMsg({ type: "error", text: "Terjadi kesalahan saat menyimpan izin massal." });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filter list
  const filteredList = izinList.filter((item) => {
    const q = search.toLowerCase();
    const matchesSearch = item.nama.toLowerCase().includes(q) || item.nik.toLowerCase().includes(q);
    if (!matchesSearch) return false;

    if (activeTab === "pending") {
      return item.status === "pending";
    } else {
      return item.status === "approved" || item.status === "rejected";
    }
  });

  const pendingCount = izinList.filter((i) => i.status === "pending").length;
  const historyCount = izinList.filter((i) => i.status !== "pending").length;

  const exportUrl = withBasePath(`/api/admin/export-excel?type=izin&month=${selectedMonth}${selectedBagian ? `&bagian=${encodeURIComponent(selectedBagian)}` : ""}`);

  return (
    <div className="space-y-6">
      {/* Alert */}
      {alertMsg && (
        <div
          className={`p-4 rounded-xl flex items-center justify-between gap-3 ${
            alertMsg.type === "success"
              ? "bg-green-500/10 text-green-400 border border-green-500/30"
              : "bg-red-500/10 text-red-400 border border-red-500/30"
          }`}
        >
          <div className="flex items-center gap-2">
            {alertMsg.type === "success" ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
            <span className="text-sm font-medium">{alertMsg.text}</span>
          </div>
          <button onClick={() => setAlertMsg(null)} className="text-xs hover:underline">
            Tutup
          </button>
        </div>
      )}

      {/* Top Filter Bar */}
      <div className="bg-[var(--bg-surface)] p-5 rounded-2xl shadow-sm border border-[var(--border)] flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <MonthPicker
            value={selectedMonth}
            onChange={handleMonthSelect}
            label="Pilih Bulan:"
          />

          <div className="flex items-center gap-2">
            <label className="text-sm font-semibold text-[var(--text-secondary)]">Bagian:</label>
            <select
              value={selectedBagian}
              onChange={handleBagianChange}
              className="px-3.5 py-2 border border-[var(--border)] rounded-lg bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:ring-2 focus:ring-cyan-500 min-w-[180px]"
            >
              <option value="">Semua Bagian</option>
              {bagianList.map((b) => (
                <option key={b.id} value={b.bagian}>
                  {b.bagian}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <a
            href={exportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm font-medium transition-colors shadow-sm"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Export Excel Izin</span>
          </a>
          <button
            onClick={() => setIsModalMassalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-sm font-medium transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>+ Input Cuti/Izin Massal</span>
          </button>
        </div>
      </div>

      {/* Tab Navigation & Search */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2 border-b border-[var(--border)] w-full sm:w-auto">
          <button
            onClick={() => setActiveTab("pending")}
            className={`pb-3 px-4 text-sm font-semibold flex items-center gap-2 border-b-2 transition-all ${
              activeTab === "pending"
                ? "border-cyan-500 text-cyan-400"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>Menunggu Persetujuan</span>
            {pendingCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-xs bg-amber-500/20 text-amber-300 border border-amber-500/30">
                {pendingCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab("history")}
            className={`pb-3 px-4 text-sm font-semibold flex items-center gap-2 border-b-2 transition-all ${
              activeTab === "history"
                ? "border-cyan-500 text-cyan-400"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Riwayat Izin & Cuti</span>
            <span className="px-2 py-0.5 rounded-full text-xs bg-white/10 text-[var(--text-secondary)]">
              {historyCount}
            </span>
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari pegawai..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-[var(--border)] rounded-lg bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm focus:ring-2 focus:ring-cyan-500"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-[var(--bg-surface)] rounded-xl shadow-sm border border-[var(--border)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[var(--bg-card)] border-b border-[var(--border)] font-semibold text-[var(--text-secondary)]">
                <th className="px-5 py-3.5">Pegawai</th>
                <th className="px-4 py-3.5">Bagian</th>
                <th className="px-4 py-3.5">Tanggal</th>
                <th className="px-4 py-3.5">Jenis Izin</th>
                <th className="px-4 py-3.5">Keterangan / Info</th>
                <th className="px-4 py-3.5 text-center">Status</th>
                <th className="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-[var(--text-muted)]">
                    {activeTab === "pending"
                      ? "Tidak ada permohonan izin yang menunggu persetujuan."
                      : "Belum ada riwayat izin pada filter ini."}
                  </td>
                </tr>
              ) : (
                filteredList.map((item) => (
                  <tr key={`${item.id_pegawai}-${item.tanggal_absen}`} className="hover:bg-[var(--bg-card)]/40 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-[var(--text-primary)]">{item.nama}</div>
                      <div className="text-xs text-[var(--text-muted)]">NIK: {item.nik}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-cyan-900/40 text-cyan-300 border border-cyan-800/40">
                        {item.bagian}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-medium text-[var(--text-primary)]">
                      {item.tanggal_absen}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-[var(--text-primary)]">
                      {item.keterangan || "Izin"}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[var(--text-muted)] max-w-xs truncate">
                      {item.info || "-"}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      {item.status === "pending" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-300 border border-amber-500/30">
                          <Clock className="w-3 h-3" />
                          Menunggu
                        </span>
                      ) : item.status === "approved" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
                          <CheckCircle2 className="w-3 h-3" />
                          Disetujui
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-300 border border-rose-500/30">
                          <XCircle className="w-3 h-3" />
                          Ditolak
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {item.status === "pending" ? (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleAction(item, "terima")}
                            disabled={loadingRowId === item.id}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors disabled:opacity-50"
                          >
                            {loadingRowId === item.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                            <span>Setujui</span>
                          </button>
                          <button
                            onClick={() => handleAction(item, "tolak")}
                            disabled={loadingRowId === item.id}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition-colors disabled:opacity-50"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Tolak</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-[var(--text-muted)]">Selesai</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Input Massal */}
      {isModalMassalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between p-4 border-b border-[var(--border)]">
              <h3 className="font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <Users className="w-5 h-5 text-cyan-400" />
                Input Izin / Cuti Massal
              </h3>
              <button onClick={() => setIsModalMassalOpen(false)} className="text-[var(--text-muted)] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitMassal} className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-[var(--text-secondary)]">Tanggal Mulai *</label>
                  <input
                    type="date"
                    required
                    value={tanggalDari}
                    onChange={(e) => setTanggalDari(e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--bg-card)] text-[var(--text-primary)] text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[var(--text-secondary)]">Tanggal Selesai *</label>
                  <input
                    type="date"
                    required
                    value={tanggalSampai}
                    onChange={(e) => setTanggalSampai(e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--bg-card)] text-[var(--text-primary)] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-[var(--text-secondary)]">Jenis Izin *</label>
                  <select
                    value={jenisIzin}
                    onChange={(e) => setJenisIzin(e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--bg-card)] text-[var(--text-primary)] text-sm"
                  >
                    <option value="Cuti Bersama">Cuti Bersama</option>
                    <option value="Cuti Tahunan">Cuti Tahunan</option>
                    <option value="Dinas Luar">Dinas Luar</option>
                    <option value="Sakit">Sakit</option>
                    <option value="Izin Pribadi">Izin Pribadi</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-[var(--text-secondary)]">Keterangan Tambahan</label>
                  <input
                    type="text"
                    value={keteranganMassal}
                    onChange={(e) => setKeteranganMassal(e.target.value)}
                    placeholder="Contoh: Libur Hari Raya, Pelatihan"
                    className="w-full mt-1 px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--bg-card)] text-[var(--text-primary)] text-sm"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-[var(--text-secondary)]">
                    Pilih Pegawai ({selectedPegawaiIds.length} dipilih):
                  </label>
                  <button
                    type="button"
                    onClick={() => handleSelectAllPegawai(selectedPegawaiIds.length !== allPegawai.length)}
                    className="text-xs text-cyan-400 hover:underline"
                  >
                    {selectedPegawaiIds.length === allPegawai.length ? "Batal Pilih Semua" : "Pilih Semua Pegawai"}
                  </button>
                </div>

                <div className="border border-[var(--border)] rounded-xl max-h-56 overflow-y-auto p-2 divide-y divide-[var(--border)] bg-[var(--bg-card)]">
                  {allPegawai.map((p) => {
                    const isChecked = selectedPegawaiIds.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className="flex items-center gap-3 p-2 hover:bg-white/5 rounded-lg cursor-pointer text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectPegawai(p.id)}
                          className="rounded text-cyan-600 focus:ring-cyan-500"
                        />
                        <span className="font-medium text-[var(--text-primary)]">{p.nama}</span>
                        <span className="text-[var(--text-muted)]">({p.bagian || "Tanpa Bagian"})</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => setIsModalMassalOpen(false)}
                  className="px-4 py-2 rounded-lg text-sm text-[var(--text-secondary)] hover:bg-[var(--bg-card)]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || selectedPegawaiIds.length === 0}
                  className="flex items-center gap-2 px-5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  <span>Simpan Izin Massal</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}


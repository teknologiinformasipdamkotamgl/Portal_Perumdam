"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { withBasePath } from "@/lib/urls";
import { 
  FileSpreadsheet, 
  Search, 
  Users, 
  Clock, 
  AlertTriangle, 
  CalendarCheck,
  Eye, 
  X,
  TrendingUp,
  CheckCircle,
  AlertCircle
} from "lucide-react";
import MonthPicker from "@/components/MonthPicker";

interface PegawaiBulanan {
  id: number;
  nama: string;
  nik: string;
  bagian: string;
  totalHadir: number;
  totalTerlambatMenit: number;
  countTerlambat: number;
  totalKerjaMenit: number;
  detail: {
    id: number;
    tanggal: string;
    jam_masuk: string | null;
    jam_masuk_kantor: string | null;
    jam_keluar: string | null;
    keterangan: string | null;
    shift: string | null;
  }[];
}

interface PresensiBulananClientProps {
  data: PegawaiBulanan[];
  bagianList: { id: number; bagian: string }[];
  selectedMonth: string;
  selectedBagian: string;
}

export default function PresensiBulananClient({
  data,
  bagianList,
  selectedMonth,
  selectedBagian,
}: PresensiBulananClientProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [activeDetail, setActiveDetail] = useState<PegawaiBulanan | null>(null);

  const handleMonthSelect = (val: string) => {
    router.push(`?month=${val}&bagian=${encodeURIComponent(selectedBagian)}`);
  };

  const handleBagianChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    router.push(`?month=${selectedMonth}&bagian=${encodeURIComponent(val)}`);
  };

  // Filter by search text
  const filteredData = data.filter((item) => {
    const q = search.toLowerCase();
    return item.nama.toLowerCase().includes(q) || item.nik.toLowerCase().includes(q);
  });

  // Calculate totals
  const totalPegawai = filteredData.length;
  const totalKehadiranAkumulatif = filteredData.reduce((acc, curr) => acc + curr.totalHadir, 0);
  const totalJamKerjaMenit = filteredData.reduce((acc, curr) => acc + curr.totalKerjaMenit, 0);
  const totalJamKerjaHours = Math.floor(totalJamKerjaMenit / 60);
  const totalKasusTerlambat = filteredData.reduce((acc, curr) => acc + curr.countTerlambat, 0);

  const formatHoursMinutes = (totalMinutes: number) => {
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    if (h === 0) return `${m} mnt`;
    return `${h}j ${m}m`;
  };

  const exportUrl = withBasePath(`/api/admin/export-excel?type=bulanan&month=${selectedMonth}${selectedBagian ? `&bagian=${encodeURIComponent(selectedBagian)}` : ""}`);

  return (
    <div className="space-y-6">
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
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari nama atau NIK..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-4 py-2 border border-[var(--border)] rounded-lg bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:ring-2 focus:ring-cyan-500 w-60"
            />
          </div>
          <a
            href={exportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm font-medium transition-colors shadow-sm"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Export Rekap Excel</span>
          </a>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[var(--bg-surface)] p-4 rounded-xl border border-[var(--border)] shadow-sm flex items-center gap-4">
          <div className="p-3 rounded-lg bg-cyan-500/10 text-cyan-400">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs text-[var(--text-muted)] uppercase tracking-wide">Pegawai Terpantau</div>
            <div className="text-xl font-bold text-[var(--text-primary)] mt-0.5">{totalPegawai} Orang</div>
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] p-4 rounded-xl border border-[var(--border)] shadow-sm flex items-center gap-4">
          <div className="p-3 rounded-lg bg-emerald-500/10 text-emerald-400">
            <CalendarCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs text-[var(--text-muted)] uppercase tracking-wide">Total Kehadiran</div>
            <div className="text-xl font-bold text-[var(--text-primary)] mt-0.5">{totalKehadiranAkumulatif} Hari</div>
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] p-4 rounded-xl border border-[var(--border)] shadow-sm flex items-center gap-4">
          <div className="p-3 rounded-lg bg-blue-500/10 text-blue-400">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs text-[var(--text-muted)] uppercase tracking-wide">Total Jam Kerja</div>
            <div className="text-xl font-bold text-[var(--text-primary)] mt-0.5">{totalJamKerjaHours.toLocaleString()} Jam</div>
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] p-4 rounded-xl border border-[var(--border)] shadow-sm flex items-center gap-4">
          <div className="p-3 rounded-lg bg-rose-500/10 text-rose-400">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs text-[var(--text-muted)] uppercase tracking-wide">Kasus Keterlambatan</div>
            <div className="text-xl font-bold text-[var(--text-primary)] mt-0.5">{totalKasusTerlambat} Kali</div>
          </div>
        </div>
      </div>

      {/* Main Aggregated Table */}
      <div className="bg-[var(--bg-surface)] rounded-xl shadow-sm border border-[var(--border)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[var(--bg-card)] border-b border-[var(--border)] font-semibold text-[var(--text-secondary)]">
                <th className="px-5 py-3.5">Pegawai</th>
                <th className="px-4 py-3.5">Bagian</th>
                <th className="px-4 py-3.5 text-center">Hari Hadir</th>
                <th className="px-4 py-3.5 text-center">Total Jam Kerja</th>
                <th className="px-4 py-3.5 text-center">Keterlambatan</th>
                <th className="px-5 py-3.5 text-right">Rincian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {filteredData.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-[var(--text-muted)]">
                    Tidak ada data pegawai yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredData.map((item) => (
                  <tr key={item.id} className="hover:bg-[var(--bg-card)]/40 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-[var(--text-primary)]">{item.nama}</div>
                      <div className="text-xs text-[var(--text-muted)]">NIK: {item.nik}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-cyan-900/40 text-cyan-300 border border-cyan-800/40">
                        {item.bagian}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-center font-semibold text-[var(--text-primary)]">
                      {item.totalHadir} Hari
                    </td>
                    <td className="px-4 py-3.5 text-center text-[var(--text-primary)]">
                      {formatHoursMinutes(item.totalKerjaMenit)}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      {item.countTerlambat > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/30">
                          {item.countTerlambat}x ({item.totalTerlambatMenit} mnt)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                          Disiplin
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        onClick={() => setActiveDetail(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Lihat Log</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Modal */}
      {activeDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between p-4 border-b border-[var(--border)]">
              <div>
                <h3 className="font-semibold text-[var(--text-primary)]">Rincian Presensi: {activeDetail.nama}</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  NIK: {activeDetail.nik} | Bagian: {activeDetail.bagian} | Periode: {selectedMonth}
                </p>
              </div>
              <button onClick={() => setActiveDetail(null)} className="p-1 rounded-lg text-[var(--text-muted)] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--bg-card)] border-b border-[var(--border)] font-semibold text-[var(--text-secondary)]">
                    <th className="px-3 py-2">Tanggal</th>
                    <th className="px-3 py-2">Jam Masuk</th>
                    <th className="px-3 py-2">Jam Keluar</th>
                    <th className="px-3 py-2">Keterangan</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {activeDetail.detail.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-[var(--text-muted)]">
                        Tidak ada log presensi tercatat di bulan ini.
                      </td>
                    </tr>
                  ) : (
                    activeDetail.detail.map((d) => {
                      let lateInfo = null;
                      if (d.jam_masuk) {
                        const [h, m] = d.jam_masuk.split(":").map(Number);
                        const mins = h * 60 + m;
                        let kMins = 7 * 60 + 30;
                        if (d.jam_masuk_kantor) {
                          const [kh, km] = d.jam_masuk_kantor.split(":").map(Number);
                          kMins = kh * 60 + km;
                        }
                        const diff = mins - kMins;
                        if (diff > 0) {
                          lateInfo = `Terlambat ${diff} mnt`;
                        } else {
                          lateInfo = "Tepat Waktu";
                        }
                      }
                      return (
                        <tr key={d.id} className="hover:bg-[var(--bg-card)]/40">
                          <td className="px-3 py-2 font-medium text-[var(--text-primary)]">{d.tanggal}</td>
                          <td className="px-3 py-2 text-[var(--text-primary)]">{d.jam_masuk || "-"}</td>
                          <td className="px-3 py-2 text-[var(--text-primary)]">{d.jam_keluar || "-"}</td>
                          <td className="px-3 py-2 text-[var(--text-muted)]">{d.keterangan || "-"}</td>
                          <td className="px-3 py-2">
                            {lateInfo ? (
                              lateInfo.startsWith("Terlambat") ? (
                                <span className="text-rose-400 font-semibold">{lateInfo}</span>
                              ) : (
                                <span className="text-emerald-400">{lateInfo}</span>
                              )
                            ) : (
                              "-"
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="p-4 border-t border-[var(--border)] bg-[var(--bg-card)] flex justify-end">
              <button
                onClick={() => setActiveDetail(null)}
                className="px-4 py-2 bg-[var(--bg-surface)] hover:bg-[var(--bg-card)] border border-[var(--border)] rounded-lg text-xs font-medium text-[var(--text-primary)]"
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


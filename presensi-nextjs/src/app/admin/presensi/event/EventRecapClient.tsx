"use client";

import { useState, useMemo } from "react";
import { Sparkles, Calendar, Search, Download, RefreshCw, Users, Clock, Image as ImageIcon, FileSpreadsheet } from "lucide-react";
import { getAdminEventRecap, EventRecapRow } from "@/app/actions/event";
import { downloadStyledExcel } from "@/lib/exportExcelClient";
import { withBasePath } from "@/lib/urls";

export default function EventRecapClient({
  initialDate,
  initialData,
}: {
  initialDate: string;
  initialData: EventRecapRow[];
}) {
  const [date, setDate] = useState(initialDate);
  const [rows, setRows] = useState<EventRecapRow[]>(initialData);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  const loadByDate = async (targetDate: string) => {
    setDate(targetDate);
    setLoading(true);
    const res = await getAdminEventRecap(targetDate);
    if (res.success) {
      setRows(res.data);
    }
    setLoading(false);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.nama.toLowerCase().includes(q) ||
        r.nik.toLowerCase().includes(q) ||
        r.bagian.toLowerCase().includes(q)
    );
  }, [rows, search]);

  const handleExportCSV = () => {
    const headers = ["No", "NIK", "Nama", "Bagian", "Jabatan", "Tanggal", "Jam Hadir"];
    const lines = [
      headers.join(","),
      ...filtered.map((r, i) =>
        [
          i + 1,
          `"${r.nik}"`,
          `"${r.nama.replace(/"/g, '""')}"`,
          `"${r.bagian.replace(/"/g, '""')}"`,
          `"${r.jabatan.replace(/"/g, '""')}"`,
          r.tanggal,
          r.jam,
        ].join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rekap-event-${date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportExcel = async () => {
    await downloadStyledExcel({
      title: `Rekap Presensi Event (${date})`,
      filename: `rekap-event-${date}.xlsx`,
      headers: ["No", "NIK", "Nama", "Bagian", "Jabatan", "Tanggal", "Jam Hadir"],
      rows: filtered.map((r, i) => [i + 1, r.nik, r.nama, r.bagian, r.jabatan, r.tanggal, r.jam]),
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[var(--text-primary)]">Rekap Presensi Event</h1>
            <p className="text-xs text-[var(--text-muted)]">
              Daftar kehadiran pegawai pada kegiatan/upacara/event khusus
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadByDate(date)}
            disabled={loading}
            className="px-3 py-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={filtered.length === 0}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={filtered.length === 0}
            className="px-3 py-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] disabled:opacity-50 text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-bold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
        </div>
      </div>

      {/* Filter & Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-4 flex items-center gap-3">
          <Calendar className="w-5 h-5 text-cyan-400 shrink-0" />
          <div className="flex-1">
            <label className="text-[11px] font-semibold text-[var(--text-muted)] block mb-1">
              Tanggal Event
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => loadByDate(e.target.value)}
              className="w-full bg-[var(--bg-main)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-4 flex items-center gap-3">
          <Search className="w-5 h-5 text-slate-400 shrink-0" />
          <div className="flex-1">
            <label className="text-[11px] font-semibold text-[var(--text-muted)] block mb-1">
              Cari Pegawai
            </label>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nama, NIK, atau Bagian..."
              className="w-full bg-[var(--bg-main)] border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-4 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-[var(--text-muted)] block">Total Hadir Event</span>
            <span className="text-2xl font-black text-amber-400 font-mono">{filtered.length}</span>
          </div>
          <div className="p-3 rounded-xl bg-amber-500/15 text-amber-400">
            <Users className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--bg-main)]/60 border-b border-[var(--border-color)] text-[var(--text-muted)] uppercase">
              <tr>
                <th className="py-3 px-4">No</th>
                <th className="py-3 px-4">Pegawai</th>
                <th className="py-3 px-4">Bagian &amp; Jabatan</th>
                <th className="py-3 px-4">Jam Hadir</th>
                <th className="py-3 px-4 text-center">Foto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[var(--text-muted)]">
                    Belum ada data kehadiran event pada tanggal {date}.
                  </td>
                </tr>
              ) : (
                filtered.map((r, idx) => (
                  <tr key={r.id} className="hover:bg-[var(--bg-main)]/40 transition-colors">
                    <td className="py-3 px-4 font-mono text-[var(--text-muted)]">{idx + 1}</td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-[var(--text-primary)]">{r.nama}</div>
                      <div className="text-[11px] text-cyan-400 font-mono">NIK: {r.nik}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[var(--text-secondary)]">{r.bagian}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">{r.jabatan}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 font-mono font-bold text-emerald-400">
                        <Clock className="w-3.5 h-3.5" />
                        {r.jam} WIB
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      {r.foto ? (
                        <a
                          href={withBasePath(`/uploads/event/${encodeURIComponent(r.foto)}`)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-500/15 text-blue-400 border border-blue-500/30 font-semibold hover:bg-blue-500/25"
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          Lihat
                        </a>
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
      </div>
    </div>
  );
}

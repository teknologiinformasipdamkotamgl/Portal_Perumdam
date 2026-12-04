"use client";

import { useState, useMemo } from "react";
import { updateJadwalSatpam } from "@/app/actions/jadwalSatpam";
import { Save, Loader2, AlertCircle, CheckCircle2, Info, Shield } from "lucide-react";
import { useRouter } from "next/navigation";
import MonthPicker from "@/components/MonthPicker";

interface JadwalSatpamClientProps {
  pegawais: any[];
  jadwals: any[];
  selectedMonth: string;
  year: number;
  month: number;
}

export default function JadwalSatpamClient({
  pegawais,
  jadwals,
  selectedMonth,
  year,
  month,
}: JadwalSatpamClientProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

  const daysInMonth = new Date(year, month, 0).getDate();
  const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  const initialGrid = useMemo(() => {
    const grid: Record<number, Record<number, string>> = {};
    pegawais.forEach((p) => {
      grid[p.id] = {};
      daysArray.forEach((d) => {
        grid[p.id][d] = "";
      });
    });

    jadwals.forEach((j) => {
      const d = new Date(j.tanggal).getUTCDate();
      if (grid[j.id_pegawai]) {
        grid[j.id_pegawai][d] = j.shift;
      }
    });
    return grid;
  }, [pegawais, jadwals, daysArray]);

  const [gridData, setGridData] = useState(initialGrid);

  const handleMonthSelect = (newMonth: string) => {
    router.push(`/admin/jam-kerja/jadwal-satpam?month=${newMonth}`);
  };

  const handleInputChange = (pegawaiId: number, day: number, value: string) => {
    const val = value.toUpperCase();
    setGridData((prev) => ({
      ...prev,
      [pegawaiId]: {
        ...prev[pegawaiId],
        [day]: val,
      },
    }));
  };

  const handleSubmit = async () => {
    setLoading(true);
    setMessage(null);

    const payload = [];
    for (const [pegawaiIdStr, daysObj] of Object.entries(gridData)) {
      const id_pegawai = parseInt(pegawaiIdStr);
      for (const [dayStr, shift] of Object.entries(daysObj)) {
        const day = parseInt(dayStr);
        const tanggal = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}T00:00:00Z`;
        payload.push({
          id_pegawai,
          tanggal,
          shift,
        });
      }
    }

    try {
      const result = await updateJadwalSatpam(payload);
      if (result.success) {
        setMessage({ type: "success", text: result.message });
      } else {
        setMessage({ type: "error", text: result.message });
      }
    } catch {
      setMessage({ type: "error", text: "Terjadi kesalahan sistem saat menyimpan." });
    } finally {
      setLoading(false);
      window.scrollTo(0, 0);
    }
  };

  const getShiftBadgeStyle = (shift: string) => {
    switch (shift) {
      case "P":
        return "bg-amber-500/20 text-amber-300 border-amber-500/30 font-bold";
      case "S":
        return "bg-blue-500/20 text-blue-300 border-blue-500/30 font-bold";
      case "M":
        return "bg-purple-500/20 text-purple-300 border-purple-500/30 font-bold";
      case "F":
        return "bg-emerald-500/20 text-emerald-300 border-emerald-500/30 font-bold";
      case "L":
        return "bg-rose-500/20 text-rose-300 border-rose-500/30 font-bold";
      default:
        return "bg-transparent text-[var(--text-primary)]";
    }
  };

  return (
    <div className="flex flex-col">
      <div className="p-6 border-b border-[var(--border)] bg-[var(--bg-card)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <MonthPicker
          value={selectedMonth}
          onChange={handleMonthSelect}
          label="Pilih Bulan:"
        />

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-[var(--text-secondary)] mr-1">Kode Shift:</span>
          <span className="px-2 py-1 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">P = Pagi</span>
          <span className="px-2 py-1 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">S = Siang/Sore</span>
          <span className="px-2 py-1 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">M = Malam</span>
          <span className="px-2 py-1 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">F = Full Day</span>
          <span className="px-2 py-1 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">L = Libur</span>
        </div>
      </div>

      {message && (
        <div
          className={`m-6 p-4 rounded-lg flex items-center gap-3 ${
            message.type === "success"
              ? "bg-green-500/10 text-green-400 border border-green-500/30"
              : message.type === "info"
              ? "bg-blue-500/10 text-blue-400 border border-blue-500/30"
              : "bg-red-500/10 text-red-400 border border-red-500/30"
          }`}
        >
          {message.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : message.type === "info" ? (
            <Info className="w-5 h-5 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0" />
          )}
          <p>{message.text}</p>
        </div>
      )}

      <div className="p-6 overflow-x-auto">
        <table className="w-full text-sm text-left border-collapse min-w-[800px]">
          <thead className="bg-[var(--bg-card)] text-[var(--text-secondary)] border-b border-[var(--border)] uppercase text-xs">
            <tr>
              <th className="px-4 py-3 border border-[var(--border)] sticky left-0 bg-[var(--bg-card)] z-10 w-64 min-w-[200px]">
                Nama Personel Satpam
              </th>
              {daysArray.map((day) => (
                <th key={day} className="px-2 py-3 border border-[var(--border)] text-center min-w-[40px]">
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pegawais.map((pegawai) => (
              <tr key={pegawai.id} className="hover:bg-[var(--bg-card)]/50 transition-colors">
                <td className="px-4 py-2 border border-[var(--border)] sticky left-0 bg-[var(--bg-surface)] font-medium text-[var(--text-primary)] z-10 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>{pegawai.nama}</span>
                </td>
                {daysArray.map((day) => {
                  const shift = gridData[pegawai.id]?.[day] || "";
                  return (
                    <td key={day} className="p-1 border border-[var(--border)] text-center">
                      <input
                        type="text"
                        maxLength={1}
                        value={shift}
                        onChange={(e) => handleInputChange(pegawai.id, day, e.target.value)}
                        placeholder="-"
                        className={`w-full text-center p-1.5 uppercase rounded border transition-colors ${getShiftBadgeStyle(
                          shift
                        )}`}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
            {pegawais.length === 0 && (
              <tr>
                <td colSpan={daysInMonth + 1} className="px-6 py-8 text-center text-[var(--text-muted)]">
                  Tidak ada data personel satpam. Silakan pastikan user dengan role satpam atau pegawai bagian satpam telah terdaftar.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="p-6 border-t border-[var(--border)] bg-[var(--bg-card)] flex justify-end sticky bottom-0 z-20">
        <button
          onClick={handleSubmit}
          disabled={loading || pegawais.length === 0}
          className="flex items-center gap-2 px-6 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white font-medium rounded-lg transition-all disabled:opacity-50 shadow-sm"
        >
          {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
          <span>{loading ? "Menyimpan..." : "Simpan Jadwal Satpam"}</span>
        </button>
      </div>
    </div>
  );
}


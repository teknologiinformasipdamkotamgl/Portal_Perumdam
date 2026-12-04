"use client";

import { useState, useMemo } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  X,
  Check,
  AlertTriangle,
  RotateCcw,
} from "lucide-react";
import { getHolidayMap, getHolidaysInMonth, getHolidayByDate } from "@/lib/kalenderIndonesia";

interface KalenderNasionalPickerProps {
  selectedDates: string[];
  onChange: (dates: string[]) => void;
  /** Jika true (mis. Ijin Libur shift/piket), rentang tanggal tidak otomatis melewati Minggu/Libur */
  allowHolidayInRange?: boolean;
  todayStr: string;
}

const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const DAY_HEADERS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const AVAILABLE_YEARS = [2025, 2026, 2027];

function toYmd(year: number, monthIndex0: number, day: number): string {
  return `${year}-${String(monthIndex0 + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function formatShortIndo(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function KalenderNasionalPicker({
  selectedDates,
  onChange,
  allowHolidayInRange = false,
  todayStr,
}: KalenderNasionalPickerProps) {
  const initialDate = selectedDates[0] || todayStr;
  const [initY, initM] = initialDate.split("-").map(Number);

  const [viewYear, setViewYear] = useState<number>(initY || new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState<number>((initM || new Date().getMonth() + 1) - 1);
  const [selectMode, setSelectMode] = useState<"multi" | "rentang">("multi");
  const [rangeStart, setRangeStart] = useState<string | null>(null);

  const holidayMap = useMemo(() => getHolidayMap(), []);
  const monthHolidays = useMemo(
    () => getHolidaysInMonth(viewYear, viewMonth),
    [viewYear, viewMonth]
  );
  const selectedSet = useMemo(() => new Set(selectedDates), [selectedDates]);

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const prevMonthDays = new Date(Date.UTC(viewYear, viewMonth, 0)).getUTCDate();

    const cells: Array<{
      dateStr: string;
      day: number;
      inCurrentMonth: boolean;
      isSunday: boolean;
    }> = [];

    // Hari dari bulan sebelumnya
    const prevMonth = viewMonth === 0 ? 11 : viewMonth - 1;
    const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear;
    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const dateStr = toYmd(prevYear, prevMonth, d);
      const dow = new Date(Date.UTC(prevYear, prevMonth, d)).getUTCDay();
      cells.push({ dateStr, day: d, inCurrentMonth: false, isSunday: dow === 0 });
    }

    // Hari di bulan aktif
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = toYmd(viewYear, viewMonth, d);
      const dow = new Date(Date.UTC(viewYear, viewMonth, d)).getUTCDay();
      cells.push({ dateStr, day: d, inCurrentMonth: true, isSunday: dow === 0 });
    }

    // Penggenap grid 6 minggu (42 sel) agar tata letak selalu stabil
    const nextMonth = viewMonth === 11 ? 0 : viewMonth + 1;
    const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear;
    let nextDay = 1;
    while (cells.length < 42) {
      const dateStr = toYmd(nextYear, nextMonth, nextDay);
      const dow = new Date(Date.UTC(nextYear, nextMonth, nextDay)).getUTCDay();
      cells.push({ dateStr, day: nextDay, inCurrentMonth: false, isSunday: dow === 0 });
      nextDay++;
    }

    return cells;
  }, [viewYear, viewMonth]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleGoToday = () => {
    const [y, m] = todayStr.split("-").map(Number);
    setViewYear(y);
    setViewMonth(m - 1);
    if (selectMode === "multi") {
      if (!selectedSet.has(todayStr)) {
        onChange([...selectedDates, todayStr].sort());
      }
    } else {
      setRangeStart(null);
      onChange([todayStr]);
    }
  };

  const handleDateClick = (dateStr: string) => {
    if (selectMode === "multi") {
      if (selectedSet.has(dateStr)) {
        onChange(selectedDates.filter((d) => d !== dateStr));
      } else {
        onChange([...selectedDates, dateStr].sort());
      }
      return;
    }

    // Mode Blok Rentang Tanggal
    if (!rangeStart) {
      setRangeStart(dateStr);
      onChange([dateStr]);
      return;
    }

    const [startStr, endStr] = rangeStart <= dateStr ? [rangeStart, dateStr] : [dateStr, rangeStart];
    const [sy, sm, sd] = startStr.split("-").map(Number);
    const [ey, em, ed] = endStr.split("-").map(Number);

    const cur = new Date(Date.UTC(sy, sm - 1, sd));
    const end = new Date(Date.UTC(ey, em - 1, ed));
    const collected: string[] = [];

    while (cur <= end) {
      const ymd = cur.toISOString().split("T")[0];
      const isSun = cur.getUTCDay() === 0;
      const holiday = holidayMap.get(ymd);
      const isSingleDay = startStr === endStr;

      if (isSingleDay || allowHolidayInRange || (!isSun && !holiday)) {
        collected.push(ymd);
      }
      cur.setUTCDate(cur.getUTCDate() + 1);
    }

    setRangeStart(null);
    onChange(collected.length > 0 ? collected : [startStr]);
  };

  const removeSingleDate = (dateStr: string) => {
    onChange(selectedDates.filter((d) => d !== dateStr));
  };

  return (
    <div className="space-y-4">
      {/* Mode Pilihan: Klik Multi-Tanggal vs Blok Rentang */}
      <div className="grid grid-cols-2 gap-2 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200 dark:border-slate-700/80">
        <button
          type="button"
          onClick={() => {
            setSelectMode("multi");
            setRangeStart(null);
          }}
          className={`py-2 px-2 rounded-lg text-xs font-bold transition-all ${
            selectMode === "multi"
              ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          Klik Multi-Tanggal (Bebas)
        </button>
        <button
          type="button"
          onClick={() => {
            setSelectMode("rentang");
            setRangeStart(null);
          }}
          className={`py-2 px-2 rounded-lg text-xs font-bold transition-all ${
            selectMode === "rentang"
              ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          Blok Rentang (Awal → Akhir)
        </button>
      </div>

      {selectMode === "rentang" && (
        <div className="text-[11px] font-medium px-3 py-2 rounded-xl bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20">
          {rangeStart
            ? `Tanggal awal: ${formatShortIndo(rangeStart)} — klik tanggal akhir di kalender.`
            : allowHolidayInRange
            ? "Klik tanggal mulai lalu klik tanggal akhir (Ijin Libur dapat mencakup hari Minggu/Libur)."
            : "Klik tanggal mulai lalu klik tanggal akhir (hari Minggu, Libur Nasional & Cuti Bersama otomatis dilewati)."}
        </div>
      )}

      {/* Kalender Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 p-3.5 sm:p-4 space-y-3">
        {/* Toolbar Navigasi Bulan & Tahun */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <select
              value={viewMonth}
              onChange={(e) => setViewMonth(Number(e.target.value))}
              aria-label="Pilih Bulan"
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-bold text-slate-900 dark:text-white outline-none focus:border-cyan-500 cursor-pointer"
            >
              {MONTH_NAMES.map((mName, idx) => (
                <option key={mName} value={idx}>
                  {mName}
                </option>
              ))}
            </select>

            <select
              value={viewYear}
              onChange={(e) => setViewYear(Number(e.target.value))}
              aria-label="Pilih Tahun"
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-bold text-slate-900 dark:text-white outline-none focus:border-cyan-500 cursor-pointer"
            >
              {!AVAILABLE_YEARS.includes(viewYear) && (
                <option value={viewYear}>{viewYear}</option>
              )}
              {AVAILABLE_YEARS.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-cyan-500 transition-colors"
              title="Bulan Sebelumnya"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-cyan-500 transition-colors"
              title="Bulan Berikutnya"
            >
              <ChevronRight size={16} />
            </button>
            <button
              type="button"
              onClick={handleGoToday}
              className="ml-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-cyan-600 dark:text-cyan-400 hover:border-cyan-500 transition-colors"
            >
              Hari Ini
            </button>
          </div>
        </div>

        {/* Header Hari */}
        <div className="grid grid-cols-7 gap-1 text-center pt-1">
          {DAY_HEADERS.map((dName, idx) => (
            <div
              key={dName}
              className={`text-[11px] font-extrabold uppercase tracking-wider py-1 ${
                idx === 0
                  ? "text-rose-500 dark:text-rose-400"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              {dName}
            </div>
          ))}
        </div>

        {/* Grid Tanggal */}
        <div className="grid grid-cols-7 gap-1">
          {calendarCells.map((cell) => {
            const holiday = holidayMap.get(cell.dateStr);
            const isSelected = selectedSet.has(cell.dateStr);
            const isToday = cell.dateStr === todayStr;
            const isRangeAnchor = rangeStart === cell.dateStr;

            let bgClass =
              "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-700/70 hover:border-cyan-500/70";
            let textClass = cell.inCurrentMonth
              ? cell.isSunday
                ? "text-rose-600 dark:text-rose-400"
                : "text-slate-800 dark:text-slate-100"
              : "text-slate-400 dark:text-slate-600 opacity-60";

            if (!isSelected && holiday) {
              if (holiday.type === "libur_nasional") {
                bgClass =
                  "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/70 hover:border-rose-400";
                textClass = cell.inCurrentMonth
                  ? "text-rose-600 dark:text-rose-400 font-extrabold"
                  : "text-rose-400/70 opacity-70";
              } else {
                bgClass =
                  "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60 hover:border-amber-400";
                textClass = cell.inCurrentMonth
                  ? "text-amber-700 dark:text-amber-300 font-extrabold"
                  : "text-amber-500/70 opacity-70";
              }
            }

            if (isSelected) {
              bgClass =
                "bg-gradient-to-br from-cyan-600 to-teal-600 border-cyan-500 shadow-sm shadow-cyan-900/20";
              textClass = "text-white font-extrabold";
            }

            const tooltipText = holiday
              ? `${holiday.type === "libur_nasional" ? "Libur Nasional" : "Cuti Bersama"}: ${holiday.name}`
              : cell.isSunday
              ? "Hari Minggu"
              : cell.dateStr;

            return (
              <button
                key={cell.dateStr}
                type="button"
                onClick={() => handleDateClick(cell.dateStr)}
                title={tooltipText}
                className={`relative h-10 sm:h-11 rounded-xl border text-xs sm:text-sm font-semibold transition-all flex flex-col items-center justify-center ${bgClass} ${textClass} ${
                  isToday && !isSelected ? "ring-2 ring-cyan-500/60 ring-offset-1 dark:ring-offset-slate-900" : ""
                } ${isRangeAnchor ? "ring-2 ring-emerald-500" : ""}`}
              >
                <span>{cell.day}</span>
                {holiday && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                      isSelected
                        ? "bg-white"
                        : holiday.type === "libur_nasional"
                        ? "bg-rose-500"
                        : "bg-amber-500"
                    }`}
                  />
                )}
                {isSelected && !holiday && (
                  <Check size={9} className="absolute top-1 right-1 text-white/90 stroke-[3]" />
                )}
              </button>
            );
          })}
        </div>

        {/* Legenda Warna */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 border-t border-slate-200/80 dark:border-slate-700/70 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-600 inline-block" />
            Dipilih
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
            Libur Nasional / Minggu
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
            Cuti Bersama
          </span>
        </div>
      </div>

      {/* Daftar Hari Libur & Cuti Bersama di Bulan yang Dilihat */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/60 p-3 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <CalendarDays size={13} className="text-rose-500" />
            Libur Nasional & Cuti Bersama ({MONTH_NAMES[viewMonth]} {viewYear})
          </span>
          <span className="text-[10px] font-bold text-slate-400">SKB 3 Menteri</span>
        </div>

        {monthHolidays.length === 0 ? (
          <p className="text-xs text-slate-400 dark:text-slate-500 italic">
            Tidak ada hari libur nasional atau cuti bersama pada bulan {MONTH_NAMES[viewMonth]} {viewYear}.
          </p>
        ) : (
          <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
            {monthHolidays.map((h) => (
              <div
                key={h.date}
                className="flex items-center justify-between gap-2 text-xs py-1 px-2 rounded-lg bg-slate-50 dark:bg-slate-800/70"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`shrink-0 w-2 h-2 rounded-full ${
                      h.type === "libur_nasional" ? "bg-rose-500" : "bg-amber-500"
                    }`}
                  />
                  <span className="font-bold text-slate-700 dark:text-slate-200 shrink-0">
                    {formatShortIndo(h.date)}
                  </span>
                  <span className="text-slate-600 dark:text-slate-300 truncate">{h.name}</span>
                </div>
                <span
                  className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                    h.type === "libur_nasional"
                      ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                      : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  }`}
                >
                  {h.type === "libur_nasional" ? "Libur" : "Cuti Bersama"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Ringkasan Tanggal Terpilih */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
            Tanggal Terpilih ({selectedDates.length} Hari)
          </span>
          {selectedDates.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setRangeStart(null);
                onChange([]);
              }}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline"
            >
              <RotateCcw size={11} />
              Hapus Semua
            </button>
          )}
        </div>

        {selectedDates.length === 0 ? (
          <p className="text-xs text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1.5 py-1">
            <AlertTriangle size={13} />
            Silakan klik minimal 1 tanggal pada kalender di atas.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {selectedDates.map((d) => {
              const hol = getHolidayByDate(d);
              return (
                <span
                  key={d}
                  title={hol ? hol.name : undefined}
                  className={`inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg text-xs font-bold border ${
                    hol
                      ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30"
                      : "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border-cyan-500/30"
                  }`}
                >
                  <span>{formatShortIndo(d)}</span>
                  {hol && (
                    <span className="text-[10px] opacity-80">
                      ({hol.type === "libur_nasional" ? "Libur" : "Cuti Bersama"})
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeSingleDate(d)}
                    className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10"
                    title="Hapus tanggal ini"
                  >
                    <X size={12} />
                  </button>
                </span>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}


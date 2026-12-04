"use client";

import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";

interface MonthPickerProps {
  value: string; // Format: "YYYY-MM" (e.g. "2025-09")
  onChange: (newMonth: string) => void;
  className?: string;
  label?: string;
}

const INDONESIAN_MONTHS = [
  { val: "01", name: "Januari" },
  { val: "02", name: "Februari" },
  { val: "03", name: "Maret" },
  { val: "04", name: "April" },
  { val: "05", name: "Mei" },
  { val: "06", name: "Juni" },
  { val: "07", name: "Juli" },
  { val: "08", name: "Agustus" },
  { val: "09", name: "September" },
  { val: "10", name: "Oktober" },
  { val: "11", name: "November" },
  { val: "12", name: "Desember" },
];

export default function MonthPicker({
  value,
  onChange,
  className = "",
  label = "Pilih Periode:",
}: MonthPickerProps) {
  // Parse current year and month from "YYYY-MM" safely
  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonthStr = String(today.getMonth() + 1).padStart(2, "0");

  const [rawYear, rawMonth] = (value || "").split("-");
  const parsedYearNum = rawYear ? parseInt(rawYear, 10) : NaN;
  const parsedMonthNum = rawMonth ? parseInt(rawMonth, 10) : NaN;

  // Validate year: must be a realistic 4-digit year between 2000 and 2099
  const selectedYear =
    !isNaN(parsedYearNum) && parsedYearNum >= 2000 && parsedYearNum <= 2099
      ? parsedYearNum
      : currentYear;

  // Validate month: must be 1 to 12
  const selectedMonth =
    !isNaN(parsedMonthNum) && parsedMonthNum >= 1 && parsedMonthNum <= 12
      ? String(parsedMonthNum).padStart(2, "0")
      : currentMonthStr;

  // Generate clean, standard list of years (e.g. 2020 through 2030)
  const startYear = Math.min(2020, selectedYear);
  const endYear = Math.max(2030, currentYear + 2, selectedYear);
  const yearsList: number[] = [];
  for (let y = startYear; y <= endYear; y++) {
    yearsList.push(y);
  }

  const handleMonthChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newMonth = e.target.value;
    onChange(`${selectedYear}-${newMonth}`);
  };

  const handleYearChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newYear = e.target.value;
    onChange(`${newYear}-${selectedMonth}`);
  };

  const handlePrevMonth = () => {
    let y = selectedYear;
    let m = parseInt(selectedMonth, 10) - 1;
    if (m < 1) {
      m = 12;
      y -= 1;
    }
    onChange(`${y}-${String(m).padStart(2, "0")}`);
  };

  const handleNextMonth = () => {
    let y = selectedYear;
    let m = parseInt(selectedMonth, 10) + 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    onChange(`${y}-${String(m).padStart(2, "0")}`);
  };

  const handleResetToCurrent = () => {
    const m = String(today.getMonth() + 1).padStart(2, "0");
    onChange(`${today.getFullYear()}-${m}`);
  };

  const isCurrentMonth =
    selectedYear === today.getFullYear() &&
    selectedMonth === String(today.getMonth() + 1).padStart(2, "0");

  return (
    <div className={`flex flex-wrap items-center gap-2.5 ${className}`}>
      {label && (
        <label className="text-sm font-semibold text-[var(--text-secondary)] flex items-center gap-1.5 shrink-0">
          <Calendar className="w-4 h-4 text-cyan-400" />
          <span>{label}</span>
        </label>
      )}

      <div className="flex items-center gap-1.5 bg-[var(--bg-card)] p-1 rounded-xl border border-[var(--border)] shadow-sm">
        {/* Quick Prev Month Button */}
        <button
          type="button"
          onClick={handlePrevMonth}
          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-white hover:bg-white/10 transition-colors"
          title="Bulan Sebelumnya"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        {/* Dropdown Bulan Langsung Nampak */}
        <div className="relative">
          <select
            value={selectedMonth}
            onChange={handleMonthChange}
            className="appearance-none font-semibold text-sm bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border)] hover:border-cyan-500 rounded-lg pl-3 pr-8 py-1.5 min-w-[8.5rem] cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-colors"
          >
            {INDONESIAN_MONTHS.map((m) => (
              <option key={m.val} value={m.val} className="bg-slate-900 text-white">
                {m.name}
              </option>
            ))}
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-[var(--text-muted)]">
            <svg className="fill-current h-3 w-3" viewBox="0 0 20 20">
              <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" />
            </svg>
          </div>
        </div>

        {/* Dropdown Tahun Langsung Nampak */}
        <div className="relative">
          <select
            value={selectedYear}
            onChange={handleYearChange}
            className="appearance-none font-semibold text-sm bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border)] hover:border-cyan-500 rounded-lg pl-3 pr-8 py-1.5 min-w-[5.8rem] cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-colors"
          >
            {yearsList.map((y) => (
              <option key={y} value={y} className="bg-slate-900 text-white">
                {y}
              </option>
            ))}
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-[var(--text-muted)]">
            <svg className="fill-current h-3 w-3" viewBox="0 0 20 20">
              <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" />
            </svg>
          </div>
        </div>

        {/* Quick Next Month Button */}
        <button
          type="button"
          onClick={handleNextMonth}
          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-white hover:bg-white/10 transition-colors"
          title="Bulan Berikutnya"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Button Reset Bulan Ini if not in current month */}
      {!isCurrentMonth && (
        <button
          type="button"
          onClick={handleResetToCurrent}
          className="text-xs text-cyan-400 hover:text-cyan-300 hover:underline px-2 py-1 rounded transition-colors"
          title="Kembali ke Bulan Sekarang"
        >
          Bulan Ini
        </button>
      )}
    </div>
  );
}

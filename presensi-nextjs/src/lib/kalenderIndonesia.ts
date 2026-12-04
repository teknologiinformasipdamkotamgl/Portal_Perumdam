export type HolidayType = "libur_nasional" | "cuti_bersama";

export interface HolidayItem {
  date: string; // YYYY-MM-DD
  name: string;
  type: HolidayType;
}

/**
 * Daftar Hari Libur Nasional & Cuti Bersama Indonesia (SKB 3 Menteri) Tahun 2025–2027.
 */
export const HOLIDAYS_INDONESIA: HolidayItem[] = [
  // ================= TAHUN 2025 =================
  { date: "2025-01-01", name: "Tahun Baru 2025 Masehi", type: "libur_nasional" },
  { date: "2025-01-27", name: "Isra Mikraj Nabi Muhammad SAW", type: "libur_nasional" },
  { date: "2025-01-28", name: "Cuti Bersama Tahun Baru Imlek 2576", type: "cuti_bersama" },
  { date: "2025-01-29", name: "Tahun Baru Imlek 2576 Kongzili", type: "libur_nasional" },
  { date: "2025-03-28", name: "Cuti Bersama Hari Suci Nyepi", type: "cuti_bersama" },
  { date: "2025-03-29", name: "Hari Suci Nyepi (Tahun Baru Saka 1947)", type: "libur_nasional" },
  { date: "2025-03-31", name: "Hari Raya Idulfitri 1446 Hijriah", type: "libur_nasional" },
  { date: "2025-04-01", name: "Hari Raya Idulfitri 1446 Hijriah", type: "libur_nasional" },
  { date: "2025-04-02", name: "Cuti Bersama Idulfitri 1446 Hijriah", type: "cuti_bersama" },
  { date: "2025-04-03", name: "Cuti Bersama Idulfitri 1446 Hijriah", type: "cuti_bersama" },
  { date: "2025-04-04", name: "Cuti Bersama Idulfitri 1446 Hijriah", type: "cuti_bersama" },
  { date: "2025-04-07", name: "Cuti Bersama Idulfitri 1446 Hijriah", type: "cuti_bersama" },
  { date: "2025-04-18", name: "Wafat Yesus Kristus", type: "libur_nasional" },
  { date: "2025-04-20", name: "Kebangkitan Yesus Kristus (Paskah)", type: "libur_nasional" },
  { date: "2025-05-01", name: "Hari Buruh Internasional", type: "libur_nasional" },
  { date: "2025-05-12", name: "Hari Raya Waisak 2569 BE", type: "libur_nasional" },
  { date: "2025-05-13", name: "Cuti Bersama Hari Raya Waisak 2569 BE", type: "cuti_bersama" },
  { date: "2025-05-29", name: "Kenaikan Yesus Kristus", type: "libur_nasional" },
  { date: "2025-05-30", name: "Cuti Bersama Kenaikan Yesus Kristus", type: "cuti_bersama" },
  { date: "2025-06-01", name: "Hari Lahir Pancasila", type: "libur_nasional" },
  { date: "2025-06-06", name: "Hari Raya Iduladha 1446 Hijriah", type: "libur_nasional" },
  { date: "2025-06-09", name: "Cuti Bersama Iduladha 1446 Hijriah", type: "cuti_bersama" },
  { date: "2025-06-27", name: "1 Muharam Tahun Baru Islam 1447 H", type: "libur_nasional" },
  { date: "2025-08-17", name: "Proklamasi Kemerdekaan RI", type: "libur_nasional" },
  { date: "2025-09-05", name: "Maulid Nabi Muhammad SAW", type: "libur_nasional" },
  { date: "2025-12-25", name: "Kelahiran Yesus Kristus (Natal)", type: "libur_nasional" },
  { date: "2025-12-26", name: "Cuti Bersama Hari Raya Natal", type: "cuti_bersama" },

  // ================= TAHUN 2026 =================
  { date: "2026-01-01", name: "Tahun Baru 2026 Masehi", type: "libur_nasional" },
  { date: "2026-01-16", name: "Isra Mikraj Nabi Muhammad SAW", type: "libur_nasional" },
  { date: "2026-02-16", name: "Cuti Bersama Tahun Baru Imlek 2577", type: "cuti_bersama" },
  { date: "2026-02-17", name: "Tahun Baru Imlek 2577 Kongzili", type: "libur_nasional" },
  { date: "2026-03-18", name: "Cuti Bersama Hari Suci Nyepi", type: "cuti_bersama" },
  { date: "2026-03-19", name: "Hari Suci Nyepi (Tahun Baru Saka 1948)", type: "libur_nasional" },
  { date: "2026-03-20", name: "Cuti Bersama Idulfitri 1447 Hijriah", type: "cuti_bersama" },
  { date: "2026-03-21", name: "Hari Raya Idulfitri 1447 Hijriah", type: "libur_nasional" },
  { date: "2026-03-22", name: "Hari Raya Idulfitri 1447 Hijriah", type: "libur_nasional" },
  { date: "2026-03-23", name: "Cuti Bersama Idulfitri 1447 Hijriah", type: "cuti_bersama" },
  { date: "2026-03-24", name: "Cuti Bersama Idulfitri 1447 Hijriah", type: "cuti_bersama" },
  { date: "2026-04-03", name: "Wafat Yesus Kristus", type: "libur_nasional" },
  { date: "2026-04-05", name: "Kebangkitan Yesus Kristus (Paskah)", type: "libur_nasional" },
  { date: "2026-05-01", name: "Hari Buruh Internasional", type: "libur_nasional" },
  { date: "2026-05-14", name: "Kenaikan Yesus Kristus", type: "libur_nasional" },
  { date: "2026-05-15", name: "Cuti Bersama Kenaikan Yesus Kristus", type: "cuti_bersama" },
  { date: "2026-05-27", name: "Hari Raya Iduladha 1447 Hijriah", type: "libur_nasional" },
  { date: "2026-05-28", name: "Cuti Bersama Iduladha 1447 Hijriah", type: "cuti_bersama" },
  { date: "2026-05-31", name: "Hari Raya Waisak 2570 BE", type: "libur_nasional" },
  { date: "2026-06-01", name: "Hari Lahir Pancasila", type: "libur_nasional" },
  { date: "2026-06-16", name: "1 Muharam Tahun Baru Islam 1448 H", type: "libur_nasional" },
  { date: "2026-08-17", name: "Proklamasi Kemerdekaan RI", type: "libur_nasional" },
  { date: "2026-08-25", name: "Maulid Nabi Muhammad SAW", type: "libur_nasional" },
  { date: "2026-12-24", name: "Cuti Bersama Hari Raya Natal", type: "cuti_bersama" },
  { date: "2026-12-25", name: "Kelahiran Yesus Kristus (Natal)", type: "libur_nasional" },

  // ================= TAHUN 2027 =================
  { date: "2027-01-01", name: "Tahun Baru 2027 Masehi", type: "libur_nasional" },
  { date: "2027-01-05", name: "Isra Mikraj Nabi Muhammad SAW 1448 H", type: "libur_nasional" },
  { date: "2027-02-05", name: "Cuti Bersama Tahun Baru Imlek 2578", type: "cuti_bersama" },
  { date: "2027-02-06", name: "Tahun Baru Imlek 2578 Kongzili", type: "libur_nasional" },
  { date: "2027-03-08", name: "Hari Suci Nyepi (Tahun Baru Saka 1949)", type: "libur_nasional" },
  { date: "2027-03-09", name: "Cuti Bersama Idulfitri 1448 Hijriah", type: "cuti_bersama" },
  { date: "2027-03-10", name: "Hari Raya Idulfitri 1448 Hijriah", type: "libur_nasional" },
  { date: "2027-03-11", name: "Hari Raya Idulfitri 1448 Hijriah", type: "libur_nasional" },
  { date: "2027-03-12", name: "Cuti Bersama Idulfitri 1448 Hijriah", type: "cuti_bersama" },
  { date: "2027-03-15", name: "Cuti Bersama Idulfitri 1448 Hijriah", type: "cuti_bersama" },
  { date: "2027-03-25", name: "Cuti Bersama Wafat Yesus Kristus", type: "cuti_bersama" },
  { date: "2027-03-26", name: "Wafat Yesus Kristus", type: "libur_nasional" },
  { date: "2027-03-28", name: "Kebangkitan Yesus Kristus (Paskah)", type: "libur_nasional" },
  { date: "2027-05-01", name: "Hari Buruh Internasional", type: "libur_nasional" },
  { date: "2027-05-06", name: "Kenaikan Yesus Kristus", type: "libur_nasional" },
  { date: "2027-05-17", name: "Hari Raya Iduladha 1448 Hijriah", type: "libur_nasional" },
  { date: "2027-05-18", name: "Cuti Bersama Iduladha 1448 Hijriah", type: "cuti_bersama" },
  { date: "2027-05-19", name: "Cuti Bersama Hari Raya Waisak 2571 BE", type: "cuti_bersama" },
  { date: "2027-05-20", name: "Hari Raya Waisak 2571 BE", type: "libur_nasional" },
  { date: "2027-06-01", name: "Hari Lahir Pancasila", type: "libur_nasional" },
  { date: "2027-06-06", name: "1 Muharam Tahun Baru Islam 1449 H", type: "libur_nasional" },
  { date: "2027-08-15", name: "Maulid Nabi Muhammad SAW 1449 H", type: "libur_nasional" },
  { date: "2027-08-17", name: "Proklamasi Kemerdekaan RI", type: "libur_nasional" },
  { date: "2027-12-24", name: "Cuti Bersama Hari Raya Natal", type: "cuti_bersama" },
  { date: "2027-12-25", name: "Kelahiran Yesus Kristus (Natal)", type: "libur_nasional" },
  { date: "2027-12-26", name: "Isra Mikraj Nabi Muhammad SAW 1449 H", type: "libur_nasional" },
];

const HOLIDAY_MAP = new Map<string, HolidayItem>(
  HOLIDAYS_INDONESIA.map((h) => [h.date, h])
);

export function getHolidayMap(): Map<string, HolidayItem> {
  return HOLIDAY_MAP;
}

export function getHolidayByDate(dateStr: string): HolidayItem | null {
  return HOLIDAY_MAP.get(dateStr) || null;
}

export function getHolidaysInMonth(year: number, monthIndex0: number): HolidayItem[] {
  const prefix = `${year}-${String(monthIndex0 + 1).padStart(2, "0")}-`;
  return HOLIDAYS_INDONESIA.filter((h) => h.date.startsWith(prefix)).sort((a, b) =>
    a.date.localeCompare(b.date)
  );
}


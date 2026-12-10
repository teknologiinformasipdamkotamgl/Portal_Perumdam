"use server";

import { prisma, prismaKep } from "@/lib/prisma";
import { requireLeaderOrAdmin } from "@/lib/auth-guard";

// Helper hitung selisih waktu HH:mm dalam menit
function hitungMenit(startStr?: string | null, endStr?: string | null): number {
  if (!startStr || !endStr) return 0;
  const [sh, sm] = String(startStr).trim().split(":").map(Number);
  const [eh, em] = String(endStr).trim().split(":").map(Number);
  if (isNaN(sh) || isNaN(sm) || isNaN(eh) || isNaN(em)) return 0;
  let diff = (eh * 60 + em) - (sh * 60 + sm);
  if (diff < 0) diff += 24 * 60; // Jika lewat tengah malam
  return diff;
}

// Helper format menit ke Jam & Menit
function formatDurasi(menit: number): string {
  if (menit <= 0) return "0 jam 0 mnt";
  const h = Math.floor(menit / 60);
  const m = menit % 60;
  if (h === 0) return `${m} mnt`;
  if (m === 0) return `${h} jam`;
  return `${h} jam ${m} mnt`;
}

// Helper format Date(@db.Time) atau string menjadi "HH:mm"
function formatTimeStr(d: Date | string | null | undefined): string | null {
  if (!d) return null;
  if (typeof d === "string") {
    if (d.includes(":")) {
      const parts = d.split(":");
      return `${parts[0].padStart(2, "0")}:${parts[1].padStart(2, "0")}`;
    }
    return d;
  }
  const date = new Date(d);
  if (isNaN(date.getTime())) return null;
  return `${date.getUTCHours().toString().padStart(2, "0")}:${date.getUTCMinutes().toString().padStart(2, "0")}`;
}

function toMenit(hhmm: string | null): number | null {
  if (!hhmm || !hhmm.includes(":")) return null;
  const [h, m] = hhmm.split(":").map(Number);
  if (isNaN(h) || isNaN(m)) return null;
  return h * 60 + m;
}

// Helper hitung selisih bertanda (menit): positif = lebih lambat/lebih lama dari rencana, negatif = lebih awal
function selisihMenit(rencanaStr?: string | null, aktualStr?: string | null): number | null {
  if (!rencanaStr || !aktualStr) return null;
  const r = toMenit(String(rencanaStr).trim());
  const a = toMenit(String(aktualStr).trim());
  if (r === null || a === null) return null;
  let diff = a - r;
  if (diff < -720) diff += 1440;
  if (diff > 720) diff -= 1440;
  return diff;
}

export type LaporanFilterOptions = {
  month: string; // Format YYYY-MM (e.g. 2026-11)
  bagian?: string;
  search?: string;
};

export async function getLaporanTugasData(options: LaporanFilterOptions) {
  try {
    await requireLeaderOrAdmin();

    const { month, bagian, search } = options;
    const [yearStr, monthStr] = (month || new Date().toISOString().slice(0, 7)).split("-");
    const year = parseInt(yearStr, 10);
    const monthNum = parseInt(monthStr, 10);

    const startDate = new Date(Date.UTC(year, monthNum - 1, 1, 0, 0, 0));
    const endDate = new Date(Date.UTC(year, monthNum, 0, 23, 59, 59));

    // 1. Ambil list pegawai sesuai filter bagian dan search
    const pegawaiWhere: any = { is_deleted: false };
    if (bagian && bagian.trim() !== "") {
      pegawaiWhere.bagian = bagian;
    }
    if (search && search.trim() !== "") {
      pegawaiWhere.nama = { contains: search.trim() };
    }

    const pegawais = await prismaKep.pegawai.findMany({
      where: pegawaiWhere,
      select: {
        id: true,
        nama: true,
        nik: true,
        bagian: true,
        jabatan: true,
        foto: true,
      },
      orderBy: { nama: "asc" },
    });

    const pegawaiIds = pegawais.map((p) => p.id);
    const pegawaiMap = new Map(pegawais.map((p) => [p.id, p]));

    if (pegawaiIds.length === 0) {
      return {
        success: true,
        lemburList: [],
        dinasLuarList: [],
        izinPribadiList: [],
        rekapLemburPegawai: [],
        rekapDinasPegawai: [],
        rekapPribadiPegawai: [],
        terlambatList: [],
        pulangAwalList: [],
        overtimeList: [],
        rekapTerlambatPegawai: [],
        rekapOvertimePegawai: [],
        summary: {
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
        },
      };
    }

    // 2. Ambil data Lembur bulan ini
    const rawLembur = await prisma.lembur.findMany({
      where: {
        id_pegawai: { in: pegawaiIds },
        tanggal: { gte: startDate, lte: endDate },
      },
      orderBy: [{ tanggal: "asc" }, { id: "asc" }],
    });

    // Ambil nama-nama pemberi tugas lembur
    const pemberiIds = Array.from(new Set(rawLembur.map((l) => l.id_pemberi_tugas)));
    const pemberis = await prismaKep.pegawai.findMany({
      where: { id: { in: pemberiIds } },
      select: { id: true, nama: true, jabatan: true },
    });
    const pemberiMap = new Map(pemberis.map((p) => [p.id, p]));

    // Format lembur list
    const lemburList = rawLembur.map((l) => {
      const p = pegawaiMap.get(l.id_pegawai);
      const atasan = pemberiMap.get(l.id_pemberi_tugas);
      const durasiMenit = hitungMenit(l.jam_mulai_aktual, l.jam_selesai_aktual);
      const telatMulai = selisihMenit(l.jam_mulai, l.jam_mulai_aktual);
      const selisihSelesai = selisihMenit(l.jam_selesai, l.jam_selesai_aktual);

      return {
        id: l.id,
        id_pegawai: l.id_pegawai,
        nama_pegawai: p?.nama || "Pegawai",
        nik: p?.nik || "-",
        bagian: p?.bagian || "-",
        jabatan: p?.jabatan || "-",
        tanggal: l.tanggal.toISOString().split("T")[0],
        jam_mulai: l.jam_mulai,
        jam_selesai: l.jam_selesai,
        jam_mulai_aktual: l.jam_mulai_aktual,
        jam_selesai_aktual: l.jam_selesai_aktual,
        durasi_menit: durasiMenit,
        durasi_label: formatDurasi(durasiMenit),
        telat_mulai_menit: telatMulai,
        selisih_selesai_menit: selisihSelesai,
        keterangan: l.keterangan,
        status: l.status,
        petugas_scan: l.petugas_scan || "-",
        nama_pemberi_tugas: atasan?.nama || "Pimpinan",
        jabatan_pemberi_tugas: atasan?.jabatan || "",
      };
    });

    // 3. Ambil data Ijin (Dinas Luar & Pribadi) bulan ini
    const rawDinas = await prisma.ijin.findMany({
      where: {
        id_pegawai: { in: pegawaiIds },
        tanggal: { gte: startDate, lte: endDate },
      },
      orderBy: [{ tanggal: "asc" }, { id: "asc" }],
    });

    // Ambil atasan dinas/ijin
    const atasanIjinIds = Array.from(
      new Set(rawDinas.map((d) => d.id_atasan).filter(Boolean) as number[])
    );
    const atasansIjin = await prismaKep.pegawai.findMany({
      where: { id: { in: atasanIjinIds } },
      select: { id: true, nama: true, jabatan: true },
    });
    const atasanIjinMap = new Map(atasansIjin.map((a) => [a.id, a]));

    // Pisahkan Dinas Luar vs Izin Pribadi
    const allDinasList = rawDinas.map((d) => {
      const p = pegawaiMap.get(d.id_pegawai);
      const atasan = d.id_atasan ? atasanIjinMap.get(d.id_atasan) : null;
      const durasiMenit = hitungMenit(d.jam_keluar_aktual, d.jam_masuk_aktual);
      const telatMulai = selisihMenit(d.jam_keluar, d.jam_keluar_aktual);
      const selisihSelesai = selisihMenit(d.jam_masuk, d.jam_masuk_aktual);

      return {
        id: d.id,
        id_pegawai: d.id_pegawai,
        nama_pegawai: p?.nama || "Pegawai",
        nik: p?.nik || "-",
        bagian: p?.bagian || "-",
        jabatan: p?.jabatan || "-",
        tanggal: d.tanggal.toISOString().split("T")[0],
        jam_keluar: d.jam_keluar,
        jam_masuk: d.jam_masuk,
        jam_keluar_aktual: d.jam_keluar_aktual,
        jam_masuk_aktual: d.jam_masuk_aktual,
        durasi_menit: durasiMenit,
        durasi_label: formatDurasi(durasiMenit),
        telat_mulai_menit: telatMulai,
        selisih_selesai_menit: selisihSelesai,
        keterangan: d.keterangan, // 'dinas luar' | 'pribadi' | dll
        keperluan: d.keperluan || "-",
        status: d.status,
        petugas_scan: d.petugas_scan || "-",
        nama_atasan: atasan?.nama || "Pimpinan",
        jabatan_atasan: atasan?.jabatan || "",
      };
    });

    const dinasLuarList = allDinasList.filter((d) => d.keterangan !== "pribadi");
    const izinPribadiList = allDinasList.filter((d) => d.keterangan === "pribadi");

    // 4. Agregasi Per-Pegawai untuk Rekapitulasi Lembur
    const rekapLemburMap = new Map<number, {
      id_pegawai: number;
      nama: string;
      nik: string;
      bagian: string;
      jabatan: string;
      jumlah_sesi: number;
      total_menit: number;
    }>();

    for (const item of lemburList) {
      if (!rekapLemburMap.has(item.id_pegawai)) {
        rekapLemburMap.set(item.id_pegawai, {
          id_pegawai: item.id_pegawai,
          nama: item.nama_pegawai,
          nik: item.nik,
          bagian: item.bagian,
          jabatan: item.jabatan,
          jumlah_sesi: 0,
          total_menit: 0,
        });
      }
      const agg = rekapLemburMap.get(item.id_pegawai)!;
      agg.jumlah_sesi += 1;
      agg.total_menit += item.durasi_menit;
    }

    const rekapLemburPegawai = Array.from(rekapLemburMap.values())
      .map((item) => ({
        ...item,
        total_durasi_label: formatDurasi(item.total_menit),
      }))
      .sort((a, b) => b.total_menit - a.total_menit);

    // 5. Agregasi Per-Pegawai Khusus DINAS LUAR
    const rekapDinasMap = new Map<number, {
      id_pegawai: number;
      nama: string;
      nik: string;
      bagian: string;
      jabatan: string;
      jumlah_dinas: number;
      total_menit_dinas: number;
    }>();

    for (const item of dinasLuarList) {
      if (!rekapDinasMap.has(item.id_pegawai)) {
        rekapDinasMap.set(item.id_pegawai, {
          id_pegawai: item.id_pegawai,
          nama: item.nama_pegawai,
          nik: item.nik,
          bagian: item.bagian,
          jabatan: item.jabatan,
          jumlah_dinas: 0,
          total_menit_dinas: 0,
        });
      }
      const agg = rekapDinasMap.get(item.id_pegawai)!;
      agg.jumlah_dinas += 1;
      agg.total_menit_dinas += item.durasi_menit;
    }

    const rekapDinasPegawai = Array.from(rekapDinasMap.values())
      .map((item) => ({
        ...item,
        total_durasi_label: formatDurasi(item.total_menit_dinas),
      }))
      .sort((a, b) => b.jumlah_dinas - a.jumlah_dinas || b.total_menit_dinas - a.total_menit_dinas);

    // 6. Agregasi Per-Pegawai Khusus IZIN PRIBADI
    const rekapPribadiMap = new Map<number, {
      id_pegawai: number;
      nama: string;
      nik: string;
      bagian: string;
      jabatan: string;
      jumlah_pribadi: number;
      total_menit_pribadi: number;
    }>();

    for (const item of izinPribadiList) {
      if (!rekapPribadiMap.has(item.id_pegawai)) {
        rekapPribadiMap.set(item.id_pegawai, {
          id_pegawai: item.id_pegawai,
          nama: item.nama_pegawai,
          nik: item.nik,
          bagian: item.bagian,
          jabatan: item.jabatan,
          jumlah_pribadi: 0,
          total_menit_pribadi: 0,
        });
      }
      const agg = rekapPribadiMap.get(item.id_pegawai)!;
      agg.jumlah_pribadi += 1;
      agg.total_menit_pribadi += item.durasi_menit;
    }

    const rekapPribadiPegawai = Array.from(rekapPribadiMap.values())
      .map((item) => ({
        ...item,
        total_durasi_label: formatDurasi(item.total_menit_pribadi),
      }))
      .sort((a, b) => b.jumlah_pribadi - a.jumlah_pribadi || b.total_menit_pribadi - a.total_menit_pribadi);

    // 7. Ambil data Presensi Harian (Terlambat, Pulang Awal, Overtime Harian >= 30 mnt)
    const rawPresensi = await prisma.presensi.findMany({
      where: {
        id_pegawai: { in: pegawaiIds },
        tanggal_masuk: { gte: startDate, lte: endDate },
      },
      orderBy: [{ tanggal_masuk: "asc" }, { id: "asc" }],
    });

    const OVERTIME_MIN_MENIT = 30;
    const terlambatList: any[] = [];
    const pulangAwalList: any[] = [];
    const overtimeList: any[] = [];

    for (const p of rawPresensi) {
      if (p.keterangan && p.keterangan.trim() !== "") continue;
      const peg = pegawaiMap.get(p.id_pegawai);
      if (!peg) continue;

      const tglStr = p.tanggal_masuk ? p.tanggal_masuk.toISOString().split("T")[0] : "";
      const jamMasuk = formatTimeStr(p.jam_masuk);
      const jamMasukKantor = formatTimeStr(p.jam_masuk_kantor) || "07:30";
      const jamKeluar = formatTimeStr(p.jam_keluar);
      const jamPulangKantor = formatTimeStr(p.jam_pulang_kantor) || "15:30";

      const mMasuk = toMenit(jamMasuk);
      const mMasukKantor = toMenit(jamMasukKantor);
      if (mMasuk !== null && mMasukKantor !== null && mMasuk > mMasukKantor) {
        const diff = mMasuk - mMasukKantor;
        terlambatList.push({
          id: p.id,
          id_pegawai: p.id_pegawai,
          nama_pegawai: peg.nama || "Unknown",
          nik: peg.nik || "-",
          bagian: peg.bagian || "-",
          jabatan: peg.jabatan || "-",
          tanggal_str: tglStr,
          jam_jadwal: jamMasukKantor,
          jam_aktual: jamMasuk,
          durasi_menit: diff,
          durasi_label: formatDurasi(diff),
          shift: p.shift || "-",
        });
      }

      const mKeluar = toMenit(jamKeluar);
      const mPulangKantor = toMenit(jamPulangKantor);
      if (mKeluar !== null && mPulangKantor !== null) {
        if (mKeluar < mPulangKantor) {
          const diff = mPulangKantor - mKeluar;
          pulangAwalList.push({
            id: p.id,
            id_pegawai: p.id_pegawai,
            nama_pegawai: peg.nama || "Unknown",
            nik: peg.nik || "-",
            bagian: peg.bagian || "-",
            jabatan: peg.jabatan || "-",
            tanggal_str: tglStr,
            jam_jadwal: jamPulangKantor,
            jam_aktual: jamKeluar,
            durasi_menit: diff,
            durasi_label: formatDurasi(diff),
            shift: p.shift || "-",
          });
        } else if (mKeluar - mPulangKantor >= OVERTIME_MIN_MENIT) {
          const diff = mKeluar - mPulangKantor;
          overtimeList.push({
            id: p.id,
            id_pegawai: p.id_pegawai,
            nama_pegawai: peg.nama || "Unknown",
            nik: peg.nik || "-",
            bagian: peg.bagian || "-",
            jabatan: peg.jabatan || "-",
            tanggal_str: tglStr,
            jam_jadwal: jamPulangKantor,
            jam_aktual: jamKeluar,
            durasi_menit: diff,
            durasi_label: formatDurasi(diff),
            shift: p.shift || "-",
          });
        }
      }
    }

    // Agregasi Per-Pegawai Terlambat (+ info Pulang Awal)
    const rekapTerlambatMap = new Map<number, {
      id_pegawai: number;
      nama: string;
      nik: string;
      bagian: string;
      jabatan: string;
      jumlah_terlambat: number;
      total_menit_terlambat: number;
      jumlah_pulang_awal: number;
      total_menit_pulang_awal: number;
    }>();

    for (const item of terlambatList) {
      if (!rekapTerlambatMap.has(item.id_pegawai)) {
        rekapTerlambatMap.set(item.id_pegawai, {
          id_pegawai: item.id_pegawai,
          nama: item.nama_pegawai,
          nik: item.nik,
          bagian: item.bagian,
          jabatan: item.jabatan,
          jumlah_terlambat: 0,
          total_menit_terlambat: 0,
          jumlah_pulang_awal: 0,
          total_menit_pulang_awal: 0,
        });
      }
      const agg = rekapTerlambatMap.get(item.id_pegawai)!;
      agg.jumlah_terlambat += 1;
      agg.total_menit_terlambat += item.durasi_menit;
    }
    for (const item of pulangAwalList) {
      if (!rekapTerlambatMap.has(item.id_pegawai)) {
        rekapTerlambatMap.set(item.id_pegawai, {
          id_pegawai: item.id_pegawai,
          nama: item.nama_pegawai,
          nik: item.nik,
          bagian: item.bagian,
          jabatan: item.jabatan,
          jumlah_terlambat: 0,
          total_menit_terlambat: 0,
          jumlah_pulang_awal: 0,
          total_menit_pulang_awal: 0,
        });
      }
      const agg = rekapTerlambatMap.get(item.id_pegawai)!;
      agg.jumlah_pulang_awal += 1;
      agg.total_menit_pulang_awal += item.durasi_menit;
    }

    const rekapTerlambatPegawai = Array.from(rekapTerlambatMap.values())
      .map((item) => ({
        ...item,
        total_durasi_terlambat_label: formatDurasi(item.total_menit_terlambat),
        total_durasi_pulang_awal_label: formatDurasi(item.total_menit_pulang_awal),
      }))
      .sort((a, b) => b.total_menit_terlambat - a.total_menit_terlambat || b.jumlah_terlambat - a.jumlah_terlambat);

    // Agregasi Per-Pegawai Overtime Harian
    const rekapOvertimeMap = new Map<number, {
      id_pegawai: number;
      nama: string;
      nik: string;
      bagian: string;
      jabatan: string;
      jumlah_overtime: number;
      total_menit_overtime: number;
    }>();

    for (const item of overtimeList) {
      if (!rekapOvertimeMap.has(item.id_pegawai)) {
        rekapOvertimeMap.set(item.id_pegawai, {
          id_pegawai: item.id_pegawai,
          nama: item.nama_pegawai,
          nik: item.nik,
          bagian: item.bagian,
          jabatan: item.jabatan,
          jumlah_overtime: 0,
          total_menit_overtime: 0,
        });
      }
      const agg = rekapOvertimeMap.get(item.id_pegawai)!;
      agg.jumlah_overtime += 1;
      agg.total_menit_overtime += item.durasi_menit;
    }

    const rekapOvertimePegawai = Array.from(rekapOvertimeMap.values())
      .map((item) => ({
        ...item,
        total_durasi_label: formatDurasi(item.total_menit_overtime),
      }))
      .sort((a, b) => b.total_menit_overtime - a.total_menit_overtime || b.jumlah_overtime - a.jumlah_overtime);

    // 8. Ringkasan KPI
    const totalMenitLembur = lemburList.reduce((acc, curr) => acc + curr.durasi_menit, 0);
    const totalMenitDinas = dinasLuarList.reduce((acc, curr) => acc + curr.durasi_menit, 0);
    const totalMenitPribadi = izinPribadiList.reduce((acc, curr) => acc + curr.durasi_menit, 0);
    const totalMenitTerlambat = terlambatList.reduce((acc, curr) => acc + curr.durasi_menit, 0);
    const totalMenitPulangAwal = pulangAwalList.reduce((acc, curr) => acc + curr.durasi_menit, 0);
    const totalMenitOvertime = overtimeList.reduce((acc, curr) => acc + curr.durasi_menit, 0);

    const uniquePegawaiTerlibat = new Set([
      ...lemburList.map((l) => l.id_pegawai),
      ...allDinasList.map((d) => d.id_pegawai),
    ]).size;

    return {
      success: true,
      lemburList,
      dinasLuarList,
      izinPribadiList,
      rekapLemburPegawai,
      rekapDinasPegawai,
      rekapPribadiPegawai,
      terlambatList,
      pulangAwalList,
      overtimeList,
      rekapTerlambatPegawai,
      rekapOvertimePegawai,
      summary: {
        totalSesiLembur: lemburList.length,
        totalMenitLembur,
        totalDurasiLemburLabel: formatDurasi(totalMenitLembur),
        totalDinasLuar: dinasLuarList.length,
        totalMenitDinas,
        totalDurasiDinasLabel: formatDurasi(totalMenitDinas),
        totalIzinPribadi: izinPribadiList.length,
        totalMenitPribadi,
        totalDurasiPribadiLabel: formatDurasi(totalMenitPribadi),
        totalTerlambat: terlambatList.length,
        totalMenitTerlambat,
        totalDurasiTerlambatLabel: formatDurasi(totalMenitTerlambat),
        totalPulangAwal: pulangAwalList.length,
        totalMenitPulangAwal,
        totalDurasiPulangAwalLabel: formatDurasi(totalMenitPulangAwal),
        totalOvertime: overtimeList.length,
        totalMenitOvertime,
        totalDurasiOvertimeLabel: formatDurasi(totalMenitOvertime),
        totalPegawaiTerlibat: uniquePegawaiTerlibat,
      },
    };
  } catch (error: any) {
    console.error("Error getLaporanTugasData:", error);
    return { success: false, message: error.message || "Gagal memproses data laporan." };
  }
}

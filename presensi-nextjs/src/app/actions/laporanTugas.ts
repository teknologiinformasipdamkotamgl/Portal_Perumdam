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

    // 7. Ringkasan KPI
    const totalMenitLembur = lemburList.reduce((acc, curr) => acc + curr.durasi_menit, 0);
    const totalMenitDinas = dinasLuarList.reduce((acc, curr) => acc + curr.durasi_menit, 0);
    const totalMenitPribadi = izinPribadiList.reduce((acc, curr) => acc + curr.durasi_menit, 0);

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
        totalPegawaiTerlibat: uniquePegawaiTerlibat,
      },
    };
  } catch (error: any) {
    console.error("Error getLaporanTugasData:", error);
    return { success: false, message: error.message || "Gagal memproses data laporan." };
  }
}

"use server";

import { prisma, prismaKep } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireSession, requireAdmin } from "@/lib/auth-guard";

export async function getJadwalSumberData(year: number, month: number, id_tipe_jadwal?: number) {
  await requireSession();
  // First day of the month
  const startDate = new Date(Date.UTC(year, month - 1, 1));
  // Last day of the month
  const endDate = new Date(Date.UTC(year, month, 0, 23, 59, 59));

  // Get tipe_jadwal list that use "Sumber" config
  const tipeJadwalList = await prisma.tipe_jadwal.findMany({
    where: { jenis_konfigurasi: 'Sumber', is_deleted: false },
    orderBy: { nama_tipe: 'asc' }
  });

  const activeTipeId = id_tipe_jadwal || (tipeJadwalList.length > 0 ? tipeJadwalList[0].id : undefined);

  // Fetch all schedules for this month
  const allJadwalsMonth = await prisma.jadwal_sumber.findMany({
    where: {
      tanggal: {
        gte: startDate,
        lte: endDate,
      },
    },
  });
  const scheduledPegawaiIds = allJadwalsMonth.map((j) => j.id_pegawai);

  // Get employees with that tipe jadwal OR who already have schedules in this month
  const pegawais = await prismaKep.pegawai.findMany({
    where: { 
      is_deleted: false,
      OR: [
        { id_tipe_jadwal: activeTipeId },
        { id: { in: scheduledPegawaiIds } }
      ]
    },
    select: {
      id: true,
      nama: true,
      lokasi_presensi: true,
    },
    orderBy: { nama: "asc" }
  });

  const pegawaiIds = pegawais.map((p: any) => p.id);
  const jadwals = allJadwalsMonth.filter((j) => pegawaiIds.includes(j.id_pegawai));

  return { pegawais, jadwals, tipeJadwalList, activeTipeId };
}

export async function updateJadwalSumber(payload: { id_pegawai: number; tanggal: string; shift: string }[]) {
  try {
    await requireAdmin();
    // Process each item in the payload
    for (const item of payload) {
      const date = new Date(item.tanggal);
      
      if (!item.shift || item.shift.trim() === "") {
        // Delete if empty
        await prisma.jadwal_sumber.deleteMany({
          where: {
            id_pegawai: item.id_pegawai,
            tanggal: date,
          }
        });
      } else {
        // Find existing
        const existing = await prisma.jadwal_sumber.findFirst({
          where: {
            id_pegawai: item.id_pegawai,
            tanggal: date,
          }
        });

        if (existing) {
          await prisma.jadwal_sumber.update({
            where: { id: existing.id },
            data: { shift: item.shift.trim().toUpperCase() }
          });
        } else {
          await prisma.jadwal_sumber.create({
            data: {
              id_pegawai: item.id_pegawai,
              tanggal: date,
              shift: item.shift.trim().toUpperCase(),
            }
          });
        }
      }
    }

    revalidatePath("/admin/jam-kerja/jadwal-sumber");
    return { success: true, message: "Jadwal berhasil disimpan" };
  } catch (error) {
    console.error("Error updating jadwal sumber:", error);
    return { success: false, message: "Terjadi kesalahan saat menyimpan jadwal" };
  }
}

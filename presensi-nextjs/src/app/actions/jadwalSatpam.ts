"use server";

import { prisma, prismaKep } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireSession, requireAdmin } from "@/lib/auth-guard";

export async function getJadwalSatpamData(year: number, month: number) {
  await requireSession();
  // First day of month
  const startDate = new Date(Date.UTC(year, month - 1, 1));
  // Last day of month
  const endDate = new Date(Date.UTC(year, month, 0, 23, 59, 59));

  // Find all users with role 'satpam' or pegawai with id_tipe_jadwal = 6 (Satpam)
  // Query raw or user table
  const satpamUsers = await prisma.$queryRaw<Array<{ id_pegawai: number }>>`
    SELECT id_pegawai FROM users WHERE role = 'satpam' AND id_pegawai IS NOT NULL
  `;
  const satpamUserIds = satpamUsers.map(u => Number(u.id_pegawai)).filter(id => id > 0);

  // Also find from kepegawaian
  const satpamPegawai: any[] = await prismaKep.pegawai.findMany({
    where: {
      is_deleted: false,
      OR: [
        { id: { in: satpamUserIds } },
        { id_tipe_jadwal: 6 },
        { bagian: { contains: "satpam" } },
        { bagian: { contains: "keamanan" } }
      ]
    },
    select: {
      id: true,
      nama: true,
      lokasi_presensi: true,
    },
    orderBy: { nama: "asc" }
  });

  const satpamIds = satpamPegawai.map((p: any) => p.id);

  // Fetch existing schedules for this month
  const jadwals = await prisma.jadwal_satpam.findMany({
    where: {
      tanggal: {
        gte: startDate,
        lte: endDate,
      },
      id_pegawai: { in: satpamIds }
    },
  });

  return { pegawais: satpamPegawai, jadwals };
}

export async function updateJadwalSatpam(payload: { id_pegawai: number; tanggal: string; shift: string }[]) {
  try {
    await requireAdmin();
    for (const item of payload) {
      const date = new Date(item.tanggal);
      const shiftVal = item.shift ? item.shift.trim().toUpperCase() : "";

      if (!shiftVal) {
        await prisma.jadwal_satpam.deleteMany({
          where: {
            id_pegawai: item.id_pegawai,
            tanggal: date,
          }
        });
      } else {
        const existing = await prisma.jadwal_satpam.findFirst({
          where: {
            id_pegawai: item.id_pegawai,
            tanggal: date,
          }
        });

        if (existing) {
          await prisma.jadwal_satpam.update({
            where: { id: existing.id },
            data: { shift: shiftVal }
          });
        } else {
          await prisma.jadwal_satpam.create({
            data: {
              id_pegawai: item.id_pegawai,
              tanggal: date,
              shift: shiftVal,
            }
          });
        }
      }
    }

    revalidatePath("/admin/jam-kerja/jadwal-satpam");
    return { success: true, message: "Jadwal Satpam berhasil disimpan" };
  } catch (error) {
    console.error("Error updating jadwal satpam:", error);
    return { success: false, message: "Terjadi kesalahan saat menyimpan jadwal satpam" };
  }
}

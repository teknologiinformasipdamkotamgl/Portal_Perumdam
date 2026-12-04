"use server";

import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { prisma, prismaKep } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireLeaderOrAdmin } from "@/lib/auth-guard";

export type IzinRecord = {
  id: number;
  id_pegawai: number;
  nama: string;
  nik: string;
  bagian: string;
  tanggal_absen: string;
  jam_absen: string | null;
  keterangan: string | null;
  status: "pending" | "approved" | "rejected";
  info: string | null;
};

export async function getIzinList(options?: {
  status?: "pending" | "approved" | "rejected" | "all";
  month?: string;
  bagian?: string;
  search?: string;
}) {
  try {
    await requireLeaderOrAdmin();

    // Fetch pegawais
    const pegawaiWhere: any = { is_deleted: false };
    if (options?.bagian) {
      pegawaiWhere.bagian = options.bagian;
    }
    if (options?.search) {
      pegawaiWhere.nama = { contains: options.search };
    }

    const pegawais: any[] = await prismaKep.pegawai.findMany({
      where: pegawaiWhere,
      select: { id: true, nama: true, nik: true, bagian: true },
    });

    const pegawaiMap = new Map<number, any>(pegawais.map((p: any) => [p.id, p]));
    const pegawaiIds = pegawais.map((p: any) => p.id);

    // Build absensi filter
    const absensiWhere: any = {
      id_pegawai: { in: pegawaiIds },
    };

    if (options?.month) {
      const [year, month] = options.month.split("-").map(Number);
      const start = new Date(Date.UTC(year, month - 1, 1));
      const end = new Date(Date.UTC(year, month, 0, 23, 59, 59));
      absensiWhere.tanggal_absen = { gte: start, lte: end };
    }

    const rawAbsensi = await prisma.absensi.findMany({
      where: absensiWhere,
      orderBy: { tanggal_absen: "desc" },
    });

    const result: IzinRecord[] = [];

    for (const item of rawAbsensi) {
      const peg = pegawaiMap.get(item.id_pegawai);
      if (!peg) continue;

      let st: "pending" | "approved" | "rejected" = "pending";
      if (item.status) {
        const val = item.status.toString("utf-8").trim();
        if (val === "1" || item.status[0] === 1 || item.status[0] === 0x31) {
          st = "approved";
        } else if (val === "0" || item.status[0] === 0 || item.status[0] === 0x30) {
          st = "rejected";
        }
      }

      if (options?.status && options.status !== "all" && st !== options.status) {
        continue;
      }

      const tgl = item.tanggal_absen.toISOString().split("T")[0];
      let jam = null;
      if (item.jam_absen) {
        const d = new Date(item.jam_absen);
        jam = `${d.getUTCHours().toString().padStart(2, "0")}:${d.getUTCMinutes().toString().padStart(2, "0")}`;
      }

      result.push({
        id: item.id,
        id_pegawai: item.id_pegawai,
        nama: peg.nama,
        nik: peg.nik || "-",
        bagian: peg.bagian || "-",
        tanggal_absen: tgl,
        jam_absen: jam,
        keterangan: item.keterangan,
        status: st,
        info: item.info,
      });
    }

    return { success: true, data: result };
  } catch (error: any) {
    console.error("Error getIzinList:", error);
    return { success: false, data: [] };
  }
}

export async function updateStatusIzin(
  id_pegawai: number,
  tanggal_absen: string,
  action: "terima" | "tolak"
) {
  try {
    const session = await getServerSession(authOptions);
    const role = (session?.user?.role || "").toLowerCase();
    if (!session || (role !== "admin" && role !== "superadmin" && role !== "manajer" && role !== "asisten_manajer")) {
      return { success: false, message: "Akses ditolak." };
    }

    const tgl = new Date(tanggal_absen);
    const statusBuffer = action === "terima" ? Buffer.from("1") : Buffer.from("0");

    // Update status in absensi
    await prisma.absensi.updateMany({
      where: {
        id_pegawai: id_pegawai,
        tanggal_absen: tgl,
      },
      data: {
        status: statusBuffer,
      },
    });

    if (action === "terima") {
      // Find absensi record to get keterangan & jam_absen
      const abs = await prisma.absensi.findFirst({
        where: { id_pegawai: id_pegawai, tanggal_absen: tgl },
      });

      const keterangan = abs?.keterangan || "Izin Disetujui";
      const jamAbsen = abs?.jam_absen || null;

      // Check if row already exists in presensi
      const existingPresensi = await prisma.presensi.findFirst({
        where: { id_pegawai: id_pegawai, tanggal_masuk: tgl },
      });

      if (existingPresensi) {
        await prisma.presensi.updateMany({
          where: { id: existingPresensi.id },
          data: {
            keterangan: keterangan,
            jam_keluar: jamAbsen,
          },
        });
      } else {
        await prisma.presensi.create({
          data: {
            id_pegawai: id_pegawai,
            tanggal_masuk: tgl,
            jam_masuk: jamAbsen,
            keterangan: keterangan,
            is_lembur: false,
          },
        });
      }
    }

    revalidatePath("/admin/izin");
    revalidatePath("/admin/presensi");
    revalidatePath("/admin/presensi/bulanan");
    return { success: true, message: `Izin berhasil di-${action === "terima" ? "setujui" : "tolak"}.` };
  } catch (error: any) {
    console.error("Error updateStatusIzin:", error);
    return { success: false, message: error.message || "Gagal memperbarui status izin." };
  }
}

export async function createIzinCutiMassal(payload: {
  pegawaiIds: number[];
  tanggal_dari: string;
  tanggal_sampai: string;
  keterangan: string;
  info?: string;
}) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user.role !== "admin" && session.user.role !== "manajer")) {
      return { success: false, message: "Akses ditolak." };
    }

    if (!payload.pegawaiIds || payload.pegawaiIds.length === 0) {
      return { success: false, message: "Pilih minimal 1 pegawai." };
    }
    if (!payload.tanggal_dari || !payload.tanggal_sampai) {
      return { success: false, message: "Rentang tanggal harus diisi." };
    }

    const startDate = new Date(payload.tanggal_dari);
    const endDate = new Date(payload.tanggal_sampai);

    if (startDate > endDate) {
      return { success: false, message: "Tanggal mulai tidak boleh lebih besar dari tanggal selesai." };
    }

    const currentDate = new Date(startDate);
    let createdCount = 0;

    while (currentDate <= endDate) {
      const curTgl = new Date(currentDate);

      for (const empId of payload.pegawaiIds) {
        // Upsert into absensi with status approved directly by admin
        const existing = await prisma.absensi.findFirst({
          where: { id_pegawai: empId, tanggal_absen: curTgl },
        });

        if (existing) {
          await prisma.absensi.updateMany({
            where: { id: existing.id },
            data: {
              keterangan: payload.keterangan,
              status: Buffer.from("1"),
              info: payload.info || "Input Massal Admin",
            },
          });
        } else {
          await prisma.absensi.create({
            data: {
              id_pegawai: empId,
              tanggal_absen: curTgl,
              keterangan: payload.keterangan,
              status: Buffer.from("1"),
              info: payload.info || "Input Massal Admin",
            },
          });
        }

        // Also sync to presensi
        const existingPresensi = await prisma.presensi.findFirst({
          where: { id_pegawai: empId, tanggal_masuk: curTgl },
        });

        if (existingPresensi) {
          await prisma.presensi.updateMany({
            where: { id: existingPresensi.id },
            data: { keterangan: payload.keterangan },
          });
        } else {
          await prisma.presensi.create({
            data: {
              id_pegawai: empId,
              tanggal_masuk: curTgl,
              keterangan: payload.keterangan,
              is_lembur: false,
            },
          });
        }
        createdCount++;
      }

      currentDate.setDate(currentDate.getDate() + 1);
    }

    revalidatePath("/admin/izin");
    revalidatePath("/admin/presensi");
    revalidatePath("/admin/presensi/bulanan");
    return { success: true, message: `Berhasil menambahkan ${createdCount} data izin/cuti.` };
  } catch (error: any) {
    console.error("Error createIzinCutiMassal:", error);
    return { success: false, message: error.message || "Gagal menambahkan izin massal." };
  }
}

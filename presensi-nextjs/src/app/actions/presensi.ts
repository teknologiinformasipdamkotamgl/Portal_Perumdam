"use server";

import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

function parseTimeToDate(timeStr?: string | null): Date | null {
  if (!timeStr || !timeStr.trim()) return null;
  const parts = timeStr.trim().split(":");
  const h = parts[0].padStart(2, "0");
  const m = parts[1] ? parts[1].padStart(2, "0") : "00";
  const s = parts[2] ? parts[2].padStart(2, "0") : "00";
  return new Date(`1970-01-01T${h}:${m}:${s}.000Z`);
}

export async function getStatusPresensiHariIni() {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id_pegawai) {
      return null;
    }

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const presensiList = await prisma.presensi.findMany({
      where: {
        id_pegawai: session.user.id_pegawai,
        tanggal_masuk: {
          gte: todayStart,
          lt: todayEnd
        }
      },
      orderBy: {
        id: 'asc'
      }
    });

    if (presensiList.length === 0) {
      return { status: "Belum Presensi", jam_masuk: null, jam_keluar: null, jam_masuk_lembur: null, jam_keluar_lembur: null };
    }

    // Format time: HH:mm
    const formatTime = (dateStr: Date | null | undefined) => {
      if (!dateStr) return null;
      const d = new Date(dateStr);
      // Prisma mengembalikan kolom db.Time sebagai objek Date dalam zona waktu UTC.
      // Jadi kita harus mengambil jam dari nilai UTC-nya agar sesuai dengan yang ada di database.
      return `${d.getUTCHours().toString().padStart(2, '0')}:${d.getUTCMinutes().toString().padStart(2, '0')}`;
    };

    const regular = presensiList.find(p => !p.is_lembur);
    const lembur = presensiList.find(p => p.is_lembur);

    let status = "Pekerjaan Selesai"; // Default to done if regular is done

    if (lembur) {
      if (lembur.jam_masuk && !lembur.jam_keluar) {
        status = "Sedang Lembur";
      } else if (lembur.jam_keluar) {
        status = "Lembur Selesai";
      }
    } else if (regular) {
      if (regular.jam_masuk && !regular.jam_keluar) {
        status = "Sedang Bekerja";
      }
      // If regular is done, status remains "Pekerjaan Selesai"
    }

    return {
      status: status,
      jam_masuk: formatTime(regular?.jam_masuk),
      jam_keluar: formatTime(regular?.jam_keluar),
      jam_masuk_lembur: formatTime(lembur?.jam_masuk),
      jam_keluar_lembur: formatTime(lembur?.jam_keluar)
    };

  } catch (error) {
    console.error("Error fetching presensi hari ini:", error);
    return null;
  }
}

export async function getRiwayatPresensi() {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id_pegawai) {
      return [];
    }

    // Get the last 30 days of presensi
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    thirtyDaysAgo.setHours(0, 0, 0, 0);

    const presensiList = await prisma.presensi.findMany({
      where: {
        id_pegawai: session.user.id_pegawai,
        tanggal_masuk: {
          gte: thirtyDaysAgo
        }
      },
      orderBy: {
        tanggal_masuk: 'desc'
      }
    });

    // Group by tanggal_masuk
    const grouped = presensiList.reduce((acc: any, curr) => {
      const dateKey = curr.tanggal_masuk.toISOString().split('T')[0];
      if (!acc[dateKey]) {
        acc[dateKey] = { regular: null, lembur: null };
      }
      if (curr.is_lembur) {
        acc[dateKey].lembur = curr;
      } else {
        acc[dateKey].regular = curr;
      }
      return acc;
    }, {});

    const formatTime = (dateStr: Date | null) => {
      if (!dateStr) return null;
      const d = new Date(dateStr);
      return `${d.getUTCHours().toString().padStart(2, '0')}:${d.getUTCMinutes().toString().padStart(2, '0')}`;
    };

    const result = Object.keys(grouped).map(dateKey => {
      const { regular, lembur } = grouped[dateKey];
      
      let status = "Selesai";
      if (lembur) {
        if (lembur.jam_masuk && !lembur.jam_keluar) status = "Sedang Lembur";
        else if (lembur.jam_keluar) status = "Lembur Selesai";
      } else if (regular) {
        if (regular.jam_masuk && !regular.jam_keluar) status = "Belum Pulang";
      }

      return {
        tanggal: dateKey,
        status: status,
        jam_masuk: formatTime(regular?.jam_masuk),
        jam_keluar: formatTime(regular?.jam_keluar),
        jam_masuk_lembur: formatTime(lembur?.jam_masuk),
        jam_keluar_lembur: formatTime(lembur?.jam_keluar)
      };
    });

    return result;

  } catch (error) {
    console.error("Error fetching riwayat presensi:", error);
    return [];
  }
}

export async function updatePresensiAdmin(payload: {
  id: number;
  jam_masuk?: string | null;
  jam_keluar?: string | null;
  keterangan?: string | null;
}) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user.role !== "admin" && session.user.role !== "manajer" && session.user.role !== "asisten_manajer")) {
      return { success: false, message: "Akses ditolak. Hanya admin/atasan yang dapat mengubah data presensi." };
    }

    const dataToUpdate: any = {};
    if (payload.jam_masuk !== undefined) {
      dataToUpdate.jam_masuk = parseTimeToDate(payload.jam_masuk);
    }
    if (payload.jam_keluar !== undefined) {
      dataToUpdate.jam_keluar = parseTimeToDate(payload.jam_keluar);
    }
    if (payload.keterangan !== undefined) {
      dataToUpdate.keterangan = payload.keterangan?.trim() || null;
    }

    await prisma.presensi.updateMany({
      where: { id: payload.id },
      data: dataToUpdate,
    });

    revalidatePath("/admin/presensi");
    revalidatePath("/admin/presensi/bulanan");
    return { success: true, message: "Data presensi berhasil diperbarui." };
  } catch (error: any) {
    console.error("Error updatePresensiAdmin:", error);
    return { success: false, message: error.message || "Gagal memperbarui presensi." };
  }
}

export async function deletePresensiAdmin(id: number) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== "admin") {
      return { success: false, message: "Akses ditolak. Hanya admin yang dapat menghapus presensi." };
    }

    const existing = await prisma.presensi.findFirst({
      where: { id },
    });

    if (!existing) {
      return { success: false, message: "Data presensi tidak ditemukan." };
    }

    // Safely archive to presensi_deleted
    try {
      await prisma.presensi_deleted.upsert({
        where: { id: existing.id },
        update: {
          id_pegawai: existing.id_pegawai,
          tanggal_masuk: existing.tanggal_masuk,
          jam_masuk: existing.jam_masuk,
          foto_masuk: existing.foto_masuk,
          tanggal_keluar: existing.tanggal_keluar,
          jam_keluar: existing.jam_keluar,
          foto_keluar: existing.foto_keluar,
          keterangan: existing.keterangan || "",
          shift: existing.shift || "",
          deleted_at: new Date(),
          deleted_by: session.user.id_pegawai ? Number(session.user.id_pegawai) : null,
        },
        create: {
          id: existing.id,
          id_pegawai: existing.id_pegawai,
          tanggal_masuk: existing.tanggal_masuk,
          jam_masuk: existing.jam_masuk,
          foto_masuk: existing.foto_masuk,
          tanggal_keluar: existing.tanggal_keluar,
          jam_keluar: existing.jam_keluar,
          foto_keluar: existing.foto_keluar,
          keterangan: existing.keterangan || "",
          shift: existing.shift || "",
          deleted_at: new Date(),
          deleted_by: session.user.id_pegawai ? Number(session.user.id_pegawai) : null,
        },
      });
    } catch (archiveErr) {
      console.warn("Could not archive to presensi_deleted, proceeding with delete:", archiveErr);
    }

    await prisma.presensi.deleteMany({
      where: { id },
    });

    revalidatePath("/admin/presensi");
    revalidatePath("/admin/presensi/bulanan");
    return { success: true, message: "Data presensi berhasil dihapus dan diarsipkan." };
  } catch (error: any) {
    console.error("Error deletePresensiAdmin:", error);
    return { success: false, message: error.message || "Gagal menghapus presensi." };
  }
}

export async function createPresensiManualAdmin(payload: {
  id_pegawai: number;
  tanggal_masuk: string;
  jam_masuk?: string | null;
  jam_keluar?: string | null;
  keterangan?: string | null;
  shift?: string | null;
}) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user.role !== "admin" && session.user.role !== "manajer")) {
      return { success: false, message: "Akses ditolak." };
    }

    if (!payload.id_pegawai || !payload.tanggal_masuk) {
      return { success: false, message: "Pegawai dan tanggal masuk wajib diisi." };
    }

    const tgl = new Date(payload.tanggal_masuk);

    await prisma.presensi.create({
      data: {
        id_pegawai: payload.id_pegawai,
        tanggal_masuk: tgl,
        jam_masuk: parseTimeToDate(payload.jam_masuk),
        jam_keluar: parseTimeToDate(payload.jam_keluar),
        keterangan: payload.keterangan || "Hadir Manual",
        shift: payload.shift || "",
        is_lembur: false,
      },
    });

    revalidatePath("/admin/presensi");
    revalidatePath("/admin/presensi/bulanan");
    return { success: true, message: "Presensi manual berhasil ditambahkan." };
  } catch (error: any) {
    console.error("Error createPresensiManualAdmin:", error);
    return { success: false, message: error.message || "Gagal menambahkan presensi manual." };
  }
}

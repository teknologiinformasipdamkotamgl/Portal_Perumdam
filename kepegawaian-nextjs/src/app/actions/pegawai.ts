"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { requireAdmin } from "@/lib/auth-guard";

export type PegawaiFullInput = {
  nama: string;
  nik: string;
  alamat?: string | null;
  ttl?: string | null;
  lahir?: string | null;
  mulai_kerja?: string | null;
  pensiun?: string | null;
  agama?: string | null;
  pendidikan?: string | null;
  golongan?: string | null;
  gol_dar?: string | null;
  jabatan?: string | null;
  bagian?: string | null;
  id_bagian?: number | null;
  id_jabatan?: number | null;
  lokasi_presensi?: string | null;
  id_lokasi?: number | null;
  tipe_jadwal?: string | null;
  id_tipe_jadwal?: number | null;
  foto?: string | null;
  ruang?: string | null;
};

function parseDate(dateStr?: string | null): Date | null {
  if (!dateStr || dateStr.trim() === "" || dateStr === "0000-00-00") return null;
  try {
    const d = new Date(dateStr);
    return isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

export async function createPegawai(data: PegawaiFullInput) {
  try {
    await requireAdmin();
    const cleanNik = data.nik.trim();
    const existing = await prisma.pegawai.findFirst({
      where: { nik: cleanNik, is_deleted: false }
    });
    if (existing) {
      return { success: false, message: "NIK sudah terdaftar!" };
    }

    // Auto-calculate pension if lahir is provided and pensiun is empty
    let pensiunDate = parseDate(data.pensiun);
    const lahirDate = parseDate(data.lahir);
    if (!pensiunDate && lahirDate) {
      pensiunDate = new Date(lahirDate);
      pensiunDate.setFullYear(pensiunDate.getFullYear() + 56);
    }

    await prisma.pegawai.create({
      data: {
        nik: cleanNik,
        nama: data.nama.trim(),
        alamat: data.alamat?.trim() || null,
        ttl: data.ttl?.trim() || null,
        lahir: lahirDate,
        mulai_kerja: parseDate(data.mulai_kerja),
        pensiun: pensiunDate,
        agama: data.agama || null,
        pendidikan: data.pendidikan?.trim() || null,
        golongan: data.golongan?.trim() || null,
        gol_dar: data.gol_dar?.trim() || null,
        jabatan: data.jabatan || null,
        bagian: data.bagian || null,
        id_bagian: data.id_bagian || null,
        id_jabatan: data.id_jabatan || null,
        lokasi_presensi: data.lokasi_presensi || null,
        id_lokasi: data.id_lokasi || null,
        tipe_jadwal: data.tipe_jadwal || "Kantor",
        id_tipe_jadwal: data.id_tipe_jadwal || null,
        foto: data.foto || null,
        ruang: data.ruang || null,
      }
    });

    revalidatePath("/admin/pegawai");
    return { success: true, message: "Pegawai berhasil ditambahkan" };
  } catch (error: any) {
    return { success: false, message: error?.message || "Terjadi kesalahan saat menambahkan pegawai" };
  }
}

export async function updatePegawai(id: number, data: PegawaiFullInput) {
  try {
    await requireAdmin();
    const cleanNik = data.nik.trim();
    
    // Check NIK uniqueness for other employees
    const existing = await prisma.pegawai.findFirst({
      where: {
        nik: cleanNik,
        is_deleted: false,
        NOT: { id: id }
      }
    });
    if (existing) {
      return { success: false, message: "NIK sudah digunakan oleh pegawai lain!" };
    }

    let pensiunDate = parseDate(data.pensiun);
    const lahirDate = parseDate(data.lahir);
    if (!pensiunDate && lahirDate) {
      pensiunDate = new Date(lahirDate);
      pensiunDate.setFullYear(pensiunDate.getFullYear() + 56);
    }

    await prisma.pegawai.update({
      where: { id },
      data: {
        nik: cleanNik,
        nama: data.nama.trim(),
        alamat: data.alamat?.trim() || null,
        ttl: data.ttl?.trim() || null,
        lahir: lahirDate,
        mulai_kerja: parseDate(data.mulai_kerja),
        pensiun: pensiunDate,
        agama: data.agama || null,
        pendidikan: data.pendidikan?.trim() || null,
        golongan: data.golongan?.trim() || null,
        gol_dar: data.gol_dar?.trim() || null,
        jabatan: data.jabatan || null,
        bagian: data.bagian || null,
        id_bagian: data.id_bagian || null,
        id_jabatan: data.id_jabatan || null,
        lokasi_presensi: data.lokasi_presensi || null,
        id_lokasi: data.id_lokasi || null,
        tipe_jadwal: data.tipe_jadwal || "Kantor",
        id_tipe_jadwal: data.id_tipe_jadwal || null,
        ...(data.foto ? { foto: data.foto } : {}),
        ruang: data.ruang || null,
      }
    });

    revalidatePath("/admin/pegawai");
    revalidatePath(`/admin/pegawai/${id}`);
    return { success: true, message: "Data pegawai berhasil diperbarui" };
  } catch (error: any) {
    return { success: false, message: error?.message || "Terjadi kesalahan saat memperbarui pegawai" };
  }
}

export async function deletePegawai(id: number) {
  try {
    await requireAdmin();
    await prisma.pegawai.update({
      where: { id },
      data: { is_deleted: true }
    });
    revalidatePath("/admin/pegawai");
    return { success: true, message: "Pegawai berhasil dihapus" };
  } catch (error: any) {
    return { success: false, message: "Gagal menghapus pegawai" };
  }
}

export async function getPegawaiUserAccount(id_pegawai: number, nik?: string) {
  try {
    await requireAdmin();
    const cleanNik = (nik || "").trim();
    let rows: any = [];
    if (cleanNik && cleanNik !== "-") {
      rows = await prisma.$queryRawUnsafe(
        "SELECT id, id_pegawai, username, role, status FROM presensi.users WHERE id_pegawai = ? OR username = ? LIMIT 1",
        id_pegawai,
        cleanNik
      );
    } else {
      rows = await prisma.$queryRawUnsafe(
        "SELECT id, id_pegawai, username, role, status FROM presensi.users WHERE id_pegawai = ? LIMIT 1",
        id_pegawai
      );
    }
    if (rows && rows.length > 0) {
      return { success: true, user: rows[0] };
    }
    return { success: true, user: null };
  } catch (error: any) {
    console.error("Error getPegawaiUserAccount:", error);
    return { success: false, message: error?.message, user: null };
  }
}

export async function resetPegawaiPassword(payload: {
  id_pegawai: number;
  mode: "nik" | "default" | "custom";
  customPassword?: string;
}) {
  try {
    await requireAdmin();
    const { id_pegawai, mode, customPassword } = payload;

    const pegawai = await prisma.pegawai.findUnique({
      where: { id: id_pegawai },
    });

    if (!pegawai) {
      return { success: false, message: "Data pegawai tidak ditemukan." };
    }

    const cleanNik = (pegawai.nik || "").trim();

    let rawPassword = "";
    if (mode === "nik") {
      if (!cleanNik || cleanNik === "-") {
        return { success: false, message: "Pegawai ini tidak memiliki NIK valid untuk dijadikan password." };
      }
      rawPassword = cleanNik;
    } else if (mode === "default") {
      rawPassword = "password123";
    } else if (mode === "custom") {
      if (!customPassword || customPassword.trim().length < 6) {
        return { success: false, message: "Password kustom minimal harus 6 karakter." };
      }
      rawPassword = customPassword.trim();
    }

    const hashedPassword = await bcrypt.hash(rawPassword, 10);

    // Cari user berdasarkan id_pegawai ATAU username = NIK
    let existingUsers: any = [];
    if (cleanNik && cleanNik !== "-") {
      existingUsers = await prisma.$queryRawUnsafe(
        "SELECT id, username, id_pegawai FROM presensi.users WHERE id_pegawai = ? OR username = ? LIMIT 1",
        id_pegawai,
        cleanNik
      );
    } else {
      existingUsers = await prisma.$queryRawUnsafe(
        "SELECT id, username, id_pegawai FROM presensi.users WHERE id_pegawai = ? LIMIT 1",
        id_pegawai
      );
    }

    if (existingUsers && existingUsers.length > 0) {
      const targetUser = existingUsers[0];
      // Pastikan password terupdate dan id_pegawai tersinkron
      await prisma.$executeRawUnsafe(
        "UPDATE presensi.users SET password = ?, status = 'Aktif', id_pegawai = ? WHERE id = ?",
        hashedPassword,
        id_pegawai,
        targetUser.id
      );

      return {
        success: true,
        message: `Password akun '${targetUser.username}' berhasil direset menjadi: ${rawPassword}`,
        username: targetUser.username,
        newPassword: rawPassword,
      };
    } else {
      const username = (cleanNik && cleanNik !== "-")
        ? cleanNik
        : `user${pegawai.id}`;

      await prisma.$executeRawUnsafe(
        "INSERT INTO presensi.users (id_pegawai, username, password, role, status) VALUES (?, ?, ?, 'pegawai', 'Aktif')",
        id_pegawai,
        username,
        hashedPassword
      );

      return {
        success: true,
        message: `Akun baru '${username}' berhasil dibuat dengan password: ${rawPassword}`,
        username,
        newPassword: rawPassword,
      };
    }
  } catch (error: any) {
    console.error("Error resetPegawaiPassword:", error);
    return { success: false, message: error?.message || "Gagal mereset password akun pegawai." };
  }
}


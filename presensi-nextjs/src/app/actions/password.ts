"use server";

import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";

export async function changeOwnPassword(payload: {
  oldPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<{ success: boolean; message: string }> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return { success: false, message: "Sesi login tidak valid. Silakan login kembali." };
    }

    const { oldPassword, newPassword, confirmPassword } = payload;

    if (!oldPassword || !newPassword || !confirmPassword) {
      return { success: false, message: "Semua kolom password wajib diisi." };
    }

    if (newPassword.length < 6) {
      return { success: false, message: "Password baru minimal 6 karakter." };
    }

    if (newPassword !== confirmPassword) {
      return { success: false, message: "Konfirmasi password baru tidak cocok." };
    }

    if (oldPassword === newPassword) {
      return { success: false, message: "Password baru tidak boleh sama dengan password lama." };
    }

    const userId = session.user.id ? parseInt(String(session.user.id), 10) : NaN;
    const idPegawai = session.user.id_pegawai ? Number(session.user.id_pegawai) : null;

    const user = !isNaN(userId)
      ? await prisma.users.findUnique({ where: { id: userId } })
      : idPegawai
      ? await prisma.users.findFirst({ where: { id_pegawai: idPegawai } })
      : null;

    if (!user || !user.password) {
      return { success: false, message: "Akun pengguna tidak ditemukan." };
    }

    const isOldValid = await bcrypt.compare(oldPassword, user.password);
    if (!isOldValid) {
      return { success: false, message: "Password lama tidak sesuai." };
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await prisma.users.update({
      where: { id: user.id },
      data: { password: hashedPassword },
    });

    return {
      success: true,
      message: "Password berhasil diperbarui. Gunakan password baru saat login berikutnya.",
    };
  } catch (error: any) {
    console.error("Error changeOwnPassword:", error);
    return { success: false, message: error?.message || "Gagal mengubah password." };
  }
}

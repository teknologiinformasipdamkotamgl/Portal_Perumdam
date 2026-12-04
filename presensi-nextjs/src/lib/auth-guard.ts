import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { prismaKep } from "@/lib/prisma";

export async function requireSession() {
  const session = await getServerSession(authOptions);
  if (!session || !session.user) {
    throw new Error("Autentikasi diperlukan. Silakan login terlebih dahulu.");
  }
  return session;
}

export async function requireAdmin() {
  const session = await requireSession();
  const role = (session.user.role || "").toLowerCase();
  if (role !== "admin" && role !== "superadmin") {
    throw new Error("Akses ditolak: Hanya Admin yang diizinkan.");
  }
  return session;
}

export async function requireLeaderOrAdmin() {
  const session = await requireSession();
  const role = (session.user.role || "").toLowerCase();

  let pegawai: any = null;
  if (session.user.id_pegawai) {
    pegawai = await prismaKep.pegawai.findUnique({
      where: { id: Number(session.user.id_pegawai) },
    });
  }

  const isRoleLeader =
    role === "admin" ||
    role === "superadmin" ||
    role === "manajer" ||
    role === "asisten_manajer";

  if (isRoleLeader) {
    return { session, pegawai };
  }

  let isKepala = false;
  if (pegawai?.id_jabatan) {
    const jab = await prismaKep.jabatan.findUnique({
      where: { id: pegawai.id_jabatan },
    });
    if (jab?.is_kepala) {
      isKepala = true;
    }
  }

  const jabatanName = (pegawai?.jabatan || "").toLowerCase();
  const isJobLeader =
    isKepala ||
    jabatanName.includes("manajer") ||
    jabatanName.includes("direktur") ||
    jabatanName.includes("ketua") ||
    jabatanName.includes("kepala");

  if (!isJobLeader) {
    throw new Error("Akses ditolak: Anda tidak memiliki otoritas atasan atau admin.");
  }

  return { session, pegawai };
}

export function isAdminRole(role?: string | null): boolean {
  const r = (role || "").toLowerCase();
  return r === "admin" || r === "superadmin";
}

export async function assertCanManageTargets(targetPegawaiIds: number[]) {
  const { session, pegawai: caller } = await requireLeaderOrAdmin();
  const role = (session.user.role || "").toLowerCase();

  if (isAdminRole(role)) {
    return { session, caller };
  }

  const callerId = Number(session.user.id_pegawai);
  if (!caller || !callerId) {
    throw new Error("Data kepegawaian atasan tidak ditemukan.");
  }

  const uniqueIds = Array.from(new Set(targetPegawaiIds.map(Number)));
  if (uniqueIds.includes(callerId)) {
    throw new Error("Tidak diizinkan menyetujui atau menugaskan diri sendiri.");
  }

  const jabatanName = (caller.jabatan || "").toLowerCase();
  if (jabatanName.includes("direktur")) {
    return { session, caller };
  }

  const targets = await prismaKep.pegawai.findMany({
    where: { id: { in: uniqueIds }, is_deleted: false },
    select: { id: true, bagian: true },
  });

  if (targets.length !== uniqueIds.length) {
    throw new Error("Sebagian pegawai target tidak ditemukan.");
  }

  for (const target of targets) {
    if (jabatanName.includes("asisten manajer") || role === "asisten_manajer") {
      if (target.bagian !== caller.bagian) {
        throw new Error("Akses ditolak: Pegawai berada di luar sub-bagian Anda.");
      }
    } else if (jabatanName.includes("manajer") || role === "manajer") {
      const divPrefix = caller.bagian?.split(".")[0];
      const targetPrefix = target.bagian?.split(".")[0];
      if (!divPrefix || targetPrefix !== divPrefix) {
        throw new Error("Akses ditolak: Pegawai berada di luar divisi Anda.");
      }
    } else {
      if (caller.bagian && target.bagian !== caller.bagian) {
        throw new Error("Akses ditolak: Pegawai berada di luar unit kerja Anda.");
      }
    }
  }

  return { session, caller };
}

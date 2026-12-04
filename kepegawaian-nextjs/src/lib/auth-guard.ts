import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";

export async function requireAdmin() {
  const session = await getServerSession(authOptions);
  if (!session || !session.user) {
    throw new Error("Autentikasi diperlukan. Silakan login terlebih dahulu.");
  }
  const role = (session.user.role || "").toLowerCase();
  if (role !== "admin" && role !== "superadmin") {
    throw new Error("Akses ditolak: Hanya Admin yang diizinkan.");
  }
  return session;
}


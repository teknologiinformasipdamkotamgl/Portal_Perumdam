import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../[...nextauth]/route";
import { prisma } from "@/lib/prisma";
import { ensurePasskeysTable } from "@/lib/webauthn";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await ensurePasskeysTable();
    const userId = parseInt(session.user.id, 10);
    const items = await prisma.user_passkeys.findMany({
      where: { user_id: userId },
      select: {
        id: true,
        device_name: true,
        created_at: true,
      },
      orderBy: { created_at: "desc" },
    });
    return NextResponse.json(items);
  } catch (err) {
    console.error("GET /api/auth/passkey error:", err);
    return NextResponse.json({ error: "Gagal memuat daftar perangkat biometrik" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await ensurePasskeysTable();
    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get("id") || "", 10);
    if (Number.isNaN(id)) {
      return NextResponse.json({ error: "ID tidak valid" }, { status: 400 });
    }

    const userId = parseInt(session.user.id, 10);
    await prisma.user_passkeys.deleteMany({
      where: { id, user_id: userId },
    });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/auth/passkey error:", err);
    return NextResponse.json({ error: "Gagal menghapus perangkat biometrik" }, { status: 500 });
  }
}

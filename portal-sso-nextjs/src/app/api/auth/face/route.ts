import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../[...nextauth]/route";
import { prisma } from "@/lib/prisma";
import { ensureFaceTable, isValidDescriptor } from "@/lib/face-auth";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await ensureFaceTable();
    const userId = parseInt(session.user.id, 10);
    const face = await prisma.user_faces.findUnique({
      where: { user_id: userId },
      select: { id: true, updated_at: true },
    });
    return NextResponse.json({
      registered: Boolean(face),
      updatedAt: face?.updated_at ?? null,
    });
  } catch (err) {
    console.error("GET /api/auth/face error:", err);
    return NextResponse.json({ error: "Gagal memeriksa status wajah" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Silakan login terlebih dahulu" }, { status: 401 });
  }

  try {
    await ensureFaceTable();
    const body = await request.json();
    if (!isValidDescriptor(body.descriptor)) {
      return NextResponse.json({ error: "Data vektor wajah tidak valid" }, { status: 400 });
    }

    const userId = parseInt(session.user.id, 10);
    const descriptorJson = JSON.stringify(body.descriptor);

    await prisma.user_faces.upsert({
      where: { user_id: userId },
      update: { descriptor_json: descriptorJson },
      create: { user_id: userId, descriptor_json: descriptorJson },
    });

    return NextResponse.json({ registered: true });
  } catch (err) {
    console.error("POST /api/auth/face error:", err);
    return NextResponse.json({ error: "Gagal menyimpan data wajah" }, { status: 500 });
  }
}

export async function DELETE() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await ensureFaceTable();
    const userId = parseInt(session.user.id, 10);
    await prisma.user_faces.deleteMany({ where: { user_id: userId } });
    return NextResponse.json({ registered: false });
  } catch (err) {
    console.error("DELETE /api/auth/face error:", err);
    return NextResponse.json({ error: "Gagal menghapus data wajah" }, { status: 500 });
  }
}

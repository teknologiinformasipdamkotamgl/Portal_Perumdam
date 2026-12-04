import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../../../api/auth/[...nextauth]/route";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";

export async function GET() {
  const session = await getServerSession(authOptions);
  
  if (!session || !["admin", "superadmin"].includes(session.user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const users = await prisma.users.findMany({
      select: {
        id: true,
        id_pegawai: true,
        username: true,
        status: true,
        role: true,
        ruang: true,
      },
      orderBy: { id: 'desc' }
    });
    return NextResponse.json(users);
  } catch (error) {
    return NextResponse.json({ error: "Gagal mengambil data user" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  
  if (!session || !["admin", "superadmin"].includes(session.user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const data = await request.json();
    const { username, password, role, status, id_pegawai } = data;

    if (!username || !password || !role) {
      return NextResponse.json({ error: "Username, password, dan role harus diisi" }, { status: 400 });
    }

    const existingUser = await prisma.users.findFirst({
      where: { username }
    });

    if (existingUser) {
      return NextResponse.json({ error: "Username sudah digunakan" }, { status: 400 });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await prisma.users.create({
      data: {
        username,
        password: hashedPassword,
        role,
        status: status || "Aktif",
        id_pegawai: id_pegawai ? parseInt(id_pegawai) : null,
      }
    });

    return NextResponse.json({ message: "User berhasil dibuat", id: newUser.id }, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Gagal membuat user" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../../../api/auth/[...nextauth]/route";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  
  if (!session || !["admin", "superadmin"].includes(session.user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const modules = await prisma.modules.findMany({
      include: {
        role_module_access: true
      },
      orderBy: { id: 'asc' }
    });
    return NextResponse.json(modules);
  } catch (error) {
    return NextResponse.json({ error: "Gagal mengambil data modul" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  
  if (!session || !["admin", "superadmin"].includes(session.user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const data = await request.json();
    const { nama_modul, kode_modul, url, icon, roles } = data;

    if (!nama_modul || !kode_modul || !url) {
      return NextResponse.json({ error: "Nama, kode, dan URL modul harus diisi" }, { status: 400 });
    }

    const newModule = await prisma.modules.create({
      data: {
        nama_modul,
        kode_modul,
        url,
        icon,
        // Create role assignments if roles array is provided
        role_module_access: roles && roles.length > 0 ? {
          create: roles.map((role: string) => ({ role }))
        } : undefined
      },
      include: {
        role_module_access: true
      }
    });

    return NextResponse.json({ message: "Modul berhasil dibuat", module: newModule }, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Gagal membuat modul" }, { status: 500 });
  }
}

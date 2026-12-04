import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../../../../api/auth/[...nextauth]/route";
import { prisma } from "@/lib/prisma";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  
  if (!session || !["admin", "superadmin"].includes(session.user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const data = await request.json();
    const { nama_modul, kode_modul, url, icon, roles } = data;
    const { id } = await params; const moduleId = parseInt(id);

    // Update module data
    await prisma.modules.update({
      where: { id: moduleId },
      data: {
        nama_modul,
        kode_modul,
        url,
        icon,
      },
    });

    // Handle role assignments if roles array is provided
    if (roles !== undefined) {
      // Delete existing roles
      await prisma.role_module_access.deleteMany({
        where: { id_modul: moduleId }
      });

      // Insert new roles
      if (roles.length > 0) {
        await prisma.role_module_access.createMany({
          data: roles.map((role: string) => ({
            role,
            id_modul: moduleId
          }))
        });
      }
    }

    return NextResponse.json({ message: "Modul berhasil diperbarui" });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Gagal memperbarui modul" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  
  if (!session || !["admin", "superadmin"].includes(session.user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params; const moduleId = parseInt(id);
    await prisma.modules.delete({
      where: { id: moduleId },
    });

    return NextResponse.json({ message: "Modul berhasil dihapus" });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Gagal menghapus modul" }, { status: 500 });
  }
}

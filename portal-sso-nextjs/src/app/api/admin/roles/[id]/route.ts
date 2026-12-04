import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../../../../api/auth/[...nextauth]/route";
import { prisma } from "@/lib/prisma";
import { ensureRolesInitialized, normalizeRoleCode, PROTECTED_ROLE_CODES } from "@/lib/roles";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session || !["admin", "superadmin"].includes(session.user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await ensureRolesInitialized();

    const { id } = await params;
    const roleId = parseInt(id, 10);
    if (Number.isNaN(roleId)) {
      return NextResponse.json({ error: "ID role tidak valid" }, { status: 400 });
    }

    const existing = await prisma.roles.findUnique({ where: { id: roleId } });
    if (!existing) {
      return NextResponse.json({ error: "Role tidak ditemukan" }, { status: 404 });
    }

    const body = await request.json();
    const nama_role = String(body.nama_role || "").trim();
    const deskripsi = body.deskripsi ? String(body.deskripsi).trim() : null;
    const requestedCode = body.kode_role ? normalizeRoleCode(String(body.kode_role)) : existing.kode_role;

    if (!nama_role || !requestedCode) {
      return NextResponse.json({ error: "Kode role dan nama role wajib diisi" }, { status: 400 });
    }

    if (PROTECTED_ROLE_CODES.has(existing.kode_role) && requestedCode !== existing.kode_role) {
      return NextResponse.json(
        { error: `Kode role sistem "${existing.kode_role}" tidak boleh diubah` },
        { status: 400 }
      );
    }

    if (requestedCode !== existing.kode_role) {
      const duplicate = await prisma.roles.findUnique({ where: { kode_role: requestedCode } });
      if (duplicate) {
        return NextResponse.json({ error: `Kode role "${requestedCode}" sudah digunakan` }, { status: 400 });
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (requestedCode !== existing.kode_role) {
        await tx.users.updateMany({
          where: { role: existing.kode_role },
          data: { role: requestedCode },
        });
        await tx.role_module_access.updateMany({
          where: { role: existing.kode_role },
          data: { role: requestedCode },
        });
      }

      return tx.roles.update({
        where: { id: roleId },
        data: { kode_role: requestedCode, nama_role, deskripsi },
      });
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PUT /api/admin/roles/[id] error:", error);
    return NextResponse.json({ error: "Gagal memperbarui role" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session || !["admin", "superadmin"].includes(session.user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await ensureRolesInitialized();

    const { id } = await params;
    const roleId = parseInt(id, 10);
    if (Number.isNaN(roleId)) {
      return NextResponse.json({ error: "ID role tidak valid" }, { status: 400 });
    }

    const existing = await prisma.roles.findUnique({ where: { id: roleId } });
    if (!existing) {
      return NextResponse.json({ error: "Role tidak ditemukan" }, { status: 404 });
    }

    if (PROTECTED_ROLE_CODES.has(existing.kode_role)) {
      return NextResponse.json(
        { error: `Role sistem "${existing.kode_role}" tidak dapat dihapus` },
        { status: 400 }
      );
    }

    const usedByUsers = await prisma.users.count({ where: { role: existing.kode_role } });
    if (usedByUsers > 0) {
      return NextResponse.json(
        { error: `Role "${existing.kode_role}" masih dipakai oleh ${usedByUsers} pengguna` },
        { status: 400 }
      );
    }

    await prisma.$transaction([
      prisma.role_module_access.deleteMany({ where: { role: existing.kode_role } }),
      prisma.roles.delete({ where: { id: roleId } }),
    ]);

    return NextResponse.json({ message: "Role berhasil dihapus" });
  } catch (error) {
    console.error("DELETE /api/admin/roles/[id] error:", error);
    return NextResponse.json({ error: "Gagal menghapus role" }, { status: 500 });
  }
}

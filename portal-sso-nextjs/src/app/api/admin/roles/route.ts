import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../../../api/auth/[...nextauth]/route";
import { prisma } from "@/lib/prisma";
import { ensureRolesInitialized, normalizeRoleCode } from "@/lib/roles";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session || !["admin", "superadmin"].includes(session.user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await ensureRolesInitialized();

    const [roles, userCounts, moduleCounts] = await Promise.all([
      prisma.roles.findMany({ orderBy: { id: "asc" } }),
      prisma.users.groupBy({
        by: ["role"],
        _count: { id: true },
      }),
      prisma.role_module_access.groupBy({
        by: ["role"],
        _count: { id: true },
      }),
    ]);

    const userCountMap = new Map(userCounts.map((u) => [u.role || "", u._count.id]));
    const moduleCountMap = new Map(moduleCounts.map((m) => [m.role, m._count.id]));

    const enriched = roles.map((r) => ({
      ...r,
      userCount: userCountMap.get(r.kode_role) ?? 0,
      moduleCount: moduleCountMap.get(r.kode_role) ?? 0,
    }));

    return NextResponse.json(enriched);
  } catch (error) {
    console.error("GET /api/admin/roles error:", error);
    return NextResponse.json({ error: "Gagal mengambil data role" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session || !["admin", "superadmin"].includes(session.user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await ensureRolesInitialized();

    const body = await request.json();
    const kode_role = normalizeRoleCode(String(body.kode_role || ""));
    const nama_role = String(body.nama_role || "").trim();
    const deskripsi = body.deskripsi ? String(body.deskripsi).trim() : null;

    if (!kode_role || !nama_role) {
      return NextResponse.json(
        { error: "Kode role dan nama role wajib diisi (kode hanya huruf kecil, angka, _ atau -)" },
        { status: 400 }
      );
    }

    const existing = await prisma.roles.findUnique({ where: { kode_role } });
    if (existing) {
      return NextResponse.json({ error: `Role "${kode_role}" sudah ada` }, { status: 400 });
    }

    const created = await prisma.roles.create({
      data: { kode_role, nama_role, deskripsi },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/roles error:", error);
    return NextResponse.json({ error: "Gagal membuat role baru" }, { status: 500 });
  }
}

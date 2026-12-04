import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json(
        { authenticated: false, error: "Autentikasi diperlukan" },
        { status: 401 }
      );
    }

    const role = String(session.user.role || "").toLowerCase();
    const moduleCode = request.nextUrl.searchParams.get("module")?.trim().toLowerCase();

    if (moduleCode && role !== "admin" && role !== "superadmin") {
      const mod = await prisma.modules.findFirst({
        where: { kode_modul: moduleCode },
        include: { role_module_access: true },
      });

      if (mod && mod.role_module_access.length > 0) {
        const hasAccess = mod.role_module_access.some(
          (access) => access.role.toLowerCase() === role
        );
        if (!hasAccess) {
          return NextResponse.json(
            { authenticated: true, authorized: false, error: "Akses modul ditolak" },
            { status: 403 }
          );
        }
      }
    }

    const response = NextResponse.json({
      authenticated: true,
      authorized: true,
      user: {
        id: session.user.id,
        username: session.user.username,
        name: session.user.name,
        role,
      },
    });

    response.headers.set("X-SSO-User", String(session.user.username || ""));
    response.headers.set("X-SSO-Role", role);
    return response;
  } catch (error) {
    console.error("GET /api/auth/verify error:", error);
    return NextResponse.json(
      { authenticated: false, error: "Gagal memverifikasi sesi" },
      { status: 500 }
    );
  }
}

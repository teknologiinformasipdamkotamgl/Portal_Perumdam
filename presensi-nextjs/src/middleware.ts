import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const { pathname, search, basePath } = request.nextUrl;
  const cleanPath =
    basePath && pathname.startsWith(basePath)
      ? pathname.slice(basePath.length) || "/"
      : pathname;

  if (
    cleanPath.startsWith("/_next") ||
    cleanPath.startsWith("/favicon.ico") ||
    cleanPath.startsWith("/api/auth") ||
    cleanPath.startsWith("/api/internal") ||
    cleanPath.includes(".")
  ) {
    return NextResponse.next();
  }

  const sessionToken =
    request.cookies.get("next-auth.session-token")?.value ||
    request.cookies.get("__Secure-next-auth.session-token")?.value;

  if (!sessionToken) {
    if (cleanPath.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Autentikasi diperlukan. Silakan login melalui Portal SSO." },
        { status: 401 }
      );
    }

    const portalUrl = process.env.PORTAL_URL || process.env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:3000";
    const appUrl = (process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_PRESENSI_URL || "http://localhost:3001").replace(/\/+$/, "");
    const callbackUrl = encodeURIComponent(`${appUrl}${cleanPath}${search}`);
    return NextResponse.redirect(`${portalUrl}/login?callbackUrl=${callbackUrl}`);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/pegawai/:path*",
    "/api/admin/:path*",
    "/api/pengajuan/:path*",
    "/api/absen/:path*",
  ],
};


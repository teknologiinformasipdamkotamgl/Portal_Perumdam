import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  verifySessionCookie,
  verifyNextAuthCookie,
  verifyInternalApiKey,
} from "@/lib/session-token";

const AUTH_COOKIE_NAME = "auth_session";

export async function middleware(request: NextRequest) {
  const { pathname: rawPathname, search, basePath } = request.nextUrl;
  const pathname =
    basePath && rawPathname.startsWith(basePath)
      ? rawPathname.slice(basePath.length) || "/"
      : rawPathname;

  // Lewati file statis internal Next.js dan favicon
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon.ico") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  const sessionCookie = request.cookies.get(AUTH_COOKIE_NAME);
  const plainNextAuthCookie = request.cookies.get("next-auth.session-token");
  const secureNextAuthCookie = request.cookies.get(
    "__Secure-next-auth.session-token",
  );
  const nextAuthCookie = plainNextAuthCookie || secureNextAuthCookie;
  const nextAuthCookieName = plainNextAuthCookie
    ? "next-auth.session-token"
    : "__Secure-next-auth.session-token";

  let sessionUser: { id: string; role: string } | null = null;

  // 1. Prioritaskan sesi Portal SSO (next-auth.session-token) agar pergantian akun di Portal langsung tersinkronisasi
  if (nextAuthCookie?.value) {
    const decoded = await verifyNextAuthCookie(
      nextAuthCookie.value,
      nextAuthCookieName,
    );
    if (decoded) {
      const ssoRole = String(decoded.role || "").toLowerCase();
      sessionUser = {
        id: String(decoded.sub || decoded.id || decoded.email || "sso"),
        role:
          ssoRole === "admin" || ssoRole === "superadmin"
            ? "ADMIN"
            : ssoRole.toUpperCase(),
      };
    }
  }

  // 2. Fallback ke cookie auth_session lokal TTE jika tidak ada sesi SSO aktif
  if (!sessionUser?.id && sessionCookie?.value) {
    const verified = await verifySessionCookie(sessionCookie.value);
    if (verified) {
      sessionUser = { id: verified.id, role: verified.role };
    }
  }

  const isAuthenticated = Boolean(sessionUser?.id);
  const isAuthPage =
    pathname === "/login" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password" ||
    pathname === "/verify" ||
    pathname.startsWith("/verify/");

  const portalUrl = process.env.PORTAL_URL || process.env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:3000";
  const appUrl = (process.env.APP_URL || process.env.NEXT_PUBLIC_TETE_URL || "http://localhost:3003").replace(/\/+$/, "");

  // Jika mengakses /login di modul TTE, teruskan ke Portal SSO Terpusat
  if (pathname === "/login") {
    if (isAuthenticated) {
      const homeUrl = request.nextUrl.clone();
      homeUrl.pathname = "/";
      return NextResponse.redirect(homeUrl);
    }
    const callbackUrl = encodeURIComponent(appUrl);
    return NextResponse.redirect(`${portalUrl}/login?callbackUrl=${callbackUrl}`);
  }

  if (isAuthPage) {
    return NextResponse.next();
  }

  // Endpoint internal dokumen (SPKL, Cuti, Pending Count) boleh diakses dengan x-internal-api-key yang valid atau sesi terautentikasi
  if (
    pathname.startsWith("/api/documents/spkl") ||
    pathname.startsWith("/api/documents/cuti") ||
    pathname.startsWith("/api/documents/pending-count")
  ) {
    if (verifyInternalApiKey(request.headers) || isAuthenticated) {
      return NextResponse.next();
    }
    return NextResponse.json(
      {
        success: false,
        error: "Autentikasi atau kunci API internal diperlukan.",
      },
      { status: 401 },
    );
  }

  // Endpoint auth tetap publik
  const isPublicApi = pathname.startsWith("/api/auth");

  if (!isAuthenticated && !isAuthPage && !isPublicApi) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Autentikasi diperlukan. Silakan login terlebih dahulu melalui Portal SSO.",
        },
        { status: 401 },
      );
    }
    const callbackUrl = encodeURIComponent(`${appUrl}${pathname}${search}`);
    return NextResponse.redirect(`${portalUrl}/login?callbackUrl=${callbackUrl}`);
  }

  // Batasan RBAC: Halaman /users hanya boleh diakses oleh ADMIN (note: role verified on server page/API as well if SSO cookie only)
  if (pathname.startsWith("/users")) {
    if (sessionUser && sessionUser.role !== "ADMIN") {
      const forbiddenUrl = request.nextUrl.clone();
      forbiddenUrl.pathname = "/";
      forbiddenUrl.searchParams.set("error", "forbidden");
      return NextResponse.redirect(forbiddenUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

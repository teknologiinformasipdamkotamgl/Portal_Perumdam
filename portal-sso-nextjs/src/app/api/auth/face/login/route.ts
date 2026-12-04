import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureFaceTable, euclideanDistance, isValidDescriptor } from "@/lib/face-auth";
import { signWebAuthnPayload } from "@/lib/webauthn";

const FACE_MATCH_THRESHOLD = 0.46;
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 10;
const faceAttemptStore = new Map<string, number[]>();

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const timestamps = (faceAttemptStore.get(key) || []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (timestamps.length >= RATE_LIMIT_MAX_ATTEMPTS) {
    faceAttemptStore.set(key, timestamps);
    return true;
  }
  timestamps.push(now);
  faceAttemptStore.set(key, timestamps);
  return false;
}

export async function POST(request: Request) {
  try {
    const forwardedFor = request.headers.get("x-forwarded-for") || "";
    const clientIp = forwardedFor.split(",")[0].trim() || request.headers.get("x-real-ip") || "unknown";
    if (isRateLimited(`ip:${clientIp}`)) {
      return NextResponse.json(
        { error: "Terlalu banyak percobaan login wajah. Silakan coba lagi dalam beberapa menit." },
        { status: 429, headers: { "Retry-After": "300" } }
      );
    }

    await ensureFaceTable();
    const body = await request.json();
    if (!isValidDescriptor(body.descriptor)) {
      return NextResponse.json({ error: "Data wajah tidak valid" }, { status: 400 });
    }

    const username = typeof body.username === "string" ? body.username.trim() : "";
    if (username && isRateLimited(`user:${username.toLowerCase()}`)) {
      return NextResponse.json(
        { error: "Terlalu banyak percobaan untuk akun ini. Silakan coba lagi nanti." },
        { status: 429, headers: { "Retry-After": "300" } }
      );
    }

    let candidateUserIds: number[] | null = null;
    if (username) {
      const targetUser = await prisma.users.findFirst({
        where: { username, status: "Aktif" },
        select: { id: true },
      });
      if (!targetUser) {
        return NextResponse.json({ error: "Pengguna tidak ditemukan atau belum aktif" }, { status: 404 });
      }
      candidateUserIds = [targetUser.id];
    }

    const faces = await prisma.user_faces.findMany({
      where: candidateUserIds ? { user_id: { in: candidateUserIds } } : undefined,
      select: { user_id: true, descriptor_json: true },
    });

    if (faces.length === 0) {
      return NextResponse.json(
        { error: "Belum ada wajah yang terdaftar. Login pakai password lalu daftarkan wajah di Portal." },
        { status: 404 }
      );
    }

    let bestUserId: number | null = null;
    let bestDistance = Infinity;

    for (const face of faces) {
      try {
        const stored = JSON.parse(face.descriptor_json);
        if (!isValidDescriptor(stored)) continue;
        const dist = euclideanDistance(body.descriptor, stored);
        if (dist < bestDistance) {
          bestDistance = dist;
          bestUserId = face.user_id;
        }
      } catch {}
    }

    if (!bestUserId || bestDistance > FACE_MATCH_THRESHOLD) {
      return NextResponse.json(
        { error: "Wajah tidak cocok atau belum terdaftar. Pastikan pencahayaan cukup." },
        { status: 401 }
      );
    }

    const user = await prisma.users.findUnique({
      where: { id: bestUserId },
      select: { id: true, username: true, status: true },
    });

    if (!user || user.status !== "Aktif") {
      return NextResponse.json({ error: "Akun tidak aktif" }, { status: 403 });
    }

    const passkeyToken = signWebAuthnPayload(
      { userId: user.id, kind: "face-login" },
      60
    );

    return NextResponse.json({
      verified: true,
      username: user.username,
      passkeyToken,
    });
  } catch (err) {
    console.error("POST /api/auth/face/login error:", err);
    return NextResponse.json({ error: "Gagal memverifikasi wajah" }, { status: 500 });
  }
}

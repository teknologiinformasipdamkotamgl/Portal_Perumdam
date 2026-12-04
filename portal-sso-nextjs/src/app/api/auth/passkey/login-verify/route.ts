import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyAuthenticationResponse } from "@simplewebauthn/server";
import { prisma } from "@/lib/prisma";
import {
  ensurePasskeysTable,
  getRpConfig,
  signWebAuthnPayload,
  verifyWebAuthnPayload,
} from "@/lib/webauthn";

export async function POST(request: Request) {
  try {
    await ensurePasskeysTable();
    const cookieStore = await cookies();
    const challengeCookie = cookieStore.get("webauthn_auth_challenge")?.value;
    if (!challengeCookie) {
      return NextResponse.json({ error: "Sesi verifikasi kedaluwarsa, silakan coba lagi" }, { status: 400 });
    }

    const parsedChallenge = verifyWebAuthnPayload<{ challenge: string; kind: string }>(
      challengeCookie
    );
    if (!parsedChallenge || parsedChallenge.kind !== "auth") {
      return NextResponse.json({ error: "Challenge login tidak valid" }, { status: 400 });
    }

    const body = await request.json();
    const credentialId = body?.id;
    if (!credentialId || typeof credentialId !== "string") {
      return NextResponse.json({ error: "Kredensial biometrik tidak valid" }, { status: 400 });
    }

    const passkey = await prisma.user_passkeys.findUnique({
      where: { credential_id: credentialId },
    });
    if (!passkey) {
      return NextResponse.json(
        { error: "Perangkat ini belum terdaftar. Silakan login pakai password lalu aktifkan Biometrik." },
        { status: 404 }
      );
    }

    const user = await prisma.users.findUnique({
      where: { id: passkey.user_id },
      select: { id: true, status: true },
    });
    if (!user || user.status !== "Aktif") {
      return NextResponse.json({ error: "Akun tidak ditemukan atau belum aktif" }, { status: 403 });
    }

    const { rpID, origin } = getRpConfig(request);
    const verification = await verifyAuthenticationResponse({
      response: body,
      expectedChallenge: parsedChallenge.challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: false,
      authenticator: {
        credentialID: passkey.credential_id,
        credentialPublicKey: new Uint8Array(passkey.public_key),
        counter: Number(passkey.counter),
        transports: passkey.transports ? (JSON.parse(passkey.transports) as AuthenticatorTransport[]) : undefined,
      },
    });

    if (!verification.verified) {
      return NextResponse.json({ error: "Verifikasi biometrik gagal" }, { status: 401 });
    }

    await prisma.user_passkeys.update({
      where: { id: passkey.id },
      data: { counter: BigInt(verification.authenticationInfo.newCounter) },
    });

    const passkeyToken = signWebAuthnPayload(
      { userId: user.id, kind: "passkey-login" },
      60
    );

    const res = NextResponse.json({ verified: true, passkeyToken });
    res.cookies.delete("webauthn_auth_challenge");
    return res;
  } catch (err) {
    console.error("login-verify error:", err);
    return NextResponse.json({ error: "Gagal memverifikasi login biometrik" }, { status: 500 });
  }
}

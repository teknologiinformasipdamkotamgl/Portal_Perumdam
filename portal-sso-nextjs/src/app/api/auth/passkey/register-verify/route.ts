import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getServerSession } from "next-auth/next";
import { verifyRegistrationResponse } from "@simplewebauthn/server";
import { authOptions } from "../../[...nextauth]/route";
import { prisma } from "@/lib/prisma";
import { ensurePasskeysTable, getRpConfig, verifyWebAuthnPayload } from "@/lib/webauthn";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Silakan login terlebih dahulu" }, { status: 401 });
  }

  try {
    await ensurePasskeysTable();
    const cookieStore = await cookies();
    const challengeCookie = cookieStore.get("webauthn_reg_challenge")?.value;
    if (!challengeCookie) {
      return NextResponse.json({ error: "Sesi registrasi kedaluwarsa, silakan coba lagi" }, { status: 400 });
    }

    const parsedChallenge = verifyWebAuthnPayload<{ challenge: string; userId: number; kind: string }>(
      challengeCookie
    );
    const userId = parseInt(session.user.id, 10);
    if (!parsedChallenge || parsedChallenge.kind !== "reg" || parsedChallenge.userId !== userId) {
      return NextResponse.json({ error: "Challenge registrasi tidak valid" }, { status: 400 });
    }

    const body = await request.json();
    const { rpID, origin } = getRpConfig(request);

    const verification = await verifyRegistrationResponse({
      response: body.response,
      expectedChallenge: parsedChallenge.challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: false,
    });

    if (!verification.verified || !verification.registrationInfo) {
      return NextResponse.json({ error: "Verifikasi biometrik gagal" }, { status: 400 });
    }

    const { credentialID, credentialPublicKey, counter } = verification.registrationInfo;
    const transports = Array.isArray(body.response?.response?.transports)
      ? JSON.stringify(body.response.response.transports)
      : null;

    const deviceName = String(body.deviceName || "Perangkat Biometrik").slice(0, 100);

    await prisma.user_passkeys.create({
      data: {
        user_id: userId,
        credential_id: credentialID,
        public_key: Buffer.from(credentialPublicKey),
        counter: BigInt(counter),
        transports,
        device_name: deviceName,
      },
    });

    const res = NextResponse.json({ verified: true });
    res.cookies.delete("webauthn_reg_challenge");
    return res;
  } catch (err) {
    console.error("register-verify error:", err);
    return NextResponse.json({ error: "Gagal menyimpan perangkat biometrik" }, { status: 500 });
  }
}

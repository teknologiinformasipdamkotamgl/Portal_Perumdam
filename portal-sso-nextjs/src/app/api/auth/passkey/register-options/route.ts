import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { generateRegistrationOptions } from "@simplewebauthn/server";
import { authOptions } from "../../[...nextauth]/route";
import { prisma } from "@/lib/prisma";
import { ensurePasskeysTable, getRpConfig, signWebAuthnPayload } from "@/lib/webauthn";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.name) {
    return NextResponse.json({ error: "Silakan login terlebih dahulu" }, { status: 401 });
  }

  try {
    await ensurePasskeysTable();
    const userId = parseInt(session.user.id, 10);
    const { rpName, rpID, origin } = getRpConfig(request);

    const existingPasskeys = await prisma.user_passkeys.findMany({
      where: { user_id: userId },
      select: { credential_id: true, transports: true },
    });

    const options = await generateRegistrationOptions({
      rpName,
      rpID,
      userName: session.user.name,
      userDisplayName: session.user.name,
      attestationType: "none",
      excludeCredentials: existingPasskeys.map((pk) => ({
        id: pk.credential_id,
        transports: pk.transports ? (JSON.parse(pk.transports) as AuthenticatorTransport[]) : undefined,
      })),
      authenticatorSelection: {
        residentKey: "required",
        userVerification: "preferred",
      },
    });

    const challengeToken = signWebAuthnPayload(
      { challenge: options.challenge, userId, kind: "reg" },
      300
    );

    const res = NextResponse.json(options);
    res.cookies.set("webauthn_reg_challenge", challengeToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: origin.startsWith("https://"),
      path: "/",
      maxAge: 300,
    });
    return res;
  } catch (err) {
    console.error("register-options error:", err);
    return NextResponse.json({ error: "Gagal menyiapkan registrasi biometrik" }, { status: 500 });
  }
}

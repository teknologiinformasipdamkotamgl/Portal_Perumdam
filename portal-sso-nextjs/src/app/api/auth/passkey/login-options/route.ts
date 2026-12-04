import { NextResponse } from "next/server";
import { generateAuthenticationOptions } from "@simplewebauthn/server";
import { prisma } from "@/lib/prisma";
import { ensurePasskeysTable, getRpConfig, signWebAuthnPayload } from "@/lib/webauthn";

export async function POST(request: Request) {
  try {
    await ensurePasskeysTable();
    const body = await request.json().catch(() => ({}));
    const username = typeof body.username === "string" ? body.username.trim() : "";
    const { rpID, origin } = getRpConfig(request);

    let allowCredentials: { id: string; transports?: AuthenticatorTransport[] }[] | undefined;

    if (username) {
      const user = await prisma.users.findFirst({
        where: { username },
        select: { id: true, status: true },
      });
      if (user && user.status === "Aktif") {
        const passkeys = await prisma.user_passkeys.findMany({
          where: { user_id: user.id },
          select: { credential_id: true, transports: true },
        });
        if (passkeys.length > 0) {
          allowCredentials = passkeys.map((pk) => ({
            id: pk.credential_id,
            transports: pk.transports ? (JSON.parse(pk.transports) as AuthenticatorTransport[]) : undefined,
          }));
        }
      }
    }

    const options = await generateAuthenticationOptions({
      rpID,
      allowCredentials,
      userVerification: "preferred",
    });

    const challengeToken = signWebAuthnPayload(
      { challenge: options.challenge, kind: "auth" },
      300
    );

    const res = NextResponse.json(options);
    res.cookies.set("webauthn_auth_challenge", challengeToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: origin.startsWith("https://"),
      path: "/",
      maxAge: 300,
    });
    return res;
  } catch (err) {
    console.error("login-options error:", err);
    return NextResponse.json({ error: "Gagal memulai login biometrik" }, { status: 500 });
  }
}

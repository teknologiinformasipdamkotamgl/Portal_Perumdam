import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { PORTAL_URL } from "@/lib/urls";

let passkeyTablePromise: Promise<void> | null = null;

/**
 * Memastikan tabel `user_passkeys` tersedia di MySQL tanpa migrasi manual.
 */
export async function ensurePasskeysTable(): Promise<void> {
  if (!passkeyTablePromise) {
    passkeyTablePromise = prisma
      .$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS user_passkeys (
          id INT NOT NULL AUTO_INCREMENT,
          user_id INT NOT NULL,
          credential_id VARCHAR(255) NOT NULL,
          public_key LONGBLOB NOT NULL,
          counter BIGINT NOT NULL DEFAULT 0,
          transports VARCHAR(255) NULL,
          device_name VARCHAR(100) NULL,
          created_at TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
          PRIMARY KEY (id),
          UNIQUE INDEX UK_passkey_cred_id (credential_id),
          INDEX IDX_passkey_user (user_id)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
      `)
      .then(() => undefined)
      .catch((err) => {
        passkeyTablePromise = null;
        throw err;
      });
  }
  return passkeyTablePromise;
}

export function getRpConfig(request?: Request): { rpName: string; rpID: string; origin: string } {
  const fallbackUrl = process.env.NEXTAUTH_URL || PORTAL_URL || "http://localhost:3000";
  let origin = fallbackUrl.replace(/\/+$/, "");

  if (request) {
    const reqOrigin = request.headers.get("origin");
    const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
    const proto = request.headers.get("x-forwarded-proto") || (origin.startsWith("https://") ? "https" : "http");
    if (reqOrigin) {
      origin = reqOrigin.replace(/\/+$/, "");
    } else if (host) {
      origin = `${proto}://${host}`;
    }
  }

  let rpID = "localhost";
  try {
    rpID = new URL(origin).hostname;
  } catch {}

  return {
    rpName: "Portal Perumdam Kota Magelang",
    rpID,
    origin,
  };
}

function getSecret(): string {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) {
    throw new Error("NEXTAUTH_SECRET wajib dikonfigurasi untuk WebAuthn/Face Auth");
  }
  return secret;
}

export function signWebAuthnPayload(payload: Record<string, unknown>, ttlSeconds: number): string {
  const body = Buffer.from(
    JSON.stringify({
      ...payload,
      exp: Math.floor(Date.now() / 1000) + ttlSeconds,
      nonce: crypto.randomBytes(8).toString("hex"),
    })
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", getSecret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyWebAuthnPayload<T extends Record<string, unknown>>(token: string): T | null {
  try {
    const [body, sig] = token.split(".");
    if (!body || !sig) return null;
    const expectedSig = crypto.createHmac("sha256", getSecret()).update(body).digest("base64url");
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T & { exp?: number };
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

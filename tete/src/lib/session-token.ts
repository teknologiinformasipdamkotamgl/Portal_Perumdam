import * as jose from 'jose';

export interface SignedSessionPayload {
  id: string;
  name: string;
  email: string;
  role: string;
  department?: string | null;
}

const RAW_SECRET =
  process.env.NEXTAUTH_SECRET ||
  'c4a7f098d65e23b18d22904a8b79e51c8e19f7a0c8b3d6e5f8a129034789abcd';

const SECRET_KEY = new TextEncoder().encode(RAW_SECRET);

export async function signSessionCookie(user: SignedSessionPayload): Promise<string> {
  return await new jose.SignJWT({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    department: user.department ?? null,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(SECRET_KEY);
}

export async function verifySessionCookie(token: string): Promise<SignedSessionPayload | null> {
  if (!token || typeof token !== 'string') return null;
  try {
    const { payload } = await jose.jwtVerify(token, SECRET_KEY, {
      algorithms: ['HS256'],
    });
    if (!payload || typeof payload.id !== 'string' || typeof payload.role !== 'string') {
      return null;
    }
    return {
      id: payload.id,
      name: String(payload.name || ''),
      email: String(payload.email || ''),
      role: payload.role,
      department: typeof payload.department === 'string' ? payload.department : null,
    };
  } catch {
    return null;
  }
}

export interface DecodedNextAuthPayload {
  id?: string;
  name?: string;
  role?: string;
  email?: string;
  sub?: string;
  id_pegawai?: number | string;
}

async function decryptWithHkdf(
  token: string,
  salt: string,
  info: string
): Promise<DecodedNextAuthPayload> {
  const encoder = new TextEncoder();
  const baseKey = await globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(RAW_SECRET),
    'HKDF',
    false,
    ['deriveBits']
  );
  const derivedBits = await globalThis.crypto.subtle.deriveBits(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: encoder.encode(salt),
      info: encoder.encode(info),
    },
    baseKey,
    256
  );
  const key = new Uint8Array(derivedBits);
  const { payload } = await jose.jwtDecrypt(token, key, { clockTolerance: 15 });
  return payload as DecodedNextAuthPayload;
}

export async function verifyNextAuthCookie(
  token: string,
  cookieName = 'next-auth.session-token'
): Promise<DecodedNextAuthPayload | null> {
  if (!token || typeof token !== 'string') return null;
  // NextAuth v4 memakai salt="" & info="NextAuth.js Generated Encryption Key"; fallback ke pola NextAuth v5
  const variants: Array<[string, string]> = [
    ['', 'NextAuth.js Generated Encryption Key'],
    [cookieName, `NextAuth.js Generated Encryption Key (${cookieName})`],
  ];
  for (const [salt, info] of variants) {
    try {
      return await decryptWithHkdf(token, salt, info);
    } catch {
      // coba varian berikutnya
    }
  }
  return null;
}

export function verifyInternalApiKey(reqHeaders: Headers): boolean {
  const expected = process.env.INTERNAL_API_KEY || RAW_SECRET;
  const provided = reqHeaders.get('x-internal-api-key');
  if (!provided || !expected) return false;
  if (provided.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < provided.length; i++) {
    diff |= provided.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}


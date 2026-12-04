import NextAuth, { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { PORTAL_URL, PRESENSI_URL, KEPEGAWAIAN_URL, TETE_URL } from "@/lib/urls";
import { verifyWebAuthnPayload } from "@/lib/webauthn";

const useSecureCookies = (process.env.NEXTAUTH_URL || "").startsWith("https://");
const cookieDomain = process.env.COOKIE_DOMAIN || undefined;
const allowedOrigins = [PORTAL_URL, PRESENSI_URL, KEPEGAWAIAN_URL, TETE_URL].map((u) => {
  try {
    return new URL(u).origin;
  } catch {
    return u;
  }
});

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        if (!credentials?.username || !credentials?.password) {
          throw new Error("Kredensial tidak valid");
        }

        const user = await prisma.users.findFirst({
          where: { username: credentials.username }
        });

        if (!user || !user.password) {
          throw new Error("Username atau password salah");
        }

        const isValidPassword = await bcrypt.compare(credentials.password, user.password);

        if (!isValidPassword) {
          throw new Error("Username atau password salah");
        }

        if (user.status !== "Aktif") {
          throw new Error("Akun Anda belum aktif");
        }

        return {
          id: user.id.toString(),
          name: user.username,
          role: user.role || "",
          id_pegawai: user.id_pegawai,
        };
      }
    }),
    CredentialsProvider({
      id: "passkey",
      name: "Passkey",
      credentials: {
        passkeyToken: { label: "Passkey Token", type: "text" },
      },
      async authorize(credentials) {
        if (!credentials?.passkeyToken) {
          throw new Error("Token biometrik tidak valid");
        }

        const verified = verifyWebAuthnPayload<{ userId: number; kind: string }>(
          credentials.passkeyToken
        );
        if (
          !verified ||
          (verified.kind !== "passkey-login" && verified.kind !== "face-login") ||
          !verified.userId
        ) {
          throw new Error("Sesi verifikasi biometrik kedaluwarsa, silakan coba lagi");
        }

        const user = await prisma.users.findUnique({
          where: { id: verified.userId },
        });

        if (!user || user.status !== "Aktif") {
          throw new Error("Akun tidak ditemukan atau belum aktif");
        }

        return {
          id: user.id.toString(),
          name: user.username,
          role: user.role || "",
          id_pegawai: user.id_pegawai,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.id_pegawai = user.id_pegawai;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub as string;
        session.user.role = token.role as string;
        session.user.id_pegawai = token.id_pegawai as number;
      }
      return session;
    },
    // Allow cross-port / cross-subdomain callback URLs across all ecosystem modules
    async redirect({ url, baseUrl }) {
      if (url.startsWith("http://localhost:")) {
        return url;
      }
      if (allowedOrigins.some((origin) => url.startsWith(origin))) {
        return url;
      }
      if (url.startsWith("/")) {
        return `${baseUrl}${url}`;
      }
      return baseUrl;
    }
  },
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
  cookies: {
    sessionToken: {
      name: `${useSecureCookies ? "__Secure-" : ""}next-auth.session-token`,
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: useSecureCookies,
        ...(cookieDomain ? { domain: cookieDomain } : {}),
      },
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};

const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };

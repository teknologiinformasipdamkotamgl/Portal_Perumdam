import NextAuth, { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma, prismaKep } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { PORTAL_URL, PRESENSI_URL, KEPEGAWAIAN_URL, TETE_URL } from "@/lib/urls";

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
          where: { username: credentials.username },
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

        let peg: any = null;
        if (user.id_pegawai) {
          peg = await prismaKep.pegawai.findUnique({
            where: { id: user.id_pegawai },
            select: {
              nama: true,
              nik: true,
              jabatan: true,
              lokasi_presensi: true,
              foto: true,
              lokasi_event: true,
            },
          });
        }

        return {
          id: user.id.toString(),
          name: peg?.nama || user.username || "User",
          role: user.role || undefined,
          id_pegawai: user.id_pegawai || undefined,
          nik: peg?.nik || undefined,
          jabatan: peg?.jabatan || undefined,
          lokasi_presensi: peg?.lokasi_presensi || undefined,
          foto: peg?.foto || undefined,
          tipe_jadwal: peg?.lokasi_event || undefined,
        };
      }
    })
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.id_pegawai = user.id_pegawai;
        token.nik = user.nik;
        token.jabatan = user.jabatan;
        token.lokasi_presensi = user.lokasi_presensi;
        token.foto = user.foto;
        token.tipe_jadwal = user.tipe_jadwal;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.role = token.role as string;
        session.user.id_pegawai = token.id_pegawai as number;

        // Fetch latest pegawai data from DB for name, photo, and job title
        const idToQuery = token.id_pegawai ? Number(token.id_pegawai) : null;
        const userPegawai = idToQuery
          ? await prismaKep.pegawai.findUnique({
              where: { id: idToQuery },
              select: { nama: true, nik: true, jabatan: true, lokasi_presensi: true, foto: true, lokasi_event: true, bagian: true }
            })
          : null;
        if (userPegawai) {
          if (userPegawai.nama && session.user.name === "admin") {
            session.user.name = userPegawai.nama;
          }
          session.user.nik = userPegawai.nik || token.nik as string || undefined;
          session.user.jabatan = userPegawai.jabatan || token.jabatan as string || undefined;
          session.user.lokasi_presensi = userPegawai.lokasi_presensi || token.lokasi_presensi as string || undefined;
          session.user.foto = userPegawai.foto || token.foto as string || undefined;
          session.user.tipe_jadwal = userPegawai.lokasi_event || token.tipe_jadwal as string || undefined;
          (session.user as any).bagian = userPegawai.bagian || undefined;
        } else {
          session.user.nik = token.nik as string;
          session.user.jabatan = token.jabatan as string;
          session.user.lokasi_presensi = token.lokasi_presensi as string;
          session.user.foto = token.foto as string;
          session.user.tipe_jadwal = token.tipe_jadwal as string;
        }
      }
      return session;
    },
    // Allow cross-port / cross-subdomain callback across ecosystem modules
    async redirect({ url, baseUrl }) {
      if (url.startsWith("http://localhost:")) return url;
      if (allowedOrigins.some((origin) => url.startsWith(origin))) return url;
      if (url.startsWith("/")) return `${baseUrl}${url}`;
      return baseUrl;
    }
  },
  pages: {
    signIn: `${PORTAL_URL}/login`,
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

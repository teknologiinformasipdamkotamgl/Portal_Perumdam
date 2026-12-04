import NextAuth, { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { PORTAL_URL } from "@/lib/urls";

const useSecureCookies = (process.env.NEXTAUTH_URL || "").startsWith("https://");
const cookieDomain = process.env.COOKIE_DOMAIN || undefined;

export const authOptions: NextAuthOptions = {
  providers: [
    // Dummy provider - login is handled by Portal SSO (port 3001)
    CredentialsProvider({
      name: "SSO",
      credentials: {},
      async authorize() { return null; }
    })
  ],
  callbacks: {
    // Must match Portal SSO's callbacks exactly to decode shared JWT cookie
    async jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.id_pegawai = user.id_pegawai;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.role = token.role as string;
        session.user.id_pegawai = token.id_pegawai as number;
      }
      return session;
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

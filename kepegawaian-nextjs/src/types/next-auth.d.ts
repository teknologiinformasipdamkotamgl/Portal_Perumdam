import NextAuth, { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id?: string;
      role: string;
      id_pegawai?: number | null;
    } & DefaultSession["user"];
  }

  interface User {
    role?: string;
    id_pegawai?: number | null;
  }
}

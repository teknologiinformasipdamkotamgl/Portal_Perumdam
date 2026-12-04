import NextAuth from "next-auth"

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      id_pegawai?: number | null;
      username: string;
      role: string;
      status: string;
      ruang?: string | null;
      name?: string | null;
    }
  }
}

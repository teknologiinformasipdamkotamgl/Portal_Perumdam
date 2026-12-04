import { prisma } from "@/lib/prisma";

export const DEFAULT_ROLES = [
  { kode_role: "superadmin", nama_role: "Super Admin", deskripsi: "Akses penuh seluruh sistem dan pengaturan" },
  { kode_role: "admin", nama_role: "Administrator", deskripsi: "Pengelola portal, pengguna, dan modul" },
  { kode_role: "pegawai", nama_role: "Pegawai", deskripsi: "Akses standar pegawai Perumdam" },
  { kode_role: "satpam", nama_role: "Satpam / Keamanan", deskripsi: "Petugas pos verifikasi & keamanan" },
  { kode_role: "tidar", nama_role: "Pos Tidar", deskripsi: "Operator pos sumber air Tidar" },
  { kode_role: "sri_ponganten", nama_role: "Pos Sri Ponganten", deskripsi: "Operator pos sumber air Sri Ponganten" },
  { kode_role: "sumber", nama_role: "Pos Sumber", deskripsi: "Operator pos sumber air" },
  { kode_role: "kalimas", nama_role: "Pos Kalimas", deskripsi: "Operator pos Kalimas" },
];

export const PROTECTED_ROLE_CODES = new Set(["superadmin", "admin", "pegawai"]);

let initPromise: Promise<void> | null = null;

/**
 * Memastikan tabel `roles` tersedia dan terisi role bawaan + role yang sudah dipakai di `users`/`role_module_access`.
 */
export async function ensureRolesInitialized(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS roles (
          id INT NOT NULL AUTO_INCREMENT,
          kode_role VARCHAR(50) NOT NULL,
          nama_role VARCHAR(100) NOT NULL,
          deskripsi VARCHAR(255) NULL,
          created_at TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
          PRIMARY KEY (id),
          UNIQUE INDEX UK_kode_role (kode_role)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
      `);

      const existingCount = await prisma.roles.count();
      if (existingCount === 0) {
        const seedMap = new Map<string, { kode_role: string; nama_role: string; deskripsi: string | null }>();
        for (const r of DEFAULT_ROLES) {
          seedMap.set(r.kode_role, r);
        }

        const [userRoles, moduleRoles] = await Promise.all([
          prisma.users.findMany({
            where: { role: { not: null } },
            select: { role: true },
            distinct: ["role"],
          }),
          prisma.role_module_access.findMany({
            select: { role: true },
            distinct: ["role"],
          }),
        ]);

        for (const item of [...userRoles, ...moduleRoles]) {
          const code = (item.role || "").trim().toLowerCase();
          if (code && !seedMap.has(code)) {
            seedMap.set(code, {
              kode_role: code,
              nama_role: code.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
              deskripsi: "Role hasil migrasi otomatis",
            });
          }
        }

        await prisma.roles.createMany({
          data: Array.from(seedMap.values()),
          skipDuplicates: true,
        });
      }
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export function normalizeRoleCode(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_-]/g, "");
}

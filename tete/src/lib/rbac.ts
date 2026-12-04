import { Role } from '@prisma/client';

/**
 * Daftar hak akses (Permissions) dalam sistem tanda tangan digital internal.
 */
export type Permission =
  | 'MANAGE_USERS' // Kelola akun, role, dan departemen pengguna
  | 'INITIATE_DOCUMENT' // Mengunggah PDF dan membuat alur persetujuan baru
  | 'SIGN_DOCUMENT' // Membubuhkan tanda tangan pada giliran aktif
  | 'REJECT_DOCUMENT' // Membatalkan / menolak pengesahan dokumen
  | 'VIEW_ALL_DOCUMENTS' // Melihat seluruh dokumen dalam sistem (global)
  | 'VIEW_AUDIT_TRAIL' // Melihat sertifikat audit dan checksum SHA-256
  | 'DELETE_DOCUMENT'; // Menghapus draf dokumen

/**
 * Pemetaan matriks RBAC: Relasi antara Role dan Hak Akses (Permissions).
 */
export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  ADMIN: [
    'MANAGE_USERS',
    'INITIATE_DOCUMENT',
    'SIGN_DOCUMENT',
    'REJECT_DOCUMENT',
    'VIEW_ALL_DOCUMENTS',
    'VIEW_AUDIT_TRAIL',
    'DELETE_DOCUMENT',
  ],
  DIRECTOR: [
    'INITIATE_DOCUMENT',
    'SIGN_DOCUMENT',
    'REJECT_DOCUMENT',
    'VIEW_ALL_DOCUMENTS',
    'VIEW_AUDIT_TRAIL',
  ],
  MANAGER: [
    'INITIATE_DOCUMENT',
    'SIGN_DOCUMENT',
    'REJECT_DOCUMENT',
    'VIEW_AUDIT_TRAIL',
  ],
  ASST_MANAGER: [
    'INITIATE_DOCUMENT',
    'SIGN_DOCUMENT',
    'REJECT_DOCUMENT',
    'VIEW_AUDIT_TRAIL',
  ],
  UNIT_HEAD: [
    'INITIATE_DOCUMENT',
    'SIGN_DOCUMENT',
    'REJECT_DOCUMENT',
    'VIEW_AUDIT_TRAIL',
  ],
  STAFF: [
    'INITIATE_DOCUMENT',
    'SIGN_DOCUMENT',
    'VIEW_AUDIT_TRAIL',
  ],
};

/**
 * Deskripsi peran dalam organisasi internal
 */
export const ROLE_DESCRIPTIONS: Record<
  Role,
  { label: string; description: string; badgeColor: string }
> = {
  ADMIN: {
    label: 'Administrator Sistem',
    description: 'Hak akses penuh terhadap tata kelola user, konfigurasi sistem, dan visibilitas dokumen global.',
    badgeColor: 'bg-purple-100 text-purple-800 border-purple-200',
  },
  DIRECTOR: {
    label: 'Direktur / Pengesah Akhir',
    description: 'Persetujuan eksekutif tingkat akhir (final approval) dan visibilitas lintas departemen.',
    badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  MANAGER: {
    label: 'Manager / Peninjau',
    description: 'Persetujuan operasional tingkat pertama (review & approve) serta inisiasi dokumen divisi.',
    badgeColor: 'bg-blue-100 text-blue-800 border-blue-200',
  },
  ASST_MANAGER: {
    label: 'Asisten Manajer / Peninjau Teknis',
    description: 'Pemeriksaan teknis operasional dan verifikasi awal berkas dokumen divisi.',
    badgeColor: 'bg-cyan-100 text-cyan-800 border-cyan-200',
  },
  UNIT_HEAD: {
    label: 'Kepala Unit (Ka. Unit)',
    description: 'Koordinator operasional teknis lapangan dan penandatangan tahap unit kerja.',
    badgeColor: 'bg-teal-100 text-teal-800 border-teal-200',
  },
  STAFF: {
    label: 'Staff / Inisiator',
    description: 'Inisiasi draf dokumen, penyusunan urutan penandatangan, dan penandatanganan sesuai penugasan.',
    badgeColor: 'bg-slate-100 text-slate-800 border-slate-200',
  },
};

/**
 * Memeriksa apakah suatu Role memiliki Permission tertentu.
 */
export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}


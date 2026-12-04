import { cookies } from 'next/headers';
import prisma from './prisma';
import prismaKep from './prisma-kep';
import { Role } from '@prisma/client';
import * as crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { verifySessionCookie, verifyNextAuthCookie } from './session-token';

export interface AuthSessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  department: string | null;
}

export const AUTH_COOKIE_NAME = 'auth_session';
export const NEXTAUTH_COOKIE_NAME = 'next-auth.session-token';
export const SECURE_NEXTAUTH_COOKIE_NAME = '__Secure-next-auth.session-token';

/**
 * Mendapatkan data sesi pengguna yang sedang login saat ini.
 * Mendukung cookie lokal 'auth_session' maupun token Portal SSO 'next-auth.session-token'.
 */
export async function getSessionUser(): Promise<AuthSessionUser | null> {
  try {
    const cookieStore = await cookies();

    // 1. Prioritaskan Integrasi Single Sign-On (SSO) dari Portal Perumdam (port 3000)
    //    agar pergantian akun di Portal/Presensi langsung menggantikan sesi TTE sebelumnya
    const plainNextAuthCookie = cookieStore.get(NEXTAUTH_COOKIE_NAME);
    const secureNextAuthCookie = cookieStore.get(SECURE_NEXTAUTH_COOKIE_NAME);
    const nextAuthCookie = plainNextAuthCookie || secureNextAuthCookie;
    const nextAuthCookieName = plainNextAuthCookie
      ? NEXTAUTH_COOKIE_NAME
      : SECURE_NEXTAUTH_COOKIE_NAME;

    if (nextAuthCookie?.value) {
      const payload = await verifyNextAuthCookie(nextAuthCookie.value, nextAuthCookieName);
      if (payload) {
        const rawName = String(payload.name || '').trim();
        const identifier = rawName.toLowerCase();
        const ssoRole = String(payload.role || '').toLowerCase();

        // Cari user yang sudah ada di database TTE
        let user = rawName
          ? await prisma.user.findFirst({
              where: {
                OR: [
                  { email: identifier },
                  { email: `${identifier}@perumdam.co.id` },
                  ...(identifier === 'admin' ? [{ email: 'admin@internal.corp' }, { email: 'admin' }] : []),
                  ...(identifier === 'direktur' ? [{ email: 'direktur@perumdam.co.id' }] : []),
                  { name: { contains: rawName, mode: 'insensitive' } },
                ],
              },
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
                department: true,
                isActive: true,
              },
            })
          : null;

        // Jika user belum ditemukan, cek atau auto-provision berdasarkan id_pegawai dari DB Kepegawaian
        if (!user && payload.id_pegawai) {
          try {
            const peg = await prismaKep.pegawai.findUnique({
              where: { id: Number(payload.id_pegawai) },
              select: { nama: true, nik: true, jabatan: true, bagian: true },
            });

            if (peg) {
              const userEmail = `${peg.nik && peg.nik !== '-' ? peg.nik : identifier || `pegawai.${payload.id_pegawai}`}@perumdam.co.id`.toLowerCase();
              let autoRole: Role =
                ssoRole === 'admin' || ssoRole === 'superadmin' ? Role.ADMIN : Role.STAFF;
              const jabLower = (peg.jabatan || '').toLowerCase();
              if (autoRole !== Role.ADMIN) {
                if (jabLower.includes('direktur')) autoRole = Role.DIRECTOR;
                else if (jabLower.includes('manajer') && !jabLower.includes('asisten')) autoRole = Role.MANAGER;
                else if (jabLower.includes('asisten')) autoRole = Role.ASST_MANAGER;
                else if (jabLower.includes('unit') || jabLower.includes('kepala')) autoRole = Role.UNIT_HEAD;
              }

              const randomPasswordHash = await bcrypt.hash(crypto.randomUUID(), 10);
              user = await prisma.user.upsert({
                where: { email: userEmail },
                update: { isActive: true },
                create: {
                  name: peg.nama || rawName || 'Pegawai',
                  email: userEmail,
                  password: randomPasswordHash,
                  role: autoRole,
                  department: peg.bagian || peg.jabatan,
                  isActive: true,
                },
                select: {
                  id: true,
                  name: true,
                  email: true,
                  role: true,
                  department: true,
                  isActive: true,
                },
              });
            }
          } catch (kepErr) {
            console.warn('Gagal auto-provision user TTE dari Kepegawaian:', kepErr);
          }
        }

        // Fallback terakhir untuk akun SSO yang belum punya entri di TTE (mis. admin / non-pegawai)
        if (!user && (identifier || payload.email)) {
          const fallbackEmail = (
            payload.email ||
            (identifier.includes('@') ? identifier : `${identifier}@perumdam.co.id`)
          ).toLowerCase();
          const fallbackRole: Role =
            ssoRole === 'admin' || ssoRole === 'superadmin' ? Role.ADMIN : Role.STAFF;
          const randomPasswordHash = await bcrypt.hash(crypto.randomUUID(), 10);

          user = await prisma.user.upsert({
            where: { email: fallbackEmail },
            update: { isActive: true },
            create: {
              name: rawName || 'User SSO',
              email: fallbackEmail,
              password: randomPasswordHash,
              role: fallbackRole,
              department: 'Perumdam',
              isActive: true,
            },
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              department: true,
              isActive: true,
            },
          });
        }

        if (user) {
          if (!user.isActive) {
            user = await prisma.user.update({
              where: { id: user.id },
              data: { isActive: true },
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
                department: true,
                isActive: true,
              },
            });
          }

          return {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            department: user.department,
          };
        }
      }
    }

    // 2. Fallback ke cookie auth_session lokal TTE jika tidak ada sesi SSO aktif
    const sessionCookie = cookieStore.get(AUTH_COOKIE_NAME);
    if (sessionCookie?.value) {
      try {
        const parsed = await verifySessionCookie(sessionCookie.value);
        if (parsed?.id) {
          const user = await prisma.user.findUnique({
            where: { id: parsed.id },
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              department: true,
              isActive: true,
            },
          });

          if (user && user.isActive) {
            return {
              id: user.id,
              name: user.name,
              email: user.email,
              role: user.role,
              department: user.department,
            };
          }
        }
      } catch {}
    }

    return null;
  } catch {
    return null;
  }
}


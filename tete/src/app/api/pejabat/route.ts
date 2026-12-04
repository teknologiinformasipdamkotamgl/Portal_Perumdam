import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import prismaKep from '@/lib/prisma-kep';
import { Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { getSessionUser } from '@/lib/auth';
import { hasPermission } from '@/lib/rbac';

const BAGIAN_MAP: Record<string, string> = {
  '1': 'Teknik',
  '2': 'Hubungan Langganan',
  '3': 'Umum',
  '11': 'Transmisi & Distribusi',
  '12': 'Transmisi & Distribusi',
  '13': 'Meter Air & Pengendali Kehilangan Air',
  '14': 'Perencanaan & Pengawasan Teknik',
  '15': 'Produksi & Laboratorium',
  '21': 'Teknologi Informasi',
  '22': 'Hubungan Masyarakat',
  '23': 'Pembaca Meter',
  '24': 'Rekening, Penagihan & Penertiban',
  '31': 'Keuangan',
  '32': 'Adm. Umum, Kepegawaian & Legal',
  '33': 'Akuntansi & Anggaran',
  '34': 'Pengadaan & Pemeliharaan Aset',
  '35': 'Akuntansi & Keuangan',
  '36': 'Adm. Umum & Legal',
  '37': 'Pengadaan, Aset & Gudang',
};

function cleanName(name?: string | null): string {
  if (!name) return 'Tanpa Nama';
  return name.replace(/\u00A0|Â/g, ' ').replace(/\s+/g, ' ').trim();
}

function resolveDepartment(p: {
  nama?: string | null;
  jabatan?: string | null;
  bagian?: string | null;
  bagian_rel?: { bagian?: string } | null;
}): string {
  const cleanNama = cleanName(p.nama);
  const jab = (p.jabatan || '').toLowerCase();
  if (jab.includes('direktur')) return 'Direksi';
  if (jab.includes('ketua')) return 'Satuan Pengawas Intern (SPI)';

  if (cleanNama.includes('PRAMINTAN')) return 'Manajer Hubungan Langganan';
  if (cleanNama.includes('ISTARINI')) return 'Manajer Umum';

  if (p.bagian && BAGIAN_MAP[p.bagian]) {
    return BAGIAN_MAP[p.bagian];
  }

  if (p.bagian_rel?.bagian) {
    const raw = p.bagian_rel.bagian;
    const parts = raw.split('.');
    return parts.length > 1 ? parts.slice(1).join('.').trim() : raw;
  }

  if (p.bagian && !BAGIAN_MAP[p.bagian]) {
    return p.bagian;
  }

  return 'Perumdam';
}

function resolveJabatanLengkap(p: {
  nama?: string | null;
  jabatan?: string | null;
  bagian?: string | null;
}): string {
  const cleanNama = cleanName(p.nama);
  const jab = (p.jabatan || 'Pejabat').trim();
  const dept = resolveDepartment(p);

  if (jab.toLowerCase().includes('direktur')) return 'Direktur';
  if (jab.toLowerCase().includes('ketua')) return 'Ketua SPI';
  if (jab.toLowerCase() === 'manajer') {
    if (cleanNama.includes('PRAMINTAN')) return 'Manajer Hubungan Langganan';
    if (cleanNama.includes('ISTARINI')) return 'Manajer Umum';
    return `Manajer ${dept}`;
  }
  if (jab.toLowerCase() === 'asisten manajer') {
    return `Asisten Manajer ${dept}`;
  }
  if (jab.toLowerCase() === 'kepala unit') {
    return `Kepala Unit ${dept}`;
  }
  return `${jab} ${dept}`.trim();
}

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Autentikasi diperlukan. Silakan login terlebih dahulu.' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const filter = searchParams.get('filter') || 'pejabat';

    const whereClause: any = { is_deleted: false };
    if (filter === 'pejabat') {
      whereClause.OR = [
        { jabatan: { contains: 'Direktur' } },
        { jabatan: { contains: 'Manajer' } },
        { jabatan: { contains: 'Kepala' } },
        { jabatan: { contains: 'Ketua' } },
        { jabatan_rel: { is_kepala: true } },
      ];
    }

    const pegawaiList = await prismaKep.pegawai.findMany({
      where: whereClause,
      include: {
        bagian_rel: true,
        jabatan_rel: true,
      },
      orderBy: [
        { id_jabatan: 'asc' },
        { nama: 'asc' },
      ],
    });

    const existingUsers = await prisma.user.findMany({
      select: { id: true, email: true, name: true, role: true, department: true },
    });

    const userEmailMap = new Map(existingUsers.map((u) => [u.email.toLowerCase(), u]));

    const result = pegawaiList.map((p) => {
      const email = p.nik && p.nik !== '-' ? `${p.nik}@perumdam.co.id` : `pejabat.${p.id}@perumdam.co.id`;
      const syncedUser = userEmailMap.get(email.toLowerCase());

      let suggestedRole: Role = Role.STAFF;
      const jab = (p.jabatan || '').toLowerCase();
      if (jab.includes('direktur')) {
        suggestedRole = Role.DIRECTOR;
      } else if (jab.includes('asisten manajer')) {
        suggestedRole = Role.ASST_MANAGER;
      } else if (jab.includes('kepala') || jab.includes('unit')) {
        suggestedRole = Role.UNIT_HEAD;
      } else if (jab.includes('manajer') || jab.includes('ketua')) {
        suggestedRole = Role.MANAGER;
      }

      const department = resolveDepartment(p);
      const jabatanLengkap = resolveJabatanLengkap(p);

      return {
        id: p.id,
        nik: p.nik,
        nama: cleanName(p.nama),
        jabatan: jabatanLengkap,
        jabatanRaw: p.jabatan,
        bagian: department,
        bagianRaw: p.bagian,
        email,
        suggestedRole,
        isSynced: !!syncedUser,
        syncedUserId: syncedUser?.id || null,
        currentTteRole: syncedUser?.role || null,
      };
    });

    return NextResponse.json({
      success: true,
      total: result.length,
      data: result,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Gagal mengambil data dari kepegawaian' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Autentikasi diperlukan. Silakan login terlebih dahulu.' },
        { status: 401 }
      );
    }

    if (!hasPermission(session.role, 'MANAGE_USERS')) {
      return NextResponse.json(
        { success: false, error: 'Akses ditolak (RBAC): Hanya Administrator yang berwenang menyinkronkan pejabat.' },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const targetIds: number[] = body.pegawaiIds || [];

    const whereClause: any = { is_deleted: false };
    if (targetIds.length > 0) {
      whereClause.id = { in: targetIds };
    } else {
      whereClause.OR = [
        { jabatan: { contains: 'Direktur' } },
        { jabatan: { contains: 'Manajer' } },
        { jabatan: { contains: 'Kepala' } },
        { jabatan: { contains: 'Ketua' } },
        { jabatan_rel: { is_kepala: true } },
      ];
    }

    const pegawaiList = await prismaKep.pegawai.findMany({
      where: whereClause,
      include: { bagian_rel: true },
    });

    const synced: any[] = [];

    for (const p of pegawaiList) {
      const email = p.nik && p.nik !== '-' ? `${p.nik}@perumdam.co.id` : `pejabat.${p.id}@perumdam.co.id`;
      
      let role: Role = Role.STAFF;
      const jab = (p.jabatan || '').toLowerCase();
      if (jab.includes('direktur')) {
        role = Role.DIRECTOR;
      } else if (jab.includes('asisten manajer')) {
        role = Role.ASST_MANAGER;
      } else if (jab.includes('kepala') || jab.includes('unit')) {
        role = Role.UNIT_HEAD;
      } else if (jab.includes('manajer') || jab.includes('ketua')) {
        role = Role.MANAGER;
      }

      const department = resolveDepartment(p);
      const name = cleanName(p.nama);
      const randomPassword = await bcrypt.hash(crypto.randomUUID(), 10);

      const user = await prisma.user.upsert({
        where: { email },
        update: {
          name,
          role,
          department,
          isActive: true,
        },
        create: {
          email,
          name,
          password: randomPassword,
          role,
          department,
          isActive: true,
        },
      });

      synced.push({ id: user.id, name: user.name, role: user.role, email: user.email, department: user.department });
    }

    return NextResponse.json({
      success: true,
      message: `Berhasil menyinkronkan ${synced.length} pejabat dari database kepegawaian.`,
      count: synced.length,
      data: synced,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Gagal menyinkronkan data pejabat' },
      { status: 500 }
    );
  }
}


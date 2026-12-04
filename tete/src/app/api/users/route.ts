import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { Role } from '@prisma/client';
import { getSessionUser } from '@/lib/auth';
import { hasPermission } from '@/lib/rbac';
import bcrypt from 'bcryptjs';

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
    const search = searchParams.get('q') || '';
    const roleParam = searchParams.get('role');

    const users = await prisma.user.findMany({
      where: {
        AND: [
          search
            ? {
                OR: [
                  { name: { contains: search, mode: 'insensitive' } },
                  { email: { contains: search, mode: 'insensitive' } },
                  { department: { contains: search, mode: 'insensitive' } },
                ],
              }
            : {},
          roleParam && Object.values(Role).includes(roleParam as Role)
            ? { role: roleParam as Role }
            : {},
        ],
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        department: true,
        isActive: true,
        createdAt: true,
        _count: {
          select: {
            signers: true,
            auditLogs: true,
          },
        },
      },
    });

    return NextResponse.json({ success: true, data: users });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    // 1. Validasi Sesi & Hak Akses RBAC
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Autentikasi diperlukan.' },
        { status: 401 }
      );
    }

    if (!hasPermission(session.role, 'MANAGE_USERS')) {
      return NextResponse.json(
        {
          success: false,
          error: 'Akses ditolak (RBAC): Hanya Administrator yang memiliki hak akses MANAGE_USERS.',
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { name, email, role, department, password } = body;

    if (!name || !email) {
      return NextResponse.json(
        { success: false, error: 'Nama dan email wajib diisi.' },
        { status: 400 }
      );
    }

    // Cek apakah email sudah terdaftar
    const existing = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, error: 'Alamat email sudah terdaftar dalam sistem.' },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(password || 'password123', 10);

    const newUser = await prisma.user.create({
      data: {
        name: name.trim(),
        email: email.toLowerCase().trim(),
        password: hashedPassword,
        role: Object.values(Role).includes(role) ? role : Role.STAFF,
        department: department?.trim() || 'Umum',
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        department: true,
        isActive: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ success: true, data: newUser }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

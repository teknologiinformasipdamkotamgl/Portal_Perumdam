import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { Role } from '@prisma/client';
import { getSessionUser } from '@/lib/auth';
import { hasPermission } from '@/lib/rbac';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Autentikasi diperlukan. Silakan login terlebih dahulu.' },
        { status: 401 }
      );
    }

    const { id } = await params;

    const user = await prisma.user.findUnique({
      where: { id },
      include: {
        signers: {
          include: {
            document: {
              select: { id: true, title: true, status: true },
            },
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Pengguna tidak ditemukan.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: user });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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
        { success: false, error: 'Akses ditolak: Hanya Administrator yang berwenang mengubah data pengguna.' },
        { status: 403 }
      );
    }

    const { id } = await params;
    const body = await req.json();
    const { name, email, role, department, isActive } = body;

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Pengguna tidak ditemukan.' },
        { status: 404 }
      );
    }

    // Jika email diubah, pastikan tidak duplikat dengan user lain
    if (email && email.toLowerCase().trim() !== user.email) {
      const emailTaken = await prisma.user.findUnique({
        where: { email: email.toLowerCase().trim() },
      });
      if (emailTaken) {
        return NextResponse.json(
          { success: false, error: 'Email sudah digunakan pengguna lain.' },
          { status: 400 }
        );
      }
    }

    if (user.role === 'ADMIN' && user.email === 'admin@internal.corp' && isActive === false) {
      return NextResponse.json(
        { success: false, error: 'Akun Administrator Utama tidak dapat dinonaktifkan.' },
        { status: 400 }
      );
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        name: name ? name.trim() : user.name,
        email: email ? email.toLowerCase().trim() : user.email,
        role: role && Object.values(Role).includes(role) ? role : user.role,
        department: department !== undefined ? department.trim() : user.department,
        isActive: isActive !== undefined ? Boolean(isActive) : user.isActive,
      },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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
        { success: false, error: 'Akses ditolak: Hanya Administrator yang berwenang menghapus pengguna.' },
        { status: 403 }
      );
    }

    const { id } = await params;

    const targetUser = await prisma.user.findUnique({ where: { id } });
    if (!targetUser) {
      return NextResponse.json(
        { success: false, error: 'Pengguna tidak ditemukan.' },
        { status: 404 }
      );
    }

    if (targetUser.role === 'ADMIN' && targetUser.email === 'admin@internal.corp') {
      return NextResponse.json(
        { success: false, error: 'Akun Administrator Utama tidak dapat dihapus atau dinonaktifkan.' },
        { status: 400 }
      );
    }

    // Cek apakah user memiliki riwayat dokumen tanda tangan
    const signersCount = await prisma.documentSigner.count({
      where: { userId: id },
    });

    if (signersCount > 0) {
      // Jika memiliki dokumen yang ditandatangani, nonaktifkan (soft disable) agar riwayat audit aman
      const updated = await prisma.user.update({
        where: { id },
        data: { isActive: false },
      });
      return NextResponse.json({
        success: true,
        message: 'Pengguna memiliki dokumen aktif, akun dinonaktifkan (Status: Inactive).',
        data: updated,
      });
    }

    // Jika belum pernah menandatangani, hapus permanen
    await prisma.user.delete({ where: { id } });

    return NextResponse.json({
      success: true,
      message: 'Pengguna berhasil dihapus secara permanen.',
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}


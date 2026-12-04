import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyInternalApiKey } from '@/lib/session-token';

export async function GET(req: NextRequest) {
  try {
    if (!verifyInternalApiKey(req.headers)) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const nik = (searchParams.get('nik') || '').trim();
    const name = (searchParams.get('name') || '').trim();

    if (!nik && !name) {
      return NextResponse.json({ success: true, count: 0, documents: [] });
    }

    const orFilters: any[] = [];
    if (nik && nik !== '-') {
      orFilters.push({ email: `${nik.toLowerCase()}@perumdam.co.id` });
    }
    if (name) {
      orFilters.push({ email: name.toLowerCase() });
      orFilters.push({ email: `${name.toLowerCase()}@perumdam.co.id` });
      orFilters.push({ name: { equals: name, mode: 'insensitive' } });
    }

    const user = await prisma.user.findFirst({
      where: { OR: orFilters, isActive: true },
      select: { id: true },
    });

    if (!user) {
      return NextResponse.json({ success: true, count: 0, documents: [] });
    }

    const readySigners = await prisma.documentSigner.findMany({
      where: {
        userId: user.id,
        status: 'READY',
        document: {
          status: 'IN_PROGRESS',
        },
      },
      include: {
        document: {
          select: {
            id: true,
            title: true,
            createdAt: true,
          },
        },
      },
      orderBy: {
        document: {
          createdAt: 'desc',
        },
      },
    });

    return NextResponse.json({
      success: true,
      count: readySigners.length,
      documents: readySigners.slice(0, 5).map((s) => ({
        id: s.document.id,
        title: s.document.title,
      })),
    });
  } catch (error: any) {
    console.error('Error /api/documents/pending-count:', error);
    return NextResponse.json(
      { success: false, count: 0, documents: [], error: error?.message || 'Internal error' },
      { status: 500 }
    );
  }
}

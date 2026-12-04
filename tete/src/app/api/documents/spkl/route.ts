import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import prismaKep from '@/lib/prisma-kep';
import { SignerStatus, DocumentStatus } from '@prisma/client';
import { generateSpklPdf, SpklPdfData } from '@/lib/pdf/generate-spkl-pdf';
import { SigningOrchestratorService } from '@/services/signing-orchestrator.service';
import { getSessionUser } from '@/lib/auth';
import { verifyInternalApiKey } from '@/lib/session-token';

export async function POST(req: NextRequest) {
  try {
    const isInternal = verifyInternalApiKey(req.headers);
    const sessionUser = isInternal ? null : await getSessionUser();
    if (!isInternal && !sessionUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = (await req.json()) as SpklPdfData & { id_pengajuan?: number };

    if (!body.nomor_surat || !body.atasan || !body.items) {
      return NextResponse.json(
        { success: false, error: 'Data pengajuan lembur tidak lengkap.' },
        { status: 400 }
      );
    }

    // 1. Cari atau tentukan User Signer di database TTE
    // Signer 1: Atasan Pengusul (Asst Manager)
    let signer1User = await prisma.user.findFirst({
      where: {
        OR: [
          { email: `${body.atasan.nik}@perumdam.co.id` },
          { email: body.atasan.nik },
          { name: { contains: body.atasan.nama.split(',')[0].trim(), mode: 'insensitive' } },
        ],
      },
    });

    if (!signer1User) {
      signer1User = (await prisma.user.findFirst({
        where: { role: 'ASST_MANAGER' },
      })) || (await prisma.user.findFirst({ where: { role: 'ADMIN' } }));
    }

    // 2. Tentukan Manajer yang menaungi bagian pengusul mengacu pada Struktur Organisasi Perumdam
    // Contoh: '21.Teknologi Informasi' berada di bawah '2.Hubungan Langganan' (Manajer: RR. PRAMINTAN RIANA O.)
    // '31.Keuangan' / '32.Adm Umum' berada di bawah '3.Umum' (Manajer: ISTARINI DIJAH HAPSARI)
    const bagian = body.atasan.bagian || '';
    const divPrefix = bagian.split('.')[0]?.charAt(0) || ''; // '2' untuk Hubungan Langganan, '3' untuk Umum

    let targetManagerNik: string | null = null;
    let targetManagerNama: string | null = null;
    let targetManagerJabatan: string | null = null;

    try {
      const kepManager = await prismaKep.pegawai.findFirst({
        where: {
          is_deleted: false,
          OR: [
            { bagian: divPrefix },
            { bagian: { startsWith: `${divPrefix}.` } },
          ],
          jabatan: { contains: 'manajer' },
          NOT: { jabatan: { contains: 'asisten' } },
        },
      });

      if (kepManager) {
        targetManagerNik = kepManager.nik;
        targetManagerNama = kepManager.nama;
        targetManagerJabatan = kepManager.jabatan;
      }
    } catch (e) {
      console.warn('Gagal query prismaKep untuk manager:', e);
    }

    // Fallback terpercaya berdasarkan struktur organisasi resmi Perumdam:
    if (!targetManagerNik) {
      if (divPrefix === '2') {
        targetManagerNik = '7510217';
        targetManagerNama = 'RR. PRAMINTAN RIANA O., S.T., S.Kom.';
        targetManagerJabatan = 'Manajer Hubungan Langganan';
      } else {
        targetManagerNik = '7104195';
        targetManagerNama = 'ISTARINI DIJAH HAPSARI, S.H.';
        targetManagerJabatan = 'Manajer Umum';
      }
    }

    // Cari User Manajer tersebut di database TTE
    let signer2User = await prisma.user.findFirst({
      where: {
        OR: [
          { email: `${targetManagerNik}@perumdam.co.id` },
          { email: targetManagerNik },
          ...(targetManagerNama ? [{ name: { contains: targetManagerNama.split(',')[0].trim(), mode: 'insensitive' as const } }] : []),
        ],
      },
    });

    if (!signer2User) {
      signer2User = await prisma.user.findFirst({
        where: { role: 'MANAGER' },
      });
    }

    if (!signer1User || !signer2User) {
      return NextResponse.json(
        { success: false, error: 'Pejabat penandatangan (Signers) tidak lengkap di sistem TTE.' },
        { status: 500 }
      );
    }

    // 3. Generate Berkas PDF SPKL Resmi (Hanya 2 Kolom: Manajer Bagian & Asst Manager)
    const pdfBuffer = await generateSpklPdf({
      ...body,
      manajer: {
        nama: targetManagerNama || signer2User.name,
        jabatan: targetManagerJabatan || signer2User.department || 'Manajer Bagian',
        nik: targetManagerNik || undefined,
      },
    });

    // 4. Konfigurasi Penandatanganan Sekuensial:
    // - Signer 1 (Asst Manager / Pengusul): Status SIGNED (otomatis terisi QR Code karena ia yang mengajukan)
    // - Signer 2 (Manajer yang menaungi): Status READY (cukup sampai Manajer untuk persetujuan akhir)
    // - Koordinat Box TTE Manajer (Kiri): posX 0.092, posY 0.804, width 0.268, height: 0.065
    const signersPayload = [
      {
        userId: signer1User.id,
        signOrder: 1,
        status: SignerStatus.SIGNED,
        signedAt: new Date(),
        fields: [], // Tidak perlu kotak klik tanda tangan karena ttd pengusul sudah terisi QR code di PDF
      },
      {
        userId: signer2User.id,
        signOrder: 2,
        status: SignerStatus.READY,
        fields: [
          {
            pageNumber: 1,
            posX: 0.092,
            posY: 0.810,
            width: 0.280,
            height: 0.060,
            type: 'SIGNATURE' as const,
          },
        ],
      },
    ];

    // 5. Pencegahan Duplikasi Dokumen Berdasarkan Nomor Surat di Sistem TTE
    const documentTitle = `SPKL No. ${body.nomor_surat} - ${body.atasan.bagian || 'Lembur Staf'}`;

    const existingDoc = await prisma.document.findFirst({
      where: {
        title: {
          contains: `SPKL No. ${body.nomor_surat}`,
        },
      },
      include: {
        signers: true,
      },
    });

    if (existingDoc) {
      const approverAlreadySigned = existingDoc.signers.some(
        (s) => s.signOrder !== 1 && s.status === SignerStatus.SIGNED
      );

      if (
        existingDoc.status === DocumentStatus.COMPLETED ||
        existingDoc.status === DocumentStatus.REJECTED ||
        approverAlreadySigned
      ) {
        return NextResponse.json({
          success: true,
          message: `Dokumen SPKL No. ${body.nomor_surat} sudah terbit dan telah diproses.`,
          documentId: existingDoc.id,
          title: existingDoc.title,
          alreadyCompleted: true,
        });
      }

      // Jika masih IN_PROGRESS / DRAFT (belum disetujui penanda tangan akhir), hapus versi lama agar nomor tidak duplikat
      await prisma.document.delete({
        where: { id: existingDoc.id },
      });
    }

    // Daftarkan Dokumen ke dalam AetherSign Vault Orchestrator (Current Step = 2: Menunggu Manajer)
    const document = await SigningOrchestratorService.createDocumentWithSigners({
      title: documentTitle,
      pdfBuffer,
      creatorUserId: signer1User.id,
      currentStep: 2, // Langsung aktif ke tahap Manajer
      signers: signersPayload,
    });

    return NextResponse.json({
      success: true,
      message: `Dokumen SPKL berhasil diterbitkan ke TTE dengan Manajer Penyetuju: ${targetManagerNama || signer2User.name}.`,
      documentId: document.id,
      title: document.title,
      manager: {
        nama: targetManagerNama || signer2User.name,
        jabatan: targetManagerJabatan || signer2User.department,
        nik: targetManagerNik,
      },
    });
  } catch (error: any) {
    console.error('Error saat menerbitkan SPKL ke TTE:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Gagal menerbitkan dokumen ke TTE.' },
      { status: 500 }
    );
  }
}

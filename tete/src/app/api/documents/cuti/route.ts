import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import prismaKep from '@/lib/prisma-kep';
import { Role, SignerStatus, DocumentStatus } from '@prisma/client';
import { generateCutiPdf, CutiPdfData } from '@/lib/pdf/generate-cuti-pdf';
import { SigningOrchestratorService } from '@/services/signing-orchestrator.service';
import { getSessionUser } from '@/lib/auth';
import { verifyInternalApiKey } from '@/lib/session-token';
import bcrypt from 'bcryptjs';
import * as crypto from 'crypto';

export async function POST(req: NextRequest) {
  try {
    const isInternal = verifyInternalApiKey(req.headers);
    const sessionUser = isInternal ? null : await getSessionUser();
    if (!isInternal && !sessionUser) {
      return NextResponse.json(
        { success: false, error: 'Autentikasi atau kunci API internal diperlukan.' },
        { status: 401 }
      );
    }

    const body = (await req.json()) as CutiPdfData;

    if (!body.nomor_surat || !body.pegawai || !body.jenis || !body.tanggal_mulai) {
      return NextResponse.json(
        { success: false, error: 'Data permohonan cuti / ijin tidak lengkap.' },
        { status: 400 }
      );
    }

    // 1. Cari atau auto-provision Signer 1: Pegawai Pemohon
    let signer1User = await prisma.user.findFirst({
      where: {
        OR: [
          { email: `${body.pegawai.nik}@perumdam.co.id` },
          { email: body.pegawai.nik },
          { name: { contains: body.pegawai.nama.split(',')[0].trim(), mode: 'insensitive' } },
        ],
      },
    });

    if (!signer1User) {
      // Auto-provision user pemohon di TTE dengan password acak (login hanya via SSO)
      const randomPassword = await bcrypt.hash(crypto.randomUUID(), 10);
      const deptStr = [body.pegawai.bagian, body.pegawai.jabatan].filter(Boolean).join(' - ').trim() || null;
      signer1User = await prisma.user.create({
        data: {
          email: `${body.pegawai.nik}@perumdam.co.id`,
          name: body.pegawai.nama,
          password: randomPassword,
          role: Role.STAFF,
          department: deptStr,
          isActive: true,
        },
      });
    }

    // 2. Tentukan Atasan Penyetuju (Signer 2)
    const bagian = body.pegawai.bagian || '';
    const divPrefix = bagian.split('.')[0]?.charAt(0) || '';

    let targetAtasanNik: string | null = body.atasan?.nik || null;
    let targetAtasanNama: string | null = body.atasan?.nama || null;
    let targetAtasanJabatan: string | null = body.atasan?.jabatan || null;

    if (!targetAtasanNik) {
      try {
        const asstManager = await prismaKep.pegawai.findFirst({
          where: {
            is_deleted: false,
            bagian: body.pegawai.bagian,
            jabatan: { contains: 'asisten manajer' },
            NOT: { nik: body.pegawai.nik },
          },
        });

        if (asstManager) {
          targetAtasanNik = asstManager.nik;
          targetAtasanNama = asstManager.nama;
          targetAtasanJabatan = asstManager.jabatan;
        } else {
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
            targetAtasanNik = kepManager.nik;
            targetAtasanNama = kepManager.nama;
            targetAtasanJabatan = kepManager.jabatan;
          }
        }
      } catch (e) {
        console.warn('Gagal mencari atasan di prismaKep:', e);
      }
    }

    if (!targetAtasanNik) {
      if (divPrefix === '2') {
        targetAtasanNik = '7510217';
        targetAtasanNama = 'RR. PRAMINTAN RIANA O., S.T., S.Kom.';
        targetAtasanJabatan = 'Manajer Hubungan Langganan';
      } else {
        targetAtasanNik = '7104195';
        targetAtasanNama = 'ISTARINI DIJAH HAPSARI, S.H.';
        targetAtasanJabatan = 'Manajer Umum';
      }
    }

    let signer2User = await prisma.user.findFirst({
      where: {
        OR: [
          { email: `${targetAtasanNik}@perumdam.co.id` },
          { email: targetAtasanNik },
          ...(targetAtasanNama ? [{ name: { contains: targetAtasanNama.split(',')[0].trim(), mode: 'insensitive' as const } }] : []),
        ],
      },
    });

    if (!signer2User) {
      const randomPassword = await bcrypt.hash(crypto.randomUUID(), 10);
      const atasanDeptStr = [body.pegawai.bagian, targetAtasanJabatan].filter(Boolean).join(' - ').trim() || null;
      signer2User = await prisma.user.create({
        data: {
          email: `${targetAtasanNik}@perumdam.co.id`,
          name: targetAtasanNama || 'Atasan Penyetuju',
          password: randomPassword,
          role: Role.MANAGER,
          department: atasanDeptStr,
          isActive: true,
        },
      });
    }

    // 3. Generate Berkas PDF Permohonan Cuti Resmi
    const pdfBuffer = await generateCutiPdf({
      ...body,
      atasan: {
        nama: targetAtasanNama || signer2User.name,
        jabatan: targetAtasanJabatan || signer2User.department || 'Manajer Bagian',
        nik: targetAtasanNik || undefined,
      },
    });

    // 4. Konfigurasi Penandatanganan Sekuensial
    const signersPayload = [
      {
        userId: signer1User.id,
        signOrder: 1,
        status: SignerStatus.SIGNED,
        signedAt: new Date(),
        fields: [],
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

    // 5. Pencegahan Duplikasi Dokumen Berdasarkan Nomor Surat
    const documentTitle = `Surat Cuti No. ${body.nomor_surat} - ${body.pegawai.nama}`;

    const existingDoc = await prisma.document.findFirst({
      where: {
        title: {
          contains: `Surat Cuti No. ${body.nomor_surat}`,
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
          message: `Dokumen Surat Cuti No. ${body.nomor_surat} sudah terbit dan telah diproses.`,
          documentId: existingDoc.id,
          title: existingDoc.title,
          alreadyCompleted: true,
        });
      }

      // Belum ditandatangani approver, aman untuk diganti dengan draf baru
      await prisma.document.delete({
        where: { id: existingDoc.id },
      });
    }

    // 6. Daftarkan Dokumen ke dalam AetherSign Vault Orchestrator
    const document = await SigningOrchestratorService.createDocumentWithSigners({
      title: documentTitle,
      pdfBuffer,
      creatorUserId: signer1User.id,
      currentStep: 2,
      signers: signersPayload,
    });

    return NextResponse.json({
      success: true,
      message: `Dokumen Permohonan Cuti/Ijin berhasil diterbitkan ke TTE dengan penandatangan atasan: ${targetAtasanNama || signer2User.name}.`,
      documentId: document.id,
      title: document.title,
      atasan: {
        nama: targetAtasanNama || signer2User.name,
        jabatan: targetAtasanJabatan || signer2User.department,
        nik: targetAtasanNik,
      },
    });
  } catch (error: any) {
    console.error('Error saat menerbitkan Permohonan Cuti ke TTE:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Gagal menerbitkan dokumen ke TTE.' },
      { status: 500 }
    );
  }
}

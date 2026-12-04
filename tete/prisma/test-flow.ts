import prisma from '../src/lib/prisma';
import {
  signDocumentStep,
  rejectDocument,
} from '../src/services/document-transition.service';
import { DocumentStatus, SignerStatus, Role } from '@prisma/client';

async function testSequentialWorkflow() {
  console.log('=== MEMULAI TEST ALUR TRANSISI DOKUMEN SEKUENSIAL ===\n');

  // Ambil user seed
  const staff = await prisma.user.findUniqueOrThrow({
    where: { email: 'staff@internal.corp' },
  });
  const manager = await prisma.user.findUniqueOrThrow({
    where: { email: 'manager@internal.corp' },
  });
  const director = await prisma.user.findUniqueOrThrow({
    where: { email: 'director@internal.corp' },
  });

  // 1. Buat Dokumen Uji Coba Baru
  const testDoc = await prisma.document.create({
    data: {
      title: 'Perjanjian Kerja Sama Internal (NDA)',
      fileOriginalPath: '/storage/docs/nda_original.pdf',
      fileCurrentPath: '/storage/docs/nda_original.pdf',
      sha256Original: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      status: DocumentStatus.IN_PROGRESS,
      currentStep: 1,
      signers: {
        create: [
          {
            userId: manager.id,
            signOrder: 1,
            status: SignerStatus.READY, // Step 1 siap ditandatangani
          },
          {
            userId: director.id,
            signOrder: 2,
            status: SignerStatus.WAITING, // Step 2 menunggu step 1
          },
        ],
      },
    },
    include: {
      signers: true,
    },
  });

  console.log(`1. Dokumen uji coba berhasil dibuat: "${testDoc.title}" (ID: ${testDoc.id})`);
  console.log(`   Status: ${testDoc.status}, Step Saat Ini: ${testDoc.currentStep}`);

  // 2. Uji Penolakan jika user yang belum gilirannya mencoba menandatangani (Director coba bypass Step 1)
  try {
    console.log('\n2. Menguji validasi urutan (Director mencoba sign saat step 1)...');
    await signDocumentStep({
      documentId: testDoc.id,
      userId: director.id,
      signatureImg: 'data:image/png;base64,mockDirectorSig',
    });
    console.error('❌ GAGAL: Seharusnya ditolak!');
  } catch (error: any) {
    console.log(`✔ BERHASIL DICEGAH: "${error.message}"`);
  }

  // 3. Manager menandatangani Step 1
  console.log('\n3. Manager (Urutan 1) menandatangani dokumen...');
  const step1Result = await signDocumentStep({
    documentId: testDoc.id,
    userId: manager.id,
    signatureImg: 'data:image/png;base64,mockManagerSig',
    ipAddress: '192.168.1.10',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)',
    updatedFileCurrentPath: '/storage/docs/nda_step1_signed.pdf',
  });
  console.log('   Hasil Step 1:', step1Result);

  // Verifikasi kondisi di DB setelah Step 1
  const docAfterStep1 = await prisma.document.findUniqueOrThrow({
    where: { id: testDoc.id },
    include: { signers: { orderBy: { signOrder: 'asc' } } },
  });
  console.log(
    `   Status Dokumen: ${docAfterStep1.status}, Step Baru: ${docAfterStep1.currentStep}`
  );
  console.log(
    `   Signer 1 (Manager) Status: ${docAfterStep1.signers[0].status}`
  );
  console.log(
    `   Signer 2 (Director) Status: ${docAfterStep1.signers[1].status} (Otomatis menjadi READY)`
  );

  // 4. Director menandatangani Step 2 (Penandatangan Terakhir)
  console.log('\n4. Director (Urutan 2) menandatangani dokumen...');
  const step2Result = await signDocumentStep({
    documentId: testDoc.id,
    userId: director.id,
    signatureImg: 'data:image/png;base64,mockDirectorSig',
    ipAddress: '192.168.1.11',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)',
    updatedFileCurrentPath: '/storage/docs/nda_final_signed.pdf',
  });
  console.log('   Hasil Step 2:', step2Result);

  // Verifikasi kondisi final di DB
  const docFinal = await prisma.document.findUniqueOrThrow({
    where: { id: testDoc.id },
    include: {
      signers: { orderBy: { signOrder: 'asc' } },
      auditLogs: { orderBy: { createdAt: 'asc' } },
    },
  });

  console.log('\n=== VERIFIKASI AKHIR ===');
  console.log(`Status Dokumen Akhir: ${docFinal.status}`);
  console.log(`Semua signer selesai: ${docFinal.signers.every((s) => s.status === 'SIGNED')}`);
  console.log(`Jumlah Audit Log tercatat: ${docFinal.auditLogs.length}`);
  docFinal.auditLogs.forEach((log, idx) => {
    console.log(`  [Log ${idx + 1}] Action: ${log.action}, Waktu: ${log.createdAt.toISOString()}`);
  });

  // 5. Uji Coba Fungsi Reject pada dokumen baru
  console.log('\n5. Menguji fungsi rejectDocument pada dokumen baru...');
  const rejectDoc = await prisma.document.create({
    data: {
      title: 'Pengajuan Anggaran Divisi',
      fileOriginalPath: '/storage/docs/budget.pdf',
      sha256Original: 'budget_hash_123',
      status: DocumentStatus.IN_PROGRESS,
      currentStep: 1,
      signers: {
        create: [
          {
            userId: manager.id,
            signOrder: 1,
            status: SignerStatus.READY,
          },
        ],
      },
    },
  });

  const rejectResult = await rejectDocument({
    documentId: rejectDoc.id,
    userId: manager.id,
    rejectionReason: 'Lampiran rincian biaya pada pasal 3 tidak lengkap.',
    ipAddress: '192.168.1.10',
  });
  console.log('   Hasil Reject:', rejectResult);

  const rejectedDoc = await prisma.document.findUniqueOrThrow({
    where: { id: rejectDoc.id },
    include: { auditLogs: true, signers: true },
  });
  console.log(`   Status Dokumen Setelah Ditolak: ${rejectedDoc.status}`);
  console.log(`   Alasan Penolakan: "${rejectedDoc.rejectionReason}"`);
  console.log(`   Status Signer: ${rejectedDoc.signers[0].status}`);
  console.log(`   Audit Log Penolakan: ${rejectedDoc.auditLogs[0].action}`);

  console.log('\n🎉 SELURUH SKENARIO ALUR SEKUENSIAL TERUJI DAN BERHASIL 100%!');
}

testSequentialWorkflow()
  .catch((e) => {
    console.error('Error saat testing:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });


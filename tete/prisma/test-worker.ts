import prisma from '../src/lib/prisma';
import { signDocumentStep } from '../src/services/document-transition.service';
import { pdfProcessorWorker } from '../workers/pdf-processor.worker';
import { DocumentStatus, SignerStatus } from '@prisma/client';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { uploadFileToStorage } from '../src/lib/storage';
import { calculateSha256 } from '../src/lib/pdf/hash';
import fs from 'fs';

async function testWorkerFlow() {
  console.log('=== MEMULAI TEST WORKER BACKGROUND JOB BULLMQ ===\n');

  // 1. Ambil user seed
  const manager = await prisma.user.findUniqueOrThrow({
    where: { email: 'manager@internal.corp' },
  });
  const director = await prisma.user.findUniqueOrThrow({
    where: { email: 'director@internal.corp' },
  });

  // 2. Buat berkas PDF intermediate awal
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  page.drawText('SURAT KEPUTUSAN DIREKSI (DOKUMEN ASLI BULLMQ TEST)', {
    x: 50,
    y: 780,
    size: 15,
    font,
  });
  page.drawText('Nomor: SK/2026/XI/001 - Tentang Implementasi Sistem Digital Signature', {
    x: 50,
    y: 750,
    size: 11,
    font,
  });
  const initialPdfBuffer = Buffer.from(await pdfDoc.save());
  const initialSha256 = calculateSha256(initialPdfBuffer);

  const initialFilePath = 'storage/docs/sk_direksi_original.pdf';
  await uploadFileToStorage(initialFilePath, initialPdfBuffer);
  console.log('1. Berkas PDF awal berhasil dibuat di:', initialFilePath);

  // 3. Buat Record Dokumen di PostgreSQL
  const doc = await prisma.document.create({
    data: {
      title: 'Surat Keputusan Direksi Implementasi Sistem Digital Signature',
      fileOriginalPath: initialFilePath,
      fileCurrentPath: initialFilePath,
      sha256Original: initialSha256,
      status: DocumentStatus.IN_PROGRESS,
      currentStep: 1,
      signers: {
        create: [
          {
            userId: manager.id,
            signOrder: 1,
            status: SignerStatus.READY,
          },
          {
            userId: director.id,
            signOrder: 2,
            status: SignerStatus.WAITING,
          },
        ],
      },
    },
  });
  console.log(`2. Record Dokumen dibuat di PostgreSQL (ID: ${doc.id})`);

  // 4. Signer 1 (Manager) menandatangani Step 1
  console.log('\n3. Menjalankan penandatanganan Step 1 (Manager)...');
  await signDocumentStep({
    documentId: doc.id,
    userId: manager.id,
    signatureImg: 'data:image/png;base64,mockSigManager',
    ipAddress: '192.168.1.15',
    userAgent: 'Mozilla/5.0 Mac',
    updatedFileCurrentPath: initialFilePath,
  });
  console.log('✔ Step 1 selesai. Giliran beralih ke Step 2.');

  // 5. Signer 2 (Director) menandatangani Step 2 (Penandatangan Terakhir)
  // Ini akan secara otomatis memicu enqueueDocumentFinalization ke antrean 'pdf-processing'
  console.log('\n4. Menjalankan penandatanganan Step 2 (Director - Terakhir)...');
  const step2Result = await signDocumentStep({
    documentId: doc.id,
    userId: director.id,
    signatureImg: 'data:image/png;base64,mockSigDirector',
    ipAddress: '192.168.1.20',
    userAgent: 'Mozilla/5.0 Mac',
  });
  console.log('✔ Step 2 selesai! Status Dokumen:', step2Result.isCompleted ? 'COMPLETED' : 'IN_PROGRESS');

  // 6. Tunggu worker BullMQ memproses job 'FINALIZE_DOCUMENT'
  console.log('\n5. Menunggu worker memproses antrean...');
  let isProcessed = false;
  let attempts = 0;

  while (!isProcessed && attempts < 20) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    attempts++;

    const checkDoc = await prisma.document.findUniqueOrThrow({
      where: { id: doc.id },
      include: {
        auditLogs: { orderBy: { createdAt: 'desc' } },
      },
    });

    if (checkDoc.fileFinalPath && checkDoc.sha256Final) {
      isProcessed = true;
      console.log('\n=== HASIL PROSES BACKGROUND WORKER ===');
      console.log(`✔ Berkas Final Berhasil Disimpan: ${checkDoc.fileFinalPath}`);
      console.log(`✔ SHA-256 Final: ${checkDoc.sha256Final}`);
      console.log(`✔ File Fisik Ada di Disk: ${fs.existsSync(checkDoc.fileFinalPath)}`);

      const lockAudit = checkDoc.auditLogs.find((l) => l.action === 'DOCUMENT_LOCKED_AND_VERIFIED');
      console.log(`✔ Audit Log 'DOCUMENT_LOCKED_AND_VERIFIED' Ditemukan: ${Boolean(lockAudit)}`);
      if (lockAudit) {
        console.log('   Metadata Audit Log:', JSON.stringify(lockAudit.metadata, null, 2));
      }
    }
  }

  if (!isProcessed) {
    throw new Error('Worker timeout: Berkas final tidak diproses dalam 20 detik.');
  }

  console.log('\n🎉 WORKER BACKGROUND JOB BULLMQ BERHASIL 100%!');
  await pdfProcessorWorker.close();
  process.exit(0);
}

testWorkerFlow().catch(async (err) => {
  console.error('Error saat testing worker:', err);
  await pdfProcessorWorker.close();
  process.exit(1);
});


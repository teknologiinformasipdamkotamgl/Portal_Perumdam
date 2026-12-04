import { Worker, Job } from 'bullmq';
import Redis from 'ioredis';
import prisma from '../src/lib/prisma';
import { appendAuditCertificatePage, SignerAuditRecord } from '../src/lib/pdf/audit-page';
import { calculateSha256 } from '../src/lib/pdf/hash';
import { downloadFileFromStorage, uploadFileToStorage } from '../src/lib/storage';
import { QUEUE_NAME, JOB_FINALIZE_DOCUMENT, FinalizeDocumentJobData } from '../src/services/queue.service';
import { PDFDocument } from 'pdf-lib';

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

const redisConnection = new Redis(redisUrl, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
});

/**
 * Worker BullMQ yang bertugas memproses antrean 'pdf-processing'
 */
export const pdfProcessorWorker = new Worker(
  QUEUE_NAME,
  async (job: Job<FinalizeDocumentJobData>) => {
    console.log(
      `\n[Worker] Memulai pemrosesan Job ID: ${job.id} | Nama: ${job.name} | Doc ID: ${job.data.documentId}`
    );

    if (job.name !== JOB_FINALIZE_DOCUMENT) {
      console.warn(`[Worker] Job tipe '${job.name}' tidak dikenali, lewati.`);
      return;
    }

    const { documentId, completedAt } = job.data;

    // 1. Ambil data dokumen dan seluruh relasi terkait dari database via Prisma
    const document = await prisma.document.findUnique({
      where: { id: documentId },
      include: {
        signers: {
          orderBy: { signOrder: 'asc' },
          include: {
            user: true,
          },
        },
        auditLogs: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!document) {
      throw new Error(`[Worker] Dokumen dengan ID '${documentId}' tidak ditemukan.`);
    }

    // Tentukan file PDF input (gunakan fileCurrentPath intermediate, atau fallback ke fileOriginalPath)
    const sourceFilePath = document.fileCurrentPath || document.fileOriginalPath;
    console.log(`[Worker] 1. Mengunduh berkas intermediate dari: ${sourceFilePath}`);

    // 2. Unduh berkas PDF intermediate dari storage
    const intermediatePdfBuffer = await downloadFileFromStorage(sourceFilePath);

    // 3. Susun data riwayat penandatangan untuk Sertifikat Audit
    const signerAuditRecords: SignerAuditRecord[] = document.signers.map((signer) => ({
      signOrder: signer.signOrder,
      name: signer.user.name,
      email: signer.user.email,
      role: signer.user.role,
      signedAt: signer.signedAt ?? new Date(),
      ipAddress: signer.ipAddress ?? undefined,
      userAgent: signer.userAgent ?? undefined,
    }));

    console.log(
      `[Worker] 2. Menggabungkan Sertifikat Integritas (Audit Page) untuk ${signerAuditRecords.length} penandatangan...`
    );

    // 4. Panggil appendAuditCertificatePage untuk menyematkan halaman sertifikat integritas di akhir PDF
    const verificationUrl =
      process.env.APP_URL
        ? `${process.env.APP_URL}/documents/${document.id}/audit`
        : `https://signature.internal.corp/documents/${document.id}/audit`;

    const certifiedPdfBuffer = await appendAuditCertificatePage({
      pdfBuffer: intermediatePdfBuffer,
      documentId: document.id,
      documentTitle: document.title,
      sha256Original: document.sha256Original,
      completedAt: completedAt || new Date(),
      verificationUrl,
      signers: signerAuditRecords,
    });

    // 5. Hitung checksum SHA-256 final dari berkas yang sudah di-flattening secara permanen
    const sha256Final = calculateSha256(certifiedPdfBuffer);
    console.log(`[Worker] 3. Checksum SHA-256 Final berhasil dihitung: ${sha256Final}`);

    // 6. Unggah berkas final ke storage path fileFinalPath
    const finalStoragePath = `storage/final/${document.id}_final_certified.pdf`;
    const savedFinalPath = await uploadFileToStorage(finalStoragePath, certifiedPdfBuffer);
    console.log(`[Worker] 4. Berkas final tersimpan di storage: ${savedFinalPath}`);

    // Ambil total halaman dokumen final untuk metadata
    const finalDocPdf = await PDFDocument.load(certifiedPdfBuffer);
    const finalPageCount = finalDocPdf.getPageCount();

    // 7. Update record dokumen di PostgreSQL dengan nilai fileFinalPath dan sha256Final
    const updatedDoc = await prisma.document.update({
      where: { id: document.id },
      data: {
        fileFinalPath: savedFinalPath,
        sha256Final,
      },
    });

    // 8. Simpan log audit bahwa dokumen telah sukses di-lock dan diverifikasi
    await prisma.auditLog.create({
      data: {
        documentId: document.id,
        action: 'DOCUMENT_LOCKED_AND_VERIFIED',
        metadata: {
          fileFinalPath: savedFinalPath,
          sha256Final,
          totalPages: finalPageCount,
          totalSigners: document.signers.length,
          lockedAt: new Date().toISOString(),
          workerJobId: job.id,
        },
      },
    });

    console.log(
      `[Worker]  Dokumen '${document.title}' (ID: ${document.id}) sukses di-lock dan diverifikasi!\n`
    );

    return {
      success: true,
      documentId: updatedDoc.id,
      fileFinalPath: savedFinalPath,
      sha256Final,
    };
  },
  {
    connection: redisConnection,
    concurrency: 5,
  }
);

// Event Listeners Worker
pdfProcessorWorker.on('completed', (job) => {
  console.log(`[Worker Event] Job ID ${job.id} selesai dieksekusi dengan sukses.`);
});

pdfProcessorWorker.on('failed', (job, err) => {
  console.error(`[Worker Event] Job ID ${job?.id} GAGAL dieksekusi:`, err.message);
});

// Penanganan Graceful Shutdown
const handleGracefulShutdown = async (signal: string) => {
  console.log(`\n[Worker] Menerima sinyal ${signal}. Menutup worker dengan aman...`);
  await pdfProcessorWorker.close();
  await redisConnection.quit();
  await prisma.$disconnect();
  console.log('[Worker] Worker berhasil dimatikan.');
  process.exit(0);
};

process.on('SIGINT', () => handleGracefulShutdown('SIGINT'));
process.on('SIGTERM', () => handleGracefulShutdown('SIGTERM'));

export default pdfProcessorWorker;


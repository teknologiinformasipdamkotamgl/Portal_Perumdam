import prisma from '../lib/prisma';
import { DocumentStatus, SignerStatus, Prisma } from '@prisma/client';
import { enqueueDocumentFinalization } from './queue.service';

export interface SignDocumentStepParams {
  documentId: string;
  userId: string;
  signatureImg: string; // URL file / key storage / base64 string
  ipAddress?: string;
  userAgent?: string;
  updatedFileCurrentPath?: string; // Path PDF terbaru setelah di-stamp tanda tangan
  metadata?: Prisma.InputJsonValue;
}

export interface SignDocumentStepResult {
  isCompleted: boolean;
  documentId: string;
  currentStep: number;
  signedByUserId: string;
  nextSignerId?: string;
  nextSignerOrder?: number;
}

export interface RejectDocumentParams {
  documentId: string;
  userId: string;
  rejectionReason: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Prisma.InputJsonValue;
}

export interface RejectDocumentResult {
  documentId: string;
  status: DocumentStatus;
  rejectionReason: string;
  rejectedByUserId: string;
}

/**
 * Service untuk mengelola transisi state persetujuan tanda tangan sekuensial.
 */
export class DocumentTransitionService {
  /**
   * Menandatangani tahap dokumen yang aktif dalam transaksi database atomik (prisma.$transaction).
   */
  static async signDocumentStep(
    params: SignDocumentStepParams
  ): Promise<SignDocumentStepResult> {
    const signedAt = new Date();
    let shouldEnqueueFinalization = false;

    // 1. Eksekusi seluruh mutasi state di dalam prisma.$transaction
    const result = await prisma.$transaction(async (tx) => {
      // Ambil dokumen beserta relasi seluruh signers yang diurutkan berdasarkan signOrder
      const document = await tx.document.findUnique({
        where: { id: params.documentId },
        include: {
          signers: {
            orderBy: { signOrder: 'asc' },
          },
        },
      });

      if (!document) {
        throw new Error(`Dokumen dengan ID '${params.documentId}' tidak ditemukan.`);
      }

      // Validasi 1: Dokumen harus berstatus IN_PROGRESS
      if (document.status !== DocumentStatus.IN_PROGRESS) {
        throw new Error(
          `Dokumen tidak dapat ditandatangani. Status dokumen saat ini: ${document.status} (wajib IN_PROGRESS).`
        );
      }

      // Validasi 2: Cari signer yang berhak menandatangani pada tahap saat ini (signOrder === document.currentStep)
      const currentSigner = document.signers.find(
        (signer) => signer.signOrder === document.currentStep
      );

      if (!currentSigner) {
        throw new Error(
          `Signer untuk tahapan urutan ke-${document.currentStep} tidak ditemukan pada dokumen ini.`
        );
      }

      // Validasi 3: User saat ini harus cocok dengan signer pada tahapan ini
      if (currentSigner.userId !== params.userId) {
        throw new Error(
          `Akses ditolak: User '${params.userId}' bukan penandatangan yang berwenang pada tahapan ke-${document.currentStep}.`
        );
      }

      // Validasi 4: Status signer harus READY
      if (currentSigner.status !== SignerStatus.READY) {
        throw new Error(
          `Status penandatangan tidak valid (${currentSigner.status}). Hanya signer berstatus READY yang dapat menandatangani.`
        );
      }

      // Mutasi 1: Update status signer aktif menjadi SIGNED beserta jejak auditnya
      await tx.documentSigner.update({
        where: { id: currentSigner.id },
        data: {
          status: SignerStatus.SIGNED,
          signedAt,
          ipAddress: params.ipAddress,
          userAgent: params.userAgent,
          signatureImg: params.signatureImg,
        },
      });

      // Mutasi 2: Buat entri AuditLog untuk action DOCUMENT_SIGNED
      await tx.auditLog.create({
        data: {
          documentId: document.id,
          actorId: params.userId,
          action: 'DOCUMENT_SIGNED',
          metadata: {
            step: document.currentStep,
            signerId: currentSigner.id,
            signedAt: signedAt.toISOString(),
            ipAddress: params.ipAddress,
            userAgent: params.userAgent,
            ...(typeof params.metadata === 'object' && params.metadata !== null
              ? params.metadata
              : {}),
          },
        },
      });

      // Cek signer berikutnya (signOrder = currentStep + 1)
      const nextSigner = document.signers.find(
        (signer) => signer.signOrder === document.currentStep + 1
      );

      if (nextSigner) {
        // --- SKENARIO A: MASIH ADA SIGNER BERIKUTNYA ---
        // Ubah status signer berikutnya menjadi READY
        await tx.documentSigner.update({
          where: { id: nextSigner.id },
          data: {
            status: SignerStatus.READY,
          },
        });

        // Naikkan document.currentStep dan update fileCurrentPath jika ada file intermediate baru
        const updatedDoc = await tx.document.update({
          where: { id: document.id },
          data: {
            currentStep: document.currentStep + 1,
            fileCurrentPath: params.updatedFileCurrentPath ?? document.fileCurrentPath,
          },
        });

        return {
          isCompleted: false,
          documentId: updatedDoc.id,
          currentStep: updatedDoc.currentStep,
          signedByUserId: params.userId,
          nextSignerId: nextSigner.id,
          nextSignerOrder: nextSigner.signOrder,
        };
      } else {
        // --- SKENARIO B: SIGNER TERAKHIR SELESAI (DOKUMEN COMPLETED) ---
        // Ubah status dokumen menjadi COMPLETED
        const updatedDoc = await tx.document.update({
          where: { id: document.id },
          data: {
            status: DocumentStatus.COMPLETED,
            fileCurrentPath: params.updatedFileCurrentPath ?? document.fileCurrentPath,
          },
        });

        // Buat entri AuditLog untuk action DOCUMENT_COMPLETED
        await tx.auditLog.create({
          data: {
            documentId: document.id,
            actorId: params.userId,
            action: 'DOCUMENT_COMPLETED',
            metadata: {
              completedAt: signedAt.toISOString(),
              totalSigners: document.signers.length,
              finalStep: document.currentStep,
              ...(typeof params.metadata === 'object' && params.metadata !== null
                ? params.metadata
                : {}),
            },
          },
        });

        shouldEnqueueFinalization = true;

        return {
          isCompleted: true,
          documentId: updatedDoc.id,
          currentStep: updatedDoc.currentStep,
          signedByUserId: params.userId,
        };
      }
    });

    // 2. Jika dokumen telah rampung (COMPLETED), panggil job antrean dan sinkronkan ke Presensi
    if (shouldEnqueueFinalization) {
      await enqueueDocumentFinalization({
        documentId: result.documentId,
        completedAt: signedAt,
      });
      await notifyPresensiWebhook(result.documentId, 'COMPLETED');
    }

    return result;
  }

  /**
   * Membatalkan/menolak alur dokumen sekuensial seketika.
   */
  static async rejectDocument(
    params: RejectDocumentParams
  ): Promise<RejectDocumentResult> {
    const rejectedAt = new Date();

    const result = await prisma.$transaction(async (tx) => {
      const document = await tx.document.findUnique({
        where: { id: params.documentId },
        include: {
          signers: true,
        },
      });

      if (!document) {
        throw new Error(`Dokumen dengan ID '${params.documentId}' tidak ditemukan.`);
      }

      // Validasi: Hanya dokumen yang belum selesai yang bisa ditolak
      if (
        document.status === DocumentStatus.COMPLETED ||
        document.status === DocumentStatus.REJECTED
      ) {
        throw new Error(
          `Dokumen tidak dapat ditolak karena sudah berstatus ${document.status}.`
        );
      }

      // Validasi: User yang menolak harus signer yang berhak pada tahap aktif atau salah satu penandatangan
      const activeSigner = document.signers.find(
        (s) => s.signOrder === document.currentStep
      );

      if (!activeSigner || activeSigner.userId !== params.userId) {
        // Bisa juga diperbolehkan jika user adalah admin, namun defaultnya adalah signer yang sedang aktif
        const isParticipant = document.signers.some((s) => s.userId === params.userId);
        if (!isParticipant) {
          throw new Error(
            `Akses ditolak: User '${params.userId}' tidak terlibat dalam alur persetujuan dokumen ini.`
          );
        }
      }

      // 1. Mutasi status signer yang relevan menjadi REJECTED
      await tx.documentSigner.updateMany({
        where: {
          documentId: params.documentId,
          userId: params.userId,
          status: { in: [SignerStatus.READY, SignerStatus.WAITING] },
        },
        data: {
          status: SignerStatus.REJECTED,
        },
      });

      // 2. Batalkan dokumen: status menjadi REJECTED dan simpan alasan penolakan
      const updatedDoc = await tx.document.update({
        where: { id: params.documentId },
        data: {
          status: DocumentStatus.REJECTED,
          rejectionReason: params.rejectionReason,
        },
      });

      // 3. Catat entri AuditLog untuk action DOCUMENT_REJECTED
      await tx.auditLog.create({
        data: {
          documentId: params.documentId,
          actorId: params.userId,
          action: 'DOCUMENT_REJECTED',
          metadata: {
            rejectionReason: params.rejectionReason,
            rejectedAt: rejectedAt.toISOString(),
            stepWhenRejected: document.currentStep,
            ipAddress: params.ipAddress,
            userAgent: params.userAgent,
            ...(typeof params.metadata === 'object' && params.metadata !== null
              ? params.metadata
              : {}),
          },
        },
      });

      return {
        documentId: updatedDoc.id,
        status: updatedDoc.status,
        rejectionReason: params.rejectionReason,
        rejectedByUserId: params.userId,
      };
    });

    await notifyPresensiWebhook(result.documentId, 'REJECTED');
    return result;
  }
}

async function notifyPresensiWebhook(
  documentId: string,
  status: 'COMPLETED' | 'REJECTED'
) {
  const webhookUrl =
    process.env.PRESENSI_WEBHOOK_URL ||
    `${process.env.NEXT_PUBLIC_PRESENSI_URL || 'http://localhost:3001'}/api/internal/tte-webhook`;
  const internalApiKey =
    process.env.INTERNAL_API_KEY ||
    process.env.NEXTAUTH_SECRET ||
    'c4a7f098d65e23b18d22904a8b79e51c8e19f7a0c8b3d6e5f8a129034789abcd';

  await fetch(webhookUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-internal-api-key': internalApiKey,
    },
    body: JSON.stringify({ documentId, status }),
  }).catch((err) => {
    console.warn('[TTE Webhook] Gagal sinkronisasi status dokumen ke Presensi:', err);
  });
}

// Export fungsi pembantu agar dapat diimpor langsung secara fungsional
export const signDocumentStep = DocumentTransitionService.signDocumentStep;
export const rejectDocument = DocumentTransitionService.rejectDocument;

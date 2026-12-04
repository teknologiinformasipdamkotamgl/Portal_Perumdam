import prisma from '../lib/prisma';
import { DocumentStatus, SignerStatus } from '@prisma/client';
import { applySignatureToPdf } from '../lib/pdf/stamp';
import { calculateSha256 } from '../lib/pdf/hash';
import { downloadFileFromStorage, uploadFileToStorage } from '../lib/storage';
import {
  signDocumentStep,
  SignDocumentStepResult,
  rejectDocument,
  RejectDocumentResult,
} from './document-transition.service';

export interface CreateDocumentInput {
  title: string;
  pdfBuffer: Buffer;
  creatorUserId?: string;
  currentStep?: number;
  signers: Array<{
    userId: string;
    signOrder: number;
    status?: SignerStatus;
    signedAt?: Date;
    fields: Array<{
      pageNumber: number;
      posX: number;
      posY: number;
      width: number;
      height: number;
      type?: 'SIGNATURE' | 'INITIAL' | 'DATE' | 'TEXT';
    }>;
  }>;
}

export interface ExecuteSignInput {
  documentId: string;
  userId: string;
  signatureImg: string; // Base64 data URL atau PNG buffer
  ipAddress?: string;
  userAgent?: string;
}

/**
 * Service Orkestrasi yang menyatukan seluruh siklus hidup dokumen:
 * Upload -> Penempatan Field -> Injeksi Stamping PDF -> State Machine DB -> Background Worker
 */
export class SigningOrchestratorService {
  /**
   * Membuat dokumen baru, mengunggah berkas asli, dan mendaftarkan signers serta koordinat field.
   */
  static async createDocumentWithSigners(input: CreateDocumentInput) {
    const { title, pdfBuffer, creatorUserId, signers } = input;

    // 1. Hitung SHA-256 asli
    const sha256Original = calculateSha256(pdfBuffer);

    // 2. Simpan berkas PDF asli ke storage
    const fileId = `doc_${Date.now()}`;
    const fileOriginalPath = `storage/docs/${fileId}_original.pdf`;
    await uploadFileToStorage(fileOriginalPath, pdfBuffer);

    // Urutkan signer berdasarkan signOrder
    const sortedSigners = [...signers].sort((a, b) => a.signOrder - b.signOrder);

    // 3. Simpan ke database dalam 1 transaksi
    return await prisma.$transaction(async (tx) => {
      const document = await tx.document.create({
        data: {
          title,
          fileOriginalPath,
          fileCurrentPath: fileOriginalPath,
          sha256Original,
          status: DocumentStatus.IN_PROGRESS,
          currentStep: input.currentStep ?? 1,
        },
      });

      // Buat entri signers dan signature fields
      for (const signerInput of sortedSigners) {
        // Gunakan status yang ditentukan secara eksplisit jika ada
        const initialStatus =
          signerInput.status ??
          (signerInput.signOrder === 1 ? SignerStatus.READY : SignerStatus.WAITING);

        const signerRecord = await tx.documentSigner.create({
          data: {
            documentId: document.id,
            userId: signerInput.userId,
            signOrder: signerInput.signOrder,
            status: initialStatus,
            signedAt: signerInput.signedAt ?? null,
          },
        });

        // Buat field tanda tangan untuk signer ini
        for (const field of signerInput.fields) {
          await tx.signatureField.create({
            data: {
              documentId: document.id,
              signerId: signerRecord.id,
              pageNumber: field.pageNumber,
              posX: field.posX,
              posY: field.posY,
              width: field.width,
              height: field.height,
              type: field.type ?? 'SIGNATURE',
            },
          });
        }
      }

      // Catat AuditLog inisiasi dokumen
      await tx.auditLog.create({
        data: {
          documentId: document.id,
          actorId: creatorUserId,
          action: 'DOCUMENT_CREATED',
          metadata: {
            title,
            sha256Original,
            totalSigners: signers.length,
            createdAt: new Date().toISOString(),
          },
        },
      });

      return document;
    });
  }

  /**
   * Menjalankan alur lengkap penandatanganan:
   * 1. Menemukan koordinat signature field milik user yang aktif
   * 2. Menyematkan tanda tangan ke berkas PDF intermediate via applySignatureToPdf
   * 3. Menyimpan berkas intermediate baru ke storage
   * 4. Memutasi state database dan memicu queue finalisasi jika selesai
   */
  static async executeSigningFlow(
    input: ExecuteSignInput
  ): Promise<SignDocumentStepResult> {
    const { documentId, userId, signatureImg, ipAddress, userAgent } = input;

    // 1. Ambil dokumen beserta relasi signer dan signature field
    const document = await prisma.document.findUnique({
      where: { id: documentId },
      include: {
        signers: {
          include: {
            signatureFields: true,
            user: true,
          },
        },
      },
    });

    if (!document) {
      throw new Error(`Dokumen dengan ID '${documentId}' tidak ditemukan.`);
    }

    if (document.status !== DocumentStatus.IN_PROGRESS) {
      throw new Error(
        `Dokumen tidak dapat ditandatangani. Status dokumen saat ini: ${document.status}`
      );
    }

    // Cari signer aktif saat ini
    const currentSigner = document.signers.find(
      (s) => s.signOrder === document.currentStep
    );

    if (!currentSigner || currentSigner.userId !== userId) {
      throw new Error(
        `User ini tidak memiliki hak menandatangani pada tahapan ke-${document.currentStep}.`
      );
    }

    // 2. Ambil berkas PDF intermediate terakhir
    const sourceFilePath = document.fileCurrentPath || document.fileOriginalPath;
    const currentPdfBuffer = await downloadFileFromStorage(sourceFilePath);

    // 3. Stamping tanda tangan ke dalam berkas PDF
    let updatedPdfBuffer = currentPdfBuffer;

    // Cari signature field yang relevan untuk signer ini
    const fieldsToSign = currentSigner.signatureFields.filter(
      (f) => f.type === 'SIGNATURE' || !f.type
    );

    if (fieldsToSign.length > 0) {
      for (const field of fieldsToSign) {
        updatedPdfBuffer = await applySignatureToPdf({
          pdfBuffer: updatedPdfBuffer,
          signatureImage: signatureImg,
          pageNumber: field.pageNumber,
          posX: field.posX,
          posY: field.posY,
          width: field.width,
          height: field.height,
        });
      }
    } else {
      // Jika tidak ada field spesifik yang ditentukan di DB, gunakan koordinat default pojok kanan bawah
      updatedPdfBuffer = await applySignatureToPdf({
        pdfBuffer: updatedPdfBuffer,
        signatureImage: signatureImg,
        pageNumber: 1,
        posX: 0.65,
        posY: 0.78,
        width: 0.25,
        height: 0.08,
      });
    }

    // 4. Simpan berkas PDF intermediate yang baru ke storage
    const newIntermediatePath = `storage/intermediate/${document.id}_step_${document.currentStep}_signed.pdf`;
    await uploadFileToStorage(newIntermediatePath, updatedPdfBuffer);

    // 5. Eksekusi transisi database melalui DocumentTransitionService
    return await signDocumentStep({
      documentId: document.id,
      userId,
      signatureImg,
      ipAddress,
      userAgent,
      updatedFileCurrentPath: newIntermediatePath,
    });
  }
}


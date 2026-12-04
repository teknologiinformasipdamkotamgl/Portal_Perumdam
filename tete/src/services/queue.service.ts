import { Queue } from 'bullmq';
import Redis from 'ioredis';

export const QUEUE_NAME = 'pdf-processing';
export const JOB_FINALIZE_DOCUMENT = 'FINALIZE_DOCUMENT';

export interface FinalizeDocumentJobData {
  documentId: string;
  completedAt: Date | string;
}

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

export const redisConnection = new Redis(redisUrl, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  lazyConnect: true,
});

export const pdfProcessingQueue = new Queue(QUEUE_NAME, {
  connection: redisConnection,
});

/**
 * Mendaftarkan job finalisasi dokumen ke antrean BullMQ 'pdf-processing'
 * dengan nama job 'FINALIZE_DOCUMENT'.
 */
export async function enqueueDocumentFinalization(
  data: FinalizeDocumentJobData
): Promise<void> {
  console.log(
    `[QueueService] Menambahkan job '${JOB_FINALIZE_DOCUMENT}' ke antrean '${QUEUE_NAME}' untuk Document ID: ${data.documentId}`
  );

  await pdfProcessingQueue.add(JOB_FINALIZE_DOCUMENT, data, {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000,
    },
    removeOnComplete: true,
  });
}

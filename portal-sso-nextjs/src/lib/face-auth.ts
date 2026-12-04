import { prisma } from "@/lib/prisma";

let faceTablePromise: Promise<void> | null = null;

/**
 * Memastikan tabel `user_faces` tersedia di MySQL tanpa migrasi manual.
 */
export async function ensureFaceTable(): Promise<void> {
  if (!faceTablePromise) {
    faceTablePromise = prisma
      .$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS user_faces (
          id INT NOT NULL AUTO_INCREMENT,
          user_id INT NOT NULL,
          descriptor_json TEXT NOT NULL,
          updated_at TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0) ON UPDATE CURRENT_TIMESTAMP(0),
          PRIMARY KEY (id),
          UNIQUE INDEX UK_face_user (user_id)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
      `)
      .then(() => undefined)
      .catch((err) => {
        faceTablePromise = null;
        throw err;
      });
  }
  return faceTablePromise;
}

export function isValidDescriptor(input: unknown): input is number[] {
  return (
    Array.isArray(input) &&
    input.length === 128 &&
    input.every((v) => typeof v === "number" && Number.isFinite(v))
  );
}

export function euclideanDistance(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

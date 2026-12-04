import { createHash } from 'crypto';

/**
 * Menghitung checksum SHA-256 dari Buffer atau Uint8Array secara deterministik.
 *
 * @param data - Buffer atau Uint8Array berkas
 * @returns String heksadesimal 64 karakter dari SHA-256 checksum
 */
export function calculateSha256(data: Buffer | Uint8Array): string {
  return createHash('sha256').update(data).digest('hex');
}

/**
 * Memverifikasi apakah buffer berkas cocok dengan checksum SHA-256 yang diharapkan.
 */
export function verifySha256(
  data: Buffer | Uint8Array,
  expectedHash: string
): boolean {
  const actualHash = calculateSha256(data);
  return actualHash.toLowerCase() === expectedHash.toLowerCase();
}


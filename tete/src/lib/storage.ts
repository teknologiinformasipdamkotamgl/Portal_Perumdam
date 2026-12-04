import fs from 'fs';
import path from 'path';

/**
 * Mengunduh berkas dari storage lokal atau cloud storage ke dalam format Buffer.
 */
export async function downloadFileFromStorage(
  filePathOrUrl: string
): Promise<Buffer> {
  // 1. Cek jika path lokal absolut atau relatif langsung ditemukan
  if (fs.existsSync(filePathOrUrl)) {
    return await fs.promises.readFile(filePathOrUrl);
  }

  const resolved = path.resolve(process.cwd(), filePathOrUrl);
  if (fs.existsSync(resolved)) {
    return await fs.promises.readFile(resolved);
  }

  // 2. Cek jika file tersimpan di direktori storage/
  const storageFallback = path.resolve(process.cwd(), 'storage', path.basename(filePathOrUrl));
  if (fs.existsSync(storageFallback)) {
    return await fs.promises.readFile(storageFallback);
  }

  // 3. Cek jika URL HTTP/HTTPS (S3 pre-signed URL / Cloudflare R2)
  if (filePathOrUrl.startsWith('http://') || filePathOrUrl.startsWith('https://')) {
    const response = await fetch(filePathOrUrl);
    if (!response.ok) {
      throw new Error(`Gagal mengunduh berkas dari storage URL: ${response.statusText}`);
    }
    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  throw new Error(`Berkas tidak ditemukan pada path storage: ${filePathOrUrl}`);
}

/**
 * Mengunggah berkas buffer ke storage tujuan (lokal disk / S3).
 *
 * @param targetPath - Path penyimpanan target
 * @param buffer - Buffer berkas yang akan disimpan
 * @returns Path lengkap berkas yang telah disimpan
 */
export async function uploadFileToStorage(
  targetPath: string,
  buffer: Buffer
): Promise<string> {
  const resolvedPath = path.isAbsolute(targetPath)
    ? targetPath
    : path.resolve(process.cwd(), targetPath);

  const dir = path.dirname(resolvedPath);
  if (!fs.existsSync(dir)) {
    await fs.promises.mkdir(dir, { recursive: true });
  }

  await fs.promises.writeFile(resolvedPath, buffer);
  return resolvedPath;
}


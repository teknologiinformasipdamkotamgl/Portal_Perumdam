import { PDFDocument } from 'pdf-lib';

export interface ApplySignatureParams {
  /** Buffer atau Uint8Array dari berkas PDF sumber */
  pdfBuffer: Buffer | Uint8Array;
  /** Buffer PNG tanda tangan atau string Base64 (dengan atau tanpa prefix data:image/png;base64,) */
  signatureImage: Buffer | Uint8Array | string;
  /** Nomor halaman tujuan tanda tangan (1-based index) */
  pageNumber: number;
  /** Posisi horizontal (0.0 - 1.0) relatif dari sisi kiri halaman */
  posX: number;
  /** Posisi vertikal (0.0 - 1.0) relatif dari sisi atas layar browser */
  posY: number;
  /** Lebar kotak tanda tangan (0.0 - 1.0) relatif terhadap lebar halaman */
  width: number;
  /** Tinggi kotak tanda tangan (0.0 - 1.0) relatif terhadap tinggi halaman */
  height: number;
}

/**
 * Menyematkan gambar tanda tangan ke dalam halaman PDF pada koordinat yang ditentukan.
 *
 * Menerapkan rumus konversi koordinat dari Web DOM (origin kiri-atas) ke PDF Spec (origin kiri-bawah):
 * - pdfX = posX * pageWidth
 * - boxWidth = width * pageWidth
 * - boxHeight = height * pageHeight
 * - pdfY = pageHeight - (posY * pageHeight) - boxHeight
 *
 * @param params - Konfigurasi penempatan dan buffer dokumen & tanda tangan
 * @returns Buffer PDF yang telah disematkan tanda tangan
 */
export async function applySignatureToPdf(
  params: ApplySignatureParams
): Promise<Buffer> {
  const { pdfBuffer, signatureImage, pageNumber, posX, posY, width, height } =
    params;

  // 1. Muat dokumen PDF menggunakan pdf-lib
  const pdfDoc = await PDFDocument.load(pdfBuffer);
  const totalPages = pdfDoc.getPageCount();

  // Validasi nomor halaman (1-based index)
  if (pageNumber < 1 || pageNumber > totalPages) {
    throw new Error(
      `Nomor halaman ${pageNumber} tidak valid. Dokumen hanya memiliki ${totalPages} halaman.`
    );
  }

  // 2. Ambil halaman target (konversi ke 0-based index)
  const page = pdfDoc.getPage(pageNumber - 1);
  const pageWidth = page.getWidth();
  const pageHeight = page.getHeight();

  // 3. Normalisasi buffer gambar tanda tangan
  let imageBuffer: Buffer;
  if (typeof signatureImage === 'string') {
    // Tangani format data URL jika ada (data:image/png;base64,...)
    const base64Data = signatureImage.includes(';base64,')
      ? signatureImage.split(';base64,')[1]
      : signatureImage;
    imageBuffer = Buffer.from(base64Data, 'base64');
  } else if (Buffer.isBuffer(signatureImage)) {
    imageBuffer = signatureImage;
  } else {
    imageBuffer = Buffer.from(signatureImage);
  }

  // 4. Sematkan gambar ke dalam dokumen PDF (dukung PNG dan JPEG)
  let embeddedImage;
  try {
    embeddedImage = await pdfDoc.embedPng(imageBuffer);
  } catch {
    // Fallback coba sebagai JPEG jika PNG parsing gagal
    embeddedImage = await pdfDoc.embedJpg(imageBuffer);
  }

  // 5. Kalkulasi dimensi dan konversi koordinat (Browser Top-Left -> PDF Bottom-Left)
  const boxWidth = width * pageWidth;
  const boxHeight = height * pageHeight;
  const pdfX = posX * pageWidth;
  const pdfY = pageHeight - posY * pageHeight - boxHeight;

  // 6. Gambar tanda tangan pada koordinat presisi
  page.drawImage(embeddedImage, {
    x: pdfX,
    y: pdfY,
    width: boxWidth,
    height: boxHeight,
  });

  // 7. Simpan dokumen PDF yang telah dimodifikasi
  const modifiedPdfBytes = await pdfDoc.save();
  return Buffer.from(modifiedPdfBytes);
}


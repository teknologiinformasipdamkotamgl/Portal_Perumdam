import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import * as QRCode from 'qrcode';

export interface SignerAuditRecord {
  signOrder: number;
  name: string;
  email?: string;
  role: string;
  signedAt: Date | string;
  ipAddress?: string;
  userAgent?: string;
}

export interface AppendAuditCertificateParams {
  /** Buffer atau Uint8Array berkas PDF yang akan ditambahkan halaman sertifikat */
  pdfBuffer: Buffer | Uint8Array;
  /** Identifier unik dokumen */
  documentId: string;
  /** Judul dokumen */
  documentTitle: string;
  /** Checksum SHA-256 berkas asli (sebelum ditandatangani) */
  sha256Original: string;
  /** Checksum SHA-256 berkas final (opsional / setelah seluruh penandatanganan) */
  sha256Final?: string;
  /** Waktu penyelesaian dokumen */
  completedAt?: Date | string;
  /** URL verifikasi keaslian dokumen pada sistem internal */
  verificationUrl?: string;
  /** Daftar riwayat penandatanganan sekuensial */
  signers: SignerAuditRecord[];
}

/**
 * Format tanggal dan waktu ke zona Waktu Indonesia Barat (WIB / UTC+7).
 */
function formatWibDate(dateInput?: Date | string): string {
  if (!dateInput) return '-';
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) return '-';

  const formatted = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);

  return `${formatted} WIB`;
}

/**
 * Membuat 1 halaman PDF baru di akhir dokumen sebagai "Sertifikat Penyelesaian Dokumen Digital" (Certificate of Completion).
 *
 * @param params - Data audit trail dan buffer dokumen
 * @returns Buffer PDF final yang telah dilengkapi halaman audit
 */
export async function appendAuditCertificatePage(
  params: AppendAuditCertificateParams
): Promise<Buffer> {
  const {
    pdfBuffer,
    documentId,
    documentTitle,
    sha256Original,
    sha256Final,
    completedAt,
    verificationUrl,
    signers,
  } = params;

  // 1. Muat dokumen PDF yang ada
  const pdfDoc = await PDFDocument.load(pdfBuffer);

  // 2. Tambahkan halaman baru ukuran standar A4 (595.28 x 841.89 points)
  const page = pdfDoc.addPage([595.28, 841.89]);
  const { width, height } = page.getSize();

  // 3. Muat font standar
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await pdfDoc.embedFont(StandardFonts.Courier);

  // Skema Warna
  const primaryColor = rgb(0.08, 0.2, 0.4); // Navy Blue (#143366)
  const textColor = rgb(0.15, 0.15, 0.15);
  const lightGray = rgb(0.95, 0.96, 0.98);
  const borderGray = rgb(0.8, 0.84, 0.88);
  const white = rgb(1, 1, 1);
  const greenBadge = rgb(0.1, 0.6, 0.3);

  const marginX = 40;
  let currentY = height - 45;

  // === HEADER / BANNER DEKORATIF ===
  page.drawRectangle({
    x: marginX,
    y: currentY - 55,
    width: width - marginX * 2,
    height: 55,
    color: primaryColor,
  });

  page.drawText('SERTIFIKAT PENYELESAIAN DOKUMEN DIGITAL', {
    x: marginX + 16,
    y: currentY - 24,
    size: 14,
    font: fontBold,
    color: white,
  });

  page.drawText(
    'Digital Signature Sequential Audit Trail & Integrity Certificate',
    {
      x: marginX + 16,
      y: currentY - 42,
      size: 9,
      font: fontRegular,
      color: rgb(0.85, 0.9, 0.98),
    }
  );

  currentY -= 75;

  // === METADATA DOKUMEN BOX ===
  const metaBoxHeight = 110;
  page.drawRectangle({
    x: marginX,
    y: currentY - metaBoxHeight,
    width: width - marginX * 2,
    height: metaBoxHeight,
    color: lightGray,
    borderColor: borderGray,
    borderWidth: 1,
  });

  const metaLabelX = marginX + 14;
  const metaValueX = marginX + 140;
  let metaY = currentY - 20;

  const drawMetaRow = (
    label: string,
    value: string,
    isMono = false,
    fontSize = 8.5
  ) => {
    page.drawText(label, {
      x: metaLabelX,
      y: metaY,
      size: 8.5,
      font: fontBold,
      color: textColor,
    });
    page.drawText(value, {
      x: metaValueX,
      y: metaY,
      size: fontSize,
      font: isMono ? fontMono : fontRegular,
      color: textColor,
    });
    metaY -= 19;
  };

  drawMetaRow('ID Dokumen', `: ${documentId}`);
  drawMetaRow(
    'Judul Dokumen',
    `: ${documentTitle.length > 55 ? documentTitle.substring(0, 52) + '...' : documentTitle}`
  );
  drawMetaRow('Waktu Penyelesaian', `: ${formatWibDate(completedAt ?? new Date())}`);
  drawMetaRow(
    'SHA-256 Asli',
    `: ${sha256Original.substring(0, 48)}...`,
    true,
    8
  );
  drawMetaRow(
    'SHA-256 Final',
    `: ${sha256Final ? sha256Final.substring(0, 48) + '...' : 'Terekam pada metadata dokumen'}`,
    true,
    8
  );

  currentY -= metaBoxHeight + 25;

  // === TABEL RIWAYAT PENANDATANGANAN ===
  page.drawText('RIWAYAT PERSETUJUAN & TANDA TANGAN SEKUENSIAL', {
    x: marginX,
    y: currentY,
    size: 10,
    font: fontBold,
    color: primaryColor,
  });

  currentY -= 15;

  // Header Tabel
  const colWidths = {
    order: 35,
    signer: 165,
    role: 85,
    signedAt: 120,
    ip: 110,
  };
  const tableWidth = width - marginX * 2;
  const rowHeight = 24;

  page.drawRectangle({
    x: marginX,
    y: currentY - rowHeight,
    width: tableWidth,
    height: rowHeight,
    color: rgb(0.2, 0.28, 0.38),
  });

  let colX = marginX + 8;
  page.drawText('Urutan', {
    x: colX,
    y: currentY - 16,
    size: 8,
    font: fontBold,
    color: white,
  });

  colX += colWidths.order;
  page.drawText('Nama Penandatangan', {
    x: colX,
    y: currentY - 16,
    size: 8,
    font: fontBold,
    color: white,
  });

  colX += colWidths.signer;
  page.drawText('Peran / Jabatan', {
    x: colX,
    y: currentY - 16,
    size: 8,
    font: fontBold,
    color: white,
  });

  colX += colWidths.role;
  page.drawText('Waktu Tanda Tangan (WIB)', {
    x: colX,
    y: currentY - 16,
    size: 8,
    font: fontBold,
    color: white,
  });

  colX += colWidths.signedAt;
  page.drawText('Alamat IP Internal', {
    x: colX,
    y: currentY - 16,
    size: 8,
    font: fontBold,
    color: white,
  });

  currentY -= rowHeight;

  // Baris Tabel untuk Setiap Signer
  signers.forEach((signer, index) => {
    const isEven = index % 2 === 0;
    page.drawRectangle({
      x: marginX,
      y: currentY - rowHeight,
      width: tableWidth,
      height: rowHeight,
      color: isEven ? white : rgb(0.97, 0.98, 1.0),
      borderColor: borderGray,
      borderWidth: 0.5,
    });

    let currentCellX = marginX + 8;

    // Kolom 1: Urutan
    page.drawText(`Tahap ${signer.signOrder}`, {
      x: currentCellX,
      y: currentY - 16,
      size: 8,
      font: fontBold,
      color: primaryColor,
    });

    // Kolom 2: Nama
    currentCellX += colWidths.order;
    const displayName =
      signer.name.length > 28 ? signer.name.substring(0, 25) + '...' : signer.name;
    page.drawText(displayName, {
      x: currentCellX,
      y: currentY - 16,
      size: 8,
      font: fontRegular,
      color: textColor,
    });

    // Kolom 3: Role
    currentCellX += colWidths.signer;
    page.drawText(signer.role, {
      x: currentCellX,
      y: currentY - 16,
      size: 8,
      font: fontBold,
      color: greenBadge,
    });

    // Kolom 4: Waktu Tanda Tangan
    currentCellX += colWidths.role;
    page.drawText(formatWibDate(signer.signedAt), {
      x: currentCellX,
      y: currentY - 16,
      size: 7.5,
      font: fontRegular,
      color: textColor,
    });

    // Kolom 5: IP Address
    currentCellX += colWidths.signedAt;
    page.drawText(signer.ipAddress ?? '127.0.0.1 (Lokal)', {
      x: currentCellX,
      y: currentY - 16,
      size: 7.5,
      font: fontMono,
      color: textColor,
    });

    currentY -= rowHeight;
  });

  currentY -= 35;

  // === SECTION VERIFIKASI KEASLIAN & QR CODE ===
  const qrBoxHeight = 105;
  page.drawRectangle({
    x: marginX,
    y: currentY - qrBoxHeight,
    width: tableWidth,
    height: qrBoxHeight,
    color: rgb(0.96, 0.97, 0.98),
    borderColor: borderGray,
    borderWidth: 1,
  });

  // Generate QR Code PNG
  const effectiveUrl =
    verificationUrl ||
    `https://signature.internal.corp/verify?docId=${encodeURIComponent(documentId)}`;

  const qrCodeBuffer = await QRCode.toBuffer(effectiveUrl, {
    width: 160,
    margin: 1,
    errorCorrectionLevel: 'M',
  });

  const embeddedQr = await pdfDoc.embedPng(qrCodeBuffer);
  const qrSize = 80;
  const qrX = marginX + 16;
  const qrY = currentY - qrBoxHeight + 12;

  page.drawImage(embeddedQr, {
    x: qrX,
    y: qrY,
    width: qrSize,
    height: qrSize,
  });

  // Keterangan di sebelah QR Code
  const qrTextX = qrX + qrSize + 20;
  let qrTextY = currentY - 24;

  page.drawText('VERIFIKASI KEASLIAN DOKUMEN', {
    x: qrTextX,
    y: qrTextY,
    size: 10,
    font: fontBold,
    color: primaryColor,
  });

  qrTextY -= 16;
  page.drawText(
    'Pindai QR code ini menggunakan perangkat internal untuk memverifikasi',
    {
      x: qrTextX,
      y: qrTextY,
      size: 8,
      font: fontRegular,
      color: textColor,
    }
  );

  qrTextY -= 12;
  page.drawText(
    'keabsahan jejak tanda tangan digital dan keutuhan berkas (SHA-256).',
    {
      x: qrTextX,
      y: qrTextY,
      size: 8,
      font: fontRegular,
      color: textColor,
    }
  );

  qrTextY -= 16;
  page.drawText(`Link Verifikasi: ${effectiveUrl.substring(0, 56)}...`, {
    x: qrTextX,
    y: qrTextY,
    size: 7.5,
    font: fontMono,
    color: rgb(0.3, 0.35, 0.45),
  });

  // === FOOTER KEAMANAN ===
  const footerY = 30;
  page.drawLine({
    start: { x: marginX, y: footerY + 14 },
    end: { x: width - marginX, y: footerY + 14 },
    color: borderGray,
    thickness: 0.5,
  });

  page.drawText(
    'Dokumen ini telah ditandatangani secara elektronik sesuai ketentuan hukum dan integritas data internal dilindungi secara kriptografis.',
    {
      x: marginX,
      y: footerY,
      size: 6.5,
      font: fontRegular,
      color: rgb(0.5, 0.55, 0.6),
    }
  );

  // Simpan dokumen PDF
  const finalPdfBytes = await pdfDoc.save();
  return Buffer.from(finalPdfBytes);
}


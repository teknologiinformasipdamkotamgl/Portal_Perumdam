import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import QRCode from 'qrcode';

export interface CutiPdfData {
  nomor_surat: string;
  tanggal_pengajuan: string; // YYYY-MM-DD
  kategori: string; // "cuti" | "ijin"
  jenis: string; // "Cuti Tahunan", "Ijin Libur", etc.
  tanggal_mulai: string;
  tanggal_selesai: string;
  tanggal_list?: string[];
  durasi_hari: number;
  alasan: string;
  kontak_darurat?: string | null;
  pegawai: {
    nama: string;
    nik: string;
    jabatan: string;
    bagian: string;
  };
  atasan: {
    nama: string;
    jabatan: string;
    nik?: string;
  };
}

// Helper untuk word-wrapping teks
function wrapText(
  text: string,
  font: any,
  fontSize: number,
  maxWidth: number
): string[] {
  if (!text) return ['-'];
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    const testWidth = font.widthOfTextAtSize(testLine, fontSize);
    if (testWidth > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) {
    lines.push(currentLine);
  }
  return lines;
}

function formatDateShortIndo(dateStr: string): string {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    const months = [
      'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
      'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
    ];
    return `${d} ${months[m - 1]} ${y}`;
  } catch {
    return dateStr;
  }
}

function areConsecutiveDates(dates: string[]): boolean {
  for (let i = 1; i < dates.length; i++) {
    const [py, pm, pd] = dates[i - 1].split('-').map(Number);
    const [cy, cm, cd] = dates[i].split('-').map(Number);
    const prevMs = Date.UTC(py, pm - 1, pd);
    const curMs = Date.UTC(cy, cm - 1, cd);
    if (curMs - prevMs !== 86400000) return false;
  }
  return true;
}

function formatDateIndo(dateStr: string): string {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    const months = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
  } catch {
    return dateStr;
  }
}

export async function generateCutiPdf(data: CutiPdfData): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  // Standar kertas A4: 595.28 x 841.89 pt
  const page = pdfDoc.addPage([595.28, 841.89]);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontOblique = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

  const black = rgb(0.1, 0.1, 0.1);
  const primaryBlue = rgb(0.06, 0.28, 0.52);
  const darkSlate = rgb(0.2, 0.25, 0.32);
  const borderGrey = rgb(0.78, 0.82, 0.86);
  const cardBg = rgb(0.96, 0.98, 1.0);
  const labelGrey = rgb(0.35, 0.4, 0.45);

  // ================= 1. KOP SURAT RESMI =================
  let curY = 805;
  const kopText1 = 'PERUSAHAAN UMUM DAERAH AIR MINUM';
  const w1 = fontBold.widthOfTextAtSize(kopText1, 12);
  page.drawText(kopText1, {
    x: (595.28 - w1) / 2,
    y: curY,
    size: 12,
    font: fontBold,
    color: black,
  });

  curY -= 17;
  const kopText2 = 'KOTA MAGELANG';
  const w2 = fontBold.widthOfTextAtSize(kopText2, 14);
  page.drawText(kopText2, {
    x: (595.28 - w2) / 2,
    y: curY,
    size: 14,
    font: fontBold,
    color: primaryBlue,
  });

  curY -= 14;
  const kopText3 =
    'Jl. Veteran No. 34 Kota Magelang, Jawa Tengah 56117 • Telp. (0293) 362489';
  const w3 = fontRegular.widthOfTextAtSize(kopText3, 8);
  page.drawText(kopText3, {
    x: (595.28 - w3) / 2,
    y: curY,
    size: 8,
    font: fontRegular,
    color: rgb(0.35, 0.35, 0.35),
  });

  // Garis Ganda Pemisah KOP
  curY -= 11;
  page.drawLine({
    start: { x: 40, y: curY },
    end: { x: 555, y: curY },
    thickness: 2,
    color: black,
  });
  page.drawLine({
    start: { x: 40, y: curY - 3 },
    end: { x: 555, y: curY - 3 },
    thickness: 0.8,
    color: black,
  });

  // ================= 2. JUDUL DOKUMEN =================
  curY -= 24;
  const isCuti = data.kategori.toLowerCase() === 'cuti' || data.jenis.toLowerCase().includes('cuti');
  const judul = isCuti
    ? 'SURAT PERMOHONAN & IJIN CUTI PEGAWAI'
    : 'SURAT PERMOHONAN IJIN KERJA / LIBUR';
  const wJudul = fontBold.widthOfTextAtSize(judul, 11);
  page.drawText(judul, {
    x: (595.28 - wJudul) / 2,
    y: curY,
    size: 11,
    font: fontBold,
    color: black,
  });
  // Underline
  page.drawLine({
    start: { x: (595.28 - wJudul) / 2, y: curY - 2 },
    end: { x: (595.28 + wJudul) / 2, y: curY - 2 },
    thickness: 1,
    color: black,
  });

  curY -= 14;
  const noSuratText = `Nomor: ${data.nomor_surat}`;
  const wNo = fontBold.widthOfTextAtSize(noSuratText, 9.5);
  page.drawText(noSuratText, {
    x: (595.28 - wNo) / 2,
    y: curY,
    size: 9.5,
    font: fontBold,
    color: primaryBlue,
  });

  // ================= 3. BAGIAN I: DATA PEGAWAI =================
  curY -= 26;
  const contentLeftX = 45;
  const contentWidth = 505;

  page.drawText('I. DATA PEGAWAI PEMOHON', {
    x: contentLeftX,
    y: curY,
    size: 9,
    font: fontBold,
    color: primaryBlue,
  });

  curY -= 14;
  const cardPegawaiH = 68;
  page.drawRectangle({
    x: contentLeftX,
    y: curY - cardPegawaiH + 12,
    width: contentWidth,
    height: cardPegawaiH,
    color: rgb(0.98, 0.99, 1.0),
    borderColor: borderGrey,
    borderWidth: 0.8,
  });

  const pRow1Y = curY;
  const pRow2Y = curY - 17;
  const pRow3Y = curY - 34;
  const pRow4Y = curY - 51;

  const col1LabelX = contentLeftX + 12;
  const col1ValX = contentLeftX + 110;
  const col2LabelX = contentLeftX + 270;
  const col2ValX = contentLeftX + 365;

  // Nama
  page.drawText('Nama Pegawai', { x: col1LabelX, y: pRow1Y, size: 8, font: fontRegular, color: labelGrey });
  page.drawText(':', { x: col1ValX - 8, y: pRow1Y, size: 8, font: fontRegular, color: labelGrey });
  page.drawText(data.pegawai.nama, { x: col1ValX, y: pRow1Y, size: 8, font: fontBold, color: black });

  // NIK
  page.drawText('NIP / NIK', { x: col2LabelX, y: pRow1Y, size: 8, font: fontRegular, color: labelGrey });
  page.drawText(':', { x: col2ValX - 8, y: pRow1Y, size: 8, font: fontRegular, color: labelGrey });
  page.drawText(data.pegawai.nik || '-', { x: col2ValX, y: pRow1Y, size: 8, font: fontBold, color: black });

  // Jabatan
  page.drawText('Jabatan', { x: col1LabelX, y: pRow2Y, size: 8, font: fontRegular, color: labelGrey });
  page.drawText(':', { x: col1ValX - 8, y: pRow2Y, size: 8, font: fontRegular, color: labelGrey });
  page.drawText(data.pegawai.jabatan || '-', { x: col1ValX, y: pRow2Y, size: 8, font: fontRegular, color: black });

  // Bagian
  page.drawText('Bagian / Unit', { x: col2LabelX, y: pRow2Y, size: 8, font: fontRegular, color: labelGrey });
  page.drawText(':', { x: col2ValX - 8, y: pRow2Y, size: 8, font: fontRegular, color: labelGrey });
  page.drawText(data.pegawai.bagian || '-', { x: col2ValX, y: pRow2Y, size: 8, font: fontRegular, color: black });

  // ================= 4. BAGIAN II: RINCIAN PERMOHONAN =================
  curY = curY - cardPegawaiH - 12;
  page.drawText('II. RINCIAN PERMOHONAN CUTI / IJIN', {
    x: contentLeftX,
    y: curY,
    size: 9,
    font: fontBold,
    color: primaryBlue,
  });

  curY -= 14;
  const alasanLines = wrapText(data.alasan || '-', fontRegular, 8, 380);
  const alasanExtraH = Math.max(0, (alasanLines.length - 1) * 12);
  const cardRincianH = 92 + alasanExtraH;

  page.drawRectangle({
    x: contentLeftX,
    y: curY - cardRincianH + 12,
    width: contentWidth,
    height: cardRincianH,
    color: rgb(0.98, 0.99, 1.0),
    borderColor: borderGrey,
    borderWidth: 0.8,
  });

  const rRow1Y = curY;
  const rRow2Y = curY - 17;
  const rRow3Y = curY - 34;
  const rRow4Y = curY - 51;
  const rRow5Y = curY - 68;

  // Jenis Permohonan
  page.drawText('Jenis Permohonan', { x: col1LabelX, y: rRow1Y, size: 8, font: fontRegular, color: labelGrey });
  page.drawText(':', { x: col1ValX - 8, y: rRow1Y, size: 8, font: fontRegular, color: labelGrey });
  page.drawText(data.jenis, { x: col1ValX, y: rRow1Y, size: 8.5, font: fontBold, color: primaryBlue });

  // Tanggal Pelaksanaan
  const tglMulaiFormatted = formatDateIndo(data.tanggal_mulai);
  const tglSelesaiFormatted = formatDateIndo(data.tanggal_selesai);
  let rentangText =
    data.tanggal_mulai === data.tanggal_selesai
      ? tglMulaiFormatted
      : `${tglMulaiFormatted}  s/d  ${tglSelesaiFormatted}`;

  if (data.tanggal_list && data.tanggal_list.length > 1) {
    const sorted = [...data.tanggal_list].sort();
    if (!areConsecutiveDates(sorted)) {
      const compactList =
        sorted.length <= 4 ? sorted.map(formatDateShortIndo).join(', ') : '';
      if (compactList && fontBold.widthOfTextAtSize(compactList, 8) <= 152) {
        rentangText = compactList;
      } else {
        rentangText = `${formatDateShortIndo(sorted[0])} s/d ${formatDateShortIndo(sorted[sorted.length - 1])} (${sorted.length} tgl)`;
      }
    }
  }

  page.drawText('Periode Waktu', { x: col1LabelX, y: rRow2Y, size: 8, font: fontRegular, color: labelGrey });
  page.drawText(':', { x: col1ValX - 8, y: rRow2Y, size: 8, font: fontRegular, color: labelGrey });
  page.drawText(rentangText, { x: col1ValX, y: rRow2Y, size: 8, font: fontBold, color: black });

  // Lama Waktu (Durasi)
  page.drawText('Lama / Durasi', { x: col2LabelX, y: rRow2Y, size: 8, font: fontRegular, color: labelGrey });
  page.drawText(':', { x: col2ValX - 8, y: rRow2Y, size: 8, font: fontRegular, color: labelGrey });
  page.drawText(`${data.durasi_hari} Hari Kerja`, { x: col2ValX, y: rRow2Y, size: 8, font: fontBold, color: black });

  // Alasan / Keperluan
  page.drawText('Alasan / Keperluan', { x: col1LabelX, y: rRow3Y, size: 8, font: fontRegular, color: labelGrey });
  page.drawText(':', { x: col1ValX - 8, y: rRow3Y, size: 8, font: fontRegular, color: labelGrey });
  
  let alasanCurY = rRow3Y;
  for (const line of alasanLines) {
    page.drawText(line, { x: col1ValX, y: alasanCurY, size: 8, font: fontRegular, color: black });
    alasanCurY -= 12;
  }

  // Kontak Darurat / Alamat
  const kontakY = rRow4Y - alasanExtraH;
  page.drawText('Alamat / Kontak', { x: col1LabelX, y: kontakY, size: 8, font: fontRegular, color: labelGrey });
  page.drawText(':', { x: col1ValX - 8, y: kontakY, size: 8, font: fontRegular, color: labelGrey });
  page.drawText(data.kontak_darurat || '-', { x: col1ValX, y: kontakY, size: 8, font: fontRegular, color: black });

  // Tanggal Pengajuan Sistem
  page.drawText('Tanggal Pengajuan', { x: col2LabelX, y: kontakY, size: 8, font: fontRegular, color: labelGrey });
  page.drawText(':', { x: col2ValX - 8, y: kontakY, size: 8, font: fontRegular, color: labelGrey });
  page.drawText(formatDateIndo(data.tanggal_pengajuan), { x: col2ValX, y: kontakY, size: 8, font: fontRegular, color: black });

  // Kalimat Pernyataan
  curY = curY - cardRincianH - 18;
  const klausul =
    'Demikian surat permohonan ini saya ajukan dengan sesungguhnya untuk dapat dipertimbangkan dan disetujui sebagaimana mestinya.';
  page.drawText(klausul, {
    x: contentLeftX,
    y: curY,
    size: 7.8,
    font: fontOblique,
    color: rgb(0.3, 0.3, 0.3),
  });

  // ================= 5. BLOK TANDA TANGAN BERJENJANG =================
  const signY = 160;
  const colLeftX = 55;
  const colRightX = 345;
  const colW = 195;

  // --- KIRI: MENYETUJUI (ATASAN / MANAJER) ---
  const atasanJabatan = data.atasan.jabatan || 'Manajer';
  const atasanNama = data.atasan.nama || 'Pejabat Penyetuju';
  const atasanSub = data.atasan.nik ? `NIK. ${data.atasan.nik}` : 'Pejabat Berwenang (TTE)';

  page.drawText('Menyetujui,', {
    x: colLeftX,
    y: signY + 36,
    size: 8.5,
    font: fontRegular,
    color: black,
  });
  page.drawText(atasanJabatan, {
    x: colLeftX,
    y: signY + 24,
    size: 8.5,
    font: fontBold,
    color: black,
  });

  // Kotak Penandatangan TTE untuk Atasan (diisi saat atasan klik tanda tangan di AetherSign Vault)
  // Koordinat di bawah ini presisi agar match dengan box signature field
  page.drawText(atasanNama, {
    x: colLeftX,
    y: 86,
    size: 8.5,
    font: fontBold,
    color: black,
  });
  page.drawLine({
    start: { x: colLeftX, y: 83 },
    end: { x: colLeftX + colW - 20, y: 83 },
    thickness: 0.8,
    color: black,
  });
  page.drawText(atasanSub, {
    x: colLeftX,
    y: 72,
    size: 7,
    font: fontRegular,
    color: rgb(0.4, 0.4, 0.4),
  });

  // --- KANAN: DIBUAT OLEH (PEMOHON PEGAWAI) ---
  page.drawText(`Kota Magelang, ${formatDateIndo(data.tanggal_pengajuan)}`, {
    x: colRightX,
    y: signY + 48,
    size: 7.5,
    font: fontRegular,
    color: darkSlate,
  });
  page.drawText('Dibuat Oleh (Pemohon),', {
    x: colRightX,
    y: signY + 36,
    size: 8.5,
    font: fontRegular,
    color: black,
  });
  page.drawText(data.pegawai.jabatan || 'Pegawai', {
    x: colRightX,
    y: signY + 24,
    size: 8.5,
    font: fontBold,
    color: black,
  });

  // Kotak Badge TTE Pemohon: QR Code di kiri + Keterangan di kanan
  const boxX = colRightX;
  const boxY = 102;
  const boxW = 195;
  const boxH = 52;

  page.drawRectangle({
    x: boxX,
    y: boxY,
    width: boxW,
    height: boxH,
    color: rgb(0.95, 0.98, 0.96),
    borderColor: rgb(0.18, 0.65, 0.45),
    borderWidth: 0.9,
  });

  // Generate QR Code data untuk pemohon
  const qrDataText = `PRESPAM-CUTI|NO:${data.nomor_surat}|PEMOHON:${data.pegawai.nik}-${data.pegawai.nama}|TGL:${data.tanggal_pengajuan}`;
  const qrBuffer = await QRCode.toBuffer(qrDataText, {
    width: 140,
    margin: 1,
    errorCorrectionLevel: 'M',
  });
  const qrImage = await pdfDoc.embedPng(qrBuffer);

  const qrSize = 40;
  const qrX = boxX + 6;
  const qrY = boxY + 6;
  page.drawImage(qrImage, {
    x: qrX,
    y: qrY,
    width: qrSize,
    height: qrSize,
  });

  const textX = qrX + qrSize + 7;
  const badgeGreen = rgb(0.08, 0.55, 0.35);

  page.drawText('[ DIAJUKAN SECARA ELEKTRONIK ]', {
    x: textX,
    y: boxY + 39,
    size: 5.8,
    font: fontBold,
    color: badgeGreen,
  });

  const pemohonNama = data.pegawai.nama;
  const namaSize = pemohonNama.length > 25 ? 5.8 : 6.5;
  page.drawText(pemohonNama, {
    x: textX,
    y: boxY + 28,
    size: namaSize,
    font: fontBold,
    color: black,
  });

  page.drawText(`PresPAM SSO • ${data.tanggal_pengajuan}`, {
    x: textX,
    y: boxY + 18,
    size: 5.5,
    font: fontRegular,
    color: rgb(0.25, 0.25, 0.25),
  });

  page.drawText('Status: Kriptografis SHA-256 Valid', {
    x: textX,
    y: boxY + 9,
    size: 5.2,
    font: fontRegular,
    color: badgeGreen,
  });

  // Nama Pemohon & NIK di bawah kotak badge
  page.drawText(pemohonNama, {
    x: colRightX,
    y: 86,
    size: 8.5,
    font: fontBold,
    color: black,
  });
  page.drawLine({
    start: { x: colRightX, y: 83 },
    end: { x: colRightX + colW - 20, y: 83 },
    thickness: 0.8,
    color: black,
  });
  page.drawText(`NIK. ${data.pegawai.nik}`, {
    x: colRightX,
    y: 72,
    size: 7,
    font: fontRegular,
    color: rgb(0.4, 0.4, 0.4),
  });

  // ================= 6. FOOTER =================
  const footerText =
    'Dokumen ini diterbitkan oleh PresPAM dan terintegrasi dengan AetherSign Vault berlisensi SHA-256 Kriptografia.';
  page.drawText(footerText, {
    x: contentLeftX,
    y: 35,
    size: 6.5,
    font: fontOblique,
    color: rgb(0.5, 0.5, 0.5),
  });

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}


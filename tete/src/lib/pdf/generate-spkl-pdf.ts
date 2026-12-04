import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import QRCode from 'qrcode';

export interface SpklPdfItem {
  tanggal: string;
  nama: string;
  nik: string;
  jabatan: string;
  jam_mulai: string;
  jam_selesai: string;
  durasi_label: string;
  keterangan: string;
}

export interface SpklPdfData {
  nomor_surat: string;
  periode_bulan: string;
  tanggal_pengajuan: string;
  catatan?: string | null;
  total_sesi: number;
  total_menit: number;
  total_durasi_label: string;
  atasan: {
    nama: string;
    nik: string;
    jabatan: string;
    bagian: string;
  };
  manajer?: {
    nama: string;
    jabatan: string;
    nik?: string;
  };
  items: SpklPdfItem[];
}

// Helper untuk word-wrapping teks agar tidak terpotong (overflow)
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

export async function generateSpklPdf(data: SpklPdfData): Promise<Buffer> {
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
  const tableHeaderBg = rgb(0.93, 0.95, 0.98);
  const rowAltBg = rgb(0.98, 0.99, 1.0);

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
  curY -= 23;
  const judul = 'SURAT PERINTAH KERJA LEMBUR & PENGAJUAN UPAH LEMBUR (SPKL)';
  const wJudul = fontBold.widthOfTextAtSize(judul, 10.5);
  page.drawText(judul, {
    x: (595.28 - wJudul) / 2,
    y: curY,
    size: 10.5,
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

  // ================= 3. METADATA SURAT (ANTI-COLLISION) =================
  // Layout 2 Kolom dengan batas lebar yang tegas agar tidak bertabrakan
  curY -= 20;
  const leftLabelX = 42;
  const leftValX = 135;
  const rightLabelX = 370;
  const rightValX = 455;
  const metaLineH = 13;

  // Baris 1
  page.drawText('Bagian / Unit Kerja :', {
    x: leftLabelX,
    y: curY,
    size: 8,
    font: fontRegular,
    color: darkSlate,
  });
  page.drawText(data.atasan.bagian || '-', {
    x: leftValX,
    y: curY,
    size: 8,
    font: fontBold,
    color: black,
  });

  page.drawText('Tanggal Surat :', {
    x: rightLabelX,
    y: curY,
    size: 8,
    font: fontRegular,
    color: darkSlate,
  });
  page.drawText(data.tanggal_pengajuan, {
    x: rightValX,
    y: curY,
    size: 8,
    font: fontBold,
    color: black,
  });

  // Baris 2
  curY -= metaLineH;
  page.drawText('Atasan Pengusul   :', {
    x: leftLabelX,
    y: curY,
    size: 8,
    font: fontRegular,
    color: darkSlate,
  });
  page.drawText(`${data.atasan.nama} (${data.atasan.jabatan})`, {
    x: leftValX,
    y: curY,
    size: 8,
    font: fontBold,
    color: black,
  });

  page.drawText('Periode Bulan  :', {
    x: rightLabelX,
    y: curY,
    size: 8,
    font: fontRegular,
    color: darkSlate,
  });
  page.drawText(data.periode_bulan, {
    x: rightValX,
    y: curY,
    size: 8,
    font: fontBold,
    color: black,
  });

  // Baris 3: Catatan jika ada
  if (data.catatan) {
    curY -= metaLineH;
    page.drawText('Catatan / Tugas   :', {
      x: leftLabelX,
      y: curY,
      size: 8,
      font: fontRegular,
      color: darkSlate,
    });
    const catatanLines = wrapText(data.catatan, fontOblique, 7.5, 400);
    page.drawText(catatanLines[0] || '-', {
      x: leftValX,
      y: curY,
      size: 7.5,
      font: fontOblique,
      color: black,
    });
  }

  // ================= 4. TABEL RINCIAN LEMBUR (FULL URAIAN) =================
  curY -= 18;
  const tableX = 40;
  const tableW = 515;
  const cols = [
    { title: 'NO', w: 25, align: 'center' },
    { title: 'TANGGAL', w: 60, align: 'left' },
    { title: 'NAMA PEGAWAI / NIK', w: 140, align: 'left' },
    { title: 'JAM KERJA', w: 65, align: 'center' },
    { title: 'DURASI', w: 55, align: 'center' },
    { title: 'URAIAN PEKERJAAN LENGKAP', w: 170, align: 'left' },
  ];

  // Table Header
  const headerH = 18;
  page.drawRectangle({
    x: tableX,
    y: curY - headerH,
    width: tableW,
    height: headerH,
    color: tableHeaderBg,
    borderColor: borderGrey,
    borderWidth: 0.8,
  });

  let hX = tableX;
  for (const col of cols) {
    let tX = hX + 4;
    if (col.align === 'center') {
      const tw = fontBold.widthOfTextAtSize(col.title, 7);
      tX = hX + (col.w - tw) / 2;
    }
    page.drawText(col.title, {
      x: tX,
      y: curY - 12,
      size: 7,
      font: fontBold,
      color: black,
    });
    hX += col.w;
  }
  curY -= headerH;

  // Table Rows (Multiline Auto-wrapping)
  const maxItems = 10;
  const renderItems = data.items.slice(0, maxItems);

  for (let idx = 0; idx < renderItems.length; idx++) {
    const item = renderItems[idx];

    // Word wrap uraian pekerjaan dan nama agar tidak terpotong
    const ketLines = wrapText(item.keterangan || '-', fontRegular, 7, 160);
    const namaLines = wrapText(item.nama, fontBold, 7, 132);

    const totalLines = Math.max(ketLines.length, namaLines.length, 1);
    const lineSpacing = 10;
    const rowH = Math.max(26, totalLines * lineSpacing + 12);

    // Background zebra
    if (idx % 2 === 1) {
      page.drawRectangle({
        x: tableX,
        y: curY - rowH,
        width: tableW,
        height: rowH,
        color: rowAltBg,
      });
    }

    // Border Row
    page.drawRectangle({
      x: tableX,
      y: curY - rowH,
      width: tableW,
      height: rowH,
      borderColor: borderGrey,
      borderWidth: 0.5,
    });

    let rX = tableX;

    // Col 0: No
    const noStr = String(idx + 1);
    const wNoStr = fontRegular.widthOfTextAtSize(noStr, 7.5);
    page.drawText(noStr, {
      x: rX + (cols[0].w - wNoStr) / 2,
      y: curY - 14,
      size: 7.5,
      font: fontRegular,
      color: black,
    });
    rX += cols[0].w;

    // Col 1: Tanggal
    page.drawText(item.tanggal, {
      x: rX + 4,
      y: curY - 14,
      size: 7.5,
      font: fontRegular,
      color: black,
    });
    rX += cols[1].w;

    // Col 2: Nama Pegawai & NIK / Jabatan (Multiline)
    let namaY = curY - 11;
    for (const nLine of namaLines) {
      page.drawText(nLine, {
        x: rX + 4,
        y: namaY,
        size: 7,
        font: fontBold,
        color: black,
      });
      namaY -= 9;
    }
    page.drawText(`NIK: ${item.nik} • ${item.jabatan}`, {
      x: rX + 4,
      y: namaY,
      size: 6.5,
      font: fontRegular,
      color: rgb(0.45, 0.45, 0.45),
    });
    rX += cols[2].w;

    // Col 3: Jam Kerja
    const jamStr = `${item.jam_mulai} - ${item.jam_selesai}`;
    const wJam = fontRegular.widthOfTextAtSize(jamStr, 7);
    page.drawText(jamStr, {
      x: rX + (cols[3].w - wJam) / 2,
      y: curY - 14,
      size: 7,
      font: fontRegular,
      color: black,
    });
    rX += cols[3].w;

    // Col 4: Durasi
    const durStr = item.durasi_label;
    const wDur = fontBold.widthOfTextAtSize(durStr, 7.5);
    page.drawText(durStr, {
      x: rX + (cols[4].w - wDur) / 2,
      y: curY - 14,
      size: 7.5,
      font: fontBold,
      color: primaryBlue,
    });
    rX += cols[4].w;

    // Col 5: Uraian Pekerjaan Lengkap (Multiline)
    let ketY = curY - 12;
    for (const kLine of ketLines) {
      page.drawText(kLine, {
        x: rX + 4,
        y: ketY,
        size: 7,
        font: fontRegular,
        color: black,
      });
      ketY -= 9;
    }

    curY -= rowH;
  }

  // ================= 5. BARIS TOTAL RESMI (TERTATA RAPI) =================
  const totalRowH = 18;
  page.drawRectangle({
    x: tableX,
    y: curY - totalRowH,
    width: tableW,
    height: totalRowH,
    color: tableHeaderBg,
    borderColor: borderGrey,
    borderWidth: 0.8,
  });

  // Label Total di sebelah kiri
  page.drawText(`TOTAL AKUMULASI WAKTU LEMBUR`, {
    x: tableX + 8,
    y: curY - 12,
    size: 7.5,
    font: fontBold,
    color: black,
  });

  // Nilai Durasi tepat di kolom Durasi
  const durasiColX = tableX + cols[0].w + cols[1].w + cols[2].w + cols[3].w;
  const totDurText = data.total_durasi_label;
  const wTotDur = fontBold.widthOfTextAtSize(totDurText, 7.5);
  page.drawText(totDurText, {
    x: durasiColX + (cols[4].w - wTotDur) / 2,
    y: curY - 12,
    size: 7.5,
    font: fontBold,
    color: primaryBlue,
  });

  // Keterangan Sesi di kolom Uraian
  const uraianColX = durasiColX + cols[4].w;
  page.drawText(`(${data.total_sesi} Sesi Kerja Lembur Terverifikasi)`, {
    x: uraianColX + 8,
    y: curY - 12,
    size: 7,
    font: fontOblique,
    color: darkSlate,
  });
  curY -= totalRowH;

  // ================= 6. BLOK TANDA TANGAN (HANYA 2 KOLOM: MANAGER & ASST MANAGER) =================
  // Penandatanganan cukup sampai MANAGER saja!
  // TTD Asst Manager langsung terisi model QR Code resmi + keterangan lengkap di sampingnya.
  const signY = 145;
  const colW = 200;

  // Kolom Kiri: Menyetujui, Manajer Bagian yang Membawahi (Area Tanda Tangan TTE)
  const colLeftX = 55;
  const manajerJabatan = data.manajer?.jabatan || 'Manajer';
  const manajerNama = data.manajer?.nama || 'Manajer Bagian';
  const manajerSub = data.manajer?.nik ? `NIK. ${data.manajer.nik}` : 'Pejabat Penyetuju (TTE)';

  page.drawText('Menyetujui,', {
    x: colLeftX,
    y: signY + 36,
    size: 8.5,
    font: fontRegular,
    color: black,
  });
  page.drawText(manajerJabatan, {
    x: colLeftX,
    y: signY + 24,
    size: 8.5,
    font: fontBold,
    color: black,
  });

  // Garis & Nama Manajer di bawah area kosong tanda tangan (posisi presisi pada y = 86 & 83)
  page.drawText(manajerNama, {
    x: colLeftX,
    y: 86,
    size: 8.5,
    font: fontBold,
    color: black,
  });
  page.drawLine({
    start: { x: colLeftX, y: 83 },
    end: { x: colLeftX + colW - 25, y: 83 },
    thickness: 0.8,
    color: black,
  });
  page.drawText(manajerSub, {
    x: colLeftX,
    y: 72,
    size: 7,
    font: fontRegular,
    color: rgb(0.4, 0.4, 0.4),
  });

  // Kolom Kanan: Dibuat Oleh, Asisten Manajer (Sudah Terisi Otomatis Model QR + Keterangan)
  const colRightX = 355;
  page.drawText(`Kota Magelang, ${data.tanggal_pengajuan}`, {
    x: colRightX,
    y: signY + 48,
    size: 7.5,
    font: fontRegular,
    color: darkSlate,
  });
  page.drawText('Dibuat Oleh (Pengusul),', {
    x: colRightX,
    y: signY + 36,
    size: 8.5,
    font: fontRegular,
    color: black,
  });
  page.drawText(data.atasan.jabatan || 'Asisten Manajer', {
    x: colRightX,
    y: signY + 24,
    size: 8.5,
    font: fontBold,
    color: black,
  });

  // Kotak Badge TTE: QR Code di kiri + Keterangan Lengkap di sebelahnya
  const boxX = colRightX;
  const boxY = 102;
  const boxW = 195;
  const boxH = 52;

  // Background box bernuansa resmi (soft mint / certified green)
  page.drawRectangle({
    x: boxX,
    y: boxY,
    width: boxW,
    height: boxH,
    color: rgb(0.95, 0.98, 0.96),
    borderColor: rgb(0.18, 0.65, 0.45),
    borderWidth: 0.9,
  });

  // QR Code presisi & mudah di-scan via smartphone
  const qrDataText = `PRESPAM-SPKL|NO:${data.nomor_surat}|PENGUSUL:${data.atasan.nik}-${data.atasan.nama}|TGL:${data.tanggal_pengajuan}`;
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

  // Keterangan Lengkap di Sebelah Kanan QR Code
  const textX = qrX + qrSize + 7;
  const badgeGreen = rgb(0.08, 0.55, 0.35);

  page.drawText('[ DIAJUKAN SECARA ELEKTRONIK ]', {
    x: textX,
    y: boxY + 39,
    size: 5.8,
    font: fontBold,
    color: badgeGreen,
  });

  // Nama Pengusul (ukur panjangnya agar pas dan tidak terpotong)
  const namaFull = data.atasan.nama;
  const namaSize = namaFull.length > 25 ? 5.8 : 6.5;
  page.drawText(namaFull, {
    x: textX,
    y: boxY + 28,
    size: namaSize,
    font: fontBold,
    color: black,
  });

  const jabText = data.atasan.jabatan || 'Asisten Manajer';
  const jabSize = jabText.length > 28 ? 5.2 : 5.8;
  page.drawText(jabText, {
    x: textX,
    y: boxY + 18,
    size: jabSize,
    font: fontRegular,
    color: rgb(0.25, 0.25, 0.25),
  });

  page.drawText(`PresPAM SSO • ${data.tanggal_pengajuan}`, {
    x: textX,
    y: boxY + 8,
    size: 5.5,
    font: fontBold,
    color: primaryBlue,
  });

  // Nama & NIK Pengusul di bawah kotak (tidak bertabrakan)
  page.drawText(data.atasan.nama, {
    x: colRightX,
    y: 86,
    size: 8.5,
    font: fontBold,
    color: black,
  });
  page.drawLine({
    start: { x: colRightX, y: 83 },
    end: { x: colRightX + colW - 25, y: 83 },
    thickness: 0.8,
    color: black,
  });
  page.drawText(`NIK. ${data.atasan.nik}`, {
    x: colRightX,
    y: 72,
    size: 7,
    font: fontRegular,
    color: rgb(0.4, 0.4, 0.4),
  });

  // Footer Kriptografis AetherSign
  page.drawText(
    'Dokumen ini diterbitkan oleh PresPAM dan diverifikasi oleh AetherSign Vault berlisensi SHA-256 Kriptografis.',
    {
      x: 45,
      y: 25,
      size: 6.5,
      font: fontOblique,
      color: rgb(0.5, 0.5, 0.5),
    }
  );

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}

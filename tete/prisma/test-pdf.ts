import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { calculateSha256 } from '../src/lib/pdf/hash';
import { applySignatureToPdf } from '../src/lib/pdf/stamp';
import { appendAuditCertificatePage } from '../src/lib/pdf/audit-page';
import * as QRCode from 'qrcode';
import * as fs from 'fs';
import * as path from 'path';

async function testPdfModules() {
  console.log('=== MEMULAI TESTING MODUL PDF (stamp, audit-page, hash) ===\n');

  // 1. Buat Berkas PDF Dummy 1 Halaman
  const dummyDoc = await PDFDocument.create();
  const page = dummyDoc.addPage([595.28, 841.89]);
  const font = await dummyDoc.embedFont(StandardFonts.Helvetica);
  page.drawText('SURAT PERJANJIAN KERJASAMA (CONTOH DOKUMEN ASLI)', {
    x: 50,
    y: 780,
    size: 16,
    font,
  });
  page.drawText('Dokumen ini berisi klausul kontrak kerja sama bisnis internal.', {
    x: 50,
    y: 740,
    size: 12,
    font,
  });
  const originalPdfBuffer = Buffer.from(await dummyDoc.save());

  // 2. Uji hash.ts: Hitung SHA-256 Asli
  const sha256Original = calculateSha256(originalPdfBuffer);
  console.log('1. SHA-256 Dokumen Asli:', sha256Original);
  if (sha256Original.length !== 64) throw new Error('SHA-256 tidak valid!');

  // 3. Buat Mock Signature PNG
  // Menggunakan QRCode lib untuk membuat dummy PNG signature agar format image valid
  const mockSignatureBuffer = await QRCode.toBuffer('MOCK-SIGNATURE-BUDI-MANAGER', {
    width: 200,
    margin: 1,
  });

  // 4. Uji stamp.ts: Sematkan Tanda Tangan ke PDF
  console.log('\n2. Menyematkan tanda tangan pada koordinat (posX: 0.6, posY: 0.75, width: 0.25, height: 0.08)...');
  const stampedPdfBuffer = await applySignatureToPdf({
    pdfBuffer: originalPdfBuffer,
    signatureImage: mockSignatureBuffer,
    pageNumber: 1,
    posX: 0.6,
    posY: 0.75,
    width: 0.25,
    height: 0.08,
  });
  console.log('✔ Tanda tangan berhasil disematkan. Ukuran buffer:', stampedPdfBuffer.length);

  // 5. Uji audit-page.ts: Buat & Tempelkan Sertifikat Audit di Akhir Dokumen
  console.log('\n3. Menambahkan halaman Sertifikat Penyelesaian Dokumen Digital...');
  const finalPdfBuffer = await appendAuditCertificatePage({
    pdfBuffer: stampedPdfBuffer,
    documentId: 'doc_nda_2026_test',
    documentTitle: 'Surat Perjanjian Kerjasama Bisnis Internal',
    sha256Original,
    completedAt: new Date(),
    verificationUrl: 'https://signature.internal.corp/verify/doc_nda_2026_test',
    signers: [
      {
        signOrder: 1,
        name: 'Budi Manager',
        email: 'manager@internal.corp',
        role: 'MANAGER',
        signedAt: new Date(Date.now() - 3600000), // 1 jam lalu
        ipAddress: '192.168.1.45',
      },
      {
        signOrder: 2,
        name: 'Citra Director',
        email: 'director@internal.corp',
        role: 'DIRECTOR',
        signedAt: new Date(),
        ipAddress: '192.168.1.12',
      },
    ],
  });

  // 6. Hitung SHA-256 Final
  const sha256Final = calculateSha256(finalPdfBuffer);
  console.log('4. SHA-256 Dokumen Final (Setelah Stamping & Audit Page):', sha256Final);

  // 7. Verifikasi Dokumen Akhir
  const loadedFinalDoc = await PDFDocument.load(finalPdfBuffer);
  const finalPageCount = loadedFinalDoc.getPageCount();
  console.log('5. Jumlah Halaman Akhir Dokumen:', finalPageCount);

  if (finalPageCount !== 2) {
    throw new Error(`Seharusnya 2 halaman (1 asli + 1 sertifikat), didapat: ${finalPageCount}`);
  }

  // Simpan file hasil untuk verifikasi fisik
  const outputDir = path.join(__dirname, '../scratch');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  const outputPath = path.join(outputDir, 'test_output_signed_with_audit.pdf');
  fs.writeFileSync(outputPath, finalPdfBuffer);
  console.log(`\n✔ File PDF hasil uji coba berhasil disimpan di:\n   ${outputPath}`);

  console.log('\n🎉 SEMUA PENGUJIAN MODUL PDF (stamp, audit-page, hash) BERHASIL 100%!');
}

testPdfModules().catch((err) => {
  console.error('Error saat testing modul PDF:', err);
  process.exit(1);
});


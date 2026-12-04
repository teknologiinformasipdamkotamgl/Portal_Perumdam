const { PrismaClient } = require('./presensi-nextjs/node_modules/@prisma/client');
const prisma = new PrismaClient();

function hitungMenit(startStr, endStr) {
  if (!startStr || !endStr) return 0;
  const [sh, sm] = startStr.split(":").map(Number);
  const [eh, em] = endStr.split(":").map(Number);
  if (isNaN(sh) || isNaN(sm) || isNaN(eh) || isNaN(em)) return 0;
  let diff = (eh * 60 + em) - (sh * 60 + sm);
  if (diff < 0) diff += 24 * 60;
  return diff;
}

function formatDurasi(menit) {
  if (menit <= 0) return "0 jam 0 mnt";
  const h = Math.floor(menit / 60);
  const m = menit % 60;
  if (h === 0) return `${m} mnt`;
  if (m === 0) return `${h} jam`;
  return `${h} jam ${m} mnt`;
}

async function test() {
  const month = '2026-11';
  const [yearStr, monthStr] = month.split("-");
  const year = parseInt(yearStr, 10);
  const monthNum = parseInt(monthStr, 10);

  const startDate = new Date(Date.UTC(year, monthNum - 1, 1, 0, 0, 0));
  const endDate = new Date(Date.UTC(year, monthNum, 0, 23, 59, 59));
  console.log("startDate:", startDate, "endDate:", endDate);

  const rawLembur = await prisma.$queryRawUnsafe(`
    SELECT id, id_pegawai, tanggal, jam_mulai_aktual, jam_selesai_aktual 
    FROM presensi.lembur 
    WHERE tanggal >= ? AND tanggal <= ?
  `, startDate, endDate);

  console.log("Found rawLembur count:", rawLembur.length);
  console.log("Sample rawLembur:", rawLembur.slice(0, 3));

  let totalMenit = 0;
  rawLembur.forEach(l => {
    const durasi = hitungMenit(l.jam_mulai_aktual, l.jam_selesai_aktual);
    totalMenit += durasi;
    console.log(`ID: ${l.id}, mulai: "${l.jam_mulai_aktual}", selesai: "${l.jam_selesai_aktual}", durasi: ${durasi}`);
  });
  console.log("totalMenit:", totalMenit, "label:", formatDurasi(totalMenit));
}

test().catch(console.error).finally(() => prisma.$disconnect());


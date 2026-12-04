import { prisma, prismaKep } from "@/lib/prisma";
import PresensiHarianClient from "./PresensiHarianClient";

export const dynamic = "force-dynamic";

/**
 * Aturan Pengurutan Hierarki Jabatan berdasarkan Sistem Legacy Absensi PDAM:
 * ORDER BY
 *   CASE pegawai.jabatan
 *     WHEN 'Direktur Utama' THEN 1
 *     WHEN 'Direktur' THEN 2
 *     WHEN 'Ketua' THEN 3
 *     WHEN 'Manajer' THEN 4
 *     WHEN 'Pengawas' THEN 5
 *     WHEN 'Asisten Manajer' THEN 6
 *     WHEN 'Kepala Unit' THEN 7
 *     WHEN 'Komandan Regu' THEN 8
 *     WHEN 'Staf' THEN 9
 *     ELSE 10
 *   END ASC,
 *   pegawai.bagian ASC,
 *   pegawai.id ASC;
 */
function getJabatanRank(jabatan: string | null | undefined): number {
  if (!jabatan) return 10;
  const j = jabatan.toLowerCase().trim();
  if (j.includes("direktur utama")) return 1;
  if (j.includes("direktur")) return 2;
  if (j.includes("ketua")) return 3;
  if (j.includes("asisten manajer")) return 6; // Dicek sebelum 'manajer'
  if (j.includes("manajer")) return 4;
  if (j.includes("pengawas")) return 5;
  if (j.includes("kepala unit")) return 7;
  if (j.includes("komandan regu") || j.includes("danru")) return 8;
  if (j.includes("staf") || j.includes("staff")) return 9;
  return 10;
}

// Format waktu jam:menit
function formatTime(d: Date | string | null | undefined): string | null {
  if (!d) return null;
  if (typeof d === "string") {
    // Jika format "HH:mm:ss" atau "HH:mm"
    if (d.includes(":")) {
      const parts = d.split(":");
      return `${parts[0].padStart(2, "0")}:${parts[1].padStart(2, "0")}`;
    }
    return d;
  }
  const date = new Date(d);
  if (isNaN(date.getTime())) return null;
  return `${date.getUTCHours().toString().padStart(2, "0")}:${date.getUTCMinutes().toString().padStart(2, "0")}`;
}

export default async function AdminPresensiPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolvedParams = await searchParams;

  // Tanggal Dari & Sampai (default: hari ini)
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  const tanggalDari = typeof resolvedParams.tanggal_dari === "string"
    ? resolvedParams.tanggal_dari
    : (typeof resolvedParams.date === "string" ? resolvedParams.date : todayStr);

  const tanggalSampai = typeof resolvedParams.tanggal_sampai === "string"
    ? resolvedParams.tanggal_sampai
    : tanggalDari;

  const startDate = new Date(`${tanggalDari}T00:00:00.000Z`);
  const endDate = new Date(`${tanggalSampai}T23:59:59.999Z`);

  // Filter Bagian
  const filterBagian = typeof resolvedParams.bagian === "string" ? resolvedParams.bagian : "";
  const filterKategori = typeof resolvedParams.kategori === "string" ? resolvedParams.kategori : "all";
  const filterStatus = typeof resolvedParams.status === "string" ? resolvedParams.status : "all";
  const searchNama = typeof resolvedParams.nama === "string" ? resolvedParams.nama : "";

  // 1. Ambil daftar Bagian
  const bagianList = await prismaKep.bagian.findMany({
    where: { is_deleted: false },
    orderBy: { bagian: "asc" },
  });

  // 2. Ambil seluruh pegawai aktif
  const allPegawaiRaw = await prismaKep.pegawai.findMany({
    where: { is_deleted: false },
    select: {
      id: true,
      nama: true,
      nik: true,
      bagian: true,
      jabatan: true,
      lokasi_presensi: true,
      foto: true,
      id_tipe_jadwal: true,
      tipe_jadwal: true,
    },
  });

  // 3. Ambil data role user dari database presensi
  const users = await prisma.users.findMany({
    select: { id_pegawai: true, role: true, username: true, status: true },
  });
  const userMap = new Map(users.filter((u) => u.id_pegawai !== null).map((u) => [u.id_pegawai!, u]));

  // 4. Ambil jadwal kerja default kantor
  const jamKerjaDefault = await prisma.jam_kerja.findFirst({ where: { id: 1 } });

  // 5. Query presensi pada rentang tanggal
  const presensiRaw = await prisma.presensi.findMany({
    where: {
      tanggal_masuk: {
        gte: startDate,
        lte: endDate,
      },
    },
    orderBy: {
      jam_masuk: "asc",
    },
  });

  // 6. Query absensi (izin/sakit) pada rentang tanggal
  const absensiRaw = await prisma.absensi.findMany({
    where: {
      tanggal_absen: {
        gte: startDate,
        lte: endDate,
      },
    },
  });

  // 7. Query event apel/khusus pada rentang tanggal
  const eventRaw = (prisma as any).event?.findMany
    ? await (prisma as any).event.findMany({
        where: {
          tanggal: {
            gte: startDate,
            lte: endDate,
          },
        },
        orderBy: {
          jam: "asc",
        },
      })
    : [];

  // Filter pegawai aktif (kecuali role admin murni)
  const activePegawais = allPegawaiRaw.filter((p) => {
    const u = userMap.get(p.id);
    return u?.role !== "admin";
  });

  // Urutkan pegawai secara hierarki jabatan & bagian sesuai sistem legacy
  activePegawais.sort((a, b) => {
    const rankA = getJabatanRank(a.jabatan);
    const rankB = getJabatanRank(b.jabatan);
    if (rankA !== rankB) return rankA - rankB;

    const bagA = (a.bagian || "").toLowerCase();
    const bagB = (b.bagian || "").toLowerCase();
    if (bagA !== bagB) return bagA.localeCompare(bagB);

    return a.id - b.id;
  });

  // Mapping pegawai & presensi harian
  // Buat index pencarian presensi per [id_pegawai_tanggal]
  const presensiMap = new Map<string, any>();
  for (const pr of presensiRaw) {
    const tgl = pr.tanggal_masuk.toISOString().split("T")[0];
    const key = `${pr.id_pegawai}_${tgl}`;
    presensiMap.set(key, pr);
  }

  // Buat index absensi per [id_pegawai_tanggal]
  const absensiMap = new Map<string, any>();
  for (const ab of absensiRaw) {
    const tgl = ab.tanggal_absen.toISOString().split("T")[0];
    const key = `${ab.id_pegawai}_${tgl}`;
    absensiMap.set(key, ab);
  }

  // Siapkan jam default kantor berdasarkan hari (Senin s.d. Jumat)
  const dayOfWeek = today.getDay(); // 0 = Minggu, 1 = Senin, ..., 5 = Jumat, 6 = Sabtu
  let defJamMasuk = "07:30";
  let defJamPulang = dayOfWeek === 5 ? "14:00" : "16:00";
  if (jamKerjaDefault) {
    if (dayOfWeek === 1 && jamKerjaDefault.jam_masuk_senin) defJamMasuk = formatTime(jamKerjaDefault.jam_masuk_senin) || "07:30";
    if (dayOfWeek === 5 && jamKerjaDefault.jam_pulang_jumat) defJamPulang = formatTime(jamKerjaDefault.jam_pulang_jumat) || "14:00";
  }

  // Bangun daftar baris lengkap: Gabungan Pegawai + Presensi
  const rows: any[] = [];

  for (const peg of activePegawais) {
    const user = userMap.get(peg.id);
    const role = (user?.role || "").toLowerCase();
    const tipeJadwalStr = (peg.tipe_jadwal || "").toLowerCase();

    // Tentukan kategori kelompok kerja pegawai
    let kategoriPegawai = "kantor";
    if (role === "satpam" || tipeJadwalStr.includes("satpam") || peg.id_tipe_jadwal === 1) {
      kategoriPegawai = "satpam";
    } else if (
      ["sumber", "tidar", "kalimas", "sri_ponganten"].includes(role) ||
      [2, 3, 4, 5].includes(peg.id_tipe_jadwal || 0)
    ) {
      kategoriPegawai = "sumber";
    }

    // Cek apakah ada record presensi
    const key = `${peg.id}_${tanggalDari}`;
    const p = presensiMap.get(key);
    const ab = absensiMap.get(key);

    let statusRow = "belum-presensi";
    let jamMasuk: string | null = null;
    let jamMasukKantor: string | null = defJamMasuk;
    let jamKeluar: string | null = null;
    let jamPulangKantor: string | null = defJamPulang;
    let fotoMasuk: string | null = null;
    let fotoKeluar: string | null = null;
    let keterangan: string | null = null;
    let shift: string | null = null;
    let terlambatDetik = 0;
    let pulangAwalDetik = 0;
    let presensiId = 0;

    if (p) {
      presensiId = p.id;
      jamMasuk = formatTime(p.jam_masuk);
      jamMasukKantor = formatTime(p.jam_masuk_kantor) || defJamMasuk;
      jamKeluar = formatTime(p.jam_keluar);
      jamPulangKantor = formatTime(p.jam_pulang_kantor) || defJamPulang;
      fotoMasuk = p.foto_masuk;
      fotoKeluar = p.foto_keluar;
      keterangan = p.keterangan;
      shift = p.shift;

      if (keterangan && keterangan.trim() !== "") {
        statusRow = "izin";
      } else if (!jamMasuk) {
        statusRow = "belum-presensi";
      } else {
        // Hitung keterlambatan (detik)
        if (jamMasuk && jamMasukKantor) {
          const [jmH, jmM] = jamMasuk.split(":").map(Number);
          const [jkH, jkM] = jamMasukKantor.split(":").map(Number);
          const mInSeconds = jmH * 3600 + jmM * 60;
          const kInSeconds = jkH * 3600 + jkM * 60;
          if (mInSeconds > kInSeconds) {
            terlambatDetik = mInSeconds - kInSeconds;
          }
        }

        // Hitung pulang awal (detik)
        if (jamKeluar && jamPulangKantor) {
          const [jkH, jkM] = jamKeluar.split(":").map(Number);
          const [pkH, pkM] = jamPulangKantor.split(":").map(Number);
          const kOutSeconds = jkH * 3600 + jkM * 60;
          const pOutSeconds = pkH * 3600 + pkM * 60;
          if (kOutSeconds < pOutSeconds) {
            pulangAwalDetik = pOutSeconds - kOutSeconds;
          }
        }

        if (terlambatDetik > 0) {
          statusRow = "terlambat";
        } else if (pulangAwalDetik > 0) {
          statusRow = "pulang-awal";
        } else {
          statusRow = "hadir";
        }
      }
    } else if (ab) {
      statusRow = "izin";
      jamMasuk = formatTime(ab.jam_absen);
      keterangan = ab.keterangan || "Izin";
    }

    rows.push({
      id: presensiId,
      id_pegawai: peg.id,
      nama: peg.nama || "Tanpa Nama",
      nik: peg.nik || "-",
      bagian: peg.bagian || "-",
      jabatan: peg.jabatan || "-",
      kategori_pegawai: kategoriPegawai,
      tanggal_masuk: tanggalDari,
      jam_masuk: jamMasuk,
      jam_masuk_kantor: jamMasukKantor,
      jam_keluar: jamKeluar,
      jam_pulang_kantor: jamPulangKantor,
      terlambat_detik: terlambatDetik,
      pulang_awal_detik: pulangAwalDetik,
      foto_masuk: fotoMasuk,
      foto_keluar: fotoKeluar,
      keterangan: keterangan,
      shift: shift,
      status: statusRow,
    });
  }

  // Susun data presensi event jika ada
  const eventRows = eventRaw.map((ev: any) => {
    const peg = activePegawais.find((p) => p.id === ev.id_pegawai);
    return {
      id: ev.id,
      id_pegawai: ev.id_pegawai,
      nama: peg?.nama || `Pegawai #${ev.id_pegawai}`,
      nik: peg?.nik || "-",
      bagian: peg?.bagian || "-",
      jabatan: peg?.jabatan || "-",
      tanggal: ev.tanggal.toISOString().split("T")[0],
      jam: formatTime(ev.jam),
      foto: ev.foto,
    };
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Rekap Presensi Harian</h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Monitoring kehadiran pegawai terpadu, pemantauan keterlambatan, shift kerja, dan status presensi.
          </p>
        </div>
      </div>

      <PresensiHarianClient
        initialRows={rows}
        eventRows={eventRows}
        allPegawai={activePegawais.map((p) => ({ id: p.id, nama: p.nama || "Tanpa Nama", nik: p.nik || "-", bagian: p.bagian || "-" }))}
        bagianList={bagianList}
        tanggalDari={tanggalDari}
        tanggalSampai={tanggalSampai}
        initialKategori={filterKategori}
        initialStatus={filterStatus}
        initialBagian={filterBagian}
        initialSearch={searchNama}
      />
    </div>
  );
}

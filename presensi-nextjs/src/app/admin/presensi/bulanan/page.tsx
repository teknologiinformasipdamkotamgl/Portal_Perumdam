import { prisma, prismaKep } from "@/lib/prisma";
import PresensiBulananClient from "./PresensiBulananClient";

export const dynamic = "force-dynamic";

export default async function RekapBulananPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolvedParams = await searchParams;
  const today = new Date();
  const defaultMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  const selectedMonth = typeof resolvedParams.month === "string" ? resolvedParams.month : defaultMonth;
  const filterBagian = typeof resolvedParams.bagian === "string" ? resolvedParams.bagian : "";

  const [yearStr, monthStr] = selectedMonth.split("-");
  const rawYear = parseInt(yearStr, 10);
  const rawMonth = parseInt(monthStr, 10);
  const year = !isNaN(rawYear) && rawYear >= 2000 && rawYear <= 2099 ? rawYear : today.getFullYear();
  const month = !isNaN(rawMonth) && rawMonth >= 1 && rawMonth <= 12 ? rawMonth : today.getMonth() + 1;
  const safeSelectedMonth = `${year}-${String(month).padStart(2, "0")}`;

  const startDate = new Date(Date.UTC(year, month - 1, 1));
  const endDate = new Date(Date.UTC(year, month, 0, 23, 59, 59));

  // Get Bagian list
  const bagianList = await prismaKep.bagian.findMany({
    orderBy: { bagian: "asc" },
  });

  // Query pegawais
  const pegawaiWhere: any = { is_deleted: false };
  if (filterBagian) {
    pegawaiWhere.bagian = filterBagian;
  }

  const pegawais: any[] = await prismaKep.pegawai.findMany({
    where: pegawaiWhere,
    select: { id: true, nama: true, nik: true, bagian: true },
    orderBy: { nama: "asc" },
  });

  const pegawaiIds = pegawais.map((p: any) => p.id);

  // Query presensi for the month
  const rawPresensi = await prisma.presensi.findMany({
    where: {
      tanggal_masuk: {
        gte: startDate,
        lte: endDate,
      },
      id_pegawai: { in: pegawaiIds },
    },
    orderBy: { tanggal_masuk: "asc" },
  });

  const formatTime = (d: Date | null) => {
    if (!d) return null;
    const date = new Date(d);
    return `${date.getUTCHours().toString().padStart(2, "0")}:${date.getUTCMinutes().toString().padStart(2, "0")}`;
  };

  // Group presensi by id_pegawai
  const presensiByPegawai = new Map<number, any[]>();
  for (const p of rawPresensi) {
    if (!presensiByPegawai.has(p.id_pegawai)) {
      presensiByPegawai.set(p.id_pegawai, []);
    }
    presensiByPegawai.get(p.id_pegawai)!.push({
      id: p.id,
      tanggal: p.tanggal_masuk.toISOString().split("T")[0],
      jam_masuk: formatTime(p.jam_masuk),
      jam_masuk_kantor: formatTime(p.jam_masuk_kantor),
      jam_keluar: formatTime(p.jam_keluar),
      keterangan: p.keterangan,
      shift: p.shift,
    });
  }

  // Aggregate stats per pegawai
  const aggregatedData = pegawais.map((peg: any) => {
    const list = presensiByPegawai.get(peg.id) || [];
    let totalHadir = 0;
    let totalTerlambatMenit = 0;
    let countTerlambat = 0;
    let totalKerjaMenit = 0;

    for (const item of list) {
      if (item.jam_masuk || item.keterangan === "Hadir" || !item.keterangan) {
        totalHadir++;
      }

      if (item.jam_masuk) {
        const [jmH, jmM] = item.jam_masuk.split(":").map(Number);
        const masukMins = jmH * 60 + jmM;

        let kantorMins = 7 * 60 + 30; // 07:30
        if (item.jam_masuk_kantor) {
          const [jkH, jkM] = item.jam_masuk_kantor.split(":").map(Number);
          kantorMins = jkH * 60 + jkM;
        }

        const lateDiff = masukMins - kantorMins;
        if (lateDiff > 0) {
          countTerlambat++;
          totalTerlambatMenit += lateDiff;
        }

        if (item.jam_keluar) {
          const [jkH, jkM] = item.jam_keluar.split(":").map(Number);
          const keluarMins = jkH * 60 + jkM;
          if (keluarMins > masukMins) {
            totalKerjaMenit += (keluarMins - masukMins);
          }
        }
      }
    }

    return {
      id: peg.id,
      nama: peg.nama,
      nik: peg.nik || "-",
      bagian: peg.bagian || "-",
      totalHadir,
      totalTerlambatMenit,
      countTerlambat,
      totalKerjaMenit,
      detail: list,
    };
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Rekap Presensi Bulanan</h1>
        <p className="text-[var(--text-muted)] mt-1">
          Laporan akumulasi kehadiran bulanan, total jam kerja, kedisiplinan, dan ekspor excel rekapitulasi.
        </p>
      </div>

      <PresensiBulananClient
        data={aggregatedData}
        bagianList={bagianList}
        selectedMonth={safeSelectedMonth}
        selectedBagian={filterBagian}
      />
    </div>
  );
}

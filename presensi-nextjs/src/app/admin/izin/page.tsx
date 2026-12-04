import { prismaKep } from "@/lib/prisma";
import { getIzinList } from "@/app/actions/izin";
import IzinClient from "./IzinClient";

export const dynamic = "force-dynamic";

export default async function AdminIzinPage({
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

  // Get Bagian list
  const bagianList = await prismaKep.bagian.findMany({
    orderBy: { bagian: "asc" },
  });

  // Get all active pegawais for mass izin form
  const rawPegawai = await prismaKep.pegawai.findMany({
    where: { is_deleted: false },
    select: { id: true, nama: true, nik: true, bagian: true },
    orderBy: { nama: "asc" },
  });

  const allPegawai = rawPegawai.map((p) => ({
    id: p.id,
    nama: p.nama || "Tanpa Nama",
    nik: p.nik || null,
    bagian: p.bagian || null,
  }));

  // Get all izin list
  const { data: izinList } = await getIzinList({
    month: safeSelectedMonth,
    bagian: filterBagian || undefined,
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Persetujuan & Rekap Izin / Cuti</h1>
        <p className="text-[var(--text-muted)] mt-1">
          Kelola permohonan izin sakit, dinas luar, cuti pegawai, persetujuan atasan/admin, dan input massal.
        </p>
      </div>

      <IzinClient
        izinList={izinList || []}
        allPegawai={allPegawai}
        bagianList={bagianList}
        selectedMonth={safeSelectedMonth}
        selectedBagian={filterBagian}
      />
    </div>
  );
}

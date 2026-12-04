import { prismaKep } from "@/lib/prisma";
import { getLaporanTugasData } from "@/app/actions/laporanTugas";
import LaporanTugasClient from "./LaporanTugasClient";

export const dynamic = "force-dynamic";

export default async function AdminLaporanTugasPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolvedParams = await searchParams;
  const today = new Date();
  const defaultMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  const selectedMonth = typeof resolvedParams.month === "string" ? resolvedParams.month : defaultMonth;
  const filterBagian = typeof resolvedParams.bagian === "string" ? resolvedParams.bagian : "";
  const search = typeof resolvedParams.search === "string" ? resolvedParams.search : "";

  // Get Bagian list for dropdown filter
  const bagianList = await prismaKep.bagian.findMany({
    orderBy: { bagian: "asc" },
  });

  // Get report data
  const reportData = await getLaporanTugasData({
    month: selectedMonth,
    bagian: filterBagian || undefined,
    search: search || undefined,
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <LaporanTugasClient
        initialData={reportData}
        bagianList={bagianList}
        selectedMonth={selectedMonth}
        selectedBagian={filterBagian}
        searchQuery={search}
      />
    </div>
  );
}


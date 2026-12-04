import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { Plus, Edit } from "lucide-react";
import DeleteButton from "./DeleteButton";
import SearchBar from "@/components/SearchBar";

export const dynamic = "force-dynamic";

export default async function AdminJabatanPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const resolvedParams = await searchParams;
  const q = resolvedParams.q || "";

  const listJabatan = await prisma.jabatan.findMany({
    where: { 
      is_deleted: false,
      ...(q ? {
        OR: [
          { jabatan: { contains: q } },
          { bagian: { bagian: { contains: q } } }
        ]
      } : {})
    },
    include: {
      bagian: true,
      _count: {
        select: { pegawai: true }
      }
    }
  });

  const allBagian = await prisma.bagian.findMany({ where: { is_deleted: false } });

  const orderedBagianIds: number[] = [];
  const visited = new Set<number>();
  const buildHierarchy = (parentId: number | null) => {
    const children = allBagian.filter(b => b.parent_id === parentId).sort((a, b) => a.bagian.localeCompare(b.bagian));
    for (const child of children) {
      if (visited.has(child.id)) continue;
      visited.add(child.id);
      orderedBagianIds.push(child.id);
      buildHierarchy(child.id);
    }
  };
  
  if (!q) {
    buildHierarchy(null);
    listJabatan.sort((a, b) => {
      const aBagianIdx = a.id_bagian ? orderedBagianIds.indexOf(a.id_bagian) : 999999;
      const bBagianIdx = b.id_bagian ? orderedBagianIds.indexOf(b.id_bagian) : 999999;
      
      if (aBagianIdx !== bBagianIdx) {
        const aIdx = aBagianIdx === -1 ? 999998 : aBagianIdx;
        const bIdx = bBagianIdx === -1 ? 999998 : bBagianIdx;
        return aIdx - bIdx;
      }

      if (a.is_kepala && !b.is_kepala) return -1;
      if (!a.is_kepala && b.is_kepala) return 1;

      return (a.jabatan || "").localeCompare(b.jabatan || "");
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[var(--text-primary)]">Data Jabatan</h2>
          <p className="text-[var(--text-muted)] text-sm mt-1">Kelola peran dan posisi di perusahaan Anda</p>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <SearchBar placeholder="Cari jabatan..." />
          <Link 
            href="/admin/jabatan/form" 
            className="bg-cyan-600 hover:bg-cyan-700 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Tambah Jabatan
          </Link>
        </div>
      </div>

      <div className="bg-[var(--bg-surface)] rounded-xl shadow-sm border border-[var(--border)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[var(--bg-card)] border-b border-[var(--border)]">
                <th className="px-6 py-4 text-sm font-semibold text-[var(--text-secondary)]">Nama Jabatan</th>
                <th className="px-6 py-4 text-sm font-semibold text-[var(--text-secondary)]">Divisi (Bagian)</th>
                <th className="px-6 py-4 text-sm font-semibold text-[var(--text-secondary)]">Kepala Bagian?</th>
                <th className="px-6 py-4 text-sm font-semibold text-[var(--text-secondary)]">Total Pegawai</th>
                <th className="px-6 py-4 text-sm font-semibold text-[var(--text-secondary)] text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {listJabatan.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-[var(--text-muted)]">
                    {q ? "Jabatan tidak ditemukan." : "Belum ada data jabatan."}
                  </td>
                </tr>
              ) : (
                listJabatan.map((item) => (
                  <tr key={item.id} className="hover:bg-[var(--bg-card)]/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-medium text-[var(--text-primary)]">{item.jabatan}</div>
                    </td>
                    <td className="px-6 py-4">
                      {item.bagian ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-cyan-900/50 text-cyan-400 border border-cyan-800/50">
                          {item.bagian.bagian}
                        </span>
                      ) : (
                        <span className="text-[var(--text-muted)] italic text-sm">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {item.is_kepala ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-900/50 text-emerald-400 border border-emerald-800/50">
                          Ya
                        </span>
                      ) : (
                        <span className="text-[var(--text-muted)] text-sm">Bukan</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-[var(--text-secondary)]">
                      {item._count.pegawai} Pegawai
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      <Link 
                        href={`/admin/jabatan/form?id=${item.id}`}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors"
                        title="Edit Data"
                      >
                        <Edit className="w-4 h-4" />
                      </Link>
                      <DeleteButton id={item.id} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

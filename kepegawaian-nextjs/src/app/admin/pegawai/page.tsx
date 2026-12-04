import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { Plus, Edit, Eye, User } from "lucide-react";
import DeleteButton from "./DeleteButton";
import SearchBar from "@/components/SearchBar";
import { withBasePath } from "@/lib/urls";

export const dynamic = 'force-dynamic';

const JABATAN_RANK: Record<string, number> = {
  "direktur utama": 1,
  "direktur": 2,
  "ketua": 3,
  "manajer": 4,
  "pengawas": 5,
  "asisten manajer": 6,
  "kepala unit": 7,
  "komandan regu": 8,
  "staf": 9,
};

function getJabatanRank(jabatan?: string | null): number {
  if (!jabatan) return 10;
  const lower = jabatan.toLowerCase().trim();
  for (const [key, rank] of Object.entries(JABATAN_RANK)) {
    if (lower.includes(key)) return rank;
  }
  return 10;
}

export default async function AdminPegawaiPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const resolvedParams = await searchParams;
  const q = resolvedParams.q || "";

  const pegawais_data = await prisma.pegawai.findMany({
    where: {
      is_deleted: false,
      ...(q ? {
        OR: [
          { nama: { contains: q } },
          { nik: { contains: q } },
          { bagian: { contains: q } },
          { jabatan: { contains: q } }
        ]
      } : {})
    },
    include: {
      bagian_rel: true,
      jabatan_rel: true
    }
  });

  // Sort according to legacy hierarchy
  const pegawais = pegawais_data.sort((a, b) => {
    // 1. Jabatan hierarchy rank
    const aJabatanName = a.jabatan_rel?.jabatan || a.jabatan || "";
    const bJabatanName = b.jabatan_rel?.jabatan || b.jabatan || "";
    const aRank = getJabatanRank(aJabatanName);
    const bRank = getJabatanRank(bJabatanName);
    if (aRank !== bRank) return aRank - bRank;

    // 2. Bagian name
    const aBagian = a.bagian_rel?.bagian || a.bagian || "";
    const bBagian = b.bagian_rel?.bagian || b.bagian || "";
    if (aBagian !== bBagian) return aBagian.localeCompare(bBagian);

    // 3. Nama
    const aNama = a.nama || "";
    const bNama = b.nama || "";
    return aNama.localeCompare(bNama);
  });

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Manajemen Data Pegawai</h1>
          <p className="text-[var(--text-muted)] text-sm mt-0.5">
            Total {pegawais.length} pegawai terdaftar dalam struktur organisasi.
          </p>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <SearchBar placeholder="Cari nama, NIK, jabatan..." />
          <Link
            href="/admin/pegawai/form"
            className="bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 transition-all shadow-sm shadow-cyan-500/20 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Tambah Pegawai
          </Link>
        </div>
      </div>

      <div className="rounded-2xl border shadow-sm overflow-hidden"
        style={{
          background: "var(--bg-surface)",
          borderColor: "var(--border)",
        }}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b text-xs font-bold uppercase tracking-wider"
                style={{
                  background: "var(--bg-card)",
                  borderColor: "var(--border)",
                  color: "var(--text-secondary)",
                }}
              >
                <th className="px-6 py-4">Pegawai</th>
                <th className="px-6 py-4">Jabatan</th>
                <th className="px-6 py-4">Divisi / Bagian</th>
                <th className="px-6 py-4">Presensi &amp; Jadwal</th>
                <th className="px-6 py-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y text-sm" style={{ borderColor: "var(--border)" }}>
              {pegawais.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-[var(--text-muted)]">
                    {q ? `Pegawai dengan kata kunci "${q}" tidak ditemukan.` : "Belum ada data pegawai."}
                  </td>
                </tr>
              ) : (
                pegawais.map((p) => {
                  const fotoSrc = p.foto ? withBasePath(`/foto_pegawai/${p.foto}`) : null;
                  const initials = p.nama
                    ? p.nama
                        .split(" ")
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((w) => w[0])
                        .join("")
                        .toUpperCase()
                    : "P";

                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-[var(--bg-card)]/60 transition-colors"
                    >
                      {/* Pegawai Info & Avatar */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 border flex items-center justify-center font-bold text-xs"
                            style={{
                              borderColor: "var(--border)",
                              background: "var(--bg-card)",
                              color: "var(--accent)",
                            }}
                          >
                            {fotoSrc ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={fotoSrc}
                                alt={p.nama || "Avatar"}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              initials
                            )}
                          </div>
                          <div>
                            <Link
                              href={`/admin/pegawai/${p.id}`}
                              className="font-semibold text-sm hover:text-cyan-400 transition-colors"
                              style={{ color: "var(--text-primary)" }}
                            >
                              {p.nama || "-"}
                            </Link>
                            <div className="text-xs font-mono text-[var(--text-muted)]">
                              NIK: {p.nik || "-"}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Jabatan */}
                      <td className="px-6 py-4" style={{ color: "var(--text-primary)" }}>
                        <div className="font-medium text-xs">
                          {p.jabatan_rel?.jabatan || p.jabatan || "-"}
                        </div>
                      </td>

                      {/* Bagian */}
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                          {p.bagian_rel?.bagian || p.bagian || "-"}
                        </span>
                      </td>

                      {/* Lokasi & Jadwal */}
                      <td className="px-6 py-4">
                        <div className="text-xs font-medium" style={{ color: "var(--text-primary)" }}>
                          {p.lokasi_presensi || "Kantor Pusat"}
                        </div>
                        <div className="text-[11px] text-cyan-400 font-mono mt-0.5">
                          Jadwal: {p.tipe_jadwal || "Kantor"}
                        </div>
                      </td>

                      {/* Aksi: Detail, Edit, Hapus */}
                      <td className="px-6 py-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* Detail Button */}
                          <Link
                            href={`/admin/pegawai/${p.id}`}
                            className="p-2 rounded-lg text-cyan-400 hover:bg-cyan-500/10 border border-transparent hover:border-cyan-500/20 transition-all"
                            title="Lihat Detail Informasi Pegawai"
                          >
                            <Eye className="w-4 h-4" />
                          </Link>

                          {/* Edit Button */}
                          <Link
                            href={`/admin/pegawai/form?id=${p.id}`}
                            className="p-2 rounded-lg text-amber-400 hover:bg-amber-500/10 border border-transparent hover:border-amber-500/20 transition-all"
                            title="Edit Data Pegawai"
                          >
                            <Edit className="w-4 h-4" />
                          </Link>

                          {/* Delete Button */}
                          <DeleteButton id={p.id} nama={p.nama || "Pegawai"} />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

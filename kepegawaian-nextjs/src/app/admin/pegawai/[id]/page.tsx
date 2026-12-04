import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { withBasePath } from "@/lib/urls";
import { notFound } from "next/navigation";
import {
  ChevronLeft,
  Edit,
  User,
  Building2,
  Briefcase,
  MapPin,
  Clock,
  Calendar,
  GraduationCap,
  Heart,
  Droplet,
  Compass,
  CheckCircle2,
} from "lucide-react";

export const dynamic = "force-dynamic";

function formatDate(date: Date | null | undefined): string {
  if (!date) return "-";
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(date));
  } catch {
    return "-";
  }
}

function calculateTenure(startDate: Date | null | undefined): string {
  if (!startDate) return "-";
  try {
    const start = new Date(startDate);
    const now = new Date();
    let years = now.getFullYear() - start.getFullYear();
    let months = now.getMonth() - start.getMonth();
    if (months < 0) {
      years--;
      months += 12;
    }
    if (years <= 0 && months <= 0) return "Baru bergabung";
    return `${years > 0 ? `${years} Tahun ` : ""}${months > 0 ? `${months} Bulan` : ""}`.trim();
  } catch {
    return "-";
  }
}

export default async function PegawaiDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const pegawaiId = parseInt(id, 10);
  if (isNaN(pegawaiId)) notFound();

  const pegawai = await prisma.pegawai.findUnique({
    where: { id: pegawaiId },
    include: {
      bagian_rel: true,
      jabatan_rel: true,
    },
  });

  if (!pegawai || pegawai.is_deleted) {
    notFound();
  }

  const fotoSrc = pegawai.foto ? withBasePath(`/foto_pegawai/${pegawai.foto}`) : null;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Top Header & Navigation */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <Link
            href="/admin/pegawai"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-cyan-400 mb-2 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" /> Kembali ke Daftar Pegawai
          </Link>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            Detail Informasi Pegawai
          </h1>
          <p className="text-[var(--text-muted)] text-sm mt-0.5">
            Informasi lengkap riwayat kepegawaian dan profil data diri.
          </p>
        </div>

        <Link
          href={`/admin/pegawai/form?id=${pegawai.id}`}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-cyan-600 hover:bg-cyan-700 transition-colors shadow-sm"
        >
          <Edit className="w-4 h-4" /> Edit Data Pegawai
        </Link>
      </div>

      {/* Hero Profile Banner */}
      <div
        className="rounded-2xl p-6 sm:p-8 border shadow-sm transition-colors flex flex-col md:flex-row items-center md:items-start gap-6"
        style={{
          background: "var(--bg-surface)",
          borderColor: "var(--border)",
        }}
      >
        {/* Foto Pegawai */}
        <div className="w-36 h-44 rounded-2xl overflow-hidden shrink-0 border-2 shadow-md relative"
          style={{
            borderColor: "var(--border)",
            background: "var(--bg-card)",
          }}
        >
          {fotoSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={fotoSrc}
              alt={pegawai.nama || "Foto Pegawai"}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-[var(--text-muted)] p-2">
              <User className="w-12 h-12 mb-1" />
              <span className="text-[11px]">Tanpa Foto</span>
            </div>
          )}
          <span className="absolute bottom-2 left-2 right-2 text-center text-[10px] font-bold py-0.5 px-1.5 rounded bg-emerald-500/80 text-white backdrop-blur-sm">
            Pegawai Aktif
          </span>
        </div>

        {/* Info Ringkas */}
        <div className="flex-1 text-center md:text-left space-y-3">
          <div>
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 mb-1">
              <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 font-bold">
                NIK: {pegawai.nik || "-"}
              </span>
              {pegawai.golongan && (
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-semibold">
                  Gol. {pegawai.golongan}
                </span>
              )}
            </div>
            <h2 className="text-2xl font-bold text-[var(--text-primary)]">
              {pegawai.nama}
            </h2>
            <p className="text-sm font-medium text-cyan-400 mt-0.5">
              {pegawai.jabatan_rel?.jabatan || pegawai.jabatan || "-"}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-xs text-[var(--text-muted)] pt-2 border-t"
            style={{ borderColor: "var(--border)" }}
          >
            <div className="flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-cyan-400" />
              <span>{pegawai.bagian_rel?.bagian || pegawai.bagian || "-"}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-emerald-400" />
              <span>{pegawai.lokasi_presensi || "Kantor Pusat"}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span>Jadwal: {pegawai.tipe_jadwal || "Kantor"}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Grid: 3 Detail Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Card 1: Data Pribadi */}
        <div
          className="rounded-2xl p-6 border shadow-sm transition-colors space-y-4"
          style={{
            background: "var(--bg-surface)",
            borderColor: "var(--border)",
          }}
        >
          <h3 className="text-sm font-bold flex items-center gap-2 pb-2 border-b"
            style={{
              color: "var(--text-primary)",
              borderColor: "var(--border)",
            }}
          >
            <User className="w-4 h-4 text-cyan-400" /> Data Pribadi
          </h3>

          <div className="space-y-3 text-sm">
            <div className="flex justify-between py-1 border-b" style={{ borderColor: "var(--border)" }}>
              <span className="text-[var(--text-muted)] text-xs">Alamat Domisili</span>
              <span className="font-medium text-right max-w-xs text-[var(--text-primary)]">{pegawai.alamat || "-"}</span>
            </div>
            <div className="flex justify-between py-1 border-b" style={{ borderColor: "var(--border)" }}>
              <span className="text-[var(--text-muted)] text-xs">Tempat Lahir</span>
              <span className="font-medium text-[var(--text-primary)]">{pegawai.ttl || "-"}</span>
            </div>
            <div className="flex justify-between py-1 border-b" style={{ borderColor: "var(--border)" }}>
              <span className="text-[var(--text-muted)] text-xs">Tanggal Lahir</span>
              <span className="font-medium text-[var(--text-primary)]">{formatDate(pegawai.lahir)}</span>
            </div>
            <div className="flex justify-between py-1 border-b" style={{ borderColor: "var(--border)" }}>
              <span className="text-[var(--text-muted)] text-xs">Agama</span>
              <span className="font-medium text-[var(--text-primary)]">{pegawai.agama || "-"}</span>
            </div>
            <div className="flex justify-between py-1 border-b" style={{ borderColor: "var(--border)" }}>
              <span className="text-[var(--text-muted)] text-xs">Golongan Darah</span>
              <span className="font-medium text-[var(--text-primary)]">{pegawai.gol_dar || "-"}</span>
            </div>
            <div className="flex justify-between py-1" style={{ borderColor: "var(--border)" }}>
              <span className="text-[var(--text-muted)] text-xs">Pendidikan Terakhir</span>
              <span className="font-medium text-[var(--text-primary)]">{pegawai.pendidikan || "-"}</span>
            </div>
          </div>
        </div>

        {/* Card 2: Kepegawaian & Masa Kerja */}
        <div
          className="rounded-2xl p-6 border shadow-sm transition-colors space-y-4"
          style={{
            background: "var(--bg-surface)",
            borderColor: "var(--border)",
          }}
        >
          <h3 className="text-sm font-bold flex items-center gap-2 pb-2 border-b"
            style={{
              color: "var(--text-primary)",
              borderColor: "var(--border)",
            }}
          >
            <Briefcase className="w-4 h-4 text-emerald-400" /> Riwayat Kepegawaian &amp; Pensiun
          </h3>

          <div className="space-y-3 text-sm">
            <div className="flex justify-between py-1 border-b" style={{ borderColor: "var(--border)" }}>
              <span className="text-[var(--text-muted)] text-xs">Divisi / Bagian</span>
              <span className="font-medium text-[var(--text-primary)]">{pegawai.bagian_rel?.bagian || pegawai.bagian || "-"}</span>
            </div>
            <div className="flex justify-between py-1 border-b" style={{ borderColor: "var(--border)" }}>
              <span className="text-[var(--text-muted)] text-xs">Jabatan</span>
              <span className="font-medium text-[var(--text-primary)]">{pegawai.jabatan_rel?.jabatan || pegawai.jabatan || "-"}</span>
            </div>
            <div className="flex justify-between py-1 border-b" style={{ borderColor: "var(--border)" }}>
              <span className="text-[var(--text-muted)] text-xs">Awal Mulai Kerja (TMT)</span>
              <span className="font-medium text-[var(--text-primary)]">{formatDate(pegawai.mulai_kerja)}</span>
            </div>
            <div className="flex justify-between py-1 border-b" style={{ borderColor: "var(--border)" }}>
              <span className="text-[var(--text-muted)] text-xs">Masa Pengabdian</span>
              <span className="font-medium text-emerald-400 font-semibold">{calculateTenure(pegawai.mulai_kerja)}</span>
            </div>
            <div className="flex justify-between py-1 border-b" style={{ borderColor: "var(--border)" }}>
              <span className="text-[var(--text-muted)] text-xs">Perkiraan Tgl Pensiun</span>
              <span className="font-medium text-amber-400 font-semibold">{formatDate(pegawai.pensiun)}</span>
            </div>
            <div className="flex justify-between py-1" style={{ borderColor: "var(--border)" }}>
              <span className="text-[var(--text-muted)] text-xs">Ruang Kerja</span>
              <span className="font-medium text-[var(--text-primary)]">{pegawai.ruang || "-"}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


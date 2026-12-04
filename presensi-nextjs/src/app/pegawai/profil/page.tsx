import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { redirect } from "next/navigation";
import { Briefcase, MapPin, Building, Shield, Hash, ArrowLeft, QrCode } from "lucide-react";
import Link from "next/link";
import { getCurrentPegawaiProfile } from "@/app/actions/get_pegawai_profile";
import UbahPasswordCard from "./UbahPasswordCard";
import { PORTAL_URL, withBasePath } from "@/lib/urls";

export const dynamic = "force-dynamic";

export default async function PegawaiProfilPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect(`${PORTAL_URL}/login`);
  }

  const pegawaiData = await getCurrentPegawaiProfile();

  const rawFoto = pegawaiData?.foto || session.user.foto;
  const photoSrc = rawFoto
    ? withBasePath(rawFoto.startsWith("/") ? rawFoto : `/foto_pegawai/${encodeURI(rawFoto)}`)
    : null;

  const displayName = pegawaiData?.nama || session.user.name || "Pegawai";
  const initials = displayName
    .replace(/^(Drs\.|Dr\.|Ir\.|H\.|Hj\.)\s+/i, "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w: string) => w[0])
    .join("")
    .toUpperCase() || "P";

  return (
    <div className="space-y-5 pb-6">
      {/* Header Profile Card */}
      <div className="bg-white dark:bg-gradient-to-b dark:from-slate-900 dark:to-slate-950 rounded-3xl p-6 shadow-md dark:shadow-xl border border-slate-200 dark:border-slate-800 flex flex-col items-center text-center transition-colors">
        <div className="w-24 h-24 rounded-3xl bg-gradient-to-tr from-cyan-600 via-blue-600 to-indigo-600 flex items-center justify-center text-white text-3xl font-extrabold mb-3 shadow-xl overflow-hidden border-2 border-cyan-500/40">
          {photoSrc ? (
            <img
              src={photoSrc}
              alt={displayName}
              className="w-full h-full object-cover"
            />
          ) : (
            <span>{initials}</span>
          )}
        </div>

        <h1 className="text-xl font-extrabold text-slate-900 dark:text-white leading-tight">
          {displayName}
        </h1>
        <p className="text-sm text-cyan-600 dark:text-cyan-400 font-semibold mt-1">
          {pegawaiData?.jabatan || session.user.jabatan || "Pegawai"}
        </p>
        <span className="mt-2.5 inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/40">
          ● Status Aktif
        </span>
      </div>

      {/* Details List */}
      <div className="bg-white dark:bg-slate-900/90 rounded-3xl p-5 shadow-md dark:shadow-xl border border-slate-200 dark:border-slate-800/90 space-y-4 transition-colors">
        <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">Informasi Kepegawaian</h2>

        <div className="flex items-center gap-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800/80">
          <div className="p-2.5 rounded-xl bg-cyan-500/15 dark:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 shrink-0">
            <Hash size={18} className="stroke-[2.5]" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Nomor Induk Karyawan (NIK)</p>
            <p className="text-sm font-bold text-slate-900 dark:text-white font-mono">{pegawaiData?.nik || session.user.nik || "-"}</p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800/80">
          <div className="p-2.5 rounded-xl bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 shrink-0">
            <Building size={18} className="stroke-[2.5]" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Bagian / Divisi</p>
            <p className="text-sm font-bold text-slate-900 dark:text-white">{pegawaiData?.bagian || "-"}</p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800/80">
          <div className="p-2.5 rounded-xl bg-purple-500/15 dark:bg-purple-500/20 text-purple-600 dark:text-purple-400 border border-purple-500/30 shrink-0">
            <Briefcase size={18} className="stroke-[2.5]" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Jabatan</p>
            <p className="text-sm font-bold text-slate-900 dark:text-white">{pegawaiData?.jabatan || session.user.jabatan || "-"}</p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800/80">
          <div className="p-2.5 rounded-xl bg-amber-500/15 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 shrink-0">
            <MapPin size={18} className="stroke-[2.5]" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Lokasi Penugasan Presensi</p>
            <p className="text-sm font-bold text-slate-900 dark:text-white">{pegawaiData?.lokasi_presensi || "Kantor Pusat"}</p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 py-2.5">
          <div className="p-2.5 rounded-xl bg-blue-500/15 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/30 shrink-0">
            <Shield size={18} className="stroke-[2.5]" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Tingkat Hak Akses (Role)</p>
            <p className="text-sm font-bold text-slate-900 dark:text-white capitalize">{session.user.role}</p>
          </div>
        </div>
      </div>

      {/* Keamanan Akun & Ubah Password */}
      <UbahPasswordCard />

      {/* Navigation & QR Buttons */}
      <div className="space-y-3">
        <Link
          href="/pegawai/qrcode"
          className="w-full flex items-center justify-center gap-2 py-4 px-4 rounded-2xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold text-sm shadow-lg shadow-cyan-950/20 border border-cyan-400/40 active:scale-[0.99] transition-all"
        >
          <QrCode size={19} className="stroke-[2.5]" />
          <span>Tampilkan QR Code Pegawai</span>
        </Link>

        <Link
          href="/pegawai"
          className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-white hover:bg-slate-50 dark:bg-slate-800/90 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-bold text-sm border border-slate-200 dark:border-slate-700/80 shadow-xs active:scale-[0.99] transition-all"
        >
          <ArrowLeft size={17} className="stroke-[2.5]" />
          <span>Kembali ke Halaman Utama</span>
        </Link>
      </div>
    </div>
  );
}

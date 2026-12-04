import { prisma } from "@/lib/prisma";
import PegawaiFormClient from "./PegawaiFormClient";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export const dynamic = 'force-dynamic';

function formatDateForInput(date: Date | null | undefined): string {
  if (!date) return "";
  try {
    const d = new Date(date);
    if (isNaN(d.getTime())) return "";
    return d.toISOString().split("T")[0];
  } catch {
    return "";
  }
}

export default async function AdminPegawaiFormPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const params = await searchParams;
  const isEdit = !!params.id;
  let initialData: any = null;
  let userAccount: any = null;

  // Auto-link pegawai rows where id_bagian or id_jabatan is NULL based on string name match
  try {
    await prisma.$executeRawUnsafe(
      "UPDATE pegawai p JOIN bagian b ON LOWER(TRIM(p.bagian)) = LOWER(TRIM(b.bagian)) SET p.id_bagian = b.id WHERE p.id_bagian IS NULL AND p.is_deleted = 0;"
    );
    await prisma.$executeRawUnsafe(
      "UPDATE pegawai p JOIN jabatan j ON LOWER(TRIM(p.jabatan)) = LOWER(TRIM(j.jabatan)) SET p.id_jabatan = j.id WHERE p.id_jabatan IS NULL AND p.is_deleted = 0;"
    );
  } catch {
    // Ignore if query fails
  }

  const bagians = await prisma.bagian.findMany({
    where: { is_deleted: false },
    orderBy: { bagian: 'asc' }
  });

  const jabatans = await prisma.jabatan.findMany({
    where: { is_deleted: false },
    orderBy: { jabatan: 'asc' }
  });

  // Fetch available locations
  let lokasis: { id: number; nama_lokasi: string }[] = [];
  try {
    const rawLokasi: any = await prisma.$queryRawUnsafe(
      "SELECT id, nama_lokasi FROM presensi.lokasi_presensi WHERE is_deleted = 0 ORDER BY nama_lokasi ASC"
    );
    lokasis = rawLokasi.map((l: any) => ({ id: Number(l.id), nama_lokasi: String(l.nama_lokasi) }));
  } catch {
    try {
      const distinctLokasi: any = await prisma.$queryRawUnsafe(
        "SELECT DISTINCT lokasi_presensi AS nama_lokasi FROM pegawai WHERE lokasi_presensi IS NOT NULL AND lokasi_presensi != '' ORDER BY lokasi_presensi ASC"
      );
      lokasis = distinctLokasi.map((l: any, idx: number) => ({ id: idx + 1, nama_lokasi: String(l.nama_lokasi) }));
    } catch {
      lokasis = [
        { id: 1, nama_lokasi: "Kantor Pusat" },
        { id: 2, nama_lokasi: "Mertoyudan" },
        { id: 3, nama_lokasi: "Bandongan" },
        { id: 4, nama_lokasi: "Sumber" },
        { id: 5, nama_lokasi: "Kalimas" }
      ];
    }
  }

  // Master schedule types from legacy system
  const tipeJadwals = [
    { id: 1, nama_tipe: "Kantor", deskripsi: "Jam Kerja Normal Kantor (Senin - Jumat)" },
    { id: 2, nama_tipe: "Satpam", deskripsi: "Jadwal Shift Regu Keamanan" },
    { id: 3, nama_tipe: "Sumber", deskripsi: "Jadwal Shift Operator Sumber Air" },
    { id: 4, nama_tipe: "Tidar", deskripsi: "Jadwal Shift Unit Tidar" },
    { id: 5, nama_tipe: "Kalimas", deskripsi: "Jadwal Shift Unit Kalimas" },
    { id: 6, nama_tipe: "Sri Ponganten", deskripsi: "Jadwal Shift Unit Sri Ponganten" },
    { id: 7, nama_tipe: "Admin", deskripsi: "Akses Penuh Administrator" },
  ];

  if (isEdit) {
    const rawPegawai = await prisma.pegawai.findUnique({
      where: { id: parseInt(params.id as string) },
      include: {
        bagian_rel: true,
        jabatan_rel: true,
      }
    });

    if (rawPegawai) {
      // Find matching id_bagian if null
      let matchedBagianId = rawPegawai.id_bagian;
      if (!matchedBagianId && rawPegawai.bagian) {
        const found = bagians.find(b => b.bagian.toLowerCase().trim() === rawPegawai.bagian?.toLowerCase().trim());
        if (found) matchedBagianId = found.id;
      }

      // Find matching id_jabatan if null
      let matchedJabatanId = rawPegawai.id_jabatan;
      if (!matchedJabatanId && rawPegawai.jabatan) {
        const found = jabatans.find(j => j.jabatan?.toLowerCase().trim() === rawPegawai.jabatan?.toLowerCase().trim());
        if (found) matchedJabatanId = found.id;
      }

      // Find matching id_lokasi
      let matchedLokasiId = rawPegawai.id_lokasi;
      if (!matchedLokasiId && rawPegawai.lokasi_presensi) {
        const found = lokasis.find(l => l.nama_lokasi.toLowerCase().trim() === rawPegawai.lokasi_presensi?.toLowerCase().trim());
        if (found) matchedLokasiId = found.id;
      }

      // Find matching id_tipe_jadwal
      let matchedTipeJadwalId = rawPegawai.id_tipe_jadwal;
      if (!matchedTipeJadwalId && rawPegawai.tipe_jadwal) {
        const found = tipeJadwals.find(t => t.nama_tipe.toLowerCase().trim() === rawPegawai.tipe_jadwal?.toLowerCase().trim());
        if (found) matchedTipeJadwalId = found.id;
      }

      initialData = {
        id: rawPegawai.id,
        nik: rawPegawai.nik || "",
        nama: rawPegawai.nama || "",
        alamat: rawPegawai.alamat || "",
        ttl: rawPegawai.ttl || "",
        lahir: formatDateForInput(rawPegawai.lahir),
        mulai_kerja: formatDateForInput(rawPegawai.mulai_kerja),
        pensiun: formatDateForInput(rawPegawai.pensiun),
        agama: rawPegawai.agama || "",
        pendidikan: rawPegawai.pendidikan || "",
        golongan: rawPegawai.golongan || "",
        gol_dar: rawPegawai.gol_dar || "",
        bagian: rawPegawai.bagian || "",
        jabatan: rawPegawai.jabatan || "",
        id_bagian: matchedBagianId,
        id_jabatan: matchedJabatanId,
        lokasi_presensi: rawPegawai.lokasi_presensi || "",
        id_lokasi: matchedLokasiId,
        tipe_jadwal: rawPegawai.tipe_jadwal || "Kantor",
        id_tipe_jadwal: matchedTipeJadwalId,
        foto: rawPegawai.foto || "",
        ruang: rawPegawai.ruang || "",
      };

      // Fetch SSO account info from presensi.users
      try {
        const cleanNik = (rawPegawai.nik || "").trim();
        let rawUser: any = [];
        if (cleanNik && cleanNik !== "-") {
          rawUser = await prisma.$queryRawUnsafe(
            "SELECT id, username, role, status FROM presensi.users WHERE id_pegawai = ? OR username = ? LIMIT 1",
            rawPegawai.id,
            cleanNik
          );
        } else {
          rawUser = await prisma.$queryRawUnsafe(
            "SELECT id, username, role, status FROM presensi.users WHERE id_pegawai = ? LIMIT 1",
            rawPegawai.id
          );
        }

        if (rawUser && rawUser.length > 0) {
          userAccount = {
            id: Number(rawUser[0].id),
            username: String(rawUser[0].username || ""),
            role: String(rawUser[0].role || "pegawai"),
            status: String(rawUser[0].status || "Aktif"),
          };
        }
      } catch (err) {
        console.error("Gagal membaca akun user dari presensi.users:", err);
      }
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link
            href="/admin/pegawai"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-cyan-400 mb-2 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" /> Kembali ke Daftar Pegawai
          </Link>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            {isEdit ? "Edit Data Pegawai" : "Tambah Pegawai Baru"}
          </h1>
          <p className="text-[var(--text-muted)] text-sm mt-0.5">
            {isEdit
              ? "Perbarui dan lengkapi data personal, penugasan, dan profil pegawai."
              : "Masukkan informasi lengkap data pegawai baru ke dalam sistem."}
          </p>
        </div>
      </div>

      <PegawaiFormClient
        initialData={initialData}
        isEdit={isEdit}
        userAccount={userAccount}
        bagians={bagians}
        jabatans={jabatans}
        lokasis={lokasis}
        tipeJadwals={tipeJadwals}
      />
    </div>
  );
}

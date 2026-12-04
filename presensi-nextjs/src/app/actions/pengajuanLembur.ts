"use server";

import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { prisma, prismaKep } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireSession, requireLeaderOrAdmin, isAdminRole } from "@/lib/auth-guard";

// Helper hitung durasi menit
function hitungMenit(mulai?: string | null, selesai?: string | null): number {
  if (!mulai || !selesai) return 0;
  const [jamM, mntM] = mulai.split(":").map(Number);
  const [jamS, mntS] = selesai.split(":").map(Number);
  if (isNaN(jamM) || isNaN(mntM) || isNaN(jamS) || isNaN(mntS)) return 0;

  let totalMulai = jamM * 60 + mntM;
  let totalSelesai = jamS * 60 + mntS;

  if (totalSelesai < totalMulai) {
    totalSelesai += 24 * 60; // Lewat tengah malam
  }

  return Math.max(0, totalSelesai - totalMulai);
}

function formatDurasi(menit: number): string {
  if (menit <= 0) return "0 jam 0 mnt";
  const jam = Math.floor(menit / 60);
  const sisaMenit = menit % 60;
  return `${jam} jam ${sisaMenit} mnt`;
}

const ROMAN_MONTHS = [
  "I", "II", "III", "IV", "V", "VI",
  "VII", "VIII", "IX", "X", "XI", "XII"
];

// 1. Ambil data lembur bawahan yang siap diajukan (belum diajukan)
export async function getDataLemburSiapAjukan(periodeBulan?: string) {
  try {
    const { session, pegawai: currentPegawai } = await requireLeaderOrAdmin();
    if (!currentPegawai && !isAdminRole(session.user.role)) {
      return { success: false, message: "Data atasan tidak ditemukan", data: null };
    }

    // Tentukan periode bulan
    const now = new Date();
    const targetMonth = periodeBulan || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const [yearStr, monthStr] = targetMonth.split("-");
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);

    const startDate = new Date(Date.UTC(year, month - 1, 1));
    const endDate = new Date(Date.UTC(year, month, 0, 23, 59, 59));

    // Dapatkan staf bawahan
    const jabatanName = (currentPegawai?.jabatan || "").toLowerCase();
    let subordinateWhere: any = { is_deleted: false };

    if (isAdminRole(session.user.role) || jabatanName.includes("direktur")) {
      subordinateWhere = {
        is_deleted: false,
        ...(currentPegawai ? { NOT: { id: currentPegawai.id } } : {}),
      };
    } else if (jabatanName.includes("asisten manajer") && currentPegawai) {
      subordinateWhere = {
        is_deleted: false,
        bagian: currentPegawai.bagian,
        NOT: { id: currentPegawai.id }
      };
    } else if (jabatanName.includes("manajer") && !jabatanName.includes("asisten") && currentPegawai) {
      const divisionPrefix = currentPegawai.bagian?.split(".")[0];
      if (divisionPrefix) {
        subordinateWhere = {
          is_deleted: false,
          OR: [
            { bagian: divisionPrefix },
            { bagian: { startsWith: `${divisionPrefix}.` } },
          ],
          NOT: { id: currentPegawai.id }
        };
      }
    } else if (currentPegawai) {
      // Default: bagian yang sama
      subordinateWhere = {
        is_deleted: false,
        bagian: currentPegawai.bagian,
        NOT: { id: currentPegawai.id }
      };
    }

    const subordinates = await prismaKep.pegawai.findMany({
      where: subordinateWhere,
      select: { id: true, nama: true, nik: true, bagian: true, jabatan: true }
    });

    const subordinateIds = subordinates.map((s) => s.id);
    const subMap = new Map(subordinates.map((s) => [s.id, s]));

    // Ambil data lembur staf yang BELUM diajukan (id_pengajuan IS NULL)
    const rawLembur = await prisma.lembur.findMany({
      where: {
        id_pegawai: { in: subordinateIds },
        tanggal: { gte: startDate, lte: endDate },
        id_pengajuan: null,
      },
      orderBy: [{ tanggal: "desc" }, { id: "desc" }],
    });

    // Format list lembur
    const lemburSiapAjukan = rawLembur.map((l) => {
      const p = subMap.get(l.id_pegawai);
      // Gunakan jam aktual pos jika ada, jika tidak fallback ke jam rencana
      const jamMulaiPakai = l.jam_mulai_aktual || l.jam_mulai;
      const jamSelesaiPakai = l.jam_selesai_aktual || l.jam_selesai;
      const durasiMenit = hitungMenit(jamMulaiPakai, jamSelesaiPakai);

      return {
        id: l.id,
        id_pegawai: l.id_pegawai,
        nama_pegawai: p?.nama || "Pegawai",
        nik: p?.nik || "-",
        bagian: p?.bagian || "-",
        jabatan: p?.jabatan || "-",
        tanggal: l.tanggal.toISOString().split("T")[0],
        jam_mulai: l.jam_mulai,
        jam_selesai: l.jam_selesai,
        jam_mulai_aktual: l.jam_mulai_aktual,
        jam_selesai_aktual: l.jam_selesai_aktual,
        durasi_menit: durasiMenit,
        durasi_label: formatDurasi(durasiMenit),
        keterangan: l.keterangan,
        status: l.status,
        petugas_scan: l.petugas_scan || "Pos Keamanan",
        is_scanned: !!(l.jam_mulai_aktual && l.jam_selesai_aktual),
      };
    });

    // Hitung nomor urut pengajuan agar tidak pernah duplikat
    const romanMonth = ROMAN_MONTHS[month - 1] || "XI";
    const bagCode = (currentPegawai.bagian || "BAG").replace(/[^a-zA-Z0-9]/g, "").slice(0, 4).toUpperCase();
    const pattern = `/SPKL/${bagCode}/${romanMonth}/${year}`;

    // Cari semua nomor surat yang sudah ada dengan format ini untuk mengambil nomor urut tertinggi
    const existingSurats = await prisma.pengajuan_lembur.findMany({
      where: {
        nomor_surat: { contains: pattern },
      },
      select: { nomor_surat: true },
    });

    let maxNum = 0;
    for (const s of existingSurats) {
      const match = s.nomor_surat.match(/^(\d+)\//);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    }

    let nextNum = maxNum + 1;
    let suggestedNomorSurat = `${String(nextNum).padStart(3, "0")}/SPKL/${bagCode}/${romanMonth}/${year}`;

    // Pastikan nomor surat benar-benar unik di database
    while (await prisma.pengajuan_lembur.findFirst({ where: { nomor_surat: suggestedNomorSurat } })) {
      nextNum++;
      suggestedNomorSurat = `${String(nextNum).padStart(3, "0")}/SPKL/${bagCode}/${romanMonth}/${year}`;
    }

    return {
      success: true,
      data: {
        periodeBulan: targetMonth,
        suggestedNomorSurat,
        atasan: {
          id: currentPegawai.id,
          nama: currentPegawai.nama,
          nik: currentPegawai.nik,
          bagian: currentPegawai.bagian,
          jabatan: currentPegawai.jabatan,
        },
        lemburSiapAjukan,
      },
    };
  } catch (error: any) {
    console.error("Error getDataLemburSiapAjukan:", error);
    return { success: false, message: error.message || "Gagal memuat data lembur", data: null };
  }
}

// 2. Buat Pengajuan Upah Lembur Baru
export async function createPengajuanUpahLembur(payload: {
  nomor_surat: string;
  tanggal_pengajuan: string; // YYYY-MM-DD
  periode_bulan: string; // YYYY-MM
  catatan?: string;
  id_lembur_list: number[];
}) {
  try {
    const { session } = await requireLeaderOrAdmin();
    if (!session.user?.id_pegawai) {
      return { success: false, message: "Akses ditolak. Akun tidak terhubung ke data pegawai." };
    }

    const { nomor_surat, tanggal_pengajuan, periode_bulan, catatan, id_lembur_list } = payload;

    if (!id_lembur_list || id_lembur_list.length === 0) {
      return { success: false, message: "Pilih minimal 1 data lembur untuk diajukan." };
    }

    const cleanNomorSurat = nomor_surat.trim();
    if (!cleanNomorSurat || !tanggal_pengajuan || !periode_bulan) {
      return { success: false, message: "Nomor surat, tanggal pengajuan, dan periode wajib diisi." };
    }

    // Validasi pencegahan nomor surat duplikat
    const existingNomor = await prisma.pengajuan_lembur.findFirst({
      where: { nomor_surat: cleanNomorSurat },
    });
    if (existingNomor) {
      return {
        success: false,
        message: `Nomor surat "${cleanNomorSurat}" sudah terdaftar dalam sistem (ID: ${existingNomor.id}). Harap gunakan nomor urut berikutnya agar tidak terjadi duplikasi.`,
      };
    }

    // Ambil data lembur yang dipilih
    const selectedLemburs = await prisma.lembur.findMany({
      where: {
        id: { in: id_lembur_list },
        id_pengajuan: null, // Pastikan belum pernah diajukan
      },
    });

    if (selectedLemburs.length === 0) {
      return { success: false, message: "Data lembur yang dipilih tidak valid atau sudah pernah diajukan sebelumnya." };
    }

    if (!isAdminRole(session.user.role)) {
      const callerPegawaiId = Number(session.user.id_pegawai);
      const hasForeignLembur = selectedLemburs.some(
        (l) => l.id_pemberi_tugas !== callerPegawaiId
      );
      if (hasForeignLembur) {
        return {
          success: false,
          message: "Akses ditolak: Sebagian data lembur bukan berasal dari penugasan Anda.",
        };
      }
    }

    let totalMenit = 0;
    const itemsData = selectedLemburs.map((l) => {
      const jamMulaiPakai = l.jam_mulai_aktual || l.jam_mulai;
      const jamSelesaiPakai = l.jam_selesai_aktual || l.jam_selesai;
      const durasi = hitungMenit(jamMulaiPakai, jamSelesaiPakai);
      totalMenit += durasi;

      return {
        id_lembur: l.id,
        id_pegawai: l.id_pegawai,
        durasi_menit: durasi,
      };
    });

    const tglPengajuan = new Date(tanggal_pengajuan);

    // Simpan ke database dalam 1 transaksi
    const result = await prisma.$transaction(async (tx) => {
      const pengajuan = await tx.pengajuan_lembur.create({
        data: {
          nomor_surat: cleanNomorSurat,
          id_atasan: Number(session.user.id_pegawai),
          periode_bulan: periode_bulan.trim(),
          tanggal_pengajuan: tglPengajuan,
          catatan: catatan?.trim() || null,
          total_sesi: selectedLemburs.length,
          total_menit: totalMenit,
          status: "diajukan",
        },
      });

      // Buat item detail pengajuan
      for (const item of itemsData) {
        await tx.pengajuan_lembur_item.create({
          data: {
            id_pengajuan: pengajuan.id,
            id_lembur: item.id_lembur,
            id_pegawai: item.id_pegawai,
            durasi_menit: item.durasi_menit,
          },
        });

        // Tandai tabel lembur
        await tx.lembur.update({
          where: { id: item.id_lembur },
          data: { id_pengajuan: pengajuan.id },
        });
      }

      return pengajuan;
    });

    // Otomatis terbitkan berkas SPKL ke TTE Digital Signature
    let tteDocId: string | null = null;
    try {
      const tteResult = await syncPengajuanToTTE(result.id);
      if (tteResult.success && tteResult.documentId) {
        tteDocId = tteResult.documentId;
      }
    } catch (tteErr) {
      console.warn("Peringatan: Gagal otomatis menerbitkan ke TTE:", tteErr);
    }

    revalidatePath("/pegawai/penugasan");
    revalidatePath("/admin/laporan-tugas");

    return {
      success: true,
      message: `Berhasil membuat pengajuan upah lembur nomor ${result.nomor_surat} (${selectedLemburs.length} sesi).` + 
        (tteDocId ? " Berkas SPKL telah diterbitkan ke AetherSign Vault (TTE)." : ""),
      pengajuanId: result.id,
      tteDocumentId: tteDocId,
    };
  } catch (error: any) {
    console.error("Error createPengajuanUpahLembur:", error);
    return { success: false, message: error.message || "Gagal membuat pengajuan upah lembur." };
  }
}

// 3. Ambil Riwayat Pengajuan Upah Lembur
export async function getRiwayatPengajuanUpahLembur(periodeBulan?: string) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user?.id_pegawai) {
      return { success: false, list: [] };
    }

    const isAdm = session.user.role === "admin";
    const whereClause: any = {};

    if (!isAdm) {
      whereClause.id_atasan = session.user.id_pegawai;
    }

    if (periodeBulan) {
      whereClause.periode_bulan = periodeBulan;
    }

    const pengajuanList = await prisma.pengajuan_lembur.findMany({
      where: whereClause,
      include: {
        items: true,
      },
      orderBy: { created_at: "desc" },
    });

    // Ambil info atasan & pegawai
    const allAtasanIds = Array.from(new Set(pengajuanList.map((p) => p.id_atasan)));
    const allPegawaiIds = Array.from(
      new Set(pengajuanList.flatMap((p) => p.items.map((i) => i.id_pegawai)))
    );

    const [atasans, pegawais] = await Promise.all([
      prismaKep.pegawai.findMany({
        where: { id: { in: allAtasanIds } },
        select: { id: true, nama: true, jabatan: true, bagian: true },
      }),
      prismaKep.pegawai.findMany({
        where: { id: { in: allPegawaiIds } },
        select: { id: true, nama: true, nik: true, jabatan: true, bagian: true },
      }),
    ]);

    const atasanMap = new Map(atasans.map((a) => [a.id, a]));
    const pegawaiMap = new Map(pegawais.map((p) => [p.id, p]));

    const formattedList = pengajuanList.map((p) => {
      const atasan = atasanMap.get(p.id_atasan);
      const uniquePegawaiIds = Array.from(new Set(p.items.map((i) => i.id_pegawai)));
      const namaPegawaiList = uniquePegawaiIds
        .map((id) => pegawaiMap.get(id)?.nama)
        .filter(Boolean);

      return {
        id: p.id,
        nomor_surat: p.nomor_surat,
        periode_bulan: p.periode_bulan,
        tanggal_pengajuan: p.tanggal_pengajuan.toISOString().split("T")[0],
        catatan: p.catatan,
        total_sesi: p.total_sesi,
        total_menit: p.total_menit,
        total_durasi_label: formatDurasi(p.total_menit),
        status: p.status,
        tte_document_id: p.tte_document_id,
        created_at: p.created_at.toISOString(),
        atasan: {
          id: p.id_atasan,
          nama: atasan?.nama || "Atasan",
          jabatan: atasan?.jabatan || "-",
          bagian: atasan?.bagian || "-",
        },
        jumlah_pegawai: uniquePegawaiIds.length,
        nama_pegawai_preview: namaPegawaiList.slice(0, 3).join(", ") + (namaPegawaiList.length > 3 ? ` +${namaPegawaiList.length - 3} lainnya` : ""),
      };
    });

    return { success: true, list: formattedList };
  } catch (error: any) {
    console.error("Error getRiwayatPengajuanUpahLembur:", error);
    return { success: false, list: [] };
  }
}

// 4. Ambil Detail Lengkap 1 Pengajuan untuk Dokumen Cetak / SPKL
export async function getDetailPengajuanLembur(id_pengajuan: number) {
  try {
    const session = await requireSession();

    const pengajuan = await prisma.pengajuan_lembur.findUnique({
      where: { id: id_pengajuan },
      include: {
        items: true,
      },
    });

    if (!pengajuan) {
      return { success: false, message: "Pengajuan lembur tidak ditemukan", data: null };
    }

    const atasan = await prismaKep.pegawai.findUnique({
      where: { id: pengajuan.id_atasan },
      select: { id: true, nama: true, nik: true, jabatan: true, bagian: true },
    });

    if (!isAdminRole(session.user.role) && pengajuan.id_atasan !== Number(session.user.id_pegawai)) {
      const { pegawai: caller } = await requireLeaderOrAdmin();
      const callerJabatan = (caller?.jabatan || "").toLowerCase();
      const isDirektur = callerJabatan.includes("direktur");
      const sameDivision =
        Boolean(caller?.bagian && atasan?.bagian) &&
        caller!.bagian!.split(".")[0] === atasan!.bagian!.split(".")[0];
      const isDivisionManajer =
        (callerJabatan.includes("manajer") && !callerJabatan.includes("asisten") && sameDivision) ||
        (caller?.bagian && caller.bagian === atasan?.bagian);

      if (!isDirektur && !isDivisionManajer) {
        return { success: false, message: "Akses ditolak untuk melihat detail pengajuan ini.", data: null };
      }
    }

    const lemburIds = pengajuan.items.map((i) => i.id_lembur);
    const rawLemburs = await prisma.lembur.findMany({
      where: { id: { in: lemburIds } },
      orderBy: [{ tanggal: "asc" }, { id: "asc" }],
    });

    const pegawaiIds = Array.from(new Set(rawLemburs.map((l) => l.id_pegawai)));
    const pegawais = await prismaKep.pegawai.findMany({
      where: { id: { in: pegawaiIds } },
      select: { id: true, nama: true, nik: true, jabatan: true, bagian: true, golongan: true },
    });
    const pegMap = new Map(pegawais.map((p) => [p.id, p]));

    const itemsDetail = rawLemburs.map((l) => {
      const p = pegMap.get(l.id_pegawai);
      const jamMulaiPakai = l.jam_mulai_aktual || l.jam_mulai;
      const jamSelesaiPakai = l.jam_selesai_aktual || l.jam_selesai;
      const durasi = hitungMenit(jamMulaiPakai, jamSelesaiPakai);

      return {
        id: l.id,
        id_pegawai: l.id_pegawai,
        nama: p?.nama || "Pegawai",
        nik: p?.nik || "-",
        jabatan: p?.jabatan || "-",
        bagian: p?.bagian || "-",
        golongan: p?.golongan || "-",
        tanggal: l.tanggal.toISOString().split("T")[0],
        jam_mulai: l.jam_mulai,
        jam_selesai: l.jam_selesai,
        jam_mulai_aktual: l.jam_mulai_aktual,
        jam_selesai_aktual: l.jam_selesai_aktual,
        durasi_menit: durasi,
        durasi_label: formatDurasi(durasi),
        keterangan: l.keterangan,
        petugas_scan: l.petugas_scan || "Pos Keamanan",
      };
    });

    return {
      success: true,
      data: {
        id: pengajuan.id,
        nomor_surat: pengajuan.nomor_surat,
        periode_bulan: pengajuan.periode_bulan,
        tanggal_pengajuan: pengajuan.tanggal_pengajuan.toISOString().split("T")[0],
        catatan: pengajuan.catatan,
        total_sesi: pengajuan.total_sesi,
        total_menit: pengajuan.total_menit,
        total_durasi_label: formatDurasi(pengajuan.total_menit),
        status: pengajuan.status,
        tte_document_id: pengajuan.tte_document_id,
        created_at: pengajuan.created_at.toISOString(),
        atasan: {
          id: atasan?.id || 0,
          nama: atasan?.nama || "Atasan",
          nik: atasan?.nik || "-",
          jabatan: atasan?.jabatan || "-",
          bagian: atasan?.bagian || "-",
        },
        items: itemsDetail,
      },
    };
  } catch (error: any) {
    console.error("Error getDetailPengajuanLembur:", error);
    return { success: false, message: error.message || "Gagal memuat detail pengajuan", data: null };
  }
}

// 5. Batalkan Pengajuan Lembur (jika masih status diajukan)
export async function batalkanPengajuanLembur(id_pengajuan: number) {
  try {
    const session = await requireSession();
    if (!session.user?.id_pegawai && !isAdminRole(session.user.role)) {
      return { success: false, message: "Akses ditolak" };
    }

    const pengajuan = await prisma.pengajuan_lembur.findUnique({
      where: { id: id_pengajuan },
      include: { items: true },
    });

    if (!pengajuan) {
      return { success: false, message: "Pengajuan tidak ditemukan" };
    }

    if (!isAdminRole(session.user.role) && pengajuan.id_atasan !== Number(session.user.id_pegawai)) {
      return { success: false, message: "Akses ditolak: Anda bukan pembuat pengajuan ini." };
    }

    if (pengajuan.status !== "diajukan" && !isAdminRole(session.user.role)) {
      return { success: false, message: "Pengajuan yang sudah diproses atau disetujui tidak dapat dibatalkan." };
    }

    // Reset id_pengajuan di lembur
    const lemburIds = pengajuan.items.map((i) => i.id_lembur);
    await prisma.$transaction([
      prisma.lembur.updateMany({
        where: { id: { in: lemburIds } },
        data: { id_pengajuan: null },
      }),
      prisma.pengajuan_lembur.delete({
        where: { id: id_pengajuan },
      }),
    ]);

    revalidatePath("/pegawai/penugasan");
    revalidatePath("/admin/laporan-tugas");

    return { success: true, message: "Pengajuan lembur berhasil dibatalkan dan status lembur telah dikembalikan." };
  } catch (error: any) {
    console.error("Error batalkanPengajuanLembur:", error);
    return { success: false, message: error.message || "Gagal membatalkan pengajuan" };
  }
}

// 6. Hubungkan Pengajuan dengan TTE (Tanda Tangan Elektronik)
export async function linkPengajuanToTTE(id_pengajuan: number, tteDocumentId: string) {
  try {
    const session = await requireSession();
    const pengajuan = await prisma.pengajuan_lembur.findUnique({
      where: { id: id_pengajuan },
      select: { id: true, id_atasan: true },
    });

    if (!pengajuan) {
      return { success: false, message: "Pengajuan tidak ditemukan" };
    }

    if (!isAdminRole(session.user.role) && pengajuan.id_atasan !== Number(session.user.id_pegawai)) {
      return { success: false, message: "Akses ditolak: Anda tidak berwenang mengubah pengajuan ini." };
    }

    await prisma.pengajuan_lembur.update({
      where: { id: id_pengajuan },
      data: { tte_document_id: tteDocumentId },
    });
    revalidatePath("/pegawai/penugasan");
    return { success: true };
  } catch (error: any) {
    return { success: false, message: error.message };
  }
}

// 7. Helper Internal Sinkronisasi ke TTE
async function syncPengajuanToTTE(id_pengajuan: number): Promise<{ success: boolean; documentId?: string; error?: string }> {
  const detailRes = await getDetailPengajuanLembur(id_pengajuan);
  if (!detailRes.success || !detailRes.data) {
    return { success: false, error: detailRes.message || "Data pengajuan tidak ditemukan" };
  }

  const spkl = detailRes.data;

  const payload = {
    id_pengajuan: spkl.id,
    nomor_surat: spkl.nomor_surat,
    periode_bulan: spkl.periode_bulan,
    tanggal_pengajuan: spkl.tanggal_pengajuan,
    catatan: spkl.catatan,
    total_sesi: spkl.total_sesi,
    total_menit: spkl.total_menit,
    total_durasi_label: spkl.total_durasi_label,
    atasan: {
      id: spkl.atasan.id,
      nik: spkl.atasan.nik,
      nama: spkl.atasan.nama,
      jabatan: spkl.atasan.jabatan,
      bagian: spkl.atasan.bagian,
    },
    items: spkl.items.map((i: any) => ({
      tanggal: i.tanggal,
      nama: i.nama,
      nik: i.nik,
      jabatan: i.jabatan,
      jam_mulai: i.jam_mulai_aktual || i.jam_mulai,
      jam_selesai: i.jam_selesai_aktual || i.jam_selesai,
      durasi_label: i.durasi_label,
      keterangan: i.keterangan || "-",
    })),
  };

  const tteUrl = process.env.TTE_API_URL || "http://localhost:3003";
  const internalApiKey =
    process.env.INTERNAL_API_KEY ||
    process.env.NEXTAUTH_SECRET ||
    "c4a7f098d65e23b18d22904a8b79e51c8e19f7a0c8b3d6e5f8a129034789abcd";
  const res = await fetch(`${tteUrl}/api/documents/spkl`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-internal-api-key": internalApiKey,
    },
    body: JSON.stringify(payload),
    cache: "no-store",
  });

  const resJson = await res.json();
  if (resJson.success && resJson.documentId) {
    await prisma.pengajuan_lembur.update({
      where: { id: id_pengajuan },
      data: { tte_document_id: resJson.documentId },
    });
    return { success: true, documentId: resJson.documentId };
  }

  return { success: false, error: resJson.error || "Gagal menghubungi TTE Vault" };
}

// 8. Server Action Eksplisit untuk Mengirimkan Pengajuan ke TTE
export async function kirimPengajuanKeTTE(id_pengajuan: number) {
  try {
    const session = await requireSession();
    const pengajuan = await prisma.pengajuan_lembur.findUnique({
      where: { id: id_pengajuan },
      select: { id: true, id_atasan: true },
    });

    if (!pengajuan) {
      return { success: false, message: "Pengajuan tidak ditemukan." };
    }

    if (!isAdminRole(session.user.role) && pengajuan.id_atasan !== Number(session.user.id_pegawai)) {
      return { success: false, message: "Akses ditolak: Anda tidak berwenang mengirim pengajuan ini ke TTE." };
    }

    const res = await syncPengajuanToTTE(id_pengajuan);
    revalidatePath("/pegawai/penugasan");
    revalidatePath("/admin/laporan-tugas");

    if (res.success) {
      return { 
        success: true, 
        message: "Dokumen SPKL berhasil diterbitkan ke AetherSign Vault (TTE)!", 
        documentId: res.documentId 
      };
    } else {
      return { success: false, message: res.error || "Gagal menerbitkan ke TTE." };
    }
  } catch (err: any) {
    console.error("Error kirimPengajuanKeTTE:", err);
    return { success: false, message: err.message || "Kendala koneksi ke server TTE." };
  }
}



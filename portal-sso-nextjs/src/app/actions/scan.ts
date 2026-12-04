"use server";

import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

// Format helper
const getTodayStr = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};
const getTimeNowStr = () => {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, "0");
  const m = String(now.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
};

// Auth & Role helper for Satpam Pos / Admin
async function requireSatpamOrAdmin() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    throw new Error("Sesi tidak valid, silakan login kembali.");
  }
  const role = String(session.user.role || "").toLowerCase();
  if (!["satpam", "admin", "superadmin"].includes(role)) {
    throw new Error("Akses ditolak: Hanya petugas Satpam atau Admin yang berwenang.");
  }
  return session;
}

// 1. Lookup Pegawai & Status Penugasan Hari Ini dari QR Code / NIK
export async function lookupPegawaiByQrOrNik(inputStr: string) {
  try {
    await requireSatpamOrAdmin();

    if (!inputStr || !inputStr.trim()) {
      return { success: false, message: "Kode QR atau NIK tidak boleh kosong." };
    }

    let targetNik = inputStr.trim();

    // Check if input is JSON (Standard QR ID Pegawai)
    try {
      if (inputStr.trim().startsWith("{") && inputStr.trim().endsWith("}")) {
        const parsed = JSON.parse(inputStr.trim());
        if (parsed.nik) {
          targetNik = parsed.nik.trim();
        }
      }
    } catch (_) {}

    // Query pegawai from kepegawaian.pegawai
    const pegRows: any = await prisma.$queryRawUnsafe(
      `SELECT id, nik, nama, bagian, jabatan, foto 
       FROM kepegawaian.pegawai 
       WHERE (nik = ? OR id = ?) AND is_deleted = 0 
       LIMIT 1`,
      targetNik,
      isNaN(Number(targetNik)) ? -1 : Number(targetNik)
    );

    if (!pegRows || pegRows.length === 0) {
      return { success: false, message: `Pegawai dengan NIK / ID "${targetNik}" tidak ditemukan.` };
    }

    const pegawai = pegRows[0];
    const today = getTodayStr();

    // Query today's ijin (Dinas Luar or Pribadi), prioritizing unfinished entries
    const ijinRows: any = await prisma.$queryRawUnsafe(
      `SELECT i.*, p.nama AS nama_atasan
       FROM presensi.ijin i
       LEFT JOIN kepegawaian.pegawai p ON i.id_atasan = p.id
       WHERE i.id_pegawai = ? AND DATE(i.tanggal) = ?
       ORDER BY 
         CASE 
           WHEN (i.jam_masuk_aktual IS NULL OR TRIM(i.jam_masuk_aktual) = '') 
                AND (i.status IS NULL OR i.status != 'selesai')
           THEN 0 
           ELSE 1 
         END ASC,
         i.id DESC
       LIMIT 1`,
      pegawai.id,
      today
    );

    // Query today's lembur
    const lemburRows: any = await prisma.$queryRawUnsafe(
      `SELECT l.*, p.nama AS nama_pemberi_tugas
       FROM presensi.lembur l
       LEFT JOIN kepegawaian.pegawai p ON l.id_pemberi_tugas = p.id
       WHERE l.id_pegawai = ? AND DATE(l.tanggal) = ?
       ORDER BY l.id DESC
       LIMIT 1`,
      pegawai.id,
      today
    );

    return {
      success: true,
      pegawai: {
        id: pegawai.id,
        nik: pegawai.nik,
        nama: pegawai.nama,
        bagian: pegawai.bagian,
        jabatan: pegawai.jabatan,
        foto: pegawai.foto,
      },
      activeIjin: ijinRows && ijinRows.length > 0 ? ijinRows[0] : null,
      activeLembur: lemburRows && lemburRows.length > 0 ? lemburRows[0] : null,
      serverTime: getTimeNowStr(),
    };
  } catch (error: any) {
    console.error("Error lookupPegawaiByQrOrNik:", error);
    return { success: false, message: error.message || "Gagal memproses data pegawai." };
  }
}

// 2. Konfirmasi Dinas Luar / Izin Pribadi (Keluar / Masuk)
export async function confirmDinasLuar(payload: {
  id_pegawai: number;
  ijin_id?: number;
  aksi: "keluar" | "masuk";
  tipe: "dinas" | "pribadi";
  keperluan?: string;
  jam_masuk?: string;
}) {
  try {
    const session = await requireSatpamOrAdmin();
    const petugasName = session.user.name || "Petugas Pos";
    const timeNow = getTimeNowStr();
    const today = getTodayStr();

    if (payload.aksi === "keluar") {
      if (payload.ijin_id) {
        // Konfirmasi Keluar untuk Dinas yang sudah ada surat penugasan
        await prisma.$queryRawUnsafe(
          `UPDATE presensi.ijin 
           SET jam_keluar_aktual = COALESCE(NULLIF(TRIM(jam_keluar_aktual), ''), jam_keluar, ?),
               status = 'keluar_kantor', 
               petugas_scan = ? 
           WHERE id = ?`,
          timeNow,
          petugasName,
          payload.ijin_id
        );

        revalidatePath("/scan");
        return {
          success: true,
          message: `Berhasil konfirmasi KELUAR dinas luar pada pukul ${timeNow} WIB.`,
          jam_keluar_aktual: timeNow,
        };
      } else {
        // Guard: hanya blokir/update jika masih ada data keluar hari ini yang BELUM masuk kembali
        const existingRows: any = await prisma.$queryRawUnsafe(
          `SELECT id, jam_keluar, jam_keluar_aktual 
           FROM presensi.ijin 
           WHERE id_pegawai = ? AND DATE(tanggal) = ?
             AND (jam_masuk_aktual IS NULL OR TRIM(jam_masuk_aktual) = '')
             AND (status IS NULL OR status != 'selesai')
           ORDER BY id DESC
           LIMIT 1`,
          payload.id_pegawai,
          today
        );

        if (existingRows && existingRows.length > 0) {
          const existing = existingRows[0];
          const jamKeluarExisting =
            (existing.jam_keluar_aktual && String(existing.jam_keluar_aktual).trim()) ||
            (existing.jam_keluar && String(existing.jam_keluar).trim()) ||
            timeNow;

          await prisma.$queryRawUnsafe(
            `UPDATE presensi.ijin 
             SET jam_keluar_aktual = COALESCE(NULLIF(TRIM(jam_keluar_aktual), ''), jam_keluar, ?),
                 status = 'keluar_kantor', 
                 petugas_scan = ? 
             WHERE id = ?`,
            timeNow,
            petugasName,
            existing.id
          );

          revalidatePath("/scan");
          return {
            success: true,
            message: `Data keluar hari ini sudah ada (${jamKeluarExisting} WIB). Silakan input jam masuk pada data yang sama.`,
            jam_keluar_aktual: jamKeluarExisting,
          };
        }

        // Tidak ada surat dinas & belum ada data keluar hari ini -> catat sebagai Izin Keluar Kantor / Pribadi
        const keperluan = payload.keperluan?.trim() || "Keperluan Pribadi";
        await prisma.$queryRawUnsafe(
          `INSERT INTO presensi.ijin 
           (id_pegawai, id_atasan, tanggal, jam_keluar, jam_keluar_aktual, keterangan, keperluan, status, petugas_scan) 
           VALUES (?, NULL, ?, ?, ?, 'pribadi', ?, 'keluar_kantor', ?)`,
          payload.id_pegawai,
          today,
          timeNow,
          timeNow,
          keperluan,
          petugasName
        );

        revalidatePath("/scan");
        return {
          success: true,
          message: `Tercatat KELUAR izin pribadi pada pukul ${timeNow} WIB (${keperluan}).`,
          jam_keluar_aktual: timeNow,
        };
      }
    } else {
      // Aksi MASUK (Kembali ke kantor)
      const jamMasukFinal = payload.jam_masuk?.trim() || timeNow;
      let targetIjinId = payload.ijin_id;

      if (!targetIjinId) {
        const latestRows: any = await prisma.$queryRawUnsafe(
          `SELECT id 
           FROM presensi.ijin 
           WHERE id_pegawai = ? AND DATE(tanggal) = ?
           ORDER BY id DESC
           LIMIT 1`,
          payload.id_pegawai,
          today
        );
        if (latestRows && latestRows.length > 0) {
          targetIjinId = latestRows[0].id;
        }
      }

      if (!targetIjinId) {
        return { success: false, message: "ID data izin keluar tidak ditemukan." };
      }

      await prisma.$queryRawUnsafe(
        `UPDATE presensi.ijin 
         SET jam_masuk_aktual = ?, 
             jam_masuk = ?, 
             jam_keluar_aktual = COALESCE(NULLIF(TRIM(jam_keluar_aktual), ''), jam_keluar, ?),
             status = 'selesai', 
             petugas_scan = CONCAT(COALESCE(petugas_scan, ''), ' / Masuk: ', ?) 
         WHERE id = ?`,
        jamMasukFinal,
        jamMasukFinal,
        timeNow,
        petugasName,
        targetIjinId
      );

      revalidatePath("/scan");
      return {
        success: true,
        message: `Berhasil simpan jam masuk kembali ke kantor pada pukul ${jamMasukFinal} WIB.`,
        jam_masuk_aktual: jamMasukFinal,
      };
    }
  } catch (error: any) {
    console.error("Error confirmDinasLuar:", error);
    return { success: false, message: error.message || "Gagal memproses konfirmasi dinas luar." };
  }
}

// 3. Konfirmasi Lembur (Mulai / Selesai)
export async function confirmLembur(payload: {
  lembur_id: number;
  aksi: "mulai" | "selesai";
}) {
  try {
    const session = await requireSatpamOrAdmin();
    const petugasName = session.user.name || "Petugas Pos";
    const timeNow = getTimeNowStr();

    if (!payload.lembur_id) {
      return { success: false, message: "ID penugasan lembur tidak valid." };
    }

    if (payload.aksi === "mulai") {
      await prisma.$queryRawUnsafe(
        `UPDATE presensi.lembur 
         SET jam_mulai_aktual = ?, status = 'sedang_lembur', petugas_scan = ? 
         WHERE id = ?`,
        timeNow,
        petugasName,
        payload.lembur_id
      );

      revalidatePath("/scan");
      return {
        success: true,
        message: `Berhasil konfirmasi MULAI lembur pada pukul ${timeNow} WIB.`,
        jam_mulai_aktual: timeNow,
      };
    } else {
      await prisma.$queryRawUnsafe(
        `UPDATE presensi.lembur 
         SET jam_selesai_aktual = ?, status = 'selesai_lembur', petugas_scan = CONCAT(COALESCE(petugas_scan, ''), ' / Selesai: ', ?) 
         WHERE id = ?`,
        timeNow,
        petugasName,
        payload.lembur_id
      );

      revalidatePath("/scan");
      return {
        success: true,
        message: `Berhasil konfirmasi SELESAI lembur pada pukul ${timeNow} WIB.`,
        jam_selesai_aktual: timeNow,
      };
    }
  } catch (error: any) {
    console.error("Error confirmLembur:", error);
    return { success: false, message: error.message || "Gagal memproses konfirmasi lembur." };
  }
}

// 4. Get Monitoring Real-time Data (Daftar di luar & lembur aktif hari ini)
export async function getMonitorDataToday() {
  try {
    await requireSatpamOrAdmin();
    const today = getTodayStr();

    // 1. Pegawai yang saat ini sedang di luar kantor (sudah ada data keluar, belum ada data masuk)
    const diLuarRows: any = await prisma.$queryRawUnsafe(
      `SELECT i.*, p.nama, p.nik, p.bagian, p.foto 
       FROM presensi.ijin i
       JOIN kepegawaian.pegawai p ON i.id_pegawai = p.id
       WHERE DATE(i.tanggal) = ? 
         AND (
           (i.jam_keluar_aktual IS NOT NULL AND TRIM(i.jam_keluar_aktual) != '')
           OR (i.jam_keluar IS NOT NULL AND TRIM(i.jam_keluar) != '')
         )
         AND (i.jam_masuk_aktual IS NULL OR TRIM(i.jam_masuk_aktual) = '')
         AND (i.status IS NULL OR i.status != 'selesai')
       ORDER BY COALESCE(NULLIF(TRIM(i.jam_keluar_aktual), ''), i.jam_keluar) DESC`,
      today
    );

    // 2. Pegawai yang saat ini sedang aktif lembur di kantor (sudah mulai, belum selesai)
    const lemburRows: any = await prisma.$queryRawUnsafe(
      `SELECT l.*, p.nama, p.nik, p.bagian, p.foto 
       FROM presensi.lembur l
       JOIN kepegawaian.pegawai p ON l.id_pegawai = p.id
       WHERE DATE(l.tanggal) = ? 
         AND (l.jam_mulai_aktual IS NOT NULL AND TRIM(l.jam_mulai_aktual) != '') 
         AND (l.jam_selesai_aktual IS NULL OR TRIM(l.jam_selesai_aktual) = '')
         AND l.status != 'selesai_lembur'
       ORDER BY l.jam_mulai_aktual DESC`,
      today
    );

    // 3. 20 Catatan Terkini Hari Ini
    const recentScans: any = await prisma.$queryRawUnsafe(
      `(SELECT 'ijin' as jenis, i.id, i.keterangan as judul, i.keperluan as detail, 
               i.jam_keluar_aktual, i.jam_masuk_aktual, NULL as jam_mulai_aktual, NULL as jam_selesai_aktual,
               i.status, i.petugas_scan, i.created_at, p.nama, p.nik, p.bagian
        FROM presensi.ijin i
        JOIN kepegawaian.pegawai p ON i.id_pegawai = p.id
        WHERE DATE(i.tanggal) = ?
       )
       UNION ALL
       (SELECT 'lembur' as jenis, l.id, 'Tugas Lembur' as judul, l.keterangan as detail,
               NULL as jam_keluar_aktual, NULL as jam_masuk_aktual, l.jam_mulai_aktual, l.jam_selesai_aktual,
               l.status, l.petugas_scan, l.created_at, p.nama, p.nik, p.bagian
        FROM presensi.lembur l
        JOIN kepegawaian.pegawai p ON l.id_pegawai = p.id
        WHERE DATE(l.tanggal) = ?
       )
       ORDER BY created_at DESC
       LIMIT 20`,
      today,
      today
    );

    return {
      success: true,
      daftarDiLuar: diLuarRows || [],
      daftarLemburAktif: lemburRows || [],
      recentScans: recentScans || [],
    };
  } catch (error: any) {
    console.error("Error getMonitorDataToday:", error);
    return { success: false, daftarDiLuar: [], daftarLemburAktif: [], recentScans: [] };
  }
}


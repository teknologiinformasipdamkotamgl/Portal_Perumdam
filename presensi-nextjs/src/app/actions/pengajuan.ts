"use server";

import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { prisma, prismaKep } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export type PengajuanInput = {
  kategori: "cuti" | "ijin";
  jenis: string;
  tipe_durasi: "satu_hari" | "rentang";
  tanggal_mulai: string;
  tanggal_selesai?: string;
  tanggal_list?: string[];
  jam?: string;
  keterangan: string;
  kontak_darurat?: string;
};

export type RiwayatPengajuanItem = {
  id: number;
  tanggal_absen: string;
  jam_absen: string | null;
  keterangan: string;
  status: "pending" | "approved" | "rejected";
  info: string | null;
  nomor_surat?: string | null;
  tte_document_id?: string | null;
};

export type InfoHakCuti = {
  tahun: number;
  jatah_tahunan: number;
  terpakai_disetujui: number;
  menunggu_persetujuan: number;
  sisa_hak_cuti: number;
  sisa_setelah_pending: number;
  cuti_lainnya_disetujui: number;
  izin_disetujui: number;
};

const JATAH_CUTI_TAHUNAN = 12;

function parseAbsensiStatus(status: Uint8Array | Buffer | null): "pending" | "approved" | "rejected" {
  if (!status) return "pending";
  const buf = Buffer.from(status);
  const val = buf.toString("utf-8").trim();
  if (val === "1" || buf[0] === 1 || buf[0] === 0x31) return "approved";
  if (val === "0" || buf[0] === 0 || buf[0] === 0x30) return "rejected";
  return "pending";
}

const ROMAN_MONTHS = [
  "I", "II", "III", "IV", "V", "VI",
  "VII", "VIII", "IX", "X", "XI", "XII"
];

// Helper: Safely resolve id_pegawai from session
async function resolveIdPegawai(session: any): Promise<number | null> {
  if (session?.user?.id_pegawai) {
    return Number(session.user.id_pegawai);
  }
  if (session?.user?.id) {
    const userId = parseInt(session.user.id, 10);
    if (!isNaN(userId)) {
      const u = await prisma.users.findUnique({
        where: { id: userId },
        select: { id_pegawai: true },
      });
      if (u?.id_pegawai) return u.id_pegawai;
      return null;
    }
  }
  return null;
}

export async function submitPengajuanCutiIzin(payload: PengajuanInput) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return { success: false, message: "Sesi login tidak valid. Silakan login kembali." };
    }

    const id_pegawai = await resolveIdPegawai(session);
    if (!id_pegawai) {
      return { success: false, message: "Data profil pegawai tidak ditemukan." };
    }

    if (!payload.keterangan || payload.keterangan.trim() === "") {
      return { success: false, message: "Keterangan/alasan pengajuan harus diisi." };
    }

    const customDateStrings = Array.isArray(payload.tanggal_list)
      ? Array.from(
          new Set(
            payload.tanggal_list.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
          )
        ).sort()
      : [];

    if (customDateStrings.length === 0 && !payload.tanggal_mulai) {
      return { success: false, message: "Tanggal pengajuan harus diisi." };
    }

    let startDateStr = customDateStrings[0] || payload.tanggal_mulai;
    let endDateStr =
      customDateStrings[customDateStrings.length - 1] ||
      (payload.tipe_durasi === "rentang" && payload.tanggal_selesai
        ? payload.tanggal_selesai
        : payload.tanggal_mulai);

    const dateList: Date[] = [];
    if (customDateStrings.length > 0) {
      for (const ymd of customDateStrings) {
        const [y, m, d] = ymd.split("-").map(Number);
        dateList.push(new Date(Date.UTC(y, m - 1, d)));
      }
    } else {
      const [sy, sm, sd] = startDateStr.split("-").map(Number);
      const [ey, em, ed] = endDateStr.split("-").map(Number);

      const startDate = new Date(Date.UTC(sy, sm - 1, sd));
      const endDate = new Date(Date.UTC(ey, em - 1, ed));

      if (startDate > endDate) {
        return { success: false, message: "Tanggal selesai tidak boleh lebih awal dari tanggal mulai." };
      }

      // Hitung daftar tanggal yang diajukan (skip Minggu untuk rentang multi-hari kecuali Ijin Libur)
      const isRangeMultiDay = startDate.getTime() < endDate.getTime();
      const isIjinLibur = payload.kategori === "ijin" && payload.jenis === "Ijin Libur";
      const curDate = new Date(startDate);
      while (curDate <= endDate) {
        const isSunday = curDate.getUTCDay() === 0;
        if (!(isRangeMultiDay && !isIjinLibur && isSunday)) {
          dateList.push(new Date(curDate));
        }
        curDate.setUTCDate(curDate.getUTCDate() + 1);
      }
    }

    const sortedDates = dateList.map((d) => d.toISOString().split("T")[0]);
    if (sortedDates.length > 0) {
      startDateStr = sortedDates[0];
      endDateStr = sortedDates[sortedDates.length - 1];
    }

    if (dateList.length === 0) {
      return { success: false, message: "Tidak ada hari kerja aktif pada tanggal yang dipilih." };
    }

    if (dateList.length > 31) {
      return { success: false, message: "Pengajuan maksimal adalah 31 hari per permohonan." };
    }

    // Cek apakah ada tanggal yang sudah pernah diajukan / tercatat
    const existingAbsensi = await prisma.absensi.findMany({
      where: {
        id_pegawai: id_pegawai,
        tanggal_absen: { in: dateList },
      },
    });

    if (existingAbsensi.length > 0) {
      const conflictDates = existingAbsensi
        .map((e) => e.tanggal_absen.toISOString().split("T")[0])
        .join(", ");
      return {
        success: false,
        message: `Anda sudah memiliki pengajuan/catatan pada tanggal: ${conflictDates}. Harap pilih tanggal lain atau hubungi atasan.`,
      };
    }

    // Ambil data profil pegawai pemohon dari database kepegawaian
    const peg = await prismaKep.pegawai.findUnique({
      where: { id: id_pegawai },
      select: { id: true, nama: true, nik: true, jabatan: true, bagian: true },
    });

    if (!peg) {
      return { success: false, message: "Data profil kepegawaian tidak ditemukan." };
    }

    // Generate Nomor Surat Otomatis Berstandar Perumdam
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth() + 1;
    const romanMonth = ROMAN_MONTHS[curMonth - 1] || "XI";
    const bagCode = (peg.bagian || "BAG").replace(/[^a-zA-Z0-9]/g, "").slice(0, 4).toUpperCase();
    const isCuti = payload.kategori === "cuti" || payload.jenis.toLowerCase().includes("cuti");
    const docTag = isCuti ? "CUTI" : "IZIN";
    const pattern = `/${docTag}/${bagCode}/${romanMonth}/${curYear}`;

    // Hitung nomor urut berikutnya dari info absensi yang memuat pola nomor
    const existingWithNo = await prisma.absensi.findMany({
      where: {
        info: { contains: pattern },
      },
      select: { info: true },
      orderBy: { id: "desc" },
    });

    let maxNum = 0;
    for (const item of existingWithNo) {
      if (item.info) {
        const match = item.info.match(/\[No:\s*(\d+)\//);
        if (match) {
          const num = parseInt(match[1], 10);
          if (num > maxNum) maxNum = num;
        }
      }
    }

    let nextNum = maxNum + 1;
    let nomorSurat = `${String(nextNum).padStart(3, "0")}/${docTag}/${bagCode}/${romanMonth}/${curYear}`;
    while (
      await prisma.absensi.findFirst({
        where: { info: { contains: `[No: ${nomorSurat}]` } },
        select: { id: true },
      })
    ) {
      nextNum += 1;
      nomorSurat = `${String(nextNum).padStart(3, "0")}/${docTag}/${bagCode}/${romanMonth}/${curYear}`;
    }

    // Format jenis keterangan (maks 20 karakter sesuai skema DB MySQL absensi.keterangan)
    let rawJenis = payload.jenis || (isCuti ? "Cuti Tahunan" : "Ijin Libur");
    if (rawJenis.length > 20) {
      rawJenis = rawJenis.substring(0, 20);
    }

    // Cari atasan / penyetuju pegawai secara deterministik (Asisten Manajer unit -> Manajer divisi)
    let atasanNama = "Atasan Penyetuju";
    let atasanJabatan = "Manajer Bagian";
    let atasanNik: string | undefined = undefined;

    try {
      const divPrefix = peg.bagian?.split(".")[0] || "";
      let kepManager = peg.bagian
        ? await prismaKep.pegawai.findFirst({
            where: {
              is_deleted: false,
              bagian: peg.bagian,
              jabatan: { contains: "asisten manajer" },
              NOT: { id: peg.id },
            },
          })
        : null;

      if (!kepManager && divPrefix) {
        kepManager = await prismaKep.pegawai.findFirst({
          where: {
            is_deleted: false,
            OR: [
              { bagian: divPrefix },
              { bagian: { startsWith: `${divPrefix}.` } },
            ],
            jabatan: { contains: "manajer" },
            NOT: [
              { id: peg.id },
              { jabatan: { contains: "asisten" } },
            ],
          },
        });
      }

      if (kepManager) {
        atasanNama = kepManager.nama || "Atasan Penyetuju";
        atasanJabatan = kepManager.jabatan || "Manajer";
        atasanNik = kepManager.nik || undefined;
      }
    } catch (e) {
      console.warn("Gagal lookup atasan di kepegawaian:", e);
    }

    // ================= SINKRONISASI KE TTE (AETHERSIGN VAULT) =================
    let tteDocId: string | null = null;
    try {
      const internalApiKey =
        process.env.INTERNAL_API_KEY ||
        process.env.NEXTAUTH_SECRET ||
        "c4a7f098d65e23b18d22904a8b79e51c8e19f7a0c8b3d6e5f8a129034789abcd";
      const tteBaseUrl = process.env.TETE_API_URL || process.env.NEXT_PUBLIC_TETE_URL || "http://localhost:3003";
      const tteRes = await fetch(`${tteBaseUrl}/api/documents/cuti`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-internal-api-key": internalApiKey,
        },
        body: JSON.stringify({
          nomor_surat: nomorSurat,
          tanggal_pengajuan: now.toISOString().split("T")[0],
          kategori: payload.kategori,
          jenis: rawJenis,
          tanggal_mulai: startDateStr,
          tanggal_selesai: endDateStr,
          tanggal_list: sortedDates,
          durasi_hari: dateList.length,
          alasan: payload.keterangan,
          kontak_darurat: payload.kontak_darurat || null,
          pegawai: {
            nama: peg.nama,
            nik: peg.nik || "-",
            jabatan: peg.jabatan || "Pegawai",
            bagian: peg.bagian || "-",
          },
          atasan: {
            nama: atasanNama,
            jabatan: atasanJabatan,
            nik: atasanNik,
          },
        }),
      });

      if (tteRes.ok) {
        const tteData = await tteRes.json();
        if (tteData.success && tteData.documentId) {
          tteDocId = tteData.documentId;
        }
      } else {
        console.warn("TTE API returned status:", tteRes.status);
      }
    } catch (tteErr) {
      console.warn("Peringatan: Gagal otomatis menerbitkan ke TTE port 3003:", tteErr);
    }

    // Info gabungan: [No: ...] [TTE: ...] keterangan + kontak jika ada (maks 255 karakter)
    let metaTag = `[No: ${nomorSurat}]`;
    if (tteDocId) {
      metaTag += ` [TTE: ${tteDocId}]`;
    }

    let fullInfo = `${metaTag} ${payload.keterangan.trim()}`;
    if (payload.kontak_darurat && payload.kontak_darurat.trim() !== "") {
      fullInfo = `${fullInfo} [Kontak: ${payload.kontak_darurat.trim()}]`;
    }
    if (fullInfo.length > 255) {
      fullInfo = fullInfo.substring(0, 255);
    }

    // Waktu jam_absen default (08:00) atau sesuai jam input (UTC)
    const jamStr = payload.jam || "08:00";
    const [rawHh, rawMm] = jamStr.split(":").map(Number);
    const hh = Number.isFinite(rawHh) && rawHh >= 0 && rawHh <= 23 ? rawHh : 8;
    const mm = Number.isFinite(rawMm) && rawMm >= 0 && rawMm <= 59 ? rawMm : 0;
    const jamDate = new Date(
      `1970-01-01T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00.000Z`
    );

    // Simpan seluruh record tanggal ke tabel absensi (status null = pending)
    for (const d of dateList) {
      await prisma.absensi.create({
        data: {
          id_pegawai: id_pegawai,
          tanggal_absen: d,
          jam_absen: jamDate,
          keterangan: rawJenis,
          status: null, // Status pending menunggu verifikasi atasan/admin
          info: fullInfo,
        },
      });
    }

    revalidatePath("/pegawai/pengajuan");
    revalidatePath("/pegawai/riwayat");
    revalidatePath("/pegawai/konfirmasi-izin");
    revalidatePath("/admin/izin");

    const durasiText = dateList.length === 1 ? "1 hari" : `${dateList.length} hari`;
    const tteInfo = tteDocId
      ? " dan dokumen resmi TTE telah diterbitkan di AetherSign Vault."
      : " (Catatan: Dokumen TTE belum berhasil diterbitkan otomatis; pengajuan tetap tercatat di Presensi).";

    return {
      success: true,
      message: `Pengajuan ${rawJenis} sebanyak ${durasiText} berhasil dikirim (No. ${nomorSurat})${tteInfo}`,
      nomor_surat: nomorSurat,
      tte_document_id: tteDocId,
    };
  } catch (error: any) {
    console.error("Error submitPengajuanCutiIzin:", error);
    return { success: false, message: error?.message || "Terjadi kesalahan saat memproses pengajuan." };
  }
}

export async function getRiwayatPengajuanPegawai(): Promise<{
  success: boolean;
  data: RiwayatPengajuanItem[];
  message?: string;
}> {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return { success: false, data: [] };
    }

    const id_pegawai = await resolveIdPegawai(session);
    if (!id_pegawai) {
      return { success: false, data: [] };
    }

    const records = await prisma.absensi.findMany({
      where: {
        id_pegawai: id_pegawai,
      },
      orderBy: {
        tanggal_absen: "desc",
      },
      take: 200,
    });

    const data: RiwayatPengajuanItem[] = records.map((r) => {
      const st = parseAbsensiStatus(r.status);

      const tgl = r.tanggal_absen.toISOString().split("T")[0];
      let jam = null;
      if (r.jam_absen) {
        const d = new Date(r.jam_absen);
        jam = `${d.getUTCHours().toString().padStart(2, "0")}:${d.getUTCMinutes().toString().padStart(2, "0")}`;
      }

      // Parse nomor surat & TTE Doc ID dari info jika ada
      let nomorSurat: string | null = null;
      let tteDocId: string | null = null;
      let cleanInfo = r.info;

      if (r.info) {
        const matchNo = r.info.match(/\[No:\s*([^\]]+)\]/);
        if (matchNo) nomorSurat = matchNo[1];

        const matchTte = r.info.match(/\[TTE:\s*([^\]]+)\]/);
        if (matchTte) tteDocId = matchTte[1];

        cleanInfo = r.info
          .replace(/\[No:\s*[^\]]+\]\s*/g, "")
          .replace(/\[TTE:\s*[^\]]+\]\s*/g, "")
          .trim();
      }

      return {
        id: r.id,
        tanggal_absen: tgl,
        jam_absen: jam,
        keterangan: r.keterangan || "Izin",
        status: st,
        info: cleanInfo || null,
        nomor_surat: nomorSurat,
        tte_document_id: tteDocId,
      };
    });

    return { success: true, data };
  } catch (error: any) {
    console.error("Error getRiwayatPengajuanPegawai:", error);
    return { success: false, data: [], message: error.message };
  }
}

export async function getInfoHakCutiPegawai(): Promise<{
  success: boolean;
  data: InfoHakCuti | null;
  message?: string;
}> {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return { success: false, data: null, message: "Sesi login tidak valid." };
    }

    const id_pegawai = await resolveIdPegawai(session);
    if (!id_pegawai) {
      return { success: false, data: null, message: "Data profil pegawai tidak ditemukan." };
    }

    const now = new Date();
    const tahun = now.getFullYear();
    const startOfYear = new Date(Date.UTC(tahun, 0, 1));
    const endOfYear = new Date(Date.UTC(tahun, 11, 31));

    const [absensiYear, presensiCutiYear] = await Promise.all([
      prisma.absensi.findMany({
        where: {
          id_pegawai,
          tanggal_absen: { gte: startOfYear, lte: endOfYear },
        },
        select: {
          tanggal_absen: true,
          keterangan: true,
          status: true,
        },
      }),
      prisma.presensi.findMany({
        where: {
          id_pegawai,
          tanggal_masuk: { gte: startOfYear, lte: endOfYear },
          keterangan: "Cuti",
        },
        select: {
          tanggal_masuk: true,
        },
      }),
    ]);

    let terpakaiDisetujui = 0;
    let menungguPersetujuan = 0;
    let cutiLainnyaDisetujui = 0;
    let izinDisetujui = 0;
    const absensiDates = new Set<string>();

    for (const row of absensiYear) {
      const ymd = row.tanggal_absen.toISOString().split("T")[0];
      absensiDates.add(ymd);
      const st = parseAbsensiStatus(row.status);
      const ket = String(row.keterangan || "").trim();
      const ketLower = ket.toLowerCase();

      if (ketLower === "cuti tahunan" || ketLower === "cuti") {
        if (st === "approved") terpakaiDisetujui++;
        else if (st === "pending") menungguPersetujuan++;
      } else if (ketLower.startsWith("cuti")) {
        if (st === "approved") cutiLainnyaDisetujui++;
      } else {
        if (st === "approved") izinDisetujui++;
      }
    }

    // Tambahkan data cuti dari tabel presensi jika diinput langsung oleh admin tanpa lewat absensi
    for (const pRow of presensiCutiYear) {
      const ymd = pRow.tanggal_masuk.toISOString().split("T")[0];
      if (!absensiDates.has(ymd)) {
        absensiDates.add(ymd);
        terpakaiDisetujui++;
      }
    }

    const sisaHakCuti = Math.max(0, JATAH_CUTI_TAHUNAN - terpakaiDisetujui);
    const sisaSetelahPending = Math.max(0, JATAH_CUTI_TAHUNAN - terpakaiDisetujui - menungguPersetujuan);

    return {
      success: true,
      data: {
        tahun,
        jatah_tahunan: JATAH_CUTI_TAHUNAN,
        terpakai_disetujui: terpakaiDisetujui,
        menunggu_persetujuan: menungguPersetujuan,
        sisa_hak_cuti: sisaHakCuti,
        sisa_setelah_pending: sisaSetelahPending,
        cuti_lainnya_disetujui: cutiLainnyaDisetujui,
        izin_disetujui: izinDisetujui,
      },
    };
  } catch (error: any) {
    console.error("Error getInfoHakCutiPegawai:", error);
    return { success: false, data: null, message: error?.message || "Gagal memuat info hak cuti." };
  }
}

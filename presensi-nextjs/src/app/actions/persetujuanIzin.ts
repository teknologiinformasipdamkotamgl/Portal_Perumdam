"use server";

import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { prisma, prismaKep } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { assertCanManageTargets } from "@/lib/auth-guard";

export async function getPendingIzinForLeader() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user?.id_pegawai) {
      return { success: false, isLeader: false, count: 0, data: [] };
    }

    const currentPegawai = await prismaKep.pegawai.findUnique({
      where: { id: session.user.id_pegawai },
    });

    if (!currentPegawai) {
      return { success: false, isLeader: false, count: 0, data: [] };
    }

    let isKepala = false;
    if (currentPegawai.id_jabatan) {
      const jab = await prismaKep.jabatan.findUnique({
        where: { id: currentPegawai.id_jabatan },
      });
      if (jab?.is_kepala) isKepala = true;
    }

    const jabatanName = (currentPegawai.jabatan || "").toLowerCase();
    const isLeader =
      session.user.role === "admin" ||
      isKepala ||
      jabatanName.includes("manajer") ||
      jabatanName.includes("direktur") ||
      jabatanName.includes("ketua") ||
      jabatanName.includes("kepala");

    if (!isLeader) {
      return { success: true, isLeader: false, count: 0, data: [] };
    }

    // Determine target subordinates
    let subordinateWhere: any = { is_deleted: false };

    if (jabatanName.includes("asisten manajer")) {
      // Asisten Manajer: approves Staf in their own sub-bagian
      subordinateWhere = {
        is_deleted: false,
        bagian: currentPegawai.bagian,
        NOT: { id: currentPegawai.id }
      };
    } else if (jabatanName.includes("manajer") && !jabatanName.includes("asisten")) {
      // Manajer: approves subordinates in their exact division (e.g. "2" or "2.*")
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
    } else if (session.user.role === "admin" || jabatanName.includes("direktur")) {
      // Admin / Direktur: can see all
      subordinateWhere = {
        is_deleted: false,
        NOT: { id: currentPegawai.id }
      };
    }

    const subordinates = await prismaKep.pegawai.findMany({
      where: subordinateWhere,
      select: { id: true, nama: true, nik: true, bagian: true, jabatan: true, foto: true },
    });

    const subIds = subordinates.map((s) => s.id);
    const subMap = new Map(subordinates.map((s) => [s.id, s]));

    if (subIds.length === 0) {
      return { success: true, isLeader: true, count: 0, data: [] };
    }

    // Find pending leave/absensi (status is null or status = '')
    const pendingAbsensi = await prisma.absensi.findMany({
      where: {
        id_pegawai: { in: subIds },
        OR: [
          { status: null },
          { status: Buffer.from("") },
        ]
      },
      orderBy: { tanggal_absen: "desc" },
    });

    // Group pending rows by TTE document ID (so multi-day TTE requests appear as 1 card)
    const groupedMap = new Map<string, any>();

    for (const a of pendingAbsensi) {
      const sub = subMap.get(a.id_pegawai);
      const tgl = a.tanggal_absen ? a.tanggal_absen.toISOString().split("T")[0] : "-";
      let jam = "-";
      if (a.jam_absen) {
        const d = new Date(a.jam_absen);
        jam = `${d.getUTCHours().toString().padStart(2, "0")}:${d.getUTCMinutes().toString().padStart(2, "0")}`;
      }

      const rawInfo = a.info || "";
      const matchNo = rawInfo.match(/\[No:\s*([^\]]+)\]/);
      const matchTte = rawInfo.match(/\[TTE:\s*([^\]]+)\]/);
      const nomorSurat = matchNo ? matchNo[1].trim() : null;
      const tteDocumentId = matchTte ? matchTte[1].trim() : null;
      const cleanInfo =
        rawInfo
          .replace(/\[No:\s*[^\]]+\]\s*/g, "")
          .replace(/\[TTE:\s*[^\]]+\]\s*/g, "")
          .trim() || "-";

      const groupKey = tteDocumentId ? `tte:${tteDocumentId}` : `row:${a.id}`;
      const existing = groupedMap.get(groupKey);

      if (existing) {
        if (tgl !== "-" && !existing.tanggal_list.includes(tgl)) {
          existing.tanggal_list.push(tgl);
        }
      } else {
        groupedMap.set(groupKey, {
          id: a.id,
          id_pegawai: a.id_pegawai,
          nama: sub?.nama || "Pegawai",
          nik: sub?.nik || "-",
          bagian: sub?.bagian || "-",
          jabatan: sub?.jabatan || "-",
          foto: sub?.foto || null,
          tanggal_absen: tgl,
          tanggal_list: tgl !== "-" ? [tgl] : [],
          jam_absen: jam,
          keterangan: a.keterangan || "Izin",
          info: cleanInfo,
          nomor_surat: nomorSurat,
          tte_document_id: tteDocumentId,
        });
      }
    }

    const formatted = Array.from(groupedMap.values()).map((item) => ({
      ...item,
      tanggal_list: [...item.tanggal_list].sort(),
    }));

    return {
      success: true,
      isLeader: true,
      count: formatted.length,
      data: formatted,
    };
  } catch (error: any) {
    console.error("Error getPendingIzinForLeader:", error);
    return { success: false, isLeader: false, count: 0, data: [] };
  }
}

export async function processApprovalIzin(
  id_pegawai: number,
  tanggal_absen: string,
  action: "terima" | "tolak"
) {
  try {
    await assertCanManageTargets([id_pegawai]);

    const tgl = new Date(tanggal_absen);

    // Guard: pengajuan yang sudah terhubung ke TTE harus diproses di TTE
    const existingRow = await prisma.absensi.findFirst({
      where: { id_pegawai: id_pegawai, tanggal_absen: tgl },
      select: { info: true },
    });
    if (existingRow?.info && /\[TTE:\s*[^\]]+\]/.test(existingRow.info)) {
      return {
        success: false,
        message: "Pengajuan ini terhubung ke dokumen TTE dan harus disetujui/ditolak melalui TTE.",
      };
    }

    const statusBuffer = action === "terima" ? Buffer.from("1") : Buffer.from("0");

    // Update status in absensi
    await prisma.absensi.updateMany({
      where: {
        id_pegawai: id_pegawai,
        tanggal_absen: tgl,
      },
      data: {
        status: statusBuffer,
      },
    });

    if (action === "terima") {
      const abs = await prisma.absensi.findFirst({
        where: { id_pegawai: id_pegawai, tanggal_absen: tgl },
      });

      const keterangan = abs?.keterangan || "Izin Disetujui";
      const jamAbsen = abs?.jam_absen || null;

      const existingPresensi = await prisma.presensi.findFirst({
        where: { id_pegawai: id_pegawai, tanggal_masuk: tgl },
      });

      if (existingPresensi) {
        await prisma.presensi.updateMany({
          where: { id: existingPresensi.id },
          data: {
            tanggal_keluar: tgl,
            jam_keluar: jamAbsen,
            keterangan: keterangan,
          },
        });
      } else {
        await prisma.presensi.create({
          data: {
            id_pegawai: id_pegawai,
            tanggal_masuk: tgl,
            jam_masuk: jamAbsen,
            keterangan: keterangan,
          },
        });
      }
    }

    revalidatePath("/pegawai");
    revalidatePath("/pegawai/konfirmasi-izin");
    return {
      success: true,
      message: action === "terima" ? "Pengajuan izin berhasil disetujui." : "Pengajuan izin ditolak.",
    };
  } catch (error: any) {
    console.error("Error processApprovalIzin:", error);
    return { success: false, message: error?.message || "Gagal memproses izin" };
  }
}


import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

const INTERNAL_API_KEY =
  process.env.INTERNAL_API_KEY ||
  process.env.NEXTAUTH_SECRET ||
  "c4a7f098d65e23b18d22904a8b79e51c8e19f7a0c8b3d6e5f8a129034789abcd";

export async function POST(req: NextRequest) {
  try {
    const providedKey = req.headers.get("x-internal-api-key");
    if (!providedKey || providedKey !== INTERNAL_API_KEY) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const documentId = typeof body?.documentId === "string" ? body.documentId.trim() : "";
    const status = body?.status;

    if (!documentId || (status !== "COMPLETED" && status !== "REJECTED")) {
      return NextResponse.json(
        { error: "Payload tidak valid: documentId dan status COMPLETED|REJECTED wajib diisi." },
        { status: 400 }
      );
    }

    // 1. Sinkronisasi status pengajuan_lembur (SPKL) jika dokumen TTE berasal dari pengajuan lembur
    const lemburStatus = status === "COMPLETED" ? "disetujui" : "ditolak";
    const updatedPengajuan = await prisma.pengajuan_lembur.updateMany({
      where: { tte_document_id: documentId },
      data: { status: lemburStatus },
    });

    if (status === "REJECTED" && updatedPengajuan.count > 0) {
      const rejectedPengajuanList = await prisma.pengajuan_lembur.findMany({
        where: { tte_document_id: documentId },
        select: { id: true },
      });
      const pengajuanIds = rejectedPengajuanList.map((p) => p.id);
      if (pengajuanIds.length > 0) {
        await prisma.lembur.updateMany({
          where: { id_pengajuan: { in: pengajuanIds } },
          data: { id_pengajuan: null },
        });
      }
    }

    // 2. Sinkronisasi pengajuan Cuti / Izin di tabel absensi (dan presensi saat COMPLETED)
    const tteTag = `[TTE: ${documentId}]`;
    const matchingAbsensi = await prisma.absensi.findMany({
      where: { info: { contains: tteTag } },
    });

    if (matchingAbsensi.length > 0) {
      const statusBuffer = status === "COMPLETED" ? Buffer.from("1") : Buffer.from("0");
      await prisma.absensi.updateMany({
        where: { info: { contains: tteTag } },
        data: { status: statusBuffer },
      });

      if (status === "COMPLETED") {
        for (const abs of matchingAbsensi) {
          const keterangan = abs.keterangan || "Izin Disetujui";
          const jamAbsen = abs.jam_absen || null;

          const existingPresensi = await prisma.presensi.findFirst({
            where: {
              id_pegawai: abs.id_pegawai,
              tanggal_masuk: abs.tanggal_absen,
            },
          });

          if (existingPresensi) {
            await prisma.presensi.updateMany({
              where: { id: existingPresensi.id },
              data: {
                tanggal_keluar: abs.tanggal_absen,
                jam_keluar: jamAbsen,
                keterangan,
              },
            });
          } else {
            await prisma.presensi.create({
              data: {
                id_pegawai: abs.id_pegawai,
                tanggal_masuk: abs.tanggal_absen,
                jam_masuk: jamAbsen,
                keterangan,
              },
            });
          }
        }
      }
    }

    revalidatePath("/pegawai");
    revalidatePath("/pegawai/pengajuan");
    revalidatePath("/pegawai/konfirmasi-izin");
    revalidatePath("/pegawai/penugasan");
    revalidatePath("/admin/izin");
    revalidatePath("/admin/laporan-tugas");

    return NextResponse.json({
      success: true,
      documentId,
      status,
      updatedPengajuanLembur: updatedPengajuan.count,
      updatedAbsensi: matchingAbsensi.length,
    });
  } catch (error: any) {
    console.error("[TTE Webhook] Error:", error);
    return NextResponse.json(
      { error: error?.message || "Gagal memproses webhook TTE." },
      { status: 500 }
    );
  }
}


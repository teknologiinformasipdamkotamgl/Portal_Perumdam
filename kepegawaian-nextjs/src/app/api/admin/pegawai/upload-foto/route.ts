import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { requireAdmin } from "@/lib/auth-guard";

function detectImageExtension(buffer: Buffer): ".jpg" | ".png" | ".webp" | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return ".jpg";
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return ".png";
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return ".webp";
  }
  return null;
}

export async function POST(req: NextRequest) {
  try {
    try {
      await requireAdmin();
    } catch (authError: any) {
      return NextResponse.json(
        { success: false, message: authError?.message || "Akses ditolak" },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const nik = (formData.get("nik") as string) || "foto";

    if (!file) {
      return NextResponse.json({ success: false, message: "Tidak ada file yang diunggah" }, { status: 400 });
    }

    // 5MB limit
    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ success: false, message: "Ukuran file maksimal 5MB" }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const detectedExt = detectImageExtension(buffer);
    if (!detectedExt) {
      return NextResponse.json(
        { success: false, message: "Format file tidak valid. Hanya file gambar JPG, PNG, atau WebP asli yang diizinkan." },
        { status: 400 }
      );
    }

    const cleanNik = nik.replace(/[^a-zA-Z0-9]/g, "") || "foto";
    const filename = `pegawai_${cleanNik}_${Date.now()}${detectedExt}`;

    // Target 1: kepegawaian public/foto_pegawai
    const uploadDir1 = path.join(process.cwd(), "public", "foto_pegawai");
    await mkdir(uploadDir1, { recursive: true });
    await writeFile(path.join(uploadDir1, filename), buffer);

    // Target 2: sync to presensi public/foto_pegawai if exists
    try {
      const presensiDir = path.join(process.cwd(), "..", "presensi-nextjs", "public", "foto_pegawai");
      await mkdir(presensiDir, { recursive: true });
      await writeFile(path.join(presensiDir, filename), buffer);
    } catch {
      // ignore if folder not reachable
    }

    return NextResponse.json({
      success: true,
      filename: filename,
      url: `/foto_pegawai/${filename}`,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error?.message || "Gagal mengunggah foto" }, { status: 500 });
  }
}

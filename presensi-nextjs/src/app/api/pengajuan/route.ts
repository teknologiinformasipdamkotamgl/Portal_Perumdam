import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { submitPengajuanCutiIzin, getRiwayatPengajuanPegawai } from "@/app/actions/pengajuan";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ error: "Anda belum login" }, { status: 401 });
    }

    const res = await getRiwayatPengajuanPegawai();
    return NextResponse.json(res);
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ error: "Anda belum login" }, { status: 401 });
    }

    const body = await req.json();

    // Map backwards compatible fields if coming from old form
    const kategori = body.kategori || (body.jenis_pengajuan === "cuti" ? "cuti" : "ijin");
    let jenis = body.jenis || body.jenis_pengajuan;
    if (jenis === "ijin") jenis = "Ijin Libur";
    if (jenis === "cuti") jenis = "Cuti Tahunan";
    if (jenis === "sakit") jenis = "Cuti Sakit";
    if (jenis === "dinas") jenis = "Dinas Luar";

    const payload = {
      kategori,
      jenis: jenis || "Ijin Libur",
      tipe_durasi: body.tipe_durasi || "satu_hari",
      tanggal_mulai: body.tanggal_mulai || body.tanggal_pengajuan,
      tanggal_selesai: body.tanggal_selesai,
      jam: body.jam || body.jam_pengajuan || "08:00",
      keterangan: body.keterangan,
      kontak_darurat: body.kontak_darurat,
    };

    const result = await submitPengajuanCutiIzin(payload as any);

    if (!result.success) {
      return NextResponse.json({ error: result.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: result.message });
  } catch (error: any) {
    console.error("API Pengajuan Error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan pada server" }, { status: 500 });
  }
}

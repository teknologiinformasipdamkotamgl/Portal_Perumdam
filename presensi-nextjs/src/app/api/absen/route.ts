import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { prisma } from "@/lib/prisma";
import { calculateDistance } from "@/lib/haversine";
import fs from "fs";
import path from "path";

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

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user || !session.user.id_pegawai) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { type, latitude, longitude, image_base64, isLembur, shift } = await request.json();

    if (type !== "masuk" && type !== "pulang") {
      return NextResponse.json({ error: "Tipe presensi tidak valid" }, { status: 400 });
    }

    if (typeof latitude !== "number" || typeof longitude !== "number" || typeof image_base64 !== "string" || !image_base64) {
      return NextResponse.json({ error: "Data tidak lengkap" }, { status: 400 });
    }

    // 1. Get Location Rules
    const namaLokasi = session.user.lokasi_presensi;
    if (!namaLokasi) {
      return NextResponse.json({ error: "Lokasi presensi pegawai belum diset" }, { status: 400 });
    }

    const lokasi = await prisma.lokasi_presensi.findFirst({
      where: { nama_lokasi: namaLokasi }
    });

    if (!lokasi || !lokasi.latitude || !lokasi.longitude || !lokasi.radius) {
      return NextResponse.json({ error: "Pengaturan lokasi tidak valid di database" }, { status: 400 });
    }

    // 2. Validate Distance
    const distance = calculateDistance(
      latitude, 
      longitude, 
      parseFloat(lokasi.latitude), 
      parseFloat(lokasi.longitude)
    );

    if (distance > lokasi.radius) {
      return NextResponse.json({ error: `Anda berada di luar radius kantor (${Math.round(distance)}m > ${lokasi.radius}m)` }, { status: 400 });
    }

    // 3. Process Image (validasi ukuran maks 5MB & magic bytes)
    const base64Data = image_base64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");
    const imageBuffer = Buffer.from(base64Data, "base64");
    if (imageBuffer.length === 0 || imageBuffer.length > 5 * 1024 * 1024) {
      return NextResponse.json({ error: "Ukuran foto presensi tidak valid (maksimal 5MB)" }, { status: 400 });
    }

    const detectedExt = detectImageExtension(imageBuffer);
    if (!detectedExt) {
      return NextResponse.json({ error: "Format foto tidak valid. Harap unggah gambar JPG, PNG, atau WebP." }, { status: 400 });
    }

    const dateObj = new Date();
    const dateStr = dateObj.toISOString().split('T')[0];
    const timeStr = dateObj.toTimeString().split(' ')[0].replace(/:/g, '_');
    const id_pegawai = session.user.id_pegawai;
    
    const fileName = `${type}_${id_pegawai}_${dateStr}_${timeStr}${detectedExt}`;
    const publicDir = path.join(process.cwd(), 'public', 'foto');
    
    // Create directory if not exists
    if (!fs.existsSync(publicDir)) {
      fs.mkdirSync(publicDir, { recursive: true });
    }
    
    const filePath = path.join(publicDir, fileName);
    fs.writeFileSync(filePath, imageBuffer);
    
    const relativeFilePath = `foto/${fileName}`;

    // 4. Save to Database
    const todayStr = dateObj.toISOString();
    
    // Check duplication for 'masuk'
    if (type === 'masuk') {
      // Find if already checked in today
      const existing = await prisma.presensi.findFirst({
        where: {
          id_pegawai: id_pegawai,
          is_lembur: isLembur === true,
          tanggal_masuk: {
            gte: new Date(new Date().setHours(0,0,0,0)),
            lt: new Date(new Date().setHours(23,59,59,999))
          }
        }
      });

      if (existing) {
        return NextResponse.json({ error: "Anda sudah melakukan absen masuk hari ini" }, { status: 400 });
      }

      // Create a Date object offset by local timezone to trick Prisma into saving the local time in the TIME column
      const localTimeDate = new Date();
      localTimeDate.setMinutes(localTimeDate.getMinutes() - localTimeDate.getTimezoneOffset());
      
      const todayMidnight = new Date();
      todayMidnight.setUTCHours(0, 0, 0, 0);

      // Ambil jam masuk kantor & jam pulang kantor
      let jamMasukKantor = null;
      let jamPulangKantor = null;

      if (shift) {
        const shiftData = await prisma.shift.findFirst({ where: { id: 1 } });
        if (shiftData) {
          const shiftKey = shift.toLowerCase();
          jamMasukKantor = (shiftData as any)[`masuk_${shiftKey}`] || null;
          jamPulangKantor = (shiftData as any)[`pulang_${shiftKey}`] || null;
        }
      } else {
        const day = dateObj.getDay();
        switch (day) {
          case 1: jamMasukKantor = lokasi.jam_masuk_senin; jamPulangKantor = lokasi.jam_pulang_senin; break;
          case 2: jamMasukKantor = lokasi.jam_masuk_selasa; jamPulangKantor = lokasi.jam_pulang_selasa; break;
          case 3: jamMasukKantor = lokasi.jam_masuk_rabu; jamPulangKantor = lokasi.jam_pulang_rabu; break;
          case 4: jamMasukKantor = lokasi.jam_masuk_kamis; jamPulangKantor = lokasi.jam_pulang_kamis; break;
          case 5: jamMasukKantor = lokasi.jam_masuk_jumat; jamPulangKantor = lokasi.jam_pulang_jumat; break;
          case 6: jamMasukKantor = lokasi.jam_masuk_sabtu; jamPulangKantor = lokasi.jam_pulang_sabtu; break;
          case 0: jamMasukKantor = lokasi.jam_masuk_minggu; jamPulangKantor = lokasi.jam_pulang_minggu; break;
        }
        if (!jamMasukKantor) jamMasukKantor = lokasi.jam_masuk;
        if (!jamPulangKantor) jamPulangKantor = lokasi.jam_pulang;
      }

      await prisma.presensi.create({
        data: {
          id_pegawai: id_pegawai,
          tanggal_masuk: todayMidnight,
          jam_masuk: localTimeDate,
          foto_masuk: relativeFilePath,
          is_lembur: isLembur === true,
          shift: shift || null,
          jam_masuk_kantor: jamMasukKantor,
          jam_pulang_kantor: jamPulangKantor
        }
      });
    } else if (type === 'keluar') {
      const existing = await prisma.presensi.findFirst({
        where: {
          id_pegawai: id_pegawai,
          is_lembur: isLembur === true,
          tanggal_masuk: {
            gte: new Date(new Date().setHours(0,0,0,0)),
            lt: new Date(new Date().setHours(23,59,59,999))
          }
        },
        orderBy: { id: 'desc' }
      });

      if (!existing) {
        return NextResponse.json({ error: "Anda belum absen masuk hari ini" }, { status: 400 });
      }

      const localTimeDate = new Date();
      localTimeDate.setMinutes(localTimeDate.getMinutes() - localTimeDate.getTimezoneOffset());

      await prisma.presensi.updateMany({
        where: { id: existing.id },
        data: {
          tanggal_keluar: new Date(),
          jam_keluar: localTimeDate,
          foto_keluar: relativeFilePath
        }
      });
    }

    return NextResponse.json({ success: true, message: `Absen ${type} berhasil!`, distance: Math.round(distance) });

  } catch (error: any) {
    console.error("Absen API Error:", error);
    return NextResponse.json({ error: "Terjadi kesalahan sistem: " + error.message }, { status: 500 });
  }
}

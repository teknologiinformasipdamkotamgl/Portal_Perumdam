"use server";

import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { prisma, prismaKep } from "@/lib/prisma";
import { calculateDistance } from "@/lib/haversine";
import { revalidatePath } from "next/cache";
import fs from "fs";
import path from "path";

export async function getEventConfigAndStatus() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user?.id_pegawai) {
      return { success: false, message: "Unauthorized" };
    }

    const id_pegawai = session.user.id_pegawai;
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    // Fetch Event location configuration
    const eventLokasi = await prisma.lokasi_presensi.findFirst({
      where: {
        OR: [
          { nama_lokasi: "Event" },
          { nama_lokasi: "event" },
          { tipe_lokasi: "Event" }
        ]
      }
    });

    // Check if employee has checked in to event today
    const existing = await (prisma as any).event.findFirst({
      where: {
        id_pegawai: id_pegawai,
        tanggal: {
          gte: today,
          lt: new Date(today.getTime() + 24 * 60 * 60 * 1000)
        }
      }
    });

    return {
      success: true,
      hasAttended: !!existing,
      attendedAt: existing ? existing.jam?.toISOString() : null,
      eventLokasi: eventLokasi ? {
        id: eventLokasi.id,
        nama_lokasi: eventLokasi.nama_lokasi || "Lokasi Event",
        alamat_lokasi: eventLokasi.alamat_lokasi || "Kegiatan Upacara / Event Resmi",
        latitude: parseFloat(eventLokasi.latitude || "0"),
        longitude: parseFloat(eventLokasi.longitude || "0"),
        radius: eventLokasi.radius || 100,
      } : null,
    };
  } catch (error: any) {
    console.error("Error getEventConfigAndStatus:", error);
    return { success: false, message: error?.message || "Gagal memuat status event" };
  }
}

export async function submitPresensiEvent(data: {
  latitude: number;
  longitude: number;
  image_base64: string;
}) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user?.id_pegawai) {
      return { success: false, message: "Unauthorized" };
    }

    const id_pegawai = session.user.id_pegawai;
    const { latitude, longitude, image_base64 } = data;

    // Validate Event location
    const eventLokasi = await prisma.lokasi_presensi.findFirst({
      where: {
        OR: [
          { nama_lokasi: "Event" },
          { nama_lokasi: "event" },
          { tipe_lokasi: "Event" }
        ]
      }
    });

    if (eventLokasi?.latitude && eventLokasi?.longitude && eventLokasi?.radius) {
      const distance = calculateDistance(
        latitude,
        longitude,
        parseFloat(eventLokasi.latitude),
        parseFloat(eventLokasi.longitude)
      );

      if (distance > eventLokasi.radius) {
        return {
          success: false,
          message: `Anda berada di luar radius lokasi event (${Math.round(distance)}m > ${eventLokasi.radius}m).`,
        };
      }
    }

    // Save photo
    const base64Data = image_base64.replace(/^data:image\/jpeg;base64,/, "");
    const now = new Date();
    const dateStr = now.toISOString().split("T")[0];
    const timeStr = now.toTimeString().split(" ")[0].replace(/:/g, "_");
    const filename = `event_${id_pegawai}_${dateStr}_${timeStr}.png`;

    const publicDir = path.join(process.cwd(), "public", "foto");
    if (!fs.existsSync(publicDir)) {
      fs.mkdirSync(publicDir, { recursive: true });
    }
    fs.writeFileSync(path.join(publicDir, filename), base64Data, "base64");

    const todayMidnight = new Date();
    todayMidnight.setUTCHours(0, 0, 0, 0);

    const localTimeDate = new Date();
    localTimeDate.setMinutes(localTimeDate.getMinutes() - localTimeDate.getTimezoneOffset());

    // Insert into event table
    await (prisma as any).event.create({
      data: {
        id_pegawai: id_pegawai,
        tanggal: todayMidnight,
        jam: localTimeDate,
        foto: filename,
      }
    });

    revalidatePath("/pegawai");
    revalidatePath("/pegawai/event");
    revalidatePath("/admin/presensi/event");
    return { success: true, message: "Daftar hadir event berhasil dikirim!" };
  } catch (error: any) {
    console.error("Error submitPresensiEvent:", error);
    return { success: false, message: error?.message || "Gagal mencatat presensi event" };
  }
}

export interface EventRecapRow {
  id: number;
  id_pegawai: number;
  nik: string;
  nama: string;
  bagian: string;
  jabatan: string;
  tanggal: string;
  jam: string;
  foto: string | null;
}

export async function getAdminEventRecap(dateStr?: string): Promise<{
  success: boolean;
  date: string;
  data: EventRecapRow[];
  message?: string;
}> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || String(session.user.role || "").toLowerCase() !== "admin") {
      return { success: false, date: dateStr || "", data: [], message: "Akses admin diperlukan." };
    }

    const now = new Date();
    const fallbackDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const targetDateStr = dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : fallbackDate;

    const [y, m, d] = targetDateStr.split("-").map(Number);
    const startUtc = new Date(Date.UTC(y, m - 1, d, 0, 0, 0));
    const endUtc = new Date(Date.UTC(y, m - 1, d + 1, 0, 0, 0));

    const eventRows = await prisma.event.findMany({
      where: {
        tanggal: {
          gte: startUtc,
          lt: endUtc,
        },
      },
      orderBy: { jam: "asc" },
    });

    if (eventRows.length === 0) {
      return { success: true, date: targetDateStr, data: [] };
    }

    const pegIds = Array.from(new Set(eventRows.map((r) => r.id_pegawai)));
    const pegList = await prismaKep.pegawai.findMany({
      where: { id: { in: pegIds } },
      select: { id: true, nik: true, nama: true, bagian: true, jabatan: true },
    });
    const pegMap = new Map(pegList.map((p) => [p.id, p]));

    const data: EventRecapRow[] = eventRows.map((r) => {
      const peg = pegMap.get(r.id_pegawai);
      let jamStr = "-";
      if (r.jam) {
        const dt = new Date(r.jam);
        jamStr = `${String(dt.getUTCHours()).padStart(2, "0")}:${String(dt.getUTCMinutes()).padStart(2, "0")}:${String(dt.getUTCSeconds()).padStart(2, "0")}`;
      }
      return {
        id: r.id,
        id_pegawai: r.id_pegawai,
        nik: peg?.nik || "-",
        nama: peg?.nama || `Pegawai #${r.id_pegawai}`,
        bagian: peg?.bagian || "-",
        jabatan: peg?.jabatan || "-",
        tanggal: targetDateStr,
        jam: jamStr,
        foto: r.foto || null,
      };
    });

    return { success: true, date: targetDateStr, data };
  } catch (error: any) {
    console.error("Error getAdminEventRecap:", error);
    return { success: false, date: dateStr || "", data: [], message: error?.message || "Gagal memuat rekap event." };
  }
}


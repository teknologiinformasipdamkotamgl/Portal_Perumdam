"use server";

import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { prisma, prismaKep } from "@/lib/prisma";

export interface TeamMemberRecap {
  id: number;
  nik: string;
  nama: string;
  bagian: string;
  jabatan: string;
  foto: string | null;
  status_kehadiran: "Hadir" | "Izin / Cuti" | "Belum Presensi";
  jam_masuk: string | null;
  jam_keluar: string | null;
  shift: string | null;
  keterangan: string | null;
}

function formatTimeOnly(val: Date | null | undefined): string | null {
  if (!val) return null;
  const d = new Date(val);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

export async function getTeamAttendanceRecap(dateStr?: string): Promise<{
  success: boolean;
  isLeader: boolean;
  unitLabel: string;
  date: string;
  summary: { total: number; hadir: number; izinCuti: number; belumPresensi: number };
  data: TeamMemberRecap[];
  message?: string;
}> {
  const emptySummary = { total: 0, hadir: 0, izinCuti: 0, belumPresensi: 0 };

  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user?.id_pegawai) {
      return { success: false, isLeader: false, unitLabel: "-", date: dateStr || "", summary: emptySummary, data: [] };
    }

    const currentPegawai = await prismaKep.pegawai.findUnique({
      where: { id: Number(session.user.id_pegawai) },
    });

    if (!currentPegawai) {
      return { success: false, isLeader: false, unitLabel: "-", date: dateStr || "", summary: emptySummary, data: [] };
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
      return { success: true, isLeader: false, unitLabel: "-", date: dateStr || "", summary: emptySummary, data: [] };
    }

    let subordinateWhere: any = { is_deleted: false };
    let unitLabel = currentPegawai.bagian || "Unit Kerja";

    if (jabatanName.includes("asisten manajer")) {
      subordinateWhere = {
        is_deleted: false,
        bagian: currentPegawai.bagian,
        NOT: { id: currentPegawai.id },
      };
    } else if (jabatanName.includes("manajer") && !jabatanName.includes("asisten")) {
      const divisionPrefix = currentPegawai.bagian?.split(".")[0];
      if (divisionPrefix) {
        subordinateWhere = {
          is_deleted: false,
          OR: [
            { bagian: divisionPrefix },
            { bagian: { startsWith: `${divisionPrefix}.` } },
          ],
          NOT: { id: currentPegawai.id },
        };
        unitLabel = `Divisi ${currentPegawai.bagian}`;
      }
    } else if (session.user.role === "admin" || jabatanName.includes("direktur")) {
      subordinateWhere = {
        is_deleted: false,
        NOT: { id: currentPegawai.id },
      };
      unitLabel = "Seluruh Pegawai";
    }

    const now = new Date();
    const fallbackDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const targetDateStr = dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : fallbackDate;

    const [y, m, d] = targetDateStr.split("-").map(Number);
    const startUtc = new Date(Date.UTC(y, m - 1, d, 0, 0, 0));
    const endUtc = new Date(Date.UTC(y, m - 1, d + 1, 0, 0, 0));

    const subordinates = await prismaKep.pegawai.findMany({
      where: subordinateWhere,
      select: { id: true, nik: true, nama: true, bagian: true, jabatan: true, foto: true },
      orderBy: [{ bagian: "asc" }, { nama: "asc" }],
    });

    if (subordinates.length === 0) {
      return { success: true, isLeader: true, unitLabel, date: targetDateStr, summary: emptySummary, data: [] };
    }

    const subIds = subordinates.map((s) => s.id);

    const [presensiRows, absensiRows] = await Promise.all([
      prisma.presensi.findMany({
        where: {
          id_pegawai: { in: subIds },
          tanggal_masuk: { gte: startUtc, lt: endUtc },
        },
      }),
      prisma.absensi.findMany({
        where: {
          id_pegawai: { in: subIds },
          tanggal_absen: { gte: startUtc, lt: endUtc },
        },
      }),
    ]);

    const presensiMap = new Map(presensiRows.map((p) => [p.id_pegawai, p]));
    const absensiMap = new Map(absensiRows.map((a) => [a.id_pegawai, a]));

    let hadir = 0;
    let izinCuti = 0;
    let belumPresensi = 0;

    const data: TeamMemberRecap[] = subordinates.map((s) => {
      const p = presensiMap.get(s.id);
      const a = absensiMap.get(s.id);

      const ketLower = String(p?.keterangan || "").toLowerCase();
      const isLeaveFromPresensi =
        ketLower.includes("cuti") || ketLower.includes("izin") || ketLower.includes("ijin") || ketLower.includes("sakit");

      let statusKehadiran: "Hadir" | "Izin / Cuti" | "Belum Presensi" = "Belum Presensi";
      let keterangan: string | null = p?.keterangan || null;

      if (p && !isLeaveFromPresensi && p.jam_masuk) {
        statusKehadiran = "Hadir";
        hadir++;
      } else if (isLeaveFromPresensi || a) {
        statusKehadiran = "Izin / Cuti";
        keterangan = p?.keterangan || a?.keterangan || "Izin / Cuti";
        izinCuti++;
      } else {
        belumPresensi++;
      }

      return {
        id: s.id,
        nik: s.nik || "-",
        nama: s.nama || "Pegawai",
        bagian: s.bagian || "-",
        jabatan: s.jabatan || "-",
        foto: s.foto || null,
        status_kehadiran: statusKehadiran,
        jam_masuk: formatTimeOnly(p?.jam_masuk),
        jam_keluar: formatTimeOnly(p?.jam_keluar),
        shift: p?.shift || null,
        keterangan,
      };
    });

    return {
      success: true,
      isLeader: true,
      unitLabel,
      date: targetDateStr,
      summary: {
        total: subordinates.length,
        hadir,
        izinCuti,
        belumPresensi,
      },
      data,
    };
  } catch (error: any) {
    console.error("Error getTeamAttendanceRecap:", error);
    return {
      success: false,
      isLeader: false,
      unitLabel: "-",
      date: dateStr || "",
      summary: emptySummary,
      data: [],
      message: error?.message || "Gagal memuat rekap tim.",
    };
  }
}

export async function getPendingTteCountForUser(): Promise<{
  count: number;
  documents: Array<{ id: string; title: string }>;
}> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return { count: 0, documents: [] };
    }

    let nik = session.user.nik ? String(session.user.nik) : "";
    let name = session.user.name ? String(session.user.name) : "";

    if (!nik && session.user.id_pegawai) {
      const peg = await prismaKep.pegawai.findUnique({
        where: { id: Number(session.user.id_pegawai) },
        select: { nik: true, nama: true },
      });
      if (peg) {
        nik = peg.nik || "";
        name = peg.nama || name;
      }
    }

    const internalApiKey =
      process.env.INTERNAL_API_KEY ||
      process.env.NEXTAUTH_SECRET ||
      "c4a7f098d65e23b18d22904a8b79e51c8e19f7a0c8b3d6e5f8a129034789abcd";

    const params = new URLSearchParams();
    if (nik) params.set("nik", nik);
    if (name) params.set("name", name);

    const tteBaseUrl = process.env.TETE_API_URL || process.env.NEXT_PUBLIC_TETE_URL || "http://localhost:3003";
    const res = await fetch(`${tteBaseUrl}/api/documents/pending-count?${params.toString()}`, {
      headers: {
        "x-internal-api-key": internalApiKey,
      },
      cache: "no-store",
    });

    if (!res.ok) {
      return { count: 0, documents: [] };
    }

    const data = await res.json();
    return {
      count: Number(data?.count || 0),
      documents: Array.isArray(data?.documents) ? data.documents : [],
    };
  } catch {
    return { count: 0, documents: [] };
  }
}

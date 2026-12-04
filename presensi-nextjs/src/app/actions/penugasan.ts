"use server";

import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { prisma, prismaKep } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { assertCanManageTargets } from "@/lib/auth-guard";

// Helper to determine leader info and subordinates
export async function getLeaderAndSubordinates() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user?.id_pegawai) {
      return { success: false, isLeader: false, subordinates: [], leader: null };
    }

    const currentPegawai = await prismaKep.pegawai.findUnique({
      where: { id: session.user.id_pegawai },
    });

    if (!currentPegawai) {
      return { success: false, isLeader: false, subordinates: [], leader: null };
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
      return { success: true, isLeader: false, subordinates: [], leader: currentPegawai };
    }

    // Determine target subordinates
    let subordinateWhere: any = { is_deleted: false };

    if (jabatanName.includes("asisten manajer")) {
      subordinateWhere = {
        is_deleted: false,
        bagian: currentPegawai.bagian,
        NOT: { id: currentPegawai.id }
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
          NOT: { id: currentPegawai.id }
        };
      }
    } else if (session.user.role === "admin" || jabatanName.includes("direktur")) {
      subordinateWhere = {
        is_deleted: false,
        NOT: { id: currentPegawai.id }
      };
    }

    const subordinates = await prismaKep.pegawai.findMany({
      where: subordinateWhere,
      select: {
        id: true,
        nama: true,
        nik: true,
        bagian: true,
        jabatan: true,
        foto: true
      },
      orderBy: { nama: "asc" }
    });

    return {
      success: true,
      isLeader: true,
      leader: {
        id: currentPegawai.id,
        nama: currentPegawai.nama,
        jabatan: currentPegawai.jabatan,
        bagian: currentPegawai.bagian
      },
      subordinates
    };
  } catch (error: any) {
    console.error("Error getLeaderAndSubordinates:", error);
    return { success: false, isLeader: false, subordinates: [], leader: null };
  }
}

// 1. Create Penugasan Lembur (Multi-Select)
export async function createPenugasanLembur(payload: {
  id_pegawai_list: number[];
  tanggal: string; // YYYY-MM-DD
  jam_mulai: string; // HH:mm
  jam_selesai: string; // HH:mm
  keterangan: string;
}) {
  try {
    const { id_pegawai_list, tanggal, jam_mulai, jam_selesai, keterangan } = payload;

    if (!id_pegawai_list || id_pegawai_list.length === 0) {
      return { success: false, message: "Pilih minimal 1 orang pegawai untuk ditugaskan." };
    }

    const { session } = await assertCanManageTargets(id_pegawai_list);
    if (!session.user?.id_pegawai) {
      return { success: false, message: "Akses ditolak. Sesi tidak terhubung ke data pegawai." };
    }

    const id_pemberi_tugas = Number(session.user.id_pegawai);

    if (!tanggal || !jam_mulai || !jam_selesai || !keterangan.trim()) {
      return { success: false, message: "Lengkapi semua data penugasan lembur." };
    }

    const tgl = new Date(tanggal);

    const createdRecords = [];
    for (const idPeg of id_pegawai_list) {
      const rec = await prisma.lembur.create({
        data: {
          id_pegawai: idPeg,
          id_pemberi_tugas: id_pemberi_tugas,
          tanggal: tgl,
          jam_mulai: jam_mulai.trim(),
          jam_selesai: jam_selesai.trim(),
          keterangan: keterangan.trim(),
          status: "ditugaskan",
        }
      });
      createdRecords.push(rec);
    }

    revalidatePath("/pegawai");
    revalidatePath("/pegawai/penugasan");

    return {
      success: true,
      message: `Berhasil memberikan tugas lembur kepada ${createdRecords.length} pegawai.`
    };
  } catch (error: any) {
    console.error("Error createPenugasanLembur:", error);
    return { success: false, message: error.message || "Gagal membuat penugasan lembur." };
  }
}

// 2. Create Izin Keluar Kantor / Dinas Luar (Multi-Select)
export async function createPenugasanDinasLuar(payload: {
  id_pegawai_list: number[];
  tanggal: string; // YYYY-MM-DD
  jam_keluar: string; // HH:mm
  jam_masuk: string; // HH:mm (jam kembali)
  keterangan?: string; // default "dinas"
  keperluan: string; // rincian acara / lokasi dinas
}) {
  try {
    const { id_pegawai_list, tanggal, jam_keluar, jam_masuk, keperluan } = payload;
    const keterangan = payload.keterangan || "dinas";

    if (!id_pegawai_list || id_pegawai_list.length === 0) {
      return { success: false, message: "Pilih minimal 1 orang pegawai untuk izin dinas luar." };
    }

    const { session } = await assertCanManageTargets(id_pegawai_list);
    if (!session.user?.id_pegawai) {
      return { success: false, message: "Akses ditolak. Sesi tidak terhubung ke data pegawai." };
    }

    const id_atasan = Number(session.user.id_pegawai);

    if (!tanggal || !jam_keluar || !jam_masuk || !keperluan.trim()) {
      return { success: false, message: "Lengkapi semua data izin dinas luar." };
    }

    const tgl = new Date(tanggal);

    const createdRecords = [];
    for (const idPeg of id_pegawai_list) {
      const rec = await prisma.ijin.create({
        data: {
          id_pegawai: idPeg,
          id_atasan: id_atasan,
          tanggal: tgl,
          jam_keluar: jam_keluar.trim(),
          jam_masuk: jam_masuk.trim(),
          keterangan: keterangan.trim(),
          keperluan: keperluan.trim(),
          status: "disetujui",
        }
      });
      createdRecords.push(rec);
    }

    revalidatePath("/pegawai");
    revalidatePath("/pegawai/penugasan");

    return {
      success: true,
      message: `Berhasil mencatat izin dinas luar untuk ${createdRecords.length} pegawai.`
    };
  } catch (error: any) {
    console.error("Error createPenugasanDinasLuar:", error);
    return { success: false, message: error.message || "Gagal membuat izin dinas luar." };
  }
}

// 3. Get Riwayat Penugasan yang Dibuat oleh Atasan Ini
export async function getRiwayatPenugasanAtasan() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user?.id_pegawai) {
      return { success: false, lemburList: [], dinasList: [] };
    }

    const id_atasan = session.user.id_pegawai;

    // Get 30 recent Lembur assignments
    const rawLembur = await prisma.lembur.findMany({
      where: { id_pemberi_tugas: id_atasan },
      orderBy: { created_at: "desc" },
      take: 30,
    });

    // Get 30 recent Dinas assignments
    const rawDinas = await prisma.ijin.findMany({
      where: { id_atasan: id_atasan },
      orderBy: { created_at: "desc" },
      take: 30,
    });

    // Fetch Pegawai Info
    const allPegawaiIds = Array.from(
      new Set([
        ...rawLembur.map((l) => l.id_pegawai),
        ...rawDinas.map((d) => d.id_pegawai)
      ])
    );

    const pegawais = await prismaKep.pegawai.findMany({
      where: { id: { in: allPegawaiIds } },
      select: { id: true, nama: true, nik: true, bagian: true, jabatan: true }
    });

    const pegMap = new Map(pegawais.map((p) => [p.id, p]));

    const lemburList = rawLembur.map((l) => {
      const p = pegMap.get(l.id_pegawai);
      return {
        ...l,
        tanggal: l.tanggal.toISOString().split("T")[0],
        nama_pegawai: p?.nama || "Pegawai",
        nik: p?.nik || "-",
        bagian: p?.bagian || "-",
        jabatan: p?.jabatan || "-"
      };
    });

    const dinasList = rawDinas.map((d) => {
      const p = pegMap.get(d.id_pegawai);
      return {
        ...d,
        tanggal: d.tanggal.toISOString().split("T")[0],
        nama_pegawai: p?.nama || "Pegawai",
        nik: p?.nik || "-",
        bagian: p?.bagian || "-",
        jabatan: p?.jabatan || "-"
      };
    });

    return { success: true, lemburList, dinasList };
  } catch (error: any) {
    console.error("Error getRiwayatPenugasanAtasan:", error);
    return { success: false, lemburList: [], dinasList: [] };
  }
}

// 4. Get Active Assignment for the logged in Employee (for Dashboard Alerts)
export async function getActiveAssignmentForEmployee() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user?.id_pegawai) {
      return { lemburHariIni: null, dinasHariIni: null };
    }

    const id_pegawai = session.user.id_pegawai;
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const [lembur, dinas] = await Promise.all([
      prisma.lembur.findFirst({
        where: {
          id_pegawai: id_pegawai,
          tanggal: today,
        },
        orderBy: { id: "desc" }
      }),
      prisma.ijin.findFirst({
        where: {
          id_pegawai: id_pegawai,
          tanggal: today,
        },
        orderBy: { id: "desc" }
      })
    ]);

    return {
      lemburHariIni: lembur ? {
        ...lembur,
        tanggal: lembur.tanggal.toISOString().split("T")[0]
      } : null,
      dinasHariIni: dinas ? {
        ...dinas,
        tanggal: dinas.tanggal.toISOString().split("T")[0]
      } : null,
    };
  } catch (error) {
    console.error("Error getActiveAssignmentForEmployee:", error);
    return { lemburHariIni: null, dinasHariIni: null };
  }
}


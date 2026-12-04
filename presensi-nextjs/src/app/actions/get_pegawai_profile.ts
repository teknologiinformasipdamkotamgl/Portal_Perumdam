"use server";

import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { prisma, prismaKep } from "@/lib/prisma";
import fs from "fs";
import path from "path";

function findPhotoFile(foto: string | null | undefined, nama: string | null | undefined): string | null {
  try {
    const photoDir = path.join(process.cwd(), "public", "foto_pegawai");
    if (!fs.existsSync(photoDir)) return foto || null;

    if (foto && fs.existsSync(path.join(photoDir, foto))) {
      return foto;
    }

    if (nama) {
      const cleanName = nama.trim();
      const files = fs.readdirSync(photoDir);
      
      // 1. Direct name match
      const baseName = cleanName.split(",")[0].trim().toLowerCase();
      const exactMatch = files.find(f => {
        const withoutExt = f.replace(/\.[^/.]+$/, "").trim().toLowerCase();
        return withoutExt === cleanName.toLowerCase() || withoutExt === baseName;
      });
      if (exactMatch) return exactMatch;

      // 2. Partial match
      const partialMatch = files.find(f => {
        const withoutExt = f.replace(/\.[^/.]+$/, "").trim().toLowerCase();
        return (baseName.length > 3 && withoutExt.includes(baseName)) || (withoutExt.length > 3 && baseName.includes(withoutExt));
      });
      if (partialMatch) return partialMatch;
    }

    return foto || null;
  } catch (err) {
    return foto || null;
  }
}

export async function getCurrentPegawaiProfile() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return null;
    }

    let idPegawai = session.user.id_pegawai;

    // If session doesn't have id_pegawai, find from presensi.users
    if (!idPegawai) {
      const u = await prisma.users.findFirst({
        where: {
          OR: [
            { username: session.user.name || "" },
            { id: parseInt(session.user.id || "0") || 0 }
          ]
        },
        select: { id_pegawai: true }
      });
      if (u?.id_pegawai) {
        idPegawai = u.id_pegawai;
      }
    }

    if (!idPegawai) {
      return null;
    }

    if (idPegawai) {
      const peg = await prismaKep.pegawai.findUnique({
        where: { id: idPegawai },
        select: {
          id: true,
          nik: true,
          nama: true,
          jabatan: true,
          bagian: true,
          lokasi_presensi: true,
          foto: true,
        }
      });
      
      if (peg) {
        const resolvedPhoto = findPhotoFile(peg.foto, peg.nama);
        console.log("PHOTO_DEBUG:", {
          pegId: peg.id,
          pegNama: peg.nama,
          dbFoto: peg.foto,
          resolvedPhoto
        });
        return {
          ...peg,
          foto: resolvedPhoto,
        };
      }
    }

    return null;
  } catch (error) {
    console.error("Error getCurrentPegawaiProfile:", error);
    return null;
  }
}

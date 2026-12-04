import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { redirect } from "next/navigation";
import { getCurrentPegawaiProfile } from "@/app/actions/get_pegawai_profile";
import QrCodeClientView from "./QrCodeClientView";
import { PORTAL_URL } from "@/lib/urls";

export const dynamic = "force-dynamic";

export default async function PegawaiQrPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect(`${PORTAL_URL}/login`);
  }

  const pegawaiData = await getCurrentPegawaiProfile();

  const pegawai = {
    nik: pegawaiData?.nik || session.user.nik || "-",
    nama: pegawaiData?.nama || session.user.name || "Pegawai",
    jabatan: pegawaiData?.jabatan || session.user.jabatan || "Pegawai",
    bagian: pegawaiData?.bagian || "-",
    foto: pegawaiData?.foto || session.user.foto || null,
  };

  return <QrCodeClientView pegawai={pegawai} />;
}


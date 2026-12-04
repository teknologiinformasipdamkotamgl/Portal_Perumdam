"use client";

import { useState, useEffect } from "react";
import { ArrowLeft, Download, User, Sparkles, ShieldCheck, Share2, Check } from "lucide-react";
import Link from "next/link";
import QRCode from "qrcode";
import { withBasePath } from "@/lib/urls";

interface Props {
  pegawai: {
    nik: string;
    nama: string;
    jabatan: string;
    bagian: string;
    foto: string | null;
  };
}

export default function QrCodeClientView({ pegawai }: Props) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);

  const nik = pegawai.nik || "0000000";
  const nama = pegawai.nama || "Pegawai Perumdam";
  const jabatan = pegawai.jabatan || "Staf";
  const bagian = pegawai.bagian || "Perumdam";

  const qrPayload = JSON.stringify({
    instansi: "PERUMDAM_KOTA_MAGELANG",
    nik: nik,
    nama: nama,
    jabatan: jabatan,
    bagian: bagian,
    v: 1,
  });

  useEffect(() => {
    QRCode.toDataURL(qrPayload, {
      width: 320,
      margin: 1.5,
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
      errorCorrectionLevel: "H",
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error("Error generating QR:", err));
  }, [qrPayload]);

  const downloadQr = () => {
    if (!qrDataUrl) return;
    const a = document.createElement("a");
    a.href = qrDataUrl;
    a.download = `QR_${nik}_${nama.replace(/\s+/g, "_")}.png`;
    a.click();
  };

  const copyPayload = () => {
    navigator.clipboard.writeText(qrPayload);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const photoSrc = pegawai.foto
    ? withBasePath(pegawai.foto.startsWith("/") ? pegawai.foto : `/foto_pegawai/${encodeURI(pegawai.foto)}`)
    : null;

  return (
    <div className="space-y-5 pb-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link
          href="/pegawai"
          className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors shadow-xs"
        >
          <ArrowLeft size={20} className="stroke-[2.5]" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-white">QR Code Pegawai</h1>
          <p className="text-xs text-slate-400 font-medium">Identitas digital dan verifikasi presensi</p>
        </div>
      </div>

      {/* Digital ID Card */}
      <div className="bg-gradient-to-b from-slate-900 via-slate-900 to-[#0b1120] border border-slate-800 rounded-3xl p-6 shadow-2xl text-center space-y-5 relative overflow-hidden">
        {/* Glow Accent */}
        <div className="absolute -top-16 -left-16 w-36 h-36 bg-cyan-500/10 rounded-full blur-2xl pointer-events-none"></div>
        <div className="absolute -bottom-16 -right-16 w-36 h-36 bg-blue-500/10 rounded-full blur-2xl pointer-events-none"></div>

        {/* Card Header Branding */}
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-950/80 border border-cyan-700/60 text-cyan-300 text-xs font-bold tracking-wide">
            <Sparkles size={13} className="text-cyan-400" />
            <span>KARTU IDENTITAS DIGITAL</span>
          </div>
          <h2 className="text-sm font-extrabold text-white tracking-wider uppercase pt-1">
            PERUMDAM KOTA MAGELANG
          </h2>
        </div>

        {/* Employee Info Header */}
        <div className="flex items-center gap-3.5 bg-slate-800/80 border border-slate-700/80 p-3.5 rounded-2xl text-left shadow-xs">
          {photoSrc ? (
            <img
              src={photoSrc}
              alt={nama}
              className="w-14 h-14 rounded-xl object-cover border-2 border-cyan-500/50 shadow-md shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-xl bg-slate-700 border border-slate-600 flex items-center justify-center text-cyan-400 shrink-0">
              <User size={26} />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h3 className="font-bold text-white text-base truncate leading-snug">{nama}</h3>
            <p className="text-xs text-cyan-400 font-semibold truncate">{jabatan}</p>
            <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-1">
              <span className="font-mono bg-slate-900/80 px-2 py-0.5 rounded border border-slate-700 font-bold text-slate-300 text-[11px]">
                NIK: {nik}
              </span>
              <span className="text-[11px] truncate text-slate-400">&bull; {bagian}</span>
            </div>
          </div>
        </div>

        {/* QR Code Canvas Frame */}
        <div className="bg-white p-4 rounded-2xl shadow-2xl border-4 border-slate-800 inline-block mx-auto">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR Code ${nama}`}
              className="w-60 h-60 mx-auto object-contain"
            />
          ) : (
            <div className="w-60 h-60 flex items-center justify-center text-slate-400 text-xs">
              Membuat QR Code...
            </div>
          )}
        </div>

        <div className="space-y-1">
          <p className="text-xs font-semibold text-slate-300">
            Pindai untuk Verifikasi & Akses Kehadiran
          </p>
          <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
            Tunjukkan QR Code ini kepada petugas keamanan atau scan pada terminal barcode scanner presensi resmi.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-3 pt-2">
          <button
            onClick={downloadQr}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-bold text-xs shadow-lg shadow-cyan-950/40 border border-cyan-500/30 active:scale-[0.99] transition-all"
          >
            <Download size={15} className="stroke-[2.5]" />
            <span>Unduh Gambar QR</span>
          </button>
          <button
            onClick={copyPayload}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-bold text-xs border border-slate-700 transition-colors"
          >
            {copied ? <Check size={15} className="text-emerald-400 stroke-[2.5]" /> : <Share2 size={15} />}
            <span>{copied ? "Tersalin!" : "Salin Data QR"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}


"use client";

import { useState, useEffect, useRef } from "react";
import { QrCode, X, Download, ShieldCheck, User, Building, Briefcase, Hash, Sparkles } from "lucide-react";
import QRCode from "qrcode";
import { withBasePath } from "@/lib/urls";

interface PegawaiQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  pegawai: {
    nik?: string | null;
    nama?: string | null;
    jabatan?: string | null;
    bagian?: string | null;
    foto?: string | null;
  };
}

export default function PegawaiQrModal({ isOpen, onClose, pegawai }: PegawaiQrModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copySuccess, setCopySuccess] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const nik = pegawai.nik || "0000000";
  const nama = pegawai.nama || "Pegawai Perumdam";
  const jabatan = pegawai.jabatan || "Staf";
  const bagian = pegawai.bagian || "Perumdam";

  // QR Payload Format
  const qrPayload = JSON.stringify({
    instansi: "PERUMDAM_KOTA_MAGELANG",
    nik: nik,
    nama: nama,
    jabatan: jabatan,
    bagian: bagian,
    v: 1
  });

  useEffect(() => {
    if (isOpen) {
      QRCode.toDataURL(qrPayload, {
        width: 300,
        margin: 1.5,
        color: {
          dark: "#0f172a",
          light: "#ffffff",
        },
        errorCorrectionLevel: "H",
      })
        .then((url) => setQrDataUrl(url))
        .catch((err) => console.error("Error generating QR:", err));
    }
  }, [isOpen, qrPayload]);

  if (!isOpen) return null;

  const downloadQrOnly = () => {
    if (!qrDataUrl) return;
    const a = document.createElement("a");
    a.href = qrDataUrl;
    a.download = `QR_${nik}_${nama.replace(/\s+/g, "_")}.png`;
    a.click();
  };

  const photoSrc = pegawai.foto
    ? withBasePath(pegawai.foto.startsWith("/") ? pegawai.foto : `/foto_pegawai/${encodeURI(pegawai.foto)}`)
    : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        ref={cardRef}
        className="relative w-full max-w-sm bg-gradient-to-b from-slate-900 via-slate-900 to-[#0b1120] border border-slate-700/80 rounded-3xl p-6 shadow-2xl text-center space-y-5"
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
          title="Tutup"
        >
          <X size={18} />
        </button>

        {/* Card Header Branding */}
        <div className="space-y-1 pt-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-950/80 border border-cyan-700/60 text-cyan-300 text-xs font-bold tracking-wide">
            <Sparkles size={13} className="text-cyan-400" />
            <span>KARTU DIGITAL PEGAWAI</span>
          </div>
          <h2 className="text-sm font-extrabold text-white tracking-wider uppercase pt-1">
            PERUMDAM KOTA MAGELANG
          </h2>
        </div>

        {/* Employee Info Header */}
        <div className="flex items-center gap-3.5 bg-slate-800/70 border border-slate-700/80 p-3.5 rounded-2xl text-left">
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
            <h3 className="font-bold text-white text-sm truncate leading-snug">{nama}</h3>
            <p className="text-xs text-cyan-400 font-semibold truncate">{jabatan}</p>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5">
              <span className="font-mono bg-slate-900/80 px-2 py-0.5 rounded border border-slate-700 font-bold text-slate-300">
                NIK: {nik}
              </span>
            </div>
          </div>
        </div>

        {/* QR Code Canvas Frame */}
        <div className="bg-white p-3.5 rounded-2xl shadow-xl border-4 border-slate-800 inline-block mx-auto">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR Code ${nama}`}
              className="w-56 h-56 mx-auto object-contain"
            />
          ) : (
            <div className="w-56 h-56 flex items-center justify-center text-slate-400 text-xs">
              Membuat QR Code...
            </div>
          )}
        </div>

        <p className="text-[11px] text-slate-400 leading-tight px-2">
          Pindai QR ini pada mesin scanner kantor / presensi event untuk verifikasi identitas resmi.
        </p>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            onClick={downloadQrOnly}
            className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs shadow-md shadow-cyan-950/40 transition-all active:scale-[0.98]"
          >
            <Download size={14} className="stroke-[2.5]" />
            <span>Unduh QR</span>
          </button>
          <button
            onClick={onClose}
            className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-bold text-xs border border-slate-700 transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}


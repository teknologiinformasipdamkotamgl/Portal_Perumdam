"use client";

import React, { useEffect } from "react";
import { FileSignature } from "lucide-react";
import { PORTAL_URL, TETE_URL } from "@/lib/urls";

export default function LoginPage() {
  useEffect(() => {
    // Mengalihkan autentikasi terpusat ke Portal SSO Perumdam
    const callbackUrl = encodeURIComponent(TETE_URL);
    window.location.href = `${PORTAL_URL}/login?callbackUrl=${callbackUrl}`;
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#070b14] text-white">
      <div className="flex flex-col items-center gap-4 text-center px-4">
        <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shadow-[0_0_25px_rgba(99,102,241,0.2)] animate-pulse">
          <FileSignature className="w-7 h-7" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-bold">Mengarahkan ke Portal SSO Terpadu...</h2>
          <p className="text-xs text-slate-400 max-w-sm">
            Sistem autentikasi dan hak akses modul dikelola secara terpusat oleh Portal Perumdam.
          </p>
        </div>
        <a
          href={`${PORTAL_URL}/login?callbackUrl=${encodeURIComponent(TETE_URL)}`}
          className="mt-2 text-xs font-semibold text-indigo-400 hover:text-indigo-300 underline"
        >
          Klik di sini jika tidak dialihkan otomatis
        </a>
      </div>
    </div>
  );
}

"use client";

import { useEffect } from "react";
import { PORTAL_URL, PRESENSI_URL } from "@/lib/urls";

export default function LoginPage() {
  useEffect(() => {
    // Redirect unauthenticated users to the Centralized SSO Portal
    const callbackUrl = encodeURIComponent(`${PRESENSI_URL}/pegawai`);
    window.location.href = `${PORTAL_URL}/login?callbackUrl=${callbackUrl}`;
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="animate-pulse flex flex-col items-center">
        <div className="h-12 w-12 bg-blue-600 rounded-full mb-4"></div>
        <p className="text-slate-600 font-semibold text-sm">Mengarahkan ke Portal SSO...</p>
      </div>
    </div>
  );
}

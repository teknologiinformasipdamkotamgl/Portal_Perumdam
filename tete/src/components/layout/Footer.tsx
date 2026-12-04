'use client';

import React from 'react';
import { ShieldCheck, Cpu, Terminal } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-slate-200/80 bg-white/70 backdrop-blur-md py-5 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 font-medium text-slate-700">
            <span className="inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            <span className="font-mono text-[11px] tracking-wide text-slate-600">
              VAULT ENGINE // ONLINE
            </span>
          </div>
          <span className="text-slate-300">|</span>
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span className="text-[11px]">Enkripsi Integritas SHA-256 & Sertifikat Audit Otomatis</span>
          </div>
        </div>

        <div className="flex items-center gap-4 text-[11px] text-slate-400 font-mono">
          <span>WORKER: BULLMQ + REDIS</span>
          <span>&bull;</span>
          <span>AetherSign Vault &copy; 2026</span>
        </div>
      </div>
    </footer>
  );
}


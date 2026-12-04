"use client";

import { useState } from "react";
import { Menu, X } from "lucide-react";

interface AdminShellProps {
  sidebar: React.ReactNode;
  header: React.ReactNode;
  children: React.ReactNode;
}

export default function AdminShell({ sidebar, header, children }: AdminShellProps) {
  const [open, setOpen] = useState(false);

  return (
    <div
      className="flex h-dvh overflow-hidden"
      style={{ background: "var(--bg-base)", color: "var(--text-primary)" }}
    >
      {/* Desktop Sidebar */}
      <aside
        className="hidden md:flex w-60 flex-col flex-shrink-0"
        style={{ background: "var(--bg-base)", borderRight: "1px solid var(--border)" }}
      >
        {sidebar}
      </aside>

      {/* Mobile Drawer */}
      {open && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setOpen(false)}
          />
          <aside
            className="relative z-10 w-64 max-w-[82vw] h-full flex flex-col flex-shrink-0 shadow-2xl"
            style={{ background: "var(--bg-base)", borderRight: "1px solid var(--border)" }}
            onClick={(e) => {
              if ((e.target as HTMLElement).closest("a")) setOpen(false);
            }}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute top-3.5 right-3 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60"
              aria-label="Tutup menu"
            >
              <X className="w-4 h-4" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden" style={{ background: "var(--bg-surface)" }}>
        <div className="flex items-center shrink-0" style={{ background: "var(--bg-base)", borderBottom: "1px solid var(--border)" }}>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="md:hidden ml-3 p-2 rounded-lg border shrink-0"
            style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}
            aria-label="Buka menu"
          >
            <Menu className="w-4 h-4" />
          </button>
          <div className="flex-1 min-w-0">{header}</div>
        </div>
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}

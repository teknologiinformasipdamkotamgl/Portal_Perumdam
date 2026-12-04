import { getServerSession } from "next-auth/next";
import { authOptions } from "../api/auth/[...nextauth]/route";
import { redirect } from "next/navigation";
import { PORTAL_URL, KEPEGAWAIAN_URL } from "@/lib/urls";
import Link from "next/link";
import {
  LogOut,
  Droplets,
  UserSquare2,
  Building2,
  Briefcase,
  Network,
  ChevronLeft,
} from "lucide-react";
import AdminHeader from "@/components/AdminHeader";
import AdminShell from "./AdminShell";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);
  if (!session || !["admin", "superadmin"].includes(session.user.role)) {
    const callbackUrl = encodeURIComponent(
      `${KEPEGAWAIAN_URL}/admin/pegawai`,
    );
    redirect(`${PORTAL_URL}/login?callbackUrl=${callbackUrl}`);
  }

  const navItems = [
    {
      type: "link",
      href: `${PORTAL_URL}?from_module=1`,
      icon: ChevronLeft,
      label: "Kembali ke Portal",
      color: "var(--accent)",
    },
    { type: "divider", label: "Kepegawaian" },
    {
      type: "link",
      href: "/admin/pegawai",
      icon: UserSquare2,
      label: "Data Pegawai",
      color: "#818cf8",
    },
    {
      type: "link",
      href: "/admin/bagian",
      icon: Building2,
      label: "Divisi (Bagian)",
      color: "#34d399",
    },
    {
      type: "link",
      href: "/admin/jabatan",
      icon: Briefcase,
      label: "Daftar Jabatan",
      color: "#fbbf24",
    },
    {
      type: "link",
      href: "/admin/struktur",
      icon: Network,
      label: "Struktur Organisasi",
      color: "#c084fc",
    },
  ];

  const sidebarContent = (
    <>
      <div
        className="h-16 flex items-center gap-3 px-5 pr-11 md:pr-5"
        style={{ borderBottom: "1px solid var(--border)" }}
      >
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center"
          style={{
            background: "var(--accent-muted)",
            border: "1px solid var(--accent)",
          }}
        >
          <Droplets className="w-4 h-4" style={{ color: "var(--accent)" }} />
        </div>
        <div>
          <p
            className="text-sm font-bold leading-none"
            style={{ color: "var(--text-primary)" }}
          >
            Perumdam
          </p>
          <p
            className="text-xs leading-none mt-0.5"
            style={{ color: "var(--text-muted)" }}
          >
            Kepegawaian
          </p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto py-4 px-3">
        {navItems.map((item, i) => {
          if (item.type === "divider") {
            return (
              <p
                key={i}
                className="px-3 text-xs font-semibold uppercase tracking-wider mt-4 mb-1"
                style={{ color: "var(--text-muted)" }}
              >
                {item.label}
              </p>
            );
          }
          const Icon = item.icon!;
          return (
            <Link
              key={item.href}
              href={item.href!}
              className="sidebar-link flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium"
              style={{ color: "var(--text-secondary)" }}
            >
              <Icon
                className="w-4 h-4 shrink-0"
                style={{ color: item.color }}
              />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="p-3" style={{ borderTop: "1px solid var(--border)" }}>
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-lg mb-1"
          style={{ background: "var(--bg-surface)" }}
        >
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
            style={{
              background: "var(--accent-muted)",
              color: "var(--accent)",
            }}
          >
            {session.user.name?.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p
              className="text-xs font-medium truncate"
              style={{ color: "var(--text-primary)" }}
            >
              {session.user.name}
            </p>
            <p
              className="text-xs capitalize"
              style={{ color: "var(--text-muted)" }}
            >
              {session.user.role}
            </p>
          </div>
        </div>
        <Link
          href={`${PORTAL_URL}/api/auth/signout`}
          className="logout-btn flex items-center gap-2 px-3 py-2 rounded-lg text-sm"
          style={{ color: "#f87171" }}
        >
          <LogOut className="w-4 h-4" /> Keluar
        </Link>
      </div>
    </>
  );

  return (
    <AdminShell
      sidebar={sidebarContent}
      header={
        <AdminHeader
          title="Modul Kepegawaian"
          subtitle="Manajemen Data Pegawai & Struktur Organisasi"
        />
      }
    >
      {children}
    </AdminShell>
  );
}

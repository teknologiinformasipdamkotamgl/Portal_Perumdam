import { getServerSession } from "next-auth/next";
import { authOptions } from "../api/auth/[...nextauth]/route";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Users, LayoutGrid, LogOut, Droplets, UserSquare2, Building2, Briefcase, Network, ChevronLeft, ShieldCheck } from "lucide-react";
import { PORTAL_URL, KEPEGAWAIAN_URL } from "@/lib/urls";
import ThemeToggle from "@/components/ThemeToggle";
import AdminShell from "./AdminShell";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!session || !["admin", "superadmin"].includes(session.user.role)) redirect("/");

  const sidebarGroups = [
    {
      group: "Portal",
      items: [
        { href: `${PORTAL_URL}?from_module=1`, icon: ChevronLeft, label: "Kembali ke Portal", color: "var(--accent)" },
      ]
    },
    {
      group: "Administrasi SSO",
      items: [
        { href: "/admin/users", icon: Users, label: "Pengguna", color: "#a78bfa" },
        { href: "/admin/roles", icon: ShieldCheck, label: "Manajemen Role", color: "#38bdf8" },
        { href: "/admin/modules", icon: LayoutGrid, label: "Modul & Role", color: "var(--accent)" },
      ]
    },
    {
      group: "Kepegawaian",
      items: [
        { href: `${KEPEGAWAIAN_URL}/admin/pegawai`, icon: UserSquare2, label: "Data Pegawai", color: "#818cf8" },
        { href: `${KEPEGAWAIAN_URL}/admin/bagian`, icon: Building2, label: "Divisi (Bagian)", color: "#34d399" },
        { href: `${KEPEGAWAIAN_URL}/admin/jabatan`, icon: Briefcase, label: "Daftar Jabatan", color: "#fbbf24" },
        { href: `${KEPEGAWAIAN_URL}/admin/struktur`, icon: Network, label: "Struktur Org", color: "#c084fc" },
      ]
    },
  ];

  const sidebarContent = (
    <>
      <div className="h-16 flex items-center justify-between px-4 pr-11 md:pr-4" style={{ borderBottom: "1px solid var(--border)" }}>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "var(--accent-muted)", border: "1px solid var(--accent)" }}>
            <Droplets className="w-4 h-4" style={{ color: "var(--accent)" }} />
          </div>
          <div>
            <p className="text-sm font-bold leading-none" style={{ color: "var(--text-primary)" }}>Perumdam</p>
            <p className="text-xs leading-none mt-0.5" style={{ color: "var(--text-muted)" }}>SSO Admin</p>
          </div>
        </div>
        <ThemeToggle />
      </div>

      <nav className="flex-1 min-h-0 overflow-y-auto py-4 px-3 space-y-4">
        {sidebarGroups.map(group => (
          <div key={group.group}>
            <p className="px-3 text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: "var(--text-muted)" }}>{group.group}</p>
            {group.items.map(item => {
              const Icon = item.icon;
              return (
                <Link key={item.href} href={item.href}
                  className="sidebar-link flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium"
                  style={{ color: "var(--text-secondary)" }}>
                  <Icon className="w-4 h-4 shrink-0" style={{ color: item.color }} />
                  {item.label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-3 shrink-0" style={{ borderTop: "1px solid var(--border)" }}>
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg mb-1" style={{ background: "var(--bg-surface)" }}>
          <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
            style={{ background: "var(--accent-muted)", color: "var(--accent)" }}>
            {session.user.name?.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium truncate" style={{ color: "var(--text-primary)" }}>{session.user.name}</p>
            <p className="text-xs capitalize" style={{ color: "var(--text-muted)" }}>{session.user.role}</p>
          </div>
        </div>
        <Link href="/api/auth/signout"
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-400 hover:bg-rose-950/40 hover:text-rose-300 transition-colors mt-1"
        >
          <LogOut className="w-3.5 h-3.5" /> Keluar
        </Link>
      </div>
    </>
  );

  return (
    <AdminShell
      sidebar={sidebarContent}
      headerTitle={<p className="text-sm font-semibold" style={{ color: "var(--text-secondary)" }}>SSO Admin Panel</p>}
    >
      {children}
    </AdminShell>
  );
}

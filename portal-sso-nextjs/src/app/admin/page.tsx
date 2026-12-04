import { getServerSession } from "next-auth/next";
import { authOptions } from "../api/auth/[...nextauth]/route";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Users, LayoutGrid, UserSquare2, Building2, Briefcase, Network, ClipboardList, MapPin, Clock, CalendarDays, ShieldCheck } from "lucide-react";
import { PRESENSI_URL, KEPEGAWAIAN_URL } from "@/lib/urls";

export default async function AdminDashboardPage() {
  const session = await getServerSession(authOptions);

  if (!session || !["admin", "superadmin"].includes(session.user.role)) {
    redirect("/login");
  }

  const modules = [
    {
      group: "Administrasi Sistem",
      color: "blue",
      items: [
        { href: "/admin/users", icon: Users, label: "Manajemen Pengguna", desc: "Kelola akun dan hak akses pengguna sistem", iconColor: "text-blue-500", bg: "bg-blue-50" },
        { href: "/admin/roles", icon: ShieldCheck, label: "Manajemen Role", desc: "Tambah dan kelola daftar peran pengguna", iconColor: "text-sky-500", bg: "bg-sky-50" },
        { href: "/admin/modules", icon: LayoutGrid, label: "Manajemen Modul", desc: "Konfigurasi modul dan akses per role", iconColor: "text-cyan-500", bg: "bg-cyan-50" },
      ]
    },
    {
      group: "Modul Kepegawaian",
      color: "emerald",
      items: [
        { href: `${KEPEGAWAIAN_URL}/admin/pegawai`, icon: UserSquare2, label: "Data Pegawai", desc: "Kelola data seluruh pegawai", iconColor: "text-indigo-500", bg: "bg-indigo-50" },
        { href: `${KEPEGAWAIAN_URL}/admin/bagian`, icon: Building2, label: "Divisi (Bagian)", desc: "Kelola data divisi dan unit kerja", iconColor: "text-emerald-500", bg: "bg-emerald-50" },
        { href: `${KEPEGAWAIAN_URL}/admin/jabatan`, icon: Briefcase, label: "Daftar Jabatan", desc: "Kelola jabatan dan posisi", iconColor: "text-amber-500", bg: "bg-amber-50" },
        { href: `${KEPEGAWAIAN_URL}/admin/struktur`, icon: Network, label: "Struktur Organisasi", desc: "Bagan hierarki organisasi interaktif", iconColor: "text-purple-500", bg: "bg-purple-50" },
      ]
    },
    {
      group: "Modul Presensi",
      color: "rose",
      items: [
        { href: `${PRESENSI_URL}/admin/presensi`, icon: ClipboardList, label: "Rekap Presensi", desc: "Laporan dan rekap data presensi pegawai", iconColor: "text-rose-500", bg: "bg-rose-50" },
        { href: `${PRESENSI_URL}/admin/lokasi-presensi`, icon: MapPin, label: "Lokasi Presensi", desc: "Kelola titik lokasi absensi", iconColor: "text-orange-500", bg: "bg-orange-50" },
        { href: `${PRESENSI_URL}/admin/jam-kerja/kantor`, icon: Clock, label: "Jam Kerja", desc: "Kelola jadwal jam kerja kantor & shift", iconColor: "text-teal-500", bg: "bg-teal-50" },
        { href: `${PRESENSI_URL}/admin/tipe-jadwal`, icon: CalendarDays, label: "Tipe Jadwal", desc: "Kelola tipe jadwal kerja pegawai", iconColor: "text-violet-500", bg: "bg-violet-50" },
      ]
    },
  ];

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold" style={{ color: "var(--text-primary)" }}>Panel Admin</h1>
        <p className="mt-1" style={{ color: "var(--text-muted)" }}>Selamat datang, <span className="font-semibold" style={{ color: "var(--text-secondary)" }}>{session.user.name}</span>. Pilih modul yang ingin dikelola.</p>
      </div>

      <div className="space-y-8">
        {modules.map((group) => (
          <div key={group.group}>
            <h2 className="text-xs font-semibold uppercase tracking-wider mb-3 px-1" style={{ color: "var(--text-muted)" }}>{group.group}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {group.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-xl border shadow-sm p-5 hover:shadow-md transition-all group admin-card-hover"
                  style={{ background: "var(--bg-surface)", borderColor: "var(--border)" }}
                >
                  <div className={"w-10 h-10 rounded-lg flex items-center justify-center mb-3 " + item.bg}>
                    <item.icon className={"w-5 h-5 " + item.iconColor} />
                  </div>
                  <div className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>{item.label}</div>
                  <div className="text-xs mt-1 leading-relaxed" style={{ color: "var(--text-muted)" }}>{item.desc}</div>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

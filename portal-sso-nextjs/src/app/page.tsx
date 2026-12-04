import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth-options";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";
import PasskeyManager from "@/components/PasskeyManager";
import { 
  LogOut, 
  Settings, 
  Shield, 
  Clock, 
  Layers, 
  Droplets, 
  User, 
  Users, 
  FileText, 
  UserCog, 
  Puzzle, 
  ArrowUpRight,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  Smartphone,
  QrCode,
  BarChart3
} from "lucide-react";

interface PortalPageProps {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function PortalDashboard({ searchParams }: PortalPageProps) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const roleAccess = await prisma.role_module_access.findMany({
    where: { role: session.user.role },
    include: { modules: true },
  });
  const accessibleModules = roleAccess.map((ra) => ra.modules);
  const isAdmin = ["admin", "superadmin"].includes(session.user.role);

  // Jika user hanya memiliki akses ke 1 modul, langsung teruskan ke dalam modul saat login
  // Kecuali jika user secara sadar mengklik tombol "Kembali ke Portal" (from_module=1 / portal=true)
  const resolvedParams = searchParams ? await searchParams : {};
  const isBackToPortal = resolvedParams.from_module === "1" || resolvedParams.portal === "true";

  if (accessibleModules.length === 1 && !isBackToPortal) {
    redirect(accessibleModules[0].url);
  }

  const hour = new Date().getHours();
  const greeting =
    hour < 11
      ? "Selamat Pagi"
      : hour < 15
      ? "Selamat Siang"
      : hour < 18
      ? "Selamat Sore"
      : "Selamat Malam";

  const currentDateFormatted = new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  // Visual metadata for specific applications
  const getAppMetadata = (nama: string, kode: string) => {
    const key = (kode || nama).toLowerCase();

    if (key.includes("presensi")) {
      return {
        tag: "PresPAM",
        port: "Port 3001",
        description: "Pencatatan presensi GPS & selfie, rekapitulasi harian & bulanan, shift kerja, dan persetujuan izin/cuti.",
        badgeTheme: "bg-cyan-500/10 text-cyan-400 border-cyan-500/30",
        cardTheme: "hover:border-cyan-500/50 hover:shadow-cyan-500/10 group-hover:text-cyan-400",
        iconBg: "bg-cyan-500/10 text-cyan-400 border border-cyan-500/20",
        features: ["Presensi GPS & Selfie", "Rekap Bulanan & Izin", "Jadwal Satpam & Sumber"],
        icon: <Clock className="h-6 w-6 text-cyan-400" />,
      };
    }

    if (key.includes("kepegawaian")) {
      return {
        tag: "HRIS Terpadu",
        port: "Port 3002",
        description: "Basis data induk pegawai, bagan struktur organisasi interaktif, riwayat jabatan, serta administrasi HRD.",
        badgeTheme: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
        cardTheme: "hover:border-emerald-500/50 hover:shadow-emerald-500/10 group-hover:text-emerald-400",
        iconBg: "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20",
        features: ["Bagan Struktur Otomatis", "Data Pegawai & Jabatan", "Unit & Pembagian Kerja"],
        icon: <Users className="h-6 w-6 text-emerald-400" />,
      };
    }

    if (key.includes("tte") || key.includes("dokumen") || key.includes("tanda tangan")) {
      return {
        tag: "AetherSign Vault",
        port: "Port 3003",
        description: "Pengesahan dokumen sekuensial, tanda tangan digital kriptografis SHA-256, dan pelacakan integritas berkas.",
        badgeTheme: "bg-violet-500/10 text-violet-400 border-violet-500/30",
        cardTheme: "hover:border-violet-500/50 hover:shadow-violet-500/10 group-hover:text-violet-400",
        iconBg: "bg-violet-500/10 text-violet-400 border border-violet-500/20",
        features: ["Alur Persetujuan Berurutan", "Kriptografi SHA-256", "Halaman Sertifikat & QR"],
        icon: <FileText className="h-6 w-6 text-violet-400" />,
      };
    }

    if (key.includes("scan") || key.includes("pos")) {
      return {
        tag: "Pos Keamanan",
        port: "Internal SSO",
        description: "Verifikasi scan QR ID pegawai untuk konfirmasi keluar/masuk dinas luar (atau pribadi) dan mulai/selesai lembur.",
        badgeTheme: "bg-amber-500/10 text-amber-400 border-amber-500/30",
        cardTheme: "hover:border-amber-500/50 hover:shadow-amber-500/10 group-hover:text-amber-400",
        iconBg: "bg-amber-500/10 text-amber-400 border border-amber-500/20",
        features: ["Scan QR ID Karyawan", "Konfirmasi Dinas Luar & Pribadi", "Konfirmasi Mulai & Selesai Lembur"],
        icon: <QrCode className="h-6 w-6 text-amber-400" />,
      };
    }

    if (key.includes("hublang") || key.includes("simpadu")) {
      return {
        tag: "SIMPADU Live",
        port: "Port 3004",
        description: "Dashboard analitik pelayanan pelanggan, pasang baru, tutup total, pembacaan meter, serta realisasi DRD vs anggaran.",
        badgeTheme: "bg-sky-500/10 text-sky-400 border-sky-500/30",
        cardTheme: "hover:border-sky-500/50 hover:shadow-sky-500/10 group-hover:text-sky-400",
        iconBg: "bg-sky-500/10 text-sky-400 border border-sky-500/20",
        features: ["Rekap Layanan & Pelanggan", "DRD vs Target Anggaran", "Mode Kiosk TV & Mobile"],
        icon: <BarChart3 className="h-6 w-6 text-sky-400" />,
      };
    }

    return {
      tag: "Modul Sistem",
      port: "Tersambung",
      description: "Modul aplikasi terintegrasi dengan Single Sign-On Perumdam.",
      badgeTheme: "bg-blue-500/10 text-blue-400 border-blue-500/30",
      cardTheme: "hover:border-blue-500/50 hover:shadow-blue-500/10 group-hover:text-blue-400",
      iconBg: "bg-blue-500/10 text-blue-400 border border-blue-500/20",
      features: ["Akses SSO Terenkripsi", "Sinkronisasi Data"],
      icon: <Smartphone className="h-6 w-6 text-blue-400" />,
    };
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#0b1120] text-slate-100 relative overflow-x-hidden selection:bg-sky-500 selection:text-white">
      {/* Top Navbar */}
      <nav className="sticky top-0 z-50 backdrop-blur-md bg-[#0f172a]/80 border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-sky-500/10 border border-sky-500/25">
              <Droplets className="h-5 w-5 text-sky-400" strokeWidth={1.75} />
            </div>
            <div>
              <span className="font-semibold text-sm text-white block leading-tight">Portal Perumdam</span>
              <p className="text-[11px] text-slate-400">Perumda Air Minum Kota Magelang</p>
            </div>
          </div>

          {/* User & Admin Actions */}
          <div className="flex items-center gap-3">
            <ThemeToggle />
            {/* Status indicator */}
            <div className="hidden md:flex items-center gap-2 px-2.5 py-1 rounded-md bg-slate-800/60 border border-slate-700/60 text-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span className="text-slate-300 font-medium text-[11px]">SSO aktif</span>
            </div>

            {isAdmin && (
              <Link
                href="/admin"
                className="hidden sm:flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg font-medium bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
              >
                <Settings className="h-3.5 w-3.5 text-slate-400" strokeWidth={1.75} />
                <span>Panel Admin</span>
              </Link>
            )}

            {/* User Profile Pill */}
            <div className="flex items-center gap-2.5 pl-2 border-l border-slate-800">
              <div className="w-8 h-8 rounded-full flex items-center justify-center bg-sky-600 text-white font-medium text-xs">
                {session.user.name ? session.user.name.charAt(0).toUpperCase() : "U"}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-medium text-white leading-tight">{session.user.name}</p>
                <p className="text-[11px] text-slate-400 capitalize leading-tight">
                  {session.user.role === "admin" ? "Administrator" : session.user.role}
                </p>
              </div>
            </div>

            {/* Logout Button */}
            <Link
              href="/api/auth/signout"
              className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-colors"
              title="Keluar dari Portal"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.75} />
            </Link>
          </div>
        </div>
      </nav>

      {/* Main Container */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 space-y-8 relative z-10">
        {/* Hero Section */}
        <div className="p-6 rounded-xl bg-slate-900/90 border border-slate-800/80">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-sky-400">{greeting}, {session.user.name}</p>
              <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-white">
                Portal Layanan Pegawai
              </h1>
              <p className="text-sm text-slate-400 max-w-2xl leading-relaxed">
                Akses presensi, data kepegawaian, dan tanda tangan elektronik Perumda Air Minum Kota Magelang melalui satu akun SSO.
              </p>
            </div>

            {/* Quick Metadata Chips */}
            <div className="flex flex-wrap md:flex-col gap-2.5 sm:min-w-[200px]">
              <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-lg bg-slate-800/70 border border-slate-700/60 text-xs">
                <Layers className="h-4 w-4 text-slate-400 shrink-0" strokeWidth={1.75} />
                <div>
                  <span className="text-slate-400 text-[11px] block">Aplikasi tersedia</span>
                  <span className="font-medium text-white tabular-nums">{accessibleModules.length} Modul aktif</span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-lg bg-slate-800/70 border border-slate-700/60 text-xs">
                <Clock className="h-4 w-4 text-slate-400 shrink-0" strokeWidth={1.75} />
                <div>
                  <span className="text-slate-400 text-[11px] block">Tanggal</span>
                  <span className="font-medium text-white tabular-nums">{currentDateFormatted}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Section 1: Main Applications */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-medium text-slate-200 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                Aplikasi Saya
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">Daftar modul yang dapat diakses oleh akun Anda</p>
            </div>
            <span className="text-xs text-slate-400 font-medium px-2.5 py-1 rounded-md bg-slate-800/60 border border-slate-700/50 tabular-nums">
              {accessibleModules.length} Aplikasi
            </span>
          </div>

          {accessibleModules.length === 0 ? (
            <div className="rounded-2xl p-12 text-center bg-slate-900/50 border border-slate-800">
              <Shield className="h-10 w-10 text-slate-500 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-white">Belum Ada Modul Ditugaskan</h3>
              <p className="text-sm text-slate-400 mt-1 max-w-sm mx-auto">
                Akun Anda belum memiliki hak akses ke modul aplikasi. Silakan hubungi Administrator sistem.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {accessibleModules.map((modul) => {
                const meta = getAppMetadata(modul.nama_modul, modul.kode_modul);
                return (
                  <a
                    key={modul.id}
                    href={modul.url}
                    className={`group rounded-xl p-4 sm:p-5 bg-slate-900/70 border border-slate-800/90 hover:bg-slate-800/70 active:scale-[0.99] transition-all duration-150 flex items-center justify-between gap-4 cursor-pointer ${meta.cardTheme}`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${meta.iconBg}`}>
                        {meta.icon}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm sm:text-base font-medium text-white group-hover:text-sky-400 transition-colors truncate">
                          {modul.nama_modul}
                        </h3>
                        <span className="text-xs text-slate-400 block mt-0.5 truncate">
                          {meta.tag}
                        </span>
                      </div>
                    </div>

                    <div className="p-2 rounded-lg bg-slate-800/60 text-slate-400 group-hover:bg-sky-500/15 group-hover:text-sky-400 transition-colors shrink-0">
                      <ArrowUpRight className="h-4 w-4" />
                    </div>
                  </a>
                );
              })}
            </div>
          )}
        </section>

        {/* Biometric Passkey Manager */}
        <PasskeyManager />

        {/* Section 2: SSO Administration (Admins Only) */}
        {isAdmin && (
          <section className="space-y-4 pt-4 border-t border-slate-800/80">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-400" />
                Administrasi Sistem & SSO
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">Pengaturan hak akses, integrasi modul, dan kredensial pengguna</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Card 1: Manajemen Pengguna */}
              <Link
                href="/admin/users"
                className="group p-5 rounded-2xl bg-slate-900/60 border border-slate-800/80 hover:border-slate-700 hover:bg-slate-800/60 transition-all shadow-md flex items-center gap-4"
              >
                <div className="w-11 h-11 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 shrink-0 group-hover:scale-105 transition-transform">
                  <UserCog className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-sm text-white group-hover:text-sky-300 transition-colors">
                      Manajemen Pengguna
                    </p>
                    <ArrowUpRight className="h-4 w-4 text-slate-500 group-hover:text-sky-400 transition-colors" />
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5 truncate">Kelola akun, role, dan kata sandi</p>
                </div>
              </Link>

              {/* Card 2: Modul & Hak Akses */}
              <Link
                href="/admin/modules"
                className="group p-5 rounded-2xl bg-slate-900/60 border border-slate-800/80 hover:border-slate-700 hover:bg-slate-800/60 transition-all shadow-md flex items-center gap-4"
              >
                <div className="w-11 h-11 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 shrink-0 group-hover:scale-105 transition-transform">
                  <Puzzle className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-sm text-white group-hover:text-purple-300 transition-colors">
                      Modul & Hak Akses
                    </p>
                    <ArrowUpRight className="h-4 w-4 text-slate-500 group-hover:text-purple-400 transition-colors" />
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5 truncate">Konfigurasi RBAC per role pengguna</p>
                </div>
              </Link>

              {/* Card 3: Pusat Pengaturan Admin */}
              <Link
                href="/admin"
                className="group p-5 rounded-2xl bg-slate-900/60 border border-slate-800/80 hover:border-cyan-500/40 hover:bg-slate-800/60 transition-all shadow-md flex items-center gap-4"
              >
                <div className="w-11 h-11 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 shrink-0 group-hover:scale-105 transition-transform">
                  <Settings className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-sm text-white group-hover:text-cyan-300 transition-colors">
                      Pusat Kontrol Admin
                    </p>
                    <ArrowUpRight className="h-4 w-4 text-slate-500 group-hover:text-cyan-400 transition-colors" />
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5 truncate">Statistik & seluruh konfigurasi sistem</p>
                </div>
              </Link>
            </div>
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="w-full border-t border-slate-800/80 bg-slate-900/40 backdrop-blur-sm mt-12 py-5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
            <p>Perumda Air Minum — Sistem Informasi Manajemen Terpadu</p>
          </div>
          <div className="flex items-center gap-4 text-[11px]">
            <span className="text-slate-500">SSO Gateway • Terenkripsi</span>
            <span className="text-slate-500">© {new Date().getFullYear()} Hak Cipta Dilindungi</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

"use client";

import { useState, useEffect } from "react";
import { 
  Plus, 
  Edit2, 
  Trash2, 
  LayoutGrid, 
  X, 
  Clock, 
  Users, 
  FileText, 
  QrCode, 
  ExternalLink,
  Shield,
  Check,
  Layers,
  Sparkles,
  BarChart3
} from "lucide-react";

type RoleAccess = {
  id: number;
  role: string;
};

type Module = {
  id: number;
  nama_modul: string;
  kode_modul: string;
  url: string;
  icon: string | null;
  role_module_access: RoleAccess[];
};

function renderModuleIcon(iconName: string | null, className: string = "w-6 h-6") {
  const key = (iconName || "").toLowerCase();
  if (key.includes("clock") || key.includes("presensi")) return <Clock className={className} />;
  if (key.includes("user") || key.includes("pegawai")) return <Users className={className} />;
  if (key.includes("file") || key.includes("tte") || key.includes("dokumen")) return <FileText className={className} />;
  if (key.includes("qr") || key.includes("scan") || key.includes("pos")) return <QrCode className={className} />;
  if (key.includes("hublang") || key.includes("chart") || key.includes("bar")) return <BarChart3 className={className} />;
  return <LayoutGrid className={className} />;
}

export default function ModulesPage() {
  const [modules, setModules] = useState<Module[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentModule, setCurrentModule] = useState<Module | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    nama_modul: "",
    kode_modul: "",
    url: "",
    icon: "Clock",
    roles: [] as string[],
  });

  const [availableRoles, setAvailableRoles] = useState<{ kode_role: string; nama_role: string }[]>([
    { kode_role: "superadmin", nama_role: "Super Admin" },
    { kode_role: "admin", nama_role: "Administrator" },
    { kode_role: "pegawai", nama_role: "Pegawai" },
    { kode_role: "satpam", nama_role: "Satpam / Keamanan" },
    { kode_role: "tidar", nama_role: "Pos Tidar" },
    { kode_role: "sri_ponganten", nama_role: "Pos Sri Ponganten" },
    { kode_role: "sumber", nama_role: "Pos Sumber" },
    { kode_role: "kalimas", nama_role: "Pos Kalimas" },
  ]);

  const fetchModules = async () => {
    try {
      const [modRes, rolesRes] = await Promise.all([
        fetch("/api/admin/modules"),
        fetch("/api/admin/roles"),
      ]);
      if (modRes.ok) {
        const data = await modRes.json();
        setModules(data);
      }
      if (rolesRes.ok) {
        const rolesData = await rolesRes.json();
        if (Array.isArray(rolesData) && rolesData.length > 0) {
          setAvailableRoles(rolesData);
        }
      }
    } catch (error) {
      console.error("Failed to fetch modules", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchModules();
  }, []);

  const handleOpenModal = (mod: Module | null = null) => {
    if (mod) {
      setCurrentModule(mod);
      setFormData({
        nama_modul: mod.nama_modul,
        kode_modul: mod.kode_modul,
        url: mod.url,
        icon: mod.icon || "Clock",
        roles: mod.role_module_access.map(r => r.role),
      });
    } else {
      setCurrentModule(null);
      setFormData({
        nama_modul: "",
        kode_modul: "",
        url: "",
        icon: "Clock",
        roles: [],
      });
    }
    setIsModalOpen(true);
  };

  const handleRoleToggle = (role: string) => {
    setFormData(prev => ({
      ...prev,
      roles: prev.roles.includes(role) 
        ? prev.roles.filter(r => r !== role) 
        : [...prev.roles, role]
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const url = currentModule ? `/api/admin/modules/${currentModule.id}` : "/api/admin/modules";
      const method = currentModule ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        setIsModalOpen(false);
        fetchModules();
      } else {
        const error = await res.json();
        alert(error.error || "Gagal menyimpan modul");
      }
    } catch (error) {
      console.error("Submit error", error);
    }
  };

  const handleDelete = async (id: number) => {
    if (confirm("Apakah Anda yakin ingin menghapus modul ini? Semua konfigurasi hak akses peran akan ikut terhapus.")) {
      try {
        const res = await fetch(`/api/admin/modules/${id}`, { method: "DELETE" });
        if (res.ok) fetchModules();
      } catch (error) {
        console.error("Delete error", error);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
            <LayoutGrid className="w-6 h-6 text-cyan-400" />
            Manajemen Modul & RBAC
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Konfigurasi aplikasi internal dan kendali akses berbasis peran (Role-Based Access Control)
          </p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition-all shadow-lg shadow-cyan-500/20 active:scale-95 cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Tambah Modul</span>
        </button>
      </div>

      {/* Grid Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {loading ? (
          <div className="col-span-full p-16 text-center text-slate-400 flex flex-col items-center justify-center">
            <div className="h-10 w-10 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-sm font-medium">Memuat konfigurasi modul...</p>
          </div>
        ) : modules.length === 0 ? (
          <div className="col-span-full p-16 text-center text-slate-400 border border-dashed border-slate-700/80 rounded-2xl bg-slate-900/40">
            <LayoutGrid className="mx-auto h-12 w-12 text-slate-600 mb-3" />
            <p className="text-base font-semibold text-white">Belum ada modul terdaftar</p>
            <p className="text-xs text-slate-400 mt-1">Klik tombol Tambah Modul untuk mendaftarkan aplikasi baru.</p>
          </div>
        ) : (
          modules.map((mod) => (
            <div
              key={mod.id}
              className="bg-slate-900/90 rounded-2xl p-6 border border-slate-800 shadow-xl transition-all duration-200 hover:border-slate-700 hover:shadow-cyan-950/20 hover:-translate-y-0.5 flex flex-col justify-between relative group"
            >
              <div>
                {/* Top Row: Icon + Title + Action Buttons */}
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 flex items-center justify-center shrink-0 shadow-inner">
                      {renderModuleIcon(mod.icon || mod.kode_modul)}
                    </div>
                    <div>
                      <h3 className="font-bold text-base text-white group-hover:text-cyan-300 transition-colors leading-snug">
                        {mod.nama_modul}
                      </h3>
                      <span className="inline-block font-mono text-[10px] text-cyan-400 bg-cyan-950/60 border border-cyan-800/40 px-2 py-0.5 rounded-md mt-1">
                        {mod.kode_modul}
                      </span>
                    </div>
                  </div>

                  {/* Edit & Delete Actions */}
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenModal(mod)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-slate-800 border border-transparent hover:border-slate-700 transition-all cursor-pointer"
                      title="Edit Modul"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(mod.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/30 border border-transparent hover:border-rose-900/40 transition-all cursor-pointer"
                      title="Hapus Modul"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Target URL */}
                <div className="mb-4 pt-2">
                  <p className="text-[11px] font-medium text-slate-400 mb-1">URL Tujuan Modul:</p>
                  <a
                    href={mod.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-cyan-400 hover:text-cyan-300 hover:underline break-all font-mono"
                  >
                    <span>{mod.url}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                </div>
              </div>

              {/* Role Access Badges */}
              <div className="pt-4 border-t border-slate-800/80">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                    Role Akses Terhubung:
                  </p>
                  <span className="text-[10px] font-mono text-slate-500">
                    {mod.role_module_access.length} Peran
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {mod.role_module_access.length > 0 ? (
                    mod.role_module_access.map((ra) => (
                      <span
                        key={ra.id}
                        className="px-2.5 py-0.5 bg-slate-800/90 text-slate-300 border border-slate-700/80 text-[11px] font-medium rounded-md capitalize"
                      >
                        {ra.role}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-rose-400 italic">
                      Tidak ada akses role (Modul terkunci)
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Modal Edit / Tambah Modul */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-[#0f172a] border border-slate-800 text-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex justify-between items-center p-5 border-b border-slate-800 bg-slate-900/60">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                  <LayoutGrid className="w-4 h-4" />
                </div>
                <h2 className="text-base font-bold text-white">
                  {currentModule ? "Edit Konfigurasi Modul" : "Tambah Modul Aplikasi Baru"}
                </h2>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Nama Aplikasi / Modul
                </label>
                <input
                  type="text"
                  value={formData.nama_modul}
                  onChange={(e) => setFormData({ ...formData, nama_modul: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-500 transition-colors"
                  placeholder="Contoh: Presensi Online"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Kode Modul
                  </label>
                  <input
                    type="text"
                    value={formData.kode_modul}
                    onChange={(e) => setFormData({ ...formData, kode_modul: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-500 transition-colors font-mono"
                    placeholder="presensi"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Ikon Tampilan
                  </label>
                  <select
                    value={formData.icon}
                    onChange={(e) => setFormData({ ...formData, icon: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-sm text-white outline-none focus:border-cyan-500 transition-colors"
                  >
                    <option value="Clock">Clock (Presensi)</option>
                    <option value="Users">Users (Kepegawaian)</option>
                    <option value="FileText">FileText (TTE Vault)</option>
                    <option value="QrCode">QrCode (Pos Scan)</option>
                    <option value="LayoutGrid">LayoutGrid (Umum)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  URL Tujuan Modul
                </label>
                <input
                  type="text"
                  value={formData.url}
                  onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-500 transition-colors font-mono text-xs"
                  placeholder="http://localhost:3001"
                  required
                />
              </div>

              {/* RBAC Role Selector */}
              <div className="pt-2">
                <label className="block text-xs font-bold text-slate-200 mb-1">
                  Hak Akses Peran (RBAC)
                </label>
                <p className="text-[11px] text-slate-400 mb-2.5">
                  Centang peran pengguna yang diizinkan mengakses modul ini:
                </p>
                <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                  {availableRoles.map((roleObj) => {
                    const role = roleObj.kode_role;
                    const isChecked = formData.roles.includes(role);
                    return (
                      <label
                        key={role}
                        onClick={() => handleRoleToggle(role)}
                        className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${
                          isChecked
                            ? "bg-cyan-950/40 border-cyan-500/50 text-cyan-300"
                            : "bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700"
                        }`}
                      >
                        <div
                          className={`w-4 h-4 rounded flex items-center justify-center transition-colors border ${
                            isChecked
                              ? "bg-cyan-500 border-cyan-500 text-slate-950"
                              : "border-slate-700 bg-slate-900"
                          }`}
                        >
                          {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                        <span className="text-xs font-medium truncate" title={role}>
                          {roleObj.nama_role}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Actions */}
              <div className="pt-4 flex gap-3 border-t border-slate-800/80">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold rounded-xl text-xs transition-all shadow-md shadow-cyan-500/20 cursor-pointer"
                >
                  Simpan Konfigurasi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

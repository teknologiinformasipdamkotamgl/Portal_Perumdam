"use client";

import { useState, useEffect } from "react";
import { Plus, Edit2, Trash2, Search, X, Shield, Lock, Users, LayoutGrid } from "lucide-react";

type RoleItem = {
  id: number;
  kode_role: string;
  nama_role: string;
  deskripsi: string | null;
  userCount: number;
  moduleCount: number;
};

const PROTECTED_CODES = new Set(["superadmin", "admin", "pegawai"]);

export default function RolesPage() {
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleItem | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    kode_role: "",
    nama_role: "",
    deskripsi: "",
  });

  const fetchRoles = async () => {
    try {
      const res = await fetch("/api/admin/roles");
      if (res.ok) {
        const data = await res.json();
        setRoles(data);
      }
    } catch (error) {
      console.error("Failed to fetch roles", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoles();
  }, []);

  const handleOpenModal = (role: RoleItem | null = null) => {
    if (role) {
      setEditingRole(role);
      setFormData({
        kode_role: role.kode_role,
        nama_role: role.nama_role,
        deskripsi: role.deskripsi || "",
      });
    } else {
      setEditingRole(null);
      setFormData({
        kode_role: "",
        nama_role: "",
        deskripsi: "",
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const url = editingRole ? `/api/admin/roles/${editingRole.id}` : "/api/admin/roles";
      const method = editingRole ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        setIsModalOpen(false);
        await fetchRoles();
      } else {
        const err = await res.json();
        alert(err.error || "Gagal menyimpan role");
      }
    } catch (error) {
      console.error("Submit role error", error);
      alert("Terjadi kesalahan saat menyimpan role");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (role: RoleItem) => {
    if (!confirm(`Hapus role "${role.nama_role}" (${role.kode_role})?`)) return;
    try {
      const res = await fetch(`/api/admin/roles/${role.id}`, { method: "DELETE" });
      if (res.ok) {
        await fetchRoles();
      } else {
        const err = await res.json();
        alert(err.error || "Gagal menghapus role");
      }
    } catch (error) {
      console.error("Delete role error", error);
    }
  };

  const filteredRoles = roles.filter(
    (r) =>
      r.kode_role.toLowerCase().includes(search.toLowerCase()) ||
      r.nama_role.toLowerCase().includes(search.toLowerCase()) ||
      (r.deskripsi || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">Manajemen Role</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Kelola daftar peran (role) untuk pengguna dan hak akses modul lintas sistem
          </p>
        </div>
        <button
          onClick={() => handleOpenModal(null)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Tambah Role</span>
        </button>
      </div>

      <div className="bg-slate-900/90 rounded-2xl shadow-xl border border-slate-800 overflow-hidden">
        <div className="p-4 border-b border-slate-800 bg-slate-950/40">
          <div className="relative max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4" />
            <input
              type="text"
              placeholder="Cari kode role, nama role, atau deskripsi..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-800 bg-slate-950/80 text-white placeholder:text-slate-500 text-xs outline-none focus:border-cyan-500 transition-colors"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-950/70 border-b border-slate-800 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <th className="py-3 px-4">Kode Role</th>
                <th className="py-3 px-4">Nama Role</th>
                <th className="py-3 px-4">Deskripsi</th>
                <th className="py-3 px-4">Pengguna</th>
                <th className="py-3 px-4">Modul</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center">
                      <div className="h-8 w-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin mb-3" />
                      <span>Memuat daftar role...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredRoles.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Tidak ada role yang cocok dengan pencarian.
                  </td>
                </tr>
              ) : (
                filteredRoles.map((role) => {
                  const isProtected = PROTECTED_CODES.has(role.kode_role);
                  return (
                    <tr key={role.id} className="hover:bg-slate-800/40 transition-colors group">
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-cyan-950/60 text-cyan-300 border border-cyan-800/50">
                          <Shield className="w-3 h-3" />
                          {role.kode_role}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold text-white">
                        <div className="flex items-center gap-2">
                          <span>{role.nama_role}</span>
                          {isProtected && (
                            <span
                              title="Role sistem bawaan"
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-800 text-slate-300 border border-slate-700"
                            >
                              <Lock className="w-2.5 h-2.5" />
                              Sistem
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-400 max-w-xs truncate">
                        {role.deskripsi || <span className="italic text-slate-600">-</span>}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 text-slate-300 font-medium">
                          <Users className="w-3.5 h-3.5 text-slate-500" />
                          {role.userCount}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 text-slate-300 font-medium">
                          <LayoutGrid className="w-3.5 h-3.5 text-slate-500" />
                          {role.moduleCount}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex justify-end gap-1">
                          <button
                            onClick={() => handleOpenModal(role)}
                            className="p-2 rounded-lg text-slate-400 hover:text-cyan-400 hover:bg-cyan-500/10 transition-colors cursor-pointer"
                            title="Edit Role"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          {!isProtected && (
                            <button
                              onClick={() => handleDelete(role)}
                              className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                              title="Hapus Role"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <h2 className="text-sm font-bold text-white">
                {editingRole ? "Edit Role" : "Tambah Role Baru"}
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1.5">
                  Kode Role <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  disabled={Boolean(editingRole && PROTECTED_CODES.has(editingRole.kode_role))}
                  placeholder="contoh: keuangan, teknik, pelayanan"
                  value={formData.kode_role}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      kode_role: e.target.value.toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_-]/g, ""),
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-950 text-white font-mono outline-none focus:border-cyan-500 disabled:opacity-50"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Huruf kecil, angka, underscore (`_`), atau strip (`-`).
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1.5">
                  Nama Role <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="contoh: Bagian Keuangan"
                  value={formData.nama_role}
                  onChange={(e) => setFormData((prev) => ({ ...prev, nama_role: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-950 text-white outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1.5">
                  Deskripsi (Opsional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Keterangan singkat hak akses role ini..."
                  value={formData.deskripsi}
                  onChange={(e) => setFormData((prev) => ({ ...prev, deskripsi: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-950 text-white outline-none focus:border-cyan-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? "Menyimpan..." : editingRole ? "Simpan Perubahan" : "Tambah Role"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

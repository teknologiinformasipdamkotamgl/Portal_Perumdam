"use client";

import { useState, useEffect } from "react";
import { Plus, Edit2, Trash2, Search, X, Users, Shield, CheckCircle2 } from "lucide-react";

type User = {
  id: number;
  id_pegawai: number | null;
  username: string;
  status: string;
  role: string;
  ruang: string | null;
};

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    username: "",
    password: "",
    role: "pegawai",
    status: "Aktif",
    id_pegawai: "",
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

  const fetchUsers = async () => {
    try {
      const [usersRes, rolesRes] = await Promise.all([
        fetch("/api/admin/users"),
        fetch("/api/admin/roles"),
      ]);
      if (usersRes.ok) {
        const data = await usersRes.json();
        setUsers(data);
      }
      if (rolesRes.ok) {
        const rolesData = await rolesRes.json();
        if (Array.isArray(rolesData) && rolesData.length > 0) {
          setAvailableRoles(rolesData);
        }
      }
    } catch (error) {
      console.error("Failed to fetch users", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleOpenModal = (user: User | null = null) => {
    if (user) {
      setCurrentUser(user);
      setFormData({
        username: user.username,
        password: "", // Kosongkan untuk edit kecuali jika ingin diganti
        role: user.role || "pegawai",
        status: user.status || "Aktif",
        id_pegawai: user.id_pegawai ? user.id_pegawai.toString() : "",
      });
    } else {
      setCurrentUser(null);
      setFormData({
        username: "",
        password: "",
        role: "pegawai",
        status: "Aktif",
        id_pegawai: "",
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const url = currentUser ? `/api/admin/users/${currentUser.id}` : "/api/admin/users";
      const method = currentUser ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        setIsModalOpen(false);
        fetchUsers();
      } else {
        const error = await res.json();
        alert(error.error || "Gagal menyimpan user");
      }
    } catch (error) {
      console.error("Submit error", error);
    }
  };

  const handleDelete = async (id: number) => {
    if (confirm("Apakah Anda yakin ingin menghapus akun user ini?")) {
      try {
        const res = await fetch(`/api/admin/users/${id}`, { method: "DELETE" });
        if (res.ok) fetchUsers();
      } catch (error) {
        console.error("Delete error", error);
      }
    }
  };

  const filteredUsers = users.filter((u) =>
    (u.username || "").toLowerCase().includes(search.toLowerCase()) ||
    (u.role || "").toLowerCase().includes(search.toLowerCase()) ||
    (u.id_pegawai?.toString() || "").includes(search)
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
            <Users className="w-6 h-6 text-cyan-400" />
            Manajemen Pengguna SSO
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Kelola data autentikasi, kredensial login, dan penetapan peran (role) pengguna Portal SSO
          </p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition-all shadow-lg shadow-cyan-500/20 active:scale-95 cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Tambah Pengguna</span>
        </button>
      </div>

      {/* Table Container */}
      <div className="bg-slate-900/90 rounded-2xl shadow-xl border border-slate-800 overflow-hidden">
        {/* Search Toolbar */}
        <div className="p-4 border-b border-slate-800 bg-slate-950/40">
          <div className="relative max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4" />
            <input
              type="text"
              placeholder="Cari username, role, atau ID Pegawai..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-800 bg-slate-950/80 text-white placeholder:text-slate-500 text-xs outline-none focus:border-cyan-500 transition-colors"
            />
          </div>
        </div>

        {/* Users Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-950/70 border-b border-slate-800 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">Username</th>
                <th className="py-3 px-4">Peran (Role)</th>
                <th className="py-3 px-4">Status Akun</th>
                <th className="py-3 px-4">ID Pegawai</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center">
                      <div className="h-8 w-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin mb-3" />
                      <span>Memuat data pengguna...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Tidak ada pengguna yang cocok dengan pencarian.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-slate-800/40 transition-colors group">
                    <td className="py-3 px-4 font-mono text-slate-500">#{user.id}</td>
                    <td className="py-3 px-4 font-bold text-white group-hover:text-cyan-300 transition-colors">
                      {user.username}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-md text-[11px] font-medium border capitalize ${
                          ["admin", "superadmin"].includes(user.role)
                            ? "bg-purple-950/60 text-purple-300 border-purple-800/50"
                            : user.role === "satpam"
                            ? "bg-amber-950/60 text-amber-300 border-amber-800/50"
                            : "bg-cyan-950/60 text-cyan-300 border-cyan-800/50"
                        }`}
                      >
                        {user.role}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                          user.status === "Aktif"
                            ? "bg-emerald-950/60 text-emerald-300 border-emerald-800/50"
                            : "bg-slate-800 text-slate-400 border-slate-700"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            user.status === "Aktif" ? "bg-emerald-400 animate-pulse" : "bg-slate-500"
                          }`}
                        />
                        {user.status || "Aktif"}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-400">
                      {user.id_pegawai ? (
                        `Pegawai #${user.id_pegawai}`
                      ) : (
                        <span className="text-slate-500 italic">Akun Sistem</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => handleOpenModal(user)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-slate-800 border border-transparent hover:border-slate-700 transition-all cursor-pointer"
                          title="Edit User"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(user.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/30 border border-transparent hover:border-rose-900/40 transition-all cursor-pointer"
                          title="Hapus User"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Edit / Tambah User */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-[#0f172a] border border-slate-800 text-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex justify-between items-center p-5 border-b border-slate-800 bg-slate-900/60">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                  <Users className="w-4 h-4" />
                </div>
                <h2 className="text-base font-bold text-white">
                  {currentUser ? "Edit Akun Pengguna" : "Tambah Pengguna Baru"}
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
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Username</label>
                <input
                  type="text"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-500 transition-colors disabled:opacity-50"
                  required
                  disabled={!!currentUser}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Kata Sandi{" "}
                  {currentUser && (
                    <span className="text-slate-500 font-normal">(Kosongkan jika tidak diubah)</span>
                  )}
                </label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-500 transition-colors"
                  required={!currentUser}
                  placeholder={currentUser ? "••••••••" : "Masukkan kata sandi"}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Peran (Role)</label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-sm text-white outline-none focus:border-cyan-500 transition-colors capitalize"
                  >
                    {availableRoles.map((r) => (
                      <option key={r.kode_role} value={r.kode_role}>
                        {r.nama_role} ({r.kode_role})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Status Akun</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-sm text-white outline-none focus:border-cyan-500 transition-colors"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Nonaktif">Nonaktif</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  ID Pegawai Terkait <span className="text-slate-500 font-normal">(Opsional)</span>
                </label>
                <input
                  type="number"
                  value={formData.id_pegawai}
                  onChange={(e) => setFormData({ ...formData, id_pegawai: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-500 transition-colors font-mono"
                  placeholder="Contoh: 21"
                />
              </div>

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
                  Simpan Pengguna
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

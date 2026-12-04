'use client';

import React, { useState, useEffect } from 'react';
import { withBasePath } from '@/lib/urls';
import {
  Users,
  UserPlus,
  Shield,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  Search,
  Filter,
  Loader2,
  Building2,
  FileSignature,
  KeyRound,
  X,
  Check,
  RefreshCw,
  Database,
  UserCheck,
} from 'lucide-react';
import {
  ROLE_DESCRIPTIONS,
  ROLE_PERMISSIONS,
  Permission,
} from '@/lib/rbac';
import { Role } from '@prisma/client';

interface UserItem {
  id: string;
  name: string;
  email: string;
  role: Role;
  department: string | null;
  isActive: boolean;
  createdAt: string;
  _count: {
    signers: number;
    auditLogs: number;
  };
}

interface PegawaiKepItem {
  id: number;
  nik: string | null;
  nama: string;
  jabatan: string;
  bagian: string;
  email: string;
  suggestedRole: Role;
  isSynced: boolean;
}

const PERMISSION_LABELS: Record<Permission, string> = {
  MANAGE_USERS: 'Kelola Pengguna & RBAC',
  INITIATE_DOCUMENT: 'Inisiasi Dokumen Baru',
  SIGN_DOCUMENT: 'Tanda Tangani Dokumen',
  REJECT_DOCUMENT: 'Tolak / Batalkan Dokumen',
  VIEW_ALL_DOCUMENTS: 'Visibilitas Dokumen Global',
  VIEW_AUDIT_TRAIL: 'Akses Sertifikat & Audit Log',
  DELETE_DOCUMENT: 'Hapus Draf Dokumen',
};

export default function UserManagementPage() {
  const [currentUser, setCurrentUser] = useState<{ role: Role } | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<string>('ALL');

  // Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);

  // Form State
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formRole, setFormRole] = useState<Role>(Role.STAFF);
  const [formDepartment, setFormDepartment] = useState('');
  const [formIsActive, setFormIsActive] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  // Kepegawaian Integration State
  const [pegawaiList, setPegawaiList] = useState<PegawaiKepItem[]>([]);
  const [loadingPegawai, setLoadingPegawai] = useState(false);
  const [selectedPegawaiId, setSelectedPegawaiId] = useState<string>('');
  const [pegawaiSearchQuery, setPegawaiSearchQuery] = useState('');
  const [addMode, setAddMode] = useState<'KEPEGAWAIAN' | 'MANUAL'>('KEPEGAWAIAN');

  const handleSyncPejabat = async () => {
    try {
      setIsSyncing(true);
      const res = await fetch(withBasePath('/api/pejabat'), { method: 'POST' });
      const json = await res.json();
      if (json.success) {
        alert(json.message || 'Data pejabat berhasil disinkronkan!');
        fetchUsers();
      } else {
        alert('Gagal sinkron: ' + (json.error || 'Terjadi kesalahan'));
      }
    } catch (err: any) {
      alert('Error sinkron: ' + err.message);
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    fetch(withBasePath('/api/auth/me'))
      .then((res) => res.json())
      .then((res) => {
        if (res.success && res.user) {
          setCurrentUser(res.user);
        }
      })
      .finally(() => setAuthChecked(true));
  }, []);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search) params.append('q', search);
      if (selectedRoleFilter !== 'ALL') params.append('role', selectedRoleFilter);

      const res = await fetch(withBasePath(`/api/users?${params.toString()}`));
      const data = await res.json();
      if (data.success) {
        setUsers(data.data);
      }
    } catch (err) {
      console.error('Gagal mengambil daftar pengguna:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [search, selectedRoleFilter]);

  const handleOpenAddModal = async () => {
    setFormName('');
    setFormEmail('');
    setFormRole(Role.STAFF);
    setFormDepartment('');
    setSelectedPegawaiId('');
    setPegawaiSearchQuery('');
    setAddMode('KEPEGAWAIAN');
    setFormIsActive(true);
    setIsAddModalOpen(true);

    if (pegawaiList.length === 0) {
      try {
        setLoadingPegawai(true);
        const res = await fetch(withBasePath('/api/pejabat?filter=all'));
        const data = await res.json();
        if (data.success && Array.isArray(data.data)) {
          setPegawaiList(data.data);
        }
      } catch (err) {
        console.error('Gagal mengambil data pegawai kepegawaian:', err);
      } finally {
        setLoadingPegawai(false);
      }
    }
  };

  const handleSelectPegawai = (idStr: string) => {
    setSelectedPegawaiId(idStr);
    if (!idStr) {
      setFormName('');
      setFormEmail('');
      setFormRole(Role.STAFF);
      setFormDepartment('');
      return;
    }
    const found = pegawaiList.find((p) => String(p.id) === idStr);
    if (found) {
      setFormName(found.nama);
      setFormEmail(found.email);
      setFormRole(found.suggestedRole);
      setFormDepartment(found.bagian);
    }
  };

  const filteredPegawaiList = pegawaiList.filter((p) => {
    if (!pegawaiSearchQuery.trim()) return true;
    const q = pegawaiSearchQuery.toLowerCase();
    return (
      p.nama.toLowerCase().includes(q) ||
      (p.nik && p.nik.toLowerCase().includes(q)) ||
      p.jabatan.toLowerCase().includes(q) ||
      p.bagian.toLowerCase().includes(q)
    );
  });

  const selectedPegawai = pegawaiList.find((p) => String(p.id) === selectedPegawaiId);

  const handleOpenEditModal = (user: UserItem) => {
    setEditingUser(user);
    setFormName(user.name);
    setFormEmail(user.email);
    setFormRole(user.role);
    setFormDepartment(user.department || '');
    setFormIsActive(user.isActive);
    setIsEditModalOpen(true);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSubmitting(true);
      const res = await fetch(withBasePath('/api/users'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formName,
          email: formEmail,
          role: formRole,
          department: formDepartment,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setIsAddModalOpen(false);
        await fetchUsers();
      } else {
        alert(`Gagal: ${data.error}`);
      }
    } catch (err) {
      console.error(err);
      alert('Terjadi kesalahan koneksi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    try {
      setIsSubmitting(true);
      const res = await fetch(withBasePath(`/api/users/${editingUser.id}`), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formName,
          email: formEmail,
          role: formRole,
          department: formDepartment,
          isActive: formIsActive,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setIsEditModalOpen(false);
        setEditingUser(null);
        await fetchUsers();
      } else {
        alert(`Gagal: ${data.error}`);
      }
    } catch (err) {
      console.error(err);
      alert('Terjadi kesalahan koneksi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteUser = async (user: UserItem) => {
    if (
      !confirm(
        `Apakah Anda yakin ingin menghapus / menonaktifkan pengguna "${user.name}"?`
      )
    ) {
      return;
    }

    try {
      const res = await fetch(withBasePath(`/api/users/${user.id}`), {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        alert(data.message);
        await fetchUsers();
      } else {
        alert(`Gagal: ${data.error}`);
      }
    } catch (err) {
      console.error(err);
      alert('Terjadi kesalahan koneksi.');
    }
  };

  if (authChecked && currentUser && currentUser.role !== Role.ADMIN) {
    return (
      <div className="max-w-lg mx-auto my-12 bg-white p-8 rounded-2xl border border-rose-200 text-center space-y-4 shadow-sm">
        <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <Shield className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Akses Terbatas (RBAC)</h2>
        <p className="text-xs text-slate-500 leading-relaxed">
          Halaman Manajemen Pengguna hanya dapat diakses oleh akun dengan wewenang <strong>ADMIN</strong>. Peran Anda saat ini adalah <strong>{currentUser.role}</strong>.
        </p>
        <div className="pt-2">
          <a
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition-colors"
          >
            Kembali ke Dashboard
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Header Banner */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold px-2 py-0.5 bg-blue-100 text-blue-800 rounded-full uppercase tracking-wider">
              Sistem Keamanan & Otorisasi
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            Manajemen Pengguna & Hak Akses (RBAC)
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Kelola data staf internal, departemen, serta pembagian peran dan wewenang persetujuan dokumen.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSyncPejabat}
            disabled={isSyncing}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs sm:text-sm rounded-xl shadow-sm transition-all disabled:opacity-50"
            title="Ambil dan perbarui data pejabat dari database kepegawaian"
          >
            {isSyncing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            <span>{isSyncing ? 'Menyinkronkan...' : 'Tarik Pejabat Kepegawaian'}</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs sm:text-sm rounded-xl shadow-sm transition-all"
          >
            <UserPlus className="w-4 h-4" />
            <span>Tambah Pengguna Baru</span>
          </button>
        </div>
      </div>

      {/* Matriks Peran & Hak Akses (RBAC Matrix Overview) */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-blue-600" />
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
            Matriks Wewenang & Hak Akses (Role-Based Access Control)
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {(Object.keys(ROLE_DESCRIPTIONS) as Role[]).map((r) => {
            const roleInfo = ROLE_DESCRIPTIONS[r];
            const permissions = ROLE_PERMISSIONS[r];

            return (
              <div
                key={r}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-900">{r}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${roleInfo.badgeColor}`}
                    >
                      {roleInfo.label.split('/')[0].trim()}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                    {roleInfo.description}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-200/80 space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Hak Akses:
                  </span>
                  {permissions.map((perm) => (
                    <div
                      key={perm}
                      className="flex items-center gap-1.5 text-[11px] text-slate-700 font-medium"
                    >
                      <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                      <span>{PERMISSION_LABELS[perm]}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Daftar Pengguna */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Toolbar Pencarian & Filter */}
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, email, departemen..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto">
            <span className="text-xs text-slate-400 font-medium mr-1 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5" /> Filter:
            </span>
            {['ALL', 'ADMIN', 'DIRECTOR', 'MANAGER', 'ASST_MANAGER', 'UNIT_HEAD', 'STAFF'].map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => setSelectedRoleFilter(role)}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                  selectedRoleFilter === role
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200'
                }`}
              >
                {role}
              </button>
            ))}
          </div>
        </div>

        {/* Tabel Data User */}
        {loading ? (
          <div className="p-16 flex flex-col items-center justify-center text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600 mb-2" />
            <span className="text-xs">Memuat daftar pengguna...</span>
          </div>
        ) : users.length === 0 ? (
          <div className="p-16 text-center text-slate-500">
            <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold">Tidak ada pengguna ditemukan</p>
            <p className="text-xs text-slate-400 mt-0.5">
              Sesuaikan kata kunci pencarian atau filter peran Anda.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/70 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-3.5 pl-6">Pengguna</th>
                  <th className="p-3.5">Peran / Role</th>
                  <th className="p-3.5">Departemen</th>
                  <th className="p-3.5">Status Akun</th>
                  <th className="p-3.5">Aktivitas Tanda Tangan</th>
                  <th className="p-3.5 pr-6 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((user) => {
                  const roleInfo = ROLE_DESCRIPTIONS[user.role];

                  return (
                    <tr key={user.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="p-3.5 pl-6">
                        <div className="font-bold text-slate-900 text-sm">
                          {user.name}
                        </div>
                        <div className="text-slate-400 font-mono text-[11px]">
                          {user.email}
                        </div>
                      </td>

                      <td className="p-3.5">
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${roleInfo.badgeColor}`}
                        >
                          {user.role}
                        </span>
                      </td>

                      <td className="p-3.5 text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-slate-400" />
                          <span>{user.department || '-'}</span>
                        </div>
                      </td>

                      <td className="p-3.5">
                        {user.isActive ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Aktif
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full">
                            <XCircle className="w-3 h-3 text-slate-400" />
                            Nonaktif
                          </span>
                        )}
                      </td>

                      <td className="p-3.5 text-slate-500">
                        <div className="flex items-center gap-1">
                          <FileSignature className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            {user._count.signers} Penugasan ({user._count.auditLogs} Log)
                          </span>
                        </div>
                      </td>

                      <td className="p-3.5 pr-6 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(user)}
                            title="Edit Pengguna"
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(user)}
                            title="Hapus / Nonaktifkan"
                            className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ================= MODAL TAMBAH PENGGUNA ================= */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-200 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 leading-tight">
                    Tambah Pengguna TTE
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Pilih pegawai dari database kepegawaian atau input data baru
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-6 space-y-4 overflow-y-auto flex-1">
              {/* Pilihan Sumber Data: Kepegawaian vs Manual */}
              <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setAddMode('KEPEGAWAIAN')}
                  className={`flex-1 py-1.5 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                    addMode === 'KEPEGAWAIAN'
                      ? 'bg-white text-blue-700 shadow-xs font-bold'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>Ambil Dari Kepegawaian ({pegawaiList.length > 0 ? `${pegawaiList.length} Pegawai` : '...'})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddMode('MANUAL');
                    setSelectedPegawaiId('');
                  }}
                  className={`flex-1 py-1.5 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                    addMode === 'MANUAL'
                      ? 'bg-white text-blue-700 shadow-xs font-bold'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Input Manual</span>
                </button>
              </div>

              {/* Selector Kepegawaian */}
              {addMode === 'KEPEGAWAIAN' && (
                <div className="space-y-2.5 p-3.5 bg-blue-50/70 border border-blue-200/80 rounded-xl">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-blue-900">
                      Pilih Pegawai Perumdam
                    </label>
                    <span className="text-[10px] text-blue-600 font-medium">
                      Otomatis mengisi nama, email, jabatan, dan role
                    </span>
                  </div>

                  {loadingPegawai ? (
                    <div className="flex items-center gap-2 text-xs text-blue-600 py-3 justify-center">
                      <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                      <span>Menghubungkan ke database kepegawaian...</span>
                    </div>
                  ) : (
                    <>
                      {/* Search Filter Pegawai */}
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                        <input
                          type="text"
                          value={pegawaiSearchQuery}
                          onChange={(e) => setPegawaiSearchQuery(e.target.value)}
                          placeholder="Cari nama, NIK, atau divisi pegawai..."
                          className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-blue-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>

                      {/* Dropdown Select Pegawai */}
                      <select
                        value={selectedPegawaiId}
                        onChange={(e) => handleSelectPegawai(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-blue-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                      >
                        <option value="">-- Pilih Pegawai ({filteredPegawaiList.length} Ditemukan) --</option>
                        {filteredPegawaiList.map((p) => {
                          const isAlreadyUser = users.some((u) => u.email.toLowerCase() === p.email.toLowerCase()) || p.isSynced;
                          return (
                            <option key={p.id} value={p.id} disabled={isAlreadyUser}>
                              {p.nama} &bull; {p.nik ? `NIK: ${p.nik}` : 'Tanpa NIK'} &bull; {p.jabatan} {isAlreadyUser ? '✓ (Sudah Terdaftar)' : ''}
                            </option>
                          );
                        })}
                      </select>

                      {/* Info Pegawai Terpilih */}
                      {selectedPegawai && (
                        <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs space-y-0.5 animate-in fade-in">
                          <div className="font-bold text-emerald-900 flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Pegawai: {selectedPegawai.nama}</span>
                          </div>
                          <p className="text-[11px] text-emerald-700">
                            Jabatan: <b>{selectedPegawai.jabatan}</b> &bull; Divisi: <b>{selectedPegawai.bagian}</b>
                          </p>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Form Input Detail Akun */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Contoh: Rian Anggara"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Alamat Email Internal
                </label>
                <input
                  type="email"
                  required
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  placeholder="rian@internal.corp"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Peran / Wewenang (RBAC Role)
                </label>
                <select
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value as Role)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                >
                  <option value={Role.STAFF}>STAFF (Inisiator Dokumen)</option>
                  <option value={Role.UNIT_HEAD}>UNIT_HEAD (Kepala Unit / Ka. Unit)</option>
                  <option value={Role.ASST_MANAGER}>ASST_MANAGER (Asisten Manajer / Peninjau Teknis)</option>
                  <option value={Role.MANAGER}>MANAGER (Peninjau / Persetujuan Tahap 1)</option>
                  <option value={Role.DIRECTOR}>DIRECTOR (Pengesah Akhir Tahap 2)</option>
                  <option value={Role.ADMIN}>ADMIN (Administrator Sistem Global)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Departemen / Divisi
                </label>
                <input
                  type="text"
                  value={formDepartment}
                  onChange={(e) => setFormDepartment(e.target.value)}
                  placeholder="Contoh: Legal & Compliance"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                />
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-500 leading-relaxed">
                <span className="font-semibold text-slate-700">Catatan Kredensial:</span> Kata sandi awal otomatis diatur ke <code className="bg-slate-200/80 px-1 py-0.5 rounded text-slate-800 font-mono">password123</code>. Pengguna dapat mengubah kata sandi mandiri melalui menu profil setelah login.
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !formName.trim() || !formEmail.trim()}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:pointer-events-none rounded-lg shadow-sm transition-all"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Simpan & Aktifkan Pengguna</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL EDIT PENGGUNA ================= */}
      {isEditModalOpen && editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-200">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
              <h3 className="text-sm font-bold text-slate-900">
                Ubah Data Pengguna & Role
              </h3>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateUser} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Alamat Email
                </label>
                <input
                  type="email"
                  required
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Peran (RBAC Role)
                </label>
                <select
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value as Role)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value={Role.STAFF}>STAFF (Inisiator Dokumen)</option>
                  <option value={Role.UNIT_HEAD}>UNIT_HEAD (Kepala Unit / Ka. Unit)</option>
                  <option value={Role.ASST_MANAGER}>ASST_MANAGER (Asisten Manajer / Peninjau Teknis)</option>
                  <option value={Role.MANAGER}>MANAGER (Peninjau / Persetujuan Tahap 1)</option>
                  <option value={Role.DIRECTOR}>DIRECTOR (Pengesah Akhir Tahap 2)</option>
                  <option value={Role.ADMIN}>ADMIN (Administrator Sistem Global)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Departemen
                </label>
                <input
                  type="text"
                  value={formDepartment}
                  onChange={(e) => setFormDepartment(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isActiveCheck"
                  checked={formIsActive}
                  onChange={(e) => setFormIsActive(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="isActiveCheck" className="text-xs font-semibold text-slate-700">
                  Akun Aktif (Dapat menandatangani dan menginisiasi dokumen)
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Perbarui Pengguna
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}


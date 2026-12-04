"use client";

import { useState, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createPegawai, updatePegawai, resetPegawaiPassword } from "@/app/actions/pegawai";
import { withBasePath } from "@/lib/urls";
import {
  Save,
  ArrowLeft,
  Upload,
  User,
  Building2,
  Briefcase,
  MapPin,
  Clock,
  Calendar,
  GraduationCap,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Info,
  Shield,
  Heart,
  Home,
  KeyRound,
  Eye,
  EyeOff,
  Copy,
  Check,
  Lock,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";

type Bagian = { id: number; bagian: string; is_deleted: boolean };
type Jabatan = { id: number; jabatan: string | null; id_bagian: number | null; is_deleted: boolean };
type Lokasi = { id: number; nama_lokasi: string };
type TipeJadwal = { id: number; nama_tipe: string; deskripsi?: string };

type PegawaiFormClientProps = {
  initialData: any;
  isEdit: boolean;
  userAccount?: { id: number; username: string; role: string; status: string } | null;
  bagians: Bagian[];
  jabatans: Jabatan[];
  lokasis: Lokasi[];
  tipeJadwals: TipeJadwal[];
};

export default function PegawaiFormClient({
  initialData,
  isEdit,
  userAccount,
  bagians,
  jabatans,
  lokasis,
  tipeJadwals,
}: PegawaiFormClientProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // State Akun SSO & Reset Password
  const [currentUserAccount, setCurrentUserAccount] = useState(userAccount || null);
  const [showResetForm, setShowResetForm] = useState(false);
  const [resetMode, setResetMode] = useState<"nik" | "default" | "custom">("nik");
  const [customPassword, setCustomPassword] = useState("");
  const [showPasswordText, setShowPasswordText] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetSuccessMsg, setResetSuccessMsg] = useState("");
  const [resetErrorMsg, setResetErrorMsg] = useState("");
  const [generatedPassword, setGeneratedPassword] = useState("");
  const [copied, setCopied] = useState(false);

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!initialData?.id) return;

    if (resetMode === "custom" && customPassword.trim().length < 6) {
      setResetErrorMsg("Password kustom minimal harus 6 karakter.");
      return;
    }

    setResetLoading(true);
    setResetSuccessMsg("");
    setResetErrorMsg("");

    const res = await resetPegawaiPassword({
      id_pegawai: initialData.id,
      mode: resetMode,
      customPassword: customPassword.trim(),
    });

    setResetLoading(false);

    if (res.success) {
      setResetSuccessMsg(res.message);
      setGeneratedPassword(res.newPassword || "");
      setCurrentUserAccount((prev: any) => ({
        ...(prev || {}),
        username: res.username || prev?.username || formData.nik,
        status: "Aktif",
        role: prev?.role || "pegawai",
      }));
      setCustomPassword("");
    } else {
      setResetErrorMsg(res.message);
    }
  };

  const handleCopyCredentials = () => {
    const uname = currentUserAccount?.username || formData.nik;
    const textToCopy = `Username: ${uname}\nPassword: ${generatedPassword}`;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const [formData, setFormData] = useState({
    nik: initialData?.nik || "",
    nama: initialData?.nama || "",
    alamat: initialData?.alamat || "",
    ttl: initialData?.ttl || "",
    lahir: initialData?.lahir || "",
    mulai_kerja: initialData?.mulai_kerja || "",
    pensiun: initialData?.pensiun || "",
    agama: initialData?.agama || "Islam",
    pendidikan: initialData?.pendidikan || "S1",
    golongan: initialData?.golongan || "",
    gol_dar: initialData?.gol_dar || "-",
    bagian: initialData?.bagian || "",
    jabatan: initialData?.jabatan || "",
    id_bagian: initialData?.id_bagian ?? (bagians[0]?.id || null),
    id_jabatan: initialData?.id_jabatan ?? null,
    lokasi_presensi: initialData?.lokasi_presensi || (lokasis[0]?.nama_lokasi || ""),
    id_lokasi: initialData?.id_lokasi ?? (lokasis[0]?.id || null),
    tipe_jadwal: initialData?.tipe_jadwal || "Kantor",
    id_tipe_jadwal: initialData?.id_tipe_jadwal ?? 1,
    foto: initialData?.foto || "",
    ruang: initialData?.ruang || "",
  });

  const [photoPreview, setPhotoPreview] = useState<string>(
    initialData?.foto ? withBasePath(`/foto_pegawai/${initialData.foto}`) : ""
  );

  // Auto calculate pensiun = lahir + 56 tahun
  const handleLahirChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const lahirVal = e.target.value;
    setFormData((prev) => {
      let pensiunVal = prev.pensiun;
      if (lahirVal) {
        try {
          const parts = lahirVal.split("-");
          if (parts.length === 3) {
            const birthYear = parseInt(parts[0], 10);
            if (!isNaN(birthYear)) {
              const pensiunYear = birthYear + 56;
              pensiunVal = `${pensiunYear}-${parts[1]}-${parts[2]}`;
            }
          }
        } catch {
          // ignore
        }
      }
      return { ...prev, lahir: lahirVal, pensiun: pensiunVal };
    });
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleBagianChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedId = e.target.value ? parseInt(e.target.value, 10) : null;
    const selectedBagian = bagians.find((b) => b.id === selectedId);

    setFormData((prev) => ({
      ...prev,
      id_bagian: selectedId,
      bagian: selectedBagian ? selectedBagian.bagian : "",
      id_jabatan: null,
      jabatan: "",
    }));
  };

  const handleJabatanChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedId = e.target.value ? parseInt(e.target.value, 10) : null;
    const selectedJabatan = jabatans.find((j) => j.id === selectedId);

    setFormData((prev) => ({
      ...prev,
      id_jabatan: selectedId,
      jabatan: selectedJabatan?.jabatan || "",
    }));
  };

  const handleLokasiChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedId = e.target.value ? parseInt(e.target.value, 10) : null;
    const selectedLokasi = lokasis.find((l) => l.id === selectedId);

    setFormData((prev) => ({
      ...prev,
      id_lokasi: selectedId,
      lokasi_presensi: selectedLokasi ? selectedLokasi.nama_lokasi : e.target.value,
    }));
  };

  const handleTipeJadwalChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedId = e.target.value ? parseInt(e.target.value, 10) : null;
    const selectedTipe = tipeJadwals.find((t) => t.id === selectedId);

    setFormData((prev) => ({
      ...prev,
      id_tipe_jadwal: selectedId,
      tipe_jadwal: selectedTipe ? selectedTipe.nama_tipe : e.target.value,
    }));
  };

  // Filter jabatan based on selected bagian
  const availableJabatans = useMemo(() => {
    if (!formData.id_bagian) return jabatans;
    const filtered = jabatans.filter(
      (j) => j.id_bagian === formData.id_bagian || !j.id_bagian
    );
    return filtered.length > 0 ? filtered : jabatans;
  }, [formData.id_bagian, jabatans]);

  // Handle Photo Upload
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/jpg", "image/webp"].includes(file.type)) {
      setError("Hanya format JPG, JPEG, PNG, dan WebP yang diizinkan!");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Ukuran foto maksimal 5MB!");
      return;
    }

    try {
      setUploadingPhoto(true);
      setError("");

      const previewUrl = URL.createObjectURL(file);
      setPhotoPreview(previewUrl);

      const data = new FormData();
      data.append("file", file);
      data.append("nik", formData.nik || "pegawai");

      const res = await fetch(withBasePath("/api/admin/pegawai/upload-foto"), {
        method: "POST",
        body: data,
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Gagal mengunggah foto");
      }

      setFormData((prev) => ({ ...prev, foto: json.filename }));
      setPhotoPreview(withBasePath(json.url));
    } catch (err: any) {
      setError(err?.message || "Gagal mengunggah foto");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!formData.nik.trim()) {
      setError("NIK wajib diisi.");
      return;
    }

    if (formData.nik.trim().length > 7) {
      setError("NIK tidak boleh lebih dari 7 karakter.");
      return;
    }

    if (!formData.nama.trim()) {
      setError("Nama lengkap pegawai wajib diisi.");
      return;
    }

    setLoading(true);

    try {
      let res;
      if (isEdit) {
        res = await updatePegawai(initialData.id, formData);
      } else {
        res = await createPegawai(formData);
      }

      if (res.success) {
        setSuccess(res.message);
        setTimeout(() => {
          router.push("/admin/pegawai");
          router.refresh();
        }, 1000);
      } else {
        setError(res.message);
      }
    } catch (err: any) {
      setError("Terjadi kesalahan sistem saat menyimpan data.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Alert Notifications */}
      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center gap-3 animate-in fade-in">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm flex items-center gap-3 animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Top Profile Summary & Photo Card */}
      <div
        className="rounded-2xl p-6 border shadow-sm transition-colors"
        style={{
          background: "var(--bg-surface)",
          borderColor: "var(--border)",
        }}
      >
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
          {/* Avatar Photo Box - Fixed Controlled Dimensions */}
          <div className="flex flex-col items-center shrink-0">
            <div
              className="relative rounded-2xl overflow-hidden border-2 shadow-inner group flex items-center justify-center transition-all"
              style={{
                width: "130px",
                height: "165px",
                maxWidth: "130px",
                maxHeight: "165px",
                borderColor: photoPreview ? "var(--accent)" : "var(--border)",
                background: "var(--bg-card)",
              }}
            >
              {photoPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={photoPreview}
                  alt={formData.nama || "Foto Pegawai"}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    display: "block",
                  }}
                />
              ) : (
                <div className="text-center p-3 text-[var(--text-muted)]">
                  <User className="w-10 h-10 mx-auto mb-1 opacity-60" />
                  <span className="text-[11px] block font-medium">Tanpa Foto</span>
                </div>
              )}

              {uploadingPhoto && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                  <div className="w-6 h-6 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin"></div>
                </div>
              )}
            </div>

            <input
              type="file"
              ref={fileInputRef}
              onChange={handlePhotoUpload}
              accept="image/jpeg,image/png,image/jpg,image/webp"
              className="hidden"
            />

            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors hover:border-cyan-400"
              style={{
                background: "var(--bg-card)",
                borderColor: "var(--border)",
                color: "var(--text-secondary)",
              }}
            >
              <Upload className="w-3.5 h-3.5 text-cyan-400" />
              {uploadingPhoto ? "Mengunggah..." : photoPreview ? "Ubah Foto" : "Unggah Foto"}
            </button>
            <span className="text-[10px] text-[var(--text-muted)] mt-1">Maks. 5MB (JPG/PNG)</span>
          </div>

          {/* Quick Header Fields (Nama, NIK, Bagian, Jabatan) */}
          <div className="flex-1 w-full space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              {/* NIK */}
              <div className="sm:col-span-4">
                <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text-secondary)" }}>
                  NIK (Nomor Induk Karyawan) <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  name="nik"
                  required
                  maxLength={7}
                  value={formData.nik}
                  onChange={handleChange}
                  placeholder="Contoh: 9302257"
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-mono transition-colors focus:ring-1 focus:ring-cyan-500"
                  style={{
                    background: "var(--bg-card)",
                    borderColor: "var(--border)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>

              {/* Nama Lengkap */}
              <div className="sm:col-span-8">
                <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text-secondary)" }}>
                  Nama Lengkap &amp; Gelar <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  name="nama"
                  required
                  value={formData.nama}
                  onChange={handleChange}
                  placeholder="Contoh: TITUS WAHYU TRIPRIYANTO, S.Kom."
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-medium transition-colors focus:ring-1 focus:ring-cyan-500"
                  style={{
                    background: "var(--bg-card)",
                    borderColor: "var(--border)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Bagian / Divisi */}
              <div>
                <label className="block text-xs font-semibold mb-1.5 flex items-center gap-1.5" style={{ color: "var(--text-secondary)" }}>
                  <Building2 className="w-3.5 h-3.5 text-cyan-400" /> Divisi / Bagian <span className="text-red-400">*</span>
                </label>
                <select
                  name="id_bagian"
                  value={formData.id_bagian ?? ""}
                  onChange={handleBagianChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm transition-colors focus:ring-1 focus:ring-cyan-500"
                  style={{
                    background: "var(--bg-card)",
                    borderColor: "var(--border)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="">-- Pilih Bagian / Divisi --</option>
                  {bagians.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.bagian}
                    </option>
                  ))}
                </select>
              </div>

              {/* Jabatan */}
              <div>
                <label className="block text-xs font-semibold mb-1.5 flex items-center gap-1.5" style={{ color: "var(--text-secondary)" }}>
                  <Briefcase className="w-3.5 h-3.5 text-amber-400" /> Jabatan <span className="text-red-400">*</span>
                </label>
                <select
                  name="id_jabatan"
                  value={formData.id_jabatan ?? ""}
                  onChange={handleJabatanChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm transition-colors focus:ring-1 focus:ring-cyan-500"
                  style={{
                    background: "var(--bg-card)",
                    borderColor: "var(--border)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="">-- Pilih Jabatan --</option>
                  {availableJabatans.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.jabatan}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2 Column Details: Penugasan Presensi & Data Personal */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Kolom 1: Konfigurasi Presensi & Jadwal Kerja */}
        <div
          className="rounded-2xl p-6 border shadow-sm transition-colors space-y-4"
          style={{
            background: "var(--bg-surface)",
            borderColor: "var(--border)",
          }}
        >
          <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: "var(--border)" }}>
            <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
              <Clock className="w-4 h-4 text-emerald-400" /> Pengaturan Presensi &amp; Jam Kerja
            </h3>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-semibold">
              Sistem Absensi
            </span>
          </div>

          {/* Titik Lokasi Presensi */}
          <div>
            <label className="block text-xs font-semibold mb-1.5 flex items-center gap-1.5" style={{ color: "var(--text-secondary)" }}>
              <MapPin className="w-3.5 h-3.5 text-cyan-400" /> Titik Lokasi Presensi
            </label>
            <select
              name="id_lokasi"
              value={formData.id_lokasi ?? ""}
              onChange={handleLokasiChange}
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm transition-colors focus:ring-1 focus:ring-cyan-500"
              style={{
                background: "var(--bg-card)",
                borderColor: "var(--border)",
                color: "var(--text-primary)",
              }}
            >
              <option value="">-- Pilih Lokasi Presensi --</option>
              {lokasis.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nama_lokasi}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[var(--text-muted)] mt-1">
              Pegawai hanya dapat melakukan presensi GPS pada radius lokasi ini.
            </p>
          </div>

          {/* Tipe Jam Kerja / Jadwal */}
          <div>
            <label className="block text-xs font-semibold mb-1.5 flex items-center gap-1.5" style={{ color: "var(--text-secondary)" }}>
              <Clock className="w-3.5 h-3.5 text-amber-400" /> Tipe Jam Kerja / Jadwal
            </label>
            <select
              name="id_tipe_jadwal"
              value={formData.id_tipe_jadwal ?? ""}
              onChange={handleTipeJadwalChange}
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm transition-colors focus:ring-1 focus:ring-cyan-500"
              style={{
                background: "var(--bg-card)",
                borderColor: "var(--border)",
                color: "var(--text-primary)",
              }}
            >
              <option value="">-- Pilih Tipe Jadwal --</option>
              {tipeJadwals.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nama_tipe} {t.deskripsi ? `(${t.deskripsi})` : ""}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[var(--text-muted)] mt-1">
              Menentukan aturan jam datang, pulang, dan perhitungan keterlambatan.
            </p>
          </div>

          {/* Ruang Kerja */}
          <div>
            <label className="block text-xs font-semibold mb-1.5 flex items-center gap-1.5" style={{ color: "var(--text-secondary)" }}>
              <Home className="w-3.5 h-3.5 text-violet-400" /> Ruang Kerja Kantor
            </label>
            <input
              type="text"
              name="ruang"
              value={formData.ruang}
              onChange={handleChange}
              placeholder="Contoh: 21, R1, TU"
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm transition-colors focus:ring-1 focus:ring-cyan-500"
              style={{
                background: "var(--bg-card)",
                borderColor: "var(--border)",
                color: "var(--text-primary)",
              }}
            />
          </div>
        </div>

        {/* Kolom 2: Masa Kerja & Pensiun */}
        <div
          className="rounded-2xl p-6 border shadow-sm transition-colors space-y-4"
          style={{
            background: "var(--bg-surface)",
            borderColor: "var(--border)",
          }}
        >
          <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: "var(--border)" }}>
            <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
              <Calendar className="w-4 h-4 text-amber-400" /> Masa Pengabdian &amp; Pensiun
            </h3>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 font-semibold">
              Ketenagakerjaan
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Tempat Lahir */}
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text-secondary)" }}>
                Tempat Lahir
              </label>
              <input
                type="text"
                name="ttl"
                value={formData.ttl}
                onChange={handleChange}
                placeholder="Contoh: Magelang"
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm transition-colors focus:ring-1 focus:ring-cyan-500"
                style={{
                  background: "var(--bg-card)",
                  borderColor: "var(--border)",
                  color: "var(--text-primary)",
                }}
              />
            </div>

            {/* Tanggal Lahir */}
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text-secondary)" }}>
                Tanggal Lahir
              </label>
              <input
                type="date"
                name="lahir"
                value={formData.lahir}
                onChange={handleLahirChange}
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm transition-colors focus:ring-1 focus:ring-cyan-500"
                style={{
                  background: "var(--bg-card)",
                  borderColor: "var(--border)",
                  color: "var(--text-primary)",
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Tanggal Mulai Kerja (TMT) */}
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text-secondary)" }}>
                Awal Kerja / TMT Masuk
              </label>
              <input
                type="date"
                name="mulai_kerja"
                value={formData.mulai_kerja}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm transition-colors focus:ring-1 focus:ring-cyan-500"
                style={{
                  background: "var(--bg-card)",
                  borderColor: "var(--border)",
                  color: "var(--text-primary)",
                }}
              />
            </div>

            {/* Perkiraan Tanggal Pensiun */}
            <div>
              <label className="block text-xs font-semibold mb-1.5 flex items-center justify-between" style={{ color: "var(--text-secondary)" }}>
                <span>Perkiraan Pensiun</span>
                <span className="text-[10px] text-cyan-400 font-normal">Auto: Lahir + 56 Th</span>
              </label>
              <input
                type="date"
                name="pensiun"
                value={formData.pensiun}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm transition-colors focus:ring-1 focus:ring-cyan-500"
                style={{
                  background: "var(--bg-card)",
                  borderColor: "var(--border)",
                  color: "var(--text-primary)",
                }}
              />
            </div>
          </div>

          {/* Alamat Tempat Tinggal */}
          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text-secondary)" }}>
              Alamat Domisili Lengkap
            </label>
            <textarea
              name="alamat"
              rows={2}
              value={formData.alamat}
              onChange={handleChange}
              placeholder="Jalan, RT/RW, Kelurahan, Kecamatan..."
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm transition-colors focus:ring-1 focus:ring-cyan-500 resize-none"
              style={{
                background: "var(--bg-card)",
                borderColor: "var(--border)",
                color: "var(--text-primary)",
              }}
            />
          </div>
        </div>
      </div>

      {/* Card 3: Profil Personal & Pendidikan (Full Width) */}
      <div
        className="rounded-2xl p-6 border shadow-sm transition-colors space-y-4"
        style={{
          background: "var(--bg-surface)",
          borderColor: "var(--border)",
        }}
      >
        <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: "var(--border)" }}>
          <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
            <GraduationCap className="w-4 h-4 text-violet-400" /> Profil Personal, Pendidikan &amp; Golongan
          </h3>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-400 border border-violet-500/20 font-semibold">
            Data Pribadi
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Agama */}
          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text-secondary)" }}>
              Agama
            </label>
            <select
              name="agama"
              value={formData.agama}
              onChange={handleChange}
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm transition-colors focus:ring-1 focus:ring-cyan-500"
              style={{
                background: "var(--bg-card)",
                borderColor: "var(--border)",
                color: "var(--text-primary)",
              }}
            >
              <option value="Islam">Islam</option>
              <option value="Kristen">Kristen</option>
              <option value="Katholik">Katholik</option>
              <option value="Hindu">Hindu</option>
              <option value="Buddha">Buddha</option>
              <option value="Konghucu">Konghucu</option>
              <option value="Lainnya">Lainnya</option>
            </select>
          </div>

          {/* Pendidikan */}
          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text-secondary)" }}>
              Pendidikan Terakhir
            </label>
            <input
              type="text"
              name="pendidikan"
              value={formData.pendidikan}
              onChange={handleChange}
              placeholder="Contoh: S1 / SMA / D3"
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm transition-colors focus:ring-1 focus:ring-cyan-500"
              style={{
                background: "var(--bg-card)",
                borderColor: "var(--border)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          {/* Golongan */}
          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text-secondary)" }}>
              Golongan
            </label>
            <input
              type="text"
              name="golongan"
              value={formData.golongan}
              onChange={handleChange}
              placeholder="Contoh: B/2, III/A, IV/B"
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm transition-colors focus:ring-1 focus:ring-cyan-500"
              style={{
                background: "var(--bg-card)",
                borderColor: "var(--border)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          {/* Golongan Darah */}
          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text-secondary)" }}>
              Golongan Darah
            </label>
            <select
              name="gol_dar"
              value={formData.gol_dar}
              onChange={handleChange}
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm transition-colors focus:ring-1 focus:ring-cyan-500"
              style={{
                background: "var(--bg-card)",
                borderColor: "var(--border)",
                color: "var(--text-primary)",
              }}
            >
              <option value="-">-</option>
              <option value="A">A</option>
              <option value="B">B</option>
              <option value="AB">AB</option>
              <option value="O">O</option>
            </select>
          </div>
        </div>
      </div>

      {/* Card 4: Akun & Keamanan Login Portal SSO (Reset Password) */}
      {isEdit && (
        <div
          id="security"
          className="rounded-2xl p-6 border shadow-sm transition-colors space-y-5"
          style={{
            background: "var(--bg-surface)",
            borderColor: "var(--border)",
          }}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4" style={{ borderColor: "var(--border)" }}>
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
                  Keamanan &amp; Akun Login Pegawai (SSO)
                </h3>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Pengaturan akun login Portal SSO, hak akses, dan fitur reset kata sandi pegawai.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowResetForm(!showResetForm);
                setResetSuccessMsg("");
                setResetErrorMsg("");
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-amber-500 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 transition-all cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${showResetForm ? "rotate-180" : ""}`} />
              {showResetForm ? "Tutup Form Reset" : "Reset Password Pegawai"}
            </button>
          </div>

          {/* Informasi Status Akun */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl border text-xs" style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}>
            <div>
              <span className="text-[10px] uppercase font-bold block mb-1" style={{ color: "var(--text-muted)" }}>
                Username Login
              </span>
              <span className="font-mono font-bold text-sm" style={{ color: "var(--text-primary)" }}>
                {currentUserAccount?.username || formData.nik || "-"}
              </span>
            </div>

            <div>
              <span className="text-[10px] uppercase font-bold block mb-1" style={{ color: "var(--text-muted)" }}>
                Role Akun
              </span>
              <span className="font-semibold capitalize px-2 py-0.5 rounded-md text-[11px] bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                {currentUserAccount?.role || "pegawai"}
              </span>
            </div>

            <div>
              <span className="text-[10px] uppercase font-bold block mb-1" style={{ color: "var(--text-muted)" }}>
                Status Akun SSO
              </span>
              {currentUserAccount ? (
                <span className="inline-flex items-center gap-1 font-bold text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {currentUserAccount.status || "Aktif"}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-medium text-amber-400">
                  <AlertCircle className="w-3.5 h-3.5" />
                  Belum Ada Akun (Otomatis dibuat saat reset)
                </span>
              )}
            </div>
          </div>

          {/* Notifikasi Hasil Reset */}
          {resetSuccessMsg && (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs space-y-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>{resetSuccessMsg}</span>
              </div>
              <div className="p-3 rounded-lg bg-black/40 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono text-xs">
                <div>
                  <div className="text-[10px] text-slate-400 uppercase tracking-wider">Kredensial Login Baru:</div>
                  <div className="text-white font-bold mt-0.5">
                    Username: <span className="text-cyan-300">{currentUserAccount?.username || formData.nik}</span> | Password: <span className="text-amber-300 font-extrabold">{generatedPassword}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCredentials}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-sans text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer self-start sm:self-auto shrink-0 shadow-sm"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? "Disalin!" : "Salin Kredensial"}
                </button>
              </div>
            </div>
          )}

          {resetErrorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{resetErrorMsg}</span>
            </div>
          )}

          {/* Panel Form Reset Password */}
          {showResetForm && (
            <div className="p-5 rounded-2xl border space-y-4 transition-all" style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}>
              <div className="text-xs font-bold" style={{ color: "var(--text-primary)" }}>
                Pilih Format Kata Sandi Baru:
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Opsi 1: Sesuai NIK */}
                <label className={`p-3.5 rounded-xl border cursor-pointer transition-all flex flex-col justify-between ${
                  resetMode === "nik" 
                    ? "border-amber-500 bg-amber-500/10 text-amber-400" 
                    : "border-[var(--border)] hover:border-slate-600 text-[var(--text-secondary)]"
                }`}>
                  <div className="flex items-center gap-2 mb-1.5">
                    <input
                      type="radio"
                      name="resetMode"
                      value="nik"
                      checked={resetMode === "nik"}
                      onChange={() => setResetMode("nik")}
                      className="text-amber-500 accent-amber-500 cursor-pointer"
                    />
                    <span className="font-bold text-xs">Reset ke NIK Pegawai</span>
                  </div>
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">
                    Password: {formData.nik || "(Belum ada NIK)"}
                  </span>
                </label>

                {/* Opsi 2: Default Sistem */}
                <label className={`p-3.5 rounded-xl border cursor-pointer transition-all flex flex-col justify-between ${
                  resetMode === "default" 
                    ? "border-amber-500 bg-amber-500/10 text-amber-400" 
                    : "border-[var(--border)] hover:border-slate-600 text-[var(--text-secondary)]"
                }`}>
                  <div className="flex items-center gap-2 mb-1.5">
                    <input
                      type="radio"
                      name="resetMode"
                      value="default"
                      checked={resetMode === "default"}
                      onChange={() => setResetMode("default")}
                      className="text-amber-500 accent-amber-500 cursor-pointer"
                    />
                    <span className="font-bold text-xs">Default Sistem</span>
                  </div>
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">
                    Password: password123
                  </span>
                </label>

                {/* Opsi 3: Kustom Manual */}
                <label className={`p-3.5 rounded-xl border cursor-pointer transition-all flex flex-col justify-between ${
                  resetMode === "custom" 
                    ? "border-amber-500 bg-amber-500/10 text-amber-400" 
                    : "border-[var(--border)] hover:border-slate-600 text-[var(--text-secondary)]"
                }`}>
                  <div className="flex items-center gap-2 mb-1.5">
                    <input
                      type="radio"
                      name="resetMode"
                      value="custom"
                      checked={resetMode === "custom"}
                      onChange={() => setResetMode("custom")}
                      className="text-amber-500 accent-amber-500 cursor-pointer"
                    />
                    <span className="font-bold text-xs">Ketik Manual</span>
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Tentukan password baru bebas
                  </span>
                </label>
              </div>

              {/* Input Password Kustom jika mode custom dipilih */}
              {resetMode === "custom" && (
                <div className="pt-2">
                  <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--text-secondary)" }}>
                    Masukkan Password Baru (Min. 6 Karakter)
                  </label>
                  <div className="relative">
                    <input
                      type={showPasswordText ? "text" : "password"}
                      value={customPassword}
                      onChange={(e) => setCustomPassword(e.target.value)}
                      placeholder="Masukkan password baru..."
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border text-sm font-mono transition-colors focus:ring-1 focus:ring-amber-500"
                      style={{
                        background: "var(--bg-surface)",
                        borderColor: "var(--border)",
                        color: "var(--text-primary)",
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasswordText(!showPasswordText)}
                      className="absolute right-3 top-3 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      {showPasswordText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              {/* Tombol Eksekusi Reset */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowResetForm(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border transition-colors hover:bg-slate-800 cursor-pointer"
                  style={{
                    borderColor: "var(--border)",
                    color: "var(--text-secondary)",
                  }}
                >
                  Batal
                </button>

                <button
                  type="button"
                  disabled={resetLoading || (resetMode === "custom" && customPassword.length < 6)}
                  onClick={handleResetPassword}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 shadow-md shadow-amber-500/20 transition-all disabled:opacity-50 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  {resetLoading ? "Mereset Password..." : "Simpan & Reset Password Sekarang"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sticky Bottom Actions Bar */}
      <div
        className="sticky bottom-4 z-20 p-4 rounded-2xl border shadow-2xl backdrop-blur-md flex items-center justify-between transition-colors"
        style={{
          background: "var(--bg-surface)",
          borderColor: "var(--border)",
        }}
      >
        <Link
          href="/admin/pegawai"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold border transition-colors hover:bg-slate-800"
          style={{
            borderColor: "var(--border)",
            color: "var(--text-secondary)",
          }}
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Batal &amp; Kembali
        </Link>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 shadow-md shadow-cyan-500/20 transition-all disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {loading ? "Menyimpan Perubahan..." : isEdit ? "Simpan Perubahan Data" : "Simpan Pegawai Baru"}
          </button>
        </div>
      </div>
    </form>
  );
}

"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { 
  ArrowLeft, Camera, QrCode, Search, ShieldCheck, Car, Clock, 
  CheckCircle2, AlertTriangle, AlertCircle, RefreshCw, LogOut, 
  LogIn, User, ArrowRight, Shield, Sparkles, Building2, Calendar, 
  HelpCircle, StopCircle, SwitchCamera, X
} from "lucide-react";
import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";
import { PRESENSI_URL } from "@/lib/urls";
import { 
  lookupPegawaiByQrOrNik, 
  confirmDinasLuar, 
  confirmLembur, 
  getMonitorDataToday 
} from "@/app/actions/scan";

// Audio Beep for successful scan
function playBeep(success = true) {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (success) {
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime); // A5 note
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.18);
      osc.start();
      osc.stop(ctx.currentTime + 0.18);
    } else {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(220, ctx.currentTime);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    }
  } catch (_) {}
}

export default function PosScanPage() {
  const router = useRouter();

  // Mode Tab: 'dinas' | 'lembur' | 'monitor'
  const [activeTab, setActiveTab] = useState<"dinas" | "lembur" | "monitor">("dinas");

  // Search & Input state
  const [inputQuery, setInputQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [availableCameras, setAvailableCameras] = useState<Array<{ id: string; label: string }>>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>("");
  const scannerRef = useRef<any>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Result state
  const [pegawai, setPegawai] = useState<any>(null);
  const [activeIjin, setActiveIjin] = useState<any>(null);
  const [activeLembur, setActiveLembur] = useState<any>(null);
  const [serverTime, setServerTime] = useState("");

  // Action form state
  const [keperluanPribadi, setKeperluanPribadi] = useState("");
  const [processingAction, setProcessingAction] = useState(false);
  const [alertMsg, setAlertMsg] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

  // Live Monitoring data
  const [monitorData, setMonitorData] = useState<{
    daftarDiLuar: any[];
    daftarLemburAktif: any[];
    recentScans: any[];
  }>({ daftarDiLuar: [], daftarLemburAktif: [], recentScans: [] });
  const [loadingMonitor, setLoadingMonitor] = useState(false);

  // Refresh monitor data
  const loadMonitorData = async () => {
    setLoadingMonitor(true);
    const res = await getMonitorDataToday();
    if (res.success) {
      setMonitorData({
        daftarDiLuar: res.daftarDiLuar,
        daftarLemburAktif: res.daftarLemburAktif,
        recentScans: res.recentScans,
      });
    }
    setLoadingMonitor(false);
  };

  useEffect(() => {
    if (activeTab === "monitor") {
      setCameraActive(false);
      loadMonitorData();
      const timer = setInterval(() => {
        loadMonitorData();
      }, 15000);
      return () => clearInterval(timer);
    } else {
      // Auto focus scanner input when on scanner tab
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  }, [activeTab]);

  // Handle Lookup
  const handleLookup = async (codeToLookup?: string, preserveAlert = false) => {
    const q = codeToLookup || inputQuery;
    if (!q.trim()) return;

    setSearching(true);
    if (!preserveAlert) {
      setAlertMsg(null);
    }

    const res = await lookupPegawaiByQrOrNik(q);
    setSearching(false);

    if (res.success && res.pegawai) {
      playBeep(true);
      setPegawai(res.pegawai);
      setActiveIjin(res.activeIjin);
      setActiveLembur(res.activeLembur);
      setServerTime(res.serverTime || "");
      setKeperluanPribadi("");
      setInputQuery("");
    } else {
      playBeep(false);
      setAlertMsg({ type: "error", text: res.message || "Pegawai tidak ditemukan." });
      setPegawai(null);
      setActiveIjin(null);
      setActiveLembur(null);
      setInputQuery("");
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  // Camera Scanner using html5-qrcode
  useEffect(() => {
    let html5QrCode: any = null;

    if (cameraActive) {
      import("html5-qrcode").then((module) => {
        const Html5Qrcode = module.Html5Qrcode;

        // Enumerate all available camera devices
        Html5Qrcode.getCameras()
          .then((cameras) => {
            if (cameras && cameras.length > 0) {
              setAvailableCameras(cameras);
            }
          })
          .catch((e) => console.warn("Could not list cameras:", e));

        html5QrCode = new Html5Qrcode("reader");
        scannerRef.current = html5QrCode;

        const config = { fps: 10, qrbox: { width: 250, height: 250 } };
        const cameraConfig = selectedCameraId
          ? selectedCameraId
          : { facingMode: facingMode };

        html5QrCode
          .start(
            cameraConfig,
            config,
            (decodedText: string) => {
              // Successfully scanned QR
              handleLookup(decodedText);
              // Pause camera briefly after scan
              setCameraActive(false);
            },
            () => {}
          )
          .catch((err: any) => {
            console.error("Camera start error:", err);
            setAlertMsg({ type: "error", text: "Gagal mengakses kamera. Pastikan izin kamera telah diberikan." });
            setCameraActive(false);
          });
      });
    }

    return () => {
      if (scannerRef.current) {
        try {
          scannerRef.current.stop().then(() => scannerRef.current.clear());
        } catch (_) {}
      }
    };
  }, [cameraActive, facingMode, selectedCameraId]);

  const toggleCamera = () => {
    setCameraActive((prev) => !prev);
  };

  const resetAndRefreshAfterConfirm = () => {
    setPegawai(null);
    setActiveIjin(null);
    setActiveLembur(null);
    setKeperluanPribadi("");
    setInputQuery("");
    setTimeout(() => {
      window.location.reload();
    }, 400);
  };

  // Action: Konfirmasi Dinas Luar / Izin Pribadi KELUAR
  const handleDinasKeluar = async (isPribadi = false) => {
    if (!pegawai) return;
    setProcessingAction(true);

    const res = await confirmDinasLuar({
      id_pegawai: pegawai.id,
      ijin_id: isPribadi ? undefined : activeIjin?.id,
      aksi: "keluar",
      tipe: isPribadi ? "pribadi" : "dinas",
      keperluan: keperluanPribadi,
    });

    setProcessingAction(false);
    if (res.success) {
      playBeep(true);
      setAlertMsg({ type: "success", text: res.message });
      resetAndRefreshAfterConfirm();
    } else {
      playBeep(false);
      setAlertMsg({ type: "error", text: res.message });
    }
  };

  // Action: Konfirmasi Dinas Luar / Izin Pribadi MASUK (Kembali)
  const handleDinasMasuk = async () => {
    if (!pegawai || !activeIjin) return;
    setProcessingAction(true);

    const res = await confirmDinasLuar({
      id_pegawai: pegawai.id,
      ijin_id: activeIjin.id,
      aksi: "masuk",
      tipe: activeIjin.keterangan === "pribadi" ? "pribadi" : "dinas",
    });

    setProcessingAction(false);
    if (res.success) {
      playBeep(true);
      setAlertMsg({ type: "success", text: res.message });
      resetAndRefreshAfterConfirm();
    } else {
      playBeep(false);
      setAlertMsg({ type: "error", text: res.message });
    }
  };

  // Action: Konfirmasi MULAI Lembur
  const handleLemburMulai = async () => {
    if (!pegawai || !activeLembur) return;
    setProcessingAction(true);

    const res = await confirmLembur({
      lembur_id: activeLembur.id,
      aksi: "mulai",
    });

    setProcessingAction(false);
    if (res.success) {
      playBeep(true);
      setAlertMsg({ type: "success", text: res.message });
      resetAndRefreshAfterConfirm();
    } else {
      playBeep(false);
      setAlertMsg({ type: "error", text: res.message });
    }
  };

  // Action: Konfirmasi SELESAI Lembur
  const handleLemburSelesai = async () => {
    if (!pegawai || !activeLembur) return;
    setProcessingAction(true);

    const res = await confirmLembur({
      lembur_id: activeLembur.id,
      aksi: "selesai",
    });

    setProcessingAction(false);
    if (res.success) {
      playBeep(true);
      setAlertMsg({ type: "success", text: res.message });
      resetAndRefreshAfterConfirm();
    } else {
      playBeep(false);
      setAlertMsg({ type: "error", text: res.message });
    }
  };

  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-100 flex flex-col justify-between selection:bg-cyan-500 selection:text-black">
      {/* Decorative Glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[850px] h-[300px] bg-gradient-to-b from-cyan-500/10 via-amber-500/5 to-transparent blur-3xl pointer-events-none -z-0" />

      {/* Top Navbar */}
      <nav className="sticky top-0 z-50 backdrop-blur-md bg-[#0f172a]/85 border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/?from_module=1"
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors shadow-xs"
              title="Kembali ke Portal SSO"
            >
              <ArrowLeft size={18} className="stroke-[2.5]" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm sm:text-base text-white tracking-tight flex items-center gap-1.5">
                  <ShieldCheck size={18} className="text-cyan-400 stroke-[2.5]" />
                  Pos Verifikasi & Scan QR
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
                  Keamanan Pos
                </span>
              </div>
              <p className="text-[11px] text-slate-400">Verifikasi keluar/masuk ijin keluar & mulai/selesai lembur</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-xs font-bold text-white">
                {new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })} WIB
              </span>
              <span className="text-[11px] text-slate-400">
                {new Date().toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short" })}
              </span>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Container */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 w-full flex-1 relative z-10 space-y-6">
        {/* Navigation Tabs (Dipisahkan Sesuai Request) */}
        <div className="grid grid-cols-3 gap-2 bg-slate-900/90 p-1.5 rounded-2xl border border-slate-800 shadow-lg">
          {/* Tab 1: Dinas Luar */}
          <button
            type="button"
            onClick={() => {
              setActiveTab("dinas");
              setAlertMsg(null);
            }}
            className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl font-bold text-xs sm:text-sm transition-all ${
              activeTab === "dinas"
                ? "bg-gradient-to-r from-sky-600 to-blue-600 text-white shadow-md shadow-blue-900/40"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60"
            }`}
          >
            <Car size={18} className="stroke-[2.5]" />
            <span>Scan Ijin Keluar</span>
          </button>

          {/* Tab 2: Lembur */}
          <button
            type="button"
            onClick={() => {
              setActiveTab("lembur");
              setAlertMsg(null);
            }}
            className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl font-bold text-xs sm:text-sm transition-all ${
              activeTab === "lembur"
                ? "bg-gradient-to-r from-amber-600 to-orange-500 text-white shadow-md shadow-orange-900/40"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60"
            }`}
          >
            <Clock size={18} className="stroke-[2.5]" />
            <span>Scan Lembur</span>
          </button>

          {/* Tab 3: Monitoring */}
          <button
            type="button"
            onClick={() => {
              setActiveTab("monitor");
              setAlertMsg(null);
            }}
            className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl font-bold text-xs sm:text-sm transition-all ${
              activeTab === "monitor"
                ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-900/40"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60"
            }`}
          >
            <Building2 size={18} className="stroke-[2.5]" />
            <span>Monitoring Pos</span>
          </button>
        </div>

        {/* Tab 1 & Tab 2: Scanner Content */}
        {activeTab !== "monitor" && (
          <div className="space-y-5">
            {/* Input Bar & Camera Launcher */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-xl backdrop-blur-md">
              <div className="flex flex-col sm:flex-row items-center gap-3">
                {/* Search Bar / Barcode Gun Input */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleLookup();
                  }}
                  className="relative flex-1 w-full"
                >
                  <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    ref={inputRef}
                    type="text"
                    value={inputQuery}
                    onChange={(e) => setInputQuery(e.target.value)}
                    placeholder="Scan QR ID Pegawai atau ketik NIK lalu Enter..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-2xl py-3.5 pl-11 pr-4 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition-colors shadow-inner"
                    autoFocus
                  />
                </form>

                {/* Tombol Kamera Scan */}
                <button
                  type="button"
                  onClick={toggleCamera}
                  className={`w-full sm:w-auto px-5 py-3.5 rounded-2xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-md active:scale-95 ${
                    cameraActive
                      ? "bg-rose-600 hover:bg-rose-500 text-white"
                      : "bg-cyan-600 hover:bg-cyan-500 text-white shadow-cyan-900/30"
                  }`}
                >
                  {cameraActive ? (
                    <>
                      <StopCircle size={18} className="stroke-[2.5]" />
                      <span>Tutup Kamera</span>
                    </>
                  ) : (
                    <>
                      <Camera size={18} className="stroke-[2.5]" />
                      <span>Buka Kamera Scan</span>
                    </>
                  )}
                </button>
              </div>

              {/* Viewfinder Kamera Live */}
              {cameraActive && (
                <div className="mt-4 pt-4 border-t border-slate-800 flex flex-col items-center space-y-3">
                  {/* Camera Controls: Depan / Belakang Switcher */}
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCameraId("");
                        setFacingMode("environment");
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 ${
                        facingMode === "environment" && !selectedCameraId
                          ? "bg-cyan-600 text-white shadow-md shadow-cyan-900/30"
                          : "bg-slate-950 text-slate-400 hover:text-white border border-slate-800"
                      }`}
                    >
                      <Camera size={14} className="stroke-[2.5]" />
                      <span>Kamera Belakang</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCameraId("");
                        setFacingMode("user");
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 ${
                        facingMode === "user" && !selectedCameraId
                          ? "bg-cyan-600 text-white shadow-md shadow-cyan-900/30"
                          : "bg-slate-950 text-slate-400 hover:text-white border border-slate-800"
                      }`}
                    >
                      <SwitchCamera size={14} className="stroke-[2.5]" />
                      <span>Kamera Depan</span>
                    </button>

                    {/* Quick Flip Toggle Button */}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCameraId("");
                        setFacingMode((prev) => (prev === "environment" ? "user" : "environment"));
                      }}
                      title="Balik Arah Kamera"
                      className="p-1.5 rounded-xl bg-slate-950 border border-slate-800 text-cyan-400 hover:text-white hover:bg-slate-800 transition-colors active:scale-95"
                    >
                      <RefreshCw size={14} className="stroke-[2.5]" />
                    </button>
                  </div>

                  {/* Device Dropdown if multiple hardware cameras detected */}
                  {availableCameras.length > 1 && (
                    <div className="w-full max-w-[340px]">
                      <select
                        value={selectedCameraId}
                        onChange={(e) => setSelectedCameraId(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-xs text-slate-300 focus:outline-none focus:border-cyan-500 transition-colors"
                      >
                        <option value="">-- Pilih Kamera Perangkat --</option>
                        {availableCameras.map((cam) => (
                          <option key={cam.id} value={cam.id}>
                            {cam.label || `Kamera ${cam.id.substring(0, 8)}...`}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <p className="text-xs text-slate-400 font-medium flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    Arahkan kamera ({facingMode === "environment" ? "Belakang" : "Depan"}) ke QR Code
                  </p>
                  <div
                    id="reader"
                    className="w-full max-w-[340px] rounded-2xl overflow-hidden border-2 border-cyan-500/50 shadow-2xl bg-black"
                  />
                </div>
              )}
            </div>

            {/* Alert Message Banner */}
            {alertMsg && (
              <div
                className={`p-4 rounded-2xl border flex items-center gap-3 text-xs sm:text-sm font-medium shadow-md transition-all ${
                  alertMsg.type === "success"
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                    : alertMsg.type === "error"
                    ? "bg-rose-500/10 border-rose-500/30 text-rose-300"
                    : "bg-sky-500/10 border-sky-500/30 text-sky-300"
                }`}
              >
                {alertMsg.type === "success" && <CheckCircle2 size={20} className="shrink-0 text-emerald-400" />}
                {alertMsg.type === "error" && <AlertCircle size={20} className="shrink-0 text-rose-400" />}
                <span>{alertMsg.text}</span>
              </div>
            )}

            {/* Ready State di area utama */}
            <div className="bg-slate-900/40 border border-dashed border-slate-800 rounded-3xl p-10 text-center space-y-3">
              <QrCode size={40} className="text-slate-600 mx-auto" />
              <h4 className="text-sm font-bold text-slate-400">Siap Menerima Scan QR Code</h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Arahkan QR ID Pegawai ke kamera atau ketik NIK pegawai pada kolom pencarian di atas untuk memulai verifikasi.
              </p>
            </div>
          </div>
        )}

        {/* MODAL POPUP HASIL SCAN / LOOKUP PEGAWAI */}
        {pegawai && (
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
            onClick={() => {
              if (!processingAction) {
                setPegawai(null);
                setKeperluanPribadi("");
              }
            }}
          >
            <div
              className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-slate-900 border border-slate-700/80 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-6 my-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                disabled={processingAction}
                onClick={() => {
                  setPegawai(null);
                  setKeperluanPribadi("");
                }}
                title="Tutup"
                className="absolute top-4 right-4 p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                <X size={18} />
              </button>

              {/* Header Profil Pegawai Terpilih */}
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 pb-5 border-b border-slate-800 pr-8">
                  <div className="w-16 h-16 rounded-2xl bg-slate-800 border border-slate-700 overflow-hidden flex items-center justify-center shrink-0 shadow-md">
                    {pegawai.foto ? (
                      <img
                        src={`${PRESENSI_URL}/foto_pegawai/${encodeURI(pegawai.foto)}`}
                        alt={pegawai.nama}
                        className="w-full h-full object-cover"
                        onError={(e: any) => {
                          e.target.style.display = "none";
                        }}
                      />
                    ) : (
                      <User size={30} className="text-slate-500" />
                    )}
                  </div>

                  <div className="text-center sm:text-left flex-1 min-w-0">
                    <span className="text-[11px] font-bold text-cyan-400 uppercase tracking-wider">
                      Pegawai Teridentifikasi
                    </span>
                    <h3 className="text-lg font-extrabold text-white tracking-tight">{pegawai.nama}</h3>
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-1.5 text-xs text-slate-400">
                      <span className="font-mono bg-slate-950 px-2 py-0.5 rounded-md border border-slate-800 text-slate-300">
                        NIK: {pegawai.nik}
                      </span>
                      <span>•</span>
                      <span>{pegawai.bagian}</span>
                      <span>•</span>
                      <span className="text-cyan-400 font-semibold">{pegawai.jabatan}</span>
                    </div>
                  </div>
                </div>

                {/* ============================================================== */}
                {/* MODE 1: SCAN DINAS LUAR & IZIN PRIBADI                         */}
                {/* ============================================================== */}
                {activeTab === "dinas" && (() => {
                  const isPribadi = activeIjin
                    ? String(activeIjin.keterangan || "").toLowerCase() === "pribadi"
                    : false;
                  const jamKeluarTercatat = activeIjin
                    ? (activeIjin.jam_keluar_aktual && String(activeIjin.jam_keluar_aktual).trim()) ||
                      (activeIjin.jam_keluar && String(activeIjin.jam_keluar).trim()) ||
                      ""
                    : "";
                  const jamMasukTercatat = activeIjin
                    ? (activeIjin.jam_masuk_aktual && String(activeIjin.jam_masuk_aktual).trim()) ||
                      (activeIjin.status === "selesai" && activeIjin.jam_masuk && String(activeIjin.jam_masuk).trim()) ||
                      ""
                    : "";
                  const sudahMasuk = Boolean(jamMasukTercatat);

                  return (
                    <div className="space-y-4">
                      {activeIjin && (
                        <div
                          className={`rounded-2xl p-5 space-y-4 border ${
                            isPribadi
                              ? "bg-purple-500/10 border-purple-500/30 text-purple-100"
                              : "bg-sky-500/10 border-sky-500/30 text-sky-100"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={`text-xs font-bold px-3 py-1 rounded-full border flex items-center gap-1.5 ${
                                isPribadi
                                  ? "bg-purple-500/20 text-purple-300 border-purple-500/40"
                                  : "bg-sky-500/20 text-sky-300 border-sky-500/40"
                              }`}
                            >
                              <Car size={14} className="stroke-[2.5]" />
                              {isPribadi ? "Izin Keluar Kantor / Pribadi" : "Tugas Dinas Luar Resmi"}
                            </span>
                            {!isPribadi && (
                              <span className="text-xs text-slate-400">
                                Pemberi Tugas: <b className="text-white">{activeIjin.nama_atasan || "Atasan Langsung"}</b>
                              </span>
                            )}
                          </div>

                          <div>
                            <p className="text-xs text-slate-400">
                              {isPribadi ? "Keperluan:" : "Keperluan Kedinasan:"}
                            </p>
                            <p className="text-sm font-bold text-white mt-0.5">{activeIjin.keperluan || "-"}</p>
                            {(activeIjin.jam_keluar || activeIjin.jam_masuk) && (
                              <p className={`text-xs mt-1 ${isPribadi ? "text-purple-300" : "text-sky-300"}`}>
                                Rencana / Jadwal: <b>{activeIjin.jam_keluar || "-"}</b> s/d <b>{activeIjin.jam_masuk || "-"} WIB</b>
                              </p>
                            )}
                          </div>

                          {/* Audit Status Pos */}
                          <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
                            <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                              <span className="text-slate-400 block mb-0.5">Jam Keluar Tercatat:</span>
                              <span className="font-mono text-sm font-bold text-white">
                                {jamKeluarTercatat ? `${jamKeluarTercatat} WIB` : "Belum Keluar"}
                              </span>
                            </div>
                            <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                              <span className="text-slate-400 block mb-0.5">Jam Masuk / Kembali:</span>
                              <span className="font-mono text-sm font-bold text-white">
                                {jamMasukTercatat ? `${jamMasukTercatat} WIB` : "Belum Kembali"}
                              </span>
                            </div>
                          </div>

                          {/* Tombol Aksi Petugas */}
                          <div className="pt-1">
                            {!jamKeluarTercatat ? (
                              <button
                                type="button"
                                disabled={processingAction}
                                onClick={() => handleDinasKeluar(false)}
                                className="w-full py-4 rounded-xl bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-900/40 active:scale-[0.99] transition-all disabled:opacity-50"
                              >
                                <LogOut size={18} className="stroke-[2.5]" />
                                <span>Konfirmasi Keluar Kantor (Dinas Luar)</span>
                              </button>
                            ) : !sudahMasuk ? (
                              <button
                                type="button"
                                disabled={processingAction}
                                onClick={handleDinasMasuk}
                                className="w-full py-4 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500 hover:from-emerald-500 hover:to-teal-400 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-900/40 active:scale-[0.99] transition-all disabled:opacity-50"
                              >
                                <LogIn size={18} className="stroke-[2.5]" />
                                <span>Konfirmasi Masuk Kembali ke Kantor</span>
                              </button>
                            ) : (
                              <div className="p-3 bg-emerald-500/20 border border-emerald-500/40 rounded-xl text-emerald-300 text-center text-xs font-bold">
                                ✓ Pegawai telah kembali ke kantor pada pukul {jamMasukTercatat} WIB.
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {(!activeIjin || sudahMasuk) && (
                        // CATAT KELUAR BARU SEBAGAI IZIN PRIBADI (BELUM ADA DATA HARI INI ATAU SUDAH KEMBALI)
                        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-5 space-y-4">
                          <div className="flex items-start gap-3">
                            <AlertTriangle size={20} className="text-amber-400 shrink-0 mt-0.5" />
                            <div>
                              <h4 className="text-sm font-bold text-amber-200">
                                {sudahMasuk
                                  ? "Scan Keluar Baru (Izin Keluar Kantor / Dinas Pribadi)"
                                  : "Tidak Ada Surat Tugas Dinas Luar Hari Ini"}
                              </h4>
                              <p className="text-xs text-amber-300/80 mt-0.5">
                                {sudahMasuk
                                  ? "Pegawai sudah tercatat kembali ke kantor. Isi keterangan bila perlu untuk mencatat izin keluar baru."
                                  : <>Sesuai ketentuan, pegawai yang keluar kantor tanpa surat dinas resmi akan dicatat sebagai <b>Izin Keluar Kantor / Dinas Pribadi</b>.</>}
                              </p>
                            </div>
                          </div>

                          <div>
                            <label className="text-xs font-bold text-slate-300 block mb-1.5">
                              Uraian / Keperluan Keluar Kantor (Opsional):
                            </label>
                            <input
                              type="text"
                              value={keperluanPribadi}
                              onChange={(e) => setKeperluanPribadi(e.target.value)}
                              placeholder="Contoh: Keperluan pribadi, ke bank, urusan keluarga..."
                              className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 px-3.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition-colors"
                            />
                          </div>

                          <button
                            type="button"
                            disabled={processingAction}
                            onClick={() => handleDinasKeluar(true)}
                            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-600 to-orange-500 hover:from-amber-500 hover:to-orange-400 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-orange-900/30 active:scale-[0.99] transition-all disabled:opacity-50"
                          >
                            <LogOut size={16} className="stroke-[2.5]" />
                            <span>
                              {sudahMasuk
                                ? "Konfirmasi Keluar Baru (Catat Sebagai Izin Pribadi)"
                                : "Konfirmasi Keluar (Catat Sebagai Izin Pribadi)"}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* ============================================================== */}
                {/* MODE 2: SCAN PENUGASAN LEMBUR                                   */}
                {/* ============================================================== */}
                {activeTab === "lembur" && (
                  <div className="space-y-4">
                    {activeLembur ? (
                      <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-5 space-y-4 text-amber-100">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1.5">
                            <Clock size={14} className="stroke-[2.5]" />
                            Tugas Lembur Terdaftar
                          </span>
                          <span className="text-xs text-slate-400">
                            Pemberi Tugas: <b className="text-white">{activeLembur.nama_pemberi_tugas || "Pimpinan"}</b>
                          </span>
                        </div>

                        <div>
                          <p className="text-xs text-slate-400">Uraian Tugas Lembur:</p>
                          <p className="text-sm font-bold text-white mt-0.5">{activeLembur.keterangan}</p>
                          <p className="text-xs text-amber-300 mt-1">
                            Rencana Jam Lembur: <b>{activeLembur.jam_mulai}</b> s/d <b>{activeLembur.jam_selesai} WIB</b>
                          </p>
                        </div>

                        {/* Audit Status Pos */}
                        <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
                          <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                            <span className="text-slate-400 block mb-0.5">Scan Mulai Lembur:</span>
                            <span className="font-mono text-sm font-bold text-white">
                              {activeLembur.jam_mulai_aktual ? `${activeLembur.jam_mulai_aktual} WIB` : "Belum Mulai"}
                            </span>
                          </div>
                          <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                            <span className="text-slate-400 block mb-0.5">Scan Selesai Lembur:</span>
                            <span className="font-mono text-sm font-bold text-white">
                              {activeLembur.jam_selesai_aktual ? `${activeLembur.jam_selesai_aktual} WIB` : "Belum Selesai"}
                            </span>
                          </div>
                        </div>

                        {/* Tombol Aksi Petugas */}
                        <div className="pt-2">
                          {!activeLembur.jam_mulai_aktual ? (
                            <button
                              type="button"
                              disabled={processingAction}
                              onClick={handleLemburMulai}
                              className="w-full py-4 rounded-xl bg-gradient-to-r from-amber-600 to-orange-500 hover:from-amber-500 hover:to-orange-400 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-orange-900/40 active:scale-[0.99] transition-all disabled:opacity-50"
                            >
                              <Clock size={18} className="stroke-[2.5]" />
                              <span>Konfirmasi Mulai Lembur</span>
                            </button>
                          ) : !activeLembur.jam_selesai_aktual ? (
                            <button
                              type="button"
                              disabled={processingAction}
                              onClick={handleLemburSelesai}
                              className="w-full py-4 rounded-xl bg-gradient-to-r from-rose-600 via-red-600 to-rose-500 hover:from-rose-500 hover:to-red-400 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-rose-900/40 active:scale-[0.99] transition-all disabled:opacity-50"
                            >
                              <CheckCircle2 size={18} className="stroke-[2.5]" />
                              <span>Konfirmasi Selesai Lembur</span>
                            </button>
                          ) : (
                            <div className="p-3 bg-emerald-500/20 border border-emerald-500/40 rounded-xl text-emerald-300 text-center text-xs font-bold">
                              ✓ Pegawai telah menyelesaikan tugas lembur hari ini.
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-6 text-center space-y-2">
                        <AlertCircle size={28} className="text-slate-500 mx-auto" />
                        <h4 className="text-sm font-bold text-white">Tidak Ada Jadwal Lembur Hari Ini</h4>
                        <p className="text-xs text-slate-400 max-w-md mx-auto">
                          Pegawai ini tidak memiliki surat perintah tugas lembur yang terdaftar untuk hari ini dari atasan langsungnya.
                        </p>
                      </div>
                    )}
                  </div>
                )}
            </div>
          </div>
        )}

        {/* Tab 3: Monitoring Pos Hari Ini */}
        {activeTab === "monitor" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-white text-base">Monitoring Aktivitas Pos Hari Ini</h3>
                <p className="text-xs text-slate-400">Daftar pegawai yang sedang di luar kantor dan sedang lembur</p>
              </div>
              <button
                type="button"
                onClick={loadMonitorData}
                disabled={loadingMonitor}
                className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors shadow-xs"
                title="Segarkan Data"
              >
                <RefreshCw size={16} className={loadingMonitor ? "animate-spin" : ""} />
              </button>
            </div>

            {/* Grid 2 Status Monitor */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Kolom 1: Sedang Berada di Luar Kantor */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-3">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <span className="text-xs font-bold text-sky-400 flex items-center gap-1.5">
                    <Car size={16} />
                    Sedang di Luar Kantor ({monitorData.daftarDiLuar.length})
                  </span>
                  <span className="text-[10px] text-slate-500">Belum Scan Masuk</span>
                </div>

                {monitorData.daftarDiLuar.length > 0 ? (
                  <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                    {monitorData.daftarDiLuar.map((item) => (
                      <div
                        key={`diluar-${item.id}`}
                        className="bg-slate-950 p-3 rounded-2xl border border-slate-800/80 flex items-center justify-between text-xs"
                      >
                        <div>
                          <p className="font-bold text-white">{item.nama}</p>
                          <p className="text-[11px] text-slate-400">{item.bagian}</p>
                          <span
                            className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-md mt-1 ${
                              String(item.keterangan || "").toLowerCase() !== "pribadi"
                                ? "bg-sky-500/20 text-sky-300"
                                : "bg-purple-500/20 text-purple-300"
                            }`}
                          >
                            {String(item.keterangan || "").toLowerCase() !== "pribadi" ? "Dinas Luar" : "Izin Pribadi"}: {item.keperluan}
                          </span>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-mono text-xs font-bold text-amber-400">
                            Keluar {item.jam_keluar_aktual || item.jam_keluar}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 text-center py-6">Tidak ada pegawai yang sedang di luar kantor.</p>
                )}
              </div>

              {/* Kolom 2: Sedang Aktif Lembur di Gedung */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-3">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                    <Clock size={16} />
                    Sedang Lembur di Kantor ({monitorData.daftarLemburAktif.length})
                  </span>
                  <span className="text-[10px] text-slate-500">Belum Scan Selesai</span>
                </div>

                {monitorData.daftarLemburAktif.length > 0 ? (
                  <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                    {monitorData.daftarLemburAktif.map((item) => (
                      <div
                        key={`lembur-${item.id}`}
                        className="bg-slate-950 p-3 rounded-2xl border border-slate-800/80 flex items-center justify-between text-xs"
                      >
                        <div>
                          <p className="font-bold text-white">{item.nama}</p>
                          <p className="text-[11px] text-slate-400">{item.bagian}</p>
                          <p className="text-[11px] text-amber-300/80 mt-0.5 truncate max-w-[200px]">
                            {item.keterangan}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-mono text-xs font-bold text-emerald-400">
                            Mulai {item.jam_mulai_aktual || item.jam_mulai}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 text-center py-6">Tidak ada pegawai yang sedang lembur saat ini.</p>
                )}
              </div>
            </div>

            {/* Riwayat Log Scan Terakhir */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-3">
              <h4 className="font-bold text-white text-xs uppercase tracking-wider text-slate-400">
                Log Riwayat Verifikasi Pos Hari Ini (20 Terkini)
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="pb-2">Waktu</th>
                      <th className="pb-2">Pegawai</th>
                      <th className="pb-2">Jenis</th>
                      <th className="pb-2">Status</th>
                      <th className="pb-2">Petugas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {monitorData.recentScans.length > 0 ? (
                      monitorData.recentScans.map((r, i) => (
                        <tr key={`scan-${i}`} className="hover:bg-slate-800/30">
                          <td className="py-2.5 font-mono text-slate-300">
                            {r.jam_keluar_aktual || r.jam_mulai_aktual || "-"}
                          </td>
                          <td className="py-2.5">
                            <span className="font-bold text-white block">{r.nama}</span>
                            <span className="text-[11px] text-slate-400">{r.bagian}</span>
                          </td>
                          <td className="py-2.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                r.jenis === "lembur"
                                  ? "bg-amber-500/20 text-amber-300"
                                  : String(r.judul || "").toLowerCase() !== "pribadi"
                                  ? "bg-sky-500/20 text-sky-300"
                                  : "bg-purple-500/20 text-purple-300"
                              }`}
                            >
                              {r.jenis === "lembur"
                                ? "Lembur"
                                : String(r.judul || "").toLowerCase() !== "pribadi"
                                ? "Dinas Luar"
                                : "Izin Pribadi"}
                            </span>
                          </td>
                          <td className="py-2.5">
                            <span className="text-[11px] text-slate-300 font-semibold">{r.status}</span>
                          </td>
                          <td className="py-2.5 text-slate-400 text-[11px]">{r.petugas_scan || "Pos Keamanan"}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-slate-500">
                          Belum ada aktivitas verifikasi hari ini.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 py-4 text-center text-xs text-slate-500 bg-[#0f172a]/60">
        Perumdam Tirta Gemilang Kota Magelang • Modul Pos Verifikasi & Scan QR SSO
      </footer>
    </div>
  );
}


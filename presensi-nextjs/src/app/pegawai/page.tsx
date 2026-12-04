"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { 
  MapPin, Fingerprint, Map, ArrowRight, Loader2, FileText, 
  Clock, Sparkles, ShieldCheck, QrCode, UserCheck, Shield, 
  Briefcase, Car, AlertCircle, CheckCircle2, Palmtree,
  Users, FileSignature
} from "lucide-react";
import Link from "next/link";
import dynamic from 'next/dynamic';
import { withBasePath } from "@/lib/urls";
import { getLokasiPresensi } from "@/app/actions/lokasi";
import { getStatusPresensiHariIni } from "@/app/actions/presensi";
import { getPendingIzinForLeader } from "@/app/actions/persetujuanIzin";
import { getCurrentPegawaiProfile } from "@/app/actions/get_pegawai_profile";
import { getActiveAssignmentForEmployee } from "@/app/actions/penugasan";
import { getInfoHakCutiPegawai, InfoHakCuti } from "@/app/actions/pengajuan";
import { getPendingTteCountForUser } from "@/app/actions/rekapTim";
import { TETE_URL } from "@/lib/urls";
import { calculateDistance } from "@/lib/haversine";

const MapComponent = dynamic(() => import('@/components/MapComponent'), { ssr: false });

export default function PegawaiDashboard() {
  const { data: session } = useSession();
  const [profile, setProfile] = useState<any>(null);
  const [imgError, setImgError] = useState(false);
  const [time, setTime] = useState<Date | null>(null);
  const [locationName, setLocationName] = useState<string>("Sedang mencari lokasi Anda...");
  const [locationCoords, setLocationCoords] = useState<{ lat: number, lng: number } | null>(null);
  const [officeLocation, setOfficeLocation] = useState<{ lat: number, lng: number, radius: number } | null>(null);
  const [statusHariIni, setStatusHariIni] = useState<{ status: string, jam_masuk: string | null, jam_keluar: string | null, jam_masuk_lembur: string | null, jam_keluar_lembur: string | null } | null>(null);
  const [leaderInfo, setLeaderInfo] = useState<{ isLeader: boolean; count: number }>({ isLeader: false, count: 0 });
  const [activeAssignments, setActiveAssignments] = useState<{ lemburHariIni: any; dinasHariIni: any }>({ lemburHariIni: null, dinasHariIni: null });
  const [infoCuti, setInfoCuti] = useState<InfoHakCuti | null>(null);
  const [ttePending, setTtePending] = useState<{ count: number; documents: Array<{ id: string; title: string }> }>({ count: 0, documents: [] });

  useEffect(() => {
    // Fetch Profile Pegawai
    getCurrentPegawaiProfile().then((p) => {
      if (p) {
        setProfile(p);
        setImgError(false);
      }
    });

    // Fetch Status Presensi
    getStatusPresensiHariIni().then((data) => {
      if (data) setStatusHariIni(data);
    });

    // Fetch Leader Pending Approvals
    getPendingIzinForLeader().then((res) => {
      if (res && res.success) {
        setLeaderInfo({ isLeader: res.isLeader, count: res.count });
      }
    });

    // Fetch Active Assignments (Lembur & Dinas Luar)
    getActiveAssignmentForEmployee().then((res) => {
      if (res) {
        setActiveAssignments(res);
      }
    });

    // Fetch Active Assignments (Lembur & Dinas Luar) for this employee
    getActiveAssignmentForEmployee().then((res) => {
      if (res) {
        setActiveAssignments(res);
      }
    });

    // Fetch Sisa Hak Cuti Pegawai
    getInfoHakCutiPegawai().then((res) => {
      if (res?.success && res.data) {
        setInfoCuti(res.data);
      }
    });

    // Fetch Pending TTE Documents for current user
    getPendingTteCountForUser().then((res) => {
      if (res) {
        setTtePending(res);
      }
    });

    // Fetch Office Location Config
    getLokasiPresensi().then((data) => {
      if (data) {
        setOfficeLocation({
          lat: parseFloat(data.latitude || "0"),
          lng: parseFloat(data.longitude || "0"),
          radius: data.radius ?? 50
        });
      }
    });

    // Set initial time
    setTime(new Date());

    // Update time every second
    const interval = setInterval(() => {
      setTime(new Date());
    }, 1000);

    // Get Location
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          try {
            const { latitude, longitude } = position.coords;
            setLocationCoords({ lat: latitude, lng: longitude });
            const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
            const data = await res.json();
            if (data && data.display_name) {
              const parts = data.display_name.split(', ');
              const shortAddress = parts.length > 2 ? `${parts[0]}, ${parts[1]}, ${parts[2]}` : data.display_name;
              setLocationName(shortAddress);
            } else {
              setLocationName(`${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
            }
          } catch (error) {
            setLocationName("Lokasi terdeteksi");
          }
        },
        (error) => {
          setLocationName("Akses lokasi belum diizinkan");
        },
        { enableHighAccuracy: true }
      );
    } else {
      setLocationName("GPS tidak didukung di perangkat ini");
    }

    return () => clearInterval(interval);
  }, []);

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    }).replace(/\./g, ':');
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString("id-ID", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  useEffect(() => {
    if (profile?.foto) {
      setImgError(false);
    }
  }, [profile?.foto]);

  const rawFoto = profile?.foto || session?.user?.foto;
  const photoSrc = rawFoto
    ? withBasePath(rawFoto.startsWith("/") ? rawFoto : `/foto_pegawai/${encodeURI(rawFoto)}`)
    : null;

  const displayName = profile?.nama || session?.user?.name || "Pegawai";
  const initials = displayName
    .replace(/^(Drs\.|Dr\.|Ir\.|H\.|Hj\.)\s+/i, "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w: string) => w[0])
    .join("")
    .toUpperCase() || "P";

  const getGreeting = () => {
    const hour = (time || new Date()).getHours();
    if (hour >= 4 && hour < 11) return "Selamat Pagi";
    if (hour >= 11 && hour < 15) return "Selamat Siang";
    if (hour >= 15 && hour < 18) return "Selamat Sore";
    return "Selamat Malam";
  };

  return (
    <div className="space-y-5">

      {/* Hero Profile Card (Gaya Aplikasi Lama: Foto Natural Tanpa Bingkai) */}
      <div className="bg-white dark:bg-gradient-to-br dark:from-slate-900 dark:via-slate-900/95 dark:to-slate-950 border border-slate-200/90 dark:border-slate-800/90 rounded-3xl p-5 sm:p-6 shadow-md dark:shadow-xl backdrop-blur-md transition-all">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-6">
          {/* Foto Pegawai Tanpa Bingkai (Natural Cutout / Floating) */}
          <div className="relative group shrink-0 self-center sm:self-start flex items-end justify-center">
            {photoSrc && !imgError ? (
              <div className="relative">
                <img
                  src={photoSrc}
                  alt={displayName}
                  className="h-28 sm:h-36 w-auto max-w-[110px] sm:max-w-[130px] object-contain object-bottom drop-shadow-md transition-transform duration-300 group-hover:scale-105"
                  onError={() => setImgError(true)}
                />
                {/* Status Online / Akun Aktif Badge */}
                <span 
                  className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900 flex items-center justify-center shadow-xs" 
                  title="Akun Pegawai Aktif"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                </span>
              </div>
            ) : (
              <div className="w-20 h-28 sm:w-24 sm:h-32 rounded-2xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center p-2 text-center shadow-xs">
                <span className="text-2xl sm:text-3xl font-black text-cyan-600 dark:text-cyan-400">
                  {initials}
                </span>
                <span className="text-[10px] text-slate-400 font-medium mt-1">Foto Belum Ada</span>
              </div>
            )}
          </div>

          {/* Detail Info Pegawai */}
          <div className="flex-1 text-center sm:text-left min-w-0 w-full">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-1.5">
              <span className="text-xs font-bold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">
                {getGreeting()}
              </span>
              {profile?.jabatan && (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-cyan-100 dark:bg-cyan-950/90 text-cyan-800 dark:text-cyan-300 border border-cyan-300 dark:border-cyan-700/60 shadow-2xs">
                  {profile.jabatan}
                </span>
              )}
            </div>

            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-snug break-words">
              {displayName}
            </h2>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-2 text-xs text-slate-500 dark:text-slate-400 font-medium">
              {profile?.nik && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 font-mono text-[11px]">
                  NIK: {profile.nik}
                </span>
              )}
              {profile?.bagian && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 text-[11px]">
                  {profile.bagian}
                </span>
              )}
              {profile?.lokasi_presensi && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 text-[11px]">
                  <MapPin size={11} className="text-cyan-600 dark:text-cyan-400" />
                  {profile.lokasi_presensi}
                </span>
              )}
            </div>

            {/* Action Bar: Status Presensi Hari Ini & Tombol Tunggal ID QR */}
            <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 dark:text-slate-400">Presensi Hari Ini:</span>
                {statusHariIni?.jam_masuk ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700/60 px-2.5 py-1 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    Masuk {statusHariIni.jam_masuk.substring(0, 5)} WIB
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700">
                    Belum Presensi
                  </span>
                )}
              </div>

              <Link
                href="/pegawai/qrcode"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-bold transition-all shadow-sm active:scale-95 ml-auto sm:ml-0"
              >
                <QrCode size={14} className="stroke-[2.5]" />
                <span>Lihat ID QR</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Active Assignment: Dinas Luar Alert */}
      {activeAssignments.dinasHariIni && (
        <div className="bg-sky-500/10 dark:bg-sky-950/40 border border-sky-500/30 dark:border-sky-500/50 rounded-3xl p-4 flex items-center justify-between text-sky-950 dark:text-sky-200 shadow-md">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-sky-600 to-indigo-500 text-white flex items-center justify-center font-bold shrink-0 shadow-md">
              <Car size={22} className="stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-slate-900 dark:text-white">Izin Dinas Luar Hari Ini</span>
                <span className="bg-sky-600 text-white text-[11px] font-bold px-2 py-0.5 rounded-full shadow-xs">
                  {activeAssignments.dinasHariIni.jam_keluar} - {activeAssignments.dinasHariIni.jam_masuk} WIB
                </span>
              </div>
              <p className="text-xs text-sky-800 dark:text-sky-300 font-medium mt-0.5">
                {activeAssignments.dinasHariIni.keperluan}
              </p>
            </div>
          </div>
          <span className="text-[11px] font-bold text-sky-700 dark:text-sky-300 bg-sky-100 dark:bg-sky-900/60 px-2.5 py-1 rounded-full border border-sky-300 dark:border-sky-700/60 shrink-0">
            Disetujui
          </span>
        </div>
      )}

      {/* Active Assignment: Tugas Lembur Alert */}
      {activeAssignments.lemburHariIni && (
        <div className="bg-amber-500/10 dark:bg-amber-950/40 border border-amber-500/30 dark:border-amber-500/50 rounded-3xl p-4 flex items-center justify-between text-amber-950 dark:text-amber-200 shadow-md">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-amber-600 to-orange-500 text-white flex items-center justify-center font-bold shrink-0 shadow-md">
              <Clock size={22} className="stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-slate-900 dark:text-white">Penugasan Lembur Hari Ini</span>
                <span className="bg-amber-600 text-white text-[11px] font-bold px-2 py-0.5 rounded-full shadow-xs">
                  {activeAssignments.lemburHariIni.jam_mulai} - {activeAssignments.lemburHariIni.jam_selesai} WIB
                </span>
              </div>
              <p className="text-xs text-amber-800 dark:text-amber-300 font-medium mt-0.5">
                {activeAssignments.lemburHariIni.keterangan || "Tugas lembur oleh atasan"}
              </p>
            </div>
          </div>
          {statusHariIni?.status !== "Sedang Lembur" && statusHariIni?.status !== "Lembur Selesai" && (
            <Link
              href="/pegawai/presensi?type=masuk_lembur"
              className="bg-gradient-to-r from-amber-600 to-orange-500 hover:from-amber-500 hover:to-orange-400 text-white text-xs font-bold px-3 py-1.5 rounded-xl shadow-sm active:scale-95 transition-all shrink-0"
            >
              Mulai Lembur
            </Link>
          )}
        </div>
      )}

      {/* Leader Notification Banner */}
      {leaderInfo.isLeader && leaderInfo.count > 0 && (
        <Link
          href="/pegawai/konfirmasi-izin"
          className="bg-rose-500/10 dark:bg-rose-950/40 border border-rose-500/30 dark:border-rose-500/50 hover:bg-rose-500/20 dark:hover:bg-rose-950/60 transition-all rounded-3xl p-4 flex items-center justify-between text-rose-900 dark:text-rose-200 shadow-md"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-rose-600 to-red-500 text-white flex items-center justify-center font-bold shrink-0 shadow-md">
              <ShieldCheck size={24} className="stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-slate-900 dark:text-white">Persetujuan Izin Staf</span>
                <span className="bg-red-600 text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full shadow-xs animate-pulse">
                  {leaderInfo.count} Menunggu
                </span>
              </div>
              <p className="text-xs text-rose-800 dark:text-rose-300/80 font-medium">Ada permohonan izin staf yang perlu Anda konfirmasi</p>
            </div>
          </div>
          <ArrowRight size={18} className="text-rose-600 dark:text-rose-400 shrink-0 stroke-[2.5]" />
        </Link>
      )}

      {/* TTE Pending Signature Notification Banner */}
      {ttePending.count > 0 && (
        <a
          href={
            ttePending.count === 1 && ttePending.documents[0]?.id
              ? `${TETE_URL}/documents/${ttePending.documents[0].id}`
              : TETE_URL
          }
          target="_blank"
          rel="noopener noreferrer"
          className="bg-blue-500/10 dark:bg-blue-950/40 border border-blue-500/30 dark:border-blue-500/50 hover:bg-blue-500/20 dark:hover:bg-blue-950/60 transition-all rounded-3xl p-4 flex items-center justify-between text-blue-900 dark:text-blue-200 shadow-md"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 text-white flex items-center justify-center font-bold shrink-0 shadow-md">
              <FileSignature size={22} className="stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-slate-900 dark:text-white">Dokumen TTE Menunggu</span>
                <span className="bg-blue-600 text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full shadow-xs animate-pulse">
                  {ttePending.count} Dokumen
                </span>
              </div>
              <p className="text-xs text-blue-800 dark:text-blue-300/80 font-medium">
                {ttePending.documents[0]?.title
                  ? ttePending.documents[0].title
                  : "Ada dokumen digital yang menunggu tanda tangan Anda"}
              </p>
            </div>
          </div>
          <ArrowRight size={18} className="text-blue-600 dark:text-blue-400 shrink-0 stroke-[2.5]" />
        </a>
      )}

      {/* Clock Card */}
      <div className="bg-white dark:bg-gradient-to-b dark:from-slate-900 dark:via-slate-900/95 dark:to-slate-950 border border-slate-200 dark:border-slate-800/90 rounded-3xl p-6 text-center shadow-md dark:shadow-xl backdrop-blur-md transition-colors">
        <p className="text-cyan-600 dark:text-cyan-400 text-xs font-bold uppercase tracking-wider mb-1">
          {time ? formatDate(time) : "Memuat Tanggal..."}
        </p>
        
        <h1 className="text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white mb-3 font-mono drop-shadow-sm">
          {time ? formatTime(time).split(":")[0] : "--"}
          <span className="text-cyan-500 dark:text-cyan-400 animate-pulse">:</span>
          {time ? formatTime(time).split(":")[1] : "--"}
          <span className="text-xs text-slate-500 dark:text-slate-400 font-sans ml-1.5 font-bold">WIB</span>
        </h1>

        <div className="flex items-center justify-center mb-5">
          <div className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/90 rounded-full px-4 py-1.5 max-w-full shadow-xs">
            <MapPin size={14} className="text-cyan-600 dark:text-cyan-400 shrink-0 stroke-[2.5]" />
            <span className="truncate max-w-[280px]">{locationName}</span>
          </div>
        </div>

        {/* Menu Shortcut Cards: 6 cards for Leader, 4 cards for Staff */}
        <div className="grid grid-cols-2 sm:grid-cols-2 gap-3">
          {/* Riwayat */}
          <Link 
            href="/pegawai/riwayat" 
            className="bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 hover:border-cyan-500/60 p-3.5 rounded-2xl flex items-center justify-between shadow-xs active:scale-95 transition-all text-left group"
          >
            <div className="flex items-center gap-2.5">
              <div className="bg-cyan-500/15 dark:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 p-2.5 rounded-xl shadow-xs shrink-0 group-hover:scale-105 transition-transform">
                <Map size={18} className="stroke-[2.5]" />
              </div>
              <div>
                <span className="font-bold text-[13px] text-slate-900 dark:text-white block leading-tight">Riwayat</span>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Log Presensi</span>
              </div>
            </div>
            <ArrowRight size={15} className="text-slate-400 dark:text-slate-500 group-hover:text-cyan-500 shrink-0 transition-colors" />
          </Link>

          {/* Ijin / Cuti */}
          <Link 
            href="/pegawai/pengajuan" 
            className="bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 hover:border-emerald-500/60 p-3.5 rounded-2xl flex items-center justify-between shadow-xs active:scale-95 transition-all text-left group"
          >
            <div className="flex items-center gap-2.5">
              <div className="bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 p-2.5 rounded-xl shadow-xs shrink-0 group-hover:scale-105 transition-transform">
                <FileText size={18} className="stroke-[2.5]" />
              </div>
              <div>
                <span className="font-bold text-[13px] text-slate-900 dark:text-white block leading-tight">Cuti & Izin</span>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Cuti & Ijin Libur</span>
              </div>
            </div>
            <ArrowRight size={15} className="text-slate-400 dark:text-slate-500 group-hover:text-emerald-500 shrink-0 transition-colors" />
          </Link>

          {/* Presensi Event */}
          <Link 
            href="/pegawai/event" 
            className="bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 hover:border-purple-500/60 p-3.5 rounded-2xl flex items-center justify-between shadow-xs active:scale-95 transition-all text-left group"
          >
            <div className="flex items-center gap-2.5">
              <div className="bg-purple-500/15 dark:bg-purple-500/20 text-purple-600 dark:text-purple-400 border border-purple-500/30 p-2.5 rounded-xl shadow-xs shrink-0 group-hover:scale-105 transition-transform">
                <Sparkles size={18} className="stroke-[2.5]" />
              </div>
              <div>
                <span className="font-bold text-[13px] text-slate-900 dark:text-white block leading-tight">Presensi Event</span>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Upacara & Agenda</span>
              </div>
            </div>
            <ArrowRight size={15} className="text-slate-400 dark:text-slate-500 group-hover:text-purple-500 shrink-0 transition-colors" />
          </Link>

          {/* If Leader: Penugasan Staf */}
          {leaderInfo.isLeader && (
            <Link 
              href="/pegawai/penugasan" 
              className="bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 hover:border-blue-500/60 p-3.5 rounded-2xl flex items-center justify-between shadow-xs active:scale-95 transition-all text-left group"
            >
              <div className="flex items-center gap-2.5">
                <div className="bg-blue-500/15 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/30 p-2.5 rounded-xl shadow-xs shrink-0 group-hover:scale-105 transition-transform">
                  <Briefcase size={18} className="stroke-[2.5]" />
                </div>
                <div>
                  <span className="font-bold text-[13px] text-slate-900 dark:text-white block leading-tight">Penugasan</span>
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Lembur & Dinas</span>
                </div>
              </div>
              <ArrowRight size={15} className="text-slate-400 dark:text-slate-500 group-hover:text-blue-500 shrink-0 transition-colors" />
            </Link>
          )}

          {/* If Leader: Approval Izin & Rekap Tim */}
          {leaderInfo.isLeader && (
            <>
              <Link 
                href="/pegawai/konfirmasi-izin" 
                className="bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 hover:border-amber-500/60 p-3.5 rounded-2xl flex items-center justify-between shadow-xs active:scale-95 transition-all text-left group relative"
              >
                <div className="flex items-center gap-2.5">
                  <div className="bg-amber-500/15 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 p-2.5 rounded-xl shadow-xs shrink-0 group-hover:scale-105 transition-transform relative">
                    <ShieldCheck size={18} className="stroke-[2.5]" />
                    {leaderInfo.count > 0 && (
                      <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-red-500 border-2 border-white dark:border-slate-900"></span>
                    )}
                  </div>
                  <div>
                    <span className="font-bold text-[13px] text-slate-900 dark:text-white block leading-tight">Approval Izin</span>
                    <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                      {leaderInfo.count > 0 ? `${leaderInfo.count} Menunggu` : "Pimpinan"}
                    </span>
                  </div>
                </div>
                <ArrowRight size={15} className="text-slate-400 dark:text-slate-500 group-hover:text-amber-500 shrink-0 transition-colors" />
              </Link>

              <Link
                href="/pegawai/rekap-tim"
                className="bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 hover:border-cyan-500/60 p-3.5 rounded-2xl flex items-center justify-between shadow-xs active:scale-95 transition-all text-left group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="bg-cyan-500/15 dark:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 p-2.5 rounded-xl shadow-xs shrink-0 group-hover:scale-105 transition-transform">
                    <Users size={18} className="stroke-[2.5]" />
                  </div>
                  <div>
                    <span className="font-bold text-[13px] text-slate-900 dark:text-white block leading-tight">Rekap Tim</span>
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Kehadiran Unit</span>
                  </div>
                </div>
                <ArrowRight size={15} className="text-slate-400 dark:text-slate-500 group-hover:text-cyan-500 shrink-0 transition-colors" />
              </Link>
            </>
          )}

          {/* Area Kantor (Always Available) */}
          <a 
            href="#peta-lokasi" 
            className="bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 hover:border-cyan-500/60 p-3.5 rounded-2xl flex items-center justify-between shadow-xs active:scale-95 transition-all text-left group"
          >
            <div className="flex items-center gap-2.5">
              <div className="bg-cyan-500/15 dark:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 p-2.5 rounded-xl shadow-xs shrink-0 group-hover:scale-105 transition-transform">
                <MapPin size={18} className="stroke-[2.5]" />
              </div>
              <div>
                <span className="font-bold text-[13px] text-slate-900 dark:text-white block leading-tight">Area Kantor</span>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Radius Presensi</span>
              </div>
            </div>
            <ArrowRight size={15} className="text-slate-400 dark:text-slate-500 group-hover:text-cyan-500 shrink-0 transition-colors" />
          </a>
        </div>
      </div>

      {/* Main Big Action Buttons (Smart & High Visibility) */}
      <div>
        {statusHariIni === null ? (
          <div className="flex justify-center py-6">
            <Loader2 size={26} className="animate-spin text-cyan-400" />
          </div>
        ) : statusHariIni.status === "Lembur Selesai" ? (
          <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800/90 rounded-3xl p-6 flex flex-col items-center justify-center gap-2 text-center shadow-md dark:shadow-lg transition-colors">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-500/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-1 shadow-xs">
              <i className="fas fa-check text-2xl font-bold"></i>
            </div>
            <h3 className="font-bold text-slate-900 dark:text-white text-lg">Semua Presensi Hari Ini Selesai</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Terima kasih atas dedikasi dan kerja ekstra Anda hari ini.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {statusHariIni.status === "Belum Presensi" && (
              <>
                <Link 
                  href="/pegawai/presensi?type=masuk" 
                  className="bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 active:scale-[0.98] transition-all rounded-2xl py-4 px-6 flex items-center justify-center gap-3 text-white font-extrabold text-base shadow-xl shadow-blue-900/50 border border-cyan-400/40"
                >
                  <Fingerprint size={24} className="stroke-[2.5]" />
                  <span>Presensi Masuk</span>
                </Link>
                <Link 
                  href="/pegawai/presensi?type=masuk_lembur" 
                  className="bg-gradient-to-r from-amber-600 to-orange-500 hover:from-amber-500 hover:to-orange-400 active:scale-[0.98] transition-all rounded-2xl py-3.5 px-6 flex items-center justify-center gap-3 text-white font-extrabold text-base shadow-lg shadow-amber-900/40 border border-amber-400/30"
                >
                  <Clock size={22} className="stroke-[2.5]" />
                  <span>Mulai Lembur</span>
                </Link>
              </>
            )}

            {statusHariIni.status === "Sedang Bekerja" && (
              <Link 
                href="/pegawai/presensi?type=keluar" 
                className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500 hover:from-emerald-500 hover:to-teal-400 active:scale-[0.98] transition-all rounded-2xl py-4 px-6 flex items-center justify-center gap-3 text-white font-extrabold text-base shadow-xl shadow-emerald-900/50 border border-emerald-400/40"
              >
                <LogOutIcon size={24} className="stroke-[2.5]" />
                <span>Presensi Keluar (Pulang)</span>
              </Link>
            )}

            {statusHariIni.status === "Pekerjaan Selesai" && (
              <div className="space-y-3">
                <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 flex flex-col items-center justify-center gap-1.5 text-center shadow-md dark:shadow-lg transition-colors">
                  <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-500/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-1">
                    <i className="fas fa-check text-xl font-bold"></i>
                  </div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-base">Presensi Utama Selesai</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Anda dapat memulai lembur jika ada surat perintah/jadwal.</p>
                </div>
                <Link 
                  href="/pegawai/presensi?type=masuk_lembur" 
                  className="bg-gradient-to-r from-amber-600 to-orange-500 hover:from-amber-500 hover:to-orange-400 active:scale-[0.98] transition-all rounded-2xl py-3.5 px-6 flex items-center justify-center gap-3 text-white font-extrabold text-base shadow-lg shadow-amber-900/40 border border-amber-400/30"
                >
                  <Clock size={22} className="stroke-[2.5]" />
                  <span>Mulai Lembur</span>
                </Link>
              </div>
            )}

            {statusHariIni.status === "Sedang Lembur" && (
              <Link 
                href="/pegawai/presensi?type=keluar_lembur" 
                className="bg-gradient-to-r from-red-600 via-rose-600 to-red-500 hover:from-red-500 hover:to-rose-400 active:scale-[0.98] transition-all rounded-2xl py-4 px-6 flex items-center justify-center gap-3 text-white font-extrabold text-base shadow-xl shadow-red-900/50 border border-rose-400/40"
              >
                <LogOutIcon size={24} className="stroke-[2.5]" />
                <span>Selesai Lembur</span>
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Map Section */}
      <div id="peta-lokasi" className="scroll-mt-20 bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800/90 rounded-3xl p-5 shadow-md dark:shadow-xl backdrop-blur-md transition-colors">
        <div className="flex items-center justify-between mb-3.5">
          <h3 className="font-bold text-slate-900 dark:text-white text-[15px] flex items-center gap-2">
            <MapPin size={19} className="text-cyan-600 dark:text-cyan-400 stroke-[2.5]" /> 
            Lokasi Presensi Anda
          </h3>
          {locationCoords && officeLocation ? (() => {
            const distance = Math.round(calculateDistance(locationCoords.lat, locationCoords.lng, officeLocation.lat, officeLocation.lng));
            const isInside = distance <= officeLocation.radius;
            return (
              <span className={`text-[11px] font-bold px-3 py-1 rounded-full border flex items-center gap-1.5 shadow-xs ${
                isInside 
                  ? 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/40' 
                  : 'bg-rose-50 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-500/40'
              }`}>
                {isInside ? (
                  <>● Area Valid ({distance}m)</>
                ) : (
                  <>▲ Di Luar Radius ({distance}m)</>
                )}
              </span>
            );
          })() : (
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 px-2.5 py-0.5 rounded-full border border-slate-200 dark:border-slate-700">
              Menghubungkan GPS...
            </span>
          )}
        </div>

        {/* Map Viewport with Interactive Canvas */}
        <div className="h-64 sm:h-72 w-full bg-slate-100 dark:bg-slate-950 rounded-2xl overflow-hidden relative z-0 border border-slate-200 dark:border-slate-700/80 shadow-inner">
          {locationCoords ? (
            <MapComponent
              locationCoords={locationCoords}
              officeLocation={officeLocation}
              radiusColor={officeLocation && calculateDistance(locationCoords.lat, locationCoords.lng, officeLocation.lat, officeLocation.lng) <= officeLocation.radius ? '#10b981' : '#ef4444'}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-slate-500 dark:text-slate-400 gap-2.5 bg-slate-50 dark:bg-slate-950/60 p-4 text-center">
              <Loader2 size={26} className="animate-spin text-cyan-600 dark:text-cyan-400" />
              <div>
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Memuat Peta & Deteksi Lokasi...</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Pastikan izin akses lokasi diizinkan pada browser Anda</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Status Today (Aktivitas Hari Ini) */}
      <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800/90 rounded-3xl p-5 shadow-md dark:shadow-xl backdrop-blur-md transition-colors">
        <div className="flex justify-between items-center mb-5">
          <h3 className="font-bold text-slate-900 dark:text-white text-[15px]">Aktivitas Hari Ini</h3>
          <span className={`px-3 py-1 rounded-full text-xs font-bold border shadow-xs ${
            statusHariIni?.status === "Belum Presensi" 
              ? "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700" :
            statusHariIni?.status === "Sedang Bekerja" 
              ? "bg-cyan-50 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border-cyan-200 dark:border-cyan-500/40" :
                "bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/40"
          }`}>
            {statusHariIni?.status || "Memuat..."}
          </span>
        </div>

        <div className="space-y-4 relative before:absolute before:inset-0 before:ml-[19px] before:-translate-x-px before:h-full before:w-[2px] before:bg-slate-200 dark:before:bg-slate-800">
          {/* Jam Masuk */}
          <div className="relative flex items-center gap-4">
            <div className={`flex items-center justify-center w-10 h-10 rounded-full border-4 border-white dark:border-slate-900 z-10 shrink-0 shadow-md ${
              statusHariIni?.jam_masuk ? 'bg-cyan-500 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
            }`}>
              <span className={`h-2.5 w-2.5 rounded-full ${statusHariIni?.jam_masuk ? 'bg-white' : 'bg-slate-400 dark:bg-slate-600'}`}></span>
            </div>
            <div className="flex-1 py-1">
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-0.5">Presensi Masuk</p>
              <h4 className={`text-lg font-bold font-mono ${statusHariIni?.jam_masuk ? 'text-slate-900 dark:text-white' : 'text-slate-400 dark:text-slate-500'}`}>
                {statusHariIni?.jam_masuk || "--:--"}
              </h4>
            </div>
          </div>

          {/* Jam Keluar */}
          <div className="relative flex items-center gap-4">
            <div className={`flex items-center justify-center w-10 h-10 rounded-full border-4 border-white dark:border-slate-900 z-10 shrink-0 shadow-md ${
              statusHariIni?.jam_keluar ? 'bg-emerald-500 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
            }`}>
              <span className={`h-2.5 w-2.5 rounded-full ${statusHariIni?.jam_keluar ? 'bg-white' : 'bg-slate-400 dark:bg-slate-600'}`}></span>
            </div>
            <div className="flex-1 py-1">
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-0.5">Presensi Keluar</p>
              <h4 className={`text-lg font-bold font-mono ${statusHariIni?.jam_keluar ? 'text-slate-900 dark:text-white' : 'text-slate-400 dark:text-slate-500'}`}>
                {statusHariIni?.jam_keluar || "--:--"}
              </h4>
            </div>
          </div>

          {/* Sesi Lembur jika ada */}
          {(statusHariIni?.jam_masuk_lembur || statusHariIni?.status?.includes("Lembur")) && (
            <>
              <div className="relative flex items-center gap-4">
                <div className={`flex items-center justify-center w-10 h-10 rounded-full border-4 border-white dark:border-slate-900 z-10 shrink-0 shadow-md ${
                  statusHariIni?.jam_masuk_lembur ? 'bg-amber-500 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                }`}>
                  <span className={`h-2.5 w-2.5 rounded-full ${statusHariIni?.jam_masuk_lembur ? 'bg-white' : 'bg-slate-400 dark:bg-slate-600'}`}></span>
                </div>
                <div className="flex-1 py-1">
                  <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-0.5">Mulai Lembur</p>
                  <h4 className={`text-lg font-bold font-mono ${statusHariIni?.jam_masuk_lembur ? 'text-slate-900 dark:text-white' : 'text-slate-400 dark:text-slate-500'}`}>
                    {statusHariIni?.jam_masuk_lembur || "--:--"}
                  </h4>
                </div>
              </div>

              <div className="relative flex items-center gap-4">
                <div className={`flex items-center justify-center w-10 h-10 rounded-full border-4 border-white dark:border-slate-900 z-10 shrink-0 shadow-md ${
                  statusHariIni?.jam_keluar_lembur ? 'bg-rose-500 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                }`}>
                  <span className={`h-2.5 w-2.5 rounded-full ${statusHariIni?.jam_keluar_lembur ? 'bg-white' : 'bg-slate-400 dark:bg-slate-600'}`}></span>
                </div>
                <div className="flex-1 py-1">
                  <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-0.5">Selesai Lembur</p>
                  <h4 className={`text-lg font-bold font-mono ${statusHariIni?.jam_keluar_lembur ? 'text-slate-900 dark:text-white' : 'text-slate-400 dark:text-slate-500'}`}>
                    {statusHariIni?.jam_keluar_lembur || "--:--"}
                  </h4>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Sisa Hak Cuti & Riwayat Pengajuan */}
      {infoCuti && (
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800/90 rounded-3xl p-5 shadow-md dark:shadow-xl backdrop-blur-md transition-colors space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Palmtree size={18} className="stroke-[2.5]" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-[15px]">
                  Sisa Hak Cuti ({infoCuti.tahun})
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Terpakai {infoCuti.terpakai_disetujui} hari • Menunggu {infoCuti.menunggu_persetujuan} hari
                </p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                {infoCuti.sisa_hak_cuti}
              </span>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                {" "}
                / {infoCuti.jatah_tahunan} Hari
              </span>
            </div>
          </div>

          <Link
            href="/pegawai/pengajuan?tab=riwayat"
            className="w-full py-2.5 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center justify-between transition-colors"
          >
            <span>Lihat Riwayat & Detail Hak Cuti</span>
            <ArrowRight size={15} className="stroke-[2.5]" />
          </Link>
        </div>
      )}

    </div>
  );
}

function LogOutIcon(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

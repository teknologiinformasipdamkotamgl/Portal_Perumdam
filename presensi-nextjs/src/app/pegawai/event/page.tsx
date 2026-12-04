"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, MapPin, Camera, Check, X, CheckCircle2, AlertCircle, Loader2, Sparkles, Navigation } from "lucide-react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { getEventConfigAndStatus, submitPresensiEvent } from "@/app/actions/event";
import { calculateDistance } from "@/lib/haversine";

const MapComponent = dynamic(() => import("@/components/MapComponent"), { ssr: false });

export default function PresensiEventPage() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [hasAttended, setHasAttended] = useState(false);
  const [eventLokasi, setEventLokasi] = useState<any>(null);

  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);

  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Load status & event config
  useEffect(() => {
    getEventConfigAndStatus().then((res) => {
      if (res.success) {
        setHasAttended(Boolean(res.hasAttended));
        setEventLokasi(res.eventLokasi);
      }
      setLoading(false);
    });

    // Start GPS with continuous watching
    if ("geolocation" in navigator) {
      const watchId = navigator.geolocation.watchPosition(
        (pos) => {
          setCoords({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
        },
        () => {
          setErrorMsg("Akses GPS diperlukan untuk memverifikasi lokasi event.");
        },
        { enableHighAccuracy: true }
      );

      return () => {
        navigator.geolocation.clearWatch(watchId);
      };
    } else {
      setErrorMsg("Perangkat ini tidak mendukung GPS.");
    }
  }, []);

  // Start Camera when not yet attended
  useEffect(() => {
    if (!hasAttended && !capturedPhoto) {
      navigator.mediaDevices
        ?.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 850 } } })
        .then((s) => {
          setStream(s);
          if (videoRef.current) {
            videoRef.current.srcObject = s;
          }
        })
        .catch(() => {
          setErrorMsg("Gagal mengakses kamera depan perangkat. Pastikan izin kamera telah diberikan.");
        });
    }

    return () => {
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [hasAttended, capturedPhoto]);

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      // Mirror horizontal for natural selfie
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
      setCapturedPhoto(dataUrl);

      // Stop stream to free camera resource
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        setStream(null);
      }
    }
  };

  const retakePhoto = () => {
    setCapturedPhoto(null);
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 850 } } })
      .then((s) => {
        setStream(s);
        if (videoRef.current) {
          videoRef.current.srcObject = s;
        }
      });
  };

  const handleSubmit = async () => {
    if (!coords) {
      setErrorMsg("Menunggu sinyal koordinat GPS perangkat...");
      return;
    }
    if (!capturedPhoto) {
      setErrorMsg("Silakan ambil foto selfie kehadiran terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");

    const res = await submitPresensiEvent({
      latitude: coords.lat,
      longitude: coords.lng,
      image_base64: capturedPhoto,
    });

    setSubmitting(false);

    if (res.success) {
      setSuccessMsg(res.message || "Presensi event berhasil dicatat!");
      setHasAttended(true);
      setTimeout(() => {
        router.push("/pegawai");
        router.refresh();
      }, 1500);
    } else {
      setErrorMsg(res.message);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-slate-400 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-cyan-500" />
        <p className="text-sm">Memuat status kegiatan event...</p>
      </div>
    );
  }

  // Calculate Distance & Radius Validation
  let distance: number | null = null;
  let isInside = false;
  if (coords && eventLokasi?.latitude && eventLokasi?.longitude) {
    distance = Math.round(
      calculateDistance(coords.lat, coords.lng, eventLokasi.latitude, eventLokasi.longitude)
    );
    isInside = distance <= (eventLokasi.radius || 100);
  }

  return (
    <div className="space-y-5 animate-in fade-in pb-10">
      {/* Top Header */}
      <div className="flex items-center gap-3">
        <Link
          href="/pegawai"
          className="w-9 h-9 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs flex items-center justify-center text-slate-700 dark:text-slate-200 hover:text-cyan-600 transition-colors"
        >
          <ArrowLeft size={18} />
        </Link>
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white leading-tight">Presensi Event / Upacara</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Pencatatan daftar hadir kegiatan luar kantor</p>
        </div>
      </div>

      {/* Event Info Card */}
      <div className="bg-gradient-to-br from-indigo-900 via-indigo-950 to-slate-900 text-white p-5 rounded-3xl shadow-lg border border-indigo-700/50 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-300">
              {eventLokasi?.nama_lokasi || "Lokasi Event Resmi"}
            </span>
          </div>
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-200 border border-indigo-400/30">
            Radius: {eventLokasi?.radius || 100}m
          </span>
        </div>
        <p className="text-sm font-bold text-white">
          {eventLokasi?.alamat_lokasi || "Kegiatan Upacara / Event Kedinasan"}
        </p>
        <div className="flex items-center gap-1.5 text-xs text-indigo-200/80 pt-1">
          <MapPin size={13} className="text-indigo-400 shrink-0" />
          <span className="truncate">
            Titik Koordinat: {eventLokasi ? `${eventLokasi.latitude.toFixed(5)}, ${eventLokasi.longitude.toFixed(5)}` : "Belum diatur"}
          </span>
        </div>
      </div>

      {/* Notifications */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs flex items-center gap-2.5 shadow-xs">
          <AlertCircle size={16} className="shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-2.5 shadow-xs">
          <CheckCircle2 size={16} className="shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {hasAttended ? (
        /* Status Card Saat Sudah Mengisi Kehadiran Event */
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 text-center shadow-md space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto border border-emerald-200 dark:border-emerald-800 shadow-sm">
            <CheckCircle2 size={36} />
          </div>
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Daftar Hadir Terisi</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
            Anda telah berhasil mengisi daftar hadir kegiatan event untuk hari ini.
          </p>
          <div className="pt-2">
            <Link
              href="/pegawai"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 transition-colors shadow-xs"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* 1. KAMERA SECTION (DI ATAS PETA - SAMA PERSIS SEPERTI DI MENU PRESENSI) */}
          <div className="bg-white dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-5 shadow-md dark:shadow-xl">
            <div className="aspect-[3/4] bg-black rounded-2xl overflow-hidden relative shadow-inner">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover transform -scale-x-100 ${capturedPhoto ? 'hidden' : 'block'}`}
              />

              {capturedPhoto && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={capturedPhoto} className="w-full h-full object-cover" alt="Foto Kehadiran Event" />
              )}

              {/* Face Guide Oval Overlay (Persis seperti menu presensi) */}
              {!capturedPhoto && (
                <div className="absolute inset-0 pointer-events-none">
                  <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[62%] h-[52%] border-4 rounded-[100px] shadow-[0_0_0_9999px_rgba(0,0,0,0.35)] transition-colors duration-300 ${
                    isInside ? 'border-cyan-400/90 shadow-cyan-950/40' : 'border-amber-400/90'
                  }`}></div>
                  <div className="absolute bottom-5 left-0 right-0 text-center px-4">
                    <span className="bg-black/70 text-white text-xs font-semibold px-3.5 py-1.5 rounded-full backdrop-blur-md border border-white/20 shadow-md">
                      Posisikan wajah Anda di dalam bingkai oval
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Shutter / Action Controls */}
            <div className="mt-5 flex justify-center">
              {!capturedPhoto ? (
                /* Shutter Button Bulat Besar Bergaya Smartphone (Persis Menu Presensi) */
                <button
                  type="button"
                  onClick={capturePhoto}
                  className="relative w-20 h-20 rounded-full flex items-center justify-center transition-all bg-white hover:scale-105 active:scale-95 shadow-[0_0_20px_rgba(0,0,0,0.25)] dark:shadow-[0_0_25px_rgba(6,182,212,0.3)]"
                  title="Ambil Foto Kehadiran"
                >
                  <div className="w-16 h-16 rounded-full border-[3.5px] border-cyan-500 bg-white flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-cyan-500 to-blue-600 active:opacity-80"></div>
                  </div>
                </button>
              ) : (
                /* Tombol Ambil Ulang & Kirim Presensi */
                <div className="flex gap-3 w-full">
                  <button
                    type="button"
                    onClick={retakePhoto}
                    disabled={submitting}
                    className="flex-1 py-3.5 px-4 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold rounded-2xl flex items-center justify-center gap-2 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors active:scale-98 shadow-xs"
                  >
                    <X size={18} className="stroke-[2.5]" />
                    <span>Ulangi</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={submitting || !coords}
                    className="flex-1 py-3.5 px-4 font-bold rounded-2xl flex items-center justify-center gap-2 text-white bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500 hover:from-emerald-500 hover:to-teal-500 transition-all shadow-md shadow-emerald-900/30 active:scale-98 disabled:opacity-50"
                  >
                    {submitting ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : (
                      <>
                        <Check size={18} className="stroke-[2.5]" />
                        <span>Kirim Presensi</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 2. PETA SECTION (DI BAWAH KAMERA) */}
          <div className="bg-white dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-5 shadow-md dark:shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-cyan-50 dark:bg-cyan-950/80 text-cyan-600 dark:text-cyan-400 border border-cyan-200 dark:border-cyan-800/60 shadow-2xs">
                  <MapPin size={17} className="stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-[15px] leading-tight">Lokasi Anda</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Sistem memverifikasi lokasi secara otomatis</p>
                </div>
              </div>
              {distance !== null && eventLokasi && (
                <span
                  className={`text-[11px] font-bold px-3 py-1 rounded-full border flex items-center gap-1.5 shadow-xs ${
                    isInside
                      ? "bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/40"
                      : "bg-rose-50 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-500/40"
                  }`}
                >
                  {isInside ? (
                    <>Area Valid ({distance}m)</>
                  ) : (
                    <>Di Luar Area ({distance}m)</>
                  )}
                </span>
              )}
            </div>

            {/* Map Canvas */}
            <div className="h-52 sm:h-60 w-full bg-slate-100 dark:bg-slate-950 rounded-2xl overflow-hidden relative z-0 border border-slate-200 dark:border-slate-800 shadow-inner">
              {coords && eventLokasi ? (
                <MapComponent
                  locationCoords={coords}
                  officeLocation={{
                    lat: eventLokasi.latitude,
                    lng: eventLokasi.longitude,
                    radius: eventLokasi.radius || 100,
                  }}
                  radiusColor={isInside ? "#10b981" : "#ef4444"}
                  showPopup={true}
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-slate-500 dark:text-slate-400 gap-2 bg-slate-50 dark:bg-slate-950/60 p-4 text-center">
                  <Loader2 size={24} className="animate-spin text-cyan-600 dark:text-cyan-400" />
                  <p className="text-xs font-semibold">Memuat Peta Lokasi Event & GPS...</p>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

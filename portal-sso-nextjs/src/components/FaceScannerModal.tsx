"use client";

import { useEffect, useRef, useState } from "react";
import { X, ScanFace, Loader2, CheckCircle2 } from "lucide-react";

function getEAR(eye: { x: number; y: number }[]) {
  const v1 = Math.hypot(eye[1].x - eye[5].x, eye[1].y - eye[5].y);
  const v2 = Math.hypot(eye[2].x - eye[4].x, eye[2].y - eye[4].y);
  const h = Math.hypot(eye[0].x - eye[3].x, eye[0].y - eye[3].y);
  if (h === 0) return 0;
  return (v1 + v2) / (2.0 * h);
}

interface FaceScannerModalProps {
  isOpen: boolean;
  mode: "register" | "login";
  onClose: () => void;
  onCaptured: (descriptor: number[]) => Promise<void>;
}

export default function FaceScannerModal({
  isOpen,
  mode,
  onClose,
  onCaptured,
}: FaceScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const earHistoryRef = useRef<number[]>([]);
  const doneRef = useRef(false);

  const [statusMsg, setStatusMsg] = useState("Memuat model pengenalan wajah...");
  const [aligned, setAligned] = useState(false);
  const [verified, setVerified] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    doneRef.current = false;
    earHistoryRef.current = [];
    setAligned(false);
    setVerified(false);
    setProcessing(false);
    setErrorMsg(null);
    setStatusMsg("Memuat model pengenalan wajah...");

    const stopAll = () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };

    const start = async () => {
      try {
        const faceapi = await import("@vladmandic/face-api");
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri("/models"),
          faceapi.nets.faceLandmark68TinyNet.loadFromUri("/models"),
          faceapi.nets.faceRecognitionNet.loadFromUri("/models"),
        ]);
        if (cancelled) return;

        setStatusMsg("Membuka kamera...");
        const mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        if (cancelled) {
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = mediaStream;
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
          await videoRef.current.play();
        }
        setStatusMsg("Posisikan wajah di tengah lingkaran");

        const loop = async () => {
          if (cancelled || doneRef.current) return;
          const video = videoRef.current;
          if (video && video.readyState === 4 && video.videoWidth > 0) {
            try {
              const detection = await faceapi
                .detectSingleFace(
                  video,
                  new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 })
                )
                .withFaceLandmarks(true)
                .withFaceDescriptor();

              if (detection) {
                const { x, y, width, height } = detection.detection.box;
                const vw = video.videoWidth;
                const vh = video.videoHeight;
                const cx = x + width / 2;
                const cy = y + height / 2;
                const centeredX = Math.abs(cx - vw / 2) < vw * 0.16;
                const centeredY = Math.abs(cy - vh / 2) < vh * 0.16;
                const ratio = Math.max(width, height) / Math.min(vw, vh);

                if (centeredX && centeredY && ratio >= 0.22 && ratio <= 0.65) {
                  setAligned(true);
                  setStatusMsg("Wajah pas! Kedipkan mata sekali...");

                  const leftEAR = getEAR(detection.landmarks.getLeftEye());
                  const rightEAR = getEAR(detection.landmarks.getRightEye());
                  const avgEAR = (leftEAR + rightEAR) / 2.0;

                  earHistoryRef.current.push(avgEAR);
                  if (earHistoryRef.current.length > 30) earHistoryRef.current.shift();

                  const minEAR = Math.min(...earHistoryRef.current);
                  const maxEAR = Math.max(...earHistoryRef.current);
                  const lastEAR = earHistoryRef.current[earHistoryRef.current.length - 1];

                  const dropped = minEAR <= maxEAR * 0.80 || minEAR <= 0.27;
                  const reopened = lastEAR >= maxEAR * 0.90 || lastEAR - minEAR >= 0.045;

                  if (
                    earHistoryRef.current.length >= 4 &&
                    dropped &&
                    reopened &&
                    maxEAR - minEAR >= 0.04
                  ) {
                    doneRef.current = true;
                    setVerified(true);
                    setProcessing(true);
                    setStatusMsg(
                      mode === "register"
                        ? "Wajah terverifikasi! Menyimpan ke database..."
                        : "Wajah terverifikasi! Mencocokkan akun..."
                    );
                    const descriptor = Array.from(detection.descriptor);
                    stopAll();
                    try {
                      await onCaptured(descriptor);
                    } catch (err: any) {
                      setErrorMsg(err?.message || "Proses gagal, silakan coba lagi");
                      setProcessing(false);
                    }
                    return;
                  }
                } else {
                  setAligned(false);
                  earHistoryRef.current = [];
                  if (ratio < 0.22) setStatusMsg("Mendekat ke kamera");
                  else if (ratio > 0.65) setStatusMsg("Mundur dikit, terlalu dekat");
                  else setStatusMsg("Posisikan wajah di tengah lingkaran");
                }
              } else {
                setAligned(false);
                earHistoryRef.current = [];
                setStatusMsg("Wajah tidak terdeteksi");
              }
            } catch {}
          }
          rafRef.current = requestAnimationFrame(loop);
        };

        rafRef.current = requestAnimationFrame(loop);
      } catch (err: any) {
        if (!cancelled) {
          setErrorMsg(
            err?.name === "NotAllowedError"
              ? "Izin kamera ditolak. Mohon izinkan akses kamera di browser."
              : "Gagal mengakses kamera atau memuat model AI."
          );
        }
      }
    };

    start();
    return () => {
      cancelled = true;
      stopAll();
    };
  }, [isOpen, mode, onCaptured]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm max-h-[92dvh] flex flex-col shadow-2xl overflow-hidden text-white">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2 text-sm font-bold">
            <ScanFace className="w-4 h-4 text-cyan-400" />
            <span>{mode === "register" ? "Daftarkan Wajah" : "Login Face Recognition"}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 sm:p-4 space-y-3 overflow-y-auto">
          <div className="relative aspect-[3/4] max-h-[62dvh] w-full mx-auto rounded-2xl overflow-hidden bg-slate-950 border border-slate-800">
            <video
              ref={videoRef}
              playsInline
              muted
              className="w-full h-full object-cover -scale-x-100"
            />
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div
                className={`w-44 h-56 sm:w-48 sm:h-60 rounded-full border-2 transition-colors ${
                  verified
                    ? "border-emerald-400 shadow-[0_0_24px_rgba(52,211,153,0.4)]"
                    : aligned
                    ? "border-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.35)]"
                    : "border-rose-400/80"
                }`}
              />
            </div>

            <div className="absolute bottom-3 inset-x-3 flex justify-center">
              <div
                className="px-3 py-1.5 rounded-full bg-black/75 backdrop-blur-md text-xs font-medium flex items-center gap-1.5 text-center"
                style={{ color: "#ffffff" }}
              >
                {processing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400 shrink-0" />
                ) : verified ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                ) : null}
                <span>{statusMsg}</span>
              </div>
            </div>
          </div>

          {errorMsg && (
            <div
              className="px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs font-medium"
              style={{ color: "#ef4444" }}
            >
              {errorMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

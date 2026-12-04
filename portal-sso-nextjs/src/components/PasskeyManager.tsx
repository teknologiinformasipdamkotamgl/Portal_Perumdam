"use client";

import { useCallback, useEffect, useState } from "react";
import { browserSupportsWebAuthn, startRegistration } from "@simplewebauthn/browser";
import { Fingerprint, Plus, Trash2, CheckCircle2, Smartphone, Loader2, ScanFace } from "lucide-react";
import dynamic from "next/dynamic";

const FaceScannerModal = dynamic(() => import("./FaceScannerModal"), {
  ssr: false,
});

type PasskeyItem = {
  id: number;
  device_name: string | null;
  created_at: string;
};

function detectDeviceLabel(): string {
  if (typeof navigator === "undefined") return "Perangkat Saya";
  const ua = navigator.userAgent;
  if (/iPhone/i.test(ua)) return "iPhone (Face ID / Touch ID)";
  if (/iPad/i.test(ua)) return "iPad (Face ID / Touch ID)";
  if (/Android/i.test(ua)) return "HP Android (Sidik Jari / Wajah)";
  if (/Macintosh/i.test(ua)) return "Mac (Touch ID)";
  if (/Windows/i.test(ua)) return "Windows (Windows Hello)";
  return "Perangkat Biometrik";
}

export default function PasskeyManager() {
  const [supported, setSupported] = useState(false);
  const [devices, setDevices] = useState<PasskeyItem[]>([]);
  const [faceRegistered, setFaceRegistered] = useState(false);
  const [faceModalOpen, setFaceModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadDevices = async () => {
    try {
      const [pkRes, faceRes] = await Promise.all([
        fetch("/api/auth/passkey"),
        fetch("/api/auth/face"),
      ]);
      if (pkRes.ok) {
        const data = await pkRes.json();
        setDevices(Array.isArray(data) ? data : []);
      }
      if (faceRes.ok) {
        const faceData = await faceRes.json();
        setFaceRegistered(Boolean(faceData.registered));
      }
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    setSupported(browserSupportsWebAuthn());
    loadDevices();
  }, []);

  const handleFaceCaptured = useCallback(async (descriptor: number[]) => {
    const res = await fetch("/api/auth/face", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ descriptor }),
    });
    const data = await res.json();
    if (!res.ok || !data.registered) {
      throw new Error(data.error || "Gagal menyimpan data wajah");
    }
    setFaceModalOpen(false);
    setFaceRegistered(true);
    setMessage({ type: "ok", text: "Data wajah berhasil disimpan ke database! Bisa dipakai login di perangkat mana pun." });
  }, []);

  const handleDeleteFace = async () => {
    if (!confirm("Hapus data pengenalan wajah dari akun Anda?")) return;
    const res = await fetch("/api/auth/face", { method: "DELETE" });
    if (res.ok) {
      setFaceRegistered(false);
      setMessage({ type: "ok", text: "Data wajah berhasil dihapus." });
    }
  };

  const handleRegister = async () => {
    setMessage(null);
    setRegistering(true);
    try {
      const optRes = await fetch("/api/auth/passkey/register-options", { method: "POST" });
      if (!optRes.ok) {
        const err = await optRes.json();
        throw new Error(err.error || "Gagal memulai pendaftaran biometrik");
      }
      const options = await optRes.json();
      const attResp = await startRegistration(options);

      const verifyRes = await fetch("/api/auth/passkey/register-verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          response: attResp,
          deviceName: detectDeviceLabel(),
        }),
      });
      const verifyData = await verifyRes.json();
      if (!verifyRes.ok || !verifyData.verified) {
        throw new Error(verifyData.error || "Verifikasi biometrik gagal");
      }

      setMessage({ type: "ok", text: "Perangkat biometrik berhasil didaftarkan!" });
      await loadDevices();
    } catch (err: any) {
      if (err?.name === "NotAllowedError") {
        setMessage({ type: "err", text: "Pendaftaran biometrik dibatalkan." });
      } else {
        setMessage({ type: "err", text: err?.message || "Gagal mendaftarkan biometrik" });
      }
    } finally {
      setRegistering(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Hapus akses login biometrik dari perangkat ini?")) return;
    try {
      const res = await fetch(`/api/auth/passkey?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        await loadDevices();
      }
    } catch {}
  };

  return (
    <section className="rounded-2xl p-5 bg-slate-900/70 border border-slate-800/90 shadow-md space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 shrink-0">
            <Fingerprint className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              Login Cepat Biometrik (Sidik Jari / Face ID)
              {devices.length > 0 && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                  <CheckCircle2 className="w-3 h-3" />
                  Aktif ({devices.length})
                </span>
              )}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Daftarkan perangkat ini agar login berikutnya cukup pakai sidik jari atau Face ID tanpa mengetik password.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
          {supported && (
            <button
              type="button"
              onClick={handleRegister}
              disabled={registering}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-3.5 py-2.5 sm:py-2 rounded-lg text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white transition-colors disabled:opacity-50 cursor-pointer"
            >
              {registering ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memindai...</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Daftarkan Sidik Jari</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setMessage(null);
              setFaceModalOpen(true);
            }}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-3.5 py-2.5 sm:py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 transition-all cursor-pointer"
          >
            <ScanFace className="w-4 h-4 text-cyan-400" />
            <span>{faceRegistered ? "Perbarui Wajah" : "Daftarkan Wajah"}</span>
          </button>

          {faceRegistered && (
            <button
              type="button"
              onClick={handleDeleteFace}
              className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 border border-slate-700 transition-colors cursor-pointer"
              title="Hapus data wajah"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {message && (
        <div
          className={`px-3.5 py-2.5 rounded-xl text-xs border ${
            message.type === "ok"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
              : "bg-rose-500/10 border-rose-500/30 text-rose-400"
          }`}
        >
          {message.text}
        </div>
      )}

      {!loading && devices.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
          {devices.map((dev) => (
            <div
              key={dev.id}
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-800/60 border border-slate-700/60 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Smartphone className="w-4 h-4 text-cyan-400 shrink-0" />
                <div className="min-w-0">
                  <p className="font-semibold text-white truncate">
                    {dev.device_name || "Perangkat Biometrik"}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Terdaftar {new Date(dev.created_at).toLocaleDateString("id-ID")}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(dev.id)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                title="Hapus perangkat"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <FaceScannerModal
        isOpen={faceModalOpen}
        mode="register"
        onClose={() => setFaceModalOpen(false)}
        onCaptured={handleFaceCaptured}
      />
    </section>
  );
}

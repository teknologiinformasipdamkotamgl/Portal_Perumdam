"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { signIn, useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, User, Droplets, Eye, EyeOff, Loader2, Fingerprint, ScanFace } from "lucide-react";
import { browserSupportsWebAuthn, startAuthentication } from "@simplewebauthn/browser";
import dynamicImport from "next/dynamic";
import ThemeToggle from "@/components/ThemeToggle";

const FaceScannerModal = dynamicImport(() => import("@/components/FaceScannerModal"), {
  ssr: false,
});

export const dynamic = 'force-dynamic';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, status } = useSession();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [biometricLoading, setBiometricLoading] = useState(false);
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [faceModalOpen, setFaceModalOpen] = useState(false);

  const callbackUrl = searchParams.get("callbackUrl") || "/";

  useEffect(() => {
    setBiometricSupported(browserSupportsWebAuthn());
  }, []);

  useEffect(() => {
    if (status === "authenticated" && session) {
      router.replace(callbackUrl);
    }
  }, [session, status, callbackUrl, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    const res = await signIn("credentials", {
      username,
      password,
      redirect: false,
      callbackUrl,
    });

    if (res?.error) {
      setError("Username atau password salah");
      setLoading(false);
    } else if (res?.url) {
      router.replace(res.url);
    }
  };

  const handleBiometricLogin = async () => {
    setBiometricLoading(true);
    setError("");
    try {
      const optRes = await fetch("/api/auth/passkey/login-options", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim() }),
      });
      if (!optRes.ok) {
        const err = await optRes.json();
        throw new Error(err.error || "Gagal memulai verifikasi biometrik");
      }
      const options = await optRes.json();
      const authResp = await startAuthentication(options);

      const verifyRes = await fetch("/api/auth/passkey/login-verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(authResp),
      });
      const verifyData = await verifyRes.json();
      if (!verifyRes.ok || !verifyData.passkeyToken) {
        throw new Error(verifyData.error || "Verifikasi biometrik gagal");
      }

      const res = await signIn("passkey", {
        passkeyToken: verifyData.passkeyToken,
        redirect: false,
        callbackUrl,
      });

      if (res?.error) {
        throw new Error(res.error);
      } else if (res?.url) {
        router.replace(res.url);
      }
    } catch (err: any) {
      if (err?.name === "NotAllowedError") {
        setError("Login biometrik dibatalkan.");
      } else {
        setError(err?.message || "Gagal masuk dengan biometrik");
      }
      setBiometricLoading(false);
    }
  };

  const handleFaceLogin = useCallback(
    async (descriptor: number[]) => {
      const verifyRes = await fetch("/api/auth/face/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ descriptor, username: username.trim() }),
      });
      const data = await verifyRes.json();
      if (!verifyRes.ok || !data.passkeyToken) {
        throw new Error(data.error || "Wajah tidak cocok");
      }

      const res = await signIn("passkey", {
        passkeyToken: data.passkeyToken,
        redirect: false,
        callbackUrl,
      });

      if (res?.error) {
        throw new Error(res.error);
      } else if (res?.url) {
        setFaceModalOpen(false);
        router.replace(res.url);
      }
    },
    [username, callbackUrl, router]
  );

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--bg-base)" }}>
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: "var(--accent)" }} />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden" style={{ background: "var(--bg-base)" }}>
      <div className="absolute top-4 right-4 z-20">
        <ThemeToggle />
      </div>
      {/* Background grid pattern */}
      <div className="absolute inset-0 opacity-[0.02]"
        style={{ backgroundImage: "linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)", backgroundSize: "40px 40px" }} />

      <div className="relative z-10 w-full max-w-md px-6">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
            style={{ background: "var(--accent-muted)", border: "1px solid var(--accent)" }}>
            <Droplets className="w-8 h-8" style={{ color: "var(--accent)" }} />
          </div>
          <h1 className="text-2xl font-bold" style={{ color: "var(--text-primary)" }}>Portal Perumdam</h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>Sistem Informasi Terpadu</p>
        </div>

        {/* Card */}
        <div className="rounded-xl p-8" style={{ background: "var(--bg-surface)", border: "1px solid var(--border)" }}>
          <h2 className="text-lg font-semibold mb-6" style={{ color: "var(--text-primary)" }}>Masuk ke Akun Anda</h2>

          {error && (
            <div className="mb-4 px-4 py-3 rounded-lg text-sm flex items-center gap-2"
              style={{ background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.35)", color: "var(--danger)" }}>
              <span>⚠</span> {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Username */}
            <div>
              <label className="block text-sm font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
                Username
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: "var(--text-muted)" }} />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Masukkan username"
                  required
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg text-sm outline-none transition-all"
                  style={{
                    background: "var(--bg-base)",
                    border: "1px solid var(--border)",
                    color: "var(--text-primary)",
                  }}
                  onFocus={(e) => e.target.style.borderColor = "var(--accent)"}
                  onBlur={(e) => e.target.style.borderColor = "var(--border)"}
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: "var(--text-muted)" }} />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  required
                  className="w-full pl-10 pr-10 py-2.5 rounded-lg text-sm outline-none transition-all"
                  style={{
                    background: "var(--bg-base)",
                    border: "1px solid var(--border)",
                    color: "var(--text-primary)",
                  }}
                  onFocus={(e) => e.target.style.borderColor = "var(--accent)"}
                  onBlur={(e) => e.target.style.borderColor = "var(--border)"}
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: "var(--text-muted)" }}>
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || biometricLoading}
              className="w-full py-2.5 rounded-lg text-sm font-semibold transition-all flex items-center justify-center gap-2 mt-2 cursor-pointer"
              style={{ background: loading ? "var(--accent-muted)" : "var(--accent)", color: "#fff" }}
            >
              {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Memproses...</> : "Masuk"}
            </button>

            {biometricSupported && (
              <>
                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t" style={{ borderColor: "var(--border)" }} />
                  <span className="px-3 text-xs" style={{ color: "var(--text-muted)" }}>atau</span>
                  <div className="flex-grow border-t" style={{ borderColor: "var(--border)" }} />
                </div>

                <button
                  type="button"
                  onClick={handleBiometricLogin}
                  disabled={loading || biometricLoading}
                  className="w-full py-2.5 rounded-lg text-sm font-semibold transition-all flex items-center justify-center gap-2 border cursor-pointer hover:opacity-90"
                  style={{
                    background: "var(--bg-base)",
                    borderColor: "var(--border)",
                    color: "var(--text-primary)",
                  }}
                >
                  {biometricLoading ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> Memverifikasi Biometrik...</>
                  ) : (
                    <><Fingerprint className="w-4 h-4" style={{ color: "var(--accent)" }} /> Masuk dengan Sidik Jari / Face ID</>
                  )}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                setError("");
                setFaceModalOpen(true);
              }}
              disabled={loading || biometricLoading}
              className="w-full py-2.5 rounded-lg text-sm font-semibold transition-all flex items-center justify-center gap-2 border cursor-pointer hover:opacity-90"
              style={{
                background: "var(--bg-base)",
                borderColor: "var(--border)",
                color: "var(--text-primary)",
              }}
            >
              <ScanFace className="w-4 h-4" style={{ color: "var(--accent)" }} />
              Masuk dengan Wajah (Kamera)
            </button>
          </form>
        </div>

        <FaceScannerModal
          isOpen={faceModalOpen}
          mode="login"
          onClose={() => setFaceModalOpen(false)}
          onCaptured={handleFaceLogin}
        />

        <p className="text-center text-xs mt-6" style={{ color: "var(--text-muted)" }}>
          © {new Date().getFullYear()} Perumdam — Portal Sistem Informasi
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--bg-base)" }}>
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: "var(--accent)" }} />
      </div>
    }>
      <LoginContent />
    </Suspense>
  );
}

export const PORTAL_URL = process.env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:3000";
export const PRESENSI_URL = process.env.NEXT_PUBLIC_PRESENSI_URL || "http://localhost:3001";
export const KEPEGAWAIAN_URL = process.env.NEXT_PUBLIC_KEPEGAWAIAN_URL || "http://localhost:3002";
export const TETE_URL = process.env.NEXT_PUBLIC_TETE_URL || "http://localhost:3003";
export const TETE_API_URL = process.env.TETE_API_URL || process.env.NEXT_PUBLIC_TETE_URL || "http://localhost:3003";
export const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/+$/, "");

export function withBasePath(path: string): string {
  if (!path) return BASE_PATH || "/";
  if (/^https?:\/\//i.test(path) || path.startsWith("data:") || path.startsWith("blob:")) {
    return path;
  }
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (BASE_PATH && (normalized === BASE_PATH || normalized.startsWith(`${BASE_PATH}/`))) {
    return normalized;
  }
  return `${BASE_PATH}${normalized}`;
}

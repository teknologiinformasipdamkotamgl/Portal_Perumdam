import { withBasePath } from "@/lib/urls";

export async function downloadStyledExcel(payload: {
  title: string;
  filename: string;
  headers: string[];
  rows: (string | number)[][];
}) {
  const res = await fetch(withBasePath("/api/admin/export-excel"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error("Gagal membuat file Excel.");
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = payload.filename.endsWith(".xlsx") ? payload.filename : `${payload.filename}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}

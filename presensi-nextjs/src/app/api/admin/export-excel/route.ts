import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { prisma, prismaKep } from "@/lib/prisma";
import ExcelJS from "exceljs";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const role = (session?.user?.role || "").toLowerCase();
    if (!session || (role !== "admin" && role !== "superadmin")) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
    }
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") || "harian";
    const dateStr = searchParams.get("date") || new Date().toISOString().split("T")[0];
    const monthStr = searchParams.get("month") || new Date().toISOString().substring(0, 7);
    const bagianFilter = searchParams.get("bagian") || "";

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "PresPAM - Perumda Tirta Taman Sari";
    workbook.created = new Date();

    // ---------------------------------------------------------------------------------
    // 1. REKAP HARIAN EXCEL
    // ---------------------------------------------------------------------------------
    if (type === "harian") {
      const targetDate = new Date(dateStr);
      const startOfDay = new Date(targetDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(targetDate);
      endOfDay.setHours(23, 59, 59, 999);

      // Ambil daftar pegawai
      const pegawaiWhere: any = {};
      if (bagianFilter) pegawaiWhere.bagian = bagianFilter;
      const pegawais: any[] = await prismaKep.pegawai.findMany({
        where: pegawaiWhere,
        select: { id: true, nama: true, nik: true, bagian: true, jabatan: true },
        orderBy: { nama: "asc" },
      });

      const pegawaiIds = pegawais.map((p: any) => p.id);
      const presensiRaw = await prisma.presensi.findMany({
        where: {
          tanggal_masuk: { gte: startOfDay, lte: endOfDay },
          id_pegawai: { in: pegawaiIds },
        },
        orderBy: { jam_masuk: "asc" },
      });

      const presensiMap = new Map<number, any>();
      presensiRaw.forEach((p) => {
        if (!presensiMap.has(p.id_pegawai as number)) {
          presensiMap.set(p.id_pegawai as number, p);
        }
      });

      const sheet = workbook.addWorksheet(`Rekap ${dateStr}`);
      sheet.columns = [
        { header: "No", key: "no", width: 6 },
        { header: "Nama Pegawai", key: "nama", width: 32 },
        { header: "NIK", key: "nik", width: 14 },
        { header: "Bagian / Divisi", key: "bagian", width: 26 },
        { header: "Jabatan", key: "jabatan", width: 24 },
        { header: "Jam Masuk", key: "jam_masuk", width: 14 },
        { header: "Jam Pulang", key: "jam_keluar", width: 14 },
        { header: "Durasi Kerja", key: "durasi", width: 18 },
        { header: "Status Keterlambatan", key: "status", width: 22 },
        { header: "Keterangan", key: "keterangan", width: 20 },
      ];

      // Styling Header
      const headerRow = sheet.getRow(1);
      headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
      headerRow.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF0284C7" }, // Blue sky 600
      };
      headerRow.alignment = { vertical: "middle", horizontal: "center" };
      headerRow.height = 28;

      let no = 1;
      pegawais.forEach((pegawai: any) => {
        const pres = presensiMap.get(pegawai.id);
        let jamMasukStr = "-";
        let jamKeluarStr = "-";
        let durasiStr = "-";
        let statusStr = "Tidak Hadir / Belum Presensi";
        let keterangan = pres?.keterangan || "-";

        if (pres) {
          if (pres.jam_masuk) {
            const d = new Date(pres.jam_masuk);
            jamMasukStr = `${d.getUTCHours().toString().padStart(2, "0")}:${d.getUTCMinutes().toString().padStart(2, "0")}`;

            // Perhitungan keterlambatan jika jam_masuk_kantor ada (default 07:30)
            const jamKantorMinutes = 7 * 60 + 30; // 07:30
            const jamMasukMinutes = d.getUTCHours() * 60 + d.getUTCMinutes();
            const selisih = jamMasukMinutes - jamKantorMinutes;
            if (selisih > 0) {
              const jamTerlambat = Math.floor(selisih / 60);
              const menitTerlambat = selisih % 60;
              statusStr = `Terlambat (${jamTerlambat > 0 ? `${jamTerlambat}j ` : ""}${menitTerlambat}m)`;
            } else {
              statusStr = "Tepat Waktu (On Time)";
            }
          }

          if (pres.jam_keluar) {
            const dK = new Date(pres.jam_keluar);
            jamKeluarStr = `${dK.getUTCHours().toString().padStart(2, "0")}:${dK.getUTCMinutes().toString().padStart(2, "0")}`;
          }

          if (pres.jam_masuk && pres.jam_keluar) {
            const diffMs = new Date(pres.jam_keluar).getTime() - new Date(pres.jam_masuk).getTime();
            if (diffMs > 0) {
              const totalMins = Math.floor(diffMs / (1000 * 60));
              const hours = Math.floor(totalMins / 60);
              const mins = totalMins % 60;
              durasiStr = `${hours} Jam ${mins} Menit`;
            }
          }
        }

        const row = sheet.addRow({
          no: no++,
          nama: pegawai.nama,
          nik: pegawai.nik || "-",
          bagian: pegawai.bagian || "-",
          jabatan: pegawai.jabatan || "-",
          jam_masuk: jamMasukStr,
          jam_keluar: jamKeluarStr,
          durasi: durasiStr,
          status: statusStr,
          keterangan,
        });

        // Highlight warna status
        const statusCell = row.getCell("status");
        if (statusStr.includes("Tepat Waktu")) {
          statusCell.font = { color: { argb: "FF16A34A" }, bold: true };
        } else if (statusStr.includes("Terlambat")) {
          statusCell.font = { color: { argb: "FFDC2626" }, bold: true };
        } else {
          statusCell.font = { color: { argb: "FF6B7280" } };
        }

        row.alignment = { vertical: "middle" };
        row.getCell("no").alignment = { horizontal: "center" };
        row.getCell("nik").alignment = { horizontal: "center" };
        row.getCell("jam_masuk").alignment = { horizontal: "center" };
        row.getCell("jam_keluar").alignment = { horizontal: "center" };
      });

      sheet.views = [{ state: "frozen", ySplit: 1 }];

      const buffer = await workbook.xlsx.writeBuffer();
      return new NextResponse(buffer, {
        status: 200,
        headers: {
          "Content-Disposition": `attachment; filename="Rekap_Presensi_Harian_${dateStr}.xlsx"`,
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        },
      });
    }

    // ---------------------------------------------------------------------------------
    // 2. REKAP BULANAN EXCEL
    // ---------------------------------------------------------------------------------
    if (type === "bulanan") {
      const [yearStr, monthNumStr] = monthStr.split("-");
      const year = parseInt(yearStr);
      const monthNum = parseInt(monthNumStr) - 1;

      const startDate = new Date(year, monthNum, 1);
      const endDate = new Date(year, monthNum + 1, 0, 23, 59, 59, 999);

      const pegawaiWhere: any = {};
      if (bagianFilter) pegawaiWhere.bagian = bagianFilter;
      const pegawais: any[] = await prismaKep.pegawai.findMany({
        where: pegawaiWhere,
        select: { id: true, nama: true, nik: true, bagian: true },
        orderBy: { nama: "asc" },
      });

      const pegawaiIds = pegawais.map((p: any) => p.id);
      const presensiList = await prisma.presensi.findMany({
        where: {
          tanggal_masuk: { gte: startDate, lte: endDate },
          id_pegawai: { in: pegawaiIds },
        },
      });

      // Group per pegawai
      const userPresensiMap = new Map<number, any[]>();
      presensiList.forEach((p) => {
        const arr = userPresensiMap.get(p.id_pegawai as number) || [];
        arr.push(p);
        userPresensiMap.set(p.id_pegawai as number, arr);
      });

      const sheet = workbook.addWorksheet(`Rekap ${monthStr}`);
      sheet.columns = [
        { header: "No", key: "no", width: 6 },
        { header: "Nama Pegawai", key: "nama", width: 34 },
        { header: "NIK", key: "nik", width: 14 },
        { header: "Bagian / Divisi", key: "bagian", width: 28 },
        { header: "Total Hari Hadir", key: "total_hadir", width: 18 },
        { header: "Total Jam Kerja", key: "total_jam", width: 20 },
        { header: "Jumlah Terlambat", key: "jml_terlambat", width: 18 },
        { header: "Akumulasi Menit Terlambat", key: "menit_terlambat", width: 26 },
      ];

      const headerRow = sheet.getRow(1);
      headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
      headerRow.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF0D9488" }, // Teal 600
      };
      headerRow.alignment = { vertical: "middle", horizontal: "center" };
      headerRow.height = 28;

      let no = 1;
      pegawais.forEach((pegawai: any) => {
        const records = userPresensiMap.get(pegawai.id) || [];
        let totalHadir = 0;
        let totalKerjaMins = 0;
        let countTerlambat = 0;
        let totalMenitTerlambat = 0;

        const jamKantorMinutes = 7 * 60 + 30; // 07:30

        records.forEach((p) => {
          totalHadir++;
          if (p.jam_masuk) {
            const d = new Date(p.jam_masuk);
            const masukMinutes = d.getUTCHours() * 60 + d.getUTCMinutes();
            const late = masukMinutes - jamKantorMinutes;
            if (late > 0) {
              countTerlambat++;
              totalMenitTerlambat += late;
            }
          }
          if (p.jam_masuk && p.jam_keluar) {
            const diffMs = new Date(p.jam_keluar).getTime() - new Date(p.jam_masuk).getTime();
            if (diffMs > 0) {
              totalKerjaMins += Math.floor(diffMs / (1000 * 60));
            }
          }
        });

        const totalJamHours = Math.floor(totalKerjaMins / 60);
        const totalJamRemainingMins = totalKerjaMins % 60;

        const row = sheet.addRow({
          no: no++,
          nama: pegawai.nama,
          nik: pegawai.nik || "-",
          bagian: pegawai.bagian || "-",
          total_hadir: `${totalHadir} Hari`,
          total_jam: `${totalJamHours} Jam ${totalJamRemainingMins} Menit`,
          jml_terlambat: countTerlambat > 0 ? `${countTerlambat} Kali` : "0 (Disiplin)",
          menit_terlambat: `${totalMenitTerlambat} Menit`,
        });

        row.alignment = { vertical: "middle" };
        row.getCell("no").alignment = { horizontal: "center" };
        row.getCell("nik").alignment = { horizontal: "center" };
        row.getCell("total_hadir").alignment = { horizontal: "center" };
        row.getCell("jml_terlambat").alignment = { horizontal: "center" };
        row.getCell("menit_terlambat").alignment = { horizontal: "center" };
      });

      sheet.views = [{ state: "frozen", ySplit: 1 }];

      const buffer = await workbook.xlsx.writeBuffer();
      return new NextResponse(buffer, {
        status: 200,
        headers: {
          "Content-Disposition": `attachment; filename="Rekap_Presensi_Bulanan_${monthStr}.xlsx"`,
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        },
      });
    }

    // ---------------------------------------------------------------------------------
    // 3. REKAP IZIN / CUTI EXCEL
    // ---------------------------------------------------------------------------------
    if (type === "izin") {
      const startDateStr = searchParams.get("start") || new Date().toISOString().substring(0, 7) + "-01";
      const endDateStr = searchParams.get("end") || new Date().toISOString().split("T")[0];

      const start = new Date(startDateStr);
      const end = new Date(endDateStr);
      end.setHours(23, 59, 59, 999);

      const izinList = await prisma.absensi.findMany({
        where: {
          tanggal_absen: { gte: start, lte: end },
        },
        orderBy: { tanggal_absen: "desc" },
      });

      const pegawaiIds = [...new Set(izinList.map((i) => i.id_pegawai))];
      const pegawais: any[] = await prismaKep.pegawai.findMany({
        where: { id: { in: pegawaiIds } },
        select: { id: true, nama: true, nik: true, bagian: true },
      });
      const pegawaiMap = new Map<number, any>(pegawais.map((p: any) => [p.id, p]));

      const sheet = workbook.addWorksheet("Rekap Izin & Cuti");
      sheet.columns = [
        { header: "No", key: "no", width: 6 },
        { header: "Nama Pegawai", key: "nama", width: 32 },
        { header: "NIK", key: "nik", width: 14 },
        { header: "Bagian", key: "bagian", width: 24 },
        { header: "Tanggal", key: "tanggal", width: 16 },
        { header: "Jenis Pengajuan", key: "jenis", width: 18 },
        { header: "Keterangan / Alasan", key: "info", width: 34 },
        { header: "Status Persetujuan", key: "status", width: 20 },
      ];

      const headerRow = sheet.getRow(1);
      headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
      headerRow.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF7C3AED" }, // Purple 600
      };
      headerRow.alignment = { vertical: "middle", horizontal: "center" };
      headerRow.height = 28;

      let no = 1;
      izinList.forEach((item) => {
        const peg = pegawaiMap.get(item.id_pegawai);
        let statusStr = "Menunggu Persetujuan";
        if (item.status) {
          const val = item.status.toString();
          if (val === "1" || val.charCodeAt(0) === 49) statusStr = "Disetujui";
          else if (val === "0" || val.charCodeAt(0) === 48) statusStr = "Ditolak";
        }

        const tglFormatted = new Date(item.tanggal_absen).toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
          year: "numeric",
        });

        const row = sheet.addRow({
          no: no++,
          nama: peg?.nama || `Pegawai #${item.id_pegawai}`,
          nik: peg?.nik || "-",
          bagian: peg?.bagian || "-",
          tanggal: tglFormatted,
          jenis: item.keterangan || "Izin",
          info: item.info || "-",
          status: statusStr,
        });

        row.alignment = { vertical: "middle" };
        row.getCell("no").alignment = { horizontal: "center" };
        row.getCell("nik").alignment = { horizontal: "center" };
        row.getCell("tanggal").alignment = { horizontal: "center" };
        row.getCell("status").alignment = { horizontal: "center" };
      });

      sheet.views = [{ state: "frozen", ySplit: 1 }];

      const buffer = await workbook.xlsx.writeBuffer();
      return new NextResponse(buffer, {
        status: 200,
        headers: {
          "Content-Disposition": `attachment; filename="Rekap_Izin_${startDateStr}_sd_${endDateStr}.xlsx"`,
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        },
      });
    }

    return NextResponse.json({ error: "Tipe export tidak valid." }, { status: 400 });
  } catch (error: any) {
    console.error("Export Excel Error:", error);
    return NextResponse.json({ error: error.message || "Gagal export data." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const role = (session?.user?.role || "").toLowerCase();
    if (!session || (role !== "admin" && role !== "superadmin")) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
    }

    const body = await req.json();
    const title = String(body?.title || "Laporan Presensi");
    const rawFilename = String(body?.filename || "laporan.xlsx").replace(/[^a-zA-Z0-9._-]/g, "_");
    const filename = rawFilename.endsWith(".xlsx") ? rawFilename : `${rawFilename}.xlsx`;
    const headers: string[] = Array.isArray(body?.headers) ? body.headers.map(String) : [];
    const rows: any[][] = Array.isArray(body?.rows) ? body.rows : [];

    if (headers.length === 0) {
      return NextResponse.json({ error: "Header kolom tidak boleh kosong." }, { status: 400 });
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "PresPAM - Perumdam Tirta Gemilang";
    workbook.created = new Date();

    const sheet = workbook.addWorksheet("Laporan");

    // Title Banner
    const titleRow = sheet.addRow([title]);
    titleRow.font = { bold: true, size: 13, color: { argb: "FFFFFFFF" } };
    titleRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F172A" } };
    titleRow.alignment = { vertical: "middle", horizontal: "left" };
    titleRow.height = 28;
    if (headers.length > 1) {
      sheet.mergeCells(1, 1, 1, headers.length);
    }

    // Header Row
    const headerRow = sheet.addRow(headers);
    headerRow.height = 24;
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0284C7" } };
      cell.alignment = { vertical: "middle", horizontal: "center" };
      cell.border = {
        top: { style: "thin", color: { argb: "FFCBD5E1" } },
        bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
        left: { style: "thin", color: { argb: "FFCBD5E1" } },
        right: { style: "thin", color: { argb: "FFCBD5E1" } },
      };
    });

    // Data Rows
    rows.forEach((r, idx) => {
      const dataRow = sheet.addRow(r);
      dataRow.height = 20;
      dataRow.eachCell((cell) => {
        cell.font = { size: 10 };
        cell.alignment = { vertical: "middle" };
        if (idx % 2 === 1) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
        }
        cell.border = {
          top: { style: "thin", color: { argb: "FFE2E8F0" } },
          bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
          left: { style: "thin", color: { argb: "FFE2E8F0" } },
          right: { style: "thin", color: { argb: "FFE2E8F0" } },
        };
      });
    });

    // Auto column width
    headers.forEach((h, i) => {
      let maxLen = h.length;
      rows.forEach((r) => {
        const val = r[i] !== undefined && r[i] !== null ? String(r[i]) : "";
        if (val.length > maxLen) maxLen = val.length;
      });
      sheet.getColumn(i + 1).width = Math.min(45, Math.max(10, maxLen + 4));
    });

    sheet.views = [{ state: "frozen", ySplit: 2 }];

    const buffer = await workbook.xlsx.writeBuffer();
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      },
    });
  } catch (error: any) {
    console.error("Export Excel POST Error:", error);
    return NextResponse.json({ error: error.message || "Gagal export Excel." }, { status: 500 });
  }
}

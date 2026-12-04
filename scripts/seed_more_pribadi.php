<?php
$pdo = new PDO('mysql:host=127.0.0.1;port=3306;charset=utf8mb4', 'root', '');

$morePribadi = [
    [
        'id_pegawai' => 24, // Titus Wahyu
        'id_atasan' => 21,  // Ardiyanto (Asmen IT)
        'tanggal' => '2026-11-05',
        'jam_keluar' => '10:00',
        'jam_masuk' => '11:45',
        'jam_keluar_aktual' => '10:05',
        'jam_masuk_aktual' => '11:40',
        'keterangan' => 'pribadi',
        'keperluan' => 'Perpanjangan dokumen kependudukan & administrasi perbankan',
        'status' => 'selesai',
        'petugas_scan' => 'Pos Keamanan Gerbang Utama'
    ],
    [
        'id_pegawai' => 25, // Danang Bagus
        'id_atasan' => 21,
        'tanggal' => '2026-11-04',
        'jam_keluar' => '13:30',
        'jam_masuk' => '15:15',
        'jam_keluar_aktual' => '13:30',
        'jam_masuk_aktual' => '15:10',
        'keterangan' => 'pribadi',
        'keperluan' => 'Menjemput dan mengantar anak kontrol dokter spesialis anak',
        'status' => 'selesai',
        'petugas_scan' => 'Pos Keamanan Gerbang Utama'
    ],
    [
        'id_pegawai' => 26, // Ian Mahesa
        'id_atasan' => 21,
        'tanggal' => '2026-11-09',
        'jam_keluar' => '10:30',
        'jam_masuk' => '12:15',
        'jam_keluar_aktual' => '10:35',
        'jam_masuk_aktual' => '12:10',
        'keterangan' => 'pribadi',
        'keperluan' => 'Takziah ke keluarga kerabat yang meninggal dunia',
        'status' => 'selesai',
        'petugas_scan' => 'Pos Keamanan Gerbang Utama'
    ],
    [
        'id_pegawai' => 24, // Titus Wahyu
        'id_atasan' => 21,
        'tanggal' => '2026-11-11',
        'jam_keluar' => '14:00',
        'jam_masuk' => '15:30',
        'jam_keluar_aktual' => '14:05',
        'jam_masuk_aktual' => '15:25',
        'keterangan' => 'pribadi',
        'keperluan' => 'Urusan perpanjangan STNK kendaraan bermotor di Samsat Kota Magelang',
        'status' => 'selesai',
        'petugas_scan' => 'Pos Keamanan Gerbang Utama'
    ],
    [
        'id_pegawai' => 25, // Danang Bagus
        'id_atasan' => 21,
        'tanggal' => '2026-11-10',
        'jam_keluar' => '11:00',
        'jam_masuk' => '12:30',
        'jam_keluar_aktual' => '11:02',
        'jam_masuk_aktual' => '12:25',
        'keterangan' => 'pribadi',
        'keperluan' => 'Keperluan keluarga mendesak / administrasi kantor pos',
        'status' => 'selesai',
        'petugas_scan' => 'Pos Keamanan Gerbang Utama'
    ]
];

$stmt = $pdo->prepare("
    INSERT INTO presensi.ijin 
    (id_pegawai, id_atasan, tanggal, jam_keluar, jam_masuk, jam_keluar_aktual, jam_masuk_aktual, keterangan, keperluan, status, petugas_scan, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
");

foreach ($morePribadi as $p) {
    $stmt->execute([
        $p['id_pegawai'],
        $p['id_atasan'],
        $p['tanggal'],
        $p['jam_keluar'],
        $p['jam_masuk'],
        $p['jam_keluar_aktual'],
        $p['jam_masuk_aktual'],
        $p['keterangan'],
        $p['keperluan'],
        $p['status'],
        $p['petugas_scan']
    ]);
    echo "✓ [Izin Pribadi] Pegawai ID {$p['id_pegawai']} - Tgl {$p['tanggal']} ({$p['keperluan']})\n";
}

echo "Selesai menambahkan data dummy izin pribadi!\n";


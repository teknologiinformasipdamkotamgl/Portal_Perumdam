<?php
$pdo = new PDO('mysql:host=127.0.0.1;port=3306;charset=utf8mb4', 'root', '');

function hitungMenit($startStr, $endStr) {
  if (!$startStr || !$endStr) return 0;
  $s = explode(':', $startStr);
  $e = explode(':', $endStr);
  if (count($s) < 2 || count($e) < 2) return 0;
  $sh = (int)$s[0]; $sm = (int)$s[1];
  $eh = (int)$e[0]; $em = (int)$e[1];
  $diff = ($eh * 60 + $em) - ($sh * 60 + $sm);
  if ($diff < 0) $diff += 24 * 60;
  return $diff;
}

$stmt = $pdo->query("SELECT id, id_pegawai, tanggal, jam_mulai, jam_selesai, jam_mulai_aktual, jam_selesai_aktual FROM presensi.lembur WHERE tanggal BETWEEN '2026-11-01' AND '2026-11-30'");
$rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

echo "Total rows: " . count($rows) . "\n";
$totalMenit = 0;
foreach ($rows as $r) {
  $d = hitungMenit($r['jam_mulai_aktual'], $r['jam_selesai_aktual']);
  $totalMenit += $d;
  echo "ID {$r['id']} (peg {$r['id_pegawai']}): [{$r['jam_mulai_aktual']}] - [{$r['jam_selesai_aktual']}] => {$d} mnt\n";
}
echo "Total Menit Lembur: {$totalMenit}\n";


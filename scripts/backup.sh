#!/usr/bin/env bash
set -euo pipefail

# Backup otomatis Database (MySQL & PostgreSQL) dan Docker Volumes Portal Perumdam
# Jalankan manual: ./scripts/backup.sh
# Atau via cron (contoh jam 02:00 setiap hari):
# 0 2 * * * /home/developer/Portal_Perumdam/scripts/backup.sh >> /var/log/portal_backup.log 2>&1

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
cd "$PROJECT_DIR"

if [ -f ".env" ]; then
  set -a
  # shellcheck disable=SC1091
  source ".env"
  set +a
fi

BACKUP_ROOT="${BACKUP_DIR:-$PROJECT_DIR/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
TIMESTAMP="$(date +%Y-%m-%d_%H%M%S)"
TARGET_DIR="$BACKUP_ROOT/$TIMESTAMP"

mkdir -p "$TARGET_DIR"
echo "=== Memulai backup Portal Perumdam ($TIMESTAMP) ==="

# 1. Backup MySQL (presensi & kepegawaian)
MYSQL_PASS="${MYSQL_ROOT_PASSWORD:-xyz123}"
if docker ps --format '{{.Names}}' | grep -q '^hrd-mysql$'; then
  for DB_NAME in presensi kepegawaian; do
    echo "-> Dumping MySQL database: $DB_NAME"
    docker exec hrd-mysql mysqldump \
      -u root -p"$MYSQL_PASS" \
      --single-transaction --routines --triggers \
      "$DB_NAME" | gzip > "$TARGET_DIR/mysql_${DB_NAME}.sql.gz"
  done
else
  echo "WARNING: Container hrd-mysql tidak berjalan, backup MySQL dilewati."
fi

# 2. Backup PostgreSQL (tete)
PG_USER="${POSTGRES_USER:-postgres}"
PG_DB="${POSTGRES_DB:-digital_signature_db}"
if docker ps --format '{{.Names}}' | grep -q '^hrd-postgres$'; then
  echo "-> Dumping PostgreSQL database: $PG_DB"
  docker exec hrd-postgres pg_dump -U "$PG_USER" "$PG_DB" | gzip > "$TARGET_DIR/postgres_${PG_DB}.sql.gz"
else
  echo "WARNING: Container hrd-postgres tidak berjalan, backup PostgreSQL dilewati."
fi

# 3. Backup Docker Volumes (dokumen TTE & foto presensi)
for VOL_NAME in umum_hrd_tete_storage umum_hrd_presensi_foto umum_hrd_presensi_foto_pegawai umum_hrd_presensi_uploads; do
  if docker volume inspect "$VOL_NAME" >/dev/null 2>&1; then
    echo "-> Archiving volume: $VOL_NAME"
    docker run --rm \
      -v "$VOL_NAME:/source:ro" \
      -v "$TARGET_DIR:/backup" \
      alpine tar czf "/backup/${VOL_NAME}.tar.gz" -C /source .
  fi
done

# 4. Hapus backup lebih lama dari RETENTION_DAYS
echo "-> Membersihkan backup lebih lama dari $RETENTION_DAYS hari..."
find "$BACKUP_ROOT" -maxdepth 1 -mindepth 1 -type d -mtime +"$RETENTION_DAYS" -exec rm -rf {} +

echo "=== Backup selesai disimpan di: $TARGET_DIR ==="

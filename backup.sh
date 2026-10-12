#!/bin/bash
# Todolist SQLite auto-backup (WAL-safe via sqlite3 .backup)
# Keeps last 7 daily backups. Location: /opt/todolist-app/backups/
BACKUP_DIR="/opt/todolist-app/backups"
DB_FILE="/opt/todolist-app/backend/data/todolist.db"
DATE=$(date +%Y%m%d)

mkdir -p "$BACKUP_DIR"

if [ ! -f "$DB_FILE" ]; then
  echo "[$(date)] ERROR: Database not found at $DB_FILE"
  exit 1
fi

# sqlite3 .backup is safe with WAL (consistent snapshot, no need to stop the app)
if sqlite3 "$DB_FILE" ".backup $BACKUP_DIR/todolist-${DATE}.db"; then
  echo "[$(date)] Backup done: todolist-${DATE}.db ($(du -h "$BACKUP_DIR/todolist-${DATE}.db" | cut -f1))"
else
  echo "[$(date)] ERROR: sqlite3 .backup failed"
  exit 1
fi

# Keep only last 7 backups
cd "$BACKUP_DIR"
ls -1t todolist-*.db 2>/dev/null | tail -n +8 | xargs -r rm -f
echo "[$(date)] Cleanup done, kept $(ls todolist-*.db 2>/dev/null | wc -l) backups"

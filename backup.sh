#!/bin/bash
# Todolist SQLite auto-backup script
# Keeps 7 daily backups

BACKUP_DIR="/root/.openclaw/workspace-ky/code/todolist-app/backups"
DB_FILE="/root/.openclaw/workspace-ky/code/todolist-app/backend/data/todolist.db"
DATE=$(date +%Y%m%d)

mkdir -p "$BACKUP_DIR"

if [ -f "$DB_FILE" ]; then
  cp "$DB_FILE" "$BACKUP_DIR/todolist-${DATE}.db"
  echo "[$(date)] Backup done: todolist-${DATE}.db"
else
  echo "[$(date)] ERROR: Database not found at $DB_FILE"
  exit 1
fi

# Keep only last 7 backups
cd "$BACKUP_DIR"
ls -1t todolist-*.db 2>/dev/null | tail -n +8 | xargs -r rm -f
echo "[$(date)] Cleanup done, kept $(ls todolist-*.db 2>/dev/null | wc -l) backups"

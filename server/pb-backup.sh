#!/bin/bash
# PocketBase backup: SQLite-bestand veilig kopieren naar /root/backups
BACKUP_DIR=/root/backups
DATE=$(date +%Y%m%d_%H%M%S)
mkdir -p "$BACKUP_DIR"
# veiligste kopie: sqlite3 backup (consistent zelfs midden in schrijfacties)
if command -v sqlite3 >/dev/null; then
  sqlite3 /opt/pocketbase/pb_data/data.db ".backup '$BACKUP_DIR/data-$DATE.db'"
else
  cp /opt/pocketbase/pb_data/data.db "$BACKUP_DIR/data-$DATE.db"
fi
# hou 30 dagen aan
find "$BACKUP_DIR" -name "data-*.db" -mtime +30 -delete

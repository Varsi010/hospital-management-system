# Backup and restore (local academic setup)

The specification asks for daily database backups, weekly full backups, a disaster recovery plan and an audit trail.
For this local, single-machine academic deployment:

| Requirement | What is implemented |
|---|---|
| Daily database backup | `scripts/backup-db.ps1` (mysqldump, consistent snapshot), scheduled daily with Windows Task Scheduler |
| Weekly full backup | Same script with `-IncludeUploads` (database + private patient documents), scheduled weekly |
| Retention | `-KeepDays` (default 30) deletes older backup files |
| Restore | `scripts/restore-db.ps1` (asks for confirmation) |
| Audit trail | `audit_logs` table, viewable under *Administration → Audit Log* |
| High availability / disaster recovery | **Not implemented.** This is future deployment work (see below). |

## Prerequisites

- `mysqldump.exe` and `mysql.exe` come with MySQL Server, usually in `C:\Program Files\MySQL\MySQL Server 8.0\bin`.
  Either add that folder to `PATH` or pass `-MysqlBin "<folder>"`.
- The DB user in `server/.env` needs `SELECT, LOCK TABLES, SHOW VIEW, TRIGGER` for backups and full rights on the
  database for restores.

## Manual backup

```powershell
cd <project folder>
powershell -ExecutionPolicy Bypass -File scripts\backup-db.ps1
powershell -ExecutionPolicy Bypass -File scripts\backup-db.ps1 -IncludeUploads   # full backup
```

Files are written to `backups\` as `hms_db_YYYYMMDD_HHMMSS.sql` (and `uploads_YYYYMMDD_HHMMSS.zip`).
The password is passed through a temporary option file, never on the command line.

## Scheduling (Windows Task Scheduler)

1. Open **Task Scheduler**, then **Create Basic Task**, name it "HMS daily backup", set it to **Daily** at 02:00.
2. Action: **Start a program**
   - Program: `powershell.exe`
   - Arguments: `-ExecutionPolicy Bypass -File "C:\path\to\hms\scripts\backup-db.ps1"`
3. Create a second task, "HMS weekly full backup", **Weekly**, with arguments that add `-IncludeUploads -KeepDays 90`.
4. Copy the `backups\` folder regularly to another drive or cloud storage. A backup on the same disk does not protect
   against disk failure.

## Restore

1. Stop the API server.
2. Run:
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\restore-db.ps1 -BackupFile backups\hms_db_20260101_020000.sql
   ```
   Type `YES` to confirm. The dump contains `CREATE DATABASE` / `USE`, so it restores into the database it was taken from.
3. If you also need documents, extract the matching `uploads_*.zip` into `server\uploads\`.
4. Start the API and sign in to verify.

**Test your restores.** For example, restore into a copy on another laptop once per term.

## Future work (not implemented)

- Off-site, encrypted backups with automated verification
- MySQL binary logging for point-in-time recovery
- Replication or a managed database service for high availability
- A documented RTO/RPO and disaster-recovery runbook for a real deployment

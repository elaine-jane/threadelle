# Threadelle

A custom shirt printing shop system. Customers upload or build designs, order printed shirts and pay. Staff and admins review designs, move orders along and manage accounts.

| Folder | What it is |
| --- | --- |
| `threadelle/` | Frontend: React + Vite |
| `backend/` | Backend: PHP API (runs on XAMPP) |
| `database/` | MariaDB schema (`threadelle_db_schema.sql`) and EER diagrams (MySQL Workbench) |

## Running it locally

1. **Database.** Start MySQL in XAMPP. Create a database named `threadelle_db` and import `database/threadelle_db_schema.sql`.
2. **Backend.** Copy `backend/` to `C:\xampp\htdocs\threadelle_backend` and start Apache. The connection settings are in `backend/config/db.php` (user `root`, no password by default).
3. **Frontend.**
   ```
   cd threadelle
   npm install
   npm run dev
   ```

The database is in third normal form (3NF). Changes to it are recorded in `backend/migrations/`.

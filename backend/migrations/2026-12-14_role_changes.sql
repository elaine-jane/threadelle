-- =====================================================================
-- Threadelle - 2026-12-14   (MariaDB 10.4, run ONCE on threadelle_db)
--
-- A history of role changes (admin -> Customers / Team -> Change role),
-- like order_log is for orders: whose role changed, from what to what,
-- which admin did it and when.
--   changed_by is SET NULL if that admin's account is removed later,
--   so the history itself is never lost.
--
-- Only adds a table, but take a backup first anyway
-- (backups/threadelle_db_before_role_changes_2026-12-14.sql).
-- =====================================================================

CREATE TABLE role_changes (
    change_id   INT        AUTO_INCREMENT PRIMARY KEY,
    user_id     INT        NOT NULL,     -- the account whose role changed
    old_role    ENUM('customer','staff','admin') NOT NULL,
    new_role    ENUM('customer','staff','admin') NOT NULL,
    changed_by  INT        DEFAULT NULL, -- the admin who changed it
    changed_at  TIMESTAMP  NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_role_changes_user (user_id),
    KEY fk_role_changes_admin (changed_by),
    CONSTRAINT fk_role_changes_user  FOREIGN KEY (user_id)    REFERENCES users (user_id) ON DELETE CASCADE,
    CONSTRAINT fk_role_changes_admin FOREIGN KEY (changed_by) REFERENCES users (user_id) ON DELETE SET NULL,
    CONSTRAINT chk_role_changes_differ CHECK (old_role <> new_role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

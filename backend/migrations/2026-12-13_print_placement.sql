-- =====================================================================
-- Threadelle - 2026-12-13   (MariaDB 10.4, run ONCE on threadelle_db)
--
-- Let customers move and resize their artwork inside the print area.
-- Three numbers on the order, each from 0 to 1 (see src/data/garmentShapes.js):
--   print_x, print_y  = where the artwork sits in the space left over
--                       (0 = left/top edge, 1 = right/bottom edge)
--   print_scale       = how big it is (1 = fills the print area, 0.3 = smallest)
-- All three NULL = the standard spot (full size, centred at the top),
-- so every order placed before today keeps looking the same.
--
-- ALTER commits on its own, so take a backup first
-- (backups/threadelle_db_before_print_placement_2026-12-13.sql).
-- =====================================================================

ALTER TABLE orders
    ADD COLUMN print_x     DECIMAL(4,3) DEFAULT NULL AFTER print_location,
    ADD COLUMN print_y     DECIMAL(4,3) DEFAULT NULL AFTER print_x,
    ADD COLUMN print_scale DECIMAL(4,3) DEFAULT NULL AFTER print_y,
    ADD CONSTRAINT chk_orders_print_placement CHECK (
        (print_x IS NULL AND print_y IS NULL AND print_scale IS NULL)
        OR (print_x BETWEEN 0 AND 1 AND print_y BETWEEN 0 AND 1 AND print_scale BETWEEN 0.3 AND 1)
    );

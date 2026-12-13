-- =====================================================================
-- Threadelle - 2026-12-14   (MariaDB 10.4, run ONCE on threadelle_db)
--
-- Third normal form: a value that can be worked out from other data is not
-- stored (the same idea as the order_totals view). Four columns go:
--
--  1. orders.customer_id
--       Every order has a design, and a design belongs to one customer, so
--       order_id -> design_id -> customer_id was a transitive dependency.
--       The customer of an order is now designs.customer_id (join on design_id).
--       design_id becomes NOT NULL: an order always has a design.
--
--  2. payments.is_cod
--       Followed from payment_method ('Cash at pickup' / 'Cash on delivery').
--       Cash on delivery/pickup is now: payment_method IN those two names.
--
--  3. designs.design_kind
--       Followed from file_url: an uploaded design has a file, a layout made
--       in the design editor has none. A layout is now: file_url IS NULL.
--
--  4. orders.print_location 'custom'
--       Followed from the design being a layout. A layout order now has no
--       print_location (NULL): the layout itself says where everything goes.
--
-- Checked before running: every stored value above matched the worked-out one
-- (0 differences in all four), so no information is lost.
--
-- ALTER commits on its own, so take a backup first
-- (backups/threadelle_db_before_third_normal_form_2026-12-14.sql).
-- =====================================================================

-- 1. orders.customer_id
ALTER TABLE orders
    DROP FOREIGN KEY fk_orders_customer,
    DROP FOREIGN KEY fk_orders_design;
ALTER TABLE orders
    DROP INDEX idx_orders_customer,
    DROP COLUMN customer_id,
    MODIFY COLUMN design_id INT NOT NULL,
    ADD CONSTRAINT fk_orders_design FOREIGN KEY (design_id) REFERENCES designs (design_id);

-- 4. orders.print_location: 'custom' becomes NULL, then the value leaves the list
ALTER TABLE orders MODIFY COLUMN print_location ENUM('front','back','sleeve','custom') DEFAULT NULL;
UPDATE orders SET print_location = NULL WHERE print_location = 'custom';
ALTER TABLE orders
    MODIFY COLUMN print_location ENUM('front','back','sleeve') DEFAULT NULL,
    -- a position inside the print area only makes sense when there is one print location
    ADD CONSTRAINT chk_orders_placement_needs_location CHECK (print_location IS NOT NULL OR print_scale IS NULL);

-- 2. payments.is_cod
ALTER TABLE payments DROP COLUMN is_cod;

-- 3. designs.design_kind (its CHECK used the column, so it goes first)
ALTER TABLE designs
    DROP CONSTRAINT chk_designs_kind_file,
    DROP COLUMN design_kind;

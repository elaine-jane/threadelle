-- =====================================================================
-- Threadelle - 2026-12-01   (MariaDB 10.4, run ONCE on threadelle_db)
--
-- 1. order_items in 2NF. Its key is (order_id, variant_id), but design_id,
--    method_id, print_location and unit_price depended on order_id only
--    (the app picks one of each per order). They move to orders.
-- 2. customers table: what kind of customer an account is.
--
-- ALTER commits on its own, so take a backup first
-- (backups/threadelle_db_before_2nf_2026-12-01.sql).
-- =====================================================================

-- Safety check: one row per order. If an order has items with different
-- details, the primary key fails here, BEFORE anything is changed.
CREATE TEMPORARY TABLE order_print (
    order_id       INT PRIMARY KEY,
    design_id      INT NULL,
    method_id      TINYINT NOT NULL,
    print_location VARCHAR(10) NOT NULL,
    unit_price     DECIMAL(10,2) NOT NULL
);
INSERT INTO order_print
SELECT DISTINCT order_id, design_id, method_id, print_location, unit_price FROM order_items;

-- 1a. Copy to orders (nullable while it is being filled)
ALTER TABLE orders
    ADD COLUMN design_id      INT NULL AFTER shipping_address_id,
    ADD COLUMN method_id      TINYINT NULL AFTER design_id,
    ADD COLUMN print_location ENUM('front', 'back', 'sleeve') NULL AFTER method_id,
    ADD COLUMN unit_price     DECIMAL(10,2) NULL AFTER delivery_method;

UPDATE orders o JOIN order_print p ON p.order_id = o.order_id
SET o.design_id = p.design_id, o.method_id = p.method_id,
    o.print_location = p.print_location, o.unit_price = p.unit_price;

-- 1b. The total now reads the price from the order
CREATE OR REPLACE VIEW order_totals AS
SELECT o.order_id,
       COALESCE(SUM(i.quantity), 0)                                  AS quantity,
       COALESCE(SUM(i.quantity), 0) * o.unit_price + o.setup_fee     AS subtotal,
       COALESCE(SUM(i.quantity), 0) * o.unit_price + o.setup_fee + o.delivery_fee AS total_amount
FROM orders o
LEFT JOIN order_items i ON i.order_id = o.order_id
GROUP BY o.order_id, o.unit_price, o.setup_fee, o.delivery_fee;

-- 1c. Make them required and linked
ALTER TABLE orders
    MODIFY method_id      TINYINT NOT NULL,
    MODIFY print_location ENUM('front', 'back', 'sleeve') NOT NULL,
    MODIFY unit_price     DECIMAL(10,2) NOT NULL,
    ADD CONSTRAINT fk_orders_design FOREIGN KEY (design_id) REFERENCES designs (design_id)       ON DELETE RESTRICT,
    ADD CONSTRAINT fk_orders_method FOREIGN KEY (method_id) REFERENCES print_methods (method_id) ON DELETE RESTRICT;

-- 1d. order_items keeps only its key and what depends on the WHOLE key
ALTER TABLE order_items DROP FOREIGN KEY fk_items_design, DROP FOREIGN KEY fk_items_method;
ALTER TABLE order_items
    DROP PRIMARY KEY,
    DROP COLUMN order_item_id,
    DROP COLUMN design_id,
    DROP COLUMN method_id,
    DROP COLUMN print_location,
    DROP COLUMN unit_price,
    ADD PRIMARY KEY (order_id, variant_id),
    DROP INDEX uq_item;

DROP TEMPORARY TABLE order_print;

-- 2. Customer type (accounts made before today stay NULL = not asked)
CREATE TABLE customers (
    user_id        INT PRIMARY KEY,
    customer_type  ENUM('individual', 'company', 'school', 'organization') NULL,
    company_name   VARCHAR(100) NULL,               -- name of the company, school or organization
    CONSTRAINT fk_customers_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO customers (user_id) SELECT user_id FROM users WHERE role = 'customer';

-- =====================================================================
-- Threadelle - migrate the live threadelle_db to schema_clean_draft.sql
-- Run once. MariaDB 10.4. ALTER/DROP statements commit on their own, so
-- take a backup first (backups/threadelle_db_before_clean_schema_2026-11-25.sql).
-- =====================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- ---------------------------------------------------------------------
-- 1. Copy data into the new columns BEFORE anything is dropped
-- ---------------------------------------------------------------------

-- Garment cost: product_variants.unit_cost (same for every variant) -> products.unit_cost
ALTER TABLE products ADD COLUMN unit_cost DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER base_price;
UPDATE products p
JOIN (SELECT product_id, MIN(unit_cost) AS cost FROM product_variants GROUP BY product_id) v
  ON v.product_id = p.product_id
SET p.unit_cost = v.cost;

-- Print method cost: store_settings.method_cost_N -> print_methods.unit_cost
ALTER TABLE print_methods ADD COLUMN unit_cost DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER price_per_print;
UPDATE print_methods m
JOIN store_settings s ON s.setting_key = CONCAT('method_cost_', m.method_id)
SET m.unit_cost = s.setting_value;
DELETE FROM store_settings WHERE setting_key LIKE 'method_cost\_%';

-- Order totals: split the stored totals into the fee snapshot columns.
--   subtotal = items + setup fee        -> setup_fee    = subtotal - items
--   total    = subtotal - discount + delivery -> delivery_fee = total - subtotal + discount
ALTER TABLE orders
    ADD COLUMN setup_fee    DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER delivery_method,
    ADD COLUMN delivery_fee DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER setup_fee;
UPDATE orders o
LEFT JOIN (SELECT order_id, SUM(quantity * unit_price) AS items FROM order_items GROUP BY order_id) i
  ON i.order_id = o.order_id
SET o.setup_fee    = GREATEST(o.subtotal - COALESCE(i.items, 0), 0),
    o.delivery_fee = GREATEST(o.total_amount - o.subtotal + COALESCE(o.discount, 0), 0);

-- ---------------------------------------------------------------------
-- 2. Drop every old foreign key (they are re-created with the draft's names)
-- ---------------------------------------------------------------------

ALTER TABLE addresses        DROP FOREIGN KEY addresses_ibfk_1;
ALTER TABLE auth_tokens      DROP FOREIGN KEY auth_tokens_ibfk_1;
ALTER TABLE designs          DROP FOREIGN KEY designs_ibfk_1, DROP FOREIGN KEY designs_ibfk_2;
ALTER TABLE messages         DROP FOREIGN KEY messages_order_fk, DROP FOREIGN KEY messages_sender_fk;
ALTER TABLE orders           DROP FOREIGN KEY orders_ibfk_1, DROP FOREIGN KEY orders_ibfk_2;
ALTER TABLE order_items      DROP FOREIGN KEY order_items_ibfk_1, DROP FOREIGN KEY order_items_ibfk_2,
                             DROP FOREIGN KEY order_items_ibfk_3, DROP FOREIGN KEY order_items_ibfk_4;
ALTER TABLE payments         DROP FOREIGN KEY payments_ibfk_1;
ALTER TABLE product_variants DROP FOREIGN KEY product_variants_ibfk_1;
ALTER TABLE products         DROP FOREIGN KEY products_ibfk_1;

-- ---------------------------------------------------------------------
-- 3. Remove tables that are no longer used
-- ---------------------------------------------------------------------

DROP TABLE IF EXISTS production_jobs, customers, staff, admins, categories;

-- ---------------------------------------------------------------------
-- 4. Reshape each table to match the draft
-- ---------------------------------------------------------------------

ALTER TABLE users
    MODIFY email     VARCHAR(255) NOT NULL,
    MODIFY role      ENUM('customer', 'staff', 'admin') NOT NULL DEFAULT 'customer',
    MODIFY is_active TINYINT(1)   NOT NULL DEFAULT 1,
    DROP INDEX email,
    ADD UNIQUE KEY uq_users_email (email);

ALTER TABLE auth_tokens
    DROP INDEX token_hash,
    DROP INDEX user_id,
    ADD UNIQUE KEY uq_token_hash (token_hash),
    ADD KEY idx_tokens_user (user_id);

ALTER TABLE addresses
    MODIFY line1       VARCHAR(255) NOT NULL,
    MODIFY line2       VARCHAR(255) NULL,
    MODIFY postal_code VARCHAR(10)  NULL,
    DROP COLUMN country,
    DROP COLUMN address_type,
    DROP INDEX user_id,
    ADD KEY idx_addresses_user (user_id);

ALTER TABLE products
    MODIFY product_id  TINYINT       NOT NULL AUTO_INCREMENT,
    MODIFY name        VARCHAR(50)   NOT NULL,
    MODIFY description VARCHAR(255)  NULL,
    MODIFY unit_cost   DECIMAL(10,2) NOT NULL,
    MODIFY is_active   TINYINT(1)    NOT NULL DEFAULT 1,
    DROP INDEX category_id,
    DROP COLUMN category_id,
    ADD UNIQUE KEY uq_products_name (name);

ALTER TABLE product_variants
    MODIFY product_id TINYINT     NOT NULL,
    MODIFY color      VARCHAR(20) NOT NULL AFTER product_id,
    MODIFY size       ENUM('S', 'M', 'L', 'XL') NOT NULL AFTER color,
    DROP INDEX sku,
    DROP INDEX product_id,
    DROP COLUMN sku,
    DROP COLUMN stock_qty,
    DROP COLUMN unit_cost,
    ADD UNIQUE KEY uq_variant (product_id, color, size);

ALTER TABLE print_methods
    MODIFY method_id TINYINT       NOT NULL AUTO_INCREMENT,
    MODIFY name      VARCHAR(50)   NOT NULL,
    MODIFY setup_fee DECIMAL(10,2) NOT NULL DEFAULT 0,
    MODIFY unit_cost DECIMAL(10,2) NOT NULL,
    DROP COLUMN min_quantity,
    ADD UNIQUE KEY uq_methods_name (name);

ALTER TABLE store_settings CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE designs
    MODIFY original_name   VARCHAR(150) NULL AFTER file_url,
    MODIFY approval_status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
    MODIFY review_note     VARCHAR(255) NULL AFTER approved_by,
    DROP INDEX customer_id,
    DROP INDEX approved_by,
    ADD KEY idx_designs_customer (customer_id);

ALTER TABLE orders
    MODIFY due_date        DATE NOT NULL,
    MODIFY delivery_method ENUM('courier', 'pickup') NOT NULL AFTER order_status,
    MODIFY cancel_reason   VARCHAR(255) NULL AFTER delivery_fee,
    DROP COLUMN subtotal,
    DROP COLUMN discount,
    DROP COLUMN total_amount,
    DROP INDEX customer_id,
    DROP INDEX shipping_address_id,
    ADD KEY idx_orders_customer (customer_id),
    ADD KEY idx_orders_status (order_status);

ALTER TABLE order_items
    MODIFY method_id TINYINT NOT NULL,
    DROP INDEX order_id,
    DROP INDEX variant_id,
    DROP INDEX design_id,
    DROP INDEX method_id,
    ADD UNIQUE KEY uq_item (order_id, variant_id),
    ADD CONSTRAINT chk_item_qty CHECK (quantity > 0);

ALTER TABLE payments
    MODIFY payment_method VARCHAR(50) NOT NULL DEFAULT '',
    DROP INDEX order_id,
    ADD KEY idx_payments_order (order_id),
    ADD CONSTRAINT chk_payment_amount CHECK (amount > 0);

ALTER TABLE order_log CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE order_log
    MODIFY actor_id INT NULL,
    DROP INDEX idx_order,
    ADD KEY idx_log_order (order_id);

ALTER TABLE messages
    DROP INDEX order_id,
    DROP INDEX messages_sender_fk,
    ADD KEY idx_messages_order (order_id);

-- ---------------------------------------------------------------------
-- 5. Re-create the foreign keys (names and ON DELETE rules from the draft)
-- ---------------------------------------------------------------------

SET FOREIGN_KEY_CHECKS = 1;

ALTER TABLE auth_tokens
    ADD CONSTRAINT fk_tokens_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE;
ALTER TABLE addresses
    ADD CONSTRAINT fk_addresses_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE;
ALTER TABLE product_variants
    ADD CONSTRAINT fk_variants_product FOREIGN KEY (product_id) REFERENCES products (product_id) ON DELETE RESTRICT;
ALTER TABLE designs
    ADD CONSTRAINT fk_designs_customer FOREIGN KEY (customer_id) REFERENCES users (user_id) ON DELETE RESTRICT,
    ADD CONSTRAINT fk_designs_reviewer FOREIGN KEY (approved_by) REFERENCES users (user_id) ON DELETE SET NULL;
ALTER TABLE orders
    ADD CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id)         REFERENCES users (user_id)        ON DELETE RESTRICT,
    ADD CONSTRAINT fk_orders_address  FOREIGN KEY (shipping_address_id) REFERENCES addresses (address_id) ON DELETE RESTRICT;
ALTER TABLE order_items
    ADD CONSTRAINT fk_items_order   FOREIGN KEY (order_id)   REFERENCES orders (order_id)             ON DELETE CASCADE,
    ADD CONSTRAINT fk_items_variant FOREIGN KEY (variant_id) REFERENCES product_variants (variant_id) ON DELETE RESTRICT,
    ADD CONSTRAINT fk_items_design  FOREIGN KEY (design_id)  REFERENCES designs (design_id)           ON DELETE RESTRICT,
    ADD CONSTRAINT fk_items_method  FOREIGN KEY (method_id)  REFERENCES print_methods (method_id)     ON DELETE RESTRICT;
ALTER TABLE payments
    ADD CONSTRAINT fk_payments_order FOREIGN KEY (order_id) REFERENCES orders (order_id) ON DELETE CASCADE;
ALTER TABLE order_log
    ADD CONSTRAINT fk_log_order FOREIGN KEY (order_id) REFERENCES orders (order_id) ON DELETE CASCADE,
    ADD CONSTRAINT fk_log_actor FOREIGN KEY (actor_id) REFERENCES users (user_id)   ON DELETE SET NULL;
ALTER TABLE messages
    ADD CONSTRAINT fk_messages_order  FOREIGN KEY (order_id)  REFERENCES orders (order_id) ON DELETE CASCADE,
    ADD CONSTRAINT fk_messages_sender FOREIGN KEY (sender_id) REFERENCES users (user_id)   ON DELETE SET NULL;

-- ---------------------------------------------------------------------
-- 6. Computed totals
-- ---------------------------------------------------------------------

CREATE OR REPLACE VIEW order_totals AS
SELECT o.order_id,
       COALESCE(SUM(i.quantity), 0)                                        AS quantity,
       COALESCE(SUM(i.quantity * i.unit_price), 0) + o.setup_fee           AS subtotal,
       COALESCE(SUM(i.quantity * i.unit_price), 0) + o.setup_fee + o.delivery_fee AS total_amount
FROM orders o
LEFT JOIN order_items i ON i.order_id = o.order_id
GROUP BY o.order_id, o.setup_fee, o.delivery_fee;

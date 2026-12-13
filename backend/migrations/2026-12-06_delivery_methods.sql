-- =====================================================================
-- Threadelle - 2026-12-06   (MariaDB 10.4, run ONCE on threadelle_db)
--
-- Replace store_settings (a key/value list holding only courier_fee and
-- courier_cost) with a proper delivery_methods table, and link orders to it.
--   delivery_methods: one row per way of getting an order (courier, pickup)
--   orders.delivery_method (a fixed list) -> orders.delivery_method_id (FK)
--   store_settings is removed.
-- orders.delivery_fee stays: it is the fee the customer paid at order time.
--
-- ALTER commits on its own, so take a backup first
-- (backups/threadelle_db_before_delivery_methods_2026-12-06.sql).
-- =====================================================================

CREATE TABLE delivery_methods (
    delivery_method_id  TINYINT       AUTO_INCREMENT PRIMARY KEY,
    name                VARCHAR(30)   NOT NULL,          -- the word the app uses: 'courier', 'pickup'
    fee                 DECIMAL(10,2) NOT NULL DEFAULT 0, -- what the customer pays per order
    cost                DECIMAL(10,2) NOT NULL DEFAULT 0, -- what it costs the shop per order
    UNIQUE KEY uq_delivery_methods_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Courier: copy the fee and cost from store_settings (NOT NULL stops here if one is missing)
INSERT INTO delivery_methods (delivery_method_id, name, fee, cost) VALUES
    (1, 'courier',
        (SELECT setting_value FROM store_settings WHERE setting_key = 'courier_fee'),
        (SELECT setting_value FROM store_settings WHERE setting_key = 'courier_cost')),
    (2, 'pickup', 0, 0);

-- Link every order to its delivery method
ALTER TABLE orders ADD COLUMN delivery_method_id TINYINT NULL AFTER order_status;
UPDATE orders o JOIN delivery_methods d ON d.name = o.delivery_method
SET o.delivery_method_id = d.delivery_method_id;

-- NOT NULL stops here if an order did not match a delivery method
ALTER TABLE orders
    MODIFY delivery_method_id TINYINT NOT NULL,
    ADD CONSTRAINT fk_orders_delivery FOREIGN KEY (delivery_method_id)
        REFERENCES delivery_methods (delivery_method_id) ON DELETE RESTRICT,
    DROP COLUMN delivery_method;

DROP TABLE store_settings;

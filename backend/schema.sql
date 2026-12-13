-- =====================================================================
-- Threadelle - cleaned-up schema (APPLIED to threadelle_db on 2026-11-25
-- via migrations/2026-11-25_clean_schema.sql; this file = the current schema)
-- Database: threadelle_db   Engine: InnoDB   Charset: utf8mb4
--
-- Updated 2026-12-06 (migrations/2026-12-06_delivery_methods.sql):
--   store_settings replaced by delivery_methods; orders.delivery_method -> delivery_method_id (FK)
--
-- Updated 2026-12-01 (migrations/2026-12-01_order_items_2nf_and_customers.sql):
--   order_items is in 2NF; customers table (customer_type, company_name) is back
--
-- Changes made on 2026-11-25:
--   Removed tables : customers, staff, admins, production_jobs, categories
--   Removed columns: products.category_id, product_variants.unit_cost/stock_qty/sku,
--                    print_methods.min_quantity, orders.subtotal/discount/total_amount,
--                    addresses.country/address_type
--   Moved          : garment cost -> products.unit_cost
--                    print method cost -> print_methods.unit_cost
--   Added          : orders.setup_fee, orders.delivery_fee (price snapshot at order time)
--                    view order_totals (total is computed, not stored)
--   Fixed FKs      : designs.approved_by -> users (admins can approve too)
--                    order_log.actor_id  -> users (SET NULL when an account is removed)
--
-- This is the single reference for the database structure; keep it in sync
-- with any future migration. It replaces orders_schema.sql, messages_schema.sql
-- and seed_catalog.sql.
--
-- To set up a NEW, empty database: run this whole file (tables, view and
-- starting data). It is safe to re-run: CREATE TABLE IF NOT EXISTS and
-- INSERT IGNORE skip anything that already exists.
-- The live threadelle_db already matches it, so do not run the migration again.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Accounts
-- ---------------------------------------------------------------------

-- Everyone who can log in. "role" alone decides what they may do
-- (replaces the staff / admins sub-tables).
CREATE TABLE IF NOT EXISTS users (
    user_id        INT AUTO_INCREMENT PRIMARY KEY,
    email          VARCHAR(255) NOT NULL,
    password_hash  VARCHAR(255) NOT NULL,
    first_name     VARCHAR(50)  NOT NULL,
    last_name      VARCHAR(50)  NOT NULL,
    phone          VARCHAR(20)  NULL,
    role           ENUM('customer', 'staff', 'admin') NOT NULL DEFAULT 'customer',
    is_active      TINYINT(1)   NOT NULL DEFAULT 1,
    created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- What kind of customer an account is (one row per customer account)
CREATE TABLE IF NOT EXISTS customers (
    user_id        INT PRIMARY KEY,
    customer_type  ENUM('individual', 'company', 'school', 'organization') NULL,   -- NULL = signed up before this was asked
    company_name   VARCHAR(100) NULL,               -- name of the company, school or organization
    CONSTRAINT fk_customers_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Login sessions (one row per signed-in browser)
CREATE TABLE IF NOT EXISTS auth_tokens (
    token_id    INT AUTO_INCREMENT PRIMARY KEY,
    user_id     INT          NOT NULL,
    token_hash  CHAR(64)     NOT NULL,             -- sha256 of the token
    expires_at  DATETIME     NOT NULL,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_token_hash (token_hash),
    KEY idx_tokens_user (user_id),
    CONSTRAINT fk_tokens_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Saved delivery addresses of a customer
CREATE TABLE IF NOT EXISTS addresses (
    address_id   INT AUTO_INCREMENT PRIMARY KEY,
    user_id      INT          NOT NULL,
    line1        VARCHAR(255) NOT NULL,            -- street
    line2        VARCHAR(255) NULL,                -- barangay
    city         VARCHAR(100) NOT NULL,
    province     VARCHAR(100) NULL,
    postal_code  VARCHAR(10)  NULL,
    KEY idx_addresses_user (user_id),
    CONSTRAINT fk_addresses_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 2. Catalog and prices
-- ---------------------------------------------------------------------

-- Garment types (T-shirt, Polo, Hoodie, Jersey)
CREATE TABLE IF NOT EXISTS products (
    product_id   TINYINT AUTO_INCREMENT PRIMARY KEY,
    name         VARCHAR(50)   NOT NULL,
    description  VARCHAR(255)  NULL,
    base_price   DECIMAL(10,2) NOT NULL,           -- selling price per piece
    unit_cost    DECIMAL(10,2) NOT NULL,           -- what one blank garment costs the shop
    is_active    TINYINT(1)    NOT NULL DEFAULT 1,
    UNIQUE KEY uq_products_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Which colour + size combinations exist for each garment
CREATE TABLE IF NOT EXISTS product_variants (
    variant_id  INT AUTO_INCREMENT PRIMARY KEY,
    product_id  TINYINT     NOT NULL,
    color       VARCHAR(20) NOT NULL,
    size        ENUM('S', 'M', 'L', 'XL') NOT NULL,
    UNIQUE KEY uq_variant (product_id, color, size),
    CONSTRAINT fk_variants_product FOREIGN KEY (product_id) REFERENCES products (product_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Screen print, DTF, Embroidery
CREATE TABLE IF NOT EXISTS print_methods (
    method_id        TINYINT AUTO_INCREMENT PRIMARY KEY,
    name             VARCHAR(50)   NOT NULL,
    setup_fee        DECIMAL(10,2) NOT NULL DEFAULT 0,   -- charged once per order
    price_per_print  DECIMAL(10,2) NOT NULL,             -- charged per piece
    unit_cost        DECIMAL(10,2) NOT NULL,             -- shop's cost per piece (was store_settings.method_cost_N)
    UNIQUE KEY uq_methods_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Ways to get an order (courier, pickup), with what the customer pays and what it costs
CREATE TABLE IF NOT EXISTS delivery_methods (
    delivery_method_id  TINYINT       AUTO_INCREMENT PRIMARY KEY,
    name                VARCHAR(30)   NOT NULL,           -- the word the app uses: 'courier', 'pickup'
    fee                 DECIMAL(10,2) NOT NULL DEFAULT 0, -- what the customer pays per order
    cost                DECIMAL(10,2) NOT NULL DEFAULT 0, -- what it costs the shop per order
    UNIQUE KEY uq_delivery_methods_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 3. Designs
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS designs (
    design_id        INT AUTO_INCREMENT PRIMARY KEY,
    customer_id      INT          NOT NULL,
    design_name      VARCHAR(100) NOT NULL,
    file_url         VARCHAR(255) NOT NULL,          -- uploads/designs/<random>.<ext>
    original_name    VARCHAR(150) NULL,              -- file name the customer uploaded
    approval_status  ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
    approved_by      INT          NULL,              -- staff OR admin who reviewed it
    review_note      VARCHAR(255) NULL,              -- reason when rejected
    uploaded_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_designs_customer (customer_id),
    CONSTRAINT fk_designs_customer FOREIGN KEY (customer_id) REFERENCES users (user_id) ON DELETE RESTRICT,
    CONSTRAINT fk_designs_reviewer FOREIGN KEY (approved_by) REFERENCES users (user_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 4. Orders
-- ---------------------------------------------------------------------

-- One row per order. The fees are copied in at order time so later price
-- changes do not change old orders. The total is NOT stored: see order_totals.
CREATE TABLE IF NOT EXISTS orders (
    order_id             INT AUTO_INCREMENT PRIMARY KEY,
    customer_id          INT           NOT NULL,
    shipping_address_id  INT           NULL,         -- NULL for pick-up
    design_id            INT           NULL,
    method_id            TINYINT       NOT NULL,
    print_location       ENUM('front', 'back', 'sleeve') NOT NULL,
    order_date           TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    due_date             DATE          NOT NULL,
    order_status         ENUM('placed', 'in production', 'shipped', 'completed', 'cancelled') NOT NULL DEFAULT 'placed',
    delivery_method_id   TINYINT       NOT NULL,
    unit_price           DECIMAL(10,2) NOT NULL,             -- garment price + print price at order time
    setup_fee            DECIMAL(10,2) NOT NULL DEFAULT 0,   -- print method setup fee at order time
    delivery_fee         DECIMAL(10,2) NOT NULL DEFAULT 0,   -- courier fee at order time (0 for pick-up)
    cancel_reason        VARCHAR(255)  NULL,
    last_reminder        DATETIME      NULL,                 -- last payment reminder sent
    KEY idx_orders_customer (customer_id),
    KEY idx_orders_status (order_status),
    CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id)         REFERENCES users (user_id)        ON DELETE RESTRICT,
    CONSTRAINT fk_orders_address  FOREIGN KEY (shipping_address_id) REFERENCES addresses (address_id) ON DELETE RESTRICT,
    CONSTRAINT fk_orders_design   FOREIGN KEY (design_id)           REFERENCES designs (design_id)    ON DELETE RESTRICT,
    CONSTRAINT fk_orders_method   FOREIGN KEY (method_id)           REFERENCES print_methods (method_id) ON DELETE RESTRICT,
    CONSTRAINT fk_orders_delivery FOREIGN KEY (delivery_method_id)  REFERENCES delivery_methods (delivery_method_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One row per size in an order (garment + colour + size is the variant).
-- 2NF: quantity depends on the whole key; everything that depends on the order
-- alone (design, print method, location, unit price) is in orders.
CREATE TABLE IF NOT EXISTS order_items (
    order_id    INT NOT NULL,
    variant_id  INT NOT NULL,
    quantity    INT NOT NULL,
    PRIMARY KEY (order_id, variant_id),
    KEY fk_items_variant (variant_id),
    CONSTRAINT chk_item_qty CHECK (quantity > 0),
    CONSTRAINT fk_items_order   FOREIGN KEY (order_id)   REFERENCES orders (order_id)            ON DELETE CASCADE,
    CONSTRAINT fk_items_variant FOREIGN KEY (variant_id) REFERENCES product_variants (variant_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Payments of an order (full, half + balance, or cash on delivery)
CREATE TABLE IF NOT EXISTS payments (
    payment_id      INT AUTO_INCREMENT PRIMARY KEY,
    order_id        INT           NOT NULL,
    amount          DECIMAL(10,2) NOT NULL,
    payment_method  VARCHAR(50)   NOT NULL DEFAULT '',
    payment_status  ENUM('pending', 'verifying', 'paid', 'failed', 'refunded') NOT NULL DEFAULT 'pending',
    paid_at         DATETIME      NULL,
    reference_no    VARCHAR(100)  NULL,
    is_cod          TINYINT(1)    NOT NULL DEFAULT 0,
    KEY idx_payments_order (order_id),
    CONSTRAINT chk_payment_amount CHECK (amount > 0),
    CONSTRAINT fk_payments_order FOREIGN KEY (order_id) REFERENCES orders (order_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- What staff/admin did to an order
CREATE TABLE IF NOT EXISTS order_log (
    log_id      INT AUTO_INCREMENT PRIMARY KEY,
    order_id    INT          NOT NULL,
    actor_id    INT          NULL,                   -- NULL if that account was removed
    note        VARCHAR(255) NOT NULL,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_log_order (order_id),
    CONSTRAINT fk_log_order FOREIGN KEY (order_id) REFERENCES orders (order_id) ON DELETE CASCADE,
    CONSTRAINT fk_log_actor FOREIGN KEY (actor_id) REFERENCES users (user_id)   ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Chat, one conversation per order.
-- sender_role is kept on purpose (controlled denormalisation): it would normally
-- come from users.role, but sender_id becomes NULL when an account is removed
-- and a user's role can change later.
CREATE TABLE IF NOT EXISTS messages (
    message_id        INT AUTO_INCREMENT PRIMARY KEY,
    order_id          INT        NOT NULL,
    sender_id         INT        NULL,
    sender_role       ENUM('customer', 'shop') NOT NULL,
    body              TEXT       NOT NULL,
    read_by_customer  TINYINT(1) NOT NULL DEFAULT 0,
    created_at        TIMESTAMP  NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_messages_order (order_id),
    CONSTRAINT fk_messages_order  FOREIGN KEY (order_id)  REFERENCES orders (order_id) ON DELETE CASCADE,
    CONSTRAINT fk_messages_sender FOREIGN KEY (sender_id) REFERENCES users (user_id)   ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 5. Computed values (instead of stored totals)
-- ---------------------------------------------------------------------

CREATE OR REPLACE VIEW order_totals AS
SELECT o.order_id,
       COALESCE(SUM(i.quantity), 0)                                  AS quantity,
       COALESCE(SUM(i.quantity), 0) * o.unit_price + o.setup_fee     AS subtotal,
       COALESCE(SUM(i.quantity), 0) * o.unit_price + o.setup_fee + o.delivery_fee AS total_amount
FROM orders o
LEFT JOIN order_items i ON i.order_id = o.order_id
GROUP BY o.order_id, o.unit_price, o.setup_fee, o.delivery_fee;

-- ---------------------------------------------------------------------
-- 6. Starting data (replaces seed_catalog.sql)
-- ---------------------------------------------------------------------

INSERT IGNORE INTO products (product_id, name, description, base_price, unit_cost, is_active) VALUES
    (1, 'T-shirt',    'Everyday soft cotton',      250.00, 150.00, 1),
    (2, 'Polo shirt', 'Smart, good for uniforms',  380.00, 230.00, 1),
    (3, 'Hoodie',     'Warm fleece pullover',      650.00, 400.00, 1),
    (4, 'Jersey',     'Breathable sports fit',     420.00, 250.00, 1);

INSERT IGNORE INTO print_methods (method_id, name, setup_fee, price_per_print, unit_cost) VALUES
    (1, 'Screen print', 500.00, 40.00, 20.00),
    (2, 'DTF print',      0.00, 60.00, 35.00),
    (3, 'Embroidery',   300.00, 90.00, 55.00);

INSERT IGNORE INTO delivery_methods (delivery_method_id, name, fee, cost) VALUES
    (1, 'courier', 150.00, 100.00),
    (2, 'pickup',    0.00,   0.00);

INSERT IGNORE INTO product_variants (product_id, color, size)
SELECT p.product_id, c.color, s.size
FROM products p
CROSS JOIN (SELECT 'S' AS size UNION ALL SELECT 'M' UNION ALL SELECT 'L' UNION ALL SELECT 'XL') s
CROSS JOIN (SELECT 'White' AS color UNION ALL SELECT 'Black' UNION ALL SELECT 'Navy'
            UNION ALL SELECT 'Red' UNION ALL SELECT 'Gray') c;

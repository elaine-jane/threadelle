-- =====================================================================
-- Threadelle - 2026-12-14   (MariaDB 10.4, run ONCE on threadelle_db)
--
-- The design editor (My designs -> Create a design). A customer arranges their
-- uploaded pictures on every part of the garment and saves it as a "layout".
--
--   designs.design_kind   'file'   = an uploaded picture (as before; has a file_url)
--                         'layout' = made in the editor (no file of its own;
--                                    its pictures are rows of design_layers)
--   designs.preview_product_id / preview_color
--                         = the garment and colour the customer last looked at
--                           in the editor (only for showing it again)
--   design_layers         = one row per picture on a layout: which uploaded
--                           design it shows, on which part of the garment,
--                           where, how big, how turned and in which stack order
--   orders.print_location gets 'custom': the order uses a layout, so the
--                           layout says where everything is printed.
--
-- Positions are fractions of that part's print area, so the same layout fits
-- every garment: center_x / center_y 0 = left/top edge, 1 = right/bottom edge;
-- width / height 1 = as wide/high as the print area.
--
-- ALTER commits on its own, so take a backup first
-- (backups/threadelle_db_before_design_layouts_2026-12-14.sql).
-- =====================================================================

ALTER TABLE designs
    ADD COLUMN design_kind ENUM('file','layout') NOT NULL DEFAULT 'file' AFTER design_name,
    MODIFY COLUMN file_url VARCHAR(255) DEFAULT NULL,
    ADD COLUMN preview_product_id TINYINT DEFAULT NULL AFTER original_name,
    ADD COLUMN preview_color VARCHAR(30) DEFAULT NULL AFTER preview_product_id,
    ADD CONSTRAINT fk_designs_preview_product FOREIGN KEY (preview_product_id) REFERENCES products (product_id),
    ADD CONSTRAINT chk_designs_kind_file CHECK (
        (design_kind = 'file' AND file_url IS NOT NULL) OR (design_kind = 'layout' AND file_url IS NULL)
    );

CREATE TABLE design_layers (
    layer_id          INT          AUTO_INCREMENT PRIMARY KEY,
    design_id         INT          NOT NULL,   -- the layout this picture belongs to
    source_design_id  INT          NOT NULL,   -- the uploaded picture it shows
    garment_part      ENUM('front','back','left_sleeve','right_sleeve') NOT NULL,
    stack_order       SMALLINT     NOT NULL,   -- 0 = at the bottom, higher = on top
    center_x          DECIMAL(6,4) NOT NULL,
    center_y          DECIMAL(6,4) NOT NULL,
    width             DECIMAL(6,4) NOT NULL,
    height            DECIMAL(6,4) NOT NULL,
    rotation          SMALLINT     NOT NULL DEFAULT 0,   -- degrees, -180 to 180
    KEY idx_layers_design (design_id, garment_part, stack_order),
    KEY fk_layers_source (source_design_id),
    CONSTRAINT fk_layers_design FOREIGN KEY (design_id) REFERENCES designs (design_id) ON DELETE CASCADE,
    CONSTRAINT fk_layers_source FOREIGN KEY (source_design_id) REFERENCES designs (design_id),
    CONSTRAINT chk_layers_position CHECK (center_x BETWEEN 0 AND 1 AND center_y BETWEEN 0 AND 1),
    CONSTRAINT chk_layers_size CHECK (width > 0 AND width <= 3 AND height > 0 AND height <= 3),
    CONSTRAINT chk_layers_rotation CHECK (rotation BETWEEN -180 AND 180)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE orders
    MODIFY COLUMN print_location ENUM('front','back','sleeve','custom') NOT NULL;

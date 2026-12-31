USE brown_pos_db;

INSERT IGNORE INTO roles (name) VALUES ('ADMIN');

INSERT IGNORE INTO roles (name) VALUES ('CASHIER');

-- Seed users use BCrypt hashes (inserted only if missing so restarts never overwrite passwords).
INSERT IGNORE INTO users (name, email, password, active, role_id)
VALUES ('System Admin', 'admin@brownpos.com', '$2a$10$KBPVCgKne/DUQm/vkSh6peZG4.5zmA2sn/SO.uJO0qjkgSVIeCfUa', TRUE, (SELECT id FROM roles WHERE name = 'ADMIN'));

INSERT IGNORE INTO users (name, email, password, active, role_id)
VALUES ('Main Cashier', 'cashier@brownpos.com', '$2a$10$kqCPUQgZYhXA/BJg8WjyHOeMUeXXp0APVJW8s5f4jsSqSmPo5mdgG', TRUE, (SELECT id FROM roles WHERE name = 'CASHIER'));

-- Default store settings (inserted only if missing)
INSERT IGNORE INTO store_settings (setting_key, setting_value, value_type, description) VALUES
('STORE_NAME', 'BrownPOS Cafe', 'STRING', 'Store display name'),
('STORE_PHONE', '+855 23 900 888', 'STRING', 'Store phone number'),
('STORE_ADDRESS', 'No. 28, Street 240, Phnom Penh, Cambodia', 'STRING', 'Store address'),
('DEFAULT_TAX_RATE', '0', 'DECIMAL', 'Default tax rate'),
('CURRENCY_CODE', 'USD', 'STRING', 'Currency code'),
('EXCHANGE_RATE_KHR', '4100', 'DECIMAL', 'USD to KHR exchange rate'),
('REQUIRE_MANAGER_PIN', 'false', 'BOOLEAN', 'Require manager PIN for cashier voids and refunds'),
('BLIND_CASH_CLOSE', 'false', 'BOOLEAN', 'Hide expected cash drawer amount from cashiers until shift is closed'),
('RECEIPT_FOOTER_MESSAGE', 'Thank you for visiting BrownPOS Cafe! See you again.', 'STRING', 'Receipt footer text');

-- Real specialty cafe categories
INSERT IGNORE INTO categories (name, description, status) VALUES
('Coffee', 'Espresso, Americano, Latte, Cappuccino & signature coffee', 'ACTIVE'),
('Tea & Matcha', 'Uji matcha, milk tea & refreshing fruit iced teas', 'ACTIVE'),
('Frappe & Smoothies', 'Blended ice drinks & fresh berry smoothies', 'ACTIVE'),
('Bakery', 'Freshly baked croissants, muffins & cookies', 'ACTIVE'),
('Cakes & Desserts', 'Artisan cake slices & classic tiramisu', 'ACTIVE'),
('Food', 'Fresh sandwiches & cafe burgers', 'ACTIVE');

-- Real cafe products with local offline photography, cost prices, SKUs & barcodes (inserted only if SKU does not exist)
INSERT IGNORE INTO products (name, category_id, price, cost_price, stock_quantity, reorder_level, sku, barcode, description, image_url, status) VALUES
('Iced Americano', (SELECT id FROM categories WHERE name = 'Coffee'), 2.75, 0.90, 60, 10, 'COF-001', '8851000100011', 'Double-shot arabica espresso over crystal ice and filtered water.', '/images/products/cof-001.jpg', 'ACTIVE'),
('Iced Cafe Latte', (SELECT id FROM categories WHERE name = 'Coffee'), 3.50, 1.20, 55, 10, 'COF-002', '8851000100028', 'Smooth espresso poured over chilled fresh milk and ice.', '/images/products/cof-002.jpg', 'ACTIVE'),
('Hot Cappuccino', (SELECT id FROM categories WHERE name = 'Coffee'), 3.25, 1.10, 50, 10, 'COF-003', '8851000100035', 'Rich espresso topped with steamed milk and velvety micro-foam.', '/images/products/cof-003.jpg', 'ACTIVE'),
('Caramel Macchiato', (SELECT id FROM categories WHERE name = 'Coffee'), 4.00, 1.40, 45, 8, 'COF-004', '8851000100042', 'Layered espresso, creamy vanilla milk, and house caramel drizzle.', '/images/products/cof-004.jpg', 'ACTIVE'),
('Double Espresso', (SELECT id FROM categories WHERE name = 'Coffee'), 2.25, 0.75, 70, 10, 'COF-005', '8851000100059', 'Bold, aromatic double shot of dark-roasted arabica beans.', '/images/products/cof-005.jpg', 'ACTIVE'),
('Iced Matcha Latte', (SELECT id FROM categories WHERE name = 'Tea & Matcha'), 3.75, 1.35, 40, 8, 'TEA-001', '8851000200018', 'Ceremonial Japanese green tea whisked with creamy cold milk.', '/images/products/tea-001.jpg', 'ACTIVE'),
('Brown Sugar Milk Tea', (SELECT id FROM categories WHERE name = 'Tea & Matcha'), 3.50, 1.15, 48, 8, 'TEA-002', '8851000200025', 'Slow-brewed black tea swirled with fresh milk and roasted brown sugar.', '/images/products/tea-002.jpg', 'ACTIVE'),
('Peach Iced Tea', (SELECT id FROM categories WHERE name = 'Tea & Matcha'), 2.75, 0.85, 50, 8, 'TEA-003', '8851000200032', 'Chilled black tea infused with sweet ripe peach slices and mint.', '/images/products/tea-003.jpg', 'ACTIVE'),
('Chocolate Chip Frappe', (SELECT id FROM categories WHERE name = 'Frappe & Smoothies'), 4.25, 1.50, 35, 6, 'FRP-001', '8851000300015', 'Ice-blended Belgian cocoa and milk topped with whipped cream.', '/images/products/frp-001.jpg', 'ACTIVE'),
('Mixed Berry Smoothie', (SELECT id FROM categories WHERE name = 'Frappe & Smoothies'), 4.00, 1.45, 30, 6, 'FRP-002', '8851000300022', 'Fresh strawberries, blueberries, and yogurt blended chilled.', '/images/products/frp-002.jpg', 'ACTIVE'),
('French Butter Croissant', (SELECT id FROM categories WHERE name = 'Bakery'), 2.80, 1.10, 24, 5, 'BAK-001', '8851000400012', 'Golden, flaky all-butter laminated pastry baked fresh every morning.', '/images/products/bak-001.jpg', 'ACTIVE'),
('Blueberry Muffin', (SELECT id FROM categories WHERE name = 'Bakery'), 2.50, 0.95, 28, 5, 'BAK-002', '8851000400029', 'Soft vanilla crumb loaded with juicy wild blueberries.', '/images/products/bak-002.jpg', 'ACTIVE'),
('Dark Chocolate Cookie', (SELECT id FROM categories WHERE name = 'Bakery'), 1.95, 0.65, 40, 8, 'BAK-003', '8851000400036', 'Crisp edges and gooey center packed with dark chocolate chunks.', '/images/products/bak-003.jpg', 'ACTIVE'),
('Belgian Chocolate Cake', (SELECT id FROM categories WHERE name = 'Cakes & Desserts'), 4.50, 1.80, 18, 4, 'DES-001', '8851000500019', 'Decadent multi-layer dark chocolate sponge with rich ganache.', '/images/products/des-001.jpg', 'ACTIVE'),
('Classic Tiramisu', (SELECT id FROM categories WHERE name = 'Cakes & Desserts'), 4.75, 1.90, 16, 4, 'DES-002', '8851000500026', 'Espresso-soaked ladyfingers layered with mascarpone cream and cocoa.', '/images/products/des-002.jpg', 'ACTIVE'),
('New York Cheesecake', (SELECT id FROM categories WHERE name = 'Cakes & Desserts'), 4.50, 1.75, 18, 4, 'DES-003', '8851000500033', 'Creamy baked cheesecake on a buttery graham cracker crust.', '/images/products/des-003.jpg', 'ACTIVE'),
('Chicken Club Sandwich', (SELECT id FROM categories WHERE name = 'Food'), 5.50, 2.40, 20, 5, 'FOD-001', '8851000600016', 'Toasted sourdough triple-decker with grilled chicken, egg, and fresh greens.', '/images/products/fod-001.jpg', 'ACTIVE'),
('Signature Beef Burger', (SELECT id FROM categories WHERE name = 'Food'), 6.75, 3.10, 18, 5, 'FOD-002', '8851000600023', 'Juicy seared beef patty with cheddar, crisp lettuce, and house sauce on brioche.', '/images/products/fod-002.jpg', 'ACTIVE');

-- Cafe drink modifier groups & options (idempotent)
INSERT IGNORE INTO modifier_groups (name, selection_type, required, sort_order, status) VALUES
('Size', 'SINGLE', TRUE, 1, 'ACTIVE'),
('Sugar Level', 'SINGLE', TRUE, 2, 'ACTIVE'),
('Ice Level', 'SINGLE', FALSE, 3, 'ACTIVE'),
('Add-ons', 'MULTIPLE', FALSE, 4, 'ACTIVE');

INSERT IGNORE INTO modifier_options (group_id, name, price_delta, is_default, sort_order, status) VALUES
((SELECT id FROM modifier_groups WHERE name = 'Size'), 'Regular', 0.00, TRUE, 1, 'ACTIVE'),
((SELECT id FROM modifier_groups WHERE name = 'Size'), 'Large', 0.50, FALSE, 2, 'ACTIVE'),
((SELECT id FROM modifier_groups WHERE name = 'Sugar Level'), '100% Normal', 0.00, TRUE, 1, 'ACTIVE'),
((SELECT id FROM modifier_groups WHERE name = 'Sugar Level'), '75% Less Sweet', 0.00, FALSE, 2, 'ACTIVE'),
((SELECT id FROM modifier_groups WHERE name = 'Sugar Level'), '50% Half Sugar', 0.00, FALSE, 3, 'ACTIVE'),
((SELECT id FROM modifier_groups WHERE name = 'Sugar Level'), '25% Light', 0.00, FALSE, 4, 'ACTIVE'),
((SELECT id FROM modifier_groups WHERE name = 'Sugar Level'), '0% No Sugar', 0.00, FALSE, 5, 'ACTIVE'),
((SELECT id FROM modifier_groups WHERE name = 'Ice Level'), 'Normal Ice', 0.00, TRUE, 1, 'ACTIVE'),
((SELECT id FROM modifier_groups WHERE name = 'Ice Level'), 'Less Ice', 0.00, FALSE, 2, 'ACTIVE'),
((SELECT id FROM modifier_groups WHERE name = 'Ice Level'), 'No Ice', 0.00, FALSE, 3, 'ACTIVE'),
((SELECT id FROM modifier_groups WHERE name = 'Add-ons'), 'Extra Espresso Shot', 0.75, FALSE, 1, 'ACTIVE'),
((SELECT id FROM modifier_groups WHERE name = 'Add-ons'), 'Oat Milk', 0.60, FALSE, 2, 'ACTIVE'),
((SELECT id FROM modifier_groups WHERE name = 'Add-ons'), 'Caramel Drizzle', 0.40, FALSE, 3, 'ACTIVE'),
((SELECT id FROM modifier_groups WHERE name = 'Add-ons'), 'Whipped Cream', 0.40, FALSE, 4, 'ACTIVE'),
((SELECT id FROM modifier_groups WHERE name = 'Add-ons'), 'Brown Sugar Boba', 0.50, FALSE, 5, 'ACTIVE');

-- Assign drink modifiers to beverage categories
INSERT IGNORE INTO category_modifier_groups (category_id, modifier_group_id)
SELECT c.id, g.id
FROM categories c
JOIN modifier_groups g ON g.name IN ('Size', 'Sugar Level', 'Ice Level', 'Add-ons')
WHERE c.name IN ('Coffee', 'Tea & Matcha');

INSERT IGNORE INTO category_modifier_groups (category_id, modifier_group_id)
SELECT c.id, g.id
FROM categories c
JOIN modifier_groups g ON g.name IN ('Size', 'Sugar Level', 'Add-ons')
WHERE c.name = 'Frappe & Smoothies';

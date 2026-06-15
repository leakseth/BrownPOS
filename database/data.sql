USE brown_pos_db;

INSERT INTO roles (name) VALUES ('ADMIN')
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT INTO roles (name) VALUES ('CASHIER')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Seed users use BCrypt hashes.
INSERT INTO users (name, email, password, active, role_id)
VALUES ('System Admin', 'admin@brownpos.com', '$2a$10$KBPVCgKne/DUQm/vkSh6peZG4.5zmA2sn/SO.uJO0qjkgSVIeCfUa', TRUE, (SELECT id FROM roles WHERE name = 'ADMIN'))
ON DUPLICATE KEY UPDATE
name = VALUES(name),
password = VALUES(password),
active = VALUES(active),
role_id = VALUES(role_id);

INSERT INTO users (name, email, password, active, role_id)
VALUES ('Main Cashier', 'cashier@brownpos.com', '$2a$10$kqCPUQgZYhXA/BJg8WjyHOeMUeXXp0APVJW8s5f4jsSqSmPo5mdgG', TRUE, (SELECT id FROM roles WHERE name = 'CASHIER'))
ON DUPLICATE KEY UPDATE
name = VALUES(name),
password = VALUES(password),
active = VALUES(active),
role_id = VALUES(role_id);

INSERT INTO categories (name, description, status) VALUES
('Coffee', 'Fresh coffee menu', 'ACTIVE'),
('Tea', 'Tea and milk tea drinks', 'ACTIVE'),
('Food', 'Main meal items', 'ACTIVE'),
('Bakery', 'Cakes and bakery items', 'ACTIVE'),
('Soft Drinks', 'Cold drinks', 'ACTIVE'),
('Snacks', 'Light snacks', 'ACTIVE')
ON DUPLICATE KEY UPDATE
description = VALUES(description),
status = VALUES(status);

INSERT INTO products (name, category_id, price, stock_quantity, sku, status) VALUES
('Coffee', (SELECT id FROM categories WHERE name = 'Coffee'), 3.50, 40, 'COF-001', 'ACTIVE'),
('Milk Tea', (SELECT id FROM categories WHERE name = 'Tea'), 4.00, 35, 'TEA-001', 'ACTIVE'),
('Burger', (SELECT id FROM categories WHERE name = 'Food'), 6.50, 25, 'FOOD-001', 'ACTIVE'),
('Cake', (SELECT id FROM categories WHERE name = 'Bakery'), 5.00, 18, 'BAK-001', 'ACTIVE'),
('Soft Drink', (SELECT id FROM categories WHERE name = 'Soft Drinks'), 2.25, 60, 'SD-001', 'ACTIVE'),
('Snacks', (SELECT id FROM categories WHERE name = 'Snacks'), 1.75, 50, 'SNK-001', 'ACTIVE')
ON DUPLICATE KEY UPDATE
name = VALUES(name),
category_id = VALUES(category_id),
price = VALUES(price),
stock_quantity = VALUES(stock_quantity),
status = VALUES(status);

INSERT INTO customers (name, phone, email, address)
SELECT * FROM (
    SELECT 'Alice Brown', '081-100-2000', 'alice@example.com', '21 Main Street'
) AS tmp
WHERE NOT EXISTS (
    SELECT 1 FROM customers WHERE email = 'alice@example.com'
);

INSERT INTO customers (name, phone, email, address)
SELECT * FROM (
    SELECT 'Bob Carter', '081-300-4000', 'bob@example.com', '55 Market Road'
) AS tmp
WHERE NOT EXISTS (
    SELECT 1 FROM customers WHERE email = 'bob@example.com'
);

INSERT INTO sales (order_number, customer_id, sold_by, subtotal, tax, discount, total, payment_method, sale_date)
SELECT * FROM (
    SELECT
        'ORD-202605260001',
        (SELECT id FROM customers WHERE email = 'alice@example.com' LIMIT 1),
        (SELECT id FROM users WHERE email = 'cashier@brownpos.com' LIMIT 1),
        9.25,
        0.65,
        0.00,
        9.90,
        'CASH',
        NOW()
) AS tmp
WHERE NOT EXISTS (
    SELECT 1 FROM sales WHERE order_number = 'ORD-202605260001'
);

INSERT INTO sale_items (sale_id, product_id, product_name_snapshot, price, quantity, line_total)
SELECT
    (SELECT id FROM sales WHERE order_number = 'ORD-202605260001'),
    (SELECT id FROM products WHERE sku = 'COF-001'),
    'Coffee',
    3.50,
    1,
    3.50
WHERE NOT EXISTS (
    SELECT 1 FROM sale_items
    WHERE sale_id = (SELECT id FROM sales WHERE order_number = 'ORD-202605260001')
      AND product_name_snapshot = 'Coffee'
);

INSERT INTO sale_items (sale_id, product_id, product_name_snapshot, price, quantity, line_total)
SELECT
    (SELECT id FROM sales WHERE order_number = 'ORD-202605260001'),
    (SELECT id FROM products WHERE sku = 'TEA-001'),
    'Milk Tea',
    4.00,
    1,
    4.00
WHERE NOT EXISTS (
    SELECT 1 FROM sale_items
    WHERE sale_id = (SELECT id FROM sales WHERE order_number = 'ORD-202605260001')
      AND product_name_snapshot = 'Milk Tea'
);

INSERT INTO sale_items (sale_id, product_id, product_name_snapshot, price, quantity, line_total)
SELECT
    (SELECT id FROM sales WHERE order_number = 'ORD-202605260001'),
    (SELECT id FROM products WHERE sku = 'SNK-001'),
    'Snacks',
    1.75,
    1,
    1.75
WHERE NOT EXISTS (
    SELECT 1 FROM sale_items
    WHERE sale_id = (SELECT id FROM sales WHERE order_number = 'ORD-202605260001')
      AND product_name_snapshot = 'Snacks'
);

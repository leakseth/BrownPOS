CREATE DATABASE IF NOT EXISTS brown_pos_db;
USE brown_pos_db;

CREATE TABLE IF NOT EXISTS roles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    pin_hash VARCHAR(255) NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_date DATETIME NULL,
    last_login_at DATETIME NULL,
    role_id BIGINT NOT NULL,
    KEY idx_users_role_id (role_id),
    KEY idx_users_active (active),
    CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles (id)
);

CREATE TABLE IF NOT EXISTS categories (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description VARCHAR(255),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_date DATETIME NULL,
    KEY idx_categories_status (status)
);

CREATE TABLE IF NOT EXISTS products (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    category_id BIGINT NOT NULL,
    price DECIMAL(12, 2) NOT NULL,
    cost_price DECIMAL(12, 2) NULL,
    stock_quantity INT NOT NULL DEFAULT 0,
    reorder_level INT NOT NULL DEFAULT 5,
    sku VARCHAR(80) NOT NULL UNIQUE,
    barcode VARCHAR(80) NULL,
    description VARCHAR(500) NULL,
    image_url VARCHAR(500) NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_date DATETIME NULL,
    KEY idx_products_category_id (category_id),
    KEY idx_products_status (status),
    KEY idx_products_name (name),
    KEY idx_products_barcode (barcode),
    KEY idx_products_stock_quantity (stock_quantity),
    CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories (id)
);

CREATE TABLE IF NOT EXISTS customers (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(30),
    email VARCHAR(100),
    address VARCHAR(255),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_date DATETIME NULL,
    KEY idx_customers_name (name),
    KEY idx_customers_phone (phone),
    KEY idx_customers_email (email)
);

CREATE TABLE IF NOT EXISTS cash_sessions (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    session_number VARCHAR(50) NOT NULL UNIQUE,
    cashier_id BIGINT NOT NULL,
    opening_amount DECIMAL(12, 2) NOT NULL,
    closing_amount DECIMAL(12, 2) NULL,
    expected_amount DECIMAL(12, 2) NULL,
    difference_amount DECIMAL(12, 2) NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    opened_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    closed_at DATETIME NULL,
    opening_note VARCHAR(255) NULL,
    closing_note VARCHAR(255) NULL,
    opened_by BIGINT NULL,
    closed_by BIGINT NULL,
    KEY idx_cash_sessions_cashier_status (cashier_id, status),
    KEY idx_cash_sessions_opened_at (opened_at),
    CONSTRAINT fk_cash_sessions_cashier FOREIGN KEY (cashier_id) REFERENCES users (id),
    CONSTRAINT fk_cash_sessions_opened_by FOREIGN KEY (opened_by) REFERENCES users (id),
    CONSTRAINT fk_cash_sessions_closed_by FOREIGN KEY (closed_by) REFERENCES users (id)
);

CREATE TABLE IF NOT EXISTS sales (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_number VARCHAR(50) NOT NULL UNIQUE,
    customer_id BIGINT NULL,
    sold_by BIGINT NOT NULL,
    cash_session_id BIGINT NULL,
    subtotal DECIMAL(12, 2) NOT NULL,
    tax DECIMAL(12, 2) NOT NULL,
    discount DECIMAL(12, 2) NOT NULL,
    total DECIMAL(12, 2) NOT NULL,
    paid_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    change_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    refunded_total DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(30) NOT NULL DEFAULT 'COMPLETED',
    void_reason VARCHAR(255) NULL,
    voided_at DATETIME NULL,
    payment_method VARCHAR(30) NOT NULL,
    order_type VARCHAR(20) NOT NULL DEFAULT 'TAKEAWAY',
    table_number VARCHAR(30) NULL,
    queue_number INT NULL,
    fulfillment_status VARCHAR(20) NOT NULL DEFAULT 'NEW',
    fulfilled_at DATETIME NULL,
    note VARCHAR(255) NULL,
    sale_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_sales_sale_date (sale_date),
    KEY idx_sales_status (status),
    KEY idx_sales_sold_by_sale_date (sold_by, sale_date),
    KEY idx_sales_payment_method (payment_method),
    KEY idx_sales_customer_id (customer_id),
    KEY idx_sales_cash_session_id (cash_session_id),
    CONSTRAINT fk_sales_customer FOREIGN KEY (customer_id) REFERENCES customers (id),
    CONSTRAINT fk_sales_user FOREIGN KEY (sold_by) REFERENCES users (id),
    CONSTRAINT fk_sales_cash_session FOREIGN KEY (cash_session_id) REFERENCES cash_sessions (id)
);

CREATE TABLE IF NOT EXISTS sale_items (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    sale_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,
    product_name_snapshot VARCHAR(120) NOT NULL,
    price DECIMAL(12, 2) NOT NULL,
    quantity INT NOT NULL,
    refunded_quantity INT NOT NULL DEFAULT 0,
    line_total DECIMAL(12, 2) NOT NULL,
    item_note VARCHAR(255) NULL,
    modifiers_summary VARCHAR(500) NULL,
    modifiers_price_delta DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    cost_price_snapshot DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    KEY idx_sale_items_sale_id (sale_id),
    KEY idx_sale_items_product_id (product_id),
    CONSTRAINT fk_sale_items_sale FOREIGN KEY (sale_id) REFERENCES sales (id),
    CONSTRAINT fk_sale_items_product FOREIGN KEY (product_id) REFERENCES products (id)
);

CREATE TABLE IF NOT EXISTS payments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    sale_id BIGINT NOT NULL UNIQUE,
    total_amount DECIMAL(12, 2) NOT NULL,
    paid_amount DECIMAL(12, 2) NOT NULL,
    change_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    payment_status VARCHAR(30) NOT NULL DEFAULT 'PAID',
    payment_method VARCHAR(30) NOT NULL,
    paid_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_payments_payment_status (payment_status),
    KEY idx_payments_paid_date (paid_date),
    CONSTRAINT fk_payments_sale FOREIGN KEY (sale_id) REFERENCES sales (id)
);

CREATE TABLE IF NOT EXISTS payment_transactions (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    sale_id BIGINT NOT NULL,
    payment_method VARCHAR(30) NOT NULL,
    amount DECIMAL(12, 2) NOT NULL,
    received_amount DECIMAL(12, 2) NULL,
    change_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(20) NOT NULL DEFAULT 'SUCCESS',
    provider VARCHAR(30) NULL,
    reference_number VARCHAR(100) NULL,
    external_transaction_id VARCHAR(120) NULL,
    qr_text TEXT NULL,
    callback_payload TEXT NULL,
    payment_status VARCHAR(30) NOT NULL DEFAULT 'PAID',
    confirmed BOOLEAN NOT NULL DEFAULT TRUE,
    transaction_reference VARCHAR(100) NULL,
    note VARCHAR(255) NULL,
    paid_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    verified_at DATETIME NULL,
    expires_at DATETIME NULL,
    recorded_by BIGINT NULL,
    KEY idx_payment_transactions_sale_id (sale_id),
    KEY idx_payment_transactions_paid_at (paid_at),
    KEY idx_payment_transactions_method_status (payment_method, status),
    CONSTRAINT fk_payment_transactions_sale FOREIGN KEY (sale_id) REFERENCES sales (id),
    CONSTRAINT fk_payment_transactions_user FOREIGN KEY (recorded_by) REFERENCES users (id)
);

CREATE TABLE IF NOT EXISTS aba_qr_payments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    merchant_ref_no VARCHAR(120) NOT NULL UNIQUE,
    aba_transaction_id VARCHAR(120) NULL,
    order_number VARCHAR(120) NULL,
    amount DECIMAL(12, 2) NOT NULL,
    currency VARCHAR(10) NOT NULL,
    qr_text TEXT NULL,
    payment_status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    callback_payload TEXT NULL,
    latest_status_payload TEXT NULL,
    verified_at DATETIME NULL,
    expires_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_aba_qr_payments_aba_txn (aba_transaction_id),
    KEY idx_aba_qr_payments_status (payment_status)
);

CREATE TABLE IF NOT EXISTS refunds (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    refund_number VARCHAR(50) NOT NULL UNIQUE,
    sale_id BIGINT NOT NULL,
    customer_id BIGINT NULL,
    refund_total DECIMAL(12, 2) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'COMPLETED',
    reason VARCHAR(255) NULL,
    refund_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    refunded_by BIGINT NOT NULL,
    KEY idx_refunds_sale_id (sale_id),
    KEY idx_refunds_refund_date (refund_date),
    KEY idx_refunds_status (status),
    CONSTRAINT fk_refunds_sale FOREIGN KEY (sale_id) REFERENCES sales (id),
    CONSTRAINT fk_refunds_customer FOREIGN KEY (customer_id) REFERENCES customers (id),
    CONSTRAINT fk_refunds_user FOREIGN KEY (refunded_by) REFERENCES users (id)
);

CREATE TABLE IF NOT EXISTS refund_items (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    refund_id BIGINT NOT NULL,
    sale_item_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(12, 2) NOT NULL,
    line_total DECIMAL(12, 2) NOT NULL,
    return_to_stock BOOLEAN NOT NULL DEFAULT TRUE,
    reason VARCHAR(255) NULL,
    KEY idx_refund_items_refund_id (refund_id),
    KEY idx_refund_items_product_id (product_id),
    CONSTRAINT fk_refund_items_refund FOREIGN KEY (refund_id) REFERENCES refunds (id),
    CONSTRAINT fk_refund_items_sale_item FOREIGN KEY (sale_item_id) REFERENCES sale_items (id),
    CONSTRAINT fk_refund_items_product FOREIGN KEY (product_id) REFERENCES products (id)
);

CREATE TABLE IF NOT EXISTS inventory_movements (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    product_id BIGINT NOT NULL,
    movement_type VARCHAR(30) NOT NULL,
    quantity INT NOT NULL,
    stock_before INT NOT NULL,
    stock_after INT NOT NULL,
    reference_type VARCHAR(30) NULL,
    reference_id BIGINT NULL,
    reason VARCHAR(255) NULL,
    sale_id BIGINT NULL,
    created_by BIGINT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_inventory_movements_product_date (product_id, created_at),
    KEY idx_inventory_movements_type_date (movement_type, created_at),
    KEY idx_inventory_movements_reference (reference_type, reference_id),
    CONSTRAINT fk_inventory_movements_product FOREIGN KEY (product_id) REFERENCES products (id),
    CONSTRAINT fk_inventory_movements_sale FOREIGN KEY (sale_id) REFERENCES sales (id),
    CONSTRAINT fk_inventory_movements_user FOREIGN KEY (created_by) REFERENCES users (id)
);

CREATE TABLE IF NOT EXISTS cash_movements (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    cash_session_id BIGINT NOT NULL,
    movement_type VARCHAR(30) NOT NULL,
    amount DECIMAL(12, 2) NOT NULL,
    reference_type VARCHAR(30) NULL,
    reference_id BIGINT NULL,
    description VARCHAR(255) NULL,
    created_by BIGINT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_cash_movements_session_date (cash_session_id, created_at),
    KEY idx_cash_movements_type_date (movement_type, created_at),
    CONSTRAINT fk_cash_movements_session FOREIGN KEY (cash_session_id) REFERENCES cash_sessions (id),
    CONSTRAINT fk_cash_movements_user FOREIGN KEY (created_by) REFERENCES users (id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NULL,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(60) NOT NULL,
    entity_id VARCHAR(64) NULL,
    description VARCHAR(500) NULL,
    ip_address VARCHAR(45) NULL,
    user_agent VARCHAR(255) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_audit_logs_created_at (created_at),
    KEY idx_audit_logs_action (action),
    KEY idx_audit_logs_entity (entity_type, entity_id),
    KEY idx_audit_logs_user_id (user_id),
    CONSTRAINT fk_audit_logs_user FOREIGN KEY (user_id) REFERENCES users (id)
);

CREATE TABLE IF NOT EXISTS store_settings (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    setting_key VARCHAR(100) NOT NULL UNIQUE,
    setting_value VARCHAR(1000) NULL,
    value_type VARCHAR(20) NOT NULL DEFAULT 'STRING',
    description VARCHAR(255) NULL,
    updated_by BIGINT NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_store_settings_user FOREIGN KEY (updated_by) REFERENCES users (id)
);

CREATE TABLE IF NOT EXISTS held_orders (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    label VARCHAR(100) NOT NULL,
    order_type VARCHAR(20) NOT NULL DEFAULT 'TAKEAWAY',
    table_number VARCHAR(30) NULL,
    customer_id BIGINT NULL,
    tax_rate DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    discount_type VARCHAR(20) NOT NULL DEFAULT 'FIXED',
    discount_value DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    note VARCHAR(255) NULL,
    items_json TEXT NOT NULL,
    total_items INT NOT NULL DEFAULT 0,
    estimated_total DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    created_by BIGINT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_held_orders_created_at (created_at),
    KEY idx_held_orders_created_by (created_by),
    CONSTRAINT fk_held_orders_customer FOREIGN KEY (customer_id) REFERENCES customers (id),
    CONSTRAINT fk_held_orders_user FOREIGN KEY (created_by) REFERENCES users (id)
);

CREATE TABLE IF NOT EXISTS modifier_groups (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    selection_type VARCHAR(20) NOT NULL DEFAULT 'SINGLE',
    required BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order INT NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_date DATETIME NULL,
    KEY idx_modifier_groups_status (status),
    KEY idx_modifier_groups_sort (sort_order)
);

CREATE TABLE IF NOT EXISTS modifier_options (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    group_id BIGINT NOT NULL,
    name VARCHAR(100) NOT NULL,
    price_delta DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order INT NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    UNIQUE KEY uk_modifier_options_group_name (group_id, name),
    KEY idx_modifier_options_group_id (group_id),
    CONSTRAINT fk_modifier_options_group FOREIGN KEY (group_id) REFERENCES modifier_groups (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS category_modifier_groups (
    category_id BIGINT NOT NULL,
    modifier_group_id BIGINT NOT NULL,
    PRIMARY KEY (category_id, modifier_group_id),
    KEY idx_cmg_modifier_group (modifier_group_id),
    CONSTRAINT fk_cmg_category FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE CASCADE,
    CONSTRAINT fk_cmg_modifier_group FOREIGN KEY (modifier_group_id) REFERENCES modifier_groups (id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------------
-- Compatibility migration for existing databases created by older schema.
-- This keeps startup idempotent and prevents runtime 500 errors caused by
-- missing v2 columns on legacy tables.
-- ---------------------------------------------------------------------------

-- users
SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'updated_date'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE users ADD COLUMN updated_date DATETIME NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'last_login_at'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE users ADD COLUMN last_login_at DATETIME NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'pin_hash'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE users ADD COLUMN pin_hash VARCHAR(255) NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- categories
SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'categories' AND column_name = 'updated_date'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE categories ADD COLUMN updated_date DATETIME NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- products
SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'products' AND column_name = 'cost_price'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE products ADD COLUMN cost_price DECIMAL(12,2) NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'products' AND column_name = 'reorder_level'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE products ADD COLUMN reorder_level INT NOT NULL DEFAULT 5', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'products' AND column_name = 'updated_date'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE products ADD COLUMN updated_date DATETIME NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'products' AND column_name = 'barcode'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE products ADD COLUMN barcode VARCHAR(80) NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'products' AND column_name = 'description'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE products ADD COLUMN description VARCHAR(500) NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'products' AND column_name = 'image_url'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE products ADD COLUMN image_url VARCHAR(500) NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- customers
SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'customers' AND column_name = 'active'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE customers ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'customers' AND column_name = 'updated_date'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE customers ADD COLUMN updated_date DATETIME NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- sales
SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'sales' AND column_name = 'cash_session_id'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE sales ADD COLUMN cash_session_id BIGINT NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'sales' AND column_name = 'paid_amount'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE sales ADD COLUMN paid_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'sales' AND column_name = 'change_amount'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE sales ADD COLUMN change_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'sales' AND column_name = 'refunded_total'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE sales ADD COLUMN refunded_total DECIMAL(12,2) NOT NULL DEFAULT 0.00', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'sales' AND column_name = 'status'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE sales ADD COLUMN status VARCHAR(30) NOT NULL DEFAULT ''COMPLETED''', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'sales' AND column_name = 'void_reason'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE sales ADD COLUMN void_reason VARCHAR(255) NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'sales' AND column_name = 'voided_at'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE sales ADD COLUMN voided_at DATETIME NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'sales' AND column_name = 'note'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE sales ADD COLUMN note VARCHAR(255) NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'sales' AND column_name = 'order_type'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE sales ADD COLUMN order_type VARCHAR(20) NOT NULL DEFAULT ''TAKEAWAY''', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'sales' AND column_name = 'table_number'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE sales ADD COLUMN table_number VARCHAR(30) NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'sales' AND column_name = 'queue_number'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE sales ADD COLUMN queue_number INT NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'sales' AND column_name = 'fulfillment_status'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE sales ADD COLUMN fulfillment_status VARCHAR(20) NOT NULL DEFAULT ''COMPLETED''', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'sales' AND column_name = 'fulfilled_at'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE sales ADD COLUMN fulfilled_at DATETIME NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- sale_items
SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'sale_items' AND column_name = 'refunded_quantity'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE sale_items ADD COLUMN refunded_quantity INT NOT NULL DEFAULT 0', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'sale_items' AND column_name = 'item_note'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE sale_items ADD COLUMN item_note VARCHAR(255) NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'sale_items' AND column_name = 'modifiers_summary'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE sale_items ADD COLUMN modifiers_summary VARCHAR(500) NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'sale_items' AND column_name = 'modifiers_price_delta'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE sale_items ADD COLUMN modifiers_price_delta DECIMAL(12,2) NOT NULL DEFAULT 0.00', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'sale_items' AND column_name = 'cost_price_snapshot'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE sale_items ADD COLUMN cost_price_snapshot DECIMAL(12,2) NOT NULL DEFAULT 0.00', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

UPDATE sale_items si
JOIN products p ON p.id = si.product_id
SET si.cost_price_snapshot = COALESCE(p.cost_price, 0.00)
WHERE si.cost_price_snapshot = 0.00 AND p.cost_price IS NOT NULL AND p.cost_price > 0;

-- payments
SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'payments' AND column_name = 'total_amount'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE payments ADD COLUMN total_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'payments' AND column_name = 'paid_amount'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE payments ADD COLUMN paid_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'payments' AND column_name = 'change_amount'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE payments ADD COLUMN change_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'payments' AND column_name = 'payment_status'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE payments ADD COLUMN payment_status VARCHAR(30) NOT NULL DEFAULT ''PAID''', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- payment_transactions
SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'payment_transactions' AND column_name = 'provider'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE payment_transactions ADD COLUMN provider VARCHAR(30) NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'payment_transactions' AND column_name = 'reference_number'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE payment_transactions ADD COLUMN reference_number VARCHAR(100) NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'payment_transactions' AND column_name = 'external_transaction_id'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE payment_transactions ADD COLUMN external_transaction_id VARCHAR(120) NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'payment_transactions' AND column_name = 'payment_status'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE payment_transactions ADD COLUMN payment_status VARCHAR(30) NOT NULL DEFAULT ''PAID''', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'payment_transactions' AND column_name = 'confirmed'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE payment_transactions ADD COLUMN confirmed BOOLEAN NOT NULL DEFAULT TRUE', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'payment_transactions' AND column_name = 'qr_text'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE payment_transactions ADD COLUMN qr_text TEXT NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'payment_transactions' AND column_name = 'callback_payload'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE payment_transactions ADD COLUMN callback_payload TEXT NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'payment_transactions' AND column_name = 'verified_at'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE payment_transactions ADD COLUMN verified_at DATETIME NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'payment_transactions' AND column_name = 'expires_at'
);
SET @sql := IF(@exists = 0, 'ALTER TABLE payment_transactions ADD COLUMN expires_at DATETIME NULL', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql := 'UPDATE payment_transactions SET reference_number = transaction_reference WHERE transaction_reference IS NOT NULL AND (reference_number IS NULL OR reference_number = '''')';
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Legacy compatibility: older schema had payments.amount without default.
SET @exists := (
    SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'payments' AND column_name = 'amount'
);
SET @sql := IF(@exists = 1, 'ALTER TABLE payments MODIFY COLUMN amount DECIMAL(12,2) NOT NULL DEFAULT 0.00', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql := IF(
    @exists = 1,
    'UPDATE payments SET total_amount = amount, paid_amount = amount WHERE amount IS NOT NULL AND (total_amount = 0 OR paid_amount = 0)',
    'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

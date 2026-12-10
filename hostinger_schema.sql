-- ============================================================================
-- شركة الأنوار للتجارة والتوزيع — قاعدة بيانات MySQL / MariaDB لاستضافة Hostinger
-- ملاحظة: الملف api.php يُنشئ هذه الجداول تلقائياً عند أول تشغيل بمجرد ضبط db_config.php،
-- ويمكنك أيضاً استيراد هذا الملف يدوياً من phpMyAdmin في لوحة Hostinger hPanel.
-- ============================================================================

SET NAMES utf8mb4;
SET time_zone = '+02:00';

-- 1) جدول حسابات وصلاحيات المشرفين (سوبر أدمن / أدمن عادي / موقوف)
CREATE TABLE IF NOT EXISTS `admin_profiles` (
  `id` VARCHAR(64) NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `display_name` VARCHAR(191) NOT NULL DEFAULT '',
  `role` ENUM('superadmin', 'admin', 'suspended') NOT NULL DEFAULT 'admin',
  `permissions` LONGTEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_admin_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2) جدول بيانات المتجر العامة (المنتجات للعملاء + إعدادات الموقع والحاسبة وسعر المعاينة)
CREATE TABLE IF NOT EXISTS `site_store` (
  `store_key` VARCHAR(64) NOT NULL,
  `value_json` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`store_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3) جدول السجلات الخاصة بالإدارة (العمال، الجرد، المصروفات، الجرد الأسبوعي، تكلفة المنتجات)
CREATE TABLE IF NOT EXISTS `admin_records` (
  `record_key` VARCHAR(64) NOT NULL,
  `value_json` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`record_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4) جدول الطلبات وبوليصات الشحن والمعاينة الكامل
CREATE TABLE IF NOT EXISTS `orders` (
  `id` VARCHAR(64) NOT NULL,
  `order_number` VARCHAR(64) NOT NULL,
  `customer_name` VARCHAR(255) NOT NULL,
  `customer_phone` VARCHAR(120) NOT NULL,
  `service_type` VARCHAR(100) NOT NULL DEFAULT '',
  `governorate` VARCHAR(120) NOT NULL DEFAULT '',
  `district` VARCHAR(160) NOT NULL DEFAULT '',
  `full_address` TEXT NULL,
  `product_id` VARCHAR(100) NOT NULL DEFAULT '',
  `category` VARCHAR(80) NOT NULL DEFAULT 'shower',
  `product_name` VARCHAR(255) NOT NULL DEFAULT '',
  `color` VARCHAR(120) NOT NULL DEFAULT '',
  `quantity` INT NOT NULL DEFAULT 1,
  `stock_deducted` INT NOT NULL DEFAULT 0,
  `cabin_shape` VARCHAR(60) NOT NULL DEFAULT '',
  `cabin_shape_label` VARCHAR(160) NOT NULL DEFAULT '',
  `width_cm` VARCHAR(60) NOT NULL DEFAULT '',
  `length_cm` VARCHAR(60) NOT NULL DEFAULT '',
  `height_cm` VARCHAR(60) NOT NULL DEFAULT '',
  `unit_price` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `price_mode` VARCHAR(32) NOT NULL DEFAULT 'price',
  `pay_status` VARCHAR(32) NOT NULL DEFAULT '',
  `paid_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `due_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `worker_id` VARCHAR(64) NOT NULL DEFAULT '',
  `worker_name` VARCHAR(191) NOT NULL DEFAULT '',
  `notes` TEXT NULL,
  `estimated_price` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `inspection_fee` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `inspection_fee_included` TINYINT(1) NOT NULL DEFAULT 0,
  `inspection_note` TEXT NULL,
  `cost_price` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `status` VARCHAR(40) NOT NULL DEFAULT 'new',
  `created_at_ar` VARCHAR(120) NOT NULL DEFAULT '',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_order_number` (`order_number`),
  KEY `idx_orders_created` (`created_at`),
  KEY `idx_orders_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5) جدول تتبع الطلب العام للعملاء (بيانات آمنة بدون العنوان التفصيلي أو التكلفة)
CREATE TABLE IF NOT EXISTS `order_tracking` (
  `order_number` VARCHAR(64) NOT NULL,
  `phone_clean` VARCHAR(64) NOT NULL DEFAULT '',
  `customer_name` VARCHAR(255) NOT NULL DEFAULT '',
  `governorate` VARCHAR(120) NOT NULL DEFAULT '',
  `district` VARCHAR(160) NOT NULL DEFAULT '',
  `product_name` VARCHAR(255) NOT NULL DEFAULT '',
  `color` VARCHAR(120) NOT NULL DEFAULT '',
  `quantity` INT NOT NULL DEFAULT 1,
  `service_type` VARCHAR(100) NOT NULL DEFAULT '',
  `cabin_shape_label` VARCHAR(160) NOT NULL DEFAULT '',
  `width_cm` VARCHAR(60) NOT NULL DEFAULT '',
  `length_cm` VARCHAR(60) NOT NULL DEFAULT '',
  `height_cm` VARCHAR(60) NOT NULL DEFAULT '',
  `price_mode` VARCHAR(32) NOT NULL DEFAULT 'price',
  `notes` TEXT NULL,
  `estimated_price` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `inspection_fee` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `inspection_fee_included` TINYINT(1) NOT NULL DEFAULT 0,
  `inspection_note` TEXT NULL,
  `status` VARCHAR(40) NOT NULL DEFAULT 'new',
  `worker_name` VARCHAR(191) NOT NULL DEFAULT '',
  `created_at_ar` VARCHAR(120) NOT NULL DEFAULT '',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`order_number`),
  KEY `idx_tracking_phone` (`phone_clean`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6) جدول سجل مراقبة نشاطات المشرفين (يراه السوبر أدمن فقط)
CREATE TABLE IF NOT EXISTS `activity_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(191) NOT NULL,
  `action` VARCHAR(255) NOT NULL,
  `details` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_logs_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

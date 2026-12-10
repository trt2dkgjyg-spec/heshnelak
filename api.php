<?php
/**
 * شركة الأنوار للتجارة والتوزيع — Hostinger PHP + MySQL Backend API
 * بديل أسرع وأخف لـ Supabase يعمل محلياً على استضافة Hostinger بدون توقف كل 7 أيام.
 */
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

require_once __DIR__ . '/db_config.php';

function json_out(array $data, int $status = 200): void {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function read_json_body(): array {
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function is_db_configured(): bool {
    return defined('AL_DB_NAME') && AL_DB_NAME !== ''
        && defined('AL_DB_USER') && AL_DB_USER !== '';
}

function get_pdo(): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }
    $host = defined('AL_DB_HOST') && AL_DB_HOST !== '' ? AL_DB_HOST : 'localhost';
    $charset = defined('AL_DB_CHARSET') && AL_DB_CHARSET !== '' ? AL_DB_CHARSET : 'utf8mb4';
    $dsn = sprintf('mysql:host=%s;dbname=%s;charset=%s', $host, AL_DB_NAME, $charset);
    $pdo = new PDO($dsn, AL_DB_USER, defined('AL_DB_PASS') ? AL_DB_PASS : '', [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    ensure_schema($pdo);
    return $pdo;
}

function ensure_schema(PDO $pdo): void {
    static $checked = false;
    if ($checked) {
        return;
    }
    $checked = true;

    $hasAdmins = $pdo->query("SHOW TABLES LIKE 'admin_profiles'")->fetchColumn();
    if ($hasAdmins === false) {
        $pdo->exec("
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
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        ");
        $pdo->exec("
            CREATE TABLE IF NOT EXISTS `site_store` (
              `store_key` VARCHAR(64) NOT NULL,
              `value_json` LONGTEXT NOT NULL,
              `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
              PRIMARY KEY (`store_key`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        ");
        $pdo->exec("
            CREATE TABLE IF NOT EXISTS `admin_records` (
              `record_key` VARCHAR(64) NOT NULL,
              `value_json` LONGTEXT NOT NULL,
              `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
              PRIMARY KEY (`record_key`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        ");
        $pdo->exec("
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
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        ");
        $pdo->exec("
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
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        ");
        $pdo->exec("
            CREATE TABLE IF NOT EXISTS `activity_logs` (
              `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
              `email` VARCHAR(191) NOT NULL,
              `action` VARCHAR(255) NOT NULL,
              `details` TEXT NULL,
              `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
              PRIMARY KEY (`id`),
              KEY `idx_logs_created` (`created_at`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        ");
    }
}

function start_admin_session(): void {
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (isset($_SERVER['SERVER_PORT']) && (int)$_SERVER['SERVER_PORT'] === 443);
    session_name('alanwar_adm_sid');
    session_set_cookie_params([
        'lifetime' => 86400 * 14,
        'path' => '/',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

function decode_json_col(?string $raw, $fallback) {
    if ($raw === null || $raw === '') {
        return $fallback;
    }
    $val = json_decode($raw, true);
    return json_last_error() === JSON_ERROR_NONE ? $val : $fallback;
}

function default_normal_perms(): array {
    return [
        'orders_manage' => true,
        'orders_create' => true,
        'orders_delete' => false,
        'inventory_view' => true,
        'inventory_in' => false,
        'inventory_out' => true,
        'products_manage' => true,
        'products_delete' => false,
        'workers_attendance' => true,
        'workers_manage' => false,
        'audit_view' => false,
        'max_discount' => 200,
    ];
}

function sanitize_admin_row(array $row): array {
    return [
        'id' => (string)$row['id'],
        'email' => (string)$row['email'],
        'display_name' => (string)($row['display_name'] ?? ''),
        'role' => (string)$row['role'],
        'permissions' => $row['role'] === 'superadmin'
            ? null
            : (decode_json_col($row['permissions'] ?? null, default_normal_perms())),
        'created_at' => (string)($row['created_at'] ?? ''),
    ];
}

function get_current_staff(PDO $pdo): ?array {
    start_admin_session();
    $uid = $_SESSION['admin_id'] ?? '';
    if (!is_string($uid) || $uid === '') {
        return null;
    }
    $st = $pdo->prepare('SELECT * FROM `admin_profiles` WHERE `id` = ? LIMIT 1');
    $st->execute([$uid]);
    $row = $st->fetch();
    if (!$row || $row['role'] === 'suspended') {
        $_SESSION = [];
        return null;
    }
    return sanitize_admin_row($row);
}

function require_staff(PDO $pdo): array {
    $staff = get_current_staff($pdo);
    if (!$staff) {
        json_out(['ok' => false, 'error' => 'يرجى تسجيل الدخول للإدارة أولاً'], 401);
    }
    return $staff;
}

function has_perm(array $staff, string $key): bool {
    if ($staff['role'] === 'superadmin') {
        return true;
    }
    $p = is_array($staff['permissions']) ? $staff['permissions'] : default_normal_perms();
    if ($key === 'workers_any') {
        return !empty($p['workers_manage']) || !empty($p['workers_attendance']);
    }
    if (array_key_exists($key, $p)) {
        return !empty($p[$key]);
    }
    if ($key === 'inventory_view') {
        return !empty($p['inventory_edit']) || !empty($p['finance_view']);
    }
    if ($key === 'inventory_in' || $key === 'inventory_out') {
        return !empty($p['inventory_edit']);
    }
    if ($key === 'audit_view') {
        return !empty($p['finance_view']);
    }
    if ($key === 'workers_attendance') {
        return !empty($p['workers_manage']);
    }
    return false;
}

function strip_costs_from_products(array $prods): array {
    $out = [];
    foreach ($prods as $p) {
        if (!is_array($p)) {
            continue;
        }
        unset($p['cost_price']);
        $out[] = $p;
    }
    return $out;
}

function extract_costs_map(array $prods): array {
    $map = [];
    foreach ($prods as $p) {
        if (is_array($p) && !empty($p['id']) && isset($p['cost_price']) && is_numeric($p['cost_price']) && (float)$p['cost_price'] > 0) {
            $map[(string)$p['id']] = (float)$p['cost_price'];
        }
    }
    return $map;
}

function merge_costs_into_products(array $prods, array $costsMap): array {
    if (!$costsMap) {
        return $prods;
    }
    foreach ($prods as &$p) {
        if (is_array($p) && !empty($p['id']) && array_key_exists((string)$p['id'], $costsMap)) {
            $p['cost_price'] = $costsMap[(string)$p['id']];
        }
    }
    return $prods;
}

function format_order_row(array $r, bool $isSuper): array {
    return [
        'id' => (string)$r['id'],
        'order_number' => (string)$r['order_number'],
        'customer_name' => (string)$r['customer_name'],
        'customer_phone' => (string)$r['customer_phone'],
        'service_type' => (string)$r['service_type'],
        'governorate' => (string)$r['governorate'],
        'district' => (string)$r['district'],
        'full_address' => (string)($r['full_address'] ?? ''),
        'product_id' => (string)$r['product_id'],
        'category' => (string)$r['category'],
        'product_name' => (string)$r['product_name'],
        'color' => (string)$r['color'],
        'quantity' => (int)$r['quantity'],
        'stock_deducted' => (int)$r['stock_deducted'],
        'cabin_shape' => (string)$r['cabin_shape'],
        'cabin_shape_label' => (string)$r['cabin_shape_label'],
        'width_cm' => (string)$r['width_cm'],
        'length_cm' => (string)$r['length_cm'],
        'height_cm' => (string)$r['height_cm'],
        'unit_price' => (float)$r['unit_price'],
        'price_mode' => (string)$r['price_mode'],
        'pay_status' => (string)$r['pay_status'],
        'paid_amount' => (float)$r['paid_amount'],
        'due_amount' => (float)$r['due_amount'],
        'worker_id' => (string)$r['worker_id'],
        'worker_name' => (string)$r['worker_name'],
        'notes' => (string)($r['notes'] ?? ''),
        'estimated_price' => (float)$r['estimated_price'],
        'inspection_fee' => (float)($r['inspection_fee'] ?? 0),
        'inspection_fee_included' => !empty($r['inspection_fee_included']),
        'inspection_note' => (string)($r['inspection_note'] ?? ''),
        'cost_price' => $isSuper ? (float)$r['cost_price'] : 0,
        'status' => (string)$r['status'],
        'created_at_ar' => (string)$r['created_at_ar'],
        'created_at' => (string)$r['created_at'],
        'updated_at' => (string)$r['updated_at'],
    ];
}

function get_orders_sig(PDO $pdo): string {
    $row = $pdo->query("SELECT COUNT(*) AS c, COALESCE(MAX(`updated_at`), '') AS m FROM `orders`")->fetch();
    return ($row['c'] ?? '0') . '|' . ($row['m'] ?? '');
}

function fetch_orders_list(PDO $pdo, bool $isSuper): array {
    $stmt = $pdo->query('SELECT * FROM `orders` ORDER BY `created_at` DESC LIMIT 1000');
    $rows = $stmt->fetchAll();
    $out = [];
    foreach ($rows as $r) {
        $out[] = format_order_row($r, $isSuper);
    }
    return $out;
}

function upsert_order_and_tracking(PDO $pdo, array $o, bool $allowCostWrite): void {
    $id = (string)($o['id'] ?? ('ord_' . (int)(microtime(true) * 1000)));
    $ordNum = (string)($o['order_number'] ?? ('ANW-' . random_int(100000, 999999)));
    $phone = (string)($o['customer_phone'] ?? '');
    $phoneClean = preg_replace('/\D+/', '', $phone) ?? '';

    $costPrice = 0.0;
    if ($allowCostWrite) {
        $costPrice = (float)($o['cost_price'] ?? 0);
    } else {
        $chk = $pdo->prepare('SELECT `cost_price` FROM `orders` WHERE `id` = ? LIMIT 1');
        $chk->execute([$id]);
        $existingCost = $chk->fetchColumn();
        if ($existingCost !== false) {
            $costPrice = (float)$existingCost;
        }
    }

    $sqlOrd = "
        INSERT INTO `orders` (
            `id`, `order_number`, `customer_name`, `customer_phone`, `service_type`, `governorate`, `district`,
            `full_address`, `product_id`, `category`, `product_name`, `color`, `quantity`, `stock_deducted`,
            `cabin_shape`, `cabin_shape_label`, `width_cm`, `length_cm`, `height_cm`,
            `unit_price`, `price_mode`, `pay_status`, `paid_amount`, `due_amount`,
            `worker_id`, `worker_name`, `notes`, `estimated_price`,
            `inspection_fee`, `inspection_fee_included`, `inspection_note`,
            `cost_price`, `status`, `created_at_ar`
        ) VALUES (
            ?, ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?,
            ?, ?, ?,
            ?, ?, ?
        )
        ON DUPLICATE KEY UPDATE
            `customer_name` = VALUES(`customer_name`),
            `customer_phone` = VALUES(`customer_phone`),
            `service_type` = VALUES(`service_type`),
            `governorate` = VALUES(`governorate`),
            `district` = VALUES(`district`),
            `full_address` = VALUES(`full_address`),
            `product_id` = VALUES(`product_id`),
            `category` = VALUES(`category`),
            `product_name` = VALUES(`product_name`),
            `color` = VALUES(`color`),
            `quantity` = VALUES(`quantity`),
            `stock_deducted` = VALUES(`stock_deducted`),
            `cabin_shape` = VALUES(`cabin_shape`),
            `cabin_shape_label` = VALUES(`cabin_shape_label`),
            `width_cm` = VALUES(`width_cm`),
            `length_cm` = VALUES(`length_cm`),
            `height_cm` = VALUES(`height_cm`),
            `unit_price` = VALUES(`unit_price`),
            `price_mode` = VALUES(`price_mode`),
            `pay_status` = VALUES(`pay_status`),
            `paid_amount` = VALUES(`paid_amount`),
            `due_amount` = VALUES(`due_amount`),
            `worker_id` = VALUES(`worker_id`),
            `worker_name` = VALUES(`worker_name`),
            `notes` = VALUES(`notes`),
            `estimated_price` = VALUES(`estimated_price`),
            `inspection_fee` = VALUES(`inspection_fee`),
            `inspection_fee_included` = VALUES(`inspection_fee_included`),
            `inspection_note` = VALUES(`inspection_note`),
            `cost_price` = VALUES(`cost_price`),
            `status` = VALUES(`status`),
            `created_at_ar` = VALUES(`created_at_ar`)
    ";
    $pdo->prepare($sqlOrd)->execute([
        $id,
        $ordNum,
        (string)($o['customer_name'] ?? 'عميل'),
        $phone,
        (string)($o['service_type'] ?? ''),
        (string)($o['governorate'] ?? ''),
        (string)($o['district'] ?? ''),
        (string)($o['full_address'] ?? ''),
        (string)($o['product_id'] ?? ''),
        (string)($o['category'] ?? 'shower'),
        (string)($o['product_name'] ?? ''),
        (string)($o['color'] ?? ''),
        max(1, (int)($o['quantity'] ?? 1)),
        max(0, (int)($o['stock_deducted'] ?? 0)),
        (string)($o['cabin_shape'] ?? ''),
        (string)($o['cabin_shape_label'] ?? ''),
        (string)($o['width_cm'] ?? ''),
        (string)($o['length_cm'] ?? ''),
        (string)($o['height_cm'] ?? ''),
        (float)($o['unit_price'] ?? 0),
        (string)($o['price_mode'] ?? 'price'),
        (string)($o['pay_status'] ?? ''),
        (float)($o['paid_amount'] ?? 0),
        (float)($o['due_amount'] ?? 0),
        (string)($o['worker_id'] ?? ''),
        (string)($o['worker_name'] ?? ''),
        (string)($o['notes'] ?? ''),
        (float)($o['estimated_price'] ?? 0),
        (float)($o['inspection_fee'] ?? 0),
        !empty($o['inspection_fee_included']) ? 1 : 0,
        (string)($o['inspection_note'] ?? ''),
        $costPrice,
        (string)($o['status'] ?? 'new'),
        (string)($o['created_at_ar'] ?? ''),
    ]);

    $sqlTrk = "
        INSERT INTO `order_tracking` (
            `order_number`, `phone_clean`, `customer_name`, `governorate`, `district`,
            `product_name`, `color`, `quantity`, `service_type`, `cabin_shape_label`,
            `width_cm`, `length_cm`, `height_cm`, `price_mode`, `notes`,
            `estimated_price`, `inspection_fee`, `inspection_fee_included`, `inspection_note`,
            `status`, `worker_name`, `created_at_ar`
        ) VALUES (
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?,
            ?, ?, ?
        )
        ON DUPLICATE KEY UPDATE
            `phone_clean` = VALUES(`phone_clean`),
            `customer_name` = VALUES(`customer_name`),
            `governorate` = VALUES(`governorate`),
            `district` = VALUES(`district`),
            `product_name` = VALUES(`product_name`),
            `color` = VALUES(`color`),
            `quantity` = VALUES(`quantity`),
            `service_type` = VALUES(`service_type`),
            `cabin_shape_label` = VALUES(`cabin_shape_label`),
            `width_cm` = VALUES(`width_cm`),
            `length_cm` = VALUES(`length_cm`),
            `height_cm` = VALUES(`height_cm`),
            `price_mode` = VALUES(`price_mode`),
            `notes` = VALUES(`notes`),
            `estimated_price` = VALUES(`estimated_price`),
            `inspection_fee` = VALUES(`inspection_fee`),
            `inspection_fee_included` = VALUES(`inspection_fee_included`),
            `inspection_note` = VALUES(`inspection_note`),
            `status` = VALUES(`status`),
            `worker_name` = VALUES(`worker_name`),
            `created_at_ar` = VALUES(`created_at_ar`)
    ";
    $pdo->prepare($sqlTrk)->execute([
        $ordNum,
        $phoneClean,
        (string)($o['customer_name'] ?? ''),
        (string)($o['governorate'] ?? ''),
        (string)($o['district'] ?? ''),
        (string)($o['product_name'] ?? ''),
        (string)($o['color'] ?? ''),
        max(1, (int)($o['quantity'] ?? 1)),
        (string)($o['service_type'] ?? ''),
        (string)($o['cabin_shape_label'] ?? ''),
        (string)($o['width_cm'] ?? ''),
        (string)($o['length_cm'] ?? ''),
        (string)($o['height_cm'] ?? ''),
        (string)($o['price_mode'] ?? 'price'),
        (string)($o['notes'] ?? ''),
        (float)($o['estimated_price'] ?? 0),
        (float)($o['inspection_fee'] ?? 0),
        !empty($o['inspection_fee_included']) ? 1 : 0,
        (string)($o['inspection_note'] ?? ''),
        (string)($o['status'] ?? 'new'),
        (string)($o['worker_name'] ?? ''),
        (string)($o['created_at_ar'] ?? ''),
    ]);
}

try {
    $action = isset($_GET['action']) ? (string)$_GET['action'] : '';
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    if (!is_db_configured()) {
        if (in_array($action, ['public_store', 'auth_status', 'track_order'], true)) {
            json_out(['ok' => true, 'configured' => false]);
        }
        json_out(['ok' => false, 'configured' => false, 'error' => 'قاعدة البيانات غير مضبوطة بعد في db_config.php'], 503);
    }

    $pdo = get_pdo();

    // ── PUBLIC STOREFRONT ENDPOINTS ───────────────────────────────────────────
    if ($action === 'public_store') {
        $rows = $pdo->query("SELECT `store_key`, `value_json` FROM `site_store` WHERE `store_key` IN ('products', 'settings')")->fetchAll();
        $products = null;
        $settings = null;
        foreach ($rows as $r) {
            if ($r['store_key'] === 'products') {
                $decoded = decode_json_col($r['value_json'], []);
                if (is_array($decoded) && count($decoded) > 0) {
                    $products = strip_costs_from_products($decoded);
                }
            } elseif ($r['store_key'] === 'settings') {
                $decoded = decode_json_col($r['value_json'], []);
                if (is_array($decoded) && count($decoded) > 0) {
                    $settings = $decoded;
                }
            }
        }
        json_out(['ok' => true, 'configured' => true, 'products' => $products, 'settings' => $settings]);
    }

    if ($action === 'submit_order' && $method === 'POST') {
        $body = read_json_body();
        $order = isset($body['order']) && is_array($body['order']) ? $body['order'] : $body;
        if (empty($order['order_number']) || empty($order['customer_name']) || empty($order['customer_phone'])) {
            json_out(['ok' => false, 'error' => 'بيانات الطلب غير مكتملة'], 400);
        }

        $pdo->beginTransaction();
        try {
            $ordNum = (string)$order['order_number'];
            $chk = $pdo->prepare('SELECT `id` FROM `orders` WHERE `order_number` = ? LIMIT 1');
            $chk->execute([$ordNum]);
            if ($chk->fetchColumn() === false) {
                $order['status'] = 'new';
                $order['worker_id'] = '';
                $order['worker_name'] = '';
                $order['pay_status'] = '';
                $order['paid_amount'] = 0;
                $order['due_amount'] = 0;
                $order['cost_price'] = 0;
                upsert_order_and_tracking($pdo, $order, true);

                $pid = (string)($order['product_id'] ?? '');
                $qty = max(1, (int)($order['quantity'] ?? 1));
                if ($pid !== '') {
                    $stProd = $pdo->prepare("SELECT `value_json` FROM `site_store` WHERE `store_key` = 'products' FOR UPDATE");
                    $stProd->execute();
                    $rawProd = $stProd->fetchColumn();
                    $prods = decode_json_col($rawProd !== false ? (string)$rawProd : null, null);
                    if (is_array($prods)) {
                        $changed = false;
                        foreach ($prods as &$p) {
                            if (is_array($p) && ($p['id'] ?? '') === $pid && array_key_exists('stock', $p) && $p['stock'] !== '' && $p['stock'] !== null) {
                                $curStock = max(0, (int)$p['stock'] - $qty);
                                $p['stock'] = $curStock;
                                $changed = true;
                            }
                        }
                        unset($p);
                        if ($changed) {
                            $pdo->prepare("UPDATE `site_store` SET `value_json` = ? WHERE `store_key` = 'products'")
                                ->execute([json_encode($prods, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
                        }
                    }
                }
            }
            $pdo->commit();
        } catch (Throwable $txErr) {
            $pdo->rollBack();
            throw $txErr;
        }
        json_out(['ok' => true]);
    }

    if ($action === 'track_order') {
        $q = trim((string)($_GET['q'] ?? ''));
        if ($q === '') {
            json_out(['ok' => true, 'order' => null]);
        }
        $st = $pdo->prepare('SELECT * FROM `order_tracking` WHERE `order_number` = ? LIMIT 1');
        $st->execute([strtoupper($q)]);
        $row = $st->fetch();

        if (!$row) {
            $digits = preg_replace('/\D+/', '', $q) ?? '';
            if (strlen($digits) >= 8) {
                $st2 = $pdo->prepare('SELECT * FROM `order_tracking` WHERE `phone_clean` LIKE ? ORDER BY `updated_at` DESC LIMIT 1');
                $st2->execute(['%' . $digits . '%']);
                $row = $st2->fetch();
            }
        }
        if (!$row) {
            json_out(['ok' => true, 'order' => null]);
        }
        $digits = preg_replace('/\D+/', '', $q) ?? '';
        json_out([
            'ok' => true,
            'order' => [
                'order_number' => (string)$row['order_number'],
                'customer_name' => (string)($row['customer_name'] ?: 'عميل الأنوار'),
                'customer_phone' => strlen($digits) >= 8 ? $q : 'مسجل بالنظام',
                'governorate' => (string)$row['governorate'],
                'district' => (string)$row['district'],
                'full_address' => implode(' — ', array_filter([(string)$row['governorate'], (string)$row['district']])),
                'product_name' => (string)$row['product_name'],
                'color' => (string)$row['color'],
                'quantity' => max(1, (int)$row['quantity']),
                'service_type' => (string)$row['service_type'],
                'cabin_shape_label' => (string)$row['cabin_shape_label'],
                'width_cm' => (string)$row['width_cm'],
                'length_cm' => (string)$row['length_cm'],
                'height_cm' => (string)$row['height_cm'],
                'price_mode' => (string)$row['price_mode'],
                'notes' => (string)($row['notes'] ?: 'لا يوجد'),
                'estimated_price' => (float)$row['estimated_price'],
                'inspection_fee' => (float)($row['inspection_fee'] ?? 0),
                'inspection_fee_included' => !empty($row['inspection_fee_included']),
                'inspection_note' => (string)($row['inspection_note'] ?? ''),
                'status' => (string)$row['status'],
                'worker_name' => (string)$row['worker_name'],
                'created_at_ar' => (string)$row['created_at_ar'],
            ],
        ]);
    }

    // ── AUTH ENDPOINTS ────────────────────────────────────────────────────────
    if ($action === 'auth_status') {
        $count = (int)$pdo->query('SELECT COUNT(*) FROM `admin_profiles`')->fetchColumn();
        $staff = $count > 0 ? get_current_staff($pdo) : null;
        json_out([
            'ok' => true,
            'configured' => true,
            'needs_setup' => ($count === 0),
            'authenticated' => ($staff !== null),
            'user' => $staff,
        ]);
    }

    if ($action === 'setup_superadmin' && $method === 'POST') {
        $body = read_json_body();
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $pass = (string)($body['password'] ?? '');
        $name = trim((string)($body['display_name'] ?? ''));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($pass) < 6) {
            json_out(['ok' => false, 'error' => 'يرجى إدخال بريد إلكتروني صحيح وكلمة مرور لا تقل عن 6 أحرف'], 400);
        }

        $pdo->beginTransaction();
        try {
            $count = (int)$pdo->query('SELECT COUNT(*) FROM `admin_profiles` FOR UPDATE')->fetchColumn();
            if ($count > 0) {
                $pdo->rollBack();
                json_out(['ok' => false, 'error' => 'تم إعداد حساب السوبر أدمن مسبقاً — سجّل الدخول بحسابك'], 409);
            }
            $uid = 'adm_' . bin2hex(random_bytes(8));
            $disp = $name !== '' ? $name : explode('@', $email)[0];
            $hash = password_hash($pass, PASSWORD_DEFAULT);
            $pdo->prepare("INSERT INTO `admin_profiles` (`id`, `email`, `password_hash`, `display_name`, `role`, `permissions`) VALUES (?, ?, ?, ?, 'superadmin', NULL)")
                ->execute([$uid, $email, $hash, $disp]);
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        start_admin_session();
        session_regenerate_id(true);
        $_SESSION['admin_id'] = $uid;
        json_out([
            'ok' => true,
            'user' => [
                'id' => $uid,
                'email' => $email,
                'display_name' => $disp,
                'role' => 'superadmin',
                'permissions' => null,
            ],
        ]);
    }

    if ($action === 'login' && $method === 'POST') {
        $body = read_json_body();
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $pass = (string)($body['password'] ?? '');
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || $pass === '') {
            json_out(['ok' => false, 'error' => 'بيانات الدخول غير صحيحة'], 400);
        }
        $st = $pdo->prepare('SELECT * FROM `admin_profiles` WHERE `email` = ? LIMIT 1');
        $st->execute([$email]);
        $row = $st->fetch();
        if (!$row || !password_verify($pass, (string)$row['password_hash'])) {
            json_out(['ok' => false, 'error' => '❌ البريد الإلكتروني أو كلمة المرور غير صحيحة'], 401);
        }
        if ($row['role'] === 'suspended') {
            json_out(['ok' => false, 'error' => '🚫 تم إيقاف هذا الحساب من قِبل السوبر أدمن'], 403);
        }
        start_admin_session();
        session_regenerate_id(true);
        $_SESSION['admin_id'] = $row['id'];
        json_out(['ok' => true, 'user' => sanitize_admin_row($row)]);
    }

    if ($action === 'logout' && $method === 'POST') {
        start_admin_session();
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
        }
        session_destroy();
        json_out(['ok' => true]);
    }

    // ── AUTHENTICATED STAFF ENDPOINTS ─────────────────────────────────────────
    $staff = require_staff($pdo);
    $isSuper = ($staff['role'] === 'superadmin');

    if ($action === 'admin_pull') {
        $storeRows = $pdo->query("SELECT `store_key`, `value_json` FROM `site_store` WHERE `store_key` IN ('products', 'settings')")->fetchAll();
        $store = ['products' => null, 'settings' => null];
        foreach ($storeRows as $r) {
            $store[$r['store_key']] = decode_json_col($r['value_json'], null);
        }

        $recRows = $pdo->query('SELECT `record_key`, `value_json` FROM `admin_records`')->fetchAll();
        $recMap = [];
        foreach ($recRows as $r) {
            $k = (string)$r['record_key'];
            $allowed = $isSuper
                || (in_array($k, ['workers', 'att_cycle'], true) && (has_perm($staff, 'workers_manage') || has_perm($staff, 'workers_attendance')))
                || ($k === 'stock_ledger' && (has_perm($staff, 'inventory_view') || has_perm($staff, 'inventory_in') || has_perm($staff, 'inventory_out') || has_perm($staff, 'audit_view')))
                || (in_array($k, ['expenses', 'weekly_audits'], true) && has_perm($staff, 'audit_view'));
            if ($allowed) {
                $recMap[$k] = $k === 'att_cycle'
                    ? (string)$r['value_json']
                    : decode_json_col($r['value_json'], []);
            }
        }

        if (is_array($store['products']) && $isSuper && isset($recMap['product_costs']) && is_array($recMap['product_costs'])) {
            $store['products'] = merge_costs_into_products($store['products'], $recMap['product_costs']);
        }

        $orders = fetch_orders_list($pdo, $isSuper);
        $sig = get_orders_sig($pdo);

        $admins = null;
        $logs = null;
        if ($isSuper) {
            $admRows = $pdo->query('SELECT * FROM `admin_profiles` ORDER BY `created_at` ASC')->fetchAll();
            $admins = array_map('sanitize_admin_row', $admRows);
            $logs = $pdo->query('SELECT `id`, `email`, `action`, `details`, `created_at` FROM `activity_logs` ORDER BY `created_at` DESC LIMIT 200')->fetchAll();
        }

        json_out([
            'ok' => true,
            'store' => $store,
            'records' => $recMap,
            'orders' => $orders,
            'orders_sig' => $sig,
            'admins' => $admins,
            'logs' => $logs,
        ]);
    }

    if ($action === 'poll_orders') {
        $prevSig = (string)($_GET['sig'] ?? '');
        $sig = get_orders_sig($pdo);
        if ($prevSig !== '' && $prevSig === $sig) {
            json_out(['ok' => true, 'changed' => false, 'sig' => $sig]);
        }
        json_out([
            'ok' => true,
            'changed' => true,
            'sig' => $sig,
            'orders' => fetch_orders_list($pdo, $isSuper),
        ]);
    }

    if ($action === 'save_store' && $method === 'POST') {
        $body = read_json_body();
        $key = (string)($body['key'] ?? '');
        $val = $body['value'] ?? null;
        if ($key === 'settings') {
            if (!$isSuper) {
                json_out(['ok' => false, 'error' => 'تعديل الإعدادات مخصص للسوبر أدمن فقط'], 403);
            }
            $json = json_encode(is_array($val) ? $val : new stdClass(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            $pdo->prepare('INSERT INTO `site_store` (`store_key`, `value_json`) VALUES (?, ?) ON DUPLICATE KEY UPDATE `value_json` = VALUES(`value_json`)')
                ->execute(['settings', $json]);
            json_out(['ok' => true]);
        }
        if ($key === 'products') {
            $prods = is_array($val) ? $val : [];
            $cleanProds = strip_costs_from_products($prods);
            $jsonProds = json_encode($cleanProds, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            $pdo->prepare('INSERT INTO `site_store` (`store_key`, `value_json`) VALUES (?, ?) ON DUPLICATE KEY UPDATE `value_json` = VALUES(`value_json`)')
                ->execute(['products', $jsonProds]);
            if ($isSuper) {
                $costs = extract_costs_map($prods);
                $jsonCosts = json_encode($costs ?: new stdClass(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                $pdo->prepare('INSERT INTO `admin_records` (`record_key`, `value_json`) VALUES (?, ?) ON DUPLICATE KEY UPDATE `value_json` = VALUES(`value_json`)')
                    ->execute(['product_costs', $jsonCosts]);
            }
            json_out(['ok' => true]);
        }
        json_out(['ok' => false, 'error' => 'مفتاح غير مدعوم'], 400);
    }

    if ($action === 'save_record' && $method === 'POST') {
        $body = read_json_body();
        $key = (string)($body['key'] ?? '');
        $val = $body['value'] ?? [];
        $allowed = $isSuper
            || (in_array($key, ['workers', 'att_cycle'], true) && (has_perm($staff, 'workers_manage') || has_perm($staff, 'workers_attendance')))
            || ($key === 'stock_ledger' && (has_perm($staff, 'inventory_in') || has_perm($staff, 'inventory_out') || has_perm($staff, 'inventory_edit')))
            || ($key === 'expenses' && has_perm($staff, 'audit_view'));
        if (!$allowed) {
            json_out(['ok' => false, 'error' => 'ليس لديك صلاحية لتعديل هذا السجل'], 403);
        }
        $strVal = $key === 'att_cycle'
            ? (string)$val
            : json_encode($val, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $pdo->prepare('INSERT INTO `admin_records` (`record_key`, `value_json`) VALUES (?, ?) ON DUPLICATE KEY UPDATE `value_json` = VALUES(`value_json`)')
            ->execute([$key, $strVal]);
        json_out(['ok' => true]);
    }

    if ($action === 'sync_orders' && $method === 'POST') {
        $body = read_json_body();
        $orders = isset($body['orders']) && is_array($body['orders']) ? $body['orders'] : [];
        $deletedIds = isset($body['deleted_ids']) && is_array($body['deleted_ids']) ? $body['deleted_ids'] : [];

        if (count($deletedIds) > 0 && !has_perm($staff, 'orders_delete')) {
            json_out(['ok' => false, 'error' => 'حذف الطلبات مخصص لمن لديه الصلاحية'], 403);
        }
        if (count($orders) > 0 && !(has_perm($staff, 'orders_manage') || has_perm($staff, 'orders_create') || has_perm($staff, 'inventory_out'))) {
            json_out(['ok' => false, 'error' => 'تعديل الطلبات مخصص لمن لديه الصلاحية'], 403);
        }

        $pdo->beginTransaction();
        try {
            if (count($deletedIds) > 0) {
                $cleanDel = array_values(array_filter(array_map('strval', $deletedIds), function ($x) { return $x !== ''; }));
                if ($cleanDel) {
                    $ph = implode(',', array_fill(0, count($cleanDel), '?'));
                    $stNums = $pdo->prepare("SELECT `order_number` FROM `orders` WHERE `id` IN ($ph)");
                    $stNums->execute($cleanDel);
                    $nums = $stNums->fetchAll(PDO::FETCH_COLUMN);
                    $pdo->prepare("DELETE FROM `orders` WHERE `id` IN ($ph)")->execute($cleanDel);
                    if ($nums) {
                        $phN = implode(',', array_fill(0, count($nums), '?'));
                        $pdo->prepare("DELETE FROM `order_tracking` WHERE `order_number` IN ($phN)")->execute($nums);
                    }
                }
            }
            foreach ($orders as $o) {
                if (is_array($o)) {
                    upsert_order_and_tracking($pdo, $o, $isSuper);
                }
            }
            $pdo->commit();
        } catch (Throwable $txErr) {
            $pdo->rollBack();
            throw $txErr;
        }
        json_out(['ok' => true, 'orders_sig' => get_orders_sig($pdo)]);
    }

    if ($action === 'log_activity' && $method === 'POST') {
        $body = read_json_body();
        $act = trim((string)($body['action'] ?? 'إجراء إداري'));
        $det = (string)($body['details'] ?? '—');
        $pdo->prepare('INSERT INTO `activity_logs` (`email`, `action`, `details`) VALUES (?, ?, ?)')
            ->execute([$staff['email'], $act !== '' ? $act : 'إجراء إداري', $det]);
        $logs = null;
        if ($isSuper) {
            $logs = $pdo->query('SELECT `id`, `email`, `action`, `details`, `created_at` FROM `activity_logs` ORDER BY `created_at` DESC LIMIT 200')->fetchAll();
        }
        json_out(['ok' => true, 'logs' => $logs]);
    }

    if ($action === 'create_admin' && $method === 'POST') {
        if (!$isSuper) {
            json_out(['ok' => false, 'error' => 'متاح للسوبر أدمن فقط'], 403);
        }
        $body = read_json_body();
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $pass = (string)($body['password'] ?? '');
        $name = trim((string)($body['display_name'] ?? ''));
        $role = ($body['role'] ?? 'admin') === 'superadmin' ? 'superadmin' : 'admin';
        $perms = $role === 'superadmin' ? null : (isset($body['permissions']) && is_array($body['permissions']) ? $body['permissions'] : default_normal_perms());

        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($pass) < 6) {
            json_out(['ok' => false, 'error' => 'يرجى كتابة بريد صحيح وكلمة مرور 6 أحرف على الأقل'], 400);
        }
        $dup = $pdo->prepare('SELECT 1 FROM `admin_profiles` WHERE `email` = ? LIMIT 1');
        $dup->execute([$email]);
        if ($dup->fetchColumn() !== false) {
            json_out(['ok' => false, 'error' => 'هذا البريد الإلكتروني مسجل بالفعل'], 409);
        }

        $uid = 'adm_' . bin2hex(random_bytes(8));
        $disp = $name !== '' ? $name : explode('@', $email)[0];
        $hash = password_hash($pass, PASSWORD_DEFAULT);
        $permJson = $perms === null ? null : json_encode($perms, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $pdo->prepare('INSERT INTO `admin_profiles` (`id`, `email`, `password_hash`, `display_name`, `role`, `permissions`) VALUES (?, ?, ?, ?, ?, ?)')
            ->execute([$uid, $email, $hash, $disp, $role, $permJson]);

        $admRows = $pdo->query('SELECT * FROM `admin_profiles` ORDER BY `created_at` ASC')->fetchAll();
        json_out(['ok' => true, 'admins' => array_map('sanitize_admin_row', $admRows)]);
    }

    if ($action === 'update_admin' && $method === 'POST') {
        if (!$isSuper) {
            json_out(['ok' => false, 'error' => 'متاح للسوبر أدمن فقط'], 403);
        }
        $body = read_json_body();
        $uid = (string)($body['id'] ?? '');
        $name = trim((string)($body['display_name'] ?? ''));
        $role = in_array($body['role'] ?? '', ['superadmin', 'admin', 'suspended'], true) ? (string)$body['role'] : 'admin';
        $newPass = (string)($body['password'] ?? '');
        $perms = $role === 'superadmin' ? null : (isset($body['permissions']) && is_array($body['permissions']) ? $body['permissions'] : default_normal_perms());

        $stTarget = $pdo->prepare('SELECT * FROM `admin_profiles` WHERE `id` = ? LIMIT 1');
        $stTarget->execute([$uid]);
        $target = $stTarget->fetch();
        if (!$target) {
            json_out(['ok' => false, 'error' => 'لم يتم العثور على الحساب'], 404);
        }
        if ($target['role'] === 'superadmin' && $role !== 'superadmin') {
            $stSup = $pdo->prepare("SELECT COUNT(*) FROM `admin_profiles` WHERE `role` = 'superadmin' AND `id` <> ?");
            $stSup->execute([$uid]);
            $otherSup = (int)$stSup->fetchColumn();
            if ($otherSup === 0) {
                json_out(['ok' => false, 'error' => 'لا يمكن إيقاف أو تخفيض آخر حساب سوبر أدمن'], 400);
            }
        }
        if ($newPass !== '' && strlen($newPass) < 6) {
            json_out(['ok' => false, 'error' => 'كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل'], 400);
        }

        $permJson = $perms === null ? null : json_encode($perms, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $disp = $name !== '' ? $name : (string)$target['display_name'];
        if ($newPass !== '') {
            $hash = password_hash($newPass, PASSWORD_DEFAULT);
            $pdo->prepare('UPDATE `admin_profiles` SET `display_name` = ?, `role` = ?, `permissions` = ?, `password_hash` = ? WHERE `id` = ?')
                ->execute([$disp, $role, $permJson, $hash, $uid]);
        } else {
            $pdo->prepare('UPDATE `admin_profiles` SET `display_name` = ?, `role` = ?, `permissions` = ? WHERE `id` = ?')
                ->execute([$disp, $role, $permJson, $uid]);
        }

        $admRows = $pdo->query('SELECT * FROM `admin_profiles` ORDER BY `created_at` ASC')->fetchAll();
        json_out(['ok' => true, 'admins' => array_map('sanitize_admin_row', $admRows)]);
    }

    json_out(['ok' => false, 'error' => 'إجراء غير معروف'], 404);
} catch (Throwable $e) {
    json_out(['ok' => false, 'error' => 'حدث خطأ أثناء الاتصال بالخادم'], 500);
}

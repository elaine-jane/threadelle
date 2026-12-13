<?php
// GET  /api/orders/index.php  -> customer: own orders. staff/admin: all orders.
// POST /api/orders/index.php  -> customer places an order. The price is worked out HERE
//                                from the database, never trusted from the browser.
//
// Tables used: orders (header: design, print method, price...), order_items (one row per size: quantity), product_variants,
// designs, addresses, users, print_methods, products, delivery_methods.
// The customer of an order is the owner of its design (designs.customer_id): orders has no customer_id (3NF).

require_once __DIR__ . "/../../config/db.php";
require_once __DIR__ . "/../../config/helpers.php";

function load_orders($pdo, $user)
{
    $sql = "SELECT o.*, d.customer_id, dm.name AS delivery_method, ot.total_amount, u.first_name, u.last_name, u.phone,
                   a.line1, a.line2, a.city, a.province, a.postal_code
            FROM orders o
            JOIN designs d ON d.design_id = o.design_id
            JOIN order_totals ot ON ot.order_id = o.order_id
            JOIN users u ON u.user_id = d.customer_id
            JOIN delivery_methods dm ON dm.delivery_method_id = o.delivery_method_id
            LEFT JOIN addresses a ON a.address_id = o.shipping_address_id";
    $params = [];
    if ($user["role"] === "customer") {
        $sql .= " WHERE d.customer_id = :me";
        $params["me"] = $user["user_id"];
    }
    $sql .= " ORDER BY o.order_id DESC";
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
    if (!$rows) { return []; }

    // all the size rows of those orders, in one query
    $ids = array_map(fn($r) => (int)$r["order_id"], $rows);
    $in = implode(",", $ids); // integers only, safe to inline
    $items = $pdo->query(
        "SELECT i.order_id, i.quantity, v.product_id, v.size, v.color
         FROM order_items i JOIN product_variants v ON v.variant_id = i.variant_id
         WHERE i.order_id IN ($in) ORDER BY i.order_id, i.variant_id"
    )->fetchAll(PDO::FETCH_ASSOC);

    $byOrder = [];
    foreach ($items as $it) { $byOrder[$it["order_id"]][] = $it; }

    // History of changes (only staff and admin see it)
    $logs = [];
    if ($user["role"] !== "customer") {
        $logRows = $pdo->query(
            "SELECT l.order_id, l.note, l.created_at, u.first_name, u.last_name
             FROM order_log l LEFT JOIN users u ON u.user_id = l.actor_id
             WHERE l.order_id IN ($in) ORDER BY l.log_id"
        )->fetchAll(PDO::FETCH_ASSOC);
        foreach ($logRows as $l) {
            $logs[$l["order_id"]][] = ["at" => str_replace(" ", "T", $l["created_at"]), "who" => trim($l["first_name"] . " " . $l["last_name"]), "text" => $l["note"]];
        }
    }

    $orders = [];
    foreach ($rows as $r) {
        $sizes = ["S" => 0, "M" => 0, "L" => 0, "XL" => 0];
        $first = null;
        foreach ($byOrder[$r["order_id"]] ?? [] as $it) {
            if (isset($sizes[$it["size"]])) { $sizes[$it["size"]] += (int)$it["quantity"]; }
            if ($first === null) { $first = $it; }
        }
        $address = null;
        if ($r["line1"] !== null) {
            $address = [
                "first" => $r["first_name"], "last" => $r["last_name"], "phone" => $r["phone"],
                "street" => $r["line1"], "barangay" => $r["line2"], "city" => $r["city"],
                "province" => $r["province"], "zip" => $r["postal_code"],
            ];
        }
        $orders[] = [
            "id" => (int)$r["order_id"],
            "customerId" => (int)$r["customer_id"],
            "customerName" => trim($r["first_name"] . " " . $r["last_name"]),
            "customerPhone" => $r["phone"],
            "date" => substr($r["order_date"], 0, 10),
            "due" => $r["due_date"],
            "status" => $r["order_status"],
            "garmentId" => $first ? (int)$first["product_id"] : null,
            "color" => $first ? $first["color"] : "",
            "sizes" => $sizes,
            "quantity" => array_sum($sizes),
            "methodId" => (int)$r["method_id"],
            "designId" => $r["design_id"] !== null ? (int)$r["design_id"] : null,
            // no print location = a design-editor layout: the layout says where everything goes
            "location" => $r["print_location"] === null ? "Custom" : ucfirst($r["print_location"]),
            // where the customer moved the artwork; null = the standard spot
            "placement" => $r["print_scale"] === null ? null
                : ["x" => (float)$r["print_x"], "y" => (float)$r["print_y"], "size" => (float)$r["print_scale"]],
            "delivery" => $r["delivery_method"],
            "addressId" => $r["shipping_address_id"] === null ? 0 : (int)$r["shipping_address_id"],
            "address" => $address,
            "total" => (float)$r["total_amount"],
            "lastReminder" => $r["last_reminder"],
            "cancelReason" => $r["cancel_reason"],
            "adminLog" => $logs[$r["order_id"]] ?? [],
        ];
    }
    return $orders;
}

$user = require_login($pdo, ["customer", "staff", "admin"]);

try {
    if ($_SERVER["REQUEST_METHOD"] === "GET") {
        respond(200, ["orders" => load_orders($pdo, $user)]);
    }

    if ($_SERVER["REQUEST_METHOD"] !== "POST") {
        header("Allow: GET, POST");
        respond(405, ["message" => "Method not allowed."]);
    }
    if ($user["role"] !== "customer") {
        respond(403, ["message" => "Only customers can place orders."]);
    }

    $d = read_json();
    $garmentId = (int)($d["garmentId"] ?? 0);
    $methodId = (int)($d["methodId"] ?? 0);
    $color = trim($d["color"] ?? "");
    $location = strtolower(trim($d["location"] ?? ""));
    $delivery = $d["delivery"] ?? "";
    $designId = isset($d["designId"]) && is_numeric($d["designId"]) && $d["designId"] > 0 ? (int)$d["designId"] : null;

    // Where the customer put the artwork inside the print area (optional; null = standard spot)
    $px = $py = $pscale = null;
    if (isset($d["placement"]) && $d["placement"] !== null) {
        $pl = $d["placement"];
        $ok = is_array($pl) && is_numeric($pl["x"] ?? null) && is_numeric($pl["y"] ?? null) && is_numeric($pl["size"] ?? null);
        if ($ok) {
            $px = round((float)$pl["x"], 3);
            $py = round((float)$pl["y"], 3);
            $pscale = round((float)$pl["size"], 3);
            $ok = $px >= 0 && $px <= 1 && $py >= 0 && $py <= 1 && $pscale >= 0.3 && $pscale <= 1;
        }
        if (!$ok) { respond(400, ["message" => "The design position is not valid. Please reset it and try again."]); }
    }

    $sizes = [];
    foreach (["S", "M", "L", "XL"] as $k) {
        $n = $d["sizes"][$k] ?? 0;
        if (!is_numeric($n) || $n < 0 || $n != (int)$n) { respond(400, ["message" => "Sizes must be whole numbers."]); }
        if ((int)$n > 0) { $sizes[$k] = (int)$n; }
    }
    $quantity = array_sum($sizes);

    if ($garmentId < 1 || $methodId < 1 || $color === "" || $quantity < 1 ||
        !in_array($location, ["front", "back", "sleeve", "custom"], true) ||
        !in_array($delivery, ["courier", "pickup"], true)) {
        respond(400, ["message" => "Please complete the order details."]);
    }

    // Every order has a design, and it must belong to this customer: that is how the order
    // knows its customer. A layout from the design editor (a design with no file) says itself
    // where everything goes: the browser sends location "custom", saved as no location and no placement.
    if ($designId === null) { respond(400, ["message" => "Please choose a design."]); }
    $chk = $pdo->prepare("SELECT file_url IS NULL FROM designs WHERE design_id = ? AND customer_id = ?");
    $chk->execute([$designId, $user["user_id"]]);
    $isLayout = $chk->fetchColumn();
    if ($isLayout === false) { respond(400, ["message" => "That design was not found."]); }
    if (((bool)$isLayout) !== ($location === "custom")) {
        respond(400, ["message" => "Please choose where on the garment to print."]);
    }
    if ($location === "custom") { $location = null; $px = $py = $pscale = null; }

    // Prices from the database
    $g = $pdo->prepare("SELECT base_price FROM products WHERE product_id = ? AND is_active = 1");
    $g->execute([$garmentId]);
    $base = $g->fetchColumn();
    $m = $pdo->prepare("SELECT price_per_print, setup_fee FROM print_methods WHERE method_id = ?");
    $m->execute([$methodId]);
    $method = $m->fetch(PDO::FETCH_ASSOC);
    $dm = $pdo->prepare("SELECT delivery_method_id, fee FROM delivery_methods WHERE name = ?");
    $dm->execute([$delivery]);
    $deliveryMethod = $dm->fetch(PDO::FETCH_ASSOC);
    if ($base === false || !$method || !$deliveryMethod) {
        respond(400, ["message" => "That garment or print method is not available."]);
    }
    // The unit price and fees are saved on the order; the total itself is worked out by the order_totals view
    $unitPrice = (float)$base + (float)$method["price_per_print"];
    $setupFee = (float)$method["setup_fee"];
    $deliveryFee = (float)$deliveryMethod["fee"];
    $total = $unitPrice * $quantity + $setupFee + $deliveryFee;

    // Find the variant (garment + colour + size) for every size
    $v = $pdo->prepare("SELECT variant_id FROM product_variants WHERE product_id = ? AND color = ? AND size = ?");
    $variantIds = [];
    foreach ($sizes as $size => $n) {
        $v->execute([$garmentId, $color, $size]);
        $vid = $v->fetchColumn();
        if ($vid === false) { respond(400, ["message" => "Sorry, " . $color . " in size " . $size . " is not available."]); }
        $variantIds[$size] = (int)$vid;
    }

    $pdo->beginTransaction();

    // Delivery address: save the one the customer typed (or reuse one they picked)
    $addressId = null;
    if ($delivery === "courier") {
        $reuse = (int)($d["addressId"] ?? 0);
        $a = $d["address"] ?? null;
        if ($reuse > 0) {   // one of the customer's own saved addresses
            $own = $pdo->prepare("SELECT 1 FROM addresses WHERE address_id = ? AND user_id = ?");
            $own->execute([$reuse, $user["user_id"]]);
            if (!$own->fetchColumn()) {
                $pdo->rollBack();
                respond(400, ["message" => "That address was not found."]);
            }
            $addressId = $reuse;
        } elseif (!is_array($a) || trim($a["street"] ?? "") === "" || trim($a["city"] ?? "") === "") {
            $pdo->rollBack();
            respond(400, ["message" => "Please choose a delivery address."]);
        }
    }
    if ($delivery === "courier" && $addressId === null) {
        $ins = $pdo->prepare("INSERT INTO addresses (user_id, line1, line2, city, province, postal_code)
                              VALUES (?,?,?,?,?,?)");
        $ins->execute([$user["user_id"], mb_substr(trim($a["street"]), 0, 255), mb_substr(trim($a["barangay"] ?? ""), 0, 255) ?: null,
            mb_substr(trim($a["city"]), 0, 100), mb_substr(trim($a["province"] ?? ""), 0, 100) ?: null, substr(trim($a["zip"] ?? ""), 0, 10) ?: null]);
        $addressId = (int)$pdo->lastInsertId();
    }

    $due = date("Y-m-d", strtotime($delivery === "pickup" ? "+10 days" : "+14 days"));
    $pdo->prepare("INSERT INTO orders (shipping_address_id, design_id, method_id, print_location, print_x, print_y, print_scale,
                                       due_date, order_status, delivery_method_id, unit_price, setup_fee, delivery_fee)
                   VALUES (?,?,?,?,?,?,?,?, 'placed', ?,?,?,?)")
        ->execute([$addressId, $designId, $methodId, $location, $px, $py, $pscale, $due, (int)$deliveryMethod["delivery_method_id"], $unitPrice, $setupFee, $deliveryFee]);
    $orderId = (int)$pdo->lastInsertId();

    $item = $pdo->prepare("INSERT INTO order_items (order_id, variant_id, quantity) VALUES (?,?,?)");
    foreach ($sizes as $size => $n) {
        $item->execute([$orderId, $variantIds[$size], $n]);
    }

    // Payments: cash on delivery = one waiting payment. Otherwise the first payment is
    // the full amount or half, and the rest (if any) waits as "pending".
    // Cash payments get their name here, never from the browser: the name is what marks them as cash (see COD_METHODS).
    $pay = is_array($d["payment"] ?? null) ? $d["payment"] : [];
    $addPay = $pdo->prepare("INSERT INTO payments (order_id, amount, payment_method, payment_status, paid_at, reference_no)
                             VALUES (?,?,?,?,?,?)");
    if (!empty($pay["cod"])) {
        $label = $delivery === "pickup" ? "Cash at pickup" : "Cash on delivery";
        $addPay->execute([$orderId, $total, $label, "pending", null, null]);
    } else {
        $first = round((float)($pay["firstAmount"] ?? $total), 2);
        $half = round($total / 2, 2);
        $payMethod = trim($pay["method"] ?? "");
        $ref = trim($pay["ref"] ?? "");
        $payStatus = customer_payment_status($payMethod, $ref);   // not from the browser
        if (($first !== round($total, 2) && $first !== $half) || strlen($payMethod) > 50 || $payStatus === null) {
            $pdo->rollBack();
            respond(400, ["message" => "Please complete the payment details."]);
        }
        $addPay->execute([$orderId, $first, $payMethod, $payStatus, null, $ref !== "" ? substr($ref, 0, 100) : null]);
        if ($first < round($total, 2)) {
            $addPay->execute([$orderId, round($total - $first, 2), "", "pending", null, null]);
        }
    }

    $pdo->commit();
    respond(201, ["message" => "Order placed.", "id" => $orderId, "total" => $total, "due" => $due]);
} catch (PDOException $e) {
    if ($pdo->inTransaction()) { $pdo->rollBack(); }
    error_log($e->getMessage());
    respond(500, ["message" => "Could not load or save orders."]);
}

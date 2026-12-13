<?php
// POST /api/orders/status.php   body: { id, status, reason? }
// Customer: may only cancel their own order while it is still "placed".
// Staff/admin: may move any order to any status (cancelling needs a reason).

require_once __DIR__ . "/../../config/db.php";
require_once __DIR__ . "/../../config/helpers.php";

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    header("Allow: POST");
    respond(405, ["message" => "Method not allowed."]);
}

$user = require_login($pdo, ["customer", "staff", "admin"]);
$d = read_json();
$id = (int)($d["id"] ?? 0);
$status = $d["status"] ?? "";
$reason = trim($d["reason"] ?? "");

if ($id < 1 || !in_array($status, ["placed", "in production", "shipped", "completed", "cancelled"], true)) {
    respond(400, ["message" => "Invalid order or status."]);
}

try {
    // the order's customer = the owner of its design
    $stmt = $pdo->prepare("SELECT d.customer_id, o.order_status AS status FROM orders o JOIN designs d ON d.design_id = o.design_id WHERE o.order_id = ?");
    $stmt->execute([$id]);
    $order = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$order) { respond(404, ["message" => "Order not found."]); }

    if ($user["role"] === "customer") {
        if ((int)$order["customer_id"] !== (int)$user["user_id"]) { respond(404, ["message" => "Order not found."]); }
        if ($status !== "cancelled" || $order["status"] !== "placed") {
            respond(403, ["message" => "You can only cancel an order that has not started printing."]);
        }
    } elseif ($status === "cancelled" && $reason === "") {
        respond(400, ["message" => "Please give a reason for cancelling."]);
    }

    $pdo->beginTransaction();
    $up = $pdo->prepare("UPDATE orders SET order_status = ?, cancel_reason = ? WHERE order_id = ?");
    $up->execute([$status, $status === "cancelled" ? ($reason !== "" ? $reason : null) : null, $id]);
    if ($status === "cancelled") {   // unpaid payments of a cancelled order are removed
        $pdo->prepare("DELETE FROM payments WHERE order_id = ? AND payment_status = 'pending'")->execute([$id]);
    }
    $log = $pdo->prepare("INSERT INTO order_log (order_id, actor_id, note) VALUES (?, ?, ?)");
    $log->execute([$id, $user["user_id"], "Status changed from " . $order["status"] . " to " . $status
        . ($reason !== "" ? " (" . $reason . ")" : "")]);
    $pdo->commit();

    respond(200, ["message" => "Order updated.", "status" => $status]);
} catch (PDOException $e) {
    if ($pdo->inTransaction()) { $pdo->rollBack(); }
    error_log($e->getMessage());
    respond(500, ["message" => "Could not update the order."]);
}

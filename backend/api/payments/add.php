<?php
// POST /api/payments/add.php   body: { orderId, amount, method, status?: "paid"|"pending" }   (staff/admin)
// For example: the customer paid cash at the shop.

require_once __DIR__ . "/../../config/db.php";
require_once __DIR__ . "/../../config/helpers.php";

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    header("Allow: POST");
    respond(405, ["message" => "Method not allowed."]);
}
$user = require_login($pdo, ["staff", "admin"]);
$d = read_json();
$orderId = (int)($d["orderId"] ?? 0);
$amount = $d["amount"] ?? null;
$method = trim($d["method"] ?? "");
$status = $d["status"] ?? "paid";

if ($orderId < 1 || !is_numeric($amount) || $amount <= 0 || ($status === "paid" && $method === "") || strlen($method) > 50 ||
    !in_array($status, ["paid", "pending"], true)) {
    respond(400, ["message" => "Please enter an amount and a payment method."]);
}

try {
    $exists = $pdo->prepare("SELECT 1 FROM orders WHERE order_id = ?");
    $exists->execute([$orderId]);
    if (!$exists->fetchColumn()) { respond(404, ["message" => "Order not found."]); }

    $pdo->beginTransaction();
    $pdo->prepare("INSERT INTO payments (order_id, amount, payment_method, payment_status, paid_at) VALUES (?,?,?,?,?)")
        ->execute([$orderId, round((float)$amount, 2), $method, $status, $status === "paid" ? date("Y-m-d H:i:s") : null]);
    $newId = (int)$pdo->lastInsertId();
    $pdo->prepare("INSERT INTO order_log (order_id, actor_id, note) VALUES (?,?,?)")
        ->execute([$orderId, $user["user_id"], "Payment #" . $newId . " of " . number_format((float)$amount, 2) . " added (" . $status . ")"]);
    $pdo->commit();

    respond(201, ["message" => "Payment added.", "id" => $newId]);
} catch (PDOException $e) {
    if ($pdo->inTransaction()) { $pdo->rollBack(); }
    error_log($e->getMessage());
    respond(500, ["message" => "Could not add the payment."]);
}

<?php
// POST /api/orders/delete.php   body: { id }   (staff/admin)
// Removes the order for good, with its items, payments, messages and history.

require_once __DIR__ . "/../../config/db.php";
require_once __DIR__ . "/../../config/helpers.php";

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    header("Allow: POST");
    respond(405, ["message" => "Method not allowed."]);
}
require_login($pdo, ["staff", "admin"]);
$id = (int)(read_json()["id"] ?? 0);

try {
    $exists = $pdo->prepare("SELECT 1 FROM orders WHERE order_id = ?");
    $exists->execute([$id]);
    if (!$exists->fetchColumn()) { respond(404, ["message" => "Order not found."]); }

    $pdo->beginTransaction();
    $pdo->prepare("DELETE FROM order_items WHERE order_id = ?")->execute([$id]);
    $pdo->prepare("DELETE FROM payments WHERE order_id = ?")->execute([$id]);
    $pdo->prepare("DELETE FROM order_log WHERE order_id = ?")->execute([$id]);
    $pdo->prepare("DELETE FROM orders WHERE order_id = ?")->execute([$id]);
    $pdo->commit();

    respond(200, ["message" => "Order deleted."]);
} catch (PDOException $e) {
    if ($pdo->inTransaction()) { $pdo->rollBack(); }
    error_log($e->getMessage());
    respond(500, ["message" => "Could not delete the order."]);
}

<?php
// POST /api/payments/delete.php   body: { id }   (staff/admin)

require_once __DIR__ . "/../../config/db.php";
require_once __DIR__ . "/../../config/helpers.php";

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    header("Allow: POST");
    respond(405, ["message" => "Method not allowed."]);
}
$user = require_login($pdo, ["staff", "admin"]);
$id = (int)(read_json()["id"] ?? 0);

try {
    $stmt = $pdo->prepare("SELECT order_id, amount FROM payments WHERE payment_id = ?");
    $stmt->execute([$id]);
    $p = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$p) { respond(404, ["message" => "Payment not found."]); }

    $pdo->beginTransaction();
    $pdo->prepare("DELETE FROM payments WHERE payment_id = ?")->execute([$id]);
    $pdo->prepare("INSERT INTO order_log (order_id, actor_id, note) VALUES (?,?,?)")
        ->execute([$p["order_id"], $user["user_id"], "Payment #" . $id . " of " . number_format((float)$p["amount"], 2) . " deleted"]);
    $pdo->commit();

    respond(200, ["message" => "Payment deleted."]);
} catch (PDOException $e) {
    if ($pdo->inTransaction()) { $pdo->rollBack(); }
    error_log($e->getMessage());
    respond(500, ["message" => "Could not delete the payment."]);
}

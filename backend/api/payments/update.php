<?php
// POST /api/payments/update.php   body: { id, status, method?, ref? }   (staff/admin)
// Used by "Confirm payment", "Mark as paid" and the Undo button.

require_once __DIR__ . "/../../config/db.php";
require_once __DIR__ . "/../../config/helpers.php";

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    header("Allow: POST");
    respond(405, ["message" => "Method not allowed."]);
}
$user = require_login($pdo, ["staff", "admin"]);
$d = read_json();
$id = (int)($d["id"] ?? 0);
$status = $d["status"] ?? "";
$method = trim($d["method"] ?? "");
$ref = trim($d["ref"] ?? "");

if ($id < 1 || !in_array($status, ["pending", "verifying", "paid", "failed", "refunded"], true) || strlen($method) > 50) {
    respond(400, ["message" => "Invalid payment or status."]);
}

try {
    $stmt = $pdo->prepare("SELECT order_id, payment_status, payment_method FROM payments WHERE payment_id = ?");
    $stmt->execute([$id]);
    $p = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$p) { respond(404, ["message" => "Payment not found."]); }

    $pdo->beginTransaction();
    $pdo->prepare("UPDATE payments SET payment_status = ?, payment_method = ?, paid_at = ?, reference_no = COALESCE(?, reference_no) WHERE payment_id = ?")
        ->execute([$status, $method !== "" ? $method : $p["payment_method"],
            $status === "paid" ? date("Y-m-d H:i:s") : null, $ref !== "" ? substr($ref, 0, 100) : null, $id]);
    $pdo->prepare("INSERT INTO order_log (order_id, actor_id, note) VALUES (?,?,?)")
        ->execute([$p["order_id"], $user["user_id"], "Payment #" . $id . " changed from " . $p["payment_status"] . " to " . $status]);
    $pdo->commit();

    respond(200, ["message" => "Payment updated.", "status" => $status]);
} catch (PDOException $e) {
    if ($pdo->inTransaction()) { $pdo->rollBack(); }
    error_log($e->getMessage());
    respond(500, ["message" => "Could not update the payment."]);
}

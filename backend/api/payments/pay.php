<?php
// POST /api/payments/pay.php   body: { id, method, ref? }   (customer)
// Pays one waiting ("pending") payment of the customer's own order.
// NOTE: there is no real payment gateway in this project, so every payment is saved as
// "verifying" until staff confirms the money arrived.

require_once __DIR__ . "/../../config/db.php";
require_once __DIR__ . "/../../config/helpers.php";

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    header("Allow: POST");
    respond(405, ["message" => "Method not allowed."]);
}
$user = require_login($pdo, ["customer"]);
$d = read_json();
$id = (int)($d["id"] ?? 0);
$method = trim($d["method"] ?? "");
$ref = trim($d["ref"] ?? "");
$status = customer_payment_status($method, $ref);   // not from the browser

if ($id < 1 || strlen($method) > 50 || strlen($ref) > 100 || $status === null) {
    respond(400, ["message" => "Please complete the payment details."]);
}

try {
    $stmt = $pdo->prepare("SELECT p.payment_status, o.order_status FROM payments p
                           JOIN orders o ON o.order_id = p.order_id
                           JOIN designs d ON d.design_id = o.design_id
                           WHERE p.payment_id = ? AND d.customer_id = ?");
    $stmt->execute([$id, $user["user_id"]]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$row) { respond(404, ["message" => "Payment not found."]); }
    if ($row["payment_status"] !== "pending" || $row["order_status"] === "cancelled") {
        respond(409, ["message" => "This payment cannot be paid any more."]);
    }

    // the new online method name also means it is no longer a cash payment (see is_cod_method)
    $pdo->prepare("UPDATE payments SET payment_method = ?, payment_status = ?, reference_no = ?, paid_at = NULL
                   WHERE payment_id = ?")
        ->execute([$method, $status, $ref !== "" ? $ref : null, $id]);

    respond(200, ["message" => "Payment submitted.", "status" => $status]);
} catch (PDOException $e) {
    error_log($e->getMessage());
    respond(500, ["message" => "Could not save the payment."]);
}

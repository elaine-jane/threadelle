<?php
// GET /api/payments/index.php -> customer: payments of their own orders. staff/admin: all payments.

require_once __DIR__ . "/../../config/db.php";
require_once __DIR__ . "/../../config/helpers.php";

$user = require_login($pdo, ["customer", "staff", "admin"]);

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    header("Allow: GET");
    respond(405, ["message" => "Method not allowed."]);
}

try {
    // the customer of a payment = the owner of its order's design (orders has no customer_id)
    $sql = "SELECT p.*, d.customer_id, u.first_name, u.last_name
            FROM payments p
            JOIN orders o ON o.order_id = p.order_id
            JOIN designs d ON d.design_id = o.design_id
            JOIN users u ON u.user_id = d.customer_id";
    $params = [];
    if ($user["role"] === "customer") {
        $sql .= " WHERE d.customer_id = :me";
        $params["me"] = $user["user_id"];
    }
    $stmt = $pdo->prepare($sql . " ORDER BY p.payment_id");
    $stmt->execute($params);

    $payments = [];
    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $payments[] = [
            "id" => (int)$r["payment_id"],
            "orderId" => (int)$r["order_id"],
            "customerId" => (int)$r["customer_id"],
            "customerName" => trim($r["first_name"] . " " . $r["last_name"]),
            "amount" => (float)$r["amount"],
            "method" => $r["payment_method"],
            "status" => $r["payment_status"],
            "date" => $r["paid_at"] ? substr($r["paid_at"], 0, 10) : "",
            "ref" => $r["reference_no"],
            "cod" => is_cod_method($r["payment_method"]),
        ];
    }
    respond(200, ["payments" => $payments]);
} catch (PDOException $e) {
    error_log($e->getMessage());
    respond(500, ["message" => "Could not load payments."]);
}

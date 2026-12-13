<?php
// POST /api/orders/update.php   body: { id, due?: "YYYY-MM-DD", lastReminder?: "YYYY-MM-DD" }   (staff/admin)
// Changes the due date, or records that a payment reminder was sent.

require_once __DIR__ . "/../../config/db.php";
require_once __DIR__ . "/../../config/helpers.php";

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    header("Allow: POST");
    respond(405, ["message" => "Method not allowed."]);
}
$user = require_login($pdo, ["staff", "admin"]);
$d = read_json();
$id = (int)($d["id"] ?? 0);

function valid_date($text)
{
    $date = DateTime::createFromFormat("Y-m-d", (string)$text);
    return $date && $date->format("Y-m-d") === $text;
}

try {
    $stmt = $pdo->prepare("SELECT due_date, order_date FROM orders WHERE order_id = ?");
    $stmt->execute([$id]);
    $order = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$order) { respond(404, ["message" => "Order not found."]); }

    $pdo->beginTransaction();
    if (isset($d["due"])) {
        if (!valid_date($d["due"])) { $pdo->rollBack(); respond(400, ["message" => "Please choose a valid date."]); }
        if ($d["due"] < substr($order["order_date"], 0, 10)) {
            $pdo->rollBack();
            respond(400, ["message" => "The due date can't be before the order date."]);
        }
        $pdo->prepare("UPDATE orders SET due_date = ? WHERE order_id = ?")->execute([$d["due"], $id]);
        $pdo->prepare("INSERT INTO order_log (order_id, actor_id, note) VALUES (?,?,?)")
            ->execute([$id, $user["user_id"], "Changed the due date from " . ($order["due_date"] ?: "none") . " to " . $d["due"]]);
    }
    if (isset($d["lastReminder"])) {
        if (!valid_date($d["lastReminder"])) { $pdo->rollBack(); respond(400, ["message" => "Invalid reminder date."]); }
        $pdo->prepare("UPDATE orders SET last_reminder = ? WHERE order_id = ?")->execute([$d["lastReminder"] . " 00:00:00", $id]);
        $pdo->prepare("INSERT INTO order_log (order_id, actor_id, note) VALUES (?,?,?)")
            ->execute([$id, $user["user_id"], "Sent a payment reminder"]);
    }
    $pdo->commit();
    respond(200, ["message" => "Order updated."]);
} catch (PDOException $e) {
    if ($pdo->inTransaction()) { $pdo->rollBack(); }
    error_log($e->getMessage());
    respond(500, ["message" => "Could not update the order."]);
}

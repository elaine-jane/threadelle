<?php
// Chat messages, one conversation per order.
//
// GET  /api/messages/index.php                 -> customer: messages of their own orders. staff/admin: all messages.
// POST /api/messages/index.php { orderId, text }          -> send a message (customer, or the shop for staff/admin)
// POST /api/messages/index.php { action: "read", orderId } -> customer has seen the shop's messages on that order
//
// Each message: { id, orderId, from: "customer" | "shop", text, at, unread, senderName }
// "unread" = a shop message the customer has not opened yet.

require_once __DIR__ . "/../../config/db.php";
require_once __DIR__ . "/../../config/helpers.php";

$user = require_login($pdo, ["customer", "staff", "admin"]);
$isCustomer = $user["role"] === "customer";

// Customers may only touch their own orders
function check_order($pdo, $user, $orderId)
{
    // the order's customer = the owner of its design
    $stmt = $pdo->prepare("SELECT d.customer_id FROM orders o JOIN designs d ON d.design_id = o.design_id WHERE o.order_id = ?");
    $stmt->execute([$orderId]);
    $owner = $stmt->fetchColumn();
    if ($owner === false) { respond(404, ["message" => "Order not found."]); }
    if ($user["role"] === "customer" && (int)$owner !== (int)$user["user_id"]) {
        respond(403, ["message" => "You are not allowed to do this."]);
    }
}

try {
    if ($_SERVER["REQUEST_METHOD"] === "GET") {
        $sql = "SELECT m.message_id, m.order_id, m.sender_role, m.body, m.read_by_customer, m.created_at,
                       u.first_name, u.last_name
                FROM messages m
                JOIN orders o ON o.order_id = m.order_id
                JOIN designs d ON d.design_id = o.design_id
                LEFT JOIN users u ON u.user_id = m.sender_id";
        $params = [];
        if ($isCustomer) {
            $sql .= " WHERE d.customer_id = ?";
            $params[] = $user["user_id"];
        }
        $sql .= " ORDER BY m.message_id";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        $messages = [];
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $messages[] = [
                "id" => (int)$r["message_id"],
                "orderId" => (int)$r["order_id"],
                "from" => $r["sender_role"],
                "text" => $r["body"],
                "at" => str_replace(" ", "T", $r["created_at"]),
                "unread" => $r["sender_role"] === "shop" && !$r["read_by_customer"],
                // who wrote it (empty if that account was removed)
                "senderName" => trim(($r["first_name"] ?? "") . " " . ($r["last_name"] ?? "")),
            ];
        }
        respond(200, ["messages" => $messages]);
    }

    if ($_SERVER["REQUEST_METHOD"] !== "POST") {
        header("Allow: GET, POST");
        respond(405, ["message" => "Method not allowed."]);
    }

    $d = read_json();
    $orderId = (int)($d["orderId"] ?? 0);
    if ($orderId < 1) { respond(400, ["message" => "Invalid order."]); }
    check_order($pdo, $user, $orderId);

    if (($d["action"] ?? "") === "read") {
        if ($isCustomer) {
            $pdo->prepare("UPDATE messages SET read_by_customer = 1 WHERE order_id = ? AND sender_role = 'shop' AND read_by_customer = 0")
                ->execute([$orderId]);
        }
        respond(200, ["message" => "Marked as read."]);
    }

    $text = trim((string)($d["text"] ?? ""));
    if ($text === "") { respond(400, ["message" => "Type a message first."]); }
    if (mb_strlen($text) > 2000) { respond(400, ["message" => "That message is too long (2000 characters at most)."]); }

    $pdo->prepare("INSERT INTO messages (order_id, sender_id, sender_role, body) VALUES (?, ?, ?, ?)")
        ->execute([$orderId, $user["user_id"], $isCustomer ? "customer" : "shop", $text]);
    respond(201, ["message" => "Message sent.", "id" => (int)$pdo->lastInsertId()]);
} catch (PDOException $e) {
    error_log($e->getMessage());
    respond(500, ["message" => "Could not load or send messages."]);
}

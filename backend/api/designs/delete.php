<?php
// POST /api/designs/delete.php   body: { id }
// A customer can delete their own design; staff/admin can delete any. Never while an order uses it.

require_once __DIR__ . "/../../config/db.php";
require_once __DIR__ . "/../../config/helpers.php";

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    header("Allow: POST");
    respond(405, ["message" => "Method not allowed."]);
}
$user = require_login($pdo, ["customer", "staff", "admin"]);
$id = (int)(read_json()["id"] ?? 0);

try {
    $sql = "SELECT file_url FROM designs WHERE design_id = ?";
    $args = [$id];
    if ($user["role"] === "customer") { $sql .= " AND customer_id = ?"; $args[] = $user["user_id"]; }
    $stmt = $pdo->prepare($sql);
    $stmt->execute($args);
    $url = $stmt->fetchColumn();
    if ($url === false) { respond(404, ["message" => "Design not found."]); }

    $used = $pdo->prepare("SELECT COUNT(*) FROM orders WHERE design_id = ?");
    $used->execute([$id]);
    if ((int)$used->fetchColumn() > 0) {
        respond(409, ["message" => "This design is used by an order, so it cannot be deleted."]);
    }
    // a picture placed in a layout made in the design editor
    $inLayout = $pdo->prepare("SELECT COUNT(*) FROM design_layers WHERE source_design_id = ?");
    $inLayout->execute([$id]);
    if ((int)$inLayout->fetchColumn() > 0) {
        respond(409, ["message" => "This picture is used in one of your editor designs. Remove it there first."]);
    }

    // a layout (file_url NULL) has no file; its design_layers rows go with it (ON DELETE CASCADE)
    $pdo->prepare("DELETE FROM designs WHERE design_id = ?")->execute([$id]);
    if ($url) {
        $path = __DIR__ . "/../../uploads/designs/" . basename($url);   // basename: never leaves the folder
        if (is_file($path)) { @unlink($path); }
    }
    respond(200, ["message" => "Design deleted."]);
} catch (PDOException $e) {
    error_log($e->getMessage());
    respond(500, ["message" => "Could not delete the design."]);
}

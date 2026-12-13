<?php
// POST /api/designs/review.php   body: { id, status: "approved" | "rejected" | "pending", note? }   (staff/admin only)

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
$note = trim($d["note"] ?? "");
if ($id < 1 || !in_array($status, ["approved", "rejected", "pending"], true)) {
    respond(400, ["message" => "Invalid design or status."]);
}

try {
    // the staff member or admin who reviewed it (cleared when it goes back to pending)
    $approver = $status === "pending" ? null : $user["user_id"];

    $stmt = $pdo->prepare("UPDATE designs SET approval_status = ?, approved_by = ?, review_note = ? WHERE design_id = ?");
    $stmt->execute([$status, $approver, $status === "rejected" && $note !== "" ? substr($note, 0, 255) : null, $id]);
    $exists = $pdo->prepare("SELECT 1 FROM designs WHERE design_id = ?");
    $exists->execute([$id]);
    if (!$exists->fetchColumn()) { respond(404, ["message" => "Design not found."]); }
    respond(200, ["message" => "Design updated.", "status" => $status]);
} catch (PDOException $e) {
    error_log($e->getMessage());
    respond(500, ["message" => "Could not update the design."]);
}

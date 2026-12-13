<?php
// POST /api/designs/layout.php   (customer only) -> save a layout made in the design editor.
// body: { id?, name, garmentId, color, layers: [{ part, sourceId, x, y, w, h, rotation }, ...] }
//   id        = the layout to change; leave it out (or 0) to make a new one
//   layers    = bottom first for every part; sourceId = one of the customer's own uploaded pictures
//   x, y      = centre of the picture, 0 to 1 of the print area;  w, h = size, 1 = the whole print area
// A layout that an order already uses is never changed (the shop prints what was ordered):
// saving it makes a copy instead. Every save goes back to "pending" for the shop to check.
//
// Tables used: designs, design_layers, orders, products.

require_once __DIR__ . "/../../config/db.php";
require_once __DIR__ . "/../../config/helpers.php";

const PARTS = ["front", "back", "left_sleeve", "right_sleeve"];
const MAX_LAYERS = 40;

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    header("Allow: POST");
    respond(405, ["message" => "Method not allowed."]);
}
$user = require_login($pdo, ["customer"]);
$d = read_json();

$id = (int)($d["id"] ?? 0);
$name = trim($d["name"] ?? "");
$garmentId = (int)($d["garmentId"] ?? 0);
$color = trim($d["color"] ?? "");
$layers = $d["layers"] ?? null;

if ($name === "" || mb_strlen($name) > 100) {
    respond(400, ["message" => "Please give the design a name (up to 100 letters)."]);
}
if (!is_array($layers) || count($layers) === 0) {
    respond(400, ["message" => "Add at least one picture before saving."]);
}
if (count($layers) > MAX_LAYERS) {
    respond(400, ["message" => "A design can have up to " . MAX_LAYERS . " pictures."]);
}

// Check every layer: the numbers, and that the picture is one of the customer's own
$clean = [];
$stack = array_fill_keys(PARTS, 0);
$own = $pdo->prepare("SELECT file_url, approval_status FROM designs WHERE design_id = ? AND customer_id = ? AND file_url IS NOT NULL");
foreach ($layers as $l) {
    $num = fn($k) => is_numeric($l[$k] ?? null) ? (float)$l[$k] : null;
    $part = $l["part"] ?? "";
    [$x, $y, $w, $h, $rot] = [$num("x"), $num("y"), $num("w"), $num("h"), $num("rotation") ?? 0.0];
    if (!in_array($part, PARTS, true) || $x === null || $y === null || $w === null || $h === null ||
        $x < 0 || $x > 1 || $y < 0 || $y > 1 || $w <= 0 || $w > 3 || $h <= 0 || $h > 3 || $rot < -180 || $rot > 180) {
        respond(400, ["message" => "One of the pictures has a position that is not valid. Please move it and try again."]);
    }
    $sourceId = (int)($l["sourceId"] ?? 0);
    $own->execute([$sourceId, $user["user_id"]]);
    $src = $own->fetch(PDO::FETCH_ASSOC);
    if (!$src) {
        respond(400, ["message" => "One of the pictures was not found in your designs."]);
    }
    if ($src["approval_status"] === "rejected") {
        respond(400, ["message" => "One of the pictures was not accepted by the shop. Please remove it."]);
    }
    if (strtolower(pathinfo($src["file_url"], PATHINFO_EXTENSION)) === "pdf") {
        respond(400, ["message" => "PDF files can’t be placed in the editor. Please use a PNG, JPG or SVG."]);
    }
    $clean[] = [$sourceId, $part, $stack[$part]++, round($x, 4), round($y, 4), round($w, 4), round($h, 4), (int)round($rot)];
}

// The garment and colour are only remembered for showing the layout again
$g = $pdo->prepare("SELECT 1 FROM products WHERE product_id = ?");
$g->execute([$garmentId]);
$garmentId = $g->fetchColumn() ? $garmentId : null;
$color = $color !== "" ? mb_substr($color, 0, 30) : null;

try {
    $copied = false;
    if ($id > 0) {
        $chk = $pdo->prepare("SELECT 1 FROM designs WHERE design_id = ? AND customer_id = ? AND file_url IS NULL");
        $chk->execute([$id, $user["user_id"]]);
        if (!$chk->fetchColumn()) { respond(404, ["message" => "That design was not found."]); }

        $used = $pdo->prepare("SELECT COUNT(*) FROM orders WHERE design_id = ?");
        $used->execute([$id]);
        if ((int)$used->fetchColumn() > 0) { $id = 0; $copied = true; }   // keep the ordered one as it is
    }

    $pdo->beginTransaction();
    if ($id > 0) {
        $pdo->prepare("UPDATE designs SET design_name = ?, preview_product_id = ?, preview_color = ?,
                              approval_status = 'pending', approved_by = NULL, review_note = NULL
                       WHERE design_id = ?")
            ->execute([$name, $garmentId, $color, $id]);
        $pdo->prepare("DELETE FROM design_layers WHERE design_id = ?")->execute([$id]);
    } else {
        $pdo->prepare("INSERT INTO designs (customer_id, design_name, file_url, preview_product_id, preview_color)
                       VALUES (?, ?, NULL, ?, ?)")
            ->execute([$user["user_id"], $name, $garmentId, $color]);
        $id = (int)$pdo->lastInsertId();
    }

    $add = $pdo->prepare("INSERT INTO design_layers (design_id, source_design_id, garment_part, stack_order,
                                                     center_x, center_y, width, height, rotation)
                          VALUES (?,?,?,?,?,?,?,?,?)");
    foreach ($clean as $row) {
        $add->execute([$id, ...$row]);
    }
    $pdo->commit();

    respond($copied ? 201 : 200, [
        "message" => $copied ? "This design is used by an order, so your changes were saved as a new design." : "Design saved.",
        "id" => $id,
        "copied" => $copied,
    ]);
} catch (PDOException $e) {
    if ($pdo->inTransaction()) { $pdo->rollBack(); }
    error_log($e->getMessage());
    respond(500, ["message" => "Could not save the design."]);
}

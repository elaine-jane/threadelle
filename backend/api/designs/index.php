<?php
// GET  /api/designs/index.php  -> customer: own designs. staff/admin: all designs.
// POST /api/designs/index.php  -> customer uploads a design (multipart form: name, file).
//
// Table used: designs (design_id, customer_id, design_name, file_url, approval_status, approved_by, uploaded_at)
// The picture itself is saved in threadelle_backend/uploads/designs/ and file_url holds its path.
// A "layout" (made in the design editor, saved by layout.php) is a design with no file (file_url NULL;
// there is no kind column, 3NF): its pictures are
// the rows of design_layers, sent here as "layers".

require_once __DIR__ . "/../../config/db.php";
require_once __DIR__ . "/../../config/helpers.php";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = [
    "png" => ["image/png"],
    "jpg" => ["image/jpeg"],
    "jpeg" => ["image/jpeg"],
    "svg" => ["image/svg+xml", "text/plain", "text/xml", "application/xml"],
    "pdf" => ["application/pdf"],
];

function design_to_json($r, $layers = [])
{
    $layout = $r["file_url"] === null;   // no file = a layout from the design editor
    $url = $r["file_url"] ?? "";
    $ext = strtolower(pathinfo($url, PATHINFO_EXTENSION));
    $count = count($layers);
    return [
        "id" => (int)$r["design_id"],
        "customerId" => (int)$r["customer_id"],
        "customerName" => trim(($r["first_name"] ?? "") . " " . ($r["last_name"] ?? "")),
        "name" => $r["design_name"],
        "kind" => $layout ? "layout" : "file",
        "file" => $layout ? "Layout · " . $count . ($count === 1 ? " picture" : " pictures")
            : (!empty($r["original_name"]) ? $r["original_name"] : basename($url)),
        "url" => $url,
        "preview" => !$layout && in_array($ext, ["png", "jpg", "jpeg", "svg"], true) ? $url : "",
        "garmentId" => $r["preview_product_id"] !== null ? (int)$r["preview_product_id"] : null,
        "color" => $r["preview_color"],
        "layers" => $layers,
        "note" => $r["review_note"] ?? "",
        "status" => $r["approval_status"],
        "uploadedAt" => $r["uploaded_at"],
    ];
}

// The pictures of the given layouts, bottom first: [design_id => [layer, ...]]
function load_layers($pdo, $designIds)
{
    if (!$designIds) { return []; }
    $in = implode(",", array_map("intval", $designIds)); // integers only, safe to inline
    $rows = $pdo->query(
        "SELECT l.*, s.file_url, s.original_name, s.design_name AS source_name
         FROM design_layers l JOIN designs s ON s.design_id = l.source_design_id
         WHERE l.design_id IN ($in) ORDER BY l.design_id, l.garment_part, l.stack_order"
    )->fetchAll(PDO::FETCH_ASSOC);
    $out = [];
    foreach ($rows as $l) {
        $out[$l["design_id"]][] = [
            "id" => (int)$l["layer_id"],
            "part" => $l["garment_part"],
            "sourceId" => (int)$l["source_design_id"],
            "url" => $l["file_url"],
            "file" => $l["original_name"] ?: $l["source_name"],
            "x" => (float)$l["center_x"],
            "y" => (float)$l["center_y"],
            "w" => (float)$l["width"],
            "h" => (float)$l["height"],
            "rotation" => (int)$l["rotation"],
        ];
    }
    return $out;
}

$user = require_login($pdo, ["customer", "staff", "admin"]);

try {
    if ($_SERVER["REQUEST_METHOD"] === "GET") {
        $sql = "SELECT d.*, u.first_name, u.last_name FROM designs d JOIN users u ON u.user_id = d.customer_id";
        $params = [];
        if ($user["role"] === "customer") {
            $sql .= " WHERE d.customer_id = :me";
            $params["me"] = $user["user_id"];
        }
        $stmt = $pdo->prepare($sql . " ORDER BY d.design_id DESC");
        $stmt->execute($params);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
        $layoutIds = array_map(fn($r) => $r["design_id"], array_filter($rows, fn($r) => $r["file_url"] === null));
        $layers = load_layers($pdo, $layoutIds);
        respond(200, ["designs" => array_map(fn($r) => design_to_json($r, $layers[$r["design_id"]] ?? []), $rows)]);
    }

    if ($_SERVER["REQUEST_METHOD"] !== "POST") {
        header("Allow: GET, POST");
        respond(405, ["message" => "Method not allowed."]);
    }
    if ($user["role"] !== "customer") {
        respond(403, ["message" => "Only customers can upload designs."]);
    }

    $name = trim($_POST["name"] ?? "");
    $file = $_FILES["file"] ?? null;
    if ($name === "" || strlen($name) > 100) {
        respond(400, ["message" => "Please give the design a name (up to 100 letters)."]);
    }
    if (!$file || $file["error"] === UPLOAD_ERR_NO_FILE) {
        respond(400, ["message" => "Please choose a file."]);
    }
    if ($file["error"] !== UPLOAD_ERR_OK || $file["size"] > MAX_BYTES) {
        respond(400, ["message" => "The file is too big. The limit is 10 MB."]);
    }

    $ext = strtolower(pathinfo($file["name"], PATHINFO_EXTENSION));
    if (!isset(ALLOWED[$ext])) {
        respond(400, ["message" => "Please upload a PNG, JPG, SVG or PDF file."]);
    }
    // check the real content, not just the name
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file["tmp_name"]);
    if (!in_array($mime, ALLOWED[$ext], true)) {
        respond(400, ["message" => "That file does not look like a real " . strtoupper($ext) . " file."]);
    }

    $folder = __DIR__ . "/../../uploads/designs/";
    if (!is_dir($folder)) { mkdir($folder, 0755, true); }
    $saved = bin2hex(random_bytes(12)) . "." . $ext;   // random name: no clashes, no guessing
    if (!save_uploaded_file($file["tmp_name"], $folder . $saved)) {
        respond(500, ["message" => "Could not save the file."]);
    }

    $url = "uploads/designs/" . $saved;   // relative to the threadelle_backend folder
    $pdo->prepare("INSERT INTO designs (customer_id, design_name, file_url, original_name) VALUES (?,?,?,?)")
        ->execute([$user["user_id"], $name, $url, substr(basename($file["name"]), 0, 150)]);

    respond(201, ["message" => "Design uploaded.", "design" => [
        "id" => (int)$pdo->lastInsertId(), "name" => $name, "kind" => "file", "file" => $file["name"], "url" => $url,
        "preview" => $ext === "pdf" ? "" : $url, "status" => "pending",
    ]]);
} catch (PDOException $e) {
    error_log($e->getMessage());
    respond(500, ["message" => "Could not load or save designs."]);
}

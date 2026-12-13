<?php
// The signed-in person's own account (customers, staff and admins).
//
// GET  /api/account/profile.php                                      -> { user: {...} }
// POST /api/account/profile.php { action: "update", first_name, last_name, email, phone,
//                                   customer_type?, company_name? }    (the last two: customers only)
// POST /api/account/profile.php { action: "password", current, next }

require_once __DIR__ . "/../../config/db.php";
require_once __DIR__ . "/../../config/helpers.php";

$me = require_login($pdo, ["customer", "staff", "admin"]);
$id = (int)$me["user_id"];

// The account as the React app keeps it (same fields as the login answer)
function load_me($pdo, $id)
{
    $stmt = $pdo->prepare("SELECT u.user_id, u.email, u.first_name, u.last_name, u.phone, u.role, u.created_at, c.customer_type, c.company_name
                           FROM users u LEFT JOIN customers c ON c.user_id = u.user_id WHERE u.user_id = ?");
    $stmt->execute([$id]);
    $u = $stmt->fetch(PDO::FETCH_ASSOC);
    $u["name"] = trim($u["first_name"] . " " . $u["last_name"]);
    $u["joined"] = substr($u["created_at"], 0, 10);
    unset($u["created_at"]);
    return $u;
}

try {
    if ($_SERVER["REQUEST_METHOD"] === "GET") {
        respond(200, ["user" => load_me($pdo, $id)]);
    }
    if ($_SERVER["REQUEST_METHOD"] !== "POST") {
        header("Allow: GET, POST");
        respond(405, ["message" => "Method not allowed."]);
    }

    $d = read_json();
    $action = $d["action"] ?? "";

    if ($action === "update") {
        $first = trim((string)($d["first_name"] ?? ""));
        $last = trim((string)($d["last_name"] ?? ""));
        $email = trim((string)($d["email"] ?? ""));
        $phone = trim((string)($d["phone"] ?? ""));
        if ($first === "") { respond(400, ["message" => "Enter your first name."]); }
        if ($last === "") { respond(400, ["message" => "Enter your last name."]); }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) { respond(400, ["message" => "Enter a valid email."]); }
        if ($me["role"] === "customer" && strlen(preg_replace('/\D/', '', $phone)) < 10) {
            respond(400, ["message" => "Enter a phone number with at least 10 digits."]);
        }
        // no type chosen: leave what is stored as it is
        $details = $me["role"] === "customer" ? customer_details($d) : [null, null];
        $taken = $pdo->prepare("SELECT 1 FROM users WHERE email = ? AND user_id <> ?");
        $taken->execute([$email, $id]);
        if ($taken->fetchColumn()) { respond(409, ["message" => "Another account already uses that email."]); }

        $pdo->beginTransaction();
        $pdo->prepare("UPDATE users SET first_name = ?, last_name = ?, email = ?, phone = ? WHERE user_id = ?")
            ->execute([mb_substr($first, 0, 50), mb_substr($last, 0, 50), $email, $phone === "" ? null : substr($phone, 0, 20), $id]);
        if ($details[0] !== null) { save_customer_details($pdo, $id, $details); }
        $pdo->commit();
        respond(200, ["message" => "Profile saved.", "user" => load_me($pdo, $id)]);
    }

    if ($action === "password") {
        $current = (string)($d["current"] ?? "");
        $next = (string)($d["next"] ?? "");
        $stmt = $pdo->prepare("SELECT password_hash FROM users WHERE user_id = ?");
        $stmt->execute([$id]);
        if (!password_verify($current, $stmt->fetchColumn())) {
            respond(400, ["message" => "Your current password is not correct."]);
        }
        if (strlen($next) < 8) { respond(400, ["message" => "The new password needs at least 8 characters."]); }
        if ($next === $current) { respond(400, ["message" => "Choose a password that is different from your current one."]); }

        $pdo->prepare("UPDATE users SET password_hash = ? WHERE user_id = ?")->execute([password_hash($next, PASSWORD_DEFAULT), $id]);

        // sign out every OTHER device; this browser stays signed in
        $header = $_SERVER["HTTP_AUTHORIZATION"] ?? $_SERVER["REDIRECT_HTTP_AUTHORIZATION"] ?? "";
        if (preg_match('/^Bearer\s+(\S+)$/i', $header, $m)) {
            $pdo->prepare("DELETE FROM auth_tokens WHERE user_id = ? AND token_hash <> ?")->execute([$id, hash("sha256", $m[1])]);
        }
        respond(200, ["message" => "Password changed."]);
    }

    respond(400, ["message" => "Unknown action."]);
} catch (PDOException $e) {
    if ($pdo->inTransaction()) { $pdo->rollBack(); }
    error_log($e->getMessage());
    respond(500, ["message" => "Could not save your account."]);
}

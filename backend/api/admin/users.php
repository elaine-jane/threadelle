<?php
// Accounts list for the admin dashboard (Customers page and Team page). Admin only.
//
// GET  /api/admin/users.php  -> { customers: [...], team: [...] }
// POST /api/admin/users.php  body: { action, ... }
//   action "set_active" { id, active }
//   action "set_role"   { id, role, confirm_email? }   role: "customer" | "staff" | "admin"  (moves an account
//                       between the Customers and Team lists; the person signs in again; saved in role_changes)
//                       confirm_email = the person's email, typed by the admin: needed for "staff" and "admin"
// GET also answers roleChanges: the newest 100 role changes
//   action "delete"     { id }                                   removes a staff or admin account
//   action "reset_password" { id, password }                     sets a temporary password (forgot password)
//
// Admins don't create or edit accounts here: everyone signs up on the Create account page
// (as a customer) and changes their own details in My account. An admin then uses "set_role".

require_once __DIR__ . "/../../config/db.php";
require_once __DIR__ . "/../../config/helpers.php";

$me = require_login($pdo, ["admin"]);

// One account as the React pages expect it
function user_row($r)
{
    return [
        "id" => (int)$r["user_id"],
        "name" => trim($r["first_name"] . " " . $r["last_name"]),
        "firstName" => $r["first_name"],
        "lastName" => $r["last_name"],
        "email" => $r["email"],
        "phone" => $r["phone"] ?? "",
        "role" => $r["role"],
        "customerType" => $r["customer_type"] ?? "",
        "companyName" => $r["company_name"] ?? "",
        "active" => (bool)$r["is_active"],
        "joined" => substr($r["created_at"], 0, 10),
        "lastLogin" => $r["last_login"] ? str_replace(" ", "T", $r["last_login"]) : null,
    ];
}

function find_user($pdo, $id)
{
    $stmt = $pdo->prepare("SELECT * FROM users WHERE user_id = ?");
    $stmt->execute([$id]);
    $user = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$user) { respond(404, ["message" => "Account not found."]); }
    return $user;
}

// How many active admins there are, not counting one account
function other_active_admins($pdo, $exceptId)
{
    $stmt = $pdo->prepare("SELECT COUNT(*) FROM users WHERE role = 'admin' AND is_active = 1 AND user_id <> ?");
    $stmt->execute([$exceptId]);
    return (int)$stmt->fetchColumn();
}

try {
    if ($_SERVER["REQUEST_METHOD"] === "GET") {
        $rows = $pdo->query(
            "SELECT u.user_id, u.first_name, u.last_name, u.email, u.phone, u.role, u.is_active, u.created_at,
                    c.customer_type, c.company_name,
                    (SELECT MAX(t.created_at) FROM auth_tokens t WHERE t.user_id = u.user_id) AS last_login
             FROM users u LEFT JOIN customers c ON c.user_id = u.user_id ORDER BY u.first_name, u.last_name"
        )->fetchAll(PDO::FETCH_ASSOC);

        $customers = [];
        $team = [];
        foreach ($rows as $r) {
            if ($r["role"] === "customer") { $customers[] = user_row($r); }
            else { $team[] = user_row($r); }
        }
        // the newest role changes (Team page -> Role history)
        $changes = $pdo->query(
            "SELECT rc.change_id, rc.user_id, rc.old_role, rc.new_role, rc.changed_at,
                    u.first_name, u.last_name, u.email, a.first_name AS by_first, a.last_name AS by_last
             FROM role_changes rc
             JOIN users u ON u.user_id = rc.user_id
             LEFT JOIN users a ON a.user_id = rc.changed_by
             ORDER BY rc.change_id DESC LIMIT 100"
        )->fetchAll(PDO::FETCH_ASSOC);
        $roleChanges = array_map(fn($c) => [
            "id" => (int)$c["change_id"],
            "userId" => (int)$c["user_id"],
            "name" => trim($c["first_name"] . " " . $c["last_name"]),
            "email" => $c["email"],
            "from" => $c["old_role"],
            "to" => $c["new_role"],
            "by" => $c["by_first"] !== null ? trim($c["by_first"] . " " . $c["by_last"]) : "A removed account",
            "at" => str_replace(" ", "T", $c["changed_at"]),
        ], $changes);

        respond(200, ["customers" => $customers, "team" => $team, "roleChanges" => $roleChanges]);
    }

    if ($_SERVER["REQUEST_METHOD"] !== "POST") {
        header("Allow: GET, POST");
        respond(405, ["message" => "Method not allowed."]);
    }

    $d = read_json();
    $action = $d["action"] ?? "";
    $id = (int)($d["id"] ?? 0);

    if ($action === "set_active") {
        $user = find_user($pdo, $id);
        $active = !empty($d["active"]);
        if (!$active) {
            if ($id === (int)$me["user_id"]) { respond(409, ["message" => "You can’t deactivate your own account."]); }
            if ($user["role"] === "admin" && other_active_admins($pdo, $id) === 0) { respond(409, ["message" => "At least one active admin is required."]); }
        }
        $pdo->prepare("UPDATE users SET is_active = ? WHERE user_id = ?")->execute([$active ? 1 : 0, $id]);
        // sign them out everywhere right away
        if (!$active) { $pdo->prepare("DELETE FROM auth_tokens WHERE user_id = ?")->execute([$id]); }
        respond(200, ["message" => $active ? "Account reactivated." : "Account deactivated."]);
    }

    // Make an account a customer, staff member or admin
    if ($action === "set_role") {
        $user = find_user($pdo, $id);
        $role = $d["role"] ?? "";
        if (!in_array($role, ["customer", "staff", "admin"], true)) { respond(400, ["message" => "Invalid role."]); }
        if ($role === $user["role"]) { respond(200, ["message" => "Nothing changed."]); }
        if ($id === (int)$me["user_id"]) { respond(409, ["message" => "You can’t change your own role. Ask another admin."]); }
        if ($user["role"] === "admin" && $user["is_active"] && other_active_admins($pdo, $id) === 0) {
            respond(409, ["message" => "At least one active admin is required."]);
        }
        // A customer with orders still in progress keeps being a customer until those are done,
        // so the orders, payments and messages stay reachable from their account.
        if ($user["role"] === "customer") {
            $open = $pdo->prepare("SELECT COUNT(*) FROM orders o JOIN designs d ON d.design_id = o.design_id
                                   WHERE d.customer_id = ? AND o.order_status IN ('placed', 'in production', 'shipped')");
            $open->execute([$id]);
            $n = (int)$open->fetchColumn();
            if ($n > 0) {
                respond(409, ["message" => "This customer has " . $n . " order" . ($n === 1 ? "" : "s") . " in progress. Finish or cancel them first."]);
            }
        }
        // Giving staff or admin access: the admin types the person's email, so the right account is changed
        if ($role !== "customer") {
            $typed = trim((string)($d["confirm_email"] ?? ""));
            if (strcasecmp($typed, $user["email"]) !== 0) {
                respond(400, ["message" => "The email you typed doesn’t match this account. Check it and try again."]);
            }
        }

        $pdo->beginTransaction();
        $pdo->prepare("UPDATE users SET role = ? WHERE user_id = ?")->execute([$role, $id]);
        // the history: who changed whose role, from what to what (changed_at is filled in by the database)
        $pdo->prepare("INSERT INTO role_changes (user_id, old_role, new_role, changed_by) VALUES (?, ?, ?, ?)")
            ->execute([$id, $user["role"], $role, (int)$me["user_id"]]);
        // signed out everywhere, so they sign in again and land in the right portal
        $pdo->prepare("DELETE FROM auth_tokens WHERE user_id = ?")->execute([$id]);
        $pdo->commit();
        respond(200, ["message" => "Role changed."]);
    }

    // Someone forgot their password: the admin sets a temporary one and tells them
    if ($action === "reset_password") {
        find_user($pdo, $id);
        $password = (string)($d["password"] ?? "");
        if (strlen($password) < 8) { respond(400, ["message" => "The temporary password needs at least 8 characters."]); }
        $pdo->prepare("UPDATE users SET password_hash = ? WHERE user_id = ?")->execute([password_hash($password, PASSWORD_DEFAULT), $id]);
        // the old password stops working everywhere
        if ($id !== (int)$me["user_id"]) { $pdo->prepare("DELETE FROM auth_tokens WHERE user_id = ?")->execute([$id]); }
        respond(200, ["message" => "Password reset."]);
    }

    if ($action === "delete") {
        $user = find_user($pdo, $id);
        if ($user["role"] === "customer") { respond(409, ["message" => "Customer accounts can only be deactivated."]); }
        if ($id === (int)$me["user_id"]) { respond(409, ["message" => "You can’t remove your own account."]); }
        if ($user["role"] === "admin" && $user["is_active"] && other_active_admins($pdo, $id) === 0) { respond(409, ["message" => "At least one active admin is required."]); }

        // their sign-ins go with them; designs they reviewed, order history and
        // messages they sent stay, with the person shown as removed (SET NULL)
        try {
            $pdo->prepare("DELETE FROM users WHERE user_id = ?")->execute([$id]);
        } catch (PDOException $e) {
            if ($e->getCode() === "23000") {
                respond(409, ["message" => "This account still has records that depend on it, so it can’t be removed. Deactivate it instead."]);
            }
            throw $e;
        }
        respond(200, ["message" => "Account removed."]);
    }

    respond(400, ["message" => "Unknown action."]);
} catch (PDOException $e) {
    if ($pdo->inTransaction()) { $pdo->rollBack(); }
    error_log($e->getMessage());
    respond(500, ["message" => "Could not save the account."]);
}

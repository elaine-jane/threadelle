<?php
// Small helpers shared by the API files.

header("Content-Type: application/json; charset=utf-8");

function respond($status, $data)
{
    http_response_code($status);
    echo json_encode($data);
    exit;
}

function read_json()
{
    $data = json_decode(file_get_contents("php://input"), true);
    return is_array($data) ? $data : [];
}

// Reads "Authorization: Bearer <token>", checks it against auth_tokens and
// returns the logged-in user. Stops with 401/403 if something is wrong.
function require_login($pdo, $allowedRoles)
{
    $header = $_SERVER["HTTP_AUTHORIZATION"] ?? $_SERVER["REDIRECT_HTTP_AUTHORIZATION"] ?? "";
    if ($header === "" && function_exists("getallheaders")) {
        foreach (getallheaders() as $name => $value) {
            if (strtolower($name) === "authorization") { $header = $value; }
        }
    }
    if (!preg_match('/^Bearer\s+(\S+)$/i', $header, $m)) {
        respond(401, ["message" => "Please log in again."]);
    }

    $stmt = $pdo->prepare(
        "SELECT u.user_id, u.email, u.first_name, u.last_name, u.role, u.is_active
         FROM auth_tokens t JOIN users u ON u.user_id = t.user_id
         WHERE t.token_hash = :hash AND t.expires_at > :now LIMIT 1"
    );
    $stmt->execute(["hash" => hash("sha256", $m[1]), "now" => date("Y-m-d H:i:s")]);
    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$user || !$user["is_active"]) {
        respond(401, ["message" => "Please log in again."]);
    }
    if (!in_array($user["role"], $allowedRoles, true)) {
        respond(403, ["message" => "You are not allowed to do this."]);
    }
    return $user;
}

// Customer type and company name from the request. Returns [type, name], or
// [null, null] when no type was chosen. Stops with 400 if something is wrong.
function customer_details($d)
{
    $type = trim((string)($d["customer_type"] ?? ""));
    $name = trim((string)($d["company_name"] ?? ""));
    if ($type === "") { return [null, null]; }
    if (!in_array($type, ["individual", "company", "school", "organization"], true)) {
        respond(400, ["message" => "Please choose a valid account type."]);
    }
    if ($type === "individual") { return [$type, null]; }
    if ($name === "" || mb_strlen($name) > 100) {
        respond(400, ["message" => "Please enter the name of the " . $type . " (up to 100 letters)."]);
    }
    return [$type, $name];
}

function save_customer_details($pdo, $id, $details)
{
    $pdo->prepare("INSERT INTO customers (user_id, customer_type, company_name) VALUES (?,?,?)
                   ON DUPLICATE KEY UPDATE customer_type = VALUES(customer_type), company_name = VALUES(company_name)")
        ->execute([$id, $details[0], $details[1]]);
}

// Cash on delivery / cash at pickup. The payments table has no "is cash" column (3NF): it follows
// from the payment's method name, which the server itself gives cash payments (api/orders/index.php).
// Online payments can never use these names: their method must start with GCash, a card or "Bank transfer".
const COD_METHODS = ["Cash at pickup", "Cash on delivery"];

function is_cod_method($method)
{
    return in_array($method, COD_METHODS, true);
}

// Which status a customer's own payment gets. Decided HERE from the method, never
// taken from the browser. Same rule as utils/payment.js in the app:
//   GCash, card or bank transfer -> "verifying" (staff checks the money arrived, then confirms).
// A customer can never make a payment "paid": there is no payment gateway to ask.
// A bank transfer needs its reference number. Returns null when the method is not one the app offers.
function customer_payment_status($method, $ref)
{
    if (preg_match('/^(GCash|Visa|Mastercard|American Express|Card) /', $method)) { return "verifying"; }
    if (preg_match('/^Bank transfer /', $method) && $ref !== "") { return "verifying"; }
    return null;
}

// Moves an uploaded file into place (kept in one function so it is easy to find)
function save_uploaded_file($tmp, $destination)
{
    return move_uploaded_file($tmp, $destination);
}

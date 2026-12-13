
<?php

// Allow requests from your frontend
header("Access-Control-Allow-Origin: http://127.0.0.1:5500");

// Allow POST and OPTIONS requests
header("Access-Control-Allow-Methods: POST, OPTIONS");

// Allow JSON content type
header("Access-Control-Allow-Headers: Content-Type");

// Handle browser preflight request
if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(200);
    exit;
}

header("Content-Type: application/json");

require_once __DIR__ . "/../config/db.php";

// Accept POST requests only
if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);
    echo json_encode([
        "message" => "Method not allowed"
    ]);
    exit;
}

// Receive data from JavaScript
$data = json_decode(file_get_contents("php://input"), true);

$email = trim($data["email"] ?? "");
$password = $data["password"] ?? "";

// Validate input
if ($email === "" || $password === "") {
    http_response_code(400);
    echo json_encode([
        "message" => "Email and password are required"
    ]);
    exit;
}

// Find user account
$sql = "SELECT user_id, email, password_hash,
               first_name, last_name, phone, role, is_active
        FROM users
        WHERE email = :email
        LIMIT 1";

$stmt = $pdo->prepare($sql);
$stmt->execute([
    "email" => $email
]);

$user = $stmt->fetch(PDO::FETCH_ASSOC);

// Verify password
if (
    !$user ||
    !password_verify($password, $user["password_hash"])
) {
    http_response_code(401);
    echo json_encode([
        "message" => "Invalid email or password"
    ]);
    exit;
}

// Check account status
if (!$user["is_active"]) {
    http_response_code(403);
    echo json_encode([
        "message" => "Account is inactive"
    ]);
    exit;
}

// Generate login token
$token = bin2hex(random_bytes(32));

$tokenHash = hash("sha256", $token);

// Set token expiration (8 hours)
$expiresAt = date(
    "Y-m-d H:i:s",
    time() + 28800
);

// Save token in database
$sql = "INSERT INTO auth_tokens
        (user_id, token_hash, expires_at)
        VALUES (:user_id, :token_hash, :expires_at)";

$stmt = $pdo->prepare($sql);

$stmt->execute([
    "user_id" => $user["user_id"],
    "token_hash" => $tokenHash,
    "expires_at" => $expiresAt
]);

// Remove password hash from response
unset($user["password_hash"]);

// Send successful response
http_response_code(200);

echo json_encode([
    "message" => "Login successful",
    "token" => $token,
    "user" => $user
]);

?>

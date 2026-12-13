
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

// Only accept POST requests
if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);
    echo json_encode([
        "success" => false,
        "message" => "Method not allowed."
    ]);
    exit;
}

// Read JSON data from JavaScript
$data = json_decode(file_get_contents("php://input"), true);

// Get form values
// First and last name come as two fields. (Older clients sent one "full_name"; it is split as a fallback.)
$firstName = trim($data["first_name"] ?? "");
$lastName = trim($data["last_name"] ?? "");
if ($firstName === "" && $lastName === "" && !empty($data["full_name"])) {
    $nameParts = preg_split('/\s+/', trim($data["full_name"]), 2);
    $firstName = $nameParts[0];
    $lastName = $nameParts[1] ?? "";
}
$firstName = mb_substr($firstName, 0, 50);
$lastName = mb_substr($lastName, 0, 50);
$email = trim($data["email"] ?? "");
$phone = trim($data["phone"] ?? "");
$password = $data["password"] ?? "";

// What kind of customer: an individual, or a company / school / organization (these also give its name)
$customerType = $data["customer_type"] ?? "";
$companyName = trim((string)($data["company_name"] ?? ""));

// Validate required fields
if (!$firstName || !$lastName || !$email || !$phone || !$password) {
    http_response_code(400);
    echo json_encode([
        "success" => false,
        "message" => "Please complete all required fields."
    ]);
    exit;
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode([
        "success" => false,
        "message" => "Invalid email address."
    ]);
    exit;
}

if (strlen($password) < 8) {
    http_response_code(400);
    echo json_encode([
        "success" => false,
        "message" => "Password must contain at least 8 characters."
    ]);
    exit;
}

if (!in_array($customerType, ["individual", "company", "school", "organization"], true)) {
    http_response_code(400);
    echo json_encode([
        "success" => false,
        "message" => "Please choose the type of account."
    ]);
    exit;
}

if ($customerType === "individual") {
    $companyName = null;
} elseif ($companyName === "" || mb_strlen($companyName) > 100) {
    http_response_code(400);
    echo json_encode([
        "success" => false,
        "message" => "Please enter the name of your " . $customerType . " (up to 100 letters)."
    ]);
    exit;
}

// Hash password
$passwordHash = password_hash($password, PASSWORD_DEFAULT);

try {
    // Start database transaction
    $pdo->beginTransaction();

    // Check if email already exists
    $check = $pdo->prepare(
        "SELECT user_id FROM users WHERE email = ?"
    );
    $check->execute([$email]);

    if ($check->fetch()) {
        $pdo->rollBack();

        http_response_code(409);
        echo json_encode([
            "success" => false,
            "message" => "This email is already registered."
        ]);
        exit;
    }

    // Insert into users table
    $stmt = $pdo->prepare("
        INSERT INTO users
        (email, password_hash, first_name, last_name, phone, role)
        VALUES (?, ?, ?, ?, ?, 'customer')
    ");

    $stmt->execute([
        $email,
        $passwordHash,
        $firstName,
        $lastName,
        $phone
    ]);

    // Insert the customer details
    $pdo->prepare("INSERT INTO customers (user_id, customer_type, company_name) VALUES (?, ?, ?)")
        ->execute([(int)$pdo->lastInsertId(), $customerType, $companyName]);

    $pdo->commit();

    http_response_code(201);
    echo json_encode([
        "success" => true,
        "message" => "Customer account created successfully."
    ]);

} catch (PDOException $e) {

    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    http_response_code(500);
    echo json_encode([
        "success" => false,
        "message" => "Registration failed. Please try again."
    ]);
}

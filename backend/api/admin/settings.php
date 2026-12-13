<?php

// GET  /api/admin/settings.php  -> prices and costs  (anyone signed in: the New order page needs the prices)
// POST /api/admin/settings.php  { prices, costs }   (admins only)
//
// Every request needs a login. (It used to trust any request coming from this computer, but
// when others use the site through the network, their requests reach PHP from this computer too.)

require_once __DIR__ . "/../../config/db.php";
require_once __DIR__ . "/../../config/helpers.php";

$user = require_login($pdo, ["customer", "staff", "admin"]);

function requireAmount($source, $key, $minimum)
{
    if (!is_array($source) || !array_key_exists((string)$key, $source) || !is_numeric($source[(string)$key])) {
        throw new InvalidArgumentException("Invalid settings value.");
    }

    $value = (float)$source[(string)$key];
    if (!is_finite($value) || $value < $minimum) {
        throw new InvalidArgumentException("Settings values are outside the allowed range.");
    }

    return $value;
}

function catalogExists($pdo)
{
    $products = (int)$pdo->query("SELECT COUNT(*) FROM products WHERE product_id BETWEEN 1 AND 4")->fetchColumn();
    $methods = (int)$pdo->query("SELECT COUNT(*) FROM print_methods WHERE method_id BETWEEN 1 AND 3")->fetchColumn();
    $variants = (int)$pdo->query("SELECT COUNT(*) FROM product_variants WHERE product_id BETWEEN 1 AND 4")->fetchColumn();
    return $products === 4 && $methods === 3 && $variants > 0;
}

try {
    if ($_SERVER["REQUEST_METHOD"] === "GET") {
        if (!catalogExists($pdo)) {
            respond(503, ["message" => "Run the starting data in threadelle_backend/schema.sql before loading settings."]);
        }

        $prices = ["garments" => [], "methods" => [], "courier" => null];
        $costs = ["garments" => [], "methods" => [], "courier" => null];

        foreach ($pdo->query("SELECT product_id, base_price, unit_cost FROM products WHERE product_id BETWEEN 1 AND 4") as $row) {
            $prices["garments"][(string)$row["product_id"]] = (float)$row["base_price"];
            $costs["garments"][(string)$row["product_id"]] = (float)$row["unit_cost"];
        }

        foreach ($pdo->query("SELECT method_id, setup_fee, price_per_print, unit_cost FROM print_methods WHERE method_id BETWEEN 1 AND 3") as $row) {
            $id = (string)$row["method_id"];
            $prices["methods"][$id] = [
                "perPiece" => (float)$row["price_per_print"],
                "setupFee" => (float)$row["setup_fee"]
            ];
            $costs["methods"][$id] = (float)$row["unit_cost"];
        }

        // courier fee and cost (pickup is always free)
        $courier = $pdo->query("SELECT fee, cost FROM delivery_methods WHERE name = 'courier'")->fetch(PDO::FETCH_ASSOC);
        $prices["courier"] = $courier ? (float)$courier["fee"] : null;
        $costs["courier"] = $courier ? (float)$courier["cost"] : null;

        if ($prices["courier"] === null || $costs["courier"] === null ||
            count($costs["methods"]) !== 3 ||
            count($prices["garments"]) !== 4 || count($costs["garments"]) !== 4 ||
            count($prices["methods"]) !== 3) {
            respond(503, ["message" => "Database settings are incomplete. Re-import the catalog setup or check delivery_methods."]);
        }

        respond(200, ["prices" => $prices, "costs" => $costs]);
    }

    if ($_SERVER["REQUEST_METHOD"] !== "POST") {
        header("Allow: GET, POST");
        respond(405, ["message" => "Method not allowed."]);
    }
    if ($user["role"] !== "admin") {
        respond(403, ["message" => "Only admins can change prices and costs."]);
    }

    if (!catalogExists($pdo)) {
        respond(503, ["message" => "Run the starting data in threadelle_backend/schema.sql before saving settings."]);
    }

    $data = json_decode(file_get_contents("php://input"), true);
    if (!is_array($data) || !isset($data["prices"], $data["costs"])) {
        respond(400, ["message" => "Prices and costs are required."]);
    }

    $prices = $data["prices"];
    $costs = $data["costs"];
    $garmentPrices = [];
    $garmentCosts = [];
    $methodPrices = [];
    $methodCosts = [];

    foreach ([1, 2, 3, 4] as $id) {
        $garmentPrices[$id] = requireAmount($prices["garments"] ?? null, $id, 0.01);
        $garmentCosts[$id] = requireAmount($costs["garments"] ?? null, $id, 0);
    }
    foreach ([1, 2, 3] as $id) {
        $method = $prices["methods"][(string)$id] ?? null;
        $methodPrices[$id] = [
            "perPiece" => requireAmount($method, "perPiece", 0),
            "setupFee" => requireAmount($method, "setupFee", 0)
        ];
        $methodCosts[$id] = requireAmount($costs["methods"] ?? null, $id, 0);
    }

    $courierFee = requireAmount($prices, "courier", 0);
    $courierCost = requireAmount($costs, "courier", 0);

    $pdo->beginTransaction();

    $updateProduct = $pdo->prepare("UPDATE products SET base_price = :price, unit_cost = :cost WHERE product_id = :id");
    foreach ([1, 2, 3, 4] as $id) {
        $updateProduct->execute(["price" => $garmentPrices[$id], "cost" => $garmentCosts[$id], "id" => $id]);
    }

    $updateMethod = $pdo->prepare("UPDATE print_methods SET price_per_print = :per_piece, setup_fee = :setup_fee, unit_cost = :cost WHERE method_id = :id");
    foreach ([1, 2, 3] as $id) {
        $updateMethod->execute([
            "per_piece" => $methodPrices[$id]["perPiece"],
            "setup_fee" => $methodPrices[$id]["setupFee"],
            "cost" => $methodCosts[$id],
            "id" => $id
        ]);
    }

    $updateCourier = $pdo->prepare("UPDATE delivery_methods SET fee = :fee, cost = :cost WHERE name = 'courier'");
    $updateCourier->execute(["fee" => $courierFee, "cost" => $courierCost]);
    if ($updateCourier->rowCount() === 0 &&
        !$pdo->query("SELECT 1 FROM delivery_methods WHERE name = 'courier'")->fetchColumn()) {
        throw new InvalidArgumentException("The courier delivery method is missing from the database.");
    }

    $pdo->commit();
    respond(200, ["message" => "Settings saved."]);
} catch (InvalidArgumentException $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    respond(400, ["message" => $error->getMessage()]);
} catch (PDOException $error) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log($error->getMessage());
    respond(500, ["message" => "Could not save or load database settings."]);
}

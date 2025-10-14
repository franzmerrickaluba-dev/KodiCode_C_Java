<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Authorization, Content-Type");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

header("Content-Type: application/json; charset=UTF-8");

// Example static events for demo
echo json_encode([
    "events" => [
        [
            "id" => 1,
            "title" => "Math Class",
            "description" => "Algebra lesson",
            "event_type" => "class",
            "start_time" => "2020-07-03T09:00:00",
            "end_time" => "2020-07-03T10:00:00",
            "class_name" => "Math 101"
        ],
        [
            "id" => 2,
            "title" => "Science Assignment",
            "description" => "Lab report due",
            "event_type" => "assignment",
            "start_time" => "2020-07-06T00:00:00",
            "end_time" => "2020-07-06T23:59:59",
            "class_name" => "Science 101"
        ]
        // Add more events as needed
    ]
]);
<?php
// filepath: c:\Users\Franz Aluba\OneDrive\Desktop\KodiCode_C_Java\backend\api\people\class.php

header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Credentials: true");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

require_once '../../config/database.php'; // adjust if needed

$class_id = isset($_GET['class_id']) ? intval($_GET['class_id']) : 0;
if (!$class_id) {
    echo json_encode(['error' => 'Missing class_id']);
    exit;
}

try {
    $db = new Database();
    $conn = $db->getConnection();

    // Get class info
    $stmt = $conn->prepare("SELECT id, class_name, class_code, schedule, section, teacher_id FROM classes WHERE id = ?");
    $stmt->execute([$class_id]);
    $class = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$class) {
        echo json_encode(['error' => 'Class not found']);
        exit;
    }

    // Get teacher info
    $stmt = $conn->prepare("SELECT id, first_name, last_name FROM users WHERE id = ? AND role = 'teacher'");
    $stmt->execute([$class['teacher_id']]);
    $teacher = $stmt->fetch(PDO::FETCH_ASSOC);

    // Get students in this class
    $stmt = $conn->prepare("
        SELECT u.id, u.first_name, u.last_name
        FROM class_students cs
        JOIN users u ON cs.student_id = u.id
        WHERE cs.class_id = ? AND u.role = 'student'
    ");
    $stmt->execute([$class_id]);
    $students = $stmt->fetchAll(PDO::FETCH_ASSOC);

    echo json_encode([
        'classInfo' => [
            'class_name' => $class['class_name'],
            'class_code' => $class['class_code'],
            'schedule' => $class['schedule'],
            'section' => $class['section'],
            'teacher' => $teacher,
            'students' => $students
        ]
    ]);
} catch (Exception $e) {
    echo json_encode(['error' => 'Server error', 'details' => $e->getMessage()]);
}
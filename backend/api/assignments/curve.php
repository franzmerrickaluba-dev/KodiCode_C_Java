<?php
require_once __DIR__ . '/../../config/cors.php';
header('Content-Type: application/json; charset=UTF-8');

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/jwt.php';

try {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        http_response_code(405);
        echo json_encode(['message' => 'Method not allowed']);
        exit();
    }

    $token = getBearerToken();
    if (!$token) {
        http_response_code(401);
        echo json_encode(['message' => 'Unauthorized']);
        exit();
    }

    $decoded = validateJWT($token);
    if (!$decoded) {
        http_response_code(401);
        echo json_encode(['message' => 'Invalid token']);
        exit();
    }

    $payload = isset($decoded->data) ? (array)$decoded->data : (array)$decoded;
    $roleRaw = $payload['role'] ?? ($payload['user_role'] ?? ($payload['type'] ?? ''));
    $role = strtolower(trim((string)$roleRaw));
    if (!in_array($role, ['teacher', 'admin'], true)) {
        http_response_code(403);
        echo json_encode(['message' => 'Forbidden']);
        exit();
    }

    $input = file_get_contents('php://input');
    $data = $input ? json_decode($input, true) : [];
    if (json_last_error() !== JSON_ERROR_NONE) {
        $data = [];
    }

    $assignmentId = isset($_GET['assignmentId']) ? (int)$_GET['assignmentId'] : (int)($data['assignmentId'] ?? 0);
    if ($assignmentId <= 0) {
        http_response_code(400);
        echo json_encode(['message' => 'Missing or invalid assignmentId']);
        exit();
    }

    $database = new Database();
    $db = $database->getConnection();
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    // Ensure submissions table has raw_grade column to preserve original system scores
    try {
        $q = $db->prepare("SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'submissions' AND COLUMN_NAME = 'raw_grade'");
        $q->execute();
        $exists = (int)$q->fetchColumn() > 0;
        if (!$exists) {
            $db->exec("ALTER TABLE submissions ADD COLUMN raw_grade INT NULL");
        }
    } catch (Throwable $e) {
        // If this fails we still proceed; raw_grade will just not be stored
    }

    // Load assignment meta: max_points and curve_bands_json
    $stmt = $db->prepare('SELECT max_points, curve_bands_json FROM assignments WHERE id = :id');
    $stmt->bindParam(':id', $assignmentId, PDO::PARAM_INT);
    $stmt->execute();
    $assignment = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$assignment) {
        http_response_code(404);
        echo json_encode(['message' => 'Assignment not found']);
        exit();
    }

    $maxPoints = isset($assignment['max_points']) && $assignment['max_points'] !== null
        ? max(1, (int)$assignment['max_points'])
        : 100;

    $bands = null;
    if (!empty($assignment['curve_bands_json'])) {
        $decoded = json_decode($assignment['curve_bands_json'], true);
        if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
            $bands = $decoded;
        }
    }

    // Fallback default bands if none configured
    if (!$bands || !is_array($bands) || !count($bands)) {
        $bands = [
            ['label' => 'A', 'minScorePct' => 98, 'maxScorePct' => 100, 'sharePct' => 10],
            ['label' => 'B', 'minScorePct' => 95, 'maxScorePct' => 97, 'sharePct' => 20],
            ['label' => 'C', 'minScorePct' => 90, 'maxScorePct' => 94, 'sharePct' => 30],
            ['label' => 'D', 'minScorePct' => 0,  'maxScorePct' => 89, 'sharePct' => 40],
        ];
    }

    // Normalize bands: ensure required keys
    $normBands = [];
    foreach ($bands as $b) {
        if (!is_array($b)) continue;
        $label = isset($b['label']) ? (string)$b['label'] : '';
        $minPct = isset($b['minScorePct']) ? (float)$b['minScorePct'] : 0.0;
        $maxPct = isset($b['maxScorePct']) ? (float)$b['maxScorePct'] : 100.0;
        $share = isset($b['sharePct']) ? (float)$b['sharePct'] : 0.0;
        $normBands[] = [
            'label' => $label !== '' ? $label : 'Band',
            'minScorePct' => max(0.0, min(100.0, $minPct)),
            'maxScorePct' => max(0.0, min(100.0, $maxPct)),
            'sharePct' => max(0.0, $share),
        ];
    }
    if (!count($normBands)) {
        http_response_code(400);
        echo json_encode(['message' => 'No valid bands configuration available']);
        exit();
    }

    $bands = $normBands;

    // Load submissions for this assignment
    $subStmt = $db->prepare('SELECT id, student_id, grade, plagiarism_data FROM submissions WHERE assignment_id = :aid');
    $subStmt->bindParam(':aid', $assignmentId, PDO::PARAM_INT);
    $subStmt->execute();
    $subs = $subStmt->fetchAll(PDO::FETCH_ASSOC);

    if (!$subs) {
        echo json_encode(['message' => 'No submissions to curve', 'updated' => 0]);
        exit();
    }

    // Build working array with originality and raw grade
    $work = [];
    foreach ($subs as $row) {
        $grade = isset($row['grade']) && $row['grade'] !== null ? (int)$row['grade'] : null;
        if ($grade === null) continue; // skip ungraded

        $origPct = 100;
        if (!empty($row['plagiarism_data'])) {
            $pdata = json_decode($row['plagiarism_data'], true);
            if (json_last_error() === JSON_ERROR_NONE && is_array($pdata)) {
                if (isset($pdata['metrics']['originality_percent'])) {
                    $origPct = (float)$pdata['metrics']['originality_percent'];
                }
            }
        }

        $work[] = [
            'id' => (int)$row['id'],
            'student_id' => (int)$row['student_id'],
            'raw' => $grade,
            'originality' => $origPct,
        ];
    }

    $N = count($work);
    if ($N === 0) {
        echo json_encode(['message' => 'No graded submissions to curve', 'updated' => 0]);
        exit();
    }

    // Sort by raw grade descending
    usort($work, function($a, $b) {
        if ($a['raw'] === $b['raw']) return 0;
        return ($a['raw'] > $b['raw']) ? -1 : 1;
    });

    // Compute counts per band based on sharePct
    $totalShare = 0.0;
    foreach ($bands as $b) { $totalShare += $b['sharePct']; }
    if ($totalShare <= 0) { $totalShare = 100.0; }

    $remaining = $N;
    $bandCounts = [];
    $bandSummaries = [];
    $bandN = count($bands);

    foreach ($bands as $i => $b) {
        if ($i < $bandN - 1) {
            $target = (int)round($N * (($b['sharePct'] / $totalShare)));
            $target = max(0, min($target, $remaining));
        } else {
            $target = $remaining; // last band gets the rest
        }
        $bandCounts[$i] = $target;
        $bandSummaries[$b['label']] = ['target' => $target, 'assigned' => 0];
        $remaining -= $target;
    }

    // Assign final grades per band
    $index = 0;
    foreach ($bands as $i => $b) {
        $count = $bandCounts[$i];
        if ($count <= 0) continue;

        $minScore = $maxPoints * ($b['minScorePct'] / 100.0);
        $maxScoreB = $maxPoints * ($b['maxScorePct'] / 100.0);
        if ($maxScoreB < $minScore) {
            $tmp = $minScore; $minScore = $maxScoreB; $maxScoreB = $tmp;
        }

        for ($k = 0; $k < $count && $index < $N; $k++, $index++) {
            $pos = $count > 1 ? $k / max(1, $count - 1) : 0.5;
            $final = $minScore + (1.0 - $pos) * ($maxScoreB - $minScore);
            $final = (int)round($final);

            // Apply originality rule: originality 0 => grade 0
            if ((int)$work[$index]['originality'] === 0) {
                $final = 0;
            }

            $work[$index]['final'] = $final;
            $work[$index]['band'] = $b['label'];
            $bandSummaries[$b['label']]['assigned']++;
        }
    }

    // Persist updates
    $updated = 0;
    $updStmt = $db->prepare('UPDATE submissions SET raw_grade = :raw, grade = :grade WHERE id = :id');
    foreach ($work as $w) {
        if (!isset($w['final'])) continue;
        $updStmt->bindValue(':id', $w['id'], PDO::PARAM_INT);
        $updStmt->bindValue(':raw', $w['raw'], PDO::PARAM_INT);
        $updStmt->bindValue(':grade', $w['final'], PDO::PARAM_INT);
        $updStmt->execute();
        $updated++;
    }

    echo json_encode([
        'message' => 'Curve applied successfully',
        'updated' => $updated,
        'bands' => $bandSummaries,
        'maxPoints' => $maxPoints,
    ]);
    exit();

} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['message' => 'Curve failed', 'error' => $e->getMessage()]);
    exit();
}

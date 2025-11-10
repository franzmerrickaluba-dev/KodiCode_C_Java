<?php
require_once __DIR__ . '/../config/jwt.php';

class Auth {
    public function validateToken() {
        $headers = function_exists('getallheaders') ? getallheaders() : [];
        $authHeader = $headers['Authorization'] ?? ($headers['authorization'] ?? ($_SERVER['HTTP_AUTHORIZATION'] ?? ''));
        
        if (empty($authHeader)) {
            http_response_code(401);
            echo json_encode(['status' => 'error', 'message' => 'No token provided']);
            exit;
        }

        $token = str_replace('Bearer ', '', $authHeader);
        $token = trim($token, " \t\r\n\0\x0B\"'");
        
        try {
            // Use helper from jwt.php which already wires Firebase\JWT and secret
            $decoded = validateJWT($token);
            if (!$decoded) {
                throw new Exception('Invalid or expired token');
            }
            // Normalize to array with keys expected by API scripts
            // Tokens may place claims at the root level or nested. Accept common aliases.
            $arr = [];
            // Root-level claims with aliases
            $root = (array)$decoded;
            $id = $root['id'] ?? $root['userId'] ?? $root['user_id'] ?? $root['sub'] ?? null;
            if ($id !== null) { $arr['id'] = $id; }
            $roleRaw = $root['role'] ?? $root['user_role'] ?? null;
            if ($roleRaw !== null) { $arr['role'] = ucfirst(strtolower($roleRaw)); }
            // Fallback: if token uses data payload
            if ((empty($arr) || !isset($arr['id']) || !isset($arr['role'])) && isset($decoded->data)) {
                $data = (array)$decoded->data;
                $did = $data['id'] ?? $data['userId'] ?? $data['user_id'] ?? $data['sub'] ?? null;
                if ($did !== null) { $arr['id'] = $did; }
                $drole = $data['role'] ?? $data['user_role'] ?? null;
                if ($drole !== null) { $arr['role'] = ucfirst(strtolower($drole)); }
            }
            // Fallback: if token uses user payload { user: { id, role } }
            if ((empty($arr) || !isset($arr['id']) || !isset($arr['role'])) && isset($decoded->user)) {
                $user = (array)$decoded->user;
                $uid = $user['id'] ?? $user['userId'] ?? $user['user_id'] ?? $user['sub'] ?? null;
                if ($uid !== null) { $arr['id'] = $uid; }
                $urole = $user['role'] ?? $user['user_role'] ?? null;
                if ($urole !== null) { $arr['role'] = ucfirst(strtolower($urole)); }
            }
            if (empty($arr) || !isset($arr['id'])) {
                throw new Exception('Token missing required claims');
            }
            if (!isset($arr['role']) || !$arr['role']) {
                $arr['role'] = 'Teacher';
            }
            return $arr;
        } catch (Exception $e) {
            http_response_code(401);
            echo json_encode(['status' => 'error', 'message' => 'Invalid or expired token']);
            exit;
        }
    }
}
?>

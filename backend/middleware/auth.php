<?php
require_once __DIR__ . '/../api/config/jwt.php';

class Auth {
    public function validateToken() {
        $headers = getallheaders();
        $authHeader = $headers['Authorization'] ?? '';
        
        if (empty($authHeader)) {
            http_response_code(401);
            echo json_encode(['status' => 'error', 'message' => 'No token provided']);
            exit;
        }

        $token = str_replace('Bearer ', '', $authHeader);
        
        try {
            // Use helper from jwt.php which already wires Firebase\JWT and secret
            $decoded = validateJWT($token);
            if (!$decoded) {
                throw new Exception('Invalid or expired token');
            }
            // Normalize to array with keys expected by API scripts
            // Tokens in this project place claims at the root level (e.g., id, role)
            $arr = [];
            // Root-level claims
            if (isset($decoded->id)) { $arr['id'] = $decoded->id; }
            if (isset($decoded->role)) { 
                // Manage.php expects 'Teacher' capitalization
                $arr['role'] = ucfirst(strtolower($decoded->role));
            }
            // Fallback: if token uses data payload
            if (empty($arr) && isset($decoded->data)) {
                $data = (array)$decoded->data;
                if (isset($data['id'])) { $arr['id'] = $data['id']; }
                if (isset($data['role'])) { $arr['role'] = ucfirst(strtolower($data['role'])); }
            }
            // Fallback: if token uses user payload { user: { id, role } }
            if ((empty($arr) || !isset($arr['id']) || !isset($arr['role'])) && isset($decoded->user)) {
                $user = (array)$decoded->user;
                if (isset($user['id'])) { $arr['id'] = $user['id']; }
                if (isset($user['role'])) { $arr['role'] = ucfirst(strtolower($user['role'])); }
            }
            if (empty($arr) || !isset($arr['id']) || !isset($arr['role'])) {
                throw new Exception('Token missing required claims');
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

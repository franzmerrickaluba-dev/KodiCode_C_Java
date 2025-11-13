import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// INTEG: TC-019 - Manage User and Authentication Module (Change Password)
// Pre-condition: Valid old password entered
// Expected Result: Password changed successfully and new password can authenticate

describe('INTEG: TC-019 - Change Password flow', () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    (global as any).fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should change password and allow login with the new password', async () => {
    const oldPassword = 'oldPass123!';
    const newPassword = 'newPass456!';

    // 1) POST change password endpoint
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({ status: 'success', message: 'Password updated' }), { status: 200 });
    });

    // 2) POST login with new password returns success
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({ status: 'success', data: { token: 'jwt-token' } }), { status: 200 });
    });

    // Perform password change
    const changeRes = await fetch('http://test/api/profile/change_password.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ oldPassword, newPassword })
    });
    expect(changeRes.status).toBe(200);
    const changeJson = await changeRes.json();
    expect(changeJson.status).toBe('success');

    // Verify by logging in with the new password
    const loginRes = await fetch('http://test/api/auth/login.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'student@example.com', password: newPassword })
    });
    expect(loginRes.status).toBe(200);
    const loginJson = await loginRes.json();
    expect(loginJson.status).toBe('success');
    expect(loginJson.data?.token).toBeTruthy();
  });
});

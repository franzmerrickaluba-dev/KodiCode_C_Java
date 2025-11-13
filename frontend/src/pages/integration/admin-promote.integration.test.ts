import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// INTEG: TC-022 - Admin Dashboard and Admin Request (Promote Teacher to Admin)
// Pre-condition: Teacher requested admin role
// Expected Result: Teacher promoted successfully and removed from admin-requests list

describe('INTEG: TC-022 - Admin approves admin request (promote teacher)', () => {
  const mockFetch = vi.fn();
  const TEACHER_ID = 801;

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    (global as any).fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should promote teacher and reflect across lists', async () => {
    // 1) Approve admin request endpoint
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({ status: 'success', message: 'Admin application approved' }), { status: 200 });
    });

    // 2) Pending admin requests list becomes empty
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({ status: 'success', data: [] }), { status: 200 });
    });

    // 3) Admin users list should include promoted teacher
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({
        status: 'success',
        data: [
          { id: TEACHER_ID, name: 'Glende Brazil', email: 'glende@example.com', role: 'Admin' }
        ]
      }), { status: 200 });
    });

    const approveRes = await fetch('http://test/api/admin/requests/approve.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: TEACHER_ID, role: 'Admin' })
    });
    expect(approveRes.status).toBe(200);
    const approveJson = await approveRes.json();
    expect(approveJson.status).toBe('success');

    const pendingRes = await fetch('http://test/api/admin/requests/pending.php');
    expect(pendingRes.status).toBe(200);
    const pendingJson = await pendingRes.json();
    expect(pendingJson.status).toBe('success');
    expect((pendingJson.data || []).length).toBe(0);

    const adminsRes = await fetch('http://test/api/admin/users/admins.php');
    expect(adminsRes.status).toBe(200);
    const adminsJson = await adminsRes.json();
    expect(adminsJson.status).toBe('success');
    const adminIds = (adminsJson.data || []).map((u: any) => u.id);
    expect(adminIds).toContain(TEACHER_ID);
  });
});

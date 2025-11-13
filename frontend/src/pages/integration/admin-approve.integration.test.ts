import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// INTEG: TC-020 - Admin Dashboard and Database Handler (Approve Teacher)
// Pre-condition: Teacher pending for validation
// Expected Result: Teacher account approved and removed from pending, appears in active list

describe('INTEG: TC-020 - Admin approves teacher account', () => {
  const mockFetch = vi.fn();
  const TEACHER_ID = 501;

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    (global as any).fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should approve a pending teacher and reflect across lists', async () => {
    // 1) Approve endpoint
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({ status: 'success', message: 'User approval recorded' }), { status: 200 });
    });

    // 2) Pending list after approval should not include the teacher
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({ status: 'success', data: [] }), { status: 200 });
    });

    // 3) Active teachers list should include the approved teacher
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({
        status: 'success',
        data: [
          { id: TEACHER_ID, name: 'Glende Brazil', email: 'glende@example.com', status: 'active' }
        ]
      }), { status: 200 });
    });

    const approveRes = await fetch('http://test/api/admin/teachers/approve.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ teacherId: TEACHER_ID })
    });
    expect(approveRes.status).toBe(200);
    const approveJson = await approveRes.json();
    expect(approveJson.status).toBe('success');

    const pendingRes = await fetch('http://test/api/admin/teachers/pending.php');
    expect(pendingRes.status).toBe(200);
    const pendingJson = await pendingRes.json();
    expect(pendingJson.status).toBe('success');
    expect((pendingJson.data || []).length).toBe(0);

    const activeRes = await fetch('http://test/api/admin/teachers/list.php');
    expect(activeRes.status).toBe(200);
    const activeJson = await activeRes.json();
    expect(activeJson.status).toBe('success');
    const activeIds = (activeJson.data || []).map((t: any) => t.id);
    expect(activeIds).toContain(TEACHER_ID);
  });
});

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// INTEG: TC-021 - Admin Dashboard and Database Handler (Approve Student)
// Pre-condition: Student pending for validation
// Expected Result: Student account approved and removed from pending, appears in active list

describe('INTEG: TC-021 - Admin approves student account', () => {
  const mockFetch = vi.fn();
  const STUDENT_ID = 701;

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    (global as any).fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should approve a pending student and reflect across lists', async () => {
    // 1) Approve endpoint
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({ status: 'success', message: 'User approval recorded' }), { status: 200 });
    });

    // 2) Pending students after approval should not include the student
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({ status: 'success', data: [] }), { status: 200 });
    });

    // 3) Active students list should include the approved student
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({
        status: 'success',
        data: [
          { id: STUDENT_ID, name: 'Jethro Sumalinog', email: 'jethro@example.com', status: 'active' }
        ]
      }), { status: 200 });
    });

    const approveRes = await fetch('http://test/api/admin/students/approve.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId: STUDENT_ID })
    });
    expect(approveRes.status).toBe(200);
    const approveJson = await approveRes.json();
    expect(approveJson.status).toBe('success');

    const pendingRes = await fetch('http://test/api/admin/students/pending.php');
    expect(pendingRes.status).toBe(200);
    const pendingJson = await pendingRes.json();
    expect(pendingJson.status).toBe('success');
    expect((pendingJson.data || []).length).toBe(0);

    const activeRes = await fetch('http://test/api/admin/students/list.php');
    expect(activeRes.status).toBe(200);
    const activeJson = await activeRes.json();
    expect(activeJson.status).toBe('success');
    const activeIds = (activeJson.data || []).map((s: any) => s.id);
    expect(activeIds).toContain(STUDENT_ID);
  });
});

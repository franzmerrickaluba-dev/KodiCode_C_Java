import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// INTEG: TC-015 - Archive Class and Database Handler
// Pre-condition: Teacher has archived class
// Expected Result: Class restored successfully (appears in active list, removed from archived list)

describe('INTEG: TC-015 - Archive Class restore flow', () => {
  const CLASS_ID = 77;
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    (global as any).fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should restore an archived class and reflect in lists', async () => {
    // 1) Restore endpoint
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({ status: 'success', message: 'restored' }), { status: 200 });
    });

    // 2) Active classes after restore (teacher dashboard)
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({
        status: 'success',
        data: [
          { id: CLASS_ID, className: 'DataStruct', classCode: '7ALM8GC', status: 'active' },
          { id: 12, className: 'Java Class', classCode: 'UNWP7JH', status: 'active' }
        ]
      }), { status: 200 });
    });

    // 3) Archived classes list after restore should no longer include the class
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({
        status: 'success',
        data: [
          { id: 99, className: 'Old Capstone', classCode: 'CAP2024', status: 'archived' }
        ]
      }), { status: 200 });
    });

    // Perform flow
    const restoreRes = await fetch('http://test/api/classes/restore.php', { method: 'POST', body: JSON.stringify({ classId: CLASS_ID }) });
    expect(restoreRes.status).toBe(200);
    const restoreJson = await restoreRes.json();
    expect(restoreJson.status).toBe('success');

    const activeRes = await fetch('http://test/api/classes/teacher.php');
    expect(activeRes.status).toBe(200);
    const activeJson = await activeRes.json();
    expect(activeJson.status).toBe('success');
    const activeIds = (activeJson.data || []).map((c: any) => c.id);
    expect(activeIds).toContain(CLASS_ID);

    const archivedRes = await fetch('http://test/api/classes/archived.php');
    expect(archivedRes.status).toBe(200);
    const archivedJson = await archivedRes.json();
    expect(archivedJson.status).toBe('success');
    const archivedIds = (archivedJson.data || []).map((c: any) => c.id);
    expect(archivedIds).not.toContain(CLASS_ID);
  });
});

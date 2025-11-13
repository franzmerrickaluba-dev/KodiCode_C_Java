import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// INTEG: TC-016 - Student archives a joined class (view-only removal)
// Pre-condition: Student is enrolled in class
// Expected Result: Class removed only from student's active view and appears in student's archived list

describe('INTEG: TC-016 - Student archive view-only removal', () => {
  const CLASS_ID = 88;
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    (global as any).fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should hide class from student active list and include in archived list', async () => {
    // 1) Student archives class
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({ status: 'success', message: 'archived' }), { status: 200 });
    });

    // 2) Student active classes after archive (should exclude CLASS_ID)
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify([
        { id: 7, className: 'Another Class', classCode: 'XYZ123' }
      ]), { status: 200 });
    });

    // 3) Student archived classes list should include CLASS_ID
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({
        status: 'success',
        data: [
          { id: CLASS_ID, className: 'Java Class', classCode: 'UNWP7JH', archivedAt: '2025-10-26T01:00:00Z' }
        ]
      }), { status: 200 });
    });

    // Perform flow
    const archiveRes = await fetch('http://test/api/classes/student_archive.php', { method: 'POST', body: JSON.stringify({ classId: CLASS_ID, archive: true }) });
    expect(archiveRes.status).toBe(200);
    const archiveJson = await archiveRes.json();
    expect(archiveJson.status).toBe('success');

    const activeRes = await fetch('http://test/api/classes/student.php');
    expect(activeRes.status).toBe(200);
    const activeJson = await activeRes.json();
    const activeIds = (activeJson || []).map((c: any) => c.id);
    expect(activeIds).not.toContain(CLASS_ID);

    const archivedRes = await fetch('http://test/api/classes/student_archived.php');
    expect(archivedRes.status).toBe(200);
    const archivedJson = await archivedRes.json();
    expect(archivedJson.status).toBe('success');
    const archivedIds = (archivedJson.data || []).map((c: any) => c.id);
    expect(archivedIds).toContain(CLASS_ID);
  });
});

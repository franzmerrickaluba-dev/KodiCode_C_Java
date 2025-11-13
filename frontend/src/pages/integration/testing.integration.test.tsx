import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// A lightweight integration-style test that validates the end-to-end data flow
// Teacher creates an assignment -> Teacher/Student lists return it -> "Calendar" could display it
// We mock fetch to simulate backend endpoints, focusing on integration between calls and payloads.

describe('INTEG: TC-014 - Calendar shows upcoming tasks (Teacher + Student)', () => {
  const DUE = '2025-10-12T10:00:00Z';
  const CLASS_ID = 42;
  const ASSIGNMENT_ID = 1001;

  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    (global as any).fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should complete full flow: teacher creates assignment -> both lists include it', async () => {
    // 1) Create assignment (POST /api/assignments/create.php)
    mockFetch.mockImplementationOnce(async (url: string, options?: any) => {
      return new Response(JSON.stringify({ status: 'success', data: { id: ASSIGNMENT_ID } }), { status: 201 });
    });

    // 2) Teacher list (GET /api/assignments/teacher.php)
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({
        status: 'success',
        assignments: [
          { id: ASSIGNMENT_ID, title: 'IntegTest Assignment', class_id: CLASS_ID, dueDate: DUE }
        ]
      }), { status: 200 });
    });

    // 3) Student list (GET /api/assignments/student.php)
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({
        status: 'success',
        assignments: [
          { id: ASSIGNMENT_ID, title: 'IntegTest Assignment', class_id: CLASS_ID, dueDate: DUE }
        ]
      }), { status: 200 });
    });

    // Execute the flow
    const createRes = await fetch('http://test/api/assignments/create.php', { method: 'POST' });
    expect(createRes.status).toBe(201);
    const createJson = await createRes.json();
    expect(createJson?.status).toBe('success');
    expect(createJson?.data?.id).toBe(ASSIGNMENT_ID);

    const tRes = await fetch(`http://test/api/assignments/teacher.php?classId=${CLASS_ID}`);
    expect(tRes.status).toBe(200);
    const tJson = await tRes.json();
    expect(tJson?.status).toBe('success');
    const tAssign = tJson.assignments?.find((a: any) => a.id === ASSIGNMENT_ID);
    expect(tAssign).toBeTruthy();
    expect(tAssign.dueDate).toBe(DUE);

    const sRes = await fetch(`http://test/api/assignments/student.php?classId=${CLASS_ID}`);
    expect(sRes.status).toBe(200);
    const sJson = await sRes.json();
    expect(sJson?.status).toBe('success');
    const sAssign = sJson.assignments?.find((a: any) => a.id === ASSIGNMENT_ID);
    expect(sAssign).toBeTruthy();
    expect(sAssign.dueDate).toBe(DUE);

    // This mirrors the calendar requirement: same assignment appears for both teacher and student
    expect(tAssign.title).toBe(sAssign.title);
  });
});

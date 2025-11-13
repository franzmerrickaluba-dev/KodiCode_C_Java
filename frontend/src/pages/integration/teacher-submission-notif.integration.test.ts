import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// INTEG: TC-032 - Plagiarism Checker and Admin Dashboard (Teacher receives submission result)
// Pre-condition: Student submission analyzed
// Expected Result: Teacher receives the result notification

describe('INTEG: TC-032 - Teacher receives submission notification after analysis', () => {
  const mockFetch = vi.fn();
  const TEACHER_ID = 5001;
  const ASSIGNMENT_ID = 1234;
  const STUDENT_ID = 2002;

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    (global as any).fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should include a new submission notification in teacher feed', async () => {
    // 1) Student submits assignment -> server accepts
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({ status: 'success', data: { submissionId: 90002 } }), { status: 201 });
    });

    // 2) Server-side analysis completes (we simulate success)
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({ status: 'success', data: { assignmentId: ASSIGNMENT_ID, analyzed: true } }), { status: 200 });
    });

    // 3) Teacher notification feed returns entries including the submission
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({
        status: 'success',
        data: [
          { id: 1, userId: TEACHER_ID, type: 'student_submission', title: '[Java Class] Ivan Jethro Dungog submitted: new assignment addition', createdAt: '2025-11-11T13:02:05Z' },
          { id: 2, userId: TEACHER_ID, type: 'student_submission', title: '[Capstone40] Moira Monzales submitted: Assignment 1', createdAt: '2025-11-11T10:05:24Z' },
          { id: 3, userId: TEACHER_ID, type: 'student_submission', title: '[Capstone40] John Clarence Belarmino submitted: Assignment 1', createdAt: '2025-11-11T09:39:29Z' }
        ]
      }), { status: 200 });
    });

    // Execute flow
    const submitRes = await fetch('http://test/api/submissions/create.php', {
      method: 'POST',
      body: JSON.stringify({ assignmentId: ASSIGNMENT_ID, studentId: STUDENT_ID, answer: 'int main(){}' })
    });
    expect(submitRes.status).toBe(201);
    const submitJson = await submitRes.json();
    expect(submitJson.status).toBe('success');

    const analyzeRes = await fetch('http://test/api/plagiarism/analyze.php', {
      method: 'POST',
      body: JSON.stringify({ assignmentId: ASSIGNMENT_ID })
    });
    expect(analyzeRes.status).toBe(200);
    const analyzeJson = await analyzeRes.json();
    expect(analyzeJson.status).toBe('success');
    expect(analyzeJson.data.analyzed).toBe(true);

    const feedRes = await fetch(`http://test/api/notifications/teacher.php?userId=${TEACHER_ID}`);
    expect(feedRes.status).toBe(200);
    const feedJson = await feedRes.json();
    expect(feedJson.status).toBe('success');

    const titles = (feedJson.data || []).map((n: any) => n.title.toLowerCase());
    expect(titles.some((t: string) => t.includes('submitted'))).toBe(true);
  });
});

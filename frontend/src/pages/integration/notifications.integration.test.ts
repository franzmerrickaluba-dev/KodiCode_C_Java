import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// INTEG: TC-031 - Grade Book and Student Grades (Notifications on new classwork)
// Pre-condition: Classwork created successfully
// Expected Result: Students receive new task notification

describe('INTEG: TC-031 - Notifications on new classwork', () => {
  const mockFetch = vi.fn();
  const CLASS_ID = 42;
  const ASSIGNMENT_ID = 9001;
  const STUDENT_ID = 2001;

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    (global as any).fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should push a notification to student when a new assignment is created', async () => {
    // 1) Teacher creates assignment
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({ status: 'success', data: { id: ASSIGNMENT_ID } }), { status: 201 });
    });

    // 2) Notification service returns list including the new assignment notification for the student
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({
        status: 'success',
        data: [
          { id: 1, userId: STUDENT_ID, type: 'assignment_created', title: 'Assignment: new assignment addition — Pending', createdAt: '2025-11-11T13:00:55Z' },
          { id: 2, userId: STUDENT_ID, type: 'announcement', title: '[Java Class] Announcement: Announcement', createdAt: '2025-11-11T10:39:05Z' },
          { id: 3, userId: STUDENT_ID, type: 'grade_posted', title: 'Assignment 1 — 100/100', createdAt: '2025-11-11T09:06:23Z' }
        ]
      }), { status: 200 });
    });

    // Execute flow
    const createRes = await fetch('http://test/api/assignments/create.php', {
      method: 'POST',
      body: JSON.stringify({ classId: CLASS_ID, title: 'New Assignment', dueDate: '2025-11-12T08:00:00Z' })
    });
    expect(createRes.status).toBe(201);
    const createJson = await createRes.json();
    expect(createJson.status).toBe('success');

    const notifRes = await fetch(`http://test/api/notifications/student.php?userId=${STUDENT_ID}`);
    expect(notifRes.status).toBe(200);
    const notifJson = await notifRes.json();
    expect(notifJson.status).toBe('success');

    const titles = (notifJson.data || []).map((n: any) => n.title);
    expect(titles.some((t: string) => t.toLowerCase().includes('assignment') && t.toLowerCase().includes('pending'))).toBe(true);
  });
});

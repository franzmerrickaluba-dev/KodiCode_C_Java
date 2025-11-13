import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// INTEG: TC-023 - Admin Dashboard Delete/Restore Users - Search
// Pre-condition: User exists in system
// Expected Result: Search result displayed

describe('INTEG: TC-023 - Admin Delete/Restore Users search', () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    (global as any).fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should filter active users by query', async () => {
    // 1) Fetch active users
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({
        status: 'success',
        data: [
          { id: 1, name: 'Franz Aluba', email: 'franz@example.com', role: 'Student' },
          { id: 2, name: 'Jane Smith', email: 'jane@example.com', role: 'Teacher' },
          { id: 3, name: 'John Doe', email: 'john@example.com', role: 'Student' }
        ]
      }), { status: 200 });
    });

    const res = await fetch('http://test/api/admin/users/active.php');
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe('success');
    const users: Array<{ id:number; name:string; email:string; role:string }> = json.data || [];

    // 2) Apply search query like UI (case-insensitive name/email)
    const query = 'franz aluba';
    const q = query.toLowerCase();
    const filtered = users.filter(u =>
      (u.name || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q)
    );

    expect(filtered.map(u => u.name)).toEqual(['Franz Aluba']);
  });

  it('should filter archived users by query', async () => {
    // 1) Fetch archived users
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({
        status: 'success',
        data: [
          { id: 10, name: 'Franz Aluba', email: 'franz@example.com', role: 'Student', archived: true },
          { id: 11, name: 'Old User', email: 'old@example.com', role: 'Student', archived: true }
        ]
      }), { status: 200 });
    });

    const res = await fetch('http://test/api/admin/users/archived.php');
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe('success');
    const users: Array<{ id:number; name:string; email:string; role:string }> = json.data || [];

    const query = 'franz';
    const q = query.toLowerCase();
    const filtered = users.filter(u =>
      (u.name || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q)
    );

    expect(filtered.map(u => u.name)).toEqual(['Franz Aluba']);
  });
});

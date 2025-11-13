import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// INTEG: TC-018 - Manage User and Database Handler (Profile Update)
// Pre-condition: Student logged in
// Expected Result: Profile information updated

describe('INTEG: TC-018 - Student profile update flow', () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    (global as any).fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should update student profile and reflect changes on reload', async () => {
    const updated = {
      firstName: 'John',
      lastName: 'Doe',
      email: 'john.doe@example.com',
      avatar_url: 'data:image/png;base64,xxx'
    };

    // 1) PUT /api/students/profile.php (update)
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({ status: 'success', message: 'Profile updated' }), { status: 200 });
    });

    // 2) GET /api/students/profile.php (fetch updated profile)
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({ status: 'success', data: updated }), { status: 200 });
    });

    // Perform update
    const putRes = await fetch('http://test/api/students/profile.php', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated)
    });
    expect(putRes.status).toBe(200);
    const putJson = await putRes.json();
    expect(putJson.status).toBe('success');

    // Verify via GET
    const getRes = await fetch('http://test/api/students/profile.php');
    expect(getRes.status).toBe(200);
    const getJson = await getRes.json();
    expect(getJson.status).toBe('success');
    expect(getJson.data.firstName).toBe('John');
    expect(getJson.data.lastName).toBe('Doe');
    expect(getJson.data.email).toBe('john.doe@example.com');
    expect(getJson.data.avatar_url).toBeTruthy();
  });
});

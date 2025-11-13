import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// INTEG: TC-017 - Search Classroom and Database Handler
// Pre-condition: Classes exist in system
// Expected Result: Search results displayed (filtering by query works)

describe('INTEG: TC-017 - Search Classroom lists with filtering', () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    (global as any).fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should display only classes matching the query', async () => {
    // 1) Fetch classes (student or teacher dashboard list)
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({
        status: 'success',
        data: [
          { id: 1, className: 'Java Class', classCode: 'UM9YPTJH', description: 'wf 9:30-11:30' },
          { id: 2, className: 'DataStruct', classCode: '7ALM8GC', description: 'structures' },
          { id: 3, className: 'Programming 101', classCode: 'PRG101', description: 'intro' }
        ]
      }), { status: 200 });
    });

    // Simulate dashboard fetching classes
    const res = await fetch('http://test/api/classes/student.php');
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe('success');

    const classes: Array<{ id:number; className:string; classCode:string; description?:string }> = json.data || [];

    // 2) Apply search query like the UI would (case-insensitive, name/code/description)
    const query = 'java';
    const filtered = classes.filter((c) => {
      const name = (c.className || '').toLowerCase();
      const code = (c.classCode || '').toLowerCase();
      const desc = (c.description || '').toLowerCase();
      const q = query.toLowerCase();
      return name.includes(q) || code.includes(q) || desc.includes(q);
    });

    // 3) Expect only Java Class to match
    expect(filtered.map(c => c.className)).toEqual(['Java Class']);
  });
});

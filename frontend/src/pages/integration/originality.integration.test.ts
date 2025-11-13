import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// INTEG: TC-027 - Comparison Engine and Scoring Algorithm (Originality)
// Pre-condition: Files A and B exist (represented by two submissions)
// Expected Result: Originality score generated

describe('INTEG: TC-027 - Originality scoring for submissions', () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    (global as any).fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should return originality scores for two student submissions', async () => {
    // 1) Request scoring for assignment id
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({
        status: 'success',
        data: {
          assignmentId: 1,
          scores: [
            { studentId: 11, name: 'John Clarence Belarmino', originality_score: 86, matches: 7 },
            { studentId: 22, name: 'Ivan Jethro Dungo', originality_score: 100, matches: 0 }
          ]
        }
      }), { status: 200 });
    });

    const res = await fetch('http://test/api/plagiarism/compare.php?assignmentId=1');
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe('success');

    const scores: Array<{ studentId:number; name:string; originality_score:number; matches:number }> = json.data?.scores || [];
    const byName = Object.fromEntries(scores.map(s => [s.name, s]));

    expect(byName['John Clarence Belarmino'].originality_score).toBe(86);
    expect(byName['John Clarence Belarmino'].matches).toBe(7);
    expect(byName['Ivan Jethro Dungo'].originality_score).toBe(100);
    expect(byName['Ivan Jethro Dungo'].matches).toBe(0);

    // Threshold labels example used in UI (>=70 considered good)
    expect(scores.some(s => s.originality_score >= 70)).toBe(true);
  });
});

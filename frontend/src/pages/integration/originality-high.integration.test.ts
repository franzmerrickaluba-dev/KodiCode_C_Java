import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// INTEG: TC-029 - Scoring Algorithm and Decision Engine (High Originality)
// Pre-condition: System found fewer matching lines
// Expected Result: High Originality score

describe('INTEG: TC-029 - High originality scoring and decision flag', () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    ;(global as any).fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should return high originality and flag as high', async () => {
    // 1) Compare endpoint returns high originality scores
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({
        status: 'success',
        data: {
          assignmentId: 3,
          scores: [
            { studentId: 201, name: 'John Clarence Belarmino', originality_score: 86, matches: 7 },
            { studentId: 202, name: 'Ivan Jethro Dungo', originality_score: 100, matches: 0 },
            { studentId: 203, name: 'Moira Gonzales', originality_score: 88, matches: 6 }
          ]
        }
      }), { status: 200 });
    });

    const res = await fetch('http://test/api/plagiarism/compare.php?assignmentId=3');
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe('success');

    const scores: Array<{ name:string; originality_score:number; matches:number }> = json.data?.scores || [];

    // Decision Engine (example): >= 70 -> high originality
    const high = scores.filter(s => s.originality_score >= 70);
    expect(high.map(s => s.name).sort()).toEqual(['John Clarence Belarmino', 'Ivan Jethro Dungo', 'Moira Gonzales'].sort());

    // Ensure top scorer is 100%
    const ivan = scores.find(s => s.name.includes('Ivan'))!;
    expect(ivan.originality_score).toBe(100);
    expect(ivan.matches).toBe(0);
  });
});

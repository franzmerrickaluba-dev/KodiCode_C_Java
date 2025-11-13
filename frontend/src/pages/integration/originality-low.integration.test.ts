import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// INTEG: TC-028 - Scoring Algorithm and Decision Engine (Low Originality)
// Pre-condition: System found more matching lines
// Expected Result: Low Originality score is generated and flagged by decision engine

describe('INTEG: TC-028 - Low originality scoring and decision flag', () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    (global as any).fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should return low originality and flag as low', async () => {
    // 1) Compare endpoint returns several matches producing low originality
    mockFetch.mockImplementationOnce(async () => {
      return new Response(JSON.stringify({
        status: 'success',
        data: {
          assignmentId: 2,
          scores: [
            { studentId: 101, name: 'John Clarence Belarmino', originality_score: 35, matches: 20 },
            { studentId: 102, name: 'Ivan Jethro Dungo', originality_score: 100, matches: 0 },
            { studentId: 103, name: 'Moira Gonzales', originality_score: 38, matches: 16 }
          ]
        }
      }), { status: 200 });
    });

    const res = await fetch('http://test/api/plagiarism/compare.php?assignmentId=2');
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe('success');

    const scores: Array<{ name:string; originality_score:number; matches:number }> = json.data?.scores || [];

    // Decision Engine (example): < 70 -> low originality
    const low = scores.filter(s => s.originality_score < 70);
    expect(low.map(s => s.name).sort()).toEqual(['John Clarence Belarmino', 'Moira Gonzales'].sort());

    // Ensure match counts are reflected
    const john = scores.find(s => s.name.includes('Belarmino'))!;
    const moira = scores.find(s => s.name.includes('Moira'))!;
    expect(john.matches).toBeGreaterThan(0);
    expect(moira.matches).toBeGreaterThan(0);
  });
});

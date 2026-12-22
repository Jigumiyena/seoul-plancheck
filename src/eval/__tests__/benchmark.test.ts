import { describe, expect, it } from 'vitest';
import { runEvaluation } from '../benchmark';
import { EVAL_COUNTS_BY_GROUP, EVAL_ITINERARIES } from '../../data/evalItineraries';

describe('55-itinerary public evaluation', () => {
  const result = runEvaluation();

  it('contains exactly 55 hand-verified itineraries in the eight published groups', () => {
    expect(EVAL_ITINERARIES).toHaveLength(55);
    expect(EVAL_COUNTS_BY_GROUP).toEqual({
      valid: 8,
      'closure-holiday': 8,
      hours: 6,
      'bukchon-window': 4,
      'overlap-transfer': 6,
      'backup-failure': 4,
      'data-gap': 4,
      'v3-places': 15,
    });
  });

  it('v2 whole-day check matches the human answer key on all 55 itineraries', () => {
    const failures = result.cases.filter((item) => !item.v2.correct);
    if (failures.length > 0) {
      console.log(
        'V2 mismatches:',
        JSON.stringify(
          failures.map((item) => ({
            id: item.id,
            title: item.title,
            expected: item.expected.issues,
            predicted: item.v2.issues,
            verdict: item.v2.verdict,
            missed: item.v2.missedIssues,
            extra: item.v2.extraIssues,
          })),
          null,
          2,
        ),
      );
    }
    expect(failures).toHaveLength(0);
    expect(result.v2.verdictCorrect).toBe(55);
    expect(result.v2.missedIssueCount).toBe(0);
    expect(result.v2.extraIssueCount).toBe(0);
  });

  it('v1 single-place baseline misses overlap, transfer-buffer, backup and data-gap conflicts', () => {
    console.table(
      result.cases.map((item) => ({
        id: item.id,
        expected: item.expected.issues.join(',') || 'valid',
        v1: item.v1.issues.join(',') || 'valid',
        v2: item.v2.issues.join(',') || 'valid',
      })),
    );
    console.log(
      `v1 verdict accuracy: ${result.v1.verdictCorrect}/${result.total} (${(result.v1.verdictAccuracy * 100).toFixed(1)}%) · missed issue units ${result.v1.missedIssueCount}/${result.v1.expectedIssueCount}`,
    );
    console.log(
      `v2 verdict accuracy: ${result.v2.verdictCorrect}/${result.total} (${(result.v2.verdictAccuracy * 100).toFixed(1)}%) · missed issue units ${result.v2.missedIssueCount}/${result.v2.expectedIssueCount}`,
    );
    expect(result.v1.verdictCorrect).toBe(44);
    expect(result.v1.missedIssueCount).toBeGreaterThan(0);
    expect(result.v1.missedConflictCases).toBeGreaterThan(0);
    // The 6 overlap/transfer cases + 3 data-gap cases (v2) + 2 data-note cases (v3) are wrongly cleared by the single-place check.
    expect(result.v1.missedConflictCases).toBe(11);
    expect(result.v1.missedIssueCount).toBe(18);
  });
});

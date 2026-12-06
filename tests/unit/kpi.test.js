import { describe, expect, it } from 'vitest';
import { parseKpiCsv } from '../../server/domain/kpi.js';

describe('parseKpiCsv', () => {
  it('parses quoted fields, escaped quotes, and ordinary unquoted rows', () => {
    const result = parseKpiCsv('kpiId,value,measuredAt,note\n"kpi-1","10","2026-12-01","Ward, north"\nkpi-1,0,,plain', ['kpi-1']);

    expect(result.errors).toEqual([]);
    expect(result.readings.map(({ kpiId, value, note }) => ({ kpiId, value, note }))).toEqual([
      { kpiId: 'kpi-1', value: 10, note: 'Ward, north' },
      { kpiId: 'kpi-1', value: 0, note: 'plain' },
    ]);
  });

  it('keeps original source row numbers and rejects blank values while allowing zero', () => {
    const result = parseKpiCsv('kpiId,value\n\nkpi-1,\nkpi-1,0', ['kpi-1']);

    expect(result.errors).toEqual([{ row: 3, error: 'Invalid numeric value' }]);
    expect(result.readings).toHaveLength(1);
    expect(result.readings[0]).toMatchObject({ row: 4, value: 0 });
  });

  it('reports an unfinished quoted record instead of swallowing later rows', () => {
    const result = parseKpiCsv('kpi-1,10,"unfinished\nkpi-1,20,complete', ['kpi-1']);

    expect(result.readings).toEqual([]);
    expect(result.errors).toEqual([{ row: 1, error: 'Unterminated quoted field' }]);
  });
});

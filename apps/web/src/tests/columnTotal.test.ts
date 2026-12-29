import { describe, it } from 'node:test';
import assert from 'node:assert';
import { ALL_METRICS, columnTotal } from '../lib/metrics.js';

const metric = (type: string) => ALL_METRICS.find((item) => item.type === type)!;
const total = (type: string, values: unknown[]) =>
  columnTotal(metric(type), values.map((value) => (value === undefined ? undefined : { [metric(type).id]: value })));

describe('Totals under the month table', () => {
  it('adds amounts and minutes, skipping days without an entry', () => {
    assert.equal(total('count', [6.5, undefined, 7, null, 0]), 13.5);
    assert.equal(total('duration_minutes', [50, 40]), 90);
    assert.equal(total('count', [0.1, 0.2]), 0.3);
  });

  it('counts the days answered yes', () => {
    assert.equal(total('boolean', [true, false, true]), 2);
  });

  it('leaves text and empty columns blank', () => {
    assert.equal(total('text', ['abc']), null);
    assert.equal(total('count', [undefined, null]), null);
  });
});

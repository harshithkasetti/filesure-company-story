import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import raw from '../src/data/filings.json?raw';
import { loadStory } from '../src/domain/pipeline';
import { growth, parseDate, toRupees } from '../src/domain/values';
import App from '../src/ui/App';

const asOf = new Date(2026, 11, 31);
const load = (t = raw) => { const r = loadStory(t, asOf); if (!r.ok) throw new Error(r.error); return r.story; };
const story = load();
const year = (fy: string) => story.years.find((y) => y.fy === fy)!;

describe('values', () => {
  it('parses both formats and rejects impossible dates', () => {
    expect(parseDate('29/10/2019')).toEqual(parseDate('2019-10-29'));
    expect(parseDate('2019-02-30')).toBeNull();
  });
  it('converts units without guessing', () => {
    expect(toRupees(6.38, 'crores')).toBe(63_800_000);
    expect(toRupees(1840000, 'rupees')).toBe(1_840_000);
    expect(toRupees(1, 'millions')).toBeNull();
  });
  it('handles zero and negative bases', () => {
    expect(growth(1, 0)).toBe('Not meaningful');
    expect(growth(1, -1)).toBe('Turned profitable');
    expect(growth(-1, 1)).toBe('Turned to loss');
  });
});
describe('supplied filings', () => {
  it('deduplicates and keeps the source rows', () => { expect(story.rows).toHaveLength(19); expect(story.unique).toHaveLength(18); });
  it('uses the revision', () => { expect(year('2021-22').filing?.id).toBe('S1171'); expect(year('2021-22').revenue).toBe(41_290_000); });
  it('leaves the missing year empty', () => { expect(year('2020-21').revenue).toBeNull(); expect(year('2021-22').revGrowth).toBe('Not comparable'); });
  it('keeps the suspect figure as reported', () => { expect(year('2023-24').revenue).toBe(891_000); expect(year('2023-24').suspect).toBe(true); });
  it('matches hand-checked latest figures', () => { expect(year('2024-25').revenue).toBe(112_460_000); expect(year('2024-25').margin).toBeCloseTo(9.097, 2); });
  it('raises the key alerts', () => {
    const t = story.alerts.map((a) => a.title).join('|');
    for (const s of ['unit error', 'before it was registered', '2020-21', 'revised', 'Duplicate', 'swing to a loss', 'Latest accounts']) expect(t).toContain(s);
  });
});
describe('bad input', () => {
  it('reports invalid JSON', () => expect(loadStory('{').ok).toBe(false));
  it('isolates invalid records', () => {
    const s = load(JSON.stringify({ filings: [null, { id: 'A', form: 'Accounts', filed: '2020-01-01', financial_year: '2019-20', unit: 'usd' }, { id: 'B', form: 'Other', filed: 'x' }] }));
    expect(s.rejected).toHaveLength(3);
  });
  it('renders real, empty and broken data', () => {
    for (const t of [raw, '{"filings":[]}', '{']) expect(renderToString(<App result={loadStory(t, asOf)} />).length).toBeGreaterThan(20);
  });
});

describe('corrected behaviour', () => {
  const acc = (id: string, over: object = {}) => ({ id, form: 'Accounts', filed: '2021-10-01', financial_year: '2020-21', unit: 'lakhs', revenue: 10, profit: 1, ...over });
  const run = (...filings: object[]) => load(JSON.stringify({ filings }));
  const find = (s: ReturnType<typeof load>, t: string) => s.alerts.find((a) => a.title.includes(t));
  it('treats loan chronology as needing verification', () => {
    const a = find(story, 'before it was registered');
    expect(a?.status).toBe('Requires verification');
    expect(a?.ids).toEqual(['S1190', 'S1102']);
    expect(a?.why).toContain('same loan');
  });
  it.each([{ revenue: undefined }, { revenue: 'x' }, { revenue: -1 }, { profit: null }])('excludes invalid accounts %o', (over) => {
    const s = run(acc('BAD', over));
    expect(s.rejected[0].reason).toMatch(/revenue|profit/);
    expect(s.years[0].revenue).toBeNull();
    expect(find(s, 'could not be read')?.status).toBe('Requires verification');
    expect(find(s, 'could not be used')?.what).toContain('BAD');
  });
  it('keeps reported zeros', () => { const y = run(acc('Z', { revenue: 0, profit: 0 })).years[0]; expect([y.revenue, y.profit, y.margin]).toEqual([0, 0, null]); });
  it('says when a later filing was excluded', () => expect(find(run(acc('A'), acc('B', { filed: '2021-12-01', profit: 'x' })), 'was excluded')?.ids).toEqual(['A', 'B']));
  it('does not call an unmarked second filing a revision', () => expect(find(run(acc('A'), acc('B', { filed: '2021-12-01', revenue: 11 })), 'two differing')?.status).toBe('Requires verification'));
  it('flags only the large date-order break', () => expect(find(story, 'filing-ID order')?.ids).toEqual(['S1190']));
  it('covers duplicate S1081 and preserves source values', () => {
    expect(find(story, 'Duplicate')?.ids).toEqual(['S1081']);
    expect(story.rows.filter((r) => r.id === 'S1081').map((r) => r.filed).sort()).toEqual(['2019-10-29', '29/10/2019']);
    expect(story.rows.find((r) => r.id === 'S1239')?.raw.revenue).toBe(8.91);
  });
  it('computes every year as hand-checked', () => {
    expect(story.years.map((y) => y.margin === null ? null : Number(y.margin.toFixed(2)))).toEqual([-16.85, 4.25, 8.48, -11.4, null, 7.22, 8.46, 8.64, 9.1]);
    expect(story.years.map((y) => y.revGrowth)).toEqual(['Not comparable', '+423.9%', '+122.7%', '-7.6%', 'Not comparable', 'Not comparable', '+54.5%', '-98.6%', '+12,521.8%']);
  });
});

import { differenceInCalendarDays as days } from 'date-fns';
import { day, money, pct, toRupees } from './values';
import type { Alert, Filing, Rejected, Year } from './types';

export function detect(rows: Filing[], unique: Filing[], years: Year[], rejected: Rejected[], asOf: Date): Alert[] {
  const out: Alert[] = [];
  const add = (severity: Alert['severity'], status: Alert['status'], title: string, ids: string[], what: string, why: string, handled: string) =>
    out.push({ severity, status, title, ids, what, why, handled });
  const ids = (l: (Filing | undefined)[]) => l.flatMap((f) => (f ? [f.id] : []));

  years.forEach((y, i) => {
    const a = years[i - 1]?.revenue, b = y.revenue, c = years[i + 1]?.revenue;
    const near = (x: number, ref: number) => x / ref > 0.4 && x / ref < 2.5;
    if (a && b && c && b < a / 10 && b < c / 10) {
      y.suspect = true;
      const hint = y.filing?.raw.unit === 'lakhs' && near(b * 100, a) && near(b * 100, c)
        ? ` If the figure were in crores it would be ${money(b * 100)}, in line with neighbouring years. This is an inference, not a correction.` : '';
      add('High', 'Requires verification', `FY ${y.fy}: possible unit error`, ids([years[i - 1].filing, y.filing, years[i + 1].filing]),
        `Revenue is reported as ${money(b)}, between ${money(a)} and ${money(c)}.${hint}`,
        'Trend and growth figures around this year may be badly distorted.', 'Shown exactly as reported and marked on charts, tables and growth figures.');
    }
    const excluded = rejected.filter((r) => r.fy === y.fy);
    if (!y.filing) add('Medium', 'Requires verification', excluded.length ? `FY ${y.fy} accounts could not be used` : `FY ${y.fy} accounts not in this file`, ids([years[i - 1]?.filing, years[i + 1]?.filing]),
      excluded.length ? excluded.map((r) => `${r.id}: ${r.reason}`).join('; ') : 'No accounts record exists for this year.', 'The trend has a break. Absence here does not prove nothing was filed.', 'Shown as a gap, never zero. No growth is calculated across it.');
    if (y.filing && excluded.length) add('High', 'Requires verification', `FY ${y.fy}: a filing was excluded`, [y.filing.id, ...excluded.map((r) => r.id)],
      excluded.map((r) => `${r.id}: ${r.reason}`).join('; '), 'The excluded record may be a later revision.', `Figures come from ${y.filing.id}.`);
    const prev = years[i - 1]?.profit;
    if (y.profit !== null && y.profit < 0 && prev != null && prev > 0) add('Medium', 'Requires verification', `FY ${y.fy}: swing to a loss`, ids([years[i - 1].filing, y.filing]),
      `Profit moved from ${money(prev)} to ${money(y.profit)}; margin ${pct(y.margin)}.`, 'An unusual movement that the filings alone do not explain.', 'Reported as filed. Review the notes to the accounts.');
  });
  const born = unique.find((f) => f.form === 'Incorporation');
  const bornFy = born ? born.date.getFullYear() - (born.date.getMonth() < 3 ? 1 : 0) : null;
  if (bornFy === Number(years[0]?.fy.slice(0, 4)) && years[0]?.revenue && years[1]?.revenue && years[1].revenue > years[0].revenue * 3)
    add('Info', 'Requires verification', 'Large early growth from a small base', ids([years[0].filing, years[1].filing]),
      `FY ${years[1].fy} revenue is over three times FY ${years[0].fy}.`, 'The first year may cover only part of a year after incorporation.', 'Calculated as filed; read with caution.');

  rows.filter((f) => f.status === 'Duplicate copy').forEach((d) => {
    const k = unique.find((u) => u.id === d.id);
    add('Info', 'Handled', `Duplicate filing ${d.id}`, [d.id], `The same record appears twice, dated "${k?.filed}" and "${d.filed}".`,
      'Counting both would inflate filing counts and totals.', 'Counted once. Both source rows remain in the register.');
  });
  [...new Set(unique.map((f) => f.id))].filter((id) => unique.filter((f) => f.id === id).length > 1).forEach((id) =>
    add('High', 'Confirmed inconsistency', `Conflicting records share ID ${id}`, [id], 'The same ID carries different content.', 'It is unclear which is authentic.', 'Both kept; for accounts the later one is used.'));
  unique.filter((f) => f.status === 'Revision in use').forEach((f) => {
    const old = unique.find((o) => o.fy === f.fy && o.status === 'Superseded');
    if (!old) return;
    const v = (x: Filing, k: string) => money(toRupees(x.raw[k], x.raw.unit));
    const marked = typeof f.raw.note === 'string' && /revis/i.test(f.raw.note);
    add('Medium', marked ? 'Handled' : 'Requires verification', marked ? `FY ${f.fy} accounts were revised` : `FY ${f.fy} has two differing accounts filings`, [old.id, f.id],
      `Revenue ${v(old, 'revenue')} → ${v(f, 'revenue')}; profit ${v(old, 'profit')} → ${v(f, 'profit')}.`,
      'Earlier copies of these figures are out of date.', `The later filing, ${f.id}, is used. The original stays in the history.`);
  });

  const registered = unique.filter((f) => f.form === 'Loan registered');
  unique.filter((f) => f.form === 'Loan repaid').forEach((p) => {
    const match = registered.filter((r) => r.raw.lender === p.raw.lender && r.raw.amount_inr === p.raw.amount_inr);
    if (match.length && match.every((r) => r.date > p.date)) add('High', 'Requires verification', 'Loan repaid before it was registered', [p.id, match[0].id],
      `Repayment is dated ${day(p.date)}, ${days(match[0].date, p.date)} days before registration on ${day(match[0].date)}.`,
      'The lender and amount match, but the file has no loan reference showing these are the same loan. A date may be wrong, or an earlier loan may be missing.', 'Both dates kept unchanged. No outstanding balance is inferred.');
  });

  const byId = [...unique].sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  const odd = byId.filter((f, i) => i > 0 && days(byId[i - 1].date, f.date) > 180);
  if (odd.length) add('Info', 'Requires verification', 'Dates out of filing-ID order', odd.map((f) => f.id),
    'Each is dated more than six months before the filing with the preceding ID.', 'If IDs are issued in sequence, a date may be wrong.', 'Events are ordered by date as filed.');

  const returns = new Set(unique.filter((f) => f.form === 'Annual return').map((f) => f.fy));
  const noReturn = years.filter((y) => !returns.has(y.fy)).map((y) => y.fy);
  if (noReturn.length) add('Info', 'Requires verification', 'Annual returns not in this file', [],
    `None for FY ${noReturn.join(', ')}.`, 'Shareholder changes in those years cannot be seen.', 'No shareholder counts are filled in.');
  const last = years.at(-1);
  if (last) {
    // A year ending 31 March is treated as expected from December of that year.
    const expected = asOf.getFullYear() - (asOf.getMonth() >= 11 ? 1 : 2);
    if (Number(last.fy.slice(0, 4)) < expected) add('Medium', 'Requires verification', 'Latest accounts may be missing', ids([last.filing]),
      `The newest accounts here are for FY ${last.fy}.`, 'The picture may be out of date, or this may be an older extract.', 'The latest available year is labelled as such.');
  }
  if (rejected.length) add('High', 'Requires verification', `${rejected.length} record(s) could not be read`, rejected.map((r) => r.id),
    rejected.map((r) => `Row ${r.row}: ${r.reason}`).join('; '), 'Their information is missing from every view.', 'Excluded from all calculations and views. The source file is unchanged.');
  const rank = { High: 0, Medium: 1, Info: 2 };
  return out.sort((a, b) => rank[a.severity] - rank[b.severity]);
}

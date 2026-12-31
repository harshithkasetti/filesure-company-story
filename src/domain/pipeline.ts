import { detect } from './anomalies';
import { growth, parseDate, toRupees } from './values';
import type { Filing, Rejected, Result, Year } from './types';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null);
const REQUIRED: Record<string, string[]> = {
  Incorporation: ['directors', 'capital_inr'], Accounts: ['financial_year', 'unit'], 'Annual return': ['financial_year', 'shareholders'],
  'Share allotment': ['shares', 'raised_inr'], 'Loan registered': ['lender', 'amount_inr'], 'Loan repaid': ['lender', 'amount_inr'],
  'Director joined': ['name'], 'Director left': ['name'],
};
export const fyStart = (fy: string) => Number(fy.slice(0, 4));
export const fyLabel = (y: number) => `${y}-${String((y + 1) % 100).padStart(2, '0')}`;
const signature = (f: Filing) => JSON.stringify(Object.entries({ ...f.raw, filed: f.date.getTime() }).sort(([a], [b]) => a.localeCompare(b)));

export function loadStory(text: string, asOf = new Date()): Result {
  let data: unknown;
  try { data = JSON.parse(text); } catch { return { ok: false, error: 'The filings file is not valid JSON. Check the file and reload.' }; }
  if (!isObj(data) || !Array.isArray(data.filings)) return { ok: false, error: 'The file needs a "filings" list.' };

  const rows: Filing[] = [], rejected: Rejected[] = [];
  data.filings.forEach((raw: unknown, i) => {
    const reject = (reason: string, id = 'no ID') => rejected.push({ row: i + 1, id, reason, fy: isObj(raw) ? str(raw.financial_year) : null });
    if (!isObj(raw)) return reject('Record is not an object');
    const id = str(raw.id), form = str(raw.form), filed = str(raw.filed);
    if (!id || !form || !filed) return reject('Missing id, form or filing date', id ?? undefined);
    const date = parseDate(filed);
    if (!date) return reject(`Invalid date "${filed}"`, id);
    const missing = (REQUIRED[form] ?? []).filter((k) => raw[k] === undefined || raw[k] === null);
    if (missing.length) return reject(`Missing ${missing.join(', ')}`, id);
    const fy = str(raw.financial_year);
    if (form === 'Accounts') {
      if (!fy || !/^\d{4}-\d{2}$/.test(fy) || fy !== fyLabel(fyStart(fy))) return reject('Invalid financial year', id);
      if (toRupees(0, raw.unit) === null) return reject(`Unsupported unit "${String(raw.unit)}"`, id);
    }
    if (form === 'Accounts') {
      // Zero revenue and zero or negative profit are valid reported values.
      const bad = ['revenue', 'profit'].filter((k) => {
        const v = toRupees(raw[k], raw.unit);
        return v === null || (k === 'revenue' && v < 0);
      });
      if (bad.length) return reject(`Missing or invalid ${bad.join(' and ')} for FY ${fy}`, id);
    }
    rows.push({ row: i + 1, id, form, filed, date, fy, raw, status: 'Used' });
  });

  const seen = new Set<string>();
  const unique: Filing[] = [];
  // ISO-dated copies go first so they are the ones kept.
  [...rows].sort((a, b) => Number(a.filed.includes('/')) - Number(b.filed.includes('/'))).forEach((f) => {
    const key = signature(f);
    if (seen.has(key)) f.status = 'Duplicate copy';
    else { seen.add(key); unique.push(f); }
  });
  unique.sort((a, b) => a.date.getTime() - b.date.getTime() || a.id.localeCompare(b.id));

  const chosen = new Map<string, Filing>();
  unique.filter((f) => f.form === 'Accounts').forEach((f) => {
    const old = chosen.get(f.fy!);
    if (old) { old.status = 'Superseded'; f.status = 'Revision in use'; }
    chosen.set(f.fy!, f);
  });

  const excludedFys = rejected.flatMap((r) => (r.fy && /^\d{4}-\d{2}$/.test(r.fy) && r.fy === fyLabel(fyStart(r.fy)) ? [r.fy] : []));
  const starts = [...chosen.keys(), ...excludedFys].map(fyStart);
  const years: Year[] = [];
  if (starts.length) for (let y = Math.min(...starts); y <= Math.max(...starts); y++) {
    const filing = chosen.get(fyLabel(y));
    const revenue = filing ? toRupees(filing.raw.revenue, filing.raw.unit) : null;
    const profit = filing ? toRupees(filing.raw.profit, filing.raw.unit) : null;
    const prev = years.at(-1);
    years.push({ fy: fyLabel(y), filing, revenue, profit, suspect: false,
      margin: revenue && profit !== null ? (profit / revenue) * 100 : null,
      revGrowth: growth(revenue, prev?.revenue), profitGrowth: growth(profit, prev?.profit) });
  }
  const alerts = detect(rows, unique, years, rejected, asOf);
  return { ok: true, story: { company: str(data.company) ?? 'Unnamed company', note: str(data.note) ?? '', rows, unique, years, alerts, rejected } };
}

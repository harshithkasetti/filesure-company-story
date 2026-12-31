import { format, isValid, parse } from 'date-fns';
export const UNITS: Record<string, number> = { rupees: 1, lakhs: 1e5, crores: 1e7 };
export function parseDate(s: string): Date | null {
  const f = /^\d{4}-\d{2}-\d{2}$/.test(s) ? 'yyyy-MM-dd' : /^\d{2}\/\d{2}\/\d{4}$/.test(s) ? 'dd/MM/yyyy' : null;
  if (!f) return null;
  const d = parse(s, f, new Date(2000, 0, 1));
  return isValid(d) ? d : null;
}
/** Whole rupees. Returns null for unknown units or non-numbers, never a guess. */
export function toRupees(v: unknown, unit: unknown): number | null {
  if (typeof v !== 'number' || !Number.isFinite(v) || typeof unit !== 'string' || !Object.hasOwn(UNITS, unit)) return null;
  return Math.round(v * UNITS[unit]);
}
export const day = (d: Date) => format(d, 'd MMM yyyy');
export function money(r: number | null): string {
  if (r === null) return 'Not available';
  const a = Math.abs(r), n = (x: number) => x.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  const s = a >= 1e7 ? `${n(a / 1e7)} crore` : a >= 1e5 ? `${n(a / 1e5)} lakh` : n(a);
  return `${r < 0 ? '−' : ''}₹${s}`;
}
export const pct = (v: number | null) => (v === null ? 'Not available' : `${v.toFixed(2)}%`);
export function growth(now: number | null, before: number | null | undefined): string {
  if (now === null || before === null || before === undefined) return 'Not comparable';
  if (before <= 0) return before < 0 && now > 0 ? 'Turned profitable' : 'Not meaningful';
  if (now < 0) return 'Turned to loss';
  const g = ((now - before) / before) * 100;
  return `${g > 0 ? '+' : ''}${g.toLocaleString('en-IN', { maximumFractionDigits: 1 })}%`;
}

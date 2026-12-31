import { useState } from 'react';
import { BadgeCheck, Building2, FileText, Landmark, PieChart, Search, UserMinus, UserPlus, Users } from 'lucide-react';
import { day, money, toRupees } from '../domain/values';
import type { Filing } from '../domain/types';

const ICONS: Record<string, typeof FileText> = { Incorporation: Building2, Accounts: FileText, 'Annual return': Users, 'Share allotment': PieChart, 'Loan registered': Landmark, 'Loan repaid': BadgeCheck, 'Director joined': UserPlus, 'Director left': UserMinus };
export function FormIcon({ form }: { form: string }) {
  const Icon = ICONS[form] ?? FileText;
  return <span className="grid size-8 shrink-0 place-items-center rounded-full border border-line bg-white text-teal"><Icon size={15} aria-hidden /></span>;
}
export const Status = ({ s }: { s: Filing['status'] }) => <span className={`badge ${s === 'Used' ? 'border-line text-muted' : s === 'Revision in use' ? 'border-teal text-teal' : 'border-amber text-amber'}`}>{s}</span>;
export function describe(f: Filing): string {
  const r = f.raw, inr = (v: unknown) => money(typeof v === 'number' ? v : null);
  switch (f.form) {
    case 'Incorporation': return `Initial capital ${inr(r.capital_inr)}; directors ${Array.isArray(r.directors) ? r.directors.join(', ') : 'not listed'}`;
    case 'Accounts': return `FY ${f.fy}: revenue ${money(toRupees(r.revenue, r.unit))}, profit ${money(toRupees(r.profit, r.unit))} (reported ${String(r.revenue ?? 'n/a')} and ${String(r.profit ?? 'n/a')} ${String(r.unit)})`;
    case 'Annual return': return `${String(r.shareholders)} shareholders`;
    case 'Share allotment': return `${Number(r.shares).toLocaleString('en-IN')} shares, raised ${inr(r.raised_inr)}`;
    case 'Loan registered': case 'Loan repaid': return `${inr(r.amount_inr)}, ${String(r.lender)}`;
    case 'Director joined': case 'Director left': return String(r.name);
    default: return 'Unrecognised form type; see the source record';
  }
}
function FormFilter({ rows, value, set }: { rows: Filing[]; value: string; set: (v: string) => void }) {
  return <select className="field" aria-label="Filter by form type" value={value} onChange={(e) => set(e.target.value)}>
    <option value="">All types</option>{[...new Set(rows.map((f) => f.form))].map((x) => <option key={x}>{x}</option>)}</select>;
}
export function Timeline({ items }: { items: Filing[] }) {
  const [form, setForm] = useState('');
  const list = items.filter((f) => !form || f.form === form);
  return <>
    <FormFilter rows={items} value={form} set={setForm} />
    <ol className="mt-4">
      {list.map((f, i) => <li key={f.row}>
        {list[i - 1]?.date.getFullYear() !== f.date.getFullYear() && <h3 className="pb-2 pt-4 text-lg font-semibold">{f.date.getFullYear()}</h3>}
        <div className="relative flex gap-3 pb-3 before:absolute before:bottom-0 before:left-4 before:top-8 before:w-px before:bg-line">
          <FormIcon form={f.form} />
          <details className="min-w-0 flex-1 rounded-lg border border-line bg-white">
            <summary className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-x-3 px-3 py-2 text-sm hover:text-teal">
              <b>{f.form}{f.fy && `, FY ${f.fy}`}</b><span className="text-muted">Filed {day(f.date)}</span></summary>
            <div className="border-t border-line px-3 py-3 text-sm"><p>{describe(f)}</p><p className="mt-1 text-muted">Filing {f.id}, source date “{f.filed}”</p><Status s={f.status} /></div>
          </details>
        </div></li>)}
    </ol></>;
}
export function Register({ rows }: { rows: Filing[] }) {
  const [q, setQ] = useState(''), [form, setForm] = useState(''), [sort, setSort] = useState('date'), [limit, setLimit] = useState(25);
  const list = rows.filter((f) => (!form || f.form === form) && `${f.id} ${f.form} ${f.fy} ${f.filed} ${f.status} ${describe(f)}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => sort === 'id' ? a.id.localeCompare(b.id) : sort === 'new' ? b.date.getTime() - a.date.getTime() : a.date.getTime() - b.date.getTime());
  return <>
    <div className="flex flex-wrap gap-2">
      <label className="field flex grow items-center gap-2"><Search size={16} aria-hidden /><input className="min-w-0 flex-1 outline-none" placeholder="Search filings" aria-label="Search filings" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <FormFilter rows={rows} value={form} set={setForm} />
      <select className="field" aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}><option value="date">Oldest first</option><option value="new">Newest first</option><option value="id">Filing ID</option></select>
    </div>
    <p className="mt-3 text-sm text-muted" aria-live="polite">{list.length} of {rows.length} source records</p>
    <div className="card mt-2 !p-0">
      <div aria-hidden className="hidden gap-3 border-b border-line bg-paper px-4 py-2 text-xs font-semibold md:grid md:grid-cols-[4rem_10rem_6.5rem_4.5rem_1fr_8rem]"><span>ID</span><span>Form</span><span>Filed</span><span>FY</span><span>Details</span><span>Status</span></div>
      <ul className="divide-y divide-line">
        {list.slice(0, limit).map((f) => <li key={f.row} className="grid grid-cols-2 gap-x-3 gap-y-1 px-4 py-3 text-sm md:grid-cols-[4rem_10rem_6.5rem_4.5rem_1fr_8rem]">
          <b>{f.id}</b><span>{f.form}</span><span>{day(f.date)}</span><span className="text-muted">{f.fy ?? 'No FY'}</span><span className="col-span-2 md:col-span-1">{describe(f)}</span><span><Status s={f.status} /></span></li>)}
        {!list.length && <li className="p-4 text-sm">No filings match. Clear the search or filter.</li>}
      </ul>
    </div>
    {list.length > limit && <button className="field mt-3" onClick={() => setLimit(limit + 25)}>Show more</button>}
  </>;
}

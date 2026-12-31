import { useEffect, useState } from 'react';
import { AlertTriangle, ChevronDown, Info, Menu } from 'lucide-react';
import Charts from './Charts';
import { FormIcon, Register, Timeline, describe } from './Records';
import { day, money, pct } from '../domain/values';
import type { Alert, Result, Year } from '../domain/types';

const NAV = [['overview', 'Overview'], ['financials', 'Financials'], ['insights', 'Data quality'], ['timeline', 'Timeline'], ['people', 'People and shares'], ['register', 'Filings']];
const SEVERITY = { High: 'border-loss text-loss', Medium: 'border-amber text-amber', Info: 'border-teal text-teal' };
const Section = ({ id, title, sub, children }: { id: string; title: string; sub: string; children: React.ReactNode }) =>
  <section id={id} className="py-8"><h2 className="text-xl font-semibold">{title}</h2><p className="mb-4 text-sm text-muted">{sub}</p>{children}</section>;

function useActive() {
  const [active, setActive] = useState('overview');
  useEffect(() => {
    const spy = () => setActive([...NAV].reverse().find(([id]) => (document.getElementById(id)?.getBoundingClientRect().top ?? 1e9) < 160)?.[0] ?? 'overview');
    window.addEventListener('scroll', spy, { passive: true });
    return () => window.removeEventListener('scroll', spy);
  }, []);
  return active;
}
function Quality({ alerts }: { alerts: Alert[] }) {
  const [only, setOnly] = useState('All');
  return <>
    <div className="mb-3 flex flex-wrap gap-2">{['All', 'High', 'Medium', 'Info'].map((s) =>
      <button key={s} aria-pressed={only === s} onClick={() => setOnly(s)} className={`field ${only === s ? '!border-navy !bg-navy text-white' : ''}`}>{s} ({alerts.filter((a) => s === 'All' || a.severity === s).length})</button>)}</div>
    <div className="grid gap-3">
      {alerts.filter((a) => only === 'All' || a.severity === only).map((a) => <details key={a.title} open={a.severity === 'High'} className="group card !p-0">
        <summary className="flex cursor-pointer list-none items-start gap-3 p-4">
          <span className={SEVERITY[a.severity]}>{a.severity === 'Info' ? <Info size={18} /> : <AlertTriangle size={18} />}</span>
          <span className="min-w-0 flex-1"><b className="block">{a.title}</b>
            <span className="mt-1 flex flex-wrap gap-1.5"><span className={`badge ${SEVERITY[a.severity]}`}>{a.severity}</span><span className="badge border-line">{a.status}</span>
              {a.ids.map((id) => <span key={id} className="badge border-line bg-paper">{id}</span>)}</span></span>
          <ChevronDown size={18} className="group-open:rotate-180" aria-hidden /></summary>
        <dl className="grid gap-4 border-t border-line p-4 text-sm md:grid-cols-3">
          {[['What happened', a.what], ['Why it matters', a.why], ['How it’s handled', a.handled]].map(([k, v]) => <div key={k}><dt className="font-semibold">{k}</dt><dd className="mt-1 break-words">{v}</dd></div>)}
        </dl></details>)}
      {!alerts.some((a) => only === 'All' || a.severity === only) && <p className="card text-sm">No findings at this severity.</p>}
    </div></>;
}
function Table({ years }: { years: Year[] }) {
  const rows = years.map((y, i) => ({ y, warn: y.suspect || !!years[i - 1]?.suspect,
    basis: !y.filing ? 'No usable accounts' : y.suspect ? `Verify ${y.filing.id}` : `${y.filing.status === 'Revision in use' ? 'Revised' : 'Filed'} ${y.filing.id}`,
    cells: [['Revenue', money(y.revenue)], ['Revenue growth', y.revGrowth], ['Profit', money(y.profit)], ['Profit growth', y.profitGrowth], ['Margin', pct(y.margin)]] }));
  const tone = (k: string, warn: boolean) => (warn && k.includes('growth') ? 'text-amber' : '');
  const mark = (k: string, warn: boolean) => (warn && k.includes('growth') ? ' ⚠' : '');
  return <>
    <div className="card mt-4 hidden overflow-x-auto !p-0 md:block"><table className="w-full whitespace-nowrap text-right text-sm">
      <thead className="bg-paper text-xs"><tr><th className="p-3 text-left">Year</th>{rows[0].cells.map(([k]) => <th key={k} className="p-3">{k}</th>)}<th className="p-3">Basis</th></tr></thead>
      <tbody>{rows.map(({ y, warn, basis, cells }) => <tr key={y.fy} className={`border-t border-line ${y.suspect ? 'bg-amber/10' : ''}`}><th className="p-3 text-left">FY {y.fy}</th>
        {cells.map(([k, v]) => <td key={k} className={`p-3 ${tone(k, warn)}`}>{v}{mark(k, warn)}</td>)}<td className="p-3 text-muted">{basis}</td></tr>)}</tbody></table></div>
    <ul className="mt-4 grid gap-3 md:hidden">{rows.map(({ y, warn, basis, cells }) => <li key={y.fy} className={`card ${y.suspect ? '!border-amber' : ''}`}>
      <p className="flex justify-between gap-2"><b>FY {y.fy}</b><span className="text-xs text-muted">{basis}</span></p>
      <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">{cells.map(([k, v]) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className={tone(k, warn)}>{v}{mark(k, warn)}</dd></div>)}</dl></li>)}</ul>
  </>;
}
export default function App({ result }: { result: Result }) {
  const [open, setOpen] = useState(false);
  const active = useActive();
  if (!result.ok) return <main className="card m-6"><h1 className="font-semibold">Unable to show this company</h1><p>{result.error}</p></main>;
  const { company, note, rows, unique, years, alerts } = result.story;
  if (!rows.length) return <main className="card m-6"><h1 className="font-semibold">{company}</h1><p>No readable filings. Add records to the data file.</p>{alerts.map((a) => <p key={a.title}>{a.what}</p>)}</main>;
  const inc = unique.find((f) => f.form === 'Incorporation');
  const at = [...years].reverse().findIndex((y) => y.filing);
  const last = at < 0 ? undefined : years[years.length - 1 - at];
  const fy = last ? `FY ${last.fy}` : 'No accounts';
  const max = Math.max(1, ...years.map((y) => y.revenue ?? 0));
  const people = unique.filter((f) => /Director|Incorporation/.test(f.form));
  const shares = unique.filter((f) => /Annual return|Share allotment/.test(f.form));
  const capital = inc?.raw.capital_inr;
  const distorted = !!last && (last.suspect || !!years[years.indexOf(last) - 1]?.suspect);
  const change = (g: string) => (!last ? '' : distorted ? '⚠ Year-on-year change needs verification' : `${g} on previous year`);
  const kpis = [['Revenue', money(last?.revenue ?? null), change(last?.revGrowth ?? '')],
    ['Profit', money(last?.profit ?? null), change(last?.profitGrowth ?? '')],
    ['Profit margin', pct(last?.margin ?? null), 'Profit ÷ revenue'], ['Unique filings', String(unique.length), `${rows.length} source records`]];
  return <>
    <header className="sticky top-[env(safe-area-inset-top,0px)] z-20 bg-navy text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between px-4">
        <b className="py-3">FileSure <span className="font-normal opacity-70">Company Story</span></b>
        <button className="p-3 md:hidden" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}><Menu size={20} /></button>
        <nav className={`${open ? 'flex' : 'hidden'} w-full flex-col md:flex md:w-auto md:flex-row`}>
          {NAV.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={active === id ? 'true' : undefined} onClick={() => setOpen(false)} className={`border-b-2 px-3 py-3 text-sm ${active === id ? 'border-white' : 'border-transparent opacity-75 hover:opacity-100'}`}>{label}</a>)}
        </nav>
      </div>
    </header>
    <main className="mx-auto max-w-6xl px-4 pb-10">
      <section id="overview" className="py-6">
        <div className="card">
          <div className="flex items-center gap-4">
            <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-lg bg-navy font-semibold text-white">{company.split(' ').slice(0, 2).map((w) => w[0]).join('')}</span>
            <div className="min-w-0"><h1 className="text-2xl font-semibold">{company}</h1>
              <p className="text-sm text-muted">{inc ? `Incorporation filed ${day(inc.date)}` : 'No incorporation record'}. {typeof capital === 'number' ? `Initial capital ${money(capital)}.` : ''} Latest accounts: {fy}.</p></div>
          </div>
          {note && <p className="mt-3 text-sm font-medium text-amber">Sample data: {note}</p>}
          <a className="mt-2 inline-block text-sm font-medium text-teal underline" href="#insights">{alerts.filter((a) => a.severity === 'High').length} high-priority findings need review</a>
        </div>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map(([k, v, s]) => <div key={k} className="card border-t-2 !border-t-teal"><dt className="text-sm text-muted">{k}{k !== 'Unique filings' && `, ${fy}`}</dt><dd className="mt-1 text-2xl font-semibold">{v}</dd><dd className="mt-1 text-xs text-muted">{s}</dd></div>)}
        </dl>
        <div className="card mt-3">
          <h2 className="font-semibold">Year by year</h2><p className="mb-3 text-xs text-muted">Bar length shows reported revenue.</p>
          <ol className="grid gap-2">{years.map((y) => <li key={y.fy} className="grid grid-cols-[5rem_1fr_6.5rem] items-center gap-2 text-sm sm:grid-cols-[6rem_1fr_7rem_7rem]">
            <b>FY {y.fy}</b>
            <span className={`h-3 rounded-sm ${y.filing ? 'bg-paper' : 'border border-dashed border-muted'}`}><span className={`block h-full rounded-sm ${y.suspect ? 'bg-amber' : 'bg-navy'}`} style={{ width: y.revenue ? `max(4px, ${(y.revenue / max) * 100}%)` : 0 }} /></span>
            <span className="text-right">{y.filing ? money(y.revenue) : 'No data'}</span>
            <span className={`col-start-2 text-xs sm:col-start-auto ${y.suspect ? 'text-amber' : (y.profit ?? 0) < 0 ? 'text-loss' : 'text-muted'}`}>{y.suspect ? 'Verify unit' : y.profit === null ? '' : y.profit < 0 ? 'Loss' : y.profit > 0 ? 'Profit' : 'Break-even'}</span></li>)}</ol>
        </div>
        <p className="mt-2 text-xs text-muted">Source: the supplied filings file. Figures are as filed, not independently verified.</p>
      </section>
      <Section id="financials" title="Financial performance" sub="Reported figures, with growth only between consecutive years.">
        {years.some((y) => y.filing) ? <><Charts years={years} /><Table years={years} /></> : <p className="card">No usable accounts filings, so there is nothing to chart.</p>}
      </Section>
      <Section id="insights" title="Data quality" sub={`${alerts.length} findings. A finding is a prompt to check, not proof of wrongdoing.`}><Quality alerts={alerts} /></Section>
      <Section id="timeline" title="Company timeline" sub="Ordered by filing date. Select an event for details."><Timeline items={unique} /></Section>
      <Section id="people" title="Directors and shareholders" sub="Filing dates shown. The file does not support ownership percentages or confirm current directors.">
        <div className="grid gap-4 md:grid-cols-2">{([['Directors', people], ['Shareholders and shares', shares]] as const).map(([t, list]) => <div key={t} className="card">
          <h3 className="font-semibold">{t}</h3>
          <ul className="divide-y divide-line">{list.map((f) => <li key={f.row} className="flex gap-3 py-3 text-sm"><FormIcon form={f.form} /><div className="min-w-0"><b>{f.form}</b><p>{describe(f)}</p><p className="text-xs text-muted">{day(f.date)}, filing {f.id}</p></div></li>)}</ul>
          {!list.length && <p className="py-3 text-sm">No records in this file.</p>}</div>)}</div>
      </Section>
      <Section id="register" title="Filing register" sub="Every readable source record, including duplicate and superseded ones."><Register rows={rows} /></Section>
    </main></>;
}

import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { money, pct } from '../domain/values';
import type { Year } from '../domain/types';

export default function Charts({ years }: { years: Year[] }) {
  const data = years.map((y) => ({ ...y, label: `${y.fy.slice(-2)}${y.suspect ? '*' : y.filing ? '' : ' –'}`,
    rev: y.revenue === null ? null : y.revenue / 1e5, pro: y.profit === null ? null : y.profit / 1e5 }));
  const axes = (unit: string) => [<CartesianGrid key="g" vertical={false} stroke="#e4dfd5" />,
    <XAxis key="x" dataKey="label" fontSize={11} interval={0} tickLine={false} />,
    <YAxis key="y" fontSize={11} width={42} tickLine={false} axisLine={false} label={{ value: unit, position: 'insideTopLeft', dy: -26, fontSize: 11 }} />,
    <ReferenceLine key="z" y={0} stroke="#5b6778" />];
  const tip = <Tooltip formatter={(v, n) => (n === 'Margin' ? pct(Number(v)) : money(Math.round(Number(v) * 1e5)))}
    labelFormatter={(_, p) => { const y: Year | undefined = p?.[0]?.payload; return y ? `FY ${y.fy}${y.suspect ? ' (verify unit)' : ''}` : ''; }} />;
  const bars = (key: 'rev' | 'pro', name: string) => (
    <BarChart data={data} margin={{ top: 30, right: 4 }}>{axes('₹ lakh')}{tip}
      <Bar dataKey={key} name={name} isAnimationActive={false} radius={[3, 3, 0, 0]} maxBarSize={56} minPointSize={2}>
        {data.map((d) => <Cell key={d.fy} fill={d.suspect ? '#d98a1f' : (d[key] ?? 0) < 0 ? '#b42318' : key === 'rev' ? '#12263f' : '#0f766e'} />)}
      </Bar></BarChart>);
  const chart = (title: string, sub: string, h: number, node: React.ReactElement, wide = '') => (
    <figure className={`card min-w-0 !px-3 ${wide}`}><figcaption className="mb-1 px-2"><b>{title}</b><span className="block text-xs text-muted">{sub}</span></figcaption>
      <ResponsiveContainer width="100%" height={h}>{node}</ResponsiveContainer></figure>);
  return <>
    <div className="grid gap-4 md:grid-cols-2">
      {chart('Revenue', 'By financial year, in ₹ lakh', 300, bars('rev', 'Revenue'), 'md:col-span-2')}
      {chart('Profit and loss', 'Losses fall below zero', 240, bars('pro', 'Profit'))}
      {chart('Profit margin', 'Profit as a share of revenue', 240, <LineChart data={data} margin={{ top: 30, right: 12 }}>{axes('%')}{tip}<Line dataKey="margin" name="Margin" stroke="#0f766e" strokeWidth={2.5} isAnimationActive={false} /></LineChart>)}
    </div>
    <p className="mt-2 text-xs text-muted">Axis shows the year in which each financial year ends. * Reported value needs verification. – No usable accounts.</p>
  </>;
}

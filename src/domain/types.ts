export interface Filing {
  row: number; id: string; form: string; filed: string; date: Date; fy: string | null;
  raw: Record<string, unknown>; status: 'Used' | 'Duplicate copy' | 'Superseded' | 'Revision in use';
}
export interface Year { fy: string; filing?: Filing; revenue: number | null; profit: number | null; margin: number | null; revGrowth: string; profitGrowth: string; suspect: boolean }
export interface Alert { severity: 'High' | 'Medium' | 'Info'; status: 'Confirmed inconsistency' | 'Requires verification' | 'Handled'; title: string; what: string; why: string; handled: string; ids: string[] }
export interface Rejected { row: number; id: string; reason: string; fy: string | null }
export interface Story { company: string; note: string; rows: Filing[]; unique: Filing[]; years: Year[]; alerts: Alert[]; rejected: Rejected[] }
export type Result = { ok: true; story: Story } | { ok: false; error: string };

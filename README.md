# FileSure: Company Story

Turns MCA-style filing records into a readable company story: financials, timeline, people, filings and data-quality findings.

> **Sample data.** Tarangini Packaging Private Limited and every figure in this project are made up.

## Features
- Company overview with latest revenue, profit and margin, and a year-by-year revenue view
- Revenue, profit/loss and margin charts, with a yearly comparison table
- Data-quality findings with severity, status, filing references and handling
- Expandable, filterable timeline
- Directors, shareholder counts and share allotment
- Searchable, filterable, sortable filing register
- Layouts for desktop, tablet and phone

## Tech stack
React 18, TypeScript, Vite 6, Tailwind CSS 4, Recharts, Lucide React, date-fns, Vitest.

## Getting started
You need Node.js (tested with version 22).

```bash
npm install
npm run dev      # development server, usually http://localhost:5173
npm test         # test suite
npm run build    # type check and production build into dist/
```

The build inlines the scripts and styles into `dist/index.html`. The Inter font loads from Google Fonts, with a system font as fallback.

## Deployment (Vercel)
Run `npx vercel` in this folder, or import the Git repository with the Vite preset (output directory `dist`). No environment variables or backend are needed.

## Project structure
```
src/
  data/filings.json   source data, never modified
  domain/
    types.ts          shared types
    values.ts         dates, units, formatting, growth
    pipeline.ts       validation, deduplication, revisions, yearly figures
    anomalies.ts      data-quality rules
  ui/
    App.tsx           page layout, overview, findings, table
    Charts.tsx        charts
    Records.tsx       timeline and filing register
tests/story.test.tsx
```

Data flow: parse → validate → deduplicate → resolve revisions → calculate → detect findings → display.

## Data handling
| Topic | Rule |
|---|---|
| Dates | `YYYY-MM-DD` and `DD/MM/YYYY`; impossible dates are rejected; the original text is kept |
| Money | Rupees, lakhs and crores are converted to whole rupees; unknown units are rejected |
| Invalid accounts | Missing or non-numeric revenue or profit, or negative revenue, excludes the record and lists the reason |
| Duplicates | Records identical after date normalisation are counted once; all source rows stay in the register |
| Revisions | For one financial year, the accounts filed later are used; the earlier filing is kept |
| Missing years | Shown as gaps, never zero |
| Margin | Profit ÷ revenue; unavailable when revenue is zero |
| Growth | Consecutive years only; losses are described in words where a percentage would mislead |

## Findings in the sample data
- **FY 2023-24 (S1239):** revenue of ₹8.91 lakh looks like a unit error. It is shown as reported and flagged.
- **Loan (S1190, S1102):** repayment is dated 204 days before registration. They may not be the same loan.
- **FY 2021-22:** S1171 replaces S1166.
- **FY 2020-21:** no accounts in the file.
- **S1081:** appears twice with different date formats.
- **FY 2019-20:** swing to a loss.
- Also: annual returns absent for several years, latest accounts possibly missing, an out-of-sequence date and early growth from a small base.

## Judgement calls
These thresholds are choices made for this project, not accounting standards.
- Possible unit error: revenue below one tenth of both neighbouring years.
- Date out of order: more than 180 days before the filing with the preceding ID.
- Latest accounts: a year ending in March is expected by December of the same year.
- Small-base growth: the second year's revenue is over three times the incorporation year's.
- Financial years are assumed to run April to March.

## Limitations
- Data is bundled at build time; there is no upload or live MCA connection.
- Only revenue and profit are available, so there is no balance sheet, cash flow or ratio analysis.
- Timeline dates are filing dates, which may differ from event dates.
- The file does not support ownership percentages or confirm current directors.
- `npm test` covers data logic and server rendering, not browser interaction.

## AI assistance
Built with AI assistance (Claude). Findings are prompts for review, not audit conclusions or proof of wrongdoing.

# FileSure: Company Story
All company data here is fictitious.

Run: `npm install`, `npm run dev`. Check: `npm test`, `npm run build`.
Deploy: import the folder into Vercel (Vite preset, output `dist`), or run `npx vercel`.

Flow: `domain/pipeline` (validate, deduplicate, resolve revisions, calculate) → `domain/anomalies` → `ui`.
Money is held in whole rupees. Source figures are never corrected. Accounts with a missing or invalid revenue or profit are excluded and listed under Data quality.

Assumptions: financial years run April to March; the accounts filing with the later date replaces the earlier one for the same year; a year's accounts are treated as expected from December after it ends.
The build inlines everything into one HTML file.

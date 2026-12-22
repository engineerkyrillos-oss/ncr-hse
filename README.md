# NCR HSE — نظام تقارير عدم المطابقة

Next.js 15 (App Router) + React 19 + TypeScript. No database: reports and settings live in the browser (IndexedDB, with a localStorage fallback), exactly like the reference tool, so the app works offline and needs no server.

## Run
```
npm install
npm run dev     # http://localhost:3000
npm run build
```

## Layout
- `lib/report.ts` — the printed form. Copied cell-for-cell from the reference tool (HSE-F-8.5.2-02 | Rev. 01). Do not restyle this file: the report must stay identical.
- `lib/exports.ts` — Word (MHTML), .eml, standalone HTML, CSV.
- `lib/ncr.ts` — numbering, severity level, lateness, spelling dictionary, master-sheet columns.
- `lib/storage.ts` — IndexedDB persistence + backup/restore (accepts an `ncr-beta` `NCR_backup.json`).
- `components/*` — dashboard, reports list, entry form, report view, settings.

## Deploy
Repo: `engineerkyrillos-oss/ncr-hse` (private). Push to `main`, then import on Vercel. A repo-scoped deploy key sits at `/workspace/.deploy/ncr_deploykey`.

```bash
GIT_SSH_COMMAND="ssh -i /workspace/.deploy/ncr_deploykey -o StrictHostKeyChecking=no" \
  git push ssh://git@github.com/engineerkyrillos-oss/ncr-hse.git HEAD:main
```
Build locally in /tmp (the /workspace volume is slow for node_modules):
```
cp -a app components lib package.json tsconfig.json next.config.mjs /tmp/ncrb/ && cd /tmp/ncrb && npm install && npx next build
```

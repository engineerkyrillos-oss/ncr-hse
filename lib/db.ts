import { neon } from '@neondatabase/serverless';

let client: ReturnType<typeof neon> | null = null;

function sql(strings: TemplateStringsArray, ...values: any[]) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  if (!client) client = neon(url);
  return (client as any)(strings, ...values);
}

let ready: Promise<void> | null = null;

/** ينشئ الجدول مرة واحدة لكل نسخة من الدالة */
export function ensureSchema() {
  if (!ready) {
    ready = (async () => {
      const stmts = [
        sql`CREATE TABLE IF NOT EXISTS reports (
          id BIGINT PRIMARY KEY,
          no TEXT NOT NULL,
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )`,
        sql`CREATE INDEX IF NOT EXISTS reports_no_idx ON reports (no)`,
        sql`CREATE INDEX IF NOT EXISTS reports_updated_idx ON reports (updated_at DESC)`,
      ];
      for (const st of stmts) {
        try {
          await st;
        } catch (e: any) {
          if (!/already exists/i.test(String(e?.message || e))) throw e;
        }
      }
    })();
  }
  return ready;
}

export async function listReports() {
  await ensureSchema();
  const rows = await sql`SELECT data FROM reports ORDER BY updated_at DESC`;
  return rows.map((r: any) => r.data);
}

export async function upsertReports(reports: any[]) {
  await ensureSchema();
  for (const rep of reports) {
    const id = Number(rep.id);
    if (!id) continue;
    await sql`INSERT INTO reports (id, no, data, updated_at)
              VALUES (${id}, ${String(rep.no || '')}, ${JSON.stringify(rep)}::jsonb, now())
              ON CONFLICT (id) DO UPDATE SET no = EXCLUDED.no, data = EXCLUDED.data, updated_at = now()`;
  }
}

export async function deleteReports(ids: number[]) {
  await ensureSchema();
  for (const id of ids) {
    const n = Number(id);
    if (!n) continue;
    await sql`DELETE FROM reports WHERE id = ${n}`;
  }
}

export async function replaceReports(reports: any[]) {
  await ensureSchema();
  await sql`DELETE FROM reports`;
  if (reports.length) await upsertReports(reports);
}

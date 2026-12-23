import { neon } from '@neondatabase/serverless';
import type { SessionUser } from './auth';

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
        sql`ALTER TABLE reports ADD COLUMN IF NOT EXISTS owner_id BIGINT`,
        sql`ALTER TABLE reports ADD COLUMN IF NOT EXISTS owner_name TEXT`,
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

function isOwner(user: SessionUser) {
  return String(user.role || '') === 'owner';
}

export async function listReports() {
  await ensureSchema();
  const rows = await sql`SELECT data, owner_id, owner_name FROM reports ORDER BY updated_at DESC`;
  return rows.map((r: any) => ({
    ...r.data,
    ownerId: r.owner_id === null || r.owner_id === undefined ? null : Number(r.owner_id),
    ownerName: r.owner_name || null,
  }));
}

export type WriteResult = { saved: number; skipped: number };

export async function upsertReports(reports: any[], user: SessionUser): Promise<WriteResult> {
  await ensureSchema();
  let saved = 0;
  let skipped = 0;
  for (const rep of reports) {
    const id = Number(rep.id);
    if (!id) continue;

    const existing = await sql`SELECT owner_id FROM reports WHERE id = ${id}`;
    const ownerRaw = existing[0]?.owner_id;
    const ownerId = ownerRaw === null || ownerRaw === undefined ? null : Number(ownerRaw);
    const exists = existing.length > 0;

    // تقرير موجود ومملوك لشخص آخر: المالك فقط يقدر يعدّله
    if (exists && ownerId !== null && ownerId !== Number(user.id) && !isOwner(user)) {
      skipped += 1;
      continue;
    }

    await sql`INSERT INTO reports (id, no, data, owner_id, owner_name, updated_at)
              VALUES (${id}, ${String(rep.no || '')}, ${JSON.stringify(rep)}::jsonb, ${Number(user.id)}, ${user.name || ''}, now())
              ON CONFLICT (id) DO UPDATE SET no = EXCLUDED.no, data = EXCLUDED.data, updated_at = now()`;
    saved += 1;
  }
  return { saved, skipped };
}

export async function deleteReports(ids: number[], user: SessionUser): Promise<number> {
  await ensureSchema();
  let deleted = 0;
  for (const id of ids) {
    const n = Number(id);
    if (!n) continue;
    const rows = isOwner(user)
      ? await sql`DELETE FROM reports WHERE id = ${n} RETURNING id`
      : await sql`DELETE FROM reports WHERE id = ${n} AND (owner_id IS NULL OR owner_id = ${Number(user.id)}) RETURNING id`;
    deleted += rows.length;
  }
  return deleted;
}

export async function replaceReports(reports: any[], user: SessionUser) {
  await ensureSchema();
  await sql`DELETE FROM reports`;
  if (reports.length) await upsertReports(reports, user);
}

/** عند حذف حساب: نقل تقاريره إلى المالك الذي قام بالحذف */
export async function reassignReports(fromUserId: number, toUser: SessionUser) {
  await ensureSchema();
  await sql`UPDATE reports SET owner_id = ${Number(toUser.id)}, owner_name = ${toUser.name || ''}
            WHERE owner_id = ${Number(fromUserId)}`;
}

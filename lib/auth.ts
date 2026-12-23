import { cookies } from 'next/headers';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { neon } from '@neondatabase/serverless';

const COOKIE = 'ncr_session';
const DAYS = 30;

let client: ReturnType<typeof neon> | null = null;
function sql(strings: TemplateStringsArray, ...values: any[]) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  if (!client) client = neon(url);
  return (client as any)(strings, ...values);
}

let ready: Promise<void> | null = null;
export function ensureAuthSchema() {
  if (!ready) {
    ready = (async () => {
      const stmts = [
        sql`CREATE TABLE IF NOT EXISTS users (
          id BIGSERIAL PRIMARY KEY,
          email TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL DEFAULT '',
          role TEXT NOT NULL DEFAULT 'member',
          password_hash TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )`,
        sql`CREATE TABLE IF NOT EXISTS sessions (
          token TEXT PRIMARY KEY,
          user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          expires_at TIMESTAMPTZ NOT NULL
        )`,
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

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string) {
  try {
    const [scheme, salt, hash] = stored.split('$');
    if (scheme !== 'scrypt' || !salt || !hash) return false;
    const calc = scryptSync(password, salt, 64);
    const known = Buffer.from(hash, 'hex');
    return calc.length === known.length && timingSafeEqual(calc, known);
  } catch {
    return false;
  }
}

export type SessionUser = { id: number; email: string; name: string; role: string };

export async function countUsers(): Promise<number> {
  await ensureAuthSchema();
  const rows = await sql`SELECT count(*)::int AS n FROM users`;
  return rows[0]?.n ?? 0;
}

export async function createUser(email: string, name: string, password: string, role = 'member') {
  await ensureAuthSchema();
  const rows = await sql`INSERT INTO users (email, name, role, password_hash)
    VALUES (${email.toLowerCase().trim()}, ${name}, ${role}, ${hashPassword(password)})
    RETURNING id, email, name, role`;
  return rows[0] as SessionUser;
}

export async function findUserByEmail(email: string) {
  await ensureAuthSchema();
  const rows = await sql`SELECT id, email, name, role, password_hash FROM users WHERE email = ${email.toLowerCase().trim()}`;
  return rows[0] as (SessionUser & { password_hash: string }) | undefined;
}

export async function startSession(userId: number) {
  await ensureAuthSchema();
  const token = randomBytes(32).toString('hex');
  await sql`INSERT INTO sessions (token, user_id, expires_at)
    VALUES (${token}, ${userId}, now() + (${DAYS} || ' days')::interval)`;
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: DAYS * 24 * 60 * 60,
  });
  return token;
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    await ensureAuthSchema();
    await sql`DELETE FROM sessions WHERE token = ${token}`;
  }
  jar.delete(COOKIE);
}

export async function currentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  await ensureAuthSchema();
  const rows = await sql`SELECT u.id, u.email, u.name, u.role
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token = ${token} AND s.expires_at > now()`;
  return (rows[0] as SessionUser) || null;
}

export type AdminUser = { id: string; email: string; name: string; role: string; createdAt?: string };

export async function listUsers(): Promise<AdminUser[]> {
  await ensureAuthSchema();
  const rows = await sql`SELECT id, email, name, role, created_at FROM users ORDER BY id ASC`;
  return rows.map((r: any) => ({
    id: String(r.id),
    email: r.email,
    name: r.name,
    role: r.role,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : undefined,
  }));
}

export async function countOwners(): Promise<number> {
  await ensureAuthSchema();
  const rows = await sql`SELECT count(*)::int AS n FROM users WHERE role = 'owner'`;
  return rows[0]?.n ?? 0;
}

export async function getUserById(id: number) {
  await ensureAuthSchema();
  const rows = await sql`SELECT id, email, name, role FROM users WHERE id = ${id}`;
  const r: any = rows[0];
  return r ? ({ id: String(r.id), email: r.email, name: r.name, role: r.role } as AdminUser) : null;
}

export async function setUserPassword(id: number, password: string) {
  await ensureAuthSchema();
  const hash = hashPassword(password);
  const rows = await sql`UPDATE users SET password_hash = ${hash} WHERE id = ${id} RETURNING id`;
  // أي جلسة قديمة تنتهي بعد تغيير كلمة المرور
  await sql`DELETE FROM sessions WHERE user_id = ${id}`;
  return rows.length > 0;
}

export async function setUserRole(id: number, role: string) {
  await ensureAuthSchema();
  const rows = await sql`UPDATE users SET role = ${role} WHERE id = ${id} RETURNING id`;
  return rows.length > 0;
}

export async function setUserName(id: number, name: string) {
  await ensureAuthSchema();
  const rows = await sql`UPDATE users SET name = ${name} WHERE id = ${id} RETURNING id`;
  return rows.length > 0;
}

export async function deleteUserById(id: number) {
  await ensureAuthSchema();
  await sql`DELETE FROM sessions WHERE user_id = ${id}`;
  const rows = await sql`DELETE FROM users WHERE id = ${id} RETURNING id`;
  return rows.length > 0;
}

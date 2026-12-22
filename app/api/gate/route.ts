import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { GATE_COOKIE, checkGatePassword, gateToken, isValidGateToken } from '@/lib/gate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 8;

type Bucket = { count: number; resetAt: number };
const attempts = new Map<string, Bucket>();

function clientKey(req: NextRequest) {
  const fwd = req.headers.get('x-forwarded-for') || '';
  const ip = fwd.split(',')[0].trim() || req.headers.get('x-real-ip') || 'unknown';
  return ip;
}

function rateLimited(key: string) {
  const now = Date.now();
  const bucket = attempts.get(key);
  if (!bucket || bucket.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  bucket.count += 1;
  if (attempts.size > 5000) {
    for (const [k, v] of attempts) if (v.resetAt <= now) attempts.delete(k);
  }
  return bucket.count > MAX_ATTEMPTS;
}

export async function GET(req: NextRequest) {
  const password = process.env.GATE_PASSWORD;
  const token = req.cookies.get(GATE_COOKIE)?.value;
  return NextResponse.json({ ok: await isValidGateToken(token, password) });
}

export async function POST(req: NextRequest) {
  const password = process.env.GATE_PASSWORD;
  if (!password) return NextResponse.json({ ok: true });

  const key = clientKey(req);
  if (rateLimited(key)) {
    return NextResponse.json(
      { ok: false, error: 'too_many', message: 'محاولات كثيرة، جرّب بعد ربع ساعة' },
      { status: 429, headers: { 'retry-after': '900' } },
    );
  }

  let input = '';
  try {
    const body = await req.json();
    input = typeof body?.password === 'string' ? body.password : '';
  } catch {
    input = '';
  }

  if (!input) {
    return NextResponse.json({ ok: false, error: 'empty', message: 'اكتب كلمة المرور' }, { status: 400 });
  }

  if (!(await checkGatePassword(input, password))) {
    return NextResponse.json({ ok: false, error: 'wrong', message: 'كلمة المرور غير صحيحة' }, { status: 401 });
  }

  attempts.delete(key);
  const res = NextResponse.json({ ok: true });
  res.cookies.set({
    name: GATE_COOKIE,
    value: await gateToken(password),
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}

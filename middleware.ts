import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { GATE_COOKIE, isValidGateToken } from '@/lib/gate';

// Everything except Next's own static output goes through the front-door gate.
export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png).*)'],
};

export async function middleware(req: NextRequest) {
  const password = process.env.GATE_PASSWORD;

  // No password configured: the gate stays open rather than locking the owner out.
  if (!password) return NextResponse.next();

  const { pathname } = req.nextUrl;
  const token = req.cookies.get(GATE_COOKIE)?.value;

  if (await isValidGateToken(token, password)) return NextResponse.next();

  if (pathname === '/gate' || pathname === '/api/gate') return NextResponse.next();

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ ok: false, error: 'gate', message: 'كلمة المرور مطلوبة' }, { status: 401 });
  }

  const url = req.nextUrl.clone();
  url.pathname = '/gate';
  url.search = '';
  return NextResponse.redirect(url);
}

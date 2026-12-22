import { NextRequest, NextResponse } from 'next/server';
import { findUserByEmail, startSession, verifyPassword } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();
    if (!email || !password) return NextResponse.json({ ok: false, error: 'missing' }, { status: 400 });
    const user = await findUserByEmail(String(email));
    if (!user || !verifyPassword(String(password), user.password_hash)) {
      return NextResponse.json({ ok: false, error: 'بيانات الدخول غير صحيحة' }, { status: 401 });
    }
    await startSession(user.id);
    return NextResponse.json({ ok: true, user: { id: user.id, email: user.email, name: user.name, role: user.role } });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: String(e?.message || e) }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { currentUser, createUser, listUsers } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const ROLES = ['owner', 'member'];

/** قائمة الحسابات — للمالك فقط */
export async function GET() {
  try {
    const me = await currentUser();
    if (!me) return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
    if (me.role !== 'owner') return NextResponse.json({ ok: false, error: 'forbidden' }, { status: 403 });
    const users = await listUsers();
    return NextResponse.json({ ok: true, users, me: { id: String(me.id), role: me.role } });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: String(e?.message || e) }, { status: 500 });
  }
}

/** إنشاء حساب — للمالك فقط */
export async function POST(req: NextRequest) {
  try {
    const me = await currentUser();
    if (!me) return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
    if (me.role !== 'owner') return NextResponse.json({ ok: false, error: 'forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const email = String(body?.email || '').trim().toLowerCase();
    const name = String(body?.name || '').trim();
    const password = String(body?.password || '');
    const role = ROLES.includes(String(body?.role)) ? String(body.role) : 'member';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ ok: false, error: 'بريد إلكتروني غير صحيح' }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json({ ok: false, error: 'كلمة المرور 8 أحرف على الأقل' }, { status: 400 });
    }

    const existing = await listUsers();
    if (existing.some((u) => u.email.toLowerCase() === email)) {
      return NextResponse.json({ ok: false, error: 'هذا البريد مسجل بالفعل' }, { status: 409 });
    }

    const user = await createUser(email, name, password, role);
    return NextResponse.json({ ok: true, user });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: String(e?.message || e) }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { countUsers, createUser, startSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** أول حساب فقط: مسموح عندما لا يوجد أي مستخدم بعد */
export async function POST(req: NextRequest) {
  try {
    const { email, name, password } = await req.json();
    if (!email || !password || String(password).length < 8) {
      return NextResponse.json({ ok: false, error: 'كلمة المرور 8 أحرف على الأقل' }, { status: 400 });
    }
    const n = await countUsers();
    if (n > 0) return NextResponse.json({ ok: false, error: 'الحساب الأول موجود بالفعل' }, { status: 403 });
    const user = await createUser(String(email), String(name || ''), String(password), 'owner');
    await startSession(user.id);
    return NextResponse.json({ ok: true, user });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: String(e?.message || e) }, { status: 500 });
  }
}

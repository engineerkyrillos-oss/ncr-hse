import { NextResponse } from 'next/server';
import { countUsers, currentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  try {
    const user = await currentUser();
    if (user) return NextResponse.json({ ok: true, user });
    const n = await countUsers();
    return NextResponse.json({ ok: false, user: null, needsSetup: n === 0 }, { status: 401 });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: String(e?.message || e) }, { status: 500 });
  }
}

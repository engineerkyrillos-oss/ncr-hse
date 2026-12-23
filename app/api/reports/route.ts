import { NextRequest, NextResponse } from 'next/server';
import { deleteReports, listReports, replaceReports, upsertReports } from '@/lib/db';
import { currentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  try {
    const user = await currentUser();
    if (!user) return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });

    const reports = await listReports();
    return NextResponse.json({ ok: true, reports, me: { id: String(user.id), role: user.role } });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: String(e?.message || e) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await currentUser();
    if (!user) return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });

    const body = await req.json();
    const reports = Array.isArray(body?.reports) ? body.reports : [];

    if (body?.mode === 'replace') {
      // استبدال كل التقارير يمسح شغل الآخرين — للمالك فقط
      if (user.role !== 'owner') {
        return NextResponse.json({ ok: false, error: 'هذا الإجراء للمالك فقط' }, { status: 403 });
      }
      await replaceReports(reports, user);
      return NextResponse.json({ ok: true, count: reports.length, saved: reports.length, skipped: 0 });
    }

    const result = await upsertReports(reports, user);
    if (result.skipped > 0 && result.saved === 0) {
      return NextResponse.json(
        { ok: false, error: 'لا يمكنك تعديل تقارير حساب آخر', skipped: result.skipped },
        { status: 403 },
      );
    }
    return NextResponse.json({ ok: true, count: reports.length, ...result });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: String(e?.message || e) }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await currentUser();
    if (!user) return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });

    const ids = (req.nextUrl.searchParams.get('ids') || '')
      .split(',')
      .map((x) => Number(x))
      .filter(Boolean);

    const deleted = await deleteReports(ids, user);
    if (deleted === 0 && ids.length > 0) {
      return NextResponse.json({ ok: false, error: 'لا يمكنك حذف تقارير حساب آخر' }, { status: 403 });
    }
    return NextResponse.json({ ok: true, deleted });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: String(e?.message || e) }, { status: 500 });
  }
}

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
    return NextResponse.json({ ok: true, reports });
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
    if (body?.mode === 'replace') await replaceReports(reports);
    else await upsertReports(reports);
    return NextResponse.json({ ok: true, count: reports.length });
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
    await deleteReports(ids);
    return NextResponse.json({ ok: true, deleted: ids.length });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: String(e?.message || e) }, { status: 500 });
  }
}

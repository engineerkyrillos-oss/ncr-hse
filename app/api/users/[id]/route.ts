import { NextRequest, NextResponse } from 'next/server';
import {
  countOwners, currentUser, deleteUserById, getUserById, setUserName, setUserPassword, setUserRole,
} from '@/lib/auth';
import { reassignReports } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const ROLES = ['owner', 'member'];

async function guard() {
  const me = await currentUser();
  if (!me) return { error: NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 }) };
  if (me.role !== 'owner') return { error: NextResponse.json({ ok: false, error: 'forbidden' }, { status: 403 }) };
  return { me };
}

/** تعديل حساب: كلمة مرور جديدة، الدور، أو الاسم — للمالك فقط */
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const g = await guard();
    if (g.error) return g.error;
    const me = g.me!;

    const { id } = await ctx.params;
    const userId = Number(id);
    if (!userId) return NextResponse.json({ ok: false, error: 'حساب غير موجود' }, { status: 404 });

    const target = await getUserById(userId);
    if (!target) return NextResponse.json({ ok: false, error: 'حساب غير موجود' }, { status: 404 });

    const body = await req.json().catch(() => ({}));

    if (typeof body?.password === 'string' && body.password.length) {
      if (body.password.length < 8) {
        return NextResponse.json({ ok: false, error: 'كلمة المرور 8 أحرف على الأقل' }, { status: 400 });
      }
      await setUserPassword(userId, body.password);
    }

    if (typeof body?.name === 'string') {
      const name = body.name.trim();
      if (name) await setUserName(userId, name);
    }

    if (typeof body?.role === 'string' && ROLES.includes(body.role) && body.role !== target.role) {
      if (target.role === 'owner' && body.role !== 'owner') {
        const owners = await countOwners();
        if (owners <= 1) {
          return NextResponse.json({ ok: false, error: 'لا يمكن إزالة دور المالك من آخر حساب مالك' }, { status: 400 });
        }
        if (Number(me.id) === userId) {
          return NextResponse.json({ ok: false, error: 'لا يمكنك إزالة دور المالك من حسابك' }, { status: 400 });
        }
      }
      await setUserRole(userId, body.role);
    }

    return NextResponse.json({ ok: true, user: await getUserById(userId) });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: String(e?.message || e) }, { status: 500 });
  }
}

/** حذف حساب — للمالك فقط، وليس حسابه هو */
export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const g = await guard();
    if (g.error) return g.error;
    const me = g.me!;

    const { id } = await ctx.params;
    const userId = Number(id);
    if (!userId) return NextResponse.json({ ok: false, error: 'حساب غير موجود' }, { status: 404 });
    if (Number(me.id) === userId) {
      return NextResponse.json({ ok: false, error: 'لا يمكنك حذف حسابك' }, { status: 400 });
    }

    const target = await getUserById(userId);
    if (!target) return NextResponse.json({ ok: false, error: 'حساب غير موجود' }, { status: 404 });

    if (target.role === 'owner') {
      const owners = await countOwners();
      if (owners <= 1) {
        return NextResponse.json({ ok: false, error: 'لا يمكن حذف آخر حساب مالك' }, { status: 400 });
      }
    }

    // تقارير الحساب المحذوف تنتقل إلى المالك الذي حذفه
    await reassignReports(userId, me);
    await deleteUserById(userId);
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: String(e?.message || e) }, { status: 500 });
  }
}

'use client';

import { useEffect, useState } from 'react';
import { Lang } from '@/lib/types';
import { AccountUser, createAccount, deleteAccount, patchAccount } from '@/lib/api';
import { IconTrash, IconPlus } from './icons';

interface Props {
  lang: Lang;
  onNotify: (text: string, kind?: 'ok' | 'err') => void;
}

const T = {
  ar: {
    title: 'الحسابات',
    sub: 'من يقدر يدخل النظام. المالك فقط يرى هذه الصفحة.',
    add: 'إضافة حساب',
    name: 'الاسم',
    email: 'البريد الإلكتروني',
    password: 'كلمة مرور مؤقتة',
    role: 'الدور',
    owner: 'مالك',
    member: 'عضو',
    create: 'إضافة الحساب',
    creating: 'جارٍ الإضافة...',
    created: 'تم إنشاء الحساب.',
    list: 'الحسابات',
    you: 'أنت',
    reset: 'كلمة مرور جديدة',
    resetBtn: 'تعيين',
    resetOk: 'تم تعيين كلمة المرور، وأي جلسة قديمة انتهت.',
    makeOwner: 'اجعله مالك',
    makeMember: 'اجعله عضو',
    del: 'حذف',
    confirmDel: 'حذف هذا الحساب؟ تقاريره تنتقل إليك.',
    deleted: 'تم حذف الحساب.',
    empty: 'لا توجد حسابات بعد.',
    namePh: 'الاسم كما يظهر في التقرير',
    pwHint: '8 أحرف على الأقل، وابلغه بها وسيغيّرها هو.',
    members: 'الأعضاء',
    owners: 'المالكون',
  },
  en: {
    title: 'Accounts',
    sub: 'Who can use the system. Only the owner sees this page.',
    add: 'Add account',
    name: 'Name',
    email: 'Email',
    password: 'Temporary password',
    role: 'Role',
    owner: 'Owner',
    member: 'Member',
    create: 'Add account',
    creating: 'Adding...',
    created: 'Account created.',
    list: 'Accounts',
    you: 'you',
    reset: 'New password',
    resetBtn: 'Set',
    resetOk: 'Password set, and any old session ended.',
    makeOwner: 'Make owner',
    makeMember: 'Make member',
    del: 'Delete',
    confirmDel: 'Delete this account? Its reports move to you.',
    deleted: 'Account deleted.',
    empty: 'No accounts yet.',
    namePh: 'Name as it appears on the report',
    pwHint: 'At least 8 characters; tell them and they can change it.',
    members: 'Members',
    owners: 'Owners',
  },
};

export default function AccountsPanel({ lang, onNotify }: Props) {
  const L = T[lang];
  const [users, setUsers] = useState<AccountUser[]>([]);
  const [meId, setMeId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'member' | 'owner'>('member');
  const [busy, setBusy] = useState(false);
  const [resetFor, setResetFor] = useState<string | null>(null);
  const [resetPw, setResetPw] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/users', { cache: 'no-store' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j?.error || 'request failed');
      setUsers((j.users || []) as AccountUser[]);
      setMeId(String(j.me?.id || ''));
    } catch (e: any) {
      onNotify(String(e?.message || e), 'err');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await createAccount({ name, email, password, role });
      setName('');
      setEmail('');
      setPassword('');
      setRole('member');
      onNotify(L.created, 'ok');
      await load();
    } catch (e: any) {
      onNotify(String(e?.message || e), 'err');
    } finally {
      setBusy(false);
    }
  };

  const doReset = async (u: AccountUser) => {
    if (resetPw.length < 8) {
      onNotify(lang === 'ar' ? 'كلمة المرور 8 أحرف على الأقل' : 'At least 8 characters', 'err');
      return;
    }
    try {
      await patchAccount(u.id, { password: resetPw });
      setResetFor(null);
      setResetPw('');
      onNotify(L.resetOk, 'ok');
    } catch (e: any) {
      onNotify(String(e?.message || e), 'err');
    }
  };

  const toggleRole = async (u: AccountUser) => {
    try {
      await patchAccount(u.id, { role: u.role === 'owner' ? 'member' : 'owner' });
      await load();
    } catch (e: any) {
      onNotify(String(e?.message || e), 'err');
    }
  };

  const remove = async (u: AccountUser) => {
    if (!confirm(L.confirmDel)) return;
    try {
      await deleteAccount(u.id);
      onNotify(L.deleted, 'ok');
      await load();
    } catch (e: any) {
      onNotify(String(e?.message || e), 'err');
    }
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div className="grow">
          <h1>{L.title}</h1>
          <div className="page-sub">{L.sub}</div>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>{L.add}</h2>
        </div>
        <form className="card-body form-grid" onSubmit={add}>
          <div className="field">
            <label className="label" htmlFor="acc-name">{L.name}</label>
            <input id="acc-name" className="input" value={name} placeholder={L.namePh} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="field">
            <label className="label" htmlFor="acc-email">{L.email}</label>
            <input id="acc-email" className="input" dir="ltr" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="field">
            <label className="label" htmlFor="acc-pw">{L.password}</label>
            <input id="acc-pw" className="input" dir="ltr" type="text" value={password} onChange={(e) => setPassword(e.target.value)} required />
            <span className="hint">{L.pwHint}</span>
          </div>
          <div className="field">
            <label className="label" htmlFor="acc-role">{L.role}</label>
            <select id="acc-role" className="select" value={role} onChange={(e) => setRole(e.target.value as 'member' | 'owner')}>
              <option value="member">{L.member}</option>
              <option value="owner">{L.owner}</option>
            </select>
          </div>
          <div className="field full">
            <button
              className="btn btn-primary"
              type="submit"
              disabled={busy}
              style={{ width: '100%', minHeight: 44, fontSize: 15, whiteSpace: 'nowrap' }}
            >
              <IconPlus size={18} />
              {busy ? L.creating : L.create}
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <div className="card-head">
          <h2>{L.list}</h2>
          <span className="spacer" />
          <span className="hint">{users.length}</span>
        </div>
        <div className="card-body" style={{ padding: 0, overflowX: 'auto' }}>
          {loading ? (
            <div style={{ padding: 16, color: 'var(--muted)' }}>...</div>
          ) : users.length === 0 ? (
            <div style={{ padding: 16, color: 'var(--muted)' }}>{L.empty}</div>
          ) : (
            <table className="data accounts">
              <thead>
                <tr>
                  <th>{L.name}</th>
                  <th>{L.email}</th>
                  <th>{L.role}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td style={{ fontWeight: 500 }}>{u.name || '—'}</td>
                    <td dir="ltr" style={{ textAlign: 'start' }}>{u.email}</td>
                    <td>
                      <span className={`badge ${u.role === 'owner' ? 'badge-closed' : 'badge-neutral'}`}>{u.role === 'owner' ? L.owner : L.member}</span>
                    </td>
                    <td className="acc-actions">
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', flexWrap: 'wrap', alignItems: 'center' }}>
                        {resetFor === u.id ? (
                          <>
                            <input
                              className="input"
                              dir="ltr"
                              style={{ width: 150, height: 32, minWidth: 0 }}
                              placeholder={L.reset}
                              value={resetPw}
                              onChange={(e) => setResetPw(e.target.value)}
                            />
                            <button className="btn btn-sm btn-primary" type="button" onClick={() => doReset(u)}>{L.resetBtn}</button>
                            <button className="btn btn-sm btn-ghost" type="button" onClick={() => { setResetFor(null); setResetPw(''); }}>×</button>
                          </>
                        ) : (
                          <button className="btn btn-sm" type="button" onClick={() => { setResetFor(u.id); setResetPw(''); }}>
                            {L.reset}
                          </button>
                        )}
                        {String(u.id) !== meId && (
                          <button className="btn btn-sm" type="button" onClick={() => toggleRole(u)}>
                            {u.role === 'owner' ? L.makeMember : L.makeOwner}
                          </button>
                        )}
                        {String(u.id) !== meId && (
                          <button className="btn btn-sm btn-danger" type="button" onClick={() => remove(u)} title={L.del}>
                            <IconTrash size={16} />
                          </button>
                        )}
                        {String(u.id) === meId && <span className="hint">{L.you}</span>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}

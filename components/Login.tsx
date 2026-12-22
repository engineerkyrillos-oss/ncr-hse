'use client';

import { useState } from 'react';

interface Props {
  needsSetup: boolean;
  onDone: () => void;
}

export default function Login({ needsSetup, onDone }: Props) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const url = needsSetup ? '/api/auth/register' : '/api/auth/login';
      const body = needsSetup ? { email, name, password } : { email, password };
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j?.error || 'تعذر الدخول');
      onDone();
    } catch (e: any) {
      setErr(String(e?.message || e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', background: 'var(--bg)', padding: 16 }}>
      <form
        onSubmit={submit}
        className="card card-pad stack"
        style={{ width: '100%', maxWidth: 400, gap: 16 }}
      >
        <div className="brand" style={{ gap: 12 }}>
          <div className="brand-mark">NCR</div>
          <div>
            <div className="brand-title">تقارير عدم المطابقة</div>
            <div className="brand-sub">Nonconformity Reports</div>
          </div>
        </div>

        <div className="field">
          <label className="label" htmlFor="em">البريد الإلكتروني</label>
          <input id="em" className="input" dir="ltr" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>

        {needsSetup && (
          <div className="field">
            <label className="label" htmlFor="nm">الاسم</label>
            <input id="nm" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="اسمك كما يظهر في التقرير" />
          </div>
        )}

        <div className="field">
          <label className="label" htmlFor="pw">كلمة المرور</label>
          <input id="pw" className="input" dir="ltr" type="password" autoComplete={needsSetup ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} required />
          {needsSetup && <span className="hint">8 أحرف على الأقل. هذا أول حساب، وسيكون حساب المالك.</span>}
        </div>

        {err ? <div className="msg err">{err}</div> : null}

        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? '...' : needsSetup ? 'إنشاء الحساب والدخول' : 'دخول'}
        </button>
      </form>
    </div>
  );
}

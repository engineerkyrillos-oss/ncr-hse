'use client';

import { useEffect, useRef, useState } from 'react';

export default function Gate() {
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const r = await fetch('/api/gate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j?.message || j?.error || 'تعذر الدخول');
      window.location.replace('/');
    } catch (e: any) {
      setErr(String(e?.message || e));
      setPassword('');
      setBusy(false);
      inputRef.current?.focus();
    }
  };

  return (
    <div
      style={{
        minHeight: '100dvh',
        display: 'grid',
        placeItems: 'center',
        background: 'var(--bg)',
        padding: 16,
      }}
    >
      <form onSubmit={submit} className="card card-pad stack" style={{ width: '100%', maxWidth: 400, gap: 16 }}>
        <div className="brand" style={{ gap: 12 }}>
          <div className="brand-mark" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>
          <div>
            <div className="brand-title">نظام تقارير عدم المطابقة</div>
            <div className="brand-sub">HSE · Nonconformity Reports</div>
          </div>
        </div>

        <p className="hint" style={{ margin: 0 }}>
          الموقع محمي. اكتب كلمة المرور للمتابعة.
        </p>

        <div className="field">
          <label className="label" htmlFor="gate-pw">
            كلمة المرور
          </label>
          <input
            id="gate-pw"
            ref={inputRef}
            className="input"
            dir="ltr"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        {err ? <div className="msg err">{err}</div> : null}

        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? '...' : 'دخول'}
        </button>
      </form>
    </div>
  );
}

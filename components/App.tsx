'use client';

import { useEffect, useMemo, useState } from 'react';
import { Report, Settings, View } from '@/lib/types';
import { loadSettings, saveSettings } from '@/lib/storage';
import { fetchReports, pushReports, deleteReports as apiDelete, cacheReports } from '@/lib/api';
import { t } from '@/lib/i18n';
import { blankReport } from '@/lib/ncr';
import {
  IconDash, IconList, IconPlus, IconDoc, IconGear, IconGlobe, IconSun, IconMoon, IconUsers,
} from './icons';
import Dashboard from './Dashboard';
import ReportsList from './ReportsList';
import ReportForm from './ReportForm';
import ReportPreview from './ReportPreview';
import SettingsPanel from './SettingsPanel';
import AccountsPanel from './AccountsPanel';
import Login from './Login';

export default function App() {
  const [reports, setReports] = useState<Report[]>([]);
  const [settings, setSettings] = useState<Settings>({ font: 'IBM Plex Sans Arabic', zoom: 0, lang: 'ar', theme: 'light', mail: {} });
  const [view, setView] = useState<View>('dash');
  const [editing, setEditing] = useState<Report | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [auth, setAuth] = useState<{ state: 'checking' | 'in' | 'out'; needsSetup: boolean; name?: string; role?: string; id?: string }>({ state: 'checking', needsSetup: false });
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const checkAuth = async () => {
    try {
      const r = await fetch('/api/auth/me', { cache: 'no-store' });
      const j = await r.json();
      if (r.ok && j.ok) {
        setAuth({ state: 'in', needsSetup: false, name: j.user?.name || j.user?.email, role: j.user?.role || 'member', id: String(j.user?.id || '') });
        const { reports: rs, online } = await fetchReports();
        setReports(rs);
        setReady(true);
        if (!online) setToast({ kind: 'err', text: 'قاعدة البيانات غير متاحة الآن — بتعرض نسخة محفوظة على الجهاز' });
        return;
      }
      setAuth({ state: 'out', needsSetup: !!j.needsSetup });
    } catch {
      setAuth({ state: 'out', needsSetup: false });
    }
  };

  useEffect(() => {
    setSettings(loadSettings());
    checkAuth();
  }, []);

  useEffect(() => {
    saveSettings(settings);
    const el = document.documentElement;
    el.lang = settings.lang;
    el.dir = settings.lang === 'ar' ? 'rtl' : 'ltr';
    el.dataset.theme = settings.theme;
  }, [settings]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(id);
  }, [toast]);

  const lang = settings.lang;
  const notify = (text: string, kind: 'ok' | 'err' = 'ok') => setToast({ kind, text });

  const startNew = () => {
    setEditing(blankReport(reports));
    setView('form');
  };

  const openEdit = (r: Report) => {
    setEditing({ ...r });
    setView('form');
  };

  const openReport = (r: Report) => {
    setViewing(r.id);
    setView('report');
  };

  const saveReport = async (r: Report) => {
    const stamped: Report = { ...r, updatedAt: Date.now(), createdAt: r.createdAt || Date.now() };
    const i = reports.findIndex((x) => x.id === r.id);
    const next = i < 0 ? [...reports, stamped] : reports.map((x) => (x.id === r.id ? stamped : x));
    setReports(next);
    setEditing(stamped);
    cacheReports(next);
    try {
      await pushReports([stamped]);
    } catch (e: any) {
      notify('تعذر الحفظ في قاعدة البيانات: ' + String(e?.message || e), 'err');
    }
  };

  const removeReports = async (ids: number[]) => {
    const next = reports.filter((r) => !ids.includes(r.id));
    setReports(next);
    cacheReports(next);
    if (viewing && ids.includes(viewing)) setViewing(null);
    try {
      await apiDelete(ids);
    } catch (e: any) {
      notify('تعذر الحذف من قاعدة البيانات: ' + String(e?.message || e), 'err');
    }
  };

  const importReports = async (rs: Report[], mode: 'upsert' | 'replace' = 'upsert') => {
    try {
      await pushReports(rs, mode);
      const { reports: fresh } = await fetchReports();
      setReports(fresh);
    } catch (e: any) {
      notify('تعذر الاستيراد: ' + String(e?.message || e), 'err');
      const m = new Map(reports.map((r) => [r.id, r]));
      rs.forEach((r) => m.set(r.id, r));
      setReports([...m.values()]);
    }
  };

  const isOwner = auth.role === 'owner';

  const nav = useMemo(() => {
    const items = [
      { v: 'dash' as View, label: t(lang, 'dash'), icon: <IconDash /> },
      { v: 'list' as View, label: t(lang, 'list'), icon: <IconList /> },
      { v: 'form' as View, label: t(lang, 'newReport'), icon: <IconPlus /> },
      { v: 'report' as View, label: t(lang, 'report'), icon: <IconDoc /> },
    ];
    if (isOwner) items.push({ v: 'accounts' as View, label: t(lang, 'accounts'), icon: <IconUsers /> });
    if (isOwner) items.push({ v: 'settings' as View, label: t(lang, 'settings'), icon: <IconGear /> });
    return items;
  }, [lang, isOwner]);

  const go = (v: View) => {
    if (v === 'form' && !editing) setEditing(blankReport(reports));
    if (!isOwner && (v === 'settings' || v === 'accounts')) v = 'dash';
    setView(v);
  };

  const currentForReport = viewing ? reports.find((r) => r.id === viewing) || null : null;

  if (auth.state === 'checking') {
    return <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', color: 'var(--muted)' }}>...</div>;
  }

  if (auth.state === 'out') {
    return <Login needsSetup={auth.needsSetup} onDone={() => { setAuth({ state: 'checking', needsSetup: false }); checkAuth(); }} />;
  }

  return (
    <div className="shell">
      <header className="topbar app-chrome">
        <div className="brand">
          <div className="brand-mark">NCR</div>
          <div>
            <div className="brand-title">{t(lang, 'appName')}</div>
            <div className="brand-sub">{t(lang, 'appSub')}</div>
          </div>
        </div>
        <div className="topbar-actions">
          <button className="btn btn-ghost btn-icon" title={t(lang, 'settingsLang')} aria-label={t(lang, 'settingsLang')}
            onClick={() => setSettings({ ...settings, lang: lang === 'ar' ? 'en' : 'ar' })}>
            <IconGlobe />
          </button>
          <button className="btn btn-ghost btn-icon" title={t(lang, 'theme')} aria-label={t(lang, 'theme')}
            onClick={() => setSettings({ ...settings, theme: settings.theme === 'light' ? 'dark' : 'light' })}>
            {settings.theme === 'light' ? <IconMoon /> : <IconSun />}
          </button>
          <button
            className="btn btn-ghost btn-sm"
            onClick={async () => {
              await fetch('/api/auth/logout', { method: 'POST' });
              setReports([]);
              setReady(false);
              setAuth({ state: 'out', needsSetup: false });
            }}
            title="خروج"
          >
            خروج
          </button>
          <button className="btn btn-primary" onClick={startNew}>
            <IconPlus size={18} />
            {t(lang, 'newReport')}
          </button>
        </div>
      </header>

      <div className="mobile-nav app-chrome">
        {nav.map((n) => (
          <button key={n.v} className="nav-item" aria-current={view === n.v ? 'page' : undefined} onClick={() => go(n.v)}>
            {n.icon}
            {n.label}
          </button>
        ))}
      </div>

      <div className="layout">
        <aside className="sidebar app-chrome">
          {nav.map((n) => (
            <button key={n.v} className="nav-item" aria-current={view === n.v ? 'page' : undefined} onClick={() => go(n.v)}>
              {n.icon}
              {n.label}
            </button>
          ))}
          <div style={{ marginTop: 'auto', fontSize: 12, color: 'var(--muted)', padding: '8px 12px' }}>
            {t(lang, 'stored')}
          </div>
        </aside>

        <main className="main">
          <div className="main-inner">
            {view === 'dash' && (
              <Dashboard reports={reports} lang={lang} onNew={startNew} onOpen={openReport} onEdit={openEdit} goList={() => go('list')} />
            )}
            {view === 'list' && (
              <ReportsList
                reports={reports}
                me={{ id: auth.id || '', role: auth.role || 'member' }}
                lang={lang}
                settings={settings}
                onOpen={openReport}
                onEdit={openEdit}
                onDelete={(ids) => removeReports(ids)}
                onNotify={notify}
                onImport={(rs) => importReports(rs)}
                onReplace={(rs) => importReports(rs, 'replace')}
                onNew={startNew}
              />
            )}
            {view === 'form' && editing && (
              <ReportForm
                report={editing}
                lang={lang}
                reports={reports}
                onChange={setEditing}
                onSave={(r) => { saveReport(r); notify(t(lang, 'saved')); }}
                onSaved={openReport}
                onCancel={() => go('list')}
              />
            )}
            {view === 'report' && (
              <ReportPreview
                reports={reports}
                lang={lang}
                settings={settings}
                current={currentForReport || reports[reports.length - 1] || null}
                onPick={(r) => setViewing(r.id)}
                onEdit={openEdit}
                onNotify={notify}
              />
            )}
            {view === 'accounts' && isOwner && (
              <AccountsPanel lang={lang} onNotify={notify} />
            )}
            {view === 'settings' && isOwner && (
              <SettingsPanel
                settings={settings}
                setSettings={setSettings}
                lang={lang}
                reports={reports}
                onImport={(rs) => importReports(rs)}
                onReplace={(rs) => importReports(rs, 'replace')}
                onNotify={notify}
              />
            )}
          </div>
        </main>
      </div>

      {toast && (
        <div
          role="status"
          style={{
            position: 'fixed', insetInlineStart: '50%', transform: 'translateX(-50%)', bottom: 24, zIndex: 50,
            background: toast.kind === 'err' ? 'var(--danger)' : 'var(--text)',
            color: toast.kind === 'err' ? '#fff' : 'var(--surface)',
            padding: '10px 18px', borderRadius: 999, fontSize: 14, boxShadow: 'var(--shadow-2)',
          }}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

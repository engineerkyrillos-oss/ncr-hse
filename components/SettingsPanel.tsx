'use client';

import { useMemo } from 'react';
import { Report, Lang, Settings } from '@/lib/types';
import { t } from '@/lib/i18n';
import { download } from '@/lib/exports';
import { parseBackup } from '@/lib/storage';
import { IconDownload, IconUpload, IconTrash } from './icons';

interface Props {
  settings: Settings;
  setSettings: (s: Settings) => void;
  lang: Lang;
  reports: Report[];
  onImport: (rs: Report[]) => void;
  onReplace: (rs: Report[]) => void;
  onNotify: (text: string, kind?: 'ok' | 'err') => void;
}

const FONTS = ['Tahoma', 'Arial', 'Times New Roman', 'Simplified Arabic', 'Traditional Arabic', 'Segoe UI'];
const SIZES: [string, number][] = [['small', -1], ['normal', 0], ['large', 1], ['larger', 2]];

export default function SettingsPanel({ settings, setSettings, lang, reports, onImport, onReplace, onNotify }: Props) {
  const depts = useMemo(() => {
    const s = new Set<string>();
    reports.forEach((r) => s.add((r.dept || '').trim() || '-'));
    return [...s];
  }, [reports]);

  const restore = async (file?: File | null) => {
    if (!file) return;
    try {
      const rs = parseBackup(await file.text());
      onImport(rs);
      onNotify(`${t(lang, 'importOk')} ${rs.length}`);
    } catch {
      onNotify(t(lang, 'importBad'), 'err');
    }
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div className="grow">
          <h1>{t(lang, 'settingsTitle')}</h1>
          <div className="page-sub">{reports.length} · {t(lang, 'stored')}</div>
        </div>
      </div>

      <section className="card">
        <div className="card-head"><h2>{t(lang, 'settingsLook')}</h2></div>
        <div className="card-body form-grid">
          <div className="field">
            <span className="label">{t(lang, 'settingsLang')}</span>
            <div className="seg">
              <button aria-pressed={lang === 'ar'} onClick={() => setSettings({ ...settings, lang: 'ar' })}>العربية</button>
              <button aria-pressed={lang === 'en'} onClick={() => setSettings({ ...settings, lang: 'en' })}>English</button>
            </div>
          </div>
          <div className="field">
            <span className="label">{t(lang, 'theme')}</span>
            <div className="seg">
              <button aria-pressed={settings.theme === 'light'} onClick={() => setSettings({ ...settings, theme: 'light' })}>{t(lang, 'light')}</button>
              <button aria-pressed={settings.theme === 'dark'} onClick={() => setSettings({ ...settings, theme: 'dark' })}>{t(lang, 'dark')}</button>
            </div>
          </div>
          <div className="field">
            <label className="label" htmlFor="font">{t(lang, 'font')}</label>
            <select id="font" className="select" value={settings.font} onChange={(e) => setSettings({ ...settings, font: e.target.value })}>
              {FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
          <div className="field">
            <label className="label" htmlFor="size">{t(lang, 'size')}</label>
            <select id="size" className="select" value={settings.zoom} onChange={(e) => setSettings({ ...settings, zoom: +e.target.value })}>
              {SIZES.map(([k, v]) => <option key={k} value={v}>{t(lang, k)}</option>)}
            </select>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head"><h2>{t(lang, 'mailRouting')}</h2></div>
        <div className="card-body stack">
          {depts.length ? (
            depts.map((d) => {
              const route = settings.mail[d] || { to: '', cc: '' };
              return (
                <div className="form-grid" key={d}>
                  <div className="field">
                    <span className="label">{d === '-' ? t(lang, 'noDept') : d}</span>
                    <span className="hint">To</span>
                  </div>
                  <div className="field">
                    <input
                      className="input"
                      dir="ltr"
                      placeholder="hse@company.com"
                      value={route.to}
                      onChange={(e) => setSettings({ ...settings, mail: { ...settings.mail, [d]: { ...route, to: e.target.value } } })}
                    />
                  </div>
                  <div className="field">
                    <input
                      className="input"
                      dir="ltr"
                      placeholder="CC"
                      value={route.cc}
                      onChange={(e) => setSettings({ ...settings, mail: { ...settings.mail, [d]: { ...route, cc: e.target.value } } })}
                    />
                  </div>
                </div>
              );
            })
          ) : (
            <span className="hint">—</span>
          )}
        </div>
      </section>

      <section className="card">
        <div className="card-head"><h2>{t(lang, 'settingsData')}</h2></div>
        <div className="card-body row">
          <button className="btn" onClick={() => download('NCR_backup.json', JSON.stringify(reports), 'application/json')}>
            <IconDownload size={18} />{t(lang, 'backup')}
          </button>
          <label className="btn" style={{ cursor: 'pointer' }}>
            <IconUpload size={18} />{t(lang, 'restore')}
            <input type="file" accept=".json" hidden onChange={(e) => restore(e.target.files?.[0])} />
          </label>
          <span className="spacer" />
          <button
            className="btn btn-danger"
            onClick={() => {
              if (confirm(t(lang, 'confirmReset'))) {
                onReplace([]);
                onNotify(t(lang, 'saved'));
              }
            }}
          >
            <IconTrash size={18} />{t(lang, 'reset')}
          </button>
        </div>
      </section>
    </div>
  );
}

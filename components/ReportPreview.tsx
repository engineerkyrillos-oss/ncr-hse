'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Report, Lang, Settings } from '@/lib/types';
import { t } from '@/lib/i18n';
import { buildSheet, buildMessage } from '@/lib/report';
import { download, downloadBlob, blobToBase64, standaloneHtml, emlWithDocx, emailList } from '@/lib/exports';
import { buildDocx, loadImage } from '@/lib/docx';
import { LOGOS } from '@/lib/logos';
import { IconPrint, IconDownload, IconDoc } from './icons';

interface Props {
  reports: Report[];
  lang: Lang;
  settings: Settings;
  current: Report | null;
  onPick: (r: Report) => void;
  onEdit: (r: Report) => void;
  onNotify: (text: string, kind?: 'ok' | 'err') => void;
}

const FONTS = ['IBM Plex Sans Arabic', 'Inter', 'Tahoma', 'Arial', 'Times New Roman'];
const SIZES: [string, number][] = [['small', -1], ['normal', 0], ['large', 1], ['larger', 2]];

export default function ReportPreview({ reports, lang, settings, current, onPick, onEdit, onNotify }: Props) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [to, setTo] = useState('');
  const [cc, setCc] = useState('');
  const [msg, setMsg] = useState('');

  const o = { font: settings.font, zoom: settings.zoom };
  const deptKey = current?.dept || '-';

  useEffect(() => {
    setMsg(current ? buildMessage(current) : '');
    const route = settings.mail[deptKey];
    setTo(route?.to || '');
    setCc(route?.cc || '');
  }, [current?.id, deptKey, settings.mail, current]);

  const sheet = useMemo(() => (current ? buildSheet(current, LOGOS) : ''), [current]);
  const images = useMemo(() => (current ? [current.p1, current.p2, current.p3].filter(Boolean) as string[] : []), [current]);

  useEffect(() => {
    const before = () => {
      const e = sheetRef.current;
      if (!e) return;
      e.style.zoom = '';
      if (e.offsetHeight > 1030) e.style.zoom = String(1030 / e.offsetHeight);
    };
    const after = () => {
      if (sheetRef.current) sheetRef.current.style.zoom = '';
    };
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, []);

  if (!reports.length || !current) {
    return <div className="card card-pad empty">{t(lang, 'noReports')}</div>;
  }

  const makeDocx = async () => {
    const logoImgs = await Promise.all(LOGOS.map((l) => loadImage(l, 90, 55)));
    const photoSrc = [current.p1, current.p2, current.p3];
    const photoImgs = await Promise.all(
      photoSrc.map((p) => (p ? loadImage(p, 150, 120) : Promise.resolve({ dataUrl: '', width: 0, height: 0 }))),
    );
    return buildDocx(current, logoImgs, photoImgs);
  };

  const saveRoute = (nextTo: string, nextCc: string) => {
    try {
      const raw = localStorage.getItem('ncr-hse-settings');
      const s = raw ? JSON.parse(raw) : {};
      s.mail = { ...(s.mail || {}), [deptKey]: { to: nextTo, cc: nextCc } };
      localStorage.setItem('ncr-hse-settings', JSON.stringify(s));
    } catch {}
  };

  return (
    <div className="stack">
      <div className="page-head app-chrome">
        <div className="grow">
          <h1>{t(lang, 'report')}</h1>
          <div className="page-sub num" dir="ltr">{current.no}</div>
        </div>
        <div className="row">
          <select className="select" style={{ width: 'auto' }} value={current.id} onChange={(e) => {
            const r = reports.find((x) => String(x.id) === e.target.value);
            if (r) onPick(r);
          }} aria-label={t(lang, 'reportPick')}>
            {reports.map((r) => <option key={r.id} value={r.id}>{r.no}</option>)}
          </select>
          <button className="btn" onClick={() => onEdit(current)}>{t(lang, 'edit')}</button>
          <button className="btn btn-primary" onClick={() => window.print()}>
            <IconPrint size={18} />{t(lang, 'print')}
          </button>
        </div>
      </div>

      <div className="card card-pad app-chrome">
        <div className="toolbar">
          <div className="field">
            <label className="label" htmlFor="ff">{t(lang, 'font')}</label>
            <select
              id="ff"
              className="select"
              value={settings.font}
              onChange={(e) => {
                const raw = localStorage.getItem('ncr-hse-settings');
                const s = raw ? JSON.parse(raw) : {};
                s.font = e.target.value;
                localStorage.setItem('ncr-hse-settings', JSON.stringify(s));
                location.reload();
              }}
            >
              {FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
          <div className="field">
            <label className="label" htmlFor="fs">{t(lang, 'size')}</label>
            <select
              id="fs"
              className="select"
              value={settings.zoom}
              onChange={(e) => {
                const raw = localStorage.getItem('ncr-hse-settings');
                const s = raw ? JSON.parse(raw) : {};
                s.zoom = +e.target.value;
                localStorage.setItem('ncr-hse-settings', JSON.stringify(s));
                location.reload();
              }}
            >
              {SIZES.map(([k, v]) => <option key={k} value={v}>{t(lang, k)}</option>)}
            </select>
          </div>
          <span className="spacer" />
          <button
            className="btn"
            onClick={async () => {
              try {
                const blob = await makeDocx();
                downloadBlob(current.no + '.docx', blob);
              } catch (e: any) {
                onNotify('تعذر إنشاء ملف Word: ' + String(e?.message || e), 'err');
              }
            }}
          >
            <IconDownload size={18} />{t(lang, 'word')}
          </button>
          <button
            className="btn"
            onClick={() => download(current.no + '.html', standaloneHtml(current, LOGOS, o), 'text/html')}
          >
            <IconDoc size={18} />{t(lang, 'html')}
          </button>
        </div>
      </div>

      <div className="sheet-wrap">
        <div
          id="sheet"
          ref={sheetRef}
          style={{
            fontFamily: `"${settings.font}"`,
            ['--fs' as any]: 14 + settings.zoom * 1.5 + 'px',
            ['--ps' as any]: 11 + settings.zoom + 'px',
          }}
          dangerouslySetInnerHTML={{ __html: sheet }}
        />
      </div>

      <div className="card card-pad stack app-chrome">
        <h2>{t(lang, 'msgTitle')}</h2>
        <div className="form-grid">
          <div className="field">
            <label className="label" htmlFor="to">{t(lang, 'to')}</label>
            <input id="to" className="input" dir="ltr" value={to} onChange={(e) => setTo(e.target.value)} onBlur={() => saveRoute(to, cc)} />
          </div>
          <div className="field">
            <label className="label" htmlFor="cc">{t(lang, 'cc')}</label>
            <input id="cc" className="input" dir="ltr" value={cc} onChange={(e) => setCc(e.target.value)} onBlur={() => saveRoute(to, cc)} />
          </div>
        </div>
        <textarea className="textarea" rows={12} value={msg} onChange={(e) => setMsg(e.target.value)} />
        <div className="row">
          <button
            className="btn btn-primary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(msg);
              } catch {
                const ta = document.createElement('textarea');
                ta.value = msg;
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                ta.remove();
              }
              onNotify(t(lang, 'copied'));
            }}
          >
            {t(lang, 'copy')}
          </button>
          <button className="btn" onClick={() => window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank')}>
            {t(lang, 'whatsapp')}
          </button>
          <button
            className="btn"
            onClick={() => {
              location.href = `mailto:${emailList(to)}?cc=${emailList(cc)}&subject=${encodeURIComponent(current.no)}&body=${encodeURIComponent(msg)}`;
            }}
          >
            {t(lang, 'mail')}
          </button>
          <button
            className="btn"
            onClick={async () => {
              if (!emailList(to)) return onNotify(t(lang, 'needEmail'), 'err');
              saveRoute(to, cc);
              try {
                const blob = await makeDocx();
                const b64 = await blobToBase64(blob);
                const name = (current.no || 'NCR').replace(/[^\w-]+/g, '-') + '.docx';
                download(current.no + '.eml', emlWithDocx(current, emailList(to), emailList(cc), msg, b64, name), 'message/rfc822');
              } catch (e: any) {
                onNotify('تعذر إنشاء الإيميل: ' + String(e?.message || e), 'err');
              }
            }}
          >
            {t(lang, 'email')}
          </button>
        </div>
      </div>
    </div>
  );
}

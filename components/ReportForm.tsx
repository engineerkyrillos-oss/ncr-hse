'use client';

import { useState } from 'react';
import { Report, Lang, CATEGORIES, PRIORITIES, FOLLOW, STATE_CLOSED, STATE_OPEN, CATEGORY_EN, PRIORITY_EN } from '@/lib/types';
import { t } from '@/lib/i18n';
import { correctReport, level, levelKey, validate } from '@/lib/ncr';

interface Props {
  report: Report;
  lang: Lang;
  reports: Report[];
  onChange: (r: Report) => void;
  onSave: (r: Report) => void;
  onSaved: (r: Report) => void;
  onCancel: () => void;
}

const PHOTO_KEYS: [keyof Report, string][] = [
  ['p1', 'photo1'],
  ['p2', 'photo2'],
  ['p3', 'photo3'],
];

export default function ReportForm({ report, lang, reports, onChange, onSave, onSaved, onCancel }: Props) {
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const set = (k: keyof Report, v: any) => onChange({ ...report, [k]: v });

  const errText = (code: string) =>
    ({
      desc: t(lang, 'errDesc'),
      no: t(lang, 'errNo'),
      dup: t(lang, 'errDup'),
      sev: t(lang, 'errSev'),
      date: t(lang, 'errDate'),
    } as Record<string, string>)[code] || '';

  const save = () => {
    const err = validate(report, reports);
    if (err) {
      setMsg({ kind: 'err', text: errText(err) });
      return;
    }
    onSave(report);
    setMsg({ kind: 'ok', text: t(lang, 'saved') });
  };

  const pickPhoto = (key: keyof Report, file?: File | null) => {
    if (!file) return;
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas');
      const s = Math.min(1, 700 / Math.max(im.width, im.height));
      c.width = im.width * s;
      c.height = im.height * s;
      c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height);
      set(key, c.toDataURL('image/jpeg', 0.6));
    };
    im.src = URL.createObjectURL(file);
  };

  const sevNum = +report.sev || 0;
  const lv = levelKey(sevNum);

  return (
    <div className="stack">
      <div className="page-head">
        <div className="grow">
          <h1>{t(lang, 'form')}</h1>
          <div className="page-sub num" dir="ltr">{report.no || '—'}</div>
        </div>
        <div className="row">
          <button className="btn" onClick={onCancel}>{t(lang, 'list')}</button>
          <button className="btn btn-primary" onClick={save}>{t(lang, 'save')}</button>
        </div>
      </div>

      <section className="card">
        <div className="card-head"><h2>{t(lang, 'section1')}</h2></div>
        <div className="card-body">
          <div className="form-grid">
            <div className="field">
              <label className="label" htmlFor="no">{t(lang, 'no')}</label>
              <input id="no" className="input num" dir="ltr" value={report.no} onChange={(e) => set('no', e.target.value)} />
            </div>
            <div className="field">
              <label className="label" htmlFor="date">{t(lang, 'date')}</label>
              <input id="date" className="input num" type="date" value={report.date} onChange={(e) => set('date', e.target.value)} />
            </div>
            <div className="field">
              <label className="label" htmlFor="plant">{t(lang, 'plant')}</label>
              <input id="plant" className="input" value={report.plant} onChange={(e) => set('plant', e.target.value)} />
            </div>
            <div className="field">
              <label className="label" htmlFor="dept">{t(lang, 'dept')}</label>
              <input id="dept" className="input" value={report.dept} onChange={(e) => set('dept', e.target.value)} placeholder="اكتب اسم القسم" />
              <span className="hint">{t(lang, 'formHelp')}</span>
            </div>
            <div className="field">
              <label className="label" htmlFor="loc">{t(lang, 'loc')}</label>
              <input id="loc" className="input" value={report.loc} onChange={(e) => set('loc', e.target.value)} />
            </div>
            <div className="field">
              <label className="label" htmlFor="by">{t(lang, 'by')}</label>
              <input id="by" className="input" value={report.by} onChange={(e) => set('by', e.target.value)} />
            </div>
            <div className="field">
              <label className="label" htmlFor="time">{t(lang, 'time')}</label>
              <input id="time" className="input num" type="time" value={report.time} onChange={(e) => set('time', e.target.value)} />
            </div>
            <div className="field">
              <label className="label" htmlFor="hse">{t(lang, 'hse')}</label>
              <input id="hse" className="input" value={report.hse} onChange={(e) => set('hse', e.target.value)} />
            </div>
            <div className="field">
              <label className="label" htmlFor="mgr">{t(lang, 'mgr')}</label>
              <input id="mgr" className="input" value={report.mgr} onChange={(e) => set('mgr', e.target.value)} />
            </div>
            <div className="field">
              <label className="label" htmlFor="cat">{t(lang, 'cat')}</label>
              <select id="cat" className="select" value={report.cat} onChange={(e) => set('cat', e.target.value)}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{lang === 'ar' ? c : CATEGORY_EN[c]}</option>)}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="pri">{t(lang, 'pri')}</label>
              <select id="pri" className="select" value={report.pri} onChange={(e) => set('pri', e.target.value)}>
                {PRIORITIES.map((p) => <option key={p} value={p}>{lang === 'ar' ? p : PRIORITY_EN[p]}</option>)}
              </select>
            </div>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h2>{t(lang, 'section2')}</h2>
          <span className="spacer" />
          <button
            className="btn btn-sm"
            onClick={() => {
              onChange(correctReport(report));
              setMsg({ kind: 'ok', text: t(lang, 'spellDone') });
            }}
          >
            {t(lang, 'spell')}
          </button>
        </div>
        <div className="card-body stack">
          <div className="field">
            <label className="label" htmlFor="desc">{t(lang, 'desc')}</label>
            <textarea id="desc" className="textarea" rows={4} value={report.desc} onChange={(e) => set('desc', e.target.value)} />
          </div>
          <div className="field">
            <label className="label" htmlFor="risk">{t(lang, 'risk')}</label>
            <textarea id="risk" className="textarea" rows={3} value={report.risk} onChange={(e) => set('risk', e.target.value)} />
          </div>
          <div className="field">
            <span className="label">{t(lang, 'sev')}</span>
            <div className="sev-wrap">
              <input
                className="sev-slider"
                type="range"
                min={1}
                max={10}
                value={sevNum || 5}
                onChange={(e) => set('sev', +e.target.value)}
                aria-label={t(lang, 'sev')}
              />
              <div className="sev-scale">
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                  <span
                    key={n}
                    className={`sev-dot ${n <= 3 ? 'sev-low' : n <= 7 ? 'sev-mid' : 'sev-high'}`}
                    data-on={sevNum === n}
                    onClick={() => set('sev', n)}
                  >
                    {n}
                  </span>
                ))}
              </div>
              <span className={`badge badge-${lv === 'high' ? 'crit' : lv === 'mid' ? 'open' : 'closed'}`}>
                {sevNum || '—'} · {level(sevNum) || '—'}
              </span>
            </div>
            <span className="hint">{t(lang, 'sevHint')}</span>
          </div>
          <div className="photo-grid">
            {PHOTO_KEYS.map(([key, labelKey]) => (
              <div className="photo-slot" key={key as string}>
                <div className="cap">{t(lang, labelKey)}</div>
                {report[key] ? (
                  <>
                    <img src={String(report[key])} alt="" />
                    <button className="btn btn-sm btn-ghost" onClick={() => set(key, '')}>{t(lang, 'remove')}</button>
                  </>
                ) : (
                  <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
                    {t(lang, 'addPhoto')}
                    <input type="file" accept="image/*" hidden onChange={(e) => pickPhoto(key, e.target.files?.[0])} />
                  </label>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head"><h2>{t(lang, 'section3')}</h2></div>
        <div className="card-body stack">
          {[1, 2, 3].map((i) => (
            <div className="form-grid" key={i}>
              <div className="field full">
                <label className="label" htmlFor={`a${i}`}>{t(lang, 'action')} {i}</label>
                <textarea
                  id={`a${i}`}
                  className="textarea"
                  rows={2}
                  value={(report as any)['a' + i] || ''}
                  onChange={(e) => set('a' + i as keyof Report, e.target.value)}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor={`o${i}`}>{t(lang, 'owner')} {i}</label>
                <input
                  id={`o${i}`}
                  className="input"
                  value={(report as any)['o' + i] || ''}
                  onChange={(e) => set('o' + i as keyof Report, e.target.value)}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor={`d${i}`}>{t(lang, 'due')} {i}</label>
                <input
                  id={`d${i}`}
                  className="input num"
                  type="date"
                  value={(report as any)['d' + i] || ''}
                  onChange={(e) => set('d' + i as keyof Report, e.target.value)}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor={`s${i}`}>{t(lang, 'follow')} {i}</label>
                <select
                  id={`s${i}`}
                  className="select"
                  value={(report as any)['s' + i] || 'Pending'}
                  onChange={(e) => set('s' + i as keyof Report, e.target.value)}
                >
                  {FOLLOW.map((f) => <option key={f} value={f}>{f === 'Done' ? t(lang, 'actionsDone') : t(lang, 'actionsPending')}</option>)}
                </select>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="card-head"><h2>{t(lang, 'section4')}</h2></div>
        <div className="card-body stack">
          <div className="field">
            <label className="label" htmlFor="root">{t(lang, 'root')}</label>
            <textarea id="root" className="textarea" rows={3} value={report.root} onChange={(e) => set('root', e.target.value)} />
          </div>
          <div className="field">
            <label className="label" htmlFor="prev">{t(lang, 'prev')}</label>
            <textarea id="prev" className="textarea" rows={3} value={report.prev} onChange={(e) => set('prev', e.target.value)} />
          </div>
          <div className="field">
            <label className="label" htmlFor="follow">{t(lang, 'followup')}</label>
            <textarea id="follow" className="textarea" rows={3} value={report.follow} onChange={(e) => set('follow', e.target.value)} />
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head"><h2>{t(lang, 'section5')}</h2></div>
        <div className="card-body form-grid">
          <div className="field">
            <label className="label" htmlFor="state">{t(lang, 'state')}</label>
            <select id="state" className="select" value={report.state} onChange={(e) => set('state', e.target.value)}>
              <option value={STATE_OPEN}>{STATE_OPEN}</option>
              <option value={STATE_CLOSED}>{STATE_CLOSED}</option>
            </select>
          </div>
          <div className="field">
            <label className="label" htmlFor="cdate">{t(lang, 'cdate')}</label>
            <input id="cdate" className="input num" type="date" value={report.cdate} onChange={(e) => set('cdate', e.target.value)} />
          </div>
        </div>
      </section>

      <div className="row">
        <span className={`msg ${msg?.kind === 'err' ? 'err' : msg?.kind === 'ok' ? 'ok' : ''}`} role="status">{msg?.text || ''}</span>
        <span className="spacer" />
        <button className="btn" onClick={onCancel}>{t(lang, 'list')}</button>
        <button
          className="btn"
          onClick={() => {
            const err = validate(report, reports);
            if (err) return setMsg({ kind: 'err', text: errText(err) });
            onSave(report);
            onSaved(report);
          }}
        >
          {t(lang, 'report')}
        </button>
        <button className="btn btn-primary" onClick={save}>{t(lang, 'save')}</button>
      </div>
    </div>
  );
}

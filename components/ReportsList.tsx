'use client';

import { useMemo, useState } from 'react';
import { Report, Lang, Settings, CATEGORIES, PRIORITIES, STATE_CLOSED, STATE_OPEN, CATEGORY_EN } from '@/lib/types';
import { t } from '@/lib/i18n';
import { COLUMNS, isClosed, isLate, level, levelKey, toCsv } from '@/lib/ncr';
import { download } from '@/lib/exports';
import { parseBackup } from '@/lib/storage';
import { IconSearch, IconPrint, IconDownload, IconUpload, IconTrash, IconEdit, IconEye } from './icons';

interface Props {
  reports: Report[];
  me?: { id: string; role: string };
  lang: Lang;
  settings: Settings;
  onOpen: (r: Report) => void;
  onEdit: (r: Report) => void;
  onDelete: (ids: number[]) => void;
  onNotify: (text: string, kind?: 'ok' | 'err') => void;
  onImport: (rs: Report[]) => void;
  onReplace: (rs: Report[]) => void;
  onNew: () => void;
}

type SortKey = 'no' | 'date' | 'sev' | 'state';

export default function ReportsList({ reports, me, lang, onOpen, onEdit, onDelete, onNotify, onImport, onNew }: Props) {
  const canManage = (r: Report) =>
    !me || me.role === 'owner' || r.ownerId === null || r.ownerId === undefined || String(r.ownerId) === String(me.id);
  const [q, setQ] = useState('');
  const [month, setMonth] = useState('');
  const [dept, setDept] = useState('');
  const [cat, setCat] = useState('');
  const [pri, setPri] = useState('');
  const [state, setState] = useState('');
  const [lateOnly, setLateOnly] = useState(false);
  const [sort, setSort] = useState<SortKey>('date');
  const [dir, setDir] = useState<'asc' | 'desc'>('desc');
  const [sel, setSel] = useState<number[]>([]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    let list = reports.filter((r) => {
      if (month && !(r.date || '').startsWith(month)) return false;
      if (dept && !(r.dept || '').toLowerCase().includes(dept.trim().toLowerCase())) return false;
      if (cat && r.cat !== cat) return false;
      if (pri && r.pri !== pri) return false;
      if (state && r.state !== state) return false;
      if (lateOnly && !isLate(r)) return false;
      if (term) {
        const hay = [r.no, r.plant, r.dept, r.loc, r.by, r.desc, r.risk, r.root, r.prev, r.follow, r.a1, r.a2, r.a3]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
    list = list.slice().sort((a, b) => {
      let v = 0;
      if (sort === 'no') v = (a.no || '').localeCompare(b.no || '');
      else if (sort === 'date') v = (a.date || '').localeCompare(b.date || '');
      else if (sort === 'sev') v = (+a.sev || 0) - (+b.sev || 0);
      else v = (a.state || '').localeCompare(b.state || '');
      return dir === 'asc' ? v : -v;
    });
    return list;
  }, [reports, q, month, dept, cat, pri, state, lateOnly, sort, dir]);

  const allSelected = filtered.length > 0 && filtered.every((r) => sel.includes(r.id));

  const toggle = (id: number) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const sortBy = (k: SortKey) => {
    if (sort === k) setDir(dir === 'asc' ? 'desc' : 'asc');
    else {
      setSort(k);
      setDir(k === 'no' || k === 'date' ? 'desc' : 'asc');
    }
  };

  const printList = () => {
    const rows = filtered
      .map(
        (r) =>
          `<tr><td>${r.no}</td><td>${r.date}</td><td>${r.dept || ''}</td><td>${r.cat}</td><td>${r.sev}</td><td>${level(+r.sev)}</td><td>${r.state}</td><td>${isLate(r) ? 'متأخر' : ''}</td></tr>`,
      )
      .join('');
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(
      `<!doctype html><html dir="rtl" lang="ar"><meta charset="utf-8"><title>سجل تقارير عدم المطابقة</title><style>body{font:12px/1.5 Tahoma,sans-serif;padding:12px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #889;padding:4px 6px;text-align:right}h1{font-size:16px}@page{size:A4 landscape;margin:10mm}</style><h1>سجل تقارير عدم المطابقة — ${filtered.length} تقرير</h1><table><tr><th>رقم التقرير</th><th>التاريخ</th><th>القسم</th><th>التصنيف</th><th>الدرجة</th><th>المستوى</th><th>الحالة</th><th>الموعد</th></tr>${rows}</table>`,
    );
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 300);
  };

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
          <h1>{t(lang, 'list')}</h1>
          <div className="page-sub">
            {filtered.length} / {reports.length}
          </div>
        </div>
        <div className="row">
          <button className="btn" onClick={printList}><IconPrint size={18} />{t(lang, 'printList')}</button>
          <button className="btn" onClick={() => download(`NCR_${month || 'all'}.csv`, toCsv(filtered, lang), 'text/csv')}>
            <IconDownload size={18} />{t(lang, 'exportCsv')}
          </button>
          <label className="btn" style={{ cursor: 'pointer' }}>
            <IconUpload size={18} />{t(lang, 'restore')}
            <input type="file" accept=".json" hidden onChange={(e) => restore(e.target.files?.[0])} />
          </label>
          <button className="btn btn-primary" onClick={onNew}>{t(lang, 'newReport')}</button>
        </div>
      </div>

      <div className="card card-pad">
        <div className="toolbar">
          <div className="field" style={{ flex: '1 1 220px' }}>
            <label className="label" htmlFor="q">{t(lang, 'search')}</label>
            <div style={{ position: 'relative' }}>
              <input id="q" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="NCR-2026-12-01 / وصف / مسؤول" />
              <span style={{ position: 'absolute', insetInlineEnd: 10, top: 10, color: 'var(--muted)' }}><IconSearch size={18} /></span>
            </div>
          </div>
          <div className="field">
            <label className="label" htmlFor="mo">{t(lang, 'filterMonth')}</label>
            <input id="mo" className="input" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
          </div>
          <div className="field">
            <label className="label" htmlFor="dp">{t(lang, 'filterDept')}</label>
            <input id="dp" className="input" value={dept} onChange={(e) => setDept(e.target.value)} placeholder="—" />
          </div>
          <div className="field">
            <label className="label" htmlFor="ca">{t(lang, 'filterCat')}</label>
            <select id="ca" className="select" value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="">{t(lang, 'all')}</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{lang === 'ar' ? c : CATEGORY_EN[c]}</option>)}
            </select>
          </div>
          <div className="field">
            <label className="label" htmlFor="pr">{t(lang, 'filterPri')}</label>
            <select id="pr" className="select" value={pri} onChange={(e) => setPri(e.target.value)}>
              <option value="">{t(lang, 'all')}</option>
              {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <div className="field">
            <label className="label" htmlFor="st">{t(lang, 'filterState')}</label>
            <select id="st" className="select" value={state} onChange={(e) => setState(e.target.value)}>
              <option value="">{t(lang, 'all')}</option>
              <option value={STATE_OPEN}>{STATE_OPEN}</option>
              <option value={STATE_CLOSED}>{STATE_CLOSED}</option>
            </select>
          </div>
          <label className="row" style={{ gap: 8, minHeight: 40, alignItems: 'center' }}>
            <input type="checkbox" checked={lateOnly} onChange={(e) => setLateOnly(e.target.checked)} />
            <span className="label">{t(lang, 'overdue')}</span>
          </label>
          <button
            className="btn btn-ghost"
            onClick={() => { setQ(''); setMonth(''); setDept(''); setCat(''); setPri(''); setState(''); setLateOnly(false); }}
          >
            {t(lang, 'clear')}
          </button>
        </div>
      </div>

      {sel.length > 0 && (
        <div className="card card-pad row">
          <strong>{sel.length} {t(lang, 'selected')}</strong>
          <span className="spacer" />
          <button
            className="btn btn-sm btn-danger"
            onClick={() => {
              if (confirm(t(lang, 'confirmBulkDel'))) {
                onDelete(sel);
                setSel([]);
              }
            }}
          >
            <IconTrash size={16} />{t(lang, 'del')}
          </button>
        </div>
      )}

      <div className="card">
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th style={{ width: 36 }}>
                  <input
                    type="checkbox"
                    aria-label="select all"
                    checked={allSelected}
                    onChange={(e) => setSel(e.target.checked ? filtered.map((r) => r.id) : [])}
                  />
                </th>
                <th><button className="btn btn-ghost btn-sm" onClick={() => sortBy('no')}>{t(lang, 'no')}</button></th>
                <th><button className="btn btn-ghost btn-sm" onClick={() => sortBy('date')}>{t(lang, 'date')}</button></th>
                <th>{t(lang, 'dept')}</th>
                <th>{t(lang, 'cat')}</th>
                <th><button className="btn btn-ghost btn-sm" onClick={() => sortBy('sev')}>{t(lang, 'sev')}</button></th>
                <th>{t(lang, 'desc')}</th>
                <th><button className="btn btn-ghost btn-sm" onClick={() => sortBy('state')}>{t(lang, 'state')}</button></th>
                <th style={{ width: 150 }} />
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id}>
                  <td>
                    <input type="checkbox" checked={sel.includes(r.id)} onChange={() => toggle(r.id)} aria-label={r.no} />
                  </td>
                  <td className="num" dir="ltr" style={{ whiteSpace: 'nowrap' }}>{r.no}</td>
                  <td className="num" dir="ltr">{r.date}</td>
                  <td>{r.dept || '—'}</td>
                  <td><span className={`badge ${r.cat === 'حالة حرجة' ? 'badge-crit' : 'badge-neutral'}`}>{lang === 'ar' ? r.cat : CATEGORY_EN[r.cat]}</span></td>
                  <td>
                    <span className={`badge badge-${levelKey(+r.sev) === 'high' ? 'crit' : levelKey(+r.sev) === 'mid' ? 'open' : 'closed'}`}>
                      {r.sev} · {level(+r.sev)}
                    </span>
                  </td>
                  <td className="clamp"><div className="clamp-2">{r.desc}</div></td>
                  <td>
                    <span className={`badge ${isClosed(r) ? 'badge-closed' : 'badge-open'}`}>
                      {isClosed(r) ? t(lang, 'closed') : t(lang, 'open')}
                    </span>
                    {isLate(r) ? <span className="badge badge-late" style={{ marginInlineStart: 4 }}>{t(lang, 'overdue')}</span> : null}
                  </td>
                  <td>
                    <div className="row-actions">
                      <button className="btn btn-sm btn-ghost" title={t(lang, 'view')} onClick={() => onOpen(r)}><IconEye size={16} /></button>
                      {canManage(r) && (
                        <button className="btn btn-sm btn-ghost" title={t(lang, 'edit')} onClick={() => onEdit(r)}><IconEdit size={16} /></button>
                      )}
                      {canManage(r) && (
                        <button
                          className="btn btn-sm btn-ghost"
                          title={t(lang, 'del')}
                          onClick={() => {
                            if (confirm(t(lang, 'confirmDel'))) onDelete([r.id]);
                          }}
                        >
                          <IconTrash size={16} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!filtered.length && <div className="empty">{t(lang, 'emptyFilter')}</div>}
      </div>

      <div className="hint">
        {COLUMNS.length} · {t(lang, 'stored')}
      </div>
    </div>
  );
}

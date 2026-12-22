'use client';

import { useMemo } from 'react';
import { Report, Lang, CATEGORIES, CATEGORY_EN } from '@/lib/types';
import { t } from '@/lib/i18n';
import { isClosed, isLate, level, levelKey } from '@/lib/ncr';
import { IconWarn, IconPlus, IconDoc } from './icons';

interface Props {
  reports: Report[];
  lang: Lang;
  onNew: () => void;
  onOpen: (r: Report) => void;
  onEdit: (r: Report) => void;
  goList: () => void;
}

export default function Dashboard({ reports, lang, onNew, onOpen, onEdit, goList }: Props) {
  const stats = useMemo(() => {
    const total = reports.length;
    const closed = reports.filter(isClosed).length;
    const open = total - closed;
    const late = reports.filter(isLate).length;
    const criticalOpen = reports.filter((r) => !isClosed(r) && (r.cat === 'حالة حرجة' || +r.sev >= 8)).length;
    const sevValues = reports.map((r) => +r.sev).filter((n) => n >= 1 && n <= 10);
    const avg = sevValues.length ? sevValues.reduce((a, b) => a + b, 0) / sevValues.length : 0;
    const month = new Date().toISOString().slice(0, 7);
    const thisMonth = reports.filter((r) => (r.date || '').startsWith(month)).length;
    const byCat = CATEGORIES.map((c) => ({ c, n: reports.filter((r) => r.cat === c).length }));
    const bySev = Array.from({ length: 10 }, (_, i) => reports.filter((r) => +r.sev === i + 1).length);
    const deptMap = new Map<string, number>();
    reports.forEach((r) => {
      const k = (r.dept || '—').trim() || '—';
      deptMap.set(k, (deptMap.get(k) || 0) + 1);
    });
    const byDept = [...deptMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
    const months: { m: string; n: number }[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = d.toISOString().slice(0, 7);
      months.push({ m: key, n: reports.filter((r) => (r.date || '').startsWith(key)).length });
    }
    const attention = reports
      .filter((r) => !isClosed(r) && (isLate(r) || +r.sev >= 8 || r.cat === 'حالة حرجة'))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 5);
    const latest = reports.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 5);
    return { total, closed, open, late, criticalOpen, avg, thisMonth, byCat, bySev, byDept, months, attention, latest };
  }, [reports]);

  const maxSev = Math.max(1, ...stats.bySev);
  const maxCat = Math.max(1, ...stats.byCat.map((x) => x.n));
  const maxDept = Math.max(1, ...stats.byDept.map((x) => x[1]));
  const maxMonth = Math.max(1, ...stats.months.map((x) => x.n));

  const kpis = [
    { label: t(lang, 'total'), value: stats.total, note: `${stats.thisMonth} ${t(lang, 'thisMonth')}`, accent: true },
    { label: t(lang, 'open'), value: stats.open, note: '' },
    { label: t(lang, 'overdue'), value: stats.late, note: '', danger: stats.late > 0 },
    { label: t(lang, 'closed'), value: stats.closed, note: '' },
    { label: t(lang, 'criticalOpen'), value: stats.criticalOpen, note: '', danger: stats.criticalOpen > 0 },
    { label: t(lang, 'avgSev'), value: stats.avg ? stats.avg.toFixed(1) : '—', note: level(Math.round(stats.avg)) },
  ];

  if (!reports.length) {
    return (
      <div className="card card-pad empty">
        <IconDoc size={32} />
        <div>{t(lang, 'noReports')}</div>
        <button className="btn btn-primary" onClick={onNew}>
          <IconPlus size={18} />
          {t(lang, 'newReport')}
        </button>
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="page-head">
        <div className="grow">
          <h1>{t(lang, 'dash')}</h1>
          <div className="page-sub">{t(lang, 'appSub')}</div>
        </div>
        <button className="btn" onClick={goList}>
          {t(lang, 'list')}
        </button>
      </div>

      <div className="grid-kpi">
        {kpis.map((k) => (
          <div key={k.label} className={`card kpi${k.accent ? ' kpi-accent' : ''}`}>
            <span className="kpi-label">{k.label}</span>
            <span className="kpi-value" style={k.danger ? { color: 'var(--danger)' } : undefined}>
              {k.value}
            </span>
            {k.note ? <span className="kpi-note">{k.note}</span> : null}
          </div>
        ))}
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-head">
            <h2>{t(lang, 'bySeverity')}</h2>
          </div>
          <div className="card-body">
            <div className="sev-bars">
              {stats.bySev.map((n, i) => {
                const s = i + 1;
                const cls = s <= 3 ? 'sev-low' : s <= 7 ? 'sev-mid' : 'sev-high';
                return <div key={i} className={`sev-bar ${cls}`} style={{ height: `${Math.max(4, (n / maxSev) * 100)}%` }} title={`${s}: ${n}`} />;
              })}
            </div>
            <div className="sev-legend">
              <span>1</span>
              <span>3</span>
              <span>5</span>
              <span>7</span>
              <span>10</span>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <h2>{t(lang, 'byCategory')}</h2>
          </div>
          <div className="card-body bar-chart">
            {stats.byCat.map((c) => (
              <div className="bar-row" key={c.c}>
                <span>{lang === 'ar' ? c.c : CATEGORY_EN[c.c] || c.c}</span>
                <span className="bar-track">
                  <span className="bar-fill" style={{ width: `${(c.n / maxCat) * 100}%`, display: 'block' }} />
                </span>
                <span className="bar-val">{c.n}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <h2>{t(lang, 'trend')}</h2>
          </div>
          <div className="card-body bar-chart">
            {stats.months.map((m) => (
              <div className="bar-row" key={m.m}>
                <span className="num" dir="ltr">{m.m}</span>
                <span className="bar-track">
                  <span className="bar-fill" style={{ width: `${(m.n / maxMonth) * 100}%`, display: 'block' }} />
                </span>
                <span className="bar-val">{m.n}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <h2>{t(lang, 'byDept')}</h2>
          </div>
          <div className="card-body bar-chart">
            {stats.byDept.length ? (
              stats.byDept.map(([d, n]) => (
                <div className="bar-row" key={d}>
                  <span title={d} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d}</span>
                  <span className="bar-track">
                    <span className="bar-fill" style={{ width: `${(n / maxDept) * 100}%`, display: 'block' }} />
                  </span>
                  <span className="bar-val">{n}</span>
                </div>
              ))
            ) : (
              <div className="hint">—</div>
            )}
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-head">
            <h2>{t(lang, 'needsAttention')}</h2>
            <span className="spacer" />
            <span className="badge badge-late">
              <IconWarn size={14} />
              {stats.attention.length}
            </span>
          </div>
          <div className="card-body">
            {stats.attention.length ? (
              stats.attention.map((r) => (
                <div className="list-item" key={r.id}>
                  <div className="grow">
                    <div className="t num" dir="ltr">{r.no}</div>
                    <div className="s clamp-2">{r.desc}</div>
                  </div>
                  {isLate(r) ? <span className="badge badge-late">{t(lang, 'overdue')}</span> : null}
                  <span className={`badge badge-${levelKey(+r.sev) === 'high' ? 'crit' : 'neutral'}`}>{level(+r.sev)}</span>
                  <button className="btn btn-sm" onClick={() => onOpen(r)}>{t(lang, 'view')}</button>
                </div>
              ))
            ) : (
              <div className="hint">{t(lang, 'emptyFilter')}</div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <h2>{t(lang, 'recent')}</h2>
          </div>
          <div className="card-body">
            {stats.latest.map((r) => (
              <div className="list-item" key={r.id}>
                <div className="grow">
                  <div className="t num" dir="ltr">{r.no}</div>
                  <div className="s">{r.dept} · {r.date}</div>
                </div>
                <span className={`badge ${isClosed(r) ? 'badge-closed' : 'badge-open'}`}>
                  {isClosed(r) ? t(lang, 'closed') : t(lang, 'open')}
                </span>
                <button className="btn btn-sm btn-ghost" onClick={() => onEdit(r)}>{t(lang, 'edit')}</button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

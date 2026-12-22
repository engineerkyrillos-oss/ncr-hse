import { Report, STATE_CLOSED } from './types';

export const uid = () => Date.now() + Math.floor(Math.random() * 1000);

export const today = () => new Date().toLocaleDateString('en-CA');

export const level = (n: number) => (!n ? '' : n <= 3 ? 'منخفضة' : n <= 7 ? 'متوسطة' : 'عالية');

export const levelKey = (n: number) => (!n ? '' : n <= 3 ? 'low' : n <= 7 ? 'mid' : 'high');

export const isClosed = (r: Report) => r.state === STATE_CLOSED;

export function isLate(r: Report): boolean {
  if (isClosed(r)) return false;
  const t = today();
  return [1, 2, 3].some((i) => {
    const a = (r as any)['a' + i];
    const d = (r as any)['d' + i];
    const s = (r as any)['s' + i];
    return !!a && !!d && s !== 'Done' && d < t;
  });
}

export const acts = (r: Report, k: string) =>
  [1, 2, 3]
    .filter((i) => (r as any)['a' + i])
    .map((i) => i + '- ' + ((r as any)[k + i] || ''))
    .join('\n');

export const actionCount = (r: Report) => [1, 2, 3].filter((i) => (r as any)['a' + i]).length;

export const doneCount = (r: Report) =>
  [1, 2, 3].filter((i) => (r as any)['a' + i] && (r as any)['s' + i] === 'Done').length;

export function nextNo(reports: Report[], date: string): string {
  const p = 'NCR-' + (date || today()).slice(0, 7) + '-';
  const max = Math.max(
    0,
    ...reports
      .filter((r) => (r.no || '').startsWith(p))
      .map((r) => +r.no.slice(p.length) || 0),
  );
  return p + String(max + 1).padStart(2, '0');
}

export function blankReport(reports: Report[]): Report {
  const d = today();
  return {
    id: uid(),
    no: nextNo(reports, d),
    date: d,
    plant: '',
    dept: '',
    loc: '',
    by: '',
    time: '',
    hse: '',
    mgr: '',
    cat: 'توصيات',
    pri: 'فورية',
    desc: '',
    risk: '',
    sev: 5,
    a1: '',
    o1: '',
    d1: '',
    s1: 'Pending',
    a2: '',
    o2: '',
    d2: '',
    s2: 'Pending',
    a3: '',
    o3: '',
    d3: '',
    s3: 'Pending',
    root: '',
    prev: '',
    follow: '',
    cdate: '',
    state: 'مفتوح',
    p1: '',
    p2: '',
    p3: '',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export function validate(r: Report, all: Report[]): string | null {
  if (!String(r.desc || '').trim()) return 'desc';
  if (!String(r.no || '').trim()) return 'no';
  if (all.some((x) => x.id !== r.id && x.no === r.no)) return 'dup';
  if (!r.date) return 'date';
  const sev = +r.sev;
  if (!sev || sev < 1 || sev > 10) return 'sev';
  return null;
}

/** التصحيح: قاموس قابل للزيادة [الخطأ، الصواب] */
export const SPELLING: [string, string][] = [
  ['الى', 'إلى'], ['او', 'أو'], ['اذا', 'إذا'], ['اثناء', 'أثناء'], ['تامين', 'تأمين'],
  ['اصلاح', 'إصلاح'], ['ازالة', 'إزالة'], ['اعادة', 'إعادة'], ['ادراج', 'إدراج'], ['اجراء', 'إجراء'],
  ['الاجراء', 'الإجراء'], ['الاجراءات', 'الإجراءات'], ['الادارة', 'الإدارة'], ['اصابة', 'إصابة'],
  ['اصابات', 'إصابات'], ['الاصابة', 'الإصابة'], ['احد', 'أحد'], ['اماكن', 'أماكن'], ['اعمال', 'أعمال'],
  ['الامن', 'الأمن'], ['الارضية', 'الأرضية'], ['صيانه', 'صيانة'], ['السلامه', 'السلامة'],
  ['طفايه', 'طفاية'], ['مفيش', 'لا يوجد'], ['عشان', 'بسبب'], ['علشان', 'بسبب'], ['مش', 'غير'],
  ['لسه', 'لم يتم بعد'], ['بايظ', 'تالف'], ['بايظة', 'تالفة'], ['مكسور', 'تالف'],
];

export function correctText(input: string): string {
  let s = input;
  s = s
    .replace(/ـ+/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ ?([،؛:.!؟])\1*/g, '$1')
    .replace(/([،؛:!؟])(?=\S)/g, '$1 ')
    .replace(/,/g, '،');
  for (const [a, b] of SPELLING) {
    s = s.replace(new RegExp('(^|[^\\u0621-\\u0652])(و?)' + a + '(?![\\u0621-\\u0652])', 'g'), '$1$2' + b);
  }
  return s.trim();
}

export function correctReport(r: Report): Report {
  const out: any = { ...r };
  for (const k of ['desc', 'risk', 'root', 'prev', 'follow', 'a1', 'a2', 'a3']) {
    if (typeof out[k] === 'string' && out[k]) out[k] = correctText(out[k]);
  }
  return out as Report;
}

export interface Col {
  key: string;
  ar: string;
  en: string;
  get: (r: Report) => string;
  sort?: (r: Report) => string | number;
}

export const COLUMNS: Col[] = [
  { key: 'no', ar: 'رقم التقرير', en: 'Report No.', get: (r) => r.no, sort: (r) => r.no },
  { key: 'date', ar: 'التاريخ', en: 'Date', get: (r) => r.date, sort: (r) => r.date },
  { key: 'plant', ar: 'المصنع', en: 'Plant', get: (r) => r.plant, sort: (r) => r.plant },
  { key: 'dept', ar: 'القسم', en: 'Department', get: (r) => r.dept, sort: (r) => r.dept },
  { key: 'loc', ar: 'الموقع', en: 'Location', get: (r) => r.loc },
  { key: 'by', ar: 'بواسطة', en: 'By', get: (r) => r.by },
  { key: 'cat', ar: 'التصنيف', en: 'Category', get: (r) => r.cat, sort: (r) => r.cat },
  { key: 'desc', ar: 'وصف الحالة', en: 'Description', get: (r) => r.desc },
  { key: 'risk', ar: 'المخاطر', en: 'Risk', get: (r) => r.risk },
  { key: 'sev', ar: 'الدرجة', en: 'Severity', get: (r) => String(r.sev ?? ''), sort: (r) => +r.sev || 0 },
  { key: 'level', ar: 'المستوى', en: 'Level', get: (r) => level(+r.sev) },
  { key: 'pri', ar: 'الأولوية', en: 'Priority', get: (r) => r.pri },
  { key: 'a', ar: 'الإجراء التصحيحي', en: 'Corrective action', get: (r) => acts(r, 'a') },
  { key: 'o', ar: 'المسؤول', en: 'Responsible', get: (r) => acts(r, 'o') },
  { key: 'd', ar: 'تاريخ الإنجاز', en: 'Due date', get: (r) => acts(r, 'd') },
  { key: 'state', ar: 'الحالة', en: 'Status', get: (r) => r.state, sort: (r) => r.state },
  { key: 'due', ar: 'الموعد', en: 'Due', get: (r) => (isLate(r) ? 'متأخر' : '') },
];

export function toCsv(rows: Report[], lang: 'ar' | 'en' = 'ar'): string {
  const q = (v: any) => {
    let s = String(v ?? '');
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };
  const head = COLUMNS.map((c) => q(lang === 'en' ? c.en : c.ar)).join(',');
  const body = rows.map((r) => COLUMNS.map((c) => q(c.get(r))).join(',')).join('\r\n');
  return '\ufeff' + head + '\r\n' + body;
}

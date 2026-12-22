import { Report } from './types';
import { acts, level } from './ncr';

export interface SheetOpts {
  font: string;
  zoom: number;
}

const esc = (s: any) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

/**
 * تخطيط التقرير مطابق تمامًا لنموذج HSE-F-8.5.2-02 Rev. 01
 * (نفس الجداول والنصوص والألوان وترتيب الخلايا).
 */
export function buildSheet(r: Report, logos: string[]): string {
  const H = (t: string) => `<td style="background:#dde6f2"><b>${t}</b></td>`;
  const D = (v: any) => `<td>${esc(v)}</td>`;
  const T = (t: string) => `<p style="background:#1f3864;color:#fff;margin:0;padding:3px 8px"><b>${t}</b></p>`;
  const row = (l: string, v: any) => `<tr><td width="20%" style="background:#dde6f2"><b>${l}</b></td>${D(v)}</tr>`;
  const pic = (p?: string) =>
    p ? `<img src="${esc(p)}" data-w="140" style="max-width:48%">` : '';

  return `<table><tr><td width="22%" align="center" style="text-align:center"><b style="font-size:22px;color:#1f5fa8">HSE</b><br><img src="${logos[0]}" data-w="90" style="max-height:60px"></td><td align="center" style="text-align:center"><b style="font-size:18px">تقرير عدم المطابقة</b><br><b style="color:#c0392b">Nonconformity Report (NCR)</b><br>HSE-F-8.5.2-02 | Rev. 01</td><td width="22%" align="center" style="text-align:center"><img src="${logos[1]}" data-w="130" style="max-height:50px"></td></tr></table>
<table>${[
    ['رقم التقرير', r.no, 'التاريخ', r.date],
    ['المصنع', r.plant, 'القسم', r.dept],
    ['المنطقة / الموقع', r.loc, 'بواسطة', r.by],
    ['الوقت', r.time, 'أولوية المعالجة', r.pri],
  ]
    .map((x) => `<tr>${H(x[0])}${D(x[1])}${H(x[2])}${D(x[3])}</tr>`)
    .join('')}<tr>${H('التصنيف')}<td colspan="3">${['توصيات', 'حالة حرجة', 'حادث وشيك', 'حادث إصابة', 'مخالفة']
    .map((c) => (r.cat === c ? '☒ ' : '☐ ') + c)
    .join(' &nbsp; ')}</td></tr></table>
${T('١. الصورة والوصف')}<table><tr>${H('صورة (1) — الوضع الحالي')}${H('صورة (2) — بعد التصحيح / توضيحية')}</tr><tr><td width="50%" align="center" style="text-align:center">${pic(r.p1)} ${pic(r.p3)}</td><td align="center" style="text-align:center">${pic(r.p2)}</td></tr></table>
<table>${row('وصف الحالة', r.desc)}${row('المخاطر المحتملة', r.risk)}</table>
${T('٢. درجة الخطورة')}<table><tr>${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
    .map(
      (n) =>
        `<td align="center" width="10%" style="text-align:center;background:${
          +r.sev === n ? '#1f3864' : n < 4 ? '#70ad47' : n < 8 ? '#ffc000' : '#e74c3c'
        };color:#fff"><b>${+r.sev === n ? '✔ ' : ''}${n}</b></td>`,
    )
    .join('')}</tr></table>
<table><tr>${H('الدرجة المحددة (1-10)')}${D(r.sev)}${H('مستوى الخطورة')}${D(level(+r.sev))}</tr></table><p style="font-size:11px;text-align:center">١ – ٣: إصابات بسيطة تحتاج إلى إسعافات أولية في موقع العمل.<br>٤ – ٧: إصابات شديدة تحتاج إلى العلاج والرعاية الطبية في المستشفيات.<br>٨ – ١٠: إصابات خطيرة جداً على الحياة وتحتاج إلى العلاج الفوري بالمستشفيات.</p>
${T('٣. الإجراءات التصحيحية والمتابعة')}<table><tr>${['م', 'الإجراء التصحيحي', 'المسؤول عن التنفيذ', 'تاريخ الإنجاز', 'موقف المتابعة']
    .map(H)
    .join('')}</tr>${[1, 2, 3]
    .map(
      (i) =>
        `<tr>${D(i)}${['a', 'o', 'd', 's']
          .map((k) => D((r as any)['a' + i] ? (r as any)[k + i] : ''))
          .join('')}</tr>`,
    )
    .join('')}</table>
<table>${row('السبب الجذري', r.root)}${row('الإجراء الوقائي', r.prev)}${row('المتابعة والتنفيذ', r.follow)}</table>
${T('٤. الاعتماد والإغلاق')}<table><tr>${['', 'معد التقرير', 'مسؤول السلامة HSE', 'مدير المصنع / القسم']
    .map(H)
    .join('')}</tr><tr>${H('الاسم')}${D(r.by)}${D(r.hse)}${D(r.mgr)}</tr>${['التوقيع', 'التاريخ']
    .map((x) => `<tr>${H(x)}${D('')}${D('')}${D('')}</tr>`)
    .join('')}</table>
<table><tr>${H('إغلاق عدم المطابقة')}${D(r.state)}${H('تاريخ الإغلاق')}${D(r.cdate)}</tr></table>`;
}

/** الرسالة الجاهزة للإرسال — مطابقة لنص النموذج الأصلي */
export function buildMessage(r: Report): string {
  return `السادة / المسؤولين عن التنفيذ،
تحية طيبة وبعد،

نحيط سيادتكم علماً بتقرير عدم المطابقة رقم ${r.no} بتاريخ ${r.date}.
الموقع: ${r.plant || ''} - ${r.loc || ''}
التصنيف: ${r.cat} (خطورة ${level(+r.sev) || 'غير محددة'})
الوصف: ${r.desc}

الإجراءات المطلوبة:
${acts(r, 'a')}

الأولوية: ${r.pri}
برجاء التنفيذ والرد بموقف الإنجاز.

وشكراً،
${r.by || ''}`;
}

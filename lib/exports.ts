import { Report } from './types';
import { buildSheet, buildMessage, SheetOpts } from './report';

export function download(name: string, text: string, type: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export const b64 = (t: string) => {
  let x = '';
  new TextEncoder().encode(t).forEach((c) => (x += String.fromCharCode(c)));
  return btoa(x);
};
const wrap76 = (t: string) => b64(t).replace(/.{76}/g, '$&\r\n');

export function standaloneHtml(r: Report, logos: string[], o: SheetOpts): string {
  return (
    '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
    r.no +
    '</title><link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet"><style>body{font:15px/1.7 \'IBM Plex Sans Arabic\',sans-serif;margin:12px;background:#fff;color:#000}table{border-collapse:collapse;width:100%;margin-bottom:10px}td,th{border:1px solid #889;padding:5px;text-align:right;white-space:pre-wrap}img{max-width:48%;max-height:240px}@page{size:A4;margin:10mm}body>div{max-width:190mm;margin:auto}@media print{body{margin:0;font-size:11px;line-height:1.4;-webkit-print-color-adjust:exact;print-color-adjust:exact}td,th{padding:2px 5px}p{margin:0 0 3px}img{max-width:48%}}</style><style>body{font-family:"' +
    o.font +
    '";font-size:' +
    (14 + o.zoom * 1.5) +
    'px}@media print{body{font-size:' +
    (11 + o.zoom) +
    'px}}</style><div id="s">' +
    buildSheet(r, logos) +
    '</div><script>onbeforeprint=()=>{const e=document.getElementById("s");e.style.zoom="";if(e.offsetHeight>1030)e.style.zoom=1030/e.offsetHeight};onafterprint=()=>document.getElementById("s").style.zoom=""</script></html>'
  );
}

/** ملف Word بصيغة MHTML — نفس منطق النموذج الأصلي */
export function wordDoc(sheetHtml: string, images: string[], o: SheetOpts): string {
  const parts: string[][] = [];
  const box = document.createElement('div');
  box.innerHTML = sheetHtml;
  box.querySelectorAll('td').forEach((t) => (t.innerHTML = t.innerHTML.replace(/\n/g, '<br>')));
  box.querySelectorAll('p br').forEach((x) => x.replaceWith(' | '));
  box.querySelectorAll(':scope>p').forEach((x) => {
    const tb = document.createElement('table');
    tb.innerHTML =
      '<tr><td style="' +
      ((x as HTMLElement).style.background ? 'background:#1f3864;color:#fff' : 'text-align:center;font-size:7pt') +
      '">' +
      x.innerHTML +
      '</td></tr>';
    x.replaceWith(tb);
  });
  box.querySelectorAll('tbody').forEach((b) => b.replaceWith(...Array.from(b.childNodes)));
  box.querySelectorAll('td').forEach((t) => {
    t.innerHTML = '<p style="margin:0;line-height:1;font-size:' + (8 + o.zoom) + 'pt">' + t.innerHTML + '</p>';
  });
  const srcImgs = Array.from(box.querySelectorAll('img'));
  srcImgs.forEach((im, i) => {
    const loc = 'file:///C:/ncr/img' + i + '.jpg';
    const data = (images[i] || '').split(',')[1] || '';
    parts.push(['image/jpeg', loc, data.replace(/.{76}/g, '$&\r\n')]);
    im.setAttribute('src', loc);
  });
  const html =
    '<html dir="rtl" lang="ar"><head><meta charset="utf-8"><style>@page S{size:595.3pt 841.9pt;margin:14pt 24pt}div.S{page:S}body,p,td{font-family:"' +
    o.font +
    '";mso-bidi-font-family:"' +
    o.font +
    '";font-size:' +
    (8 + o.zoom) +
    'pt;mso-bidi-font-size:' +
    (8 + o.zoom) +
    'pt}p,div{margin:0;line-height:100%}table{border-collapse:collapse;width:100%;margin:0}td,th{line-height:100%;border:1pt solid #555;padding:0 3pt;text-align:right;vertical-align:top}</style></head><body dir="rtl"><div class="S">' +
    box.innerHTML
      .replace(/<table>/g, '<table dir="rtl" border="1" width="100%" cellspacing="0">')
      .replace(/font-size:(18|22|11)px/g, (_m, n) => 'font-size:' + ({ 18: 12, 22: 13, 11: 7 } as any)[n] + 'pt') +
    '</div></body></html>';
  parts.unshift(['text/html; charset="utf-8"', 'file:///C:/ncr/report.htm', b64(html).replace(/.{76}/g, '$&\r\n')]);
  return (
    'MIME-Version: 1.0\r\nContent-Type: multipart/related; boundary="NCR"\r\n\r\n' +
    parts
      .map(([ty, l, d]) => '--NCR\r\nContent-Type: ' + ty + '\r\nContent-Transfer-Encoding: base64\r\nContent-Location: ' + l + '\r\n\r\n' + d + '\r\n')
      .join('') +
    '--NCR--'
  );
}

export function emlFile(r: Report, sheetHtml: string, images: string[], to: string, cc: string, body: string, o: SheetOpts) {
  const name = (r.no || 'NCR').replace(/[^\w-]+/g, '-') + '.doc';
  const htmlBody =
    '<html dir="rtl"><head><meta charset="utf-8"></head><body dir="rtl"><div dir="rtl" style="direction:rtl;text-align:right;font-family:Tahoma,Arial;font-size:11pt">' +
    body.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c] as string)).replace(/\n/g, '<br>') +
    '</div></body></html>';
  return [
    'X-Unsent: 1',
    'To: ' + to,
    'Cc: ' + cc,
    'Subject: =?UTF-8?B?' + b64('تقرير عدم مطابقة ' + r.no) + '?=',
    'MIME-Version: 1.0',
    'Content-Type: multipart/mixed; boundary="MAIL"',
    '',
    '--MAIL',
    'Content-Type: text/html; charset="utf-8"',
    'Content-Transfer-Encoding: base64',
    '',
    wrap76(htmlBody),
    '--MAIL',
    'Content-Type: application/msword; name="' + name + '"',
    'Content-Transfer-Encoding: base64',
    'Content-Disposition: attachment; filename="' + name + '"',
    '',
    wrap76(wordDoc(sheetHtml, images, o)),
    '--MAIL--',
    '',
  ].join('\r\n');
}

export function downloadBlob(name: string, blob: Blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let out = '';
  for (let i = 0; i < buf.length; i++) out += String.fromCharCode(buf[i]);
  return btoa(out);
}

/** إيميل جاهز (X-Unsent) بمرفق .docx حقيقي */
export function emlWithDocx(r: Report, to: string, cc: string, body: string, docxB64: string, fileName: string) {
  const htmlBody =
    '<html dir="rtl"><head><meta charset="utf-8"></head><body dir="rtl"><div dir="rtl" style="direction:rtl;text-align:right;font-family:Tahoma,Arial;font-size:11pt">' +
    body.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c] as string)).replace(/\n/g, '<br>') +
    '</div></body></html>';
  return [
    'X-Unsent: 1',
    'To: ' + to,
    'Cc: ' + cc,
    'Subject: =?UTF-8?B?' + b64('تقرير عدم مطابقة ' + r.no) + '?=',
    'MIME-Version: 1.0',
    'Content-Type: multipart/mixed; boundary="MAIL"',
    '',
    '--MAIL',
    'Content-Type: text/html; charset="utf-8"',
    'Content-Transfer-Encoding: base64',
    '',
    wrap76(htmlBody),
    '--MAIL',
    'Content-Type: application/vnd.openxmlformats-officedocument.wordprocessingml.document; name="' + fileName + '"',
    'Content-Transfer-Encoding: base64',
    'Content-Disposition: attachment; filename="' + fileName + '"',
    '',
    docxB64.replace(/.{76}/g, '$&\r\n'),
    '--MAIL--',
    '',
  ].join('\r\n');
}

export const emailList = (v: string) => (v.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || []).join(',');

export { buildMessage };

import JSZip from 'jszip';
import { Report } from './types';
import { acts, level } from './ncr';

const esc = (s: any) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const FONT = 'IBM Plex Sans Arabic';
const CONTENT_W = 10772;

type CellOpt = { w?: number; bg?: string; bold?: boolean; center?: boolean; color?: string; size?: number };

function run(text: string, o: CellOpt = {}) {
  const rpr =
    '<w:rPr>' +
    `<w:rFonts w:ascii="${FONT}" w:hAnsi="${FONT}" w:cs="${FONT}"/>` +
    (o.bold ? '<w:b/><w:bCs/>' : '') +
    (o.color ? `<w:color w:val="${o.color}"/>` : '') +
    `<w:sz w:val="${(o.size || 9) * 2}"/><w:szCs w:val="${(o.size || 9) * 2}"/>` +
    '<w:rtl/></w:rPr>';
  const lines = String(text ?? '').split('\n');
  return lines
    .map(
      (ln, i) =>
        `<w:r>${rpr}${i ? '<w:br/>' : ''}<w:t xml:space="preserve">${esc(ln)}</w:t></w:r>`,
    )
    .join('');
}

function para(text: string, o: CellOpt = {}) {
  return (
    `<w:p><w:pPr><w:bidi/><w:jc w:val="${o.center ? 'center' : 'right'}"/>` +
    '<w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr>' +
    run(text, o) +
    '</w:p>'
  );
}

function cell(content: string, o: CellOpt = {}) {
  const w = o.w ? `<w:tcW w:w="${o.w}" w:type="dxa"/>` : '';
  const shade = o.bg ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.bg}"/>` : '';
  return `<w:tc><w:tcPr>${w}${shade}<w:vAlign w:val="center"/></w:tcPr>${content}</w:tc>`;
}

function table(rows: string, widths: number[]) {
  const grid = widths.map((w) => `<w:gridCol w:w="${w}"/>`).join('');
  return (
    '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:bidiVisual/>' +
    '<w:tblBorders>' +
    ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
      .map((b) => `<w:${b} w:val="single" w:sz="4" w:space="0" w:color="888899"/>`)
      .join('') +
    '</w:tblBorders><w:tblCellMar><w:top w:w="30" w:type="dxa"/><w:left w:w="60" w:type="dxa"/><w:bottom w:w="30" w:type="dxa"/><w:right w:w="60" w:type="dxa"/></w:tblCellMar></w:tblPr>' +
    `<w:tblGrid>${grid}</w:tblGrid>${rows}</w:tbl>`
  );
}

function sectionTitle(text: string) {
  return table(
    `<w:tr>${cell(para(text, { bold: true, color: 'FFFFFF', size: 10 }), { w: CONTENT_W, bg: '1F3864' })}</w:tr>`,
    [CONTENT_W],
  );
}

function labelValueRows(pairs: [string, string][], widths: number[]) {
  return pairs
    .map(
      ([l, v]) =>
        `<w:tr>${cell(para(l, { bold: true, size: 9 }), { w: widths[0], bg: 'DDE6F2' })}${cell(
          para(v),
          { w: widths[1] },
        )}</w:tr>`,
    )
    .join('');
}

function imageRun(relId: string, w: number, h: number, id: number) {
  const cx = Math.round(w * 9525);
  const cy = Math.round(h * 9525);
  return (
    '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">' +
    `<wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Picture ${id}"/>` +
    '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">' +
    '<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
    '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
    `<pic:nvPicPr><pic:cNvPr id="${id}" name="img${id}.jpeg"/><pic:cNvPicPr/></pic:nvPicPr>` +
    `<pic:blipFill><a:blip r:embed="${relId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
    `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>` +
    '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic>' +
    '</wp:inline></w:drawing></w:r>'
  );
}

export interface DocxImage {
  dataUrl: string;
  width: number;
  height: number;
}

export async function buildDocx(
  r: Report,
  logos: DocxImage[],
  photos: DocxImage[],
): Promise<Blob> {
  const zip = new JSZip();
  const rels: string[] = [];
  let relSeq = 10;

  const addImage = (img: DocxImage, name: string) => {
    const b64 = img.dataUrl.split(',')[1] || '';
    zip.file(`word/media/${name}`, b64, { base64: true });
    const id = `rId${relSeq++}`;
    rels.push(
      `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${name}"/>`,
    );
    return id;
  };

  const logoIds = logos.map((l, i) => (l?.dataUrl ? addImage(l, `logo${i + 1}.jpeg`) : ''));
  const photoIds = photos.map((p, i) => (p?.dataUrl ? addImage(p, `photo${i + 1}.jpeg`) : ''));

  const sevColors = (n: number) => (n < 4 ? '70AD47' : n < 8 ? 'FFC000' : 'E74C3C');
  const sevStrip =
    '<w:tr>' +
    Array.from({ length: 10 }, (_, i) => i + 1)
      .map((n) => {
        const on = +r.sev === n;
        return cell(para(on ? `✔ ${n}` : String(n), { bold: true, center: true, color: 'FFFFFF', size: 9 }), {
          w: Math.round(CONTENT_W / 10),
          bg: on ? '1F3864' : sevColors(n),
        });
      })
      .join('') +
    '</w:tr>';

  const infoW = [1800, 3586, 1800, 3586];
  const infoRows =
    [
      ['رقم التقرير', r.no, 'التاريخ', r.date],
      ['المصنع', r.plant, 'القسم', r.dept],
      ['المنطقة / الموقع', r.loc, 'بواسطة', r.by],
      ['الوقت', r.time, 'أولوية المعالجة', r.pri],
    ]
      .map(
        (x) =>
          `<w:tr>${cell(para(x[0], { bold: true }), { w: infoW[0], bg: 'DDE6F2' })}${cell(para(x[1]), {
            w: infoW[1],
          })}${cell(para(x[2], { bold: true }), { w: infoW[2], bg: 'DDE6F2' })}${cell(para(x[3]), { w: infoW[3] })}</w:tr>`,
      )
      .join('') +
    `<w:tr>${cell(para('التصنيف', { bold: true }), { w: infoW[0], bg: 'DDE6F2' })}${cell(
      para(
        ['توصيات', 'حالة حرجة', 'حادث وشيك', 'حادث إصابة', 'مخالفة']
          .map((c) => (r.cat === c ? `☒ ${c}` : `☐ ${c}`))
          .join('   '),
      ),
      { w: CONTENT_W - infoW[0] },
    )}</w:tr>`;

  const headerTable = table(
    `<w:tr>${cell(
      '<w:p><w:pPr><w:bidi/><w:jc w:val="center"/></w:pPr>' +
        run('HSE', { bold: true, color: '1F5FA8', size: 15, center: true }) +
        (logoIds[0] ? imageRun(logoIds[0], 60, 60, 1) : '') +
        '</w:p>',
      { w: 2300, center: true },
    )}${cell(
      '<w:p><w:pPr><w:bidi/><w:jc w:val="center"/></w:pPr>' +
        run('تقرير عدم المطابقة', { bold: true, size: 12, center: true }) +
        '</w:p><w:p><w:pPr><w:bidi/><w:jc w:val="center"/></w:pPr>' +
        run('Nonconformity Report (NCR)', { bold: true, color: 'C0392B', size: 11, center: true }) +
        '</w:p><w:p><w:pPr><w:bidi/><w:jc w:val="center"/></w:pPr>' +
        run('HSE-F-8.5.2-02 | Rev. 01', { size: 9, center: true }) +
        '</w:p>',
      { w: CONTENT_W - 4600, center: true },
    )}${cell(
      '<w:p><w:pPr><w:bidi/><w:jc w:val="center"/></w:pPr>' +
        (logoIds[1] ? imageRun(logoIds[1], 95, 40, 2) : '') +
        '</w:p>',
      { w: 2300, center: true },
    )}</w:tr>`,
    [2300, CONTENT_W - 4600, 2300],
  );

  const photosRow = `<w:tr>${cell(para('صورة (1) — الوضع الحالي', { bold: true }), { w: 5386, bg: 'DDE6F2' })}${cell(
    para('صورة (2) — بعد التصحيح / توضيحية', { bold: true }),
    { w: 5386, bg: 'DDE6F2' },
  )}</w:tr><w:tr>${cell(
    '<w:p><w:pPr><w:bidi/><w:jc w:val="center"/></w:pPr>' +
      (photoIds[0] ? imageRun(photoIds[0], photos[0].width, photos[0].height, 3) : '') +
      (photoIds[2] ? imageRun(photoIds[2], photos[2].width, photos[2].height, 5) : '') +
      '</w:p>',
    { w: 5386, center: true },
  )}${cell(
    '<w:p><w:pPr><w:bidi/><w:jc w:val="center"/></w:pPr>' +
      (photoIds[1] ? imageRun(photoIds[1], photos[1].width, photos[1].height, 4) : '') +
      '</w:p>',
    { w: 5386, center: true },
  )}</w:tr>`;

  const actionW = [700, 4500, 2600, 1500, 1472];
  const actionRows =
    `<w:tr>${['م', 'الإجراء التصحيحي', 'المسؤول عن التنفيذ', 'تاريخ الإنجاز', 'موقف المتابعة']
      .map((h, i) => cell(para(h, { bold: true }), { w: actionW[i], bg: 'DDE6F2' }))
      .join('')}</w:tr>` +
    [1, 2, 3]
      .map(
        (i) =>
          `<w:tr>${cell(para(String(i), { center: true }), { w: actionW[0], center: true })}${['a', 'o', 'd', 's']
            .map((k, j) =>
              cell(para((r as any)['a' + i] ? (r as any)[k + i] || '' : ''), { w: actionW[j + 1] }),
            )
            .join('')}</w:tr>`,
      )
      .join('');

  const signW = [1800, 2990, 2990, 2992];
  const signTable =
    `<w:tr>${['', 'معد التقرير', 'مسؤول السلامة HSE', 'مدير المصنع / القسم']
      .map((h, i) => cell(para(h, { bold: true }), { w: signW[i], bg: 'DDE6F2' }))
      .join('')}</w:tr>` +
    `<w:tr>${cell(para('الاسم', { bold: true }), { w: signW[0], bg: 'DDE6F2' })}${cell(para(r.by), {
      w: signW[1],
    })}${cell(para(r.hse), { w: signW[2] })}${cell(para(r.mgr), { w: signW[3] })}</w:tr>` +
    ['التوقيع', 'التاريخ']
      .map(
        (l) =>
          `<w:tr>${cell(para(l, { bold: true }), { w: signW[0], bg: 'DDE6F2' })}${cell(para(''), {
            w: signW[1],
          })}${cell(para(''), { w: signW[2] })}${cell(para(''), { w: signW[3] })}</w:tr>`,
      )
      .join('');

  const body =
    headerTable +
    table(infoRows, infoW) +
    para('') +
    sectionTitle('١. الصورة والوصف') +
    table(photosRow, [5386, 5386]) +
    table(
      `<w:tr>${cell(para('وصف الحالة', { bold: true }), { w: 1800, bg: 'DDE6F2' })}${cell(para(r.desc), {
        w: CONTENT_W - 1800,
      })}</w:tr><w:tr>${cell(para('المخاطر المحتملة', { bold: true }), {
        w: 1800,
        bg: 'DDE6F2',
      })}${cell(para(r.risk), { w: CONTENT_W - 1800 })}</w:tr>`,
      [1800, CONTENT_W - 1800],
    ) +
    para('') +
    sectionTitle('٢. درجة الخطورة') +
    table(sevStrip, Array(10).fill(Math.round(CONTENT_W / 10))) +
    table(
      `<w:tr>${cell(para('الدرجة المحددة (1-10)', { bold: true }), { w: 3000, bg: 'DDE6F2' })}${cell(
        para(String(r.sev ?? '')),
        { w: 2386 },
      )}${cell(para('مستوى الخطورة', { bold: true }), { w: 3000, bg: 'DDE6F2' })}${cell(para(level(+r.sev)), {
        w: 2386,
      })}</w:tr>`,
      [3000, 2386, 3000, 2386],
    ) +
    para('١ – ٣: إصابات بسيطة تحتاج إلى إسعافات أولية في موقع العمل.', { center: true, size: 7.5 }) +
    para('٤ – ٧: إصابات شديدة تحتاج إلى العلاج والرعاية الطبية في المستشفيات.', { center: true, size: 7.5 }) +
    para('٨ – ١٠: إصابات خطيرة جداً على الحياة وتحتاج إلى العلاج الفوري بالمستشفيات.', {
      center: true,
      size: 7.5,
    }) +
    sectionTitle('٣. الإجراءات التصحيحية والمتابعة') +
    table(actionRows, actionW) +
    table(
      `<w:tr>${cell(para('السبب الجذري', { bold: true }), { w: 1800, bg: 'DDE6F2' })}${cell(para(r.root), {
        w: CONTENT_W - 1800,
      })}</w:tr><w:tr>${cell(para('الإجراء الوقائي', { bold: true }), {
        w: 1800,
        bg: 'DDE6F2',
      })}${cell(para(r.prev), { w: CONTENT_W - 1800 })}</w:tr><w:tr>${cell(
        para('المتابعة والتنفيذ', { bold: true }),
        { w: 1800, bg: 'DDE6F2' },
      )}${cell(para(r.follow), { w: CONTENT_W - 1800 })}</w:tr>`,
      [1800, CONTENT_W - 1800],
    ) +
    para('') +
    sectionTitle('٤. الاعتماد والإغلاق') +
    table(signTable, signW) +
    table(
      `<w:tr>${cell(para('إغلاق عدم المطابقة', { bold: true }), { w: 3600, bg: 'DDE6F2' })}${cell(
        para(r.state),
        { w: 3572 },
      )}${cell(para('تاريخ الإغلاق', { bold: true }), { w: 1800, bg: 'DDE6F2' })}${cell(para(r.cdate), {
        w: 1800,
      })}</w:tr>`,
      [3600, 3572, 1800, 1800],
    );

  const document =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
    'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" ' +
    'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
    'xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
    '<w:body>' +
    body +
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="567" w:right="567" w:bottom="567" w:left="567" w:header="0" w:footer="0" w:gutter="0"/><w:bidi/></w:sectPr>' +
    '</w:body></w:document>';

  const contentTypes =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Default Extension="jpeg" ContentType="image/jpeg"/>' +
    '<Default Extension="jpg" ContentType="image/jpeg"/>' +
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
    '</Types>';

  const rootRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
    '</Relationships>';

  const docRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    rels.join('') +
    '</Relationships>';

  zip.file('[Content_Types].xml', contentTypes);
  zip.file('_rels/.rels', rootRels);
  zip.file('word/document.xml', document);
  zip.file('word/_rels/document.xml.rels', docRels);

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    compression: 'DEFLATE',
  });
}

/** يحوّل data URL إلى صورة بأبعادها الطبيعية */
export function loadImage(dataUrl: string, maxW = 140, maxH = 120): Promise<DocxImage> {
  return new Promise((resolve) => {
    const im = new Image();
    im.onload = () => {
      const k = Math.min(maxW / im.width, maxH / im.height, 1);
      resolve({ dataUrl, width: Math.round(im.width * k), height: Math.round(im.height * k) });
    };
    im.onerror = () => resolve({ dataUrl, width: maxW, height: maxH });
    im.src = dataUrl;
  });
}

export { acts };

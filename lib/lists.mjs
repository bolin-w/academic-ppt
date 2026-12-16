// PptxGenJS 3.12 does not expose a separate marker font for mixed runs.
// Only touch our own named list shapes in a freshly generated presentation.
import JSZip from 'jszip';
import { textRuns as runs } from './text.mjs';
import { IN, PT, textHeight } from './base.mjs';

const markers = { arrow: 'F0D8', square: 'F0A7', check: 'F0FC' };

export function addList(page, b, items, o = {}) {
  if (!items.length) return b.y;
  const { size = 16, gap = 10, ls = 1.15, marker = 'arrow' } = o;
  const indent = o.indent ?? (marker === 'square' ? 18 : Math.ceil(size * 1.65));
  const color = String(o.dot ?? page.c.primary).replace(/^#/, '');
  if (!Object.hasOwn(markers, marker) || !/^[A-Fa-f0-9]{6}$/.test(color))
    throw new Error('Invalid list marker or color');
  if (![size, ls, indent, gap].every(Number.isFinite) ||
      size <= 0 || ls <= 0 || gap < 0 || indent <= 0 || indent >= b.w)
    throw new Error('Invalid list dimensions');

  const lines = items.map(it => {
    const [key, value] = Array.isArray(it) ? it : [null, it];
    const line = key ? `**${key}** ${value}` : String(value);
    return line.replace(/[\r\n]+/g, ' ').trim();
  });
  const height = lines.reduce((h, line) => h + textHeight(line, size, b.w - indent, ls), 0)
    + gap * (lines.length - 1);
  if (height > b.h + 4) page.warn(`要点列表超出区域（${Math.round(height)}>${Math.round(b.h)}px）`);
  const box = { ...b, h: o.center ? b.h : height };
  page.checkBox(box, '项目列表');
  const name = 'AcademicList-' + (page.deck.lists.size + 1);
  const rich = runs(page.t, lines.join('\n'), {
    size, ls, bold: o.bold, color: o.color ?? page.c.body, em: o.em ?? page.c.dark,
  });
  page.s.addText(rich, {
    objectName: name, x: IN(box.x), y: IN(box.y), w: IN(box.w), h: IN(box.h),
    fontSize: size, fontFace: page.t.font.cjk, margin: 0, wrap: true, fit: 'none',
    align: 'left', valign: o.center ? 'middle' : 'top',
  });
  page.deck.lists.set(name, { slide: page.no, count: lines.length, marker, color,
    hanging: Math.round(indent * 9525), after: Math.round(gap / PT * 100),
    spacing: Math.round(ls * 100000), size: Math.round(size * 100) });
  return b.y + height;
}

function formatList(shape, style) {
  const { marker, hanging, spacing, after, size, color } = style;
  const properties = `<a:pPr marL="${hanging}" indent="-${hanging}" algn="l">` +
    `<a:lnSpc><a:spcPct val="${spacing}"/></a:lnSpc>` +
    '<a:spcBef><a:spcPts val="0"/></a:spcBef>' +
    `<a:spcAft><a:spcPts val="${after}"/></a:spcAft>` +
    `<a:buClr><a:srgbClr val="${color}"/></a:buClr><a:buSzPct val="${marker === 'square' ? 75000 : 95000}"/>` +
    `<a:buFont typeface="Wingdings" charset="2"/><a:buChar char="&#x${markers[marker]};"/>` +
    `<a:defRPr sz="${size}"/></a:pPr>`;
  let seen = 0;
  const xml = shape.replace(/<a:p>([\s\S]*?)<\/a:p>/g, (_, content) => {
    seen++;
    // Mixed-format runs can each carry their own pPr. Keep one per paragraph.
    const body = content.replace(/<a:pPr\b[^>]*\/>|<a:pPr\b[^>]*>[\s\S]*?<\/a:pPr>/g, '');
    return '<a:p>' + properties + body + '</a:p>';
  });
  if (seen !== style.count) throw new Error(`Slide ${style.slide}: expected ${style.count} list paragraphs, got ${seen}`);
  return xml;
}

export async function exportLists(pptx, styles) {
  const zip = await JSZip.loadAsync(await pptx.write({ outputType: 'nodebuffer' }));
  const pending = new Map(styles);
  for (const slide of new Set([...styles.values()].map(s => s.slide))) {
    const path = `ppt/slides/slide${slide}.xml`;
    const xml = await zip.file(path).async('string');
    zip.file(path, xml.replace(/<p:sp>[\s\S]*?<\/p:sp>/g, shape => {
      const name = shape.match(/<p:cNvPr\b[^>]*\bname="(AcademicList-\d+)"/)?.[1];
      const style = pending.get(name);
      if (!style || style.slide !== slide) return shape;
      pending.delete(name);
      return formatList(shape, style);
    }));
  }
  if (pending.size) throw new Error('Unresolved PowerPoint lists: ' + [...pending.keys()].join(', '));
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

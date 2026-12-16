// 整页版式：封面 / 目录 / 章节 / 结束页。正文页用 deck.slide()。
import { W, H, M, split, textWidth } from './base.mjs';

const pad2 = n => String(n).padStart(2, '0');

/** 封面：deck.cover({title, subtitle, info:[['答辩人','某某'],...], lab:false 可关闭实验室标识}) */
export function cover(deck, o = {}) {
  const p = deck.blank({ notes: o.notes }), c = deck.theme.c, A = deck.theme.assets, F = deck.theme.font;
  if (A.logo) p.image({ x: M, y: 34, w: 280, h: 84 }, '@logo', { align: 'left' });
  if (A.lab && o.lab !== false) {
    const nameW = Math.max(textWidth(A.labName ?? '', 18), textWidth(A.labEn ?? '', 13)) + 6;
    const x0 = W - M - nameW - 66;
    p.image({ x: x0, y: 46, w: 54, h: 58 }, '@lab');
    if (A.labName) p.text({ x: x0 + 66, y: 46, w: nameW, h: 30 }, A.labName, { size: 18, bold: true, color: c.dark, valign: 'middle', wrap: false });
    if (A.labEn) p.text({ x: x0 + 66, y: 78, w: nameW, h: 24 }, A.labEn, { size: 13, color: c.muted, valign: 'middle', wrap: false, font: F.latin });
  }
  const band = { x: 0, y: 150, w: W, h: 340 };
  if (A.cover) p.photo(band, '@cover', { shade: o.shade ?? 32 }); else p.rect(band, { fill: c.primary });
  p.text({ x: 96, y: 186, w: W - 192, h: 180 }, o.title ?? '', { size: o.titleSize ?? 40, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle', ls: 1.1 });
  p.hr(W / 2 - 56, W / 2 + 56, 384, { color: 'FFFFFF', w: 1.5 });
  if (o.subtitle) p.text({ x: 96, y: 400, w: W - 192, h: 44 }, o.subtitle, { size: 21, color: 'FFFFFF', align: 'center', valign: 'middle', wrap: false });
  const info = o.info ?? [];
  if (info.length) {
    split({ x: 150, y: 540, w: W - 300, h: 68 }, info.length, 0).forEach((b, i) => {
      if (i) p.vr(b.x, b.y + 10, b.y + b.h - 10, { color: c.line });
      p.text({ x: b.x, y: b.y + 2, w: b.w, h: 26 }, info[i][0], { size: 13, color: c.muted, align: 'center', valign: 'middle', wrap: false });
      p.text({ x: b.x, y: b.y + 30, w: b.w, h: 34 }, info[i][1], { size: 19, bold: true, color: c.ink, align: 'center', valign: 'middle', wrap: false });
    });
  }
  p.rect({ x: 0, y: H - 8, w: W, h: 8 }, { fill: c.primary });
  return p;
}

/** 目录：deck.toc(['章节1', ['章节2','副标题'], ...]) */
export function toc(deck, items, o = {}) {
  const p = deck.blank(o), c = deck.theme.c, A = deck.theme.assets, F = deck.theme.font;
  const left = { x: 0, y: 0, w: 470, h: H };
  if (A.section) p.photo(left, '@section', { shade: 38 }); else p.rect(left, { fill: c.primary });
  p.text({ x: 0, y: 286, w: 470, h: 74 }, o.title ?? '目 录', { size: 44, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle', wrap: false });
  p.text({ x: 0, y: 362, w: 470, h: 30 }, 'CONTENTS', { size: 16, color: 'FFFFFF', align: 'center', valign: 'middle', wrap: false, font: F.latin, spacing: 4 });
  const n = items.length, rowH = Math.min(112, (H - 180) / n), x0 = 560, y0 = (H - rowH * n) / 2;
  items.forEach((it, i) => {
    const [t, sub] = Array.isArray(it) ? it : [it, null];
    const y = y0 + i * rowH, tw = W - M - x0 - 104;
    p.text({ x: x0, y, w: 90, h: rowH }, pad2(i + 1), { size: 36, bold: true, color: c.primary, valign: 'middle', wrap: false, font: F.latin });
    p.text({ x: x0 + 104, y: sub ? y + rowH / 2 - 36 : y, w: tw, h: sub ? 38 : rowH }, t, { size: 24, bold: true, color: c.ink, valign: 'middle', wrap: false });
    if (sub) p.text({ x: x0 + 104, y: y + rowH / 2 + 4, w: tw, h: 28 }, sub, { size: 15, color: c.muted, valign: 'middle', wrap: false });
    if (i < n - 1) p.hr(x0, W - M, y + rowH, { color: c.line });
  });
  return p;
}

/** 章节页：deck.section(1, '研究背景与现状', {sub, items:['要点',...]})；同时设置页脚章节名 */
export function section(deck, n, title, o = {}) {
  deck.current = title;
  const p = deck.blank(o), c = deck.theme.c, A = deck.theme.assets, F = deck.theme.font;
  const left = { x: 0, y: 0, w: 500, h: H };
  if (A.section) p.photo(left, '@section', { shade: 40 }); else p.rect(left, { fill: c.primary });
  if (A.logoWhite) p.image({ x: 56, y: 52, w: 300, h: 96 }, '@logoWhite', { align: 'left' });
  const x = 600, w = W - M - x;
  p.text({ x, y: 150, w, h: 140 }, pad2(n), { size: 96, bold: true, color: c.edge, valign: 'bottom', wrap: false, font: F.latin });
  p.text({ x: x + 4, y: 300, w, h: 28 }, `PART ${pad2(n)}`, { size: 15, bold: true, color: c.primary, valign: 'middle', wrap: false, font: F.latin, spacing: 4 });
  p.text({ x, y: 334, w, h: 64 }, title, { size: 36, bold: true, color: c.ink, valign: 'middle', wrap: false });
  p.rect({ x: x + 2, y: 412, w: 64, h: 4 }, { fill: c.primary });
  let y = 432;
  if (o.sub) { p.text({ x, y, w, h: 34 }, o.sub, { size: 18, color: c.muted, valign: 'middle', wrap: false }); y += 56; }
  if (o.items?.length) p.bullets({ x, y, w, h: H - y - 30 }, o.items, { size: 16, gap: 8 });
  return p;
}

/** 结束页：deck.ending({title:'敬请各位老师批评指正', sub:'答辩人 …'}) */
export function ending(deck, o = {}) {
  const p = deck.blank(o), c = deck.theme.c, A = deck.theme.assets;
  const full = { x: 0, y: 0, w: W, h: H };
  if (A.section) p.photo(full, '@section', { shade: 30 }); else p.rect(full, { fill: c.primary });
  if (A.logoWhite) p.image({ x: (W - 380) / 2, y: 128, w: 380, h: 128 }, '@logoWhite');
  p.text({ x: M, y: 300, w: W - 2 * M, h: 84 }, o.title ?? '谢谢', { size: 40, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle', wrap: false });
  p.hr(W / 2 - 56, W / 2 + 56, 404, { color: 'FFFFFF', w: 1.5 });
  if (o.sub) p.text({ x: M, y: 424, w: W - 2 * M, h: 38 }, o.sub, { size: 18, color: 'FFFFFF', align: 'center', valign: 'middle', wrap: false });
  return p;
}

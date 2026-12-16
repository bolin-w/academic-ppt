// 基础：画布常量、网格切分、文字测宽、中西文分字体 runs、图片尺寸
import fs from 'node:fs';

export const W = 1280, H = 720, M = 56;
export const BOTTOM = 652;            // 正文下边界（以下留给页脚页码）
export const IN = v => Math.round((v / 96) * 10000) / 10000;
export const PT = 4 / 3;              // 1pt = 1.333px
export const METRIC = { lh: 1.32 }; // 单倍行高(em)，Deck 按主题 font.lh 设置：宋体约 1.2，微软雅黑约 1.32
//                      // 微软雅黑单倍行高约 1.32em

// ───── 网格 ─────
export const px = n => ({ px: n });
export const box = (x, y, w, h) => ({ x, y, w, h });
export function sizes(total, list, gap) {
  const fixed = list.reduce((a, r) => a + (typeof r === 'object' ? r.px : 0), 0);
  const flex = list.reduce((a, r) => a + (typeof r === 'number' ? r : 0), 0) || 1;
  const free = total - gap * (list.length - 1) - fixed;
  return list.map(r => (typeof r === 'object' ? r.px : (free * r) / flex));
}
const ratioList = r => (typeof r === 'number' ? Array(r).fill(1) : r);
/** 横向切分：split(b,[5,7],24) / split(b,3) / split(b,[1,px(60),1]) */
export function split(b, r = 2, gap = 24) {
  let x = b.x;
  return sizes(b.w, ratioList(r), gap).map(w => { const o = { x, y: b.y, w, h: b.h }; x += w + gap; return o; });
}
/** 纵向切分 */
export function stack(b, r = 2, gap = 16) {
  let y = b.y;
  return sizes(b.h, ratioList(r), gap).map(h => { const o = { x: b.x, y, w: b.w, h }; y += h + gap; return o; });
}
/** 内缩：inset(b, 上, 右, 下, 左) */
export function inset(b, t = 12, r = t, bt = t, l = r) {
  return { x: b.x + l, y: b.y + t, w: b.w - l - r, h: b.h - t - bt };
}

// ───── 文字 ─────
const EXTRA_CJK = [0x2018, 0x2019, 0x201c, 0x201d, 0x2026, 0x2014, 0x00b7];
export function isCJK(ch) {
  const c = ch.codePointAt(0);
  return (c >= 0x2e80 && c <= 0x9fff) || (c >= 0xf900 && c <= 0xfaff) || (c >= 0x3000 && c <= 0x303f) || (c >= 0xff00 && c <= 0xffef) || EXTRA_CJK.includes(c);
}
const NARROW = ' il.,:;|!()[]ftjrI-' + String.fromCharCode(39);
function charEm(ch) {
  if (isCJK(ch)) return 1;
  if ('MWmw'.includes(ch)) return 0.85;
  if ((ch >= 'A' && ch <= 'Z') || (ch >= '0' && ch <= '9')) return 0.64;
  if (NARROW.includes(ch)) return 0.3;
  return 0.54;
}
export function textWidth(str, pt) {
  let em = 0;
  for (const ch of String(str).split('**').join('')) em += charEm(ch);
  return em * pt * PT;
}
export function textHeight(str, pt, w, ls = 1.15) {
  let lines = 0;
  for (const para of String(str).split('\n')) lines += Math.max(1, Math.ceil(textWidth(para, pt) / Math.max(w * 0.96, w - 8, 1)));
  return lines * pt * PT * METRIC.lh * ls;
}
function segments(str) {
  const out = [];
  let cur = '', cj = null;
  for (const ch of str) {
    // 空格一律走西文字体：宋体空格过宽，中西文之间会出现大空隙
    const c = ch === ' ' || ch === ' ' ? false : isCJK(ch);
    if (cj === null || c === cj) cur += ch; else { out.push([cur, cj]); cur = ch; }
    cj = c;
  }
  if (cur) out.push([cur, cj]);
  return out;
}
export function clean(o) { return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null)); }
export const short = s => { s = String(s).split('\n').join(' '); return s.length > 22 ? s.slice(0, 22) + '…' : s; };
/** 文本 → runs：中文用 cjk 字体、西文/数字用 latin 字体；**关键词** 加粗并着主色 */
export function runs(theme, str, o) {
  const out = [];
  const lines = String(str).split('\n');
  lines.forEach((line, li) => {
    const lr = [];
    line.split('**').forEach((part, i) => {
      if (!part) return;
      const em = i % 2 === 1;
      for (const [seg, cj] of segments(part)) {
        lr.push({ text: seg, options: clean({
          // lang=zh-CN 才会让 PowerPoint 启用中文避头尾（行首不出现，。）等）
          lang: cj ? 'zh-CN' : 'en-US',
          fontFace: o.font ?? (cj ? theme.font.cjk : theme.font.latin), fontSize: o.size,
          bold: em || !!o.bold, italic: !!o.italic, color: em ? (o.em ?? theme.c.primary) : o.color, charSpacing: o.spacing,
        }) });
      }
    });
    if (!lr.length) lr.push({ text: ' ', options: { lang: 'zh-CN', fontFace: theme.font.cjk, fontSize: o.size, color: o.color } });
    // 段落属性必须写在该行每个 run 上：pptxgenjs 遇到相邻 run 的 align 不同会强制新起一段
    const para = clean({ align: o.align ?? 'left', lineSpacingMultiple: o.ls, paraSpaceBefore: li > 0 && o.after ? o.after : undefined });
    for (const r of lr) Object.assign(r.options, para);
    if (li < lines.length - 1) lr[lr.length - 1].options.breakLine = true;
    out.push(...lr);
  });
  return out;
}

// ───── 图片尺寸（读 PNG/JPEG 文件头） ─────
const sizeCache = new Map();
export function imageSize(file) {
  if (sizeCache.has(file)) return sizeCache.get(file);
  const b = fs.readFileSync(file);
  let r = [4, 3];
  if (b[0] === 0x89 && b[1] === 0x50) r = [b.readUInt32BE(16), b.readUInt32BE(20)];
  else if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length - 9) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) { r = [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; break; }
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  sizeCache.set(file, r);
  return r;
}

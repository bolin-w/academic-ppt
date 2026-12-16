// 分组与多图组件：虚线分组框、小节标题、同色配对块、图组网格、局部标注
// 规则来源：references/priority-layouts.md、style-recipes.md（第 2、3、4、11 份的虚线分组与多图摆放）
import { Page } from './page.mjs';
import { PT, split, stack, inset, textWidth } from './base.mjs';

const P = Page.prototype;

/** 虚线分组框（2-13 / 4-13 / 4-20）：group(b, {title, color, dash, lw, titleSize, align, pad, fill}) → 框内区域
 *  标题嵌在上沿、白底断开框线；整个框落在 b 内（上沿下移半个标题高）。
 *  dash: 'dash'(默认短虚线) | 'sysDash' | 'sysDot'(点线) | 'lgDash' | 'dashDot'(点划线，2-13) | 'solid'(11-11 轻实线) */
P.group = function (b, o = {}) {
  const c = this.c, col = o.color ?? c.frame ?? c.primary;
  const ts = o.titleSize ?? 19, th = o.title ? Math.round(ts * PT * 1.45) : 0;
  const frame = { x: b.x, y: b.y + th / 2, w: b.w, h: b.h - th / 2 };
  this.rect(frame, { line: col, lw: o.lw ?? 1.5, dash: o.dash ?? 'dash', fill: o.fill });
  if (o.title) {
    const tw = textWidth(o.title, ts) + 28;
    const tx = o.align === 'left' ? b.x + 22 : b.x + (b.w - tw) / 2;
    const tb = { x: tx, y: b.y, w: tw, h: th };
    this.rect(tb, { fill: o.titleFill ?? 'FFFFFF' });
    this.text(tb, o.title, { size: ts, bold: true, color: o.titleColor ?? col, align: 'center', valign: 'middle', wrap: false });
  }
  const pad = o.pad ?? 14, top = th ? th / 2 + 10 : pad;
  return { x: frame.x + pad, y: frame.y + top, w: frame.w - 2 * pad, h: frame.h - top - pad };
};

/** 小节标题：heading(b, '实验设置', {marker:'square'(□，第 2 份)|'bar', size, color}) */
P.heading = function (b, str, o = {}) {
  const c = this.c, size = o.size ?? 18, col = o.color ?? c.ink;
  const d = Math.round(size * PT * 0.62), cy = b.y + b.h / 2;
  if ((o.marker ?? 'square') === 'square') this.rect({ x: b.x + 1, y: cy - d / 2, w: d, h: d }, { line: col, lw: 1.75 });
  else this.rect({ x: b.x, y: cy - d * 0.7, w: 4, h: d * 1.4 }, { fill: o.markerColor ?? c.primary });
  this.text({ x: b.x + d + 10, y: b.y, w: b.w - d - 10, h: b.h }, str, { size, bold: true, color: col, valign: 'middle', wrap: o.wrap ?? false, em: o.em });
  return b;
};

/** 同色配对说明块（4-4）：tonebox(b, '**关键词**，解释', {tone:0|1, size}) —— 与下方同色虚线图组配对 */
P.tonebox = function (b, str, o = {}) {
  const c = this.c, i = o.tone ?? 0;
  const col = c.pair?.[i] ?? c.primary, tint = c.pairTint?.[i] ?? c.tint;
  this.rect(b, { fill: tint, line: col, lw: 1.5 });
  this.text(inset(b, o.pad ?? 12, 16), str, { size: o.size ?? 17, color: c.ink, em: c.ink, valign: o.valign ?? 'middle', ls: o.ls ?? 1.25 });
  return b;
};

/** 图组网格（4-4 的 2×2、3-21 的矩阵）：grid(b, [{file, caption}], {cols, gap, rowGap, capH, capSize, fit, border})
 *  图片贴各格底边放置，图注同一基线；返回各图实际框，便于再加 mark() */
P.grid = function (b, items, o = {}) {
  const cols = o.cols ?? Math.min(items.length, 2), rows = Math.ceil(items.length / cols);
  const out = [];
  stack(b, rows, o.rowGap ?? 12).forEach((rb, r) => {
    split(rb, cols, o.gap ?? 14).forEach((cb, k) => {
      const it = items[r * cols + k];
      if (!it) return;
      const capH = it.caption ? (o.capH ?? 26) : 0;
      const placed = this.image({ ...cb, h: cb.h - capH }, it.file, { fit: o.fit, valign: 'bottom', border: o.border, allowUpscale: o.allowUpscale });
      if (it.caption) this.text({ x: cb.x - 6, y: cb.y + cb.h - capH + 4, w: cb.w + 12, h: capH - 4 }, it.caption, { size: o.capSize ?? 14, bold: true, color: this.c.ink, align: 'center', valign: 'top', wrap: false });
      out.push(placed);
    });
  });
  return out;
};

/** 图内局部标注（9-14 / 4-20 的红框）：mark(b, {color, dash, lw}) */
P.mark = function (b, o = {}) {
  this.rect(b, { line: o.color ?? this.c.alert ?? 'C00000', lw: o.lw ?? 1.75, dash: o.dash ?? 'solid' });
  return b;
};

import { textRuns as runs } from './text.mjs';
// 单页：基础图元 + 页面骨架 + 学术图示组件。所有组件接收 {x,y,w,h} 盒子（px）。
import { addList } from './lists.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { W, H, M, BOTTOM, IN, PT, px, split, stack, inset, sizes, textWidth, textHeight, clean, short, imageSize } from './base.mjs';

export class Page {
  constructor(deck, slide, no, meta = {}) {
    this.deck = deck; this.s = slide; this.no = no; this.meta = meta;
    this.t = deck.theme; this.c = deck.theme.c;
    this.area = { x: M, y: 108, w: W - 2 * M, h: BOTTOM - 108 };
  }
  get S() { return this.deck.pptx.ShapeType; }
  warn(msg) { this.deck.warnings.push(`P${String(this.no).padStart(2, '0')}  ${msg}`); }
  checkBox(b, what) {
    if (b.w <= 0 || b.h <= 0) this.warn(`${what}尺寸非正（${Math.round(b.w)}x${Math.round(b.h)}）`);
    else if (b.x < -1 || b.y < -1 || b.x + b.w > W + 1 || b.y + b.h > H + 1) this.warn(`${what}超出页面`);
  }

  // ───── 基础图元 ─────
  /** text(b, '可含 **强调** 与换行', {size, bold, color, align, valign, ls, wrap:false, em, font, small}) */
  text(b, str, o = {}) {
    str = String(str ?? '');
    const opt = { size: 16, color: this.c.body, align: 'left', valign: 'top', ls: 1.15, ...o };
    if (opt.size < 12 && !opt.small) this.warn(`字号 ${opt.size}pt < 12pt：「${short(str)}」`);
    if (opt.wrap === false) {
      const tw = Math.max(...str.split('\n').map(l => textWidth(l, opt.size)));
      if (tw > b.w + 2) this.warn(`单行超宽 ${Math.round(tw)}>${Math.round(b.w)}px：「${short(str)}」`);
    } else {
      const need = textHeight(str, opt.size, b.w, opt.ls) + (opt.after ?? 0) * PT * (str.split('\n').length - 1);
      if (need > b.h + 4) this.warn(`文字可能溢出（需约 ${Math.round(need)}px，框高 ${Math.round(b.h)}px）：「${short(str)}」`);
    }
    this.checkBox(b, '文本框');
    this.s.addText(runs(this.t, str, opt), clean({
      x: IN(b.x), y: IN(b.y), w: IN(b.w), h: IN(b.h), margin: 0,
      align: opt.align, valign: opt.valign, fontSize: opt.size, fontFace: opt.font ?? this.t.font.cjk, color: opt.color,
      lineSpacingMultiple: opt.ls, wrap: opt.wrap !== false, fit: 'none',
    }));
    return b;
  }
  /** rect(b, {fill, alpha(透明度0-100), line, lw, dash, r(圆角px), shape, rotate, shadow}) */
  rect(b, o = {}) {
    const opts = { x: IN(b.x), y: IN(b.y), w: IN(b.w), h: IN(b.h) };
    if (o.fill) opts.fill = { color: o.fill, transparency: o.alpha ?? 0 };
    if (o.line) opts.line = { color: o.line, width: o.lw ?? 1, dashType: typeof o.dash === 'string' ? o.dash : o.dash ? 'dash' : 'solid' };
    let shape = this.S.rect;
    if (o.r) { shape = this.S.roundRect; opts.rectRadius = IN(o.r); }
    if (o.shape) shape = this.S[o.shape] ?? o.shape;
    if (o.rotate) opts.rotate = o.rotate;
    if (o.shadow) opts.shadow = { type: 'outer', color: '000000', opacity: 0.12, blur: 6, offset: 2, angle: 90 };
    this.s.addShape(shape, opts);
    return b;
  }
  circle(cx, cy, r, o = {}) { return this.rect({ x: cx - r, y: cy - r, w: 2 * r, h: 2 * r }, { ...o, shape: 'ellipse' }); }
  line(x1, y1, x2, y2, o = {}) {
    this.s.addShape(this.S.line, {
      x: IN(Math.min(x1, x2)), y: IN(Math.min(y1, y2)), w: IN(Math.abs(x2 - x1)), h: IN(Math.abs(y2 - y1)),
      flipH: x2 < x1, flipV: y2 < y1,
      line: clean({ color: o.color ?? this.c.line, width: o.w ?? 1, dashType: typeof o.dash === 'string' ? o.dash : o.dash ? 'dash' : 'solid',
        endArrowType: o.head ? 'triangle' : undefined, beginArrowType: o.tail ? 'triangle' : undefined }),
    });
  }
  hr(x1, x2, y, o = {}) { this.line(x1, y, x2, y, o); }
  vr(x, y1, y2, o = {}) { this.line(x, y1, x, y2, o); }
  arrow(x1, y1, x2, y2, o = {}) { this.line(x1, y1, x2, y2, { color: this.c.muted, w: 1.5, ...o, head: true }); }
  /** 折线箭头：elbow([[x,y],[x,y],...]) */
  elbow(pts, o = {}) {
    for (let i = 0; i < pts.length - 1; i++) this.line(...pts[i], ...pts[i + 1], { color: this.c.muted, w: 1.5, ...o, head: i === pts.length - 2 && o.head !== false });
  }
  /** 两栏之间的过渡箭头：默认细线箭头，style:'block' 为块箭头 */
  bigArrow(b, o = {}) {
    if (o.style === 'block') return this.rect(b, { fill: o.color ?? this.c.edge, shape: 'rightArrow' });
    this.arrow(b.x, b.y + b.h / 2, b.x + b.w, b.y + b.h / 2, { color: o.color ?? this.c.primary, w: 2.25 });
  }
  /** image(b, file, {fit:'contain'|'cover', align, valign, caption, border}) → 实际图片框；file 写 '@logo' 引用主题素材 */
  image(b, file, o = {}) {
    const p = this.deck.resolve(file);
    if (!p || !fs.existsSync(p)) {
      this.warn(`找不到图片 ${file}`);
      this.rect(b, { fill: this.c.tint2, line: this.c.line, dash: true });
      this.text(b, '图片缺失\n' + path.basename(String(file)), { align: 'center', valign: 'middle', size: 12, color: this.c.muted });
      return b;
    }
    const [iw, ih] = imageSize(p);
    const capH = o.caption ? 28 : 0;
    const area = { ...b, h: b.h - capH };
    let placed;
    if (o.fit === 'cover') {
      this.s.addImage({ path: p, altText: o.altText || o.caption || '插图', x: IN(area.x), y: IN(area.y), w: IN(area.w), h: IN((area.w * ih) / iw), sizing: { type: 'cover', w: IN(area.w), h: IN(area.h) } });
      placed = area;
    } else {
      const k = Math.min(area.w / iw, area.h / ih);
      const w = iw * k, h = ih * k;
      const x = o.align === 'left' ? area.x : o.align === 'right' ? area.x + area.w - w : area.x + (area.w - w) / 2;
      const y = o.valign === 'top' ? area.y : o.valign === 'bottom' ? area.y + area.h - h : area.y + (area.h - h) / 2;
      placed = { x, y, w, h };
      this.s.addImage({ path: p, altText: o.altText || o.caption || '插图', x: IN(x), y: IN(y), w: IN(w), h: IN(h) });
      if (k > 1.8 && !o.allowUpscale) this.warn(`图片 ${path.basename(p)} 被放大 ${k.toFixed(1)} 倍，投影可能发虚`);
    }
    if (o.border) this.rect(placed, { line: this.c.line, lw: 0.75 });
    if (o.caption) this.text({ x: b.x, y: placed.y + placed.h + 6, w: b.w, h: 22 }, o.caption, { size: 14, bold: true, color: this.c.ink, align: 'center', valign: 'top', wrap: false });
    return placed;
  }
  /** 照片 + 压暗蒙版 */
  photo(b, file, o = {}) {
    this.image(b, file, { fit: 'cover' });
    if (o.shade !== 0) this.rect(b, { fill: o.shadeColor ?? this.c.deep, alpha: o.shade ?? 40 });
    return b;
  }

  // ───── 页面骨架 ─────
  header(title) {
    const c = this.c, A = this.t.assets;
    this.rect({ x: M, y: 28, w: 36, h: 36 }, { line: c.dark, lw: 2.25, r: 9 });
    this.rect({ x: M + 18, y: 46, w: 26, h: 26 }, { fill: c.primary, r: 7 });
    let lw = 0;
    if (A.logo && fs.existsSync(A.logo)) {
      const [iw, ih] = imageSize(A.logo); const lh = 62; lw = (lh * iw) / ih;
      this.s.addImage({ path: A.logo, altText: '机构标识', x: IN(W - M - lw + 8), y: IN(16), w: IN(lw), h: IN(lh) });
    }
    const tb = { x: M + 62, y: 20, w: W - 2 * M - 62 - lw - 20, h: 56 };
    this.text(tb, title, { size: textWidth(title, 28) <= tb.w ? 28 : 26, bold: true, color: c.ink, valign: 'middle', wrap: false });
  }
  /** 标题下 1–3 行要点：[['关键词','解释'], ...] 或 ['一句话']；返回下边界 y */
  keypoints(items, y0 = 94) {
    return addList(this, { x: M, y: y0, w: W - 2 * M, h: BOTTOM - y0 }, items,
      { size: 17, gap: 8, ls: 1, em: this.c.primary });
  }
  footer() {
    // 页脚：通长细线 + 点线圆圈页码（不放章节名、不放出处小字）
    const c = this.c, y = 694, cx = M + 64;
    this.hr(16, cx - 21, y, { color: c.muted, w: 1 });
    this.hr(cx + 21, W - 16, y, { color: c.muted, w: 1 });
    this.circle(cx, y, 15, { fill: 'FFFFFF', line: c.muted, lw: 1.5, dash: 'sysDot' });
    this.text({ x: cx - 15, y: y - 15, w: 30, h: 30 }, String(this.no), { size: 13, color: c.ink, align: 'center', valign: 'middle', wrap: false, font: this.t.font.number ?? this.t.font.latin, small: true });
    // 右下角不再显示章节名：页脚只保留页码
  }
  /** 提纲句（默认放标题下方，先给论断再给证据；pos:'bottom' 才放页底，少用） */
  takeaway(str, o = {}) {
    const items = Array.isArray(str) ? str : [str];
    const top = (o.pos ?? 'top') === 'top', one = top && items.length === 1;
    // 单条提纲 = 半个小标题：居中、加粗、20pt、主色深绿
    const size = o.size ?? (one ? 20 : 17), rowH = o.rowH ?? (one ? 36 : 30), h = o.h ?? items.length * rowH + (top ? 12 : 16);
    const b = o.box ?? (top
      ? { x: M, y: o.y ?? 86, w: W - 2 * M, h }
      : { x: M + 20, y: (o.bottom ?? BOTTOM) - h, w: W - 2 * M - 40, h });
    if (one) {
      this.text(b, items[0], { size, color: this.c.dark, em: this.c.dark,
        bold: true, align: 'center', valign: 'middle', wrap: false });
    } else {
      if (!top) this.rect(b, { fill: 'FFFFFF', line: this.c.line, lw: 1.25, r: 10 });
      const area = top ? b : inset(b, 0, 16);
      addList(this, area, items, { size, center: true, ls: 1, gap: Math.max(0, rowH - size * PT * (this.t.font.lh ?? 1.2)),
        marker: top ? 'arrow' : 'check', dot: this.c.ink,
        color: top ? this.c.ink : this.c.body, em: top ? this.c.ink : this.c.dark });
    }
    return b;
  }
  /** 旧接口：页面左下出处小字。学术汇报默认不用（slide() 的 source 写入备注） */
  source(str) {
    this.text({ x: M, y: 662, w: W - 2 * M - 100, h: 20 }, str, { size: 10, color: this.c.muted, valign: 'middle', wrap: false, small: true });
  }

  // ───── 容器与图示 ─────
  /** 小节标签：左侧色条 + 加粗文字 */
  label(b, str, o = {}) {
    const col = o.color ?? this.c.primary;
    this.rect({ x: b.x, y: b.y + (b.h - 18) / 2, w: 4, h: 18 }, { fill: col });
    this.text({ x: b.x + 14, y: b.y, w: b.w - 14, h: b.h }, str, { size: o.size ?? 17, bold: true, color: o.textColor ?? this.c.dark, valign: 'middle', wrap: false });
    return b;
  }
  /** 带色条标题的大面板。tone:'old'(灰，旧方法) | 'new'(主色) | 'accent'(金) → 返回内容区 */
  panel(b, o = {}) {
    const c = this.c, tone = o.tone ?? 'new';
    const head = tone === 'old' ? c.old : tone === 'accent' ? c.accent : c.primary;
    const hh = o.title ? (o.headH ?? 46) : 0;
    this.rect(b, { fill: tone === 'old' ? c.oldTint : c.panel, line: tone === 'old' ? c.oldEdge : c.edge, r: 8 });
    if (o.title) {
      this.rect({ x: b.x, y: b.y, w: b.w, h: hh }, { fill: head, r: 8 });
      this.rect({ x: b.x, y: b.y + hh - 10, w: b.w, h: 10 }, { fill: head });
      this.text({ x: b.x + 16, y: b.y, w: b.w - 32, h: hh }, o.title, { size: o.titleSize ?? 20, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle', wrap: false });
    }
    return inset({ x: b.x, y: b.y + hh, w: b.w, h: b.h - hh }, o.pad ?? 16);
  }
  /** 白底小卡片：可带序号徽章、标题、副标题 → 返回内容区 */
  card(b, o = {}) {
    const c = this.c;
    this.rect(b, { fill: o.fill ?? 'FFFFFF', line: o.line ?? c.line, r: 6 });
    let y = b.y + (o.pad ?? 12);
    const x = b.x + 14, w = b.w - 28;
    if (o.badge != null) this.badge(b.x + 14, y + 1, o.badge);
    if (o.title) {
      this.text({ x: o.badge != null ? x + 36 : x, y, w: o.badge != null ? w - 72 : w, h: 30 }, o.title, { size: o.titleSize ?? 18, bold: true, color: o.titleColor ?? c.primary, align: o.align ?? 'center', valign: 'middle', wrap: false });
      y += 32;
    }
    if (o.sub) { this.text({ x, y, w, h: 24 }, o.sub, { size: 13, color: c.muted, align: o.align ?? 'center', valign: 'middle', wrap: false }); y += 28; }
    return { x: b.x + 12, y: y + 4, w: b.w - 24, h: b.y + b.h - y - 16 };
  }
  /** 圆形序号 */
  badge(x, y, n, o = {}) {
    const d = o.d ?? 28;
    this.rect({ x, y, w: d, h: d }, { fill: o.fill ?? this.c.primary, shape: 'ellipse' });
    this.text({ x, y, w: d, h: d }, String(n), { size: o.size ?? 14, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle', wrap: false, font: this.t.font.number ?? this.t.font.latin });
  }
  /** 流程节点。kind: plain | key(主色强调) | accent(金) | old(灰) | solid(实心主色) */
  node(b, label, o = {}) {
    const c = this.c, kind = o.kind ?? 'plain';
    const sty = { plain: [c.tint2, c.line, c.ink], key: [c.tint, c.primary, c.dark], accent: [c.accentTint, c.accent, c.accentDark], old: [c.oldTint, c.oldEdge, c.old], solid: [c.primary, c.primary, 'FFFFFF'] }[kind];
    this.rect(b, { fill: sty[0], line: sty[1], lw: kind === 'plain' ? 0.75 : 1.25, r: o.r ?? 6 });
    this.text(inset(b, 4, 8), label, { size: o.size ?? 15, bold: o.bold ?? true, color: sty[2], align: 'center', valign: 'middle' });
    return b;
  }
  /** 流程：flow(b, ['A', {label:'B', kind:'key', w:1.4}, ...], {dir:'h'|'v', gap}) → 各节点盒子。w<10 为比例，否则为 px */
  flow(b, items, o = {}) {
    const gap = o.gap ?? 34, dir = o.dir ?? 'h';
    const its = items.map(it => (typeof it === 'string' ? { label: it } : it));
    const ratios = its.map(it => (it.w ? (it.w < 10 ? it.w : px(it.w)) : 1));
    const boxes = dir === 'h' ? split(b, ratios, gap) : stack(b, ratios, gap);
    boxes.forEach((bx, i) => {
      const { w, label, ...rest } = its[i];
      this.node(bx, label, { size: o.size, kind: o.kind, ...rest });
      const nx = boxes[i + 1];
      if (!nx) return;
      if (dir === 'h') this.arrow(bx.x + bx.w + 4, bx.y + bx.h / 2, nx.x - 4, nx.y + nx.h / 2, { color: o.arrow ?? this.c.muted });
      else this.arrow(bx.x + bx.w / 2, bx.y + bx.h + 4, nx.x + nx.w / 2, nx.y - 4, { color: o.arrow ?? this.c.muted });
    });
    return boxes;
  }
  /** 勾选结论列表（面板底部用） */
  checks(b, items, o = {}) {
    const c = this.c, size = o.size ?? 16, rowH = o.rowH ?? 34;
    if (o.bg !== false) this.rect(b, { fill: c.tint, r: 6 });
    addList(this, inset(b, 0, 14), items, { size, ls: 1, center: true, bold: true,
      color: c.dark, marker: 'check', gap: Math.max(0, rowH - size * PT * (this.t.font.lh ?? 1.2)) });
    return b;
  }
  /** 一个项目列表对应一个可编辑文本框。 */
  bullets(b, items, o = {}) {
    return addList(this, b, items, o);
  }
  /** 大数字指标 */
  stat(b, value, label, o = {}) {
    const [top, bot] = stack(b, [3, 2], 0);
    this.text(top, String(value), { size: o.size ?? 34, bold: true, color: o.color ?? this.c.primary, align: o.align ?? 'center', valign: 'bottom', wrap: false });
    this.text(bot, label, { size: 14, color: this.c.muted, align: o.align ?? 'center', valign: 'top' });
  }
  /** 学术三线表。rows[0] 为表头；{colW:[比例], highlight:[行号], firstColBold, rules(细横线)} */
  table(b, rows, o = {}) {
    const c = this.c, size = o.size ?? 15;
    const ncol = rows[0].length;
    const colW = o.colW ? sizes(b.w, o.colW, 0) : Array(ncol).fill(b.w / ncol);
    const rowH = o.rowH ?? Math.min(48, b.h / rows.length);
    const thick = { type: 'solid', pt: 1.5, color: c.dark }, thin = { type: 'solid', pt: 0.75, color: c.dark };
    const hair = { type: 'solid', pt: 0.5, color: c.line }, none = { type: 'none' };
    const hl = new Set(o.highlight ?? []);
    const data = rows.map((row, r) => row.map((v, ci) => {
      const head = r === 0, last = r === rows.length - 1, h = hl.has(r);
      // 单元格也按中西文分字体（否则西文落在宋体里，像等宽字）
      const cb = head || h || (ci === 0 && o.firstColBold), cc = head || h ? c.dark : c.body, ca = ci === 0 ? (o.firstAlign ?? 'left') : (o.align ?? 'center');
      return { text: runs(this.t, String(v), { size, bold: cb, color: cc, align: ca }), options: clean({
        bold: head || h || (ci === 0 && o.firstColBold),
        color: head || h ? c.dark : c.body,
        fill: h ? { color: c.tint } : undefined,
        align: ci === 0 ? (o.firstAlign ?? 'left') : (o.align ?? 'center'),
        border: [head ? thick : none, none, head ? thin : last ? thick : o.rules ? hair : none, none],
      }) };
    }));
    if (rows.length * rowH > b.h + 4) this.warn(`表格超出区域（${Math.round(rows.length * rowH)}>${Math.round(b.h)}px）`);
    this.s.addTable(data, { x: IN(b.x), y: IN(b.y), w: IN(b.w), colW: colW.map(IN), rowH: IN(rowH), fontFace: this.t.font.cjk, fontSize: size, valign: 'middle' });
    return { ...b, h: rows.length * rowH };
  }
  /** 原生可编辑图表：chart(b, 'line'|'bar'|'scatter', [{name, labels, values}], {yTitle, xTitle, colors, opts}) */
  chart(b, type, data, o = {}) {
    const c = this.c, f = this.t.font;
    const T = this.deck.pptx.ChartType;
    this.s.addChart(T[type] ?? type, data, clean({
      x: IN(b.x), y: IN(b.y), w: IN(b.w), h: IN(b.h),
      chartColors: o.colors ?? c.series,
      catAxisLabelFontFace: f.cjk, catAxisLabelFontSize: 12, catAxisLabelColor: c.body,
      valAxisLabelFontFace: f.latin, valAxisLabelFontSize: 12, valAxisLabelColor: c.body,
      valGridLine: { color: c.line, size: 0.75 }, catGridLine: { style: 'none' },
      showLegend: data.length > 1, legendPos: 't', legendFontFace: f.cjk, legendFontSize: 12, legendColor: c.body,
      lineSize: 2, lineDataSymbolSize: 6, barGapWidthPct: 60,
      showValAxisTitle: !!o.yTitle, valAxisTitle: o.yTitle, valAxisTitleFontFace: f.cjk, valAxisTitleFontSize: 12, valAxisTitleColor: c.muted,
      showCatAxisTitle: !!o.xTitle, catAxisTitle: o.xTitle, catAxisTitleFontFace: f.cjk, catAxisTitleFontSize: 12, catAxisTitleColor: c.muted,
      dataLabelFontFace: f.latin, dataLabelFontSize: 11, dataLabelColor: c.body,
      ...(o.opts ?? {}),
    }));
    return b;
  }
}

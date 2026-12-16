// 扩展组件：图标、待补图占位（自动汇总提示词）、带占位的图组、公式
// 由 index.mjs 引入；build.mjs 里直接用 p.icon / p.figure / p.pics / p.hole / p.formula
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Page } from './page.mjs';
import { Deck } from './academic.mjs';
import { IN, split, stack } from './base.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ICON_DIR = path.join(ROOT, 'assets', 'icons');
const P = Page.prototype;

/** 生成待补图时附在每条提示词后的统一风格（new Deck({ imgStyle }) 可覆盖） */
export const IMG_STYLE = 'documentary photography, muted desaturated colors, cool grey-green tone, soft natural light, wide shot, no text, no logo, no watermark, clean composition, 16:10';

let CAT = null;
function catalog() {
  if (!CAT) CAT = JSON.parse(fs.readFileSync(path.join(ICON_DIR, 'catalog.json'), 'utf8'));
  return CAT;
}
function iconHex(name) {
  const s = String(name);
  if (/^[0-9A-Fa-f]{4}$/.test(s)) return s.toUpperCase();
  return catalog()[s]?.hex?.toUpperCase() ?? null;
}

/** icon(b, 'mic' | 'E720', 颜色?) —— 方形居中放图标 PNG。名字见 assets/icons/catalog.json / sheet.png
 *  查找顺序：项目 img/icons/<HEX>-<色>.png → skill assets/icons/。缺色时警告并提示补渲染命令。 */
P.icon = function (b, name, color, o = {}) {
  const hex = iconHex(name);
  const col = String(color ?? this.t.iconColor ?? this.c.primary).replace('#', '').toUpperCase();
  if (!hex) { this.warn(`未知图标「${name}」：见 assets/icons/catalog.json`); return b; }
  const f = `${hex}-${col}.png`;
  const hit = [this.deck.resolve(`img/icons/${f}`), path.join(ICON_DIR, f)].find(p => p && fs.existsSync(p));
  // 图标 PNG 不随仓库发布：缺失时警告并跳过（o.quiet 时静默，如占位框里的装饰图标）
  if (!hit) { if (!o.quiet) this.warn(`图标 ${name}(${hex}) 缺 ${col} 色：在 Windows 运行 python <skill>/scripts/icons.py --colors ${col}`); return b; }
  const s = Math.min(b.w, b.h);
  const box = { x: b.x + (b.w - s) / 2, y: b.y + (b.h - s) / 2, w: s, h: s };
  this.checkBox(box, '图标');
  this.s.addImage({ path: hit, altText: '图标', x: IN(box.x), y: IN(box.y), w: IN(s), h: IN(s) });
  return box;
};

/** hole(b, 'img/xxx.png', {caption, prompt}) —— 待补图占位：灰底虚线框 + 图片图标 + 文件名。
 *  每个占位都记进 deck.todos，save() 时写出 <deck>.images.md（文件名 / 页码 / 尺寸 / 提示词）。 */
P.hole = function (b, file, o = {}) {
  this.rect(b, { fill: 'F4F6F5', line: 'B8C2BD', lw: 1, dash: 'dash' });
  const s = Math.min(34, b.h * 0.34);
  this.icon({ x: b.x + (b.w - s) / 2, y: b.y + b.h / 2 - s - 2, w: s, h: s }, 'image', 'A3ADA8', { quiet: true });
  this.text({ x: b.x + 4, y: b.y + b.h / 2 + 4, w: b.w - 8, h: 20 }, path.basename(file), { size: 12, color: this.c.muted, align: 'center', valign: 'middle', wrap: false });
  (this.deck.todos ??= []).push({ page: this.no, file, caption: o.caption ?? '', prompt: o.prompt ?? '', w: Math.round(b.w), h: Math.round(b.h) });
  return b;
};

/** figure(b, file, {fit, prompt, caption}) —— 文件存在就放图，不存在就放占位（图到位后重跑即自动替换） */
P.figure = function (b, file, o = {}) {
  const abs = file ? this.deck.resolve(file) : null;
  if (abs && fs.existsSync(abs)) return this.image(b, file, o);
  return this.hole(b, file ?? 'img/todo.png', o);
};

/** pics(b, [{file, caption, prompt}], {cols, gap, rowGap, capH, capSize, fit}) —— 图组网格，缺图自动占位；图注同一基线 */
P.pics = function (b, items, o = {}) {
  const cols = o.cols ?? 2, rows = Math.ceil(items.length / cols), capH = o.capH ?? 26;
  const out = [];
  stack(b, rows, o.rowGap ?? 12).forEach((rb, r) => split(rb, cols, o.gap ?? 14).forEach((cb, k) => {
    const it = items[r * cols + k];
    if (!it) return;
    const ib = { ...cb, h: cb.h - (it.caption ? capH : 0) };
    out.push(this.figure(ib, it.file, { fit: o.fit ?? 'cover', prompt: it.prompt, caption: it.caption }));
    if (it.caption) this.text({ x: cb.x - 6, y: cb.y + cb.h - capH + 4, w: cb.w + 12, h: capH - 4 }, it.caption, { size: o.capSize ?? 14, bold: true, color: this.c.ink, align: 'center', valign: 'top', wrap: false });
  }));
  return out;
};

/** formula(b, [[记号...], ...], {size}) —— Cambria Math 公式，每个子数组一行。
 *  记号：'普通文字' 或 [文字, 'i'(斜体) | 'b'(下标) | 'ib']。例：[['H','i'],['s','ib'],'(',['U','i'],')']
 *  编号用 p.text 另放在右侧，如 '(1-1)'。 */
P.formula = function (b, lines, o = {}) {
  const size = o.size ?? 17, out = [];
  lines.forEach((ln, li) => ln.forEach((tk, ti) => {
    const [t, f = ''] = Array.isArray(tk) ? tk : [tk, ''];
    const op = { fontFace: this.t.font.math, fontSize: size, color: o.color ?? this.c.ink, italic: f.includes('i'), align: o.align ?? 'center' };
    if (f.includes('b')) op.subscript = true;
    if (f.includes('p')) op.superscript = true;
    if (ti === ln.length - 1 && li < lines.length - 1) op.breakLine = true;
    out.push({ text: t, options: op });
  }));
  this.checkBox(b, '公式');
  this.s.addText(out, { x: IN(b.x), y: IN(b.y), w: IN(b.w), h: IN(b.h), margin: 0, valign: 'middle', align: o.align ?? 'center', fontFace: this.t.font.math, lineSpacingMultiple: o.ls ?? 1.15 });
  return b;
};

// save() 之后：有占位图就写 <deck>.images.md，没有就删掉旧清单
const save0 = Deck.prototype.save;
Deck.prototype.save = async function (file) {
  const out = await save0.call(this, file);
  const md = path.resolve(this.base, file).replace(/\.pptx$/i, '') + '.images.md';
  const seen = new Set(), todo = (this.todos ?? []).filter(t => !seen.has(t.file) && seen.add(t.file));
  if (!todo.length) { if (fs.existsSync(md)) fs.unlinkSync(md); return out; }
  const style = this.imgStyle ?? IMG_STYLE;
  const rows = todo.map(t => `| \`${t.file}\` | P${t.page} | ${t.caption} | ${t.w}×${t.h} px（按比例放大到 ≥1600 宽） | ${t.prompt || '（未写，按图注补）'} |`);
  fs.writeFileSync(md, [
    `# 待补图片（${todo.length} 张）`, '',
    '图片按表中文件名放到项目目录，重新运行 `node build.mjs` 即自动替换占位框。', '',
    `统一风格后缀（每条提示词后追加）：\`${style}\``, '',
    '| 文件 | 页 | 图注 | 占位尺寸 | 提示词 |', '|---|---|---|---|---|', ...rows, '',
  ].join('\n'), 'utf8');
  console.log(`待补图 ${todo.length} 张 → ${md}`);
  return out;
};

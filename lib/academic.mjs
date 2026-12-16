// 科研学术风 PPT 入口：import { Deck, split, stack, ... } from '<skill>/lib/academic.mjs'
import { exportLists } from './lists.mjs';
import fs from 'node:fs';
import path from 'node:path';
import PptxGenJS from 'pptxgenjs';
import { resolveTheme, THEMES, SKILL_DIR } from './themes.mjs';
import { Page } from './page.mjs';
import { W, M, BOTTOM, METRIC } from './base.mjs';

export * from './base.mjs';
export { Page, THEMES, SKILL_DIR, resolveTheme };

export class Deck {
  /** new Deck({theme:'sysu', override:{c:{...}, assets:{...}}, base: 项目目录, title, author, sections:[...]}) */
  constructor(o = {}) {
    this.base = o.base ?? process.cwd();
    this.theme = resolveTheme(o.theme ?? 'neutral', o.override ?? {}, this.base);
    METRIC.lh = this.theme.font.lh ?? 1.32;
    this.pptx = new PptxGenJS();
    this.pptx.defineLayout({ name: 'W16x9', width: 13.333, height: 7.5 });
    this.pptx.layout = 'W16x9';
    this.pptx.title = o.title ?? '';
    this.pptx.author = o.author ?? '';
    this.pptx.theme = { headFontFace: this.theme.font.cjk, bodyFontFace: this.theme.font.cjk };
    this.sections = o.sections ?? [];
    this.current = null;      // 当前章节名（仅供目录/导航；页脚不显示）
    this.warnings = [];
    this.count = 0;
    this.lists = new Map();
    this.imgStyle = o.imgStyle;
  }
  resolve(file) {
    if (!file) return null;
    if (String(file).startsWith('@')) return this.theme.assets[file.slice(1)] ?? null;
    return path.isAbsolute(file) ? file : path.resolve(this.base, file);
  }
  /** 空白页（封面、章节等自定义页用） */
  blank(meta = {}) {
    const slide = this.pptx.addSlide();
    slide.background = { color: 'FFFFFF' };
    if (meta.notes) slide.addNotes(meta.notes);
    return new Page(this, slide, ++this.count, meta);
  }
  /** 标准正文页：标题 + 可选要点(points)/导语(lead)/提纲句(takeaway，默认在标题下) + 页码页脚；source 只写入备注。p.area 为剩余内容区 */
  slide(title, o = {}) {
    // 页面底部不放图源/出处小字：source 只写进演讲者备注
    if (o.source) o = { ...o, notes: [o.notes, '出处：' + o.source].filter(Boolean).join('\n') };
    const p = this.blank(o);
    p.header(title);
    let y;
    if (o.points?.length) y = p.keypoints(o.points, 90) + 14;
    else if (o.lead) { p.text({ x: M, y: 86, w: W - 2 * M, h: 34 }, o.lead, { size: 18, color: this.theme.c.ink, valign: 'middle', wrap: false }); y = 130; }
    else y = 98;
    let bottom = BOTTOM;
    if (o.takeaway) {
      // 学术汇报：提纲句默认在标题下方；takeawayPos:'bottom' 时才放页底
      if ((o.takeawayPos ?? 'top') === 'top') {
        const b = p.takeaway(o.takeaway, { pos: 'top', y: y === 98 ? 86 : y - 4 });
        y = b.y + b.h + 14;
      } else bottom = p.takeaway(o.takeaway, { pos: 'bottom' }).y - 14;
    }
    p.area = { x: M, y, w: W - 2 * M, h: bottom - y };
    p.footer();
    return p;
  }
  async save(file) {
    const out = path.resolve(this.base, file);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    if (this.lists.size) fs.writeFileSync(out, await exportLists(this.pptx, this.lists));
    else await this.pptx.writeFile({ fileName: out });
    const qa = out.slice(0, -path.extname(out).length) + '.qa.txt';
    fs.writeFileSync(qa, this.warnings.length ? this.warnings.join('\n') + '\n' : 'OK 无排版警告\n');
    console.log(`已生成 ${out}（${this.count} 页）`);
    if (this.warnings.length) { console.log(`排版警告 ${this.warnings.length} 条：`); for (const w of this.warnings) console.log('  ' + w); }
    else console.log('无排版警告');
    return out;
  }
}

// 主题：颜色 / 字体 / 品牌素材。换学校 = 换 assets + primary 系颜色。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SKILL_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Academic font defaults. Individual decks can override font fields.
const FONT = { cjk: 'SimSun', latin: 'Times New Roman', number: 'Cambria Math', math: 'Cambria Math', lh: 1.2 };

export const THEMES = {
  // 中山大学（显式选用）
  sysu: {
    name: '中山大学',
    font: FONT,
    c: {
      primary: '0F5C3A',   // 中大绿：标题强调、主色块
      dark: '0A3D28',      // 深绿：结论文字、强分隔线
      deep: '06291B',      // 照片压暗
      edge: '9CC2AE',      // 主色面板描边
      tint: 'EAF3EE',      // 主色浅底：结论条、高亮行
      tint2: 'F4F7F5',     // 中性浅底
      panel: 'FAFCFB',     // 面板底
      accent: 'B07A2A',    // 金色：关键模块/第二系列（少用）
      accentTint: 'F8EFE0',
      accentDark: '82561A',
      ink: '1D2521',       // 标题
      body: '3A4640',      // 正文
      muted: '6F7C75',     // 说明、图注
      line: 'D7E0DB',      // 细分隔线
      old: '7D8783',       // 旧方法/对照组
      oldTint: 'F4F6F5',
      oldEdge: 'CDD3D0',
      series: ['0F5C3A', 'B07A2A', '7D8783', '5E9C7E', '3E6E8E', 'C9A66B'],
      frame: '0B5E2D',     // 虚线分组框（第 4 份 4-13 的 #0B5E2D）
      pair: ['0B5E2D', 'ED7D31'],       // 同色配对：说明块与对应图组（4-4）
      pairTint: ['E2F0D9', 'FBE5D6'],
      alert: 'C00000',     // 单个关键数字/词，一页最多一处
    },
    assets: {
      logo: 'assets/sysu/logo-color.png',      // 彩色校徽+字标
      logoWhite: 'assets/sysu/logo-white.png', // 白色字标（压在照片上）
      cover: 'assets/sysu/campus.png',         // 封面横幅
      section: 'assets/sysu/gate.png',         // 目录/章节/结束页照片
      lab: null,          // 实验室标识（可设 null 关闭）
      labName: '',
      labEn: '',
    },
  },
  // 无校徽的中性主题（深蓝），换学校时以此为底再覆盖 assets
  neutral: {
    name: '',
    iconColor: '3E6E8E',
    font: FONT,
    c: {
      primary: '1F4E79', dark: '163A5C', deep: '0E2740', edge: 'A9C1D9', tint: 'EAF1F8', tint2: 'F4F6F9', panel: 'FAFBFD',
      accent: 'B07A2A', accentTint: 'F8EFE0', accentDark: '82561A',
      ink: '1E242B', body: '3B4550', muted: '6E7884', line: 'D8DEE5',
      old: '7E858C', oldTint: 'F4F5F6', oldEdge: 'CED3D8',
      series: ['1F4E79', 'B07A2A', '7E858C', '5B8DB8', '4F8A6E', 'C9A66B'],
      frame: '1F4E79', pair: ['1F4E79', 'ED7D31'], pairTint: ['DEEAF6', 'FBE5D6'], alert: 'C00000',
    },
    assets: {},
  },
};

const IMG_EXT = ['.png', '.jpg', '.jpeg', '.gif', '.bmp'];
const isImg = v => typeof v === 'string' && IMG_EXT.includes(path.extname(v).toLowerCase());

/** resolveTheme('neutral', { c:{primary:'...'}, assets:{logo:'brand/logo.png', lab:null} }) */
export function resolveTheme(name = 'neutral', override = {}, base = process.cwd()) {
  const t = typeof name === 'object' ? name : THEMES[name];
  if (!t) throw new Error(`未知主题 ${name}，可选：${Object.keys(THEMES).join(', ')}`);
  const own = {};
  // 内置品牌素材（如 assets/sysu/）只留本地、不随仓库发布：文件缺失时置空，版式自动退回主色色块
  for (const [k, v] of Object.entries(t.assets ?? {})) {
    const p = isImg(v) && !path.isAbsolute(v) ? path.join(SKILL_DIR, v) : v;
    own[k] = isImg(p) && !fs.existsSync(p) ? undefined : p;
  }
  const ext = {};
  for (const [k, v] of Object.entries(override.assets ?? {})) ext[k] = isImg(v) && !path.isAbsolute(v) ? path.resolve(base, v) : v;
  return {
    ...t, ...override,
    font: { ...t.font, ...(override.font ?? {}) },
    c: { ...t.c, ...(override.c ?? {}) },
    assets: { ...own, ...ext },
  };
}

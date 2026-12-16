import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import JSZip from 'jszip';
import { Deck } from '../lib/index.mjs';

// 用户反复确认过的版面约束：改库时不要改坏
test('academic page rules: top takeaway, no footer section/source text, zh-CN runs', async t => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'academic-page-'));
  t.after(() => fs.rm(base, { recursive: true, force: true }));
  const deck = new Deck({ base });
  deck.current = '选题背景及意义';
  const p = deck.slide('1.1 选题背景', { takeaway: '单条提纲句居中加粗', source: '图源：测试出处' });
  assert.ok(p.area.y > 120, '提纲句应在标题正下方，内容区从其下开始');
  p.text({ x: 60, y: 300, w: 600, h: 40 }, '中文与 16 kHz 混排，标点。');
  deck.slide('无提纲句的页');
  const out = await deck.save('page.pptx');
  const zip = await JSZip.loadAsync(await fs.readFile(out));

  const s1 = await zip.file('ppt/slides/slide1.xml').async('string');
  assert.doesNotMatch(s1, /选题背景及意义|测试出处|图源/, '页面上不放章节名和出处小字');
  assert.match(s1, /lang="zh-CN"/, '中文字串需标 zh-CN 才有避头尾');
  const take = s1.match(/<p:sp>(?:(?!<\/p:sp>)[\s\S])*单条提纲句居中加粗[\s\S]*?<\/p:sp>/)[0];
  assert.match(take, /algn="ctr"/, '单条提纲句居中');
  assert.match(take, /b="1"/, '单条提纲句加粗');

  const notes = Object.keys(zip.files).filter(f => /notesSlide\d+\.xml$/.test(f));
  const all = (await Promise.all(notes.map(f => zip.file(f).async('string')))).join('');
  assert.match(all, /测试出处/, '出处写入演讲者备注');

  const s2 = await zip.file('ppt/slides/slide2.xml').async('string');
  assert.ok(!s2.includes('单条提纲句'), '提纲句不跨页');
});

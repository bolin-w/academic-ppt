import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import JSZip from 'jszip';
import { Deck, resolveTheme } from '../lib/index.mjs';
import { existsSync } from 'node:fs';
import { SKILL_DIR } from '../lib/themes.mjs';

test('neutral by default, SYSU and custom branding are explicit', () => {
  assert.equal(resolveTheme().assets.logo, undefined);
  assert.equal(new Deck().theme.assets.section, undefined);
  // assets/sysu/ 只留本地：有文件时解析到路径，克隆版没有文件时置空
  if (existsSync(path.join(SKILL_DIR, 'assets/sysu/logo-color.png')))
    assert.match(new Deck({ theme: 'sysu' }).theme.assets.logo, /logo-color\.png$/);
  else assert.equal(new Deck({ theme: 'sysu' }).theme.assets.logo, undefined);
  const custom = new Deck({ override: { assets: { logo: 'brand/test.png' } } });
  assert.equal(custom.theme.assets.logo, path.resolve('brand/test.png'));
  assert.equal(custom.theme.assets.lab, undefined);
});

test('one Office text box per list with editable runs, indentation and markers', async t => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'academic-list-'));
  t.after(() => fs.rm(base, { recursive: true, force: true }));
  const deck = new Deck({ base, override: { font: { number: 'Cambria Math' } } });
  const p = deck.slide('项目复盘', { takeaway: ['**目标** 缩短等待', '**结果** 已完成'] });
  p.bullets({ x: 70, y: 220, w: 500, h: 350 },
    [['时间', '上午 9:30'], 'B & C < D', '检查反馈']);
  p.checks({ x: 610, y: 250, w: 550, h: 140 }, ['开放登记', '收集反馈']);
  deck.section(2, '下一步', { items: ['方案一', '方案二'] });
  deck.slide('进度', { points: [['计划', '一周'], ['实际', '六天']] });
  deck.slide('总结', { takeaway: '单条陈述' });
  const out = await deck.save('sample.pptx');
  const zip = await JSZip.loadAsync(await fs.readFile(out));
  const expected = [[2, 3, 2], [2], [2], []];
  for (const [i, counts] of expected.entries()) {
    const xml = await zip.file(`ppt/slides/slide${i + 1}.xml`).async('string');
    const lists = xml.match(/<p:sp>[\s\S]*?<\/p:sp>/g).filter(s => s.includes('name="AcademicList-'));
    assert.equal(lists.length, counts.length);
    assert.doesNotMatch(xml, /➢|✓|中山大学|<p:pic>/);
    lists.forEach((shape, k) => {
      const paras = shape.match(/<a:p>[\s\S]*?<\/a:p>/g);
      assert.equal(paras.length, counts[k]);
      for (const para of paras) {
        assert.equal(para.match(/<a:pPr\b/g).length, 1);
        assert.match(para, /marL="([1-9]\d*)" indent="-\1"/);
        assert.match(para, /<a:buFont typeface="Wingdings"/);
        assert.equal(para.match(/<a:buChar\b/g).length, 1);
      }
    });
    if (i === 0) {
      assert.match(lists[0], /F0D8/);
      assert.match(lists[1], /B &amp; C &lt; D/);
      assert.match(lists[1], /b="1"/);
      assert.match(lists[1], /typeface="Cambria Math"/);
      assert.match(lists[2], /F0FC/);
    }
  }
});

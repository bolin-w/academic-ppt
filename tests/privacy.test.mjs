import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import JSZip from 'jszip';
import { Deck } from '../lib/index.mjs';

test('generated image descriptions do not expose local paths', async () => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'private-gallery-'));
  try {
    const file = 'private-image-5801.png';
    const data = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    await fs.writeFile(path.join(base, file), Buffer.from(data, 'base64'));
    const d = new Deck({ base, override: { assets: { logo: file } } });
    const p = d.slide('Demo');
    p.image({x: 150, y: 130, w: 30, h: 30}, file, { allowUpscale: true });
    p.image({x: 250, y: 130, w: 30, h: 30}, file, { fit: 'cover', altText: 'Bright stars' });
    const out = await d.save('sample.pptx');
    const z = await JSZip.loadAsync(await fs.readFile(out));
    const xml = await z.file('ppt/slides/slide1.xml').async('string');
    assert.match(xml, /Bright stars/);
    assert.doesNotMatch(xml, /private-gallery-|private-image-5801/);
  } finally {
    await fs.rm(base, { recursive: true, force: true });
  }
});

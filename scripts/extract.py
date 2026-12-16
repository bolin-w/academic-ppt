# 素材提取 + 检索：把开题报告/论文/旧稿（PDF / DOCX / PPTX）拆成逐页文本、内嵌图片、章节目录、图表清单
#   python extract.py <文件> [--out <项目>/source]        # 提取
#   python extract.py --find 星云,观测 [--out <项目>/source] # 在已提取文本里检索关键词（带页码与上下文）
# 输出（--out 目录，默认 <文件所在目录>/source）：
#   text.txt      逐页文本（===== 第N页 ===== 分隔），写大纲时引用页码
#   outline.md    自动识别的章节标题（第X章 / 1.1 / 一、）+ 图表题注（图1-1 / 表2-3）及所在页
#   images/       内嵌图片 pNN-KK.ext（jp2/tif/bmp 自动转 png），并生成 images/sheet.png 缩略总览
import os, sys, re, argparse, zipfile, io, math
sys.stdout.reconfigure(encoding='utf-8')

ap = argparse.ArgumentParser()
ap.add_argument('src', nargs='?')
ap.add_argument('--out', default='')
ap.add_argument('--find', default='')
ap.add_argument('--ctx', type=int, default=60)
a = ap.parse_args()

def outdir():
    if a.out: return os.path.abspath(a.out)
    if a.src: return os.path.join(os.path.dirname(os.path.abspath(a.src)), 'source')
    return os.path.abspath('source')

OUT = outdir()

# ───── 检索 ─────
if a.find:
    tf = os.path.join(OUT, 'text.txt')
    if not os.path.exists(tf):
        sys.exit(f'找不到 {tf}：先运行 python extract.py <报告文件> --out {OUT} 提取文本，再检索')
    t = open(tf, encoding='utf-8').read()
    pages = re.split(r'===== 第(\d+)页 =====\n', t)
    for kw in [k.strip() for k in a.find.split(',') if k.strip()]:
        print(f'## {kw}')
        n = 0
        for i in range(1, len(pages), 2):
            pg, body = pages[i], pages[i + 1].replace('\n', ' ')
            for m in re.finditer(re.escape(kw), body):
                s, e = max(0, m.start() - a.ctx), min(len(body), m.end() + a.ctx)
                print(f'  P{pg}: …{body[s:e]}…'); n += 1
        print(f'  （{n} 处）')
    sys.exit()

if not a.src: sys.exit('用法：python extract.py <pdf|docx|pptx> [--out dir]')
src = os.path.abspath(a.src)
IMG = os.path.join(OUT, 'images'); os.makedirs(IMG, exist_ok=True)
from PIL import Image

def save_img(data, name):
    ext = os.path.splitext(name)[1].lower()
    p = os.path.join(IMG, name)
    if ext in ('.jp2', '.jpx', '.tif', '.tiff', '.bmp', '.wmf', '.emf', '.gif') or not ext:
        try:
            im = Image.open(io.BytesIO(data)); im.load()
            p = os.path.splitext(p)[0] + '.png'
            (im.convert('RGBA') if im.mode in ('P', 'LA', 'RGBA') else im.convert('RGB')).save(p)
            return os.path.basename(p)
        except Exception:
            pass
    open(p, 'wb').write(data)
    return os.path.basename(p)

pages = []  # [(文本, [图片名])]
ext = os.path.splitext(src)[1].lower()
if ext == '.pdf':
    from pypdf import PdfReader
    r = PdfReader(src)
    for i, pg in enumerate(r.pages, 1):
        names = []
        try:
            for k, im in enumerate(pg.images, 1):
                names.append(save_img(im.data, f'p{i:02d}-{k:02d}{os.path.splitext(im.name)[1]}'))
        except Exception as e:
            names.append(f'[图片提取失败 {type(e).__name__}]')
        pages.append((pg.extract_text() or '', names))
elif ext == '.docx':
    import docx
    d = docx.Document(src)
    # docx 没有固定页：按「标题段落」切成节，每节当一页
    cur = []
    for para in d.paragraphs:
        if para.style.name.lower().startswith(('heading', '标题')) and cur:
            pages.append(('\n'.join(cur), [])); cur = []
        if para.text.strip(): cur.append(para.text)
    for tb in d.tables:
        cur.append('\n'.join(' | '.join(c.text.strip() for c in row.cells) for row in tb.rows))
    pages.append(('\n'.join(cur), []))
    with zipfile.ZipFile(src) as z:
        media = [n for n in z.namelist() if n.startswith('word/media/')]
        pages[-1][1].extend(save_img(z.read(n), f'm{k + 1:02d}{os.path.splitext(n)[1]}') for k, n in enumerate(media))
elif ext == '.pptx':
    from pptx import Presentation
    pr = Presentation(src)
    for i, sl in enumerate(pr.slides, 1):
        txt, names = [], []
        for k, sh in enumerate(sl.shapes, 1):
            if sh.has_text_frame and sh.text_frame.text.strip(): txt.append(sh.text_frame.text)
            if sh.shape_type == 13:
                try: names.append(save_img(sh.image.blob, f'p{i:02d}-{k:02d}.{sh.image.ext}'))
                except Exception: pass
        if sl.has_notes_slide and sl.notes_slide.notes_text_frame.text.strip():
            txt.append('[备注] ' + sl.notes_slide.notes_text_frame.text)
        pages.append(('\n'.join(txt), names))
else:
    sys.exit(f'不支持的格式：{ext}')

parts = []
for i, (t, names) in enumerate(pages, 1):
    parts.append(f'===== 第{i}页 =====\n{t}' + ''.join(f'\n[图片 images/{n}]' for n in names))
text = '\n'.join(parts).encode('utf-8', 'replace').decode('utf-8')
open(os.path.join(OUT, 'text.txt'), 'w', encoding='utf-8').write(text)

# ───── 章节与图表题注 ─────
HEAD = re.compile(r'^\s*(第[一二三四五六七八九十\d]+章\s*\S.{0,30}|\d+(\.\d+){1,2}\s+\S.{1,30}|[一二三四五六七八九十]+、\s*\S.{1,30})\s*$')
CAP = re.compile(r'^\s*((图|表|Fig\.?|Table)\s*\d+[-.．]\d+\s*\S.{0,40})')
heads, caps = [], []
for i, (t, names) in enumerate(pages, 1):
    for ln in t.split('\n'):
        if HEAD.match(ln) and not re.search(r'[。；，]$|\.{4,}|…{2,}', ln): heads.append((i, ln.strip()))
        m = CAP.match(ln)
        if m: caps.append((i, m.group(1).strip(), names))
md = [f'# 素材目录：{os.path.basename(src)}', '', f'共 {len(pages)} 页，{len(text)} 字，图片 {sum(len(n) for _, n in pages)} 张。', '',
      '## 章节（自动识别，目录页会重复出现，以正文页码为准）', '']
md += [f'- P{p}  {h}' for p, h in heads] or ['- （未识别到编号标题）']
md += ['', '## 图表题注 → 同页图片（写大纲时直接引用）', '']
md += [f'- P{p}  {c}  →  ' + (', '.join(f'images/{n}' for n in names) or '本页无内嵌图') for p, c, names in caps] or ['- （未识别到题注）']
open(os.path.join(OUT, 'outline.md'), 'w', encoding='utf-8').write('\n'.join(md) + '\n')

# ───── 图片缩略总览 ─────
files = sorted(f for f in os.listdir(IMG) if f.lower().endswith(('.png', '.jpg', '.jpeg')) and f != 'sheet.png')
if files:
    from PIL import ImageDraw, ImageFont
    cols, tw, th = 4, 360, 240
    rows = math.ceil(len(files) / cols)
    sh = Image.new('RGB', (cols * tw, rows * (th + 30)), 'white'); d = ImageDraw.Draw(sh)
    ft = next((f for f in ['C:/Windows/Fonts/arial.ttf', '/System/Library/Fonts/Helvetica.ttc', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'] if os.path.exists(f)), None)
    lab = ImageFont.truetype(ft, 18) if ft else ImageFont.load_default()
    for k, f in enumerate(files):
        im = Image.open(os.path.join(IMG, f)).convert('RGB'); w0, h0 = im.size
        im.thumbnail((tw - 16, th - 8))
        x, y = (k % cols) * tw, (k // cols) * (th + 30)
        sh.paste(im, (x + (tw - im.width) // 2, y + (th - im.height) // 2))
        d.text((x + 8, y + th + 4), f'{f}  {w0}x{h0}', font=lab, fill='#333')
    sh.save(os.path.join(IMG, 'sheet.png'))
print(f'pages={len(pages)} chars={len(text)} images={len(files)} headings={len(heads)} captions={len(caps)} -> {OUT}')

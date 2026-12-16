# 跨平台渲染：LibreOffice 转 PDF，再用 PyMuPDF 逐页出 PNG + 总览图 sheet.png（无 PowerPoint 时用）
#   python render.py deck.pptx [--out dir] [--width 1600] [--cols 3]
# 依赖：LibreOffice（soffice 在 PATH 或常见安装位置）；pip install pymupdf pillow
# 注意：LibreOffice 的字距与换行和 PowerPoint 略有差异，终检以 PowerPoint 为准。
import argparse, os, shutil, subprocess, sys, tempfile
sys.stdout.reconfigure(encoding='utf-8')


def find_soffice():
    for n in ('soffice', 'libreoffice'):
        p = shutil.which(n)
        if p:
            return p
    for p in ('C:/Program Files/LibreOffice/program/soffice.exe',
              'C:/Program Files (x86)/LibreOffice/program/soffice.exe',
              '/Applications/LibreOffice.app/Contents/MacOS/soffice'):
        if os.path.exists(p):
            return p
    sys.exit('找不到 LibreOffice（soffice）。请安装后重试；Windows 装有 PowerPoint 时可用 render.ps1。')


ap = argparse.ArgumentParser()
ap.add_argument('input')
ap.add_argument('--out', default='')
ap.add_argument('--width', type=int, default=1600)
ap.add_argument('--cols', type=int, default=3)
ap.add_argument('--tile', type=int, default=640)
a = ap.parse_args()

try:
    import fitz  # PyMuPDF
    from PIL import Image, ImageDraw
except ImportError:
    sys.exit('缺少依赖：pip install pymupdf pillow')

src = os.path.abspath(a.input)
if not os.path.exists(src):
    sys.exit(f'找不到文件：{src}')
stem = os.path.splitext(os.path.basename(src))[0]
out = os.path.abspath(a.out or os.path.join(os.path.dirname(src), 'render-' + stem))
os.makedirs(out, exist_ok=True)
for f in os.listdir(out):
    if f.lower().endswith('.png'):
        os.remove(os.path.join(out, f))

files = []
with tempfile.TemporaryDirectory() as tmp:
    # 独立用户配置目录：避免与已打开的 LibreOffice 实例冲突
    profile = 'file:///' + os.path.join(tmp, 'profile').replace('\\', '/').lstrip('/')
    subprocess.run([find_soffice(), f'-env:UserInstallation={profile}', '--headless',
                    '--convert-to', 'pdf', '--outdir', tmp, src],
                   check=True, stdout=subprocess.DEVNULL)
    pdf = os.path.join(tmp, stem + '.pdf')
    if not os.path.exists(pdf):
        sys.exit('LibreOffice 未生成 PDF')
    doc = fitz.open(pdf)
    for i, page in enumerate(doc, 1):
        zoom = a.width / page.rect.width
        f = os.path.join(out, f'{i:02d}.png')
        page.get_pixmap(matrix=fitz.Matrix(zoom, zoom)).save(f)
        files.append(f)
    doc.close()

tw = a.tile
th = tw * 9 // 16
gap, lab = 14, 26
rows = max(1, (len(files) + a.cols - 1) // a.cols)
sheet = Image.new('RGB', (a.cols * (tw + gap) + gap, rows * (th + lab + gap) + gap), (222, 228, 225))
d = ImageDraw.Draw(sheet)
for i, f in enumerate(files):
    x = gap + (i % a.cols) * (tw + gap)
    y = gap + (i // a.cols) * (th + lab + gap)
    with Image.open(f) as im:
        sheet.paste(im.convert('RGB').resize((tw, th), Image.LANCZOS), (x, y))
    d.text((x, y + th + 6), os.path.splitext(os.path.basename(f))[0], fill=(0, 0, 0))
sheet.save(os.path.join(out, 'sheet.png'))
print(f'Rendered {len(files)} slides -> {out} (sheet.png)')

# 把 assets/icons/catalog.json 里的图标用 Windows 自带 Segoe Fluent Icons 渲染成透明 PNG（256px）
# 供 p.icon() 使用；PPT 里按图片插入，换电脑不丢图标。
#   python icons.py                       # 默认 5 种主题色全部渲染 + sheet.png
#   python icons.py --colors 1F4E79       # 换学校主题色后补渲染
#   python icons.py --only mic,EC05       # 只渲染指定名字/码位
#   python icons.py --out <项目>/img/icons # 渲染到项目目录（p.icon 先找项目再找 skill）
import os, sys, json, argparse, math
sys.stdout.reconfigure(encoding='utf-8')
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
SKILL = os.path.dirname(HERE)
CAT = os.path.join(SKILL, 'assets', 'icons', 'catalog.json')
DEFAULT = ['0B5E2D', 'C55A11', '3E6E8E', '3A4640', 'A3ADA8']
FONTS = ['C:/Windows/Fonts/SegoeIcons.ttf', 'C:/Windows/Fonts/segmdl2.ttf']

ap = argparse.ArgumentParser()
ap.add_argument('--colors', default=','.join(DEFAULT))
ap.add_argument('--out', default=os.path.join(SKILL, 'assets', 'icons'))
ap.add_argument('--only', default='')
ap.add_argument('--no-sheet', action='store_true')
a = ap.parse_args()

font_file = next((f for f in FONTS if os.path.exists(f)), None)
if not font_file:
    sys.exit('找不到 Segoe Fluent Icons / Segoe MDL2 字体（非 Windows）。skill 已带默认 5 色预渲染 PNG，可直接用；'
             '换色请在 Windows 上运行本脚本，或用任意矢量图标导出同名 PNG（<hex>-<色值>.png）放进 img/icons/。')
cat = {k: v for k, v in json.load(open(CAT, encoding='utf-8')).items() if not k.startswith('_')}
only = {s.strip().upper() for s in a.only.split(',') if s.strip()}
items = [(n, v['hex'].upper()) for n, v in cat.items() if not only or n.upper() in only or v['hex'].upper() in only]
for s in only:  # 允许直接给目录外的码位
    if all(s != h and s != n.upper() for n, h in items) and len(s) == 4:
        items.append((s.lower(), s))
colors = [c.strip().lstrip('#').upper() for c in a.colors.split(',') if c.strip()]
os.makedirs(a.out, exist_ok=True)
big = ImageFont.truetype(font_file, 400)

def glyph(hx, col, size=256):
    im = Image.new('RGBA', (560, 560), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((280, 280), chr(int(hx, 16)), font=big, fill='#' + col, anchor='mm')
    bb = im.getbbox()
    if not bb:
        return None
    g = im.crop(bb)
    s = max(g.size); pad = int(s * 0.04); S = s + 2 * pad
    sq = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    sq.paste(g, ((S - g.size[0]) // 2, (S - g.size[1]) // 2))
    return sq.resize((size, size), Image.LANCZOS)

n, bad = 0, []
for name, hx in items:
    for col in colors:
        g = glyph(hx, col)
        if g is None:
            bad.append(f'{name}({hx})'); break
        g.save(os.path.join(a.out, f'{hx}-{col}.png')); n += 1
print(f'rendered {n} png -> {a.out}' + (f'；字体里没有：{", ".join(bad)}' if bad else ''))

if not a.no_sheet and not only:
    cols, cw, chh = 9, 170, 170
    rows = math.ceil(len(items) / cols)
    sheet = Image.new('RGB', (cols * cw, rows * chh), 'white')
    d = ImageDraw.Draw(sheet)
    lf = next((f for f in ['C:/Windows/Fonts/msyh.ttc', 'C:/Windows/Fonts/simsun.ttc', 'C:/Windows/Fonts/arial.ttf'] if os.path.exists(f)), None)
    lab = ImageFont.truetype(lf, 18) if lf else ImageFont.load_default()
    for i, (name, hx) in enumerate(items):
        x, y = (i % cols) * cw, (i // cols) * chh
        g = glyph(hx, '0B5E2D', 84)
        if g: sheet.paste(g, (x + (cw - 84) // 2, y + 14), g)
        d.text((x + cw / 2, y + 118), name, font=lab, fill='#222', anchor='mm')
        d.text((x + cw / 2, y + 142), hx + ' ' + cat.get(name, {}).get('zh', '').split('/')[0], font=lab, fill='#777', anchor='mm')
        d.rectangle((x, y, x + cw - 1, y + chh - 1), outline='#ddd')
    sheet.save(os.path.join(a.out, 'sheet.png')); print('sheet.png', sheet.size)

"""Read the page, masters and layouts of a PPTX/POTX. Does not export slide text."""
import argparse
import json
import sys
from collections import defaultdict
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from audit_pptx import A, P, R, links


def parts(z, path, kind):
    root = ET.fromstring(z.read(path))
    rel = links(z, path)
    key = P + kind + "Id"
    for child in root.findall(key + "Lst/" + key):
        yield rel[child.attrib[R + "id"]][1]


def points(node, *names):
    return [round(int(node.attrib[k]) / 12700, 2) for k in names]


def placeholders(root):
    items = []
    for shape in root.find(f"{P}cSld/{P}spTree"):
        # Only native, top-level placeholders have layout coordinates here.
        ph = shape.find(f"*/{P}nvPr/{P}ph")
        if ph is None:
            continue
        xf = shape.find(f"{P}spPr/{A}xfrm")
        if xf is None:
            xf = shape.find(P+"xfrm")
        item = {"role": ph.get("type", "obj"), "index": int(ph.get("idx", "0"))}
        if xf is not None:
            pos, size = xf.find(A+"off"), xf.find(A+"ext")
            if pos is not None and size is not None:
                item["xywh_pt"] = points(pos, "x", "y") + points(size, "cx", "cy")
        items.append(item)
    return items


def theme_defaults(z, master):
    path = next((p for kind, p in links(z, master).values() if kind == "theme"), None)
    if not path:
        return {}
    root = ET.fromstring(z.read(path)).find(A+"themeElements")
    info = {}
    for family in ("majorFont", "minorFont"):
        font = root.find(f"{A}fontScheme/{A}{family}")
        if font is None:
            continue
        values = {k: e.get("typeface") for k in ("latin", "ea")
                  for e in font.findall(A+k) if e.get("typeface")}
        for e in font.findall(A+"font"):
            if e.get("script") in ("Hans", "Hant"):
                values[e.get("script")] = e.get("typeface")
        info[family] = values
    palette = root.find(A+"clrScheme")
    if palette is not None:
        info["colors"] = {e.tag.split("}")[-1]: e[0].get("lastClr") or e[0].get("val")
                          for e in palette if len(e) and e[0].tag in (A+"srgbClr", A+"sysClr")}
    return info


def inspect(z, used_only=False):
    main = "ppt/presentation.xml"
    size = ET.fromstring(z.read(main)).find(P+"sldSz")
    used = defaultdict(list)
    missing = []
    for n, slide in enumerate(parts(z, main, "sld"), 1):
        target = next((p for typ, p in links(z, slide).values() if typ == "slideLayout"), None)
        if target:
            used[target].append(n)
        else:
            missing.append(n)
    masters = []
    for part in parts(z, main, "sldMaster"):
        root = ET.fromstring(z.read(part))
        layouts = []
        for layout in parts(z, part, "sldLayout"):
            if used_only and layout not in used:
                continue
            el = ET.fromstring(z.read(layout))
            layouts.append({"part": layout, "type": el.get("type", "cust"),
                            "pages": used.pop(layout, []), "placeholders": placeholders(el)})
        if layouts or not used_only:
            masters.append({"part": part, "theme": theme_defaults(z, part),
                            "placeholders": placeholders(root), "layouts": layouts})
    return {"page_size_pt": points(size, "cx", "cy") if size is not None else None,
            "masters": masters, "pages_without_layout": missing, "unlisted_layouts": dict(used)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file")
    parser.add_argument("--used-only", action="store_true",
                        help="Only show layouts used by slides (omit for empty templates).")
    args = parser.parse_args()
    with ZipFile(args.file) as archive:
        data = inspect(archive, args.used_only)
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    print(json.dumps(data, ensure_ascii=False, indent=2))

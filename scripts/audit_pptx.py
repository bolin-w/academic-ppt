"""Inspect editable slide text and speaker notes in presentation order. No Office or writes."""
import argparse
import json
import posixpath
import re
import sys
from collections import Counter, defaultdict
from urllib.parse import unquote
from xml.etree import ElementTree as ET
from zipfile import ZipFile

A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
P = "{http://schemas.openxmlformats.org/presentationml/2006/main}"
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
HAN = re.compile(r"[\u3400-\u9fff]")
MANUAL = re.compile(r"^\s*[➢➤►▶•●▪◆□]\s*")
MATH = {"cambria math", "latin modern math"}


def links(z, part):
    folder, name = posixpath.split(part)
    path = posixpath.join(folder, "_rels", name + ".rels")
    if path not in z.NameToInfo:
        return {}
    return {e.get("Id"): (e.get("Type").split("/")[-1],
                          posixpath.normpath(posixpath.join(folder, unquote(e.get("Target")))).lstrip("/"))
            for e in ET.fromstring(z.read(path)) if e.get("TargetMode") != "External"}


def text(node):
    return "".join(t.text or "" for t in node.iter(A+"t")).strip()


def speaker_text(z, part):
    target = next((t for typ, t in links(z, part).values() if typ == "notesSlide"), None)
    if not target:
        return ""
    root = ET.fromstring(z.read(target))
    return "\n".join(text(s) for s in root.iter(P+"sp")
                     if s.find(".//"+P+"ph[@type='body']") is not None).strip()


def bullet(para, body):
    props = para.find(A+"pPr")
    level = int(props.get("lvl", 0)) + 1 if props is not None else 1
    for pr in (props, body.find(f"{A}lstStyle/{A}lvl{level}pPr")):
        if pr is not None:
            for kind in ("buNone", "buChar", "buAutoNum", "buBlip"):
                if pr.find(A+kind) is not None:
                    return kind != "buNone"
    return None


def inspect_slide(root, personal):
    hints = Counter()
    unresolved = Counter()
    singles = defaultdict(list)
    heads = []
    lists = 0
    for sp in root.iter(P+"sp"):
        body = sp.find(P+"txBody")
        if body is None or not text(body):
            continue
        paras = [p for p in body.findall(A+"p") if text(p)]
        flags = [bullet(p, body) for p in paras]
        typed = [bool(MANUAL.match(text(p))) for p in paras]
        if any(typed):
            hints["正文中疑似手打项目符号"] += sum(typed)
        if flags.count(True) >= 2:
            lists += 1
        if any(flags) and any(p.find(A+"br") is not None for p in paras):
            hints["列表内有软换行，核对是否需要分段"] += 1
        off = sp.find(f"{P}spPr/{A}xfrm/{A}off")
        if len(paras) == 1 and (any(flags) or any(typed)) and off is not None:
            singles[round(int(off.get("x")) / 38100)].append(text(body)[:14])
        ph = sp.find(f"{P}nvSpPr/{P}nvPr/{P}ph")
        heading = (ph is not None and ph.get("type") == "title") or re.match(
            r"^\s*\d+(?:[.．]\d+){1,2}\s+[^\d]", text(body))
        if heading and len(paras) == 1:
            sizes = [int(e.get("sz")) / 100 for e in body.iter(A+"rPr") if e.get("sz")]
            if sizes and (ph is not None or max(sizes) >= 20):
                heads.append({"title": text(body)[:36], "pt": max(sizes)})
    if personal:
        # Direct formatting only. A missing font can be inherited from a theme.
        for run in root.iter(A+"r"):
            value = text(run)
            if not value:
                continue
            prop = run.find(A+"rPr")
            def face(tag):
                el = prop.find(A+tag) if prop is not None else None
                name = el.get("typeface", "").strip().lower() if el is not None else ""
                return "" if name.startswith("+") else name
            latin, ea = face("latin"), face("ea")
            if HAN.search(value):
                if not ea:
                    unresolved["中文"] += 1
                elif ea not in {"宋体", "simsun"}:
                    hints["中文字体 "+ea] += 1
                if prop is not None and prop.get("lang", "").startswith("en-"):
                    hints["中文字符使用英文语言标记"] += 1
            if re.search("[a-zA-Z]", value) and latin not in MATH:
                if not latin:
                    unresolved["西文"] += 1
                elif latin != "times new roman":
                    hints["西文字体 "+latin] += 1
            if re.search(r"\d", value) and latin not in MATH:
                if not latin:
                    unresolved["数字"] += 1
                else:
                    hints["数字与文字未分段或数字字体 "+latin] += 1
    return {"titles": heads, "native_lists": lists, "review": hints,
            "aligned_single_items": [s for s in singles.values() if len(s) >= 2],
            "inherited_runs": unresolved}


def audit(z, personal=False, speech=False):
    main = "ppt/presentation.xml"
    rel = links(z, main)
    rows = []
    for number, sid in enumerate(ET.fromstring(z.read(main)).find(P+"sldIdLst"), 1):
        part = rel[sid.get(R+"id")][1]
        root = ET.fromstring(z.read(part))
        row = {"page": number, "hidden": root.get("show", "1") in ("0", "false")}
        row.update(inspect_slide(root, personal))
        if speech and not row["hidden"]:
            note = speaker_text(z, part)
            row["note_chars"] = len(re.sub(r"\s", "", note))
            if not note:
                row["review"]["缺少讲稿"] += 1
            if re.search(r"https?://|[A-Za-z]:[\\/]|(?:^|\n)(?:出处|图源|来源)[：:]", note):
                row["review"]["备注含链接、路径或图源，核对口播内容"] += 1
        rows.append(row)
    sizes = Counter(t["pt"] for r in rows if not r["hidden"] for t in r["titles"])
    if sizes:
        common, count = sizes.most_common(1)[0]
        if count > sum(sizes.values()) / 2 and count >= 2:
            for r in rows:
                if any(t["pt"] != common for t in r["titles"]):
                    r["review"][f"候选页题字号与常见的 {common:g} pt 不同"] += 1
    return {"slide_count": len(rows), "title_sizes_pt": sizes, "slides": rows}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pptx")
    parser.add_argument("--personal", action="store_true", help="Check SimSun, Times New Roman and math fonts")
    parser.add_argument("--speech", action="store_true", help="Check visible slides for speaker notes")
    args = parser.parse_args()
    with ZipFile(args.pptx) as archive:
        data = audit(archive, args.personal, args.speech)
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    print(json.dumps(data, ensure_ascii=False, indent=2))

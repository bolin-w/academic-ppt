"""Read a PPTX and inventory pages, or check coverage of a separate review record."""
import argparse
import hashlib
import json
from pathlib import Path
import sys
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from audit_pptx import A, MATH, P, R, audit, links

FIELDS = ("question", "evidence", "layout", "visual", "editing", "result")


def inventory(path, selection=None, personal=False, speech=False):
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1048576), b""):
            digest.update(block)
    pages = []
    with ZipFile(path) as z:
        main = "ppt/presentation.xml"
        refs = links(z, main)
        ids = ET.fromstring(z.read(main)).find(P + "sldIdLst")
        rows = audit(z, personal, speech)["slides"]
        if selection and not set(selection) <= set(range(1, len(rows) + 1)):
            raise ValueError("页码超出范围")
        for sid, info in zip(ids, rows):
            if selection and info["page"] not in selection:
                continue
            part = refs[sid.get(R + "id")][1]
            slide = ET.fromstring(z.read(part))
            counts = {tag: len(slide.findall(".//{*}" + tag))
                      for tag in ("pic", "tbl", "chart", "oMath", "grpSp")}
            info["objects"] = counts
            tasks = []
            if personal and counts["chart"]:
                # Numeric label defaults live in the chart part, outside editable slide runs.
                chart_parts = links(z, part)
                for chart in slide.findall(".//{*}chart"):
                    kind, target = chart_parts.get(chart.get(R + "id"), (None, None))
                    if kind != "chart" or target not in z.namelist():
                        tasks.append("检查图表来源与字体继承")
                        continue
                    part_xml = ET.fromstring(z.read(target))
                    for tag, label in (("valAx", "数值轴"), ("dLbls", "数据标签")):
                        for block in part_xml.findall(".//{*}" + tag):
                            fonts = {node.get("typeface", "").strip().lower()
                                     for node in block.findall("./{*}txPr//" + A + "latin")}
                            for font in sorted(fonts - MATH):
                                if font and not font.startswith("+"):
                                    info["review"][f"核对图表{label}字体 {font} 及显示内容"] += 1
            if counts["pic"]:
                tasks.append("逐图检查来源、裁切、图内最小标签及与正文的对应，辨别位图内的表格或曲线")
            if counts["chart"] or counts["tbl"] or counts["oMath"]:
                tasks.append("对照数据与校样复算，核对单位、口径和可编辑性")
            if info["review"] or info["aligned_single_items"] or info["inherited_runs"]:
                tasks.append("结合实际渲染逐条核查结构提示")
            if info["native_lists"]:
                tasks.append("检查缩进、段落续写与符号对齐")
            info["checks"] = tasks
            pages.append({"page": info.pop("page"), "scan": info,
                          **dict.fromkeys(FIELDS, ""), "state": "pending"})
    return {"sha256": digest.hexdigest(), "pages": pages}


def verify(expected, record):
    if not isinstance(record, dict) or record.get("sha256") != expected["sha256"]:
        return ["文件版本不符，请重新扫描并核对改动页"]
    pages = record.get("pages")
    if not isinstance(pages, list) or any(not isinstance(p, dict) for p in pages):
        return ["逐页记录格式错误"]
    if [p.get("page") for p in pages] != [p["page"] for p in expected["pages"]]:
        return ["页码缺失、重复、顺序或复核范围不符"]
    issues = []
    for page in pages:
        missing = [k for k in FIELDS if not isinstance(page.get(k), str) or not page[k].strip()]
        if page.get("state") not in ("checked", "limited"):
            missing.append("state")
        if missing:
            issues.append("第 {} 页待复核 {}".format(page["page"], ", ".join(missing)))
    return issues


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pptx", type=Path)
    parser.add_argument("--pages", type=int, nargs="+", help="Presentation-order page numbers, including hidden pages")
    parser.add_argument("--personal", action="store_true")
    parser.add_argument("--speech", action="store_true")
    parser.add_argument("--check", type=Path, help="Check the supplied UTF-8 JSON coverage record")
    args = parser.parse_args()
    try:
        data = inventory(args.pptx, args.pages, args.personal, args.speech)
        if args.check:
            record = json.loads(args.check.read_text(encoding="utf-8-sig"))
            issues = verify(data, record)
            limited = [p["page"] for p in record["pages"] if p.get("state") == "limited"] if not issues else []
            print(json.dumps({"coverage_only": True, "count": len(data["pages"]),
                              "issues": issues, "limited": limited}, ensure_ascii=False))
            return int(bool(issues))
        print(json.dumps(data, ensure_ascii=False, indent=2))
        return 0
    except (OSError, ValueError) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())

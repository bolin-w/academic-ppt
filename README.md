# academic-ppt

为科研汇报、答辩、教学和项目复盘提供排版规则与可编辑 PPTX 组件。见 [Skill 入口](SKILL.md)、[选材与排版决策](rules/thinking.md)、[布局图谱](rules/layout-atlas.md) 和 [章节合并检查](rules/design-rules.md#合并和替换章节)。

## 样例《创生之柱中的恒星形成与气体流失》

[下载可编辑演示稿](examples/pillars-of-creation/pillars.pptx) · [预览九页 PDF](examples/pillars-of-creation/pillars.pdf) · [查看逐页复核方法](rules/page-review.md)

样例采用独立的通用版式。第 4 页把两个柱顶按行排列，按列对照三个波段视图。第 6、7 页用原生图表呈现[论文表 3 与表 5](https://doi.org/10.1093/mnras/stv680)的数据，图表内附工作簿。第 8 页分两步推导气体流失的时间尺度。每页的演讲稿在 PowerPoint 备注中。候选体分级见 [Wen 等的研究](https://doi.org/10.1038/s41550-025-02683-8)。

图像来自 [ESO](https://www.eso.org/public/outreach/copyright/)、[ESA/Hubble](https://esahubble.org/copyright/) 与 [ESA/Webb](https://esawebb.org/copyright/)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。样例对原图做了版面裁切、缩放与标注。第 9 页给出逐图署名、原始链接和数据出处。仓库的 MIT 软件许可不覆盖第三方图像。再使用图片时请保留对应署名及许可信息。

## 如何使用

在对话里指定 `$academic-ppt` 并附上手头的材料。可分开指定[内容](rules/research.md)、[模板与底稿](rules/template.md)和[风格](rules/style.md)。更多情形见[使用说明与可复制示例](rules/usage.md)。

> 用 $academic-ppt 做一份 12 分钟的组会汇报。内容取自论文和最新数据表，套用院系模板。参考示例第 6 页的多图排列，保留本项目配色。交付可编辑 PPTX，逐页讲稿写入备注。

只有论文、题目或一份待改稿也可以开始。缺省采用无机构标识的学术版式。完整流程见[通用设计与编辑](rules/design-rules.md)。

## 安装和测试

把仓库克隆到所用工具的技能目录，例如在 Codex 下执行

```bash
git clone https://github.com/bolin-w/academic-ppt.git ~/.codex/skills/academic-ppt
cd ~/.codex/skills/academic-ppt
npm ci
npm test
```

Claude Code 可使用 `~/.claude/skills/academic-ppt`。生成器需要 Node.js 18+。提取 PDF、DOCX、PPTX 和处理图片时，按需在 Python 环境中安装 PyMuPDF、pypdf、Pillow、python-docx、python-pptx。

渲染自查：

- Windows + PowerPoint：`powershell -NoProfile -ExecutionPolicy Bypass -File scripts/render.ps1 -InputFile deck.pptx`
- 其他环境：安装 LibreOffice，`pip install pymupdf pillow`，再运行 `python scripts/render.py deck.pptx`。两者都输出 `render-<名>/NN.png` 和总览图 `sheet.png`。LibreOffice 的字距与换行和 PowerPoint 略有差异，终检以 PowerPoint 为准。

## 模板解析与交付检查

以下只读工具使用 Python 3.9 及以上版本的标准库，在仓库根目录执行。根据任务选用参数，结果输出为 JSON。

```bash
python -B scripts/inspect_template.py "模板.potx"
python -B scripts/inspect_template.py "已有汇报.pptx" --used-only
python -B scripts/audit_pptx.py "汇报.pptx" --speech
python -B scripts/review_pages.py examples/pillars-of-creation/pillars.pptx --personal --speech
```

应用个人字体偏好时可加 `--personal`。检查提示需结合实际渲染复核，详见[合稿、演讲备注与检查](rules/delivery.md)。

## 许可证

代码与文档以 [MIT](LICENSE) 发布。

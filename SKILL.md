---
name: academic-ppt
description: 制作、合并、改版或审阅可编辑 PowerPoint，适用于科研汇报、组会、学位答辩、技术方案、课程和项目复盘。依据受众、内容和证据选择版式，按需套用指定模板，支持独立指定内容、模板和风格，提取材料、制作可编辑图表和原生列表、编写逐页讲稿与检查整稿。
---

# 汇报 PPT 设计与制作

用当前任务确定受众、时长、目标和可用材料。区分新建、合并、局部修改和只读审阅。明确要求优先，其次是指定模板或当前整稿、适用的个人偏好、通用默认值。用户认可已有排版、只要求调整内容时，保留版面结构和对象位置，优先修改论证、公式及关联的图注与讲稿。使用样例时只借用指定特征。新项目不继承样例的身份、研究数据、章节或参考文献。

用户问如何使用时，读[使用说明与示例](rules/usage.md)。先区分提供事实的内容、需保留编辑的底稿、规定版面的正式模板和只借鉴部分特征的风格参考。按实际材料选择工作步骤，局部修改只核查涉及的页面及联动项。

私有模板、校徽、参考截图、个人稿件和其中的提取素材只供本地使用。使用时从本地读取，项目文件留在项目目录。不要把这些材料或含有它们的导出文件提交或上传到 GitHub。更新技能代码时保留本机偏好和本地素材。

## 按任务选用规则

- 先读[通用设计与编辑](rules/design-rules.md)。合并或替换章节时先看[整稿核对](rules/design-rules.md#合并和替换章节)，保留目标母版、导航、页码和无关章节的可编辑对象。提取脚本只用于读材料，不能无损合并 PPTX。
- 适配模板或修改底稿时看[模板与底稿](rules/template.md)，可用 [inspect_template.py](scripts/inspect_template.py) 只读检查画幅、母版、版式与占位符。只有截图时依据可见特征重建，注明原生资源的限制。
- 新建或改风格时看[视觉风格](rules/style.md)。多图或密集内容读[版式与插图图谱](rules/layout-atlas.md)，尤其是[总览与分栏](rules/layout-atlas.md#总览与分栏)。先找共同尺度，再按列对照相同问题。图例、组名和说明保持顺序与颜色对应。
- 科研内容读[研究证据](rules/research.md)。需要提炼论文或规划章节时参照[取材方法](rules/content-guide.md)和[选材与排版决策](rules/thinking.md)。检查数字的实测、推导、文献或目标属性。
- 本机制作科研汇报时默认应用[个人排版偏好](rules/personal-style.md)，以本次要求和指定模板为先。其他用途按用户指定的范围沿用。学校标识和配色单独选择。
- 合稿、更新数据与成果或按时长编写演讲稿时看[交付与讲稿检查](rules/delivery.md)。讲稿按可见页顺序分配时间，保留图源时避免混入口播。
- 只有点名历史模板、历史样例或要求复刻时读[案例索引](rules/cases.md)。组件用法见[最小示例](#最小示例)。

参考通用版式时可看[九页天文观测样例](examples/pillars-of-creation/pillars.pdf)和[可编辑文件](examples/pillars-of-creation/pillars.pptx)。多图对照看第 4 页，原生数据图表看第 6、7 页，公式推导看第 8 页。

## 制作流程

1. 将本文件所在目录记为技能根目录，项目材料与输出放在项目目录。新建时可使用 Node.js 18+ 和本库的 pptxgenjs。首次安装或锁文件变更时在技能根目录执行 `npm ci`。已有 PPTX 优先保留其母版、画幅和原生对象，沿用适合当前环境的编辑工具。只读任务不改稿。
2. 如需提取资料，在技能根目录运行 `python scripts/extract.py <输入文件> --out <项目目录>/source`。核对 `outline.md`、`text.txt` 和 `images/sheet.png`，可用 `python scripts/extract.py --find "关键词一,关键词二" --out <项目目录>/source` 定位原文。记录来源、单位、条件和计算方法。不要把提取的文件路径写进放映正文。
3. 新建、改版或审阅时按[逐页设计与复核](rules/page-review.md)执行，局部改动限于相关页。排版前逐页明确听众的问题、主要证据、辅助对象与关系。页题已清楚时省略提纲句。必要时在页题下给出一句判断，或把并列事项做成一组原生列表。不要在底部复述结论。制作整章或整套时先在内部梳理大纲，把每页的问题、证据与图文关系对应起来。用户要求先审大纲或只看样页时按约定暂停。
4. 先确定目标模板可用的版心和具体视觉要求。使用内置生成器时按 `split`、`stack`、`inset` 分配版心。先排最密集的一页并核对实际投影尺寸，再扩展到全稿。使用当前项目的真实素材。缺图清单只用于制作阶段，补齐或重排后再交付。
5. 使用生成器时用 `node build.mjs` 生成并检查 `.qa.txt` 和 `.images.md`。在 Windows 可用 `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/render.ps1 -InputFile <演示文件>` 渲染（需安装 PowerPoint）。其他环境运行 `python scripts/render.py <演示文件>`（LibreOffice + PyMuPDF）。检查缩略图的层级和全屏下的图注、坐标、字号与重叠。区分结构校验与实际放映验证。
6. 按[检查说明](rules/delivery.md#只读检查)运行 [audit_pptx.py](scripts/audit_pptx.py) 可定位字号、列表与讲稿问题。重开副本抽查列表续写、编辑与换行。合并时测试目录跳转和分节，复核引文指向及备注。交付前用 [review_pages.py](scripts/review_pages.py) 核对逐页记录与最终文件的版本、覆盖范围，修正后复看。结构校验不能代替目检。仅保留交付与后续编辑所需的材料。

## 生成器约定

- 默认 `neutral` 无机构标识。明确要求中大风格时用 `theme: 'sysu'`（校徽、照片只在本地 `assets/sysu/` 存在时生效，缺失时退回主色色块）。其他品牌从中性主题覆盖 `override.assets`、`override.c` 和 `override.font`，缺少的标识留空。模板给出的比例、标题样式和字体优先。
- 当前生成器使用 1280 × 720 设计坐标，左右边距 56。内置组件常用页题 26–28 pt、正文 15–17 pt、图注 14 pt。结合投影距离和屏幕按[视觉风格](rules/style.md)调整。按字形可见边缘对齐标题与图标。先靠对齐和间距分组，确需边界时用虚线组框并嵌入短标题。单图内部优先用细实线和颜色。箭头只表达方向关系。
- 同一组列表共用一个文本框，每项一个原生段落。多条 `takeaway`、`points`、章节要点和 `p.bullets` 默认右向箭头，可用 `marker: 'square'` 或 `'check'`。独立栏各自成组，禁止逐条拆框、手打符号或另画箭头。通过 `await deck.save(...)` 写出，直接调用底层 `pptx.writeFile` 会跳过项目符号处理。
- 版面硬约束（用户已多次确认）：提纲句可选，需要时放在页题正下方；单条居中、加粗、用 `c.dark`，像半个小标题；多条用原生箭头列表「**关键词**：说明」，不加底色、边框或竖条。页面底部不放图源/出处小字和总结条，页脚只留页码，右下角不放章节名。
- `source` 会追加到备注。需要纯演讲稿时只用 `notes` 写入口播文字，图源和数据出处放在图注、文献表或独立记录。需要正文引文时在对应观点旁短引。图表优先保留可编辑数据。库的公式组件使用可编辑上下标文本，需要结构化公式时在 Office 中插入原生公式。按偏好设置 `override.font.number` 和 `override.font.math`，另行完成 LaTeX 校样。

## 最小示例

以下脚本放在技能根目录时可直接运行。放入项目时把导入路径改成相对于脚本的实际路径。

```js
import { Deck, split } from './lib/index.mjs';
const deck = new Deck({ title: '课程设计评审' });
const page = deck.slide('实验课如何安排分组练习');
const [left, right] = split(page.area, [1, 1], 32);
page.bullets(page.group(left, { title: '课前' }), ['阅读操作说明', '小组分配角色']);
page.bullets(page.group(right, { title: '课堂' }), ['轮换操作并记录结果', '比较各组观察']);
await deck.save('lesson.pptx');
```

网格：`split(b, [0.36, 0.64], 24)` 横切（数组为比例，`px(92)` 为定宽）、`stack(b, [px(28), 1], 10)` 竖切、`inset(b, 12)` 内缩。所有组件吃 `{x,y,w,h}`（px）。

| 组件 | 用途 |
|---|---|
| `p.group(b, {title, color, dash:'dash'/'dashDot'/'sysDot'/'solid', titleSize, align})` → 框内区 | 虚线分组框，标题嵌上沿 |
| `p.heading(b, '现象', {size, marker:'square'/'bar'})` | □ 小节标题 |
| `p.tonebox(b, '**研究目的** 说明', {tone:0 主色/1 配对色, size})` | 配对说明块 |
| `p.bullets(b, [['思路','说明'], ...], {size, gap, em, dot})` | 原生段落列表 |
| `p.icon(b, 'mic', 颜色?)` | 图标（名字见 `assets/icons/catalog.json`，也可直接写码位 `'E720'`） |
| `p.figure(b, 'img/x.png', {fit, prompt, caption})` | 有图放图，没图放占位并登记提示词 |
| `p.pics(b, [{file, caption, prompt}], {cols, gap, capH})` | 图组网格，缺图自动占位，图注同基线 |
| `p.image(b, file, {fit:'contain'/'cover', valign})` → 实际图框 | 单图（返回框可用于 `p.mark` 定位） |
| `p.grid(b, [{file, caption}], {cols})` | 多图网格（图必须存在） |
| `p.mark(b, {color, lw})` | 图内局部框 |
| `p.formula(b, [[['H','i'],['s','ib'],'(',['U','i'],') = …'], [...]], {size})` | 可编辑公式文本，`'i'` 斜体 `'b'` 下标 `'p'` 上标 |
| `p.node(b, '语义\n编码', {kind:'key', size})` | 流程节点（key = 本文方法高亮） |
| `p.arrow(x1,y1,x2,y2,{color,w})` / `p.line` / `p.elbow(pts)` / `p.hr` / `p.vr` | 连线 |
| `p.text(b, '含 **强调**', {size, bold, color, align, valign, wrap:false, ls})` | 文字（wrap:false 时超宽会进 qa） |
| `p.rect(b, {fill, line, lw, dash, r})` / `p.circle` | 图元，自绘柱图、码块用 |
| `p.table / p.chart / p.flow / p.checks / p.stat / p.card / p.label / p.badge` | 三线表、原生图表、其他 |

文字里 `**词**` = 加粗；`16 kHz` 用不换行空格防止数字与单位被拆行。

## 图标及主题

从 `assets/icons/catalog.json` 选图标（本地生成后可看 `sheet.png`）。图标 PNG 由 Windows 自带的 Segoe Fluent Icons 渲染，字体授权不允许再分发，因此不随仓库发布：首次在 Windows 运行 `python scripts/icons.py` 生成默认 5 色，缺图标时 `p.icon` 警告并跳过。自定义颜色可在 Windows 运行 `python scripts/icons.py --colors 1F4E79`，或把相应的 `<HEX>-<色值>.png` 放在项目 `img/icons/`。只在能帮助识别功能时使用图标。换学校使用 `new Deck({ theme: 'neutral', override: { assets: { logo: 'brand/logo.png' } } })`。项目素材路径相对于 `base`，内置素材相对于技能根目录。

## 已知问题

- 中文字串须带 `lang="zh-CN"`，否则 PowerPoint 不做避头尾，「，」「。」会出现在行首。生成器已自动标注，自写 `addText` 时也要加。
- 文件被 PowerPoint 打开时保存会报 `EBUSY`：请用户关闭文件后重跑，不要另存 `-v2` 等副本，项目里只保留一份完整稿。
- `render.ps1` 必须带 `-ExecutionPolicy Bypass`，否则 Windows 默认策略拒绝运行脚本。
- LibreOffice 渲染的字距和换行与 PowerPoint 略有差异，终检以 PowerPoint 为准。
- 不随仓库发布的素材（图标 PNG、`assets/sysu/`、`assets/refs/`）缺失时，图标警告并跳过，主题素材自动退回色块。

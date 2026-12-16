# 更新记录

## 0.2.0 — 2026-12-14

- 版权与隐私：图标 PNG、`assets/sysu/`、`assets/refs/` 与私有课件改为只留本地；新增 MIT 许可证。
- 主题素材缺失时自动退回色块；图标缺失时警告并跳过，待补图占位框不再报警。
- 中文字串标注 `lang="zh-CN"`，修正「，」「。」出现在行首。
- 新增 `scripts/render.py`（LibreOffice + PyMuPDF）；`render.ps1` 输出改为 UTF-8，中文路径不再乱码。
- SKILL.md：写明提纲句与页脚的硬约束、新增「已知问题」；新建整章时先确认大纲；渲染命令补 `-ExecutionPolicy Bypass`。
- thinking.md：颜色改为按主题字段描述；写明字号底线（正文 15 pt、小框 14 pt）；参考截图改为可选。
- 新增版面约束测试 `tests/page.test.mjs`。

## 0.1.0

- 首个版本：第一章示例、思路文档、图标库、提取与渲染脚本。

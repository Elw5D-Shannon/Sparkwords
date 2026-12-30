# Sparkwords

Obsidian 单词插件（插件 id `sparkwords`）：欧路快速查词、标签词本、词卡画布与关系图。仓库由 LexiGraph 0.10.0 迁入并更名 Sparkwords，正在按 TypeScript + esbuild 重建工程底座。

## 功能

- 欧路快速查词（`eudic://` URL scheme），查词历史本地记录
- 标签词本、星标、词卡释义与注释
- 词卡画布：布局、连线、手动关联、撤销重做、词族折叠
- 词卡地图物理交互：使用 `matter-js`（MIT）做拖拽惯性与碰撞，仅在词卡地图视图内运行
- 中英离线词典与 Markdown 词卡导出（P2 规划）

## 开发

```bash
npm install
npm run dev      # 三个 bundle 的 watch
npm run check    # tsc --noEmit + esbuild + node --test
npm run build    # 生产构建：main.js / out/preview.js / out/core.cjs
npm test         # 只构建 out/core.cjs 并跑测试
```

- 源码在 `src/`：`core.ts`（纯逻辑）、`preview.ts`（离线预览入口）、`desktop.ts`（Electron 封装）、`main.ts`（Plugin 入口）。
- 构建产物：根 `main.js`（插件入口）、`out/preview.js`（`预览.html` 引用）、`out/core.cjs`（`test.js` 引用）。
- `out/` 不入库；首次运行测试或打开预览前先 `npm run build` 或 `npm test`。
- 类型迁移尚未收紧（`tsconfig.json` 暂用非严格模式），后续按 P0 计划逐步收紧。

## 数据

- 词卡与查词历史在 vault 的 `项目/词汇库/`：`词卡.json`、`查词-YYYY-MM.jsonl`。
- 插件设置（P1 起）存插件 `data.json`。
- 当前尚未部署到任何 Obsidian 插件目录。

## 第三方数据

中英离线词典计划使用 ECDICT（MIT）与 CC-CEDICT（CC BY-SA 4.0）；Tatoeba（CC BY 2.0 FR）仅作可选例句。数据包与归属文件将在实现时单独附上，不混入 `main.js`。

## 许可证

MIT

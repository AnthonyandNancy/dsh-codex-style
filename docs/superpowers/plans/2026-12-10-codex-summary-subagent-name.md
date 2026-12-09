# 子智能体摘要命名修正 Implementation Plan

> **For agentic workers:** Use `executing-plans` with red → green verification.

**Goal:** 摘要概览和详情都使用子智能体的创建元数据，而不是子会话消息生成的标题。

**Architecture:** `selectSummarySubagents` 选用父会话已加载的 `subagentCatalog`。`label` 来自创建时的 `description`，`name` 是宿主分配或创建时指定的名称；依次选择非空名称、描述、真实 ID。概览行与详情行已共用 `row.title`，无需修改渲染。

**Tech Stack:** JavaScript、`node:test`、真实客户端 bundle、DSH ASAR + Playwright/Chrome。

## Global Constraints

- 不再读取 `byId[id].displayTitle` 作为命名来源。继续从已加载的子会话摘要读取现有状态，不新增加载或请求。
- 不改排序、完成计数、头像、导航、焦点或宿主接口。除本计划外，仅修改 `src/session-summary.js`、`scripts/test-client.mjs` 和构建产物 `lib/client.js`。
- 从本地 `main` 创建隔离工作树。合并时不提交、不覆盖原有 `0.5.7` 发布差异和无关草稿；不推送、不发布。

## Task 1: 修正摘要名

- [x] 在 `scripts/test-client.mjs` 的选择器用例中用 `label: 'Label'`、`name: 'reviewer'`、`displayTitle: 'Local title'` 断言 `'reviewer'`；再测空白或缺失名称回退到描述，以及无元数据回退到真实 ID，均忽略冲突的 `displayTitle`。
- [x] 扩展 `summaryBrowser` 的 `setSummaryAgents` 夹具以透传 `name` 与 `displayTitle`；在现有运行 → 完成详情的浏览器用例核对同一行的可见名称和 `title` 都等于创建名称，而非创建描述或会话标题。
- [x] 对旧 bundle 运行 `node --test --test-name-pattern='summary does not substitute empty|summary subagents keeps navigation' scripts/test-client.mjs`，确认因误用会话标题失败。
- [x] 在 `src/session-summary.js::selectSummarySubagents` 使用 `title: [entry.name, entry.label, id].find(summaryText),`；`npm run build` 后重跑红测、摘要/页头定向和全量 `npm test`，确认无跳过，检查 JS 语法和 `git diff --check`。
## 验证记录

- 主分支基线：全量 498/498。旧 bundle 下新增断言 2/2 预期失败，均因为取用了会话标题。
- 修正并重建后：摘要与页头定向 30/30、全量 498/498；两轮均无失败、无跳过。JS 语法与 `git diff --check` 通过。
- 已核对源码与 bundle 仅同步修改一行命名规则；测试覆盖名称覆盖描述、描述回退、ID 回退及概览与详情的一致性。

## 合并门槛

核对提交的源码、测试与 bundle 与已验证文件完全一致，确认本地 `main` 是该提交的祖先后快进合并，逐项核对原有未提交文件与合并后的提交。

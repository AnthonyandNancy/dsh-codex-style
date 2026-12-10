# Implementation Plan

> **For agentic workers:** 按本计划逐步执行；开始 Coding 前必须获得用户批准。每个实现 Step 先补充失败用例，再做最小实现；Step 完成后输出 Changed、Summary、Verification 并继续。按用户最新要求，在实现、验证和修复全部完成后一次性更新本文的 Changed Files Tracking 与 Execution Log。

**Goal:** 让会话摘要中的「变更」与「输出内容」使用彼此独立且可验证的数据契约：Outputs 只表示明确交付的 `presented` 文件，Changes 在 Forge 能力实际可用时使用 Forge 的仓库/工作树差异，并打开 Forge 原生审阅。

**Architecture:** 保留现有 `SessionSummarySeat → SessionSummaryContent` 生命周期和作用域失效机制；仅替换摘要的数据适配层和文件打开动作。Forge contribution、`remote.forgePanel.localDiff` 与 `forge-changes` tab 都作为可选能力处理，不能通过 `produced`、跨轮累加或磁盘扫描推导差异。

**Tech Stack:** Node.js ≥20、现有 JavaScript/React-like `h()` UI、Cordis、DSH client injection、Forge remote service、`node:test`、现有 ASAR/浏览器夹具。

## Global Constraints

- 本阶段只修改本计划列出的文件；不修改 DSH host、Forge 上游包、共享组件、历史计划或锁文件。
- 不通过普通浏览器 `require('@deepseek-ai/dsh-experimental-client-ui-forge/remote')` 获取 Forge contribution；只有已由 DSH client bundle 编入并挂载的 `remote.forgePanel` 才可消费。
- 不重复挂载 Forge remote contribution；DSH registry 对同 package 的重复 `$mount()` 会拒绝。
- Changes 只使用已验证的 Forge branch scope：`{ kind: 'branch', base: null, commits: null }`。本计划不扩展 Forge tab 的 scope 导航参数。
- 不把 `deliverables.produced` 提升为 Outputs；不把 `workspace-changes` 各轮 `added/deleted` 相加为仓库净差异。
- Forge capability 缺失时不得把旧 `api/changes.summary` 结果宣称为原版仓库 Changes；若无法安全接入 Forge，必须暂停并执行 Plan Adjustment。
- 保留现有 session switch、connection/reset、unmount、abort、焦点恢复、ARIA、子智能体和 Sources 行为。
- 不提交、合并、推送或发布；不覆盖共享工作树中的其他修改。

---

## 1. Goal

### 本次修改目标

1. 移除摘要中由 `deliverables.produced` 生成的「编辑记录」列表，使「输出内容」只展示 `deliverables.presented`。
2. 在 Forge contribution 已实际挂载且 `remote.forgePanel.localDiff` 可用时，把摘要 Changes 改为 Forge branch diff：
   - 使用当前可见主会话的 `sessionId`；
   - 保留 Forge 返回的文件路径、状态、增删行数、二进制/过大标志和截断信息；
   - 点击文件进入 `dsh-resource://forge-changes/.../local` 原生审阅。
3. 保持摘要现有作用域、生命周期和 UI 行为，不新增 Git 计算器或新的 host 服务。
4. 用测试覆盖两个区块同时存在、同一路径同时出现、Forge capability 缺失和异步失效等情况。

### 不包含的内容

- 不修改 DSH `workspace-changes`、`deliverables`、`present.open` 或 Forge host/controller。
- 不实现 Git 命令、文件系统扫描、跨轮 baseline、分支/未提交/暂存区切换或自定义 commit/base 选择。
- 不扩展 Forge `ChangesTab` 的地址协议；当前地址只支持其默认 branch scope。
- 不把所有工具写入、`produced` 记录或助手正文当作交付文件。
- 不复制第三方设计站点的静态 fixture、CSS、图标或私有资源。
- 不重构 `src/body.js`、Sources、Subagents、输出草稿或其他摘要区块。

### 成功标准

- 只有 `produced`、没有 `presented` 时，摘要不显示「输出内容」区。
- `presented` 文件仍保留原始 `seq/index`，并继续通过 `api/present.open` 打开。
- Forge branch diff 成功时，Changes 显示真实 Forge 文件和总增删统计；不累加多轮差异。
- Changes 与 Outputs 同时存在时各自使用独立数据和打开动作；同一路径重复出现不被视为同一事实。
- Forge 未挂载、远程方法缺失、tab 未注册或请求失效时，不显示伪造的仓库差异，也不污染新会话。
- `npm run build`、定向摘要测试和全量 `npm test` 通过；项目没有配置的 lint/typecheck 必须明确记录为未配置而不是伪称已通过。

---

## 2. Current Understanding

### 当前实现方式

- `src/body.js::watchCodexPresentation` 启用可选会话摘要。
- `src/session-summary.js::mountCodexSessionSummary` 注册 locale、style 和 `conversation.session.header.utilities` 槽位。
- `SessionSummarySeat` 通过 `watchSessionSummaryScope` 借用当前可见主会话；session 切换、`connection/reset`、binding 替换和卸载会使旧 scope 失效并 abort。
- `SessionSummaryContent` 读取 Chat、session、projection 和实时子智能体状态，组合 Changes、Outputs、Subagents、Sources。

### 当前数据流

```text
Chat timeline
  ├─ deliverables.presented
  │    └─ collectSummaryOutputs
  │         └─ outputs rows
  │              └─ api/present.open(seq,index)
  ├─ deliverables.produced
  │    └─ collectSummaryEditedOutputs
  │         └─ SummaryEditedOutputs（当前错误地位于 Outputs 区）
  └─ deliverables.changes.seq
       └─ selectSummaryChange
            └─ GET api/changes.summary(sessionId, seq)
                 └─ SummaryChangesSection
                      └─ changes-review resource
```

### 已确认的 Forge 契约

- `remote.forgePanel.localDiff(sessionId, scope, signal)` 返回 `Promise<RemoteResult<ForgeLocalDiff>>`。成功包络为 `{ ok: true, value: { base, files, omitted } }`；失败包络为 `{ ok: false, error }`，不得将失败或畸形包络解释为空 diff。
- 文件字段包括 `path`、`previousPath`、`status`（`added | deleted | modified | renamed`）、`binary`、`oversized`、`untracked`、`additions`、`deletions`、`hunks`、`layer`、`digest`。
- Forge Changes 地址形状为：

  ```text
  dsh-resource://forge-changes/<encode(sessionId)>/local
  ```

  导航参数只有可选 `path`。
- Forge ChangesTab 默认 scope 是 `{ kind: 'branch', base: null, commits: null }`。摘要只使用该 scope，以确保摘要取数和原生 tab 打开后的展示一致。
- Forge `./remote` 是构建期生成的 `TYPERT_REMOTE`，不是当前插件浏览器 bundle 可以无条件 `require()` 的 Node subpath。重复 `$mount()` 同 package 会被拒绝。
- 当前 `package.json` 的 `dsh.client.inject` 未包含 Forge，`scripts/build.mjs` 也没有拼入 Forge bundle；因此 Forge 接入必须先通过真实宿主 capability gate，不能假设仅添加字符串配置就完成。

### 已确认的影响范围

- 必然涉及：`src/session-summary.js`、`scripts/test-client.mjs`、中英文摘要文案、`README.md` 中关于编辑记录的说明。
- 可能涉及：`src/session-summary.css`（仅当 Forge 文件状态/截断提示无法由现有样式承载）。
- 生成产物：`lib/client.js` 只能通过 `npm run build` 更新。
- 条件性涉及：`package.json` 的 Forge client inject；如果真实宿主不能提供已挂载的 `remote.forgePanel`，需要先停下并提出 Plan Adjustment，不直接改 `scripts/build.mjs` 或引入未经确认的 Forge bundle 构建链。

---

## 3. Implementation Steps

### Step 1 — 建立基线并验证 Forge capability gate

#### Target

- 只读检查：`package.json`、`scripts/build.mjs`、`scripts/test-client.mjs`、已安装 DSH/Forge ASAR。
- 测试夹具入口：`scripts/test-client.mjs` 中现有 `loadClientExports`、`summaryBrowser` 和摘要相关测试。

#### Current Behavior

- 当前插件未在 `dsh.client.inject` 中声明 Forge。
- 当前 client bundle 不包含 Forge `TYPERT_REMOTE`，不能直接假定 `remote.forgePanel` 存在。
- 当前摘要测试主要验证 `api/changes.summary` 和 `changes-review`。

#### Change

1. 执行基线检查：

   ```bash
   git status --short --branch
   git log -1 --oneline
   node --test --test-name-pattern='^summary ' scripts/test-client.mjs
   ```

2. 本次执行按用户批准的交接，由用户在实现后于真实 DSH client 运行环境中确认：

   - Forge contribution 是否已经由宿主挂载；
   - `remote.forgePanel` 是否可注入；
   - `remote.forgePanel.localDiff` 是否为函数；
   - `sidebarRightTabs.get('forge-changes')` 是否存在并接受 Forge 地址。

3. 本次允许先基于已确认的静态契约和本机测试继续 Step 2–6，在当前 main 原地执行；实机 capability 仍标记为未验证，不把夹具通过当作实机门禁通过。该交接不授权新增 package/build/host 范围；若实现必须扩大白名单，仍先暂停并请求确认。

#### Reason

Forge 的 client `./remote` 不是普通 Node exports 可直接提供给浏览器插件的模块；先做 capability gate 可以避免写出运行时必然缺失的依赖，也避免重复挂载 Forge contribution。

#### Risk

当前工作树或实际宿主可能没有 Forge contribution；如果直接继续，会得到无法打开的资源地址或缺少远程方法的摘要。该风险必须在修改源码前暴露。

#### Verification

- 基线定向测试结果被记录。
- 已记录用户批准的实机验证交接和当前 main 执行授权；实机结果仍为“未验证”，最终报告必须明确注明。
- 仅基于上述交接继续本机实现和测试，不据此声称 Forge 在真实宿主中可用；发现额外修改范围仍停止并执行调整协议。

---

### Step 2 — 为 Outputs 与 `produced` 分离补充失败测试

#### Target

- `scripts/test-client.mjs` 的摘要事实与渲染测试。
- `src/session-summary.js` 中 `collectSummaryOutputs`、`collectSummaryChatFacts`、`SessionSummaryContent` 对应行为。

#### Current Behavior

- `collectSummaryOutputs` 正确只读取 `presented`。
- `collectSummaryChatFacts` 同时返回 `outputs` 和 `editedOutputs`。
- `SessionSummaryContent` 使用：

  ```js
  const hasOutputs = outputs.length > 0 || editedOutputs.length > 0;
  ```

  因此 `produced` 记录会在 Outputs 区出现。

#### Change

先增加以下失败测试，使用现有 `loadClientExports`/摘要夹具，不访问磁盘：

```js
test('summary outputs ignore produced-only edits', async () => {
  const facts = await summaryFacts({
    turns: [{ produced: [{ path: 'C:/repo/edited.txt' }] }]
  });
  assert.deepEqual(facts.outputs, []);
  assert.equal(facts.editedOutputs, undefined);
});

test('summary outputs preserve presented coordinates when produced overlaps', async () => {
  const facts = await summaryFacts({
    turns: [{
      produced: [{ path: 'C:/repo/report.md' }],
      presented: [{ path: 'C:/repo/report.md', seq: 7, index: 2 }]
    }]
  });
  assert.deepEqual(facts.outputs, [{ path: 'C:/repo/report.md', seq: 7, index: 2 }]);
  assert.equal(facts.editedOutputs, undefined);
});
```

测试实现应复用当前脚本已有的 Chat fixture/helper；如果当前 bundle 没有直接暴露 `summaryFacts`，应沿用现有测试导出方式验证 `collectSummaryChatFacts`，不得为了测试新增公共运行时 API。

#### Reason

先锁定数据契约，避免在删除编辑记录渲染后仍有隐藏路径把 `produced` 视为交付。

#### Risk

测试夹具可能同时覆盖正文文件链接；测试只能断言摘要 Outputs，不得改变正文的 `produced` 消费。

#### Verification

```bash
node --test --test-name-pattern='summary outputs' scripts/test-client.mjs
```

预期：新测试在实现前失败，失败原因应指向 `editedOutputs` 仍被返回或被渲染。

---

### Step 3 — 移除摘要中的编辑记录输出

#### Target

- `src/session-summary.js`
  - `summaryEditedPathKey`
  - `collectSummaryEditedOutputs`
  - `summaryEditedOutputAddress`
  - `canPreviewSummaryEditedOutput`
  - `openSummaryEditedOutput`
  - `SummaryEditedOutputs`
  - `collectSummaryChatFacts`
  - `SessionSummaryContent`
- `locale/session-summary/en.json`
- `locale/session-summary/zh.json`
- `README.md`

#### Current Behavior

- `produced` 被收集为 `editedOutputs`。
- 摘要向 `changesCapabilities.tabs` 订阅文件预览 registry。
- Outputs 区同时渲染 `outputRows` 和 `SummaryEditedOutputs`。
- README 和 locale 仍描述“已加载会话里的编辑记录”。

#### Change

1. 删除摘要专用的 `produced` 收集、路径规范化、普通文件预览地址和编辑记录组件。
2. 让 `collectSummaryChatFacts` 只返回既有的 `outputs`、`attachments`、`webSources`、`hasWebSearch`、`webTruncated`。
3. 删除 `editedOutputs`、`editedRegistry` 及其 registry 订阅。
4. 将 `hasOutputs` 改为：

   ```js
   const hasOutputs = outputs.length > 0;
   ```

5. Outputs 区只渲染 `outputRows`，保留 `openSummaryOutput` 的 `seq/index` 校验和 `api/present.open` 动作。
6. 删除 `previewEditedOutput`、`collapseEditedOutputs` 等不再使用的中英文文案。
7. 更新 README：明确 `produced` 不等于明确交付，摘要 Outputs 只列 `presented`。

#### Reason

`produced` 是工具或宿主记录的编辑事实，不是用户明确交付的 artifact。它和 Changes 可能描述同一路径，但不能改变 Outputs 的语义。

#### Risk

旧用户可能依赖摘要中的编辑文件预览；这是本次明确的行为收敛。正文中的匹配文件链接、宿主原生文件预览和 `present.open` 不应受影响。

#### Verification

```bash
node --test --test-name-pattern='summary outputs|presented|produced' scripts/test-client.mjs
```

必须通过：

- `produced` only 不显示 Outputs；
- `presented` 保留原始坐标；
- 同路径的 `produced + presented` 只显示一个明确交付行；
- 其他摘要区块无行为回归。

---

### Step 4 — 为 Forge branch diff 补充失败测试和最小数据适配

#### Target

- `scripts/test-client.mjs`
- `src/session-summary.js`：`mountSummaryChangesCapabilities`、`useSummaryChanges`、Changes 解码/读取逻辑。

#### Current Behavior

- Changes 依赖 `deliverables.changes.seq`。
- `useSummaryChanges` 受 `configForms.developerTools.enabled` 许可控制。
- `readSummaryChanges` 请求 `api/changes.summary`。
- `openSummaryChange` 使用 `changes-review` 地址和原始 turn/seq。

#### Change

在 Step 1 基线检查与已批准的实机验证交接完成后，先写失败测试，覆盖以下明确契约：

```js
test('summary changes reads Forge branch diff without summing turns', async () => {
  const calls = [];
  const forgePanel = {
    localDiff: async (sessionId, scope, signal) => {
      calls.push({ sessionId, scope, signal });
      return {
        ok: true,
        value: {
          base: null,
          omitted: 1,
          files: [{
            path: 'src/a.js', previousPath: null, status: 'modified',
            binary: false, oversized: false, untracked: false,
            additions: 4, deletions: 2, hunks: [], layer: 'worktree', digest: 'x'
          }]
        }
      };
    }
  };
  const result = await readForgeSummaryChanges(forgePanel, 'session A', new AbortController().signal);
  assert.equal(result.state, 'ready');
  assert.equal(result.data.files[0].path, 'src/a.js');
  assert.equal(result.data.added, 4);
  assert.equal(result.data.deleted, 2);
  assert.equal(result.data.omitted, 1);
  assert.deepEqual(calls[0].scope, { kind: 'branch', base: null, commits: null });
});

test('summary changes opens the Forge resource with a file path', async () => {
  const opened = [];
  const ctx = { sidebarRight: { openResource: (...args) => opened.push(args) } };
  // Use the existing current-scope fixture and forge-changes registry fixture.
  openSummaryChange(ctx, capabilities, request, data, data.files[0]);
  assert.equal(opened[0][0], 'dsh-resource://forge-changes/session%20A/local');
  assert.deepEqual(opened[0][1], { params: { path: 'src/a.js' } });
});
```

实现最小适配：

1. 在可选 capability store 中跟踪已挂载的 `remote.forgePanel` 与 `sidebarRightTabs`。
2. 使用固定 branch scope 调用 `localDiff(sessionId, scope, signal)`；先校验 `RemoteResult` 包络，仅在 `result.ok === true` 时读取 `result.value`，将失败或畸形包络处理为明确的不可用/失败状态，不解释为空 diff。
3. 严格验证 `result.value.files` 和文件字段；保留 `status`、`previousPath`、`binary`、`oversized`、`untracked`、`additions`、`deletions`、`omitted`。
4. 将 Forge 数据映射成现有 Changes 行需要的 `path/display/added/deleted/binary/oversized/index`，同时保存 `status/previousPath/untracked` 供显示或后续审阅。
5. 删除 Changes 对 `deliverables.changes.seq`、`summaryChangesCoverage`、`api/changes.summary` 的依赖；不累加多轮公告。
6. 变更文件点击前检查 `forge-changes` registry 和 `canOpen(address)`，然后调用：

   ```js
   ctx.sidebarRight.openResource(
     'dsh-resource://forge-changes/' + encodeURIComponent(sessionId) + '/local',
     { params: { path: file.path } }
   );
   ```

7. 请求必须受当前 scope 和 capability 生命周期 abort；旧 session、reset、卸载或 Forge capability 消失后不得写入当前摘要。

#### Reason

原版 Codex 的仓库 Changes 是结构化 Git/worktree diff，不是某轮 `workspace-changes` 的尾部记录。Forge 已提供可复用的 branch diff 和原生审阅 tab，优先使用现成契约。

#### Risk

Forge capability 可能在当前插件 bundle 中不可用；Forge address 不携带 scope，不能支持非默认 scope；返回的 `omitted`、二进制和过大文件可能不能渲染行数。所有情况必须有明确的不可用/截断处理。

#### Verification

```bash
node --test --test-name-pattern='summary changes|Forge|forge-changes' scripts/test-client.mjs
```

预期覆盖：

- branch scope 固定正确；
- 成功包络从 `value` 正确读取；失败包络和畸形包络不会被误判为成功或空 diff；
- 每个文件保留原始顺序和字段；
- 不累加 turn 统计；
- `omitted` 正确显示截断提示；
- 缺失远程服务或 tab 时不渲染伪造 Changes；
- 文件点击使用 Forge 地址和 `path` 参数。

---

### Step 5 — 调整 Changes 组件和文案，保持现有布局

#### Target

- `src/session-summary.js::SummaryChangesSection`、`summaryChangeStats`、`hasRenderableSummaryChanges`。
- `src/session-summary.css`（仅在现有样式不足时）。
- `locale/session-summary/en.json`、`locale/session-summary/zh.json`。

#### Current Behavior

- 标题显示“第 N 轮 · 文件数”。
- 行统计字段名为 `added/deleted`，二进制/过大状态由旧响应字段提供。
- 更多文件按钮文本按 `total - files.length` 计算。

#### Change

1. 移除“第 N 轮”这一只适用于旧 turn summary 的标题信息，改为仓库/branch diff 的文件数与总增删统计。
2. 使用 Forge 的 `additions/deletions` 映射为现有绿色/红色统计样式。
3. 保留二进制、过大文件的状态文案；对统计缺失的文件不显示伪造的 `+0/-0`。
4. 根据 `omitted` 或实际返回文件数显示“部分文件未展开”提示。
5. 保持现有 3 行预览、更多文件按钮、键盘焦点和 `aria-label`。
6. 只有实际需要时修改 `.dsc-summary-*` 局部样式，不引入新设计系统或图标包。

#### Reason

让标题和统计语义匹配 Forge branch diff，同时保持 Codex 风格的紧凑布局和现有交互。

#### Risk

文案或统计字段调整可能造成中英文占用变化；需要检查窄面板、暗色主题、长路径和 `omitted` 提示的溢出。

#### Verification

- 浏览器夹具确认 Changes/Outputs 顺序和空态。
- 检查长路径、省略文件、二进制/过大文件、零增删文件。
- 通过现有摘要 CSS 选择器检查，无需无关样式重构。

---

### Step 6 — 更新文档、生成 bundle 并完成回归验证

#### Target

- `README.md`
- `scripts/test-client.mjs`
- `lib/client.js`（仅由 build 生成）
- 本文的 Changed Files Tracking 和 Execution Log。

#### Current Behavior

- README 描述摘要会单独显示编辑记录。
- 测试和生成 bundle 仍包含旧 `editedOutputs`/`changes-review` 路径。

#### Change

1. 更新 README 与 locale 后，搜索并删除已不存在的 `editedOutputs`、`previewEditedOutput`、`changes-review` 摘要专用说明。
2. 在测试中增加生命周期和边界回归：
   - session switch；
   - `connection/reset`；
   - summary unmount；
   - Forge 请求迟到；
   - Forge capability 卸载；
   - `presented` 与 Forge Changes 同路径；
   - produced-only；
   - 空 diff、`omitted`、二进制、过大和非 Git 仓库。
3. 执行 `npm run build` 更新 `lib/client.js`，不手工编辑生成文件。
4. 对最终差异执行 `git diff --check`，确认没有计划外文件。

#### Reason

确保实现、用户可见文案、测试和发布 bundle 使用同一数据契约。

#### Risk

生成 bundle 会合并所有当前源码；共享工作树可能包含其他任务的修改。执行 build 前后必须比较 `git status` 和差异，只保留本计划范围内的结果。

#### Verification

```bash
node --check src/session-summary.js
node --check scripts/test-client.mjs
npm run build
node --test --test-name-pattern='summary|presented|produced|Forge|forge-changes' scripts/test-client.mjs
npm test
git diff --check
git status --short
```

如果构建或测试暴露出需要修改 `scripts/build.mjs`、Forge bundle 依赖、host 模块或其他白名单外文件，必须停止并更新 Plan Adjustment，不得顺手扩大范围。

---

## 4. Changed Files Tracking

以下为按用户批准的实机交接，在实现、验证和修复完成后一次性核对的实际变更；未扩大文件白名单。

| File | Action | Reason |
| ---- | ------ | ------ |
| `docs/plans/2026-12-10-codex-session-summary-changes-output-separation-implementation-plan.md` | Add | 固化本次正式执行计划 |
| `src/session-summary.js` | Modify | 分离 `presented` Outputs，并接入可选 Forge branch diff |
| `scripts/test-client.mjs` | Modify | 增加 Outputs/Forge/lifecycle 回归测试 |
| `locale/session-summary/en.json` | Modify | 删除编辑记录文案并更新 Changes 文案 |
| `locale/session-summary/zh.json` | Modify | 删除编辑记录文案并更新 Changes 文案 |
| `README.md` | Modify | 修正摘要数据语义说明 |
| `src/session-summary.css` | Modify | 窄面板实测溢出后，增加四条 Changes 局部换行与宽度约束规则 |
| `lib/client.js` | Modify（生成） | 由 `npm run build` 同步源码 bundle |

### 需要 Plan Adjustment 后才能加入的文件

| File | Reason |
| ---- | ------ |
| `package.json` | 只有确认当前 DSH profile 可通过 client inject 提供 Forge client，且不会触发重复 contribution 时才可修改 |
| `scripts/build.mjs` | 当前 bundle 不拼 Forge；若确实需要构建期 inline `TYPERT_REMOTE`，必须先批准新增构建依赖和范围 |
| DSH host/Forge 上游文件 | 本计划明确不修改；若必须修改，应暂停并重新确认需求 |

---

## 5. Verification Checklist

本节已勾选的功能和边界项以本机单元测试及浏览器夹具为依据，不表示真实 Forge contribution 已挂载或实机审阅已验收。

### 主流程验证

- [x] Forge 已挂载时，摘要 Changes 显示 branch diff 文件、总 additions/deletions 和必要状态。
- [x] 点击 Changes 文件打开 `forge-changes` 原生 tab，并带正确 `path`。
- [x] 明确交付文件只出现在 Outputs，并通过 `api/present.open` 使用原始 `seq/index`。
- [x] Changes 与 Outputs 同时存在时，各自数据和打开动作独立。
- [x] 没有可显示内容时摘要浮层保持隐藏，入口和现有默认展开逻辑不变。

### 关联流程验证

- [x] 子智能体、Sources、输出草稿和摘要焦点行为没有回归。
- [x] 同一路径同时出现在 Forge Changes 和 `presented` 时，两个区均可正确操作。
- [x] 长路径、长文案、暗色主题和窄摘要宽度不溢出。
- [x] `omitted` 提示、更多文件按钮和 `aria-expanded/aria-controls` 正确。

### 边界情况验证

- [x] Forge contribution 未挂载。
- [x] `remote.forgePanel` 缺失或 `localDiff` 缺失。
- [x] `forge-changes` tab 未注册或 `canOpen` 返回 false。
- [x] 非 Git 仓库、空 diff、只有未跟踪文件。
- [x] Forge 返回二进制、过大、renamed、deleted 或缺少增删统计的文件。
- [x] `omitted` 非零。
- [x] session switch、binding 替换、`connection/reset`、卸载后旧请求迟到。
- [x] 只有 `produced` 没有 `presented`。
- [x] 多轮都有变化时不累加轮次统计。

### Test

- [x] 先运行现有定向测试，记录基线。
- [x] 运行摘要/Outputs/Forge 定向测试。
- [x] 运行 `npm test` 全量测试。
- [x] 所有新增测试在实现前先验证失败，在实现后验证通过。

### Build

- [x] `npm run build` 成功。
- [x] `lib/client.js` 只包含本次源码生成的预期差异。
- [x] 生成后执行 `git diff --check`。

### Lint

- [x] 检查 `package.json`；当前项目没有独立 lint script。
- [x] 以 `node --check src/session-summary.js`、`node --check scripts/test-client.mjs` 和构建语法校验作为现有静态验证。
- [x] 不把不存在的 lint 命令报告为已通过。

### Typecheck

- [x] 检查 `package.json`；当前项目没有 TypeScript/typecheck script。
- [x] 通过运行时字段校验、node syntax check、定向测试和全量测试覆盖本次 JavaScript 契约。
- [x] 不新增未经需求批准的类型系统或构建依赖。

### 实机验收（用户后测）

- [ ] 在真实 DSH 中确认 Forge contribution、`remote.forgePanel.localDiff` 与 `forge-changes` tab 可用。
- [ ] 在真实 DSH 中确认分支 Changes 显示、文件选择和原生 review 导航。

---

## Plan Adjustment Protocol

如果 Step 1 或后续验证发现以下任一情况，必须暂停 Coding：

- Forge contribution 不能由当前 client bundle 安全挂载；
- `remote.forgePanel` 不存在或需要 host 侧新增服务；
- `forge-changes` tab 不能接受当前地址；
- Forge tab 必须扩展 scope/navigation 才能满足需求；
- 需要修改 `scripts/build.mjs`、新增依赖、修改 DSH host 或 Forge 上游包；
- 当前工作树存在与计划文件冲突的他人修改。

暂停时新增以下内容后等待确认：

```markdown
## Plan Adjustment

### 原计划
[原 Step 和白名单]

### 新发现
[实际运行时或代码证据]

### 为什么需要调整
[说明原方案为何不能安全执行]

### 新增修改范围
[精确文件、模块、测试和风险]
```

---

## Plan Adjustment

### 2026-12-10 — 已批准的 Forge 响应包络契约纠正

用户已确认本项纠正；该确认不授权跳过 Step 1 实机 capability gate，也不授权扩大修改文件范围。

#### 原计划

- Current Understanding 和 Step 4 将 `remote.forgePanel.localDiff(sessionId, scope, signal)` 的响应当作直接返回的 `ForgeLocalDiff`；示例测试也使用了未包装的 `{ base, files, omitted }`。

#### 新发现

- 已安装 Forge 的 `src/client/ChangesTab.tsx:93,253–256` 显示真实返回类型为 `Promise<RemoteResult<ForgeLocalDiff>>`，原生实现先检查 `result.ok`，再从 `result.value` 读取 `files/base/omitted`。
- `src/client/mount.ts:276` 直接透传 `ctx.remote.forgePanel.localDiff(sessionId, scope, signal)`，没有去除响应包络。
- `SidebarRightTabRegistry.get(kind)` 按 kind 查询；`get('forge-changes')` 保持正确，不改为 Forge 的注册 id。

#### 为什么需要调整

- 若适配器和夹具忽略包络，即使远程能力可用，也不能正确处理真实成功或失败响应。
- 本项仅纠正已有契约，不改变数据源、branch scope、导航地址或生命周期方案。

#### 已批准的调整

- 同步纠正 Current Understanding 和 Step 4 的成功响应示例。
- Step 4 先校验 `RemoteResult`，成功时读取 `value`；失败和畸形包络不得作为空 diff。
- Step 4 测试覆盖成功包络、失败包络及畸形包络。
- 保持现有 Forge 实机门禁、固定 branch scope、原生导航和生命周期要求。

#### 新增修改范围

- 无新增文件；仅涉及已批准白名单中的本计划、后续 `src/session-summary.js` 和 `scripts/test-client.mjs`。
- 本次仅更新计划，未修改实现或测试；不涉及 `package.json`、`scripts/build.mjs`、新增依赖或 DSH/Forge 上游。

---

### 2026-12-10 — 已批准的实机验证交接与执行位置

#### 原计划

- Step 1 要求在任何实现前由助手确认真实 Forge contribution、remote 与 tab 均可用。
- 当前仓库是普通 main 检出，原地实现此前未获授权。

#### 新发现

- 当前助手的 DSH Web 入口返回 401；静态源码与浏览器夹具不能证明真实宿主 capability 已挂载。
- 用户选择“允许在当前 main 原地执行”，并进一步明确选择“现在继续编码，实机由我后测”。

#### 为什么需要调整

- 用户接手真实宿主的验证，并授权先完成本机实现与回归测试；未知的实机能力仍不得宣称为已验证。

#### 已批准的调整

- Step 1 完成本机基线及本项交接后，允许继续 Step 2–6。
- 在当前 main 检出中修改既有白名单文件，不新建 worktree、不提交或发布。
- Forge 实机验证由用户在实现后执行；最终报告保留“实机能力未验证/待用户验证”。
- 本机测试仍覆盖服务或 tab 缺失、错误包络、请求失效和独立打开动作，不用夹具成功替代实机证明。
- Changed Files Tracking 与 Execution Log 按用户最新要求在实现、验证及修复完成后一次性更新。

#### 新增修改范围

- 无新增文件范围，也不授权插件激活、package/build 配置、依赖或上游修改。
- 实现若确实需要白名单外的文件，仍使用 Additional Change Required 协议等待确认。

---

## Execution Log

以下为实际完成记录；按用户要求在实现、验证和修复完成后一次性更新。

### Step 1 Completed

Modified:

- 本步骤只完成基线与验证交接，未修改实现文件。

Changes:

- 记录当前 `main`、Node/DSH 版本、已安装静态 Forge 契约和本机基线。
- 用户确认允许在当前 `main` 原地实现，并由用户承担真实 Forge smoke test。

Reason:

- 真实 DSH Web 入口无法提供认证 capability；先保留实机未验证状态，同时按批准交接继续本机实现。

Verification:

- 基线摘要浏览器回归在显式 DSH/Playwright 环境下通过；无真实 Forge capability 认证结论。

### Step 2 Completed

Modified:

- `scripts/test-client.mjs`

Changes:

- 增加 `produced`-only 和 `presented`/`produced` 同路径的失败测试。

Reason:

- 先锁定 Outputs 必须只读取明确交付的 `presented`。

Verification:

- RED 先观察到旧 `editedOutputs`/produced 行为失败；实现后相关测试通过。

### Step 3 Completed

Modified:

- `src/session-summary.js`
- `scripts/test-client.mjs`
- `locale/session-summary/en.json`
- `locale/session-summary/zh.json`
- `README.md`
- `lib/client.js`（由 build 生成）

Changes:

- 移除摘要专用编辑记录收集、预览和文案。
- Outputs 只呈现 `deliverables.presented`，保留精确路径去重及最大原始 `seq/index`。
- 保留正文中 `produced` 的既有编辑信号消费者和 `api/present.open`。

Reason:

- `produced` 是编辑事实，不是用户明确交付；避免与 Outputs 混淆。

Verification:

- `node --check`、`npm run build`、摘要 Outputs/produced 定向测试和浏览器回归通过。

### Step 4 Completed

Modified:

- `src/session-summary.js`
- `scripts/test-client.mjs`
- `locale/session-summary/en.json`
- `locale/session-summary/zh.json`
- `lib/client.js`（由 build 生成）

Changes:

- 接入可选已挂载 `remote.forgePanel` 和独立 `sidebarRightTabs` capability store。
- 固定 branch scope 调用 `localDiff`，严格校验 `RemoteResult<ForgeLocalDiff>`、原生文件字段、safe integer 和缺失统计。
- 仅从绑定 durable event delta 刷新；处理 scope/capability/reset/unmount/迟到请求失效。
- 使用 `forge-changes` kind 和原生 `dsh-resource://.../local` + `params.path` 导航；删除旧 HTTP/turn/permission fallback。

Reason:

- Changes 表示仓库/分支事实，不能继续聚合旧回合记录或依赖可选开发者权限。

Verification:

- Forge RED→GREEN：原始 Forge 契约及溢出/畸形边界先失败，最终 Forge 定向 16/16 通过。
- Step 4 审查 Approved；真实宿主 capability 未验证。

### Step 5 Completed

Modified:

- `src/session-summary.js`
- `scripts/test-client.mjs`
- `locale/session-summary/en.json`
- `locale/session-summary/zh.json`
- `src/session-summary.css`
- `lib/client.js`（由 build 生成）

Changes:

- 标题切换为 branch diff；显示 added/modified/renamed/deleted/untracked 等状态、旧路径和 returned/omitted 语义。
- 缺失行数保持未知；二进制/过大和 omitted-only 不伪造 `+0/-0`。
- 保留三行预览、更多文件、原生路径打开、焦点/ARIA；补充状态/旧路径/二进制的 `aria-description`。
- 以实际窄宽度溢出测量为依据加入四条 Changes 局部换行规则。

Reason:

- 让 UI 文案、统计和无障碍信息与 Forge branch 数据契约一致，并保持原有紧凑布局。

Verification:

- Step 5 UI RED→GREEN：新增 UI 测试先 0/3 失败，随后 3/3 通过；无障碍 follow-up 先 2 条断言失败，随后通过。
- 摘要浏览器定向回归最终 41/41 通过；Step 5 审查 Approved。

### Step 6 Completed

Modified:

- `README.md`
- 本计划的 Changed Files Tracking 与 Execution Log
- `lib/client.js`（仅通过 `npm run build` 生成）

Changes:

- README 改为 Forge branch Changes 与 presented-only Outputs 语义，并说明同路径两区独立。
- 计划记录实际修改、TDD RED→GREEN、审查和验证结果。

Reason:

- 使文档、源码、测试和生成 bundle 对齐；保留实机验证边界。

Verification:

- `node --check src/session-summary.js`：通过。
- `node --check scripts/test-client.mjs`：通过。
- `npm run build`：通过，生成 client 977,915 bytes。
- 显式 DSH/Playwright 环境：摘要定向 41/41 通过；计划宽匹配定向 45/45 通过。
- 使用 `package.json` 中 `npm test` 的同一 21 个文件，通过 `node --test --test-concurrency=1` 串行运行：581/581 通过、0 失败、0 跳过；未修改测试断言或 package script。
- 默认并行 `npm test` 两次分别为 580 通过、1 失败：一次为 Windows 通知队列的 5 秒超时，一次为通知置顶用例的动画几何断言。两项独立运行通过，同一完整套件串行运行通过；不将默认并行模式报告为全绿。
- `git diff --check`：通过；生成 bundle 与 HEAD 对比后仅替换本计划的 summary 源码、CSS 和双语 messages。
- `package.json` 无独立 lint/typecheck script；未将其不存在报告为通过。
- 真实 Forge runtime capability 和 native branch review：未验证，由用户后测。

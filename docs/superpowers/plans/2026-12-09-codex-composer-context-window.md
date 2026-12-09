# Codex 圆环与分层背景信息窗口 Implementation Plan

> 在 `codex/composer-context-window` 工作树内按 Step 顺序执行，使用 executing-plans 与 TDD。遇到计划冲突或额外文件需求，先停下报告，不自行扩大范围。

**Goal:** 模型选择器左侧只常驻一枚上下文圆环；悬停看三行预览，激活看摘要，再按需进入上下文、会话步骤或 Token／缓存详情。

**Architecture:** 保留 Session 入口和现有 Popover，通过宿主的会话投影与设置快照绘制插件自己的读数和详情。只在当前输入区确认旧读数已完整覆盖、统计槽未发生同 ID 竞争且布局匹配时收起对应原生入口；否则不接管。原生组件仍由宿主管理。

**Tech Stack:** React、Cordis Session slots、CSS、Node.js、Playwright、Windows DSH Desktop `0.2.2-rc.5`。

**基线：** 当前隔离工作树源自 `codex/codex-design-five-fixes` @ `319ebf3`。沿用主工作区的设计稿 `docs/superpowers/specs/2026-12-09-codex-composer-context-window-design.md` 中的界面、交互和动效，数据与下钻按本计划的 Plan Adjustment 执行。

## Global Constraints

- 只改 Codex 插件，不修改 DSH 源码、安装包、日常 profile，也不改 Claude 插件。桌面验收只用独立 profile、隔离安装副本和本地测试数据。
- 不复制、搬动、重新注册或调用原生统计组件及其私有注入；不绕过槽位裁决，不写设置或计量记录。不新增 RPC、运行时依赖、公共抽象或全局隐藏样式。
- Todo、Goal、队列、附件、模型选择和推理强度、权限、发送／停止及顶部摘要保持原样。
- 同 ID 原始注册多于一条、当前胜出记录不匹配、目标标记重复、出现未知结构、现有明细打开或数据未能覆盖可见原生读数时保留原位，不能用 `WC` 或 DOM 形状冒充来源。
- 不提交、合并或部署；超出下表文件须先报告 `Additional Change Required`。

## Impact Map

| 文件 | 变更 | 约束 |
| --- | --- | --- |
| `src/composer-context.js` | 会话读数、兼容判定、窗口层级与本实例标记 | 保留公开 Session 槽、圆环几何及现有上下文计量口径；移除复制统计注册的草稿。 |
| `src/client.js` | 给现有圆环注入已存在的 `configForms`；仅按需增加 Popover 的退出态 opt-in | 只读 `ui-chat.performanceUsage`；其他浮层默认行为不变。 |
| `locale/composer-context/en.json`、`locale/composer-context/zh.json` | 摘要和详情文案 | 两份键一致，不改宿主字典。 |
| `src/style.css` | 仅针对本实例标记收起旧节点和空 dock；圆环、窗口布局及动画 | 未知同槽内容保留原位；不改其他控制或全局浮层。 |
| `scripts/test-client.mjs`、`scripts/test-theme.mjs` | 数据、交互、回退、动效与样式 | 使用安装版 ASAR 组件；不再通过测试专用替换绕开产品判定，不变更齿轮断言。 |
| `lib/client.js` | 由 `npm run build` 生成 | 不手改 bundle；其他构建产物无差异。 |
| 本计划 | 执行结果与改动表 | 结束后按实际差异填写；其余工作区文件保持不动。 |

## Mini Plan

1. 复核隔离基线、原生数据口径、设置和安全收纳前提。
2. 用红绿测试锁定会话读数及无竞争的槽位判定。
3. 移除旧复制路径，实现单入口、预览、摘要与自绘详情，同实例可逆收起旧入口。
4. 校准 Codex 样式和动效，完成安装版桌面验收和回归，登记实际文件。

## Step 1 — 核对隔离基线与读取合同

- [x] `codex/composer-context-window` 已从本分支 `319ebf3` 独立创建；原工作区无产品修改。
- [x] 运行 `npm ci` 和安装版 ASAR 基线。定向 17 通过／0 失败／0 跳过；全量 458 通过／0 失败／19 跳过（可选正文动态用例缺少显式 Playwright 路径）。旧齿轮失败不再出现。
- [x] 核对 DSH 实机注册快照、包内 `InputBar`、`StatsPills`、`token-format` 和 `PerformanceUsagePolicy`。当前插件无法识别可靠的包来源或重渲染 sibling Session 槽；可用的边界为当前会话投影、已接受的设置与未折叠的公开注册列表。旧桌面探针未完成下钻；后续新增验收不使用该探针放行。
- [x] 核对本地 `dsh-claude-style` 的展示方式：宿主节点留在原树，通过样式收起入口，数字来自投影；本计划不沿用它的全局选择器，不复制其源码。已批准在插件内绘制详情，不能证明同 ID 安全时回退原生。

## Step 2 — 数据与无竞争的兼容判定

**文件：** `scripts/test-client.mjs`、`src/composer-context.js`、构建产物 `lib/client.js`。

- [x] 先写 `deriveComposerStats(stats, usage, mode, t)` 红测：详细模式为步骤计数、解码速度、可用耗时；Token 总量含四个互斥桶，缓存命中 500/700 为 71%，999/1000 为 99.9%，近全命中不显示 100%，全命中为 100%；纯输出不显示缓存，精简只留速度／命中且无详情；非法数、缺失投影和零用量不编造读数。
- [x] 先写 `composerStatsUncontested(slots)` 红测：`slots.entries(COMPOSER_DOCK)` 原始列表中目标各仅一条且为实际胜出者；相同形状／ID 的胜出或被压条目都触发回退，无关 ID 不影响。两目标必须是安装版契约的 order 0／1、默认 priority、chat locale、无 store／children、共用注入引用；这些条件只作兼容判定，不读组件对象、不调用注入、不把任意诊断名当来源。
- [x] 仅做展示计算。分母为未缓存输入 + 缓存读 + 缓存写；用整数化舍入计算展示精度，普通取整，部分命中会被取为 100 时逐位增加精度。保留会话计量投影为真实来源，不重扫 settled 节点；若投影缺失却有原生回退读数，保留原布局。
- [x] 在已知安装包环境下运行定向用例：

  ```bash
  npm run build
  node --test --test-name-pattern='composer context (derives|rejects)|gear third-party group' scripts/test-client.mjs
  ```

  步骤验证：新增 2 项按预期失败；构建后定向 4 通过／0 失败／0 跳过，包含齿轮回归。界面未改变。原生回退读数的布局保护在 Step 3 验证。

## Step 3 — 单入口、摘要、详情与自动回退

**文件：** `scripts/test-client.mjs`、`src/composer-context.js`、`src/client.js`、`src/style.css`、两份 locale、构建产物 `lib/client.js`。

- [x] 更新安装版 ASAR 夹具，保留真实 Host renderer、InputBar 和 Chat，删除兼容门与 z-index 的测试专用改写。红测断言未接管时仍有原生，接管后原生 DOM 身份不变但旧入口不可见。增加卸载、异 ID、同 ID 竞争（匹配标记的实际胜出和不胜出）、两个输入区、活动模式、已有打开的原生明细、布局损坏、缺失投影的回退覆盖。
- [x] 移除旧专用子槽位和复制绑定，注册仍为 `conversation.input.right`、`order: 1000`、同一个 locale；按 sessionId 重挂。用 `useProjection('contextPressure' | 'contextBreakdown' | 'sessionStats' | 'tokenUsage')`，以及 `useSource(ctx.configForms.get('ui-chat'))` 的值。只读 accepted 的 `compact` / `detailed`，缺省沿用 detailed，未知模式回退。
- [x] 本实例判定：右槽须和模型槽实际相邻且模型按钮有布局；只读最近的卡片及其同父 dock、直系统计槽、两项对应根节点和旧环。对照投影对应的摘要／明细是否可用、目标有没有重复或 slot error、旧对话框是否打开。通过时仅标记确定要收起的节点，其他兄弟照常；只有 dock 除这些节点外为空时才消除占位。监听本实例 DOM、模型尺寸与公开注册变化，失效、卸载或离开会话时清掉标记。
- [x] `closed → preview`：悬停或键盘聚焦显示只读三行预览。激活进入 `summary`，其中行分别指向 `context`、`activity`、`usage`；无详情的行不做按钮。上下文详情含真实用量／容量与估算构成；会话详情含步数及可用耗时；用量详情含缓存命中和四个账单桶的已有数据。精简模式保留静态速度和缓存命中。
- [x] 使用同一定位锚点和窗口壳体；分项返回或 Escape 回摘要并恢复到对应行，摘要 Escape 回圆环，点外不抢焦点。详情随模式/数据更新而消失时回摘要；会话切换/兼容失效关窗。测试键盘、鼠标、触屏和更新中的状态。
- [x] `npm run build` 后用安装版 ASAR 执行 `node --test --test-name-pattern='composer context|gear third-party group|model picker keeps original|Todo portal preserves' scripts/test-client.mjs`；关键浏览器用例不能跳过。

步骤验证：生产判定未放行的旧版本缺少入口，新的 ASAR 用例按预期失败。实现后 ASAR 定向 19 通过／0 失败／0 跳过；包括双输入区、同 ID 冲突、原生已打开、缺失投影回退、精简／详细和滚动外部功能回归。以 DOM 快照回归保护收纳与恢复切换不会同时显示两套入口。

## Step 4 — Codex 外观、动效与验收

**文件：** `scripts/test-client.mjs`、`scripts/test-theme.mjs`、`src/composer-context.js`、`src/style.css`、必要时 `src/client.js` 的可选退出态、构建产物 `lib/client.js`。

- [x] 先断言至少三项可观测样式：圆环 12px 且与模型同排，预览在环上方居中（贴近边缘时允许限制到窗口内），摘要/详情同宽并可限高滚动。减少动态效果关闭位移和切层动画；退出不可聚焦。
- [x] 样式沿用现有 Codex 浮层、色阶与尺寸；只调整本窗口的细边、内边距、标签与数值对齐及短开合。三行预览沿用深色卡，详情使用对应主题；返回和行激活有可见焦点。退场仅动画视觉层，焦点、ARIA 与 pointer 可达性立即恢复，不靠动画结束事件做交互。
- [x] 用真实 Desktop 隔离 profile 和当前生产 bundle 验收；不放行 gate、不篡改样式或留安装改动。记录主流程、冲突回退、模式、浅深色和窄窗口验证覆盖情况。
- [x] 完成 Verification Checklist，最后按实际差异填写 Changed Files Tracking；每步完成按要求报告，阻塞的项目不报完成。

### Step 4 验收记录

- **真实 Desktop**：Windows DSH `0.2.2-rc.5`（`3f85d888b1297107937d9bd5b853f7e733e179a4`）。使用复制版宿主、隔离 profile 和回环模型实际产生的测试会话，未绕过接管判定。详细（深色）和精简（浅色）均通过：模型左侧 12 px 图形、三个旧入口不再显示、无空 dock 占位、三行预览、摘要、Escape 逐级返回和焦点恢复；在 `755 × 600` 桌面窗口内仍可打开。
- **读数对照**：原生 `56%`、`1 轮 1 步 · 432 tok/s`、`145K tok · 缓存命中 97%` 对应插件摘要；详细模式的三类详情均打开，显示估算用量 `~145,018`、容量 `258,000`、构成、耗时及缓存计量。精简模式只保留速度和命中的静态读数，上下文仍可下钻。隔离 profile 禁用插件后，按宿主原生会话树进入测试会话，三个原生入口仍可见。实机用例结束后恢复了测试副本的配置和 bundle。
- **安装版 ASAR 浏览器**：使用生产判定覆盖同 ID 胜出／未胜出竞争、原生明细已打开、缺失投影和未知布局回退，以及两个输入区、会话切换、卸载、实时详细／精简切换、中英文、浅深色、触屏、`285 × 205` 限高滚动和减少动效。冲突注入、触屏、极窄窗口与实时模式切换未在 Desktop 重复。
- **审查修正（安装版 ASAR）**：四个新增用例先复现失败，再随修正通过：右槽隐藏或环移到模型右侧时恢复原生入口；摘要中被聚焦的按钮变为静态读数时焦点回摘要，不抢占外部焦点；关闭原生明细后等焦点离开旧入口再接管；鼠标移出窗口时关闭悬停预览，不干扰键盘聚焦。
- **构建与回归**：`npm run build` 成功；定向 24 通过，client/theme 145 通过，全量 `npm test` 485 通过，三组均 0 失败、0 跳过。第一次全量的 19 项正文平滑用例因环境未安装默认 Edge 而未能启动；设置 `DSC_BROWSER_CHANNEL=chrome` 后全量通过，未跳过或改写用例。
- **静态检查**：`git diff --check`、变更的 JS/MJS 语法和两份 locale 的 30 个键一致；bundle SHA-256：`101cd796b0443922ba9acdb51fcf886acbaf6d64fa4197fe88327829db1ed76b`。未提交、合并、推送或部署。

## Verification Checklist

- **主流程：** Desktop 只常驻模型左侧一枚环；悬停预览、点击摘要、三种分项详情、逐级返回。与原读数和 accepted 模式核对；无空 dock 占位。
- **关联与边界：** ASAR 夹具覆盖未知、0%、超过容量、缓存接近全命中、缺失活动投影、未绑定会话、活动模式、两个输入区、未匹配布局、同 ID 竞争、未知兄弟、初始化和卸载；模型、Todo／Goal／队列与齿轮回归不受影响。
- **布局与动效：** 中英文、明暗、鼠标、键盘、触屏、窄窗、滚动和减少动效；Codex 参考图同尺度核对，不把裁图像素当成固定规格。
- **命令：** `DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'`、`TZ=Asia/Singapore`；依次 `npm run build`、`node --test scripts/test-client.mjs scripts/test-theme.mjs`、`npm test`。显式指定 `DSC_PLAYWRIGHT_PATH` 时记录实际通过、失败、跳过。
- **静态验证：** `git diff --check`，`node --check src/composer-context.js`、`node --check src/client.js`、`node --check lib/client.js`；两份 JSON 解析及键一致。项目无独立 lint/typecheck，不冒称已运行。

## Plan Adjustment

原计划要求复用现有统计控件及原生下钻，先前复制路径和后续原位呈现均因公开接口缺乏可验证的包来源或复用入口阻塞。用户确认不改 DSH，改为借鉴本地 Claude 插件的投影读取方式，从宿主数据自绘统计摘要和下钻。改变的是统计详情的渲染者，不改变布局目标、交互、宿主计量或生效范围；已接受的精简／详细设置继续生效。只在无同 ID 竞争、当前实例有已知布局且可展示对应信息时收起旧入口。配置只读 `src/client.js` 及插件的现有文件。基线和失败的来源调查如实保留，后续计划变更仍先确认。

## Changed Files Tracking

| File | Action | Change |
| --- | --- | --- |
| `src/composer-context.js` | 修改 | 只读投影派生、同实例接管与几何判定、可逆标记、分层窗口和焦点恢复。 |
| `src/client.js` | 修改 | 注入配置表的已接受快照；为圆环浮层增加可选的不可交互退场态。 |
| `src/style.css` | 修改 | 圆环、预览和摘要／详情样式，以及局部隐藏、切层与减少动效。 |
| `locale/composer-context/en.json` | 修改 | 英文窗口、分项、用量与返回文案。 |
| `locale/composer-context/zh.json` | 修改 | 与英文同键的中文文案。 |
| `scripts/test-client.mjs` | 修改 | 投影与槽位合同单测、安装版 ASAR 交互、布局回退与焦点边界回归。 |
| `scripts/test-theme.mjs` | 修改 | 生成样式的局部隐藏、预览色阶、数字对齐与 tooltip 隔离断言。 |
| `lib/client.js` | 重新生成 | `npm run build` 输出，未手工编辑。 |
| `docs/superpowers/plans/2026-12-09-codex-composer-context-window.md` | 新增 | 隔离工作树执行计划、验收记录及实际变更表。 |

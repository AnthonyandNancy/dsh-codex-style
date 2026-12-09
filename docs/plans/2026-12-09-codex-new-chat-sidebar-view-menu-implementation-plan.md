# Codex 新建聊天、侧栏与视图菜单一比一还原 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在现有 DSH Codex 风格插件中，把新建聊天输入区、左侧栏基线与视图选项菜单三项界面调整到用户截图与 `codex-design.beacon.host` 规范可验证的 Codex 几何；保留宿主对编辑器、草稿、工作区、工作树与排序状态的所有权。

**Architecture:** 仍由 `conversation.hero.workspace` 自绘项目条；`conversation.hero.agentPreset`、`conversation.hero.options`、`conversation.composer.bar` 继续由宿主拥有。项目条只调整项目/更多顺序与菜单呈现；工作树/分支不新增 RPC、不建第二状态源，只在宿主 Forge 已注册 `conversation.hero.options` 时为其提供同一行的 Codex 外观，并保留 `not-git`、未启用 Forge、首轮已开始等不显示条件。侧栏通过公开 `root` layout store 把默认宽度统一到 275px，并让 rail、标题栏与侧栏读取同一个 `--dsw-specific-sidebar-fill` 表面；视图菜单继续复用 `Popover`、`workspaceViewStore`、`Option`，只收紧几何和排版。

**Tech Stack:** JavaScript Cordis client bundle (`src/client.js`, `src/chrome.js`), CSS (`src/style.css`, `assets/tokens.css`, `assets/chrome.css`), JSON SVG (`assets/icons.json`), Node test runner (`node --test`), generated `lib/client.js`.

## Global Constraints

- 本阶段只写计划，不修改产品代码。计划批准并进入 Coding 阶段后，只修改本计划“直接修改”列出的文件。
- 不修改 DSH 宿主源码或 `app.asar`，不新增工作树或 Git 分支 RPC，不伪造 `main` 分支名，不在浏览器端直接执行 Git。
- 不新增依赖、持久化键、第二布局 store、第二项目选择状态或第二 worktree 状态。
- 不修改编辑器、草稿、附件、上传、提交、停止、模型、权限、工作区选择、工作区成员顺序的真实行为。
- `lib/client.js` 是生成物；只改 `src/*`、`assets/*`、`scripts/*`，再运行 `npm run build`。
- 保留 LF：`src/client.js`、`src/chrome.js`、`src/style.css`、`scripts/test-client.mjs`、`scripts/test-theme.mjs`、`scripts/test-sidebar-recents.mjs`。
- 最终只承诺三组已确认界面：新建聊天灰色项目条及更多菜单、侧栏宽度/同色、视图选项菜单。不顺手重构 rail、设置页、模型/权限菜单、shell 圆角或无关样式。
- 工作树/分支需求存在宿主能力不一致：DSH `0.2.2-rc.5` 自带的 `dsh-experimental-worktree` 与 Forge `WorktreeToggle` 是唯一真实实现路径；未启用 Forge、目录不是 Git checkout、首个 turn 已开始时不出现。计划不把该控件复制成插件自有 RPC。
- 不提交、不推分支、不发布、不进日常 profile，除非用户另行授权。

---

# 当前实现

## 1. 新建聊天输入区

调用链：

```text
ctx.uiWorkspace.startSession()
  -> 宿主 ConversationContent(hero)
     -> HeroShell（标题）
     -> .heroWorkspaceRow
        -> 宿主 WorkspaceChip（被插件 CSS 隐藏）
        -> [data-slot="conversation.hero.workspace"]
           -> 插件 makeHeroWorkspace()
              -> .dsc-composer-context
                 -> “此计算机” / 当前项目 / “…” 更多
        -> [data-slot="conversation.hero.agentPreset"]
        -> 宿主 .heroOptions
           -> [data-slot="conversation.hero.options"]
     -> [data-slot="conversation.composer.bar"]
        -> 宿主 InputBar / [data-composer-card]
```

事实：

- `src/chrome.js:1226-1240` 的 `composerContextEntries()` 只生成“此计算机 + 当前项目”。
- `src/chrome.js:1281-1301` 依次渲染“此计算机、项目、更多”；更多按钮永远在最后，但当前更多菜单只有“选择项目”，不是图五的“更多设置”。
- `src/style.css:103-115` 把灰色组画在公开 hero row 上，宽高、顶部圆角和 28px 控件已经接近 Codex；`src/style.css:116-126` 已把卡片做到 96px、22px 圆角与暗/亮层次。
- 宿主 `ConversationRoot.module.css` 的 `composerHero` gap 为 8px；当前灰色组 `margin: 0 auto -8px`，没有可见接缝。
- 宿主 `agentPreset` 与 `hero.options` 都仍在同一公开行；当前插件把 `agentPreset` 放在项目条左侧，把非空 `hero.options` 推到右端。
- 用户图五的“更多设置 → 新建工作树 / 分支”属于宿主 Forge 的新会话选项，不属于现有“更多项目”菜单；图二当前“…”只是项目选择入口。

## 2. 侧栏宽度与表面颜色

调用链：

```text
ctx.slots.entriesOfSlot('root')[0].store.create()
  -> AppFrame 持有的 layout store
     -> initializeSidebarWidth()（src/chrome.js:10-37）
     -> ctx.layout.setSidebar(...)
     -> 宿主 computeColumns()
     -> --dsh-windows-sidebar-width
     -> 宿主 sidebar 列 / 插件 fixed sidebar-shell
```

事实：

- 宿主 `SIDEBAR_DEFAULT = 280`、`SIDEBAR_MIN = 264`、`SIDEBAR_MAX = 420`；插件 `DEFAULT_SIDEBAR_WIDTH = 288`，只在值等于 280 时替换，重新展开也识别 280。
- Codex 设计站规范为 `clamp(240px, 275px, min(520px, 100vw - 320px))`；用户 Codex 截图的左侧 chrome 到 x=404，插件到 x=340，视觉差约 64px，说明不能继续用 288 作为默认。
- 宿主 Windows titlebar 与 sidebar 列都读取 `--dsw-specific-sidebar-fill`；插件主题覆盖把该值设为亮色 `#f3f3f3`，而 `.dsc-sidebar` 使用独立的 `--cx-sidebar`（亮色 `#fbfbfb`），因此标题栏/rail 是 243、侧栏是 251，形成用户指出的双色带。
- 插件 `body[data-dsh-codex-chrome] [data-dsc-frame]` 先缩掉 52px rail，再由 fixed rail 占位；`initializeSidebarWidth()` 是唯一应改的默认宽度入口，不应改宿主 grid。

## 3. 视图选项菜单

调用链：

```text
WorkspaceTree.projectHeading()
  -> button[aria-label="视图选项"]
  -> onToggleViewMenu
  -> makeSidebarChrome.viewMenuPanel()
     -> Popover(placement='bottom-start', width=240, className='dsc-view-menu')
        -> button.dsc-view-option（整理侧边栏）
           -> child Popover(placement='right-start')
              -> Option('分项目显示' / '合并显示')
        -> button.dsc-view-option（聊天排序方式）
           -> child Option('最近更新' / '手动排序')
```

事实：

- 根菜单已 `bottom-start`，子菜单已 `right-start`，方向正确。
- 根菜单固定 `width: 240`；`240 - 2*6 - 2*8 - 16 - 10 - 12` 只剩约 180px 文本槽，中文标签在图六中换行；Codex 图七是单行。
- `.dsc-menu.dsc-view-menu` 已是 16px 圆角、6px gutter、160px min-width；`.dsc-view-option` 已是 24px、10px 圆角、0 8px padding、10px gap、13px 字号。
- 当前问题集中在宽度策略、菜单表面/阴影与分隔/层级节奏，而不是再改一次 radius；子菜单当前使用通用 `.dsc-option`（32px、7px 8px padding、7px 圆角），和 Codex 子菜单的 24px/10px 圆角/6px gutter 不一致。
- 当前 `Popover` 只接受固定数值宽度；若根菜单改成 auto/min-content，需要给 `Popover` 增加显式的 `width: 'auto'` 分支并在测量后再定位，不能靠改全局 `.dsc-menu`。

---

# Impact Map

## 直接修改

### A. 新建聊天项目条与“更多”语义

- `src/chrome.js`
  - `composerContextEntries()`：把 root/current 派生与顺序固定；保证 root 在前、当前项目在后，且去重。
  - `makeHeroWorkspace()`：把“更多”按钮留在项目之后；把现有“选择项目”菜单提升为“更多设置”入口的第一组内容，同时不伪造不存在的工作树/分支项目。
  - 新增一个受控渲染接缝（例如 `heroMoreRows` 或等价的纯 helper），只接收宿主已公开的数据；不直接调用 `ctx.worktrees`，不读私有 Forge store。
  - 如宿主 Forge 已注册 `conversation.hero.options`，让该宿主节点继续留在同一行右侧，并保留“无 Git / 无 Forge / 首轮已开始”时不渲染。
- `src/style.css`
  - 紧化 `.dsc-composer-context` 项目条：40px 条高、12px 上下左右 rhythm、12px 顶部圆角、8px gap、28px 行控件。
  - 把项目条更多菜单切换为 Codex view-menu 样式（16px 圆角、6px gutter、24px 行、10px 行圆角、13px 字）。
  - 保证宿主 `agentPreset` 与 `hero.options` 不挤压、不换行、不推高项目条；在超长项目名下仍保持单行省略。
  - 为宿主 Forge worktree option 的公开 `[data-forge-worktree]` 容器补同排布局；不绑定 `mtc7-a_*` 等编译哈希类名。

- `scripts/test-client.mjs`
  - 覆盖 `composerContextEntries()` 的 root/current/缺失/重复顺序。
  - 覆盖“更多”菜单入口的存在性、键盘可达、项目项顺序与现有 `onPick` 路径。
  - 覆盖只有宿主 Forge 注册 `hero.options` 时才出现 worktree 行；无 Git 不出现。

- `scripts/test-theme.mjs`
  - 校验项目条 40px、圆角、gap、单行省略、菜单 16/6/24/10/13 契约，并确保没有给全局 `.dsc-menu` 改成 auto width。

### B. 侧栏宽度与同色

- `src/chrome.js`
  - `DEFAULT_SIDEBAR_WIDTH` 从 288 改为 275。
  - `initializeSidebarWidth()` 的“宿主默认值”识别从 280 改为 275；重新展开仍只在宿主写入默认值时接管，不覆盖用户拖动值。
  - 卸载回退保留用户拖动值与 0px 收起态；只回退本次仍生效的 275。
- `src/client.js`
  - `tokenValues` / `lightTokenValues` 中让 `--dsw-specific-sidebar-fill` 与 `--cx-sidebar` 读取同一颜色来源；若宿主 token 允许引用，使用 `var(--cx-sidebar)`，否则把两组值同步（暗色 `#101010` 或现有语义值、亮色 `#fbfbfb`）。
  - 不把 `--cx-sidebar` 直接覆盖到 `.dsc-sidebar` 之外的全局页面；只处理标题栏/rail/sidebar 这个公开外壳。
- `assets/tokens.css`
  - 如需要，新增/同步一个 `--cx-sidebar` 与 `--cx-sidebar-fill` 的别名；不改既有视觉 token 名称。
- `scripts/test-theme.mjs`
  - 断言主题覆盖的 sidebar fill 与 `.dsc-sidebar` 同源/同值。
- `scripts/test-client.mjs`
  - 如 `initializeSidebarWidth()` 可被 bundle fixture 导出，覆盖 280→275、275→275、用户拖动 300 不被改写、卸载只恢复 275。

### C. 视图选项菜单

- `src/client.js`
  - 给 `Popover` 增加 `width: 'auto'`（或 `widthMode: 'content'`）分支：先用 `min-width: 160px` 与内容宽度测量，再做 `bottom-start` / `right-start` 视口 clamp；不要把全局 `.dsc-menu` 改成 auto。
  - 仅视图选项根/子菜单使用该分支；会话、项目、模型、权限菜单保持数值宽度。
- `src/chrome.js`
  - 根菜单从固定 240 改为内容宽度（或至少足够中文单行的 200–220 下限）；保留 `bottom-start`。
  - 子菜单 `Option` 改走专用 `.dsc-view-option` 行样式，或给子菜单加专用类，避免通用 32px `.dsc-option` 把 Codex 的 24px/10px 节奏拉开。
  - 保留 `Option` 的真实 selected、onClick、`workspaceViewStore` 的 `setGroupBy` / `setOrderBy` 行为。
- `src/style.css`
  - 根/子菜单：16px 圆角、6px gutter、160px min-width、24px 行高、10px 行圆角、10px gap、13px 字、8px 行内 padding。
  - 仅视图菜单强化 `--cx-elevation-menu` / 0.5px stroke；其他 `.dsc-menu` 保持 14px。
  - 名称、图标、右侧 chevron 单行；长中文不折行，必要时 tooltip 显示全名。
- `scripts/test-sidebar-recents.mjs`
  - 保留 `bottom-start` / `right-start` 契约。
  - 增加根/子菜单的 width mode、24px 行、10px 圆角、6px gutter 和单行不折行断言。
- `scripts/test-theme.mjs`
  - 更新视图菜单与通用 `.dsc-menu` 的分界断言，防止把 16px 泄漏到其他菜单。

## 关联检查

- `src/client.js` 的 `Popover`：视图菜单新宽度模式要经过同一套 `ResizeObserver`、scroll/resize、outside click、Escape、focus 回收；不重新实现定位。
- `src/client.js` 的 `Option`：子菜单选中态、disabled、warning、detail 不被专用样式破坏。
- `src/client.js` 的 `workspaceViewStore()`：仍复用 `sidebar.workspaces[0].store.create()`，不新建持久化键。
- `src/chrome.js` 的 `useLayoutEffect` 行标记：`data-dsc-hero-workspace-row` / `data-dsc-hero-workspace-trigger` 的保存/恢复语义不变，防止插件卸载留下标记。
- `src/chrome.js` 的 `initializeSidebarWidth()`：宿主没有 public layout store 时只 warn，不抛出、不改 grid。
- `src/style.css` 的 `[data-dsc-composer-context]` 选择器：确保只作用于 hero 行，不影响活动会话 composer。
- `assets/chrome.css` 的 `.rail` / `.dsc-sidebar` 背景：只做同色对齐，不改 rail 图标状态、固定/取消固定、preview。
- `scripts/test-theme.mjs` 的全局 `.dsc-menu` 14px 断言：作为隔离门禁，防止视图菜单改动泄漏。
- Forge host option：
  - `conversation.hero.options` 由宿主 `dsh-experimental-client-ui-forge` 的 `WorktreeToggle` 渲染；只在真实 Git checkout、未开始首轮且 Forge 已挂载时出现。
  - 保留 `data-forge-worktree` 公开锚点；不读取编译哈希 `mtc7-a_*`。
  - 分支名必须来自宿主 `ForgeBranches` / `ForgeCheckout`，不能硬编码 `main`。

## 确认无需修改

- `src/header.js` / `src/header.css`：会话头部标题、模式视图胶囊与本次三项需求无关。
- `src/body.js` / `src/body.css`：正文流、思考、工具、折叠与本次需求无关。
- `src/navigation.js` / `src/navigation.css`：前进后退热键、内存历史不改。
- `src/skills.js` / `src/skills.css`：技能页不是本次菜单目标。
- `src/image-annotations*`：图片批注/附件弹层与项目条、视图菜单无共享状态。
- `src/sidebar-pins.js`：rail 固定逻辑不改；菜单样式隔离。
- `src/host.mjs`：不新增 Host 服务、RPC、Typert schema。
- `cordis.patch.yml` / `package.json`：无新依赖、无 bundle 注册变化。
- DSH 宿主 `AppFrame`、`ConversationRoot`、`InputBar`、`HoverCard`：只读消费公开 anchor 与 token，不修改宿主。
- `assets/icons.json`：已有 `siteDesktop`、`siteFolder`、`siteMore`、`siteSort`、`siteChevronRight` 足够；除非实现“更多设置”新增真实菜单行时才新增并经 source verification 的图标。
- 宿主“新建工作树 / 分支”数据：不为视觉复制一套假数据。

## 风险 / 注意点

1. **工作树/分支不是可硬编码的 UI**：DSH 0.2.2-rc.5 的 `dsh-experimental-worktree` 通过 Forge 的 `WorktreeToggle` 注册 `conversation.hero.options`；用户当前桌面 profile 是否启用 Forge 未从源码确定，且非 Git 目录/首轮已开始会隐藏。计划只能做“宿主有则同排、样式对齐；无则不显示”，不在插件里另造 RPC。
2. **用户图五与图二不是同一控件**：图五的“更多设置”是 hero options（新建工作树/分支），图二的“…”是插件的项目切换菜单。需求文字要求“更多打开图五这样的功能”，但宿主当前没有把 worktree 控件塞进项目菜单的公开动作；若实现成同一菜单会丢失 Forge 的真实投影、分支列表与首轮限制。计划把“更多设置”保留为真实宿主 options 的容器，不覆盖项目选择菜单的行为。
3. **宽度单位存在截图缩放歧义**：插件截图可用 CSS 值解释为 288 宽度 + 52 rail；Codex 截图约 352 内容宽。设计站 275 是唯一可引用的规范默认，故计划以 275 为启动默认，而不是把截图 352 直接写成固定宽度；用户拖动仍在宿主 264–420 范围。
4. **侧栏同色不是单一 CSS 颜色**：宿主标题栏与 sidebar 列共用 `--dsw-specific-sidebar-fill`，但插件自有 `.dsc-sidebar` 有独立 `--cx-sidebar`。必须让两者同源，而不是只改 `.dsc-sidebar` 背景，否则透明边框、浮动卡、rail hover 仍会出现色差。
5. **菜单固定 240 会继续折行**：只改 padding/radius 不够，必须处理 Popover 的宽度模式。若 `width: 'auto'` 与视口 clamp 交互不当，会出现菜单超出右缘或子菜单覆盖父菜单。
6. **全局图标/菜单选择器很危险**：`.dsc-menu` 被模型、权限、项目、设置等多处消费；只在 `.dsc-view-menu` 下发 16px/24px，不能改通用 14px 和通用 `.dsc-option` 结构。
7. **Forge 的 DOM 类名是编译哈希**：只能依赖 `[data-forge-worktree]` 等稳定锚点；直接写 `.mtc7-a_*` 会在宿主升级后立刻失效。
8. **宿主状态不可伪造**：项目条不要新增 `localStorage`、不假定 `default-workspace` 一定有 title、不要在非 hero 阶段渲染项目条。
9. **视觉验收无法只靠字符串测试**：最终仍需在 1920×1032 的 DSH 窗口做截图对比，确认色带、菜单宽、单行和鼠标 hover 不回归；测试只能锁定结构与 CSS 契约。

---

# Mini Plan

1. **项目条与“更多设置”入口**
   - 改 `src/chrome.js` 的 `composerContextEntries()` / `makeHeroWorkspace()`：root 在前、项目在后、“更多”最后；更多菜单先列真实的项目选择，再保留宿主 `conversation.hero.options` 作为“更多设置”行，不新增 worktree RPC。
   - 改 `src/style.css` 的项目条与 `.dsc-view-menu` 行：40px strip、12px 顶部圆角、12px 内边距、8px gap、28px 控件；菜单 16px/6px/24px/10px/13px。
   - 在 `scripts/test-client.mjs` 加 root/current/缺失/重复顺序与更多入口测试；在 `scripts/test-theme.mjs` 加项目条与菜单 CSS 契约。
   - 验证：hero 空态、长项目名、无项目、快速切换项目、卸载后标记清理。

2. **侧栏宽度与同色**
   - 改 `src/chrome.js` 的 `DEFAULT_SIDEBAR_WIDTH` / `initializeSidebarWidth()`：默认 275，宿主 280→275，重新展开同规则，用户拖动不被覆盖。
   - 改 `src/client.js` 的 theme token 与 `assets/tokens.css`：让 `--dsw-specific-sidebar-fill`、rail、`.dsc-sidebar` 同源；保持 light/dark 已有语义色。
   - 加 `scripts/test-client.mjs` 的宽度生命周期测试和 `scripts/test-theme.mjs` 的同色测试。
   - 验证：首次启动、关闭再展开、用户拖到 300/420、卸载回退、浮动侧栏与 rail hover。

3. **视图选项菜单**
   - 改 `src/client.js` 的 `Popover`：增加内容宽度模式，测量后 clamp；不改全局 `.dsc-menu`。
   - 改 `src/chrome.js` 的根/子菜单宽度与子项专用类；保留 `bottom-start`、`right-start`、真实 selected/onClick。
   - 改 `src/style.css` 的视图菜单几何与子菜单行样式；加 `scripts/test-sidebar-recents.mjs` 和 `scripts/test-theme.mjs` 契约。
   - 验证：根菜单单行、右缘翻边、子菜单右开、长中文、键盘 Escape/方向键、外部点击、窗口 resize。

4. **宿主 Forge 工作树/分支的正确接入（受条件约束）**
   - 仅当 `conversation.hero.options` 有宿主注册时，用 `src/style.css` 的 `[data-forge-worktree]` 公开锚点把 worktree toggle 纳入同一行右侧；不改宿主 Forge 源码、不新增 RPC。
   - 确认 `not-git`、Forge 未启用、首轮已开始时不渲染；分支名与基准菜单由宿主投影决定，禁止写死 `main`。
   - 在 `scripts/test-client.mjs` 用 SSR/VM fixture 断言“有宿主 options 才显示、无 Git 不显示”，不要伪造 Git 结果。
   - 若验收要求“非 Git 也始终显示新建工作树/分支”，停止 Coding 并要求需求变更；这与宿主公开能力冲突，不能静默实现假按钮。

5. **生成与边界清理**
   - 运行 `npm run build`，只更新 `lib/client.js` 生成物。
   - 运行 `node --check lib/client.js`、`npm test`、`git diff --check`。
   - 浏览器验证 1920×1032 下三项主流程、1440/1280 窄窗、light/dark、键盘与 hover；记录截图。
   - 不提交、不发布、不改日常 profile；最终报告只列实际改动文件与可复现验证结果。

---

# 验证方案

## 主流程

- 新聊天 hero：
  - 灰色项目条 40px 高、宽度与 composer card 同一轴，顶部圆角 12px，输入卡无可见接缝。
  - 顺序为“此计算机 → 当前项目 → 更多”；长项目名单行省略，不把“更多”挤到下一行。
  - “更多”可打开；菜单为 16px 圆角、6px gutter、24px 行、10px 行圆角、13px 字；项目选择仍调用宿主 `onPick`，草稿与附件不丢失。
  - 宿主 `agentPreset` 与 `hero.options` 仍在同一行；宿主 Forge 已启用且 Git 有效时才出现工作树选项，分支名来自宿主，不是 `main` 写死。
- 侧栏：
  - 首次启动默认 275px（宿主 264–420 范围内），不出现 288/280 混用。
  - rail、Windows 标题栏、侧栏为同一表面色，暗色与亮色都不再出现“标题栏/rail 一色、侧栏另一色”。
  - 用户拖动到 300/420 后重开不被插件改回 275；关闭再展开仍走宿主默认 275。
- 视图菜单：
  - 根菜单在触发器下方左缘对齐，单行显示“整理侧边栏”“聊天排序方式”，不折行。
  - 子菜单在父行右侧打开，右缘空间不足时翻到左侧；24px 行、10px 行圆角、6px gutter。
  - 选中态、置顶/合并/手动排序行为不变；Escape、外部点击、窗口 resize 后无悬空菜单。

## 关联流程

- 新建聊天 → 选择另一个项目 → 草稿/附件仍在；项目条标签更新，不回到 root。
- 新聊天 → 宿主 AgentPreset 选择 → 仍可操作，不被项目条遮挡。
- 新聊天 → 宿主 Forge 有 worktree 选项 → 勾选后基准分支来自宿主菜单；无 Git / 只读 / 首轮已开始按宿主规则隐藏或禁用。
- 活动会话 → 打开侧栏 → 宽度、行 hover、固定/归档、项目拖拽、会话拖拽仍工作。
- 视图菜单 → 分项目/合并显示 → 项目/会话列表切换；聊天排序 → 最近更新/手动排序 → 顺序与持久化不变。
- 侧栏收起/展开、浮动侧栏、rail hover 预览、第三方插件入口、齿轮菜单均不被宽度/颜色/菜单样式改动破坏。

## 边界情况

- 无 workspace、只有 `default-workspace`、当前项目等于 root、当前项目缺失。
- 项目名极长、中文/英文混排、窄窗口（1280、900、768）下项目条与菜单。
- 宿主 Forge 未启用、目录非 Git、分离 HEAD、无本地分支、只读会话、首轮已开始。
- 视图菜单靠近窗口右缘/下缘、子菜单靠近右缘、菜单打开时 resize/scroll。
- light/dark、系统切换、减少动效、高 DPI 下的 0.5px 线与 16px 图标。
- 用户拖动侧栏到 264/275/300/420；关闭再展开；插件卸载后仅回退本次拥有的默认值。
- 页面刷新/重挂载后不残留 `data-dsc-*` 标记、不重复菜单、不重复 fixed shell。

## 必须运行的验证

- `npm run build`：生成 `lib/client.js`，无语法错误。
- `node --check lib/client.js`：生成物语法检查。
- 聚焦测试：
  - `node --test scripts/test-client.mjs`
  - `node --test scripts/test-theme.mjs`
  - `node --test scripts/test-sidebar-recents.mjs`
- 全量测试：`npm test`。基线为 317 项、288 通过、29 跳过、0 失败；Coding 后必须保持 0 失败，并记录新增/变更断言。
- `git diff --check`：不得有空白错误或冲突标记。
- 浏览器：
  - 在 1920×1032 的 DSH Desktop 上分别截图 new chat、session、view menu、submenu、composer more。
  - 在 1440×900、1280×800、900×700 检查侧栏折叠、项目条省略与菜单 clamp。
  - light/dark 两套主题各跑一次，确认 sidebar 同色、菜单 contrast、focus ring。
  - 只读检查，不安装到日常 profile；若需安装，先备份 profile 并单独获得授权。

## 测试/工具缺口

- 仓库没有 lint、typecheck、独立视觉回归脚本；不要虚构命令。
- Playwright 仅用于现有 fixture/浏览器测试，完整 DSH 视觉验收仍需真实桌面窗口；若环境不可用，记录为 manual-pending，不把字符串断言冒充像素验收。
- 工作树/分支无法在非 Git fixture 中伪造真实 Git 行为；测试只验证公开 slot 的显示条件和样式，真实分支创建由宿主 Forge/worktree 的现有测试负责。

---

## 需求—代码不一致，必须显式保留

1. 用户要求“更多”打开图五式“新建工作树/分支”，但插件当前“…”是项目选择菜单；宿主 DSH `0.2.2-rc.5` 的 Forge 才拥有 `WorktreeToggle` 与 `ForgeBranches`，并且只对真实 Git checkout、首轮前可见。  
   - 计划不在插件内伪造 RPC 或 `main` 文案。  
   - 若产品决策是“无论是否 Git、是否启用 Forge，都必须在项目菜单显示工作树/分支”，必须在 Coding 前改变需求或引入宿主能力；否则会得到假控件。
2. 用户图一 Codex 左侧 chrome 宽度与图二插件不同；设计站给出 275px 默认，宿主默认 280、插件当前 288，截图又暗示更宽的视觉。计划以规范 275 为启动默认、保留宿主范围与用户拖动，而不是硬编码截图像素。
3. 用户称“最左侧导航栏、顶部导航栏同色、侧栏另一色”；代码中宿主标题栏与 sidebar 使用同一 `--dsw-specific-sidebar-fill`，插件侧栏另有 `--cx-sidebar`。计划改的是同源 token，不是简单覆盖背景；若只改一处会留下 hover/浮动卡差异。

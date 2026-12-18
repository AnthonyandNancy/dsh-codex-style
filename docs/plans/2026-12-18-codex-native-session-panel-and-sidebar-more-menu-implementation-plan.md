# Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Feature:** 删除插件摘要面板；摘要入口改指 DSH 原生 Session Panel；原生 Session Panel Codex 化；删除左轨、保留一级导航、二级入口改为 Codex 右侧弹窗。
> **Date:** 2026-12-18（Asia/Singapore）
> **Status:** Implementation Complete — Pending Review。Coding 已按用户授权执行，定向验证通过；完整回归含已安装宿主 `0.3.0-rc.3` 的环境基线失败。
> **Goal:** 用 DSH 公开能力替代插件重复实现，让会话面板、侧栏一级导航和二级入口在行为上归宿主所有、在视觉上对齐 Codex。
> **Architecture:** 保持现有 React `h()` + Cordis slot/factory + 单一 `src/client.js` bundle 架构。删除 `/session-summary` 的客户端实现并通过主 header 入口转发原生 `[data-session-panel-toggle]`；通过稳定 `data-*` 属性在 `src/style.css` 为原生 Session Panel 添加 Codex 视觉；保留 `sidebar-pins.js` 真实 pin 状态，将左轨一级目的地迁入常驻侧栏，原二级入口放进复用现有 `Popover` 的 `更多` 右侧菜单。
> **Tech Stack:** JavaScript（ESM/浏览器 IIFE bundle）、React `h()`、DSH Cordis slot/factory/observable、CSS custom properties、`node:test`、Playwright + DSH 0.3 ASAR 夹具；不新增运行时依赖。

## Global Constraints

- 本次 Coding 已获用户授权，按本计划修改源码与测试；不自动 commit、merge、push、publish 或安装到日常配置。
- 只修改本文件 `Changed Files Tracking` 中列出的文件；执行中发现影响范围扩大、接口不成立或需要额外文件时，先暂停并更新 `Plan Adjustment`，等待确认后再继续。
- 不修改宿主 `app.asar`、`@deepseek-ai/*` 源码、用户日常 profile、安装包、依赖版本号、`package.json` 版本或发布配置。
- 不进行与需求无关的重构、不提前抽象未来能力、不改变现有正文/输入区/主题/权限/附件/归档架构。
- 保留原生 Session Panel 的宽度、定位、`max-height`、滚动条槽、`--panel-clear/--panel-edge/--panel-min-width`、dock probe 与 enter/exit 动画契约；CSS 不得覆盖这些几何/行为属性或宿主 `:has()` 空区段隐藏规则。
- 原生 Session Panel 状态（pinned、overlay、dock）只归宿主 `SessionPanelState`；插件不保存第二份会话面板显隐状态，不读取/写入宿主私有 renderer 或 `dsh.sessionPanel.pinned`。
- `Popover` 的“第一项中心对齐触发行”能力必须 opt-in；现有齿轮菜单、视图菜单、对话/复制子菜单的定位不能改变。
- 左侧一级导航保留真实宿主面板标签和 pin 语义；`更多` 只打开侧边弹窗，不再注册空白 `codex-style-more` main 面板。未固定面板、`技能`、`浏览更多插件`、`创建你的插件` 进入 `更多` 弹窗；不虚构 DSH 不存在的「自定义边栏」功能页。
- 所有新增 CSS 选择器必须使用稳定宿主 `data-*` 属性、公开 slot/factory 标记或插件自有 `dsc-*` 类；禁止依赖宿主 CSS Module 哈希类名。
- 不自动 commit、merge、push、publish 或安装到日常配置；这些操作需要另行授权。
- 构建产物 `lib/client.js`、`lib/session-summary.js` 只通过 `npm run build` 生成，不手改。

---

## 1. Goal

### 1.1 本次修改目标

1. **删除插件摘要面板**：移除 `src/session-summary.js` 的 Panel、数据投影、Forge/activity/jobs 订阅、Popover 和 `src/session-summary.css`，从默认组件清单与客户端 bundle 移除；保留旧 profile 可解析的空 Host 兼容入口。
2. **摘要入口改开 DSH 原生 Session Panel**：在现有会话头位置保留一个 28px 入口，点击只转发同一会话头内的原生 `[data-session-panel-toggle]`，不创建插件面板，不保存第二份显隐状态。
3. **原生 Session Panel Codex 化**：以 `[data-session-panel]` 及稳定子属性为作用域，把表面、圆角、描边、阴影、分区标题、行密度、文字层级、Hover/Focus、Forge Alpha 表面和终端输出对齐 Codex；不破坏宿主停靠/让位和交互。
4. **删除左侧自定义轨道；一级导航保留；原二级入口改为 Codex 右侧弹窗**：
   - 删除 `.dsc-independent-rail`、原生 panellist DOM 搬移、`MORE_PANEL_ID` 空白页和 `.dsc-secondary-nav` 分类切换。
   - 主侧栏常驻显示：品牌/搜索/通知 + 新聊天 + 一级导航（`插件`、已固定的 `自动化任务`/`代码评审`/第三方扩展） + `项目/会话树`。
   - 末尾 `更多` 行点击后在侧栏右边界外打开 Codex 风格弹窗，内容为未固定面板、`技能`、分隔线后的「浏览更多插件」「创建你的插件」。
   - 弹窗紧贴侧栏右侧（约 2–4px），第一项菜单中心与 `更多` 行中心垂直对齐；浅色弹窗为白色提升面，圆角约 16px（支持 `corner-shape` 时 20px），带 0.5px 边缘、轻阴影、8px 内边距、约 36px 行高和 16px 图标。

### 1.2 不包含的内容

- 不修改 DSH 原生 Session Panel、SidebarRoot、AppFrame、Forge、Jobs、Subagent 的实现，不新增 Host RPC、配置键或持久化。
- 不重做全局 `--cx-*` 色彩基线，不把整个 DSH 主题改为设计站画布色；只让新增/受影响表面使用现有 Codex 令牌。
- 不新增「自定义边栏」页面、侧栏排序/拖拽新协议或第二套 pin 状态；继续复用 `src/sidebar-pins.js`。
- 不修改正文、Composer、模型/权限选择、Todo、Queue、图片批注、通知、归档、技能业务逻辑。
- 不新增依赖、不升版本、不发布、不 commit/push。

### 1.3 成功标准

- 会话区不再出现 `.dsc-session-summary` 或任何插件摘要面板/数据订阅；`codex-style-session-summary` 新装默认不存在，旧 profile 引用仍可解析为空兼容入口。
- 右上入口点击只触发原生 toggle 一次；原生面板的 docked/overlay、Escape、焦点恢复、不可用态均归宿主；overlay 下点击入口不会先关闭再重开。
- 原生 Session Panel 在深/浅主题下符合 Codex 表面、字体、密度、描边、悬停/焦点规范；宽度、停靠让位和宿主内部功能不变。
- 页面不存在 `.dsc-independent-rail`、`.dsc-secondary-nav`、`.dsc-more-page`；`[data-dsc-frame]` 左边距为 0。
- 一级导航在侧栏常驻，图标由公开 `sidebar.panel.icon` Factory 渲染；pin/unpin 通过现有宿主状态和上下文菜单/弹窗按钮工作。
- `更多` 弹窗在桌面上位于侧栏右边界外约 2–4px，第一项中心对齐 `更多` 行中心；窄窗/长菜单正确夹取、滚动、翻转和重定位；键盘、外部点击、焦点恢复、`aria-*` 均正确。
- `npm run build` 与相关 Node/浏览器测试通过；不引入旧摘要或旧轨道的残留实现。

### 1.4 需求 → 执行步骤映射

| 已确认需求 | 执行步骤 | 主要验收点 |
| --- | --- | --- |
| 删除本插件的摘要面板 | Step 1、Step 5 | 客户端无摘要实现/订阅/样式；默认组件清单移除；旧配置空入口兼容 |
| 摘要面板入口改为打开 DSH 自带会话面板 | Step 2 | 保留 28px 视图行入口；单击只转发原生 toggle；无插件面板回退；焦点/ARIA 与宿主同步 |
| 将 DSH 自带会话面板 Codex 化 | Step 3 | 稳定 `data-*` 作用域；Codex 表面/行/字体/Alpha/Forge/终端；不改几何、停靠和动画 |
| 删除左轨；一级导航保留；原二级入口改为 Codex 右侧弹窗 | Step 4 | 无 rail/旧二级侧栏/空白 More 页；侧栏一级导航常驻；`更多` 弹窗紧贴侧栏右侧、首项对齐、Codex 样式与键盘/pin 行为 |
| 构建、文档与回归 | Step 5 + Verification Checklist | build、定向/完整测试、真实 ASAR 浏览器验证、无额外范围 |

---

## 2. Current Understanding

### 2.1 当前实现方式

**左导航 / 侧栏（`src/chrome.js`、`src/style.css`、`src/client.js`）**

- `makeNavigationRail` 渲染 `.dsc-independent-rail`：`首页`、`定时任务`、`自定义`、固定扩展（`代码评审` 等）、`更多`。
- `useNativeExtensionNavigation` 观察 `[data-slot="sidebar"]`，把原生 `sidebar.panellist` 按钮通过 `data-dsc-extension-*` 和 fixed CSS 搬进轨道锚点。
- `makeSidebarChrome` 使用 `navigationCategoryOf` / `sidebarSectionOf` 按 `activePanelId` 把侧栏内容切换为 `Tree` 或 `.dsc-secondary-nav`：
  - `自定义` → `插件`、`技能`；
  - `定时任务` → `自动化任务`；
  - `更多` → `moreRows` 的已固定/未固定分组和固定按钮，以及「浏览更多插件」「创建你的插件」。
- `MORE_PANEL_ID = 'codex-style-more'` 注册空白 `MoreMain` 主页面；`openMorePanel` 选中它。
- `src/sidebar-pins.js` 读取宿主 `sidebar` 注册项 inject 的 `hooks.entryPins` / `setPinned`，提供插件内同一份 pin 状态；`openSidebarPinContext` / `SidebarPinContextMenu` 处理右键和 `Shift+F10`。
- 插件通过 `[data-dsc-frame] { margin-left: var(--cx-rail-w); width: calc(100% - var(--cx-rail-w)); }` 给轨道让出 52px；全屏右栏也扣除该值。

**插件摘要面板（`src/session-summary.js`、`src/session-summary.css`、`src/body.js`、`src/header.css`）**

- `watchCodexPresentation` 只要 `/session-summary` 出现在 inventory 就挂载 `mountCodexSessionSummary`，`summaryDefaultOpen` 只控制默认展开。
- 入口 `SessionSummarySeat` 在 `conversation.session.header.utilities` 注册，过滤 `ctx.sidebarRight.mounted`，把按钮 portal 到 `[data-dsc-header-view-row]`，点击切换插件自己的 `.dsc-session-summary` Popover。
- 面板持有 Forge/activity/jobs/Chat facts 投影和订阅；`src/header.css` 用 `display:none !important` 隐藏原生 `[data-session-panel-toggle]`。
- `build.mjs` 将 `src/session-summary.js`、`src/session-summary.css`、locale 文案合入 `lib/client.js`；`package.json`、`cordis.patch.yml`、`scripts/install.mjs` 保留组件导出、默认行和兼容文件复制。

**DSH 原生 Session Panel（宿主 ASAR，只读）**

- `@deepseek-ai/dsh-client-ui-session-panel` 注册：
  - `SessionPanelToggle` → `conversation.session.header.utilities`，`id: 'session-panel'`，`order: -10`，按钮带 `[data-session-panel-toggle]`，`aria-controls` 指向 `dsh-session-panel-<sessionId>`；
  - `SessionPanel` → `conversation.chat.aside`。
- `SessionPanelState` 维护 `pinned`（localStorage `dsh.sessionPanel.pinned`，默认 true）、`overlay` 会话 ID、dock probe；面板 DOM 提供稳定属性：
  - `[data-session-panel]`、`[data-session-panel-section]`、`[data-section-collapse]`、`[data-activity-badges]`、`[data-activity-badge="total"]`、`[data-session-panel-grip]`、`[data-session-panel-row]`、`[data-row-part]`、`[data-activity-row]`、`[data-activity-status/text/time/action/fold]`、`[data-session-panel-details]`、`[data-job-output-panel]`、`[data-terminal]`。
- 原生宽度/停靠契约由 `--panel-clear: 40px`、`--panel-edge: 8px`、`--panel-min-width: 300px`、`--dsh-chat-end-reserve`、`--dsh-session-panel-reserve-room` 与 dock probe 共同决定；插件当前只隐藏 toggle，并依靠全局 `--dsw-*` 覆盖继承部分配色。

**Codex 菜单/弹窗参考（已核验）**

- 新参考图中一级导航位于主侧栏；点击 `更多` 后，该行保持高亮，弹窗贴侧栏右边界外约 2–4px，顶部略高于触发行，使第一项中心与触发行中心对齐；白底、细边、轻阴影、约 16–20px 圆角、8–10px 外层内边距、约 36px 行高、16px 图标、约 10px 图标/文字间距、14px 系统字体、底部动作前有细分隔线。
- Codex 设计规则：elevated surface（深色约 90% + blur）、`0.5px` ring、`shadow-lg/xl`、`rounded-2xl` 基础 16px（支持 `corner-shape` 时 ×1.25 = 20px）、Hover/Active 用 Alpha 表面、蓝色只用于链接/焦点/开启态。
- 现有 `src/client.js` 的 `fitSideMenuPosition` 已支持 `right-start`、`sideAlignRef`、视口 8px inset、右侧不足翻转/夹取，但 `top` 固定为 `box.top`；`Popover` 已支持 Portal、外部 pointerdown、Escape 回焦、方向键遍历和 resize/scroll 重定位。

### 2.2 数据流 / 调用链

```text
宿主 sidebar.panellist + main + sidebar.panellist.actions
  → usePanelDirectory(ctx) / useSlotVersion
  → useSidebarNavigation(ctx, sidebar)（保持 sidebar.pins 真实状态）
  → makeSidebarChrome 常驻一级导航
      ├─ 固定/已固定面板行 → ctx.layout.selectPanel(id)
      ├─ 非固定行 / 技能 / entry-customization 动作 → SidebarMoreMenu
      │    → Popover(right-start + alignFirstItem + sideAlignRef=sidebar)
      └─ 项目/会话树 → 现有 makeWorkspaceTree（不随 activePanelId 替换）

conversation.session.header.utilities
  → makeNativeSessionPanelEntry(scope)
      ├─ scope.sidebarRight.mounted 限定主会话
      ├─ portal 到 [data-dsc-header-view-row]
      ├─ click → [data-session-panel-toggle].click()
      ├─ MutationObserver 镜像 aria-expanded/disabled/controls
      └─ focus bridge → 可见入口

[data-session-panel]（宿主 renderer）
  → src/style.css 作用域规则（只改外观，不改几何/行为）
```

### 2.3 已确认的影响范围与映射决定

- **一级导航**采用宿主真实面板语言与顺序：固定 `plugins`（插件）+ 已固定的 `sidebar.panellist` 项（`自动化任务`、`代码评审` 及其他扩展），末尾 `更多`。不保留旧轨道的合成分类 `首页`、`自定义`、`定时任务`。
- **原二级入口**：
  - 原 `自定义` 下的 `插件`/`自动化任务` 成为真实一级目的地；
  - 未固定面板、`技能`、`浏览更多插件`、`创建你的插件` 进入 `更多` 弹窗；
  - 已固定面板不再在 `更多` 中重复展示；一级行右键/`Shift+F10` 可取消固定并移入 `更多`，弹窗内行尾固定按钮可移回一级。
- **不新增**「自定义边栏」页面；`更多` 弹窗底部动作区保留 DSH 已有动作并复用参考图的分隔布局。
- **会话面板入口**保留原视图行右侧位置（与参考摘要入口相同），但只做原生 toggle 委托。

### 2.4 文件结构规划

- `src/header.js` / `src/header.css`：原生 Session Panel 入口组件、原生 toggle 视觉隐藏/焦点桥、入口与布局锚点样式。
- `src/body.js`：仅负责主界面 presentation 挂载，不再挂载/监视 `/session-summary`。
- `src/chrome.js`：头部 presenter 锚点更名；侧栏一级导航、`更多` 弹窗、footer/齿轮几何；保留 pin 上下文菜单。
- `src/client.js`：`fitSideMenuPosition` / `Popover` 的可选首项对齐；其余挂载点保持。
- `src/style.css`：原生 Session Panel Codex 规则、一级导航/More 弹窗样式、删除轨道/二级侧栏/frame 偏移、齿轮与更新按钮位置。
- `src/sidebar-pins.js`：不修改，继续提供宿主 pin 状态和动作。
- `scripts/build.mjs`、`cordis.patch.yml`、`lib/client.js`、`lib/session-summary.js`：摘要退役与构建产物。
- 测试：`test-client.mjs`、`test-sidebar-pins.mjs`、`test-theme.mjs`、`test-header-tabs.mjs`、`test-icon-assets.mjs`、`test-install.mjs`、`test-retirement.mjs`、`fixtures/local-rendering.mjs`。

---

## 3. Implementation Steps

> 执行顺序必须按 Step 1 → Step 5。每步先写/改失败测试，再最小实现，再运行该步验证；每一步完成后更新 `Changed Files Tracking` 与 `Execution Log`。不得自动 commit。

### Step 1: 退役插件摘要面板，保留兼容空入口

#### Target

- 文件：`src/session-summary.js`（Delete）、`src/session-summary.css`（Delete）、`src/session-summary.mjs`（Modify）、`src/body.js`（Modify）、`cordis.patch.yml`（Modify）、`scripts/build.mjs`（Modify）、`locale/session-summary/zh.json`（Modify）、`locale/session-summary/en.json`（Modify）。
- 函数/模块：`watchCodexPresentation`；build 的 `summarySource/summaryCss/summaryMessages/SESSION_SUMMARY_*`；退役摘要客户端实现。

#### Current Behavior

- `src/session-summary.js`（3721 行）和 `src/session-summary.css`（297 行）承载整个插件摘要面板、数据投影和订阅。
- `src/body.js::watchCodexPresentation` 对 `/session-summary` 特殊处理：inventory 行存在即挂载，`enabled` 只更新 `summaryDefaultOpen`。
- `scripts/build.mjs` 将 summary JS/CSS/locale 合入 `lib/client.js`；`cordis.patch.yml` 默认插入 `codex-style-session-summary`。
- `src/session-summary.mjs` 只导出空 Host 标记 `name = 'codex-style-session-summary'`；`package.json` 与安装器已为该路径保留导出/复制兼容。

#### Change

- [ ] **Step 1.1 添加退役断言（先写测试）**

  在 `scripts/test-retirement.mjs` 增加：

  ```js
  test('plugin summary panel is retired while compatibility entry remains resolvable', async () => {
    const bundle = await read('lib/client.js');
    for (const marker of [
      'SESSION_SUMMARY_CSS_TEXT',
      'SESSION_SUMMARY_MESSAGES',
      'mountCodexSessionSummary',
      'dsc-session-summary'
    ]) {
      assert.equal(bundle.includes(marker), false, marker);
    }
    const patch = await read('cordis.patch.yml');
    assert.doesNotMatch(patch, /id:\s*codex-style-session-summary/);
    const manifest = JSON.parse(await read('package.json'));
    assert.equal(manifest.exports['./session-summary'], './lib/session-summary.js');
    assert.equal(manifest.exports['./session-summary/locale/*.json'], './locale/session-summary/*.json');
    await access(join(product, 'lib/session-summary.js'));
    await access(join(product, 'locale/session-summary/zh.json'));
    await access(join(product, 'locale/session-summary/en.json'));
  });
  ```

  在 `scripts/test-install.mjs` 的 bundle defaults 测试中，将 summary 默认断言替换为：

  ```js
  assert.equal(defaults.has('codex-style-session-summary'), false);
  assert.equal(manifest.exports['./session-summary'], './lib/session-summary.js');
  assert.equal(manifest.exports['./session-summary/locale/*.json'], './locale/session-summary/*.json');
  ```

  同时更新 `anthony package identity agrees across manifest, lock, skin and components`：默认组件 suffix 列表去掉 `'session-summary'`，只断言 `navigation`、`image-annotations` 仍出现在 `cordis.patch.yml` 的 `insert`；旧 profile/manifest 的 `./session-summary` 导出与 `summaryFiles` 兼容复制断言继续保留，“升级保留旧 profile 开关”和 managed legacy scope 用例不改。

- [ ] **Step 1.2 运行新增断言确认失败**

  Run:

  ```bash
  node --test scripts/test-retirement.mjs scripts/test-install.mjs
  ```

  Expected: Step 1.1 的新断言 FAIL（bundle 仍含 summary 标记、defaults 含 summary 行）。

- [ ] **Step 1.3 删除实现与默认挂载**

  1. 删除文件：
     - `src/session-summary.js`
     - `src/session-summary.css`
  2. 修改 `scripts/build.mjs`：
     - 从 `Promise.all` 移除 `summarySource`、`summaryCss`、`summaryEn`、`summaryZh`，只保留 `summaryHost` 读取；
     - 删除 `const summaryMessages = { en: summaryEn.ui, zh: summaryZh.ui };`；
     - 删除输出模板中的 `SESSION_SUMMARY_CSS_TEXT` 与 `SESSION_SUMMARY_MESSAGES` 两行；
     - 删除 `${summarySource}` 拼接；
     - 保留 `await writeFile(resolve(root, 'lib/session-summary.js'), summaryHost);` 与 locale/install 兼容复制。
  3. 修改 `src/body.js::watchCodexPresentation`，删除 `summaryDefaultOpen`、`summary` 对象和 `summaryRow` 特殊分支，函数保留 navigation/image-annotations 逻辑：

     ```js
     // 前进后退、图片批注按子组件启停；摘要面板已退役，不再读取 /session-summary 清单。
     function watchCodexPresentation(ctx) {
       let disposed = false;
       let revision = 0;
       const effects = [
         { path: '/navigation', name: 'codex-style-navigation-presentation', apply: mountCodexNavigation, inject: ['slots', 'layout', 'sessions', 'uiWorkspace', 'shortcuts'] },
         { path: '/image-annotations', name: 'codex-style-image-annotations-presentation', apply: mountCodexImageAnnotations, inject: ['slots', 'sessions', 'uiSession', 'conversation', 'remote'] }
       ];
       const setEnabled = (effect, enabled) => {
         if (enabled && !effect.feature) effect.feature = ctx.plugin({ name: effect.name, apply: effect.apply, inject: effect.inject });
         else if (!enabled && effect.feature) { effect.feature.dispose(); effect.feature = undefined; }
       };
       const refresh = async () => {
         const request = ++revision;
         try {
           const result = await ctx.remote.pluginInventory.list();
           if (disposed || request !== revision) return;
           if (!result.ok) throw new Error(result.error?.message || '无法读取呈现组件状态');
           const { entries } = result.value;
           for (const effect of effects) {
             setEnabled(effect, entries.some(row =>
               row.moduleName === PLUGIN_PACKAGE + effect.path && row.enabled && row.fiberPhase === 'active'));
           }
         } catch (error) {
           if (disposed || request !== revision) return;
           for (const effect of effects) setEnabled(effect, false);
           console.warn('codex-style: 呈现组件状态读取失败', error);
         }
       };
       const offChanged = ctx.remote.$on('plugin-manager/changed', refresh);
       const offReset = ctx.on('connection/reset', refresh);
       refresh();
       return () => {
         disposed = true; revision++; offChanged(); offReset();
         for (const effect of effects) setEnabled(effect, false);
       };
     }
     ```

  4. `cordis.patch.yml` 删除：

     ```yaml
         - id: codex-style-session-summary
           name: '@anthony/dsh-codex-style/session-summary'
           disabled: false
     ```

  5. `src/session-summary.mjs` 只改注释，保留 `export const name = 'codex-style-session-summary';`：

     ```js
     // 旧版会话摘要兼容入口：面板已移除，会话面板入口内置于主 header；空 Host 标记仅供旧 profile 解析。
     export const name = 'codex-style-session-summary';
     ```

  6. `locale/session-summary/zh.json` 改为兼容 meta（无 `ui` 字段）：

     ```json
     {
       "meta": {
         "title": "会话摘要（旧版兼容入口）",
         "description": "插件摘要面板已移除，顶部入口已内置于主界面并打开 DSH 原生会话面板。此空入口仅保留旧版引用兼容，启停它不会改变界面。"
       }
     }
     ```

     `locale/session-summary/en.json` 用对应英文 meta，同样无 `ui` 字段。

- [ ] **Step 1.4 清理已删除摘要的测试引用**

  - `scripts/test-client.mjs`：移除摘要测试与辅助函数，保留描述中含 `summary` 但属于 composer-context 的无关测试：
    - `presentationFixture` 中的 `summarySlots` / `summaryEntry` / `summaryDefault` / `summaryStyleCount` / `setSummary` 辅助方法及 `summary inventory keeps one entry...` 测试（约 1243–1350 行）；
    - 以 `summaryForgeReader` 起始、包含 `summary native activity` / Forge / outputs / actions 的 Node 用例块（约 1356–2340 行）；
    - `summaryBrowser` 及以 `summary ...` 开头的浏览器用例块（约 8919–11220 行）；
    - `summaryProjectorAuditFixture` 与 projector 审计用例块（约 17324–18100 行）；
    - `summary projection refresh is single-flight...`（约 18675 行）。
    - 操作规则：只删除函数名或顶层 `test(...)` 名以 `summary` 开头且引用 `makeSessionSummaryEntry`、`SESSION_SUMMARY_*`、`mountCodexSessionSummary`、`readForgeSummaryChanges`、`summaryBrowser`、`summaryProjectorAuditFixture` 的块；不要删除 composer-context 的 `summary` 文本。
  - `scripts/test-icon-assets.mjs`：删除顶部 `summary` 文件读取与 `summary uses a local two-dot glyph...` 测试；Step 2 再以 `src/header.js` 为源新增等价断言。
  - `scripts/test-theme.mjs`：从 `cssFiles` 数组移除 `src/session-summary.css`。
  - `scripts/fixtures/local-rendering.mjs`：从模拟 inventory 数组移除 `'session-summary'`。

- [ ] **Step 1.5 构建并运行验证**

  Run:

  ```bash
  npm run build
  node --test scripts/test-retirement.mjs scripts/test-install.mjs scripts/test-icon-assets.mjs scripts/test-theme.mjs
  node -e "const s=require('fs').readFileSync('lib/client.js','utf8'); for (const m of ['SESSION_SUMMARY_CSS_TEXT','SESSION_SUMMARY_MESSAGES','mountCodexSessionSummary','dsc-session-summary']) { if (s.includes(m)) throw new Error(m); }"
  ```

  Expected: build 成功；测试通过；命令无输出、退出码 0。

#### Reason

- 满足需求 1；彻底删除插件摘要 UI、订阅和性能成本，避免保留一个无实际面板的假开关。
- 采用既有 `/body`、`/header` 的退役模式，保留旧 profile 引用解析能力，不破坏安装/回滚。

#### Risk

- 旧 profile 仍包含 `codex-style-session-summary` 行：必须保留 `package.json` 导出、空 Host 文件和 locale 文件，不能删除 `scripts/install.mjs` 中的兼容复制。
- 删除 `src/session-summary.js` 会使旧摘要测试整块失效；必须按 Step 1.4 清理，不能留下失败测试。
- `watchCodexPresentation` 的错误分支不再有 summary 的“保留上次状态”特例；navigation/image-annotations 仍保持 fail-closed。

#### Verification

- `lib/client.js` 不含 `SESSION_SUMMARY_CSS_TEXT`、`SESSION_SUMMARY_MESSAGES`、`mountCodexSessionSummary`、`dsc-session-summary`。
- `cordis.patch.yml` 无 `codex-style-session-summary` 默认项；旧 profile 行不影响启动。
- 构建后的 `manifest.exports`、空 `lib/session-summary.js`、locale 文件仍存在。

### Step 2: 将摘要入口改为打开 DSH 原生 Session Panel

#### Target

- 文件：`src/header.js`、`src/header.css`、`src/chrome.js`（`viewRowPlan` 与 `createConversationHeaderPresenter` 的锚点/宽度预留）、`scripts/test-header-tabs.mjs`、`scripts/test-icon-assets.mjs`、`scripts/test-client.mjs`。
- 函数/组件：新增 `makeNativeSessionPanelEntry(scope)`；`mountCodexHeader(ctx)` 注册入口；`createConversationHeaderPresenter` 查找 `[data-dsc-session-panel-trigger]`。

#### Current Behavior

- 摘要入口由 `src/session-summary.js` 注册到 `conversation.session.header.utilities` 并打开插件 Popover。
- `src/header.css` 用 `display:none !important` 隐藏原生 `[data-session-panel-toggle]`。
- `src/chrome.js` 的 `viewRowPlan` 参数名为 `summaryWidth`，presenter 查找 `data-dsc-session-summary-trigger`。

#### Change

- [ ] **Step 2.1 先更新头部契约测试**

  更新 `scripts/test-header-tabs.mjs`：
  - `viewRowPlan` 断言参数由 `summaryWidth` 改为 `panelEntryWidth`（数值断言不变：800/400/34 → capsule 减 34；narrow 仍 stacked）。
  - presenter fixture 的按钮属性改为 `'data-dsc-session-panel-trigger': ''`；断言 `--dsc-view-max-width` 与非预留值相差 34。
  - 原隐藏测试改为：

    ```js
    test('Codex header visually hides the native Session panel toggle with a focusable bridge', async () => {
      const { HEADER_CSS_TEXT } = await fixture();
      assert.match(HEADER_CSS_TEXT, /\[data-dsc-header-utilities\]\s+\[data-session-panel-toggle\]\s*\{[^}]*position:\s*absolute !important;[^}]*clip-path:\s*inset\(50%\) !important;/);
      assert.doesNotMatch(HEADER_CSS_TEXT, /\[data-dsc-header-utilities\]\s+\[data-session-panel-toggle\]\s*\{[^}]*display:\s*none !important/);
      assert.match(HEADER_CSS_TEXT, /\[data-dsc-header-view-row\]\s*>\s*\[data-dsc-session-panel-trigger\]\s*\{[^}]*order:\s*1/);
    });
    ```

  在 `scripts/test-icon-assets.mjs` 将 `sources.summary` 改为 `header: await readFile(new URL('../src/header.js', ...))`，并新增/迁移：

  ```js
  test('native Session panel header entry reuses the local summary glyph', () => {
    assert.match(sources.header, /PrototypeIcon, \{ name: 'siteSessionSummary'/);
  });
  ```

  在 `scripts/test-client.mjs` 增加浏览器测试（使用 `clientComponentFixture`，`expose: 'makeNativeSessionPanelEntry'`）：

  ```js
  test('native Session panel entry delegates to host toggle, blocks overlay outside-dismiss and bridges focus', { skip: modelPickerBrowserSkip }, async t => {
    const { page, errors, consoleErrors, failedRequests } = await clientComponentFixture(t,
      'makeNativeSessionPanelEntry', `
  const mounted = { getSnapshot: () => 'a', subscribe: () => () => {} };
  const Entry = P.makeNativeSessionPanelEntry({ sidebarRight: { mounted } });
  let outsidePointerDowns = 0;
  document.addEventListener('pointerdown', event => {
    if (!event.target?.closest?.('#native-toggle')) outsidePointerDowns += 1;
  });
  function Harness() {
    const [expanded, setExpanded] = React.useState(false);
    const [showToggle, setShowToggle] = React.useState(true);
    const clicks = React.useRef(0);
    window.__nativeEntry = {
      get clicks() { return clicks.current; },
      get outsidePointerDowns() { return outsidePointerDowns; },
      removeToggle() { setShowToggle(false); },
      focusToggle() { document.getElementById('native-toggle')?.focus(); }
    };
    return h('header', { id: 'head', 'data-window-drag': '' },
      h('div', { 'data-conversation-header-leading': '' }),
      h('div', { 'data-slot': 'conversation.session.header.utilities' },
        showToggle && h('button', {
          id: 'native-toggle', 'data-session-panel-toggle': '',
          'aria-expanded': expanded,
          'aria-controls': expanded ? 'native-panel' : undefined,
          'aria-label': 'Session panel',
          onClick: () => { clicks.current += 1; setExpanded(value => !value); }
        }, 'host'),
        h(Entry, { sessionId: 'a' })
      ),
      h('div', { id: 'view-row', 'data-dsc-header-view-row': '' },
        h('div', { 'data-conversation-tabs': '' }, h('button', { role: 'tab', 'aria-selected': true }, '对话')))
    );
  }
  fixtureModules['react-dom/client'].createRoot(document.getElementById('fixture')).render(h(Harness));
  window.ready = true;
  `);
    await page.waitForSelector('[data-dsc-session-panel-trigger]');
    await page.click('[data-dsc-session-panel-trigger]');
    assert.equal(await page.evaluate(() => window.__nativeEntry.clicks), 1);
    await page.waitForFunction(() => {
      const trigger = document.querySelector('[data-dsc-session-panel-trigger]');
      return trigger?.getAttribute('aria-expanded') === 'true' &&
        trigger?.getAttribute('aria-controls') === 'native-panel';
    });
    assert.equal(await page.evaluate(() => window.__nativeEntry.outsidePointerDowns), 0,
      'pointerdown must not reach document overlay dismissal before toggle click');
    await page.evaluate(() => window.__nativeEntry.focusToggle());
    await page.waitForFunction(() =>
      document.activeElement?.hasAttribute('data-dsc-session-panel-trigger'));
    await page.evaluate(() => window.__nativeEntry.removeToggle());
    await page.waitForSelector('[data-dsc-session-panel-trigger]', { state: 'detached' });
    assert.deepEqual([...errors, ...consoleErrors, ...failedRequests], []);
  });
  ```

- [ ] **Step 2.2 运行失败测试**

  Run:

  ```bash
  node --test scripts/test-header-tabs.mjs scripts/test-icon-assets.mjs
  ```

  Expected: 新断言失败（现有实现仍是 summary trigger / display:none）。

- [ ] **Step 2.3 实现 `src/header.js` 入口**

  将 `src/header.js` 改为以下结构（保留样式 effect，并增加可选 `sidebarRight` 注入）：

  ```js
  // 顶部重绘随主界面启停；原生会话、视图与按钮动作继续由宿主持有。
  const NATIVE_SESSION_PANEL_ENTRY_ID = 'codex-style:native-session-panel-entry';

  function makeNativeSessionPanelEntry(scope) {
    return function NativeSessionPanelEntry({ sessionId }) {
      const mainSessionId = useSource(scope.sidebarRight.mounted);
      const marker = useRef(null);
      const button = useRef(null);
      const [surface, setSurface] = useState(null);
      const [expanded, setExpanded] = useState(false);
      const [disabled, setDisabled] = useState(false);
      const [controls, setControls] = useState(undefined);

      useLayoutEffect(() => {
        if (!mainSessionId || mainSessionId !== sessionId) return undefined;
        let alive = true;
        const sync = () => {
          if (!alive) return;
          const header = marker.current?.closest('header[data-window-drag]');
          const validHeader = header?.querySelector('[data-conversation-header-leading]') ? header : null;
          const utilities = validHeader?.querySelector('[data-slot="conversation.session.header.utilities"]');
          const toggle = utilities?.querySelector('[data-session-panel-toggle]') ?? validHeader?.querySelector('[data-session-panel-toggle]');
          const tabs = validHeader?.querySelector('[data-conversation-tabs]');
          const row = tabs?.parentElement;
          const viewRow = row?.hasAttribute('data-dsc-header-view-row') &&
            tabs.closest('header') === validHeader && !row.contains(marker.current) ? row : null;
          const target = toggle && viewRow ? { toggle, row: viewRow } : null;
          setSurface(previous => previous?.toggle === target?.toggle && previous?.row === target?.row ? previous : target);
          setExpanded(toggle?.getAttribute('aria-expanded') === 'true');
          setDisabled(toggle?.getAttribute('aria-disabled') === 'true' || toggle?.disabled === true);
          setControls(toggle?.getAttribute('aria-controls') || undefined);
        };
        const observer = new MutationObserver(sync);
        const header = marker.current?.closest('header');
        if (header) observer.observe(header, {
          childList: true, subtree: true, attributes: true,
          attributeFilter: ['data-dsc-header-view-row', 'data-session-panel-toggle', 'aria-expanded', 'aria-disabled', 'aria-controls']
        });
        sync();
        return () => { alive = false; observer.disconnect(); };
      }, [mainSessionId, sessionId]);

      useEffect(() => {
        const toggle = surface?.toggle;
        if (!toggle || typeof document === 'undefined') return undefined;
        const previousTabIndex = toggle.getAttribute('tabindex');
        toggle.setAttribute('tabindex', '-1');
        const redirect = () => {
          if (document.activeElement === toggle) button.current?.focus({ preventScroll: true });
        };
        toggle.addEventListener('focus', redirect);
        return () => {
          toggle.removeEventListener('focus', redirect);
          if (toggle.isConnected) {
            if (previousTabIndex === null) toggle.removeAttribute('tabindex');
            else toggle.setAttribute('tabindex', previousTabIndex);
          }
        };
      }, [surface?.toggle]);

      if (!mainSessionId || mainSessionId !== sessionId) return null;
      return h(React.Fragment, null,
        h('span', { ref: marker, hidden: true }),
        surface && createPortal(h('button', {
          ref: button,
          type: 'button',
          className: 'dsc-ui dsc-session-panel-trigger',
          'data-dsc-session-panel-trigger': '',
          'data-dsc-session-panel-open': expanded ? '' : undefined,
          'aria-label': '会话面板',
          'aria-expanded': expanded,
          'aria-disabled': disabled || undefined,
          'aria-controls': controls,
          onClick: () => {
            const toggle = surface?.toggle;
            if (!toggle || toggle.getAttribute('aria-disabled') === 'true' || toggle.disabled) return;
            toggle.click();
          },
          onPointerDown: event => {
            // 原生 overlay 的 document pointerdown 会把入口视为外部点击；
            // 阻止冒泡后可让 click 只触发一次原生 toggle。
            event.stopPropagation();
          }
        }, h(PrototypeIcon, { name: 'siteSessionSummary' })), surface.row));
    };
  }

  function mountCodexHeader(ctx) {
    ctx.effect(() => {
      const style = document.createElement('style');
      style.dataset.dscCodexHeader = '';
      style.textContent = HEADER_CSS_TEXT;
      document.head.appendChild(style);
      document.body.setAttribute('data-dsc-codex-header', '');
      headerPresentation.set(true);
      return () => {
        headerPresentation.set(false);
        style.remove();
        document.body.removeAttribute('data-dsc-codex-header');
      };
    }, 'codex-style: header stylesheet');
    // sidebarRight 缺失时不注册入口；主界面继续正常加载。
    ctx.inject(['slots', 'sidebarRight'], scope => {
      scope.effect(() => scope.slots.inject('conversation.session.header.utilities', () => scope.slots.register({
        name: 'conversation.session.header.utilities',
        id: NATIVE_SESSION_PANEL_ENTRY_ID,
        order: -9
      }, makeNativeSessionPanelEntry(scope))), 'codex-style: native session panel entry');
    });
  }
  ```

  关键约束：`onPointerDown` 必须阻断冒泡到 `document` 的原生 overlay 外部关闭监听；不要自己实现 open/close 状态；原生 toggle 缺失时只保留隐藏 marker，不渲染按钮。

- [ ] **Step 2.4 更新 `src/header.css`**

  1. 把 `[data-dsc-header-utilities] [data-session-panel-toggle]` 的 `display:none !important` 替换为视觉隐藏但可程序聚焦的 1px 桥：

     ```css
     body[data-dsh-codex-style][data-dsc-codex-header]
       [data-dsc-header-utilities] [data-session-panel-toggle] {
       position: absolute !important;
       inline-size: 1px !important;
       block-size: 1px !important;
       padding: 0 !important;
       margin: -1px !important;
       overflow: hidden !important;
       clip-path: inset(50%) !important;
       white-space: nowrap !important;
       border: 0 !important;
       opacity: 0 !important;
       pointer-events: none !important;
     }
     ```

  2. 新增入口样式（复用当前 `.dsc-session-summary-trigger` 的 28px 圆形按钮契约）：

     ```css
     .dsc-ui.dsc-session-panel-trigger {
       display: inline-grid;
       place-items: center;
       width: 28px;
       height: 28px;
       flex: none;
       padding: 0;
       border: 0;
       border-radius: 50%;
       color: var(--cx-text-2);
       background: transparent;
       cursor: pointer;
       -webkit-app-region: no-drag;
     }
     .dsc-session-panel-trigger .dsc-proto-icon svg { fill: currentColor; stroke: none; }
     .dsc-ui.dsc-session-panel-trigger:hover,
     .dsc-ui.dsc-session-panel-trigger[aria-expanded="true"] {
       background: var(--cx-hover);
       color: var(--cx-text);
     }
     .dsc-ui.dsc-session-panel-trigger:active { background: var(--cx-active); }
     .dsc-ui.dsc-session-panel-trigger[aria-disabled="true"] { opacity: .4; cursor: default; }
     .dsc-session-panel-trigger:focus-visible { outline: 2px solid var(--cx-focus); outline-offset: -2px; }
     body[data-dsh-codex-style][data-dsc-codex-header]
       [data-dsc-header-view-row] > [data-dsc-session-panel-trigger] { order: 1; }
     ```

  3. 删除原 `[data-dsc-session-summary-trigger]` 顺序规则。

- [ ] **Step 2.5 更新 `src/chrome.js` 头部 presenter 锚点与参数名**

  - `viewRowPlan({ contentWidth, actionsWidth, narrow, panelEntryWidth = 0 })`：内部 `entryReserve` 使用 `panelEntryWidth`，返回逻辑不变。
  - `createConversationHeaderPresenter` 中：

    ```js
    const panelEntry = [...tabsRow.children].find(node => node.hasAttribute('data-dsc-session-panel-trigger'));
    const buttonWidth = panelEntry?.getBoundingClientRect().width || 0;
    const panelEntryWidth = buttonWidth > 0
      ? buttonWidth + (parseFloat(getStyle(tabsRow).columnGap) || 6)
      : 0;
    const plan = viewRowPlan({ ..., panelEntryWidth });
    observe(panelEntry);
    ```

- [ ] **Step 2.6 构建并运行验证**

  Run:

  ```bash
  npm run build
  node --test scripts/test-header-tabs.mjs scripts/test-icon-assets.mjs
  node --test --test-name-pattern="native Session panel entry" scripts/test-client.mjs
  ```

  Expected: build 成功；header/icon/入口测试通过。若 Playwright 不可用，浏览器用例需按 skip 原因记录，不得宣称为“通过”。

#### Reason

- 满足需求 2；入口不再拥有面板和数据状态，只委托宿主原生 toggle，消除重复面板、数据订阅和状态分叉。
- 保留入口在视图行右侧的位置和 28px 尺寸，视觉变化最小。
- `pointerdown` 冒泡阻断开与焦点桥接修复 overlay 双触发和隐藏 toggle 的焦点丢失。

#### Risk

- 原生 toggle 被 `display:none` 时 `.focus()` 无效、`.click()` 在部分实现上可能不触发；必须使用视觉隐藏可聚焦桥并验证。
- 若 `sidebarRight` 服务不存在或原生 toggle 未渲染，入口必须静默隐藏，不能退回插件面板。
- `createConversationHeaderPresenter` 依赖 anchor 的尺寸；入口未挂载时 `panelEntryWidth=0`，视图胶囊使用完整宽度，不能崩溃。
- 原生 toggle 晚于插件入口挂载时，必须由 header `MutationObserver` 重新发现并 portal；不能用一次性的 `querySelector`。

#### Verification

- 点击可见入口只触发原生 toggle 一次；`aria-expanded`、`aria-controls` 镜像原生状态；原生 toggle 被移除后入口消失。
- overlay 外部 pointerdown 计数为 0（事件未冒泡到 document）；原生 toggle `.focus()` 后焦点落到可见入口。
- 轨迹视图或无原生 toggle 时无可见入口；`sidebarRight` 缺失不影响主插件加载。
- 头部宽度预留、视图胶囊和窄窗堆叠行为保持。

### Step 3: 将 DSH 原生 Session Panel Codex 化

#### Target

- 文件：`src/style.css`（在文件末部添加独立作用域段）；测试：`scripts/test-theme.mjs`。
- 选择器范围：`body[data-dsh-codex-style] [data-session-panel]` 及稳定子属性；不修改宿主文件。

#### Current Behavior

- 原生面板使用宿主 CSS Module：`--dsw-alias-bg-layer-1`、`--dsw-elevation-panel`、28px 行高、13px 正文、默认圆角；插件仅通过全局 `--dsw-*` 覆盖继承部分颜色。
- 面板几何由宿主固定，不能通过宽度/位置覆盖来改变。

#### Change

- [ ] **Step 3.1 在 `scripts/test-theme.mjs` 添加 CSS 契约断言**

  ```js
  test('native Session Panel is Codex-themed only through stable host attributes', async () => {
    const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
    const css = JSON.parse(bundle.match(/\bconst\s+CSS_TEXT\s*=\s*("(?:\\.|[^"\\])*")\s*;/)[1]);
    assert.match(css, /body\[data-dsh-codex-style\] \[data-session-panel\]\s*\{[^}]*background:\s*var\(--cx-popover-fill\)/);
    assert.match(css, /body\[data-dsh-codex-style\] \[data-session-panel\]\s*\{[^}]*border-radius:\s*var\(--cx-radius-2xl\)/);
    assert.match(css, /\[data-session-panel\] \[data-section-collapse\]\s*\{[^}]*color:\s*var\(--cx-text-3\)/);
    assert.match(css, /\[data-session-panel\] :is\(\[data-session-panel-row\], \[data-activity-row\]\)\s*\{[^}]*min-height:\s*30px/);
    assert.match(css, /\[data-session-panel-row="fold"\]\s*\{[^}]*font:\s*500 12px\/16px/);
    assert.match(css, /\[data-session-panel\]\s*\{[^}]*--dsw-alias-bg-module-platform:\s*color-mix\(/);
    assert.doesNotMatch(css, /\[data-session-panel\][^{}]*\{[^}]*(?:--panel-clear|--panel-edge|--panel-min-width|\bwidth:\s*\d+px|\bmax-height:)/);
  });
  ```

- [ ] **Step 3.2 运行失败测试**

  Run:

  ```bash
  node --test --test-name-pattern="native Session Panel is Codex-themed" scripts/test-theme.mjs
  ```

  Expected: FAIL（尚不存在这些规则）。

- [ ] **Step 3.3 在 `src/style.css` 添加作用域规则**

  在文件末尾追加（保持宿主 `width`、`right/top`、`max-height`、`overflow`、`padding`、`border-right` 滚动条槽、`--panel-*` 变量、空区段隐藏与 `animation` 不动）：

  ```css
  /* 原生 Session Panel：Codex elevated surface + 紧凑行；不改宿主停靠/让位几何与动画。 */
  body[data-dsh-codex-style] [data-session-panel] {
    /* Forge 在 .change 内本地声明 --forge-card-surface: var(--dsw-alias-bg-module-platform)，
       因此必须覆盖其上源令牌，而不是直接覆盖 --forge-card-surface。 */
    --dsw-alias-bg-module-platform: color-mix(in srgb, var(--cx-text) 3%, transparent);
    background: var(--cx-popover-fill);
    color: var(--cx-text);
    border-radius: var(--cx-radius-2xl);
    box-shadow: var(--cx-elevation-menu);
    font-family: var(--cx-font-sans);
  }
  @supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
    body[data-dsh-codex-style] [data-session-panel] {
      background: color-mix(in srgb, var(--cx-popover-fill) 90%, transparent);
      -webkit-backdrop-filter: blur(8px) saturate(1.2);
      backdrop-filter: blur(8px) saturate(1.2);
    }
  }
  @supports (corner-shape: superellipse(1.5)) {
    body[data-dsh-codex-style] [data-session-panel] {
      border-radius: calc(var(--cx-radius-2xl) * 1.25);
      corner-shape: superellipse(1.5);
    }
  }
  body[data-dsh-codex-style] [data-session-panel] [data-session-panel-section] + [data-session-panel-section] {
    box-shadow: inset 0 .5px 0 var(--cx-border-l2);
  }
  body[data-dsh-codex-style] [data-session-panel] [data-section-collapse] {
    color: var(--cx-text-3);
    font: 500 12px/16px var(--cx-font-sans);
  }
  body[data-dsh-codex-style] [data-session-panel] [data-section-collapse]:is(:hover, :focus-visible) {
    color: var(--cx-text-2);
  }
  body[data-dsh-codex-style] [data-session-panel] [data-activity-badge="total"] {
    background: var(--cx-hover);
    color: var(--cx-text-2);
    font-size: 11px;
    line-height: 16px;
  }
  body[data-dsh-codex-style] [data-session-panel] [data-session-panel-grip],
  body[data-dsh-codex-style] [data-session-panel] [data-section-fold-icon] {
    color: var(--cx-text-3);
  }
  body[data-dsh-codex-style] [data-session-panel] :is([data-session-panel-row], [data-activity-row]) {
    min-height: 30px;
    border-radius: var(--cx-radius-lg);
    color: var(--cx-text);
    font: 400 14px/20px var(--cx-font-sans);
  }
  body[data-dsh-codex-style] [data-session-panel] [data-session-panel-row] {
    padding-inline: 8px;
  }
  body[data-dsh-codex-style] [data-session-panel] [data-session-panel-row="fold"] {
    color: var(--cx-text-3);
    font: 500 12px/16px var(--cx-font-sans);
  }
  body[data-dsh-codex-style] [data-session-panel] [data-activity-row] {
    padding: 4px 8px;
  }
  body[data-dsh-codex-style] [data-session-panel] [data-activity-text] {
    font-size: 14px;
    line-height: 20px;
  }
  body[data-dsh-codex-style] [data-session-panel] :is(
    [data-activity-time],
    [data-row-part="detail"],
    [data-row-part="trailing"]
  ) {
    color: var(--cx-text-3);
    font-size: 12px;
    line-height: 18px;
    font-variant-numeric: tabular-nums;
  }
  body[data-dsh-codex-style] [data-session-panel] :is(
    [data-row-part="menu"] button,
    [data-activity-action]
  ) {
    color: var(--cx-text-3);
  }
  body[data-dsh-codex-style] [data-session-panel] [data-row-part="menu"] button:is(:hover, :focus-visible),
  body[data-dsh-codex-style] [data-session-panel] [data-activity-row]:hover [data-activity-action] {
    color: var(--cx-text-2);
  }
  body[data-dsh-codex-style] [data-session-panel] [data-session-panel-row]:has(> button[data-row-part="body"]:focus-visible),
  body[data-dsh-codex-style] [data-session-panel] [data-activity-row]:focus-visible {
    outline: 2px solid var(--cx-focus);
    outline-offset: -2px;
  }
  body[data-dsh-codex-style] [data-session-panel] [data-job-output-panel] {
    color: var(--cx-text-2);
    font-size: 12px;
  }
  body[data-dsh-codex-style] [data-session-panel] [data-job-output-panel] [data-terminal] {
    border: 0.5px solid var(--cx-border-l1);
    border-radius: var(--cx-radius-md);
    background: var(--cx-nested);
  }
  body[data-dsh-codex-style] [data-session-panel-details] {
    gap: 8px;
  }
  body[data-dsh-codex-style] [data-session-panel-details] :is([data-panel-details-status], [data-fact]) {
    color: var(--cx-text-3);
    font-size: 12px;
  }
  ```

- [ ] **Step 3.4 构建并验证**

  Run:

  ```bash
  npm run build
  node --test --test-name-pattern="native Session Panel is Codex-themed" scripts/test-theme.mjs
  ```

  Expected: build 成功；CSS 契约测试 PASS。

#### Reason

- 满足需求 3；仅外观变化，所有状态、停靠/盖层行为、数据与动作仍归 DSH。
- 使用现有 Codex 令牌和稳定 `data-*` 钩子，避免耦合 CSS Module 哈希名。

#### Risk

- 覆盖 `padding`、`border`、`height` 或 dock probe 变量会破坏面板让位与滚动条槽；本步骤只允许改列出的视觉属性。
- 覆盖 `animation` 会导致宿主 `endMotion` 收不到 `animationend`；不得添加 `animation: none` 到面板本身。
- `[data-session-panel-details]` 位于 HoverCard portal，不在 `[data-session-panel]` 内；作用域规则必须独立匹配该属性。
- Forge `.change` 本地声明 `--forge-card-surface: var(--dsw-alias-bg-module-platform)`，所以必须在 `[data-session-panel]` 覆盖 `--dsw-alias-bg-module-platform`，直接写 `--forge-card-surface` 不会生效；Forge `.changeHead` 自身有 36px body 高度，通用 `min-height:30px` 不能把其压缩成 30px（由 body 内容撑开），编码后要核对实际行高与卡片层次。Forge 其余内部部分无稳定属性的卡片只能依赖 `--dsw-*`，不得为未知哈希类名硬编码样式。

#### Verification

- 深浅色下检查面板表面、圆角、边缘、阴影、分区标题、行高、时间/详情字号、Hover/Focus、Forge 卡片和终端输出。
- 宽窗 docked 与窄窗 overlay 的面板宽度、正文/composer 让位、滚动条位置未改变；折叠/拖拽/停止/输出交互正常。
- `prefers-reduced-motion` 下无新增动画，宿主 enter/exit 结束事件仍清理 `data-session-panel-motion`。

### Step 4: 删除左轨；一级导航保留在侧栏；原二级入口改为 Codex 侧边 `更多` 弹窗

#### Target

- 文件：`src/chrome.js`、`src/client.js`、`src/style.css`、`assets/chrome.css`、`assets/tokens.css`、`scripts/test-client.mjs`、`scripts/test-sidebar-pins.mjs`、`scripts/test-theme.mjs`。
- 函数/Component：
  - 新增 `buildSidebarNavigation(...)`、`useSidebarNavigation(ctx, sidebar)`、`SidebarMoreMenu`；
  - 修改 `makeSidebarChrome`、`makeShellChrome`、`createSidebarPresentation`、`openSidebarPinContext`（保留）；
  - 修改 `fitSideMenuPosition` / `Popover`（opt-in 首项对齐）；
  - 删除 `makeNavigationRail`、`useNativeExtensionNavigation`、`useNavigationDirectory`、`openMorePanel`、`MoreMain`、`registerMorePage`、`MORE_PANEL_ID`、`navigationCategoryOf`、`sidebarSectionOf`、`EXTENSION_RAIL_*`。

#### Current Behavior

- 左轨 `.dsc-independent-rail` 有 `首页/定时任务/自定义/扩展/更多`；原生 panellist DOM 被 MutationObserver 搬入轨道。
- 侧栏按 `activePanelId` 切换项目树 / `.dsc-secondary-nav`；`更多` 选中空白 `codex-style-more` 主页面。
- `createSidebarPresentation` 包含 `collapsed + preview` 悬浮预览状态；`makeSidebarChrome` 的搜索/通知/视图菜单都限制 `category === 'home'`。
- `fitSideMenuPosition` 的 `right-start` 分支只用 `box.top` 垂直定位。

#### Change

- [ ] **Step 4.1 写失败测试：导航模型与弹窗定位**

  1. `scripts/test-client.mjs` 删除旧 rail / More / `useNativeExtensionNavigation` 相关测试和 fixture 导出：
     - `moreFixture`、`railFixture` 及 `rail uses...` / `home and scheduled rail items...` / `more entry selects...` 用例（约 2345–2550 行）中旧断言和 `navigationCategoryOf/openMorePanel/registerMorePage/MORE_PANEL_ID/sidebarSectionOf` 用例；
     - `navMeasureBrowser`、`useNativeExtensionNavigation` 浏览器性能/恢复用例，以及 `rail extension slot keeps native row rhythm and collapses when empty`（约 11439–11617 行）；
     - `archiveSettingsBrowser` 中的 `makeNavigationRail` 导出与 `Rail` 渲染（约 6580、6909 行）；保留 `makeSidebarChrome`。
    - 删除或改写仅验证 `sidebar.enter/show/preview` 悬浮侧栏的测试：`search window keeps a floating sidebar open across blur and mask dismissal`（保留 docked 搜索 blur 行为，去掉 collapsed/show 与 `data-mode=floating` 断言）、`sidebar notifications stays interactive in a floating sidebar and fits a narrow viewport`、`floating sidebar holds open command menu and releases on close`、`floating sidebar command menu survives leaving the home rail`（删除，home rail 已不存在）、`floating sidebar Escape dismisses command menu after notification archive cancellation`、`floating sidebar preserves the notification inbox when a command menu closes`、`local geometry reanchors a floating inbox without changing the shell box`（改为 docked inbox 在窗口缩放时重定位或删除）；把 `for (const floating of [false, true])` 改为只保留 docked 场景并重命名，保留 `search / notification / archive / command menu` 在常驻侧栏下的功能覆盖。
    - 从 `archiveSettingsBrowser` 移除 `window.showNotificationPreview = () => sidebar.show('home')` 和不再需要的 `Rail` 条件，改为始终创建 `sidebar.pinMenu = createSidebarPinMenu()`（上下文固定菜单仍需要它）；测试需要可见侧栏时保持 `#archive-frame` 不处于 `data-sidebar-collapsed`（必要时 `removeAttribute('data-sidebar-collapsed')` 后再操作），不再模拟 rail 悬浮预览。
  2. 在 `scripts/test-client.mjs` 新增纯函数测试（通过 `loadClientExports` 暴露 `buildSidebarNavigation, fitSideMenuPosition`）：

     ```js
     test('first-level navigation keeps pinned destinations and moves secondary entries into More', async () => {
       const { buildSidebarNavigation } = await loadClientExports('buildSidebarNavigation');
       const panels = [
         { id: 'plugins', order: 0, label: '插件', available: true },
         { id: 'schedules', order: 10, label: '自动化任务', available: true },
         { id: 'review', order: 20, label: '代码评审', available: true }
       ];
       const actions = [{ options: { id: 'entry-customization' } }];
       const model = buildSidebarNavigation(
         { activePanelId: 'schedules' }, panels,
         { available: true, unpinned: ['review'] }, actions, true
       );
       assert.deepEqual(model.primaryRows.map(row => row.id), ['plugins', 'schedules']);
       assert.deepEqual(model.unpinnedRows.map(row => row.id), ['review']);
       assert.deepEqual(model.moreRows.map(row => row.id), ['review', 'codex-style-skills']);
       assert.equal(model.activePanelId, 'schedules');
       assert.equal(model.hasMore, true);
       assert.equal(model.canPin, true);
       const noPins = buildSidebarNavigation(
         { activePanelId: null }, panels,
         { available: false, unpinned: [] }, actions, false
       );
       assert.deepEqual(noPins.primaryRows.map(row => row.id), ['plugins', 'schedules', 'review']);
       assert.equal(noPins.unpinnedRows.length, 0);
       assert.equal(noPins.moreRows.length, 0);
       assert.equal(noPins.hasMore, true);
     });

     test('fitSideMenuPosition aligns the first menu item with the trigger row and clamps to viewport', async () => {
       const { fitSideMenuPosition } = await loadClientExports('fitSideMenuPosition');
       const side = { left: 0, right: 352, top: 0, bottom: 800 };
       const box = { left: 8, top: 150, right: 328, bottom: 182, height: 32 };
       const aligned = fitSideMenuPosition({
         box, side, width: 184, height: 220, vw: 1280, vh: 800,
         placement: 'right-start', gap: 4, anchorGap: 9,
         alignFirstItem: true, firstItemHeight: 36, panelPaddingTop: 8
       });
       assert.equal(aligned.position, 'fixed');
       assert.equal(aligned.left, 356);
       assert.equal(aligned.top, 140);
       assert.equal(aligned.width, 184);
       const clamped = fitSideMenuPosition({
         box: { ...box, top: 12 }, side, width: 184, height: 220, vw: 1280, vh: 800,
         placement: 'right-start', gap: 4, anchorGap: 9,
         alignFirstItem: true, firstItemHeight: 36, panelPaddingTop: 8
       });
       assert.equal(clamped.top, 8);
     });
     ```

  3. 在 `scripts/test-client.mjs` 添加 `SidebarMoreMenu` 浏览器测试（`clientComponentFixture` 暴露 `SidebarMoreMenu, CSS_TEXT`）：

     ```js
     test('More secondary menu sits beside the sidebar, aligns its first item and keeps pin actions local',
       { skip: modelPickerBrowserSkip }, async t => {
       const { page, errors, consoleErrors, failedRequests } = await clientComponentFixture(t,
         'SidebarMoreMenu, CSS_TEXT', `
     document.body.setAttribute('data-dsc-color-scheme', 'light');
     const style = document.createElement('style'); style.textContent = P.CSS_TEXT; document.head.append(style);
     document.getElementById('fixture').style.cssText = 'position:relative;width:900px;height:760px';
     window.__calls = [];
     function Harness() {
       const [open, setOpen] = React.useState(true);
       const sideRef = React.useRef(null);
       const anchorRef = React.useRef(null);
       const rows = [
         { id: 'review', label: '代码评审', pinnable: true },
         { id: 'codex-style-skills', label: '技能', pinnable: false, skills: true }
       ];
       return h('div', null,
         h('aside', { ref: sideRef, id: 'side', style: { position: 'fixed', left: 0, top: 0, width: 352, height: 760, background: '#fcfcfc' } }),
         h('button', {
           ref: anchorRef, id: 'more-anchor',
           style: { position: 'fixed', left: 8, top: 150, width: 320, height: 32 },
           'aria-haspopup': 'menu', 'aria-expanded': open, onClick: () => setOpen(value => !value)
         }, '更多'),
         open && h(P.SidebarMoreMenu, {
           id: 'fixture-more-menu', anchor: anchorRef, sideAlignRef: sideRef, rows, hasCustomization: true,
           onClose: () => setOpen(false),
           onSelect: id => window.__calls.push(['select', id]),
           onPin: (id, pinned) => window.__calls.push(['pin', id, pinned]),
           onBrowsePlugins: () => window.__calls.push(['browse']),
           onCreatePlugin: () => window.__calls.push(['create'])
         }));
     }
     fixtureModules['react-dom/client'].createRoot(document.getElementById('fixture')).render(h(Harness));
     window.ready = true;
     `);
       await page.waitForSelector('.dsc-sidebar-secondary-menu');
       const geometry = await page.evaluate(() => {
         const side = document.getElementById('side').getBoundingClientRect();
         const anchor = document.getElementById('more-anchor').getBoundingClientRect();
         const menu = document.querySelector('.dsc-sidebar-secondary-menu').getBoundingClientRect();
         const first = document.querySelector('.dsc-sidebar-secondary-menu [role="menuitem"]').getBoundingClientRect();
         const style = getComputedStyle(document.querySelector('.dsc-sidebar-secondary-menu'));
         return { side, anchor, menu, first, paddingTop: parseFloat(style.paddingTop) };
       });
       assert.ok(Math.abs(geometry.menu.left - (geometry.side.right + 4)) <= 1);
       assert.ok(Math.abs(geometry.menu.top -
         (geometry.anchor.top + geometry.anchor.height / 2 - geometry.paddingTop - geometry.first.height / 2)) <= 1);
       assert.ok(Math.abs(geometry.first.height - 36) <= 1);
       await page.locator('.dsc-sidebar-secondary-menu__pin').click();
       assert.deepEqual(await page.evaluate(() => window.__calls), [['pin', 'review', true]]);
       assert.equal(await page.locator('.dsc-sidebar-secondary-menu').count(), 1);
       await page.keyboard.press('Escape');
       await page.waitForSelector('.dsc-sidebar-secondary-menu', { state: 'detached' });
       assert.equal(await page.evaluate(() => document.activeElement?.id), 'more-anchor');
       await page.click('#more-anchor');
       await page.waitForSelector('.dsc-sidebar-secondary-menu');
       await page.locator('.dsc-sidebar-secondary-menu__item').first().click();
       assert.deepEqual(await page.evaluate(() => window.__calls), [['pin', 'review', true], ['select', 'review']]);
       assert.deepEqual([...errors, ...consoleErrors, ...failedRequests], []);
     });
     ```

  4. 更新 `scripts/test-sidebar-pins.mjs`：
     - 保留前三个 `createSidebarPinAdapter` 测试；
     - 删除基于 `makeNavigationRail` / 已固定/未分组渲染的旧 `renderedFixture` 断言与 `makeSidebarChrome` 整树 stub；
     - 把源码抽取改为 `new Script(chrome + '\n({buildSidebarNavigation,openSidebarPinContext})')`（注入 `SKILLS_PANEL_ID: 'codex-style-skills'` 及最小 `h/React/Fragment` stub），新增 `buildSidebarNavigation` 的 pin 分组断言（与上面模型测试互不重复的部分：`sidebar.pins.setPinned` 调用后 unpinned 列表驱动 `unpinnedRows`），保留 `openSidebarPinContext` 对请求 id 和不支持宿主的测试。

- [ ] **Step 4.2 运行失败测试**

  Run:

  ```bash
  node --test --test-name-pattern="first-level navigation|fitSideMenuPosition|More secondary menu|context operation" scripts/test-client.mjs scripts/test-sidebar-pins.mjs
  ```

  Expected: FAIL（新函数/组件尚不存在或旧导出仍存在）。

- [ ] **Step 4.3 修改 `src/client.js`：为 Popover 增加 opt-in 首项对齐**

  1. `fitSideMenuPosition` 参数增加 `alignFirstItem = false, firstItemHeight = 0, panelPaddingTop = 0`：

     ```js
     if (placement === 'right-start') {
       const maxHeight = bottom - inset;
       const left = sideLeft ?? leftClamp(side.right - w);
       const alignedTop = alignFirstItem
         ? box.top + box.height / 2 - panelPaddingTop - (firstItemHeight > 0 ? firstItemHeight / 2 : 0)
         : box.top;
       const top = Math.max(inset, Math.min(alignedTop, bottom - Math.min(height, maxHeight)));
       return { position: 'fixed', left, top, width: w, maxHeight };
     }
     ```

  2. `Popover` 解构参数增加 `alignFirstItem = false`；`place()` 调用处：

     ```js
     const firstItem = alignFirstItem ? panel.querySelector('[role="menuitem"]') : null;
     const panelPaddingTop = alignFirstItem
       ? (parseFloat(getComputedStyle(panel).paddingTop) || 0)
       : 0;
     const firstItemHeight = firstItem?.getBoundingClientRect().height || 0;
     const next = fitSideMenuPosition({
       box, side: sideAlignRef?.current?.getBoundingClientRect() ?? box,
       width, height: panel.scrollHeight + panel.offsetHeight - panel.clientHeight,
       vw: window.innerWidth, vh: window.innerHeight, placement, gap: gap ?? 4, anchorGap,
       alignFirstItem, firstItemHeight, panelPaddingTop
     });
     ```

     将 `alignFirstItem` 加入该 `useLayoutEffect` 依赖数组；默认 `false` 不得改变现有调用。
     现有 `Popover` 已对 anchor 注册 `ResizeObserver`、对 `sideAlignRef` 观察 style 属性并在 window resize/scroll capture 时重新 `place()`；保持这些路径，不另起定位监听。侧栏拖动宽度会改变 `更多` 行的宽度并触发 anchor 观察，弹窗应同步更新 `left/top/width/maxHeight`。

- [ ] **Step 4.4 修改 `src/chrome.js`：导航模型、常驻侧栏与 `更多` 弹窗**

  1. 删除 `MORE_PANEL_ID`、`EXTENSION_RAIL_ROW_HEIGHT/GAP`、`extensionNavigationHeight`、`navigationCategoryOf`、`sidebarSectionOf`、`useNavigationDirectory`、`useNativeExtensionNavigation`、`makeNavigationRail`、`openMorePanel`、`MoreMain`、`registerMorePage`，以及 `makeSidebarChrome` 里的 `ctx.effect(() => registerMorePage(ctx), ...)`。

  2. 新增纯模型函数与 hook：

     ```js
     const MORE_MENU_ID = 'dsc-sidebar-more-menu';

     function buildSidebarNavigation(panel, panels, pins, entryActions, hasSkills) {
       const activePanelId = panel === null || panel === undefined || panel.activePanelId === undefined
         ? null : panel.activePanelId;
       const hasEntryActions = entryActions.length > 0;
       const hasCustomization = entryActions.some(entry => entry.options.id === 'entry-customization');
       const canPin = pins.available && hasEntryActions;
       const available = panels.filter(row => row.available);
       const primaryRows = available.filter(row =>
         row.id === 'plugins' || !canPin || !pins.unpinned.includes(row.id));
       const unpinnedRows = canPin
         ? available.filter(row => row.id !== 'plugins' && pins.unpinned.includes(row.id))
         : [];
       const skillsRow = hasSkills
         ? { id: SKILLS_PANEL_ID, order: 90, label: '技能', available: true }
         : null;
       const moreRows = unpinnedRows.concat(skillsRow ? [skillsRow] : []);
       return {
         activePanelId, primaryRows, unpinnedRows, skillsRow, moreRows,
         hasMore: moreRows.length > 0 || hasCustomization,
         hasEntryActions, hasCustomization, canPin
       };
     }

     function useSidebarNavigation(ctx, sidebar) {
       const panel = useSource(ctx.layout.panelInfo);
       const panels = usePanelDirectory(ctx);
       const pins = useSource(sidebar.pins.store);
       const actionsVersion = useSlotVersion(ctx, ['sidebar.panellist.actions']);
       const mainVersion = useSlotVersion(ctx, ['main']);
       const entryActions = useMemo(() => ctx.slots.entriesOfSlot('sidebar.panellist.actions'), [ctx, actionsVersion]);
       const hasSkills = useMemo(() =>
         ctx.slots.entriesOfSlot('main').some(entry => entry.options.key === SKILLS_PANEL_ID),
       [ctx, mainVersion]);
       return buildSidebarNavigation(panel, panels, pins, entryActions, hasSkills);
     }
     ```

  3. 新增 `SidebarMoreMenu`（复用 `Popover`、`Popover` 的 `role="menu"` 和按键逻辑）：

     ```js
     function SidebarMoreMenu({
       id, anchor, sideAlignRef, rows, activePanelId, hasCustomization, onClose, onSelect, onPin,
       onBrowsePlugins, onCreatePlugin, renderFactorySlot
     }) {
       const iconFor = row => row.id === SKILLS_PANEL_ID
         ? h(Icon, { name: 'skill', size: 16 })
         : row.skills || typeof renderFactorySlot !== 'function'
           ? h(PrototypeIcon, { name: row.id === 'schedules' ? 'siteTasks' : 'sitePlugins', className: 'dsc-site-icon' })
           : renderFactorySlot('sidebar.panel.icon', { id: row.id, size: 16, active: false });
       const choose = action => () => { onClose(); action(); };
       return h(Popover, {
         id, anchor, sideAlignRef,
         placement: 'right-start', fitAnchorViewport: true, alignFirstItem: true,
         gap: 4, width: 184, label: '更多', localKeys: true,
         className: 'dsc-sidebar-secondary-menu', onClose
       },
         rows.map(row => h('div', {
           key: row.id, className: 'dsc-sidebar-secondary-menu__row', 'data-dsc-secondary-item': row.id
         },
           h('button', {
             type: 'button', role: 'menuitem',
             className: 'dsc-sidebar-secondary-menu__item',
             'aria-current': row.id === activePanelId ? 'page' : undefined,
             onClick: choose(() => onSelect(row.id))
           },
             h('span', { className: 'dsc-sidebar-secondary-menu__icon', 'aria-hidden': true }, iconFor(row)),
             h('span', { className: 'dsc-sidebar-secondary-menu__label' }, row.label)),
           row.pinnable && h('button', {
             type: 'button', role: 'menuitem',
             className: 'dsc-sidebar-secondary-menu__pin',
             title: '固定到左侧栏', 'aria-label': '固定“' + row.label + '”到左侧栏', 'aria-pressed': false,
             onClick: event => { event.stopPropagation(); onPin(row.id, true); }
           }, h(Icon, { name: 'pin', size: 16 }))
         )),
         hasCustomization && rows.length > 0 &&
           h('div', { className: 'dsc-sidebar-secondary-menu__separator', role: 'separator' }),
         hasCustomization && h('button', {
           type: 'button', role: 'menuitem', className: 'dsc-sidebar-secondary-menu__item',
           onClick: choose(onBrowsePlugins)
         },
           h('span', { className: 'dsc-sidebar-secondary-menu__icon', 'aria-hidden': true },
             h(PrototypeIcon, { name: 'plugins', className: 'dsc-site-icon' })),
           h('span', { className: 'dsc-sidebar-secondary-menu__label' }, '浏览更多插件')),
         hasCustomization && h('button', {
           type: 'button', role: 'menuitem', className: 'dsc-sidebar-secondary-menu__item',
           onClick: choose(onCreatePlugin)
         },
           h('span', { className: 'dsc-sidebar-secondary-menu__icon', 'aria-hidden': true },
             h(Icon, { name: 'plus', size: 16 })),
           h('span', { className: 'dsc-sidebar-secondary-menu__label' }, '创建你的插件'))
       );
     }
     ```

  4. 改造 `makeSidebarChrome`：
     - 使用 `useSidebarNavigation(ctx, sidebar)` 替代 `useNavigationDirectory` + `category/section`；删除 `lastSection`、`presentation`、`visibleCategory`、`searchVisible`/`viewMenuOpen`/`inboxOpen` 的 `category === 'home'` 条件，只保留 `shown = geometry !== null && !collapsed`（抽屉打开时宿主移除 collapsed 属性，仍为 `shown`）。
     - 增加 `const [moreOpen, setMoreOpen] = useState(false); const moreAnchor = useRef(null); const sidebarRef = useRef(null);`
     - `useEffect(() => { if (!shown || !nav.hasMore) setMoreOpen(false); }, [shown, nav.hasMore]);`
     - 侧栏 `aside` 加 `ref: sidebarRef`；header/新聊天对所有页面常驻：
       ```js
       h('aside', { ref: sidebarRef, className: 'dsc-sidebar', 'aria-label': '项目与对话' },
         h('div', { className: 'dsc-sidebar__header' }, ...品牌/通知/搜索...),
         h('button', {
           type: 'button', className: 'dsc-new-chat dsc-sidebar-row',
           onClick: () => { clearSearch(); run(() => ctx.uiWorkspace.startSession()); }
         }, h(PrototypeIcon, { name: 'siteNewChat', className: 'dsc-site-icon' }), h('span', null, '新聊天')),
         h('nav', { className: 'dsc-sidebar-primary', 'aria-label': '主导航' },
           nav.primaryRows.map(row => {
             const active = row.id === nav.activePanelId;
             return h('button', {
               key: row.id, type: 'button',
               className: 'dsc-sidebar-row' + (active ? ' is-active' : ''),
               'aria-current': active ? 'page' : undefined,
               'data-dsc-sidebar-row': row.id,
               onClick: () => pick(row.id),
               onContextMenu: event => {
                 if (nav.canPin && row.id !== 'plugins') openSidebarPinContext(event, sidebar, row, event.currentTarget);
               },
               onKeyDown: event => {
                 if (nav.canPin && row.id !== 'plugins' && event.key === 'F10' && event.shiftKey) {
                   openSidebarPinContext(event, sidebar, row, event.currentTarget);
                 }
               }
             },
               h('span', { className: 'dsc-sidebar-row__icon', 'aria-hidden': true },
                 row.id === SKILLS_PANEL_ID
                   ? h(Icon, { name: 'skill', size: 16 })
                   : typeof renderFactorySlot === 'function'
                     ? renderFactorySlot('sidebar.panel.icon', { id: row.id, size: 16, active })
                     : h(PrototypeIcon, { name: row.id === 'schedules' ? 'siteTasks' : 'sitePlugins', className: 'dsc-site-icon' })),
               h('span', { className: 'dsc-sidebar-row__label' }, row.label));
           }),
           nav.hasMore && h('button', {
             ref: moreAnchor, type: 'button',
             className: 'dsc-sidebar-row' + (moreOpen ? ' is-active' : ''),
             'aria-haspopup': 'menu', 'aria-expanded': moreOpen,
             'aria-controls': moreOpen ? MORE_MENU_ID : undefined,
             'data-dsc-sidebar-more': '',
             onClick: () => setMoreOpen(value => !value),
             onKeyDown: event => {
               if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
                 event.preventDefault(); setMoreOpen(true);
               }
             }
           },
             h('span', { className: 'dsc-sidebar-row__icon', 'aria-hidden': true },
               h(PrototypeIcon, { name: 'siteMore', className: 'dsc-site-icon' })),
             h('span', { className: 'dsc-sidebar-row__label' }, '更多'))
         ),
         h(ErrorLine, { text: error }),
         h(Tree, { ...原有 props..., active: shown }))
       ```
     - 返回 fragment 增加条件菜单（在 portal shell 外渲染，Popover 自建 portal）：
       ```js
       shown && moreOpen && nav.hasMore && h(SidebarMoreMenu, {
         id: MORE_MENU_ID, anchor: moreAnchor, sideAlignRef: sidebarRef,
         activePanelId: nav.activePanelId,
         rows: nav.moreRows.map(row => ({
           ...row,
           skills: row.id === SKILLS_PANEL_ID,
           pinnable: nav.canPin && row.id !== 'plugins' && row.id !== SKILLS_PANEL_ID
         })),
         hasCustomization: nav.hasCustomization,
         onClose: () => setMoreOpen(false),
         onSelect: id => { setMoreOpen(false); pick(id); },
         onPin: (id, pinned) => run(() => sidebar.pins.setPinned(id, pinned)),
         onBrowsePlugins: () => { setMoreOpen(false); moreAction(() => ctx.pluginNavigation.openList()); },
         onCreatePlugin: () => { setMoreOpen(false); moreAction(() => ctx.uiWorkspace.startSession(undefined, {
           agentPreset: 'cordis',
           prompt: ctx.locale.bind('entryCustomization')('createPrompt.sidebar'),
           whenDraftExists: 'append'
         })); },
         renderFactorySlot
       })
       ```
     - `pick` 改为只 `run(() => ctx.layout.selectPanel(id))`，不调用 `sidebar.hide()`；`moreAction` 不调用 `sidebar.hide()`（侧栏常驻）。
     - `openSearch` 不再因 `collapsed`/`category !== 'home'` 调用 `show`/`pick(null)`；`searchVisible = searchOpen && shown`；`viewMenuOpen = !!viewMenu && canUseViewMenu && shown`；`inboxOpen = notifications && notificationOpen && shown`。保留 `!shown` 时关闭 search/viewMenu/notifications 的清理（`if (!shown) setSearchOpen(false)`、`if (!canUseViewMenu || !shown) setViewMenu(null)`、`if (!shown) closeNotifications()`），只移除 `category === 'home'` 条件和因切页强制关闭的 effect；各浮层继续由自身 Popover/Modal layer 处理外部点击和 Escape。
     - 侧栏 shell 固定为常驻 docked 形态：移除 `key: category`、`data-section`、动态 `aria-label`、`role={mode === 'floating' ? 'dialog' : undefined}` 和 `inset = mode === 'floating' ? 4 : 0`；`shown = geometry !== null && !collapsed`，始终使用 `data-mode="docked"`、`aria-label="项目与对话"` 与 `inset = 0`。`searchVisible` / `viewMenuOpen` / `inboxOpen` 仍保留各自窗口的打开与关闭路径。
     - `createSidebarPresentation` 收敛为 `{ store, setCollapsed, dispose }`：`store = createSnapshotStore({ collapsed: true })`；删除 `preview/show/hide/enter/leave/hold/setCommandMenuOpen` 以及所有 `preview` 分支，不保留空的兼容方法。
     - `makeSidebarChrome` 同步清理：删除 `lastSection`、`presentation`、`visibleCategory`、`insidePointer`、`insideFocus`、`leaveShell`、floating/outside-preview effect、`sidebar.hide()/hold()/leave()/show()` 调用、`onCommandMenuOpenChange` 向 Tree 的传递，以及 `pick`/`moreAction`/新聊天/树导航里的 `sidebar.hide()`。搜索窗口、视图菜单和 `NotificationPanelSeat` 继续使用各自 `Popover`/窗口的 onClose、Escape 与外部点击实现关闭，不依赖侧栏 preview；`makeShellChrome` 只渲染 marker + `Toggle`。
     - 保留 `openSidebarPinContext`、`SidebarPinContextMenu`、`sidebar.pins`、`sidebar.pinMenu`；`openSidebarPinContext` 删除 `sidebar.hide()` 调用，仅保留 preventDefault/stopPropagation + `sidebar.pinMenu.open(...)`；删除 rail 相关标记与 `data-dsc-preview-trigger` 引用。
     - 清理 `src/chrome.js::createFooterActionPresenter`（约 1481–1622 行）中的 rail 遮挡逻辑：删除 `clearMarked`、`syncClear` 及调用、`--dsc-app-footer-clear*` 属性写入和 `doc.querySelector('.dsc-independent-rail')`；保留 `host`/`base` 标记、菜单上方分组定位与焦点恢复。

  5. `makeGearLauncher` / `DesktopUpdateRailButton` / `useHostFooterActions`：
     - 删除 `.dsc-independent-rail` 的 footer clear/ hitblock 逻辑引用；
     - `makeShellChrome` 不再渲染 `Navigation`，但仍渲染 marker + `Toggle` + `SidebarPinContextMenu`（该右键取消固定菜单原来挂在 `makeNavigationRail` 的 portal fragment 中，删除 rail 后必须迁到常驻 shell，否则 `openSidebarPinContext` 打开的菜单没有消费者）；
     - 保持 portal 位置在 body，由 CSS 在无 rail 侧栏展开时贴左下角，折叠时隐藏。

- [ ] **Step 4.5 修改 `src/style.css`、`assets/chrome.css`、`assets/tokens.css`**

  1. `src/style.css` 删除：
     - `body[data-dsh-codex-chrome] [data-dsc-frame] { margin-left: var(--cx-rail-w); ... }`，全屏右栏公式改为 `max-width: max(0px, calc(100vw - var(--dsh-windows-sidebar-width, 0px)))`；
     - `.dsc-independent-rail`、`.dsc-extension-navigation-*`、`[data-dsc-extension-*]`、除 `.dsc-proto-icon svg:is(.dsc-rail__fill-icon, .dsc-rail__plugin-icon)` 外的 `.dsc-rail*` 规则、`.dsc-navigation-error` rail 定位、`.dsc-rail-hitblock`、`[data-dsc-app-footer-clear]`、`.dsc-sidebar-shell[data-mode=floating]`、`.dsc-more-page`、`.dsc-secondary-nav`/`.dsc-secondary-item`/`.dsc-more-*` 旧页面组；
     - `body[data-dsh-codex-chrome]:has(.dsc-desktop-update) .dsc-independent-rail` 相关 padding；旧 light `.dsc-more-page` / floating 规则。
  2. 将现 `.dsc-sidebar .dsc-new-chat` 的公共行规则提升为共享选择器并新增一级导航样式：

     ```css
     .dsc-sidebar :is(.dsc-new-chat, .dsc-sidebar-row) {
       display: flex;
       align-items: center;
       box-sizing: border-box;
       flex: none;
       justify-content: flex-start;
       width: 100%;
       gap: 8px;
       height: 32px;
       padding: 0 8px;
       border-radius: var(--cx-radius-md);
       font-size: 13px;
       font-weight: var(--cx-weight-medium);
       background: transparent;
       color: var(--cx-sidebar-text);
       text-align: left;
       cursor: pointer;
     }
     .dsc-sidebar .dsc-new-chat { margin-bottom: 8px; }
     .dsc-sidebar :is(.dsc-new-chat, .dsc-sidebar-row):hover { background: rgba(255,255,255,.08); }
     .dsc-sidebar-row.is-active,
     .dsc-sidebar-row[aria-expanded="true"] { background: var(--cx-sidebar-selected); color: var(--cx-sidebar-text); }
     .dsc-sidebar-row:focus-visible { outline: 2px solid var(--cx-focus); outline-offset: -2px; }
     .dsc-sidebar-row__icon,
     .dsc-sidebar-row__icon > [data-slot-factory] {
       display: inline-flex; align-items: center; justify-content: center;
       width: 16px; height: 16px; flex: none;
     }
     .dsc-sidebar-row__icon svg { display: block; width: 16px; height: 16px; }
     .dsc-sidebar-row__label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
     .dsc-sidebar-primary {
       display: flex; flex-direction: column; gap: 2px; flex: none;
       margin-bottom: 8px; max-height: min(40vh, 240px);
       overflow-y: auto; scrollbar-width: thin;
     }
     .dsc-sidebar .dsc-workspaces { flex: 1; min-height: 0; }
     body[data-dsh-codex-style][data-dsc-color-scheme="light"]
       :is(.dsc-sidebar .dsc-new-chat:hover, .dsc-sidebar-row:hover) { background: #0000000d; }
     ```

  3. 追加 `更多` 弹窗样式（复用 `.dsc-menu` 既有表面/阴影/层级）：

     ```css
     body[data-dsh-codex-style] .dsc-menu.dsc-sidebar-secondary-menu {
       box-sizing: border-box;
       padding: 8px;
       border-radius: var(--cx-radius-2xl);
       background: var(--cx-popover-fill);
       color: var(--cx-text);
       box-shadow: var(--cx-elevation-menu);
       font: 400 14px/20px var(--cx-font-sans);
       overflow: hidden auto;
       overscroll-behavior: contain;
       -webkit-app-region: no-drag;
     }
     @supports (corner-shape: superellipse(1.5)) {
       body[data-dsh-codex-style] .dsc-menu.dsc-sidebar-secondary-menu {
         border-radius: calc(var(--cx-radius-2xl) * 1.25);
         corner-shape: superellipse(1.5);
       }
     }
     @supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
       body[data-dsh-codex-style] .dsc-menu.dsc-sidebar-secondary-menu {
         background: color-mix(in srgb, var(--cx-popover-fill) 90%, transparent);
         -webkit-backdrop-filter: blur(8px) saturate(1.2);
         backdrop-filter: blur(8px) saturate(1.2);
       }
     }
     .dsc-sidebar-secondary-menu__row { display: flex; align-items: center; gap: 2px; min-width: 0; }
     .dsc-sidebar-secondary-menu__item {
       display: flex; align-items: center; gap: 10px; flex: 1 1 auto;
       min-width: 0; height: 36px; padding: 0 8px; border-radius: var(--cx-radius-lg);
       color: var(--cx-text); background: transparent; font: inherit; text-align: left; white-space: nowrap;
     }
     .dsc-sidebar-secondary-menu__item:hover,
     .dsc-sidebar-secondary-menu__item:focus-visible { background: var(--cx-hover); color: var(--cx-text); }
     .dsc-sidebar-secondary-menu__item:focus-visible { outline: 2px solid var(--cx-focus); outline-offset: -2px; }
     .dsc-sidebar-secondary-menu__item[aria-current="page"] { background: var(--cx-sidebar-selected); }
     .dsc-sidebar-secondary-menu__icon { display: inline-flex; align-items: center; justify-content: center; width: 16px; height: 16px; flex: none; color: var(--cx-text-2); }
     .dsc-sidebar-secondary-menu__icon svg { display: block; width: 16px; height: 16px; }
     .dsc-sidebar-secondary-menu__label { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
     .dsc-ui .dsc-sidebar-secondary-menu__pin {
       display: inline-flex; align-items: center; justify-content: center; flex: none;
       width: 28px; height: 28px; padding: 0; border: 0; border-radius: var(--cx-radius-sm);
       background: transparent; color: var(--cx-text-3);
     }
     .dsc-sidebar-secondary-menu__pin:hover,
     .dsc-sidebar-secondary-menu__pin:focus-visible { background: var(--cx-hover); color: var(--cx-text); }
     .dsc-sidebar-secondary-menu__separator { height: 1px; margin: 5px 4px; background: var(--cx-border-l2); }
     ```

  4. 齿轮/更新按钮与侧栏底部：

     ```css
     body[data-dsh-codex-chrome] .dsc-gear-launcher { left: 12px; bottom: 12px; }
     body[data-dsh-codex-chrome] .dsc-desktop-update-launcher { left: 12px; bottom: 52px; }
     body[data-dsh-codex-chrome]:has([data-dsc-frame][data-sidebar-collapsed])
       :is(.dsc-gear-launcher, .dsc-desktop-update-launcher) { display: none; }
     .dsc-sidebar .dsc-tree-scroll { padding-bottom: 44px; }
     body[data-dsh-codex-chrome]:has(.dsc-desktop-update) .dsc-sidebar .dsc-tree-scroll { padding-bottom: 88px; }
     ```

     Light 主题的 `.dsc-sidebar .dsc-tree-scroll` 滚动条、已有 `.dsc-sidebar-shell[data-mode=docked] > .dsc-sidebar` 背景保留。

  5. `assets/chrome.css` 删除 `.rail`、`.rail__spacer`、`.rail__item`、`.rail__item--active`、`.rail__plugin-icon` 及其 light 规则；保留 `.sidebar`、`.brand`、`.new-chat` 基类。`src/style.css` 中删除 rail 布局/悬停/提示规则时，保留 `.dsc-proto-icon svg:is(.dsc-rail__fill-icon, .dsc-rail__plugin-icon)` 的填充规则，因为保留的 legacy SVG 资产仍带这两个类。

  6. `assets/tokens.css` 删除 `--cx-rail-w: 52px;`（确认 `rg -- '--cx-rail-w' src assets` 无引用）。

  7. 更新 `scripts/test-theme.mjs`：
     - 删除 `.dsc-rail__item::after`、`[data-dsc-extension-glyph] svg` 与 `.dsc-independent-rail` 断言；把 `docked sidebar and Windows caption share a shell-only fill with the rail` 改名为无 rail 的 docked sidebar 断言，并保留 docked 侧栏/Windows caption 取色断言；
     - 移除 `floating` 相关断言；
     - 增加：
       ```js
       assert.doesNotMatch(css, /\.dsc-independent-rail|\.dsc-secondary-nav|\.dsc-more-page/);
       assert.match(css, /\.dsc-sidebar-primary\s*\{[^}]*display:\s*flex/);
       assert.match(css, /\.dsc-sidebar :is\(\.dsc-new-chat, \.dsc-sidebar-row\)\s*\{[^}]*height:\s*32px/);
       assert.match(css, /\.dsc-menu\.dsc-sidebar-secondary-menu\s*\{[^}]*padding:\s*8px/);
       assert.match(css, /\.dsc-sidebar-secondary-menu__item\s*\{[^}]*gap:\s*10px[^}]*height:\s*36px/);
       assert.match(css, /\.dsc-sidebar-secondary-menu__pin\s*\{[^}]*width:\s*28px/);
       ```

- [ ] **Step 4.6 构建并验证**

  Run:

  ```bash
  npm run build
  node --test scripts/test-sidebar-pins.mjs scripts/test-theme.mjs
  node --test --test-name-pattern="first-level navigation|fitSideMenuPosition|More secondary menu" scripts/test-client.mjs
  ```

  Expected: 通过。浏览器测试若因环境缺 Playwright/Chromium skip，必须记录为未验证，不得当作 PASS。

#### Reason

- 满足修正后的需求 4：删除左轨和旧二级侧栏，但保留一级导航；二级入口以 Codex 图一的右侧弹窗呈现。
- 保持 `sidebar-pins.js` 对宿主真实 pin 状态的单一来源，避免新状态；使用 `Popover` 复用 Portal、碰撞/翻转、外部点击和键盘语义。

#### Risk

- 映射差异：旧合成一级 `首页/自定义/定时任务` 不再出现；以宿主真实目的地 `插件/自动化任务/代码评审` + `更多` 为一级导航。若需保留旧合成一级项，必须在 Coding 前调整本计划。
- 已固定面板不在 `更多` 弹窗重复；取消固定后进入弹窗，固定后回到一级。这与旧 `moreRows` 同时列已固定/未固定不同。
- `更多` 弹窗没有 DSH 的「自定义边栏」功能页；底部分隔区只保留现有插件动作。
- 弹窗宽度固定 184px 时超长第三方标签会省略；必须保留 `title` 或无障碍标签，不改变一级行布局。
- first-item 对齐依赖 `Popover` 测量第一项高度；首项未挂载或 `alignFirstItem=false` 必须回退现有 `box.top`，不能影响其他 Popover。
- 侧栏折叠、窗口缩放、侧栏滚动时弹窗必须关闭/重定位；`sideAlignRef` 的 rect 与 Portal 不能错位。

#### Verification

- 无 `.dsc-independent-rail` / `.dsc-secondary-nav` / `.dsc-more-page`；侧栏常驻一级导航 + 项目树。
- 一级项图标来自 `sidebar.panel.icon` Factory；第三方扩展替换/卸载后列表和图标同步；pin/unpin 后主列表与 More 行实时移动。
- 弹窗位于侧栏右边界外约 4px；第一项中心对齐 `更多` 行中心；菜单项高 36px、宽 184px、内边距 8px；靠近底边/窄窗时夹取或滚动，不溢出视口。
- 点击 `更多` 不切换主面板；展开态 `更多` 行高亮；点击菜单项关闭并导航；pin 按钮不关闭菜单；Escape 关闭并回焦 `更多`；外部点击关闭。

### Step 5: 文档、构建产物与完整回归收口

#### Target

- 文件：`README.md`、`CHANGELOG.md`、`lib/client.js`、`lib/session-summary.js`（由 build 生成）。
- 命令/门禁：完整 `npm run build`、`npm test`、定向浏览器测试；更新 `Changed Files Tracking` 和 `Execution Log`。

#### Current Behavior

- README 仍描述插件摘要面板、默认展开、左轨与二级侧栏；CHANGELOG `Unreleased` 未包含本次四项改动。
- 构建产物仍包含旧摘要和左轨代码。

#### Change

- [ ] **Step 5.1 更新 README.md**
  - 删除/改写「会话摘要（默认展开）」整段为「原生会话面板入口与 Codex 样式」：右上入口打开 DSH 原生 Session Panel；原生面板按 Codex 规范配色/排版；旧 `/session-summary` 仅兼容。
  - 更新顶部现状说明与「主题界面（主模块）」：左轨已删除；一级导航保留于主侧栏；`更多` 打开 Codex 风格右侧弹窗；未固定面板、`技能`、浏览/创建插件位于弹窗；入口使用宿主图标工厂、pin 使用宿主状态。
  - 更新「包含的组件」说明：会话摘要不再作为默认可选组件。
  - 不升版本号、不改安装说明中的 0.6.0 归档描述，除非用户另行授权发布。
- [ ] **Step 5.2 更新 CHANGELOG.md `## Unreleased`**
  - 删除插件摘要面板；入口改指 DSH 原生 Session Panel（含 overlay 防双触发与焦点桥）。
  - 原生 Session Panel Codex 化（表面/行/详情/Forge Alpha 表面/终端）。
  - 删除左轨与空白 More 页；一级导航常驻侧栏；`更多` 改为 Codex 右侧弹窗（位置、首项对齐、键盘与 pin）。
  - 旧 `/session-summary` 作为兼容空入口说明。
- [ ] **Step 5.3 最终构建与完整回归**

  Run:

  ```bash
  npm run build
  node --test scripts/test-retirement.mjs scripts/test-install.mjs scripts/test-icon-assets.mjs scripts/test-theme.mjs scripts/test-header-tabs.mjs scripts/test-sidebar-pins.mjs
  npm test
  ```

  浏览器测试按仓库环境设置 `DSH_ASAR` 和 Playwright 路径；若当前机器缺少浏览器，记录 skip 原因并在真实 DSH ASAR 夹具上单独补跑。

- [ ] **Step 5.4 核对生成物与工作树**

  Run:

  ```bash
  git status --short
  git diff --stat
  ```

  Expected: 仅出现 `Changed Files Tracking` 中列出的文件；`lib/client.js`、`lib/session-summary.js` 来自本次 `npm run build`，没有手工改动或额外文件。

#### Reason

- 保证文档与实现一致、生成物可复现，并把四项改动放进仓库既有测试/构建门禁。

#### Risk

- `npm test` 中既有失败可能来自环境（缺少 Edge/Playwright 或宿主 rc.3 差异）；必须先记录基线，区分既有失败与本次回归。
- README 版本号与归档说明不能因本次未发布工作区修改而误导；只更新功能现状与兼容说明。

#### Verification

- `npm run build` 成功、`npm test` 结果与基线比较无新增失败；浏览器用例在可用环境全部通过。
- README/CHANGELOG 不再把已删除的插件摘要面板或左轨描述为现有功能。
- 工作树只包含计划内文件。

---

## 4. Changed Files Tracking

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-18-codex-native-session-panel-and-sidebar-more-menu-implementation-plan.md` | Add | 本 Implementation Plan 执行文档；自检修正与最终执行记录 |
| `src/session-summary.js` | Delete | 删除插件摘要面板、数据投影、订阅与入口实现 |
| `src/session-summary.css` | Delete | 删除插件摘要面板与入口样式 |
| `src/session-summary.mjs` | Modify | 更新为已退役的兼容空 Host 注释 |
| `locale/session-summary/zh.json` | Modify | 收缩为兼容 meta，移除摘要 UI 文案 |
| `locale/session-summary/en.json` | Modify | 收缩为兼容 meta，移除摘要 UI 文案 |
| `src/body.js` | Modify | 移除 `/session-summary` 特殊挂载与 `summaryDefaultOpen` |
| `cordis.patch.yml` | Modify | 移除 `codex-style-session-summary` 默认组件行 |
| `src/header.js` | Modify | 新增原生 Session Panel 入口与可选 `sidebarRight` 注册 |
| `src/header.css` | Modify | 原生 toggle 视觉隐藏/焦点桥、入口样式与视图行顺序 |
| `src/chrome.js` | Modify | 更名 header 锚点；删除左轨/二级侧栏/More 空白页；实现一级导航与 `更多` 弹窗；调整齿轮/footer |
| `src/client.js` | Modify | `fitSideMenuPosition`/`Popover` 增加 opt-in 首项对齐 |
| `src/style.css` | Modify | 删除轨道/旧二级侧栏/frame 偏移；新增一级导航、More 弹窗、原生 Session Panel Codex 样式与底部定位 |
| `assets/chrome.css` | Modify | 删除已无消费者的 `.rail*` 基类规则 |
| `assets/tokens.css` | Modify | 移除不再使用的 `--cx-rail-w` |
| `scripts/build.mjs` | Modify | 停止打包摘要 JS/CSS/locale；保留空 Host 构建产物 |
| `scripts/test-client.mjs` | Modify | 删除摘要/左轨/旧扩展导航与浮动预览用例；新增原生入口、导航模型、首项对齐与 More 弹窗测试；更新常驻侧栏/通知/排序/页脚断言 |
| `scripts/test-sidebar-pins.mjs` | Modify | 保留适配器测试，改掉旧 rail/More 渲染断言 |
| `scripts/test-theme.mjs` | Modify | 删除 rail/floating/summary 断言，新增一级导航/More 弹窗/原生 Panel CSS 契约 |
| `scripts/test-header-tabs.mjs` | Modify | 更新 `panelEntryWidth`、原生面板入口锚点、隐藏桥接断言 |
| `scripts/test-icon-assets.mjs` | Modify | 摘要图标引用改检查 `src/header.js`；更新无填充图标变体的源码断言 |
| `scripts/test-install.mjs` | Modify | 断言摘要不再是默认组件，兼容导出/文件仍保留 |
| `scripts/test-retirement.mjs` | Modify | 断言摘要实现不再进入 bundle、兼容入口仍可解析 |
| `scripts/fixtures/local-rendering.mjs` | Modify | 模拟组件清单移除 `session-summary` |
| `README.md` | Modify | 更新摘要入口、原生面板、侧栏一级导航/More 弹窗与组件说明 |
| `CHANGELOG.md` | Modify | `Unreleased` 记录四项变更与兼容说明 |
| `lib/client.js` | Modify | 由 `npm run build` 生成的客户端 bundle |
| `lib/session-summary.js` | Modify | 由 `npm run build` 生成的兼容空 Host 文件 |

## 5. Verification Checklist

### 主流程验证

- [ ] 插件摘要面板已删除：页面无 `.dsc-session-summary`、无插件摘要 Popover/数据订阅；默认组件清单无 `codex-style-session-summary`。
- [ ] 视图行右侧入口点击只触发原生 `[data-session-panel-toggle]` 一次；原生 Session Panel 打开/关闭；`aria-expanded`、`aria-controls` 与宿主同步。
- [ ] 原生 toggle 不存在、轨迹视图不可用或 `sidebarRight` 缺失时入口隐藏/禁用，不出现插件摘要或假入口。
- [ ] 无 `.dsc-independent-rail`、`.dsc-secondary-nav`、`.dsc-more-page`；`[data-dsc-frame]` 左边距为 0，侧栏全宽布局正常。
- [ ] 主侧栏常驻显示品牌/通知/搜索 + 新聊天 + 一级导航（`插件`、已固定的 `自动化任务`/`代码评审`/第三方扩展） + 项目/会话树；切换主面板不替换侧栏。
- [ ] 一级导航行使用新聊天同款行高/内边距/图标间距；图标由公开 `sidebar.panel.icon` Factory 渲染；`aria-current="page"` 正确。
- [ ] `更多` 行点击只打开弹窗、不切换主面板；展开时保持高亮；弹窗含未固定面板、`技能`、分隔线、「浏览更多插件」「创建你的插件」；不重复已固定面板。
- [ ] 弹窗桌面位置：左缘在侧栏右边界外约 4px；第一项菜单中心与 `更多` 行中心垂直对齐（约 36px 行 + 8px 内边距时，弹窗顶部比 32px 触发行顶部高约 10px）；宽度约 184px。
- [ ] 弹窗样式：90% elevated surface + 支持时 blur、0.5px 边缘、`--cx-elevation-menu` 阴影、16px→20px squircle 圆角、8px 内边距、36px 菜单行、16px 图标、10px 间距、14px 文本、10px 行圆角、Alpha hover、分隔线、28px 固定按钮；深/浅主题均对齐 Codex。
- [ ] 原生 Session Panel 深/浅主题表面、圆角、描边、阴影、分区头、30px 行、14px 正文、12px 时间/副文案、Focus、Forge Alpha 表面、终端输出与 Codex 对齐；宿主宽度/让位/滚动条槽/动画未变。

### 关联流程验证

- [ ] 一级行右键 / `Shift+F10` 取消固定后，该行进入 `更多` 弹窗；弹窗行尾固定按钮将其移回一级且不关闭弹窗、不触发页面跳转；宿主 `sidebar-pins.js` 仍是唯一状态源。
- [ ] 弹窗键盘：Enter/Space/ArrowRight 打开，ArrowDown/Up/Home/End 遍历，Escape 关闭并回焦 `更多`，Tab 不把焦点留在已卸载节点，外部 pointerdown 关闭；点击菜单项关闭后导航。
- [ ] overlay 模式下点击 Session Panel 入口不发生“先关闭再重开”；原生 toggle 程序聚焦后焦点转到可见入口；侧栏折叠/展开后焦点和 `tabindex` 正确恢复。
- [ ] 搜索窗口、通知收件箱、视图选项菜单、项目/会话上下文菜单、归档确认、工作区选择器在任意一级面板下均可打开/关闭/回焦。
- [ ] 齿轮设置菜单、DSH 更新按钮、宿主 `sidebar.footer.action` 分组不再依赖 rail；展开时位于侧栏底部且不遮住树最后一行；折叠/抽屉态隐藏或保持可达。
- [ ] 全屏右栏宽度公式、Windows 标题栏/圆角/拖拽热区、导航子模块前进后退与标题栏切换键位置无回归；侧栏宽度拖动/默认值不变。

### 边界情况验证

- [ ] 0/1/20+ 个扩展面板、长标签、同名不同 ID、panellist 无对应 main、无 `sidebar.panellist.actions`、无 pin API、无 `技能` main、第三方图标 Factory 迟注册/替换/卸载。
- [ ] 全部面板未固定、全部已固定、仅 `plugins`、无 `更多` 内容时不渲染 `更多`、旧 profile 含摘要行时仍可启动/卸载。
- [ ] 弹窗靠近视口顶部/底部/右侧、窄窗、侧栏拖到 264/420px、窗口缩放、侧栏滚动、侧栏折叠/恢复、抽屉开关；弹窗夹取、滚动或关闭且不越界。
- [ ] 原生 Session Panel 在 docked/overlay、长内容、Forge/Jobs/Subagent 行、终端展开、hover details、减少动效、页面隐藏/恢复、会话切换、连接 reset、插件卸载时表现与清理正常。
- [ ] 插件禁用/卸载后：header 原生 toggle 恢复可见，无 `.dsc-*` 样式/监听器/Portal 残留，宿主原生面板仍由宿主控制。

### Test

- [ ] 先记录改动前 `npm test` 基线（区分环境 skip/fail）。
- [ ] 定向测试：
  ```bash
  node --test scripts/test-retirement.mjs scripts/test-install.mjs scripts/test-icon-assets.mjs scripts/test-theme.mjs scripts/test-header-tabs.mjs scripts/test-sidebar-pins.mjs
  node --test --test-name-pattern="native Session panel entry|first-level navigation|fitSideMenuPosition|More secondary menu|context operation" scripts/test-client.mjs
  ```
- [ ] 完整测试：`npm test`（设置 `DSH_ASAR=D:/Program Files/DeepSeekHarness/resources/app.asar` 和可用 Playwright 路径）；结果与基线比较无新增失败。
- [ ] 浏览器测试覆盖深/浅色、1280×820、宽窗 docked、窄窗 overlay、100%/125% 缩放、减少动效、侧栏折叠/抽屉、真实 DSH ASAR；如环境缺浏览器，明确记录 skip 并在真实宿主补验。

### Build

- [ ] `npm run build` 成功，`lib/client.js` 通过 build 内 `new Script(output)` 语法检查。
- [ ] `lib/client.js` 不含 `SESSION_SUMMARY_CSS_TEXT`、`SESSION_SUMMARY_MESSAGES`、`mountCodexSessionSummary`、`dsc-session-summary`、`makeNavigationRail`、`useNativeExtensionNavigation`、`dsc-independent-rail`。
- [ ] `lib/session-summary.js` 仍作为空 Host 兼容文件生成；`lib/client.js`/`lib/session-summary.js` 只由构建更新。

### Lint

- [ ] 仓库 `package.json` 当前没有 lint 脚本；不新增 lint 配置/工具。执行时以现有构建/测试与人工 diff 审查为准，并在结果中明确“无 lint 脚本可运行”。

### Typecheck

- [ ] 仓库 `package.json` 当前没有 typecheck 脚本，代码为 JavaScript + CSS；以 `npm run build` 的 `vm.Script` 语法校验与 `npm test` 覆盖。执行时明确记录无独立 typecheck 门禁。

## Execution Log

### 2026-12-18 · Step 1

- 新增 `scripts/test-retirement.mjs` 摘要退役断言，并更新 `scripts/test-install.mjs` 默认组件与 package identity 断言；首次运行确认失败。
- 删除 `src/session-summary.js`、`src/session-summary.css`；移除 `src/body.js` 的 `/session-summary` 特殊挂载与 `summaryDefaultOpen`；移除 `cordis.patch.yml` 默认摘要行；将 `src/session-summary.mjs` 与 `locale/session-summary/{zh,en}.json` 收缩为兼容空入口/meta；`scripts/build.mjs` 停止打包摘要 JS/CSS/locale，继续输出 `lib/session-summary.js`。
- 清理 `scripts/test-client.mjs` 的摘要测试/fixture、`scripts/test-icon-assets.mjs`、`scripts/test-theme.mjs` 与 `scripts/fixtures/local-rendering.mjs` 引用。退役 bundle 标记使用面板专属 `dsc-summary-section`（`dsc-session-summary` 在 Step 2 前仍会命中 `data-dsc-session-summary-trigger`）。
- 验证：`npm run build` 通过；`node --test scripts/test-retirement.mjs scripts/test-install.mjs scripts/test-icon-assets.mjs scripts/test-theme.mjs` = 123 pass / 0 fail / 1 skip。

### 2026-12-18 · Step 2

- 先更新 `scripts/test-header-tabs.mjs`、`scripts/test-icon-assets.mjs` 与 `scripts/test-client.mjs` 原生入口浏览器测试，确认失败。
- 新增 `makeNativeSessionPanelEntry(scope)`：主会话 `sidebarRight.mounted` 匹配时，通过 MutationObserver 发现同一主 header 的 `[data-session-panel-toggle]` 并 portal 28px 入口到 `[data-dsc-header-view-row]`；点击只转发原生 toggle 一次；`onPointerDown` 阻断 overlay 外部关闭监听；视觉隐藏 1px 原生 toggle 并将聚焦重定向到可见入口；镜像 `aria-expanded`/`aria-controls`/`aria-disabled`/`disabled`。
- 更新 `src/header.css` 的隐藏桥接与入口样式；`src/chrome.js` 的 `viewRowPlan` 与 presenter 改用 `panelEntryWidth` / `[data-dsc-session-panel-trigger]`。
- 验证：`npm run build` 通过；header/icon 测试 22/22 pass；设置 `DSH_ASAR` 后 `node --test --test-name-pattern="native Session panel entry" scripts/test-client.mjs` = 1 pass。

### 2026-12-18 · Step 3

- 在 `scripts/test-theme.mjs` 增加原生 Session Panel CSS 契约测试，先确认失败。
- 在 `src/style.css` 末尾增加作用域样式：Codex elevated surface/blur、圆角/阴影、分区标题、30px 行、14px 正文/12px 次要信息、fold 12px 弱化样式、Hover/Focus、Forge 上源令牌 `--dsw-alias-bg-module-platform`、终端输出与 HoverCard 详情；未覆盖宿主宽度/定位/`max-height`/滚动条槽/`--panel-*`/动画。
- 验证：`npm run build` 通过；`node --test --test-name-pattern="native Session Panel is Codex-themed" scripts/test-theme.mjs` = 1 pass。

### 2026-12-18 · Step 4

- 扩展 `scripts/test-client.mjs` 导航模型与 `fitSideMenuPosition` 纯函数测试、`SidebarMoreMenu` 浏览器测试；重写 `scripts/test-sidebar-pins.mjs` 为 pin 分组模型与 context operation 测试；移除旧 rail/More/扩展导航用例并改写浮动预览用例为常驻侧栏场景。
- `src/client.js`：`fitSideMenuPosition` 与 `Popover` 增加 opt-in `alignFirstItem`，首项中心对齐触发行并保持原有菜单默认定位。
- `src/chrome.js`：新增 `buildSidebarNavigation`、`useSidebarNavigation`、`SidebarMoreMenu`；`makeSidebarChrome` 改为常驻侧栏 + 一级导航 + 更多弹窗，品牌/通知/搜索/新聊天/项目树不再按页面替换；删除 `makeNavigationRail`、`useNativeExtensionNavigation`、`useNavigationDirectory`、`openMorePanel`、`MoreMain`、`registerMorePage`、`MORE_PANEL_ID`、`navigationCategoryOf`、`sidebarSectionOf`、`EXTENSION_RAIL_*` 与浮动 preview API；`makeShellChrome` 继续挂载 `SidebarPinContextMenu`；清理 footer presenter 的 rail clear/hitblock 逻辑；保留通知面板 window blur 关闭行为且不依赖 preview。
- `src/style.css` / `assets/chrome.css` / `assets/tokens.css`：删除 frame 左缩进、独立轨、扩展导航锚点、浮动侧栏、旧二级导航/More 页面与 footer rail 规则；新增共享侧栏行、primary nav、More 弹窗、底部齿轮/更新按钮定位与折叠隐藏；保留 legacy proto icon fill 规则与 `--cx-rail-w` 移除。
- 验证：`npm run build` 通过；`node --test scripts/test-sidebar-pins.mjs scripts/test-theme.mjs` = 46/46 pass；`DSH_ASAR=... node --test --test-name-pattern="first-level navigation|fitSideMenuPosition|More secondary menu" scripts/test-client.mjs` = 3/3 pass；改写后的 archive/sidebar 浏览器用例 9/9 pass；同步更新 `scripts/test-icon-assets.mjs` 的无填充图标源码断言。

### 2026-12-18 · Step 5

- 更新 `README.md`（摘要入口、原生面板、侧栏一级导航/More、技能页位置、包含组件）与 `CHANGELOG.md` 的 `Unreleased`（四项变更与旧 `/session-summary` 兼容说明），未升版本号。
- 最终构建：`npm run build` 成功（`lib/client.js` 1,032,636 bytes；`lib/session-summary.js` 为空 Host 兼容文件）；bundle 与源码静态检查无 `SESSION_SUMMARY_CSS_TEXT`、`SESSION_SUMMARY_MESSAGES`、`mountCodexSessionSummary`、`dsc-session-summary`、`dsc-summary-section`、`dsc-independent-rail`、`dsc-secondary-nav`、`dsc-more-page`、`makeNavigationRail`、`useNativeExtensionNavigation`；`--cx-rail-w` 已移除。
- 定向回归：`node --test scripts/test-retirement.mjs scripts/test-install.mjs scripts/test-icon-assets.mjs scripts/test-theme.mjs scripts/test-header-tabs.mjs scripts/test-sidebar-pins.mjs` = 138 pass / 0 fail / 1 skip；8 个 presentation/footer/native-entry/navigation/More 定向用例 = 8/8 pass。
- 完整回归：`DSH_ASAR=D:/Program Files/DeepSeekHarness/resources/app.asar DSC_PLAYWRIGHT_PATH=... npm test` = 742 tests / 695 pass / 47 fail / 0 skip。47 个失败均为环境/宿主机基线：27 个 `test-body-smoothing` 因本机无 Playwright `msedge` 浏览器；20 个既有 host window/geometry/signature/settings/hero 用例因已安装宿主为 `0.3.0-rc.3` 而测试仍按 `0.3.0-rc.2` 门禁/几何断言。本计划新增与修改的测试无失败。
- Lint / Typecheck：`package.json` 无 `lint` 与 `typecheck` 脚本，按仓库现状以 build 内 `vm.Script` 语法校验 + 测试为准。
- 工作树备注：执行期间观察到外部自动提交 `247907a`、`3a1c89c`（非本代理执行）；自动提交还带入一份非本任务计划文件 `docs/plans/2026-12-18-codex-session-switch-style-equivalence-implementation-plan.md`，未修改。本任务实际修改文件见 `Changed Files Tracking`。

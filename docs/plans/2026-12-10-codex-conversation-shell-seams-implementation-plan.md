# Implementation Plan

**主题：** 对齐 Codex 桌面端的应用菜单栏接缝、会话画布与组件形状  
**基线：** 仓库 `main@1215d12` · 插件 0.5.10 · Windows DSH 0.2.2-rc.5  
**状态：** 计划和下方测试夹具调整均已批准；执行前检查中，未修改源码或测试。  
**执行方式：** 审批后加载 Superpowers 的 `executing-plans` 与 `test-driven-development`，按步骤完成红—绿验证并更新本文。先核对基线和工作树，保留用户的已有改动。

## 1. Goal

- **独立去掉两条横线。** Windows 窗口最上方「文件 / 编辑 / 视图 / 帮助」到应用主体之间，任何主页面都没有横贯描边；主会话标题栏到聊天正文之间也没有硬线和新增间隙。活动聊天内容滚入上沿时自然淡出。
- **恢复会话画布轮廓。** 左栏展开时，圆角属于中央画布；静止不画分隔线，悬停和拖拽仍有提示。右栏正常分屏不产生圆角缝。
- **按用途统一组件。** 消除视图胶囊内部短分隔线及助手行内代码的可见描边，校准用户气泡和带工具栏的 Markdown 代码卡；保留输入框、选择器、真实面板、披露行及焦点反馈的功能性细边。
- **验收标准：** 浅色、深色及跟随系统均通过；会话、任务、技能页的应用菜单栏接缝分别通过；输入、滚动、视图、拖拽及窗口控件行为与基线一致。Windows 同缩放截图对照图一验收本次形状与接缝，不以全应用的功能、品牌及字体像素相同为目标。
- **不包含：** 重做导航或会话布局、改变主题全局调色、替换图标、引入依赖或 CSS 框架、接管宿主状态、改安装配置、发布或修改日常 DSH profile。仅执行计划中的 CSS 与回归验证。

## 2. Current Understanding

| 路径或组件 | 当前调用、状态与绘制来源 | 修改范围 |
| --- | --- | --- |
| `scripts/build.mjs` → `src/client.js:2590–2678` | 构建把令牌、外壳、主 CSS 拼入 `CSS_TEXT`，顶部、正文各有 CSS 字符串。插件启用时注入 CSS；宿主主题快照和 `theme/change` 驱动 `data-dsc-color-scheme`。卸载清理 CSS 与标记。 | 保持构建、主题、注入生命周期不变。 |
| `src/chrome.js:430–449,663–699` → `src/style.css:556–582,1416–1459` | DSH `AppFrame` 持有列宽、开合、右栏全屏及 `DragHandle` 指针捕获；插件经 `shell.overlay` 找到直接子列并标记。插件 `frame::after` 的整圈阴影从标题栏下沿开始绘制，左拖拽柄的 `::after` 常驻着色。宿主 Windows 中央列本有左上角，插件旧规则将它置零。 | 只改共享外壳上沿和会话画布的绘制。保留 `frame::before`、标题栏取色、真正的拖拽节点及已有裁剪。 |
| `src/header.js`、`src/chrome.js:742–971` → `src/header.css` | DSH `ConversationHeader` 具有 `0.5px border-bottom`。宿主决定选中/固定/溢出视图。插件经 `conversation.header.leading` 挂载 presenter，为有会话操作的 header 和 tab 添加标记、测量宽度；摘要也读取视图行标记。 | 扁平化顶栏接缝、移除分段装饰；不改变标记、胶囊几何、焦点、菜单或测量逻辑。 |
| 宿主 `ConversationMainPanel / ConversationContent` → `src/body.css` | 会话根发布 `data-phase`，聊天内容有 `data-conversation-content`、`data-content-phase` 及 `data-conversation-scroll`。slot 包装元素是 `display: contents` 但仍在 DOM 内。助手行内代码边线来自宿主 Markdown CSS；气泡和代码卡分别有 `data-message-bubble`、`.md-code-block`。代码卡标题和正文使用 `--dsl-code-block-border-radius`。 | 仅装饰；继续由 DSH 持有消息、选中视图、滚动跟随、Composer、Markdown、代码操作，插件原有正文折叠不变。 |

**参考顺序：** 用户图一用于 Windows 实机观感；原应用 [app-initial.css](https://codex-design.beacon.host/app/app-initial.css) 用于核对机制（`MainContentTopFade` 同色渐隐约 16px；Windows 默认画布上左角使用 `--radius-lg`）；[设计指南](https://codex-design.beacon.host/design.md)、[tokens](https://codex-design.beacon.host/tokens.json)、[组件图库](https://codex-design.beacon.host/components/) 和 [实机对照](https://codex-design.beacon.host/audit/) 用于确定组件档位与功能性边界。展示站的 demo 描边不是 Windows 截图的验收标准。图二约 y=40 的应用外壳线和约 y=112 的会话标题线属于两个绘制层，不可用一条全局规则一起遮盖。

## 3. Implementation Steps

每步先添加有针对性的测试并确认在旧样式下因目标差异而失败，再改对应 CSS、构建并确认通过。各段代码是审批后的执行内容，不在本阶段写入源码。在仓库根配置下文的测试环境。

### Step 1 — 移除应用菜单栏下方的共享横线

#### Target

- `src/style.css:1416–1459`：Windows `[data-dsc-frame]::before/::after` 外壳区域，只改 `::after` 的绘制与旧注释。
- `scripts/test-client.mjs`：复用 `headerOpticalBrowser(t)`，补共享外壳 fixture 和用例 `conversation surfaces: Windows app menu seam`。

#### Current Behavior

`::after` 在 `--dsh-windows-titlebar-height` 下沿起笔，`inset box-shadow` 零偏移导致应用主体上方有一条横贯线。它和会话标题底边无关。

#### Change

- [ ] 在 `headerOpticalBrowser` 返回的隔离测试页添加会话外壳场景。原 fixture 的 `#fixture` React 挂载点仍保留，给它加 `data-slot="conversation.header"` 和 `display:contents` 后放进以下会话根。用 `loadClientExports('BODY_CSS_TEXT')` 注入独立正文样式，给 body 加 `data-dsc-codex-body`。用 `page.evaluate` 拼装下述测试 DOM；原来不使用新场景的光学对齐用例不变。

```html
<div id="surface-frame" data-dsc-frame data-rightbar-collapsed
     style="position:relative;display:grid;grid-template-columns:352px minmax(0,1fr);padding-top:40px">
  <aside data-dsc-sidebar-column></aside>
  <div id="surface-center" data-dsc-center-column style="overflow:hidden">
    <div id="surface-panel">
      <div data-slot="main" style="display:contents">
        <div data-slot="main.conversation" style="display:contents">
          <div id="surface-root" data-phase="active">
            <!-- 移入现有 #fixture，作为 conversation.header 的 slot 包装 -->
            <div id="surface-content" data-conversation-content data-content-phase="active" style="position:relative">
              <div data-slot="conversation.hero.frame" style="display:contents">
                <div id="surface-scroll" data-conversation-scroll style="max-height:112px;overflow-y:auto">
                  <div data-slot="conversation.session" style="display:contents">
                    <div data-slot="conversation.view" style="display:contents">
                      <div id="surface-flow" data-chat-flow>
                        <button id="surface-probe" type="button" style="display:block">命中测试</button>
                        <div data-chat-flow-kind="assistant-step" data-chat-group-part="response" class="_markdown_13jw0_5">
                          <code id="surface-inline">code</code>
                          <div class="md-code-block" id="surface-code">
                            <div><div data-code-block-banner style="border-top-left-radius:var(--dsl-code-block-border-radius,10px)">代码工具栏</div></div>
                            <div data-code-block-content><pre><code id="surface-pre">fenced code</code></pre></div>
                          </div>
                        </div>
                        <div id="surface-bubble-probe" data-message-bubble>气泡测试</div>
                        <div class="_markdown_13jw0_5"><code id="surface-outside">非助手正文</code></div>
                        <div style="height:300px"></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
  <div id="surface-handle" data-side="sidebar"
       style="position:absolute;top:40px;bottom:0;left:348px;width:8px"></div>
</div>
```

  `html` 增加 `data-windows-titlebar`；`body` 增加 `data-dsh-codex-chrome`。原 header 和产物 CSS 来自现有 fixture，ASAR 的宿主 hash 只出现在 fixture 中，不进入生产 CSS。

- [ ] 首个用例分别在启用和移除主会话标记时读 frame 的 `::after`；模拟全局面板使用 `#surface-panel[data-global-panel]`，同时将 `main.conversation` slot 改为 `main.fixture-global`。浅色、深色均断言会话态 `content === 'none'`，全局态 `boxShadow !== 'none'` 且 `clipPath` 从 `inset(1px` 开始。另断言 frame 的 `::before` 填色不被删除。
- [ ] 保留既有共享 `::after` 的 inset、0.667px 侧底阴影、圆角、层级及 `pointer-events`，将以下声明加到该规则并紧接其后添加会话规则：

```css
/* 加在原 [data-dsc-frame]::after 内：不让亚像素阴影的上沿进入可绘制区域。 */
clip-path: inset(1px 0 0);

html[data-windows-titlebar] body[data-dsh-codex-chrome]
  [data-dsc-frame]:has(> [data-dsc-center-column] > :not([data-global-panel]) [data-slot="main.conversation"] > [data-phase])::after {
  content: none;
}
```

#### Reason

用共享规则覆盖任务、技能等非聊天页面，不依赖会话是否挂载；在会话页由中央画布本身表达边界。裁切只用于装饰伪元素，不用不透明盖层盖住真实内容。非会话页其余三边保持旧观感。

#### Risk

标题栏取色、拖动区和窗口按钮与描边同处外壳，但由不同节点绘制；不得动 `::before` 或 caption 探针规则。1 CSS px 的裁切要在 100% 与 150% 缩放分别检查，确保不残留发灰的横贯线。

#### Verification

- [ ] 运行 `node --test --test-name-pattern='Windows app menu seam' scripts/test-client.mjs`：旧 CSS 因仍绘制上沿失败；构建后目标用例通过且未跳过。
- [ ] Windows 两主题截取会话、任务、技能三页菜单栏下沿；中间平坦区域不出现连续描边。点击菜单与最小化、最大化、关闭按钮，在无需登录的测试窗口验证拖动区域仍有效。

### Step 2 — 移除会话顶栏底边并衔接聊天正文

#### Target

- `src/header.css:5,37–75`：宿主活动会话 header、聊天上沿和插件视图胶囊。
- `scripts/test-client.mjs`：用例 `conversation surfaces: native header and chat fade`。

#### Current Behavior

宿主 header 底边在活动场景仍可见；插件没有改变它。下方滚动区已有独立的 Composer 底部过渡。胶囊内两套颜色规则绘制短竖线。

#### Change

- [ ] 用原宿主 header 和 Step 1 测试 DOM 验证：`getComputedStyle(header).borderBottomColor` 为透明且 `borderBottomWidth` 仍为非零（保留宿主占位，不用关闭整个顶栏重绘来比较高度）；对 `#surface-content::before` 断言高度 `16px`、`linear-gradient`、`pointer-events:none`；胶囊第二个 tab 的 `::before` 不生成。对 `#surface-probe` 取渐隐覆盖范围内的坐标，通过 `elementFromPoint` 判断仍可点击。移去 `#surface-flow[data-chat-flow]`、切换 `data-phase` 与 `data-content-phase` 为 hero/settling、禁用 `setFixtureHeader(false)` 时应不生成渐隐；样式关闭后真实 header 的原生底边恢复。
- [ ] 给实际 header 局部设置透明底边，保持原有占位；给活动主聊天的正文容器添加不拦截指针的顶部伪元素。通过 HTML 层级锚定宿主主会话；不依赖标题字串、译文、可见 tab 数或内部 hash。

```css
body[data-dsh-codex-style][data-dsc-codex-header]
  [data-slot="main.conversation"] > [data-phase="active"] > [data-slot="conversation.header"]
  > header[data-window-drag]:has(> [data-conversation-header-leading]) {
  border-bottom-color: transparent;
}
body[data-dsh-codex-style][data-dsc-codex-header]
  [data-slot="main.conversation"] > [data-phase="active"]
  > [data-conversation-content][data-content-phase="active"]:has(
    [data-conversation-scroll] > [data-slot="conversation.session"] [data-slot="conversation.view"]
    [data-chat-flow]:not([data-conversation-content] [data-conversation-content] *)
  )::before {
  content: '';
  position: absolute;
  inset: 0 0 auto;
  height: var(--cx-space-4, 16px);
  z-index: 1;
  pointer-events: none;
  background: linear-gradient(to bottom, var(--dsw-alias-bg-base, var(--cx-surface)), transparent);
}
```

- [ ] 删除现有 `[data-dsc-view-switch] > [role="tab"] + [role="tab"]::before` 的通用和浅色声明。保留选中滑块的 `[data-dsc-view-switch]::before`、tab 的焦点和所有布局规则。

#### Reason

宿主聊天区已有顶部留白，绝对定位渐隐只影响滚过上沿的像素，不需要新增监听或跟踪滚动状态。使用同一宿主画布色，避免浅深切换的接缝色差。分段选中依然由滑块和文本色表达。

#### Risk

不能给滚动容器加 mask、改变 overflow 或提升整个 header 的层级。吸顶代码工具栏和浮层可能有自己的堆叠上下文，必须在重叠时确认可见、可点；若现有锚点不能安全区分嵌入或第三方视图，先按 Plan Adjustment 停止，不扩写 JS。

#### Verification

- [ ] 运行 `node --test --test-name-pattern='native header and chat fade' scripts/test-client.mjs`：修改前底边或渐隐断言红，修改后绿。跑 `node --test scripts/test-header-tabs.mjs` 检查测宽、独立行与卸载。
- [ ] 实机验证滚动顶部、正文穿过上沿、回到底部和轨迹切换。验证窄窗、标题栏拖动、第三方视图、摘要、代码复制和键盘焦点无回归。

### Step 3 — 恢复中央会话画布圆角并移除静止竖线

#### Target

- `src/style.css:556–572,1443–1459`：Windows `[data-dsc-center-column]` 和 frame 直属 `[data-side="sidebar"]::after`。
- `scripts/test-client.mjs`：用例 `conversation surfaces: Windows canvas and resize handle`。

#### Current Behavior

有左栏时中央列被插件清成直角，部分外侧角只在侧栏收起时补齐。左拖拽柄的常驻线挡住本应由两块底色形成的接缝；实际鼠标热区由宿主 8px 拖拽节点提供。

#### Change

- [ ] 在 fixture 中先断言：Windows 主会话左上、左下使用同档正半径；收起右栏时右上、右下匹配左角，打开时两右角不圆；拖拽柄 box 宽仍是 8px，静止的 `::after` 透明，`:hover` 和 `data-dragging` 时有颜色。对比全局面板和无 Windows 标记时的计算样式不应用新增规则。
- [ ] 在原外壳区域追加以下规则。现有普通外壳的左右角、全屏右栏宽度约束及 DOM 裁剪规则不动。更新旧注释，说明「会话中央列直角」只代表旧默认，不再是会话目标。

```css
html[data-windows-titlebar] body[data-dsh-codex-chrome] [data-dsc-frame]
  > [data-dsc-center-column]:has(> :not([data-global-panel]) [data-slot="main.conversation"] > [data-phase]) {
  border-top-left-radius: var(--dsc-conversation-canvas-radius, var(--cx-radius-lg));
  border-bottom-left-radius: var(--dsc-conversation-canvas-radius, var(--cx-radius-lg));
}
html[data-windows-titlebar] body[data-dsh-codex-chrome] [data-dsc-frame][data-rightbar-collapsed]
  > [data-dsc-center-column]:has(> :not([data-global-panel]) [data-slot="main.conversation"] > [data-phase]) {
  border-top-right-radius: var(--dsc-conversation-canvas-radius, var(--cx-radius-lg));
  border-bottom-right-radius: var(--dsc-conversation-canvas-radius, var(--cx-radius-lg));
}
@supports (corner-shape: superellipse(1.5)) {
  html[data-windows-titlebar] body[data-dsh-codex-chrome] [data-dsc-frame] > [data-dsc-center-column] {
    --dsc-conversation-canvas-radius: calc(var(--cx-radius-lg) * 1.25);
  }
}
html[data-windows-titlebar] body[data-dsh-codex-chrome]
  [data-dsc-frame]:has(> [data-dsc-center-column] > :not([data-global-panel]) [data-slot="main.conversation"] > [data-phase])
  > [data-side="sidebar"]:not(:hover, [data-dragging])::after {
  background-color: transparent;
}
```

#### Reason

中央列本身有实色背景和宿主裁剪，在该层设半径才能让下方位于同一列的 header 和正文一起形成圆角，不用额外包裹或修改网格。仅隐藏休止时的装饰，不减少用户可拖的范围或交互反馈。

#### Risk

右栏开合动画与浮动侧栏不属于中央列；不可为凑圆角调全局 `overflow`、`isolation` 或固定层 `z-index`。CSS 支持值是裁剪目标的起点，需与图一同缩放验证，不用 macOS demo 的边框推断实际半径。

#### Verification

- [ ] 运行 `node --test --test-name-pattern='Windows canvas and resize handle' scripts/test-client.mjs`：修改前左角与静止线断言红，修改后绿。
- [ ] Windows 两主题验证左栏展开、收起、悬浮与拉宽，确认存储或会话切换后的宽度行为不变。验证右栏关闭、普通分屏、全屏及回退，确认真实分栏仍可拖。

### Step 4 — 收敛正文描边与圆角

#### Target

- `src/body.css`：主会话助手行内代码、用户气泡、带工具栏的标准 Markdown fence；不改 `src/body.js`。
- `scripts/test-client.mjs`：用例 `conversation surfaces: Markdown and bubble`。

#### Current Behavior

宿主行内代码通过底色和半像素边框分隔，并使用宿主小圆角；气泡和代码卡已有圆角，但档位各异。fence 外壳、sticky banner 与 pre 共同读取代码块半径变量。

#### Change

- [ ] 用 Step 1 fixture 断言：插件启用后 `#surface-inline` 描边透明、边框宽度不变、半径 `4px`；气泡和代码卡外壳半径同为 `CSS.supports('corner-shape: superellipse(1.5)') ? '20px' : '16px'`；引用 fence 的 `--dsl-code-block-border-radius` 的测试 banner，其计算左上角等于同档（不直接把 calc 字符串与 px 比较）；普通 `pre > code` 和 `#surface-outside` 启停前后不变。用宿主 Markdown 回归及实机检查 banner 和代码正文四角，不以 fixture 的假 toolbar 代替 sticky 层实际验收。
- [ ] 在正文样式的表面规则处加入以下代码；只复用现有令牌，不改变小代码标签行盒、代码配色、焦点、滚动或复制按钮。

```css
body[data-dsh-codex-style][data-dsc-codex-body]
  [data-slot="main.conversation"] > [data-phase="active"] > [data-conversation-content][data-content-phase="active"] {
  --dsc-conversation-card-radius: var(--cx-radius-2xl, 16px);
}
@supports (corner-shape: superellipse(1.5)) {
  body[data-dsh-codex-style][data-dsc-codex-body]
    [data-slot="main.conversation"] > [data-phase="active"] > [data-conversation-content][data-content-phase="active"] {
    --dsc-conversation-card-radius: calc(var(--cx-radius-2xl, 16px) * 1.25);
  }
}
body[data-dsh-codex-style][data-dsc-codex-body]
  [data-slot="main.conversation"] > [data-phase="active"] > [data-conversation-content][data-content-phase="active"]
  [data-chat-group-part="response"] code:not(pre *, .md-code-block *, [data-conversation-content] [data-conversation-content] *) {
  border-color: transparent;
  border-radius: var(--cx-radius-xs, 4px);
}
body[data-dsh-codex-style][data-dsc-codex-body]
  [data-slot="main.conversation"] > [data-phase="active"] > [data-conversation-content][data-content-phase="active"]
  :is([data-message-bubble], [data-chat-group-part="response"] .md-code-block:has(> [data-code-block-content]):has(> * > [data-code-block-banner])):not([data-conversation-content] [data-conversation-content] *) {
  border-radius: var(--dsc-conversation-card-radius);
}
body[data-dsh-codex-style][data-dsc-codex-body]
  [data-slot="main.conversation"] > [data-phase="active"] > [data-conversation-content][data-content-phase="active"]
  [data-chat-group-part="response"] .md-code-block:has(> [data-code-block-content]):has(> * > [data-code-block-banner]):not([data-conversation-content] [data-conversation-content] *) {
  --dsl-code-block-border-radius: var(--dsc-conversation-card-radius);
}
```

#### Reason

仅处理在参考里靠底色和圆角识别的表面。保留代码行盒尺寸，可避免在流式更新时改变换行与滚动；带工具栏的卡作为一个连续表面，而不是重写各内部子组件。真实输出卡、折叠线与浮层仍有需要的边缘。

#### Risk

避免把会话正文选择器扩散到技能、设置、嵌入会话、Diff、终端或插件预览。若真实 banner 角形或透明度和外卡不一致，先对照真实 ASAR 样式和截图，不靠全局改 `--dsw-radius-*` 或额外裁剪解决。

#### Verification

- [ ] 运行 `node --test --test-name-pattern='Markdown and bubble' scripts/test-client.mjs`：旧 CSS 因行内描边和半径差异失败；构建后通过。
- [ ] 运行 `node --test scripts/test-body-markdown.mjs scripts/test-body-message-fold.mjs`，检查原流式掩码、显示/展开长消息，实机验证代码复制和换行；确认附件、输出卡、Diff 仍具原有边缘和操作。

## 4. Changed Files Tracking

下表记录本次实际变更；`lib/client.js` 是构建产物。

| File | Action | Reason |
| ---- | ------ | ------ |
| docs/plans/2026-12-10-codex-conversation-shell-seams-implementation-plan.md | Update | 记录已批准的主题夹具调整、实改文件、步骤日志与验证限制。 |
| src/style.css | Modify | 会话页移除共享横线、恢复画布圆角并隐藏静止拖拽装饰。 |
| src/header.css | Modify | 隐藏宿主会话标题底边、加入聊天上沿渐隐并移除胶囊内分隔线。 |
| src/body.css | Modify | 统一气泡及标准带工具栏代码卡圆角，并隐藏助手行内代码描边。 |
| scripts/test-client.mjs | Modify | 加真实 DSH 主题的表面 fixture、四项回归与 sticky fence 交互断言。 |
| lib/client.js | Regenerated | `npm run build` 自动生成的插件包；未手工修改。 |


## 5. Verification Checklist

**命令环境（审批后，在真实 Git 仓库根执行）：**

```powershell
$env:DSH_ASAR = 'D:/Program Files/DeepSeekHarness/resources/app.asar'
$env:DSC_PLAYWRIGHT_PATH = Join-Path $HOME '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'
$env:DSH_BROWSER_EXECUTABLE = node -p "require(process.env.DSC_PLAYWRIGHT_PATH).chromium.executablePath()"
$env:DSC_BROWSER_CHANNEL = 'chrome'
$env:FOLD_BUNDLE = '1'
$env:DSH_BODY_BUNDLE = Join-Path (Get-Location) 'lib/client.js'
Test-Path $env:DSH_ASAR
Test-Path $env:DSH_BROWSER_EXECUTABLE
```

两项路径检查都应为 `True`。先在旧 CSS 构建一次作为红灯基线；每步改 CSS 后再构建确认绿灯。缺少依赖或版本不符时记录原因，不把跳过当作通过，不安装或更新宿主。

- [ ] **主流程 1：** 浅、深两色下，对话、任务、技能页面的应用菜单栏下方无横贯边线；Windows 控件、菜单与拖动仍正常。
- [ ] **主流程 2：** 同一会话在顶部、正文滚过上沿、到底三个时刻均无会话标题底边；中间时刻有自然柔边；无额外占位。
- [ ] **主流程 3：** 同窗口尺寸、100%/150% 缩放与图一比较；左侧接缝不以描边分割会话，中央画布可见圆角，气泡和代码卡体现一致的容器圆角。
- [ ] **关联：** 左栏开合、悬浮、手动拖宽；右栏关闭、分屏、全屏；长标题、窄窗、第三方视图溢出、摘要浮层。检查高对比/键盘焦点、吸顶代码操作可读可点、回到底部和 Composer。
- [ ] **边界：** hero、settling、轨迹、嵌入子会话、切换全局页面、禁用再启用插件、Web/macOS 外壳不串样、跟随系统主题切换。记录无法实机覆盖的环境。
- [ ] **Build：** `npm run build` 退出码 0。
- [ ] **Test：** `node --test --test-name-pattern='conversation surfaces:' scripts/test-client.mjs` 的四个目标用例通过且不跳过；`npm test` 无失败，确认宿主标题、正文、卡片和布局相关回归确实执行，记录跳过项。
- [ ] **Lint：** `package.json` 无 lint 脚本，标为不适用；执行 `git diff --check` 查补丁空白错误，不把它当作 lint。
- [ ] **Typecheck：** `package.json` 无 typecheck，且本次不改类型接口，标为不适用；不要将构建成功等同于类型检查。

## Plan Adjustment

### 已确认：为会话表面测试加载真实宿主主题

- **原计划：** 复用 `headerOpticalBrowser(t)`，验证原生标题栏的描边由可见变为透明、宽度不变，并验证行内代码的描边同样只改变颜色。
- **新发现：** 该夹具未加载 DSH 主题。用本机 DSH 0.2.2-rc.5 样式复现时，缺失 `--dsw-alias-border-l3` 使原生标题栏边宽在改前改后都为 0；补齐真实主题后，才可验证非零的边宽和颜色差异。行内代码还需要 `--dsw-alias-border-l1`。
- **为什么调整：** 确保红灯来自旧版的可见描边，而不是测试环境漏载令牌；绿灯须同时证明描边消失且原尺寸保留。
- **新增修改范围：** 无新增文件。只在已经列入计划的 `scripts/test-client.mjs` 里为新夹具用例复用 `readHostThemeSheets(asar)`，加载 `design-platform.css` 等宿主样式；深色同时切换宿主 `data-ds-dark-theme` 与插件 `data-dsc-color-scheme`，原有光学校验夹具保持原样。Step 2 和 Step 4 先确认原生对应边宽非零且颜色不透明，再运行原定红灯、绿灯验证。生产 CSS、选择器、验收目标和 Step 顺序不变。

如发现其他基线、DOM 或范围冲突，暂停源码修改，另记原计划、新发现、理由和新增范围，再等批准。

## Execution Log

已按顺序完成四步；测试 fixture 每步均先在旧 CSS 下观察预期失败，再修改 CSS、构建并观察通过。

### Step 1 Completed
- **Modified:** `src/style.css`、`scripts/test-client.mjs`。
- **Changes:** 会话主页面取消应用菜单下沿伪边；非会话页保留共享外壳边界，保留标题栏取色和拖动。
- **Verification:** `Windows app menu seam` 旧样式断言失败，修改后浅/深两主题以及 tasks/skills 场景通过；构建通过。

### Step 2 Completed
- **Modified:** `src/header.css`、`scripts/test-client.mjs`。
- **Changes:** header 保留边宽但边色透明；活动聊天顶部增加 16px 不拦截操作的同色渐隐；移除胶囊内竖线。
- **Verification:** 真实宿主浅/深主题 header 描边红—绿；渐隐高度、渐变、点击穿透、hero/settling/非聊天/禁用插件、tab 装饰断言通过；标题 tab 相关回归通过。

### Step 3 Completed
- **Modified:** `src/style.css`、`scripts/test-client.mjs`。
- **Changes:** 会话中央画布使用设计半径；非会话/全局面板规则不变；拖拽柄静止透明。
- **Verification:** 旧直角红灯后通过浅/深主题、分栏开合、8px 热区、静止/悬停/拖动、全局面板和无 Windows 标记断言。

### Step 4 Completed
- **Modified:** `src/body.css`、`scripts/test-client.mjs`。
- **Changes:** 助手行内代码的边色透明且保留边宽和 4px 小角；用户气泡、标准带工具栏代码卡和 fence 的 sticky banner/pre 统一容器半径。
- **Verification:** 旧行内边框红灯后通过浅/深主题断言；使用宿主 rc.5 fence CSS 类、sticky banner 与可点按钮检查边角/行为。`node --test --test-name-pattern='conversation surfaces:' scripts/test-client.mjs`：4/4 通过，0 跳过；相关 header 回归 1/1 通过。

### 全量验证与限制
- `npm run build`：退出码 0。`git diff --check`：通过。正文流式/长消息折叠与标题测试：12/12 通过，0 跳过。
- 有界全套命令 `node --test --test-timeout=45000 scripts/test-*.mjs`：测试框架汇总 568 项、566 通过、1 失败、1 取消、0 跳过。已知失败：现有 summary host request 测试超时 45 秒；取消项之后的 Codex queue 测试因 fixture `Unexpected end of input` 失败。它们不在本次 CSS 表面用例内；未将全套标记为通过。
- **未覆盖：** 无 Windows DSH 实机画面/100% 与 150% 缩放；截图在约 1500×700 隔离浏览器 fixture。未实测系统原生拖动、按钮、完整 toolbar 的真实 fence 输出布局。已审查 fixture 使用 rc.5 的 sticky fence 类和真实主题，且点按按钮成功，但不能替代实机截图。
- Lint/typecheck：仓库未提供对应 npm 脚本；`git diff --check` 已执行。
- 无其他源码或配置改动；未提交、推送、发布或更改日常 DSH profile。

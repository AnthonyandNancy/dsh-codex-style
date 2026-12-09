# Implementation Plan

- **主题：** 将输入框上方的排队消息条还原为图二的 Codex 桌面样式
- **状态：** 初版已合入；Step 5 已实施，定向回归和隔离浅色桌面取样通过。全量回归仍有一项正文折叠失败，日常登录态和原版深色同尺度对照待验。
- **调查基线：** `codex/codex-design-five-fixes` @ `e3c6e67`；DSH `0.2.2-rc.5`；路径相对于内层 Git 仓库。
- **执行方式：** 批准后按 Superpowers `executing-plans` 与 `test-driven-development` 顺序执行。先验证失败，再写最小实现并验证通过。
- **技术栈：** 现有 React/Cordis、DSH session slot、CSS、Node.js ≥20、`node:test` 和现有 Playwright/Chromium 夹具。

## 1. Goal

- **目标：** 复刻图二排队消息条的外观与操作布局：队列/跟进标记、紧凑单行预览、可选附件或状态，右侧依次为「弯箭头＋引导 / 删除 / …」，编辑入口移入右对齐的更多菜单。队列条与当前输入卡同轴、略窄、下沿贴合；浅深主题及窄窗均可用。
- **不包含：** 不复制 Codex 的侧聊、队列策略开关、拖拽排序、重试或额外预览弹窗；不改 DSH 的排队、插话、快捷键、折叠、附件权限、消息投影和正文回显；不更换通用输入卡、Todo、Goal、Forge 或摘要组件。不新增依赖、不导入原版 CSS、不分发原版图标。
- **成功标准：** 相同缩放、DPI 和输入卡宽度下，图二的可见行高、两侧内收、接缝、文字与图标位置能通过截图和边界测量对照；键盘可打开菜单进入原有行内编辑。引导、删除、保存、取消和错误反馈保持宿主语义。空、单条、多条、待确认、附件、只读及会话切换无交互回归；插件停用或宿主不兼容时原生队列可用。

## 2. Current Understanding

- **入口与根因：** DSH `ConversationRoot` 在输入卡前渲染会话级列表槽 `conversation.input.dock`；`QueueDock` 是 `id: 'queue' / order: 20`，同槽有 Todo `0`、可选 Forge `5`、Goal `10`。宿主先按 ID 取优先级数值最小的注册，再按 `order` 排序。`src/style.css:40–60` 只给宿主队列换表面和按钮密度，无法把独立编辑按钮移进真正的菜单。用同 ID 替换展示，不新增 dock 条目，不改宿主节点。
- **读取链：** `useProjection('inbox')['next-turn']` 和 `useSession(s => s.pendingSubmissions)` → 排除已进入正文的 `source.rpcId`，再排除队列已接收的乐观回显 → 已接收行、待确认行。空队列不渲染，单条直接显示，多条默认折叠；忙碌或编辑期间保持展开。仅保留视图局部状态，宿主仍是队列数据源。
- **动作链：** 原生 `queueDockEntry.inject(sessionId)` 提供会话级 `updateQueue / notify / loadImage`；renderer 提供 `useSession / useProjection / renderFactorySlot / t`。`updateQueue(id, action)` → 会话服务 → `session.updateQueue` → inbox；`steer` 只允许已接收的 `next-turn` 消息在 agent 运行时插话。普通会话和 continuable 子会话可写，其它子会话只读。空草稿 `Cmd/Ctrl+Enter` 走独立的 composer 批量引导路径；正文消费 `next-step` 和非队列提交回显，不由 dock 推送。
- **宿主兼容边界：** 核对安装包 `dsh-client-ui-conversation/lib/client.js`（`QueueDock / queueDockEntry`）、`dsh-client-ui-renderer/lib/client.js`（`SlotRegistry / StrictSessionEntry`）、`dsh-api-session-controller/lib/{client,index}.js` 和 `dsh-client-ui-chat/lib/client.js`。`slots.inject` 跟踪槽位声明，不保证原生条目已经注册；用 `entries / subscribe` 协调晚到。`StoredEntry.inject` 和 `locale` 在条目顶层，不能从 `options` 读；由 renderer 用正确的 session binding 调用。该版本非 chain 渲染错误会报告并退出当前注册竞选；实际原生回退需在宿主夹具中验证。
- **视觉证据：** 依次用用户图二、Windows Codex `26.1120.6357.0` 的队列行和附着轨道（`808817.69fbe0905c.js`、`132120.d6732d81a5.js`、`0757cb59ee50.css`），以及设计站 [design.md](https://codex-design.beacon.host/design.md)、[CSS](https://codex-design.beacon.host/codex-design.css)、[Queued message row](https://codex-design.beacon.host/app-markup.json) 对照。图二量得的是约 32 截图像素可见高度、左右各内收约 14 截图像素；这些是同尺度校准的起点，不等同固定 CSS 像素。`icon-2xs` 默认 14px 且可被令牌覆盖。设计站画廊的项目条不是目标队列。
- **待审修改范围：** 新增 `src/queue.js`；修改 `src/client.js`、`scripts/build.mjs`、`src/style.css`、`assets/icons.json`、`scripts/test-client.mjs`、`scripts/test-theme.mjs`、`scripts/test-icon-assets.mjs`；构建生成 `lib/client.js`；维护本文。`src/todo.js`、`src/sidebar-pins.js`、`src/chrome.js`、`src/body.js`、`src/session-summary.js`、`assets/tokens.css`、`THIRD_PARTY_NOTICES.md` 只作对照，不修改。现有未跟踪计划不动。

## 3. Implementation Steps

**执行门禁：** 先等用户批准；批准后核对 `git status --short --branch`、`git log -1 --oneline` 和本计划文件范围，遵守适用的仓库指令。只改列出的文件；原计划不成立、影响扩大或需要额外文件时先报告并暂停，获批后再更新 `Plan Adjustment`。每完成一步报告验证结果，结束时按实际 diff 一次更新 `Changed Files Tracking`。此计划不提交、不合并、不发布。

### Step 1

#### Target

`src/queue.js::mountCodexQueue(ctx)`、`src/client.js::apply(ctx)`、`scripts/build.mjs` 的客户端源拼接、`scripts/test-client.mjs` 的真实 Cordis 注册夹具。

#### Current Behavior

主客户端已经独立注册 Todo 的同 ID 展示，但没有队列覆盖。队列只能由宿主注册；如果在槽位声明时只扫描一次，会错过晚到的原生队列。

#### Change

- [x] 仿照 Todo 注册测试，新增 `Codex queue registration preserves the native fallback`。用现有 `loadClientExports` 从真实 bundle 读取 `apply` 与新 mount 函数，复用 Cordis `Context / Service`。夹具按真实 `StoredEntry` 分开记录 `options`、顶层 `locale` 和 `inject`；`subscribe` 对原生和覆盖增删均发布变更。先断言无原生条目时不注册；放入兼容条目后断言同 ID、`order: 20`、优先级更低且只注册一次。再删掉原生、切换新原生、注入不兼容的条目、清理插件范围，断言不会留下覆盖或改变同槽兄弟。
- [x] 先运行 `node --test --test-name-pattern="Codex queue registration" scripts/test-client.mjs`；预期因真实 bundle 未挂载 queue 而失败，不接受夹具错误造成的假红。
- [x] 加入独立的客户端注入，复用 Todo 的服务边界。构建脚本在读 `todo.js` 后读取 `queue.js`，在 Todo 源之后拼接它；共用已有 `h`、React hooks 和 `useSource`，不引入加载器。

```js
// src/client.js::apply(ctx)
ctx.inject(['slots', 'locale'], mountCodexQueue);

// scripts/build.mjs：和 todoSource 一样读取，再追加到客户端 factory。
const queueSource = await readFile(resolve(root, 'src/queue.js'), 'utf8');
```

- [x] 在 `mountCodexQueue` 中采用 `slots.inject(name, start)`。`start` 通过 `slots.entries(name)` 读取原生条目，核对 `StoredEntry.registrant` 是否对应原生 `conversation-queue-dock`，并检查 `id / order / locale / inject` 契约；注册身份以真实夹具读值为准，不按压缩后的组件名判断。无可确认原生条目、无法使用必要宿主原语或不兼容时不覆盖。订阅槽位变更；关系没变不重新注册。自注册也会触发通知，因此合并到同一轮 microtask，退出时先标记已清理并取消订阅、再释放自身注册。原生条目消失或替换时，不保留引用旧会话服务的覆盖。不移除原生或兄弟条目。
- [x] 注册对象采用下列形状；`priorities` 来自同 ID 条目且排除自己的注册。`native.inject` 不在 mount 时执行，不用当前 UI 选中会话替代 `sessionId`。第一步的覆盖组件先用 `native.component` 验证接管/回退；Step 2 换为 `makeCodexQueueDock(ctx)`，不会交付一个临时空视图。

```js
const registration = {
  name: 'conversation.input.dock',
  id: 'queue',
  order: native.options.order,
  locale: native.locale,
  priority: Math.min(0, ...priorities) - 1,
  inject: native.inject
};
```

- [x] 在注册夹具里明确验证回退、排序和 session injection，而不只计数：

```js
assert.equal(winner.options.id, 'queue');
assert.equal(winner.options.order, 20);
assert.ok(winner.options.priority < (native.options.priority ?? 0));
assert.equal(winner.locale, 'conversation');
assert.equal(winner.inject, native.inject);
assert.deepEqual(sortedDockIds, ['todo', 'forge', 'goal', 'queue']);
// dispose 仅释放展示覆盖：再次取 queue winner 时应为原始 native 对象。
```

#### Reason

把宿主的生命周期及会话服务复用固定下来，再改 UI；同 ID 让队列保留位置并能干净回退，不影响其它 dock 项。

#### Risk

`entriesOfSlot` 只返回赢家，不能靠它在覆盖已生效时寻找被遮蔽的原生条目。订阅回调如导致重复注册或无法归属插件作用域，先解决生命周期测试；若所用宿主无安全机制，记录 `Plan Adjustment`，不以轮询或私有 API 替代。

#### Verification

`npm run build` → 重跑注册用例；晚注册、原生替换、契约缺失、无循环注册、切换会话 binding 和 dispose 均通过。Todo 注册测试仍通过。确认其它构建输出未发生非预期差异。

### Step 2

#### Target

`src/queue.js::makeCodexQueueDock(ctx)`、`getQueueDockRows(inbox, pendingSubmissions)` 和行/附件子组件；`scripts/test-client.mjs` 的 queue 派生数据和真实宿主原语测试。

#### Current Behavior

宿主用投影和 pending 数据分别渲染；原生行按钮顺序为编辑、删除、插话。编辑严格限纯文本；待确认行不可操作；对预览文本使用宿主工厂，不直接显示内部结构。

#### Change

- [x] 增加 `Codex queue rows deduplicate projected and pending submissions` 和 `Codex queue actions preserve the session contract`。数据夹具包含：正文回显占用请求 ID A，已接收 B 同时仍有 pending B，待确认 C，非用户来源的投影项 D。断言输出仅已接收 B、D 与待确认 C。浏览器夹具复用 Todo/模型菜单的 DSH bundle 和 React，分别驱动 inbox/pending/running/subagent；拦截注入的 `updateQueue` 和 `notify`，不向真实用户会话发消息。先红测。
- [x] 以宿主 inbox 算法为准实现派生，不为队列做镜像 store。以下接口可直接用现有 bundle fixture 调用：

```js
function getQueueDockRows(inbox, pendingSubmissions) {
  const inChat = new Set(pendingSubmissions
    .filter(item => item.placement === 'transcript')
    .map(item => item.requestId));
  const queue = (inbox?.['next-turn'] ?? []).filter(({ source }) =>
    source.kind !== 'user' || !('rpcId' in source) || !inChat.has(source.rpcId));
  const admitted = new Set(queue.flatMap(({ source }) =>
    source.kind === 'user' && 'rpcId' in source ? [source.rpcId] : []));
  return {
    queue,
    pendingQueue: pendingSubmissions.filter(item =>
      item.placement === 'queued' && !admitted.has(item.requestId))
  };
}
```

- [x] 宿主注册注入继续提供 `useSession / useProjection / updateQueue / notify / loadImage / renderFactorySlot / t`。新组件开头断言这些必要接口在场；不兼容由 `StrictSessionEntry` 错误边界处理，不用 `return null` 悄悄吞掉本应有用的队列。已接收行用 `row.id`，乐观行用 `submission.requestId`，两类 key 分开。保留 `data-submission-echo` 和 `role="status"`，不添加正文的节点标记。
- [x] 预览沿用 `renderFactorySlot('conversation.user.text', { text, facts: { collapseWhitespace: true, trimWhitespace: true }, interactive: false, ellipsis: true })`。已接收行拼接文本 block，图片用 `loadImage(attachment)`，组件/附件变化后忽略旧 promise；待确认图用宿主 `previewUrl`。文件用 `FileTypeIcon / fileSizeText` 和原名的 tooltip/标签。没有文本时仍提供真实附件/状态，不显示空占位消息。
- [x] 保留 `collapsed / editing / busy` 的生命周期。零条无条带；一条显示行；多条保留 `aria-controls`、`aria-expanded`、折叠计数、待确认状态；编辑和忙碌时维持列表展开。只读行没有可写入口，待确认行不可操作。已接收行按「引导、删除、更多」渲染。可见中文用「引导」、英文用 `Steer`，其它语言退回 `t('queue.steer')`；可访问名称包含可见文案，保留宿主 tooltip 和不可用说明。
- [x] 复用 `Menu` 的 `items/onSelect`，从右边缘对齐，通过 `portal: true` 渲染。更多键用 `aria-haspopup="menu"` 与 `aria-expanded`。菜单只含宿主 `queue.edit`，非纯文本项禁用并提供 `queue.edit.unsupported`。选中编辑时关闭菜单，让 `InlineEditor` 获得焦点；Esc 仅向仍挂载且可用的锚点归还焦点。行消失、权限变化、会话切换或卸载时关闭。若菜单回焦与编辑器自动聚焦冲突，仅关闭该路径的锚点回焦，不拦截全局键盘。
- [x] 延续宿主忙碌和错误语义：只允许当前可写已接收行，引导还需 `running`，忙碌期间不重复提交。空白不可保存，保留实际文本内容。请求失败调用 `notify('error', t(...Failed))`，保存失败保留编辑内容，不自己从列表移除消息。会话切换后旧异步结果不得修改新会话视图。验证实际注入调用如下：

```js
await updateQueue(row.id, { kind: 'steer' });
await updateQueue(row.id, { kind: 'remove' });
await updateQueue(row.id, { kind: 'edit', content: [{ type: 'text', text: editing.text }] });
```

#### Reason

只改展示和操作入口，沿用宿主的数据、权限、附件和通知，不维护第二套队列或正文交接。

#### Risk

待确认与已接收短暂重叠时可能重复渲染；错误编辑可能把附件删掉；旧菜单或异步结果可能跨会话残留。维持原条件，并用延迟 promise 模拟切换、忙碌和失败。「引导」只是视觉文案，仍走 DSH 的 `steer`。

#### Verification

`npm run build` → `node --test --test-name-pattern="Codex queue" scripts/test-client.mjs`；浏览器用例不得跳过。核对引导、删除和编辑的 payload 和调用次数，取消及禁用入口没有请求；失败保留行/编辑，空白不可保存；菜单经 body portal 可见。故意不给新展示必要的注入接口，使用真实 renderer 验证原生回退，不能让假夹具直接吞掉异常来代替。

### Step 3

#### Target

`src/style.css` 的专属队列/菜单样式，`src/queue.js` 的标记和图标调用，`assets/icons.json`。测试位于 `scripts/test-theme.mjs`、`scripts/test-icon-assets.mjs` 和 `scripts/test-client.mjs`。

#### Current Behavior

`[data-queue-dock]` 的原生条使用共享 dock 表面、12px 圆角、28px 操作区；宿主行、操作间距和输入卡接缝与图二有差异。调整共享令牌会同时影响 Goal 等组件。

#### Change

- [x] 增加 `Codex queue visual rules are isolated` 和 `Codex queue icons match their local reference grid`。队列浏览器夹具读 `[data-composer-card]` 和 `[data-dsc-queue-dock]` 的边界矩形：内收对称，条下边贴合且不过度盖住输入卡，菜单开关不改变两者边界。保留原生 `[data-queue-dock]` 和 Todo/Goal 断言，先验证专属规则、图标或几何确实缺失。
- [x] 新视图用 `data-dsc-queue-dock`，菜单用 `dsc-queue-menu`（portal 不在 dock 子树），样式均受插件主题及专属标记限定。队列宽度复用本会话卡宽与侧边距令牌；全 Chrome 模式跟随既有 `100% - 32px` 分支。接缝只用队列自己的外边距补偿，不修改父 stack，也不读取正文的全局测宽结果。下列值是同屏测量前的初始值，按两种布局实测确认：

```css
body[data-dsh-codex-style] [data-slot="conversation.input.dock"] [data-dsc-queue-dock] {
  --dsc-queue-inset: 14px;
  --dsc-queue-tuck: 2px;
  box-sizing: border-box;
  min-inline-size: 0;
  inline-size: max(0px, calc(100% - 2 * var(--dsh-composer-side-clearance, 0px) - 2 * var(--dsc-queue-inset)));
  max-inline-size: calc(var(--dsh-composer-card-max-width) - 2 * var(--dsc-queue-inset));
  margin: 0 auto calc(0px - var(--dsh-composer-stack-gap, 6px) - var(--dsc-queue-tuck));
}
body[data-dsh-codex-style][data-dsh-codex-chrome] [data-slot="conversation.input.dock"] [data-dsc-queue-dock] {
  inline-size: max(0px, calc(100% - 32px - 2 * var(--dsc-queue-inset)));
}
```

- [x] 用 flex 布局划分前导槽、可缩预览和不可压扁的操作区；`.dsc-queue-preview { flex: 1; min-width: 0; }`，只在预览上做单行省略，编辑态允许高于静态行。32px 级可见行高、14px 级图标是对照起点，分别核对图形和命中尺寸。底色、描边、文字、焦点及 hover 复用现有 dock 令牌与 `--cx-text-2 / --cx-text-3 / --cx-active / --cx-focus`；如果确需微调，仅在队列内。保留多条队列的有界滚动。
- [x] 在 `assets/icons.json` 增加两个本地自绘键 `queueLead`、`queueSteer`，参照图二左标记和右折角箭头的图形边界；统一 `viewBox="0 0 20 20"`、`currentColor`、`aria-hidden="true"`。由 `h(PrototypeIcon, { name: 'queueLead' })` 和 `h(PrototypeIcon, { name: 'queueSteer' })` 使用。删除、三点、编辑复用合适的宿主或本地图形。不复制原版路径，不引入网络资源或压缩类名。图标测试加入新源扫描、两键网格以及清单数量 25 → 27，并保留现有主动内容和外链检查。

#### Reason

用自己的队列标记和宽度规则校准样式，既不扩散规则，也不改变 Todo/Goal/Forge、输入卡或正文的几何。

#### Risk

缩放、主题和 Chrome 分支会影响可见接缝，不能把截图像素直接当 CSS 像素。窄窗需要保住按钮命中区而不是裁切整个条或菜单。若必须修改父容器、层叠架构或全局尺寸才能达标，先写 `Plan Adjustment`，不能就地扩大范围。

#### Verification

`npm run build` → `node --test scripts/test-theme.mjs scripts/test-icon-assets.mjs`，并重跑队列浏览器用例。匹配缩放和 DPI 量测浅深两色的行高、内收、接缝和空间不足时的预览；记录尺寸、菜单定位和键盘验证结果。原生回退、兄弟 dock 和输入卡几何无变化。

### Step 4

#### Target

`scripts/test-client.mjs` 的回归入口、`package.json` 的既有命令、生成物 `lib/client.js` 和本文执行记录。

#### Current Behavior

仓库只定义 `build` 和 `test`；缺少 `DSH_ASAR` 或 Playwright/Chromium 时宿主测试会跳过。测试通过本身不能证明实机视觉与图二一致。

#### Change

- [x] 执行以下命令。如不能自动发现依赖，按 `scripts/test-client.mjs` 设置 `DSC_PLAYWRIGHT_PATH` 和 `DSH_BROWSER_EXECUTABLE`。使用测试 profile，不改日常 DSH 配置。

```bash
export DSH_ASAR="D:/Program Files/DeepSeekHarness/resources/app.asar"
npm run build
node --test --test-name-pattern="Codex queue|Todo registers" scripts/test-client.mjs
node --test scripts/test-theme.mjs scripts/test-icon-assets.mjs
npm test
git diff --check HEAD
git status --short
```

- [ ] 执行下方手验；在 `Execution Log` 里记录环境、实际结果、失败/跳过和未覆盖项。按用户要求输出 `Implementation Result`，列出文件、完成步骤、验证、剩余风险及与 Mini Plan 的一致性。夹具与图二对照已执行，实机待验项见下方清单。

#### Reason

分别验证业务与宿主集成、视觉隔离和构建结果；不能用静态 CSS 断言替代实机验证。

#### Risk

全量测试可能因环境或既有问题失败；只记录实际情况，不顺便修改无关项。构建会重写多个产物，确认非目标产物无非预期 diff，不覆盖他人未提交的变更。

#### Verification

定向及全量测试记录退出码、通过数和跳过项；`git diff --check HEAD` 无错误。文件清单匹配 `Changed Files Tracking`。无法验证的手验项目列为实际剩余风险。

### Step 5 — 校准队列条的浅色表面与上圆角（已实施）

**目标与范围：** 只调整 Codex 队列条 `[data-dsc-queue-dock]` 的浅色底色、描边和上圆角。浅色截图取样目标为底色 `#fdfdfd`、顶部描边 `#eeeeee`，CSS 色值按已批准的 Plan Adjustment 补偿输入卡投影；两种主题的上圆角由 `12px` 改为 `16px`，下角保持 `0`。深色底色和描边、原生回退、Todo / Goal / Forge、输入卡、队列动作与几何均保持不变。

**计划文件：** 修改 `scripts/test-client.mjs`、`src/style.css`，由构建更新 `lib/client.js`。`scripts/test-theme.mjs` 和 `scripts/test-icon-assets.mjs` 只运行不修改；不改共享 `assets/tokens.css`。

- [x] **准备。** 执行时核对当前分支和工作树状态，从 `codex/codex-design-five-fixes` 当时的 `HEAD` 建独立工作树，不带入未提交的版本或发布改动。按锁文件安装依赖（`npm ci --no-audit --no-fund`）。
- [x] **先红。** 在现有 `Codex queue stays aligned to the current composer in both layouts and themes` 用例中，扩展 `boxes()` 返回的计算样式。保留既有几何、按钮和菜单断言，将原 `current.fill` 断言替换为下面的表面断言；多条队列的 `Codex queue presentation follows host projection and unload` 用例在 `await count.waitFor()` 后断言折叠按钮的两个上角同为 `16px`。先用未改样式的 bundle 运行这两个用例，应因底色、描边或圆角不匹配而失败，不接受浏览器缺失或跳过。

```js
// boxes() 中，用该返回值替换现有返回值。
const style = getComputedStyle(dock);
return { dock: rect(dock), card: rect(card), fill: style.backgroundColor,
  stroke: style.boxShadow, radii: [style.borderTopLeftRadius, style.borderTopRightRadius,
    style.borderBottomRightRadius, style.borderBottomLeftRadius] };

// 在原断言处：
assert.equal(current.fill, color === 'light' ? 'rgb(255, 255, 255)' : 'rgb(38, 38, 38)');
assert.equal(current.stroke, color === 'light' ? 'rgb(240, 240, 240) 0px 0px 0px 1px inset'
  : 'rgba(255, 255, 255, 0.09) 0px 0px 0px 0.5px inset');
assert.deepEqual(current.radii, ['16px', '16px', '0px', '0px']);

// 多条队列用例中：
assert.deepEqual(await count.evaluate(el => {
  const style = getComputedStyle(el);
  return [style.borderTopLeftRadius, style.borderTopRightRadius];
}), ['16px', '16px']);
```

```bash
export DSH_ASAR="D:/Program Files/DeepSeekHarness/resources/app.asar"
node --test --test-name-pattern='Codex queue (stays aligned|presentation follows)' scripts/test-client.mjs
```

- [x] **最小改动。** 在 `src/style.css` 的 `[data-dsc-queue-dock]` 基础规则中新增 `--dsc-queue-radius: 16px;`，将该规则和队列折叠标题的上圆角改为 `border-radius: var(--dsc-queue-radius) var(--dsc-queue-radius) 0 0;`。只给浅色队列外壳加以下覆盖；用内描边避免改变盒尺寸，不替换深色或原生回退规则。

```css
body[data-dsh-codex-style][data-dsc-color-scheme="light"] [data-slot="conversation.input.dock"] [data-dsc-queue-dock] {
  background-color: #fff;
  box-shadow: inset 0 0 0 1px #f0f0f0;
}
```

- [x] **验收。** 重新构建后跑以下定向回归，不跳过宿主浏览器用例。保持 900px / 380px、浅深色、Chrome 开关 8 种组合中可见高约 `32px`、两侧各内收 `14px`、下沿重叠约 `2px`；多条折叠标题悬停/聚焦时也沿用新圆角。浅色复拍时，在与图二相同缩放、DPI、输入卡宽度下采样无文字的底色与直线段边缘，并对照左上角轮廓；夹具结果和桌面实测分别记账。完成后报告 `Step 5 Completed`，在执行记录写明实际结果，并按本次变化单独更新变更表一次，不把原四步的变更或其他未提交内容计入。

```bash
export DSH_ASAR="D:/Program Files/DeepSeekHarness/resources/app.asar"
npm run build
node --test --test-name-pattern='Codex queue|Todo registers' scripts/test-client.mjs
node --test scripts/test-theme.mjs scripts/test-icon-assets.mjs
git diff --check HEAD
git status --short
```

## 4. Changed Files Tracking

下表为原四步实际变更记录；Step 5 的实际变更单列于后。

| File | Action | Change |
| ---- | ------ | ------ |
| `assets/icons.json` | Modify | 新增本地自绘的队列和引导图标。 |
| `docs/plans/2026-12-09-codex-queued-message-dock-implementation-plan.md` | Add | 保留批准的实施方案，记录实际改动、验证和待验收项。 |
| `lib/client.js` | Modify | 由构建生成队列组件、图标与样式。 |
| `scripts/build.mjs` | Modify | 将队列源码拼接到客户端 bundle。 |
| `scripts/test-client.mjs` | Modify | 覆盖注册与回退、消息投影、动作、附件和视觉几何。 |
| `scripts/test-icon-assets.mjs` | Modify | 扫描队列用图，并验证两枚图标的参考网格。 |
| `scripts/test-theme.mjs` | Modify | 验证队列样式隔离和输入卡宽度约束。 |
| `src/client.js` | Modify | 在主客户端注入独立队列覆盖。 |
| `src/queue.js` | Add | 复用宿主会话注入，提供 Codex 队列行、操作菜单和原生回退。 |
| `src/style.css` | Modify | 增加队列与菜单专属样式，保留原生回退规则。 |

### Step 5 实际变更（相对 `a6aba44`）

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-09-codex-queued-message-dock-implementation-plan.md` | Modify | 记录批准的投影补偿、实测与回归结果。 |
| `lib/client.js` | Modify | 重新构建，打包队列样式；无其他产物改动。 |
| `scripts/test-client.mjs` | Modify | 增加队列底色、描边及折叠标题圆角的浏览器断言。 |
| `src/style.css` | Modify | 仅调整队列上圆角及浅色底色和内描边。 |

## 5. Verification Checklist

- [ ] **主流程：** 运行中排入一条；对照图二的队列位置和「引导 / 删除 / …」顺序；分别试引导、删除和菜单内编辑保存/取消。只作用于目标行，主草稿和附件不变。
- [ ] **关联流程：** 正常排队、空草稿 `Cmd/Ctrl+Enter` 批量路径、停止后保留待处理队列、引导转正文只出现一次。Todo、Goal、Forge、摘要与输入卡正常共存。插件加载、原生队列晚到/替换、契约不兼容及插件停用均不重复渲染、回退不丢数据。
- [ ] **边界情况：** 0/1/N 条、多条折叠、pending → admitted → transcript、纯附件、超长文字、非纯文本不可编辑、空白保存、并发/失败、只读与 continuable 子会话、切换会话、窄窗。验证 `Tab / Enter / Esc`、方向键、点外关闭和中文 IME；编辑获得焦点，菜单不跨会话、不裁切。
- [ ] **视觉验收：** 同缩放、DPI、卡宽，对图二及本机 Codex 深色界面，记录行高、两侧内收、接缝、预览省略、图标和按钮位置、hover 与 focus；核对 Chrome 开关两种布局。不用不同尺度的原始截图像素判定误差。
- [x] **Test：** 记录定向红/绿与 `npm test` 结果；队列宿主浏览器用例必须实际运行，跳过不能算通过。
- [x] **Build：** `npm run build` 通过，`lib/client.js` 已由本次源码生成，不手改产物。
- [x] **Diff：** `git diff --check HEAD` 通过，文件状态和实际变更表一致。
- **Lint：** 不适用；当前 `package.json` 无独立 lint 脚本，不新增工具。
- **Typecheck：** 不适用；当前无独立 typecheck 脚本，JS 构建检查不等同于类型检查。

## Plan Adjustment

### 2026-12-09：浅色底色、描边与上圆角（用户已确认）

- **原计划：** Step 3 对齐了行高、内收和接缝，Codex 队列外壳仍复用共享 dock 的底色、描边和 `12px` 圆角。
- **新发现：** 对同一位置取色，图一队列底色约 `#f8f8f8`、直线边缘约 `#e1e1e1`；图二约 `#fdfdfd` 和 `#eeeeee`。原版附着轨道上角使用 `--radius-2xl`，默认 `1rem`（通常 `16px`）。取样值是截图观测值，不把截图像素直接当作 CSS 像素。
- **调整原因：** 共享样式造成队列视觉偏深、上角偏紧；用队列局部规则贴近图二，避免影响其它 dock 和输入卡。
- **批准范围：** 新增 Step 5；未增加代码文件或依赖。初次修订只改计划；Step 5 的实施及测试结果见下方执行记录。原四步执行记录保留。

### 2026-12-09：输入卡投影下的实测校准（用户已确认）

- **原计划：** 队列浅色 CSS 底色设为 `#fdfdfd`、内描边设为 `#eeeeee`；上角 `16px`，保留输入卡样式和布局。
- **新发现：** 在 736 CSS px 卡宽、DPR 1 的宿主夹具中，截图读到 `#fbfbfb` / `#ececec`。仅在夹具内临时关闭输入卡投影的对照组读到 `#fdfdfd` / `#eeeeee`，与计算样式一致。
- **调整理由：** 图二取样值是合成像素；先复拍原生桌面，不把夹具差值直接写进产品。日常桌面仍运行旧包，验收不覆盖其安装、登录状态或配置；优先在隔离的同版本桌面使用本地合成模型和测试会话，隔离结果不代替日常登录态验收。
- **批准范围：** 若同尺度复拍确认描边仍偏深，仅校准浅色队列自身的颜色及对应断言；输入卡投影、上圆角、深色、原生回退及其他 dock 都不变。不增加产品或测试文件，不改无关失败用例。

## Execution Log

### 执行基线

- 工作树 worktrees/codex-queued-message-dock，分支 codex/queued-message-dock，基于 e3c6e67；Node 24.19.0、DSH 0.2.2-rc.5。未改原工作树、未提交或发布。
- 原分支全量基线 366 项：344 通过、3 失败、19 跳过。三项失败为正文平滑/折叠测试，经确认后串行定向重跑 3/3 通过；未修改这些功能。

### Step 1 Completed

- **Modified：** src/queue.js、src/client.js、scripts/build.mjs、scripts/test-client.mjs、lib/client.js。
- **Changes / Reason：** 仅注册同 ID 的 queue 覆盖，沿用原生 order、locale 和 session 注入。槽位变更合并处理，原生未到、不匹配或移除时不保留覆盖。
- **Verification：** 定向测试先因 bundle 未挂载队列而失败，构建后队列与 Todo 2/2 通过。Cordis 夹具覆盖原生晚注册、替换、重复通知、会话参数和销毁，兄弟顺序保持 Todo / Forge / Goal / queue。后续真实 renderer 夹具也验证了晚到、移除和重挂。

### Step 2 Completed

- **Modified：** src/queue.js、scripts/test-client.mjs、lib/client.js。
- **Changes / Reason：** 用原生投影去重，并沿用宿主预览、附件、权限、菜单、编辑器和队列动作；只更换呈现，不建立第二套队列。
- **Verification：** 派生、展示和操作用例先红，构建后队列与 Todo 定向 5/5 通过，无跳过。覆盖引导/删除/保存 payload、忙碌防重、失败留稿、合成 IME、只读、菜单键盘、回显与附件。切换会话后旧请求不会更新新视图；真实 renderer 在缺失注入和覆盖卸载时均回退到原生队列。

### Step 3 Completed

- **Modified：** src/style.css、src/queue.js、assets/icons.json、scripts/test-client.mjs、scripts/test-theme.mjs、scripts/test-icon-assets.mjs、lib/client.js。
- **Changes / Reason：** 增加独立队列和菜单规则、两枚自绘图标。几何跟随当前输入卡，不改变共享令牌或原生回退样式；删除及更多图标沿用宿主图形。
- **Verification：** 样式、图标和几何先红；通过后样式/图标 29/29，队列/Todo 6/6，无跳过。900px / 380px、浅深色、Chrome 开关八种组合，可见高度 32px、双侧各内收 14px、下沿重叠 2px；三个操作命中区至少 28px，菜单右对齐且不移动输入卡。补验窄窗长预览、图片与长文件名同排、悬停和键盘焦点。夹具加载真实宿主图标后，三枚操作图标均有绘制边界。
- **视觉对照：** 与 866×184 的图二按约 736px 的卡宽对照；图二与夹具截图的队列上边位于同一像素行，动作和前导位置接近。夹具的输入框是测试占位；未在原版深色及同 DPI 桌面环境重拍，不作为逐像素验收。

### Step 4 Completed

- **Modified：** src/queue.js、scripts/test-client.mjs、构建生成的 lib/client.js、本计划执行记录。
- **Changes / Reason：** 补测真实宿主晚注册和重新挂载。初轮全量暴露齿轮测试对整个 bundle 的字段标记检查；队列移除不需要的组件字段读取，原生身份和注入契约不变。另将平滑测试从本机缺失的 Edge 切换为已安装的 Chromium，未改齿轮、正文源码或测试。
- **Verification：** npm run build 返回 0；client 786997 bytes，导航产物无变化。队列/Todo/齿轮定向 7/7，主题/图标 29/29，均无跳过。指定已安装 ASAR、Playwright 和 Chromium 后，全量 npm test 373/373；另将 --test-concurrency=1 放在测试文件列表前，用相同列表实际串行复跑，仍为 373 通过、0 失败、0 跳过。git diff --check HEAD 通过，变更仅表中 8 项修改、2 项新增，暂存区为空。无独立 lint 或 typecheck 脚本。
- **待验收：** 夹具使用真实宿主 bundle、renderer 和原语，但会话及 RPC 为测试数据，输入框为替身。真实桌面主流程、停止后保留队列、空草稿 Cmd/Ctrl+Enter 批量引导、实际引导入正文及不重复回显、Todo / Goal / Forge / 摘要同时挂载、系统中文输入法和原版深色同 DPI 对照仍待验证。这些项目不因自动回归通过而视为完成。

与 Mini Plan 的实现范围和功能边界一致；无新增依赖或超范围文件。自动验证通过，保留实机验收缺口。

### Step 5 Completed

- **基线与范围：** `worktrees/queued-dock-surface`，分支 `codex/queued-dock-surface`，基于执行时 `codex/codex-design-five-fixes@a6aba44`。仅改本节变更表的 4 个文件，未提交、未合并，日常桌面包不变。
- **变更：** 队列及多条折叠标题的上角 `12px → 16px`，下角不变；浅色 CSS 用 `#fff` 底色及 `1px #f0f0f0` 内描边抵消输入卡投影。未改变输入卡、深色配色、原生回退、其他 dock 或队列逻辑。
- **定向验证：** 基线队列/Todo 7/7，主题/图标 31/31。新增两个用例断言先因旧圆角、底色失败；补偿值的断言也先失败。最终构建后队列/Todo 7/7、主题/图标 31/31，均无跳过。900px / 380px、浅深色、Chrome 开关八种组合的可见高度 32px、双侧内收各 14px、下沿重叠 2px 不变。夹具还验证了折叠标题悬停和键盘聚焦。
- **桌面取色：** DSH 0.2.2-rc.5 隔离 profile，本地模拟模型，实际运行态队列。100% 缩放、DPR 1、卡宽 736 CSS px。保留输入卡投影：原值复拍 `#f8f8f8` / `#e1e1e1`，第一版 `#fbfbfb` / `#ececec`，最终取样 `#fdfdfd` / `#eeeeee`，与图二对应底色、顶部直边取样一致。上圆角计算值 16px，截图顶部直线段起点由左边 +10px 改为 +13px，图二同法测为 +14px。不声明逐像素一致。本机证据：`%TEMP%/queue-dock-desktop.nXdXk3/final-composer.png`。
- **全量验证：** 按 `npm test` 的 21 个文件串行执行。补偿前 452 通过、2 个归档用例超时、0 跳过；归档定向复跑 2/2，最终全量中两项通过。最终全量 453 通过、1 失败、0 跳过；正文 `work steps distinguish whole-turn and local group folding` 的局部展开动画断言在定向复跑也失败。该用例读取未改动的正文源码，不加载队列 bundle；未改正文或该用例。
- **构建与检查：** `npm run build` 通过，客户端 840125 bytes，导航等其余构建产物不变。JS 语法和 `git diff --check HEAD` 通过；无独立 lint/typecheck。
- **待验收：** 隔离桌面复拍不代替日常登录态、系统中文输入法、真实模型下的引导到正文及原版深色同 DPI 对照。已确认的补偿未扩大 Mini Plan 的组件与文件边界。

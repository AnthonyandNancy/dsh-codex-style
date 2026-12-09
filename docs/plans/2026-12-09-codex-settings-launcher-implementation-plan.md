# Implementation Plan

- **主题：** 按图二还原 DSH 左下角设置齿轮与弹出菜单。
- **状态：** 已按批准的四步计划实施并完成定向回归；Windows 桌面验收项见第 5 节。实施在 `codex/settings-launcher` 的独立工作树完成；第 4 节记录该工作树的原始变更。在目标分支合并时，这份计划已存在，故合并只更新其内容。
- **调查基线：** `codex/codex-design-five-fixes` @ `c43fc45`；已核对宿主 DSH `0.2.2-rc.5`。下文路径均相对内层 Git 仓库根目录。
- **执行方式：** 获批后使用 Superpowers 的 `executing-plans` 与 `test-driven-development`，按步骤先验证预期失败，再改最小实现、重建并验证通过。本文代码块保留为实施指引；实际交付以工作树 diff 和执行日志为准。
- **技术栈：** 现有 React `h` / hooks / portal、Cordis 4.0.5、DSH 槽位、作用域 CSS、Node.js ≥20、`node:test` 和仓库现有 ASAR / Playwright / Chromium 夹具。

## 1. Goal

- **目标：** 把图一的「头像卡片＋上方菜单」改成图二的「齿轮右侧紧凑菜单」：底边近齐平、单行身份标题、分组细线、紧凑命令行、右对齐的设置键位和「帮助 ›」。设置继续打开同一个 DSH 设置面板；帮助连接真实的 DSH 文档和插件说明。
- **不包含：** 不新增「显示智能伙伴」或占位动作，不移植 Codex 账号、邀请、套餐、退出登录，不通过模拟按键调用宿主命令，不改宿主设置页、侧栏导航和更新行为。不开新入口架构，不引入全局 Codex CSS、官方提取 SVG 或新依赖。
- **成功标准：** 同一 Windows 缩放下，正常视口的面板宽度以 228px 为起点、距齿轮约 4px、底边高约 2px；28px 行、分隔线、字体、图标、展开态与图二叠对。当前 DSH 少「显示智能伙伴」一行，总高预期比同结构原版少 28px，不用空行补齐。键盘、鼠标、深浅主题、缩窄及宿主入口的回归按第 5 节验收。

## 2. Current Understanding

- **调用链与状态归属：** DSH 的 `sidebar.settings` / `SettingsRoot` → 公开的单槽 `settings.launcher` → `src/client.js::apply(ctx)` 注入并注册 `src/chrome.js::makeGearLauncher(ctx)`。宿主管理 `settingsOpen` 和设置分区、注册 `settings.open` 并传入 `openSettings(sectionId?)` 和可选 `settingsShortcut: { keys, aria }`；插件仅控制弹层。当前账号卡与设置按钮都无参调用 `openSettings()`，移除卡片不会拿掉独立的账号导航。
- **身份数据：** 现有 launcher 在打开后从 `ctx.modules.manifest.release.version`、`ctx.locale.getSnapshot().active`、时区偏移组装参数，调用 `ctx.remote.account.getProfile(client)`，只使用 `ok / ready` 结果；关闭或卸载时使用 effect 清理忽略迟到响应。现有头像、联系方式及加载/失败副文案属于图一，不是宿主设置数据源。保留名称以及「账号」回退。
- **定位与焦点：** `src/style.css` 的 gear 固定在左 8px、底 12px，按钮 36×36，图标 16×16。`src/client.js::Popover` 以 portal 挂到 `document.body`，默认 `top`、228px 面板右对齐后贴视口；共享首次聚焦、外点关闭、方向键与 Escape。现有 `right-start` 用于侧栏视图子菜单，不提供图二的底对齐；其默认回退在极短窗口也可能超过实际空间。
- **第三方组：** `useHostFooterActions` → `createFooterActionPresenter` → `footerActionPlan` 从公开 `sidebar.footer.action` 读取条目计数和真正渲染的内容，按主面板矩形上移原始宿主容器约 4px。开放期间订阅槽位和尺寸变化，组节点作为 `extraRoots` 参加命中与焦点；关闭恢复原样。不是本插件自渲染的菜单项，不搬节点、不代理点击、不重绑第三方动作，不改变现有抽屉跳过约定。
- **相邻消费者：** 视图选项、会话/项目命令、权限、模型、摘要共享 `Popover` 或 `.dsc-menu`；蓝色更新入口由 `src/update.js` 和独立 `shell.overlay` 管理。宿主主题写 `data-dsc-color-scheme`，CSS/图标由 `scripts/build.mjs` 编入 `lib/client.js`。这些宿主状态、共享默认样式及构建配置不改。
- **视觉依据优先级：** 用户图二 ＞ [设计说明](https://codex-design.beacon.host/design.md)及[桌面实测审计](https://codex-design.beacon.host/audit/) ＞ [组件画廊](https://codex-design.beacon.host/components/)和[重建 CSS](https://codex-design.beacon.host/codex-design.css)。图二的约 228–230×142 是裁片像素，不能反推绝对窗口坐标；画廊 Profile menu 的 250px、头像和半透明说明与实物内容/不透明 Gallery CSS 不同，`app-markup.json` 同名项又恢复成 Custom pet 控件。按图二的布局与透底观感，复用当前主题变量，不照抄另一版本。键帽用 DSH 传入的有效值，不硬编码 macOS 符号。
- **能力边界：** 未发现宿主提供同义的智能伙伴动作，故只渲染实际可用项。宿主虽有 `shortcuts.open` 注册，未证实可从该槽公开调用，不加入模拟触发。帮助用已核实的两个公开 HTTPS 页面，而非复制宿主账号的私有 `contactUs`。

### 文件范围（拟修改，实际记录见第 4 节）

| 路径 | 职责 |
| --- | --- |
| `src/chrome.js` | 启动器结构和局部状态、资料回退、帮助动作、footer 几何的短窗保护。 |
| `src/client.js` | 为本调用显式启用的定位、独立指针命中范围；复用插件支持链接常量。 |
| `src/style.css` | 齿轮和两级菜单的局部样式，不改共享菜单的默认值。 |
| `scripts/test-client.mjs`、`scripts/test-theme.mjs` | 主流程浏览器、footer 和局部样式回归。 |
| `lib/client.js` | 由现有 npm build 重生成，不手改。 |

保留 `assets/icons.json` 的 `settings`、`siteChevronRight`，帮助用一枚本地问号轮廓 SVG；`scripts/test-icon-assets.mjs` 默认只运行、不修改。若同尺度比对证实需要新增清单资产或改动其他文件，按 `Plan Adjustment` 先暂停，不视为已批准范围。`src/navigation.js`、`src/update.js`、`assets/tokens.css`、`assets/chrome.css`、`cordis.patch.yml`、`scripts/build.mjs`、locale、宿主包与现有其他计划只检查、不改。

## 3. Implementation Steps

**执行门禁：** 收到明确批准后，从内层仓库检查 `git status --short --branch`、`git log -1 --oneline` 与已有工作；不覆盖既存改动。每个步骤按清单执行。**编码结束后按实际 diff 一次性登记第 4 节**；每一步验证后先在会话中报告结果，收尾时汇总到 `Execution Log`。仅在列定范围内修改，不重构或提前抽象。发现方案不成立、影响范围扩大或需要额外文件时，先写 `Plan Adjustment` 并暂停，等待用户批准；不先改后报。不自动提交、合并或发布。

### Step 1

#### Target

`src/chrome.js::makeGearLauncher(ctx) / GearLauncher`；`scripts/test-client.mjs::chromeMenuFixture(t, mode)` 与新增的 `settings launcher: uses host profile and shortcut`。

#### Current Behavior

打开即读取 profile 并渲染可点击头像卡；头像、失败文案和设置行共存，设置行没有宿主键位。现有浏览器夹具可运行真实 bundle/React，但只挂载 workspace 和 view menu 模式。

#### Change

- [x] 在 `chromeMenuFixture` 的 bundle 测试导出中加 `makeGearLauncher`，新增 `#gear` 模式，复用现有 ASAR 模块表、路由和 Chromium，不复制产品组件。给 launcher 以下宿主桩：版本 `0.2.2-rc.5`、语言 `zh-CN`、记录参数的 `getProfile`（初始返回 `{ ok: true, value: { status: 'ready', value: { name: '测试账号', avatarUrl: '/unused-avatar' } } }`）、空 `entriesOfSlot`/可释放 `subscribe`。仅 `#gear` 模式设置 `body.dataset.dshCodexChrome = 'fixture'`，以启用真实的宿主侧栏隐藏和 footer 呈现规则。Gear fixture 初始传 `settingsOpen: false` 和 `settingsShortcut: { keys: ['Ctrl', '+', ','], aria: 'Control+,' }`；通过 `window.gearFixture` 暴露 `setShortcut(value)`、`setSettingsOpen(value)`、`setProfileReply(value)`、`calls`。`calls.settings` 收集实际调用的参数数组，设置回调记录后把 fixture 的 `settingsOpen` 设为 true。放置一个窗口右上方的外部按钮。产品只用真实 props，无测试专用状态。
- [x] 先写下列浏览器断言，再跑本步定向用例；旧版应因账号仍为可交互卡且无键位而失败，不接受找不到 React、浏览器跳过或夹具装载错误。

~~~js
const page = await chromeMenuFixture(t, 'gear');
const gear = page.locator('.dsc-gear-button');
const menu = page.locator('.dsc-app-menu');
await gear.press('Enter');
await menu.getByText('测试账号', { exact: true }).waitFor();
assert.equal(await menu.getByRole('menuitem', { name: /测试账号/ }).count(), 0);
assert.equal(await menu.locator('img').count(), 0);
const settings = menu.getByRole('menuitem', { name: '设置', exact: true });
assert.equal(await settings.getAttribute('aria-keyshortcuts'), 'Control+,');
await page.evaluate(() => window.gearFixture.setShortcut({ keys: ['Ctrl', '+', 'K'], aria: 'Control+K' }));
await page.waitForFunction(() => document.querySelector('.dsc-app-menu [aria-keyshortcuts="Control+K"]'));
assert.deepEqual(await settings.locator('kbd span').allTextContents(), ['Ctrl', '+', 'K']);
await page.evaluate(() => window.gearFixture.setShortcut(undefined));
await page.waitForFunction(() => !document.querySelector('.dsc-app-menu kbd'));
await settings.click();
await menu.waitFor({ state: 'detached' });
assert.deepEqual(await page.evaluate(() => window.gearFixture.calls.settings), [[]]);
~~~

- [x] 在组件中读入 `settingsShortcut`，移除头像、联系方式及失败/加载副文案。只存有效非空名称；每次关闭清除上次名称，慢请求在清理后不得写入，新一轮读取失败或未登录时标题为「账号」。原 `settings.launcher` 依赖和注册保持不动。保留 `useHostFooterActions(ctx, open, menuRef, anchor)` 和 `settingsOpen` 关闭机制；主菜单暂保留现有位置，下一步单独更换。
- [x] 关键替换逻辑（保留 launcher 已有的 `anchor`、`menuRef` 和外层 portal）；设置和标题都是稳定尺寸，键位只有宿主实际传入时才渲染。使用导航提示的同类做法，逐个显示宿主给出的键帽（Windows 的 `+` 已在数组中），不按平台重新拼接。

~~~js
const [profileName, setProfileName] = useState(null);
const closeMenus = useCallback(() => { setOpen(false); setProfileName(null); }, []);
useEffect(() => { if (settingsOpen) closeMenus(); }, [settingsOpen, closeMenus]);
useEffect(() => {
  if (!open || settingsOpen) return;
  let active = true;
  const readName = async () => {
    try {
      const version = ctx.modules.manifest.release?.version;
      if (!version) return;
      const client = { version, locale: ctx.locale.getSnapshot().active, timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60 };
      const result = await ctx.remote.account.getProfile(client);
      if (!active || !result.ok || result.value?.status !== 'ready') return;
      const name = result.value.value?.name;
      if (typeof name === 'string' && name.trim()) setProfileName(name.trim());
    } catch (_error) { /* 默认标题仍可打开原生设置。 */ }
  };
  void readName();
  return () => { active = false; };
}, [open, settingsOpen]);
const keys = settingsShortcut?.keys ?? [];
const identity = h('div', { className: 'dsc-app-menu__identity', role: 'presentation' }, profileName ?? '账号');
const settingsRow = h('button', {
  type: 'button', role: 'menuitem', className: 'dsc-app-menu__row',
  'aria-keyshortcuts': keys.length ? settingsShortcut?.aria : undefined,
  onClick: () => { closeMenus(); openSettings(); }
}, h(PrototypeIcon, { name: 'settings', className: 'dsc-app-menu__glyph' }),
h('span', { className: 'dsc-app-menu__label' }, '设置'),
keys.length > 0 && h('kbd', { className: 'dsc-app-menu__keys', 'aria-hidden': true },
  keys.map((key, index) => h('span', { key: index }, key))));
~~~

用 `identity → 原有 separator → settingsRow` 代替旧内容；主面板和按钮分别用同一个 `closeMenus`（按钮打开前检查 `!settingsOpen`）。主菜单用自己的 `useId()`，展开时按钮用 `aria-controls` 指向它。模拟宿主主动将 `settingsOpen` 置 true 时，验证不会反向调用 `openSettings`，也不会留下菜单或 footer。

#### Reason

目标是命令弹层而非账号管理页。复用同一设置 owner 和原生快捷键，视觉改动不改变已有点击语义或账号权限。

#### Risk

资料请求的迟到结果、未绑定或更改键位、宿主设置与弹层同时占焦点。清理只能使已发请求的结果失效，不修改宿主 Remote 生命周期；打开 DSH 设置时不在 launcher 主动抢回焦点。

#### Verification

先在现有 bundle 上跑定向 RED，再 `npm run build` 并重跑 GREEN：

~~~bash
node --test --test-name-pattern='settings launcher: uses host profile and shortcut' scripts/test-client.mjs
~~~

浏览器补测 `{ ok: false }`、非 `ready`、请求 reject、长名称、快速关闭重开；fixture 的可延迟 getProfile 在收到两个请求后逆序 resolve，断言旧请求不能把新名称覆盖。确认不请求头像。单独记录宿主主动打开与点击打开二者的调用次数、菜单收起及打开后的焦点。

### Step 2

#### Target

`src/client.js::Popover` 定位段与局部 `fitSideMenuPosition`；`src/chrome.js::GearLauncher / footerActionPlan / useHostFooterActions`；`scripts/test-client.mjs` 的 `settings launcher: fits beside the gear` 与现有 footer 用例。

#### Current Behavior

`Popover` 的 `top` 向上锚定，`right` 和普通 `right-start` 均不以齿轮底边对齐。footer 读主面板矩形并设至少 48px 的高度，位置首次提交或极短窗口时需避免用未定位或没空间的矩形。

#### Change

- [x] 先增加浏览器几何断言：900×600 等定位可见并等待既有入场动画结束后，断言 `Math.abs(panel.x - (gear.x + gear.width) - 4) <= 1`、`Math.abs(panel.y + panel.height - (gear.y + gear.height - 2)) <= 1`、`Math.abs(panel.width - 228) <= 1`；再缩到 200×126，断言整框横向仍在 8px 安全区、底边不超过 `gear.y - 9 + 1` 且可使用滚动访问行。原版顶部位置必须使第一个几何断言失败。
- [x] 在 `Popover` 中仅当 `fitAnchorViewport` 且数值宽度，且 `placement` 为 `right-end / right-start` 时用下列分支。主面板显式传 `placement: 'right-end', gap: 4, fitAnchorViewport: true`，不修改任一旧调用方。右侧放不下则尝试左侧，仍不行则上移；不会用固定 100px 下限撑出视口。新增函数只服务这两个层级，不改共享布局算法的其他分支。

~~~js
function fitSideMenuPosition({ box, side, width, height, vw, vh, placement, gap, anchorGap }) {
  const inset = 8, right = vw - inset, bottom = vh - inset;
  const w = Math.min(width, right - inset);
  if (w <= 0 || bottom - inset < 40) return null; // 28px 行 + 两侧各 6px 的纵向内距
  const leftClamp = target => Math.max(inset, Math.min(right - w, target));
  const after = side.right + gap, before = side.left - gap - w;
  const fitsAfter = after >= inset && after + w <= right;
  const fitsBefore = before >= inset && before + w <= right;
  const sideLeft = fitsAfter ? after : fitsBefore ? before : null;
  if (placement === 'right-start') {
    const maxHeight = bottom - inset;
    const left = sideLeft ?? leftClamp(side.right - w);
    const top = Math.max(inset, Math.min(box.top, bottom - Math.min(height, maxHeight)));
    return { position: 'fixed', left, top, width: w, maxHeight };
  }
  const end = Math.max(inset, Math.min(bottom, sideLeft === null ? box.top - anchorGap : box.bottom - 2));
  const maxHeight = end - inset;
  if (maxHeight < 40) return null;
  const left = sideLeft ?? leftClamp(box.left);
  return { position: 'fixed', left, top: end - Math.min(height, maxHeight), width: w, maxHeight };
}
~~~

在 `place()` 中、其他宽度处理前传入 `box`、`sideAlignRef?.current?.getBoundingClientRect() ?? box`、`panel.scrollHeight + panel.offsetHeight - panel.clientHeight`（自然高度）、视口高宽、`gap ?? 4` 和现有 `anchorGap`。返回 null 时走已有 `onClose()`；有结果则仅在 `left / top / width / maxHeight` 或隐藏状态变化时写位置。该分支首次渲染的 inline 样式用 `position: 'fixed'`、`boxSizing: 'border-box'`、`width: 'min(' + width + 'px, max(0px, 100vw - 16px))'` 再展开 `position` 状态，隐藏测量完成后再显示。只对适配的侧向分支用 `focus({ preventScroll: false })`，让短窗时首次焦点能将当前行滚进可见区；其他分支保留 `true`。沿用并清理原有 ResizeObserver、子面板的 sideAlignRef 观察、scroll/resize 监听。未来帮助层使用同一函数的左侧/贴右回退，避免窄窗要求两块面板同时平铺。
- [x] footer 只读取已定位且非隐藏的主面板矩形；保留原来的窗口与面板观察，在 `useHostFooterActions` 中用 `MutationObserver(schedule)` 监听该面板自己的 `style` 提交并在清理断开，解决只移动未改尺寸、或不播放动画的情况。位置没有足够的上方空间时，不激活一个被裁掉的分组；不改 footer 样式的既有最小可用高度规则、不搬第三方节点。

~~~js
// readPanelRect：初始 visibility:hidden 时不发布分组。
const panel = menuRef.current;
return panel && panel.style.visibility !== 'hidden' ? panel.getBoundingClientRect() : null;

// footerActionPlan：在原来计算 bottom 之后。
const maxHeight = height - bottom - 8;
if (maxHeight < 48) return null;
return { left: Math.max(8, Math.round(menuRect.left)), width: Math.max(0, Math.round(menuRect.width)), bottom, maxHeight };
~~~

- [x] 在 `footer group plan stays out of the way with zero entries or drawer layout` 中加入 `footerActionPlan({ entries: 1, menuRect: { left: 48, top: 40, width: 228 }, viewportHeight: 200 }) === null`，保留原来 388/188px 断言。Gear 夹具加可变条目数与 `[data-slot="sidebar"] > div > div > [data-slot="sidebar.footer.action"]`，注册变化时通知 `subscribe` 监听器；断言显示真实按钮、同宽同左边、组底距面板顶约 4px、resize 后重算及清理，不能代发 click。

#### Reason

这是图一到图二的主要视觉差异。就地使用共享浮层的观测和安全边界，不以固定屏幕坐标或全局 CSS 影响其他菜单。

#### Risk

scrollHeight 在高度受限后仍需读自然高度；否则反复 resize 时可能不复原。主面板换边可能触发 rail 让行；只在真实相交时沿用原逻辑，短窗上方可用空间不足 48px 就不呈现该组；空间足够但条目过多时沿用组内滚动。

#### Verification

RED 后构建，再运行：

~~~bash
node --test --test-name-pattern='settings launcher: fits beside the gear|footer group|gear third-party group|chrome menus:' scripts/test-client.mjs
~~~

在浏览器实际检验面板宽高、正常和窄短位置、外点、连续缩放时无抖动或遮挡；现有分组测试须覆盖无项、隐藏/空项、动态增加删除、抽屉、tabIndex 与 rail 清理。确认视图选项的旧 `right-start` 不变。

### Step 3

#### Target

`src/chrome.js::GearLauncher` 的帮助子菜单、`src/client.js::Popover` 的指针范围与 `PluginSupportSection` 的链接定义、`scripts/test-client.mjs` 的 `settings launcher: keeps help and footer focus separate`。

#### Current Behavior

设置弹窗没有帮助。现有 `extraRoots` 同时供外点和方向键/Tab 使用；直接把子面板放进 `extraRoots` 会带来父子键盘范围冲突。宿主的 `shortcuts.open` 不是已经确认可从本槽直接调用的 API。

#### Change

- [x] 先写 Playwright 测试：聚焦「帮助」按 ArrowRight，断言有两条真实目的地；子菜单的 ArrowDown 在两项之间循环；ArrowLeft 或 Escape 先关闭子菜单并回「帮助」，再 Escape 关闭主菜单并聚焦齿轮。再用鼠标打开，点击子项后仅一次调用外链，并收起两层；外点关闭两层不抢目标按钮焦点。用 `window.open = (...args) => { window.gearFixture.calls.external.push(args); return null; }` 在该 fixture 记录调用，不联网。旧版应在检查「帮助」存在时失败。
- [x] `Popover` 增加可选 `pointerRoots = []`，以 `useRef` 保存最近值；保留原 `extraRoots` 和所有键盘默认规则。仅 document 的 `pointerdown` 命中使用两个列表，引用通过既有 `isInsideMenuTarget` 解包。菜单项仍用按钮，复用现有 `menuFocusItems`，不改焦点选择器。

~~~js
const pointerExtras = useRef(pointerRoots);
pointerExtras.current = pointerRoots;
const pointer = e => {
  if (!isInsideMenuTarget(e.target, ref.current, extras.current) &&
    !isInsideMenuTarget(e.target, null, pointerExtras.current) &&
    !anchor.current?.contains(e.target)) onClose();
};
~~~

- [x] 在 `GearLauncher` 用单个本地 `pane`（`null | 'root' | 'help'`）替换 `open` 布尔，派生 `open = pane !== null && !settingsOpen` 与 `helpOpen = open && pane === 'help'`，保留 Step 1 的请求逻辑并在 `closeMenus` 中改为 `setPane(null)`。Gear 单击在 root / closed 之间切换（子菜单开着也能一键关两层）。帮助项增加 16px 本地问号轮廓及 `siteChevronRight`，按钮有 `aria-haspopup="menu"`、`aria-expanded` 和有效 `aria-controls`；标题、第一道线、设置命令、第二道线、帮助项按序。没有智能伙伴占位项。主面板继续让 `extraRoots: footerRoot ? [footerRoot] : []`；下列属性只作为该面板的新增选项：

~~~js
const helpAnchor = useRef(null);
const helpPanel = useRef(null);
const helpId = useId();
const closeHelp = () => setPane(current => current === 'help' ? 'root' : current);
const backFromHelp = () => { closeHelp(); helpAnchor.current?.focus({ preventScroll: true }); };
const parentHelpProps = {
  pointerRoots: helpOpen ? [helpPanel] : [],
  deferEscape: helpOpen
    ? e => isInsideMenuTarget(e.target, helpPanel.current, [helpAnchor])
    : undefined
};
const helpGlyph = h('svg', { className: 'dsc-app-menu__glyph', viewBox: '0 0 16 16',
  fill: 'none', stroke: 'currentColor', strokeWidth: 1.25, strokeLinecap: 'round', 'aria-hidden': true },
h('circle', { cx: 8, cy: 8, r: 6.25 }),
h('path', { d: 'M6.25 6.25a1.75 1.75 0 1 1 2.75 1.45C8.4 8.1 8 8.5 8 9.2' }),
h('circle', { cx: 8, cy: 11.2, r: .65, fill: 'currentColor', stroke: 'none' }));
const helpRow = h('button', {
  ref: helpAnchor, type: 'button', role: 'menuitem', className: 'dsc-app-menu__row',
  'aria-haspopup': 'menu', 'aria-expanded': helpOpen, 'aria-controls': helpOpen ? helpId : undefined,
  onClick: () => setPane(current => current === 'help' ? 'root' : 'help'),
  onKeyDown: e => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (helpOpen) helpPanel.current?.querySelector('button')?.focus();
      else setPane('help');
    }
  }
}, helpGlyph, h('span', { className: 'dsc-app-menu__label' }, '帮助'),
h(PrototypeIcon, { name: 'siteChevronRight', className: 'dsc-app-menu__chevron' }));
~~~

- [x] 帮助子层放在原 launcher portal 的主面板之后。以 `helpAnchor` 为纵向锚点、`menuRef` 为横向参考；显式 `right-start`、`fitAnchorViewport`、`localKeys`。子层只处理自己的方向键及帮助锚点 Escape，父层 defer 防止先关闭整层。点击 footer 或任一级内部不算外点；第三方独立弹窗不是任何菜单焦点域，保留其 Escape。子层 Tab 时退出双层并让浏览器从齿轮继续正常 Tab，不做焦点圈套。
- [x] 将 `https://github.com/AnthonyandNancy/dsh-codex-style` 提为 `src/client.js` 中的 `PLUGIN_SUPPORT_URL`，旧 `PluginSupportSection` 保持同一 href；帮助使用其 `#readme`。沿用宿主支持外链的 `noopener,noreferrer` 方式，在用户点击命令按钮时同步打开固定 HTTPS 地址，不读取/附带账号或设备参数。

~~~js
const helpMenu = helpOpen && h(Popover, {
  id: helpId, anchor: helpAnchor, panelRef: helpPanel, sideAlignRef: menuRef, width: 180,
  placement: 'right-start', gap: 4, fitAnchorViewport: true, localKeys: true,
  label: '帮助', className: 'dsc-app-menu dsc-app-menu--help',
  pointerRoots: [menuRef, anchor, footerRoot], onClose: closeMenus, onEscape: closeHelp
}, [
  ['DSH 文档', 'https://github.com/deepseek-ai/deepseek-harness#readme'],
  ['插件说明', PLUGIN_SUPPORT_URL + '#readme']
].map(([label, url]) => h('button', {
  key: url, type: 'button', role: 'menuitem',
  className: 'dsc-app-menu__row dsc-app-menu__row--link',
  onKeyDown: e => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); backFromHelp(); }
    if (e.key === 'Tab') { closeMenus(); anchor.current?.focus({ preventScroll: true }); }
  },
  onClick: () => {
    closeMenus();
    anchor.current?.focus({ preventScroll: true });
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}, h('span', { className: 'dsc-app-menu__label' }, label),
h(Icon, { name: 'arrowUpRight', size: 12 }))));
~~~

#### Reason

复用已经验证的两级菜单模式与真实文档目标；指针可以跨层而键盘只操作当前层，第三方仍是原来的独立组。

#### Risk

父、子层 document 监听顺序可能导致同一次 Escape 关闭两层。按各自焦点域过滤，而不是靠注册顺序。极窄窗口中帮助层可能在父层范围内覆盖部分内容，但必须在视口内、可点击并能逐级退回，不在遮挡区透传。

#### Verification

RED 后重建，并执行：

~~~bash
node --test --test-name-pattern='settings launcher:|footer group|menu range helpers|chrome menus:|plugin support credits' scripts/test-client.mjs
~~~

在 900×600 及 320×190 复测帮助定位、Enter/箭头/Escape/Tab、鼠标与外点。点击每一项后先等待两级菜单移除，再验证目标与累计调用数：

~~~js
assert.deepEqual(await page.evaluate(() => window.gearFixture.calls.external), [
  ['https://github.com/deepseek-ai/deepseek-harness#readme', '_blank', 'noopener,noreferrer'],
  ['https://github.com/AnthonyandNancy/dsh-codex-style#readme', '_blank', 'noopener,noreferrer']
]);
~~~

现有第三方节点点击仍只调用原 handler；通过键盘进入其外部弹窗后 Escape 只作用于那个弹窗。手工确认两个外链能由 DSH 桌面打开，自动化桩的通过不替代真机验证。

### Step 4

#### Target

`src/style.css` 的 gear/app-menu 专用选择器；`scripts/test-theme.mjs` 局部菜单断言；`scripts/test-client.mjs` 新增 `settings launcher: keeps compact geometry and theme isolation`；生成的 `lib/client.js`。

#### Current Behavior

旧账号卡有 28px 圆头像；通用 `.dsc-menu` 表面实色、130ms 轻微位移，通用 `.dsc-option` 密度不等于图二。以下改动只替换 launcher 的表现。

#### Change

- [x] 先用真实 CSS 在浏览器断言面板 padding 为 6px、身份标题与命令行均为 28px、gear 按钮 36px、SVG 16px、子菜单箭头 12px，使用 `innerWidth / getBoundingClientRect` 按同尺度计算。切换 body 的浅深标记和 `page.emulateMedia({ reducedMotion: 'reduce' })`，断言 `backgroundColor` 随标记变化、`transform` 稳态不移动、减弱动态后的 `animationName` 为 `none`。旧 CSS 应因局部行高或动效断言失败；保留共有样式验证测试。
- [x] 移除无消费者的 `.dsc-account-row / .dsc-account-avatar` 规则和旧 `.dsc-app-menu { padding: 5px; }`。在共享菜单规则附近添加只命中自家面板的样式。保持外层 8px/12px 和 36px 按钮，保留现有展开态提示抑制与亮色 tooltip 规则，给按钮与面板 `no-drag`。复用本地 `settings / siteChevronRight`，16/12px 尺寸分别由 CSS 保证；不修改共享 tokens 也不把半透明效果扩散到第三方分组。

~~~css
.dsc-gear-launcher .dsc-gear-button,
.dsc-menu.dsc-app-menu { -webkit-app-region: no-drag; }
.dsc-gear-launcher .dsc-gear-button:focus-visible { outline-offset: -2px; }
.dsc-menu.dsc-app-menu {
  box-sizing: border-box; padding: 6px; overflow-x: hidden;
  background: var(--cx-popover-fill);
  animation: dsc-view-menu-fade-in 150ms cubic-bezier(0.19, 1, 0.22, 1) both;
}
@supports ((backdrop-filter: blur(8px)) or (-webkit-backdrop-filter: blur(8px))) and (background: color-mix(in srgb, white 90%, transparent)) {
  .dsc-menu.dsc-app-menu {
    background: color-mix(in srgb, var(--cx-popover-fill) 90%, transparent);
    -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px);
  }
}
.dsc-app-menu__identity {
  height: 28px; padding: 0 8px; overflow: hidden;
  color: var(--cx-text-3); font-size: 13px; line-height: 28px;
  text-overflow: ellipsis; white-space: nowrap;
}
.dsc-menu.dsc-app-menu > .dsc-menu-separator {
  height: 1px; margin: 4px 0; background: var(--cx-overlay-edge);
}
.dsc-menu.dsc-app-menu .dsc-app-menu__row {
  display: grid; grid-template-columns: 16px minmax(0, 1fr) auto; align-items: center;
  text-align: left; gap: 8px; width: 100%; height: 28px; padding: 0 8px;
  font-size: 13px; line-height: 20px; border-radius: 8px;
}
.dsc-menu.dsc-app-menu .dsc-app-menu__row--link { grid-template-columns: minmax(0, 1fr) 12px; }
.dsc-menu.dsc-app-menu .dsc-app-menu__row:is(:hover, :focus-visible, [aria-expanded=true]) {
  background: var(--cx-hover);
}
.dsc-menu.dsc-app-menu .dsc-app-menu__row:focus-visible { outline-offset: -2px; }
.dsc-app-menu__label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsc-app-menu__keys { display: flex; gap: 2px; color: var(--cx-text-3); font: 11px/1 var(--cx-font-sans); white-space: nowrap; }
.dsc-app-menu__glyph, .dsc-app-menu__glyph svg { display: block; width: 16px; height: 16px; }
.dsc-app-menu__chevron, .dsc-app-menu__chevron svg { display: block; width: 12px; height: 12px; }
@media (prefers-reduced-motion: reduce) {
  .dsc-menu.dsc-app-menu { animation: none; }
}
~~~

- [x] `test-theme.mjs` 保留 gear SVG 断言；用 `assert.doesNotMatch(css, /\.dsc-account-(?:row|avatar)\b/)` 及 `assert.match(css, /\.dsc-menu\.dsc-app-menu\s*\{[^}]*padding:\s*6px[^}]*background:\s*var\(--cx-popover-fill\)/)` 代替头像断言，再断言两种图标尺寸、28px 行、单层 `--cx-elevation-menu` 仍由共享默认提供。验证本地 SVG 用 `currentColor`、不另加 icon 库。字体、透明度与光学尺寸仅在本作用域以图二叠图微调；无法在已列定范围内满足时使用调整门禁。
- [x] 使用现有 `npm run build` 重生成 `lib/client.js`。逐步重建用于测试真实 bundle；最终检查其他 `lib/` 文件没有内容变化，且未出现意外的新文件。按第 5 节运行完整验证，再按实际 diff 对账，并在日志列出相邻模块未更改的事实。

#### Reason

指针命中、焦点和几何都依赖最终样式；用针对性选择器使图二验收不改写其他菜单表面。

#### Risk

共享样式顺序覆盖局部值、叠出双描边、截断 focus ring，以及不同 DPR 上误把合成裁片像素当等比例 CSS。浏览器断言与 Windows 真机截图分别验证；缺少截图不报告已达像素级一致。

#### Verification

先跑定向 RED，再 `npm run build` 并重新运行：

~~~bash
node --test --test-name-pattern='settings launcher: keeps compact geometry and theme isolation' scripts/test-client.mjs
node --test scripts/test-theme.mjs scripts/test-icon-assets.mjs
~~~

同缩放对照图二的主面板、行、标题、键位、箭头、分隔线、圆角和齿轮；验证没有头像/假条目。观察浅色透底与深色可读性、减弱动态、短窗滚动。完成第 5 节全量校验，记录 pass/fail/skip，标注尚未做的真机对照，不据此宣称浏览器测试覆盖了原生窗口。

## 4. Changed Files Tracking

编码结束后按 `git diff --name-status HEAD` 和 `git ls-files --others --exclude-standard` 对账。共新增 1 个计划文件、修改 6 个文件，无删除。

| File | Action | Change |
| ---- | ------ | ------ |
| `docs/plans/2026-12-09-codex-settings-launcher-implementation-plan.md` | Add | 保存批准的执行计划、实际变更范围与验证记录。 |
| `src/chrome.js` | Modify | 重做设置及帮助菜单；保留宿主设置回调和原生 footer 节点，补足窄窗与动态分组回焦。 |
| `src/client.js` | Modify | 增加显式启用的侧向菜单定位和独立指针范围；复用插件支持外链。 |
| `src/style.css` | Modify | 移除头像样式；仅在齿轮及两级菜单应用紧凑布局、半透明表面和减弱动态样式。 |
| `scripts/test-client.mjs` | Modify | 扩展 ASAR/Playwright 夹具，覆盖宿主参数、定位、原生条目及两级焦点。 |
| `scripts/test-theme.mjs` | Modify | 更新局部几何、图标和共享表面隔离断言。 |
| `lib/client.js` | Modify | 从本工作树的源码重建；`lib/` 其他文件无变更。 |

## 5. Verification Checklist

- [x] **主流程（夹具）：** 点击或 Enter 打开、展开态、无参设置回调仅一次，宿主 `settingsOpen` 关闭菜单并接管焦点；默认、改绑、解绑和 `aria-keyshortcuts` 已测。未新增全局快捷键；真机 Space 和实际快捷键见待验收项。
- [x] **帮助与关闭（夹具）：** 点击、Enter、ArrowRight 进入；方向键与 Home/End 按层处理，ArrowLeft/Escape 逐级返回，正反 Tab 正常退出，外点不抢焦点。两条 HTTPS 目标和 `window.open` 参数已验证，不渲染没有宿主动作的智能伙伴项。
- [x] **相关流程（自动化）：** 原生 footer 零项、动态出现/移除、隐藏、原事件、独立弹窗、抽屉跳过、rail 让行规则与还原；归档设置订阅、更新按钮的宿主转发和提示映射，以及相邻项目、模型、视图和摘要菜单回归。
- [x] **边界与主题（夹具）：** 账号回退、异常、慢响应、长名称、短窄边界和滚动回焦；浅深切换、减弱动态、共享表面隔离通过。以 DPR 1 截图核对有效行，未用空行补齐智能伙伴。
- [ ] **Windows 原生桌面待验收：** 未安装或启用试验版插件到用户当前 DSH 配置。仍需在同一 Windows 缩放和宿主背景下对照字体、色值和图标，核对多个 DPI；手动验证齿轮 Space、真实设置快捷键、两条外链跳转、侧栏开合/更新入口，以及卸载时的宿主表现。不宣称像素级一致。
- [x] **Test（已执行）：** Chrome + Playwright + DSH ASAR 下运行定向和全量回归，执行结果及未通过项见日志。
- [x] **Build：** `npm run build` 退出 0；在 `lib/` 中仅 `client.js` 有差异。
- [x] **Lint / Typecheck：** 两者均无独立脚本，不适用；另做 JS 语法和 Git whitespace 检查。
- [x] **交付核对：** 已按工作树实际 diff 对账。报告按 `Implementation Result / Changed Files / Completed Plan Steps / Verification / Notes / Final Summary` 分列实测结果和待验收项。

获批后的最终命令（Git Bash；不在计划评审阶段运行 build 或写入测试）：

~~~bash
export DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
npm run
npm run build
node --test --test-concurrency=1 scripts/test-client.mjs scripts/test-theme.mjs scripts/test-icon-assets.mjs
npm test
for file in src/chrome.js src/client.js scripts/test-client.mjs scripts/test-theme.mjs lib/client.js; do
  node --check "$file" || exit 1
done
git diff --check
git diff --name-status
git status --short --branch
~~~

## Plan Adjustment

- **原计划：** 在当前分支基线上建立独立工作树，运行浏览器测试和全量回归。
- **已批准的验证调整：** 默认 `msedge` 渠道在本机未安装，改用已安装的 Chrome（`DSC_BROWSER_CHANNEL=chrome`）。未改动的串行基线为 429 通过、1 失败、0 跳过；`scripts/test-body-work-steps.mjs` 的展开动画时序断言在基线和单测复跑中均曾失败。按用户确认记录为既有、超出本功能范围的问题，继续实施，不修改或跳过该测试。
- **修改范围：** 无新增范围。评审指出的两级菜单缩窗、移除聚焦 footer 项及短窗回焦问题由第 2、3 步的现有文件处理。拆出了仅侧向适配使用的 `onUnfit` 回调，以免尺寸关闭和外部点击共用回焦逻辑。

## Execution Log

### Step 1 Completed

- **Changed:** `src/chrome.js`、`scripts/test-client.mjs`、`lib/client.js`。
- **Summary:** 使用宿主账号名和非交互标题；从宿主接收实际键位，仍无参调用 `openSettings()`。请求失败回退到「账号」，忽略过期响应。
- **Verification:** 旧 bundle 两项测试均按预期失败；构建后 2 通过、0 失败、0 跳过。

### Step 2 Completed

- **Changed:** `src/client.js`、`src/chrome.js`、`scripts/test-client.mjs`、`lib/client.js`。
- **Summary:** 保持右侧底对齐，窄窗回退到齿轮上方；从已定位的面板边界布局第三方原生分组，空间不足则恢复原样。
- **Verification:** 旧 bundle 未在齿轮右侧展开，旧分组算法在空间不足时仍返回布局。构建后 13 通过、0 失败、0 跳过。覆盖正常和短窗、缩放恢复、滚动、零项、隐藏、多项、抽屉与清理。

### Step 3 Completed

- **Changed:** `src/chrome.js`、`src/client.js`、`scripts/test-client.mjs`、`lib/client.js`。
- **Summary:** 帮助子菜单打开 DSH 文档及插件 README。子菜单独立处理方向键；第三方浮层保留自己的 Escape，外点不抢焦点。
- **Verification:** 旧 bundle 无「帮助」；构建后 15 通过、0 失败、0 跳过。正反 Tab、逐级退出、窄窗及两条 `window.open` 调用参数在夹具通过。另用 `curl` 确认两个 GitHub 目的地均返回 HTTP 200；未在原生桌面手点打开外部浏览器。

### Step 4 Completed

- **Changed:** `src/style.css`、`scripts/test-client.mjs`、`scripts/test-theme.mjs`、`lib/client.js`。
- **Summary:** 紧凑行、分隔线、键位、图标与两级面板样式局部生效，复用共享圆角和阴影。未修改共享令牌、图标清单、导航、更新、归档、依赖或构建配置。
- **Verification:** 旧 CSS 在行高和头像断言上失败；构建后 5 项设置浏览器用例及 30 项主题/图标用例通过，0 失败、0 跳过。Windows 上的 Chrome 夹具截图（DPR 1）测得按钮 36×36、面板 228×114、距齿轮 4px、底边高 2px。和图二对齐比较时，「设置」与「帮助」文字纵向位置接近；标题相差约一行，符合省略「显示智能伙伴」的结构。标题字色、字形与原图仍有差异，夹具背景/字体环境也不等同于桌面宿主。

### 评审复验

- 先以浏览器用例复现，再修正三个焦点问题：从帮助缩窗关闭回到齿轮、聚焦的第三方入口移除后回焦且不抢独立浮层焦点、短窗 ArrowLeft 返回时把帮助行滚入可见区。修改仅涉及已批准的源码、测试和构建产物。
- 重构建后运行设置、帮助、footer 和相邻菜单测试：19 通过、0 失败、0 跳过。最终定向回归（`test-client`、`test-theme`、`test-icon-assets`，串行）132 通过、0 失败、0 跳过。
- Node `v24.19.0`、npm `11.17.0`、DSH `0.2.2-rc.5` 的 ASAR、Playwright 与已安装的 Chrome。最终 `npm run build` 成功（client 828544 bytes，navigation 260 bytes）；五个 JS/测试/产物文件的 `node --check` 和 `git diff --check HEAD` 通过。没有独立 lint / typecheck 脚本。

### 全量回归

| 运行 | 通过 | 失败 | 跳过 | 结果 |
| ---- | ----: | ----: | ----: | ---- |
| 无改动基线，Chrome 串行 | 429 | 1 | 0 | `test-body-work-steps.mjs` 的局部展开动画时序断言失败。 |
| 评审修正前，`npm test` | 434 | 1 | 0 | `test-body-smoothing.mjs:346` 在 500ms 观察点仅显示 886/4104px；该用例直接加载未修改的正文实现，不加载菜单 bundle。 |
| 评审修正前，串行复跑 | 434 | 1 | 0 | 上一行的 Markdown 用例通过，基线的局部展开动画断言再次失败。 |
| 最终构建，定向串行回归 | 132 | 0 | 0 | 8 项设置入口浏览器用例均执行；更新、归档和邻接菜单回归通过。 |
| 最终构建，`npm test` | 438 | 0 | 0 | 正常并发运行退出 0，未跳过用例；未修改正文实现或测试。 |

最终日志目录（本机 Git Bash）：`/tmp/dsc-settings-reviewed.ZgCgeES8`。早期时序波动保留在记录中，不视为本次修复。

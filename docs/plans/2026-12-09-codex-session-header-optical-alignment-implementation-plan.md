# Implementation Plan

**主题：Codex 会话标题与文件夹图标的光学对齐**

**状态：已执行；实施与本地合并的验证分别见执行日志。**

> **执行要求：** 获批后用 Superpowers 的 `executing-plans` 逐步执行，按 `test-driven-development` 先记录红测再改产品代码；按步骤报告验证；Coding 完成后根据实际差异统一填入变更记录和执行日志。

**Goal:** 让插件会话头的当前标题与左侧文件夹图形在单行时达到图 2 所示的光学对齐。

**Architecture:** 原标题和视图继续由 DSH 持有；插件只替换增强会话头中工作区标记的内部图形，继续使用同一个挂载开关和 CSS 作用域。

**Tech Stack:** Windows DSH、React 槽位、CSS、Node ≥20、Playwright 和本机 DSH ASAR。

## Global Constraints

- 改动范围限于 `src/chrome.js`、`src/header.css`、`scripts/test-client.mjs`、`scripts/test-theme.mjs`、构建生成的 `lib/client.js` 和本文。保持现有命名与风格，不增加依赖，不手改生成文件。
- 不更换宿主槽位、状态所有者、标题字体或换行规则；不修改项目归属、新建对话、视图、摘要、侧栏、菜单和提示行为。
- 既有未提交文件和审阅期间其他任务的改动不属于本计划。开始 Coding 前重看分支、目标函数和测试；发现目标或影响范围变化时先写 `Plan Adjustment`，等待批准。不自行提交、推送或安装插件。

## 1. Goal

**要做：** 用仓库已有的 `siteFolder` 在增强头部渲染 16×16 图形，以图 2 的笔画位置和大小为基准；保留 22×22 工作区标记和标题盒、双行布局以及非增强样式。先试无位移；仅在实测需要且不改变布局时允许给该 SVG 一个固定的局部亚像素或 1px 校正。

**不做：** 不修复已知的窄窗多行面包屑中心差，不改整条工具栏的高度、横向间距、标题字重、共享图标令牌或资产，不从设计站、Firefox 或 Codex 包导入 SVG、字体或样式。增强开关关闭时保留当前通用文件夹渲染。

**成功标准：**

- Windows 1× 下对图 1、图 2 和修复结果裁切对照。单行中文参考以图 2 的笔画同高为目标；固定 Windows 夹具中，中文、英文和中英文混排的文件夹与标题笔画中心差均 ≤1 CSS px。参考文件夹可见笔画约 14×12 px；固定阈值下允许宽高各 ±1 px 的光栅化差异。不拿布局盒或 SVG 画布中心代替笔画验收。
- 标记保持 22×22、SVG 渲染盒 16×16，标题、标记外框和同排控件不发生位移。提示锚点、Tab 顺序、无障碍名称、侧栏收起的新建入口和原生操作保持不变。
- 带本机 ASAR 和浏览器的新增用例实际运行，且能在修复前因原图形的笔画尺寸或对齐失败、修复后通过；主题、图标、标题 presenter、摘要/视图回归与全量测试、构建、JS 语法检查通过。未实际验证的场景必须明示。

## 2. Current Understanding

### Evidence and design reference

| 场景 | 文件夹笔画 y | 标题笔画 y | 文件夹中心相对标题 |
| --- | --- | --- | --- |
| 图 1 插件原图 | 12–25 | 12–23 | 低 1 px |
| 图 2 Codex 原图 | 40–51 | 40–51 | 同高 |
| Windows 1× 夹具，当前 bundle | 14–26 | 14–25 | 低 0.5 px |
| 同夹具，`siteFolder`、16px、无位移 | 14–25 | 14–25 | 中文同高；另一个英文样本仍高 1.5px |

- Windows 夹具加载本机 DSH `0.2.2-rc.5` 的真实标题组件、宿主样式和仓库 bundle，不是图 1 的实时宿主。正常单行时标记外框与标题布局盒中心均为 y=20。当前自绘 `Icon('folder')` 的 path 在 16 单位画布中的纵向中心约为 9.35，而非 8；按 20px 绘制并上移 1px 后仍偏低。再上移 1px 只能改变位置，无法复现参考图的大小。
- [design.md](https://codex-design.beacon.host/design.md) 与 [展示 CSS](https://codex-design.beacon.host/codex-design.css) 的 16px 行图标/20px 主要操作图标是比对依据。展示页 46px、常规字重的 Toolbar 不等于图 2；[回收标记报告](https://codex-design.beacon.host/app-markup-report.md) 没有提供完整运行时标题组合。优先以图 2 的可见比例为验收基准，沿用仓库 `assets/icons.json` 中已有的 20 单位 `siteFolder` 资产，不假定它与 Codex 文件逐字相同。
- 宽窗问题是笔画，不是 Grid 对齐；在 668px 的同一夹具中，长子会话面包屑会折成两行，文件夹对齐整个导航块的中心，与第二行当前标题盒中心相差约 16px。这是既有不同问题，不纳入本轮修复，但要确认没有恶化。

### Ownership and flow

1. **标题：** 宿主 `ConversationHeader` 保留 `conversation.header.leading`，并为选中会话渲染 `conversation.session.header`。宿主 `ConversationSessionHeader` 从会话列表 `displayTitle` 生成标题，子会话沿 `parentId` 生成面包屑。插件不创建第二份标题或导航。
2. **图标：** `src/client.js` 的 `apply()` 注册 `makeCollapsedNewChat(scope)`。`src/chrome.js` 的 leading 从 `ctx.sessions.list` 的唯一 `retainedBy.mainView` 和 `ctx.workspaces.list` 解析归属；优先 `sessionIds`，不唯一或无成员时按 `cwd` 最长唯一匹配，不能确定时隐藏。名称或路径供 tooltip 和无障碍名称使用，外层 span 是提示与聚焦锚点。收起时相邻按钮独立调用 `uiWorkspace.startSession()`。
3. **增强样式：** `src/body.js` → `src/header.js` 的 `mountCodexHeader()` 同步 body 标记与 `headerPresentation`；`src/chrome.js` 的 presenter 根据宿主 corner、导航末项和原生 tab 锚点标记 DOM。DOM、字体和尺寸变化触发同步，卸载恢复原标记/样式。`src/header.css` 用 Grid 和 `display: contents` 把标题与 leading 放在同一行；旧规则仅把 SVG 设为 20px 并上移 1px。`src/header.mjs` 的 `/header` 兼容入口不变。
4. **下游：** `viewRowPlan()` 以操作区、可用头宽、摘要按钮宽度预算视图行，宿主仍决定标签页和四格菜单。`src/session-summary.js` 的触发器及焦点不改。`siteFolder` 的项目选择器、`src/style.css` 的通用标记和侧栏样式不改。构建由 `scripts/build.mjs` 把 JS、CSS 与本地图标编入 `lib/client.js`。

**计划参考基线：** `codex/codex-design-five-fixes`，原调查 `9dc4945`；撰写中分支推进到 `e7066c2`（归档设置），改动与本次 leading、header CSS 及其专项断言不重叠。正式执行前重新校验工作树和生成包；已通过的只读基线不是修复后的测试结果。

## 3. Implementation Steps

### Step 1

#### Target

`scripts/test-client.mjs`：在摘要/视图浏览器用例附近新增独立的 `headerOpticalBrowser(t)` 和 `conversation header aligns folder ink with the current title`；复用文件内的 `openModelPickerAsar`、`chromium`、`browserPath`、`modelPickerBrowserSkip`。不改现有夹具。

#### Current Behavior

头部测试主要检查 CSS 字符串、presenter 几何与摘要/视图行为，不检查实际工作区图形和标题的屏幕笔画。

#### Change

- [ ] 使用 Windows 1× 夹具，内存加载真实宿主标题与 CSS、当前生成包、稳定会话/工作区快照。只在夹具内暴露必要的组件，禁止写回 ASAR 或复制产品标题样式。
- [ ] 按下面的接线和断言加入用例。坐标按 1× PNG 的可见笔画测量，不使用 `Range` 代替；先断言图形笔画，再检查布局盒和关闭增强后的回退。

~~~js
async function headerOpticalBrowser(t) {
  const routes = new Map();
  const asar = openModelPickerAsar(asarPath);
  try {
    const prefix = 'dsh/node_modules/@deepseek-ai/dsh-web-frontend/dist/assets/';
    const asset = regex => [...asar.files.keys()].find(key => key.startsWith(prefix) && regex.test(path.basename(key)));
    const index = asar.read(asset(/^index-.*\.js$/)).toString('utf8');
    const boot = index.match(/(?:const|let|var)\s+([$\w]+)=globalThis\.dshDesktopBoot/);
    const table = index.match(/function ([$\w]+)\(\)\{return\{react:/);
    assert.ok(boot && table, 'host module table must be discoverable');
    const vendor = asset(/^vendor-.*\.js$/);
    routes.set('/host.js', ['text/javascript', index.slice(0, boot.index) + '\nwindow.fixtureModules=' + table[1] + '();']);
    routes.set('/' + path.basename(vendor), ['text/javascript', asar.read(vendor)]);
    routes.set('/host.css', ['text/css', asar.read(asset(/^index-.*\.css$/))]);
    routes.set('/vendor.css', ['text/css', asar.read(asset(/^vendor-.*\.css$/))]);
    const entry = 'dsh/node_modules/@deepseek-ai/dsh-client-ui-conversation/lib/client.js';
    const host = asar.read(entry).toString('utf8');
    const exportAnchor = 'exports.Config=Config;';
    assert.ok(host.includes(exportAnchor), 'host conversation export must be discoverable');
    routes.set('/conversation.js', ['text/javascript', host.replace(exportAnchor,
      'exports.fixture={ConversationHeader,ConversationSessionHeader};' + exportAnchor)]);
  } finally { asar.close(); }

  const raw = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const returnAnchor = '    return module.exports;';
  assert.ok(raw.includes(returnAnchor), 'plugin bundle export must be discoverable');
  routes.set('/plugin.js', ['text/javascript', raw.replace(returnAnchor,
    'module.exports.fixture={makeCollapsedNewChat,headerPresentation,CSS_TEXT,HEADER_CSS_TEXT}; return module.exports;')]);

  async function setup() {
    await import('/host.js');
    const modules = { ...window.fixtureModules };
    const requireModule = Object.assign(id => {
      if (!(id in modules)) throw Error('Missing ' + id);
      return modules[id];
    }, { asset: value => '/fixture-asset/' + value });
    window.__ModuleLoader__ = { load: definition => {
      modules[definition.id] = definition.factory(requireModule);
    } };
    await import('/conversation.js');
    await import('/plugin.js');
    const P = modules['@xinxing1708/dsh-codex-style'].fixture;
    const C = modules['@deepseek-ai/dsh-client-ui-conversation'].fixture;
    const React = modules.react, h = React.createElement;
    const style = document.createElement('style');
    style.textContent = P.CSS_TEXT + '\n' + P.HEADER_CSS_TEXT;
    document.head.append(style);
    const store = initial => {
      let value = initial;
      const listeners = new Set();
      return {
        getSnapshot: () => value,
        subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener); },
        set(next) { value = next; for (const listener of [...listeners]) listener(); }
      };
    };
    const session = { blank: false }, conversation = {};
    const views = [{ id: 'chat', label: '对话' }, { id: 'trajectory', label: '轨迹' }];
    const view = { view: 'chat' }, entryPins = [];
    const catalog = displayTitle => ({ ids: ['a'], byId: { a: {
      id: 'a', origin: 'user', retainedBy: { mainView: 1 }, cwd: 'C:/repo', displayTitle
    } } });
    const sessions = store(catalog('会话归档弹窗调查与方案'));
    const workspaces = store({ items: [{ workspaceId: 'w', title: 'Workspace', path: 'C:/repo', sessionIds: ['a'] }] });
    const Leading = P.makeCollapsedNewChat({
      sessions: { list: sessions }, workspaces: { list: workspaces }, uiWorkspace: { startSession() {} }
    });
    const button = (label, width) => h('button', { type: 'button', style: { width, height: 26 } }, label);
    const useSessions = select => select(React.useSyncExternalStore(sessions.subscribe, sessions.getSnapshot));
    const renderSlot = (name, props, options) => {
      const slots = {
        'conversation.header.leading': () => h(Leading),
        'conversation.session.header': () => h(C.ConversationSessionHeader, {
          ...props, sessionId: 'a', useSessions, useConversationViews: select => select(views),
          useStore: select => select(view), useEntryPins: select => select(entryPins),
          useEntryActions: () => true, useContextMenu: () => ({ getTriggerProps: () => ({}) }),
          selectView() {}, setPinned() {}, open() {}, t: key => key, renderSlot,
          renderFactorySlot: () => button('···', 28)
        }),
        'conversation.session.header.actions': () => h(React.Fragment, null,
          button('极简 + 标准工具', 96), button('1 个后台任务', 100)),
        'conversation.session.header.corner': () => button('□', 28),
        'conversation.session.header.lineage': () => options?.fallback
      };
      return h('div', { 'data-slot': name, style: { display: 'contents' } }, slots[name]?.());
    };
    window.setFixtureTitle = text => sessions.set(catalog(text));
    window.setFixtureHeader = enabled => {
      document.body.toggleAttribute('data-dsc-codex-header', enabled);
      P.headerPresentation.set(enabled);
    };
    window.setFixtureHeader(true);
    modules['react-dom/client'].createRoot(document.getElementById('fixture')).render(h(C.ConversationHeader, {
      sessionId: 'a', useSession: select => select(session),
      useConversation: select => select(conversation), renderSlot
    }));
  }

  const html = '<!doctype html><html lang="zh-CN" data-platform="win32"><meta charset="utf-8">' +
    '<link rel="stylesheet" href="/host.css"><link rel="stylesheet" href="/vendor.css">' +
    '<body data-dsh-codex-style="fixture" data-dsc-color-scheme="light" style="background:#fff">' +
    '<main id="fixture"></main><script type="module">await (' + setup.toString() + ')()</script>';
  routes.set('/', ['text/html', html]);
  const browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-proxy-server'] });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1501, height: 200 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const item = routes.get(new URL(route.request().url()).pathname);
    return item ? route.fulfill({ contentType: item[0], body: item[1] }) : route.fulfill({ status: 404 });
  });
  await page.goto('http://header-optical.fixture/');
  await page.locator('[data-dsc-header-title]').waitFor().catch(error => {
    throw Error(error.message + '; page errors: ' + errors.join(' | '));
  });
  return { page, errors };
}

test('conversation header aligns folder ink with the current title', {
  skip: process.platform === 'win32' ? modelPickerBrowserSkip : 'Windows host title font baseline'
}, async t => {
  const { page, errors } = await headerOpticalBrowser(t);
  const mark = page.locator('[data-conversation-header-leading] .dsc-workspace-mark');
  const icon = mark.locator('svg');
  const center = box => box.y + box.height / 2;
  for (const title of ['会话归档弹窗调查与方案', 'Playwright header alignment', '制定乐从钢铁世界地图四场景 V1.3 实施计划']) {
    await page.evaluate(text => window.setFixtureTitle(text), title);
    const label = page.locator('[data-dsc-header-title]').getByText(title, { exact: true });
    await label.waitFor();
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    });
    const [markBox, iconBox, titleBox] = await Promise.all([mark.boundingBox(), icon.boundingBox(), label.boundingBox()]);
    assert.ok(markBox && iconBox && titleBox, 'mark, SVG and current label must have layout boxes');
    const png = await page.screenshot({ scale: 'css', animations: 'disabled' });
    const [folderInk, titleInk] = await page.evaluate(async ({ encoded, boxes }) => {
      const bytes = Uint8Array.from(atob(encoded), value => value.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext('2d');
      context.drawImage(bitmap, 0, 0);
      bitmap.close();
      const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
      return boxes.map(box => {
        let left = Infinity, right = -1, top = Infinity, bottom = -1;
        for (let y = Math.max(0, Math.floor(box.y)); y < Math.min(height, Math.ceil(box.y + box.height)); y++) {
          for (let x = Math.max(0, Math.floor(box.x)); x < Math.min(width, Math.ceil(box.x + box.width)); x++) {
            const i = (y * width + x) * 4;
            const luma = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
            if (luma >= 192) continue;
            left = Math.min(left, x); right = Math.max(right, x);
            top = Math.min(top, y); bottom = Math.max(bottom, y);
          }
        }
        return right < 0 ? null : { width: right - left + 1, height: bottom - top + 1, y: (top + bottom) / 2 };
      });
    }, { encoded: png.toString('base64'), boxes: [iconBox, titleBox] });
    assert.ok(folderInk && titleInk, 'both crops must contain visible ink');
    assert.ok(Math.abs(folderInk.width - 14) <= 1 && Math.abs(folderInk.height - 12) <= 1,
      'folder ink must match the reference footprint: ' + JSON.stringify(folderInk));
    assert.ok(Math.abs(folderInk.y - titleInk.y) <= 1, title + ': ' + JSON.stringify({ folderInk, titleInk }));
    assert.deepEqual([markBox.width, markBox.height], [22, 22]);
    assert.deepEqual([iconBox.width, iconBox.height], [16, 16]);
    assert.ok(Math.abs(center(markBox) - center(titleBox)) <= 0.5, 'row layout must remain centered');
  }
  assert.equal(await mark.getAttribute('aria-label'), 'Workspace');
  await page.evaluate(() => window.setFixtureHeader(false));
  await page.locator('[data-dsc-conversation-header]').waitFor({ state: 'detached' });
  assert.equal(await mark.locator('.dsc-site-icon').count(), 0);
  assert.equal(await icon.getAttribute('viewBox'), '0 0 16 16');
  assert.deepEqual(errors, []);
});
~~~

#### Reason

20px 画布加 `-1px` 不是验收指标。旧图形在夹具中约有 16px 宽可见笔画，能在旧实现也达到部分文字中心容差时仍检出与图 2 的尺寸差。

#### Risk

快照每次返回新对象会触发 React 更新循环；复用稳定存储。明确限制 Windows 光栅基线，不让缺失 ASAR、浏览器、字体或定位器错误冒充功能红测。浏览器脚本只使用离线拦截的夹具资产，截图不写入仓库。

#### Verification

- [ ] Coding 开始后，从仓库根目录在 Bash 中配置已核对的本机路径，先在**未修改产品代码的生成包**上执行：

~~~bash
export DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar'
export DSC_PLAYWRIGHT_PATH='D:/Develop/playwright-cli/node_modules/playwright'
export DSH_BROWSER_EXECUTABLE='D:/Develop/playwright-browsers/chromium-1254/chrome-win64/chrome.exe'
node --test --test-name-pattern='conversation header aligns folder ink with the current title' scripts/test-client.mjs
~~~

- [ ] 期望运行 1 个用例、0 跳过，失败原因是笔画尺寸/对齐，不是夹具错误；记下三个实测样本和当前使用的宿主/浏览器版本。若首个断言中断测试，修复前剩余样本可沿用只读取证方式单独测量。

### Step 2

#### Target

- `src/chrome.js`：`makeCollapsedNewChat() → ConversationHeaderLeading` 的 mark 图形。
- `src/header.css`：增强头部第一行规则和文件夹 SVG 规则。
- `lib/client.js`：由已有构建命令写入更新，不手改。

#### Current Behavior

leading 直接把 `useSource(headerPresentation)` 交给 presenter 并始终渲染通用 `Icon('folder')`。增强 CSS 把 22px 标记内的 SVG 放大到 20px 并上移 1px；顶部注释把实际的 Grid/`display: contents` 误写成显式 flex 行。

#### Change

- [ ] 在同一个 React 渲染中读取一次现有 `headerPresentation` 并复用，不加状态或 effect：

~~~js
const headerEnabled = useSource(headerPresentation);
useConversationHeaderChrome(marker, headerEnabled);
~~~

- [ ] 只替换标记的子节点表达式。保留原有 `name &&` 外框条件、属性、指针/焦点处理和新建按钮：

~~~js
      }, headerEnabled
        ? h(PrototypeIcon, { name: 'siteFolder', className: 'dsc-site-icon' })
        : h(Icon, { name: 'folder' })),
~~~

- [ ] 用下列规则替换旧 20px SVG 规则，保留原有 22px 外框规则。修正相邻注释以说明两行来自 Grid 和 `display: contents`，不动布局声明：

~~~css
body[data-dsh-codex-style][data-dsc-codex-header] [data-conversation-header-leading] .dsc-workspace-mark > .dsc-site-icon svg { display: block; width: var(--cx-icon-sm, 16px); height: var(--cx-icon-sm, 16px); }
~~~

- [ ] 先测无位移。若英文/混排样本仍超线，从测量符号确定方向，在夹具中试一个固定 `0.5px` 和 `1px` 位移（当前样本图标偏高，先试向下）。只有同一数值通过三个样本且不改变标记盒和图 2 的视觉比例，才将 `transform: translateY(0.5px)` 或实测通过的同类值写入这一条规则；记下比较数据。若没有共享值满足目标，暂停并更新 `Plan Adjustment`，不要升容差、换测试文案、按语言设样式或改标题。
- [ ] 用 `npm run build` 生成 bundle，检查其它生成文件内容未变化。

#### Reason

复用同一素材的现有 `PrototypeIcon` 流程和 16px 令牌，修正画布内笔画而非移动标题；保留 22px 锚点使相邻控件、提示和交互几何不变。

#### Risk

字体和缩放影响抗锯齿；不能把中文样例的无偏移结果当作英文通过。放大或缩小外框则会触发标题列与后续视图预算变化，禁止调整外框/列。现有 CSS 静态测试此时仍锁定旧 20px/位移，下一步只更新过时断言。

#### Verification

- [ ] `npm run build` → `node --check lib/client.js` → 重跑 Step 1 的浏览器命令，期望 1 通过、0 跳过；记录三组笔画和盒子数据。比较截图若不能达到图 2 的同高观感，不能仅凭测试宣告 1:1。
- [ ] 用 `git diff --name-only -- lib` 核对仅预期的 `lib/client.js` 内容有变；另外看工作树和差异块，不覆盖其他任务的更新。

### Step 3

#### Target

`scripts/test-theme.mjs`：`primary controls, hover icons, and header title ship in the generated bundle`。`scripts/test-header-tabs.mjs`、`scripts/test-icon-assets.mjs` 现有检查只运行，不修改。`scripts/test-client.mjs` 运行新增视觉与既有摘要/视图验证。

#### Current Behavior

生成包检查冻结了图标 20px 和 `translateY(-1px)`，但这两个值是旧实现的补偿。标题 600、leading 间距、22px 外框、动作行和视图胶囊断言仍是现有行为保护。

#### Change

- [ ] 保留上述保护，替换旧的 SVG 尺寸断言，移除旧 `-1px` 的固定值断言；用 Step 1 的真实像素能力验证位移结果，不在静态检查中重新冻结补偿值：

~~~js
assert.match(headerCss,
  /body\[data-dsh-codex-style\]\[data-dsc-codex-header\] \[data-conversation-header-leading\] \.dsc-workspace-mark > \.dsc-site-icon svg\s*\{[^}]*width:\s*var\(--cx-icon-sm,\s*16px\)[^}]*height:\s*var\(--cx-icon-sm,\s*16px\)/);
~~~

- [ ] 运行回归与桌面检查，填写本文 Checklist 和 Execution Log；列明无法执行的检查、原因及未验证风险。

#### Reason

让生成包检测能在未进入视觉用例时保护 CSS 作用域和外框，同时沿用现有 presenter 及摘要/视图浏览器测试保护相邻逻辑。

#### Risk

全量测试允许有环境依赖项跳过；新增视觉用例及摘要/视图用例在已配置 Windows 环境中不能跳过。不要为了减少失败改动归档、项目选择器、其他主题断言或宿主设置。

#### Verification

- [ ] 在 Step 1 环境执行下列命令。期望命令均退出 0，专项浏览器筛选 2 通过、0 跳过；全量结果记录通过、失败、跳过数和原因。

~~~bash
node --check lib/client.js
node --test scripts/test-header-tabs.mjs scripts/test-theme.mjs scripts/test-icon-assets.mjs
node --test --test-name-pattern='conversation header aligns folder ink with the current title|summary popover keeps host tabs and independent keyboard focus' scripts/test-client.mjs
npm test
git diff --check
~~~

## 4. Changed Files Tracking

Coding 结束后按实际工作树差异记录，只列已改动文件。

| File | Action | Change |
| --- | --- | --- |
| `lib/client.js` | Modify | 通过构建更新模块中的头部逻辑和样式。 |
| `scripts/test-client.mjs` | Modify | 增加真实 DSH 标题组件的 Windows 笔画和回退回归。 |
| `scripts/test-theme.mjs` | Modify | 断言增强头部的 16px 规则，移除旧的 20px 和固定偏移断言。 |
| `src/chrome.js` | Modify | 仅在增强头部复用 siteFolder，保留通用图标回退和外层交互。 |
| `src/header.css` | Modify | 增强头部内绘制 16×16 SVG 并下移 0.5px，保留标记外框和布局。 |
| `docs/plans/2026-12-09-codex-session-header-optical-alignment-implementation-plan.md` | Add | 保存批准计划、实际变更与验证结果。 |

## 5. Verification Checklist

- [x] **主流程／视觉：** 1501 CSS px Windows 宿主夹具在浅色、深色各测 1× 和 1.25× 设备缩放。按像素归一与参考图比较，单行样本中心差均 ≤1 CSS px；非桌面逐像素复刻。数据见 Step 2。
- [x] **文本及边界（夹具）：** 覆盖三种语言样本、标题更新、切换会话、空白与恢复、无工作区和归属不唯一。900 / 668 / 420 CSS px 比较长子会话面包屑，父级导航回调有效，未出现新溢出或布局变化。668 / 420 px 既有多行中心差约 16 px，不在本轮处理。
- [x] **交互／启停（夹具）：** hover 与 Tab 能显示提示，锚点和焦点环与基线一致；收起状态的新建按钮尺寸、位置及回调不变，展开后隐藏；关闭增强时回退到原图标，重新开启后焦点仍在标记，卸载后提示清除。
- [ ] **相邻流程（部分覆盖）：** 夹具确认模式、后台任务及右上角控件仍可点击；在 900 / 420 CSS px 验证了由宿主组件接线的对话、轨迹、更多菜单和滑块，并通过了摘要的焦点、宽窄窗和项目选择器相关回归。未安装到 DSH 桌面实测独立智能体控件、真实宿主的新建会话与应用级主题/缩放链路。
- [x] **Test：** 光学测试在未改生成包上按预期失败，修复后通过且未跳过；主题、图标、presenter 33/33；光学与两个摘要浏览器用例复跑 3/3。`npm test` 默认并发两轮存在非稳定失败；同一组 20 个测试入口以 `--test-concurrency=1` 复验 362/362，0 失败、0 跳过。
- [x] **Build：** `npm run build` 通过。对照基线验证 `lib/client.js` 只嵌入此次 `chrome.js` 和 `header.css` 的改动；其它生成文件无变化。
- [x] **Lint：** 项目无独立 lint 脚本；`git diff --check` 通过（差异检查，不是 lint）。
- [x] **Typecheck：** 项目无独立 typecheck 脚本；`node --check lib/client.js` 和两份改过的测试脚本语法检查通过（不是类型检查）。

## Plan Adjustment

无。未扩大范围、未修改计划外文件或放宽验收。串行重跑只调整测试运行参数。

## Execution Log

工作树：`D:/code/ai/dsh-codex-style/worktrees/codex-session-header-optical-alignment`；分支：`codex/session-header-optical-alignment`；基线：`codex/codex-design-five-fixes` 的 `e7066c2`。基线包与目标源码相符；正文平滑套件默认找不到 Edge，借助现有 Chromium（`PLAYWRIGHT_BROWSERS_PATH`、`DSC_BROWSER_CHANNEL=chromium`、`CODEX_PLAYWRIGHT_MODULE`）后，改动前 `npm test` 361/361、0 跳过。实施验收期间未提交、推送、合并或安装插件。

### Step 1 Completed

- **Modified:** `scripts/test-client.mjs`
- **Changes:** 新增 Windows 1× 光学回归；读本机 DSH 0.2.2-rc.5 真实标题组件与样式，通过 Chromium 158.0.8127.18（Playwright `1.66.0-alpha-1794252756000`）量取笔画，另验布局和增强关闭的回退。
- **Reason:** 检出原图形的可见尺寸偏差，而非仅对比标题盒与标记盒。
- **Verification:** 依本步骤命令在未改生成包上红测，1 失败、0 跳过；旧笔画 `16×13 px` 超出宽度容差。三组文件夹 y=14–26、中心 y=20；中文、英文、混排标题中心分别为 19.5 / 21 / 19.5，旧中心差 `+0.5 / −1 / +0.5 CSS px`。

### Step 2 Completed

- **Modified:** `src/chrome.js`、`src/header.css`、`lib/client.js`
- **Changes:** 只在增强头部渲染已有 `siteFolder`，用 `16×16` 画布和 `translateY(0.5px)`。保留 `22×22` 标记、标题布局和关闭增强时的通用文件夹。
- **Reason:** 无位移时英文中心差 `−1.5px` 不达标；`+0.5px` 与 `+1px` 均通过三组样本。选较小值，中文与混排残差为 `+0.5px` 而非 `+1px`。
- **Verification:** `npm run build`、`node --check lib/client.js` 通过；生成文件仅 `lib/client.js` 有内容变化。光学绿测 1/1、未跳过。统一 1× 阈值下，图 1 文件夹 `16×13`、图 2 `14×12`、修复后 `14×11 px`；修复后文件夹 y=15–25，中文标题 y=14–25，与图 2 同高参考接近但不声称像素相同。1× 深浅主题的三组中心差均为 `+0.5 / −1 / +0.5 CSS px`；1.25× 设备缩放下，按 CSS px 归一，笔画约 `13.6×12`、三组差 `+0.4 / −0.4 / +0.4 CSS px`。对照基线，标记位置和标题盒不变。

### Step 3 Completed

- **Modified:** `scripts/test-theme.mjs`
- **Changes:** 用双 body 标记及 leading 作用域验证新 16px 规则，移除旧 20px 与 `-1px` 断言，其余头部保护保持不变。
- **Reason:** 静态检测保护作用域和尺寸，像素用例负责验证光学位置，不冻结数值微调。
- **Verification:** 主题、图标、presenter 专项 33/33，计划内浏览器专项 2/2，增加另一个摘要用例后复跑 3/3，均未跳过。与基线对照，窄窗导航和相邻控件几何、提示锚点、焦点环、新建按钮不变；切换会话、启停和回退通过夹具检查。900 / 420 CSS px 下宿主 View 行能选中轨迹、经更多菜单选择溢出视图并隐藏滑块，再切回对话；轨迹滑块位置 48px、宽 44px，宽窗同行、窄窗独立行，均与基线一致。
- **全量：** 配置 Chromium 后运行 `npm test` 两轮，第一轮 361/362（摘要按钮点击超时），第二轮 360/362（正文折叠等待超时及流式正文进度断言），均 0 跳过。摘要夹具未加载改过的头部规则，出错的正文用例也未读取本轮改过的文件。随后对 `package.json` 中 `npm test` 的原 20 个入口加 `node --test --test-concurrency=1` 串行执行，362/362、0 失败、0 跳过。没有修改失败用例、超时设置或依赖。
- **未覆盖：** 没有把生成包装进真实 DSH 桌面会话。夹具结果不代替桌面复验；其余未覆盖项见 Checklist。

### 本地合并

- 目标：`codex/codex-design-five-fixes`（首父提交 `f3ade1a`）。在临时工作树中保留原分支的归档确认、摘要置顶和作者署名，解决浏览器测试插入位置冲突，并由源码重建 `lib/client.js`。
- 合并候选验证：构建、JS 语法和差异检查通过；主题、图标、头部 presenter 34/34，对齐、摘要、归档和署名专项 4/4，0 跳过。

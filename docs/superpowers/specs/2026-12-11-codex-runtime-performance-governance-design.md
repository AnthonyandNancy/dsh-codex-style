# Codex 插件运行时性能治理设计

- **状态：** 推荐方向已由用户确认；本稿是实施前规格，尚未修改产品代码。
- **创建日期：** 2026-12-11
- **审计基线：** 代码审计于 `main` @ `93c8ac8`，版本 `0.5.16`；实施分支起点固定为 `BASE=5848b2f`（仅含规格与计划修订）。若执行时分支起点再次前进，以实际起点替换并记录。
- **验证基线：** Windows DSH Desktop `0.2.2-rc.5`；当前正文观察回归 27/27、侧栏/搜索/通知回归 34/34、摘要生命周期回归 18/18 通过，均 0 跳过。

## 1. 目标

在不改变任何动画、操作、逻辑、样式、界面、焦点、滚动、文案和原生调用次数的前提下，减少插件的无效运行时工作：

1. 降低同一次 DOM 变化被多个观察者重复消费的放大效应。
2. 隐藏表面停止高频订阅、布局测量和不可见工作，但保留 DOM 与本地状态。
3. 用稳定派生快照代替全量重算，使与视图无关的快照更新不触发 React 重渲染。
4. 将图片批注从全局失效改为按图片 key 失效。
5. 移除每行各自创建的标题尺寸观察器，改为侧栏共享的一个 ResizeObserver 实例，并在挂载/title 变化时立即测量。

本规格只覆盖运行时治理。构建压缩、包内懒分块和虚拟化不在本次实施范围内。

## 2. 审计基线与第一性原理

### 2.1 量化基线

- 客户端产物：`lib/client.js` 为 **1,033,097 字节**，gzip 约 **254 KiB**。
- 当前桌面 Chromium 合成夹具中，bundle 解析/注册中位数约 **10.5 ms**，工厂物化约 **2.0 ms**。这不是生产 FPS 承诺，但说明代码求值不是当前最大成本。
- 源码有 **22 个 MutationObserver 创建点**、**12 个 ResizeObserver 创建点**。
- 典型会话中仍有约 10 个 MutationObserver；其中 **4 个观察 `document.body` 子树**，另有 1 个观察 body childList。
- 侧栏收起后，项目/会话树仍保持挂载。每个 `ThreadTitle` 创建 1 个 ResizeObserver 并观察 2 个节点；几十行即几十到上百个观察目标。
- 会话摘要关闭时已卸载内容并中止作用域，这部分当前实现是正确的。
- 图片批注任意 store 变化都会调用全局 `bump()`，所有已挂载历史图片与输入框包装器共享同一个 revision。
- 通知预览已经按面板打开与视口懒加载；通知收件箱流与 pending 互动流为保证角标/待处理状态必须常驻。
- 0.5.16 新增的搜索窗口只在其打开时订阅 catalog/workspaces，并已有大目录隔离测试；它不是本次改造目标，但必须作为回归面保留。

### 2.2 本质原因

1. **失效放大**：一个 DOM mutation 被多个独立观察者分别处理。
2. **作用域过宽**：观察器、订阅和测量没有跟随可见性、当前会话和实际需求收缩。
3. **快照粒度太粗**：整个 Chat 快照或整个批注 revision 变化，导致与变化无关的视图重算或重渲染。
4. **每实例测量**：标题这类只在交互时使用的尺寸信息被所有行常驻测量。
5. **代码体积不是首要矛盾**：当前测得求值成本约十余毫秒；在零首次交互延迟约束下，直接分块会把启动成本换成冷打开延迟。

### 2.3 跨领域原则

- **操作系统中断合并**：多个事件先合并为单一批次，再按订阅者过滤，而不是每个模块各挂一个中断处理器。
- **数据库增量物化视图**：只根据变化的 Node/Turn 更新派生结果，输出未变化时保持快照身份。
- **游戏引擎脏标记与活跃场景**：只更新脏节点和当前可见场景；隐藏场景暂停逻辑但保留对象状态。
- **按需分页与预取**：冷代码应在需求信号出现前预取；没有信号时不应在用户动作瞬间加载。该路线被本规格排除，单独决策。

## 3. 非目标与硬约束

### 3.1 硬约束

- 不修改任何 CSS 文件、CSS 文本、动画 keyframes、transition、时长、缓动或 `prefers-reduced-motion` 行为。
- 不修改可见 DOM 顺序、class、文案、ARIA、焦点顺序、滚动位置或快捷键。
- 不新增 loading、骨架屏、错误提示或任何用户可见状态。
- 不改变首次绘制所需的同步工作；恢复订阅后必须在同一布局阶段得到最新快照。
- 不卸载侧栏树。隐藏时只暂停外部订阅和测量，DOM、本地展开状态、滚动和焦点容器保持存在。
- 不改变宿主动作调用次数、参数、顺序或错误路径。
- 不新增运行时依赖，不修改 DSH、profile、安装包或 `engines.dsh`。
- 不实现代码分块、压缩、虚拟化或 `content-visibility`。
- 不以测试专用产品分支放行行为差异。

### 3.2 不在本次范围

- P3：JS/CSS 压缩与 source map。
- P4：DSH 包内 `require.async` 懒分块。
- 会话列表虚拟化、消息列表虚拟化。
- 通知收件箱流或 pending 互动流按面板开关停止；它们为未读角标、待处理状态和完成交互所必需。
- 修改搜索窗口的筛选、键盘、焦点、目录投影或大目录行为；只做回归验证。
- 修改 Forge live follow（`useSummaryChanges`）的启动、关闭、重连和 stale-diff 清理语义；摘要优化只替换 Chat facts 推导。
- 重写正文平滑算法、改变揭示速率或修改布局策略。

## 4. 架构

### 4.1 Body Mutation Bus

在 `src/body.js` 中新增单一 `createMutationBus(root, options)`，由一个 MutationObserver 统一观察 body，并按订阅者声明的类型和属性过滤记录。

接口：

```js
const bus = createMutationBus(document.body, {
  MutationObserver: globalThis.MutationObserver,
  document: globalThis.document
});

const unsubscribe = bus.subscribe({
  types: ['childList', 'characterData', 'attributes'],
  attributes: ['data-streaming', 'data-conversation-session'],
  onRecords(records) {},
  onSuspend() {},
  onResume() {}
});
```

要求：

- 所有订阅共享一个 observer。
- 固定属性并集包含正文平滑、思考标题、工具标题和用户消息折叠所需的全部属性。
- 订阅者插入顺序就是回调顺序，保持当前效果注册顺序。
- 每个订阅者回调独立 `try/catch`，一个失败不阻断其他订阅者。
- 页面进入 `hidden` 时先按顺序调用 `onSuspend`，再断开 observer；恢复可见时重新连接并按顺序调用 `onResume`。
- 最后一个订阅移除或 `dispose()` 时断开 observer 并移除 visibility 监听。

正文各挂载函数改为接收可选 bus：

- `mountBodySmoothing(bus)`：`onSuspend` 释放裁剪层并停帧；`onResume` 重新基线化并调度。
- `mountBodyThinkingHeader(ctx, bus)`：`onResume` 先清理已断开的已装饰节点，再扫描当前 DOM。
- `mountBodyToolEntrance(ctx, bus)`：保留现有 visibility 清理语义。
- `mountBodyMessageFold(bus)`：`onResume` 触发一次 sweep。

不传入 bus 时各函数自行创建并释放一个 bus，保证直接加载 `src/body.js` 的现有测试仍可运行。

### 4.2 活跃订阅门控

在 `src/client.js` 中新增：

```js
function useActiveSource(source, active) {
  const subscribe = useCallback(
    listener => active ? source.subscribe(listener) : () => {},
    [source, active]
  );
  const snapshot = useCallback(() => source.getSnapshot(), [source]);
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

function useActiveDerivedSource(source, select, active, equal = Object.is) {
  const derived = useMemo(() => createDerivedSource(source, select, equal), [source, select, equal]);
  const subscribe = useCallback(
    listener => active ? derived.subscribe(listener) : () => {},
    [derived, active]
  );
  const snapshot = useCallback(() => derived.getSnapshot(), [derived]);
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
```

规则：

- `active=false` 时不订阅上游，但仍可读取当前快照。
- `active` 变为 true 时，React 在本次渲染中读取上游当前快照；不需要额外缓存同步。
- 每行状态使用 `useActiveDerivedSource`，同时具备“只选择该行”和“隐藏时暂停”的能力。
- 不卸载组件，不重置本地状态，不移动焦点，不改变滚动容器。

首批应用：

- `WorkspaceTree` 的 sessions、workspaces、completion 和 panel 高频来源在 `active=false` 时暂停；session status 按 4.4 由每行独立选择。
- 通知未读数改用派生快照；完整通知列表只在通知面板实际打开时订阅。
- 后台完成跟踪器、通知收件箱流和 pending 互动流保持运行，因为它们影响未读角标、待处理状态和未来交互，而非只在当前画面可见。

### 4.3 稳定派生快照

在 `src/client.js` 中新增：

```js
function createDerivedSource(source, select, equal = Object.is) {
  let ready = false;
  let value;
  const listeners = new Set();
  let off;

  const read = () => {
    const next = select(source.getSnapshot());
    if (!ready || !equal(value, next)) {
      ready = true;
      value = next;
    }
    return value;
  };

  const notify = () => {
    for (const listener of [...listeners]) {
      try { listener(); } catch (error) { console.error('codex-style: derived source listener failed', error); }
    }
  };

  return {
    getSnapshot: read,
    subscribe(listener) {
      listeners.add(listener);
      if (listeners.size === 1) {
        off = source.subscribe(() => {
          const before = value;
          const after = read();
          if (after !== before) notify();
        });
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && off) {
          off();
          off = undefined;
        }
      };
    }
  };
}
```

实现注意：上游回调中必须先保存 `read()` 前的缓存身份，再比较是否发生变化；只有派生值变化才通知 React。最终实现必须通过快照稳定性和单监听器/多监听器测试。

应用：

- 通知未读数：`items.filter(item => !item.read).length`。
- 每行会话状态：根据 `sessionId` 选择单个状态对象。
- 摘要 Chat 是否已发布：选择布尔值，Token 更新不触发摘要外壳重渲染。

### 4.4 侧栏行状态与标题测量

#### 行状态

`WorkspaceTree` 不再订阅整个 `ctx.uiSession.sessionStatus` Map。每行通过稳定的 `SessionRowStatus` 组件只选择自己的状态：

```js
function SessionRowStatus({ source, sessionId, active, render }) {
  const select = useCallback(snapshot => snapshot?.get?.(sessionId), [sessionId]);
  const status = useActiveDerivedSource(source, select, active);
  return render(status);
}
```

外层仍负责 sessions、workspaces、pinned、archived、菜单和拖拽状态；状态 Map 中的无关会话更新不重渲染整棵树，只通知对应行。

#### 标题测量

`ThreadTitle` 不再为每一行创建一个 ResizeObserver 实例。改为一个由侧栏树共享的 `titleMeasurementBus`：

- bus 只创建一个 ResizeObserver 实例；每个已挂载 `ThreadTitle` 把 viewport 和 text 两个目标注册到该实例。
- 每个 `ThreadTitle` 仍有与当前相同的两个观察目标，因此侧栏宽度、字体加载、标题字重和文本变化都能触发布局复测。
- 挂载和标题 prop 变化时立即同步测量一次；注册时也立即测量。
- ResizeObserver 回调按 target 找到对应标题，只测量发生变化的标题；同一标题的两个 entry 在一个批次内去重。
- 侧栏 `active=false` 时暂时断开共享 observer；隐藏期间新挂载或 title 变化只登记，不执行布局测量。恢复 active 时重新观察并在首次绘制前测量所有已挂载标题。
- 行卸载时取消两个目标的观察；最后一个标题卸载后断开共享 observer。
- 测量写入的 `data-overflow`、`--dsc-title-shift`、`--dsc-title-duration` 与当前实现完全一致。
- 因为挂载即测量，空闲长标题仍立即获得 `data-overflow=true`，静态裁切/遮罩外观不变。
- hover/focus 行为、动画延迟和 CSS 完全不变；不再为 hover/focus 或每行创建独立 observer 实例。

### 4.5 会话摘要增量投影

新增 `createSummaryFactsProjector(chatSource)`，输出与现有 `collectSummaryChatFacts` 相同的 facts 形状：

```js
{
  outputs,
  workspaceChange,
  attachments,
  webSources,
  hasWebSearch,
  webTruncated
}
```

数据来源：

- 根 Chat source 只用于读取最新的 `order`、`nodes` 与 `timeline` 引用。
- `chat.order` 引用未变化时不扫描节点集合。
- `order` 引用变化时只增删对应 key 的订阅。
- 对每个相关 Node key 订阅 `chat.nodes.source(key)`：
  - `user` / `steering`：缓存附件贡献。
  - `tool-call`：缓存根网页工具结果贡献。
  - 其他 kind 不订阅，Assistant Token 或思考更新不触发摘要事实更新。
- 对每个 Turn 订阅 `turn.data.source('deliverables')`，同时缓存 `presented` 输出和 `changes.seq`；`workspaceChange` 取最高 Turn 上的最新有效 seq。
- 网页来源必须复用现有 `summaryWebUrl()` 校验：拒绝非 http/https、带 userinfo、非法 URL；清除 hash 作为去重键，但保留原始 URL（含原 hash）用于展示，与现状一致。
- 任一贡献变化时重新收集已缓存贡献并生成聚合快照；聚合内容与上次相等时保持旧快照身份。
- Node/Turn 离开加载窗口时取消对应订阅并移除贡献；Node 重排后，订阅回调必须读取该 key 的最新顺序索引。
- 没有 `nodes.source`、`nodes.get` 或 Turn `data.source` 的旧宿主回退到现有全量 `collectSummaryChatFacts(chat)`，只在根 Chat 发布时重算；即使 order/timeline 引用不变，能力降级也必须被检测。进入回退前必须释放全部 keyed 订阅和贡献缓存。
- 构造函数只读取当前 Chat 快照并做一次全量初始化，不在 React render 阶段订阅。首个 listener 订阅时启动 keyed 观察；最后一个 listener 移除或 `dispose()` 时释放。这样可以避免未提交渲染、StrictMode 重复构造和源替换造成泄漏。

聚合顺序与安全语义必须与现状一致：

- 附件按消息 `anchorSeq` 排序，再按附件 ID 去重；后出现的名称只补全已有条目的空名称。
- 网页来源按 `chat.nodes.values()` 的当前出现顺序去重，与改动前一致。
- 输出按 `seq`、`index` 最新坐标去重，再按 `seq` 降序、`index` 降序排序。
- `workspaceChange` 与现有 `selectSummaryWorkspaceChange(chat)` 同语义，只由 Turn deliverables 驱动。
- `hasWebSearch` 与 `webTruncated` 取所有有效根网页结果的并集。
- 任何无效/危险网页 URL 不得进入 facts，不得作为 `<a href>` 的来源。

摘要内容只订阅 projector 的稳定 facts 快照和 Chat 可用布尔派生源；不得再直接订阅原始 Chat 快照。Coverage 使用 Chat 可用布尔值，Workspace Changes 使用 `facts.workspaceChange`。Token 更新不得触发摘要内容重渲染。

### 4.6 图片批注按 key 失效

修改 `createImageAnnotationStore`：

- 保留现有全局 `subscribe(listener)` 接口。
- 全局 listener 现在接收发生变化的 `key` 参数；旧 listener 忽略该参数仍保持兼容。
- `set`、`clear`、`clearComments` 调用 `notify(key)`，由 runtime 的单次全局订阅把变化路由到对应 key。

修改图片批注 runtime：

- 新增 `subscribeKey(key, listener)` 和 `bumpKey(key)`。
- runtime 只保留一个 store 全局订阅，用回调参数中的 key 调用 `bumpKey(key)`；`subscribeKey` 只登记 key listener，不能再次订阅 store。
- `bumpKey(key)` 的首次通知保持同步；同一个宏任务内对同一 key 的后续 bump 直接跳过，并在 microtask 末清空去重集合。store bridge 与显式 target bump 同时发生时每个 key 只通知一次，不改变现有同步测试和可见时序。
- recall 状态变化显式调用对应 key 的 `bumpKey`。
- keyed UI hook 在 layout effect 中完成订阅后立即强制一次读取/渲染，覆盖 render 与 effect 之间发生的 bump，并在浏览器绘制前收敛。
- 输入框中的每张图片胶囊拆成独立子组件，订阅该图片 target key；如果 target 已带 token，同时订阅 sent key，因为 recall 错误状态使用 sent key。
- 历史图片 cell 只订阅自己的 target key。
- 图片查看器继续使用现有独立 viewer source。
- 全局 `subscribe`、`getRevision` 和 `bump` 保留，避免破坏现有测试和兼容消费者。

DOM 结构必须保持不变：拆出的子组件返回当前已有的最外层 `div`，不得新增包装层。

## 5. 数据流与不变量

### 5.1 不变量

1. 同一可见状态在改动前后产生相同的 DOM、class、style、ARIA、焦点与滚动结果。
2. 页面隐藏期间允许停止内部工作，但恢复后首次可见状态必须与持续运行的结果一致。
3. 派生快照只在选择结果变化时发布；无关上游更新不得通知 React。
4. 摘要事实只由 Node/Turn 的最终业务数据驱动，Assistant 正文 Token 不进入摘要事实。
5. 图片批注一次 store 写入只通知受影响的 key。
6. 所有观察器、订阅和 observer 在作用域结束、条目移除和插件停用时释放。

### 5.2 错误处理

- Mutation bus 的每个订阅者独立隔离异常；异常写入 `console.error`，不停止其他订阅。
- 派生源 listener 异常被隔离，不阻断其他 listener。
- 摘要 projector 对格式不合法 Node/Turn 贡献按空贡献处理，不制造空数据。
- 摘要回退路径在当前可选 API 缺失时自动启用，不改变已显示数据。
- 图片批注 keyed listener 异常被隔离，不影响 store 全局通知。
- 所有恢复/重建路径必须幂等；重复 resume、重复 dispose 和源替换不能重复订阅。

## 6. 测试与验收

### 6.1 单元与结构测试

- `createMutationBus`：
  - 只创建一个 observer。
  - 属性并集覆盖全部现有属性过滤器。
  - 订阅者按注册顺序收到过滤后的 records。
  - 一个订阅者抛错不阻断其他订阅者。
  - hidden 时 disconnect，visible 时 reconnect 并调用 resume。
  - 最后取消订阅和 dispose 释放 observer 与 visibility 监听。
- `createDerivedSource`：
  - 无关上游更新不通知。
  - 选择结果变化只通知一次。
  - 多 listener、独立取消订阅和最后一个 listener 释放上游。
  - 快照身份在等价结果下保持稳定。
- 摘要 projector：
  - 用户消息附件、工具网页来源、Turn outputs、Turn changes seq 与现有全量函数一致。
  - 非法 URL 被拒绝；同 URL 不同 hash 只保留首次出现的原始 URL。
  - Assistant Token/思考 Node 更新不发布新 facts。
  - 相关 Node/Turn 变化只更新对应贡献；重排后 Node source 更新仍使用最新索引。
  - 移除 Node/Turn 后订阅释放，facts 同步移除。
  - 无 keyed source 或 Turn deliverable source 时回退全量路径，并释放已建立的 keyed 订阅。
  - 未 subscribe 前不建立上游订阅；首个 listener 启动，最后一个 listener 或 dispose 释放。
- 图片批注 runtime：
  - 写 key A 只通知 A 的订阅者。
  - 写 key B 不影响 A。
  - 同一 microtask 内 store bridge 与显式 target bump 同一 key 只通知一次。
  - recall 状态变化只通知对应 key。
  - 全局订阅保持兼容。

### 6.2 浏览器与回归测试

- 侧栏标题：
  - 所有已挂载标题共享 1 个 ResizeObserver 实例。
  - 每个标题保留现有 viewport/text 2 个观察目标；hover/focus 不增加观察目标或实例。
  - 空闲长标题在挂载后立即具有与改动前相同的 `data-overflow` 与 CSS 变量。
  - 文本、字重或宽度变化仍会复测；标题从长变短后 `data-overflow` 与 CSS 变量同步更新。
  - 侧栏 active=false 时共享 observer 断开，恢复时重新观察并在绘制前复测隐藏期间变化的标题。
  - 最后一个标题卸载后共享 observer 断开。
- 侧栏状态：
  - 只更新一个会话状态时，其他会话行不重复测量或重渲染。
  - 搜索窗口的筛选、键盘、焦点、浮层排他性和大目录响应保持现有 10 项回归通过。
  - 快速状态序列、完成、归档、置顶和菜单打开结果不变。
- 通知：
  - 关闭通知面板时不订阅完整 items 列表。
  - 未读数变化仍更新角标。
  - 打开面板后列表、已读、归档和预览行为不变。
- 摘要：
  - 打开状态、关闭状态、切换会话、连接重置和 Forge capability 变化保持现有行为。
  - Forge live follow 只启动一条流，关闭/移除/切换会话即中止，follow 结束/失败时清理 stale diff；本计划不得改变这些语义。
  - Workspace changes 仍由最新 Turn deliverables 的 `changes.seq` 触发；fallback 只在没有可渲染 Forge diff 时出现。
  - Assistant 流式 Token 更新不触发摘要内容提交。
  - 摘要在关闭后仍中止请求和观察。
- 图片批注：
  - 多图草稿与多图历史中，更新一张图只影响该图胶囊与评论数。
  - 查看器、手绘、完成批注、清除、恢复和拖放行为不变。
- 正文：
  - 现有 27 个正文观察/平滑/折叠/工作步骤测试全部通过。
  - 思考、工具标题、消息折叠、展开动画和减少动效行为不变。
- 全局：
  - `npm run build` 成功。
  - `npm test` 通过；浏览器用例不得跳过。
  - `git diff` 中无 CSS 文件差异。
  - 焦点、滚动、DOM 顺序、原生调用次数的现有测试全部保留。

### 6.3 性能验收

- 同一会话、同一夹具、同一浏览器和同一 CPU 限速下比较改动前后。
- 典型活跃会话中 body 级 MutationObserver 由 4 个正文订阅者合并为 1 个 observer；当前 27 项正文回归必须继续通过。
- 默认侧栏渲染 N 行时，标题相关 ResizeObserver 实例数为 1 而不是 N；hover/focus 不创建新实例；观察目标数仍为每标题 2 个以保持外观。
- 摘要内容在纯 Assistant Token 更新时提交次数为 0。
- 图片批注单 key 更新触发的 UI revision 只对应一个 key，同一 microtask 内重复 bump 只通知一次。
- 不要求固定 FPS 或固定毫秒收益；要求结构指标、长任务和帧间隔不回归。

## 7. 二阶与三阶影响

| 改动 | 一阶效果 | 二阶影响 | 三阶/维护影响 |
| --- | --- | --- | --- |
| Body mutation bus | 一次 mutation 只进入一个观察入口 | 减少重复回调、自写反馈和布局抖动 | 中心路由成为关键路径，必须保持顺序、异常隔离和固定属性并集 |
| 隐藏页暂停 | 后台不处理不可见变化 | 降低后台 CPU、GC 和耗电 | 恢复必须完整重建；任何遗漏都会让隐藏 DOM 过期 |
| 活跃订阅门控 | 侧栏隐藏后不再订阅高频快照 | 长列表和后台页面更稳 | 组件保持挂载，恢复读取最新快照；不得依赖卸载重置 |
| 稳定派生快照 | 无关更新不重渲染 | 减少 React diff、布局读取与 GC | 缓存依赖结构共享契约；换源必须重建 derived source |
| 摘要增量投影 | Token 更新不重扫 Node/history，只做引用与 Turn source 能力检查 | 长会话摘要不再随历史增长重复解析 | 需要“增量结果 == 全量结果”测试和旧宿主回退 |
| 图片 keyed revision | 单图更新只影响单图 | 多图会话更稳 | 全局接口保留，keyed 与全局通知必须一致 |
| 标题共享测量 | 每行不创建 observer，只保留一个共享 observer 实例 | observer 对象数由 N 降为 1，布局变化仍逐标题复测 | 保留每标题两个观察目标；回调按 target 定向测量 |

Forge live follow 是本规格之外的另一条数据流；本次只优化 Chat facts 投影，不改变 follow 的启动、关闭、重连和 stale-diff 清理。搜索窗口同样只做回归，不进入改造范围。

## 8. 文件影响

预计修改：

- `src/body.js`：mutation bus 与正文观察者接入。
- `src/client.js`：`createDerivedSource`、`useDerivedSource`、`useActiveSource`、`useActiveDerivedSource`、侧栏行状态选择、隐藏订阅门控、共享标题测量总线。
- `src/chrome.js`：通知未读派生源与通知面板延迟订阅。
- `src/session-summary.js`：增量 facts projector 与摘要内容接入。
- `src/image-annotations.js`：全局 store 订阅携带变化 key，供 runtime 做单次路由。
- `src/image-annotations-integration.js`：keyed runtime 订阅与图片子组件拆分。
- `scripts/test-client.mjs`：纯函数、结构、浏览器、侧栏、通知和图片批注回归。
- `scripts/test-body-smoothing.mjs`、`scripts/test-body-reasoning.mjs`、`scripts/test-body-message-fold.mjs`、`scripts/test-body-work-steps.mjs`：bus 接入后的正文回归。
- `scripts/test-image-annotations-integration.mjs`：仅运行现有图片批注集成回归，不修改测试文件。
- 搜索窗口：只运行现有 10 项回归，不修改 `SidebarSearchWindow`、`searchWindowProjection` 或其键盘/焦点/目录行为。
- `lib/client.js`：只由 `npm run build` 重新生成。

禁止修改：

- 任意 `src/*.css`、`assets/*.css`
- `package.json` 的依赖、版本和 `engines.dsh`
- DSH 安装文件、profile、locale 文案
- `cordis.patch.yml` 的模块开关语义

## 9. 后续独立决策

以下事项不进入本次修改计划：

- P3 构建压缩：需要单独评估构建依赖、source map、调试链路和产物回归。
- P4 懒分块：需要先选择 DSH 最低版本或旧宿主 eager 回退；Host 缓存不提供关闭卸载语义。
- 虚拟化：与查找、可访问性、拖拽和滚动锚定冲突，不满足当前零界面变化约束。

## 10. 完成定义

当且仅当以下条件全部满足时，本次治理视为完成：

1. 规格中的架构、接口和文件边界全部实现。
2. 结构测试、浏览器回归、目标测试与全量 `npm test` 通过且无跳过。
3. 无 CSS 差异，无可见 DOM/焦点/滚动/文案/动画差异。
4. 结构性能指标达到第 6.3 节要求。
5. 所有新增订阅、观察器和派生源都有对称清理路径。
6. 文档记录实际测量、实际通过/失败/跳过数量和生成 bundle 校验值。

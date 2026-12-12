# 图片长笔迹重复工作消除 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 保留每次真实输入点、SVG DOM、事件显示节奏和存储/导出语义，消除单笔 pointermove 对全部历史点的反复复制与坐标格式化；公开静态 mark 序列化保持原样，缓存待不可变合同成立后另审。

**Architecture:** gesture 持有唯一 append-only 点 buffer，React state 使用固定前缀长度的不可变 drawing 描述符，不共享可变 points state；viewer-scoped WeakMap 只对私有 append-only gesture buffer 按 base dimensions + prefix count 增量格式化。pointerup 仍只提交原有 drawingRef.current snapshot 的固定 down/move 前缀并一次复制，cancel 仍丢弃；不引入 RAF/Canvas/新 DOM。

**Tech Stack:** 现有 React hooks/Viewer、SVG polyline、Node VM/Mini React、`node:test`、现有 Canvas 导出纯函数与 Host integration 回归。

## Global Constraints

- 不修改任何 CSS 文件、CSS 文本、动画 keyframes、transition、时长、缓动或 `prefers-reduced-motion` 行为。
- 不修改可见 DOM 顺序、class、文案、ARIA、焦点顺序、滚动位置或快捷键。
- 不新增 loading、骨架屏、错误提示或任何用户可见状态。
- 不改变宿主动作调用次数、参数、顺序或错误路径。
- 不新增运行时依赖，不修改 DSH、profile、安装包、`engines.dsh` 或 `cordis.patch.yml`。
- 不修改 `useSummaryChanges` 的 Forge live follow、localDiff fallback、关闭/重连/stale-diff 清理语义。
- 保留未知/旧 target 的同引用能力降级检测，不删除、不弱化现有 fallback 回归。
- 保留手绘每次真实 down/move 的点序列、事件显示提交节奏、pointerup 不补采样、pointercancel 丢弃、不增加持久化写入。
- 不实现代码分块、压缩、虚拟化、`content-visibility`、CSSOM 重写或全局 React/timer/rAF/observer patch。
- `lib/client.js` 只能由 `npm run build` 重新生成，禁止手改。
- 浏览器用例必须在安装版 DSH ASAR 环境运行，不得把缺依赖造成的 skip 当作通过。
- 本轮仅生成文档；执行、提交、合并、推送、安装或发布须依据后续用户授权，不能从计划里的命令推定授权。

---

## 1. 范围与准确承诺

前置：[总索引](2026-12-13-codex-performance-followup-index.md)、[规格 3.2](../specs/2026-12-13-codex-performance-followup-design.md)。

审计确认 `src/image-annotations.js:1256–1267` 每 move `slice()` 既有点；`renderDrawing:1564–1568` 全 map/join；`renderMarkElement:1490–1508` 每 render 格式化所有旧 stroke。

注意三件不能顺手修改的行为：

1. `endMarkupPointer:1270–1303` 不读 pointerup 坐标，最终仅 down+move；不要“补最后一点”。
2. SVG `onPointerCancel:1810` 直接清 pointer/drawing，不提交；不要“flush cancel”。
3. 关闭/切图/activeKey effect 现有清理不提交活动画笔；不增加新保存/undo step。

**性能承诺限于 JS 处理工作量。**每 move 不再 slice 全历史、正常单向绘制不再重读旧点坐标；完成时一次复制。增量字符串的 flatten、React 比较、DOM points 解析、SVG tessellation/paint 仍可能与长度有关，不承诺端到端 O(P) 或固定 FPS。RAF 不进入本方案，因为每事件一帧仍可能平方，而且会引入提交时序变化。

根因自检已把本计划代码只在内存合成候选：原30项 + 计划6项通过，1000/2000 moves 的活动历史 slice/map 计数变0，坐标读取按2N/完成4N；hold-render对照保留原drawingRef固定前缀与cancel/up行为。未生成产品bundle、未跑真实React/像素/全量集成。旧prefix往返或反复变尺寸会重建cache，仍可重回平方工作量；这不是任意重试下的线性算法。公开mutable marks的静态缓存继续HOLD。见 [根因自检报告](2026-12-13-codex-performance-plan-self-check.md)。

## 2. 文件结构

| 文件 | 改动责任 |
|---|---|
| `src/image-annotations.js` | 添加两个小型内部 helper；Viewer加cache ref；改pen down/move/end与活动points序列化；静态mark路径不改 |
| `scripts/test-image-annotations.mjs` | VM导出helper、可选计数instrumentation、长笔迹预算/旧快照/坐标/取消/up/undo/export对照 |
| `scripts/test-image-annotations-integration.mjs` | 运行现有keyed失效回归，不改公共API |
| `lib/client.js` | 集成者 `npm run build` 生成；不是 `lib/image-annotations.js`（后者是Host入口） |

不修改 store/mark schema、normalization、export算法、CSS、Host上传/保存适配或图片key失效逻辑。不缓存整个React元素，因为其中有每次render更新的handlers/selection/drag状态。

## 3. Task C1：现有成本和事件语义的确定性夹具

**Files:** Modify `scripts/test-image-annotations.mjs:135–189` 的 `loadModule(options={})`，及现有手绘测试（原863行）之后。

**Interfaces:**
- Consumes 现有 `loadModule`、`mountViewer`、`enterMarkup`、`svgPoint`、`query`、`nodeByAria`、`fire`。
- Produces `loadModule({strokeWork:true})` 的 `sandbox.__strokeWork = {copied,mapped,coordinateReads}`，仅该VM；workload `{case:'strokes',elapsedMs,counts}`。

- [ ] **Step 1：在 `script.runInContext(sandbox)` 之后、return之前加入可选instrumentation。**

```js
  if (options.strokeWork) vm.runInContext(`
    globalThis.__strokeWork = { copied: 0, mapped: 0, coordinateReads: 0 };
    {
      const oldSlice = Array.prototype.slice, oldMap = Array.prototype.map;
      const isPoints = a => a.length > 0 && a[0] &&
        Object.hasOwn(a[0], 'x') && Object.hasOwn(a[0], 'y');
      Array.prototype.slice = function (...args) {
        if (isPoints(this)) __strokeWork.copied += this.length;
        return oldSlice.apply(this, args);
      };
      Array.prototype.map = function (...args) {
        if (isPoints(this)) __strokeWork.mapped += this.length;
        return oldMap.apply(this, args);
      };
      const fromClient = imageAnnotationPointFromClient;
      imageAnnotationPointFromClient = function (...args) {
        const point = fromClient(...args), x = point.x, y = point.y;
        Object.defineProperties(point, {
          x: { enumerable: true, get() { __strokeWork.coordinateReads++; return x; } },
          y: { enumerable: true, get() { __strokeWork.coordinateReads++; return y; } }
        });
        return point;
      };
    }
  `, sandbox);
```

Object.hasOwn 判断不读 getter；只有实际坐标格式化/复制才增加 `coordinateReads`，可抓出把 map 改成 for-loop 的伪优化。VM销毁即释放patch，不改Node全局，不把 instrumentation 打包到产品。

- [ ] **Step 2：新增当前/候选均可运行的workload（不写未来预算）。**

```js
test('stroke workload records point processing cost', t => {
  const results = [];
  const start = performance.now();
  for (const moves of [1000, 2000]) {
    const module = loadModule({ strokeWork: true });
    const mounted = mountViewer(module);
    const { app, store } = mounted;
    enterMarkup(app);
    svgPoint(app, 'onPointerDown', 180, 90);
    for (let i = 1; i <= moves; i++) {
      svgPoint(app, 'onPointerMove', 180 + i % 500, 90 + i % 250);
    }
    const work = module.sandbox.__strokeWork;
    const during = { copied: work.copied, mapped: work.mapped, coordinateReads: work.coordinateReads };
    svgPoint(app, 'onPointerUp', 850, 430);
    const mark = store.get('a').marks[0];
    assert.equal(mark.points.length, moves + 1, 'up must not append a point');
    results.push({ moves, during, after: {
      copied: work.copied, mapped: work.mapped, coordinateReads: work.coordinateReads
    } });
    app.unmount();
  }
  t.diagnostic('[dsc-perf] ' + JSON.stringify({ case: 'strokes',
    elapsedMs: performance.now() - start, counts: { results } }));
});
```

- [ ] **Step 3：跑原功能+workload，保存before。**

```bash
node --test --test-name-pattern='stroke workload|手绘画笔真实产生 marks' scripts/test-image-annotations.mjs
node scripts/bench-runtime-performance.mjs strokes .investigation/perf-followup/strokes-before.json
```

预期2 pass/0 fail/0 skip，旧版1000moves `during.copied=501500`、2000moves `2003000`；`mapped`还包含down初始点，因此以实际日志为准，不以审计的另一个测量窗口硬套。计时包括此workload的VM/UI事件，不与浏览器帧耗时混称。

- [ ] **Step 4：独立提交instrumentation。**

```bash
git add scripts/test-image-annotations.mjs
git commit -m "test: characterize long image stroke processing"
```

## 4. Task C2：增量序列化与不可变snapshot helper（先红后绿）

**Files:** Modify `src/image-annotations.js` 在 `imageAnnotationMarkStrokeWidth` 前加入两个内部函数；Modify test `loadModule` 的 `__IA_EXPORTS__` 列表及新增helper测试。

**Interfaces:**
- `imageAnnotationCreateStrokePointsCache() -> (points,width,height,count?) => string`；points须append-only或immutable，width/height为实际base尺寸；count为snapshot固定前缀。
- `imageAnnotationStrokeDrawingSnapshot(points,count,color,width,getStrokePoints) -> {kind:'stroke',color,width,pointCount,getPoints(baseWidth,baseHeight),copyPoints()}`；不公开可变points数组。
- 同一个points对象只保留最近尺寸/前缀entry；前缀倒退/尺寸变化重新构建。WeakMap不会以全局强key永久持有旧笔迹。

- [ ] **Step 1：在test wrapper导出列表加入以下两项（只有VM测试导出，不是产品module.exports）。**

```js
  imageAnnotationCreateStrokePointsCache,
  imageAnnotationStrokeDrawingSnapshot,
```

- [ ] **Step 2：先写 helper功能/工作量/旧snapshot失败测试。**

```js
test('stroke cache preserves fixed snapshots and invalidates dimensions', () => {
  const { api } = loadModule();
  let reads = 0;
  const point = (x, y) => ({ get x() { reads++; return x; }, get y() { reads++; return y; } });
  const points = [point(0.1, 0.2)];
  const cache = api.imageAnnotationCreateStrokePointsCache();
  const old = api.imageAnnotationStrokeDrawingSnapshot(points, 1, '#fff', 4, cache);
  assert.equal(Object.hasOwn(old, 'points'), false);
  assert.equal(old.getPoints(100, 100), '10,20');
  assert.equal(reads, 2);
  points.push(point(0.3, 0.4));
  const next = api.imageAnnotationStrokeDrawingSnapshot(points, 2, '#fff', 4, cache);
  assert.equal(next.getPoints(100, 100), '10,20 30,40');
  assert.equal(reads, 4, 'forward append reads only the new point');
  assert.equal(next.getPoints(100, 100), '10,20 30,40');
  assert.equal(reads, 4, 'same snapshot does not reread coordinates');
  assert.equal(old.getPoints(100, 100), '10,20', 'old render cannot see future points');
  assert.equal(old.getPoints(200, 50), '20,10');
  assert.equal(next.getPoints(200, 50), '20,10 60,20');
  const replacement = [{ x: 0.9, y: 0.8 }];
  assert.equal(cache(replacement, 100, 100), '90,80');
});
```

- [ ] **Step 3：运行看红。**

```bash
node --test --test-name-pattern='^stroke cache preserves fixed snapshots and invalidates dimensions$' scripts/test-image-annotations.mjs
```

预期缺少helper的 ReferenceError/函数不可用；如果wrapper导出导致整文件加载失败，也须确认仅因新符号未实现。避免以其他语法错误充当RED。

- [ ] **Step 4：添加最小完整helper，不引入RAF。**

```js
function imageAnnotationCreateStrokePointsCache() {
  const entries = new WeakMap();
  return function (points, width, height, count) {
    const limit = count === undefined ? points.length : count;
    let entry = entries.get(points);
    if (!entry || entry.width !== width || entry.height !== height || limit < entry.count) {
      entry = { width, height, count: 0, text: '' };
      entries.set(points, entry);
    }
    for (; entry.count < limit; entry.count += 1) {
      const point = points[entry.count];
      entry.text += (entry.count ? ' ' : '') +
        (point.x * width) + ',' + (point.y * height);
    }
    return entry.text;
  };
}

function imageAnnotationStrokeDrawingSnapshot(points, count, color, width, getStrokePoints) {
  return {
    kind: 'stroke', color, width, pointCount: count,
    getPoints(baseWidth, baseHeight) {
      return getStrokePoints(points, baseWidth, baseHeight, count);
    },
    copyPoints() {
      const result = [];
      for (let i = 0; i < count; i++) {
        const point = points[i];
        result.push({ x: point.x, y: point.y });
      }
      return result;
    }
  };
}
```

旧snapshot闭包只读固定count，原始points仅gesture追加，不修改既有point。不同尺寸会重新格式化；旧snapshot倒退时重建，允许React retry而不污染结果。不承诺重试下每点永远只处理一次，也不声称字符串底层分配常数复杂度。

- [ ] **Step 5：绿测+原有全图片单元。**

```bash
node --test scripts/test-image-annotations.mjs
```

预期全部通过；执行时记录真实pass/fail/skip。cache只用于Viewer私有只追加的gesture buffer；公开mark/points可以原地变化，不能按identity假定不可变。

- [ ] **Step 6：审查后提交helper（同task包含其测试）。**

```bash
git add src/image-annotations.js scripts/test-image-annotations.mjs
npm run build
git add lib/client.js
git commit -m "perf: add snapshot-safe stroke coordinate cache"
```

## 5. Task C3：接入私有gesture，保留静态mark与事件语义

**Files:** Modify `src/image-annotations.js:ImageAnnotationViewer`（原refs 790–840、pen down1244–1246、move1256–1267、end1270–1286、renderDrawing1564–1568、renderMark1507）；test同文件。

**Interfaces:** Consumes C2 helpers；Produces原样Viewer/mark/store API，无新props/schema/DOM。

- [ ] **Step 1：新增旧版必红的每事件预算与up/cancel数据测试。**

```js
test('stroke gesture avoids history copies and keeps up and cancel semantics', () => {
  const module = loadModule({ strokeWork: true });
  const mounted = mountViewer(module);
  const { app, store } = mounted;
  enterMarkup(app);
  svgPoint(app, 'onPointerDown', 180, 90);
  const moves = 1000, expected = [{ x: 0.1, y: 0.1 }];
  for (let i = 1; i <= moves; i++) {
    const x = 180 + i % 500, y = 90 + i % 250;
    expected.push({ x: (x - 100) / 800, y: (y - 50) / 400 });
    svgPoint(app, 'onPointerMove', x, y);
  }
  const work = module.sandbox.__strokeWork;
  assert.equal(work.copied, 0, 'move must not slice complete point history');
  assert.equal(work.mapped, 0, 'move render must not map complete point history');
  assert.equal(work.coordinateReads, 2 * (moves + 1), 'each input point is formatted once in forward Mini renders');
  const drawing = query(app.tree, node => node.type === 'polyline' && node.props.pointerEvents === 'none')[0];
  const svg = nodeByClass(app.tree, 'dsc-ia-marks');
  const [, , width, height] = svg.props.viewBox.split(' ').map(Number);
  assert.equal(drawing.props.points, expected.map(p => (p.x * width) + ',' + (p.y * height)).join(' '));
  svgPoint(app, 'onPointerUp', 890, 440);
  const mark = store.get('a').marks[0];
  assert.deepEqual(JSON.parse(JSON.stringify(mark.points)), expected);
  assert.equal(work.copied, 0);
  assert.equal(work.mapped, 0, 'final prefix copy uses one loop, not a second map');
  assert.equal(work.coordinateReads, 4 * (moves + 1));
  app.rerender();
  assert.equal(work.mapped, moves + 1, 'saved static mark still uses the original serializer');
  assert.equal(work.coordinateReads, 4 * (moves + 1));
  fire(nodeByAria(app.tree, '撤销'), 'onClick'); app.rerender();
  assert.equal(store.get('a').marks.length, 0);
  fire(nodeByAria(app.tree, '重做'), 'onClick'); app.rerender();
  assert.deepEqual(JSON.parse(JSON.stringify(store.get('a').marks[0].points)), expected);
  svgPoint(app, 'onPointerDown', 200, 100);
  svgPoint(app, 'onPointerMove', 220, 120);
  svgPoint(app, 'onPointerCancel', 800, 400);
  svgPoint(app, 'onPointerUp', 850, 430);
  assert.equal(store.get('a').marks.length, 1, 'cancel discards instead of committing');
  svgPoint(app, 'onPointerDown', 200, 100);
  svgPoint(app, 'onPointerUp', 850, 430);
  assert.equal(store.get('a').marks.length, 1, 'single-point stroke still does not commit');
  app.unmount();
});
```

读取viewBox之前确认实际DOM fixture返回的是字符串；该断言比较旧公式，不改baseWidth/baseHeight与实际坐标归一化。真实React可能批处理多次事件，该预算仅对现有同步Mini fixture成立；端到端以原事件结果和browser行为验证。

- [ ] **Step 2：看红。**

```bash
node --test --test-name-pattern='^stroke gesture avoids history copies and keeps up and cancel semantics$' scripts/test-image-annotations.mjs
```

预期 `move must not slice complete point history`；当前1000moves为501500，不是0。确认新helper尚未接入Viewer。

- [ ] **Step 3：在Viewer refs区加cache ref（不能在条件分支里调用hook）。**

```js
  const strokePointsCacheRef = useRef(null);
  if (!strokePointsCacheRef.current) {
    strokePointsCacheRef.current = imageAnnotationCreateStrokePointsCache();
  }
```

- [ ] **Step 4：只替换pen down分支；保留外层pointer capture与非pen分支。**

```js
    if (markupTool === 'pen') {
      const points = [point];
      markupPointerRef.current = { pointerId: event.pointerId, points };
      setDrawing(imageAnnotationStrokeDrawingSnapshot(
        points, 1, markupColor, markupWidth, strokePointsCacheRef.current));
    } else {
      markupPointerRef.current = { pointerId: event.pointerId, start: point, shape: markupShape };
      setDrawing({ kind: 'shape', shape: markupShape, x1: point.x, y1: point.y,
        x2: point.x, y2: point.y, color: markupColor, width: markupWidth });
    }
```

- [ ] **Step 5：替换move函数，仍每事件同样调用setDrawing。**

```js
  const moveMarkupPointer = event => {
    const pointer = markupPointerRef.current;
    if (!pointer) return;
    const point = canvasPoint(event);
    const current = drawingRef.current;
    if (!current) return;
    if (current.kind === 'stroke') {
      pointer.points.push(point);
      setDrawing(imageAnnotationStrokeDrawingSnapshot(pointer.points,
        pointer.points.length, current.color, current.width, strokePointsCacheRef.current));
    } else {
      setDrawing({ ...current, x2: point.x, y2: point.y });
    }
  };
```

- [ ] **Step 6：只替换end的stroke分支，其他shape代码/guard/调用不变。**

```js
    if (current.kind === 'stroke') {
      if (current.pointCount < 2) return;
      store.set(key, imageAnnotationAddMark(store.get(key), {
        type: 'stroke',
        color: current.color,
        width: current.width / Math.max(1, baseWidth),
        points: current.copyPoints()
      }));
      return;
    }
```

不读取pointerup事件、不保存额外点，也不把未渲染的pending move加入旧snapshot。当前基线从drawingRef.current提交；即便私有buffer已有更多点，copyPoints也只能复制该snapshot固定前缀。这保持原行为，不悄悄修复旧版pending-render边界。前置仍先 `markupPointerRef.current = null`、`setDrawing(null)`；`onPointerCancel` 原样。`drawingRef.current`仍由原render赋值；不得顺手全局改变ref/state同步机制。

- [ ] **Step 7：只替换活动drawing的points声明，静态mark原样。**

```js
// renderDrawing 的 stroke 分支内：
const points = drawing.getPoints(baseWidth, baseHeight);
```

仅替换活动drawing的一行 `map(...).join(' ')`；`renderMarkElement`保留原map/join，不接入cache；不改class/handlers/strokeWidth/pointerEvents/选择框/DOM层级。缓存单entry覆盖最近尺寸，zoom/pan若不改base尺寸不重新格式化；resize/base尺寸变化才失效。

- [ ] **Step 8：绿测+after counts。**

```bash
node --test scripts/test-image-annotations.mjs
node scripts/bench-runtime-performance.mjs strokes .investigation/perf-followup/strokes-after.json
npm run build
git diff --check
```

Mini同步forward路径：N=down+move，during copied0/mapped0/coordinateReads2N；up按snapshot最终一次loop clone/read再2N；显式rerender新静态mark时mapped=N，gesture getter仍4N。已有静态marks仍每render全量序列化，不属于本次被移除成本。不要在snapshot重试/旧prefix读回场景强制2N预算；那是功能正确性优先。

- [ ] **Step 9：审查后独立提交。**

```bash
git add src/image-annotations.js scripts/test-image-annotations.mjs lib/client.js
git commit -m "perf: avoid repeated freehand point history processing"
```

## 6. Task C4：旧snapshot、可变公开marks与export oracle

**Files:** Modify `scripts/test-image-annotations.mjs`；Read `imageAnnotationDrawMarks`、`exportImageAnnotationImage`；不改生产算法。

**Interfaces:** Consumes C2 snapshots与原`imageAnnotationDrawMarks(context,marks,width,height)`；Produces固定snapshot前缀、公开mark可变兼容和export path对照。

- [ ] **Step 1：模拟pending move，旧snapshot提交不混入未来点。**

```js
test('stroke snapshots copy only their rendered prefix', () => {
  const { api } = loadModule();
  const points = [{ x: 0.1, y: 0.2 }];
  const cache = api.imageAnnotationCreateStrokePointsCache();
  const rendered = api.imageAnnotationStrokeDrawingSnapshot(points, 1, '#fff', 4, cache);
  points.push({ x: 0.3, y: 0.4 });
  const pending = api.imageAnnotationStrokeDrawingSnapshot(points, 2, '#fff', 4, cache);
  assert.equal(rendered.pointCount, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(rendered.copyPoints())), [{ x: 0.1, y: 0.2 }]);
  assert.deepEqual(JSON.parse(JSON.stringify(pending.copyPoints())),
    [{ x: 0.1, y: 0.2 }, { x: 0.3, y: 0.4 }]);
  const copy = pending.copyPoints();
  copy[0].x = 0.9;
  assert.equal(points[0].x, 0.1, 'committed points do not alias gesture points');
});
```

该测试模拟固定snapshot语义，不替代真实React批处理测试。Mini同步环境的N=down+所有move；pending-render时N应取原drawingRef snapshot的pointCount，而不是私有buffer总长。

- [ ] **Step 2：公开mark同identity原地修改后仍被重新序列化。**

```js
test('stroke public mutable marks remain visible after same-object store set', () => {
  const module = loadModule();
  const store = module.api.createImageAnnotationStore();
  const mark = { id: 'mutable', type: 'stroke', width: 0.01, color: '#fff',
    points: [{ x: 0.1, y: 0.2 }, { x: 0.3, y: 0.4 }] };
  const state = { comments: [], marks: [mark], markupUndo: [], markupRedo: [] };
  store.set('a', state);
  const { app } = mountViewer(module, { store });
  const getPoints = () => query(app.tree, node => node.type === 'polyline')[0].props.points;
  const before = getPoints();
  mark.points[0].x = 0.8;
  store.set('a', state);
  app.rerender();
  const svg = nodeByClass(app.tree, 'dsc-ia-marks');
  const [, , width, height] = svg.props.viewBox.split(' ').map(Number);
  assert.notEqual(getPoints(), before);
  assert.equal(getPoints(), mark.points.map(p => (p.x * width) + ',' + (p.y * height)).join(' '));
  app.unmount();
});
```

store不freeze/deepclone points；调用方原地修改后set，甚至由其他UI状态触发render，旧版都会看到新坐标。因此静态stroke缓存 **HOLD**；仅points identity/length/dimensions不足，state/marks数组identity失效也不能覆盖所有原行为。不得通过freeze消费者重定义合同。

- [ ] **Step 3：记录Canvas stroke path调用，与最终mark点逐项相等。**

```js
test('stroke export draws every committed point in original order', () => {
  const { api } = loadModule();
  const calls = [];
  const context = {
    save() {}, restore() {}, beginPath() {}, stroke() {},
    moveTo(x, y) { calls.push(['moveTo', x, y]); },
    lineTo(x, y) { calls.push(['lineTo', x, y]); }
  };
  const points = [{ x: 0.1, y: 0.2 }, { x: 0.4, y: 0.5 }, { x: 0.7, y: 0.8 }];
  api.imageAnnotationDrawMarks(context, [{ type: 'stroke', points, color: '#fff', width: 0.01 }], 800, 600);
  assert.deepEqual(calls, [['moveTo', 80, 120], ['lineTo', 320, 300], ['lineTo', 560, 480]]);
});
```

若当前纯函数对context还使用其他方法/属性，先读原`imageAnnotationDrawMarks`确认；stroke路径预计只需上述方法+可写样式属性，不通过改产品缩小context需求。该测试对照Canvas指令不等于真实图片像素；原下载/export集成回归继续跑。

- [ ] **Step 4：运行图片全链路与不变范围审查。**

```bash
npm run build
node --test scripts/test-image-annotations.mjs scripts/test-image-annotations-host.mjs scripts/test-image-annotations-integration.mjs
```

总索引环境完整时预期0fail/0skip；并跑总套件。重点看：保存Promise成功后关闭、失败保留草稿、切图/导航/缩放/平移、文本/形状/eraser/select、undo/redo、重开、keyed通知、上传/附件carrier和导出名称/像素处理原行为。Mini React的effects不执行，真实卸载/切图生命周期不能只由Mini测试宣布通过。

- [ ] **Step 5：记录证据并提交边界回归。**

```bash
git add scripts/test-image-annotations.mjs
git commit -m "test: preserve stroke snapshot mutable-mark and export behavior"
```

## 7. 内存/错误/回退

- cache为viewer scoped WeakMap，且只用于私有gesture数组；array key不被cache强持有。单entry只记录最近尺寸/前缀，不做无限尺寸Map，不保证关闭viewer后Host模块cache也释放。
- raw buffer只在gesture/ref/snapshot可达，不写store；完成复制后最终mark保持原schema。snapshot/getPoints/copyPoints不进入onComplete/export payload。
- 坐标rect仍每事件读取，避免resize/zoom/pan失效错漏；本次不缓存rect、不改变pointercapture/ID过滤。
- 若字符串内存/React retry/GC或实际SVG paint抵消收益，报告真实结果；不私自改RAF、路径分段/Canvas或抽稀点。
- 任意最终点/取消/undo/导出/可见路径不一致，回退C3独立提交；不要为通过预算删功能。后续若需改事件节奏，必须另行设计确认。

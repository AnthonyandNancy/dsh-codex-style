# Implementation Plan

- **主题：** 将 DSH Codex Style 的作者署名改为 `anthony`
- **状态：** 已执行 Steps 1–4；自动验证通过，桌面人工验收未执行。实现验收时未提交、未发布。
- **执行工作树：** `D:/code/ai/dsh-codex-style/worktrees/plugin-author-anthony`，分支 `codex/plugin-author-anthony`，从 `e7066c2` 创建。
- **基线：** `D:/code/ai/dsh-codex-style/dsh-codex-style`，`codex/codex-design-five-fixes`，`e7066c2`，插件版本 `0.5.5`。下文路径相对于仓库根目录；命令按本机 Git Bash 编写，同一会话内按顺序执行。除标明预期失败的命令外，遇到非零退出先停止核对。
- **执行方式：** 明确获批后使用 Superpowers `executing-plans`，先写红测再改实现。未经授权不提交、不发布。
- **技术栈：** DSH 客户端插槽、React `createElement`、Node.js ≥20、`node:test`、npm 打包、Windows ZIP。

## 1. Goal

- **目标：** 将插件面向用户的作者署名从 `xinxing1708` 更新为 `anthony`。包括插件详情的支持区、当前项目版权行、更新记录的作者标题，以及发行清单的标准 `author` 字段。
- **不包含：** npm scope 或包名迁移、仓库地址变更、版本升级、历史包名和历史链接改写、第三方署名变更、发布或覆盖已有归档。保持插件注册、设置、组件启停、RPC、安装、升级、回退及打包逻辑不变；不改日常 DSH profile。
- **成功标准：** 本插件详情显示 `GitHub · DSH-Codex-Style（作者：anthony）`，点击仍打开原仓库；其他详情不渲染该支持区。源清单和新归档的署名一致。相同基线的改前／改后归档保留原包名、版本、输出文件名、文件清单和安装入口；只允许声明的署名内容差异。

## 2. Current Understanding

| 模块 | 当前实现与数据流 | 本次影响 |
| --- | --- | --- |
| 插件详情 | 用户打开 DSH 插件详情 → 宿主渲染 `plugins.detail.section` → `src/client.js::apply` 注册的 `PluginSupportSection({ subject })` 只在 `subject.kind === 'bundle'` 且 `subject.pkg.name === PLUGIN_PACKAGE` 时输出支持区。文字与 `href` 分开，无署名 store 或持久化。已核对本机 DSH 0.2.2-rc.5 不从 npm `author` 渲染本支持区。 | 只改链接的可见文字，不改插槽、匹配条件、URL、`target`、`rel`、图标或 CSS。 |
| 发行署名 | 根 `LICENSE` 版权行与 `CHANGELOG.md` 的作者标题有旧署名；`package.json` 尚无 `author`。许可和变更记录随包分发。 | 更新这两处署名，新增 `author`。保留许可条款、年份、其他贡献者及历史安装、提交和 PR 引用。 |
| 构建和包身份 | `scripts/build.mjs` 读取 `package.json` 和 `src/`，把 `manifest.name` 写入客户端模块 ID 和 `PLUGIN_PACKAGE`，生成已跟踪的 `lib/client.js` 等产物。npm 按 `package.json.files` 收录文件；现有 Windows ZIP 与 tarball 文件清单一致，仓库没有独立 ZIP 打包脚本。 | 构建脚本与白名单不改。只经原构建流程更新 `lib/client.js`；临时生成 tarball 和同布局 ZIP 供验证。 |
| 功能消费者 | 包名也用于 `cordis.patch.yml`、`skin.json`、详情 CSS、`plugins.bundle.config` 注册键、`pluginInventory` 子组件匹配、技能及图片批注协议。宿主更新与安装说明引用实际包名。 | 保留 `@xinxing1708/dsh-codex-style` 和这些消费者，无迁移、无改名。 |
| 安装与回退 | ZIP 的 `install.cmd` 调用 `scripts/install.mjs`。安装器从清单读取包名和版本，定位受管链接，维护 profile 的依赖、bundle 列表、patch 和可选锁文件；`scripts/rollback.mjs` 根据回执和备份恢复。 | 不改三个入口及其逻辑。复用现有安装测试和一次从解包产物运行的隔离冒烟。 |

**构建基线注意：** 本地 `dist/` 的 0.5.5 ZIP/TGZ 内客户端摘要彼此相同，但和当前工作树不同。两者不作为当前代码的对照组，也不覆盖；改前、改后均从本计划工作树的同一基线单独生成。

## 3. Implementation Steps

**开工门槛：** 先取得明确批准，再用 `git --no-optional-locks status --short --branch`、`git rev-parse --short HEAD` 和相关文件的 diff 核对基线，保护已有改动和其他计划文档。除了本计划的跟踪更新，仅允许改动 Step 1–3 列出的文件；验证可写临时目录。若基线变化导致计划不准确、影响范围扩大或需修改额外文件，先记入 **Plan Adjustment**，暂停并等待确认。每完成一个步骤汇报结果；Coding 和验证结束后，按实际结果一次性更新第 4 节与 **Execution Log**。

### Step 1

#### Target

`scripts/test-client.mjs`：在辅助函数 `loadClientExports` 之后加入 `PluginSupportSection` 的定向回归测试；复用已有 `createElement`。

#### Current Behavior

现有客户端测试验证支持插槽只注册一次，但未断言展示署名或点击目标。真实构建产物对本插件详情输出旧署名。

#### Change

- [x] 先在同一个 Git Bash 会话记录构建/打包基线。只把当前工作树中的跟踪文件复制到临时目录，保留 `install.cmd` 的 CRLF；在临时副本构建，不使用 `dist/`：

  ```bash
  audit_dir="$(mktemp -d)"
  mkdir -p "$audit_dir"/{baseline,before,after,zip-root}
  git ls-files -z | tar -cf - --null -T - | tar -xf - -C "$audit_dir/baseline"
  (
    cd "$audit_dir/baseline" &&
    npm run build &&
    npm pack --dry-run --ignore-scripts --json > "$audit_dir/before.json" &&
    npm pack --ignore-scripts --pack-destination "$audit_dir/before"
  )
  cmp "$audit_dir/baseline/lib/client.js" lib/client.js
  ```

- [x] 添加下列测试，不改现有夹具或现有断言：

  ```js
  test('plugin support credits anthony without changing its repository link', async () => {
    const { PluginSupportSection } = await loadClientExports('PluginSupportSection');
    const pkg = { name: '@xinxing1708/dsh-codex-style' };
    const section = PluginSupportSection({ subject: { kind: 'bundle', pkg } });
    assert.equal(section.type, 'aside');
    const link = section.props.children.find(child => child.type === 'a');
    assert.ok(link);
    assert.equal(link.props.href, 'https://github.com/xinxing1708/DSH-Codex-Style');
    assert.equal(link.props.target, '_blank');
    assert.equal(link.props.rel, 'noopener noreferrer');
    assert.equal(PluginSupportSection({
      subject: { kind: 'bundle', pkg: { name: '@example/other-plugin' } }
    }), null);
    assert.equal(PluginSupportSection({ subject: { kind: 'row', pkg } }), null);
    assert.equal(PluginSupportSection({}), null);
    assert.equal(link.props.children[0], 'GitHub · DSH-Codex-Style（作者：anthony）');
  });
  ```

#### Reason

直接加载真实 bundle，锁定署名、链接行为和不渲染边界，不复制产品实现。

#### Risk

测试读的是 `lib/client.js`；若开工时签入的 bundle 和同基线重新构建结果不一致，不能将其他差异归入署名改动。此时先暂停核对。

#### Verification

- [x] 基线构建、打包和 `cmp` 退出 0。保持旧产物，运行 `node --test --test-name-pattern='plugin support credits anthony' scripts/test-client.mjs`。期望只有新署名断言失败：实际值为 `GitHub · xinxing1708/DSH-Codex-Style`。其他错误不视为预期红测。

### Step 2

#### Target

`src/client.js::PluginSupportSection`；`CHANGELOG.md` 的 0.1.4 作者贡献标题；根 `LICENSE` 第 3 行；`package.json` 的根级作者元数据。

#### Current Behavior

客户端把 GitHub 路径当成显示文案，文档和版权行沿用旧署名；npm manifest 无 `author`。

#### Change

- [x] 在 `src/client.js` 只替换链接文字所在行，保留链接属性：

  ```js
      'GitHub · DSH-Codex-Style（作者：anthony）', h(Icon, { name: 'arrowUpRight', size: 14 })));
  ```

- [x] 在 `CHANGELOG.md` 用以下标题替换 `### 作者的贡献：@xinxing1708`，保留该节内容及历史安装指令、PR、提交链接：

  ```markdown
  ### 作者的贡献：anthony
  ```

- [x] 在根 `LICENSE` 更新同一权利人的署名，保留原年份、贡献者及 MIT 正文。若发现是不同权利人，不改版权行，记入 Plan Adjustment 等待确认：

  ```text
  Copyright (c) 2026 anthony and DSH-Codex-Style contributors
  ```

- [x] 在 `package.json` 的 `description` 后加标准作者字段；不更新锁文件或包身份字段：

  ```json
  "author": "anthony",
  ```

#### Reason

展示文字、项目署名和包作者字段属于人名；包名和 URL 属于可解析的技术标识或真实地址。分开处理才能保持现有逻辑。

#### Risk

全局替换会破坏原 npm 安装/更新路径、DSH 名称匹配和 GitHub 链接。预期仍会搜到用作技术标识、真实地址或历史记录的旧字符串。

#### Verification

- [x] 运行 `git diff -- src/client.js CHANGELOG.md LICENSE package.json`，每个文件只出现上述替换或新增。运行 `node -e "require('node:assert/strict').equal(require('./package.json').author, 'anthony')"`，预期退出 0。定向测试须等 Step 3 刷新产物后再验绿。

### Step 3

#### Target

运行 `package.json` 已有的 `build` 脚本及 `scripts/build.mjs`，以更新受跟踪的 `lib/client.js`；不改构建脚本及其他输出内容。

#### Current Behavior

构建直接拼入 `src/client.js` 的文字，`manifest.name` 用于模块 ID 和包常量。未重新构建时，发行包仍会收录旧 bundle。

#### Change

- [x] 运行 `npm run build`。不手改生成文件；只记录实际内容变化的 `lib/client.js`，不把重写但内容相同的 `lib/` 文件计为改动。

#### Reason

让交付物使用新版署名，沿用已有构建方式。

#### Risk

若其他生成文件出现差异，或 bundle 除一处文案外还有变化，说明有基线或构建范围问题。暂停并记录，不夹带变更。

#### Verification

- [x] 构建退出 0；`git diff --name-only -- lib` 仅列出 `lib/client.js`。精确比较 bundle 内容，随后复跑 Step 1 的定向测试，预期通过：

  ```bash
  node --input-type=module - "$audit_dir/baseline/lib/client.js" <<'JS'
  import assert from 'node:assert/strict';
  import { readFileSync } from 'node:fs';
  const baseline = readFileSync(process.argv[2], 'utf8');
  const oldLabel = 'GitHub · xinxing1708/DSH-Codex-Style';
  assert.equal(baseline.split(oldLabel).length, 2);
  assert.equal(readFileSync('lib/client.js', 'utf8'),
    baseline.replace(oldLabel, 'GitHub · DSH-Codex-Style（作者：anthony）'));
  JS
  node --test --test-name-pattern='plugin support credits anthony' scripts/test-client.mjs
  ```

### Step 4

#### Target

`package.json` 的现有 `test`、npm 打包清单、临时目录里的 tarball 和 Windows ZIP。确认包内 `install.cmd` 和 Node 安装入口齐全，从解压目录运行 `scripts/install.mjs`，再运行回执所指向的回退脚本；不修改这些文件。

#### Current Behavior

现有测试用临时 profile 覆盖安装器行为；npm 文件白名单决定交付内容。Windows ZIP 的文件位于归档根，无 `package/` 外层。

#### Change

- [x] 运行已有自动测试，未改仓库产品文件；人工桌面检查按第 5 节记为未执行。
- [x] 用 Step 1 的临时目录比较文件清单，生成并验证实际归档：

  ```bash
  npm pack --dry-run --ignore-scripts --json > "$audit_dir/after.json"
  node -e '
    const assert = require("node:assert/strict");
    const fs = require("node:fs");
    const [before, after] = process.argv.slice(1).map(p => JSON.parse(fs.readFileSync(p, "utf8"))[0]);
    for (const key of ["name", "version", "filename"]) assert.equal(after[key], before[key], key);
    const paths = item => item.files.map(file => file.path).sort();
    assert.deepEqual(paths(after), paths(before));
  ' "$audit_dir/before.json" "$audit_dir/after.json"
  npm pack --ignore-scripts --pack-destination "$audit_dir/after"
  tar -xzf "$audit_dir/before/xinxing1708-dsh-codex-style-0.5.5.tgz" -C "$audit_dir/before"
  tar -xzf "$audit_dir/after/xinxing1708-dsh-codex-style-0.5.5.tgz" -C "$audit_dir/after"
  diff -rq "$audit_dir/before/package" "$audit_dir/after/package"
  ```

  上面的 `diff` 应报告且只报告 `package.json`、`LICENSE`、`CHANGELOG.md`、`lib/client.js` 内容不同（退出 1），不能有缺失或新增文件。使用改后 tarball 的解包目录生成同布局 ZIP：

  ```bash
  (
    export DSC_PACK_ROOT="$(cygpath -w "$audit_dir/after/package")"
    export DSC_PACK_ZIP="$(cygpath -w "$audit_dir/after/dsh-codex-style-0.5.5-windows.zip")"
    powershell.exe -NoProfile -NonInteractive -Command '$ErrorActionPreference = "Stop"; Compress-Archive -Path (Join-Path $env:DSC_PACK_ROOT "*") -DestinationPath $env:DSC_PACK_ZIP'
  )
  unzip -q "$audit_dir/after/dsh-codex-style-0.5.5-windows.zip" -d "$audit_dir/zip-root"
  diff -rq "$audit_dir/after/package" "$audit_dir/zip-root"
  cmp lib/client.js "$audit_dir/zip-root/lib/client.js"
  cmp package.json "$audit_dir/zip-root/package.json"
  cmp LICENSE "$audit_dir/zip-root/LICENSE"
  cmp CHANGELOG.md "$audit_dir/zip-root/CHANGELOG.md"
  ```

- [x] 从 ZIP 解压目录执行现有 Node 安装入口，用安装器测试同样的临时 profile 布局。回退后配置字节应恢复，不触及真实宿主数据：

  ```bash
  mkdir -p "$audit_dir/smoke-home/profiles/desktop"
  printf '%s\n' '{"name":"fixture","private":true,"dsh":{"profile":{"bundles":[]}}}' > "$audit_dir/smoke-home/profiles/desktop/package.json"
  printf '[]\n' > "$audit_dir/smoke-home/profiles/desktop/cordis.patch.yml"
  printf '%s\n' '{"desktopVersion":"0.2.2-rc.5"}' > "$audit_dir/smoke-runtime.json"
  cp "$audit_dir/smoke-home/profiles/desktop/package.json" "$audit_dir/profile-before.json"
  cp "$audit_dir/smoke-home/profiles/desktop/cordis.patch.yml" "$audit_dir/patch-before.yml"
  (
    export DSH_HOME="$(cygpath -w "$audit_dir/smoke-home")"
    export DSH_RUNTIME_FILE="$(cygpath -w "$audit_dir/smoke-runtime.json")"
    export DSH_INSTALL_DIR='' DSH_CODEX_STYLE_TEST_HOSTS=''
    test -n "$DSH_HOME" && test -n "$DSH_RUNTIME_FILE" &&
      node "$audit_dir/zip-root/scripts/install.mjs" > "$audit_dir/receipt.json"
  )
  node --input-type=module - "$audit_dir/receipt.json" <<'JS'
  import assert from 'node:assert/strict';
  import { execFileSync } from 'node:child_process';
  import { readFileSync, realpathSync } from 'node:fs';
  import { join } from 'node:path';
  const receipt = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  assert.equal(receipt.installed, true);
  assert.equal(receipt.name, '@xinxing1708/dsh-codex-style');
  const config = JSON.parse(readFileSync(join(receipt.profile, 'package.json'), 'utf8'));
  assert.deepEqual(config.dsh.profile.bundles, [receipt.name]);
  assert.ok(config.dependencies[receipt.name].startsWith('link:'));
  assert.equal(realpathSync(join(receipt.profile, 'node_modules', receipt.name)), realpathSync(receipt.target));
  execFileSync(process.execPath, [receipt.rollback], { stdio: 'inherit' });
  JS
  cmp "$audit_dir/profile-before.json" "$audit_dir/smoke-home/profiles/desktop/package.json"
  cmp "$audit_dir/patch-before.yml" "$audit_dir/smoke-home/profiles/desktop/cordis.patch.yml"
  ```

#### Reason

单独验证真实包内容与解包后的入口，避免源码和测试通过但 ZIP/TGZ 缺文件或继续携带旧署名。

#### Risk

不能用同版本旧 `dist/` 代替同基线验证；不能启动会写日常 profile 的安装器或实机。npm 更新连续性以身份不变为依据；本次不发布新版做线上升级测试。

#### Verification

- [x] 新旧包的 `name`、`version`、TGZ 文件名、清单一致，新 ZIP 保持原根目录结构且与新 TGZ 内容一致。新 archive 的四份署名文件和工作树一致，解包安装、回退命令退出 0。其余结果记入第 5 节与 Execution Log。

## 4. Changed Files Tracking

根据新工作树的实际 Git 差异填写，不包含未改动文件、临时产物或原工作树的其他草稿。

| File | Action | Change |
| ---- | ------ | ------ |
| `CHANGELOG.md` | Modify | 将历史版本的作者贡献标题改为 anthony，保留历史链接和包名。 |
| `LICENSE` | Modify | 只更新当前项目版权行中同一作者的署名。 |
| `lib/client.js` | Modify | 用原构建脚本更新客户端；只有一处可见署名差异。 |
| `package.json` | Modify | 新增 author: anthony；其他元数据与打包字段不变。 |
| `scripts/test-client.mjs` | Modify | 新增构建产物的署名、链接属性及显示边界定向测试。 |
| `src/client.js` | Modify | 仅替换详情支持区链接文案，不改链接目标或渲染条件。 |
| `docs/plans/2026-12-09-plugin-author-anthony-implementation-plan.md` | Add | 复制获批计划到新工作树，补齐实际文件记录、验证结果及执行日志。 |

## 5. Verification Checklist

- [ ] **主流程：** 在隔离 DSH profile 打开「自定义 → 插件 → DSH Codex Style」，核对 `anthony`、原 GitHub 地址、支持区与来源的原有顺序。结果：未使用登录态进行隔离桌面人工验收，也未使用日常 profile。自动测试覆盖文案、链接属性、插槽注册及显示边界；补查 rc.5 的详情插槽和未改动 CSS，确认顺序契约没有变。
- [x] **关联流程：** 核对归档设置槽、导航/图片批注/会话摘要启停、技能和图片批注调用继续按原包身份工作。现有安装回归须覆盖有／无锁文件、同版本升级、组件开关保留以及回退。
- [x] **边界：** 其他 bundle、子组件和缺少 `subject` 时不渲染支持区。复核 `git grep -nil -e xinxing1708 -- . ':!docs/plans/**'` 的剩余命中，按技术标识、实际地址或历史记录归类，不能再有本次范围内的旧署名。
- [x] **Test：** Step 1 定向红测、Step 3 定向验绿。运行 `DSH_ASAR='D:/Program Files/DeepSeekHarness/resources/app.asar' npm test`，使用已安装 Playwright/Chromium；如需显式指定依赖，沿用测试的 `DSC_PLAYWRIGHT_PATH`、`DSC_BROWSER_CHANNEL` 和 `DSH_BROWSER_EXECUTABLE`。改后默认并发 359 通过、3 失败、0 跳过；三项浏览器时序用例在改前、改后定向串行运行均通过。使用同一 npm 测试清单、rc.5 ASAR、Playwright/Chrome 和 `--test-concurrency=1` 串行跑全量，362 通过、0 失败、0 跳过。
- [x] **Build：** `npm run build` 退出 0，只生成预期的 bundle 内容差异。npm dry-run、TGZ、ZIP 及解包安装/回退按 Step 4 验证。
- [x] **Lint：** 项目无独立 lint 脚本；运行 `git diff --check`，核对 `git --no-optional-locks status --short` 未夹带范围外改动。
- [x] **Typecheck：** 项目无独立 typecheck 脚本，也无本次涉及的 TypeScript 类型；记录不适用。JS bundle 语法由现有构建脚本的 `vm.Script` 检查。

## Plan Adjustment

无代码范围调整。默认并发的时序用例复验和临时 ZIP 解包工具的核对见 Step 4；未改源码、测试或打包脚本来规避验证。

## Execution Log

### Step 1 Completed

- **Modified:** `scripts/test-client.mjs`。
- **Changes:** 复用 `loadClientExports` 验证实际 bundle 的署名、原 GitHub 链接和非目标详情的渲染边界。
- **Reason:** 在实现前固定预期，并保护原有点击与匹配行为。
- **Verification:** 临时基线构建与原 bundle 逐字节一致，npm 包 36 个文件；基线全量 342 通过、0 失败、19 项因未显式指定平滑测试的 Playwright 路径而跳过。新增定向用例仅在新旧署名比较处按预期失败。

### Step 2 Completed

- **Modified:** `src/client.js`、`CHANGELOG.md`、`LICENSE`、`package.json`。
- **Changes:** 改为 anthony 署名并新增 manifest 作者字段。
- **Reason:** 区分作者署名、GitHub 真实地址与 npm/DSH 技术标识。
- **Verification:** 文件差异仅为计划的替换与新增；作者字段断言通过。保留原包名、版本、GitHub URL、许可条款和其他贡献者。

### Step 3 Completed

- **Modified:** `lib/client.js`。
- **Changes:** 使用 `npm run build` 重新生成客户端。
- **Reason:** 新版署名要随现有打包流程进入产物。
- **Verification:** 构建成功，仅 `lib/client.js` 有内容变化，与基线相比恰好替换一处文案；定向测试 1 通过、0 失败。

### Step 4 Completed

- **Modified:** 无代码或发行目录改动；验证归档、日志与安装 profile 均在临时目录。
- **Changes:** 执行全量回归、npm 包与 ZIP 比较、从 ZIP 解包运行安装及回退。
- **Reason:** 确认签名随产物交付，包身份、文件清单和安装链路不受影响。
- **Verification:** 全量串行回归 362 通过、0 失败、0 跳过，覆盖归档设置、可选组件、技能、图片批注及安装/升级/回退。默认并发曾有三个正文时序失败；确认涉及的正文源码、CSS、测试和夹具与基线逐字节一致，三项在改前、改后串行对照均通过。
- **Verification:** `npm pack` 改前改后包名、版本、TGZ 文件名和 36 文件清单一致；包内恰四个文件有计划内差异。临时 ZIP 的 Windows 路径分隔符使 Info-ZIP 解包警告退出 1；`unzip -tq` 及 Windows `Expand-Archive` 均通过，解包内容与 TGZ 逐字节一致。临时 profile 安装读取到 anthony，回退移除受管链接并逐字节恢复两个 profile 配置文件。
- **Verification:** `git diff --check` 和三个修改的 JS/MJS 文件 `node --check` 通过；无独立 lint/typecheck。未执行登录后的桌面人工验收或线上发布/升级验证。

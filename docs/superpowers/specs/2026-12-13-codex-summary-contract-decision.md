# 摘要 keyed source 信任门禁决策

日期：2026-12-13。状态：HOLD，生产 projector 不变。

官方 Chat/Turn contract 约定 identity-stable source，但公开 ConversationViewDefinition 没有 provider provenance/capability。Host release、module graph 中含官方 Chat 包、registry 中有 chat target、一次 source duck typing 成功，均不足以证明当前 binding 持续由官方 builder 提供。

旧规格要求未知/旧 target 同结构引用下能力降级仍需检测；本次保留原测试，并增加 Node/Turn 降级和结构资源回归。计数工作负载确认 O(N+T) root 检查且 facts 无通知；该成本尚未修复。

禁止：只搬早退、增加测试专用永久trust开关、读取私有builder实现、以DOM主题marker识别source来源、删除同引用降级断言。

解除HOLD只有两种方式：取得公开、可廉价验证且可撤销的target provider能力/身份合同；或用户明确批准改变旧/第三方target兼容要求并另行评审新设计。两者都需要新的规格确认，不是当前计划隐含授权。

本次独立交付为测量、兼容合同和门禁记录，不宣称生产token路径O(1)。结构变化时reconcile/build仍可能全扫描/排序，不宣称全摘要O(delta)。

## 安装版权威与公开锚点

本决策依据安装版 `D:/Program Files/DeepSeekHarness/resources/app.asar` 的既有只读核验报告 `.investigation/perf-followup/sdd/summary-host-evidence.md`；没有重新提取 ASAR，也没有提交官方源码副本。归档 SHA-256 为 `83056cd15d2bd3d42c076362dfb07d2c4b920d579f1c374680dd34bbf2a2877d`，大小 `209083007` 字节，归档 mtime `2026-11-18 18:14:42 +0800`。归档及三个相关包 manifest 版本均为 `0.2.2-rc.5`。

以下成员均位于归档前缀 `dsh/node_modules/@deepseek-ai/`；已核验成员及 SHA-256：

- `dsh-client-ui-chat/src/client/contract/snapshot.ts`（7259 字节）：`48daf94c90fb701cd0a30997cb1f779ec88fd82c9dcfdaaffaa280523ae0df14`；锚点 `32–37,110–118`，immutable order 与 stable live keyed readers。
- `dsh-client-ui-conversation/src/client/contract/conversation.ts`（13661 字节）：`e2932b4101a06ebc5382fcd67705b9b7f66ea069a415727d7b9114e9b494d10d`；锚点 `37–52,104–114,282–285`，keyed source、turn/timeline 引用稳定；锚点 `316–333` 的 `ConversationViewDefinition` 只有 `target`、可选 `toolCallFocus`、`create`、可选 `isActive`，没有 owner/provenance/capability。
- `dsh-client-modules/README.md`（21347 字节）：`e7dbd9ca5ed26a7b33d204e422089bcff6b37c2c8eccd7a07fc2dec80b887f68`；release 锚点安装文本为 `50–52`（计划列为 `49–51`），说明 release 由 package version 与 source commit 共同标识。
- `dsh-client-modules/src/client/manifest.ts`（23621 字节）：`f5d6d3f3046cc788e619bd92a3dff8ac49a0be0deb8616f4fe3d5773572c0af1`；锚点 `87–100,137–145,435–439`，公开 `ctx.modules.manifest.release`，只标识 Host graph。
- `dsh-client-ui-conversation/src/client/conversation/definition-registry.ts`（2268 字节）：`d82014277323d20383b56f13eaa5123c583326c2475f34047f95fe9daee0aa86`；锚点 `19–25`，registry 返回 reference-stable Definition，没有附加来源。
- `dsh-client-ui-chat/src/client/conversation-nodes/chat-snapshot-builder.ts`（48349 字节）：`1e5009ca410426f8d0f64e210d25b74ad42778574ca770ed0f67dc49d7b42208`；锚点 `1233–1238` 为内部 `chatViewDefinition`。
- `dsh-client-ui-chat/src/client/index.ts`（3977 字节）：`9a37c05952c0a006968350147de682297b2c9ecb3b7ca3dff1369f232dd47fd9`；锚点 `1–69` 不公开该 builder。

本地使用锚点也支持门禁判断：`src/client.js:2823–2826` 仅按 `ctx.get('modules')?.manifest?.release?.version` 设置宿主窗口 marker；`src/session-summary.js:1158–1167` 仅把任意 `target === 'chat'` 注册视为 summary source 可用。两者均未建立 provider identity/capability。

## B1/B2 实测证据

- B1 before：`.investigation/perf-followup/summary-before.json`，SHA-256 `c8c0996f1873d59b73d20cc735684dcbb65248d4c7908ca1bd7f6845a5e91e8d`，revision `9d27acf7bd5ea786dda4e08c57e7e4e97cf315d7`，五次计数均为 `nodes=5000, turns=300, publications=200, notifications=0, nodeGet=1000000, nodeSource=666600, nodeValues=0, turnGet=0, turnValues=200, turnSource=60000`；耗时样本 `45.4170, 44.7274, 45.3920, 43.8221, 46.9863 ms`。
- B1 focused：`.investigation/perf-followup/sdd/task-B1-lead-green.log` 实际记录 `2 pass / 0 fail / 0 skip`（root workload 和 root/node-only 更新分离），诊断计数与上述一致；B1 提交 `fb76c2c9fa60831a79c8c0ad6dc2de3cb3507443`。
- B2 focused：`.investigation/perf-followup/sdd/task-B2-focused.log`，`4 pass / 0 fail / 0 skip`（审计、Node/Turn 降级、结构生命周期、workload）；诊断计数同上。
- B2 compatibility：`.investigation/perf-followup/sdd/task-B2-compat.log`，`11 pass / 0 fail / 0 skip`，`0 cancelled / 0 todo`；诊断计数同上。B2 提交 `c9b64a587d521cfde58fc65580ee7128993a89a1`。

## B3 after 与范围

命令：

```bash
source .investigation/perf-followup/env.sh
node scripts/bench-runtime-performance.mjs summary .investigation/perf-followup/summary-after.json
```

after revision 为 `c9b64a587d521cfde58fc65580ee7128993a89a1`，bundle SHA-256 为 `96ad86e679f2276237596fb2ff1a18e523f253f20c01a6396b34e0e55a5ba6e1`。五次计数均与 before 完全相同：`5000/300/200/0/1000000/666600/0/0/200/60000`（依次为 nodes/turns/publications/notifications/nodeGet/nodeSource/nodeValues/turnGet/turnValues/turnSource）。after 耗时样本为 `47.9162, 43.8486, 44.4880, 44.7672, 44.3727 ms`，median `44.4880 ms`，p95/max `47.9162 ms`。耗时自然波动不构成优化收益。

本次方法为既有只读 `scripts/.asar-read.mjs` 核验结果加 benchmark runner；未改源、未改 bundle、未运行完整套件，未执行 build、profile/Host/config 变更或安装操作。摘要 projector 产品源 `src/session-summary.js` 相对产品基线 `2b64c3ce0dadd0e9831d21d52c45bc96037f793b` 无差异；B3 仅新增本决策文档，不修改任何生产文件。这不否定此前 A 任务对 `src/body.js` 和 `lib/client.js` 的改动，也不表示整个分支的生产文件相对该基线均无差异。本记录只保存门禁，不解除 HOLD 或重新设计。

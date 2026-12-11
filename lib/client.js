window.__ModuleLoader__.load({
  id: "@anthony/dsh-codex-style",
  factory: function(require) {
    'use strict';
    const CSS_TEXT = "/* 自研界面令牌；尺寸与色值参考界面测量。来源说明见 THIRD_PARTY_NOTICES.md。 */\n\nbody[data-dsh-codex-style] {\n  /* ---- 间距 ---- */\n  --cx-spacing: 4px;\n  --cx-space-1: 4px;\n  --cx-space-2: 8px;\n  --cx-space-3: 12px;\n  --cx-space-4: 16px;\n  --cx-space-5: 20px;\n  --cx-space-6: 24px;\n  --cx-space-8: 32px;\n\n  /* ---- 圆角阶梯 ---- */\n  --cx-radius-2xs: 2px;\n  --cx-radius-xs: 4px;\n  --cx-radius-sm: 6px;\n  --cx-radius-md: 8px;\n  --cx-radius-lg: 10px;\n  --cx-radius-xl: 12px;\n  --cx-radius-2xl: 16px;\n  --cx-radius-3xl: 20px;\n  --cx-radius-4xl: 24px;\n  --cx-radius-composer: 24px;\n  --cx-radius-full: 9999px;\n\n  /* ---- 暗色面（第 134 轮按新版 Codex 默认主题：导航/顶栏 #0f0f0f、侧栏 #101010、对话区 #111111） ---- */\n  --cx-window: #0f0f0f;\n  --cx-sidebar: #101010;\n  --cx-surface: #111111;\n  --cx-thread: #171717;\n  --cx-nested: #212121;\n  --cx-elevated: #282828;\n  --cx-summary: #2d2d2d;\n  --cx-hover: rgba(255, 255, 255, 0.045);\n  --cx-active: rgba(255, 255, 255, 0.08);\n\n  /* ---- 边框 ---- */\n  --cx-border-l1: rgba(255, 255, 255, 0.08);\n  --cx-border-l2: rgba(255, 255, 255, 0.04);\n  --cx-border-l3: rgba(255, 255, 255, 0.16);\n  --cx-border-strong: rgba(255, 255, 255, 0.16);\n  /* 侧栏分割线：静态按 2026-11-06 Codex 截图取 #212121；悬停/拖拽保留原加深加粗。 */\n  --cx-sidebar-divider: #212121;\n  --cx-sidebar-divider-hover: #535353;\n  /* 外框：Codex 截图在 150% 缩放下为 1 设备像素 #191919；0.667px × 1.5 = 1 设备像素。 */\n  --cx-frame-line: #191919;\n  --cx-frame-line-width: 0.667px;\n  --cx-frame-radius: 16px;\n\n  /* ---- 文本 ---- */\n  --cx-text: #fcfcfc;\n  --cx-text-2: rgba(255, 255, 255, 0.7);\n  --cx-text-3: rgba(255, 255, 255, 0.5);\n  --cx-text-4: rgba(255, 255, 255, 0.32);\n  --cx-text-inverse: #0d0d0d;\n\n  /* ---- 第 134 轮侧栏/导航语义色（只落在自有侧栏与 rail，不外扩菜单） ---- */\n  --cx-nav-icon: #7f7f7f;\n  --cx-sidebar-text: #d8d8d8;\n  --cx-sidebar-muted: #7f7f7f;\n  --cx-sidebar-selected: #212121;\n\n  /* ---- 强调 / 状态 ---- */\n  --cx-accent: #0285ff;\n  --cx-accent-soft: #339cff;\n  --cx-link: #9bc8f8;\n  --cx-focus: #339cff;\n  --cx-success: #40c977;\n  --cx-danger: #ff6764;\n  --cx-warning: #ff8549;\n  --cx-attention: #3a83f7;\n\n  /* ---- diff ---- */\n  --cx-diff-add-bg: rgba(64, 201, 119, 0.23);\n  --cx-diff-del-bg: rgba(255, 103, 100, 0.23);\n  --cx-diff-add-mark: #40c977;\n  --cx-diff-del-mark: #ff6764;\n\n  /* ---- 字体 ---- */\n  --cx-font-sans: -apple-system, system-ui, \"Segoe UI\", sans-serif;\n  --cx-font-mono: ui-monospace, \"SFMono-Regular\", \"SF Mono\", Menlo, Consolas, \"Liberation Mono\", monospace;\n\n  /* ---- 字号 / 行高 ---- */\n  --cx-text-xs: 12px;\n  --cx-text-sm: 14px;\n  --cx-text-md: 16px;\n  --cx-text-lg: 18px;\n  --cx-leading-xs: 16px;\n  --cx-leading-sm: 22px;\n  --cx-leading-md: 24px;\n  --cx-leading-lg: 28px;\n\n  /* ---- 图标尺寸 ---- */\n  --cx-icon-sm: 16px;\n  --cx-icon-md: 18px;\n  --cx-icon-lg: 20px; /* 对齐 Codex --control-icon-size-lg: 1.25rem */\n\n  /* ---- 字重 ---- */\n  --cx-weight-regular: 400;\n  --cx-weight-medium: 500;\n  --cx-weight-semibold: 600;\n  --cx-weight-bold: 700;\n  --cx-weight-shell: 445; /* 外壳专用非标准字重 */\n\n  /* ---- 动效 ---- */\n  --cx-dur-fast: 120ms;\n  --cx-dur: 150ms;\n  --cx-dur-relaxed: 300ms;\n  --cx-ease: ease;\n  --cx-ease-out: cubic-bezier(0.2, 0.8, 0.2, 1);\n  --cx-ease-scroll: cubic-bezier(0.22, 1, 0.36, 1);\n\n  /* ---- 布局几何 ----\n     以真实 Codex 窗口截图（1988×1292 @1.5x）实测回填：\n     侧栏 288、标题栏 44、输入栈 710，详见 02-开发日志 第 10 轮。 */\n  --cx-titlebar-h: 44px;\n  --cx-rail-w: 52px;\n  --cx-sidebar-w: 288px;\n  --cx-thread-max: 768px;\n  --cx-right-w: 667px;\n  --cx-header-h: 48px;\n  --cx-row-h: 30px;\n  --cx-control-h: 28px;\n  --cx-send-h: 32px;\n  --cx-composer-stack-w: 768px; /* 2026-10-25 用户截图：左右各 16px，卡片 736 */\n  --cx-composer-h: 98px;\n  --cx-picker-h: 38px;\n\n  /* ---- 输入区实测色（真实截图取色） ---- */\n  --cx-picker-fill: #282828;\n  --cx-composer-fill: #2b2b2b;\n\n  /* ---- 应用视口 ----\n     真实 DSH 窗口截图 1988×1292（Windows 150% 缩放）换算为 1325×861 CSS。\n     原型按此尺寸渲染，各栏占比才与真实界面一致（旧 1600 视口下主区偏宽）。 */\n  --cx-app-w: 1325px;\n  --cx-app-h: 861px;\n\n  /* ---- 推理强度选择器 ----\n     尺寸/颜色按用户真实 Codex 录屏帧实测（1992×1296 @1.503x）。 */\n  --cx-reasoning-w: 255px;\n  --cx-reasoning-snap-dur: 140ms; /* 第 20 轮节点切换过渡，待用户验收 */\n  --cx-reasoning-fx-dur: 180ms;\n  --cx-reasoning-text-dur: 220ms;\n  /* 第 23 轮按用户新设计口径增强流速，两个亮带错速运行。 */\n  --cx-reasoning-flow-dur: 2.8s;\n  --cx-reasoning-bloom-dur: 4.2s;\n  --cx-reasoning-blue: #4c9bfe;\n  --cx-reasoning-track: #3e3e3e;\n  /* 第 22 轮：新录屏 100/660/900/1120 帧取色，深底与两种柔亮色分层。 */\n  --cx-reasoning-violet: #5134ad;\n  --cx-reasoning-purple: #844fcc;\n  --cx-reasoning-max-blue: #3a4ebd;\n  --cx-reasoning-max-glow: #bd8dff;\n  --cx-reasoning-max-ice: #adaaff;\n  --cx-reasoning-max-text: #b98cff;\n  --cx-reasoning-title: #4c9bfe;\n  /* 浮层/菜单底色：真实录屏帧取色 rgb(45,45,45) */\n  --cx-popover-fill: #2d2d2d;\n  --cx-overlay-edge: rgb(255 255 255 / 8%);\n\n  /* Window controls only. */\n  --cx-window-name-fill: #262626;\n  --cx-window-name-focus: var(--cx-focus);\n  --cx-window-primary-fill: #f5f5f5;\n  --cx-window-primary-hover: #dedede;\n  --cx-window-primary-ink: #0d0d0d;\n  --cx-window-secondary-fill: #2d2d2d;\n  --cx-window-secondary-hover: #383838;\n  --cx-window-secondary-edge: #515151;\n  --cx-window-danger-fill: #403030;\n  --cx-window-danger-hover: #4b3333;\n  --cx-window-danger-ink: #fa6665;\n\n  /* ---- 阴影 ---- */\n  --cx-shadow-sm: 0 1px 2px -1px rgb(0 0 0 / 0.08);\n  --cx-shadow-md: 0 2px 4px -1px rgb(0 0 0 / 0.08);\n  --cx-shadow-lg: 0 4px 8px -2px rgb(0 0 0 / 0.1);\n  --cx-shadow-xl: 0 8px 16px -4px rgb(0 0 0 / 0.12);\n  --cx-shadow-2xl: 0 16px 32px -8px rgb(0 0 0 / 0.19);\n  --cx-elevation-menu: 0 0 0 .5px var(--cx-overlay-edge), var(--cx-shadow-xl);\n  --cx-composer-shadow:\n    0 0 0 0.5px var(--cx-border-strong),\n    0 3px 7.5px rgb(0 0 0 / 0.04),\n    0 0 20px rgb(0 0 0 / 0.05);\n\n  /* ---- composer dock 组件族：Todo / Goal / Queue 共用表面与密度 ---- */\n  --cx-dock-surface: #262626;\n  --cx-dock-surface-raised: #2f2f2f;\n  --cx-dock-stroke: rgba(255, 255, 255, 0.09);\n  --cx-dock-radius: 12px;\n  --cx-dock-pill-radius: 9999px;\n  --cx-dock-row-h: 32px;\n  --cx-dock-action-size: 28px;\n  --cx-dock-glyph-size: 14px;\n  --cx-dock-elevation: inset 0 0 1px #ffffff1a;\n\n  /* ---- z 轴 ---- */\n  --cx-z-ground: 0;\n  --cx-z-panel: 10;\n  --cx-z-floating: 20;\n  --cx-z-drawer: 40;\n  --cx-z-popover: 50;\n  --cx-z-overlay: 70;\n}\n\n/* 浅色只覆盖颜色令牌；深色原值、几何与动效保持不变。\n   data-dsc-color-scheme 由宿主主题状态同步，不通过滤镜改变图像内容。 */\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] {\n  --cx-window: #f3f3f3;\n  --cx-sidebar: #fbfbfb;\n  --cx-surface: #fff;\n  --cx-thread: #fff;\n  --cx-nested: #f5f5f5;\n  --cx-elevated: #fff;\n  --cx-summary: #f3f3f3;\n  --cx-hover: rgba(0, 0, 0, 0.045);\n  --cx-active: rgba(0, 0, 0, 0.065);\n  --cx-border-l1: rgba(0, 0, 0, 0.12);\n  --cx-border-l2: rgba(0, 0, 0, 0.055);\n  --cx-border-l3: rgba(0, 0, 0, 0.18);\n  --cx-border-strong: rgba(0, 0, 0, 0.10);\n  --cx-sidebar-divider: #e9e9e9;\n  --cx-sidebar-divider-hover: #c6c6c6;\n  --cx-frame-line: #dedede;\n  --cx-text: #0d0d0d;\n  --cx-text-2: #505050;\n  --cx-text-3: #898989;\n  --cx-text-4: #ababab;\n  --cx-text-inverse: #fff;\n  --cx-nav-icon: #898989;\n  --cx-sidebar-text: #303030;\n  --cx-sidebar-muted: #898989;\n  --cx-sidebar-selected: #eee;\n  --cx-accent: #2b68cb;\n  --cx-accent-soft: #2b68cb;\n  --cx-link: #2867bc;\n  --cx-focus: #2b68cb;\n  --cx-success: #17834a;\n  --cx-danger: #c93634;\n  --cx-warning: #dd5512;\n  --cx-attention: #2b68cb;\n  --cx-diff-add-bg: rgba(64, 201, 119, 0.14);\n  --cx-diff-del-bg: rgba(255, 103, 100, 0.12);\n  --cx-diff-add-mark: #17834a;\n  --cx-diff-del-mark: #c93634;\n  --cx-picker-fill: #f3f3f3;\n  --cx-composer-fill: #fff;\n  --cx-reasoning-blue: #2b68cb;\n  --cx-reasoning-track: #e5e4e4;\n  --cx-reasoning-title: #2b68cb;\n  --cx-reasoning-max-text: #7744c4;\n  --cx-popover-fill: #fff;\n  --cx-overlay-edge: rgb(0 0 0 / 8%);\n\n  /* Window controls only. */\n  --cx-window-name-fill: #fff;\n  --cx-window-name-focus: #007acc;\n  --cx-window-primary-fill: #000;\n  --cx-window-primary-hover: #262626;\n  --cx-window-primary-ink: #fff;\n  --cx-window-secondary-fill: #fff;\n  --cx-window-secondary-hover: #f5f5f5;\n  --cx-window-secondary-edge: #e6e6e6;\n  --cx-window-danger-fill: #c9363412;\n  --cx-window-danger-hover: #c9363422;\n  --cx-window-danger-ink: #c93634;\n  --cx-shadow-2xl: 0 8px 24px rgb(0 0 0 / 0.10);\n  --cx-composer-shadow:\n    0 0 0 0.5px #ededed,\n    0 3px 7.5px rgb(0 0 0 / 0.025),\n    0 0 20px rgb(0 0 0 / 0.035);\n\n  --cx-dock-surface: #fafafa;\n  --cx-dock-surface-raised: #ffffff;\n  --cx-dock-stroke: rgba(0, 0, 0, 0.09);\n  --cx-dock-radius: 12px;\n  --cx-dock-pill-radius: 9999px;\n  --cx-dock-row-h: 32px;\n  --cx-dock-action-size: 28px;\n  --cx-dock-glyph-size: 14px;\n  --cx-dock-elevation: 0 0 0 1px rgba(0, 0, 0, 0.04), 0 2px 8px rgba(0, 0, 0, 0.04);\n}\n\n/* ============ 导航栏 ============ */\n.dsc-rail {\n  grid-area: rail;\n  position: relative;\n  z-index: 30;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 4px;\n  padding: 8px 0;\n  background: var(--cx-window);\n  border-right: 1px solid var(--cx-border-l2);\n}\n.dsc-rail__spacer { flex: 1; }\n.dsc-rail__item {\n  position: relative;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 36px;\n  height: 36px;\n  border-radius: var(--cx-radius-md);\n  color: var(--cx-nav-icon);\n  transition: background-color var(--cx-dur-fast) var(--cx-ease), color var(--cx-dur-fast) var(--cx-ease);\n}\n.dsc-rail__item:hover { background: var(--cx-hover); color: var(--cx-text); }\n.dsc-rail__item--active { background: var(--cx-active); color: var(--cx-text); }\n/* 插头先以浅灰 #efefef 统一描边，再整体降低透明度，避免相交线段叠色发亮。 */\n.dsc-rail__plugin-icon { color: #efefef; opacity: .5; transition: opacity var(--cx-dur-fast) var(--cx-ease); }\n.dsc-rail__item:hover .dsc-rail__plugin-icon,\n.dsc-rail__item--active .dsc-rail__plugin-icon { opacity: 1; color: #fcfcfc; }\n.dsc-rail__item::after {\n  content: attr(data-tip);\n  position: absolute;\n  left: 44px;\n  top: 50%;\n  z-index: var(--cx-z-popover);\n  padding: 4px 8px;\n  border-radius: var(--cx-radius-sm);\n  border: 1px solid var(--cx-border-l1);\n  background: #2b2b2b;\n  color: var(--cx-text, #eee);\n  font-size: 12px;\n  line-height: 16px;\n  white-space: nowrap;\n  box-shadow: var(--cx-shadow-md, 0 2px 4px -1px #00000014);\n  opacity: 0;\n  transform: translateY(-50%) translateX(-2px);\n  pointer-events: none;\n  transition: opacity var(--cx-dur-fast) var(--cx-ease), transform var(--cx-dur-fast) var(--cx-ease);\n}\n.dsc-rail__item:hover::after { opacity: 1; transform: translateY(-50%) translateX(0); }\n\n/* ============ 侧栏 ============ */\n.dsc-sidebar {\n  grid-area: sidebar;\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n  padding: 8px;\n  background: var(--cx-sidebar);\n  border-right: 1px solid var(--cx-border-l2);\n  overflow: hidden;\n}\n.dsc-sidebar__header {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  height: 44px;\n  margin: -8px -8px 6px;\n  padding: 0 6px 0 10px;\n}\n.dsc-brand { display: flex; align-items: center; gap: 7px; }\n.dsc-brand__mark { display: block; height: 19px; width: auto; }\n.dsc-brand__wordmark {\n  font-size: 17px;\n  font-weight: 700;\n  letter-spacing: -0.02em;\n  color: var(--cx-sidebar-text);\n  line-height: 1;\n}\n.dsc-brand__badge {\n  font-size: 9px;\n  font-weight: 700;\n  letter-spacing: 0.14em;\n  line-height: 1;\n  padding: 3px 5px 2px;\n  border-radius: 3px;\n  background: var(--cx-text);\n  color: var(--cx-window);\n}\n.dsc-sidebar__header-actions { display: flex; align-items: center; gap: 2px; }\n.dsc-new-chat {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  height: 32px;\n  padding: 0 8px;\n  border-radius: var(--cx-radius-md);\n  font-size: 13px;\n  font-weight: var(--cx-weight-medium);\n  color: var(--cx-sidebar-text);\n  background: var(--cx-active);\n  transition: background-color var(--cx-dur-fast) var(--cx-ease);\n}\n.dsc-new-chat:hover { background: rgba(255, 255, 255, 0.12); }\n.dsc-new-chat kbd { margin-left: auto; font-size: 11px; color: var(--cx-sidebar-muted); }\n\n/* 浅色导航的插件线条保留原图形，深色提示仍为黑底白字。 */\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-rail__plugin-icon { color: #303030; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-rail__item--active .dsc-rail__plugin-icon { color: #0d0d0d; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-rail__item[data-tip]::after { background: #0d0d0d; color: #fff; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-new-chat:hover { background: rgba(0, 0, 0, .06); }\n\n/* 自有组件与公开 slot/region 锚点；外壳几何适配通过自有 data-dsc-* 标记集中处理。 */\nbody[data-dsh-codex-style] { background: var(--cx-window); color-scheme: dark; --dsc-docked-shell-fill: var(--dsw-specific-sidebar-fill, #0f0f0f); --shiki-token-constant: #4dabf7; --shiki-token-string: #69db7c; --shiki-token-comment: #adb5bd; --shiki-token-keyword: #faa2c1; --shiki-token-function: #b197fc; }\n/* 和原生壳体同色的底层透过圆角；不把此色写进整个宿主主题。 */\nbody[data-dsh-codex-style][data-dsh-codex-chrome] { background-color: var(--dsc-docked-shell-fill, var(--cx-window)); }\n/* 整个三列外壳实际缩窄 52px，让宿主 ResizeObserver、右栏与拖拽使用同一可用宽度。\n   不能用 padding-left 代替：宿主测量的是 getBoundingClientRect().width。 */\nbody[data-dsh-codex-chrome] [data-dsc-frame] { margin-left: var(--cx-rail-w); width: calc(100% - var(--cx-rail-w)); }\n/* 全屏右栏原本按 100vw 展开；扣掉独立导航后，继续尊重宿主二级侧栏的真实宽度。 */\nhtml[data-windows-titlebar] body[data-dsh-codex-chrome] [data-dsc-frame] [data-sidebar-right-panel=\"fullscreen\"] { max-width: max(0px, calc(100vw - var(--cx-rail-w) - var(--dsh-windows-sidebar-width, 0px))); }\n/* 宽度轴放在 composer region 上，Todo/Goal/Queue 的 dock 兄弟与输入卡读取同一组值。 */\nbody[data-dsh-codex-style] [data-conversation-region=\"composer\"] { --dsh-composer-card-max-width: calc(var(--cx-composer-stack-w) - 32px); --dsh-composer-side-clearance: 0px; --dsh-composer-dock-inset: 8px; }\n/* data-slot 与公开 data-* 标记作为外观边界；编辑器、输入状态和动作仍由宿主持有。 */\nbody[data-dsh-codex-style] [data-slot=\"conversation.composer.bar\"] { --dsw-specific-input-major: var(--cx-composer-fill); --dsw-radius-panel: var(--cx-radius-composer); --dsw-alias-border-l2: var(--cx-border-strong); --dsw-elevation-soft: var(--cx-composer-shadow); }\n/* 轮次尾部产出卡只覆盖外观，保留宿主折叠、预览及文件动作。 */\nbody[data-dsh-codex-style] [data-slot=\"conversation.chat.turnTail\"] [data-changed-files] {\n  --changes-fill: var(--cx-surface);\n  --changes-hover: color-mix(in srgb, var(--cx-surface), var(--cx-text) 3%);\n  background: var(--cx-surface);\n  border: 1px solid var(--cx-border-l2);\n  border-radius: var(--cx-radius-xl);\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.chat.turnTail\"] [data-presented-file] {\n  --deliverable-fill: var(--cx-surface);\n  --deliverable-hover: color-mix(in srgb, var(--cx-surface), var(--cx-text) 3%);\n  min-block-size: 64px;\n  border: 1px solid var(--cx-border-l2);\n  border-radius: var(--cx-radius-xl);\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.chat.turnTail\"] :is([data-changed-files], [data-presented-file]) {\n  border-width: 0.5px;\n  box-shadow: none;\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.chat.turnTail\"] [data-changed-files] > button:not([aria-expanded]),\nbody[data-dsh-codex-style] [data-slot=\"conversation.chat.turnTail\"] [data-changed-files][data-single=\"true\"] > span > button[aria-describedby] {\n  height: 64px;\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.chat.turnTail\"] [data-changed-files] > ul > li > span > button[aria-describedby] {\n  min-height: 36px;\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.chat.turnTail\"] [data-changed-files] > ul > li > span > button[aria-describedby] > span:last-child {\n  margin-inline-start: auto;\n  text-align: end;\n  font-variant-numeric: tabular-nums;\n}\n@media (pointer: coarse) {\n  body[data-dsh-codex-style] [data-slot=\"conversation.chat.turnTail\"] [data-changed-files] > ul > li > span > button[aria-describedby] {\n    min-height: 44px;\n  }\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.chat.turnTail\"] [data-plan-card] {\n  --plan-card-fill: var(--cx-surface);\n  --plan-card-hover: color-mix(in srgb, var(--cx-surface), var(--cx-text) 3%);\n  border-radius: var(--cx-radius-xl);\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.chat.turnTail\"] :is([data-tool=\"schedule_create\"], [data-action-card]),\nbody[data-dsh-codex-style] [data-changes-hover-preview] {\n  background-color: var(--cx-surface);\n  border-radius: var(--cx-radius-xl);\n}\n/* Dark diff surfaces sampled from the Codex desktop audit. The card base\n   paints the transparent fold control; native row and focus states remain. */\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"dark\"] [data-slot=\"conversation.chat.turnTail\"] [data-changed-files] {\n  --changes-fill: #272727;\n  --changes-hover: color-mix(in srgb, var(--changes-fill), var(--cx-text) 3%);\n}\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"dark\"] [data-slot=\"conversation.chat.turnTail\"] [data-changed-files]:not([data-single=\"true\"]) {\n  background-color: #222222;\n}\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"dark\"] [data-slot=\"conversation.chat.turnTail\"] [data-changed-files] > ul {\n  background-color: #1b1b1b;\n}\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"dark\"] [data-changes-hover-preview] {\n  background-color: #181818;\n}\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"dark\"] [data-changes-hover-preview] > div:has(> [data-changes-preview-path]) {\n  background-color: var(--cx-popover-fill);\n}\n/* Todo owns its surface; Goal and Queue keep their existing dock tokens. */\nbody[data-dsh-codex-style] .dsc-todo-dock { display: flex; justify-content: center; min-width: 0; padding: 0 0 4px; animation: dsc-todo-enter 150ms ease-out both; }\nbody[data-dsh-codex-style] [data-dsc-todo-trigger] { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; min-width: 0; margin: -6px 0; padding: 6px 0; border: 0; border-radius: 0; background: transparent; box-shadow: none; color: var(--cx-text-2); font: 13px/20px var(--cx-font-sans); font-variant-numeric: tabular-nums; white-space: nowrap; cursor: pointer; }\nbody[data-dsh-codex-style] [data-dsc-todo-trigger]:hover { background: transparent; color: var(--cx-text); }\n.dsc-todo-ring { width: 12px; height: 12px; flex: none; color: #0285ff; }\n.dsc-todo-ring-track { opacity: .16; }\n.dsc-todo-ring-fill { transition: stroke-dashoffset 120ms ease-out; }\n.dsc-todo-ring-fill[data-initial] { transition-duration: 300ms; }\nbody[data-dsh-codex-style] [data-dsc-todo-popover] { --dsc-todo-popover-fill: #2d2d2d; --dsc-todo-popover-text: #dfdfdf; position: fixed; z-index: 10002; box-sizing: border-box; width: max-content; max-width: min(384px, calc(100vw - 40px)); padding: 12px; border: 1px solid color-mix(in srgb, var(--dsc-todo-popover-text) 5%, transparent); border-radius: 20px; corner-shape: superellipse(1.5); background: var(--dsc-todo-popover-fill); color: var(--dsc-todo-popover-text); box-shadow: 0 8px 18px #0f172a33; backdrop-filter: none; font: 430 13px/18px var(--cx-font-sans); letter-spacing: -.15px; -webkit-app-region: no-drag; --dsc-todo-scrollbar-thumb: color-mix(in oklab, #fff 8%, transparent); --dsc-todo-scrollbar-thumb-active: color-mix(in oklab, #fff 16%, transparent); }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] [data-dsc-todo-popover] { --dsc-todo-popover-fill: #1a1c1f; --dsc-todo-popover-text: #ffffff; --dsc-todo-scrollbar-thumb: color-mix(in oklab, #1a1c1f 8%, transparent); --dsc-todo-scrollbar-thumb-active: color-mix(in oklab, #1a1c1f 12%, transparent); }\n.dsc-todo-list { display: flex; flex-direction: column; gap: 8px; width: max-content; min-width: 0; max-width: min(320px, 100%); max-height: 320px; margin: 0; padding: 0; list-style: none; overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; --dsc-todo-fade-top: 0px; --dsc-todo-fade-bottom: 0px; mask-image: linear-gradient(to bottom, transparent, #000 var(--dsc-todo-fade-top), #000 calc(100% - var(--dsc-todo-fade-bottom)), transparent); }\nbody[data-dsh-codex-style] [data-dsc-todo-popover] .dsc-todo-list { scrollbar-color: var(--dsc-todo-scrollbar-thumb) transparent; }\nbody[data-dsh-codex-style] [data-dsc-todo-popover] .dsc-todo-list:where(:hover, :active) { scrollbar-color: var(--dsc-todo-scrollbar-thumb-active) transparent; }\n@media (prefers-contrast: more) {\n  body[data-dsh-codex-style] [data-dsc-todo-popover] .dsc-todo-list { scrollbar-color: CanvasText Canvas; }\n}\n.dsc-todo-list[data-fade-top] { --dsc-todo-fade-top: 16px; }\n.dsc-todo-list[data-fade-bottom] { --dsc-todo-fade-bottom: 16px; }\n.dsc-todo-list:focus-visible { outline: 2px solid var(--cx-focus); outline-offset: -2px; }\n.dsc-todo-list li { display: flex; align-items: flex-start; gap: 8px; min-width: 0; flex: none; }\n.dsc-todo-text { min-width: 0; white-space: normal; overflow-wrap: anywhere; text-decoration: none; }\n.dsc-todo-glyph { width: 16px; height: 16px; margin-top: 1px; flex: none; overflow: hidden; }\n.dsc-todo-glyph svg { width: 16px; height: 16px; stroke-width: 1.05; }\n.dsc-todo-list li[data-status=\"completed\"] { color: color-mix(in srgb, var(--dsc-todo-popover-text) 80%, transparent); }\n.dsc-todo-list li[data-status=\"in_progress\"] .dsc-todo-glyph svg { animation: dsc-todo-spin 2s linear infinite; }\n@keyframes dsc-todo-spin { to { transform: rotate(360deg); } }\n@keyframes dsc-todo-enter { from { opacity: 0; } to { opacity: 1; } }\n@media (prefers-reduced-motion: reduce) {\n  body[data-dsh-codex-style] .dsc-todo-dock, .dsc-todo-list li[data-status=\"in_progress\"] .dsc-todo-glyph svg { animation: none; }\n  .dsc-todo-ring-fill, .dsc-todo-ring-fill[data-initial] { transition: none; stroke-dashoffset: var(--dsc-todo-ring-target); }\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] :is([data-goal-bar], [data-queue-dock]) { --dsw-specific-menu: var(--cx-dock-surface); --dsw-menu-backdrop-filter: none; }\n/* Goal 是 composer 附件条而非设置卡：非编辑态固定 32px，编辑态由宿主 textarea 自然增高。 */\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-goal-bar] > div {\n  box-sizing: border-box; min-height: 32px; height: 32px; padding: 2px 6px 2px 10px; gap: 8px;\n  border: 0; border-radius: var(--cx-dock-radius); background: var(--cx-dock-surface);\n  box-shadow: inset 0 0 0 0.5px var(--cx-dock-stroke); backdrop-filter: none;\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-goal-bar] > div > span:nth-of-type(2) { font-size: 13px; line-height: 20px; font-weight: 500; }\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-goal-bar] > div > span:nth-of-type(3) { font-size: 13px; line-height: 20px; color: var(--cx-text-2); }\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-goal-bar] > div > div:last-child { gap: 4px; }\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-goal-bar] button { width: var(--cx-dock-action-size); height: var(--cx-dock-action-size); border-radius: var(--cx-dock-pill-radius); }\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-goal-bar] button svg { width: var(--cx-dock-glyph-size); height: var(--cx-dock-glyph-size); }\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-goal-bar] > div:has(> textarea) { height: auto; min-height: 36px; align-items: flex-end; }\n/* 原生 Queue 回退：只统一表面与操作密度，不改变宿主行结构与行为。 */\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-queue-dock] > div {\n  border-radius: var(--cx-dock-radius) var(--cx-dock-radius) 0 0; background: var(--cx-dock-surface);\n  box-shadow: inset 0 0 0 0.5px var(--cx-dock-stroke); backdrop-filter: none;\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-queue-dock] button[aria-expanded] { height: 32px; padding: 4px 10px; font-size: 13px; line-height: 20px; }\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-queue-dock] li button { width: var(--cx-dock-action-size); height: var(--cx-dock-action-size); }\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-queue-dock] li button svg { width: var(--cx-dock-glyph-size); height: var(--cx-dock-glyph-size); }\n/* 队列只补偿自身与后继输入卡的接缝；宽度跟随当前会话卡片。 */\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] {\n  --dsc-queue-inset: 14px;\n  --dsc-queue-tuck: 2px;\n  --dsc-queue-radius: 16px;\n  box-sizing: border-box; flex: none; min-inline-size: 0;\n  inline-size: max(0px, calc(100% - 2 * var(--dsh-composer-side-clearance, 0px) - 2 * var(--dsc-queue-inset)));\n  max-inline-size: max(0px, calc(var(--dsh-composer-card-max-width) - 2 * var(--dsc-queue-inset)));\n  margin: 0 auto calc(0px - var(--dsh-composer-stack-gap, 6px) - var(--dsc-queue-tuck));\n  padding-block: 1px;\n  border-radius: var(--dsc-queue-radius) var(--dsc-queue-radius) 0 0;\n  background: var(--cx-dock-surface); color: var(--cx-text-2);\n  box-shadow: inset 0 0 0 0.5px var(--cx-dock-stroke);\n  font: 13px/20px var(--cx-font-sans);\n}\n/* 补偿输入卡投影叠加的灰阶；不改变输入卡。 */\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] {\n  background-color: #fff;\n  box-shadow: inset 0 0 0 1px #f0f0f0;\n}\n/* Chrome 的现有 stack 已设 gap: 0；只保留重叠量。 */\nbody[data-dsh-codex-style][data-dsh-codex-chrome] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] {\n  inline-size: max(0px, calc(100% - 32px - 2 * var(--dsc-queue-inset)));\n  margin-block-end: calc(0px - var(--dsc-queue-tuck));\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] .dsc-queue-list {\n  list-style: none; margin: 0; padding: 0;\n  max-block-size: 180px; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin;\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] :is(.dsc-queue-header, .dsc-queue-row) {\n  box-sizing: border-box; display: flex; align-items: center; gap: 8px;\n  min-inline-size: 0; min-block-size: var(--cx-dock-row-h); padding: 2px 10px;\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] .dsc-queue-header {\n  inline-size: 100%; border: 0; border-radius: var(--dsc-queue-radius) var(--dsc-queue-radius) 0 0;\n  background: transparent; color: inherit; text-align: start; font: inherit;\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] .dsc-queue-lead {\n  display: inline-flex; flex: none; align-items: center; justify-content: center; color: var(--cx-text-3);\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] .dsc-queue-preview {\n  flex: 1; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] .dsc-queue-status {\n  flex: none; color: var(--cx-text-2); white-space: nowrap;\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] .dsc-queue-actions {\n  /* 保留前导图标与预览空间，只缩短引导文案，不缩小按钮热区。 */\n  flex: 0 1 auto; display: flex; align-items: center; min-inline-size: 0;\n  max-inline-size: max(calc(3 * var(--cx-dock-action-size)), calc(100% - 4em));\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] .dsc-queue-action {\n  box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; flex: none; gap: 4px;\n  min-inline-size: var(--cx-dock-action-size); block-size: var(--cx-dock-action-size);\n  margin: 0; padding: 0; border: 0; border-radius: var(--cx-radius-sm);\n  background: transparent; color: var(--cx-text-3); font: inherit; white-space: nowrap;\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] .dsc-queue-steer {\n  flex-shrink: 1; padding-inline: 6px; color: var(--cx-text-2);\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] .dsc-queue-steer > .dsc-proto-icon {\n  flex: none;\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] .dsc-queue-steer-label {\n  min-inline-size: 0; overflow: hidden; text-overflow: ellipsis;\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] :is(.dsc-queue-lead, .dsc-queue-action svg) {\n  inline-size: var(--cx-dock-glyph-size); block-size: var(--cx-dock-glyph-size);\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] :is(.dsc-queue-action, .dsc-queue-header):not(:disabled) {\n  cursor: pointer;\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] :is(.dsc-queue-action, .dsc-queue-header):not(:disabled):is(:hover, :focus-visible, .dsc-queue-action[aria-expanded=\"true\"]) {\n  background: var(--cx-active); color: var(--cx-text);\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] :is(.dsc-queue-action, .dsc-queue-header):focus-visible {\n  outline: 2px solid var(--cx-focus); outline-offset: -2px;\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] .dsc-queue-action:disabled {\n  opacity: .55; cursor: default;\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] .dsc-queue-attachments {\n  display: flex; align-items: center; gap: 4px; flex: 0 1 auto;\n  min-inline-size: 0; max-inline-size: 50%; overflow: hidden;\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] .dsc-queue-thumb {\n  flex: none; inline-size: 22px; block-size: 22px; border-radius: var(--cx-radius-xs);\n  background: var(--cx-dock-surface-raised); object-fit: cover;\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] .dsc-queue-file {\n  display: inline-flex; align-items: center; gap: 4px; min-inline-size: 0; padding-inline: 4px;\n  border-radius: var(--cx-radius-xs); background: var(--cx-dock-surface-raised);\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] .dsc-queue-file-name {\n  min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] .dsc-queue-file-size {\n  flex: none; font-size: 11px; white-space: nowrap;\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.input.dock\"] [data-dsc-queue-dock] .dsc-queue-editor {\n  flex: 1; min-inline-size: 0; font: inherit;\n}\nbody[data-dsh-codex-style] .dsc-queue-menu {\n  box-sizing: border-box; min-inline-size: min(156px, calc(100vw - 16px));\n  max-inline-size: min(290px, calc(100vw - 16px)); padding: 4px; border: 0;\n  border-radius: var(--cx-radius-xl); background: var(--cx-popover-fill); color: var(--cx-text);\n  box-shadow: var(--cx-elevation-menu); backdrop-filter: none;\n  --dsw-alias-label-primary: var(--cx-text); --dsw-alias-interactive-bg-hover: var(--cx-active);\n}\nbody[data-dsh-codex-style] .dsc-queue-menu [role=\"menuitem\"] {\n  white-space: normal; text-align: start;\n}\n/* 单行卡片按截图为 736×98；输入区保留自然增高，发送/停止不改变工具行高度。 */\nbody[data-dsh-codex-style] [data-composer-seat][data-conversation-region=\"composer\"]\n  :is([data-approval-key] > div:has(> [data-approval-scroll]), [data-question-key] > section, [data-plan-review-key] > section) {\n  background-color: var(--cx-dock-surface-raised);\n  border-radius: var(--cx-radius-2xl);\n  --dsw-focus-ring-color: var(--cx-focus);\n}\nbody[data-dsh-codex-style] [data-slot=\"conversation.composer.bar\"] > :has(> [data-composer-card]) { width: 100%; padding: 0; }\n/* 普通和 hero 共用卡面；外部 dock 仍使用各自的表面令牌。 */\nbody[data-dsh-codex-style] [data-slot=\"conversation.composer.bar\"] [data-composer-card] { min-height: var(--cx-composer-h); border-radius: var(--cx-radius-3xl); background: #2a2a2a; box-shadow: inset 0 0 1px #fff3; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] [data-slot=\"conversation.composer.bar\"] [data-composer-card] { background: var(--cx-composer-fill); box-shadow: 0 0 0 1px #0000000a, 0 2px 8px #0000000a, 0 4px var(--dsc-composer-halo, 80px) 8px #00000006; }\n@media (width < 40rem) {\n  body[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] [data-slot=\"conversation.composer.bar\"] [data-composer-card] { --dsc-composer-halo: 40px; }\n}\n@supports (corner-shape: superellipse(1.5)) {\n  body[data-dsh-codex-style] [data-slot=\"conversation.composer.bar\"] [data-composer-card] { border-radius: calc(var(--cx-radius-3xl) * 1.25); corner-shape: superellipse(1.5); }\n}\n/* 选择工作区时，宿主的虚线提示沿新卡片外形绘制。 */\nbody[data-dsh-codex-style] [data-slot=\"conversation.composer.bar\"] [data-composer-card]:has([data-composer-input][aria-haspopup=\"menu\"])::after { border-radius: inherit; corner-shape: inherit; }\nbody[data-dsh-codex-style] [data-slot=\"conversation.composer.bar\"] [data-composer-input] { min-height: 42px; padding-inline: 12px; line-height: calc(20px + var(--dsh-content-font-delta, 0px)); }\nbody[data-dsh-codex-style] [data-slot=\"conversation.composer.bar\"] [data-composer-placeholder] { left: 12px; line-height: calc(20px + var(--dsh-content-font-delta, 0px)); }\nbody[data-dsh-codex-style] [data-slot=\"conversation.composer.bar\"] [data-composer-card]:not([data-content-phase=\"hero\"] *):has([data-composer-input][contenteditable=\"true\"]:not([aria-disabled=\"true\"], [aria-haspopup=\"menu\"])) [data-composer-placeholder] { opacity: .5; }\nbody[data-dsh-codex-style] [data-slot=\"conversation.composer.bar\"] [data-composer-dock] { display: flex; box-sizing: border-box; min-height: 20px; padding-top: 2px; }\n/* 本实例验证通过才收起被圆环覆盖的旧读数；宿主保有原节点。 */\nbody[data-dsh-codex-style] [data-composer-dock] [data-dsc-context-retired] { display: none; }\nbody[data-dsh-codex-style] [data-composer-dock][data-dsc-context-empty]:not(:has(\n  > :not([data-dsc-context-retired], [data-slot=\"conversation.composer.dock\"]),\n  > [data-slot=\"conversation.composer.dock\"] > :not([data-dsc-context-retired])\n)) { display: none; }\n/* 旧读数 dock 确实折叠时，普通主会话在宿主测高范围内保留卡片外部底距。 */\nbody[data-dsh-codex-style] [data-slot=\"main.conversation\"] > [data-phase=\"active\"]\n  > [data-conversation-content][data-content-phase=\"active\"] [data-conversation-scroll]\n  > [data-composer-seat][data-conversation-region=\"composer\"]\n  [data-slot=\"conversation.composer.bar\"]:not([data-conversation-content] [data-conversation-content] *)\n  > :has(> [data-composer-card] + [data-composer-dock][data-dsc-context-empty]):not(:has(\n    > [data-composer-dock] > :not([data-dsc-context-retired], [data-slot=\"conversation.composer.dock\"]),\n    > [data-composer-dock] > [data-slot=\"conversation.composer.dock\"] > :not([data-dsc-context-retired])\n  )) { padding-block-end: var(--cx-space-4); }\n/* React 可以先替换旧读数节点，再通知局部观察器；未验证的新节点优先于插件圆环。 */\nbody[data-dsh-codex-style] [data-slot=\"conversation.composer.bar\"] > :has(\n  > [data-composer-dock] > [data-slot=\"conversation.composer.dock\"] >\n    :is([data-composer-stat=\"activity\"], [data-composer-stat=\"usage\"]):not([data-dsc-context-retired]),\n  > [data-composer-dock] > span[style*=\"--dsh-context-\"]:not([data-dsc-context-retired])\n) > [data-composer-card] [data-dsc-composer-context-trigger]:not([data-dsc-context-measuring]) { display: none; }\n/* 只收紧标准圆环与模型双控件行；接管时测量同一套几何。 */\nbody[data-dsh-codex-style] [data-slot=\"conversation.composer.bar\"] [data-composer-card]\n  :not([hidden], [inert], [aria-hidden=\"true\"]):has(\n    > [data-slot=\"conversation.input.right\"]:first-child:not([hidden], [inert], [aria-hidden=\"true\"])\n      > [data-dsc-composer-context-trigger]:only-child:is(:not([hidden]), [data-dsc-context-measuring])\n  ):has(\n    > [data-slot=\"conversation.input.right\"] + [data-slot=\"conversation.input.model\"]:last-child:not([hidden], [inert], [aria-hidden=\"true\"])\n      > .dsc-model:only-child > .dsc-model-trigger:only-child:not([hidden], [inert], [aria-hidden=\"true\"])\n  ) {\n  column-gap: var(--cx-space-1);\n  --dsc-context-ring-inset: var(--cx-space-1);\n  --dsc-context-model-inset: var(--cx-space-1);\n}\nbody[data-dsh-codex-style] [data-dsc-composer-context-trigger]:is(:not([hidden]), [data-dsc-context-measuring]) {\n  display: inline-grid; place-items: center; box-sizing: border-box; flex: none;\n  width: 28px; height: 28px; padding: 0; border: 0; border-radius: 8px;\n  padding-inline-start: var(--dsc-context-ring-inset, 0px);\n  color: var(--cx-text-2); background: transparent; cursor: pointer;\n}\nbody[data-dsh-codex-style] [data-dsc-composer-context-trigger]:is(:hover, [aria-expanded=\"true\"]) {\n  color: var(--cx-text); background: var(--cx-hover);\n}\nbody[data-dsh-codex-style] [data-dsc-composer-context-trigger]:focus-visible {\n  outline: 2px solid var(--cx-focus); outline-offset: 1px;\n}\nbody[data-dsh-codex-style] .dsc-composer-context-ring { color: var(--cx-text-3); }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-composer-context-ring { color: rgb(0 0 0 / 49.4%); }\n.dsc-composer-context-ring-track { opacity: .16; }\n/* “+”沿用原生命令入口；悬停圆底与提示颜色按用户 Codex 截图校准。 */\nbody[data-dsh-codex-style] [data-slot=\"conversation.composer.bar\"] [data-composer-card] button[aria-haspopup=\"listbox\"]:hover:not(:disabled) { background: #454545; }\nbody[data-dsh-codex-style]:has([data-slot=\"conversation.composer.bar\"] [data-composer-card] button[aria-haspopup=\"listbox\"]:is(:hover,:focus-visible):not(:disabled)) [role=\"tooltip\"]:not(:where(.dsc-composer-context-preview)) { background: #2d2d2d; color: #dfdfdf; }\n/* 顶部工作区/模式只改触发器轮廓，菜单和宿主动作继续沿用。 */\nbody[data-dsh-codex-style] :is([data-slot=\"conversation.hero.workspace\"],[data-slot=\"conversation.hero.agentPreset\"]) button { border-radius: 999px; corner-shape: round; }\n/* 所有提交状态共享占位；保留原提交/中断回调、Tooltip 和快捷键。 */\nbody[data-dsh-codex-style] [data-slot=\"conversation.composer.bar\"] [data-composer-card] button:is([aria-label=\"发送消息\"], [aria-label=\"排队发送\"], [aria-label=\"插话发送\"], [aria-label=\"Send message\"], [aria-label=\"Queue message\"], [aria-label=\"Steer message\"], [aria-label=\"停止生成\"], [aria-label=\"Stop generating\"], [data-sending]) { box-sizing: border-box; flex: none; display: grid; place-items: center; width: 28px; height: 28px; min-width: 0; padding: 0; }\nbody[data-dsh-codex-style] [data-slot=\"conversation.composer.bar\"] [data-composer-card] button:is([aria-label=\"发送消息\"], [aria-label=\"排队发送\"], [aria-label=\"插话发送\"], [aria-label=\"Send message\"], [aria-label=\"Queue message\"], [aria-label=\"Steer message\"], [aria-label=\"停止生成\"], [aria-label=\"Stop generating\"], [data-sending]) svg { width: 14px; height: 14px; }\n/* 中英文发送标签；保留宿主提交与禁用状态。 */\nbody[data-dsh-codex-style] [data-slot=\"conversation.composer.bar\"] [data-composer-card] button:is([aria-label=\"发送消息\"], [aria-label=\"排队发送\"], [aria-label=\"插话发送\"], [aria-label=\"Send message\"], [aria-label=\"Queue message\"], [aria-label=\"Steer message\"]) { --dsw-alias-button-info-fill: #dfdfdf; --dsw-alias-button-info-hover: #dfdfdf; color: #363636; opacity: 1; }\nbody[data-dsh-codex-style] [data-slot=\"conversation.composer.bar\"] [data-composer-card] button:is([aria-label=\"发送消息\"], [aria-label=\"排队发送\"], [aria-label=\"插话发送\"], [aria-label=\"Send message\"], [aria-label=\"Queue message\"], [aria-label=\"Steer message\"]):disabled { --dsw-alias-button-info-fill: #8b8b8b; }\n/* 停止生成复用宿主按钮与中断动作；普通态、悬停态均为参考图的浅灰圆底和深灰方块。 */\nbody[data-dsh-codex-style] [data-slot=\"conversation.composer.bar\"] [data-composer-card] button:is([aria-label=\"停止生成\"], [aria-label=\"Stop generating\"]) { --dsw-alias-button-info-fill: #dfdfdf; --dsw-alias-button-info-hover: #dfdfdf; color: #2d2d2d; }\nbody[data-dsh-codex-style] [data-slot=\"conversation.composer.bar\"] [data-composer-card] button:is([aria-label=\"停止生成\"], [aria-label=\"Stop generating\"]) svg rect { rx: 1.5px; }\n/* 新版宿主在提交窗口把按钮换成 34px 蓝底 + data-sending；这里统一为发送/停止的 28px 灰底，环由伪元素绘制，宿主 disabled/Tooltip/回调保持。 */\nbody[data-dsh-codex-style] [data-slot=\"conversation.composer.bar\"] [data-composer-card] button[data-sending] { position: relative; --dsw-alias-button-info-fill: #dfdfdf; --dsw-alias-button-info-hover: #dfdfdf; background: #dfdfdf; color: #363636; opacity: 1; }\n/* 隐藏宿主 16px 白色环并停掉它自己的 .8s 动画，避免与下方 1.7s 灰环双转。 */\nbody[data-dsh-codex-style] [data-slot=\"conversation.composer.bar\"] [data-composer-card] button[data-sending] > svg { visibility: hidden; animation: none; }\n/* 14px 槽位内 12px 外径、1.5px 线宽；360° 连续深浅灰渐变环，顺时针 1.7s。 */\nbody[data-dsh-codex-style] [data-slot=\"conversation.composer.bar\"] [data-composer-card] button[data-sending]::before { content: \"\"; position: absolute; inset: 0; margin: auto; width: 12px; height: 12px; border-radius: 50%; pointer-events: none; background: conic-gradient(from 0deg, #b8b8b8 0deg, #363636 270deg 360deg); -webkit-mask: radial-gradient(circle closest-side, transparent calc(100% - 1.5px), #000 calc(100% - 1.5px)); mask: radial-gradient(circle closest-side, transparent calc(100% - 1.5px), #000 calc(100% - 1.5px)); animation: dsc-composer-sending-spin 1.7s linear infinite; }\n@media (prefers-reduced-motion: reduce) {\n  body[data-dsh-codex-style] [data-slot=\"conversation.composer.bar\"] [data-composer-card] button[data-sending]::before { animation: none; }\n}\n@keyframes dsc-composer-sending-spin { to { transform: rotate(360deg); } }\n/* 正文字体颜色：第 134 轮按新版 Codex 默认主题取 #fcfcfc（原 #dfdfdf 偏暗）。仅覆盖对话内容区，不影响按钮、菜单等其它主文本。 */\nbody[data-dsh-codex-style] [data-conversation-content] { --dsw-alias-label-primary: #fcfcfc; --dsw-alias-link: var(--cx-link); }\n/* 正文列随输入卡宽度对齐，隐藏宿主两侧的宽度拖拽柄及其整条命中区域。 */\nbody[data-dsh-codex-style] [data-conversation-content] > [data-width-handle] { display: none; }\n/* 原 sidebar/settings 父级继续挂载以保留原生页面与子槽位所有权；只隐藏其旧外观。 */\nbody[data-dsh-codex-chrome] [data-slot=\"sidebar\"] { display: block !important; position: relative; width: 100%; height: 100%; visibility: hidden; }\nbody[data-dsh-codex-chrome] [data-slot=\"conversation.composer.bar\"] { display: flex !important; flex-direction: column; align-items: stretch; align-self: center; width: min(calc(100% - 32px), var(--dsh-composer-card-max-width)); max-width: var(--dsh-composer-card-max-width); position: relative; }\nbody[data-dsh-codex-chrome] [data-conversation-region=\"composer\"] :has(> [data-slot=\"conversation.composer.bar\"]) { width: 100%; align-self: stretch; padding-bottom: 0; gap: 0; }\n/* 两侧等量保留原生滚动条空间，使空态与会话中的输入卡共用同一中线。 */\nbody[data-dsh-codex-chrome] [data-conversation-content] > [data-conversation-scroll] { scrollbar-gutter: stable both-edges; margin-right: 0; }\n/* 空态保留官方编辑器、草稿、附件、“+”与 chain；hero 也使用宿主正常流式布局。 */\nbody[data-dsh-codex-chrome] [data-dsc-hero-workspace-row] { box-sizing: border-box; flex-wrap: wrap; gap: 4px; align-self: center; margin: 4px auto 8px; padding: 0 8px; }\nbody[data-dsh-codex-chrome] [data-dsc-hero-workspace-row] [data-slot=\"conversation.hero.agentPreset\"] { display: inline-flex; min-width: 0; max-width: 100%; }\nbody[data-dsh-codex-chrome] [data-dsc-hero-workspace-trigger] { flex: 0 1 auto; min-width: 0; max-width: 100%; min-height: 28px; border-radius: var(--cx-radius-full); corner-shape: round; color: var(--cx-text-2); font-size: 13px; }\nbody[data-dsh-codex-chrome] [data-dsc-hero-workspace-trigger]:hover, body[data-dsh-codex-chrome] [data-dsc-hero-workspace-trigger][aria-expanded=true] { background: var(--cx-active); }\n\n/* 灰条与输入卡共用宽度轴，两侧各收 12px，保留 2px 叠合接缝。 */\nbody[data-dsh-codex-style] [data-conversation-content][data-content-phase=\"hero\"] [data-dsc-hero-workspace-row]:has([data-dsc-composer-context]) {\n  box-sizing: border-box; display: flex; flex-wrap: nowrap; align-items: center; justify-content: flex-start; gap: 8px;\n  width: max(0px, calc(min(calc(100% - 32px), var(--dsh-composer-card-max-width)) - 24px));\n  height: 40px; min-height: 40px; margin: 0 auto -2px; padding: 0 12px;\n  background: var(--dsc-hero-strip-fill, var(--cx-dock-surface)); color: var(--cx-text-2);\n  border-radius: var(--cx-radius-2xl) var(--cx-radius-2xl) 0 0; overflow: visible;\n}\n@supports (corner-shape: superellipse(1.5)) {\n  body[data-dsh-codex-style] [data-conversation-content][data-content-phase=\"hero\"] [data-dsc-hero-workspace-row]:has([data-dsc-composer-context]) {\n    border-radius: calc(var(--cx-radius-2xl) * 1.25) calc(var(--cx-radius-2xl) * 1.25) 0 0;\n    corner-shape: superellipse(1.5);\n  }\n}\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] [data-content-phase=\"hero\"] [data-dsc-hero-workspace-row] {\n  --dsc-hero-strip-fill: #f3f3f3;\n  --dsc-hero-project-ink: #000;\n}\nbody[data-dsh-codex-style] [data-conversation-content][data-content-phase=\"hero\"] [data-dsc-hero-workspace-row]:has([data-dsc-composer-context]) [data-dsc-hero-workspace-trigger] { display: none; }\n/* 只收缩文字，原生预设图标和 More 命中区不缩。 */\nbody[data-dsh-codex-style] [data-conversation-content][data-content-phase=\"hero\"] [data-dsc-hero-workspace-row]:has([data-dsc-composer-context]) [data-slot=\"conversation.hero.agentPreset\"] { display: inline-flex; flex: 0 1 auto; min-width: 0; max-width: 100%; }\n[data-dsc-hero-workspace-row] [data-slot=\"conversation.hero.agentPreset\"] :is(span, button) { min-width: 0; }\n[data-dsc-hero-workspace-row] [data-slot=\"conversation.hero.agentPreset\"] button > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n[data-dsc-hero-workspace-row] [data-slot=\"conversation.hero.agentPreset\"] button > svg,\n.dsc-composer-context > button > .dsc-site-icon { flex: none; }\n.dsc-composer-context { box-sizing: border-box; display: flex; align-items: center; gap: 4px; flex: 0 1 auto; min-width: 0; min-height: 28px; margin: 0; padding: 0; background: transparent; color: inherit; overflow: visible; }\n.dsc-composer-context > button, .dsc-hero-more-seat > button { box-sizing: border-box; display: inline-flex; align-items: center; gap: 6px; flex: 0 1 auto; min-width: 0; height: 28px; padding: 0 8px; border: 0; border-radius: 8px; background: transparent; color: inherit; cursor: pointer; font-size: 13px; font-weight: 500; line-height: 20px; white-space: nowrap; }\n:is(.dsc-composer-context, .dsc-hero-more-seat) > button:is(:hover, [aria-expanded=\"true\"]) { background: var(--cx-hover); color: var(--cx-text); }\nbody[data-dsh-codex-style] [data-conversation-content][data-content-phase=\"hero\"] [data-dsc-hero-workspace-row] [data-dsc-composer-context] > button[data-dsc-hero-project-selected] {\n  color: var(--dsc-hero-project-ink, var(--cx-text));\n}\n:is(.dsc-composer-context, .dsc-hero-more-seat) > button:focus-visible { outline: 2px solid var(--cx-focus); outline-offset: 1px; }\n.dsc-composer-context > button > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }\n.dsc-hero-more-seat { display: flex; flex: none; margin-left: auto; }\n.dsc-hero-more-seat > .dsc-composer-context-more { flex: none; justify-content: center; width: 28px; padding: 0; border-radius: 50%; }\n.dsc-hero-more-seat > button svg { width: 16px; height: 16px; }\nbody[data-dsh-codex-style] [data-dsc-hero-workspace-row] [data-dsc-hero-forge]:not([data-dsc-hero-more-panel]) { display: none; }\nbody[data-dsh-codex-style] [data-dsc-hero-workspace-row] > :has(> [data-slot=\"conversation.hero.options\"] > [data-dsc-hero-forge]:only-child) { display: contents; }\nbody[data-dsh-codex-style] [data-dsc-hero-workspace-row] [data-dsc-hero-more-panel] {\n  box-sizing: border-box; position: fixed; left: var(--dsc-hero-more-left, 12px); top: var(--dsc-hero-more-top, 12px); z-index: 100;\n  display: grid; grid-template-columns: max-content minmax(0, 1fr); align-content: start; gap: 2px 8px;\n  width: min(260px, calc(100vw - 24px)); max-height: calc(100vh - 24px); padding: 6px 8px; overflow: auto;\n  background: var(--cx-popover-fill); color: var(--cx-text); border: 1px solid var(--cx-border-l1);\n  border-radius: 16px; box-shadow: var(--cx-shadow-2xl); font-size: 13px; line-height: 20px;\n}\n.dsc-hero-more-heading, .dsc-hero-more-empty { grid-column: 1 / -1; padding-inline: 4px; color: var(--cx-text-2); }\n.dsc-hero-more-heading { grid-row: 1; }\n.dsc-hero-more-branch-label, .dsc-hero-more-tree-icon { grid-column: 1; align-self: center; margin-inline-start: 4px; pointer-events: none; }\n.dsc-hero-more-tree-icon { grid-row: 2; z-index: 1; }\n.dsc-hero-more-branch-label { grid-row: 3; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }\n[data-dsc-hero-more-panel] > label:has(> input[type=\"checkbox\"]) {\n  grid-area: 2 / 1 / 3 / -1; box-sizing: border-box; min-height: 26px; max-width: none;\n  padding: 0 4px 0 24px; font-size: inherit; white-space: nowrap;\n}\n[data-dsc-hero-more-panel] > label > input[type=\"checkbox\"] {\n  appearance: none; position: relative; order: 1; margin-inline-start: auto; width: 28px; height: 16px;\n  border: 0; border-radius: 99px; background: var(--cx-active); color: white;\n}\n[data-dsc-hero-more-panel] > label > input[type=\"checkbox\"]::before {\n  content: \"\"; position: absolute; top: 2px; left: 2px; width: 12px; height: 12px; border-radius: 50%; background: currentColor;\n}\n[data-dsc-hero-more-panel] > label > input[type=\"checkbox\"]:checked { background: var(--cx-focus); }\n[data-dsc-hero-more-panel] > label > input[type=\"checkbox\"]:checked::before { left: 14px; }\n[data-dsc-hero-more-panel] > label > input[type=\"checkbox\"]:disabled { opacity: .5; }\n@media (forced-colors: active) {\n  [data-dsc-hero-more-panel] > label > input[type=\"checkbox\"] { appearance: auto; }\n  [data-dsc-hero-more-panel] > label > input[type=\"checkbox\"]::before { content: none; }\n}\n[data-dsc-hero-more-panel] > :is([data-forge-current-branch], [data-forge-base-branch], :has(> button[aria-haspopup=\"menu\"])) {\n  grid-area: 3 / 2; justify-self: stretch; min-width: 0;\n}\n[data-dsc-hero-more-panel] :is([data-forge-current-branch], [data-forge-base-branch], button[aria-haspopup=\"menu\"]) {\n  box-sizing: border-box; justify-content: end; width: 100%; min-width: 0; max-width: none;\n  min-height: 26px; padding-inline: 4px; color: var(--cx-text-2); font-size: inherit;\n}\n[data-dsc-hero-more-panel] :is([data-forge-current-branch], [data-forge-base-branch]) > svg { display: none; }\n.dsc-composer-context svg { width: 16px; height: 16px; }\nbody[data-dsh-codex-style] [data-conversation-content][data-content-phase=\"hero\"] [data-slot=\"conversation.composer.bar\"] [data-composer-card] { box-sizing: border-box; min-height: 96px; padding: 8px 0 0; gap: 6px; }\nbody[data-dsh-codex-style] [data-conversation-content][data-content-phase=\"hero\"] [data-slot=\"conversation.composer.bar\"] [data-composer-card] > [data-input-scroll] ~ div:not([data-composer-overlay]) { padding: 2px 8px 8px; }\nbody[data-dsh-codex-style] [data-conversation-content][data-content-phase=\"hero\"] [data-slot=\"conversation.composer.bar\"] [data-composer-dock]:empty { display: none; min-height: 0; padding: 0; }\nbody[data-dsh-codex-style] [data-conversation-content][data-content-phase=\"hero\"] [data-slot=\"conversation.composer.bar\"] [data-composer-input] { min-height: 44px; padding-left: 12px; }\nbody[data-dsh-codex-style] [data-conversation-content][data-content-phase=\"hero\"] [data-slot=\"conversation.composer.bar\"] [data-composer-placeholder] { left: 12px; }\n/* 只在可编辑 hero 输入态显示参考文案；禁用、阻塞和工作区选择态保留宿主真实文案。 */\nbody[data-dsh-codex-style] [data-conversation-content][data-content-phase=\"hero\"] [data-slot=\"conversation.composer.bar\"] [data-composer-card]:not(:has([data-composer-input][aria-disabled=\"true\"])):not(:has([data-composer-input][contenteditable=\"false\"])):not(:has([data-composer-input][aria-haspopup=\"menu\"])) [data-composer-placeholder] { font-size: 0; }\nbody[data-dsh-codex-style] [data-conversation-content][data-content-phase=\"hero\"] [data-slot=\"conversation.composer.bar\"] [data-composer-card]:not(:has([data-composer-input][aria-disabled=\"true\"])):not(:has([data-composer-input][contenteditable=\"false\"])):not(:has([data-composer-input][aria-haspopup=\"menu\"])) [data-composer-placeholder]::after { content: \"随心输入\"; color: var(--cx-text-3); font-size: 14px; line-height: 20px; opacity: .5; }\n/* hero 发送/停止沿用宿主动作，只取消宿主的 -2px 上移，保持与工具行同一中线。 */\nbody[data-dsh-codex-style] [data-conversation-content][data-content-phase=\"hero\"] [data-slot=\"conversation.composer.bar\"] [data-composer-card] button:is([aria-label=\"发送消息\"], [aria-label=\"Send message\"], [data-sending]) { transform: none; }\n\n.dsc-ui { font: 14px/22px var(--cx-font-sans); color: var(--cx-text); box-sizing: border-box; }\n.dsc-ui *, .dsc-ui *::before, .dsc-ui *::after { box-sizing: border-box; }\n.dsc-ui button, .dsc-ui input { font: inherit; color: inherit; }\n.dsc-ui button { border: 0; cursor: pointer; background: none; }\n.dsc-ui button:disabled { cursor: default; opacity: .45; }\n.dsc-ui button:focus-visible, .dsc-ui [role=slider]:focus-visible { outline: 2px solid var(--cx-focus); outline-offset: 2px; }\n.dsc-ui svg { flex: none; }\n.dsc-update-control { display: inline-flex; align-items: center; gap: 12px; -webkit-app-region: no-drag; }\n.dsc-update-download { display: inline-flex; align-items: center; gap: 8px; }\n.dsc-update-progress { display: block; width: 112px; height: 5px; overflow: hidden; border-radius: 999px; background: #ffffff1f; }\n.dsc-update-progress-fill { display: block; width: 100%; height: 100%; border-radius: inherit; background: #72b4ff; transform-origin: left; transition: transform 180ms ease; }\n.dsc-update-progress[data-indeterminate=true] .dsc-update-progress-fill { width: 32%; animation: dsc-update-download 1.2s ease-in-out infinite; }\n.dsc-update-progress-label { min-width: 34px; color: var(--cx-text-2); font-size: 12px; font-variant-numeric: tabular-nums; }\n@keyframes dsc-update-download { from { transform: translateX(-110%); } to { transform: translateX(410%); } }\n.dsc-update-notice { position: fixed; right: 24px; bottom: 24px; width: 320px; max-width: calc(100vw - 32px); padding: 14px; z-index: 10000; background: var(--cx-popover-fill); border: 0; border-radius: 14px; box-shadow: 0 0 0 .5px var(--cx-overlay-edge), var(--cx-shadow-lg); animation: dsc-pop-in 130ms ease both; -webkit-app-region: no-drag; }\n/* 社区版运行提醒：固定右下角，位于更新通知之上；窄窗不超出视口，复用弹层与文本 token。 */\n.dsc-community-notice { position: fixed; right: 24px; bottom: 24px; z-index: 10001; box-sizing: border-box; width: max-content; max-width: min(420px, calc(100vw - 48px)); padding: 12px 16px; border: 0; border-radius: 14px; background: var(--cx-popover-fill); color: var(--cx-text); font-size: 13px; line-height: 20px; box-shadow: 0 0 0 .5px var(--cx-overlay-edge), var(--cx-shadow-lg); animation: dsc-pop-in 130ms ease both; -webkit-app-region: no-drag; }\n.dsc-community-notice-text { display: block; }\n@media (prefers-reduced-motion: reduce) { .dsc-community-notice { animation: none; } }\n/* 归档成功提示：顶部居中；入场 160ms，退场 1000ms（与 client.js ARCHIVE_NOTICE_FADE_MS 对应）。 */\n.dsc-ui.dsc-archive-notice { position: fixed; top: 40px; left: 50%; z-index: 10001; display: flex; align-items: center; gap: 8px; width: max-content; max-width: calc(100vw - 32px); padding: 7px 8px 7px 12px; border: 0; border-radius: var(--cx-radius-lg); background: var(--cx-popover-fill); color: var(--cx-text); font-size: 13px; line-height: 18px; box-shadow: 0 0 0 .5px var(--cx-overlay-edge), var(--cx-shadow-lg); transform: translate(-50%, 0); animation: dsc-archive-notice-in 160ms ease both; -webkit-app-region: no-drag; }\n.dsc-ui.dsc-archive-notice[data-phase=leaving] { animation: dsc-archive-notice-out 1000ms ease both; }\n.dsc-archive-notice-body { display: flex; flex-direction: column; gap: 1px; min-width: 0; }\n.dsc-archive-notice-text { color: var(--cx-text); white-space: nowrap; }\n.dsc-archive-notice-error { color: var(--cx-danger); font-size: 12px; line-height: 17px; overflow-wrap: anywhere; }\n.dsc-ui .dsc-archive-notice-undo { display: inline-flex; align-items: center; flex: none; height: 24px; padding: 0 9px; border-radius: var(--cx-radius-sm); color: var(--cx-accent-soft); font-size: 13px; }\n.dsc-ui .dsc-archive-notice-undo:hover:not(:disabled) { background: var(--cx-active); color: var(--cx-text); }\n.dsc-ui .dsc-archive-notice-close { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 24px; height: 24px; padding: 0; border-radius: var(--cx-radius-sm); color: var(--cx-text-3); }\n.dsc-ui .dsc-archive-notice-close:hover, .dsc-ui .dsc-archive-notice-close:focus-visible { background: var(--cx-hover); color: var(--cx-text); }\n@keyframes dsc-archive-notice-in { from { opacity: 0; transform: translate(-50%, -6px); } to { opacity: 1; transform: translate(-50%, 0); } }\n@keyframes dsc-archive-notice-out { from { opacity: 1; transform: translate(-50%, 0); } to { opacity: 0; transform: translate(-50%, -6px); } }\n@media (prefers-reduced-motion: reduce) { .dsc-ui.dsc-archive-notice, .dsc-ui.dsc-archive-notice[data-phase=leaving] { animation: none; } }\n/* Codex 单会话归档确认；不改变共享模态和通知。 */\nbody[data-dsh-codex-style] .dsc-archive-confirm {\n  --dsc-archive-danger-ink: #ff6764;\n  --dsc-archive-danger-fill: rgb(250 66 62 / 16%);\n  --dsc-archive-danger-hover: rgb(250 66 62 / 20.5%);\n  position: fixed; inset: 0; z-index: 11000; display: grid; place-items: center;\n  -webkit-app-region: no-drag;\n}\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-archive-confirm {\n  --dsc-archive-danger-ink: #e02e2a;\n}\nbody[data-dsh-codex-style] .dsc-archive-confirm__mask { position: absolute; inset: 0; background: #0002; }\nbody[data-dsh-codex-style] .dsc-archive-confirm__panel {\n  position: relative; box-sizing: border-box; width: min(420px, 92vw); max-height: 92vh; max-height: 92dvh;\n  padding: 20px; border: 0; border-radius: 16px; corner-shape: round;\n  overflow: auto; overscroll-behavior: contain;\n  color: var(--cx-text); background: var(--cx-popover-fill);\n  box-shadow: 0 0 0 .5px var(--cx-overlay-edge), var(--cx-shadow-lg);\n}\n@supports (backdrop-filter: blur(24px)) and (color: color-mix(in srgb, white 90%, transparent)) {\n  body[data-dsh-codex-style] .dsc-archive-confirm__panel {\n    background: color-mix(in srgb, var(--cx-popover-fill) 90%, transparent);\n    backdrop-filter: blur(24px);\n  }\n}\nbody[data-dsh-codex-style] .dsc-archive-confirm__panel h2 {\n  margin: 0 24px 0 0; font-size: 18px; line-height: 28px; letter-spacing: normal; font-weight: 600;\n}\nbody[data-dsh-codex-style] .dsc-archive-confirm__panel p {\n  margin: 4px 0 0; font-size: 14px; line-height: 21px; overflow-wrap: anywhere;\n  color: var(--cx-text-2); color: color-mix(in srgb, var(--cx-text) 70%, transparent);\n}\nbody[data-dsh-codex-style] .dsc-archive-confirm__panel strong { font-weight: 600; color: var(--cx-text); }\nbody[data-dsh-codex-style] .dsc-archive-confirm__actions {\n  display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 12px; margin-top: 8px;\n}\nbody[data-dsh-codex-style] .dsc-archive-confirm__actions > button {\n  min-height: 32px; padding: 6px 16px; border: 1px solid transparent;\n  border-radius: var(--cx-radius-lg); corner-shape: round; font-size: 14px; line-height: 18px; font-weight: 500;\n}\nbody[data-dsh-codex-style] .dsc-archive-confirm__close {\n  position: absolute; inset-block-start: 16px; inset-inline-end: 16px;\n  display: grid; place-items: center; width: 22px; height: 22px; padding: 4px; border-radius: 4px;\n}\nbody[data-dsh-codex-style] .dsc-archive-confirm__close .dsc-proto-icon,\nbody[data-dsh-codex-style] .dsc-archive-confirm__close svg { display: block; width: 14px; height: 14px; }\nbody[data-dsh-codex-style] .dsc-archive-confirm__actions > .dsc-archive-confirm__cancel {\n  border-color: var(--cx-window-secondary-edge); background: var(--cx-window-secondary-fill); color: var(--cx-text);\n}\nbody[data-dsh-codex-style] .dsc-archive-confirm__actions > .dsc-archive-confirm__cancel:hover {\n  background: var(--cx-window-secondary-hover);\n}\nbody[data-dsh-codex-style] .dsc-archive-confirm__close:hover { background: var(--cx-hover); }\nbody[data-dsh-codex-style] .dsc-archive-confirm__submit {\n  color: var(--dsc-archive-danger-ink); background: var(--dsc-archive-danger-fill);\n}\nbody[data-dsh-codex-style] .dsc-archive-confirm__submit:hover { background: var(--dsc-archive-danger-hover); }\nbody[data-dsh-codex-style] .dsc-archive-confirm button:focus-visible { outline-color: var(--cx-focus); }\nbody[data-dsh-codex-style]:has(.dsc-archive-notice)\n  [role=\"alert\"]:has([data-dsc-archive-confirm-failure]) { top: auto; bottom: 24px; }\n.dsc-ui.dsc-update-panel { padding: 14px; }\n.dsc-update-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; }\n.dsc-ui .dsc-update-close { display: grid; place-items: center; width: 24px; height: 24px; padding: 0; border-radius: 6px; color: var(--cx-text-2); }\n.dsc-update-close:hover { background: var(--cx-hover); color: var(--cx-text); }\n.dsc-update-message { margin: 14px 0 10px; font-weight: 500; }\n.dsc-update-message[data-state=update] { color: #72b4ff; }\n.dsc-update-message[data-state=error] { color: #ff8585; }\n.dsc-update-versions { display: grid; grid-template-columns: auto 1fr; gap: 4px 16px; margin: 0; font-size: 13px; }\n.dsc-update-versions dt { color: var(--cx-text-2); }\n.dsc-update-versions dd { margin: 0; text-align: right; overflow-wrap: anywhere; }\n.dsc-update-note { margin: 10px 0 0; color: var(--cx-text-2); font-size: 12px; line-height: 18px; overflow-wrap: anywhere; }\n.dsc-update-note > span { display: block; color: var(--cx-text-3); }\n.dsc-ui .dsc-update-retry { margin-top: 14px; padding: 5px 10px; border: 1px solid var(--cx-border-l3); border-radius: 7px; }\n.dsc-update-retry:hover { background: var(--cx-hover); }\n.dsc-update-spin { animation: dsc-update-spin .9s linear infinite; }\n@keyframes dsc-update-spin { to { transform: rotate(360deg); } }\n@media (prefers-reduced-motion: reduce) { .dsc-update-spin, .dsc-update-progress-fill { animation: none !important; transition: none; } }\n.dsc-proto-icon { display: inline-flex; align-items: center; justify-content: center; flex: none; line-height: 1; }\n.dsc-proto-icon svg { display: block; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }\n.dsc-proto-icon.dsc-site-icon svg { fill: currentColor; stroke: none; }\n.dsc-site-icon { flex: none; line-height: 1; }\n.dsc-proto-icon svg:is(.dsc-rail__fill-icon, .dsc-rail__plugin-icon) { fill: currentColor; stroke: none; }\n/* 同一内容 portal 到 body：常驻时跟随宿主列，退场与浮卡不受 0px 列裁剪。只动画透明度和位移。 */\n.dsc-sidebar-shell { visibility: hidden; position: fixed; z-index: 20; min-width: 0; min-height: 0; display: flex; opacity: 0; transform: translateX(-24px); pointer-events: none; transition: opacity 180ms ease, transform 240ms var(--cx-ease-out), visibility 0s 240ms; -webkit-app-region: no-drag; }\n.dsc-sidebar-shell[data-open=true] { visibility: visible; opacity: 1; transform: translateX(0); pointer-events: auto; transition: opacity 180ms ease, transform 260ms var(--cx-ease-out), visibility 0s; }\nbody[data-dsh-codex-chrome] .dsc-sidebar-shell[data-mode=docked] > .dsc-sidebar {\n  background: var(--dsc-docked-shell-fill, var(--cx-sidebar));\n  border-top-left-radius: var(--cx-frame-radius); border-bottom-left-radius: var(--cx-frame-radius); border-right-color: transparent; corner-shape: round;\n}\nbody[data-dsh-codex-chrome] .dsc-sidebar-shell[data-mode=docked] .dsc-workspaces { background: transparent; }\n/* rc.2/rc.3 原生 DragHandle 的公开 data-side 保留指针捕获与宽度动作。\n   热区仍为原生 8px；抬到常驻侧栏 portal 之上，避免左半边被遮住。\n   只绘制伪元素，不增加占位；悬停/拖动用 transform 加粗，移出恢复。 */\nbody[data-dsh-codex-chrome] [data-dsc-frame] > [data-side=\"sidebar\"] { z-index: 21; }\nbody[data-dsh-codex-chrome] [data-dsc-frame] > [data-side=\"sidebar\"]::after { content: ''; position: absolute; top: 0; bottom: 0; left: calc(50% - 1px); width: 1px; background: var(--cx-sidebar-divider); transform: scaleX(1); transform-origin: right center; pointer-events: none; transition: background-color var(--cx-dur-fast) var(--cx-ease), transform var(--cx-dur-fast) var(--cx-ease); }\nbody[data-dsh-codex-chrome] [data-dsc-frame] > [data-side=\"sidebar\"]:is(:hover,[data-dragging])::after { background: var(--cx-sidebar-divider-hover); transform: scaleX(1.5); }\n@media (prefers-reduced-motion: reduce) {\n  body[data-dsh-codex-chrome] [data-dsc-frame] > [data-side=\"sidebar\"]::after { transition: none; }\n}\n.dsc-sidebar-shell[data-mode=floating] { z-index: 40; transform: translateX(-12px); transition: opacity 150ms ease, transform 180ms var(--cx-ease-out), visibility 0s 180ms; }\n.dsc-sidebar-shell[data-mode=floating][data-open=true] { transform: translateX(0); transition-delay: 0s; }\n.dsc-sidebar-shell[data-mode=floating]::before { content: ''; position: absolute; top: 0; bottom: 0; left: -12px; width: 12px; }\n.dsc-sidebar-shell[data-mode=floating] > .dsc-sidebar { --cx-sidebar: #2c2c2c; border: 1px solid var(--cx-border-l1); border-radius: 12px; box-shadow: 0 0 0 3px #18181880, 0 8px 28px #0005; }\n.dsc-sidebar-shell[data-mode=floating][data-open=true] > .dsc-sidebar { animation: dsc-sidebar-content-in 150ms var(--cx-ease-out) both; }\n@keyframes dsc-sidebar-content-in { from { opacity: 0; transform: translateX(-6px); } to { opacity: 1; transform: translateX(0); } }\n.dsc-independent-rail { visibility: visible; position: fixed; top: var(--dsh-frame-chrome-top, 0px); bottom: 0; left: 0; width: var(--cx-rail-w); z-index: 25; min-height: 0; padding-bottom: 56px; -webkit-app-region: no-drag; }\n/* 外框左缘由常驻 frame 的单条描边统一绘制；原生 1px 边框保留宽度但不再着色，避免出现第二条线。 */\nbody[data-dsh-codex-chrome] .dsc-independent-rail { background: var(--dsc-docked-shell-fill, var(--cx-window)); border-right-color: transparent; background-clip: padding-box; }\n.dsc-extension-navigation-anchor { flex: 1; align-self: stretch; min-height: 0; }\n/* 原生 panellist 继续负责图标注入、选中态、点击和卸载；只重排其可见区域。\n   位置来自自有轨道的剩余空间，超高时独立滚动，不覆盖底部齿轮。\n   Windows 原样式在 collapsed 时 display:none，并在开合时淡出，故明确覆盖这两项。 */\nbody[data-dsh-codex-chrome] [data-dsc-extension-nav] { visibility: visible; display: flex !important; position: fixed; left: var(--dsc-extension-left); top: var(--dsc-extension-top); width: var(--dsc-extension-width); max-height: var(--dsc-extension-height); min-height: 0; z-index: 26; flex-direction: column; align-items: center; gap: 4px !important; padding: 0; margin: 0 !important; box-sizing: border-box; overflow-x: hidden; overflow-y: auto; scrollbar-width: thin; scrollbar-color: #ffffff26 transparent; opacity: 1 !important; transform: none !important; animation: none !important; transition: none !important; -webkit-app-region: no-drag; }\nbody[data-dsh-codex-chrome] [data-dsc-extension-nav] [data-dsc-extension-hidden] { display: none !important; }\n/* rc.3 的主入口和取消固定是同一行中的兄弟按钮；窄轨道按整行排布，操作改由右键菜单承接。 */\nbody[data-dsh-codex-chrome] [data-dsc-extension-nav] [data-dsc-extension-entry] { box-sizing: border-box; flex: none; display: flex; align-items: center; justify-content: center; width: 36px; min-width: 36px; height: 36px; padding: 0; margin: 0; border: 0; border-radius: var(--cx-radius-md); background: transparent; }\nbody[data-dsh-codex-chrome] [data-dsc-extension-nav] [data-dsc-extension-pin] { display: none !important; }\nbody[data-dsh-codex-chrome] [data-dsc-extension-nav] [data-dsc-extension-row] { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; min-height: 36px; padding: 0; margin: 0; border: 0; border-radius: var(--cx-radius-md); background: transparent; color: var(--cx-nav-icon); cursor: pointer; }\nbody[data-dsh-codex-chrome] [data-dsc-extension-nav] [data-dsc-extension-row]:hover { color: var(--cx-text); background: var(--cx-hover); }\nbody[data-dsh-codex-chrome] [data-dsc-extension-nav] [data-dsc-extension-row][aria-current=page] { color: var(--cx-text); background: var(--cx-active); }\nbody[data-dsh-codex-chrome] [data-dsc-extension-nav] [data-dsc-extension-row]:focus-visible { outline: 2px solid var(--cx-focus); outline-offset: -2px; }\nbody[data-dsh-codex-chrome] [data-dsc-extension-nav] [data-dsc-extension-label] { display: none; }\nbody[data-dsh-codex-chrome] [data-dsc-extension-nav] [data-dsc-extension-glyph] { display: inline-flex; align-items: center; justify-content: center; line-height: 1; }\nbody[data-dsh-codex-chrome] [data-dsc-extension-nav] [data-dsc-extension-glyph] svg { display: block; width: var(--cx-icon-lg, 20px); height: var(--cx-icon-lg, 20px); }\n.dsc-navigation-error { position: fixed; left: calc(var(--cx-rail-w) + 8px); top: var(--dsh-frame-overlay-top, 20px); z-index: 50; max-width: 320px; }\n.dsc-rail .dsc-rail__item { color: var(--cx-nav-icon); background: transparent; flex: none; padding: 0; }\n.dsc-rail .dsc-rail__item:hover { color: var(--cx-text); background: var(--cx-hover); }\n.dsc-rail .dsc-rail__item--active { color: var(--cx-text); background: var(--cx-active); }\n.dsc-rail__item[data-preview-enabled=true]::after { display: none; }\n.dsc-rail__item[data-dsc-preview-trigger=more]::after { display: block; }\n.dsc-rail__item[data-dsc-preview-trigger=more]:focus-visible::after { opacity: 1; transform: translateY(-50%) translateX(0); }\n.dsc-sidebar { flex: 1; min-width: 0; min-height: 0; overflow: hidden; }\n.dsc-sidebar .dsc-sidebar__header { flex: none; }\n.dsc-sidebar .dsc-brand { min-width: 0; gap: 6px; }\n.dsc-sidebar .dsc-brand__mark { height: 19px; max-width: 25px; }\n.dsc-sidebar .dsc-brand__badge { font-size: 8px; padding: 3px 4px 2px; }\n.dsc-sidebar .dsc-sidebar__header-actions { flex: none; margin-left: auto; }\n.dsc-sidebar__header-actions .dsc-icon-button {\n  box-sizing: border-box; flex: none; width: 24px; height: 24px; padding: 0;\n  border-radius: var(--cx-radius-sm); -webkit-app-region: no-drag;\n}\n.dsc-ui .dsc-sidebar__header-actions .dsc-icon-button:is(:hover, :focus-visible, [aria-expanded=\"true\"]) {\n  background: var(--cx-hover); color: var(--cx-sidebar-text);\n}\n.dsc-notification-trigger { position: relative; }\n.dsc-notification-trigger .dsc-proto-icon svg { fill: currentColor; stroke: none; }\n.dsc-notification-indicator {\n  position: absolute; inset: 2px 2px auto auto;\n  width: 6px; height: 6px; border-radius: 50%; corner-shape: round;\n  background: var(--cx-accent-soft); pointer-events: none;\n}\n/* 用户截图灰度：品牌字标与徽章浅底压低亮度，鲸鱼标识仅以透明度匹配；不改全局正文。 */\n.dsc-sidebar .dsc-brand__mark { opacity: .72; }\n.dsc-sidebar .dsc-brand__wordmark { color: var(--cx-sidebar-text); }\n.dsc-sidebar .dsc-brand__badge { background: #b8b8b8; }\n/* Codex：新聊天默认无底色、不显示快捷键，仅悬停时出现灰色背景。 */\n.dsc-sidebar .dsc-new-chat { flex: none; justify-content: flex-start; width: 100%; font-size: 13px; font-weight: var(--cx-weight-medium); background: transparent; color: var(--cx-sidebar-text); margin-bottom: 8px; }\n.dsc-sidebar .dsc-new-chat:hover { background: rgba(255,255,255,.08); }\n.dsc-sidebar .dsc-workspaces { flex: 1; min-height: 0; height: auto; }\n.dsc-sidebar .dsc-tree-tools { justify-content: space-between; padding: 12px 0 4px 8px; }\n.dsc-tree-tools-label { font-size: 12px; color: var(--cx-sidebar-muted); }\n:is(.dsc-projects-toggle, .dsc-recent-toggle) { display: flex; align-items: center; gap: 4px; padding: 0; }\n.dsc-projects-toggle { height: 28px; }\n:is(.dsc-projects-toggle, .dsc-recent-toggle) svg { color: var(--cx-sidebar-muted); transform: rotate(-90deg); transition: transform 180ms ease; }\n:is(.dsc-projects-toggle, .dsc-recent-toggle)[aria-expanded=true] svg { transform: rotate(0); }\n.dsc-sidebar .dsc-tree-scroll { padding: 0; scrollbar-color: #ffffff26 transparent; scrollbar-width: thin; }\n.dsc-section-page-title { font-size: 17px; font-weight: 600; }\n.dsc-secondary-nav { display: flex; flex-direction: column; gap: 4px; min-height: 0; overflow: auto; padding-top: 6px; }\n.dsc-secondary-nav .dsc-secondary-item { display: flex; align-items: center; gap: 8px; min-height: 32px; width: 100%; padding: 0 8px; border-radius: var(--cx-radius-md); text-align: left; color: var(--cx-text-2); font-size: 13px; }\n.dsc-secondary-nav .dsc-secondary-item.is-active, .dsc-secondary-nav .dsc-secondary-item:hover { background: var(--cx-active); color: var(--cx-text); }\n.dsc-secondary-item .dsc-proto-icon svg { width: 16px; height: 16px; }\n.dsc-more-hint { margin: 0 8px 8px; color: var(--cx-text-3); font-size: 12px; line-height: 1.6; }\n.dsc-more-group { display: flex; flex-direction: column; gap: 4px; flex: none; }\n.dsc-more-group-title { margin: 4px 8px 0; color: var(--cx-text-3); font-size: 12px; font-weight: 500; }\n.dsc-more-empty { margin: 4px 8px 8px; color: var(--cx-text-3); font-size: 12px; }\n.dsc-more-entry { display: flex; align-items: center; gap: 2px; min-width: 0; min-height: 32px; }\n.dsc-secondary-nav .dsc-more-entry > .dsc-secondary-item { flex: 1; min-width: 0; width: auto; }\n.dsc-more-entry-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.dsc-more-separator { flex: none; height: 1px; margin: 4px 8px; background: var(--cx-border-l1); }\n.dsc-ui .dsc-more-pin-button { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; margin-right: 2px; padding: 0; border-radius: var(--cx-radius-sm); color: var(--cx-text-3); }\n.dsc-ui .dsc-more-pin-button[aria-pressed=true] { color: var(--cx-text-2); }\n.dsc-more-pin-button:hover, .dsc-more-pin-button:focus-visible { background: var(--cx-active); color: var(--cx-text); }\n.dsc-ui .dsc-more-pin-button:focus-visible { outline-offset: -2px; }\n.dsc-pin-context-menu { position: fixed; z-index: 10002; box-sizing: border-box; min-width: 184px; max-width: calc(100vw - 16px); max-height: calc(100vh - 16px); overflow: auto; padding: 4px 6px; border: 0; border-radius: var(--cx-radius-2xl); background: var(--cx-popover-fill); color: var(--cx-text); box-shadow: var(--cx-elevation-menu); -webkit-app-region: no-drag; }\n.dsc-pin-context-menu [role=menuitem] { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 28px; padding: 0 8px; border-radius: var(--cx-radius-md); text-align: left; white-space: nowrap; font-size: 13px; }\n.dsc-pin-context-menu [role=menuitem]:hover, .dsc-pin-context-menu [role=menuitem]:focus-visible { background: var(--cx-active); }\n.dsc-pin-context-menu [role=menuitem]:focus-visible { outline-offset: -2px; }\n/* 「更多」main 页面：与正文同色的空白页。 */\n.dsc-more-page { box-sizing: border-box; width: 100%; height: 100%; min-height: 100%; background: #181818; }\n.dsc-window-sidebar-toggle { visibility: visible; position: fixed; top: 6px; left: 12px; z-index: 35; -webkit-app-region: no-drag; }\n.dsc-collapsed-new-chat { display: none; align-items: center; margin-right: 8px; -webkit-app-region: no-drag; }\nbody[data-dsh-codex-chrome] [data-dsc-frame][data-sidebar-collapsed] .dsc-collapsed-new-chat { display: flex; }\n.dsc-collapsed-new-chat .dsc-icon-button { width: 28px; height: 28px; color: var(--cx-sidebar-muted); }\n.dsc-sidebar .dsc-new-chat .dsc-proto-icon svg { width: 16px; height: 16px; }\n.dsc-collapsed-new-chat .dsc-icon-button > svg { width: 16px; height: 16px; }\n.dsc-collapsed-new-chat .dsc-icon-button:hover, .dsc-collapsed-new-chat .dsc-icon-button:focus-visible { color: var(--cx-sidebar-text); }\n/* 会话标题左侧常驻 leading：工作区标识与“仅收起显示”的新建按钮分离；无工作区时不留空位。 */\n.dsc-header-leading { display: flex; align-items: center; gap: 4px; min-width: 0; -webkit-app-region: no-drag; }\n.dsc-header-leading > .dsc-collapsed-new-chat { order: -1; }\n.dsc-workspace-mark { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 28px; height: 28px; border-radius: 7px; color: #dfdfdf; cursor: default; -webkit-app-region: no-drag; }\n.dsc-workspace-mark:focus-visible { outline: 1px solid #ffffff40; outline-offset: -1px; }\n/* 深灰圆角提示 portal 到 body，避免 header 裁剪；同一元素不设原生 title。 */\n.dsc-ui.dsc-workspace-tooltip { position: fixed; z-index: 10002; transform: translate(-50%, -100%); max-width: calc(100vw - 16px); overflow: hidden; padding: 5px 11px; border: 1px solid #ffffff08; border-radius: 12px; background: #2d2d2d; color: #dfdfdf; font-size: 13px; line-height: 18px; text-overflow: ellipsis; white-space: nowrap; box-shadow: var(--cx-shadow-md); pointer-events: none; -webkit-app-region: no-drag; }\n.dsc-gear-launcher { visibility: visible; position: fixed; left: 8px; bottom: 12px; z-index: 35; }\n.dsc-gear-launcher .dsc-gear-button { display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; padding: 0; border-radius: var(--cx-radius-md); color: var(--cx-sidebar-muted); }\n.dsc-gear-launcher .dsc-gear-button:hover, .dsc-gear-launcher .dsc-gear-button[aria-expanded=true] { background: var(--cx-hover); color: var(--cx-sidebar-text); }\n/* 自绘悬停提示，避免系统 title 突然出现；菜单打开时不叠加提示。 */\n.dsc-gear-launcher .dsc-gear-button { position: relative; isolation: isolate; transition: color 150ms ease; }\n.dsc-gear-launcher .dsc-gear-button:hover, .dsc-gear-launcher .dsc-gear-button[aria-expanded=true] { background: none; }\n.dsc-gear-button svg { width: var(--cx-icon-lg, 20px); height: var(--cx-icon-lg, 20px); }\n.dsc-gear-button::before { content: ''; position: absolute; inset: 0; z-index: -1; border-radius: inherit; background: var(--cx-hover); opacity: 0; transition: opacity 150ms ease; pointer-events: none; }\n.dsc-gear-button:hover::before, .dsc-gear-button[aria-expanded=true]::before, .dsc-gear-button:focus-visible::before { opacity: 1; }\n.dsc-gear-button::after { content: attr(aria-label); position: absolute; left: calc(100% + 8px); top: 50%; padding: 5px 9px; border: 1px solid var(--cx-border-l1); border-radius: 7px; background: var(--cx-popover-fill); color: var(--cx-text); font-size: 12px; line-height: 18px; white-space: nowrap; box-shadow: var(--cx-shadow-md); pointer-events: none; opacity: 0; transform: translate(-3px, -50%); transition: opacity 150ms ease, transform 150ms ease; }\n.dsc-gear-button[aria-expanded=false]:hover::after, .dsc-gear-button[aria-expanded=false]:focus-visible::after { opacity: 1; transform: translate(0, -50%); }\n/* DSH 本体更新：齿轮正上方 36px 透明按钮内嵌 24px 蓝圆；仅在插件外壳生效时出现，原生侧栏指示器随宿主侧栏一同隐藏。 */\n.dsc-desktop-update-launcher { display: none; position: fixed; left: 8px; bottom: 52px; z-index: 35; -webkit-app-region: no-drag; }\nbody[data-dsh-codex-chrome] .dsc-desktop-update-launcher { display: block; }\nbody[data-dsh-codex-chrome]:has(.dsc-desktop-update) .dsc-independent-rail { padding-bottom: 96px; }\n.dsc-desktop-update { position: relative; }\n.dsc-ui .dsc-desktop-update-button { display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; padding: 0; border-radius: var(--cx-radius-md); transition: background-color 150ms ease; }\n.dsc-ui .dsc-desktop-update-button:hover, .dsc-ui .dsc-desktop-update-button:focus-visible { background: var(--cx-hover); }\n.dsc-ui .dsc-desktop-update-button[aria-disabled=true] { cursor: default; }\n.dsc-desktop-update-dot { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; border-radius: 50%; background: var(--cx-accent-soft); color: #fff; }\n.dsc-desktop-update-ring { transition: stroke-dasharray 240ms ease; }\n.dsc-desktop-update-tip { position: absolute; left: calc(100% + 8px); top: 50%; display: flex; flex-direction: column; gap: 2px; min-width: max-content; padding: 6px 10px; border: 1px solid var(--cx-border-l1); border-radius: 10px; background: var(--cx-popover-fill); color: var(--cx-text-2); font-size: 12px; line-height: 18px; white-space: nowrap; box-shadow: var(--cx-shadow-md); pointer-events: none; opacity: 0; transform: translate(-3px, -50%); transition: opacity 150ms ease, transform 150ms ease; }\n.dsc-desktop-update-tip strong { color: var(--cx-text); font-size: 13px; font-weight: 500; font-variant-numeric: tabular-nums; }\n.dsc-desktop-update-tip .dsc-update-progress { margin-top: 5px; }\n.dsc-desktop-update:hover .dsc-desktop-update-tip, .dsc-desktop-update:focus-within .dsc-desktop-update-tip { opacity: 1; transform: translate(0, -50%); }\n@media (prefers-reduced-motion: reduce) { .dsc-desktop-update-ring, .dsc-desktop-update-tip { transition: none; } }\n.dsc-menu-separator { height: 1px; margin: 4px 6px; background: var(--cx-border-l1); }\n/* 齿轮菜单上方的第三方入口分组：宿主 footer.action 原生节点原样呈现；关闭后标记/变量全部移除。 */\nbody[data-dsh-codex-chrome] [data-dsc-app-footer-base] { display: flex !important; flex-direction: column; }\nbody[data-dsh-codex-chrome] [data-dsc-app-footer-host] {\n  visibility: visible !important;\n  position: fixed !important;\n  left: var(--dsc-app-footer-left);\n  bottom: var(--dsc-app-footer-bottom);\n  width: var(--dsc-app-footer-width);\n  max-height: max(48px, var(--dsc-app-footer-max-height, calc(100vh - var(--dsc-app-footer-bottom) - 8px)));\n  box-sizing: border-box;\n  display: flex !important;\n  flex-direction: column;\n  gap: 2px;\n  margin: 0 !important;\n  padding: 5px !important;\n  overflow-x: hidden;\n  overflow-y: auto;\n  background: var(--cx-popover-fill);\n  border: 0;\n  border-radius: var(--cx-radius-2xl);\n  box-shadow: var(--cx-elevation-menu);\n  z-index: 9999;\n  scrollbar-width: thin;\n  scrollbar-color: #ffffff26 transparent;\n  -webkit-app-region: no-drag;\n}\nbody[data-dsh-codex-chrome] [data-dsc-app-footer-host] [data-dsc-app-footer-entry] { flex: none; width: 100% !important; min-width: 0; }\nbody[data-dsh-codex-chrome] [data-dsc-app-footer-host] [data-dsc-app-footer-entry] button { width: 100% !important; min-width: 0; justify-content: flex-start !important; }\n/* 宿主收起态对 footer 入口只渲染图标（第三方按 wide=false 省略文字节点）；\n   分组里用按钮的无障碍名称补一个可见标签，展开态有原生文字时不会命中。 */\nbody[data-dsh-codex-chrome] [data-dsc-app-footer-host] [data-dsc-app-footer-entry] button[data-dsc-app-footer-label]::after {\n  content: attr(data-dsc-app-footer-label);\n  min-width: 0;\n  margin-left: 8px;\n  overflow: hidden;\n  color: inherit;\n  font-size: 14px;\n  line-height: 20px;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n/* 分组位于宿主侧栏列层叠上下文（z-index:21）内，低于自有 rail（25）。\n   菜单打开期间只让 rail 中与分组重叠的竖向区段放行，其余区域仍由透明命中层挡住，\n   避免点击穿透到下面的侧栏内容；按钮本身保持可点，重叠的图标临时隐藏。 */\n.dsc-rail-hitblock { display: none; position: absolute; inset: 0; z-index: 0; pointer-events: auto; }\nbody[data-dsh-codex-chrome] .dsc-independent-rail[data-dsc-app-footer-clear] { pointer-events: none; }\nbody[data-dsh-codex-chrome] .dsc-independent-rail[data-dsc-app-footer-clear] .dsc-rail-hitblock { display: block; clip-path: inset(0 0 calc(100% - var(--dsc-app-footer-clear-top, 100%)) 0); }\nbody[data-dsh-codex-chrome] .dsc-independent-rail[data-dsc-app-footer-clear] .dsc-rail__item { position: relative; z-index: 1; pointer-events: auto; }\nbody[data-dsh-codex-chrome] .dsc-independent-rail [data-dsc-app-footer-clear-item] { opacity: 0 !important; pointer-events: none !important; }\n/* hero 标题在宿主 headline 行内随 composer stack 正常排布，不再用固定坐标覆盖输入区。\n   brand.mark 的宿主标题兄弟由公开 data-slot 锚点定位并隐藏，避免两套文案同时出现。 */\nbody[data-dsh-codex-chrome] [data-conversation-content][data-content-phase=\"hero\"] span:has(> [data-slot=\"conversation.hero.brand.mark\"]) + span { display: none; }\n.dsc-empty-hero-copy { display: inline-flex; align-items: center; color: var(--cx-text-2); font-size: 26px; line-height: 34px; font-weight: 400; white-space: nowrap; }\n.dsc-empty-hero-copy h1 { margin: 0; font: inherit; color: inherit; }\n.dsc-brand-mark { width: 25px; height: 20px; object-fit: contain; }\n.dsc-brand { display: inline-flex; align-items: center; gap: 7px; }\n.dsc-brand strong { font-size: 17px; letter-spacing: -.02em; }\n.dsc-brand small { font: 700 8px/16px var(--cx-font-sans); letter-spacing: .12em; padding: 0 4px; color: #131313; background: #eee; border-radius: 3px; }\n.dsc-settings-trigger { display: inline-flex; gap: 8px; align-items: center; }\n.dsc-workspaces { height: 100%; min-height: 0; width: 100%; display: flex; flex-direction: column; background: var(--cx-sidebar); }\n.dsc-tree-tools { display: flex; gap: 4px; align-items: center; padding: 6px 8px 12px; }\n.dsc-tree-actions { display: flex; align-items: center; gap: 4px; margin-left: auto; }\n.dsc-search { flex: 1; display: flex; align-items: center; gap: 6px; min-width: 0; border-radius: 8px; background: #ffffff08; padding: 3px 8px; color: var(--cx-sidebar-muted); }\n.dsc-search input { min-width: 0; width: 100%; border: 0; outline: none; background: none; font-size: 12px; }\n.dsc-search:focus-within { box-shadow: 0 0 0 1px var(--cx-border-l3); }\n.dsc-search input::placeholder { color: var(--cx-sidebar-muted); }\n.dsc-icon-button { width: 28px; height: 28px; display: grid; place-items: center; border-radius: 7px; color: var(--cx-text-2); }\n.dsc-icon-button > svg { width: 16px; height: 16px; }\n.dsc-sidebar__header-actions .dsc-search-trigger > svg {\n  width: var(--cx-icon-lg, 20px);\n  height: var(--cx-icon-lg, 20px);\n}\n.dsc-icon-button:hover { background: var(--cx-active); }\n/* 用户截图灰度：自有侧栏图标常态 #8f8f8f、悬停/键盘聚焦 #b4b4b4；禁用沿用父级透明度。 */\n.dsc-sidebar .dsc-icon-button { color: var(--cx-sidebar-muted); }\n.dsc-sidebar .dsc-icon-button:hover, .dsc-sidebar .dsc-icon-button:focus-visible { color: var(--cx-sidebar-text); }\n.dsc-ui.dsc-window-sidebar-toggle .dsc-icon-button { color: var(--cx-sidebar-muted); }\n.dsc-ui.dsc-window-sidebar-toggle .dsc-icon-button:hover, .dsc-ui.dsc-window-sidebar-toggle .dsc-icon-button:focus-visible { color: var(--cx-sidebar-text); }\n.dsc-tree-scroll { flex: 1; min-height: 0; overflow: auto; scrollbar-width: thin; padding: 0 8px; }\n.dsc-section-title { padding: 12px 8px 6px; font-size: 12px; font-weight: 500; color: var(--cx-sidebar-muted); }\n/* Windows Codex 的三组标题共用 text-base / font-medium；搜索和平铺保留原样。 */\n.dsc-tree-scroll > [data-dsc-sidebar-section=\"pinned\"] > .dsc-section-title,\n.dsc-tree-scroll > [data-dsc-sidebar-section=\"projects\"] .dsc-projects-toggle > .dsc-tree-tools-label,\n.dsc-tree-scroll > [data-dsc-sidebar-section=\"recent\"] > .dsc-section-title {\n  font-size: var(--cx-text-sm, 14px);\n  line-height: 1.5;\n  font-weight: var(--cx-weight-medium, 500);\n}\n.dsc-tree-scroll > [data-dsc-sidebar-section] { display: block; min-width: 0; }\n.dsc-tree-scroll > [data-dsc-sidebar-section] + [data-dsc-sidebar-section] { margin-top: 4px; }\n.dsc-tree-scroll > [data-dsc-sidebar-section=\"projects\"] > #dsc-sidebar-projects-title { position: relative; }\n.dsc-thread, .dsc-project { display: flex; align-items: center; height: 30px; border-radius: var(--cx-radius-full); position: relative; }\n.dsc-project:hover { background: #ffffff0d; }\n.dsc-thread.is-active { background: var(--cx-sidebar-selected); border-radius: var(--cx-radius-full); box-shadow: 0 1px 2px rgb(0 0 0 / 0.08); }\n/* 激活会话只加重标题字重；字号继续继承 .dsc-ui，避免行高和布局跳动。 */\n.dsc-thread.is-active .dsc-thread-title,\n.dsc-thread.is-active .dsc-thread-title-text { font-weight: 550; }\n.dsc-project[data-contains-current] .dsc-project-main { color: var(--cx-text); }\n.dsc-ui .dsc-thread-main, .dsc-ui .dsc-project-main { display: flex; flex: 1; align-items: center; gap: 7px; min-width: 0; height: 100%; padding: 0 8px; text-align: left; color: var(--cx-sidebar-text); }\n.dsc-thread-title, .dsc-project-main > .dsc-project-main__title { min-width: 0; flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n.dsc-ui .dsc-thread-main { padding-right: 68px; }\n.dsc-thread-title-text { display: inline-block; width: max-content; max-width: none; vertical-align: top; }\n.dsc-thread-title[data-overflow=true] { text-overflow: clip; mask-image: linear-gradient(to right, #000 calc(100% - 16px), transparent); }\n.dsc-thread:hover .dsc-thread-title[data-overflow=true] .dsc-thread-title-text,\n.dsc-thread-main:focus-visible .dsc-thread-title[data-overflow=true] .dsc-thread-title-text { animation: dsc-title-scroll var(--dsc-title-duration) linear 250ms infinite alternate; }\n@keyframes dsc-title-scroll { from { transform: translateX(0); } to { transform: translateX(var(--dsc-title-shift)); } }\n.dsc-thread-time { position: absolute; right: 9px; font-size: 10px; color: var(--cx-sidebar-muted); transition: opacity 120ms ease; }\n.dsc-thread-completion { position: absolute; right: 9px; top: 50%; width: 8px; height: 8px; border-radius: 50%; corner-shape: round; background: #4c9bfe; transform: translateY(-50%); pointer-events: none; }\n.dsc-thread-running { position: absolute; right: 9px; top: 50%; display: grid; place-items: center; width: 12px; height: 12px; color: var(--cx-sidebar-muted); transform: translateY(-50%); pointer-events: none; }\n.dsc-running-spinner { animation: dsc-session-spin 1.9s linear infinite; }\n.dsc-thread:hover .dsc-thread-time, .dsc-thread:has(:focus-visible) .dsc-thread-time { display: none; }\n.dsc-thread:hover .dsc-thread-completion, .dsc-thread:has(:focus-visible) .dsc-thread-completion { opacity: 0; }\n.dsc-thread:hover .dsc-thread-running, .dsc-thread:has(:focus-visible) .dsc-thread-running { opacity: 0; }\n.dsc-thread .dsc-state[data-state=idle] { display: none; }\n.dsc-thread-actions { position: absolute; top: 0; right: 16px; height: 100%; display: flex; align-items: center; gap: 4px; opacity: 0; visibility: hidden; pointer-events: none; transition: opacity 150ms ease, visibility 0s 150ms; }\n.dsc-thread:hover .dsc-thread-actions, .dsc-thread:has(:focus-visible) .dsc-thread-actions { opacity: 1; visibility: visible; pointer-events: auto; transition: opacity 150ms ease, visibility 0s; }\n.dsc-ui .dsc-thread-action { display: grid; place-items: center; flex: none; width: 24px; height: 24px; padding: 0; border-radius: var(--cx-radius-md); color: var(--cx-sidebar-muted); line-height: 1; transition: color 120ms ease, background-color 120ms ease; }\n.dsc-ui .dsc-thread-action:hover, .dsc-ui .dsc-thread-action:focus-visible { color: var(--cx-sidebar-text); background: var(--cx-hover); }\n.dsc-thread-action:focus-visible { outline: 2px solid var(--cx-focus); outline-offset: -2px; }\n.dsc-thread-action svg { width: 16px; height: 16px; }\n.dsc-row-tooltip { position: fixed; z-index: 10001; pointer-events: none; padding: 6px 10px; border: 1px solid #ffffff0a; border-radius: 12.5px; color: #f2f2f2; background: #343434; font-size: 13px; font-weight: 500; line-height: 18px; white-space: nowrap; box-shadow: var(--cx-shadow-md); opacity: 0; visibility: hidden; transform: translateY(4px); transition: opacity 80ms ease, transform 80ms ease, visibility 0s 80ms; }\n.dsc-row-tooltip[data-open=true] { opacity: 1; visibility: visible; transform: translateY(0); transition: opacity 120ms ease 500ms, transform 120ms ease 500ms, visibility 0s 500ms; }\n.dsc-state { color: var(--cx-sidebar-muted); flex: none; display: flex; align-items: center; }\n.dsc-state[data-state=pending] { color: var(--cx-warning); }\n.dsc-row-action { display: flex; opacity: 0; pointer-events: none; transition: opacity 150ms ease; width: 25px; height: 25px; align-items: center; justify-content: center; border-radius: 5px; padding: 0; margin-right: 3px; color: var(--cx-sidebar-muted); }\n.dsc-ui .dsc-row-action { color: var(--cx-sidebar-muted); }\n.dsc-thread:hover .dsc-row-action, .dsc-project:hover .dsc-row-action, .dsc-thread:has(:focus-visible) .dsc-row-action, .dsc-project:has(:focus-visible) .dsc-row-action { opacity: 1; pointer-events: auto; }\n.dsc-row-action:hover { color: var(--cx-sidebar-text); background: var(--cx-active); }\n/* 侧栏项目与最近分组共用局部布局过渡。 */\n.dsc-project-fold { display: grid; grid-template-rows: 0fr; opacity: 0; transition: grid-template-rows 180ms cubic-bezier(.2,.8,.2,1), opacity 150ms ease; }\n.dsc-project-fold[data-open=true] { grid-template-rows: 1fr; opacity: 1; }\n.dsc-project-clip { min-height: 0; overflow: hidden; }\n.dsc-project-children { padding-left: 14px; }\n.dsc-project-list > section { position: relative; }\n.dsc-project-list > section[data-drop-before]::before,\n.dsc-project-list > section[data-drop-after]::after { content: ''; position: absolute; z-index: 1; left: 4px; right: 4px; height: 2px; border-radius: 1px; background: var(--cx-accent); pointer-events: none; }\n.dsc-project-list > section[data-drop-before]::before { top: -1px; }\n.dsc-project-list > section[data-drop-after]::after { bottom: -1px; }\n:is(.dsc-project-children, .dsc-project-list, .dsc-recent-list) { transform: translateY(-4px); transition: transform 180ms cubic-bezier(.2,.8,.2,1); }\n.dsc-project-fold[data-open=true] > .dsc-project-clip > :is(.dsc-project-children, .dsc-project-list, .dsc-recent-list) { transform: translateY(0); }\n.dsc-project-children .dsc-state { display: none; }\n/* 项目和最近的“展开显示/收起”按钮，共用行高和悬停样式。 */\n.dsc-ui .dsc-project-more { display: flex; align-items: center; width: 100%; height: 26px; padding: 0 8px; border-radius: 7px; text-align: left; font-size: 12px; color: var(--cx-sidebar-muted); }\n.dsc-ui .dsc-project-more:hover, .dsc-ui .dsc-project-more:focus-visible { color: var(--cx-sidebar-text); background: #ffffff0d; }\n.dsc-ui .dsc-project-more:focus-visible { outline: 2px solid var(--cx-focus); outline-offset: -2px; }\n.dsc-empty { display: block; color: var(--cx-sidebar-muted); padding: 10px 12px; font-size: 12px; }\n.dsc-thread.is-archived .dsc-thread-main { opacity: .55; }\n.dsc-error { padding: 4px 8px; color: var(--cx-danger); font: 12px/17px var(--cx-font-sans); white-space: normal; max-width: 310px; }\n.dsc-menu { z-index: 10000; padding: 6px; background: var(--cx-popover-fill); border: 0; border-radius: var(--cx-radius-2xl); box-shadow: var(--cx-elevation-menu); overflow: auto; animation: dsc-pop-in 130ms ease both; }\n@supports (corner-shape: superellipse(1.5)) {\n  .dsc-menu { border-radius: calc(var(--cx-radius-2xl) * 1.25); corner-shape: superellipse(1.5); }\n  .dsc-pin-context-menu,\n  body[data-dsh-codex-chrome] [data-dsc-app-footer-host] { border-radius: calc(var(--cx-radius-2xl) * 1.25); corner-shape: superellipse(1.5); }\n}\n/* 圆环预览独立于摘要；摘要和详情共用同一浮层表面。 */\n/* 仅呈现 hero 所属的 rc.5 原生项目菜单；列表滚动与 footer 仍由宿主管理。 */\nbody[data-dsh-codex-style] [data-dsc-hero-workspace-menu] {\n  box-sizing: border-box;\n  width: 280px;\n  min-width: 0;\n  max-width: calc(100vw - 24px);\n  padding: 6px;\n  border: 0;\n  border-radius: var(--cx-radius-2xl);\n  color: var(--cx-text);\n  box-shadow: var(--cx-elevation-menu);\n  --dsw-menu-surface-fill: var(--cx-popover-fill);\n  --dsw-menu-backdrop-filter: none;\n}\n@supports (corner-shape: superellipse(1.5)) {\n  body[data-dsh-codex-style] [data-dsc-hero-workspace-menu] {\n    border-radius: calc(var(--cx-radius-2xl) * 1.25);\n    corner-shape: superellipse(1.5);\n  }\n}\nbody[data-dsh-codex-style] [data-dsc-hero-workspace-menu] button[role=\"menuitem\"] {\n  min-height: 28px;\n  padding: 4px 8px;\n  gap: 8px;\n  border-radius: var(--cx-radius-md);\n  font: 13px/20px var(--cx-font-sans);\n}\nbody[data-dsh-codex-style] [data-dsc-hero-workspace-menu] svg {\n  flex: none;\n  width: 16px;\n  height: 16px;\n}\nbody[data-dsh-codex-style] [data-dsc-hero-workspace-menu] .dsc-project-picker-icon svg {\n  stroke-width: 1;\n}\nbody[data-dsh-codex-style] [data-dsc-hero-workspace-menu] [data-dsc-hero-project-native-glyph] {\n  display: none;\n}\nbody[data-dsh-codex-style] [data-dsc-hero-workspace-footer] {\n  flex: none;\n}\n\n.dsc-menu.dsc-composer-context-preview {\n  box-sizing: border-box; padding: 7px 10px; border-radius: 13px; corner-shape: round;\n  color: #a6a6a6; background: #050505; text-align: center; font-size: 12px; line-height: 16px;\n  box-shadow: 0 0 0 .5px #ffffff14, var(--cx-shadow-lg);\n  overflow-wrap: anywhere; -webkit-app-region: no-drag;\n}\n.dsc-composer-context-summary { display: flex; flex-direction: column; gap: 2px; }\n.dsc-composer-context-summary [data-dsc-context-line=\"tokens\"] { color: #f2f2f2; }\n.dsc-menu.dsc-composer-context-details {\n  box-sizing: border-box; padding: 6px;\n  border-radius: 12px; font-size: 12px; line-height: 17px;\n  scrollbar-width: thin; overscroll-behavior: contain; -webkit-app-region: no-drag;\n}\n.dsc-composer-context-details [data-dsc-context-panel] { animation: dsc-context-layer-in 100ms var(--cx-ease-out) both; }\n@keyframes dsc-context-layer-in { from { opacity: 0; } to { opacity: 1; } }\n@media (prefers-reduced-motion: reduce) {\n  .dsc-menu:is(.dsc-composer-context-preview, .dsc-composer-context-details),\n  .dsc-menu.dsc-composer-context-details.dsc-menu-closing,\n  .dsc-composer-context-details [data-dsc-context-panel] { animation: none; }\n}\n.dsc-context-heading { margin: 0; padding: 5px 8px; font-size: 12px; font-weight: 600; }\n.dsc-composer-context-details [data-dsc-context-row] {\n  display: grid; grid-template-columns: minmax(0, 1fr) fit-content(68%) 11px; gap: 6px; align-items: center;\n  width: 100%; min-height: 28px; padding: 5px 8px; text-align: start; border-radius: 6px;\n}\n.dsc-composer-context-details button[data-dsc-context-row]:hover,\n.dsc-composer-context-details button[data-dsc-context-back]:hover { background: var(--cx-hover); }\n.dsc-composer-context-details button:focus-visible { outline-offset: -2px; }\n.dsc-context-label, .dsc-composer-context-breakdown dt { color: var(--cx-text-2); overflow-wrap: anywhere; }\n.dsc-context-value, .dsc-composer-context-breakdown dd { text-align: end; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }\n.dsc-context-chevron { color: var(--cx-text-3); transform: rotate(180deg); }\n.dsc-context-detail-header { display: flex; align-items: center; min-height: 27px; gap: 3px; }\n.dsc-context-detail-header .dsc-context-heading { flex: 1; padding-inline-start: 2px; }\n.dsc-context-detail-header .dsc-context-value { padding-inline-end: 8px; }\n.dsc-composer-context-details [data-dsc-context-back] {\n  display: grid; place-items: center; flex: none; width: 24px; height: 24px; padding: 0; border-radius: 6px;\n}\n.dsc-composer-context-breakdown {\n  display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, auto); gap: 6px 10px;\n  margin: 4px 0 0; padding: 7px 8px 5px; border-top: 1px solid var(--cx-border-l2);\n}\n.dsc-composer-context-breakdown dd { margin: 0; }\n/* 只收紧视图选项的两个层级；淡入不位移，避免影响子面板对齐。 */\n.dsc-menu.dsc-view-menu {\n  box-sizing: border-box; min-width: 0; padding: 4px 6px;\n  animation-name: dsc-view-menu-fade-in;\n}\n@keyframes dsc-view-menu-fade-in { from { opacity: 0; } to { opacity: 1; } }\n/* 收件箱复用 Popover 表面；只让消息列表滚动。 */\n.dsc-menu.dsc-notification-panel {\n  display: flex; flex-direction: column; box-sizing: border-box;\n  padding: 6px; overflow: hidden; border-radius: 12px; corner-shape: round;\n  color: var(--cx-text); font: 14px/20px var(--cx-font-sans);\n  animation-name: dsc-view-menu-fade-in; -webkit-app-region: no-drag;\n}\n.dsc-notification-panel__header {\n  display: flex; flex: none; align-items: center; justify-content: space-between; gap: 8px;\n  padding: 7px 8px 8px;\n}\n.dsc-notification-panel h2 { margin: 0; font: inherit; font-weight: 600; }\n.dsc-notification-panel button.dsc-notification-read-all {\n  flex: none; min-height: 24px; padding: 2px 6px;\n  border-radius: var(--cx-radius-sm); color: var(--cx-text-2); font-size: 12px; line-height: 16px;\n}\n.dsc-notification-panel button.dsc-notification-read-all:disabled {\n  color: var(--cx-text-4); cursor: default; background: transparent;\n}\n.dsc-notification-state { margin: 0; padding: 8px; color: var(--cx-text-2); font-size: 12px; }\n.dsc-notification-list {\n  display: flex; flex-direction: column; gap: 2px; min-height: 0;\n  margin: 0; padding: 0; list-style: none; overflow: auto;\n  overscroll-behavior: contain; scrollbar-width: thin;\n}\n.dsc-notification-row { min-width: 0; flex: none; }\n.dsc-notification-panel :is(.dsc-notification-open, .dsc-notification-stale) {\n  display: grid; gap: 2px; box-sizing: border-box; min-width: 0; width: 100%;\n  padding: 7px 8px; text-align: left; border-radius: var(--cx-radius-md);\n}\n.dsc-notification-line { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; min-width: 0; }\n.dsc-notification-row[data-unread=\"true\"] .dsc-notification-line:first-child > span:first-child { font-weight: 600; }\n.dsc-notification-time { flex: none; color: var(--cx-text-2); font-size: 12px; }\n.dsc-notification-title { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--cx-text-2); font-size: 12px; }\n.dsc-notification-panel .dsc-notification-open { grid-template-columns: minmax(0, 1fr); gap: 0; padding-block: 6px 8px; }\n.dsc-notification-open .dsc-notification-title { color: inherit; font-size: 14px; line-height: 20px; }\n.dsc-notification-row[data-unread=\"true\"] .dsc-notification-open .dsc-notification-title { font-weight: 600; }\n.dsc-notification-preview {\n  display: -webkit-box; overflow: hidden; overflow-wrap: anywhere; white-space: normal;\n  -webkit-box-orient: vertical; -webkit-line-clamp: 2; min-block-size: 32px; max-block-size: 32px;\n  color: var(--cx-text-3); font-size: 12px; line-height: 16px;\n}\n.dsc-notification-entry { position: relative; }\n.dsc-notification-entry:has(.dsc-notification-row-actions) .dsc-notification-open .dsc-notification-title { padding-inline-end: 56px; }\n.dsc-notification-entry:has(.dsc-notification-row-actions > button:only-child) .dsc-notification-open .dsc-notification-title { padding-inline-end: 28px; }\n.dsc-notification-row-actions {\n  position: absolute; inset-block-start: 4px; inset-inline-end: 6px;\n  display: flex; align-items: center; gap: 4px; opacity: 0; pointer-events: none;\n}\n.dsc-notification-entry:is(:hover, :has(:focus-visible)) > .dsc-notification-open:not([aria-disabled=\"true\"]) { background: var(--cx-hover); }\n.dsc-notification-entry:is(:hover, :has(:focus-visible)) > .dsc-notification-row-actions { opacity: 1; }\n.dsc-notification-entry:is(:hover, :has(:focus-visible)) > .dsc-notification-row-actions > button { pointer-events: auto; }\n@media (hover: none) {\n  .dsc-notification-row-actions { opacity: 1; }\n  .dsc-notification-row-actions > button { pointer-events: auto; }\n}\n.dsc-notification-panel button.dsc-notification-read {\n  flex: none; padding: 2px 5px; border-radius: var(--cx-radius-sm); color: var(--cx-accent-soft); font-size: 12px;\n}\n.dsc-notification-panel button:is(:hover, :focus-visible):not([aria-disabled=\"true\"]):not(:disabled) { background: var(--cx-hover); }\n.dsc-notification-panel button:focus-visible { outline-offset: -2px; }\n.dsc-notification-panel .dsc-error { overflow-wrap: anywhere; }\n@media (prefers-reduced-motion: reduce) { .dsc-menu.dsc-notification-panel { animation: none; } }\n/* 齿轮菜单独用半透明表面，保留共享边缘、阴影及其它菜单的样式。 */\n.dsc-gear-launcher .dsc-gear-button,\n.dsc-menu.dsc-app-menu { -webkit-app-region: no-drag; }\n.dsc-gear-launcher .dsc-gear-button:focus-visible { outline-offset: -2px; }\n.dsc-menu.dsc-app-menu {\n  box-sizing: border-box; padding: 6px; overflow-x: hidden;\n  background: var(--cx-popover-fill);\n  animation: dsc-view-menu-fade-in 150ms cubic-bezier(0.19, 1, 0.22, 1) both;\n}\n@supports ((backdrop-filter: blur(8px)) or (-webkit-backdrop-filter: blur(8px))) and (background: color-mix(in srgb, white 90%, transparent)) {\n  .dsc-menu.dsc-app-menu {\n    background: color-mix(in srgb, var(--cx-popover-fill) 90%, transparent);\n    -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px);\n  }\n}\n.dsc-app-menu__identity {\n  height: 28px; padding: 0 8px; overflow: hidden;\n  color: var(--cx-text-3); font-size: 13px; line-height: 28px;\n  text-overflow: ellipsis; white-space: nowrap;\n}\n.dsc-menu.dsc-app-menu > .dsc-menu-separator {\n  height: 1px; margin: 4px 0; background: var(--cx-overlay-edge);\n}\n.dsc-menu.dsc-app-menu .dsc-app-menu__row {\n  display: grid; grid-template-columns: 16px minmax(0, 1fr) auto; align-items: center;\n  text-align: left; gap: 8px; width: 100%; height: 28px; padding: 0 8px;\n  font-size: 13px; line-height: 20px; border-radius: 8px;\n}\n.dsc-menu.dsc-app-menu .dsc-app-menu__row--link { grid-template-columns: minmax(0, 1fr) 12px; }\n.dsc-menu.dsc-app-menu .dsc-app-menu__row:is(:hover, :focus-visible, [aria-expanded=true]) {\n  background: var(--cx-hover);\n}\n.dsc-menu.dsc-app-menu .dsc-app-menu__row:focus-visible { outline-offset: -2px; }\n.dsc-app-menu__label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.dsc-app-menu__keys { display: flex; gap: 2px; color: var(--cx-text-3); font: 11px/1 var(--cx-font-sans); white-space: nowrap; }\n.dsc-app-menu__glyph, .dsc-app-menu__glyph svg { display: block; width: 16px; height: 16px; }\n.dsc-app-menu__chevron, .dsc-app-menu__chevron svg { display: block; width: 12px; height: 12px; }\n@media (prefers-reduced-motion: reduce) {\n  .dsc-menu.dsc-app-menu { animation: none; }\n}\n.dsc-menu-heading { font-size: 12px; color: var(--cx-text-3); padding: 5px 8px 8px; }\n.dsc-option { width: 100%; display: flex; gap: 9px; align-items: center; text-align: left; padding: 7px 8px; border-radius: 7px; min-height: 32px; }\n.dsc-option:hover, .dsc-option:focus-visible { background: #ffffff12; }\n.dsc-option-copy { display: flex; flex: 1; min-width: 0; flex-direction: column; line-height: 20px; }\n.dsc-option-copy small { font-size: 12px; color: var(--cx-text-3); line-height: 17px; }\n/* 侧栏的三个命令面板共用光学列；避免入场位移扰动子层的锚点测量。 */\n.dsc-menu.dsc-sidebar-command-menu {\n  --dsc-command-highlight: var(--cx-active);\n  overflow-x: hidden;\n  animation: dsc-sidebar-menu-in 130ms ease both;\n}\n@keyframes dsc-sidebar-menu-in { from { opacity: 0; } to { opacity: 1; } }\n@media (prefers-reduced-motion: reduce) {\n  .dsc-menu.dsc-sidebar-command-menu { animation: none; }\n}\n.dsc-sidebar-command-menu .dsc-option {\n  display: grid; grid-template-columns: 16px minmax(0, 1fr); align-items: center;\n  gap: 8px; min-height: 24px; padding: 0 8px; font-size: 14px; line-height: 20px;\n}\n.dsc-sidebar-command-menu .dsc-option:has(> :is(.dsc-menu-key, .dsc-sidebar-copy-chevron)) {\n  grid-template-columns: 16px minmax(0, 1fr) auto;\n}\n.dsc-sidebar-command-menu .dsc-option-copy > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.dsc-sidebar-command-menu .dsc-option > .dsc-site-icon:not(.dsc-sidebar-copy-chevron) svg { width: 16px; height: 16px; }\n.dsc-ui.dsc-sidebar-command-menu .dsc-option:not([aria-disabled=true]):is(:hover, :focus-visible, [aria-expanded=true]) {\n  background: var(--dsc-command-highlight);\n}\n.dsc-ui.dsc-sidebar-command-menu .dsc-option[aria-disabled=true] { color: var(--cx-text-3); cursor: default; }\n.dsc-ui.dsc-sidebar-command-menu .dsc-option[aria-disabled=true]:is(:hover, :focus-visible) { background: transparent; }\n.dsc-sidebar-command-menu .dsc-option:focus-visible { outline-offset: -2px; }\n.dsc-sidebar-command-menu :is(.dsc-menu-key, .dsc-sidebar-copy-chevron) {\n  width: 12px; color: var(--cx-text-3);\n}\n.dsc-sidebar-command-menu .dsc-menu-key {\n  font: 12px/1 var(--cx-font-sans); text-align: end; white-space: nowrap;\n}\n.dsc-sidebar-copy-chevron, .dsc-sidebar-copy-chevron svg { display: block; height: 12px; width: 12px; }\n.dsc-sidebar-command-menu .dsc-menu-separator { margin: 3px 4px; background: var(--cx-border-l2); }\n.dsc-menu.dsc-thread-context-menu {\n  box-shadow: 0 0 0 .5px var(--cx-overlay-edge), var(--cx-shadow-lg);\n}\n.dsc-thread-context-menu .dsc-option { border-radius: var(--cx-radius-xl); }\n@supports (corner-shape: superellipse(1.5)) {\n  .dsc-thread-context-menu .dsc-option {\n    border-radius: calc(var(--cx-radius-xl) * 1.25);\n    corner-shape: superellipse(1.5);\n  }\n}\n@supports (backdrop-filter: blur(8px)) and (color: color-mix(in srgb, white 90%, transparent)) {\n  .dsc-menu.dsc-thread-context-menu {\n    background-color: color-mix(in srgb, var(--cx-popover-fill) 90%, transparent);\n    backdrop-filter: blur(8px);\n  }\n}\n.dsc-ui.dsc-view-menu .dsc-view-option,\n.dsc-ui.dsc-view-menu .dsc-option {\n  box-sizing: border-box; display: grid; width: 100%; align-items: center;\n  grid-template-columns: 16px minmax(0, 1fr) 16px; gap: 8px;\n  min-height: 28px; padding: 0 8px; border-radius: 8px;\n  text-align: left; font-size: 13px; line-height: 20px;\n}\n.dsc-view-menu :is(.dsc-view-option-label, .dsc-option-copy) {\n  grid-column: 2; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;\n}\n.dsc-view-menu .dsc-option-copy,\n.dsc-view-menu .dsc-option-copy > span { display: block; overflow: hidden; text-overflow: ellipsis; }\n.dsc-view-menu .dsc-site-icon svg { width: 16px; height: 16px; }\n.dsc-view-option > .dsc-site-icon:last-child { color: var(--cx-sidebar-muted); }\n.dsc-view-option > .dsc-site-icon:last-child svg { width: 12px; height: 12px; }\n.dsc-ui.dsc-view-menu button:is(:hover, :focus-visible, [aria-expanded=\"true\"]) { background: var(--cx-hover); }\n.dsc-ui.dsc-view-menu button:focus-visible { outline-offset: -2px; }\n/* 项目卡沿图四的 338px 卡体校准；会话卡保留独立宽度和行结构。 */\n.dsc-row-pop { position: fixed; z-index: 10000; max-width: calc(100vw - 32px); max-height: calc(100dvh - 16px); overflow: auto; padding: 6px; border-radius: var(--cx-radius-xl); border: 0; background: var(--cx-popover-fill); box-shadow: var(--cx-elevation-menu); animation: dsc-row-pop-in 120ms var(--cx-ease-out) both; }\n@supports (corner-shape: superellipse(1.5)) {\n  .dsc-row-pop { border-radius: calc(var(--cx-radius-xl) * 1.25); corner-shape: superellipse(1.5); }\n}\n.dsc-row-pop--project { --dsc-project-card-width: 338px; width: var(--dsc-project-card-width); padding: 7px 8px 3px; }\n.dsc-row-pop--thread { width: 470px; }\n.dsc-row-pop__head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 8px 8px 10px; border-bottom: 1px solid var(--cx-border-l2); }\n.dsc-row-pop--project .dsc-row-pop__head { align-items: center; height: 26px; padding: 0 2px 0 0; border-bottom: 0; }\n.dsc-row-pop__name { display: flex; align-items: center; gap: 6px; min-width: 0; font-size: 14px; font-weight: 500; color: var(--cx-text); }\n.dsc-row-pop--project .dsc-row-pop__name { line-height: 24px; }\n.dsc-row-pop__name > .dsc-row-pop__name-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.dsc-ui .dsc-row-pop__name-icon svg,\n.dsc-ui .dsc-row-pop__path-icon svg,\n.dsc-ui .dsc-project-picker-icon svg,\n.dsc-ui .dsc-project-main__icon svg { width: var(--cx-icon-sm, 16px); height: var(--cx-icon-sm, 16px); stroke-width: 1; }\n.dsc-row-pop__pin { display: inline-flex; align-items: center; flex: none; color: var(--cx-text-3); }\n.dsc-row-pop__excerpt { margin: 0; font-size: 13px; line-height: 20px; color: var(--cx-text); display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }\n.dsc-row-pop__meta { display: flex; align-items: center; gap: 6px; flex: none; font-size: 12px; color: var(--cx-text-3); white-space: nowrap; }\n.dsc-row-pop__line { display: flex; align-items: center; gap: 8px; width: 100%; height: 32px; padding: 0 8px; border-radius: var(--cx-radius-md); font-size: 13px; color: var(--cx-text-2); text-align: left; }\n.dsc-row-pop__line svg { flex: none; color: var(--cx-text-3); }\n.dsc-row-pop .dsc-row-pop__line > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.dsc-row-pop--project .dsc-row-pop__line { gap: 6px; padding: 0; font-size: 13px; line-height: 20px; color: var(--cx-text-2); }\n.dsc-row-pop--project .dsc-row-pop__line--count { height: 26px; margin-bottom: 4px; }\n.dsc-row-pop__line--path, .dsc-row-pop__line--action { cursor: pointer; }\n.dsc-row-pop__line--path:hover, .dsc-row-pop__line--action:hover { background: var(--cx-hover); color: var(--cx-text); }\n.dsc-row-pop__line--path:focus-visible, .dsc-row-pop__line--action:focus-visible { outline: 2px solid var(--cx-focus); outline-offset: -2px; }\n.dsc-row-pop__path { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.dsc-row-pop--thread .dsc-row-pop__path { font-family: var(--cx-font-mono); font-size: 12px; }\n.dsc-row-pop__arrow { margin-left: auto; opacity: 0; transition: opacity 120ms var(--cx-ease); }\n.dsc-row-pop__line--path:hover .dsc-row-pop__arrow, .dsc-row-pop__line--path:focus-visible .dsc-row-pop__arrow { opacity: 1; }\n.dsc-row-pop__sep { height: 1px; background: var(--cx-border-l2); }\n@keyframes dsc-row-pop-in { from { opacity: 0; } to { opacity: 1; } }\n/* Explicit window forms, not anchored overlays. */\n.dsc-modal { position: fixed; inset: 0; z-index: 11000; display: flex; align-items: center; justify-content: center; padding: 24px; }\n.dsc-modal__mask { position: absolute; inset: 0; background: rgba(0,0,0,.12); }\n.dsc-modal__panel { position: relative; display: flex; flex-direction: column; width: min(520px, 100%); padding: 24px; border-radius: 16px; background: var(--cx-popover-fill); box-shadow: 0 0 0 .5px var(--cx-overlay-edge), var(--cx-shadow-2xl); color: var(--cx-text); }\n.dsc-modal.dsc-search-overlay {\n  z-index: 10001;\n  box-sizing: border-box;\n  padding: 16px;\n  overscroll-behavior: contain;\n  -webkit-app-region: no-drag;\n}\n.dsc-modal__panel.dsc-search-dialog {\n  box-sizing: border-box;\n  min-width: 0;\n  width: min(768px, calc(100vw - 32px));\n  max-height: min(504px, calc(100dvh - 32px));\n  padding: 4px;\n  overflow: hidden;\n  border-radius: 20px;\n  background: #2d2d2d;\n  box-shadow: 0 16px 32px -8px rgb(0 0 0 / .19), 0 0 0 .5px var(--cx-overlay-edge);\n  backdrop-filter: none;\n  font: 14px/21px var(--cx-font-sans);\n}\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-modal__panel.dsc-search-dialog {\n  background: #f3f3f3;\n}\n@supports (corner-shape: superellipse(1.5)) {\n  .dsc-modal__panel.dsc-search-dialog {\n    border-radius: 20px;\n    corner-shape: superellipse(1.5);\n  }\n}\n.dsc-search-sr-only {\n  position: absolute;\n  width: 1px;\n  height: 1px;\n  padding: 0;\n  margin: -1px;\n  overflow: hidden;\n  clip-path: inset(50%);\n  white-space: nowrap;\n  border: 0;\n}\n.dsc-search-input-row {\n  display: flex;\n  align-items: center;\n  flex: none;\n  min-height: 50px;\n  padding: 0 14px;\n  border-bottom: 1px solid var(--cx-border-l2);\n}\n.dsc-search-input-row input {\n  flex: 1;\n  min-width: 0;\n  width: 100%;\n  height: 48px;\n  padding: 0;\n  border: 0;\n  outline: none;\n  background: none;\n  color: var(--cx-text);\n  font: inherit;\n}\n.dsc-search-input-row input::placeholder { color: var(--cx-text-3); }\n.dsc-search-dialog > .dsc-error {\n  flex: none;\n  margin: 8px 12px 0;\n}\n.dsc-search-list {\n  display: block;\n  flex: 1 1 auto;\n  min-height: 0;\n  padding: 4px 0 0;\n  overflow-x: hidden;\n  overflow-y: auto;\n  overscroll-behavior: contain;\n  scrollbar-width: none;\n  -ms-overflow-style: none;\n}\n.dsc-search-list::-webkit-scrollbar { display: none; }\n.dsc-search-group { display: block; min-width: 0; }\n.dsc-search-group + .dsc-search-group { margin-top: 4px; }\n.dsc-search-group-title {\n  padding: 10px 12px 4px;\n  color: var(--cx-text-3);\n  font-size: 12px;\n  line-height: 16px;\n}\n.dsc-search-row {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  width: 100%;\n  height: 35px;\n  padding: 0 10px;\n  border-radius: 10px;\n  color: var(--cx-text);\n  font-size: 14px;\n  line-height: 20px;\n  opacity: .78;\n  cursor: pointer;\n  content-visibility: auto;\n  contain-intrinsic-size: auto 35px;\n}\n.dsc-search-row:hover,\n.dsc-search-row[aria-selected=true] {\n  background: rgba(255, 255, 255, .08);\n  opacity: 1;\n}\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-search-row:hover,\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-search-row[aria-selected=true] {\n  background: #e6e6e6;\n}\n.dsc-search-row.is-disabled { cursor: default; opacity: .45; }\n.dsc-search-row-icon {\n  display: flex;\n  align-items: center;\n  flex: none;\n  justify-content: center;\n  width: 16px;\n  height: 16px;\n  color: var(--cx-text-3);\n}\n.dsc-search-row-icon > svg,\n.dsc-search-row-icon .dsc-site-icon svg { width: 16px; height: 16px; }\n.dsc-search-row-title {\n  flex: 1;\n  min-width: 0;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n.dsc-search-row-meta {\n  flex: 0 1 52%;\n  min-width: 0;\n  overflow: hidden;\n  color: var(--cx-text-3);\n  font-size: 12px;\n  line-height: 18px;\n  text-align: right;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n.dsc-search-row.is-archived { opacity: .58; }\n.dsc-search-row.is-archived:hover,\n.dsc-search-row.is-archived[aria-selected=true] { opacity: .78; }\n.dsc-search-shortcut {\n  flex: none;\n  margin-left: auto;\n  padding: 0 5px;\n  border-radius: 6px;\n  background: rgba(255, 255, 255, .06);\n  color: var(--cx-text-3);\n  font: 11px/18px var(--cx-font-sans);\n  letter-spacing: 0;\n  pointer-events: none;\n}\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-search-shortcut {\n  background: rgba(0, 0, 0, .055);\n}\n.dsc-search-empty {\n  padding: 24px 16px;\n  color: var(--cx-text-3);\n  font-size: 14px;\n  line-height: 20px;\n  text-align: center;\n}\n.dsc-search-categories {\n  display: flex;\n  align-items: center;\n  flex: none;\n  flex-wrap: wrap;\n  gap: 4px;\n  min-height: 41px;\n  padding: 4px 5px;\n  border-top: 1px solid var(--cx-border-l2);\n}\n.dsc-search-categories button {\n  height: 32px;\n  padding: 0 12px;\n  border-radius: 8px;\n  color: var(--cx-text-3);\n  font-size: 14px;\n  line-height: 20px;\n}\n.dsc-search-categories button:hover,\n.dsc-search-categories button[aria-pressed=true] {\n  background: rgba(255, 255, 255, .08);\n  color: var(--cx-text);\n}\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-search-categories button:hover,\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-search-categories button[aria-pressed=true] {\n  background: #e6e6e6;\n  color: var(--cx-text);\n}\n.dsc-search-dialog button:focus-visible {\n  outline: 2px solid var(--cx-focus);\n  outline-offset: -2px;\n}\n.dsc-modal__panel[data-dsc-window] {\n  min-inline-size: 0;\n  max-height: calc(100vh - 48px);\n  max-height: calc(100dvh - 48px);\n  overflow-y: auto;\n  overflow-wrap: anywhere;\n  overscroll-behavior: contain;\n}\n.dsc-modal__panel[data-dsc-window] > * { flex-shrink: 0; }\n.dsc-modal__panel--remove-workspace { padding: 20px; }\n.dsc-modal__panel--rename-thread {\n  width: min(420px, 100%);\n  padding: 20px;\n  border-radius: 20px;\n  corner-shape: round;\n  box-shadow: 0 0 0 .5px var(--cx-overlay-edge), var(--cx-shadow-lg);\n}\n@supports (backdrop-filter: blur(24px)) and (color: color-mix(in srgb, white 90%, transparent)) {\n  .dsc-modal__panel--rename-thread {\n    background-color: color-mix(in srgb, var(--cx-popover-fill) 90%, transparent);\n    backdrop-filter: blur(24px);\n  }\n}\n.dsc-modal__description { margin: 12px 0 0; color: var(--cx-text-2); }\n.dsc-modal__head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }\n.dsc-modal__head h2 { margin: 0; font-size: 20px; line-height: 28px; font-weight: 600; }\n.dsc-modal__close { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; padding: 0; border-radius: var(--cx-radius-sm); color: var(--cx-text-2); }\n.dsc-modal__close:hover { background: var(--cx-hover); color: var(--cx-text); }\n.dsc-modal__panel--rename-thread .dsc-modal__head h2 { line-height: 24px; }\n.dsc-modal__panel--rename-thread .dsc-modal__close { width: 24px; height: 24px; }\n.dsc-modal__subtitle { margin: 4px 0 0; color: var(--cx-text-2); font-size: 14px; line-height: 20px; }\n.dsc-modal__panel[data-dsc-window] [data-dsc-window-control=\"name\"],\n.dsc-modal__panel[data-dsc-window=\"edit-workspace\"] .dsc-modal__source { height: 36px; }\n.dsc-modal__panel[data-dsc-window] [data-dsc-window-control=\"name\"] {\n  display: flex; align-items: center; gap: 10px; margin-top: 20px; padding: 0 12px;\n  border: 1px solid var(--cx-border-strong); border-radius: 8px; corner-shape: round; color: var(--cx-text-2);\n}\n.dsc-modal__panel[data-dsc-window] [data-dsc-window-control=\"name\"]:focus-within { border-color: var(--cx-window-name-focus); }\n.dsc-modal__panel--rename-thread[data-dsc-window] [data-dsc-window-control=\"name\"] { margin-top: 16px; background: var(--cx-window-name-fill); }\n.dsc-modal__panel[data-dsc-window] .dsc-modal__input { flex: 1; min-width: 0; height: 100%; padding: 0; border: 0; outline: none; background: none; font: 14px/20px var(--cx-font-sans); color: var(--cx-text); }\n.dsc-modal__input::placeholder { color: var(--cx-text-3); }\n.dsc-modal__label { margin: 20px 0 8px; font-size: 13px; line-height: 18px; color: var(--cx-text-3); }\n.dsc-modal__source { display: flex; align-items: center; gap: 10px; padding: 0 12px; border: 1px solid var(--cx-border-strong); border-radius: var(--cx-radius-md); color: var(--cx-text-2); font-size: 14px; }\n.dsc-modal__path { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.dsc-modal .dsc-error { margin-top: 12px; }\n.dsc-modal__actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 24px; }\n.dsc-modal__spacer { flex: 1; }\n.dsc-modal__panel[data-dsc-window] .dsc-modal__actions > button {\n  min-height: 32px; max-width: 100%; padding: 5px 14px; border-radius: 10px; corner-shape: round; font-size: 14px; line-height: 20px;\n}\n.dsc-modal__panel[data-dsc-window] .dsc-modal__save { background: var(--cx-window-primary-fill); color: var(--cx-window-primary-ink); font-weight: 500; }\n.dsc-modal__panel[data-dsc-window] .dsc-modal__save:hover:not(:disabled) { background: var(--cx-window-primary-hover); }\n.dsc-modal__panel[data-dsc-window] .dsc-modal__remove { background: var(--cx-window-danger-fill); color: var(--cx-window-danger-ink); }\n.dsc-modal__panel[data-dsc-window] .dsc-modal__remove:hover:not(:disabled) { background: var(--cx-window-danger-hover); }\n.dsc-modal__panel[data-dsc-window] .dsc-modal__cancel { color: var(--cx-text-2); }\n.dsc-modal__panel:not(.dsc-modal__panel--rename-thread)[data-dsc-window] .dsc-modal__cancel:hover:not(:disabled) { background: var(--cx-hover); color: var(--cx-text); }\n.dsc-modal__panel--rename-thread .dsc-modal__actions { justify-content: flex-end; gap: 12px; margin-top: 12px; }\n.dsc-modal__panel--rename-thread .dsc-modal__spacer { display: none; }\n.dsc-modal__panel--rename-thread[data-dsc-window] .dsc-modal__actions > button { min-width: min(62px, 100%); border: 1px solid transparent; }\n.dsc-modal__panel--rename-thread[data-dsc-window] .dsc-modal__actions > .dsc-modal__cancel { border-color: var(--cx-window-secondary-edge); background: var(--cx-window-secondary-fill); color: var(--cx-text); }\n.dsc-modal__panel--rename-thread[data-dsc-window] .dsc-modal__cancel:hover:not(:disabled) { background: var(--cx-window-secondary-hover); }\n.dsc-modal__save:disabled, .dsc-modal__remove:disabled, .dsc-modal__cancel:disabled { opacity: .6; cursor: default; }\n.dsc-permission, .dsc-model { position: relative; display: inline-flex; align-items: center; min-width: 0; }\n.dsc-model { gap: 2px; }\n.dsc-control-status { display: inline-flex; align-items: center; gap: 5px; padding: 0 7px; color: var(--cx-text-3); font-size: 11px; }\n.dsc-control-status button { padding: 2px 4px; text-decoration: underline; }\n.dsc-control-status button:hover { color: var(--cx-text); }\n.dsc-pill { height: 28px; display: inline-flex; align-items: center; gap: 6px; padding: 0 10px; border-radius: 999px; corner-shape: round; white-space: nowrap; color: var(--cx-text-2); font-size: 14px !important; }\n.dsc-pill:hover, .dsc-pill[aria-expanded=true] { background: #ffffff12; color: white; }\n.dsc-pill[data-warning=true] { color: var(--cx-warning); }\n.dsc-model-trigger { max-width: 260px; gap: 5px; corner-shape: round; padding-inline-start: var(--dsc-context-model-inset, 10px); }\n/* 右下角触发器：模型名偏白、思维强度灰色（参考图 4）。 */\n.dsc-model-trigger .dsc-model-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; color: #dfdfdf; }\n.dsc-model-trigger .dsc-effort-name { flex: none; color: #989898; }\n.dsc-model-trigger svg { flex: none; color: #989898; }\n/* 推理档位和模型目录共享模型选择器表面，不影响其他 dsc-menu。 */\nbody[data-dsh-codex-style] .dsc-ui.dsc-menu.dsc-model-picker-popover {\n  --dsc-picker-edge: rgb(255 255 255 / 8%);\n  --dsc-picker-hover: rgb(255 255 255 / 8%);\n  --dsc-picker-effort-fill: #3a83f7;\n  background-color: var(--cx-popover-fill);\n  border: 0;\n  border-radius: var(--cx-radius-xl);\n  box-shadow: 0 0 0 .5px var(--dsc-picker-edge), var(--cx-shadow-xl);\n}\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ui.dsc-menu.dsc-model-picker-popover {\n  --dsc-picker-edge: rgb(0 0 0 / 8%);\n  --dsc-picker-hover: rgb(0 0 0 / 6%);\n  --dsc-picker-effort-fill: #007acc;\n}\n@supports (corner-shape: superellipse(1.5)) {\n  body[data-dsh-codex-style] .dsc-ui.dsc-menu.dsc-model-picker-popover {\n    border-radius: calc(var(--cx-radius-xl) * 1.25);\n    corner-shape: superellipse(1.5);\n  }\n}\n@supports (background-color: color-mix(in oklab, white 90%, transparent)) and (backdrop-filter: blur(8px)) {\n  body[data-dsh-codex-style] .dsc-ui.dsc-menu.dsc-model-picker-popover {\n    background-color: color-mix(in oklab, var(--cx-popover-fill) 90%, transparent);\n    backdrop-filter: blur(8px);\n  }\n}\n.dsc-menu.dsc-model-panel { display: flex; flex-direction: column; padding: 4px; }\n.dsc-model-panel > :not(.dsc-model-list) { flex: none; }\n.dsc-model-list { flex: 0 1 auto; min-height: 28px; max-height: 316px; overflow: auto; }\n.dsc-model-panel .dsc-option { min-height: 28px; padding: 4px 8px; gap: 6px; border-radius: 8px; font-size: 14px; line-height: 20px; }\n.dsc-model-panel .dsc-option-copy > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.dsc-model-panel .dsc-option > svg { flex: none; }\n.dsc-model-panel :is(.dsc-model-group, .dsc-error) { overflow-wrap: anywhere; }\nbody[data-dsh-codex-style] .dsc-ui.dsc-model-panel .dsc-option:is(:hover, :focus-visible) { background-color: var(--dsc-picker-hover); }\nbody[data-dsh-codex-style] .dsc-ui.dsc-model-panel .dsc-option[aria-disabled=\"true\"]:is(:hover, :focus-visible) { background-color: transparent; }\n.dsc-ui.dsc-model-panel .dsc-option:focus-visible { outline-offset: -2px; }\n.dsc-menu.dsc-model-panel .dsc-menu-heading { margin: 0; padding: 4px 8px; color: var(--cx-text-3); font-size: 12px; line-height: 16px; font-weight: 500; }\n.dsc-model-panel .dsc-model-group { color: var(--cx-text-3); font-size: 12px; line-height: 16px; padding: 4px 8px 2px; }\n.dsc-model-panel .dsc-model-search { border: 0; border-bottom: 1px solid var(--cx-border-l2); background: none; outline: none; padding: 4px 8px; width: 100%; margin-bottom: 3px; }\n.dsc-model-panel .dsc-model-search:focus-visible { outline: 2px solid var(--cx-focus); outline-offset: -2px; }\n.dsc-back { display: flex; align-items: center; gap: 4px; color: var(--cx-text-3); font-size: 12px !important; border-radius: 5px; }\n.dsc-back:hover { color: #fff; }\n/* 滑条弹层裁掉横向溢出：Max/Low/High 档的撒点动画会向右超出边界，触发多余的水平滚动条。 */\n.dsc-reasoning-pop { padding: 8px 11px; overflow: hidden; animation: dsc-reasoning-in 130ms var(--cx-ease) both; }\n.dsc-reasoning { position: relative; }\n.dsc-ui .dsc-reasoning-heading {\n  display: flex; align-items: center; justify-content: center;\n  width: 100%; min-height: 48px; padding: 4px 32px; margin: 0; text-align: center;\n}\n.dsc-reasoning-heading-content {\n  display: grid; align-items: center; min-width: 0; max-width: 100%;\n  grid-template-columns: 14px minmax(0, auto) 14px;\n  grid-template-rows: 20px 16px; padding: 2px 4px; border-radius: 6px;\n}\n.dsc-reasoning-heading strong {\n  grid-area: 1 / 2; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;\n  font-size: 14px; font-weight: var(--cx-weight-semibold); line-height: 20px;\n  color: var(--cx-reasoning-title); transition: color 150ms ease;\n}\n.dsc-reasoning-heading-content > svg { grid-area: 1 / 3; color: var(--cx-text-3); }\n.dsc-reasoning-model {\n  grid-area: 2 / 1 / 3 / -1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;\n  color: var(--cx-text-2); font-size: 12px; line-height: 16px;\n}\n.dsc-ui .dsc-reasoning-reset {\n  position: absolute; top: 0; right: 0; z-index: 1;\n  display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; padding: 0;\n  border-radius: var(--cx-radius-sm); color: var(--cx-text-3);\n}\n.dsc-reasoning-reset-face { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 7px; }\n.dsc-ui .dsc-reasoning-heading:focus-visible { outline: none; }\n.dsc-reasoning-heading:focus-visible .dsc-reasoning-heading-content { outline: 2px solid var(--cx-focus); outline-offset: 1px; }\n.dsc-reasoning-heading:not([aria-disabled=\"true\"]):is(:hover, :focus-visible) .dsc-reasoning-heading-content,\n.dsc-reasoning-reset:not([aria-disabled=\"true\"]):is(:hover, :focus-visible) .dsc-reasoning-reset-face {\n  background-color: var(--dsc-picker-hover);\n}\n.dsc-ui .dsc-reasoning-reset:not([aria-disabled=\"true\"]):is(:hover, :focus-visible) { color: var(--cx-text); }\n.dsc-reasoning[data-level=max] .dsc-reasoning-heading strong { color: var(--cx-reasoning-max-text); }\n.dsc-slider { height: 32px; position: relative; margin: 0 2px; border-radius: 999px; cursor: pointer; touch-action: none; outline: none; }\n/* rc.3 的全局 superellipse 会把 full/50% 圆角画成方圆形；仅恢复本控件的圆形轮廓。 */\n.dsc-slider, .dsc-slider-track, .dsc-slider-fill, .dsc-slider-max, .dsc-thumb, .dsc-tick::after, .dsc-stars i, .dsc-burst i { corner-shape: round; }\n/* 提交期间保持原有视觉：只禁用拖拽，不切换光标/透明度，避免切换档位时闪变。 */\n.dsc-slider[aria-disabled=true] { cursor: default; opacity: 1; }\n.dsc-slider-track { position: absolute; inset: 4px 0; height: 24px; border-radius: 999px; background: var(--cx-reasoning-track); overflow: hidden; }\n.dsc-slider-fill { position: absolute; inset: 0 auto 0 0; width: var(--dsc-effort-progress); border-radius: inherit; background: var(--dsc-picker-effort-fill); transition: width 140ms var(--cx-ease-scroll); }\n.dsc-slider-max { position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(90deg,var(--cx-reasoning-max-blue),var(--cx-reasoning-purple) 52%,var(--cx-reasoning-violet)); opacity: 0; transition: opacity 180ms ease; }\n.dsc-slider[data-level=max] .dsc-slider-max { opacity: 1; }\n.dsc-slider-max::before, .dsc-slider-max::after { content: ''; position: absolute; animation-play-state: paused; }\n.dsc-slider-max::before { inset: -50% -25%; background: radial-gradient(ellipse,var(--cx-reasoning-max-ice),#a095ffd9 22%,transparent 58%); animation: dsc-max-flow 2.8s linear -.45s infinite; animation-play-state: paused; }\n.dsc-slider-max::after { inset: -40% -30%; background: radial-gradient(ellipse,#d6a2ff,var(--cx-reasoning-max-glow) 20%,transparent 55%); animation: dsc-max-bloom 4.2s linear -1.65s infinite; animation-play-state: paused; }\n.dsc-slider[data-level=max] .dsc-slider-max::before, .dsc-slider[data-level=max] .dsc-slider-max::after { animation-play-state: running; }\n.dsc-stars { position: absolute; inset: 0; opacity: 0; pointer-events: none; transition: opacity 180ms ease; }\n.dsc-slider[data-level=max] .dsc-stars { opacity: 1; }\n.dsc-stars i { position: absolute; border-radius: 50%; background: #fff; box-shadow: 0 0 3px #e0d6ff8c; animation: dsc-star-drift var(--pdur) linear var(--pdelay) infinite; animation-play-state: paused; }\n.dsc-slider[data-level=max] .dsc-stars i { animation-play-state: running; }\n.dsc-tick { position: absolute; top: 50%; width: 24px; height: 24px; transform: translate(-50%,-50%); transition: opacity 150ms ease; }\n.dsc-tick::after { content: ''; position: absolute; top: 50%; left: 50%; width: 4px; height: 4px; border-radius: 50%; background: #ffffff38; transform: translate(-50%,-50%); transition: transform 120ms ease,background-color 120ms ease; pointer-events: none; }\n.dsc-tick.is-on::after { background: #ffffff4d; }\n.dsc-slider:not([aria-disabled=true]) .dsc-tick:hover::after { transform: translate(-50%,-50%) scale(1.6); background: #ffffff73; }\n.dsc-slider[data-level=max] .dsc-tick { opacity: 0; pointer-events: none; }\n.dsc-thumb-position { position: absolute; inset: 0; pointer-events: none; transform: translateX(calc(var(--dsc-effort-progress) - var(--dsc-effort-inset))); transition: transform 140ms var(--cx-ease-scroll); }\n.dsc-thumb { position: absolute; z-index: 1; top: 50%; left: var(--dsc-effort-inset); width: var(--dsc-effort-thumb-size); height: var(--dsc-effort-thumb-size); border-radius: 50%; background: #fff; box-shadow: 0 1px 4px #0007,0 0 0 1px #0000000f; transform: translate(-50%,-50%); pointer-events: auto; transition: transform 140ms var(--cx-ease-out),box-shadow 140ms var(--cx-ease); }\n/* 固定白色滑块为正圆，避免宿主全局圆角规则覆盖插件外形。 */\n.dsc-ui .dsc-slider .dsc-thumb { border-radius: 50% !important; }\n.dsc-thumb:hover { transform: translate(-50%,-50%) scale(1.1); box-shadow: 0 1px 6px #0008,0 0 0 1px #0000000f; }\n.dsc-sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }\n.dsc-menu.dsc-permission-menu { padding: 4px; border-radius: var(--cx-radius-xl); }\n@supports (corner-shape: superellipse(1.5)) {\n  .dsc-menu.dsc-permission-menu { border-radius: calc(var(--cx-radius-xl) * 1.25); }\n}\n.dsc-permission-heading { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 4px 8px; color: var(--cx-text-3); font-size: 13px; line-height: 18px; }\n.dsc-permission-heading button { padding: 0; white-space: nowrap; text-decoration: underline; text-underline-offset: 2px; }\n.dsc-permission-help { margin: 4px 8px 8px; color: var(--cx-text-2); font-size: 12px; line-height: 18px; }\n.dsc-permission-menu .dsc-option { align-items: flex-start; gap: 8px; padding: 6px 8px; border-radius: var(--cx-radius-xl); color: var(--cx-text-2); font-size: 14px; line-height: 19px; }\n.dsc-permission-menu .dsc-option > svg { margin-top: 3px; }\n.dsc-permission-menu .dsc-option-copy { line-height: 19px; }\n.dsc-permission-menu .dsc-option[data-warning=true], .dsc-permission-menu .dsc-option[data-warning=true] small { color: var(--cx-warning); }\n/* 权限风险弹窗：按用户 Codex 截图换算 1.5 倍显示缩放，约 520px 宽；不影响宿主其他确认框。 */\n.dsc-ui.dsc-permission-dialog { width: 520px; max-width: calc(100vw - 32px); max-height: calc(100vh - 32px); max-height: calc(100dvh - 32px); margin: auto; padding: 20px; border: 0; border-radius: 20px; corner-shape: round; overflow-wrap: anywhere; background: var(--cx-popover-fill); color: var(--cx-text); box-shadow: 0 0 0 .5px var(--cx-overlay-edge), var(--cx-shadow-2xl); overflow-y: auto; overscroll-behavior: contain; -webkit-app-region: no-drag; animation: dsc-pop-in 150ms ease both; }\n.dsc-permission-dialog::backdrop { background: #0006; }\n.dsc-permission-dialog__heading { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-height: 28px; }\n.dsc-permission-dialog__heading > svg { flex: none; }\n.dsc-permission-dialog__heading h2 { margin: 0; font-size: 20px; font-weight: 650; line-height: 28px; letter-spacing: -.3px; }\n.dsc-permission-dialog__badge { margin-left: auto; padding: 1px 7px; border: 1px solid #ffffff14; border-radius: 6px; color: #aaa; font-size: 11px; line-height: 18px; white-space: nowrap; }\n.dsc-permission-dialog__description { margin: 14px 0 12px; color: #999; font-size: 14px; line-height: 20px; }\n.dsc-permission-dialog__capabilities { margin: 0; padding: 4px 16px; border-radius: 16px; list-style: none; background: #333; }\n.dsc-permission-dialog__capabilities li { display: flex; align-items: center; gap: 12px; min-height: 51px; padding: 8px 0; }\n.dsc-permission-dialog__capabilities li + li { border-top: 1px solid #ffffff08; }\n.dsc-permission-dialog__capabilities li > div { min-width: 0; }\n.dsc-permission-dialog__capabilities strong { display: block; font-size: 14px; font-weight: 600; line-height: 18px; }\n.dsc-permission-dialog__capabilities span { display: block; color: #999; font-size: 12px; line-height: 17px; overflow-wrap: anywhere; }\n.dsc-permission-dialog__warning { margin: 12px 0 0; color: #999; font-size: 14px; line-height: 20px; }\n.dsc-ui .dsc-permission-dialog__more { margin-left: 3px; padding: 0; color: #8ac4ff; white-space: nowrap; font-size: inherit; }\n.dsc-permission-dialog__more:hover { text-decoration: underline; text-underline-offset: 3px; }\n.dsc-permission-dialog__help { margin: 10px 0 0; padding: 10px 12px; border-radius: 10px; background: #ffffff06; color: #aaa; font-size: 12px; line-height: 18px; }\n.dsc-permission-dialog__actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 12px; margin-top: 14px; }\n.dsc-ui .dsc-permission-dialog__actions > button { display: inline-flex; align-items: center; justify-content: center; gap: 5px; min-height: 36px; padding: 6px 20px; border: 1px solid transparent; border-radius: var(--cx-radius-lg); corner-shape: round; font-size: 14px; line-height: 20px; transition: background-color 120ms ease; }\n.dsc-ui .dsc-permission-dialog__actions > .dsc-permission-dialog__cancel { border-color: var(--cx-window-secondary-edge); background: var(--cx-window-secondary-fill); color: var(--cx-text); }\n.dsc-ui .dsc-permission-dialog__actions > .dsc-permission-dialog__cancel:hover:not(:disabled) { background: var(--cx-window-secondary-hover); }\n.dsc-ui .dsc-permission-dialog__confirm { background: var(--cx-window-danger-fill); color: var(--cx-window-danger-ink); }\n.dsc-ui .dsc-permission-dialog__confirm:hover:not(:disabled) { background: var(--cx-window-danger-hover); }\n@media (max-width: 480px) {\n  .dsc-ui.dsc-permission-dialog { padding: 18px; }\n  .dsc-permission-dialog__heading h2 { font-size: 18px; line-height: 26px; }\n  .dsc-permission-dialog__capabilities { padding-inline: 12px; }\n}\n.dsc-burst { position: absolute; left: var(--dsc-effort-inset); top: 50%; pointer-events: none; }\n/* 等 140ms 节点移动落定后，从白球边缘扩散；反复进入 Max 会由原有 key 重播。 */\n.dsc-burst i { position: absolute; width: 3px; height: 3px; border-radius: 50%; background: #b98cff; box-shadow: 0 0 3px #b98cff40; animation: dsc-burst 280ms ease-out 140ms both; }\n.dsc-slider-labels { display: flex; justify-content: space-between; padding-top: 3px; }\n.dsc-slider-labels button { padding: 0 3px; font-size: 10px; color: var(--cx-text-3); }\n.dsc-slider-labels button:hover { color: white; }\n.dsc-reasoning-description { display: block; text-align: center; color: var(--cx-text-3); font-size: 11px; line-height: 16px; margin-top: 7px; }\n@keyframes dsc-pop-in { from { opacity: 0; transform: translateY(3px); } to { opacity: 1; transform: none; } }\n/* 退场淡出：关闭弹层时先播放 160ms，再卸载 DOM。 */\n@keyframes dsc-pop-out { from { opacity: 1; transform: none; } to { opacity: 0; transform: translateY(3px); } }\n.dsc-menu.dsc-menu-closing { animation: dsc-pop-out 160ms ease both; pointer-events: none; }\n@keyframes dsc-reasoning-in { from { opacity: 0; } to { opacity: 1; } }\n@keyframes dsc-session-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }\n/* 两层亮带和星点均向左单程流动，出场淡去后从右侧开始下一轮。 */\n@keyframes dsc-max-flow { 0% { transform: translateX(65%) scale(.82,1); opacity: 0; } 12% { opacity: .95; } 88% { opacity: .8; } 100% { transform: translateX(-65%) scale(1.02,1); opacity: 0; } }\n@keyframes dsc-max-bloom { 0% { transform: translateX(65%) scale(.7,1); opacity: 0; } 12% { opacity: .9; } 88% { opacity: 1; } 100% { transform: translateX(-65%) scale(1,1); opacity: 0; } }\n@keyframes dsc-star-drift { 0% { transform: translate(-50%,-50%) translate(calc(var(--dx)*.5),calc(var(--dy)*-.5)); opacity: 0; } 20% { opacity: .7; } 80% { opacity: .8; } 100% { transform: translate(-50%,-50%) translate(calc(var(--dx)*-.5),calc(var(--dy)*.5)); opacity: 0; } }\n@keyframes dsc-burst { 0% { transform: translate(-50%,-50%) translate(calc(var(--bx)*.45),calc(var(--by)*.45)) scale(.5); opacity: 0; } 18% { transform: translate(-50%,-50%) translate(calc(var(--bx)*.72),calc(var(--by)*.72)) scale(1); opacity: .65; } 100% { transform: translate(-50%,-50%) translate(var(--bx),var(--by)) scale(.5); opacity: 0; } }\n@media (prefers-reduced-motion: reduce) {\n  .dsc-sidebar-shell, .dsc-row-tooltip, .dsc-row-pop, .dsc-ui *, .dsc-ui *::before, .dsc-ui *::after { animation: none !important; transition: none !important; }\n  .dsc-burst { display: none; }\n}\n\n/* Codex 几何（第 48 轮）：\n   1) 侧边栏列左上角圆角、对话列左上角直角（与 Codex 蓝框/红框一致）；\n   2) 对话正文列与输入框同宽：由插件测量输入框卡片的实际视觉宽度写入 --dsc-composer-visual-width，\n      正文列优先取该值，回退到宿主 --dsh-composer-card-max-width（正文 + 32px）。 */\nbody[data-dsh-codex-style] [data-conversation-scroll] [class*=\"_column\"] { max-width: var(--dsc-composer-visual-width, var(--dsh-composer-card-max-width)); }\n.dsc-archive-settings {\n  --dsc-archive-track-off: var(--cx-border-l3);\n  color: var(--cx-text);\n  font: 14px/20px var(--cx-font-sans);\n}\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-archive-settings {\n  --dsc-archive-track-off: var(--cx-border-l1);\n}\n.dsc-archive-settings > h4 { margin: 0 0 12px; font: inherit; font-weight: 500; }\n.dsc-archive-settings__card {\n  background: var(--cx-nested);\n  border-radius: var(--cx-radius-2xl);\n  box-shadow: inset 0 0 0 .5px var(--cx-border-l1);\n}\n.dsc-archive-settings__row {\n  box-sizing: border-box;\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  min-height: 60px;\n  padding: 12px 16px;\n  gap: 16px;\n}\n.dsc-archive-settings__row--divided { border-block-start: 1px solid var(--cx-border-l1); }\n.dsc-archive-settings__label { min-width: 0; overflow-wrap: anywhere; }\n.dsc-archive-settings__label small {\n  display: block;\n  margin-top: 2px;\n  color: var(--cx-text-2);\n  font-size: 12px;\n  line-height: 16px;\n}\n.dsc-archive-settings button.dsc-settings-select {\n  box-sizing: border-box;\n  display: inline-flex;\n  flex: none;\n  align-items: center;\n  gap: 6px;\n  height: 28px;\n  padding: 0 8px 0 10px;\n  border: 0;\n  border-radius: var(--cx-radius-full);\n  background: var(--cx-window-secondary-fill);\n  box-shadow: inset 0 0 0 .5px var(--cx-window-secondary-edge);\n  color: var(--cx-text);\n  font: 13px/20px var(--cx-font-sans);\n  cursor: pointer;\n}\n.dsc-archive-settings button.dsc-settings-select:not(:disabled):is(:hover, :focus-visible) {\n  background: var(--cx-window-secondary-hover);\n}\n.dsc-archive-settings button.dsc-settings-select:focus-visible {\n  outline: 2px solid var(--cx-focus);\n  outline-offset: 2px;\n}\n.dsc-archive-settings button.dsc-settings-select:disabled {\n  opacity: .5;\n  cursor: default;\n}\nbody[data-dsh-codex-style] .dsc-archive-settings button.dsc-archive-settings__switch {\n  box-sizing: border-box;\n  flex: none;\n  width: 28px;\n  height: 16px;\n  padding: 2px;\n  border-radius: var(--cx-radius-full);\n  background: var(--dsc-archive-track-off);\n  transition: background .15s ease;\n}\nbody[data-dsh-codex-style] .dsc-archive-settings button.dsc-archive-settings__switch[aria-checked=\"true\"] { background: #3a83f7; }\nbody[data-dsh-codex-style] .dsc-archive-settings button.dsc-archive-settings__switch > span:only-child {\n  width: 12px;\n  height: 12px;\n  background: #fff;\n  transition: transform .15s cubic-bezier(.23, 1, .32, 1);\n}\nbody[data-dsh-codex-style] .dsc-archive-settings button.dsc-archive-settings__switch[aria-checked=\"true\"] > span:only-child { transform: translateX(12px); }\nbody[data-dsh-codex-style] .dsc-archive-settings button.dsc-archive-settings__switch:focus-visible {\n  outline: 2px solid var(--cx-focus);\n  outline-offset: 2px;\n}\n@media (prefers-reduced-motion: reduce) {\n  body[data-dsh-codex-style] .dsc-archive-settings button.dsc-archive-settings__switch,\n  body[data-dsh-codex-style] .dsc-archive-settings button.dsc-archive-settings__switch > span:only-child { transition: none; }\n}\n/* 公开详情插槽在来源信息后声明；仅在本插件详情用 flex 顺序把来源信息排在支持提示之后。 */\nbody[data-dsh-codex-style] [data-plugin-detail=\"@anthony/dsh-codex-style\"] [data-plugin-source] { order: 1; }\n.dsc-plugin-support { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; padding: 16px 0; color: #989898; font-size: 13px; line-height: 20px; }\n.dsc-plugin-support p { margin: 0; }\n.dsc-plugin-support a { display: inline-flex; align-items: center; gap: 4px; max-width: 100%; color: #9bc8f8; text-decoration: none; overflow-wrap: anywhere; border-radius: 4px; }\n.dsc-plugin-support a:hover { text-decoration: underline; text-underline-offset: 3px; }\n.dsc-plugin-support a:focus-visible { outline: 2px solid #9bc8f8; outline-offset: 4px; }\n/* 非会话页保留侧底外框，会话页由中央画布圆角表达边界。\n   以下列角是默认回退；下方主会话规则恢复中央列左侧圆角。\n   1) 常驻 frame 上一个不占位、不可拦截指针的伪元素描边；顶部从 40px 标题栏下沿开始，\n      经侧栏左上真圆弧连续走到右侧与下沿，外侧底色仍是 frame 的 #0f0f0f。\n   2) 各列只做内容裁剪：侧栏列左上/左下、正文列右上/右下（右栏收起时）；\n      侧栏收起时正文列接管左上/左下。接缝处不重复圆角。\n   3) 宿主全局 corner-shape:superellipse(1.5) 会削弱圆弧，这里显式恢复 round。\n   4) 0.667px × 150% = 1 设备像素；不改变列宽、顶部高度或控件坐标。 */\nhtml[data-windows-titlebar] body[data-dsh-codex-chrome] [data-dsc-frame],\nhtml[data-windows-titlebar] body[data-dsh-codex-chrome] [data-dsc-frame]::before {\n  background-color: var(--dsc-docked-shell-fill, var(--dsw-specific-sidebar-fill));\n}\n/* rc.5 的原生 caption 从 body 下独立的隐藏探针取色；只覆盖探针局部的 token，\n   避免改色传到任务页提示、右栏轨迹表头等非外壳消费者。 */\nhtml[data-windows-titlebar] body[data-dsh-codex-chrome][data-dsc-color-scheme=\"light\"]\n  > span[style*=\"background-color: var(--dsw-specific-sidebar-fill)\"][style*=\"visibility: hidden;\"][style*=\"pointer-events: none;\"] {\n  --dsw-specific-sidebar-fill: var(--dsc-docked-shell-fill);\n}\nhtml[data-windows-titlebar] body[data-dsh-codex-chrome] [data-dsc-frame]::after {\n  content: '';\n  position: absolute;\n  inset: var(--dsh-windows-titlebar-height, 40px) 0 0;\n  z-index: 24;\n  border-radius: var(--cx-frame-radius);\n  box-shadow: inset 0 0 0 var(--cx-frame-line-width) var(--cx-frame-line);\n  clip-path: inset(1px 0 0);\n  corner-shape: round;\n  pointer-events: none;\n}\n/* 应用菜单栏下不画横线；会话页由中央画布本身表达边界。 */\nhtml[data-windows-titlebar] body[data-dsh-codex-chrome]\n  [data-dsc-frame]:has(> [data-dsc-center-column] > :not([data-global-panel]) [data-slot=\"main.conversation\"] > [data-phase])::after {\n  content: none;\n}\nhtml[data-windows-titlebar] body[data-dsh-codex-chrome] [data-dsc-sidebar-column] {\n  border-top-left-radius: var(--cx-frame-radius);\n  border-bottom-left-radius: var(--cx-frame-radius);\n  corner-shape: round;\n}\nhtml[data-windows-titlebar] body[data-dsh-codex-chrome] [data-dsc-center-column] {\n  border-radius: 0;\n  corner-shape: round;\n}\nhtml[data-windows-titlebar] body[data-dsh-codex-chrome] [data-dsc-frame][data-rightbar-collapsed] [data-dsc-center-column] {\n  border-top-right-radius: var(--cx-frame-radius);\n  border-bottom-right-radius: var(--cx-frame-radius);\n}\nhtml[data-windows-titlebar] body[data-dsh-codex-chrome] [data-dsc-frame][data-sidebar-collapsed] [data-dsc-center-column] {\n  border-top-left-radius: var(--cx-frame-radius);\n  border-bottom-left-radius: var(--cx-frame-radius);\n}\n\n/* 主会话只改变画布和装饰线；宿主拖拽热区与裁剪不变。 */\nhtml[data-windows-titlebar] body[data-dsh-codex-chrome] [data-dsc-frame]\n  > [data-dsc-center-column]:has(> :not([data-global-panel]) [data-slot=\"main.conversation\"] > [data-phase]) {\n  border-top-left-radius: var(--dsc-conversation-canvas-radius, var(--cx-radius-lg));\n  border-bottom-left-radius: var(--dsc-conversation-canvas-radius, var(--cx-radius-lg));\n}\nhtml[data-windows-titlebar] body[data-dsh-codex-chrome] [data-dsc-frame][data-rightbar-collapsed]\n  > [data-dsc-center-column]:has(> :not([data-global-panel]) [data-slot=\"main.conversation\"] > [data-phase]) {\n  border-top-right-radius: var(--dsc-conversation-canvas-radius, var(--cx-radius-lg));\n  border-bottom-right-radius: var(--dsc-conversation-canvas-radius, var(--cx-radius-lg));\n}\n@supports (corner-shape: superellipse(1.5)) {\n  html[data-windows-titlebar] body[data-dsh-codex-chrome] [data-dsc-frame] > [data-dsc-center-column] {\n    --dsc-conversation-canvas-radius: calc(var(--cx-radius-lg) * 1.25);\n  }\n}\nhtml[data-windows-titlebar] body[data-dsh-codex-chrome]\n  [data-dsc-frame]:has(> [data-dsc-center-column] > :not([data-global-panel]) [data-slot=\"main.conversation\"] > [data-phase])\n  > [data-side=\"sidebar\"]:not(:hover, [data-dragging])::after {\n  background-color: transparent;\n}\n\n/* 浅色呈现只覆盖颜色；深色规则、几何与动作保持不变。 */\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] {\n  color-scheme: light;\n  --dsc-docked-shell-fill: #f9f8fb;\n  --shiki-token-constant: #155da9;\n  --shiki-token-string: #197342;\n  --shiki-token-comment: #757575;\n  --shiki-token-keyword: #a33669;\n  --shiki-token-function: #7651b4;\n}\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] [data-conversation-content] { --dsw-alias-label-primary: var(--cx-text); }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] [data-slot=\"conversation.composer.bar\"] [data-composer-card] button[aria-haspopup=\"listbox\"]:hover:not(:disabled) { background: #eee; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] [data-slot=\"conversation.composer.bar\"] [data-composer-card] button:is([aria-label=\"发送消息\"], [aria-label=\"排队发送\"], [aria-label=\"插话发送\"], [aria-label=\"Send message\"], [aria-label=\"Queue message\"], [aria-label=\"Steer message\"], [aria-label=\"停止生成\"], [aria-label=\"Stop generating\"], [data-sending]) { --dsw-alias-button-info-fill: #0d0d0d; --dsw-alias-button-info-hover: #252525; color: #fff; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] [data-slot=\"conversation.composer.bar\"] [data-composer-card] button:is([aria-label=\"发送消息\"], [aria-label=\"排队发送\"], [aria-label=\"插话发送\"], [aria-label=\"Send message\"], [aria-label=\"Queue message\"], [aria-label=\"Steer message\"]):disabled { --dsw-alias-button-info-fill: #b6b6b6; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] [data-slot=\"conversation.composer.bar\"] [data-composer-card] button[data-sending] { background: #0d0d0d; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] [data-slot=\"conversation.composer.bar\"] [data-composer-card] button[data-sending]::before { background: conic-gradient(from 0deg, #fff 0deg, #777 270deg 360deg); }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-sidebar-shell[data-mode=floating] > .dsc-sidebar { --cx-sidebar: #fff; box-shadow: 0 0 0 3px #f3f3f380, 0 8px 28px #0002; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is([data-dsc-extension-nav], .dsc-sidebar .dsc-tree-scroll, [data-dsc-app-footer-host]) { scrollbar-color: #00000026 transparent; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-sidebar .dsc-new-chat:hover, .dsc-project:hover, .dsc-ui .dsc-project-more:hover, .dsc-ui .dsc-project-more:focus-visible) { background: #0000000d; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-thread.is-active { background: var(--cx-sidebar-selected); }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-sidebar .dsc-brand__badge { background: #303030; color: #fff; }\n/* 只调整单色品牌字形，不影响附件和正文图片。 */\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-brand__mark { filter: brightness(0); }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-more-page { background: #fff; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-workspace-mark { color: #303030; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-workspace-mark:focus-visible { outline-color: #2b68cb; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-search { background: #00000005; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-brand small { color: #fff; background: #303030; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-option:hover, .dsc-option:focus-visible) { background: #00000009; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-sidebar-command-menu {\n  --dsc-command-highlight: var(--cx-sidebar-selected);\n}\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-pill:hover, .dsc-pill[aria-expanded=true]) { background: #0000000a; color: #0d0d0d; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-pill[data-warning=true] { color: var(--cx-warning); }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-model-trigger .dsc-model-name { color: #303030; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-model-trigger .dsc-effort-name, .dsc-model-trigger svg) { color: #898989; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-back:hover, .dsc-slider-labels button:hover) { color: #0d0d0d; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-tick::after { background: #adadad; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-tick.is-on::after { background: #ffffff4d; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-slider:not([aria-disabled=true]) .dsc-tick:hover::after { background: #7f7f7f; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-slider:not([aria-disabled=true]) .dsc-tick.is-on:hover::after { background: #ffffff73; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-thumb { box-shadow: 0 1px 4px #0002; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-thumb:hover { box-shadow: 0 1px 6px #0003; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-permission-dialog__badge { color: #777; border-color: #00000014; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-permission-dialog__description, .dsc-permission-dialog__capabilities span, .dsc-permission-dialog__warning) { color: #777; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-permission-dialog__capabilities { background: #f5f5f5; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-permission-dialog__capabilities li + li { border-color: #00000008; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ui .dsc-permission-dialog__more { color: var(--cx-link); }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-permission-dialog__help { background: #f5f5f5; color: #777; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-plugin-support { color: #898989; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-plugin-support a { color: var(--cx-link); }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-plugin-support a:focus-visible { outline-color: var(--cx-focus); }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-update-progress { background: #0000001f; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-update-progress-fill, .dsc-thread-completion) { background: var(--cx-accent); }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-update-message[data-state=update] { color: var(--cx-accent); }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-update-message[data-state=error] { color: var(--cx-danger); }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is([role=\"tooltip\"]:not(:where(.dsc-composer-context-preview)), .dsc-row-tooltip, .dsc-ui.dsc-workspace-tooltip, .dsc-desktop-update-tip),\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-gear-button::after { background: #0d0d0d; color: #fff; border-color: #ffffff14; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-desktop-update-tip strong { color: #fff; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"]:has([data-slot=\"conversation.composer.bar\"] [data-composer-card] button[aria-haspopup=\"listbox\"]:is(:hover,:focus-visible):not(:disabled)) [role=\"tooltip\"]:not(:where(.dsc-composer-context-preview)) { background: #0d0d0d; color: #fff; }\n/* 回到底部沿用宿主节点与点击；仅把横向锚点改为插件输入卡的视觉宽度。 */\nbody[data-dsh-codex-style] [data-conversation-scroll] :has(> button:is([aria-label=\"回到底部\"], [aria-label=\"Back to bottom\"])) { justify-content: center; padding-right: 0; }\nbody[data-dsh-codex-style] [data-conversation-scroll] :has(> button:is([aria-label=\"回到底部\"], [aria-label=\"Back to bottom\"])) > button { transform: translateX(calc(var(--dsc-composer-visual-width, 0px) / 2 - 17px)); }\n/* 手动排序会话的落点线与项目落点一致；不改变行高或点击命中。 */\n.dsc-thread[data-session-drop-before]::before,\n.dsc-thread[data-session-drop-after]::after { content: ''; position: absolute; z-index: 1; left: 8px; right: 8px; height: 2px; border-radius: 1px; background: var(--cx-accent); pointer-events: none; }\n.dsc-thread[data-session-drop-before]::before { top: -1px; }\n.dsc-thread[data-session-drop-after]::after { bottom: -1px; }\n\n/* DSH 0.2.2-rc.5: 调整已核对的窗口表面。遮罩、堆栈与关闭行为仍由宿主管理。 */\nbody[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._root_1ytzq_6:has(> ._mask_1ytzq_18) {\n  --dsc-host-modal-inset: max(24px, var(--dsh-frame-overlay-top, 24px));\n  --dsc-host-modal-available: max(0px, calc(100vh - 2 * var(--dsc-host-modal-inset)));\n  --dsc-host-modal-padding: 20px;\n}\n\n@supports (height: 100dvh) {\n  body[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._root_1ytzq_6:has(> ._mask_1ytzq_18) {\n    --dsc-host-modal-available: max(0px, calc(100dvh - 2 * var(--dsc-host-modal-inset)));\n  }\n}\n\nbody[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._root_1ytzq_6:has(> ._mask_1ytzq_18) > ._dialog_1ytzq_33 {\n  min-inline-size: 0;\n  max-block-size: var(--dsc-host-modal-available);\n  border-radius: 20px;\n  corner-shape: round;\n  background: var(--cx-popover-fill);\n  box-shadow: 0 0 0 .5px var(--cx-overlay-edge), var(--cx-shadow-2xl);\n}\n\nbody[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._root_1ytzq_6:has(> ._mask_1ytzq_18) > ._dialog_1ytzq_33:has(> ._content_1ytzq_63 > ._header_1ytzq_71) {\n  gap: 16px;\n  padding-block-end: var(--dsc-host-modal-padding);\n  overflow: auto;\n  overflow-wrap: anywhere;\n  overscroll-behavior: contain;\n}\n\nbody[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._root_1ytzq_6:has(> ._mask_1ytzq_18) > ._dialog_1ytzq_33:has(> ._content_1ytzq_63 > ._header_1ytzq_71) > ._content_1ytzq_63:not(._confirmationContent_1cz0t_7) {\n  flex: none;\n}\n\nbody[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._root_1ytzq_6:has(> ._mask_1ytzq_18) > ._dialog_1ytzq_33 > ._content_1ytzq_63 > ._header_1ytzq_71 {\n  align-items: flex-start;\n  padding: var(--dsc-host-modal-padding) var(--dsc-host-modal-padding) 12px;\n}\n\nbody[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._root_1ytzq_6:has(> ._mask_1ytzq_18) > ._dialog_1ytzq_33 > ._content_1ytzq_63:has(> ._header_1ytzq_71) > :is(._body_1ytzq_99, ._description_1ytzq_124) {\n  padding-inline: var(--dsc-host-modal-padding);\n}\n\nbody[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._root_1ytzq_6:has(> ._mask_1ytzq_18) > ._dialog_1ytzq_33:has(> ._content_1ytzq_63 > ._header_1ytzq_71) > ._footer_1ytzq_141 {\n  flex: none;\n  flex-wrap: wrap;\n  gap: 8px;\n  padding-inline: var(--dsc-host-modal-padding);\n}\n\n:is(\n  body[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._root_1ytzq_6:has(> ._mask_1ytzq_18) > ._dialog_1ytzq_33 > ._content_1ytzq_63:has(> ._header_1ytzq_71) > ._body_1ytzq_99 > input:is(.GAkraW_renameInput, .wnFoaW_renameInput)[data-modal-autofocus],\n  body[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._root_1ytzq_6:has(> ._mask_1ytzq_18) > ._dialog_1ytzq_33._3zXc5G_createDialog > ._3zXc5G_createBody > input._3zXc5G_createInput[data-modal-autofocus]\n) {\n  box-sizing: border-box;\n  inline-size: 100%;\n  min-inline-size: 0;\n  block-size: 36px;\n  border: 1px solid var(--cx-window-secondary-edge);\n  border-radius: 8px;\n  corner-shape: round;\n  padding-inline: 10px;\n  background: var(--cx-window-name-fill);\n  color: var(--cx-text);\n\n  &:focus { border-color: var(--cx-window-name-focus); }\n}\n\n/* 已知 headless 消费者各自保留布局，不套标准 header/body/footer。 */\nbody[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._root_1ytzq_6:has(> ._mask_1ytzq_18) > ._dialog_1ytzq_33._3zXc5G_createDialog:has(> ._3zXc5G_createBody) {\n  overflow: auto;\n  overflow-wrap: anywhere;\n  overscroll-behavior: contain;\n}\n\nbody[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._root_1ytzq_6:has(> ._mask_1ytzq_18) > ._dialog_1ytzq_33._3zXc5G_createDialog > ._3zXc5G_createBody > ._3zXc5G_createActions {\n  flex-wrap: wrap;\n}\n\nbody[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._root_1ytzq_6:has(> ._mask_1ytzq_18) > ._dialog_1ytzq_33.V7pFBG_installDialog:has(> .V7pFBG_wizard) {\n  max-block-size: min(800px, var(--dsc-host-modal-available));\n  overflow-wrap: anywhere;\n}\n\nbody[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._root_1ytzq_6:has(> ._mask_1ytzq_18) > ._dialog_1ytzq_33.Fi3Lcq_guideDialog:has(> .Fi3Lcq_guideLayout) {\n  max-block-size: var(--dsc-host-modal-available);\n  overflow-wrap: anywhere;\n}\n\nbody[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._root_1ytzq_6:has(> ._mask_1ytzq_18) > ._dialog_1ytzq_33.TLFO4W_dialog > .TLFO4W_content {\n  max-block-size: var(--dsc-host-modal-available);\n  overscroll-behavior: contain;\n  overflow-wrap: anywhere;\n}\n\nbody[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._root_1ytzq_6:has(> ._mask_1ytzq_18) > ._dialog_1ytzq_33:is(.J8V0KW_dialog:has(> .J8V0KW_content), :has(> .GAdqeW_confirmation)) {\n  overflow: auto;\n  overflow-wrap: anywhere;\n  overscroll-behavior: contain;\n}\n\nbody[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._root_1ytzq_6:has(> ._mask_1ytzq_18) > ._dialog_1ytzq_33:is(.J8V0KW_dialog:has(> .J8V0KW_content), :has(> .GAdqeW_confirmation)) > :is(.J8V0KW_content, .J8V0KW_actions, .GAdqeW_confirmation) {\n  flex: none;\n}\n\nbody[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._root_1ytzq_6:has(> ._mask_1ytzq_18) > ._dialog_1ytzq_33:is(.J8V0KW_dialog:has(> .J8V0KW_content), :has(> .GAdqeW_confirmation)) :is(.J8V0KW_actions, .GAdqeW_confirmationActions) {\n  flex-wrap: wrap;\n}\n\n@media (max-height: 360px) {\n  body[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._root_1ytzq_6:has(> ._mask_1ytzq_18) > ._dialog_1ytzq_33._confirmation_1cz0t_1 > ._confirmationContent_1cz0t_7 {\n    flex: none;\n    overflow: visible;\n  }\n\n  /* 路径与动作由父壳滚动；双栏仍分别纵向滚动，并在 Miller 区横向切换。 */\n  body[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._root_1ytzq_6:has(> ._mask_1ytzq_18) > ._dialog_1ytzq_33._3zXc5G_dialog:has(> ._3zXc5G_editorScope > ._3zXc5G_content):has(> ._3zXc5G_editorScope > ._3zXc5G_footerBar) {\n    overflow: auto;\n    overscroll-behavior: contain;\n    overflow-wrap: anywhere;\n\n    & > ._3zXc5G_editorScope > ._3zXc5G_content { flex: none; }\n    & > ._3zXc5G_editorScope > ._3zXc5G_content > ._3zXc5G_millerRow { flex: none; min-block-size: 104px; block-size: 104px; }\n    & > ._3zXc5G_editorScope > ._3zXc5G_header ._3zXc5G_crumbBar { flex-wrap: wrap; }\n  }\n\n  body[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._root_1ytzq_6:has(> ._mask_1ytzq_18) > ._dialog_1ytzq_33.V7pFBG_installDialog:has(> .V7pFBG_wizard) {\n    overflow: auto;\n    overscroll-behavior: contain;\n\n    & > .V7pFBG_wizard { flex: none; }\n    & > .V7pFBG_wizard > .V7pFBG_wizardScroll { flex: none; overflow: visible; }\n    & :is(.V7pFBG_wizardFoot, .V7pFBG_wizardActions) { flex-wrap: wrap; }\n  }\n\n  body[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._root_1ytzq_6:has(> ._mask_1ytzq_18) > ._dialog_1ytzq_33.Fi3Lcq_guideDialog:has(> .Fi3Lcq_guideLayout) {\n    overflow: auto;\n    overscroll-behavior: contain;\n\n    & > .Fi3Lcq_guideLayout { block-size: auto; flex: none; }\n    & > .Fi3Lcq_guideLayout > .Fi3Lcq_guidePanel { flex: none; overflow: visible; }\n  }\n}\n\n/* 设置保留宿主的桌面网格和窄屏导航断点。 */\nbody[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] .AnXs9G_overlay:has(> .AnXs9G_mask) > .AnXs9G_panel[data-shortcut-modal=\"settings\"]:has(> .AnXs9G_nav):has(> .AnXs9G_options) {\n  background: var(--cx-popover-fill);\n  box-shadow: 0 0 0 .5px var(--cx-overlay-edge), var(--cx-shadow-2xl);\n  corner-shape: round;\n\n  & > .AnXs9G_nav > .AnXs9G_navList > .AnXs9G_navCell {\n    block-size: 36px;\n    flex-shrink: 0;\n    padding-block: 7px;\n  }\n\n  & > .AnXs9G_header > .AnXs9G_close {\n    border-radius: 8px;\n    corner-shape: round;\n  }\n\n  & > .AnXs9G_header > .AnXs9G_close:hover { background: var(--cx-hover); }\n}\n\n@media (min-width: 768px) {\n  body[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] .AnXs9G_overlay:has(> .AnXs9G_mask) > .AnXs9G_panel[data-shortcut-modal=\"settings\"]:has(> .AnXs9G_nav):has(> .AnXs9G_options) {\n    border-radius: 20px;\n  }\n}\n\n:is(html[data-windows-titlebar], html[data-platform=\"darwin\"]) body[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] .AnXs9G_overlay:has(> .AnXs9G_mask) > .AnXs9G_panel[data-shortcut-modal=\"settings\"]:has(> .AnXs9G_nav):has(> .AnXs9G_options) {\n  border-radius: 20px;\n\n  & > .AnXs9G_navTitle { padding-block: 18px 8px; }\n  & > .AnXs9G_header { block-size: 54px; padding-block: 16px 10px; }\n}\n\n@media (max-width: 480px) {\n  :is(html[data-windows-titlebar], html[data-platform=\"darwin\"]) body[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] .AnXs9G_overlay:has(> .AnXs9G_mask) > .AnXs9G_panel[data-shortcut-modal=\"settings\"]:has(> .AnXs9G_nav):has(> .AnXs9G_options) {\n    /* 正常桌面仍为 188px 导航列；极窄时让详情区先获得可用内容宽度。 */\n    grid-template-columns: clamp(92px, calc(50vw - 52px), 188px) minmax(0, 1fr);\n\n    & > .AnXs9G_navTitle {\n      padding-inline: 8px;\n      overflow: hidden;\n      text-overflow: ellipsis;\n      white-space: nowrap;\n    }\n    & > .AnXs9G_nav,\n    & > .AnXs9G_nav > .AnXs9G_navList > .AnXs9G_navCell { padding-inline: 6px; }\n    & > .AnXs9G_options {\n      padding-inline: clamp(8px, calc(8vw - 14px), 24px);\n      overflow-wrap: anywhere;\n    }\n  }\n}\n\n@media (max-height: 220px) {\n  :is(html[data-windows-titlebar], html[data-platform=\"darwin\"]) body[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] .AnXs9G_overlay:has(> .AnXs9G_mask) > .AnXs9G_panel[data-shortcut-modal=\"settings\"]:has(> .AnXs9G_nav):has(> .AnXs9G_options) {\n    & > .AnXs9G_navTitle { padding-block: 4px 0; }\n    & > .AnXs9G_header { block-size: 30px; padding-block: 2px 0; }\n    & > .AnXs9G_nav { padding-block-start: 0; }\n  }\n}\n\n/* 快捷键保留搜索、列表和录制交互；低高度由内容壳滚动。 */\nbody[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._root_1ytzq_6:has(> ._mask_1ytzq_18) > ._dialog_1ytzq_33.St8tea_dialog[data-shortcut-modal=\"shortcuts\"]:has(> .St8tea_contents) {\n  max-block-size: min(var(--dsc-host-modal-available), calc(100vh - 108px));\n  max-block-size: min(var(--dsc-host-modal-available), calc(100dvh - 108px));\n\n  & > .St8tea_contents > .St8tea_searchRow > .St8tea_searchField {\n    border: 1px solid var(--cx-window-secondary-edge);\n    border-radius: 8px;\n    corner-shape: round;\n    background: var(--cx-window-name-fill);\n  }\n  & > .St8tea_contents > .St8tea_searchRow > .St8tea_searchField:focus-within {\n    border-color: var(--cx-window-name-focus);\n  }\n}\n\n@media (max-height: 360px) {\n  body[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._root_1ytzq_6:has(> ._mask_1ytzq_18) > ._dialog_1ytzq_33.St8tea_dialog[data-shortcut-modal=\"shortcuts\"]:has(> .St8tea_contents) {\n    max-block-size: var(--dsc-host-modal-available);\n    transform: none;\n\n    & > .St8tea_contents {\n      overflow: auto;\n      overscroll-behavior: contain;\n      overflow-wrap: anywhere;\n    }\n    & > .St8tea_contents > .St8tea_list { flex: none; overflow: visible; }\n    & > .St8tea_contents > .St8tea_footer { flex-wrap: wrap; padding-block: 6px; }\n  }\n}\n\n/* 平台 WebView、macOS 透明窗和拖动区域继续由宿主管理。 */\nhtml:not([data-platform=\"darwin\"]) body[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] .kBGKfW_onboardingOverlay:has(> .kBGKfW_onboardingStage),\nbody[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] .MKE-pW_overlay:has(> .MKE-pW_header):has(> .MKE-pW_viewport) {\n  background: var(--cx-window);\n}\n\nbody[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] .MKE-pW_overlay:has(> .MKE-pW_header):has(> .MKE-pW_viewport) {\n  & > .MKE-pW_header { border-color: var(--cx-overlay-edge); }\n  & > .MKE-pW_header > .MKE-pW_controls > .MKE-pW_back {\n    background: var(--cx-window-secondary-fill);\n    box-shadow: inset 0 0 0 .5px var(--cx-overlay-edge);\n    color: var(--cx-text);\n    border-radius: 8px;\n    corner-shape: round;\n  }\n  & > .MKE-pW_header > .MKE-pW_controls > .MKE-pW_back:hover { background: var(--cx-window-secondary-hover); }\n}\n\n/* 宿主图片预览仅改遮罩与关闭按钮，不改舞台、图像或标题栏占位。 */\nbody[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"] ._backdrop_19zw2_2:has(> ._stage_19zw2_9):has(._close_19zw2_37) {\n  --dsc-host-media-mask: rgba(0, 0, 0, 0.65);\n\n  & > ._stage_19zw2_9 > ._mask_19zw2_19 { background: var(--dsc-host-media-mask); }\n  & ._close_19zw2_37 {\n    background: var(--cx-window-secondary-fill);\n    border-color: var(--cx-overlay-edge);\n    color: var(--cx-text);\n  }\n  & ._close_19zw2_37:hover { background: var(--cx-window-secondary-hover); }\n}\n\nbody[data-dsh-codex-style][data-dsc-host-windows=\"0.2.2-rc.5\"][data-dsc-color-scheme=\"light\"] ._backdrop_19zw2_2:has(> ._stage_19zw2_9):has(._close_19zw2_37) {\n  --dsc-host-media-mask: rgba(242, 243, 245, 0.94);\n}\n";
    const SKILLS_CSS_TEXT = "/* 技能页：只作用于自有 .dsc-skills-* 结构，不改宿主令牌与布局。 */\n.dsc-skills-page {\n  box-sizing: border-box;\n  min-height: 100%;\n  padding: 30px 30px 56px;\n  color: #dfdfdf;\n  background: #181818;\n  font: 14px/22px \"Segoe UI\", \"Microsoft YaHei\", sans-serif;\n  overflow: auto;\n}\n.dsc-skills-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; flex-wrap: wrap; }\n.dsc-skills-heading h1 { margin: 0; font-size: 22px; line-height: 30px; font-weight: 600; letter-spacing: -.01em; }\n.dsc-skills-heading p { margin: 4px 0 0; color: #989898; font-size: 14px; line-height: 22px; }\n.dsc-skills-toolbar { display: flex; align-items: center; gap: 10px; }\n.dsc-skills-scope {\n  max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;\n  padding: 4px 10px; border: 1px solid #ffffff14; border-radius: 999px; color: #989898; font-size: 12px;\n}\n.dsc-skills-search {\n  display: inline-flex; align-items: center; gap: 6px; width: 240px; height: 32px; padding: 0 12px;\n  border: 1px solid #ffffff14; border-radius: 999px; color: #989898; background: transparent;\n}\n.dsc-skills-search:focus-within { border-color: #ffffff2e; color: #dfdfdf; }\n.dsc-skills-search input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: #dfdfdf; font: inherit; }\n.dsc-skills-search input::placeholder { color: #777; }\n.dsc-skills-toolbar .dsc-icon-button { width: 32px; height: 32px; border-radius: 999px; color: #989898; }\n.dsc-skills-toolbar .dsc-icon-button:hover { background: #222; color: #dfdfdf; }\n\n.dsc-skills-section { margin-top: 26px; }\n.dsc-skills-section-title {\n  margin: 0 0 12px; padding-bottom: 8px; border-bottom: 1px solid #ffffff14;\n  font-size: 16px; line-height: 22px; font-weight: 600; color: #dfdfdf;\n}\n.dsc-skills-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 28px; }\n.dsc-skill-card {\n  display: flex; align-items: center; gap: 12px; width: 100%; height: 60px; padding: 8px 10px;\n  border: 0; border-radius: 10px; background: transparent; color: inherit; text-align: left; cursor: pointer;\n  transition: background-color 150ms ease;\n}\n.dsc-skill-card:hover { background: #222; }\n.dsc-skill-card:focus-visible { outline: 2px solid #ffffff2e; outline-offset: -2px; }\n.dsc-skill-card-icon { display: inline-flex; flex: none; align-items: center; justify-content: center; width: 40px; height: 40px; border-radius: 10px; background: #141414; }\n.dsc-skill-cube { display: block; }\n.dsc-skill-card-copy { display: flex; flex-direction: column; min-width: 0; flex: 1; gap: 2px; }\n.dsc-skill-card-title { font-size: 14px; line-height: 20px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.dsc-skill-card-desc { font-size: 14px; line-height: 20px; color: #989898; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.dsc-skill-card-flag { flex: none; display: inline-flex; color: #989898; }\n.dsc-ui .dsc-skills-more {\n  margin-top: 6px; padding: 4px 2px; border: 0; background: transparent; color: #989898;\n  font: inherit; font-size: 13px; cursor: pointer; text-align: left;\n}\n.dsc-skills-more:hover { color: #dfdfdf; }\n\n.dsc-skills-state { padding: 22px 2px; color: #989898; font-size: 14px; }\n.dsc-skills-state button { margin-left: 10px; padding: 2px 10px; border: 1px solid #ffffff14; border-radius: 6px; background: #202020; color: #dfdfdf; font: inherit; cursor: pointer; }\n.dsc-skills-state-error { color: #fa6665; }\n.dsc-skills-state-warn { color: #d6a75a; }\n\n.dsc-skills-overlay {\n  position: fixed; inset: 0; z-index: 900; display: flex; align-items: center; justify-content: center;\n  --dsc-skills-window-inset: 72px; padding: 36px 24px; background: #00000026;\n}\n.dsc-skills-dialog {\n  display: flex; flex-direction: column; box-sizing: border-box; overflow: auto; overscroll-behavior: contain;\n  width: min(600px, calc(100vw - 48px)); min-inline-size: 0;\n  max-height: calc(100vh - var(--dsc-skills-window-inset));\n  max-height: calc(100dvh - var(--dsc-skills-window-inset)); padding: 20px;\n  border: 0; border-radius: 20px; corner-shape: round; overflow-wrap: anywhere;\n  background: var(--cx-popover-fill, var(--dsc-skills-dialog-fill, #2d2d2d)); color: #dfdfdf;\n  box-shadow: 0 0 0 .5px var(--cx-overlay-edge, var(--dsc-skills-dialog-edge, #ffffff14)),\n    var(--cx-shadow-2xl, 0 16px 32px -8px #00000030);\n}\n.dsc-skills-dialog-headrow { display: flex; flex: none; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 12px; }\n.dsc-skills-dialog-icon { display: inline-flex; flex: none; align-items: center; justify-content: center; width: 40px; height: 40px; border-radius: 10px; background: #141414; }\n.dsc-skills-dialog-headactions { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }\n.dsc-skills-dialog-headactions .dsc-icon-button { width: 30px; height: 30px; border-radius: 8px; color: #989898; }\n.dsc-skills-dialog-headactions .dsc-icon-button:hover { background: #ffffff14; color: #dfdfdf; }\n.dsc-skills-dialog-title { display: flex; flex: none; align-items: baseline; gap: 8px; flex-wrap: wrap; margin-top: 14px; }\n.dsc-skills-dialog-title h2 { margin: 0; font-size: 20px; line-height: 26px; font-weight: 600; }\n.dsc-skills-dialog-kind { color: #989898; font-size: 14px; }\n.dsc-skills-dialog-desc {\n  margin: 8px 0 14px; color: #bdbdbd; font-size: 16px; line-height: 24px;\n  max-height: 28vh; overflow: auto; overflow-wrap: anywhere;\n}\n.dsc-skills-preview {\n  /* 给正文至少两行的高度（含上下留白）；长标题挤占时由外壳兜底滚动。 */\n  flex: 1 1 auto; min-block-size: 64px; min-inline-size: 0; max-height: 160px; overflow: auto; padding: 12px 14px;\n  border-radius: 12px; background: #232222; color: #c9c9c9; font-size: 13px; line-height: 20px;\n}\n.dsc-skills-preview-note { color: #989898; font-size: 13px; }\n.dsc-skills-plain { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font: 12px/20px ui-monospace, \"Cascadia Mono\", Consolas, monospace; }\n.dsc-skills-dialog-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 12px; flex: none; margin-top: 14px; }\n.dsc-skills-dialog-notice { margin-right: auto; color: #fa6665; font-size: 12px; line-height: 18px; }\n.dsc-ui .dsc-skills-try {\n  display: inline-flex; align-items: center; gap: 5px; corner-shape: round;\n  padding: 6px 14px; border: 0; border-radius: 999px; background: #0D0D0D; color: #fff;\n  font: inherit; font-size: 13px; font-weight: 600; cursor: pointer;\n  transition: background-color 120ms ease;\n}\n.dsc-ui .dsc-skills-try:hover { background: #303030; }\n.dsc-skills-try:disabled { opacity: .6; cursor: default; }\n.dsc-skills-search, .dsc-skills-scope { corner-shape: round; }\n.dsc-skills-preview :is(h1, h2, h3, h4, h5, h6) { font: 600 14px/22px \"Segoe UI\", \"Microsoft YaHei\", sans-serif; margin: 12px 0 8px; }\n.dsc-skills-preview :is(h1, h2, h3):first-child { margin-top: 0; }\n.dsc-skills-preview p { margin: 8px 0; }\n.dsc-skills-preview pre:not(.dsc-skills-plain) { max-inline-size: 100%; overflow-x: auto; overflow-wrap: normal; }\n\n@media (max-width: 900px) {\n  .dsc-skills-page { padding: 22px 18px 40px; }\n  .dsc-skills-grid { grid-template-columns: minmax(0, 1fr); }\n  .dsc-skills-search { width: 200px; }\n}\n@media (max-width: 620px) {\n  .dsc-skills-header { flex-direction: column; }\n  .dsc-skills-toolbar { width: 100%; }\n  .dsc-skills-search { flex: 1; width: auto; }\n  .dsc-skills-overlay { --dsc-skills-window-inset: 32px; padding: 16px; }\n  .dsc-skills-dialog { padding: 16px; border-radius: 16px; }\n  .dsc-skills-dialog-desc { font-size: 15px; line-height: 22px; max-height: 22vh; }\n  .dsc-skills-preview { max-height: 34vh; }\n}\n@media (max-height: 360px) {\n  .dsc-skills-overlay { --dsc-skills-window-inset: 24px; padding-block: 12px; }\n  /* 低窗口由对话框统一滚动，只有 Markdown 的代码块仍可横向滚动。 */\n  .dsc-skills-dialog :is(.dsc-skills-dialog-desc, .dsc-skills-preview) {\n    flex: none; max-height: none; overflow: visible;\n  }\n  .dsc-skills-preview { min-block-size: 0; }\n}\n@media (prefers-reduced-motion: reduce) {\n  .dsc-skill-card, .dsc-skills-try { transition: none; }\n}\n\n/* 技能目录与详情继承同一个浅色状态，不改变数据、预览与打开动作。 */\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-skills-page { color: #303030; background: #fff; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-skills-heading p, .dsc-skills-scope, .dsc-skills-search, .dsc-skills-toolbar .dsc-icon-button, .dsc-skill-card-desc, .dsc-skill-card-flag, .dsc-ui .dsc-skills-more, .dsc-skills-state, .dsc-skills-dialog-headactions .dsc-icon-button, .dsc-skills-dialog-kind, .dsc-skills-preview-note) { color: #898989; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-skills-scope, .dsc-skills-search, .dsc-skills-section-title, .dsc-skills-state button, .dsc-skills-dialog) { border-color: #00000014; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-skills-search:focus-within, .dsc-skills-search input, .dsc-skills-section-title, .dsc-skills-more:hover, .dsc-skills-state button, .dsc-skills-dialog) { color: #303030; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-skills-search:focus-within { border-color: #2b68cb; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-skills-search input::placeholder { color: #898989; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-skills-toolbar .dsc-icon-button:hover, .dsc-skill-card:hover, .dsc-skills-dialog-headactions .dsc-icon-button:hover) { background: #f3f3f3; color: #303030; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-skill-card:focus-visible { outline-color: #2b68cb; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-skill-card-icon, .dsc-skills-dialog-icon) { background: #f3f3f3; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-skills-state button { background: #f5f5f5; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-skills-state-error, .dsc-skills-dialog-notice) { color: #c93634; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-skills-state-warn { color: #a56a12; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-skills-dialog { --dsc-skills-dialog-fill: #fff; --dsc-skills-dialog-edge: #00000014; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-skills-dialog-desc { color: #505050; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-skills-preview { background: #f5f5f5; color: #505050; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ui .dsc-skills-try { background: #0D0D0D; color: #fff; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ui .dsc-skills-try:hover { background: #303030; }\n";
    const BODY_CSS_TEXT = "/* 本文件只在正文子组件实际启用时挂载；不覆盖宿主 Markdown 与工具内容。 */\n/* 第 134 轮：颜色默认值放在正文开关自身作用域，不依赖主外壳开关。 */\nbody[data-dsc-codex-body] {\n  --dsc-body-muted: #9e9e9e;\n  --dsc-body-running: #6b6b6b;\n  --dsc-body-shimmer: #fcfcfc;\n  --dsc-body-turn: #7f7f7f;\n  --dsc-body-message-fold-cap: 320px;\n  --dsc-body-message-fold-fade: 40px;\n}\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"][data-dsc-codex-body] {\n  --dsc-body-muted: #898989;\n  --dsc-body-running: #ababab;\n  --dsc-body-shimmer: #505050;\n  --dsc-body-turn: #898989;\n}\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"][data-dsc-codex-body] .dsc-body-turn__divider { background: #ededed; }\nbody[data-dsc-codex-body] [data-chat-flow] {\n  --dsc-body-images: url(\"data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20viewBox%3D'0%200%2016%2016'%20fill%3D'none'%20stroke%3D'black'%20stroke-width%3D'1.1'%20stroke-linecap%3D'round'%20stroke-linejoin%3D'round'%3E%3Cpath%20d%3D'm6.2%204.6.4-2A1.5%201.5%200%200%201%208.4%201.5l4.9%201a1.5%201.5%200%200%201%201.2%201.8l-1%204.9a1.5%201.5%200%200%201-1.8%201.2l-.7-.1'%2F%3E%3Cg%20transform%3D'rotate(-12%206.1%209.7)'%3E%3Crect%20x%3D'1.7'%20y%3D'5.3'%20width%3D'8.9'%20height%3D'8.7'%20rx%3D'1.7'%2F%3E%3Cpath%20d%3D'm2%2011.9%202.6-2.4%202.2%201.7%201.5-1.4%202.1%202.1'%2F%3E%3Ccircle%20cx%3D'4.3'%20cy%3D'7.8'%20r%3D'.65'%20fill%3D'black'%20stroke%3D'none'%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E\");\n  --dsc-body-pencil: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='m2 14 1.5-5.1L10.9 1.5a1.6 1.6 0 0 1 2.3 0l1.1 1.1a1.6 1.6 0 0 1 0 2.3L6.9 12.3 2 14Zm7.8-11.4 3.4 3.4M3.5 8.9l3.4 3.4' fill='none' stroke='black' stroke-width='1.15' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\");\n  --dsc-body-terminal: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Crect x='1.5' y='1.5' width='13' height='13' rx='2.2' fill='none' stroke='black' stroke-width='1.15'/%3E%3Cpath d='m4.4 5.2 2.2 2.3-2.2 2.3m4.1.2h2.8' fill='none' stroke='black' stroke-width='1.15' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\");\n}\n/* 轮次触发沿用宿主披露、时间与原始正文，只对齐线程披露行外观。 */\nbody[data-dsc-codex-body] [data-chat-flow-kind=\"turn-trigger\"] [data-turn-trigger] {\n  background: transparent;\n  border: 0;\n  border-bottom: 0.5px solid var(--cx-border-l2, var(--dsw-alias-border-l1));\n  border-radius: 0;\n}\nbody[data-dsc-codex-body] [data-chat-flow-kind=\"turn-trigger\"] [data-turn-trigger] > button[aria-expanded] {\n  min-height: calc(36px + var(--dsh-content-font-delta, 0px));\n  gap: 6px;\n  padding: 4px 0;\n  color: var(--cx-text-2, var(--dsw-alias-label-secondary));\n}\nbody[data-dsc-codex-body] [data-chat-flow-kind=\"turn-trigger\"] [data-turn-trigger] > button[aria-expanded] > span[aria-hidden] {\n  flex: none;\n  width: 16px;\n  justify-content: center;\n}\nbody[data-dsc-codex-body] [data-chat-flow-kind=\"turn-trigger\"] [data-turn-trigger] > button[aria-expanded] > span:not([aria-hidden]) {\n  flex: 0 1 auto;\n}\nbody[data-dsc-codex-body] [data-chat-flow-kind=\"turn-trigger\"] [data-turn-trigger] > button[aria-expanded] > svg { order: 1; }\nbody[data-dsc-codex-body] [data-chat-flow-kind=\"turn-trigger\"] [data-turn-trigger] > button[aria-expanded] > time { order: 2; margin-inline-start: auto; }\nbody[data-dsc-codex-body] [data-chat-flow-kind=\"turn-trigger\"] [data-turn-trigger] > button[aria-expanded] + div[id] {\n  padding-inline-start: 22px;\n}\n@media (hover: hover) {\n  body[data-dsc-codex-body] [data-chat-flow-kind=\"turn-trigger\"] [data-turn-trigger] > button[aria-expanded]:hover {\n    background: var(--cx-hover, var(--dsw-alias-interactive-bg-hover));\n  }\n}\nbody[data-dsc-codex-body] [data-chat-flow-kind=\"turn-trigger\"] [data-turn-trigger] > button[aria-expanded]:focus-visible {\n  outline: 2px solid var(--cx-focus, var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)));\n  outline-offset: -2px;\n}\n/* 只覆盖已确认的正文披露与工具输出，保留各组件的滚动和状态。 */\nbody[data-dsc-codex-body] :is([data-chat-flow-kind=\"context\"], [data-chat-flow-kind=\"system-prompt\"]) [data-disclosure-row] {\n  min-height: calc(36px + var(--dsh-content-font-delta, 0px));\n  color: var(--cx-text-2, var(--dsw-alias-label-secondary));\n}\nbody[data-dsc-codex-body] :is([data-chat-flow-kind=\"context\"], [data-chat-flow-kind=\"system-prompt\"]) :is([data-context-injection-body], [data-system-prompt-body]) {\n  background: var(--cx-hover, var(--dsw-alias-markdown-code-block));\n  border-radius: var(--cx-radius-xl, 12px);\n}\nbody[data-dsc-codex-body] [data-chat-flow-kind=\"tool-call\"] [data-chat-call-id] :is([data-terminal], [data-diff], [data-read], [data-search], [data-web]) {\n  background: var(--cx-surface, var(--dsw-alias-markdown-code-block));\n  border-radius: var(--cx-radius-xl, 12px);\n}\nbody[data-dsc-codex-body][data-dsh-codex-style] [data-chat-flow-kind=\"command\"] [data-slot=\"conversation.chat.commandview\"] [data-variant=\"others\"][data-state] {\n  --dsw-alias-label-secondary: var(--cx-text-2);\n}\nbody[data-dsc-codex-body] [data-chat-flow-kind=\"model-retry\"] > [data-slot=\"conversation.chat.node\"] > details > summary,\nbody[data-dsc-codex-body] :is([data-chat-flow-kind=\"compaction\"], [data-chat-flow-kind=\"manual-compaction\"]) button:has([data-compaction-icon=\"context\"]) {\n  min-height: calc(36px + var(--dsh-content-font-delta, 0px));\n}\nbody[data-dsc-codex-body] [data-workflow-run][data-run-status],\nbody[data-dsc-codex-body] [data-question-reply][data-reply-outcome] {\n  color: var(--cx-text-2, var(--dsw-alias-label-secondary));\n}\nbody[data-dsc-codex-body][data-dsh-codex-style] :is([data-chat-flow-kind=\"turn-error\"], [data-chat-flow-kind=\"turn-max-tokens\"]) > [data-slot=\"conversation.chat.node\"] > [role=\"status\"] {\n  --dsw-alias-label-secondary: var(--cx-text-2);\n}\n/* 下方正文已由宿主保留 16px 间隔，回合头不再额外叠加下边距。 */\nbody[data-dsc-codex-body] .dsc-body-turn { margin: 12px 0 0; color: var(--dsc-body-turn); font-size: var(--dsh-content-font-size, 14px); line-height: 22px; }\nbody[data-dsc-codex-body] .dsc-body-turn__status { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; border: 0; overflow: hidden; white-space: nowrap; clip-path: inset(50%); }\nbody[data-dsc-codex-body] .dsc-body-turn__label { display: inline-flex; align-items: center; gap: 7px; padding: 0; border: 0; background: none; color: inherit; font: inherit; font-variant-numeric: tabular-nums; cursor: pointer; }\nbody[data-dsc-codex-body] .dsc-body-turn__label:disabled { opacity: 1; cursor: default; }\nbody[data-dsc-codex-body] .dsc-body-turn__label:enabled:hover { color: var(--dsc-body-shimmer); }\nbody[data-dsc-codex-body] .dsc-body-turn__label:focus-visible { outline: 1px solid #aaa; outline-offset: 4px; border-radius: 3px; }\nbody[data-dsc-codex-body] .dsc-body-turn__label svg { opacity: 0; transition: transform 160ms ease, opacity 120ms ease; }\nbody[data-dsc-codex-body] .dsc-body-turn__label:is(:hover, :focus-visible) svg { opacity: 1; }\nbody[data-dsc-codex-body] .dsc-body-turn__label[aria-expanded=\"true\"] svg { transform: rotate(180deg); }\nbody[data-dsc-codex-body] .dsc-body-turn__divider { height: 1px; background: #ffffff12; margin-top: 9px; }\n/* 没有真实回合头时保留底部状态，避免连接/加载阶段丢失运行提示。 */\nbody[data-dsc-codex-body] :is([data-chat-flow], [data-slot=\"conversation.chat.flow\"]):has(.dsc-body-turn[data-dsc-body-running]) > [data-chat-running] { display: none; }\n/* 运行中的思考组头只显示插件的“正在思考”和宿主实时摘要。\n   宿主把标签和摘要渲染在同一个文本节点里，脚本把摘要拆到属性；\n   原文本仍保留在 DOM，供无障碍和脚本未启用时回退。 */\nbody[data-dsc-codex-body] [data-process-activity=\"thinking\"]:has(> [data-shimmer]) > [data-shimmer] { position: relative; max-width: 100%; min-width: 0; }\nbody[data-dsc-codex-body] [data-process-activity=\"thinking\"]:has(> [data-shimmer]) > [data-shimmer] > :first-child { min-width: 0; max-width: 100%; }\nbody[data-dsc-codex-body] [data-process-activity=\"thinking\"]:has(> [data-shimmer]) > [data-shimmer] > :first-child > :first-child[data-dsc-body-thinking-detail] {\n  display: inline-block;\n  max-width: 100%;\n  min-width: 0;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n  font-size: 0;\n  line-height: 0;\n}\nbody[data-dsc-codex-body] [data-process-activity=\"thinking\"]:has(> [data-shimmer]) > [data-shimmer] > :first-child > :first-child[data-dsc-body-thinking-detail]::before {\n  content: '正在思考' attr(data-dsc-body-thinking-detail);\n  display: inline-block;\n  max-width: 100%;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: pre;\n  vertical-align: top;\n  color: transparent;\n  background: linear-gradient(105deg, var(--dsc-body-running) 42%, var(--dsc-body-shimmer) 50%, var(--dsc-body-running) 58%);\n  background-clip: text;\n  background-size: 250% 100%;\n  animation: dsc-body-thinking 2s linear infinite;\n  font-size: var(--dsh-content-font-size, 14px);\n  line-height: calc(24px + var(--dsh-content-font-delta, 0px));\n}\nbody[data-dsc-codex-body] [data-process-activity=\"thinking\"]:has(> [data-shimmer] > :first-child > :first-child[data-dsc-body-thinking-detail]) > [data-shimmer] > [aria-hidden=\"true\"] { display: none; }\n/* 思考行不显示前导图标；过程组和单条思考都只保留原有文案与流光。 */\nbody[data-dsc-codex-body] [data-process-activity=\"thinking\"] [data-step-process-icon],\nbody[data-dsc-codex-body] [data-chat-flow] [data-variant=\"think\"] [data-disclosure-row] > :first-child { display: none; }\n/* 宿主折叠态已经在“思考”后提供同行摘要；只取消正文的块级换行，展开时仍由正文显示全文。 */\nbody[data-dsc-codex-body] [data-chat-flow] [data-variant=\"think\"] [data-disclosure-row] > [data-shimmer] > :first-child { white-space: normal; }\nbody[data-dsc-codex-body] [data-chat-flow] [data-variant=\"think\"] [data-disclosure-row] [data-streaming] { display: inline-flex; min-width: 0; max-width: 100%; }\nbody[data-dsc-codex-body] [data-chat-flow] [data-variant=\"think\"] [data-disclosure-row] [data-streaming] > span { display: inline; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n/* 灰色正文操作行；失败/停止颜色及详情内容沿用宿主。 */\nbody[data-dsc-codex-body] [data-process-activity],\nbody[data-dsc-codex-body] [data-chat-flow] :is([data-variant=\"bash\"], [data-tool]) { color: var(--dsc-body-muted); }\n/* 已完成“已使用…”等 others 行：宿主 GenericCommandCard 完成态为 data-state=\"ok\"。 */\nbody[data-dsc-codex-body] [data-chat-flow] :is([data-variant=\"bash\"], [data-variant=\"edit\"], [data-variant=\"write\"], [data-variant=\"others\"])[data-state=\"ok\"] { color: var(--dsc-body-muted); }\n/* 运行中：宿主工具用已有 data-state=\"running\"；活动行退回检测内部 data-shimmer，均为宿主既有属性。 */\nbody[data-dsc-codex-body] [data-process-activity]:has([data-shimmer]),\nbody[data-dsc-codex-body] [data-chat-flow] :is([data-variant], [data-tool])[data-state=\"running\"],\nbody[data-dsc-codex-body] [data-chat-flow] :is([data-variant], [data-tool]):has([data-shimmer]) { color: var(--dsc-body-running); }\n/* 已完成行悬停/键盘焦点文字转亮；运行行不参与，保持运行灰。 */\nbody[data-dsc-codex-body] [data-process-activity]:not([data-state=\"running\"]):not(:has([data-shimmer])):is(:hover, :focus-visible),\nbody[data-dsc-codex-body] [data-chat-flow] :is([data-variant], [data-tool]):not([data-state=\"running\"]):not(:has([data-shimmer])):is(:hover, :focus-visible) { color: var(--dsc-body-shimmer); }\nbody[data-dsc-codex-body] [data-process-activity] { width: fit-content; max-width: 100%; gap: 7px; text-align: left; }\nbody[data-dsc-codex-body] [data-process-activity] > span:first-child { display: contents; }\nbody[data-dsc-codex-body] [data-step-process-icon],\nbody[data-dsc-codex-body] [data-step-process-chevron] { position: static; flex: none; transform: none !important; }\nbody[data-dsc-codex-body] [data-step-process-icon] { opacity: 1 !important; }\nbody[data-dsc-codex-body] [data-step-process-icon] { width: 16px; height: 16px; }\nbody[data-dsc-codex-body] [data-step-process-chevron] { order: 3; width: 12px; height: 12px; margin-left: 0; opacity: 0 !important; transition: opacity 120ms ease; }\nbody[data-dsc-codex-body] [data-process-activity]:is(:hover, :focus-visible) [data-step-process-chevron] { opacity: 1 !important; }\nbody[data-dsc-codex-body] [data-process-activity] > [data-shimmer] { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n/* 通用工具（包括 ops_bash 等别名）统一使用终端；编辑/写入仍使用铅笔。 */\nbody[data-dsc-codex-body] [data-process-activity=\"commands\"] [data-step-process-icon],\nbody[data-dsc-codex-body] [data-process-activity=\"tools\"] [data-step-process-icon],\nbody[data-dsc-codex-body] [data-chat-flow] :is([data-variant=\"bash\"], [data-variant=\"others\"]):is([data-sample], [data-tool]) { --dsc-body-icon: var(--dsc-body-terminal); }\nbody[data-dsc-codex-body] [data-process-activity=\"edit\"] [data-step-process-icon],\nbody[data-dsc-codex-body] [data-process-activity=\"write\"] [data-step-process-icon],\nbody[data-dsc-codex-body] [data-chat-flow] :is([data-variant=\"edit\"], [data-variant=\"write\"])[data-tool] { --dsc-body-icon: var(--dsc-body-pencil); }\n/* read_image 的专用工具行和图像分组；普通 read 文件行继续使用宿主图标。 */\nbody[data-dsc-codex-body] [data-process-activity=\"readImage\"] [data-step-process-icon],\nbody[data-dsc-codex-body] [data-chat-flow] [data-tool]:is([data-tool=\"read_image\"], [data-tool=\"ops_read_image\"]) { --dsc-body-icon: var(--dsc-body-images); }\nbody[data-dsc-codex-body] :is([data-process-activity=\"commands\"], [data-process-activity=\"edit\"], [data-process-activity=\"write\"], [data-process-activity=\"tools\"], [data-process-activity=\"readImage\"]) [data-step-process-icon],\nbody[data-dsc-codex-body] [data-chat-flow] :is([data-variant=\"edit\"], [data-variant=\"write\"], [data-variant=\"bash\"], [data-variant=\"others\"], [data-tool=\"read_image\"], [data-tool=\"ops_read_image\"])[data-tool] [data-disclosure-row] > :first-child,\nbody[data-dsc-codex-body] [data-chat-flow] [data-sample=\"bash\"] > span:first-child { position: relative; width: 16px; min-width: 16px; height: 16px; }\nbody[data-dsc-codex-body] :is([data-process-activity=\"commands\"], [data-process-activity=\"edit\"], [data-process-activity=\"write\"], [data-process-activity=\"tools\"], [data-process-activity=\"readImage\"]) [data-step-process-icon] > *,\nbody[data-dsc-codex-body] [data-chat-flow] :is([data-variant=\"edit\"], [data-variant=\"write\"], [data-variant=\"bash\"], [data-variant=\"others\"], [data-tool=\"read_image\"], [data-tool=\"ops_read_image\"])[data-tool] [data-disclosure-row] > :first-child > *,\nbody[data-dsc-codex-body] [data-chat-flow] [data-sample=\"bash\"] > span:first-child > * { visibility: hidden; }\nbody[data-dsc-codex-body] :is([data-process-activity=\"commands\"], [data-process-activity=\"edit\"], [data-process-activity=\"write\"], [data-process-activity=\"tools\"], [data-process-activity=\"readImage\"]) [data-step-process-icon]::before,\nbody[data-dsc-codex-body] [data-chat-flow] :is([data-variant=\"edit\"], [data-variant=\"write\"], [data-variant=\"bash\"], [data-variant=\"others\"], [data-tool=\"read_image\"], [data-tool=\"ops_read_image\"])[data-tool] [data-disclosure-row] > :first-child::before,\nbody[data-dsc-codex-body] [data-chat-flow] [data-sample=\"bash\"] > span:first-child::before { content: ''; position: absolute; inset: 0; background: currentColor; mask: var(--dsc-body-icon) center / 16px 16px no-repeat; }\n/* 原生前导箭头移至右侧；只在悬停或键盘焦点时显示，点击展开后移出也隐藏。 */\nbody[data-dsc-codex-body] [data-chat-flow] [data-tool] [data-disclosure-row] > :first-child > svg { display: none; }\nbody[data-dsc-codex-body] [data-chat-flow] [data-tool] [data-disclosure-row] > :first-child > span:first-child { opacity: 1 !important; transform: none !important; }\nbody[data-dsc-codex-body] [data-chat-flow] :is([data-tool], [data-variant=\"think\"]) [data-disclosure-row][data-expandable],\nbody[data-dsc-codex-body] [data-chat-flow] [data-sample=\"bash\"][data-expandable] { position: relative; padding-right: 18px; }\nbody[data-dsc-codex-body] [data-chat-flow] :is([data-tool], [data-variant=\"think\"]) [data-disclosure-row][data-expandable]::after,\nbody[data-dsc-codex-body] [data-chat-flow] [data-sample=\"bash\"][data-expandable]::after { content: ''; position: absolute; right: 3px; top: 8px; width: 5px; height: 5px; border-right: 1px solid currentColor; border-bottom: 1px solid currentColor; transform: rotate(45deg); opacity: 0; transition: transform 160ms ease, opacity 120ms ease; }\nbody[data-dsc-codex-body] [data-chat-flow] :is([data-tool], [data-variant=\"think\"]) [data-disclosure-row][data-expandable]:is(:hover, :focus-visible, :has(:focus-visible))::after,\nbody[data-dsc-codex-body] [data-chat-flow] [data-sample=\"bash\"][data-expandable]:is(:hover, :focus-visible, :has(:focus-visible))::after { opacity: 1; }\nbody[data-dsc-codex-body] [data-chat-flow] :is([data-tool], [data-variant=\"think\"]) [data-disclosure-row][data-expandable][aria-expanded=\"true\"]::after,\nbody[data-dsc-codex-body] [data-chat-flow] [data-sample=\"bash\"][data-expandable][aria-expanded=\"true\"]::after { transform: rotate(225deg); }\n/* 沿用原生 TextShimmer 的无障碍隐藏副本，只重设灰色高光的扫过方式。 */\nbody[data-dsc-codex-body] [data-chat-flow] [data-shimmer] > [aria-hidden=\"true\"] { position: absolute; inset: 0; overflow: hidden; pointer-events: none; mask: none; }\nbody[data-dsc-codex-body] [data-chat-flow] [data-shimmer] > [aria-hidden=\"true\"] > span { position: absolute; inset: 0; width: auto; color: var(--dsc-body-shimmer); transform: none; mask-image: linear-gradient(105deg, transparent 42%, #000 50%, transparent 58%); mask-size: 250% 100%; animation: dsc-body-light 2s linear infinite; }\nbody[data-dsc-codex-body] [data-chat-flow] [data-shimmer] > [aria-hidden=\"true\"] > span > span { transform: none; animation: none; }\nbody[data-dsc-codex-body] [data-process-activity][aria-expanded=\"true\"] > [data-shimmer]:not([data-dsc-body-tool-intro=\"entering\"]) > [aria-hidden=\"true\"] { display: none; }\n@keyframes dsc-body-light { from { mask-position: 130% 0; } to { mask-position: -30% 0; } }\n@keyframes dsc-body-thinking { from { background-position: 130% 0; } to { background-position: -30% 0; } }\n/* 通用披露保持原淡入，命令组和工具详情的展开由正文组件按实际高度执行。 */\nbody[data-dsc-codex-body] [data-chat-flow] [data-disclosure-header]:not([data-tool] *) + * { animation: dsc-body-reveal 180ms cubic-bezier(.2,.8,.2,1) both; }\n@keyframes dsc-body-reveal { from { opacity: 0; transform: translateY(-3px); } to { opacity: 1; transform: translateY(0); } }\n/* 只在工具标题的宿主高光副本上移动固定渐变，图标、箭头、详情和布局保持原位。 */\nbody[data-dsc-codex-body] [data-chat-flow] :is([data-tool] [data-disclosure-row], [data-sample=\"bash\"], [data-process-activity]:not([data-process-activity=\"thinking\"])) > [data-shimmer]:not([data-dsc-body-tool-intro=\"entering\"]) > [aria-hidden=\"true\"] > span {\n  mask-image: linear-gradient(90deg, transparent 75%, #000 96%, transparent 100%);\n  mask-size: 100% 100%;\n  animation: dsc-body-tool-sweep 4s linear var(--dsc-body-tool-sweep-delay, 0s) infinite backwards;\n}\nbody[data-dsc-codex-body] [data-chat-flow] :is([data-tool] [data-disclosure-row], [data-sample=\"bash\"], [data-process-activity]:not([data-process-activity=\"thinking\"])) > [data-shimmer]:not([data-dsc-body-tool-intro=\"entering\"]) > [aria-hidden=\"true\"] > span > span {\n  animation: dsc-body-tool-highlight 4s linear var(--dsc-body-tool-sweep-delay, 0s) infinite backwards;\n}\nbody[data-dsc-codex-body] [data-shimmer][data-dsc-body-tool-intro=\"shown\"] { --dsc-body-tool-sweep-delay: 3100ms; }\n/* 首显的文字柔边和高光共用同一条时间线，亮带前方的文字保持隐藏。 */\nbody[data-dsc-codex-body] [data-chat-flow] [data-shimmer][data-dsc-body-tool-intro=\"entering\"],\nbody[data-dsc-codex-body] [data-chat-flow] [data-shimmer][data-dsc-body-tool-intro=\"entering\"] > [aria-hidden=\"true\"] > span {\n  mask-size: 230% 100%;\n  mask-repeat: no-repeat;\n  animation: dsc-body-tool-entrance 900ms linear both;\n}\nbody[data-dsc-codex-body] [data-chat-flow] [data-shimmer][data-dsc-body-tool-intro=\"entering\"] {\n  mask-image: linear-gradient(90deg, #000 49%, transparent 50.5%);\n}\nbody[data-dsc-codex-body] [data-chat-flow] [data-shimmer][data-dsc-body-tool-intro=\"entering\"] > [aria-hidden=\"true\"] > span {\n  mask-image: linear-gradient(90deg, transparent 43.5%, #000 48.4%, transparent 50.5%);\n}\nbody[data-dsc-codex-body] [data-chat-flow] [data-shimmer][data-dsc-body-tool-intro=\"entering\"] > [aria-hidden=\"true\"] > span > span {\n  animation: none;\n}\n@keyframes dsc-body-tool-entrance {\n  from { mask-position: 100% 0; }\n  to { mask-position: 0% 0; }\n}\n@keyframes dsc-body-tool-sweep {\n  from { transform: translateX(-100%); }\n  22.5%, to { transform: translateX(25%); }\n}\n@keyframes dsc-body-tool-highlight {\n  from { transform: translateX(100%); }\n  22.5%, to { transform: translateX(-25%); }\n}\n@media (prefers-reduced-motion: reduce) {\n  body[data-dsc-codex-body] [data-chat-flow] [data-shimmer][data-dsc-body-tool-intro=\"entering\"] { animation: none; mask-image: none; }\n}\n/* 正文流式平滑：脚本把正文容器裁到光标所在行，只露出已揭示的部分。 */\nbody[data-dsc-codex-body] .dsc-body-smooth-clip { position: relative; overflow: hidden; overflow-anchor: none; }\n/* 容器整体裁剪时子块保持自然高度，避免被 flex 收缩压扁或改变换行。 */\nbody[data-dsc-codex-body] .dsc-body-smooth-clip > * { flex: 0 0 auto; }\n/* 代码块与无法逐字定位的媒体降级为整块淡入。 */\nbody[data-dsc-codex-body] .dsc-body-smooth-fade { animation: dsc-body-smooth-in 200ms cubic-bezier(.2,.8,.2,1) both; }\n@keyframes dsc-body-smooth-in { from { opacity: 0; } to { opacity: 1; } }\n/* 柔边留在正文内部，自动随宿主尾随滚动；祖先滚动区负责裁剪。 */\nbody[data-dsc-codex-body] .dsc-body-edge-viewport {\n  position: absolute;\n  left: 0;\n  top: 0;\n  width: 100%;\n  height: 0;\n  z-index: 1;\n  pointer-events: none;\n  overflow: hidden;\n}\nbody[data-dsc-codex-body] .dsc-body-edge {\n  position: absolute;\n  left: 0;\n  top: 0;\n  width: 100%;\n  height: 100%;\n  opacity: 0;\n  will-change: transform;\n  border-radius: 2px;\n  background: none;\n  -webkit-mask-image: linear-gradient(90deg, transparent 0, #000 14px);\n  mask-image: linear-gradient(90deg, transparent 0, #000 14px);\n}\n/* 读者自己发出的长消息：只限制气泡自身高度，气泡后的按钮负责恢复全文。 */\nbody[data-dsc-codex-body] [data-dsc-body-message-fold=\"collapsed\"] {\n  box-sizing: border-box;\n  max-height: var(--dsc-body-message-fold-cap);\n  overflow: hidden;\n  -webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - var(--dsc-body-message-fold-fade)), transparent 100%);\n  mask-image: linear-gradient(to bottom, #000 calc(100% - var(--dsc-body-message-fold-fade)), transparent 100%);\n}\n/* 折叠按钮属于正文插件而不是宿主消息控件；背景、字色和焦点环沿用宿主 token。 */\nbody[data-dsc-codex-body] .dsc-body-message-fold-toggle {\n  display: block;\n  margin: 2px 0 0 auto;\n  padding: 2px 8px;\n  border: 0;\n  border-radius: 7px;\n  background: transparent;\n  color: var(--dsw-alias-label-secondary, var(--dsc-body-muted));\n  font: inherit;\n  font-size: 13px;\n  line-height: 20px;\n  cursor: pointer;\n}\nbody[data-dsc-codex-body] .dsc-body-message-fold-toggle:hover {\n  background: var(--dsw-alias-interactive-bg-hover, #ffffff12);\n  color: var(--dsw-alias-label-primary, var(--dsc-body-shimmer));\n}\nbody[data-dsc-codex-body] .dsc-body-message-fold-toggle:focus-visible {\n  outline: 2px solid var(--dsw-alias-brand-primary, #0285ff);\n  outline-offset: 2px;\n}\n@media (prefers-reduced-motion: reduce) {\n  body[data-dsc-codex-body] [data-chat-flow] [data-shimmer] > [aria-hidden=\"true\"] { display: none; }\n  body[data-dsc-codex-body] [data-process-activity=\"thinking\"]:has(> [data-shimmer]) > [data-shimmer] > :first-child > :first-child[data-dsc-body-thinking-detail]::before {\n    animation: none !important;\n    color: var(--dsc-body-running) !important;\n    background: none !important;\n  }\n  body[data-dsc-codex-body] [data-chat-flow] [data-disclosure-header]:not([data-tool] *) + * { animation: none !important; }\n  body[data-dsc-codex-body] .dsc-body-smooth-fade { animation: none !important; }\n  body[data-dsc-codex-body] .dsc-body-turn__label svg,\n  body[data-dsc-codex-body] [data-step-process-chevron],\n  body[data-dsc-codex-body] [data-chat-flow] [aria-expanded]::after { transition: none; }\n}\n\n/* 主会话正文表面：保留行盒、工具栏和嵌入会话的宿主行为。 */\nbody[data-dsh-codex-style][data-dsc-codex-body]\n  [data-slot=\"main.conversation\"] > [data-phase=\"active\"] > [data-conversation-content][data-content-phase=\"active\"] {\n  --dsc-conversation-card-radius: var(--cx-radius-2xl, 16px);\n}\n@supports (corner-shape: superellipse(1.5)) {\n  body[data-dsh-codex-style][data-dsc-codex-body]\n    [data-slot=\"main.conversation\"] > [data-phase=\"active\"] > [data-conversation-content][data-content-phase=\"active\"] {\n    --dsc-conversation-card-radius: calc(var(--cx-radius-2xl, 16px) * 1.25);\n  }\n}\nbody[data-dsh-codex-style][data-dsc-codex-body]\n  [data-slot=\"main.conversation\"] > [data-phase=\"active\"] > [data-conversation-content][data-content-phase=\"active\"]\n  [data-chat-group-part=\"response\"] code:not(pre *, .md-code-block *, [data-conversation-content] [data-conversation-content] *) {\n  border-color: transparent;\n  border-radius: var(--cx-radius-xs, 4px);\n}\nbody[data-dsh-codex-style][data-dsc-codex-body]\n  [data-slot=\"main.conversation\"] > [data-phase=\"active\"] > [data-conversation-content][data-content-phase=\"active\"]\n  :is([data-message-bubble], [data-chat-group-part=\"response\"] .md-code-block:has(> [data-code-block-content]):has(> * > [data-code-block-banner])):not([data-conversation-content] [data-conversation-content] *) {\n  border-radius: var(--dsc-conversation-card-radius);\n}\nbody[data-dsh-codex-style][data-dsc-codex-body]\n  [data-slot=\"main.conversation\"] > [data-phase=\"active\"] > [data-conversation-content][data-content-phase=\"active\"]\n  [data-chat-group-part=\"response\"] .md-code-block:has(> [data-code-block-content]):has(> * > [data-code-block-banner]):not([data-conversation-content] [data-conversation-content] *) {\n  --dsl-code-block-border-radius: var(--dsc-conversation-card-radius);\n}\n";
    const HEADER_CSS_TEXT = "/* 标题/打开方式在上层，模式/智能体/后台任务与视图切换在下层。\n   display:contents 只改变排版，原 DOM、原按钮回调及菜单所有权不变。 */\n/* The header grid centers the folder mark and title in row 1, and the preset/task/agent\n   actions beside the view switch in row 2. */\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-conversation-header] { display: grid; grid-template-columns: auto minmax(0, 1fr) 120px 28px; align-items: center; gap: 4px 8px; min-height: 44px; padding: 6px 14px; container-type: inline-size; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-conversation-header] [data-conversation-header-leading] { grid-area: 1 / 1; display: flex; align-items: center; justify-content: flex-start; min-width: 0; gap: 2px; }\n/* Let the title cluster's children participate in the header grid: crumbs stay in row 1,\n   while the preset/task/agent actions join the view switch in row 2. */\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-conversation-header] [data-dsc-header-title-row] { grid-area: 1 / 2; display: contents; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-conversation-header] [data-dsc-header-title-cluster] { display: contents; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-conversation-header-leading] .dsc-workspace-mark { width: 22px; height: 22px; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-conversation-header-leading] .dsc-workspace-mark > .dsc-site-icon svg { display: block; width: var(--cx-icon-sm, 16px); height: var(--cx-icon-sm, 16px); transform: translateY(0.5px); }\n/* 当前会话标题灰度：宿主给标题 span 单独设色，需同时命中标题文本与容器；\n   祖先面包屑按钮、操作与视图滑块保留宿主颜色。 */\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-title],\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-title] > span:first-child { color: #dfdfdf; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-title] > span:first-child { font-weight: 600; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-navigation] { grid-area: auto; display: flex; align-items: center; justify-content: flex-start; flex-wrap: wrap; min-width: 0; max-width: 100%; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-navigation] > span,\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-navigation] > span > :is(span, button) { max-width: 100%; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-actions] { grid-area: 2 / 1 / auto / 3; flex-wrap: wrap; min-width: 0; max-width: 100%; gap: 4px 8px; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-actions] { font-size: 14px; line-height: 20px; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-actions] button,\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-actions] [data-slot] > * { font-size: 14px; line-height: 20px; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-actions] > :not([data-slot]),\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-actions] > [data-slot] > * { flex: none; max-width: 100%; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-actions] button { white-space: nowrap; }\n/* 宿主窄容器规则会隐藏这些文字；这里为独立操作行保留完整标签。 */\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-actions] span[title] { display: inline-flex; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-actions] [data-team-action] button > span { display: inline; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-utilities] { grid-area: 1 / 3; justify-content: flex-end; flex-wrap: wrap; min-width: 0; max-width: 120px; gap: 4px 6px; margin: 0; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-open-in-app] { order: 100; flex: none; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-corner] { grid-area: 1 / 4; min-width: 28px; margin: 0; }\n/* 宿主按 (行宽 - 48) / 120 估算可见视图数。行宽由脚本写入可用空间，\n   不再固定 288px；胶囊随可见标签自然收窄/加宽，白色滑块用实测几何定位。\n   行本身保持透明且不接收点击，只有胶囊和更多按钮可交互。 */\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-view-row] { grid-area: 2 / 3 / auto / 5; justify-self: end; display: flex; flex-wrap: nowrap; align-items: center; justify-content: flex-end; gap: 6px; width: var(--dsc-view-row-width, 100%); max-width: none; min-width: 0; margin: 0; padding: 0; pointer-events: none; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-views-own-row] [data-dsc-header-view-row] { grid-area: 3 / 1 / auto / -1; width: 100%; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-view-row] > * { pointer-events: auto; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-view-row] > [data-dsc-session-summary-trigger] { order: 1; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-view-row] [data-dsc-view-switch] { order: 0; flex: 0 1 auto; width: auto; max-width: var(--dsc-view-max-width, 100%); margin: 0; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-view-switch] { grid-area: 2 / 3 / auto / 5; justify-self: end; box-sizing: border-box; display: flex; flex: 0 1 auto; flex-wrap: nowrap; align-items: stretch; gap: 0; width: auto; max-width: var(--dsc-view-max-width, 100%); height: 28px; min-height: 28px; min-width: 0; margin: 0; padding: 4px; border: 0; border-radius: 999px; corner-shape: round; background: #181818; box-shadow: 0 1px 3px #00000040; position: relative; isolation: isolate; -webkit-app-region: no-drag; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-view-switch]::before { content: ''; position: absolute; z-index: 0; top: 4px; bottom: 4px; left: 0; width: var(--dsc-view-width, 0px); border-radius: 999px; corner-shape: round; background: #dfdfdf; opacity: var(--dsc-view-active, 1); transform: translateX(var(--dsc-view-left, 3px)); pointer-events: none; transition: transform 180ms var(--cx-ease-out), opacity 120ms ease; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-view-switch] > [role=\"tab\"] { box-sizing: border-box; flex: 0 1 auto; min-width: 0; max-width: 100%; min-height: 0; height: 20px; margin: 0; padding: 0 8px; border: 0; border-radius: 999px; corner-shape: round; color: #aaa; background: transparent; font: 500 14px/20px var(--cx-font-sans); text-align: center; white-space: nowrap; position: relative; z-index: 1; transition: color 150ms ease; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-view-switch] > [role=\"tab\"] > span { display: block; max-width: 88px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-view-switch] > [role=\"tab\"]::after { display: none; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-view-switch] > [role=\"tab\"][aria-selected=\"true\"] { color: #242424; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-view-switch] > [role=\"tab\"]:first-child[aria-selected=\"false\"] { color: #dfdfdf; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-view-switch] > [role=\"tab\"][aria-selected=\"false\"]:hover { color: #dfdfdf; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-view-switch] > [role=\"tab\"]:focus-visible { outline: 1px solid #aaa; outline-offset: 1px; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-view-row] button[aria-haspopup=\"menu\"] { width: 24px; height: 28px; min-height: 28px; padding: 0; margin: 0; position: relative; }\n/* 视图目录使用四格图标，和右上方会话日志/反馈的三点菜单区分。 */\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-view-row] button[aria-haspopup=\"menu\"] > svg { visibility: hidden; }\nbody[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-view-row] button[aria-haspopup=\"menu\"]::before { content: ''; position: absolute; width: 14px; height: 14px; left: 5px; top: 7px; background: currentColor; mask: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='black' stroke-width='1.2'%3E%3Crect x='1.5' y='1.5' width='5' height='5' rx='1'/%3E%3Crect x='9.5' y='1.5' width='5' height='5' rx='1'/%3E%3Crect x='1.5' y='9.5' width='5' height='5' rx='1'/%3E%3Crect x='9.5' y='9.5' width='5' height='5' rx='1'/%3E%3C/svg%3E\") center / contain no-repeat; pointer-events: none; }\n@container (max-width: 640px) {\n  body[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-actions] { grid-column: 1 / 3; }\n  body[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-header-view-row] { grid-area: 3 / 1 / auto / -1; width: 100%; }\n}\n@media (prefers-reduced-motion: reduce) {\n  body[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-view-switch]::before, body[data-dsh-codex-style][data-dsc-codex-header] [data-dsc-view-switch] > [role=\"tab\"] { transition: none; }\n}\n\n/* 浅色下保留顶部布局、选中滑块与原生操作，只换颜色。 */\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"][data-dsc-codex-header] [data-dsc-header-title],\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"][data-dsc-codex-header] [data-dsc-header-title] > span:first-child { color: #303030; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"][data-dsc-codex-header] [data-dsc-header-title] > span:first-child { font-weight: 600; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"][data-dsc-codex-header] [data-dsc-view-switch] { background: #f3f3f3; box-shadow: 0 1px 3px #00000014; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"][data-dsc-codex-header] [data-dsc-view-switch]::before { background: #fff; box-shadow: 0 1px 3px #00000014; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"][data-dsc-codex-header] [data-dsc-view-switch] > [role=\"tab\"] { color: #898989; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"][data-dsc-codex-header] [data-dsc-view-switch] > [role=\"tab\"][aria-selected=\"true\"],\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"][data-dsc-codex-header] [data-dsc-view-switch] > [role=\"tab\"]:first-child[aria-selected=\"false\"],\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"][data-dsc-codex-header] [data-dsc-view-switch] > [role=\"tab\"][aria-selected=\"false\"]:hover { color: #303030; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"][data-dsc-codex-header] [data-dsc-view-switch] > [role=\"tab\"]:focus-visible { outline-color: #2b68cb; }\n\n/* 主会话顶部只保留画布柔边；不接管滚动、标题或视图状态。 */\nbody[data-dsh-codex-style][data-dsc-codex-header]\n  [data-slot=\"main.conversation\"] > [data-phase=\"active\"] > [data-slot=\"conversation.header\"]\n  > header[data-window-drag]:has(> [data-conversation-header-leading]) {\n  border-bottom-color: transparent;\n}\nbody[data-dsh-codex-style][data-dsc-codex-header]\n  [data-slot=\"main.conversation\"] > [data-phase=\"active\"]\n  > [data-conversation-content][data-content-phase=\"active\"]:has(\n    [data-conversation-scroll] > [data-slot=\"conversation.session\"] [data-slot=\"conversation.view\"]\n    [data-chat-flow]:not([data-conversation-content] [data-conversation-content] *)\n  )::before {\n  content: '';\n  position: absolute;\n  inset: 0 0 auto;\n  height: var(--cx-space-4, 16px);\n  z-index: 1;\n  pointer-events: none;\n  background: linear-gradient(to bottom, var(--dsw-alias-bg-base, var(--cx-surface)), transparent);\n}\n";
    const NAVIGATION_CSS_TEXT = "/* 页面前进后退：只在导航组件启用时生效；关闭后侧栏按钮回到原位置与尺寸。 */\nbody[data-dsc-codex-navigation] {\n  --dsc-navigation-native-shift: 68px;\n  /* 宿主 Windows 捕获菜单由 preload 按 left: var(--dsh-windows-menu-start, 48px) 定位。\n     收起态宿主会把它抬到 84px 给原生新建会话键让位，但本插件收起态用自有 rail，那个键不可见。\n     两态统一按“展开默认 48px + 位移”定位，菜单始终紧接折叠键右缘 8px。 */\n  --dsh-windows-menu-start: calc(48px + var(--dsc-navigation-native-shift));\n}\n\n/* 后退 / 前进：两个 32px 按钮，left 8，gap 2；中心约 24 / 58。 */\nbody[data-dsc-codex-navigation] .dsc-nav-controls {\n  position: fixed;\n  top: 4px;\n  left: 8px;\n  z-index: 36;\n  display: flex;\n  align-items: center;\n  gap: 2px;\n  -webkit-app-region: no-drag;\n}\n\n.dsc-nav-controls .dsc-nav-button {\n  box-sizing: border-box;\n  width: 32px;\n  height: 32px;\n  display: grid;\n  place-items: center;\n  padding: 0;\n  border: 0;\n  border-radius: 8px;\n  background: transparent;\n  color: #8f8f8f;\n  cursor: default;\n  -webkit-app-region: no-drag;\n  transition: background-color 120ms ease, color 120ms ease;\n}\n\n.dsc-nav-controls .dsc-nav-button[aria-disabled='true'] {\n  color: #535353;\n}\n\n.dsc-nav-controls .dsc-nav-button:not([aria-disabled='true']) {\n  cursor: pointer;\n}\n\n.dsc-nav-controls .dsc-nav-button:not([aria-disabled='true']):hover,\n.dsc-nav-controls .dsc-nav-button:not([aria-disabled='true']):focus-visible {\n  background: #ffffff14;\n  color: #b4b4b4;\n}\n\n.dsc-nav-controls .dsc-nav-button:focus-visible {\n  outline: 1px solid #ffffff40;\n  outline-offset: -1px;\n}\n\n/* 复用的侧栏按钮移到第三位：中心约 92；内部按钮同步 32px / 8px 圆角。 */\nbody[data-dsc-codex-navigation] .dsc-window-sidebar-toggle {\n  top: 4px;\n  left: 76px;\n}\n\nbody[data-dsc-codex-navigation] .dsc-window-sidebar-toggle .dsc-icon-button {\n  width: 32px;\n  height: 32px;\n  border-radius: 8px;\n}\n\n/* 悬停/键盘聚焦提示：深灰圆角；portal 到 body 且高于标题栏拖拽区。 */\n.dsc-nav-tooltip {\n  position: fixed;\n  z-index: 10002;\n  display: flex;\n  align-items: center;\n  gap: 2px;\n  max-width: calc(100vw - 16px);\n  padding: 6px 10px;\n  border-radius: 12px;\n  background: #303030;\n  color: #e8e8e8;\n  font-size: 13px;\n  line-height: 18px;\n  white-space: nowrap;\n  box-shadow: var(--cx-shadow-md, 0 2px 4px -1px #00000014);\n  pointer-events: none;\n  -webkit-app-region: no-drag;\n}\n\n.dsc-nav-tooltip__keys {\n  display: inline-flex;\n  align-items: center;\n  gap: 2px;\n  margin-left: 8px;\n}\n\n.dsc-nav-tooltip__key {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  min-width: 18px;\n  height: 18px;\n  padding: 0 5px;\n  border-radius: 6px;\n  background: #505050;\n  color: #ededed;\n  font-size: 11px;\n  line-height: 18px;\n}\n\n.dsc-nav-tooltip__plus {\n  padding: 0 1px;\n  color: #8a8a8a;\n  font-size: 11px;\n  line-height: 18px;\n}\n\n/* 原生固定按钮右移：只标记最小宿主按钮；右上窗口按钮与标题栏拖拽区不移动。 */\nbody[data-dsc-codex-navigation] [data-dsc-navigation-native-shift] {\n  transform: translateX(var(--dsc-navigation-native-shift));\n}\n\n/* 自绘侧栏按钮覆盖原生旧位置；原生切换键隐藏，避免两套按钮露出或重叠。 */\nbody[data-dsc-codex-navigation] [data-dsc-navigation-native-toggle] {\n  visibility: hidden !important;\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .dsc-nav-controls .dsc-nav-button {\n    transition: none;\n  }\n}\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-nav-controls .dsc-nav-button { color: #898989; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-nav-controls .dsc-nav-button[aria-disabled='true'] { color: #c1c1c1; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-nav-controls .dsc-nav-button:not([aria-disabled='true']):hover,\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-nav-controls .dsc-nav-button:not([aria-disabled='true']):focus-visible { background: #0000000d; color: #303030; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-nav-controls .dsc-nav-button:focus-visible { outline-color: #2b68cb; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-nav-tooltip { background: #0d0d0d; color: #fff; }\n";
    const IMAGE_ANNOTATIONS_CSS_TEXT = "/* 图片批注：仅作用于自有 .dsc-ia-* 结构，不修改宿主令牌与布局。\n   尺寸依据本轮视觉规范（30px 点、294px 弹层、44px 工具条、32x192 笔宽滑条）。 */\n\n.dsc-ia-root {\n  --dsc-ia-surface-fill: #2d2d2d;\n  --dsc-ia-surface-edge: #ffffff14;\n  --dsc-ia-titlebar-inset: 0px;\n  position: fixed;\n  inset: 0;\n  z-index: 2147482000;\n  display: flex;\n  flex-direction: column;\n  color: #fff;\n  font: 14px/20px \"Segoe UI\", \"Microsoft YaHei\", sans-serif;\n  background: rgba(0, 0, 0, 0.65);\n  -webkit-backdrop-filter: blur(2px);\n  backdrop-filter: blur(2px);\n  outline: none;\n  overscroll-behavior: contain;\n}\n\n/* 只继承字体族：不能用 font/color 简写继承盖过浅色按钮上的显式深色文字。 */\n.dsc-ia-root button {\n  font-family: inherit;\n}\n\n.dsc-ia-backdrop {\n  position: absolute;\n  inset: 0;\n  pointer-events: none;\n}\n\n/* 顶部动作条：图片名、缩放、适应、下载、关闭。 */\n.dsc-ia-top {\n  position: absolute;\n  top: var(--dsc-ia-titlebar-inset);\n  left: 0;\n  right: 0;\n  z-index: 6;\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 16px;\n  min-height: 52px;\n  padding: 8px 16px;\n  box-sizing: border-box;\n  background: linear-gradient(rgba(0, 0, 0, 0.5), rgba(0, 0, 0, 0));\n  pointer-events: none;\n}\n\n.dsc-ia-top > * {\n  pointer-events: auto;\n}\n\n/* Windows 自绘标题栏的最小化/最大化/关闭键固定在右上角并压在页面之上；\n   顶部动作条整体下移到标题栏以下，避免图片的关闭键被窗口关闭键遮住。 */\nhtml[data-windows-titlebar] .dsc-ia-root {\n  --dsc-ia-titlebar-inset: 36px;\n}\n\n.dsc-ia-title {\n  display: flex;\n  align-items: baseline;\n  gap: 8px;\n  min-width: 0;\n  color: var(--cx-text, #e6e6e6);\n}\n\n.dsc-ia-title-name {\n  max-width: 46vw;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n  font-size: 13px;\n  line-height: 20px;\n}\n\n.dsc-ia-title-index {\n  flex: none;\n  color: var(--cx-text-2, #989898);\n  font-size: 12px;\n}\n\n.dsc-ia-actions {\n  display: flex;\n  align-items: center;\n  gap: 4px;\n  flex: none;\n}\n\n.dsc-ia-action {\n  display: inline-flex;\n  align-items: center;\n  gap: 4px;\n  min-width: 32px;\n  height: 32px;\n  padding: 0 8px;\n  border: 0;\n  border-radius: 8px;\n  corner-shape: round;\n  background: var(--cx-window-secondary-fill, rgba(24, 24, 24, 0.62));\n  color: var(--cx-text, #dfdfdf);\n  box-shadow: inset 0 0 0 .5px var(--cx-overlay-edge, transparent);\n  font-size: 13px;\n  cursor: pointer;\n  transition: background-color 120ms ease, color 120ms ease;\n}\n\n.dsc-ia-action:hover {\n  background: var(--cx-window-secondary-hover, rgba(255, 255, 255, 0.14));\n}\n\n.dsc-ia-action:focus-visible,\n.dsc-ia-tool:focus-visible,\n.dsc-ia-toolbar-button:focus-visible,\n.dsc-ia-primary:focus-visible,\n.dsc-ia-nav:focus-visible,\n.dsc-ia-popup button:focus-visible,\n.dsc-ia-pill button:focus-visible,\n.dsc-ia-grip:focus-visible {\n  outline: 2px solid rgba(255, 255, 255, 0.55);\n  outline-offset: 1px;\n}\n\n.dsc-ia-zoom-wrap {\n  position: relative;\n  display: inline-flex;\n}\n\n/* 舞台：图片居中 contain，可平移；点与 SVG 覆盖在图片内容 rect 上。 */\n.dsc-ia-stage {\n  position: absolute;\n  inset: 0;\n  z-index: 1;\n  overflow: hidden;\n  touch-action: none;\n}\n\n.dsc-ia-canvas {\n  position: absolute;\n  left: 50%;\n  top: 50%;\n  transform-origin: center center;\n  will-change: transform;\n}\n\n.dsc-ia-image {\n  display: block;\n  width: 100%;\n  height: 100%;\n  object-fit: contain;\n  user-select: none;\n  -webkit-user-drag: none;\n  border: 1px solid rgba(255, 255, 255, 0.14);\n  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.5);\n  background: #111;\n  box-sizing: border-box;\n}\n\n.dsc-ia-image:focus-visible {\n  outline: 2px solid rgba(255, 255, 255, 0.55);\n  outline-offset: 3px;\n}\n\n/* 评论编号点：30px，蓝色水滴（左下角 3px），缩放时反向补偿保持视觉大小。 */\n.dsc-ia-dots {\n  position: absolute;\n  inset: 0;\n}\n\n.dsc-ia-dot {\n  position: absolute;\n  z-index: 2;\n  width: 30px;\n  height: 30px;\n  padding: 0;\n  border: 1px solid rgba(255, 255, 255, 0.35);\n  border-radius: 50% 50% 50% 3px;\n  background: #8bc3fe;\n  color: #fff;\n  cursor: pointer;\n  box-sizing: border-box;\n  transform: translate(-50%, -50%) scale(var(--dsc-ia-dot-scale, 1));\n  transform-origin: center center;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  transition: transform 120ms ease, border-color 120ms ease;\n}\n\n.dsc-ia-dot-label {\n  font-size: 11px;\n  font-weight: 700;\n  line-height: 1;\n}\n\n.dsc-ia-dot.is-draft {\n  pointer-events: none;\n  cursor: default;\n}\n\n.dsc-ia-dot:hover,\n.dsc-ia-dot.is-active {\n  border-color: #fff;\n  transform: translate(-50%, -50%) scale(calc(var(--dsc-ia-dot-scale, 1) * 1.05));\n}\n\n.dsc-ia-cursor-dot {\n  position: absolute;\n  z-index: 1;\n  width: 30px;\n  height: 30px;\n  border-radius: 50% 50% 50% 3px;\n  background: #8bc3fe;\n  opacity: 0.55;\n  pointer-events: none;\n  transform: translate(-50%, -50%) scale(var(--dsc-ia-dot-scale, 1));\n  transform-origin: center center;\n}\n\n/* 手绘 SVG */\n.dsc-ia-marks {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  height: 100%;\n  overflow: visible;\n  touch-action: none;\n  cursor: crosshair;\n}\n\n.dsc-ia-marks[data-tool=\"select\"] {\n  cursor: default;\n}\n\n.dsc-ia-marks[data-tool=\"eraser\"] {\n  cursor: cell;\n}\n\n.dsc-ia-marks[data-tool=\"text\"] {\n  cursor: text;\n}\n\n.dsc-ia-marks[data-tool=\"preview\"] {\n  cursor: default;\n}\n\n.dsc-ia-marks .dsc-ia-mark {\n  pointer-events: none;\n}\n\n.dsc-ia-marks[data-tool=\"select\"] .dsc-ia-mark,\n.dsc-ia-marks[data-tool=\"eraser\"] .dsc-ia-mark {\n  pointer-events: auto;\n  cursor: move;\n}\n\n.dsc-ia-marks[data-tool=\"eraser\"] .dsc-ia-mark {\n  cursor: cell;\n}\n\n.dsc-ia-selection {\n  pointer-events: none;\n}\n\n/* 左右切图 */\n.dsc-ia-nav {\n  position: absolute;\n  top: 50%;\n  z-index: 6;\n  width: 40px;\n  height: 40px;\n  padding: 0;\n  border: 1px solid rgba(255, 255, 255, 0.12);\n  border-radius: 50%;\n  background: rgba(0, 0, 0, 0.45);\n  color: #fff;\n  cursor: pointer;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  transform: translateY(-50%);\n  transition: background-color 120ms ease;\n}\n\n.dsc-ia-nav:hover {\n  background: rgba(255, 255, 255, 0.16);\n}\n\n.dsc-ia-nav:disabled {\n  opacity: 0.3;\n  cursor: default;\n}\n\n.dsc-ia-nav-prev {\n  left: 20px;\n}\n\n.dsc-ia-nav-next {\n  right: 20px;\n}\n\n/* 预览态底部浮动工具条（标注 / 添加评论） */\n.dsc-ia-toolbar {\n  position: absolute;\n  left: 50%;\n  bottom: 24px;\n  z-index: 6;\n  display: flex;\n  align-items: center;\n  gap: 2px;\n  height: 48px;\n  padding: 2px;\n  box-sizing: border-box;\n  border: 1px solid var(--cx-overlay-edge, rgba(255, 255, 255, 0.1));\n  border-radius: 999px;\n  background: var(--cx-popover-fill, rgba(45, 45, 45, 0.95));\n  -webkit-backdrop-filter: blur(12px);\n  backdrop-filter: blur(12px);\n  box-shadow: var(--cx-shadow-lg, 0 10px 30px rgba(0, 0, 0, 0.45));\n  cursor: grab;\n  touch-action: none;\n}\n\n.dsc-ia-toolbar:active {\n  cursor: grabbing;\n}\n\n.dsc-ia-toolbar-button {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  height: 42px;\n  padding: 0 14px;\n  border: 0;\n  border-radius: 999px;\n  background: transparent;\n  color: #dfdfdf;\n  font-size: 13px;\n  cursor: pointer;\n  transition: background-color 120ms ease, color 120ms ease;\n}\n\n.dsc-ia-toolbar-button:hover {\n  background: rgba(255, 255, 255, 0.09);\n  color: #fff;\n}\n\n/* 评论态底部栏：拖拽柄 + 提示/计数 + 完成批注 + 关闭 */\n.dsc-ia-bottom {\n  position: absolute;\n  left: 50%;\n  bottom: 24px;\n  z-index: 6;\n  display: flex;\n  align-items: center;\n  gap: 2px;\n  height: 48px;\n  padding: 2px;\n  box-sizing: border-box;\n  border: 1px solid var(--cx-overlay-edge, rgba(255, 255, 255, 0.1));\n  border-radius: 999px;\n  background: var(--cx-popover-fill, rgba(45, 45, 45, 0.95));\n  -webkit-backdrop-filter: blur(12px);\n  backdrop-filter: blur(12px);\n  box-shadow: var(--cx-shadow-lg, 0 10px 30px rgba(0, 0, 0, 0.45));\n  touch-action: none;\n}\n\n.dsc-ia-grip {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 26px;\n  height: 40px;\n  padding: 0;\n  border: 0;\n  border-radius: 999px;\n  background: transparent;\n  color: #8f8f8f;\n  cursor: grab;\n}\n\n.dsc-ia-grip:active {\n  cursor: grabbing;\n}\n\n.dsc-ia-bottom-label {\n  padding: 0 10px;\n  color: var(--cx-text-2, #cfcfcf);\n  font-size: 13px;\n  white-space: nowrap;\n}\n\n.dsc-ia-primary {\n  height: 40px;\n  padding: 0 18px;\n  border: 0;\n  border-radius: 999px;\n  background: #0D0D0D;\n  color: #fff;\n  font-size: 13px;\n  font-weight: 600;\n  cursor: pointer;\n  transition: background-color 120ms ease;\n}\n\n.dsc-ia-primary:hover {\n  background: #303030;\n}\n\n/* 评论输入弹层：294x44 / 294x120 */\n.dsc-ia-popup {\n  position: fixed;\n  z-index: 8;\n  width: 294px;\n  box-sizing: border-box;\n  border: 0;\n  border-radius: 22px;\n  background: var(--cx-popover-fill, var(--dsc-ia-surface-fill, #2d2d2d));\n  box-shadow: 0 0 0 .5px var(--cx-overlay-edge, var(--dsc-ia-surface-edge, #ffffff14)),\n    var(--cx-shadow-xl, 0 8px 16px -4px #0000001f);\n  color: #fff;\n}\n\n.dsc-ia-popup.is-unpositioned,\n.dsc-ia-text-editor.is-unpositioned {\n  visibility: hidden;\n}\n\n.dsc-ia-popup.is-new {\n  display: flex;\n  align-items: center;\n  padding: 0 6px 0 16px;\n  height: 44px;\n}\n\n.dsc-ia-popup.is-edit {\n  display: flex;\n  flex-direction: column;\n  height: 120px;\n  padding: 8px 16px 0;\n}\n\n.dsc-ia-popup-input {\n  flex: 1;\n  min-width: 0;\n  border: 0;\n  outline: 0;\n  background: transparent;\n  color: #fff;\n  font: 14px/20px \"Segoe UI\", \"Microsoft YaHei\", sans-serif;\n}\n\n.dsc-ia-popup-input::placeholder {\n  color: #8d8d8d;\n}\n\n.dsc-ia-popup-textarea {\n  width: 100%;\n  height: auto;\n  padding: 0;\n  resize: none;\n  overflow: auto;\n}\n\n.dsc-ia-popup-actions {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  flex: none;\n  height: 48px;\n}\n\n.dsc-ia-popup-buttons {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n}\n\n.dsc-ia-popup-trash {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 32px;\n  height: 32px;\n  padding: 0;\n  border: 0;\n  border-radius: 999px;\n  background: transparent;\n  color: #bdbdbd;\n  cursor: pointer;\n}\n\n.dsc-ia-popup-trash:hover {\n  background: rgba(255, 255, 255, 0.08);\n  color: #ff6764;\n}\n\n.dsc-ia-popup-cancel {\n  height: 32px;\n  padding: 0 10px;\n  border: 0;\n  border-radius: 999px;\n  background: transparent;\n  color: #cfcfcf;\n  font-size: 13px;\n  cursor: pointer;\n}\n\n.dsc-ia-popup-cancel:hover {\n  background: rgba(255, 255, 255, 0.08);\n  color: #fff;\n}\n\n.dsc-ia-popup-save {\n  height: 32px;\n  padding: 0 16px;\n  border: 0;\n  border-radius: 999px;\n  background: #0D0D0D;\n  color: #fff;\n  font-size: 13px;\n  font-weight: 600;\n  cursor: pointer;\n}\n\n.dsc-ia-popup-save:hover {\n  background: #303030;\n}\n\n.dsc-ia-popup-save:disabled {\n  opacity: 0.4;\n  cursor: default;\n}\n\n.dsc-ia-popup-send {\n  flex: none;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 32px;\n  height: 32px;\n  padding: 0;\n  border: 0;\n  border-radius: 50%;\n  background: #0D0D0D;\n  color: #fff;\n  cursor: pointer;\n}\n\n.dsc-ia-popup-send:hover {\n  background: #303030;\n}\n\n/* 手绘文字的独立输入框 */\n.dsc-ia-text-editor {\n  position: fixed;\n  z-index: 8;\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  width: 240px;\n  height: 38px;\n  padding: 0 6px 0 12px;\n  box-sizing: border-box;\n  border: 0;\n  border-radius: 19px;\n  background: var(--cx-popover-fill, var(--dsc-ia-surface-fill, #2d2d2d));\n  box-shadow: 0 0 0 .5px var(--cx-overlay-edge, var(--dsc-ia-surface-edge, #ffffff14)),\n    var(--cx-shadow-xl, 0 8px 16px -4px #0000001f);\n}\n\n.dsc-ia-text-input {\n  flex: 1;\n  min-width: 0;\n  border: 0;\n  outline: 0;\n  background: transparent;\n  color: #fff;\n  font: 14px/20px \"Segoe UI\", \"Microsoft YaHei\", sans-serif;\n}\n\n.dsc-ia-text-input::placeholder {\n  color: #8d8d8d;\n}\n\n.dsc-ia-text-actions {\n  display: flex;\n  align-items: center;\n  gap: 2px;\n  flex: none;\n}\n\n/* 手绘工具条：44px 深灰，图标工具与菜单 */\n.dsc-ia-markup-anchor {\n  position: absolute;\n  left: 50%;\n  bottom: 24px;\n  z-index: 7;\n  touch-action: none;\n}\n\n.dsc-ia-markup-toolbar {\n  display: flex;\n  align-items: center;\n  gap: 2px;\n  height: 44px;\n  padding: 2px 4px;\n  box-sizing: border-box;\n  border: 1px solid rgba(255, 255, 255, 0.1);\n  border-radius: 999px;\n  background: rgba(45, 45, 45, 0.96);\n  -webkit-backdrop-filter: blur(12px);\n  backdrop-filter: blur(12px);\n  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);\n  cursor: grab;\n}\n\n.dsc-ia-markup-toolbar:active {\n  cursor: grabbing;\n}\n\n.dsc-ia-tool {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 36px;\n  height: 36px;\n  padding: 0;\n  border: 0;\n  border-radius: 10px;\n  background: transparent;\n  color: #d6d6d6;\n  cursor: pointer;\n  transition: background-color 120ms ease, color 120ms ease;\n}\n\n.dsc-ia-tool:hover {\n  background: rgba(255, 255, 255, 0.09);\n  color: #fff;\n}\n\n.dsc-ia-tool.is-active {\n  background: #363636;\n  color: #fff;\n}\n\n.dsc-ia-tool:disabled {\n  opacity: 0.35;\n  cursor: default;\n}\n\n.dsc-ia-tool:disabled:hover {\n  background: transparent;\n}\n\n.dsc-ia-tool-wrap {\n  position: relative;\n  display: inline-flex;\n}\n\n.dsc-ia-divider {\n  width: 1px;\n  height: 20px;\n  margin: 0 4px;\n  background: rgba(255, 255, 255, 0.14);\n}\n\n.dsc-ia-tool-color {\n  width: 36px;\n}\n\n.dsc-ia-color-dot {\n  display: block;\n  width: 18px;\n  height: 18px;\n  border: 1px solid rgba(255, 255, 255, 0.3);\n  border-radius: 50%;\n  box-sizing: border-box;\n}\n\n/* 弹出菜单：形状与颜色 */\n.dsc-ia-menu {\n  position: absolute;\n  bottom: calc(100% + 8px);\n  left: 50%;\n  transform: translateX(-50%);\n  z-index: 9;\n  padding: 6px;\n  border: 0;\n  border-radius: var(--cx-radius-2xl, 16px);\n  background: var(--cx-popover-fill, var(--dsc-ia-surface-fill, #2d2d2d));\n  box-shadow: var(--cx-elevation-menu, 0 0 0 .5px var(--dsc-ia-surface-edge, #ffffff14), 0 8px 16px -4px #0000001f);\n}\n\n@supports (corner-shape: superellipse(1.5)) {\n  .dsc-ia-menu { border-radius: calc(var(--cx-radius-2xl, 16px) * 1.25); corner-shape: superellipse(1.5); }\n}\n\n.dsc-ia-shape-menu {\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n  min-width: 116px;\n}\n\n.dsc-ia-menu-item {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  height: 34px;\n  padding: 0 10px;\n  border: 0;\n  border-radius: 8px;\n  background: transparent;\n  color: #dfdfdf;\n  font-size: 13px;\n  text-align: left;\n  white-space: nowrap;\n  cursor: pointer;\n}\n\n.dsc-ia-menu-item:hover {\n  background: rgba(255, 255, 255, 0.08);\n}\n\n.dsc-ia-menu-item.is-active {\n  background: #363636;\n  color: #fff;\n}\n\n.dsc-ia-color-menu {\n  display: flex;\n  gap: 6px;\n}\n\n.dsc-ia-color-swatch {\n  width: 26px;\n  height: 26px;\n  padding: 0;\n  border: 1px solid rgba(255, 255, 255, 0.25);\n  border-radius: 50%;\n  cursor: pointer;\n  box-sizing: border-box;\n}\n\n.dsc-ia-color-swatch.is-active {\n  box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.75);\n}\n\n.dsc-ia-zoom-menu {\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n  min-width: 108px;\n  top: calc(100% + 8px);\n  bottom: auto;\n  left: auto;\n  right: 0;\n  transform: none;\n}\n\n/* 左侧竖向笔宽滑条：32x192，轨道上下各 16px */\n.dsc-ia-size-slider {\n  position: fixed;\n  left: 20px;\n  top: 50%;\n  transform: translateY(-50%);\n  z-index: 7;\n  width: 32px;\n  height: 192px;\n  box-sizing: border-box;\n  border: 1px solid rgba(255, 255, 255, 0.08);\n  border-radius: 16px;\n  background: rgba(45, 45, 45, 0.92);\n  -webkit-backdrop-filter: blur(12px);\n  backdrop-filter: blur(12px);\n  cursor: ns-resize;\n  touch-action: none;\n}\n\n.dsc-ia-size-rail {\n  position: absolute;\n  left: 50%;\n  top: 16px;\n  bottom: 16px;\n  width: 2px;\n  margin-left: -1px;\n  border-radius: 2px;\n  background: rgba(175, 175, 175, 0.4);\n  transition: width 300ms ease, margin-left 300ms ease, background-color 300ms ease;\n}\n\n.dsc-ia-size-slider:hover .dsc-ia-size-rail,\n.dsc-ia-size-slider:focus-visible .dsc-ia-size-rail,\n.dsc-ia-size-slider.is-dragging .dsc-ia-size-rail {\n  width: 8px;\n  margin-left: -4px;\n  background: rgba(220, 220, 220, 0.5);\n}\n\n.dsc-ia-size-thumb {\n  position: absolute;\n  left: 50%;\n  width: 16px;\n  height: 16px;\n  margin-left: -8px;\n  margin-top: -8px;\n  border-radius: 50%;\n  background: #fff;\n  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);\n  transition: transform 120ms ease;\n}\n\n.dsc-ia-size-slider:hover .dsc-ia-size-thumb,\n.dsc-ia-size-slider:focus-visible .dsc-ia-size-thumb,\n.dsc-ia-size-slider.is-dragging .dsc-ia-size-thumb {\n  transform: scale(1.1);\n}\n\n.dsc-ia-size-slider:focus-visible {\n  outline: 2px solid rgba(255, 255, 255, 0.55);\n  outline-offset: 2px;\n}\n\n/* 图片旁“N 条批注”胶囊 */\n.dsc-ia-pill {\n  display: inline-flex;\n  align-items: center;\n  height: 24px;\n  border: 1px solid rgba(255, 255, 255, 0.1);\n  border-radius: 999px;\n  background: rgba(45, 45, 45, 0.95);\n  color: #dfdfdf;\n  font-size: 12px;\n  overflow: hidden;\n  vertical-align: middle;\n}\n\n.dsc-ia-pill-open {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  height: 100%;\n  padding: 0 8px;\n  border: 0;\n  background: transparent;\n  color: inherit;\n  font-size: 12px;\n  cursor: pointer;\n}\n\n.dsc-ia-pill-open:hover {\n  background: rgba(255, 255, 255, 0.08);\n  color: #fff;\n}\n\n.dsc-ia-pill-clear {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 24px;\n  height: 100%;\n  padding: 0;\n  border: 0;\n  border-left: 1px solid rgba(255, 255, 255, 0.08);\n  background: transparent;\n  color: #989898;\n  cursor: pointer;\n}\n\n.dsc-ia-pill-clear:hover {\n  background: rgba(255, 255, 255, 0.08);\n  color: #fff;\n}\n\n/* 错误与无障碍 */\n.dsc-ia-error {\n  position: fixed;\n  left: 50%;\n  bottom: 96px;\n  z-index: 10;\n  max-width: min(560px, calc(100vw - 32px));\n  padding: 8px 14px;\n  border: 1px solid #ff6764;\n  border-radius: 10px;\n  background: rgba(60, 20, 20, 0.96);\n  color: #ffd6d5;\n  font-size: 13px;\n  transform: translateX(-50%);\n}\n\n.dsc-ia-sr {\n  position: absolute;\n  width: 1px;\n  height: 1px;\n  margin: -1px;\n  padding: 0;\n  overflow: hidden;\n  clip: rect(0 0 0 0);\n  white-space: nowrap;\n  border: 0;\n}\n\n.dsc-ia-empty {\n  position: absolute;\n  inset: 0;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  color: #bdbdbd;\n  font-size: 14px;\n}\n\n/* 小视口：弹层不越界，工具条不撑破屏幕 */\n@media (max-width: 640px) {\n  .dsc-ia-popup {\n    width: min(294px, calc(100vw - 16px));\n  }\n\n  .dsc-ia-bottom,\n  .dsc-ia-toolbar {\n    max-width: calc(100vw - 16px);\n  }\n\n  .dsc-ia-bottom-label {\n    white-space: normal;\n    line-height: 16px;\n  }\n\n  .dsc-ia-size-slider {\n    left: 8px;\n    height: 160px;\n  }\n\n  .dsc-ia-title-name {\n    max-width: 34vw;\n  }\n\n  .dsc-ia-nav-prev {\n    left: 8px;\n  }\n\n  .dsc-ia-nav-next {\n    right: 8px;\n  }\n}\n\n@media (max-width: 360px) {\n  .dsc-ia-top { gap: 6px; padding-inline: 8px; }\n  .dsc-ia-title-name { display: none; }\n  .dsc-ia-actions { margin-inline-start: auto; }\n  .dsc-ia-zoom-menu { inset-inline: 0 auto; }\n}\n\n@media (max-height: 300px) {\n  .dsc-ia-top { z-index: 7; min-height: 36px; padding-block: 2px; }\n  .dsc-ia-toolbar, .dsc-ia-bottom { bottom: 8px; height: 42px; }\n  .dsc-ia-toolbar-button, .dsc-ia-bottom :is(.dsc-ia-grip, .dsc-ia-primary, .dsc-ia-tool) { height: 34px; }\n  .dsc-ia-zoom-menu {\n    top: calc(100% + 4px); box-sizing: border-box;\n    max-height: calc(100vh - var(--dsc-ia-titlebar-inset) - 44px);\n    max-height: calc(100dvh - var(--dsc-ia-titlebar-inset) - 44px);\n    overflow-y: auto; overscroll-behavior: contain;\n  }\n  .dsc-ia-zoom-menu .dsc-ia-menu-item { flex: none; }\n}\n\n@media (max-width: 360px) and (max-height: 300px) {\n  .dsc-ia-top { justify-content: center; }\n  .dsc-ia-actions { margin-inline-start: 0; }\n  .dsc-ia-title { position: absolute; inset-inline-start: 8px; }\n  .dsc-ia-bottom-label { min-width: 0; padding-inline: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n  .dsc-ia-bottom .dsc-ia-primary { flex: none; padding-inline: 10px; }\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .dsc-ia-root *,\n  .dsc-ia-root *::before,\n  .dsc-ia-root *::after {\n    transition-duration: 0.001ms !important;\n    animation-duration: 0.001ms !important;\n    animation-iteration-count: 1 !important;\n  }\n}\n\n/* 随主界面的浅色模式换肤；不对原图、手绘 SVG、色板或编号点应用反色。 */\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ia-root {\n  --dsc-ia-surface-fill: #fff;\n  --dsc-ia-surface-edge: #00000014;\n  color: #171717;\n  background: rgba(242, 243, 245, 0.94);\n}\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ia-top {\n  background: linear-gradient(rgba(255, 255, 255, 0.92), rgba(255, 255, 255, 0));\n}\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-ia-action, .dsc-ia-tool, .dsc-ia-toolbar-button, .dsc-ia-primary, .dsc-ia-nav, .dsc-ia-popup button, .dsc-ia-pill button, .dsc-ia-grip, .dsc-ia-size-slider):focus-visible {\n  outline-color: #2b68cb;\n}\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ia-image {\n  border-color: rgba(0, 0, 0, 0.08);\n  background: #fff;\n  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.16);\n}\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ia-image:focus-visible {\n  outline-color: #2b68cb;\n}\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ia-nav {\n  border-color: #dedede;\n  background: rgba(255, 255, 255, 0.94);\n  color: #303030;\n}\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ia-nav:hover { background: #e9e9e9; }\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ia-markup-toolbar {\n  border-color: #dedede;\n  background: rgba(255, 255, 255, 0.96);\n  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.14);\n}\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-ia-toolbar-button, .dsc-ia-tool, .dsc-ia-menu-item) { color: #333; }\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-ia-toolbar-button, .dsc-ia-tool, .dsc-ia-menu-item):hover {\n  background: rgba(0, 0, 0, 0.06);\n  color: #0d0d0d;\n}\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-ia-tool, .dsc-ia-menu-item).is-active {\n  background: #eaf2ff;\n  color: #245fb9;\n}\n\n/* 禁用工具仍沿用原先透明背景，避免浅色 hover 覆盖原禁用规则。 */\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ia-tool:disabled:hover { background: transparent; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ia-grip { color: #898989; }\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-ia-popup-save, .dsc-ia-popup-send) {\n  background: #0D0D0D;\n  color: #fff;\n}\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-ia-popup-save, .dsc-ia-popup-send):hover { background: #303030; }\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-ia-popup, .dsc-ia-text-editor, .dsc-ia-menu) { color: #171717; }\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-ia-popup-input, .dsc-ia-text-input) { color: #171717; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-ia-popup-input, .dsc-ia-text-input)::placeholder { color: #898989; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-ia-popup-trash, .dsc-ia-popup-cancel) { color: #666; }\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ia-popup-trash:hover {\n  background: rgba(196, 57, 53, 0.08);\n  color: #c43935;\n}\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ia-popup-cancel:hover {\n  background: rgba(0, 0, 0, 0.06);\n  color: #0d0d0d;\n}\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ia-divider { background: rgba(0, 0, 0, 0.12); }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-ia-color-dot, .dsc-ia-color-swatch) { border-color: rgba(0, 0, 0, 0.25); }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ia-color-swatch.is-active { box-shadow: 0 0 0 2px #2b68cb; }\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ia-size-slider {\n  border-color: #dedede;\n  background: rgba(255, 255, 255, 0.96);\n}\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ia-size-rail { background: #c8c8c8; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ia-size-slider:is(:hover, :focus-visible, .is-dragging) .dsc-ia-size-rail { background: #ababab; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ia-size-thumb { box-shadow: 0 0 0 1.5px #2b68cb, 0 1px 4px rgba(0, 0, 0, 0.12); }\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ia-pill {\n  border-color: #c6d9f9;\n  background: #eaf2ff;\n  color: #245fb9;\n}\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ia-pill-clear {\n  border-left-color: #c6d9f9;\n  color: #245fb9;\n}\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-ia-pill-open, .dsc-ia-pill-clear):hover {\n  background: #dceaff;\n  color: #174a98;\n}\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ia-error {\n  border-color: #c43935;\n  background: rgba(255, 241, 240, 0.97);\n  color: #a82c28;\n}\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-ia-empty { color: #666; }\n\n/* 图片批注集成层样式：只服务本插件自绘的附件 rail、胶囊行、恢复错误与历史图片框。\n   批注编辑器本体（.dsc-ia-*）由 image-annotations.css 提供，不在这里重复。 */\n\n.dsc-iai-rail-wrap {\n  min-width: 0;\n  margin-bottom: -4px;\n  padding: 2px 10px 0;\n  position: relative;\n}\n\n.dsc-iai-rail {\n  display: flex;\n  align-items: flex-start;\n  gap: 10px;\n  overflow-x: auto;\n  overflow-y: hidden;\n  scrollbar-width: none;\n  padding-bottom: 2px;\n}\n\n.dsc-iai-rail::-webkit-scrollbar {\n  display: none;\n}\n\n.dsc-iai-rail-item {\n  flex: none;\n  display: flex;\n  flex-direction: column;\n  align-items: flex-start;\n  gap: 4px;\n  max-width: 168px;\n}\n\n.dsc-iai-rail-image {\n  position: relative;\n  width: 64px;\n  height: 64px;\n}\n\n.dsc-iai-thumb {\n  width: 64px;\n  height: 64px;\n  padding: 0;\n  border: .5px solid var(--dsw-alias-border-l2-darkmode-thin, var(--dsw-alias-border-l2, rgba(255, 255, 255, .1)));\n  border-radius: 14px;\n  background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, .06));\n  cursor: zoom-in;\n  overflow: hidden;\n  display: block;\n}\n\n.dsc-iai-thumb img {\n  width: 100%;\n  height: 100%;\n  object-fit: cover;\n  display: block;\n}\n\n.dsc-iai-thumb:focus-visible {\n  outline: 2px solid var(--dsw-alias-state-business-primary, #339cff);\n  outline-offset: 2px;\n}\n\n.dsc-iai-remove {\n  position: absolute;\n  top: 4px;\n  right: 4px;\n  z-index: 1;\n  width: 18px;\n  height: 18px;\n  padding: 0;\n  border: none;\n  border-radius: 50%;\n  background: var(--dsw-alias-button-contrast-fill, rgba(0, 0, 0, .72));\n  color: var(--dsw-alias-label-primary-inverted, #fff);\n  display: grid;\n  place-items: center;\n  cursor: pointer;\n  opacity: 0;\n  transition: opacity .2s ease-in-out;\n}\n\n.dsc-iai-rail-item:hover .dsc-iai-remove,\n.dsc-iai-file:hover .dsc-iai-remove,\n.dsc-iai-remove:focus-visible {\n  opacity: 1;\n}\n\n@media (pointer: coarse) {\n  .dsc-iai-remove {\n    opacity: 1;\n  }\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .dsc-iai-remove {\n    transition: none;\n  }\n}\n\n.dsc-iai-pill-row {\n  display: flex;\n  align-items: center;\n  gap: 4px;\n  max-width: 100%;\n}\n\n.dsc-iai-recall-error {\n  max-width: 168px;\n  padding: 2px 6px;\n  border: 1px solid var(--dsw-alias-state-error-primary, #ff6764);\n  border-radius: 999px;\n  background: transparent;\n  color: var(--dsw-alias-state-error-primary, #ff6764);\n  font-size: 11px;\n  line-height: 16px;\n  text-align: left;\n  cursor: pointer;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.dsc-iai-recall-error:hover {\n  background: var(--dsw-alias-state-error-tertiary, rgba(255, 103, 100, .12));\n}\n\n.dsc-iai-inline-error {\n  color: var(--dsw-alias-state-error-primary, #ff6764);\n  font-size: 12px;\n  line-height: 18px;\n  padding: 2px 2px 0;\n}\n\n/* ------------------------------ 文件卡 ------------------------------ */\n\n.dsc-iai-file {\n  position: relative;\n  flex: none;\n  box-sizing: border-box;\n  display: inline-flex;\n  align-items: center;\n  gap: 10px;\n  width: 240px;\n  height: 64px;\n  padding: 0 12px;\n  border: .5px solid var(--dsw-alias-border-l2, rgba(255, 255, 255, .1));\n  border-radius: 14px;\n  background: var(--dsw-specific-input-major, rgba(55, 55, 55, .94));\n  text-align: left;\n}\n\n.dsc-iai-file.is-error {\n  border-color: var(--dsw-alias-state-error-primary, #ff6764);\n}\n\n.dsc-iai-file-icon {\n  flex: none;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 28px;\n  height: 28px;\n  font-size: 10px;\n  font-weight: 600;\n  letter-spacing: .02em;\n  color: var(--dsw-alias-label-secondary, rgba(255, 255, 255, .7));\n}\n\n.dsc-iai-spinner {\n  width: 20px;\n  height: 20px;\n  border: 2px solid var(--dsw-alias-label-tertiary, rgba(255, 255, 255, .5));\n  border-top-color: transparent;\n  border-radius: 50%;\n  animation: dsc-iai-file-spin .8s linear infinite;\n}\n\n@keyframes dsc-iai-file-spin {\n  to { transform: rotate(360deg); }\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .dsc-iai-spinner { animation: none; }\n}\n\n.dsc-iai-file-body {\n  flex: 1;\n  min-width: 0;\n  display: flex;\n  flex-direction: column;\n  gap: 1px;\n  padding: 0;\n  border: none;\n  background: none;\n  color: inherit;\n  text-align: left;\n}\n\n.dsc-iai-file-retry {\n  cursor: pointer;\n  font: inherit;\n}\n\n.dsc-iai-file-name {\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n  color: var(--dsw-alias-label-primary, #fff);\n  font-size: 14px;\n  font-weight: 500;\n  line-height: 22px;\n}\n\n.dsc-iai-file-meta {\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n  color: var(--dsw-alias-label-tertiary, rgba(255, 255, 255, .5));\n  font-size: 12px;\n  line-height: 15px;\n}\n\n.dsc-iai-file-meta.is-error {\n  color: var(--dsw-alias-state-error-primary, #ff6764);\n}\n\n.dsc-iai-progress {\n  position: absolute;\n  left: 12px;\n  right: 12px;\n  bottom: 5px;\n  height: 2px;\n  border-radius: 1px;\n  background: var(--dsw-alias-fill-tertiary, rgba(255, 255, 255, .08));\n  overflow: hidden;\n}\n\n.dsc-iai-progress-bar {\n  display: block;\n  height: 100%;\n  width: 35%;\n  border-radius: inherit;\n  background: var(--dsw-alias-brand-primary, #0285ff);\n  animation: dsc-iai-file-progress 1.2s ease-in-out infinite alternate;\n}\n\n.dsc-iai-progress-bar[style] {\n  animation: none;\n}\n\n@keyframes dsc-iai-file-progress {\n  0% { transform: translate(-70%); }\n  to { transform: translate(220%); }\n}\n\n/* ------------------------------ 拖放遮罩 ------------------------------ */\n\n.dsc-iai-drop {\n  position: fixed;\n  inset: 0;\n  z-index: 40;\n  display: grid;\n  place-items: center;\n  background: rgba(0, 0, 0, .55);\n  pointer-events: none;\n}\n\n.dsc-iai-drop-card {\n  min-width: 280px;\n  max-width: min(420px, 80vw);\n  padding: 20px 28px;\n  border: 1px dashed var(--dsw-alias-border-l4, rgba(255, 255, 255, .18));\n  border-radius: 20px;\n  background: var(--dsw-alias-bg-layer-1, #212121);\n  box-shadow: 0 12px 40px rgba(0, 0, 0, .45);\n  text-align: center;\n}\n\n.dsc-iai-drop.is-blocked .dsc-iai-drop-card {\n  border-color: var(--dsw-alias-state-error-primary, #ff6764);\n}\n\n.dsc-iai-drop-title {\n  color: var(--dsw-alias-label-primary, #fff);\n  font-size: 15px;\n  font-weight: 600;\n  line-height: 22px;\n}\n\n.dsc-iai-drop-desc {\n  margin-top: 4px;\n  color: var(--dsw-alias-label-tertiary, rgba(255, 255, 255, .5));\n  font-size: 12px;\n  line-height: 18px;\n}\n\n/* ------------------------------ 历史图片 ------------------------------ */\n\n.dsc-iai-history-group {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: flex-start;\n  justify-content: flex-end;\n  gap: 10px;\n  max-width: 100%;\n}\n\n.dsc-iai-history-group[data-align=\"start\"] {\n  justify-content: flex-start;\n}\n\n.dsc-iai-history {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  align-items: flex-end;\n  min-width: 0;\n}\n\n.dsc-iai-history[data-align=\"start\"] {\n  align-items: flex-start;\n}\n\n.dsc-iai-history-frame {\n  position: relative;\n  box-sizing: border-box;\n  display: grid;\n  place-items: center;\n  padding: 0;\n  overflow: hidden;\n  border: .5px solid var(--dsw-alias-border-l2-darkmode-thin, var(--dsw-alias-border-l2, rgba(255, 255, 255, .1)));\n  border-radius: 16px;\n  background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, .06));\n  cursor: zoom-in;\n}\n\n.dsc-iai-history-frame img {\n  width: 100%;\n  height: 100%;\n  display: block;\n  object-fit: cover;\n}\n\n.dsc-iai-history-frame:hover {\n  border-color: var(--dsw-alias-border-l4, rgba(255, 255, 255, .18));\n  background: var(--dsw-alias-interactive-bg-hover-solid, var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, .08)));\n}\n\n.dsc-iai-history-frame:active {\n  transform: scale(.985);\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .dsc-iai-history-frame:active { transform: none; }\n}\n\n.dsc-iai-history-frame:focus-visible,\n.dsc-iai-history-error:focus-visible {\n  outline: 2px solid var(--dsw-alias-state-business-primary, #339cff);\n  outline-offset: 2px;\n}\n\n.dsc-iai-history-loading {\n  color: var(--dsw-alias-label-tertiary, rgba(255, 255, 255, .5));\n  font-size: 12px;\n  line-height: 18px;\n  padding: 0 10px;\n}\n\n.dsc-iai-history-error {\n  max-width: 240px;\n  padding: 10px 12px;\n  border: .5px solid var(--dsw-alias-state-error-primary, #ff6764);\n  border-radius: 12px;\n  background: var(--dsw-alias-interactive-bg-hover-danger, rgba(255, 103, 100, .08));\n  color: var(--dsw-alias-label-tertiary, rgba(255, 255, 255, .5));\n  font-size: 12px;\n  line-height: 18px;\n  cursor: pointer;\n}\n\n/* 浅色只调整附件周边 UI，图片像素和上传/批注状态保持原样。 */\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-iai-thumb, .dsc-iai-history-frame) {\n  border-color: rgba(0, 0, 0, 0.12);\n  background: #f3f3f3;\n}\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-iai-history-frame:hover {\n  border-color: rgba(0, 0, 0, 0.18);\n  background: #eeeeee;\n}\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-iai-remove {\n  background: rgba(0, 0, 0, 0.72);\n  color: #fff;\n}\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-iai-file {\n  border-color: #dedede;\n  background: #fff;\n}\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-iai-file.is-error, .dsc-iai-recall-error) { border-color: #c43935; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-iai-file-icon { color: #666; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-iai-file-name { color: #0d0d0d; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-iai-file-meta, .dsc-iai-history-loading) { color: #898989; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] :is(.dsc-iai-file-meta.is-error, .dsc-iai-recall-error, .dsc-iai-inline-error) { color: #c43935; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-iai-recall-error:hover { background: rgba(196, 57, 53, 0.08); }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-iai-progress { background: #e5e5e5; }\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-iai-spinner {\n  border-color: #898989;\n  border-top-color: transparent;\n}\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-iai-drop { background: rgba(242, 243, 245, 0.8); }\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-iai-drop-card {\n  border-color: #ababab;\n  background: #fff;\n  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.14);\n}\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-iai-drop.is-blocked .dsc-iai-drop-card { border-color: #c43935; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-iai-drop-title { color: #0d0d0d; }\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-iai-drop-desc { color: #898989; }\n\nbody[data-dsh-codex-style][data-dsc-color-scheme=\"light\"] .dsc-iai-history-error {\n  border-color: #c43935;\n  background: #fff1f0;\n  color: #a82c28;\n}\n";
    const SESSION_SUMMARY_CSS_TEXT = ".dsc-ui.dsc-session-summary-trigger {\n  display: inline-grid;\n  place-items: center;\n  width: 28px;\n  height: 28px;\n  flex: none;\n  padding: 0;\n  border: 0;\n  border-radius: 50%;\n  color: var(--cx-text-2);\n  background: transparent;\n  cursor: pointer;\n  -webkit-app-region: no-drag;\n}\n.dsc-session-summary-trigger .dsc-proto-icon svg { fill: currentColor; stroke: none; }\n.dsc-ui.dsc-session-summary-trigger:hover,\n.dsc-ui.dsc-session-summary-trigger[data-dsc-summary-pinned] { background: var(--cx-hover); color: var(--cx-text); }\n.dsc-ui.dsc-session-summary-trigger:active { background: var(--cx-active); }\n.dsc-session-summary-trigger:focus-visible,\n.dsc-session-summary :is(button, a):focus-visible { outline: 2px solid var(--cx-accent); outline-offset: -2px; }\n\nbody[data-dsh-codex-style] .dsc-menu.dsc-session-summary {\n  z-index: var(--cx-z-floating);\n  box-sizing: border-box;\n  padding: 8px 12px;\n  border: 1px solid var(--cx-border-l1);\n  border-radius: 18px;\n  background: var(--cx-popover-fill);\n  color: var(--cx-text);\n  box-shadow: var(--cx-shadow-2xl);\n  font: 14px/20px var(--cx-font-sans);\n  overflow: hidden auto;\n  overscroll-behavior: contain;\n  animation: dsc-summary-in 110ms ease-out;\n  -webkit-app-region: no-drag;\n}\n.dsc-session-summary:focus { outline: none; }\n.dsc-summary-section + .dsc-summary-section { margin-top: 14px; }\n.dsc-summary-section-heading,\n.dsc-summary-row {\n  box-sizing: border-box;\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  width: 100%;\n  min-width: 0;\n  min-height: 30px;\n  padding: 0 8px;\n}\n.dsc-summary-section-heading { justify-content: space-between; color: var(--cx-text-2); }\n.dsc-summary-section-heading h2 {\n  margin: 0;\n  min-width: 0;\n  font: inherit;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n.dsc-summary-plus,\n.dsc-session-summary :is(button, a).dsc-summary-row {\n  border: 0;\n  border-radius: 6px;\n  background: none;\n  color: inherit;\n  font: inherit;\n  text-align: start;\n  text-decoration: none;\n  cursor: pointer;\n  -webkit-app-region: no-drag;\n}\n.dsc-summary-plus {\n  flex: none;\n  width: 24px;\n  height: 24px;\n  display: inline-grid;\n  place-items: center;\n  margin-inline-end: -5px;\n  padding: 0;\n  color: var(--cx-text-3);\n}\n.dsc-session-summary :is(button, a).dsc-summary-details { color: var(--cx-text-2); }\n.dsc-session-summary :is(.dsc-summary-plus, a.dsc-summary-row, button.dsc-summary-row:not(:disabled)):hover { background: var(--cx-hover); }\n.dsc-session-summary :is(.dsc-summary-plus, a.dsc-summary-row, button.dsc-summary-row:not(:disabled)):active { background: var(--cx-active); }\n.dsc-session-summary button.dsc-summary-row:disabled { color: var(--cx-text-3); cursor: default; }\n.dsc-summary-row > svg { flex: none; color: var(--cx-text-2); }\n.dsc-summary-label { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.dsc-summary-meta { flex: none; font-size: 12px; color: var(--cx-text-3); }\n.dsc-session-summary :is(button, div).dsc-summary-agent-row {\n  padding: 4px 8px;\n  border-radius: 8px;\n  font-size: 14px;\n  line-height: 20px;\n}\n.dsc-summary-agent-icon {\n  display: inline-grid;\n  place-items: center;\n  flex: 0 0 20px;\n}\n.dsc-summary-agent-avatars {\n  display: inline-flex;\n  flex: none;\n  gap: 4px;\n}\n.dsc-summary-agent-avatar {\n  --dsc-summary-agent-ink: var(--cx-text-2);\n  --dsc-summary-agent-soft: color-mix(in srgb, var(--dsc-summary-agent-ink) 62%, var(--cx-popover-fill));\n  display: block;\n  flex: none;\n  width: 16px;\n  height: 16px;\n  color: var(--dsc-summary-agent-ink);\n}\n.dsc-summary-agent-avatar[data-variant=\"1\"] { --dsc-summary-agent-ink: var(--cx-accent); }\n.dsc-summary-agent-avatar[data-variant=\"2\"] { --dsc-summary-agent-ink: var(--cx-reasoning-purple); }\n.dsc-summary-agent-avatar[data-variant=\"3\"] { --dsc-summary-agent-ink: var(--cx-warning); }\n.dsc-summary-agent-row .dsc-summary-meta {\n  max-width: 43%;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n.dsc-session-summary button:is(.dsc-summary-agent-aggregate, .dsc-summary-agent-disclosure) { color: var(--cx-text-2); }\n.dsc-session-summary button.dsc-summary-agent-disclosure { font-size: 12px; }\n.dsc-session-summary h2[tabindex=\"-1\"]:focus-visible {\n  outline: 2px solid var(--cx-accent);\n  outline-offset: -2px;\n}\n.dsc-summary-notice { padding: 4px 8px; font-size: 12px; line-height: 18px; color: var(--cx-text-2); overflow-wrap: anywhere; }\n\n@keyframes dsc-summary-in { from { opacity: 0; } to { opacity: 1; } }\n@media (prefers-reduced-motion: reduce) {\n  body[data-dsh-codex-style] .dsc-menu.dsc-session-summary { animation: none; }\n}\n\n.dsc-session-summary .dsc-summary-change-stats {\n  display: inline-flex;\n  gap: 4px;\n  font-variant-numeric: tabular-nums;\n}\n.dsc-session-summary .dsc-summary-change-add { color: var(--cx-diff-add-mark); }\n.dsc-session-summary .dsc-summary-change-del { color: var(--cx-diff-del-mark); }\n\n.dsc-session-summary :is(button, div).dsc-summary-edited-row {\n  padding: 4px 8px;\n  border-radius: 8px;\n  font-size: 14px;\n  line-height: 20px;\n}\n.dsc-summary-edited-icon {\n  display: inline-grid;\n  flex: 0 0 20px;\n  width: 20px;\n  place-items: center;\n  color: var(--cx-text-2);\n}\n\n.dsc-session-summary .dsc-summary-change-row { flex-wrap: wrap; }\n.dsc-summary-change-row .dsc-summary-label { flex-basis: 80px; }\n.dsc-summary-change-row .dsc-summary-meta { max-width: 100%; overflow-wrap: anywhere; }\n.dsc-summary-change-row .dsc-summary-change-stats { flex-wrap: wrap; max-width: 100%; }\n";
    const SESSION_SUMMARY_MESSAGES = {"en":{"title":"Session summary","changes":"Changes","changesFiles":"Branch diff · {count} file(s)","changesTruncated":"{shown} files returned; {omitted} more files omitted","reviewChange":"Review changes to {name}","reviewMoreChanges":"Review {count} more file(s)","changeReviewUnavailable":"Changes review is unavailable","changeReviewError":"Couldn’t open changes review. Click to retry.","changeBinary":"Binary","changeOversized":"File too large","outputs":"Outputs","createOutput":"Create an output","outputDraftPrompt":"Prepare a deliverable based on this conversation.","subagents":"Subagents","running":"Running","completed":"Completed","unknownStatus":"Status unknown","completedAgentsCount":"{count} done","subagentDetails":"Subagent details","openSubagentDetails":"Open subagent details","unknownGroup":"Status unknown · {count}","showMoreAgents":"Show {count} more","showFewerAgents":"Show less","sources":"Sources","addSource":"Go to the composer to attach a file","unnamedAttachment":"Unnamed attachment","webSearch":"Web search","viewAll":"View all","sourceDetails":"Source details","back":"Back","unavailable":"Currently unavailable","opening":"Opening…","openUnavailable":"Native file opening is unavailable on this host","openError":"Couldn't open the file. Click to retry.","draftBlocked":"An output draft can't be prepared right now","changesReturnedTotals":"Returned-file totals","changeRenamed":"Renamed","changeDeleted":"Deleted","changeUntracked":"Untracked","changeAdded":"Added","changeModified":"Modified","changePreviousPath":"Previously: {path}"},"zh":{"title":"会话摘要","changes":"变更","changesFiles":"分支差异 · {count} 个文件","changesTruncated":"已返回 {shown} 个文件，另有 {omitted} 个文件未显示","reviewChange":"查看 {name} 的变更","reviewMoreChanges":"在审阅中查看其余 {count} 个文件","changeReviewUnavailable":"当前无法打开变更审阅","changeReviewError":"打开变更审阅失败，再次点击重试","changeBinary":"二进制","changeOversized":"文件过大","outputs":"输出内容","createOutput":"创建输出内容","outputDraftPrompt":"请根据当前会话整理一份交付内容。","subagents":"子智能体","running":"运行中","completed":"已完成","unknownStatus":"状态未知","completedAgentsCount":"{count} 完成","subagentDetails":"子智能体详情","openSubagentDetails":"查看子智能体详情","unknownGroup":"状态未知 · {count}","showMoreAgents":"再显示 {count} 个","showFewerAgents":"收起","sources":"来源","addSource":"前往输入框添加附件","unnamedAttachment":"未命名附件","webSearch":"网页搜索","viewAll":"查看全部","sourceDetails":"来源详情","back":"返回","unavailable":"当前不可用","opening":"正在打开…","openUnavailable":"当前宿主不支持原生打开","openError":"打开失败，再次点击重试","draftBlocked":"当前无法准备输出草稿","changesReturnedTotals":"已返回文件合计","changeRenamed":"已重命名","changeDeleted":"已删除","changeUntracked":"未跟踪","changeAdded":"已新增","changeModified":"已修改","changePreviousPath":"原路径：{path}"}};
    const COMPOSER_CONTEXT_MESSAGES = {"en":{"context.title":"Context window","context.used":"{percent}% used","context.tokens":"{used} / {total} tokens","context.unavailable":"Usage unavailable","context.tokensUnavailable":"No token count yet","context.occupancy":"Context usage","context.usedTokens":"Used tokens","context.capacity":"Context capacity","context.back":"Back to summary","context.system":"System prompts","context.tools":"Tool definitions","context.messages":"Conversation messages","stats.activity":"Session steps","stats.usage":"Tokens and cache","stats.counts":"{turns} turns · {steps} steps","stats.speed":"{tps} tok/s","stats.cache":"{percent}% cache hit","stats.tokens":"{count} tokens","stats.seconds":"{seconds} s","stats.minutes":"{minutes} m {seconds} s","stats.groupSeparator":",","stats.llm":"Model time","stats.tool":"Tool time","stats.ttft":"Time to first token","stats.decode":"Decode speed","stats.cacheLabel":"Cache hit","stats.input":"Uncached input","stats.cacheRead":"Cache read","stats.cacheWrite":"Cache write","stats.output":"Output"},"zh":{"context.title":"背景信息窗口","context.used":"已用 {percent}%","context.tokens":"{used} / {total} Token","context.unavailable":"用量暂不可用","context.tokensUnavailable":"暂无 Token 读数","context.occupancy":"上下文占用","context.usedTokens":"已用 Token","context.capacity":"上下文容量","context.back":"返回摘要","context.system":"系统提示词","context.tools":"工具定义","context.messages":"对话消息","stats.activity":"会话步骤","stats.usage":"Token 用量与缓存","stats.counts":"{turns} 轮 · {steps} 步","stats.speed":"{tps} tok/s","stats.cache":"缓存命中 {percent}%","stats.tokens":"{count} Token","stats.seconds":"{seconds} 秒","stats.minutes":"{minutes} 分 {seconds} 秒","stats.groupSeparator":",","stats.llm":"模型耗时","stats.tool":"工具耗时","stats.ttft":"首 Token 耗时","stats.decode":"解码速度","stats.cacheLabel":"缓存命中","stats.input":"未缓存输入","stats.cacheRead":"缓存读取","stats.cacheWrite":"缓存写入","stats.output":"输出"}};
    const PROTOTYPE_ICONS = {"notificationBell":"<svg viewBox=\"0 0 20 20\" width=\"20\" height=\"20\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M10.0004 2.04327C13.4217 2.04346 16.2944 4.61966 16.6655 8.02081L17.227 13.1712L17.2358 13.3353C17.2361 14.1509 16.5738 14.8312 15.7377 14.8314H13.9018C13.5034 16.6195 11.9085 17.9562 10.0004 17.9564C8.09213 17.9564 6.49643 16.6196 6.09808 14.8314H4.26214C3.37065 14.8311 2.67643 14.0575 2.77288 13.1712L3.3344 8.02081L3.37737 7.70441C3.88652 4.46108 6.68591 2.04327 10.0004 2.04327ZM7.48089 14.8314C7.8428 15.8758 8.83285 16.6263 10.0004 16.6263C11.1678 16.6261 12.1571 15.8756 12.519 14.8314H7.48089ZM10.0004 3.37335C7.34338 3.37335 5.09898 5.31146 4.69085 7.91144L4.65667 8.16534L4.09515 13.3148C4.08429 13.4142 4.16215 13.501 4.26214 13.5013H15.7377C15.8252 13.5012 15.8956 13.4351 15.9047 13.3519V13.3148L15.3432 8.16534C15.0458 5.43887 12.743 3.37354 10.0004 3.37335Z\" fill=\"currentColor\"></path></svg>","siteArchiveDialogClose":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 21 21\" aria-hidden=\"true\" fill=\"currentColor\"><g transform=\"translate(10.4 10.82)\"><rect x=\"-7.42\" y=\"-.7\" width=\"14.84\" height=\"1.4\" rx=\".7\" transform=\"rotate(45)\"/><rect x=\"-7.42\" y=\"-.7\" width=\"14.84\" height=\"1.4\" rx=\".7\" transform=\"rotate(-45)\"/></g></svg>","queueLead":"<svg viewBox=\"0 0 20 20\" width=\"14\" height=\"14\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M4 4.5v8a2 2 0 0 0 2 2h9.8M12.5 11.5l3.4 3-3.4 3M7.5 5h6.5M7.5 9h4\"/></svg>","queueSteer":"<svg viewBox=\"0 0 20 20\" width=\"14\" height=\"14\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3.5 5v3a3.5 3.5 0 0 0 3.5 3.5h9.5m-4-4 4 4-4 4\"/></svg>","siteSessionSummary":"<svg viewBox=\"0 0 12 12\" width=\"14\" height=\"14\" fill=\"currentColor\" aria-hidden=\"true\"><circle cx=\"2.5\" cy=\"3.5\" r=\"1.2\"/><circle cx=\"2.5\" cy=\"8.5\" r=\"1.2\"/><rect x=\"5.2\" y=\"2.95\" width=\"5.7\" height=\"1.1\" rx=\".55\"/><rect x=\"5.2\" y=\"7.95\" width=\"4.2\" height=\"1.1\" rx=\".55\"/></svg>","home":"<svg class=\"dsc-rail__fill-icon\" width=\"20\" height=\"20\" aria-hidden=\"true\" viewBox=\"0 0 20 20\"><path d=\"M10 2.5c.281 0 .547.031.828.094.64.187 1.203.625 2.016 1.265l3.094 2.375c.53.422.906.703 1.187 1.078.234.297.406.657.5 1.032.125.406.125.828.125 1.422V14c0 .453 0 .828-.031 1.14a2.35 2.35 0 0 1-.219.922 2.4 2.4 0 0 1-1.031 1.016c-.282.14-.578.203-.907.235-.312.015-.687.015-1.124.015h-1.735a.66.66 0 0 1-.656-.656v-2.5c0-1.14-.922-2.047-2.047-2.047a2.044 2.044 0 0 0-2.047 2.047v2.5a.66.66 0 0 1-.656.656H5.563c-.438 0-.829 0-1.125-.015-.329-.032-.625-.094-.907-.235A2.3 2.3 0 0 1 2.5 16.063a2.35 2.35 0 0 1-.219-.922c-.031-.297-.031-.688-.031-1.141V9.766c0-.594 0-1.016.125-1.422.094-.375.266-.735.5-1.031.281-.375.656-.657 1.188-1.079L7.156 3.86c.813-.64 1.375-1.078 2.016-1.265A3.7 3.7 0 0 1 10 2.5\"/></svg>","tasks":"<svg class=\"dsc-rail__fill-icon\" width=\"20\" height=\"20\" aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill-rule=\"evenodd\" clip-rule=\"evenodd\"><path d=\"M13.328 1.828c.375 0 .672.297.672.672v.578h.61a3.13 3.13 0 0 1 3.124 3.14v8.391c0 1.735-1.39 3.141-3.125 3.141H5.391a3.13 3.13 0 0 1-3.125-3.14V6.218c0-1.735 1.39-3.14 3.125-3.14H6V2.5a.664.664 0 1 1 1.328 0v.578h5.344V2.5c0-.375.297-.672.656-.672m-.5 5.86a.64.64 0 0 0-.547.28l-3.156 4.688-1.469-1.578a.65.65 0 0 0-.484-.203.664.664 0 0 0-.672.656c0 .172.063.328.188.453l1.859 2a.9.9 0 0 0 .64.282.86.86 0 0 0 .735-.391l3.453-5.156a.67.67 0 0 0 .125-.375.664.664 0 0 0-.672-.656\"/></svg>","plugins":"<svg class=\"dsc-rail__plugin-icon\" viewBox=\"0 0 20 20\" width=\"20\" height=\"20\" aria-hidden=\"true\"><path d=\"M10.5218 1.88086C15.7229 1.88103 18.3087 5.71877 18.3089 9.1875C18.3089 10.6633 17.6937 12.1653 16.6029 13.0332C16.048 13.4746 15.3664 13.7516 14.5989 13.7559C13.9322 13.7595 13.2416 13.5567 12.5511 13.1387C11.9222 13.6401 11.204 13.9685 10.4544 14.0312C9.53599 14.108 8.63752 13.7834 7.91145 13.0293L7.87336 12.9893C7.85136 12.966 7.81965 12.9309 7.77961 12.8887C7.69927 12.8039 7.58563 12.685 7.45637 12.5488C7.19756 12.2762 6.87269 11.9347 6.60676 11.6572L6.54719 11.5889C6.27541 11.2404 6.30606 10.7359 6.63118 10.4229L6.84407 10.2168L6.10383 9.44629C5.84913 9.18168 5.85681 8.76056 6.12141 8.50586C6.38603 8.25141 6.80722 8.2599 7.06184 8.52441L7.80305 9.29395L9.59602 7.56836L8.85578 6.7998C8.60112 6.53524 8.60886 6.11408 8.87336 5.85938C9.13797 5.60468 9.55909 5.61235 9.81379 5.87695L10.554 6.64648L10.7757 6.43359C11.1245 6.09822 11.6802 6.10963 12.014 6.45996L13.3177 7.83008C14.0606 8.59515 14.354 9.50505 14.2347 10.4219C14.1544 11.0378 13.8892 11.6204 13.5052 12.1455C13.9128 12.3482 14.2767 12.4275 14.5921 12.4258C15.0287 12.4232 15.4267 12.269 15.7747 11.9922C16.4902 11.4228 16.9788 10.3386 16.9788 9.1875C16.9787 6.36412 14.9022 3.2111 10.5218 3.21094C6.86225 3.21102 3.70022 6.00757 3.45442 9.52734C3.17954 13.4659 5.9655 16.7889 10.2073 16.7891C11.819 16.789 13.4116 16.3859 14.5169 15.5303C14.8073 15.3056 15.2257 15.3591 15.4505 15.6494C15.6748 15.9397 15.6214 16.3573 15.3314 16.582C13.918 17.6763 12.0023 18.1191 10.2073 18.1191C5.14889 18.119 1.80185 14.0961 2.12727 9.43457C2.42565 5.16195 6.2212 1.88094 10.5218 1.88086Z\" fill=\"currentColor\"/></svg>","settings":"<svg class=\"dsc-rail__fill-icon\" fill=\"none\" aria-hidden=\"true\" viewBox=\"0 0 20 20\"><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M9.99944 7.24939C11.5169 7.2495 12.7473 8.47995 12.7475 9.99744C12.7475 11.5151 11.517 12.7454 9.99944 12.7455C8.48176 12.7455 7.2514 11.5151 7.2514 9.99744C7.25155 8.47988 8.48186 7.24939 9.99944 7.24939ZM9.99944 8.57947C9.2164 8.57947 8.58163 9.21442 8.58148 9.99744C8.58148 10.7806 9.2163 11.4154 9.99944 11.4154C10.7825 11.4153 11.4174 10.7805 11.4174 9.99744C11.4173 9.21449 10.7824 8.57958 9.99944 8.57947Z\" fill=\"currentColor\"></path><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M10.6391 1.67517C11.2939 1.67532 11.8991 2.02577 12.226 2.59314L13.2485 4.36755H15.2963C15.9505 4.36758 16.555 4.71709 16.8823 5.28357L17.5219 6.39001C17.8489 6.95668 17.8481 7.65542 17.5209 8.22205L16.4975 9.99451L17.5239 11.7689C17.8519 12.3357 17.8521 13.0347 17.5248 13.6019L16.8862 14.7084C16.559 15.2747 15.9543 15.6243 15.3002 15.6244H13.2514L12.2299 17.3988C11.9029 17.9663 11.297 18.3168 10.642 18.3168L9.3637 18.3158C8.71064 18.3155 8.10718 17.9678 7.77972 17.4027L6.74847 15.6234L4.69964 15.6244C4.04558 15.6242 3.44087 15.2747 3.1137 14.7084L2.47503 13.6019C2.14791 13.0349 2.14836 12.3366 2.47601 11.7699L3.50237 9.99548L2.47894 8.22205C2.15175 7.65533 2.15174 6.95673 2.47894 6.39001L3.11761 5.28259C3.44458 4.71663 4.04894 4.36813 4.70257 4.36755L6.75042 4.36658L7.77581 2.59119C8.10301 2.02476 8.7076 1.67527 9.36175 1.67517H10.6391ZM9.36273 3.00623C9.1835 3.00623 9.01679 3.10199 8.92718 3.2572L7.82659 5.16345C7.63652 5.49253 7.28473 5.69529 6.90472 5.69568L4.70355 5.69763C4.52451 5.69782 4.3585 5.79355 4.26898 5.94861L3.6303 7.05505C3.54091 7.2102 3.54077 7.40192 3.6303 7.55701L4.73089 9.46326C4.92108 9.7929 4.92135 10.1992 4.73089 10.5287L3.62737 12.4359C3.5378 12.591 3.53792 12.7817 3.62737 12.9369L4.26605 14.0433C4.35567 14.1982 4.52067 14.2932 4.69964 14.2933L6.90276 14.2943C7.28242 14.2946 7.63335 14.497 7.82366 14.8256L8.93011 16.7357C9.01984 16.8905 9.18578 16.9857 9.36468 16.9857H10.642C10.8213 16.9857 10.987 16.89 11.0766 16.7347L12.1752 14.8275C12.3653 14.4975 12.7182 14.2943 13.0991 14.2943H15.3002C15.4794 14.2942 15.6452 14.1985 15.7348 14.0433L16.3725 12.9379C16.4621 12.7826 16.4621 12.5911 16.3725 12.4359L15.27 10.5287C15.1032 10.2404 15.0808 9.89331 15.2055 9.59021L15.269 9.46326L16.3696 7.55701C16.4591 7.40189 16.459 7.21022 16.3696 7.05505L15.7309 5.94861C15.6412 5.79363 15.4754 5.69863 15.2963 5.69861L13.0951 5.69763L12.9535 5.68884C12.6751 5.65158 12.4217 5.50519 12.2504 5.28259L12.1723 5.16443L11.0737 3.2572C10.9841 3.10175 10.8175 3.00525 10.6381 3.00525L9.36273 3.00623Z\" fill=\"currentColor\"></path></svg>","newChat":"<svg viewBox=\"0 0 16 16\" width=\"16\" height=\"16\" aria-hidden=\"true\"><path d=\"M8.1 2.8H4.6a2 2 0 0 0-2 2v6.6a2 2 0 0 0 2 2h6.6a2 2 0 0 0 2-2V7.9\"/><path d=\"m10.9 2.7-5.3 5.3L5 10.4l2.4-.6 5.3-5.3a1.3 1.3 0 0 0-1.8-1.8ZM9.8 3.8l1.8 1.8\"/></svg>","more":"<svg class=\"dsc-rail__fill-icon\" width=\"20\" height=\"20\" aria-hidden=\"true\" viewBox=\"0 0 20 20\"><path d=\"M4.172 8.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3M10 8.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3M15.828 8.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3\"/></svg>","siteHome":"<svg viewBox=\"0 0 20 20\" width=\"20\" height=\"20\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M10 3.828c-.156 0-.328.016-.484.063-.313.078-.625.312-1.547 1.03L4.875 7.298c-.594.469-.797.625-.937.812a1.6 1.6 0 0 0-.282.594c-.062.219-.078.469-.078 1.235V14c0 .484 0 .797.031 1.047.016.234.047.344.078.406.094.188.25.344.438.438.078.03.188.078.422.093.234.016.562.016 1.031.016H7.25v-2.047a2.754 2.754 0 0 1 2.75-2.75 2.754 2.754 0 0 1 2.75 2.75V16h1.672c.469 0 .797 0 1.031-.016.235-.015.344-.062.422-.093a1 1 0 0 0 .438-.438c.03-.062.062-.172.078-.406.03-.25.03-.563.03-1.047V9.938c0-.766-.015-1.016-.077-1.235a1.6 1.6 0 0 0-.282-.594c-.14-.187-.343-.343-.937-.812l-3.094-2.375c-.922-.719-1.234-.953-1.547-1.031A1.7 1.7 0 0 0 10 3.828m0 8.719c-.781 0-1.422.625-1.422 1.406v2.719a.66.66 0 0 1-.656.656h-2.36c-.437 0-.828 0-1.125-.015-.328-.032-.625-.094-.906-.235A2.3 2.3 0 0 1 2.5 16.063a2.3 2.3 0 0 1-.219-.907c-.031-.312-.031-.703-.031-1.156V9.766c0-.594 0-1.016.125-1.422.094-.375.266-.719.5-1.031.281-.375.656-.657 1.188-1.079L7.156 3.86c.813-.64 1.375-1.078 2.016-1.25.281-.078.547-.109.828-.109s.547.031.828.11c.64.171 1.203.609 2.016 1.25l3.094 2.374c.53.422.906.703 1.187 1.078.234.313.406.657.5 1.032.125.406.125.828.125 1.422V14c0 .453 0 .844-.031 1.156-.016.313-.078.61-.219.906a2.4 2.4 0 0 1-1.031 1.016c-.282.14-.578.203-.907.235-.312.015-.687.015-1.124.015h-2.36a.66.66 0 0 1-.656-.656v-2.719c0-.781-.64-1.406-1.422-1.406\"/></svg>","siteHomeFill":"<svg viewBox=\"0 0 20 20\" width=\"20\" height=\"20\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M10 2.5c.281 0 .547.031.828.094.64.187 1.203.625 2.016 1.265l3.094 2.375c.53.422.906.703 1.187 1.078.234.297.406.657.5 1.032.125.406.125.828.125 1.422V14c0 .453 0 .828-.031 1.14a2.35 2.35 0 0 1-.219.922 2.4 2.4 0 0 1-1.031 1.016c-.282.14-.578.203-.907.235-.312.015-.687.015-1.124.015h-1.735a.66.66 0 0 1-.656-.656v-2.5c0-1.14-.922-2.047-2.047-2.047a2.044 2.044 0 0 0-2.047 2.047v2.5a.66.66 0 0 1-.656.656H5.563c-.438 0-.829 0-1.125-.015-.329-.032-.625-.094-.907-.235A2.3 2.3 0 0 1 2.5 16.063a2.35 2.35 0 0 1-.219-.922c-.031-.297-.031-.688-.031-1.141V9.766c0-.594 0-1.016.125-1.422.094-.375.266-.735.5-1.031.281-.375.656-.657 1.188-1.079L7.156 3.86c.813-.64 1.375-1.078 2.016-1.265A3.7 3.7 0 0 1 10 2.5\"/></svg>","siteTasks":"<svg viewBox=\"0 0 20 20\" width=\"20\" height=\"20\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M12.828 7.688c.375 0 .672.296.672.656a.67.67 0 0 1-.125.375l-3.453 5.156a.86.86 0 0 1-.735.39.9.9 0 0 1-.64-.28l-1.86-2a.63.63 0 0 1-.187-.454c0-.36.297-.656.672-.656a.65.65 0 0 1 .484.203l1.469 1.578 3.156-4.687a.64.64 0 0 1 .547-.282\"/><path fill-rule=\"evenodd\" d=\"M13.328 1.828c.375 0 .672.297.672.672v.578h.61a3.13 3.13 0 0 1 3.124 3.14v8.391c0 1.735-1.39 3.141-3.125 3.141H5.391a3.13 3.13 0 0 1-3.125-3.14V6.218c0-1.735 1.39-3.14 3.125-3.14H6V2.5a.664.664 0 1 1 1.328 0v.578h5.344V2.5c0-.375.297-.672.656-.672M14 4.406V5a.664.664 0 0 1-1.328 0v-.594H7.328V5A.664.664 0 0 1 6 5v-.594h-.61A1.8 1.8 0 0 0 3.595 6.22v8.39a1.8 1.8 0 0 0 1.797 1.813h9.218a1.81 1.81 0 0 0 1.797-1.813V6.22a1.8 1.8 0 0 0-1.797-1.813z\" clip-rule=\"evenodd\"/></svg>","siteTasksFill":"<svg viewBox=\"0 0 20 20\" width=\"20\" height=\"20\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M13.328 1.828c.375 0 .672.297.672.672v.578h.61a3.13 3.13 0 0 1 3.124 3.14v8.391c0 1.735-1.39 3.141-3.125 3.141H5.391a3.13 3.13 0 0 1-3.125-3.14V6.218c0-1.735 1.39-3.14 3.125-3.14H6V2.5a.664.664 0 1 1 1.328 0v.578h5.344V2.5c0-.375.297-.672.656-.672m-.5 5.86a.64.64 0 0 0-.547.28l-3.156 4.688-1.469-1.578a.65.65 0 0 0-.484-.203.664.664 0 0 0-.672.656c0 .172.063.328.188.453l1.859 2a.9.9 0 0 0 .64.282.86.86 0 0 0 .735-.391l3.453-5.156a.67.67 0 0 0 .125-.375.664.664 0 0 0-.672-.656\"/></svg>","sitePlugins":"<svg viewBox=\"0 0 20 20\" width=\"20\" height=\"20\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M10.516 1.875c5.203 0 7.797 3.844 7.797 7.313 0 1.468-.625 2.984-1.704 3.843a3.23 3.23 0 0 1-2.03.719c-.657 0-1.345-.203-2.032-.61-.672.532-1.484.907-2.36.907-.812 0-1.624-.328-2.28-1.016l-.032-.047-1.266-1.328-.062-.062a.9.9 0 0 1-.188-.547c0-.219.094-.453.266-.625l.219-.203-.985-1.016a.7.7 0 0 1-.187-.469.66.66 0 0 1 .656-.656c.172 0 .36.063.485.188l.984 1.03 1.797-1.733-.985-1.016a.664.664 0 0 1 .469-1.125c.188 0 .36.062.485.203l.984 1.016c.266-.25.437-.454.828-.454.234 0 .469.094.64.266l1.298 1.375c.64.656.953 1.422.953 2.203s-.313 1.5-.766 2.11c.406.203.766.28 1.078.28.453 0 .844-.155 1.203-.421.703-.578 1.203-1.656 1.203-2.812 0-2.829-2.078-5.97-6.468-5.97-3.657 0-6.813 2.782-7.063 6.313-.015.172-.015.36-.015.531 0 3.704 2.718 6.72 6.765 6.735 1.61 0 3.203-.406 4.313-1.266a.667.667 0 0 1 1.078.531c0 .188-.094.391-.266.516-1.406 1.094-3.328 1.547-5.125 1.547-4.828 0-8.094-3.672-8.094-8.062 0-.22 0-.422.016-.626.297-4.28 4.094-7.562 8.39-7.562m-2.641 9.188.969 1.015.031.031c.406.422.86.61 1.313.61.062 0 .109-.016.156-.016.531-.047 1.11-.312 1.656-.844.484-.468.938-1.125.938-1.828 0-.422-.172-.86-.579-1.281l-.984-1.031z\"/></svg>","siteMore":"<svg viewBox=\"0 0 20 20\" width=\"20\" height=\"20\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M4.172 8.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3M10 8.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3M15.828 8.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3\"/></svg>","projectFolderClosed":"<svg viewBox=\"0 0 16 16\" width=\"16\" height=\"16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3.9 2.7h1.6q.5 0 .9.26l1.4.88q.28.18.65.18h3.7A1.85 1.85 0 0 1 14 5.87v5.55a1.88 1.88 0 0 1-1.88 1.88H3.88A1.88 1.88 0 0 1 2 11.42V4.6a1.9 1.9 0 0 1 1.9-1.9Z M2 7.35h12\"/></svg>","projectFolderOpen":"<svg viewBox=\"0 0 16 16\" width=\"16\" height=\"16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M2 11.55V4.7a2.07 2.07 0 0 1 2.07-2.07h.72q.57 0 1.02.34l1.06.79q.34.24.77.24h3.72q1.48 0 1.84 1.55L13.55 7 M1.27 11.7l2.1-4.13q.28-.57.94-.57H14q1.07 0 .62 1.04l-2 3.88q-.53 1.05-1.65 1.05H3.16q-2.12 0-1.89-1.27Z\"/></svg>","siteFolder":"<svg viewBox=\"0 0 20 20\" width=\"20\" height=\"20\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M7 2.703c.453 0 .89.125 1.266.39l1.671 1.095c.157.125.36.187.563.187h4.797c1.562 0 2.844 1.266 2.844 2.828v7.125a2.967 2.967 0 0 1-2.97 2.969H4.829a2.967 2.967 0 0 1-2.969-2.969V5.672a2.967 2.967 0 0 1 2.97-2.969zm9.86 7.094H3.14v4.531c0 .938.75 1.703 1.688 1.703h10.344c.937 0 1.687-.765 1.687-1.703zM3.14 8.53h13.72V7.203c0-.875-.688-1.562-1.563-1.562H10.5c-.453 0-.89-.141-1.266-.391L7.563 4.14A1 1 0 0 0 7 3.97H4.828c-.937 0-1.687.765-1.687 1.703z\"/></svg>","sitePin":"<svg viewBox=\"0 0 16 16\" width=\"16\" height=\"16\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M8.7 2.275c.613-.912 1.85-1.05 2.675-.412l.15.137.013.012 2.437 2.413c.425.425.563 1 .5 1.5-.05.513-.3 1.013-.712 1.325h-.013v.013l-2.425 1.725a.8.8 0 0 0-.312.5l-.538 2.587v.025c-.2.725-.712 1.3-1.375 1.525-.675.238-1.437.063-2.037-.575l-1.7-1.675-2.988 3c-.212.2-.537.2-.75 0a.544.544 0 0 1 0-.75l2.988-2.987-1.588-1.563c-.587-.575-.787-1.35-.6-2.05.2-.688.775-1.25 1.613-1.413l2.474-.575A.78.78 0 0 0 7 4.712zm2.025.425a.8.8 0 0 0-1.162.163v.012l-1.7 2.438c-.263.387-.663.65-1.113.75l-2.475.575H4.25c-.475.087-.725.375-.812.675-.076.262-.026.6.2.887l.112.113.013.012L7.8 12.3v.012h.013c.35.388.687.413.95.325.3-.1.574-.387.687-.8l.525-2.562c.1-.463.363-.875.75-1.15l2.4-1.713a1 1 0 0 0 .313-.6c.024-.25-.038-.487-.2-.637L10.8 2.762z\"/></svg>","sitePinFill":"<svg viewBox=\"0 0 16 16\" width=\"16\" height=\"16\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M9.188 2.225c.537-.787 1.662-.925 2.35-.225l2.55 2.55c.687.688.562 1.8-.226 2.35l-2.7 1.95v.013a.8.8 0 0 0-.337.474l-.663 2.9c-.175.713-.662 1.225-1.262 1.413s-1.263.037-1.75-.45l-1.8-1.8-2.975 2.975c-.213.2-.538.2-.75 0a.544.544 0 0 1 0-.75L4.6 10.65 2.887 8.937a1.74 1.74 0 0 1-.45-1.762c.188-.6.688-1.075 1.413-1.25l2.9-.675a.79.79 0 0 0 .475-.325h.012z\"/></svg>","siteArchive":"<svg viewBox=\"0 0 16 16\" width=\"16\" height=\"16\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M9.338 8.137c.287 0 .525.238.525.525a.52.52 0 0 1-.525.525H6.663a.52.52 0 0 1-.525-.524c0-.288.237-.526.525-.526z\"/><path fill-rule=\"evenodd\" d=\"M12.338 2.138c1.025 0 1.85.837 1.85 1.862v.663c0 .45-.15.85-.413 1.174v5.5a2.526 2.526 0 0 1-2.525 2.525h-6.5a2.526 2.526 0 0 1-2.525-2.525v-5.5a1.84 1.84 0 0 1-.412-1.175V4c0-1.025.825-1.863 1.85-1.863zm.387 4.35a2 2 0 0 1-.387.037H3.662c-.126 0-.263-.013-.388-.038v4.85c0 .813.662 1.475 1.475 1.475h6.5c.813 0 1.475-.662 1.475-1.475zm-9.062-3.3c-.438 0-.8.362-.8.812v.663c0 .287.137.524.35.674h.062v.038c.113.062.25.1.388.1h8.675a.8.8 0 0 0 .387-.1v-.038h.063c.212-.15.35-.4.35-.675V4a.81.81 0 0 0-.8-.813z\" clip-rule=\"evenodd\"/></svg>","siteSidebar":"<svg width=\"20\" height=\"20\" aria-hidden=\"true\" viewBox=\"0 0 20 20\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M6.83496 3.99992C6.38353 4.00411 6.01421 4.0122 5.69824 4.03801C5.31232 4.06954 5.03904 4.12266 4.82227 4.20012L4.62207 4.28606C4.18264 4.50996 3.81498 4.85035 3.55859 5.26848L3.45605 5.45207C3.33013 5.69922 3.25006 6.01354 3.20801 6.52824C3.16533 7.05065 3.16504 7.71885 3.16504 8.66301V11.3271C3.16504 12.2712 3.16533 12.9394 3.20801 13.4618C3.25006 13.9766 3.33013 14.2909 3.45605 14.538L3.55859 14.7216C3.81498 15.1397 4.18266 15.4801 4.62207 15.704L4.82227 15.79C5.03904 15.8674 5.31234 15.9205 5.69824 15.9521C6.01398 15.9779 6.383 15.986 6.83398 15.9902L6.83496 3.99992ZM18.165 11.3271C18.165 12.2493 18.1653 12.9811 18.1172 13.5702C18.0745 14.0924 17.9916 14.5472 17.8125 14.9648L17.7295 15.1415C17.394 15.8 16.8834 16.3511 16.2568 16.7353L15.9814 16.8896C15.5157 17.1268 15.0069 17.2285 14.4102 17.2773C13.821 17.3254 13.0893 17.3251 12.167 17.3251H7.83301C6.91071 17.3251 6.17898 17.3254 5.58984 17.2773C5.06757 17.2346 4.61294 17.1508 4.19531 16.9716L4.01855 16.8896C3.36014 16.5541 2.80898 16.0434 2.4248 15.4169L2.27051 15.1415C2.03328 14.6758 1.93158 14.167 1.88281 13.5702C1.83468 12.9811 1.83496 12.2493 1.83496 11.3271V8.66301C1.83496 7.74072 1.83468 7.00898 1.88281 6.41985C1.93157 5.82309 2.03329 5.31432 2.27051 4.84856L2.4248 4.57317C2.80898 3.94666 3.36012 3.436 4.01855 3.10051L4.19531 3.0175C4.61285 2.83843 5.06771 2.75548 5.58984 2.71281C6.17898 2.66468 6.91071 2.66496 7.83301 2.66496H12.167C13.0893 2.66496 13.821 2.66468 14.4102 2.71281C15.0069 2.76157 15.5157 2.86329 15.9814 3.10051L16.2568 3.25481C16.8833 3.63898 17.394 4.19012 17.7295 4.84856L17.8125 5.02531C17.9916 5.44285 18.0745 5.89771 18.1172 6.41985C18.1653 7.00898 18.165 7.74072 18.165 8.66301V11.3271ZM8.16406 15.995H12.167C13.1112 15.995 13.7794 15.9947 14.3018 15.9521C14.8164 15.91 15.1308 15.8299 15.3779 15.704L15.5615 15.6015C15.9797 15.3451 16.32 14.9774 16.5439 14.538L16.6299 14.3378C16.7074 14.121 16.7605 13.8478 16.792 13.4618C16.8347 12.9394 16.835 12.2712 16.835 11.3271V8.66301C16.835 7.71885 16.8347 7.05065 16.792 6.52824C16.7605 6.14232 16.7073 5.86904 16.6299 5.65227L16.5439 5.45207C16.32 5.01264 15.9796 4.64498 15.5615 4.3886L15.3779 4.28606C15.1308 4.16013 14.8165 4.08006 14.3018 4.03801C13.7794 3.99533 13.1112 3.99504 12.167 3.99504H8.16406C8.16407 3.99667 8.16504 3.99829 8.16504 3.99992L8.16406 15.995Z\" fill=\"currentColor\"></path></svg>","siteSort":"<svg viewBox=\"0 0 16 16\" width=\"16\" height=\"16\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M11.338 3.138c.287 0 .525.237.525.525v7.962l1.762-1.8c.2-.2.538-.212.738-.012a.53.53 0 0 1 .012.75l-2.425 2.474-.062.063a.87.87 0 0 1-1.1 0l-.063-.062-2.437-2.476a.53.53 0 0 1 .012-.75.53.53 0 0 1 .737.013l1.775 1.8V3.663c0-.288.238-.526.526-.526M4.125 2.988a.85.85 0 0 1 1.088 0l.062.05 2.438 2.487c.2.2.2.537-.013.737-.212.2-.537.2-.737 0L5.188 4.45v7.887a.52.52 0 0 1-.525.525.53.53 0 0 1-.526-.525V4.45L2.375 6.262c-.2.2-.538.2-.738 0a.517.517 0 0 1-.012-.737L4.05 3.037z\"/></svg>","siteChevronRight":"<svg viewBox=\"0 0 12 12\" width=\"12\" height=\"12\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M4.219 8.719a.39.39 0 0 0 0 .562c.15.16.412.16.562 0L7.603 6.46a.65.65 0 0 0 0-.918L4.781 2.719a.39.39 0 0 0-.562 0 .39.39 0 0 0 0 .562L6.937 6z\"/></svg>","siteDesktop":"<svg viewBox=\"0 0 16 16\" width=\"16\" height=\"16\" fill=\"currentColor\" fill-rule=\"evenodd\" clip-rule=\"evenodd\" aria-hidden=\"true\"><path d=\"M12.663 2.138c1.024 0 1.862.837 1.862 1.862v5.663a1.867 1.867 0 0 1-1.862 1.862h-1.8v1.313a1.03 1.03 0 0 1-1.026 1.025H6.162a1.03 1.03 0 0 1-1.025-1.025v-1.313h-1.8a1.867 1.867 0 0 1-1.862-1.862V4c0-1.025.837-1.862 1.862-1.862zm-6.475 9.387v1.287h3.625v-1.287zm-2.85-8.337A.81.81 0 0 0 2.524 4v5.663c0 .45.363.812.813.812h9.324a.81.81 0 0 0 .813-.812V4a.81.81 0 0 0-.813-.812z\"/></svg>","siteNewChat":"<svg viewBox=\"0 0 16 16\" width=\"16\" height=\"16\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M6.338 1.813a.52.52 0 0 1 .525.525.53.53 0 0 1-.525.524H4.663c-1 0-1.8.8-1.8 1.8v6.676c0 1 .8 1.8 1.8 1.8h6.675c1 0 1.8-.8 1.8-1.8V9.661c0-.287.237-.525.525-.525.287 0 .525.238.525.525v1.675a2.85 2.85 0 0 1-2.85 2.85H4.663a2.85 2.85 0 0 1-2.85-2.85V4.662a2.85 2.85 0 0 1 2.85-2.85z\"/><path fill-rule=\"evenodd\" d=\"M10.838 2.325a1.995 1.995 0 0 1 2.825.013c.787.775.787 2.037.012 2.825L9.413 9.45c-.35.363-.813.613-1.313.725l-1.912.412c-.475.113-.9-.325-.8-.8l.425-1.9c.112-.512.362-.962.725-1.325zm2.087.75a.95.95 0 0 0-1.35 0l-4.3 4.238a1.5 1.5 0 0 0-.437.8l-.3 1.325 1.337-.288c.3-.075.575-.225.8-.437l4.25-4.288a.974.974 0 0 0 0-1.35\" clip-rule=\"evenodd\"/></svg>","todoPending":"<svg viewBox=\"0 0 16 16\" width=\"16\" height=\"16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.05\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"8\" cy=\"8\" r=\"6.25\"/></svg>","todoInProgress":"<svg viewBox=\"0 0 16 16\" width=\"16\" height=\"16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.05\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M8 1.75a6.25 6.25 0 1 1-6.25 6.25\"/></svg>","todoCompleted":"<svg viewBox=\"0 0 16 16\" width=\"16\" height=\"16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.05\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"8\" cy=\"8\" r=\"6.25\"/><path d=\"m4.75 8 2.1 2.1 4.4-4.4\"/></svg>"};
    const BRAND_MARK = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAQAAAADBCAYAAAAgsW7DAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAABgkSURBVHhe7d0HtD1VdcdxCxoJwd6CgooRGyqClYgNlNgrEUPsiBorYoyxKxK7sRGMYkVFl41oUOygYokaY4klQbFrIgj2/j1ZP9j/rPf//d//vVvOzJyZuz9rsVgL7ptz5szcuTNn9tn7POdJKaWUUkoppZRSSimllFJKKaWUUkoppZT6VkrZCzgQuJL/v5TShAEPLQH4OXCIfyalNEHA3lu+/GsuAj8upVzSP5tSmhjgA34BEODB/tmU0jpKKRcC/rSUckU9Q5dSdgMu7p9rDbCff/HXONk/n9JKA3YFbgb8HfCPwEeATwGnAT8BfgP8DvgV8EPgc8AHgWcAt/TtDQ14v3/rtwB+oYua/01KKyN+0Q8Gjokv80/9izKPuFjc2NsZAnAd75/TvvvfpTRpwHWBJwAf1S+5fymWFXcHl/Z2+wa8xPvmgDf536U0OcCewOOBz/qXoAMnl1Iu4n3oE7Aj8D3vmAPOGsNcRkpzAy4PPAI4Ffi9n/y1Af8O3MX7MYRSygHev+0BHuB/n9IoATsBdwXeWko520/2rgDPKaVc0PszlOjPTIAvl1Iu4NtIaSb60imopJSye4Sa6gt4t1LKYcCTgaOBY7fzz4uBJwL3j7/TP/vFKzdt8/ze3noU7AI8F/iGn+BdAw71/gwN+KT3cyOaE/FtpLSV+HW9BnAv4LH6lVWQCfCteEX2az+xFgX8LLb5ReAk4BXAI4HbAVfR7b1uc4GjSimf8b/viy5cPk5DAy6j8fO+biRebR7o20orTJND8SU7Engf8E0/cYYQJ+tSr+tqAP7Wx6wFpZSbeF9nAfwSuLVvL60Q4KrAw4ATgf/1kySdC/iQj10rgAd6f2cVrzDv59uconh03c3/+8qJ2fJDdVIDv/WTIm2Nc+3t49gK4B+8z/MCXg9cwbc9FcA9NV8UkZ3vAvbwz0yebhWB1+lZ20+AtH0K/fWxbAnwdu/zIoAzSylPLaVc1tsYM83brLOv312Ju4FSyvki9PUUH4Q0G62t93FtCXCC93kZsebhSIVNe1tjo2On2zffRwH+2T8/KfHF/7TveJoPcAsf25boUc77XENMvL5GodTe5hhogZfv01oxyT29eIh4N5+/+JUA+/sYt6TrcGdFVQIv1dyRt90q4G98P5weA4A/8r8drQjMOc53NC3tAB/rligk2TvcBeAHmkzz9luz2S//FsB3JnMB0BUv0j6lyoC/9/FuiZY1e5+7BLywlLKD92NoCs1WTgfv7/YooK2lcO6FRJTcib5zqR7dYvu4t2TeMOAagPeUUv7Y+zIU4AbAx72fGwE+5tsZFeAewBm+Y6m+liPmgHd7f/ugi4D3pW/AtSK5y++8f5sB3ujbG4V4tfc836HUHeDzrc4Y134NOA/g+d6fGoALa3EYcIlSyp/onNcdB7ALcL2IXlW4+txf/C20MM3bbZ6CNPKWfxhdnezLUpYf72ufgNt7n2YVX/JbxmIzRSN+OPIsaIb+DIWnx+IzLRI7XXkNvf1FjS4EOuL2T/MdSf0BDvfjMjRNUno/+xQhtjt5v7YH2FmFSnTnMuT6k9bjO7YC7At833ciDeJZjU2AHeod7BtwhPfLlVIuFtmXT/e/71ssgtrF+9ikUsqd513vnbqlOQGlE/djNYRFlwPXBHx7o4tiPLMr/r4JwJdafJW5DeDuwB98B1IblIpr6GASZSRu4QcCuNM6fbtmJE1tihbFeV+bA9wxv/zti/fwe/nx69OQWZK2UBSq9em+Kkzqn2vEYWv72hzg+jVnPFO3IrvOw/049gV4mfepb3GLf05OR+CZ/v9boR9V4Oo+hs0Arqy4a+94ah9wvGa5/Zh2TSs/vS8D2Qt4kf/HlgD/WUo5r49hE+J5bvBZ0rS4mCC8th/bLimrcgt3jC1N9G1Pq/EcembaAXivdziNTyzMOsiPcZfy3JkNcCMfuya0fuuU5tdn4JAq/nj7aWvAV5t8/afc+97ZNA19pZ6Kwiq9VUcaoyaXdkfxjcHz3qfuRLx+52vPVVDF207nijmSthKBaoVZ5u1bDVo+q9Vtfg7UpFl4bzedC3ilj9fggKd7R9N0xaq2y/l5UBPwTm931UV1qbbe/ZdS9llmPXMaJ72H7vIiEOfVuqmwVxXwWh+nQcWtf6+53FI7Yja6s+dR4FXe5qpq8tlfJbK9o2m1dHkRiMQxmST23HFuq6hrpO/+pXc0rR7gv7q6CAD38fZWDfCF5t7716rllqYB+FqHF4G3eXurAvg1cB0fk0Ep/5l3NCVdBLqYGAQutapp5JSExMdjcEPkcE/jAHyli/JbkTN/pcrAKyDKx2FwwO28oymtBXy5i1x1wF29ramKYqnn8zEYXAtZW1L7Ik6gi4vApgUzx07VfkopF/V9HxxwW+9sStujpJVa4+/n0bKAJ3lbUwGcWkq5iO9zE4BPeIdT2ogCxZQgxs+lZQEP8bbGDvhXVRPyfW2CEhB4h1OahQqTdnFiK1nJVCYGgRf4/jVl6NJNadyAD6o+np9XywJuqqo+3t5YaAm9gp18v5qid7st5GpL4wZ8oKOLgIptvsvba50uisCevj/NUdFD73xKi4g7ge1W31mG4uXH8EgQxUIHS78+t1zxlyo7WdF9fp7VANwY+JE32ALgN8DRXQRKdUYRWL4jKS1L5bO12s/PtxqAR3l7Q1JlIeBY4Fre1+YBz/MdSqmGyCzURbDQgd7WEGJtxJHAHt7HUVCJpFjvnVIn4ktyDT/3lgG82Nvpi5ZGK4OyLkJDF1xdmm5ZsrBn6hpwptaY+Pm3iChM89/eRheUrETJcIE3RIjyPsqS5X0aLeAI3+mUuhDFLh/t5+C8NAno264lQpsfExWvtTrx4t7+pAAn+SCk1CUlvlwmFh54tm+zBuCsLuYrmqXVSF3lY9NrGlUOBr4TS0c1GaR/vgp8P/7fT/zv0mqI82B/Pyc3E3NWX/Ht1aCEJN7epJVSbu6DMK94tvuIKpnqGQm4BXBd3ToBOwE76qBp3XP8s4OCROL/7VJKuUncbh2lXwbgP7q6KKX26LyZJ2gIuL5voxbgm6Of1JuH6o/5IMzhbD3PdfGeN0pI7ws8FHhjrDvPugQTFcf3Dn4erAd4mv99LcD35rkYjd6iST+1ZqDP0sVx13C1Usp9geOA071PafwU66+7Rz/+a2nVof9dLfFoupO3OUm61Yksr3MDXubb65MeK4A/L6U8NesVTkuUxtJFfpsLgYJtOn5lrbva6slNmhSrq37tIzAL4N6+vSHFnMOTuvx1SP0Cfg+cANwm5pH07v91/rmaogbG7n5+TRJwKx+AORzk22tFTCoe0+pikTQ/4OuaJ/D/XttKXQD0PO0DMCvgEN9eayLP/AMzvfm24tWs1qmfpOSUwBn+mVUUb7Q6WcHYHOClPgCzAu7n22uZ3jdrwlO3lb4vqyLiLjSDvpcn7IhXtnqMehjwnkUfDccuJgF3XDs2k6XYZh+AOdzXtzcGwN4xwbRSF4KIZZ95fXpMtmmF6Nm+rYlTOvz28vTXVko57zK3xsDhvs0xWXMhmHxtei2aWfS2NorDLvNDMSrA8T4Gk1RKuaCeA30AZgW83Lc5RnEheIvv35QA9/D9nhdwqDLd+LanBni67/sklVIutOQF4C2+zTGLdd2f8v2cgvXepy9CcRfAt3z7UzKGye0qVOJZKYx8AGYFvNu3OXZ69ovQ4x/4/o6Zkmj6vi4KuFJXC3EasY/v8yQtu6BC72X1GOHbnYJIj67lqpMQSSofXivEVZOJwBe8nbGLxB/TXvu/BbCfD8A89N4Y2Nm3OyXAXZT6yfd9rLTUFXilwrhj5eUhCprS46Dv+2aAS2gFqLcxZnpT4vs5WXHgF6a87MC1fbtTE/kSXuH7PyVxYVBSy7ku6IolAN7v2xsr3fX5Pk7WshcA0cSZb3eqgL+MpaKTFUlb5krcGRfIScwJKDWe799kVboALJ3bbUyAXaeePk0XOU30+b5vJCYGf+jbGptFshONVqULwDG+3VXQZUKKPkTJqu2W1gJO9H3eTCnlgDEnbAF+tmq5AGtcAD7m210VSm89wrRlCnPVcb8kcFXgVf6BNfbyfd6M3jT4RsZCaeh8fyat0gVAz8TVq8COBXD1KH3VvPjV3+YXTgt//LOy6OOdQml9W2Ogi6Hvy6TVuADIKOugVVRKudiiadX6pHUP3ncB/to/K8Bz/LOzUKpvJdb07bUOeJDvy6QtGwewRWuZgYYCvNDHpiV6/+99lg0uAI/yz84KuLVvr2VaEFYrXHo0Yu330ivhgH/yba+qlissxa/yNoU4lHLLPytK7e6fnYeCjXybrYo1MXMHQ42aUnlXWuu9GuunZ6Touo6TVi4MOBXYM5J/6NXdi/wzorRYwJV93+YR8QHf9W23CHib93/yIiPwwqsBtwB+pffjvv1VpnyJrSYciUSbinlX7rt1Ad+uURyjlHJn33aLgEd43ydv2XwAawF39e2vuqh0tN0vWct0Aai10At4k2+/NcoJ4f2evMgI9HEfjEUot6BvP51z8t9sjLUPY81/rQuAoiebHYMpr2rdFPB6H5BFqMijav/59tM5Y3xTPSb5mLUsMgYv/QiwRSnlcd5GQ17j/V0ZwLE+GouI1ygrHQ+wEeBOrU4MridWel7V92NRUQi2yUxCNdKljRbwEB+QRa3USqoFxGrCpV+79gW4j+/DMhRX4G0MLepbrkYZsPUo4YUPyqJUZMK3n7a2TCGWvmmdv/d/GREheKa3M6Ta+zg6Wvtd63VVFJLYzdtIW1PiDR+7Vi0bDOQUNOZtDEn5H72PKyUCQs7ygVkU8GBvI22r1txL15QObd4sQRuJmo1NzIVEivMreh9XSrwK/DcfnEUpR5y3kbYVVW4/5uPXIj3aaRLP92ERsQz5p97GEIAPe/9WEvBGH5xFRV33PbyNtC3gMhFw0zzgEzV+LSNpSBMToaqB6P1bScoZ74OzpKd6G2l9wL5jKcIZRTP3832YVfz6N5E7ISI0c75KdFX2AVpGJIjMoKAZad7Ex7BV8dysoJ6ZHwkiBuBeqk/o2xvKFIvaLExZYpapELQerQf3dtL2Aa/2MWxZTA4+UcFf660EjXThKsf+wgi1bcpKB/+sp/at2dTqBnZN9eiBz/s4joHu+PSLqqXFes0HnNLy3AbwPzXfbEwCcLQP1DLiGWvpSaNVAlxTkWk+lqkuXah87FcecLAPVAXP8nbSxoAH+CCmemLNynV83FcecIXatd+VhXaVMwYvCnizj2WqA3ivj3eKgKBI7VXVSmZaWVK8Lmty5dzYaVWmj3cKumX3AVtWVNa9gLeVNlb71Ww651z80npvLFIopdzcB62G2stKVwXwfB/LtDjNr/gYpzXiVVSVHIFrRbagvAuYk9JUq1yVj2eaH3B6zQxHk6XiET54NeRdwGKUrLLWcu1VlnH/MwJu64NXQ8wFrGbixSUBT/HxTLOLCdWZQ5dXWlePAaLKsd5e2pzWVdRcsr2CDvMxTRvYXrWYZQE/UCFNby9tTjH3Y1k12JK881wAcAMfyIoyOnBBwGN9MNPGlIjVxzFtIrIEfdYHs4YoI/Zn3mbaXM1CLqsgs1MtQc/rPqC1AO/09tJsorBnPgpsQnkHdSfr45dmFMlCf+wDWwtwd28zzSYfBTan0uQ+bmlOqvfnA1tLvGnYplZ92pzCWSNHX1pHpC67uI9bmpNKQynJpw9wLXmVXlzUc8hHgXWo2I2PV1oQ8A4f4JqAA73NNBvgkT6eq07Fbn2c0hI6fiW45XbtUt5umo1KW/mYrqo4ly7hY5SWBPyLD3ZNwAneZpqN0q6VUs72MV1Fuda/I8D1uy7moNoE3m6azZgKjnZFyUh9XFJFenfvg15TVBS6pbebZlOzutPYAJ/Lpb4di1j03/rg16S1Aitdq30JpZSLrmIasagzeDUfj9QB4OV+ADrwmbyaLwa4qQ/m1AH39HFIHSmlXLbL6MAtWn+VA9xGt9zApxTLoNJewJX9c0NQtR4fzwnLhWV9U2YVPwpdUBSit90Cffm9r6JCKFEdZ/AgFOAk79/UxJupTPDZN9W17yJ9+HqAx3j7Q5vllWjcGRzsf9uXKDv+Xe/XVETx2Yv6fqeeADfyg9KVljK5RmaeL3sftwc4FfgL304flOG561e3Q4i6frmcfGjAS/zgdEWlpb39IcQinLmz9AJvVey+b69rwOHelzGLV8X7+36mAQA79VnvHbi392EIwLu8b7NQ0c8op72jb7NLwHHel7HKGf/G9H2bqdl270Pflq2eFHcQB/h2u6JXql1ld+oT8ATft9QA4Cg/WF1SMgzvQ5/0TO99WgTwAt1F+fa7AOwahVpHKct5Nyyeiz/pB61LwNHej76o2jHwQ+/TIqJWXS93AwqzHmP+AOB435fUmCFWpOnEAC7sfekD8GLvzzKA56gMmLdTm15Netst0w9LRoWORCnlzn4Au6ZnW+AK3peuAdesPfcR+3I9b6s24GnedouAL+Ta/pEBjvQD2bXILdjLbfRaerXnfVlWpEw/wtuqrfWqw8CPgCt5v9MIdL1seD0qntn35GDkS+xkdaSiDYHLeZs1Aa/1dlsQK0Jv5P1NIwHsPNRrJ+AtfaYX6/INiO5sVKjV26xF5dqB93m7Q1P0ZJaSHzndvgFn+MHtA/BN4Nbepy5o4i5qz3UGeKa3W4sq5pZSTvY2h6Zwa+AOWdNvxCKN2E/84PYFeF4fJaFrxQVsBPhgV5Odeq3Z4kVAgK8Bx8QYd/6WJFWmlN9d1hXYDPBF4Bber9r6iINQ7AFwe2+7hpYvAlvoTismmffy/qeGKYbfD2bfFHXXZRUi4JXeZleAZ3j7NehuadF1Dn3S61flO1DV34wRGIkuC43OKp7VD/K+1QC8ydvrEvAeYBfvRw09pX2rAvhqKeVxXb8xSRUAj/ADOIR4xVbtsaCUsjtwprfTtXhLsJ/3p4ZlFzz1DTgr5gr29n1JDWnlIiCRtefRyySXAK4ev0KDiPXxD/d+1TDGsmNRElwZm3oPDEsz6iun4KxigYwmwHQrebNZUk1FKLBW8/3ctzeQ13SxslCv4oZ8k7MM4CPKH5AxBQ0C7qawVz9oLVD8AnCKIhr1Dh54aPyjZB4KNFLM/u/974YWxTH29bFeFnDtyME3SvEm6K98v9LAgFvp2c0PWFpchEQ/u3Y0pLYHvN3bGxPgHr5faWARLLRy1Wy6Bnwv7liqVlkCnu5tjUWEp5/f9ykNLLLVfNwPWFpePM7otd4BtcJqgTvqAuNttS5WWnby6jQtKbLsvMEPWqonIun0qkzzL7v6MZhHKeViwKtancdZjyYzaz8apcqAJ/uBS/Xp7UVMZr5Ny6hLKYcppgC4il6L6pdSkZO6a9A/ymQcX3rdrekz+vcNWg8fXgv4qJ9vqUHKLKSEEH4AU/cizPYPSu+mykJx16AFOV8Hvh8XjnP437YOOMTPtdQoFdrUe1w/iKlpzwKeUithak3AsX6OpcZFGS4ly0wNA36ztl5DvDI8NBbs/MI/36e4Yzlq6zMrjYrWggPf8IObhgecttF6hFLKbloNqtWSwKd7iirU44uyCSuIaw/vUxqh+FV5nR/pNJyIub+kH6uNAJeO+gT3VGJS4BWanFOJOeDbs+ZYjJh/LYbSHMUJqhMB3D+2nTP9UxVrwE/zEyL1R1/S2mXbo7iMak0q0aqCw24Yd3463gfHv5VcRv9d//8a+rz+zreVJk6LdVSYo8V4/KmLV4c39GOSUu+AGwMf8pM01RdrDJ6ZeflSc2KS6Wt+0qY6Yllt/uqndkUo8eEKVvETOC0mAoEe4mOdUrOAyyhpZkYSLg74GfDceWf4U2qGlsECT8j4gdnFF/8ly6RIS6kpKh8eUWmf9hM+/T8Fzqjc+e4+filNBrC/CmJmFqJzRRCNkoZc3scqpclSDnllvI0INK18WxkRG/+OWHGZRTXSagP2BB6virRjSm4xj8iZ/27gQV3VF0xp9GIJsuYL3jzmPIURtPOViLNXGG3VvIApTV7Uyds3YgveEEkxBityupFIAKrVby9V0gvd1ZRSdvB9SiktKBar7BELVI4AjgM+HCvSOi0OojX1kc9Oef8/ALw6+qBf92t1WfQ0pbQBYOdSymVLKfsAd48v5WOVfFPVeqJiz/FRZETP4acojx5wYtQoVCLULZ/TklbNR6ia8kHAnVTrLmIaLu1tp5RSSimllFJKKaWUUkoppZRSSimllFKauP8D0a9eXOntdgwAAAAASUVORK5CYII=";
    const PLUGIN_VERSION = "0.5.16";
    const PLUGIN_PACKAGE = "@anthony/dsh-codex-style";
    const module = { exports: {} };
    const exports = module.exports;
// 保留官方 sidebar/settings/composer 的所有者；导航在 shell.overlay 独立挂载。
// 二级侧栏复用同一内容与真实动作；收起态只改变呈现方式，不导航或展开宿主列。
const DEFAULT_SIDEBAR_WIDTH = 352;
const SIDEBAR_NOTIFICATION_PANEL_ID = 'dsc-sidebar-notifications';
// 「更多」是插件自有 main 面板；与技能页同模式，点击即切换布局页面，
// 历史、右侧内容与轨道高亮全部由 activePanelId 推导，不再使用侧栏局部状态。
const MORE_PANEL_ID = 'codex-style-more';

// root store handle.create() 返回 AppFrame 已持有的布局实例。
// 只替换启动/重开时的原生 280px 默认值；网格、分隔条及手动宽度仍归宿主。
function initializeSidebarWidth(ctx) {
  const entry = ctx.slots.entriesOfSlot('root')[0];
  const store = entry?.store?.create();
  if (!store?.actions?.setSidebar || !store.getSnapshot().layoutInfo) {
    console.warn('codex-style: 当前 root 未提供已核实的侧栏宽度动作');
    return;
  }
  let previous = store.getSnapshot().layoutInfo.sidebar;
  let owned = false;
  const sync = initial => {
    const width = store.getSnapshot().layoutInfo.sidebar;
    const reopening = previous === 0 && width === 280;
    if (width !== previous) owned = false;
    previous = width;
    if (width !== 280 || (!initial && !reopening)) return;
    // 先更新本地记录，避免 setSidebar 的同步通知被误认为用户拖动。
    previous = DEFAULT_SIDEBAR_WIDTH;
    owned = true;
    store.actions.setSidebar(DEFAULT_SIDEBAR_WIDTH);
  };
  const unsubscribe = store.subscribe(() => sync(false));
  sync(true);
  return () => {
    // 卸载时只恢复本次仍在生效的默认值；保留用户后续拖动值和 0px 收起态。
    unsubscribe();
    if (owned && store.getSnapshot().layoutInfo.sidebar === DEFAULT_SIDEBAR_WIDTH) store.actions.setSidebar(280);
  };
}

function PrototypeIcon({ name, className = '' }) {
  return h('span', { className: 'dsc-proto-icon ' + className, 'aria-hidden': true, dangerouslySetInnerHTML: { __html: PROTOTYPE_ICONS[name] } });
}
function useSlotVersion(ctx, names) {
  const axis = names.join('|');
  const subscribe = useCallback(listener => {
    const disposers = names.map(name => ctx.slots.subscribe(name, listener));
    return () => disposers.forEach(dispose => dispose());
  }, [ctx, axis]);
  const snapshot = useCallback(() => names.map(name => ctx.slots.getVersion(name)).join(':'), [ctx, axis]);
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
function usePanelDirectory(ctx) {
  const version = useSlotVersion(ctx, ['main', 'sidebar.panellist']);
  const locale = useSource(ctx.locale);
  return useMemo(() => {
    const mains = new Set(ctx.slots.entriesOfSlot('main').map(entry => entry.options.key));
    return ctx.slots.entriesOfSlot('sidebar.panellist').map(({ options }) => ({
      id: options.id, order: options.order ?? 0,
      label: (typeof options.label === 'function' ? options.label() : options.label) ?? options.id,
      available: mains.has(options.id)
    })).sort((a, b) => a.order - b.order);
  }, [ctx, version, locale]);
}
// 导航分类只由当前 main 面板决定；「更多」注册为真实面板后与其他页面同源。
function navigationCategoryOf(panel) {
  const activePanelId = panel === null || panel === undefined || panel.activePanelId === undefined ? null : panel.activePanelId;
  if (activePanelId === MORE_PANEL_ID) return 'more';
  if (activePanelId === null) return 'home';
  if (activePanelId === 'plugins') return 'plugins';
  if (activePanelId === SKILLS_PANEL_ID) return 'skills';
  if (activePanelId === 'schedules') return 'tasks';
  return 'extension';
}
// 侧栏二级区域：第三方页沿用最近的常规区域；「更多」只在它自己的页面显示，
// 从「更多」后退到第三方页时不残留「更多」菜单。
function sidebarSectionOf(category, last, hasMore) {
  if (category !== 'extension' && category !== 'more') last.current = category;
  return category === 'more' && hasMore ? 'more' : last.current;
}
function useNavigationDirectory(ctx, sidebar) {
  const panel = useSource(ctx.layout.panelInfo);
  const panels = usePanelDirectory(ctx);
  const pins = useSource(sidebar.pins.store);
  const moreVersion = useSlotVersion(ctx, ['sidebar.panellist.actions']);
  const entryActions = useMemo(() => ctx.slots.entriesOfSlot('sidebar.panellist.actions'), [ctx, moreVersion]);
  const hasMore = entryActions.some(entry => entry.options.id === 'entry-customization');
  const hasEntryActions = entryActions.length > 0;
  // 官方分组只按已核实的 main id 识别；社区入口的名称不能决定它属于自定义。
  const pluginRows = panels.filter(row => row.available && row.id === 'plugins').concat([{ id: SKILLS_PANEL_ID, order: 90, label: '技能', available: true }]);
  const taskRows = panels.filter(row => row.available && row.id === 'schedules');
  // 目录继续保留所有页面；只有轨道可见性跟随宿主的同一份固定状态。
  const pinnedTaskRows = taskRows.filter(row => !pins.available || !hasEntryActions || !pins.unpinned.includes(row.id));
  const moreRows = pins.available ? panels.filter(row => row.available && row.id !== 'plugins').map(row => ({ ...row, pinned: !pins.unpinned.includes(row.id) })) : [];
  const category = navigationCategoryOf(panel);
  return { panel, panels, pluginRows, taskRows, pinnedTaskRows, moreRows, pins, category, hasMore, hasEntryActions };
}

// 右键与 Shift+F10 共用真实固定动作；普通左键仍由原生页面按钮处理。
function openSidebarPinContext(event, sidebar, row, anchor) {
  if (!row || !sidebar.pins.canPin(row.id)) return false;
  event.preventDefault();
  event.stopPropagation();
  sidebar.hide();
  sidebar.pinMenu.open({ id: row.id, label: row.label, anchor, ...(event.type === 'contextmenu' ? { x: event.clientX, y: event.clientY } : {}) });
  return true;
}

// 原 sidebar entry 拥有 panellist 的 renderSlot 授权。保留原按钮、图标及注入，
// 仅以公开 slot 锚点定位原 nav，给第三方行添加可释放标记并用 CSS 呈现在轨道中。
// 不复制 component、不借用私有 renderer、不搬移 React 所拥有的 DOM。
function useNativeExtensionNavigation(sidebar, target, panels, pins, hasMore, hasEntryActions) {
  useLayoutEffect(() => {
    const host = document.querySelector('[data-slot="sidebar"]');
    if (!host || !target.current) return;
    const attributes = new Map();
    const properties = new Map();
    let nav;
    let frame;
    let buttonRows = new Map();
    const mark = (node, name, value) => {
      let saved = attributes.get(node);
      if (!saved) attributes.set(node, saved = new Map());
      if (!saved.has(name)) saved.set(name, node.getAttribute(name));
      if (value === null) node.removeAttribute(name);
      else if (node.getAttribute(name) !== value) node.setAttribute(name, value);
    };
    const property = (node, name, value) => {
      let saved = properties.get(node);
      if (!saved) properties.set(node, saved = new Map());
      if (!saved.has(name)) saved.set(name, [node.style.getPropertyValue(name), node.style.getPropertyPriority(name)]);
      node.style.setProperty(name, value);
    };
    const hidePreview = () => sidebar.hide();
    const followNative = () => sidebar.hide();
    const contextMenu = event => {
      const button = event.target.closest?.('button[data-dsc-extension-row]');
      if (button && hasMore) openSidebarPinContext(event, sidebar, buttonRows.get(button), button);
    };
    const contextKey = event => {
      if (event.key !== 'F10' || !event.shiftKey) return;
      contextMenu(event);
    };
    const detach = () => {
      nav?.removeEventListener('pointerenter', hidePreview);
      nav?.removeEventListener('focusin', hidePreview);
      nav?.removeEventListener('click', followNative, true);
      nav?.removeEventListener('contextmenu', contextMenu);
      nav?.removeEventListener('keydown', contextKey);
    };
    const sync = () => {
      frame = undefined;
      const glyphs = [...host.querySelectorAll('[data-slot="sidebar.panellist"]')];
      const buttons = glyphs.map(glyph => glyph.closest('button'));
      // rc.3 按相同目录顺序过滤未固定项；全段数量和标签相符时按索引对应，
      // 避免两个同名插件在另一项取消固定后被误认成同一个页面。
      const visiblePanels = pins.available && hasEntryActions ? panels.filter(row => row.id === 'plugins' || !pins.unpinned.includes(row.id)) : panels;
      const aligned = buttons.length === visiblePanels.length && buttons.every((button, i) => button && visiblePanels[i]?.label === button.getAttribute('aria-label'));
      const rows = buttons.map((button, i) => {
        if (!button) return null;
        const label = button.getAttribute('aria-label');
        if (aligned) return visiblePanels[i];
        const retained = visiblePanels.find(row => row.id === button.getAttribute('data-dsc-extension-row') && row.label === label);
        if (retained) return retained;
        const matches = visiblePanels.filter(row => row.label === label);
        return matches.length === 1 ? matches[0] : null;
      });
      // 同名或提交时序不同的行保留原生入口，不让单行识别失败隐藏整个导航。
      if (!buttons.length || buttons.some(button => !button)) return;
      const nextNav = buttons[0].closest('nav');
      if (!nextNav || buttons.some(button => button.closest('nav') !== nextNav)) return;
      if (nextNav !== nav) {
        detach();
        nav = nextNav;
        nav.addEventListener('pointerenter', hidePreview);
        nav.addEventListener('focusin', hidePreview);
        nav.addEventListener('click', followNative, true);
        nav.addEventListener('contextmenu', contextMenu);
        nav.addEventListener('keydown', contextKey);
      }
      mark(nav, 'data-dsc-extension-nav', '');
      buttonRows = new Map();
      buttons.forEach((button, i) => {
        const row = rows[i];
        const extension = !row || (row.available && row.id !== 'plugins' && row.id !== 'schedules');
        // 新版主按钮和取消固定按钮是同一 panelEntry 的兄弟；以 nav 的直接子行
        // 为呈现单位，避免只缩主按钮后，原生 pin 仍压在图标中心。
        let entry = button;
        while (entry.parentElement && entry.parentElement !== nav) entry = entry.parentElement;
        if (entry.parentElement !== nav) entry = button;
        mark(entry, 'data-dsc-extension-entry', '');
        mark(entry, 'data-dsc-extension-hidden', extension ? null : '');
        mark(button, 'data-dsc-extension-row', row?.id ?? '');
        mark(button, 'data-dsc-extension-hidden', extension ? null : '');
        if (row && extension) buttonRows.set(button, row);
        if (entry !== button) for (const pin of entry.querySelectorAll('button')) {
          if (pin === button) continue;
          mark(pin, 'data-dsc-extension-pin', pins.available && hasMore && row && sidebar.pins.canPin(row.id) ? '' : null);
        }
        if (!extension) return;
        mark(button, 'title', row?.label ?? button.getAttribute('aria-label'));
        const glyph = [...button.children].find(child => child === glyphs[i] || child.contains(glyphs[i])) || glyphs[i].parentElement;
        mark(glyph, 'data-dsc-extension-glyph', '');
        [...button.children].filter(child => child !== glyph).forEach(child => mark(child, 'data-dsc-extension-label', ''));
      });
      // rc.3「更多」由自有导航与二级侧栏呈现；隐藏旧入口，原宿主注册与生命周期继续保留。
      for (const button of nav.querySelectorAll('button[aria-haspopup="menu"]')) {
        if (button.querySelector('[data-slot="sidebar.panellist"]')) continue;
        mark(button, 'data-dsc-extension-hidden', '');
      }
      const box = target.current.getBoundingClientRect();
      property(nav, '--dsc-extension-left', box.left + 'px');
      property(nav, '--dsc-extension-top', box.top + 'px');
      property(nav, '--dsc-extension-width', box.width + 'px');
      property(nav, '--dsc-extension-height', Math.max(0, box.height) + 'px');
    };
    const schedule = () => { if (frame === undefined) frame = requestAnimationFrame(sync); };
    const content = new MutationObserver(schedule);
    content.observe(host, { childList: true, characterData: true, attributes: true, attributeFilter: ['aria-label'], subtree: true });
    const size = new ResizeObserver(schedule);
    size.observe(target.current);
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      content.disconnect(); size.disconnect();
      window.removeEventListener('resize', schedule);
      detach();
      for (const [node, saved] of attributes) for (const [name, value] of saved) {
        if (value === null) node.removeAttribute(name); else node.setAttribute(name, value);
      }
      for (const [node, saved] of properties) for (const [name, [value, priority]] of saved) {
        if (value) node.style.setProperty(name, value, priority); else node.style.removeProperty(name);
      }
    };
  }, [sidebar, target, panels, pins, hasMore, hasEntryActions]);
}

// 导航与二级侧栏共享呈现状态；悬停计时不调用 layout，也不发起模型请求。
function createSidebarPresentation() {
  const store = createSnapshotStore({ collapsed: true, preview: null });
  let opening;
  let closing;
  let commandMenuOpen = false;
  const cancel = () => { clearTimeout(opening); clearTimeout(closing); };
  const hide = () => { cancel(); if (store.getSnapshot().preview !== null) store.set({ ...store.getSnapshot(), preview: null }); };
  const show = category => {
    cancel();
    if (store.getSnapshot().collapsed) store.set({ ...store.getSnapshot(), preview: category });
  };
  return {
    store, hide, show, hold: cancel, dispose: cancel,
    setCommandMenuOpen(open) {
      if (commandMenuOpen === open) return false;
      commandMenuOpen = open;
      if (open) cancel();
      return true;
    },
    setCollapsed(collapsed) {
      if (store.getSnapshot().collapsed === collapsed) return;
      cancel();
      store.set({ ...store.getSnapshot(), collapsed, preview: null });
    },
    enter(category) {
      cancel();
      if (!store.getSnapshot().collapsed || store.getSnapshot().preview === category) return;
      opening = setTimeout(() => show(category), category === 'home' ? 300 : 100);
    },
    leave() {
      cancel();
      // 轨道与浮卡共享延迟收起，打开的命令菜单同时阻止这两个入口。
      if (!commandMenuOpen) closing = setTimeout(hide, 140);
    }
  };
}

// 点击「更多」= 选中插件自有 main 面板；失败只回显错误，不改变当前页面。
function openMorePanel(ctx, sidebar, setError) {
  setError('');
  sidebar.hide();
  try { ctx.layout.selectPanel(MORE_PANEL_ID); } catch (e) { setError(errorText(e)); return false; }
  if (sidebar.store.getSnapshot().collapsed) ctx.layout.toggleSidebar();
  return true;
}

function makeNavigationRail(ctx, sidebar) {
  return function NavigationRail() {
    const { panels, pluginRows, pinnedTaskRows, pins, category, hasMore, hasEntryActions } = useNavigationDirectory(ctx, sidebar);
    const { collapsed, preview } = useSource(sidebar.store);
    const [error, setError] = useState('');
    const extensions = useRef(null);
    useNativeExtensionNavigation(sidebar, extensions, panels, pins, hasMore, hasEntryActions);
    const pick = id => {
      sidebar.hide();
      setError('');
      try { ctx.layout.selectPanel(id); } catch (e) { setError(errorText(e)); }
    };
    const openMore = () => { openMorePanel(ctx, sidebar, setError); };
    const item = (id, name, icon, activeIcon, action, active, pinRow) => {
      const selected = active === true || category === id;
      return h('button', {
        key: id, type: 'button', className: 'dsc-rail__item' + (selected ? ' dsc-rail__item--active' : ''),
        title: collapsed ? undefined : name, 'data-tip': name, 'data-dsc-preview-trigger': id, 'data-preview-enabled': collapsed,
        'aria-label': name, 'aria-current': selected ? 'page' : undefined,
        'aria-haspopup': collapsed ? 'dialog' : undefined, 'aria-expanded': collapsed ? preview === id : undefined,
        'aria-controls': collapsed ? 'dsc-sidebar-card' : undefined,
        onPointerEnter: e => { if (e.pointerType !== 'touch') sidebar.enter(id); }, onPointerLeave: sidebar.leave,
        onFocus: () => sidebar.enter(id), onBlur: sidebar.leave,
        onContextMenu: e => { if (hasMore && pinRow) openSidebarPinContext(e, sidebar, pinRow, e.currentTarget); },
        onKeyDown: e => {
          if (hasMore && pinRow && e.key === 'F10' && e.shiftKey && openSidebarPinContext(e, sidebar, pinRow, e.currentTarget)) return;
          if (e.key === 'Escape') { sidebar.hide(); e.preventDefault(); }
        }, onClick: action
      }, h(PrototypeIcon, { name: selected ? activeIcon : icon, className: 'dsc-site-icon' }));
    };
    return createPortal(h(React.Fragment, null,
      h('nav', { className: 'dsc-ui dsc-rail dsc-independent-rail', 'aria-label': '主导航' },
        item('home', '首页', 'siteHome', 'siteHomeFill', () => pick(null)),
        pinnedTaskRows.length > 0 && item('tasks', '定时任务', 'siteTasks', 'siteTasksFill', () => pick(pinnedTaskRows[0].id), undefined, pinnedTaskRows[0]),
        pluginRows.length > 0 && item('plugins', '自定义', 'sitePlugins', 'sitePlugins', () => pick(pluginRows.some(row => row.id === 'plugins') ? 'plugins' : SKILLS_PANEL_ID), category === 'skills'),
        hasMore && item('more', '更多', 'siteMore', 'siteMore', openMore),
        h('div', { ref: extensions, className: 'dsc-extension-navigation-anchor', 'aria-hidden': true }),
        h('span', { className: 'dsc-rail-hitblock', 'aria-hidden': true })),
      error && h('div', { className: 'dsc-ui dsc-navigation-error' }, h(ErrorLine, { text: error })),
      h(SidebarPinContextMenu, { sidebar })), document.body);
  };
}

// 「更多」main 页面：只是深色空白正文；入口动作全部在左侧二级菜单。
function MoreMain() {
  return h('div', { className: 'dsc-ui dsc-more-page', 'aria-label': '更多' });
}

// 面板无条件注册；侧栏「更多」入口的显示仍由原宿主 entry-customization 判定。
function registerMorePage(ctx) {
  return ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: MORE_PANEL_ID }, function MoreMainPage() {
    return h(MoreMain);
  }));
}

const EMPTY_WORKSPACE_VIEW_SOURCE = {
  getSnapshot: () => undefined,
  subscribe: () => () => {}
};

// 读取全部注册项：即使侧栏呈现被本插件覆盖，原生条目仍拥有视图状态。
function workspaceViewStore(ctx) {
  const unavailable = { ready: false, store: undefined };
  try {
    const entry = ctx.slots.entries('sidebar.workspaces').find(entry =>
      entry.locale === 'workspace' &&
      Object.hasOwn(entry.children ?? {}, 'sidebar.workspaces.directoryFlow'));
    if (!entry) return unavailable;
    if (entry.store == null) return { ready: true, store: undefined };
    const store = entry.store.create?.();
    if (typeof store?.getSnapshot !== 'function' || typeof store.subscribe !== 'function') return unavailable;
    return { ready: true, store };
  } catch (_error) {
    return unavailable;
  }
}

function useWorkspaceView(ctx) {
  const version = useSlotVersion(ctx, ['sidebar.workspaces']);
  const { ready, store } = useMemo(() => workspaceViewStore(ctx), [ctx, version]);
  const snapshot = useSource(store ?? EMPTY_WORKSPACE_VIEW_SOURCE);
  return { ready, store, snapshot };
}

function useArchiveVisibility({ ready, store, snapshot }, archiveFallback) {
  const hostCanWrite = typeof store?.actions?.setArchivedFilter === 'function';
  const localMode = useSource(ready && !hostCanWrite ? archiveFallback : EMPTY_WORKSPACE_VIEW_SOURCE);
  const mode = localMode ?? snapshot?.archivedFilter ?? 'default';
  const write = !ready ? undefined
    : hostCanWrite ? mode => store.actions.setArchivedFilter(mode)
    : mode => archiveFallback.set(mode);
  return { mode, write };
}

const SEARCH_CATEGORIES = [['all', '全部'], ['actions', '操作'], ['chats', '聊天'], ['projects', '项目']];
const EMPTY_SEARCH_SHORTCUT_SOURCE = {
  getSnapshot: () => [],
  subscribe: () => () => {}
};

function useFallbackSearchModalLayer(panel, open, close) {
  useLayoutEffect(() => {
    if (!open) return undefined;
    const node = panel.current;
    const doc = node?.ownerDocument;
    if (!doc) return undefined;
    const opener = doc.activeElement;
    const keyDown = event => {
      const current = panel.current;
      if (!current || event.defaultPrevented || !current.contains(event.target)) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) close();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = Array.from(current.querySelectorAll('input, button')).filter(archiveFocusAvailable);
      const first = items[0], last = items.at(-1);
      const active = doc.activeElement;
      if (!first || active === current || active === (event.shiftKey ? first : last)) {
        event.preventDefault();
        ((event.shiftKey ? last : first) || current).focus();
      }
    };
    doc.addEventListener('keydown', keyDown, true);
    return () => {
      doc.removeEventListener('keydown', keyDown, true);
      queueMicrotask(() => {
        if (doc.activeElement === doc.body && opener?.isConnected) opener.focus({ preventScroll: true });
      });
    };
  }, [panel, open, close]);
}

function SidebarSearchWindow({ ctx, id, archivedFilter, archive, onClose, onNavigate }) {
  const panel = useRef(null);
  const input = useRef(null);
  const composing = useRef(false);
  const alive = useRef(true);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const catalog = useSource(ctx.sessions.list);
  const workspaces = useSource(ctx.workspaces.list);
  const shortcutSource = useMemo(() => ctx.shortcuts?.catalog ?? EMPTY_SEARCH_SHORTCUT_SOURCE, [ctx]);
  const shortcuts = useSource(shortcutSource);
  const subscribe = useCallback(fn => archive.confirmation.subscribe(fn), [archive.confirmation]);
  const snapshot = useCallback(() => archive.confirmation.getSnapshot(), [archive.confirmation]);
  const confirmation = useSyncExternalStore(subscribe, snapshot, snapshot);
  const blocked = Boolean(confirmation);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  const close = useCallback(() => {
    const node = panel.current;
    if (blocked || !node || hasBlockingWindow(node.ownerDocument, node)) return;
    onClose?.();
  }, [blocked, onClose]);
  const useHostModal = typeof useModalLayer === 'function';
  const useSearchModal = useHostModal ? useModalLayer : useFallbackSearchModalLayer;
  useSearchModal(panel, !blocked, close);
  useLayoutEffect(() => {
    if (!blocked) input.current?.focus({ preventScroll: true });
  }, [blocked]);
  const projection = useMemo(
    () => searchWindowProjection(catalog, workspaces, archivedFilter, query),
    [catalog, workspaces, archivedFilter, query]
  );
  const searchText = query.trim().toLowerCase();
  const shortcutOf = commandId => shortcuts.find(item => item.id === commandId);
  const run = async action => {
    setError('');
    try {
      await action();
    } catch (reason) {
      if (alive.current) setError(errorText(reason));
    }
  };
  const startChat = () => run(async () => {
    await ctx.uiWorkspace.startSession();
    if (alive.current) onNavigate?.();
  });
  const openFolder = async () => {
    if (adding) return;
    setAdding(true);
    await run(async () => {
      const picked = await ctx.uiWorkspace.pickDirectory();
      if (!alive.current || !picked) return;
      const path = typeof picked === 'string' ? picked : picked.path;
      if (!path) return;
      const created = await ctx.workspaces.create({ path });
      await ctx.uiWorkspace.openWorkspace(created.workspaceId);
      if (alive.current) onNavigate?.();
    });
    if (alive.current) setAdding(false);
  };
  const openSession = item => run(async () => {
    const latest = ctx.sessions.list.getSnapshot();
    if (!latest.byId[item.sessionId]) throw new Error('目标会话已不存在');
    if (ctx.workspaces.list.getSnapshot().archivedSessionIds.includes(item.sessionId)) {
      await ctx.uiWorkspace.unarchiveSession(item.sessionId);
    } else {
      ctx.uiWorkspace.openSession(item.sessionId);
    }
    if (alive.current) onNavigate?.();
  });
  const openProject = item => run(async () => {
    await ctx.uiWorkspace.openWorkspace(item.workspaceId);
    if (alive.current) onNavigate?.();
  });
  const activate = item => {
    if (!item || item.disabled) return;
    if (item.type === 'action') item.run();
    else if (item.type === 'session') openSession(item);
    else openProject(item);
  };
  const actionItems = (kind === 'all' || kind === 'actions')
    ? [
      {
        key: 'action:new-chat', type: 'action', actionId: 'new-chat', title: '新聊天',
        icon: 'pencil', shortcut: shortcutOf('session.new'), run: startChat, disabled: false
      },
      {
        key: 'action:open-folder', type: 'action', actionId: 'open-folder', title: '打开文件夹',
        icon: 'folder', shortcut: shortcutOf('workspace.add'), run: openFolder, disabled: adding
      }
    ].filter(item => !searchText || item.title.toLowerCase().includes(searchText))
    : [];
  const chatItems = (kind === 'all' || kind === 'chats')
    ? projection.sessions.map(item => ({
      key: 'session:' + item.sessionId, type: 'session', ...item
    })) : [];
  const projectItems = (kind === 'all' || kind === 'projects')
    ? projection.projects.map(item => ({
      key: 'project:' + item.workspaceId, type: 'project', ...item
    })) : [];
  const groups = [];
  const items = [];
  const addGroup = (key, title, rows) => {
    if (!rows.length) return;
    const start = items.length;
    const indexed = rows.map((item, offset) => ({ ...item, index: start + offset }));
    items.push(...indexed);
    groups.push({ key, title, items: indexed });
  };
  addGroup('actions', '快捷操作', actionItems);
  addGroup('chats', '聊天', chatItems);
  addGroup('projects', searchText ? '项目' : '最近项目', projectItems);
  const activeItem = items[activeIndex];
  const activeDescendant = activeItem ? `${id}-option-${activeItem.index}` : undefined;
  useEffect(() => {
    setActiveIndex(current => items.length === 0 ? 0 : Math.min(current, items.length - 1));
  }, [items.length]);
  useEffect(() => {
    const current = items[activeIndex];
    if (!current) return;
    panel.current?.querySelector(`[data-dsc-search-index="${activeIndex}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, items[activeIndex]?.key]);
  const changeQuery = value => {
    setQuery(value);
    setActiveIndex(0);
    setError('');
  };
  const changeKind = value => {
    setKind(value);
    setActiveIndex(0);
    input.current?.focus({ preventScroll: true });
  };
  const inputKeyDown = event => {
    const native = event.nativeEvent || event;
    if (event.defaultPrevented || composing.current || native.isComposing || native.keyCode === 229) return;
    if (!items.length) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex(current => (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length);
      return;
    }
    if (event.key !== 'Enter' || event.repeat) return;
    event.preventDefault();
    activate(items[activeIndex]);
  };
  const renderRow = item => {
    const rowAttrs = item.type === 'action'
      ? { 'data-dsc-search-action': item.actionId }
      : item.type === 'session'
        ? { 'data-dsc-search-session': item.sessionId }
        : { 'data-dsc-search-project': item.workspaceId };
    return h('div', {
      key: item.key,
      id: `${id}-option-${item.index}`,
      role: 'option',
      tabIndex: -1,
      'aria-selected': String(item.index === activeIndex),
      'aria-disabled': item.disabled ? 'true' : undefined,
      'aria-keyshortcuts': item.shortcut?.aria,
      className: 'dsc-search-row' + (item.disabled ? ' is-disabled' : '') + (item.archived ? ' is-archived' : ''),
      'data-dsc-search-index': item.index,
      ...rowAttrs,
      onPointerEnter: () => setActiveIndex(item.index),
      onClick: () => activate(item)
    },
      h('span', { className: 'dsc-search-row-icon', 'aria-hidden': true },
        item.type === 'project'
          ? h(PrototypeIcon, { name: 'siteFolder', className: 'dsc-site-icon' })
          : h(Icon, { name: item.type === 'action' ? item.icon : 'chat', size: 16 })),
      h('span', { className: 'dsc-search-row-title' }, item.title),
      item.type === 'action'
        ? item.shortcut?.keys?.length && h('kbd', { className: 'dsc-search-shortcut', 'aria-hidden': true }, item.shortcut.keys.join(''))
        : h('span', { className: 'dsc-search-row-meta' },
          item.type === 'project'
            ? item.path
            : [item.archived ? '已归档' : '', item.workspaceTitle || '未分组'].filter(Boolean).join(' · ')));
  };
  const overlay = h('div', {
    className: 'dsc-ui dsc-modal dsc-search-overlay', 'data-dsc-search-overlay': ''
  },
    h('div', {
      className: 'dsc-modal__mask', 'aria-hidden': true,
      onMouseDown: event => event.preventDefault(), onClick: close
    }),
    h('div', {
      ref: panel, id, tabIndex: -1,
      className: 'dsc-modal__panel dsc-search-dialog', role: 'dialog',
      'aria-modal': blocked ? undefined : true,
      'aria-labelledby': id + '-title', 'aria-describedby': id + '-description'
    },
      h('h2', { id: id + '-title', className: 'dsc-search-sr-only' }, '搜索对话与项目'),
      h('p', { id: id + '-description', className: 'dsc-search-sr-only' },
        '搜索会话标题、首个关联项目或项目名称，可选择新聊天或打开文件夹。'),
      h('div', { className: 'dsc-search-input-row' },
        h('input', {
          ref: input, type: 'text', value: query,
          'data-dsc-search-input': '', 'data-modal-autofocus': '',
          role: 'combobox', 'aria-label': '搜索标题或项目',
          'aria-autocomplete': 'list', 'aria-expanded': true,
          'aria-controls': id + '-listbox', 'aria-activedescendant': activeDescendant,
          placeholder: '搜索对话与项目', autoComplete: 'off', spellCheck: false,
          onChange: event => changeQuery(event.target.value),
          onKeyDown: inputKeyDown,
          ...windowFormComposition(composing)
        })),
      h(ErrorLine, { text: error || (catalog.error && errorText(catalog.error)) || (workspaces.error && errorText(workspaces.error)) }),
      h('div', {
        id: id + '-listbox', className: 'dsc-search-list',
        role: 'listbox', 'aria-label': '搜索结果', 'data-dsc-search-results': ''
      },
        catalog.phase !== 'ready' && items.length === 0
          ? h('div', { className: 'dsc-search-empty', role: 'status' }, '正在加载会话…')
          : items.length === 0
            ? h('div', { className: 'dsc-search-empty', role: 'status' }, '没有匹配的对话或项目')
            : groups.map(group => h('section', {
              key: group.key, className: 'dsc-search-group',
              role: 'group', 'aria-label': group.title, 'data-dsc-search-section': group.key
            },
              h('div', { className: 'dsc-search-group-title', 'aria-hidden': true }, group.title),
              group.items.map(renderRow)))),
      h('div', { className: 'dsc-search-categories', role: 'group', 'aria-label': '搜索分类' },
        SEARCH_CATEGORIES.map(([value, title]) => h('button', {
          key: value, type: 'button', 'aria-pressed': String(value === kind),
          onClick: () => changeKind(value)
        }, title)))));
  return typeof document !== 'undefined' && document?.body && typeof createPortal === 'function'
    ? createPortal(overlay, document.body)
    : overlay;
}

const EMPTY_UNREAD_SOURCE = { getSnapshot: () => 0, subscribe: () => () => {} };
const notificationUnreadCount = snapshot =>
  Array.isArray(snapshot?.items) ? snapshot.items.reduce((count, item) => count + (item.read ? 0 : 1), 0) : 0;

function NotificationPanelSeat({ source, store, ...props }) {
  const snapshot = useSource(store);
  return h(NotificationPanel, { ...props, source, snapshot });
}

function makeSidebarChrome(ctx, sidebar, archive, archiveFallback, notifications) {
  const completions = createSessionCompletionTracker(ctx);
  ctx.effect(() => completions.start(), 'codex-style: unread session completions');
  ctx.effect(() => registerMorePage(ctx), 'codex-style: more page');
  // 预览的 Remote 命名空间可晚于侧栏就绪，不让它阻塞收件箱或其他侧栏功能。
  if (notifications) ctx.inject(['remote', 'remote.session'], scope =>
    scope.effect(() => notifications.startHistory(scope), 'codex-style: notification preview history'));
  const Tree = makeWorkspaceTree(ctx, completions.store, archive);
  return function SidebarChrome({ renderFactorySlot, useRemoteAccess } = {}) {
    const { panel, pluginRows, taskRows, moreRows, category: selectedCategory, hasMore } = useNavigationDirectory(ctx, sidebar);
    const { collapsed, preview } = useSource(sidebar.store);
    const workspaceView = useWorkspaceView(ctx);
    const { store: view, snapshot: viewState } = workspaceView;
    const { mode: archivedFilter } = useArchiveVisibility(workspaceView, archiveFallback);
    const canUseViewMenu = typeof view?.actions?.setGroupBy === 'function' && typeof view.actions.setOrderBy === 'function';
    const [searchOpen, setSearchOpen] = useState(false);
    const searchWindowId = 'dsc-sidebar-search-window';
    const [notificationOpen, setNotificationOpen] = useState(false);
    const canReadNotificationHistory = useRemoteAccess?.('session/events') !== false;
    const unreadCount = useSource(useMemo(
      () => notifications ? createDerivedSource(notifications.store, notificationUnreadCount) : EMPTY_UNREAD_SOURCE,
      [notifications]
    ));
    const notificationAnchor = useRef(null);
    const notificationPanel = useRef(null);
    const notificationArchive = useRef(null);
    const notificationWorkspaceRequests = useRef(new Set());
    const closeNotifications = useCallback(() => setNotificationOpen(false), []);
    const handoffNotificationArchive = useCallback(request => {
      notificationArchive.current = request;
      sidebar.hold();
      closeNotifications();
    }, [closeNotifications]);
    const [error, setError] = useState('');
    const [geometry, setGeometry] = useState(null);
    const marker = useRef(null);
    const insidePointer = useRef(null);
    const insideFocus = useRef(null);
    const shellElement = useRef(null);
    const lastWidth = useRef(DEFAULT_SIDEBAR_WIDTH);
    const lastSection = useRef('home');
    const section = sidebarSectionOf(selectedCategory, lastSection, hasMore);
    const presentation = useRef({ category: section, mode: 'docked' });
    const searchAnchor = useRef(null);
    const viewAnchor = useRef(null);
    const viewRootPanel = useRef(null);
    const viewChildPanel = useRef(null);
    const viewOrganizeAnchor = useRef(null);
    const viewOrderAnchor = useRef(null);
    const restoreViewFocus = useRef(false);
    const [viewMenu, setViewMenu] = useState(null);
    const [activeOrders, setActiveOrders] = useState({});
    useLayoutEffect(() => {
      const column = marker.current?.closest('[data-slot="sidebar"]')?.parentElement;
      const frame = column?.parentElement;
      if (!column || !frame) return;
      const measure = () => {
        const isCollapsed = frame.hasAttribute('data-sidebar-collapsed');
        const box = column.getBoundingClientRect();
        const targetWidth = parseFloat(getComputedStyle(frame).getPropertyValue('--dsh-windows-sidebar-width')) || box.width;
        if (!isCollapsed && targetWidth >= 264) lastWidth.current = targetWidth;
        // 退场仍保留完整内容宽度；不让宿主收起的 0px 列裁掉淡出过程。
        setGeometry({ left: box.left, top: box.top, height: box.height, width: lastWidth.current });
        sidebar.setCollapsed(isCollapsed);
      };
      measure();
      const size = new ResizeObserver(measure);
      size.observe(column);
      const state = new MutationObserver(measure);
      state.observe(frame, { attributes: true, attributeFilter: ['data-sidebar-collapsed'] });
      window.addEventListener('resize', measure);
      return () => { size.disconnect(); state.disconnect(); window.removeEventListener('resize', measure); };
    }, []);
    // 第三方直接打开原 main，保留最近的二级区域，不给它再造一层目录。
    const visibleCategory = collapsed ? preview : section;
    const shown = geometry !== null && visibleCategory !== null;
    if (shown) presentation.current = { category: visibleCategory, mode: collapsed ? 'floating' : 'docked' };
    const { category, mode } = presentation.current;
    const searchVisible = searchOpen && shown && category === 'home';
    useLayoutEffect(() => { if (searchVisible) sidebar.hold(); }, [searchVisible, sidebar]);
    // 浮卡及其两个独立 portal 属于同一次菜单会话。
    const viewMenuOpen = !!viewMenu && canUseViewMenu && shown && category === 'home';
    useEffect(() => { if (!canUseViewMenu || !shown || category !== 'home') setViewMenu(null); }, [canUseViewMenu, shown, category]);
    useLayoutEffect(() => {
      if (viewMenuOpen) { sidebar.hold(); return; }
      if (!restoreViewFocus.current) return;
      restoreViewFocus.current = false;
      // 分组切换会重挂工具栏；等 ref 指向新按钮再回焦。
      if (shown && category === 'home') viewAnchor.current?.focus({ preventScroll: true });
    }, [viewMenuOpen, shown, category]);
    const inboxOpen = Boolean(notifications && notificationOpen && shown && category === 'home');
    useLayoutEffect(() => { if (inboxOpen) sidebar.hold(); }, [inboxOpen]);
    useEffect(() => { if (!shown || category !== 'home') closeNotifications(); }, [shown, category, closeNotifications]);
    useEffect(closeNotifications, [selectedCategory, closeNotifications]);
    const ownsNotificationArchive = useCallback(
      () => notificationArchive.current && archive.isPending(notificationArchive.current), [archive]);
    const onCommandMenuOpenChange = useCallback(open => {
      if (!sidebar.setCommandMenuOpen(open) || open) return;
      // 命令菜单释放后，仍挂载的视图、通知或搜索浮层继续保活。
      if (searchVisible || viewRootPanel.current || notificationPanel.current || ownsNotificationArchive()) return;
      const shell = shellElement.current;
      const { collapsed, preview } = sidebar.store.getSnapshot();
      const focus = document.activeElement;
      // React 的焦点捕获也涵盖菜单交接的编辑/移除对话框。
      if (collapsed && preview && shell && !shell.matches(':hover') &&
          !shell.contains(focus) && insideFocus.current !== focus) sidebar.leave();
    }, [sidebar, ownsNotificationArchive, searchVisible]);
    const leaveShell = () => {
      if (!searchVisible && !viewMenuOpen && !inboxOpen && !ownsNotificationArchive()) sidebar.leave();
    };
    useEffect(() => {
      const floating = collapsed && Boolean(preview);
      if (searchVisible || (!floating && !inboxOpen)) return;
      const outside = e => {
        if (ownsNotificationArchive()) return;
        if (viewMenuOpen && isInsideMenuTarget(e.target, viewRootPanel, [viewChildPanel, viewAnchor])) return;
        if (inboxOpen && isInsideMenuTarget(e.target, notificationPanel, [notificationAnchor])) return;
        // React 的 capture 会沿 portal 祖先传播，项目菜单/详情卡也属于侧栏。
        if (insidePointer.current !== e && !e.target.closest?.('[data-dsc-preview-trigger]')) sidebar.hide();
      };
      const blur = () => { closeNotifications(); if (floating) sidebar.hide(); };
      const escape = e => {
        if (e.key === 'Escape' && !e.defaultPrevented && !ownsNotificationArchive()) { sidebar.hide(); e.preventDefault(); }
      };
      if (floating) {
        document.addEventListener('pointerdown', outside);
        document.addEventListener('keydown', escape);
      }
      window.addEventListener('blur', blur);
      return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); window.removeEventListener('blur', blur); };
    }, [collapsed, preview, viewMenuOpen, inboxOpen, closeNotifications, ownsNotificationArchive, searchVisible]);
    const run = async action => { setError(''); try { await action(); } catch (e) { setError(errorText(e)); } };
    const pick = id => run(() => { ctx.layout.selectPanel(id); sidebar.hide(); });
    const moreAction = action => run(() => {
      action();
      sidebar.hide();
    });
    const clearSearch = () => setSearchOpen(false);
    const closeView = () => setViewMenu(null);
    const openSearch = () => {
      closeNotifications(); closeView();
      if (collapsed) sidebar.show('home');
      else if (category !== 'home') pick(null);
      setSearchOpen(true);
    };
    useEffect(() => {
      if (!searchOpen || !shown || category === 'home') return;
      setSearchOpen(false);
    }, [searchOpen, shown, category]);
    const onTreeNavigate = () => sidebar.hide();
    const toggleNotifications = () => {
      clearSearch(); closeView();
      if (!inboxOpen) sidebar.hold();
      setNotificationOpen(!inboxOpen);
    };
    const toggleView = () => {
      closeNotifications(); clearSearch();
      setViewMenu(current => current === null ? 'root' : null);
    };
    const applyView = action => {
      restoreViewFocus.current = true;
      closeView();
      run(action);
    };
    const receiveActiveOrders = useCallback(orders => setActiveOrders(orders), []);
    const viewMenuPanel = (() => {
      if (!viewMenuOpen) return null;
      const viewGlyph = name => h('svg', { width: 16, height: 16, 'aria-hidden': true },
        h('use', { href: '#dsw-icon-' + name + '-outline-regular' }));
      const childOpen = viewMenu === 'organize' || viewMenu === 'order';
      const root = h(Popover, {
        anchor: viewAnchor,
        onClose: closeView,
        label: '视图选项',
        width: 182,
        placement: 'bottom-start',
        gap: 6,
        localKeys: true,
        className: 'dsc-view-menu',
        panelRef: viewRootPanel,
        extraRoots: childOpen ? [viewChildPanel] : []
      },
        h('button', {
          ref: viewOrganizeAnchor,
          type: 'button',
          className: 'dsc-view-option',
          role: 'menuitem',
          'aria-haspopup': 'menu',
          'aria-expanded': viewMenu === 'organize',
          onClick: () => setViewMenu('organize')
        }, h(PrototypeIcon, { name: 'siteSidebar', className: 'dsc-site-icon' }), h('span', { className: 'dsc-view-option-label' }, '整理侧边栏'), h(PrototypeIcon, { name: 'siteChevronRight', className: 'dsc-site-icon' })),
        h('button', {
          ref: viewOrderAnchor,
          type: 'button',
          className: 'dsc-view-option',
          role: 'menuitem',
          'aria-haspopup': 'menu',
          'aria-expanded': viewMenu === 'order',
          onClick: () => setViewMenu('order')
        }, h(PrototypeIcon, { name: 'siteSort', className: 'dsc-site-icon' }), h('span', { className: 'dsc-view-option-label' }, '聊天排序方式'), h(PrototypeIcon, { name: 'siteChevronRight', className: 'dsc-site-icon' })));
      const childAnchor = viewMenu === 'organize' ? viewOrganizeAnchor : viewOrderAnchor;
      const closeChild = () => setViewMenu('root');
      const child = !childOpen ? null : viewMenu === 'organize'
        ? h(Popover, {
          key: viewMenu,
          anchor: childAnchor,
          onClose: closeView,
          onEscape: closeChild,
          label: '整理侧边栏',
          width: 182,
          placement: 'right-start',
          gap: 4,
          sideAlignRef: viewRootPanel,
          localKeys: true,
          className: 'dsc-view-menu dsc-view-menu--child',
          panelRef: viewChildPanel,
          extraRoots: [viewRootPanel, viewAnchor]
        },
          h(Option, { title: '分项目显示', leading: h(PrototypeIcon, { name: 'siteFolder', className: 'dsc-site-icon' }), selected: viewState?.groupBy === 'workspace', onClick: () => applyView(() => view.actions.setGroupBy('workspace')) }),
          h(Option, { title: '合并显示', leading: viewGlyph('flat-list'), selected: viewState?.groupBy === 'flat', onClick: () => applyView(() => view.actions.setGroupBy('flat')) }))
        : h(Popover, {
          key: viewMenu,
          anchor: childAnchor,
          onClose: closeView,
          onEscape: closeChild,
          label: '聊天排序方式',
          width: 182,
          placement: 'right-start',
          gap: 4,
          sideAlignRef: viewRootPanel,
          localKeys: true,
          className: 'dsc-view-menu dsc-view-menu--child',
          panelRef: viewChildPanel,
          extraRoots: [viewRootPanel, viewAnchor]
        },
          h(Option, { title: '最近更新', leading: viewGlyph('clock'), selected: viewState?.orderBy === 'updated', onClick: () => applyView(() => view.actions.setOrderBy('updated', {})) }),
          h(Option, { title: '手动排序', leading: viewGlyph('drag-handle'), selected: viewState?.orderBy === 'manual', onClick: () => applyView(() => view.actions.setOrderBy('manual', activeOrders)) }));
      return h(React.Fragment, null, root, child);
    })();
    const pageRows = category === 'tasks' ? taskRows : pluginRows;
    const inset = mode === 'floating' ? 4 : 0;
    const style = geometry ? { left: geometry.left + inset, top: geometry.top + inset, width: Math.min(geometry.width, Math.max(0, window.innerWidth - geometry.left - inset - 8)), height: Math.max(0, geometry.height - inset * 2) } : { visibility: 'hidden' };
    const shell = h('div', {
      ref: node => { shellElement.current = node; if (node) node.inert = !shown; }, id: 'dsc-sidebar-card', className: 'dsc-ui dsc-sidebar-shell', style,
      'data-mode': mode, 'data-section': category, 'data-open': shown, 'aria-hidden': !shown,
      role: mode === 'floating' ? 'dialog' : undefined, 'aria-label': mode === 'floating' ? (category === 'home' ? '首页侧栏' : category === 'tasks' ? '定时任务侧栏' : category === 'more' ? '更多侧栏' : category === 'skills' ? '技能侧栏' : '自定义侧栏') : undefined,
      onPointerEnter: sidebar.hold, onPointerLeave: leaveShell,
      onPointerDownCapture: e => { insidePointer.current = e.nativeEvent; },
      onFocusCapture: e => { insideFocus.current = e.target; sidebar.hold(); }, onBlurCapture: leaveShell,
      onKeyDown: e => { if (collapsed && e.key === 'Escape' && !e.defaultPrevented) { sidebar.hide(); e.preventDefault(); } }
    },
      h('aside', { key: category, className: 'dsc-sidebar', 'aria-label': category === 'home' ? '项目与对话' : category === 'tasks' ? '定时任务' : category === 'more' ? '更多' : category === 'skills' ? '技能' : '自定义' },
        h('div', { className: 'dsc-sidebar__header' }, category === 'home' ? h('div', { className: 'dsc-brand' }, h('img', { className: 'dsc-brand__mark', src: BRAND_MARK, alt: '' }), h('span', { className: 'dsc-brand__wordmark' }, 'deepseek'), h('span', { className: 'dsc-brand__badge' }, 'HARNESS')) : h('strong', { className: 'dsc-section-page-title' }, category === 'tasks' ? '定时任务' : category === 'more' ? '更多' : '自定义'),
          h('div', { className: 'dsc-sidebar__header-actions' },
            category === 'home' && notifications && h('button', {
              type: 'button', ref: notificationAnchor, className: 'dsc-icon-button dsc-notification-trigger',
              title: '通知', 'aria-label': unreadCount ? `通知，${unreadCount} 条未读` : '通知',
              'aria-haspopup': 'dialog', 'aria-expanded': inboxOpen, 'aria-controls': inboxOpen ? SIDEBAR_NOTIFICATION_PANEL_ID : undefined,
              onClick: toggleNotifications
            }, h(PrototypeIcon, { name: 'notificationBell' }),
              unreadCount > 0 && h('span', { className: 'dsc-notification-indicator', 'aria-hidden': true })),
            h('button', {
              type: 'button', ref: searchAnchor, className: 'dsc-icon-button dsc-search-trigger',
              title: '搜索对话与项目', 'aria-label': '搜索对话与项目',
              'aria-haspopup': 'dialog', 'aria-expanded': searchVisible,
              'aria-controls': searchVisible ? searchWindowId : undefined,
              onClick: openSearch
            }, h(Icon, { name: 'search' })))),
        category === 'home' && h('button', { type: 'button', className: 'dsc-new-chat', title: '新聊天', onClick: () => { clearSearch(); run(() => { ctx.uiWorkspace.startSession(); sidebar.hide(); }); } }, h(PrototypeIcon, { name: 'siteNewChat', className: 'dsc-site-icon' }), h('span', null, '新聊天')),
        h(ErrorLine, { text: error }),
        category === 'home' ? h(Tree, {
          tools: false, active: shown, onNavigate: onTreeNavigate, renderFactorySlot, useRemoteAccess, view: viewState, archivedFilter,
          viewAnchor, viewMenuOpen, onToggleViewMenu: canUseViewMenu ? toggleView : undefined,
          onSessionOrder: typeof view?.actions?.setSessionOrder === 'function' ? (workspaceId, order, initialOrders) => view.actions.setSessionOrder(workspaceId, order, initialOrders) : undefined,
          onActiveOrders: receiveActiveOrders, onCommandMenuOpenChange
        }) : category === 'more' ? h('div', { className: 'dsc-secondary-nav' },
          h('p', { className: 'dsc-more-hint' }, '点击名称打开页面，点击图钉管理固定。', h('br'), '也可右键导航图标快捷取消固定。'),
          moreRows.length > 0 && [false, true].map(pinned => {
            const rows = moreRows.filter(row => row.pinned === pinned);
            const label = pinned ? '已固定' : '未固定';
            return h('section', { key: label, className: 'dsc-more-group', 'aria-label': label },
              h('h3', { className: 'dsc-more-group-title' }, label),
              rows.length ? rows.map(row => h('div', { key: row.id, className: 'dsc-more-entry' },
                h('button', { type: 'button', className: 'dsc-secondary-item' + (row.id === panel.activePanelId ? ' is-active' : ''), 'aria-current': row.id === panel.activePanelId ? 'page' : undefined, onClick: () => pick(row.id) }, h(PrototypeIcon, { name: row.id === 'schedules' ? 'tasks' : 'plugins' }), h('span', { className: 'dsc-more-entry-label' }, row.label)),
                h('button', { type: 'button', className: 'dsc-more-pin-button', title: pinned ? '从左侧栏取消固定' : '固定到左侧栏', 'aria-label': pinned ? '取消固定“' + row.label + '”' : '固定“' + row.label + '”到左侧栏', 'aria-pressed': pinned, onClick: () => run(() => sidebar.pins.setPinned(row.id, !pinned)) }, h(Icon, { name: 'pin', size: 16, fill: pinned ? 'currentColor' : 'none' }))))
                : h('p', { className: 'dsc-more-empty' }, pinned ? '暂无已固定项' : '所有导航项均已固定'));
          }),
          h('div', { className: 'dsc-more-separator', role: 'separator' }),
          h('button', { type: 'button', className: 'dsc-secondary-item', onClick: () => moreAction(() => ctx.pluginNavigation.openList()) }, h(PrototypeIcon, { name: 'plugins' }), '浏览更多插件'),
          h('button', { type: 'button', className: 'dsc-secondary-item', onClick: () => moreAction(() => ctx.uiWorkspace.startSession(undefined, { agentPreset: 'cordis', prompt: ctx.locale.bind('entryCustomization')('createPrompt.sidebar'), whenDraftExists: 'append' })) }, h(Icon, { name: 'plus' }), '创建你的插件'))
          : h('div', { className: 'dsc-secondary-nav' }, pageRows.map(row => h('button', { key: row.id, type: 'button', className: 'dsc-secondary-item' + (row.id === panel.activePanelId ? ' is-active' : ''), 'aria-current': row.id === panel.activePanelId ? 'page' : undefined, onClick: () => pick(row.id) }, h(Icon, { name: category === 'tasks' ? 'tasks' : row.id === SKILLS_PANEL_ID ? 'skill' : 'plugins' }), row.label)))));
    return h(React.Fragment, null, h('span', { ref: marker, 'aria-hidden': true }), createPortal(shell, document.body), viewMenuPanel,
      searchVisible && h(SidebarSearchWindow, {
        ctx, id: searchWindowId, archivedFilter, archive, onClose: clearSearch,
        onNavigate: () => { clearSearch(); sidebar.hide(); }
      }),
      inboxOpen && h(NotificationPanelSeat, {
        ctx, source: notifications, store: notifications.store,
        anchor: notificationAnchor, panelRef: notificationPanel,
        id: SIDEBAR_NOTIFICATION_PANEL_ID, onClose: closeNotifications, anchorRevision: geometry,
        canReadHistory: canReadNotificationHistory, archive, onArchiveConfirm: handoffNotificationArchive,
        workspaceRequests: notificationWorkspaceRequests.current
      }));
  };
}

function makeShellChrome(ctx, sidebar) {
  const Navigation = makeNavigationRail(ctx, sidebar);
  const Toggle = makeSidebarToggle(ctx);
  return function ShellChrome() {
    const marker = useRef(null);
    useLayoutEffect(() => {
      // 由公开 overlay/slot 锚点找到它们所属的列，
      // 外壳仅增加插件标记；宽度通过已有布局动作初始化，不改写 grid 或搬移 DOM。
      const overlay = marker.current?.closest('[data-shell-overlay]');
      const frame = overlay?.parentElement;
      if (!frame) return;
      const saved = [];
      const mark = (element, name, value = '') => {
        if (!element) return;
        saved.push([element, name, element.getAttribute(name)]);
        element.setAttribute(name, value);
      };
      // main 插槽外还有 MainPanel；圆角裁剪属于 frame 的直接子列，不能标到内层。
      const columnFor = slot => {
        let element = frame.querySelector(`[data-slot="${slot}"]`);
        while (element && element.parentElement !== frame) element = element.parentElement;
        return element;
      };
      mark(document.body, 'data-dsh-codex-chrome', PLUGIN_VERSION);
      mark(frame, 'data-dsc-frame');
      mark(columnFor('sidebar'), 'data-dsc-sidebar-column');
      mark(columnFor('main'), 'data-dsc-center-column');
      const restoreWidth = initializeSidebarWidth(ctx);
      return () => {
        restoreWidth?.();
        saved.reverse().forEach(([element, name, previous]) => {
          if (previous === null) element.removeAttribute(name); else element.setAttribute(name, previous);
        });
      };
    }, []);
    return h(React.Fragment, null, h('span', { ref: marker, hidden: true }), h(Navigation), h(Toggle));
  };
}

// 此常驻入口不替换 AppFrame，也不修改系统标题栏；collapsed 时仍可重新打开侧栏。
function makeSidebarToggle(ctx) {
  return function SidebarToggle() {
    return createPortal(h('div', { className: 'dsc-ui dsc-window-sidebar-toggle' }, h('button', { type: 'button', className: 'dsc-icon-button', title: '显示或隐藏侧边栏', 'aria-label': '显示或隐藏侧边栏', onClick: () => ctx.layout.toggleSidebar() }, h('svg', { viewBox: '0 0 16 16', width: 16, height: 16, fill: 'none', stroke: 'currentColor', strokeWidth: 1.2, 'aria-hidden': true }, h('rect', { x: 2, y: 3, width: 12, height: 10, rx: 1.5 }), h('path', { d: 'M6 3v10' })))), document.body);
  };
}

// 视图胶囊只按宿主公开锚点工作：行宽和滑块几何都来自真实 DOM 测量，
// 不绑定具体视图 id，也不改宿主的注册、排序、固定/取消固定或选中状态。
// 宿主按 (行宽 - 48) / 120 估算可见视图；这是偏保守的固定预算（真实中文标签约 40-56px）。
// 这里不再用预算反推可见数：行宽放到内容宽，让宿主尽量多渲染；
// 胶囊用 --dsc-view-max-width 收缩到 actions 右侧的真实剩余空间，长标签在胶囊内省略。
const VIEW_MORE_RESERVE = 40; // 更多按钮 24px + 间距 + 胶囊边框/内边距余量
const VIEW_ROW_GAP = 8; // 与左侧 actions 的间距
const VIEW_ROW_MIN_INLINE = 120; // 低于此宽度改为独立一行，避免胶囊被压到不可读
const VIEW_ROW_NARROW = 640; // 与 header.css 的容器查询阈值一致

// 行宽决定宿主渲染几个视图；胶囊最大宽度决定它实际能占多少。
// 两者分开后，宿主不会因为固定 120px 预算把本可放下的视图提前收进四格菜单。
function viewRowPlan({ contentWidth, actionsWidth, narrow, summaryWidth = 0 }) {
  if (!(contentWidth > 0)) return null;
  const used = Number.isFinite(actionsWidth) ? Math.max(0, actionsWidth) : 0;
  const summaryReserve = Number.isFinite(summaryWidth) ? Math.max(0, summaryWidth) : 0;
  const available = Math.max(0, contentWidth - used - VIEW_ROW_GAP - summaryReserve);
  if (narrow || available < VIEW_ROW_MIN_INLINE) {
    return { mode: 'stacked', width: contentWidth, capsule: summaryReserve ? Math.max(0, contentWidth - VIEW_MORE_RESERVE - summaryReserve) : null };
  }
  return {
    mode: 'inline',
    width: contentWidth,
    capsule: Math.max(0, available - VIEW_MORE_RESERVE)
  };
}

// 白色滑块相对 tablist 的 padding box 定位；边框宽度由计算样式提供。
function viewSliderBox({ tabsLeft, tabsBorderLeft, tabLeft, tabWidth }) {
  return { left: Math.max(0, tabLeft - tabsLeft - tabsBorderLeft), width: Math.max(0, tabWidth) };
}

// 可脱离 React 测试的 DOM 呈现器：加可释放标记/变量、写测量行宽与滑块几何。
function createConversationHeaderPresenter({ header, window: win, document: doc, MutationObserver: Mutation, ResizeObserver: Resize }) {
  const view = win || header.ownerDocument?.defaultView || globalThis;
  const documentRef = doc || header.ownerDocument || globalThis.document;
  const MutationClass = Mutation || view.MutationObserver || globalThis.MutationObserver;
  const ResizeClass = Resize || view.ResizeObserver || globalThis.ResizeObserver;
  const attributes = new Map();
  const properties = new Map();
  const observed = new Set();
  let frame = null;
  let disposed = false;
  let activeAttributes = new Set();
  let activeProperties = new Set();
  const getStyle = node => {
    try {
      const owner = node?.ownerDocument?.defaultView;
      const reader = owner?.getComputedStyle || view.getComputedStyle || globalThis.getComputedStyle;
      return reader ? reader(node) : {};
    } catch (_error) {
      return {};
    }
  };
  const requestFrame = typeof view.requestAnimationFrame === 'function' ? fn => view.requestAnimationFrame(fn) : fn => { fn(); return null; };
  const cancelFrame = typeof view.cancelAnimationFrame === 'function' ? id => view.cancelAnimationFrame(id) : () => {};
  const restoreAttributes = (node, saved) => {
    if (!node || typeof node.setAttribute !== 'function') return;
    for (const [name, value] of saved) {
      if (value === null) node.removeAttribute(name); else node.setAttribute(name, value);
    }
  };
  const rememberAttribute = (node, name) => {
    let saved = attributes.get(node);
    if (!saved) attributes.set(node, saved = new Map());
    if (!saved.has(name)) saved.set(name, node.getAttribute(name));
  };
  const mark = (node, name) => {
    if (!node) return;
    activeAttributes.add(node);
    rememberAttribute(node, name);
    if (!node.hasAttribute(name)) node.setAttribute(name, '');
  };
  const unmark = (node, name) => {
    const saved = attributes.get(node);
    if (!saved || !saved.has(name)) return;
    const value = saved.get(name);
    if (node.isConnected !== false) {
      if (value === null) node.removeAttribute(name); else node.setAttribute(name, value);
    }
    saved.delete(name);
    if (saved.size === 0) attributes.delete(node);
  };
  const restoreProperties = (node, saved) => {
    if (!node?.style || typeof node.style.setProperty !== 'function') return;
    for (const [name, [value, priority]] of saved) {
      if (value) node.style.setProperty(name, value, priority); else node.style.removeProperty(name);
    }
  };
  const rememberProperty = (node, name) => {
    let saved = properties.get(node);
    if (!saved) properties.set(node, saved = new Map());
    if (!saved.has(name)) {
      saved.set(name, [node.style.getPropertyValue(name), typeof node.style.getPropertyPriority === 'function' ? node.style.getPropertyPriority(name) : '']);
    }
  };
  // value 为 null 时恢复插件接管前的值；CSS 里用默认值兜底。
  const applyProperty = (node, name, value) => {
    if (!node?.style || typeof node.style.setProperty !== 'function') return;
    activeProperties.add(node);
    rememberProperty(node, name);
    if (value === null || value === undefined) {
      const saved = properties.get(node)?.get(name);
      if (saved && saved[0]) node.style.setProperty(name, saved[0], saved[1]); else node.style.removeProperty(name);
    } else {
      const text = String(value);
      if (node.style.getPropertyValue(name) !== text) node.style.setProperty(name, text);
    }
  };
  // actions 是拉伸的 grid/flex 容器，容器自身宽度不能代表内容占用；
  // 取直接 flex 项（穿透 display:contents 包装层）的最右边缘。
  const usedRight = element => {
    let right = 0;
    const walk = node => {
      for (const child of node?.children || []) {
        if (getStyle(child).display === 'contents') { walk(child); continue; }
        const rect = typeof child.getBoundingClientRect === 'function' ? child.getBoundingClientRect() : null;
        if (rect && rect.width > 0) right = Math.max(right, Number.isFinite(rect.right) ? rect.right : rect.left + rect.width);
      }
    };
    walk(element);
    return right;
  };
  const observe = node => {
    if (!ResizeClass || !node || observed.has(node)) return;
    observed.add(node);
    resizeObserver.observe(node);
  };
  const resizeObserver = ResizeClass ? new ResizeClass(() => schedule()) : null;
  const mutationObserver = MutationClass ? new MutationClass(records => { if (records.length) schedule(); }) : null;
  const prune = () => {
    for (const node of [...observed]) {
      if (node.isConnected === false) {
        resizeObserver?.unobserve?.(node);
        observed.delete(node);
      }
    }
  };
  const schedule = () => {
    if (disposed || frame !== null) return;
    frame = requestFrame(sync);
  };
  const sync = () => {
    frame = null;
    if (disposed) return;
    activeAttributes = new Set();
    activeProperties = new Set();
    const headerRect = typeof header.getBoundingClientRect === 'function' ? header.getBoundingClientRect() : { left: 0, width: 0 };
    const headerStyle = getStyle(header);
    const borderLeft = parseFloat(headerStyle.borderLeftWidth) || 0;
    const paddingLeft = parseFloat(headerStyle.paddingLeft) || 0;
    const paddingRight = parseFloat(headerStyle.paddingRight) || 0;
    const contentLeft = (headerRect.left || 0) + borderLeft + paddingLeft;
    const contentWidth = Math.max(0, (header.clientWidth || headerRect.width || 0) - paddingLeft - paddingRight);
    const corner = header.querySelector('[data-conversation-header-corner]');
    const row = corner?.parentElement;
    const tabs = header.querySelector('[data-conversation-tabs]');
    let actions = null;
    if (row && corner) {
      mark(header, 'data-dsc-conversation-header');
      mark(row, 'data-dsc-header-title-row');
      const navigation = row.querySelector('nav[aria-label]');
      mark(navigation?.parentElement, 'data-dsc-header-title-cluster');
      mark(navigation, 'data-dsc-header-navigation');
      // 末项是当前标题容器；只标记它，祖先面包屑按钮与操作保持原样。
      mark(navigation?.lastElementChild, 'data-dsc-header-title');
      actions = row.querySelector('[data-slot="conversation.session.header.actions"]')?.parentElement;
      mark(actions, 'data-dsc-header-actions');
      mark(row.querySelector('[data-slot="conversation.session.header.utilities"]')?.parentElement, 'data-dsc-header-utilities');
      mark(row.querySelector('[data-slot="conversation.session.header.utilities"] [data-open-target="directory"]')?.parentElement, 'data-dsc-header-open-in-app');
      mark(corner, 'data-dsc-header-corner');
    }
    if (tabs) {
      mark(tabs, 'data-dsc-view-switch');
      // rc.2 的 tablist 本身是行；rc.3 的父行还拥有原生更多视图菜单。
      const tabsRow = tabs.parentElement !== header && tabs.parentElement?.getAttribute('data-slot') !== 'conversation.session.header' ? tabs.parentElement : null;
      mark(tabsRow, 'data-dsc-header-view-row');
      const buttons = [...tabs.querySelectorAll('[role="tab"]')];
      const active = buttons.findIndex(button => button.getAttribute('aria-selected') === 'true');
      for (const [name, value] of [['--dsc-view-count', Math.max(1, buttons.length)], ['--dsc-view-index', Math.max(0, active)], ['--dsc-view-active', active >= 0 ? 1 : 0]]) {
        applyProperty(tabs, name, value);
      }
      // 行宽放到内容宽让宿主尽量多渲染；胶囊用实际剩余空间收缩，避免提前收进四格。
      if (tabsRow) {
        const summary = [...tabsRow.children].find(node => node.hasAttribute('data-dsc-session-summary-trigger'));
        const buttonWidth = summary?.getBoundingClientRect().width || 0;
        const summaryWidth = buttonWidth > 0 ? buttonWidth + (parseFloat(getStyle(tabsRow).columnGap) || 6) : 0;
        const plan = viewRowPlan({
          contentWidth,
          actionsWidth: actions ? Math.max(0, usedRight(actions) - contentLeft) : 0,
          narrow: contentWidth <= VIEW_ROW_NARROW,
          summaryWidth
        });
        observe(summary);
        if (plan?.mode === 'inline') {
          unmark(header, 'data-dsc-header-views-own-row');
          applyProperty(tabsRow, '--dsc-view-row-width', Math.round(plan.width) + 'px');
          applyProperty(tabs, '--dsc-view-max-width', Math.round(plan.capsule) + 'px');
        } else {
          mark(header, 'data-dsc-header-views-own-row');
          applyProperty(tabsRow, '--dsc-view-row-width', null);
          applyProperty(tabs, '--dsc-view-max-width', plan?.capsule == null ? null : Math.round(plan.capsule) + 'px');
        }
      }
      // 白滑块跟随实际选中项；选中项被固定在“更多”菜单时不显示。
      const tabsRect = typeof tabs.getBoundingClientRect === 'function' ? tabs.getBoundingClientRect() : null;
      const tabRect = active >= 0 && typeof buttons[active].getBoundingClientRect === 'function' ? buttons[active].getBoundingClientRect() : null;
      if (tabsRect && tabRect && tabRect.width > 0) {
        const box = viewSliderBox({
          tabsLeft: tabsRect.left,
          tabsBorderLeft: parseFloat(getStyle(tabs).borderLeftWidth) || 0,
          tabLeft: tabRect.left,
          tabWidth: tabRect.width
        });
        applyProperty(tabs, '--dsc-view-left', box.left.toFixed(2) + 'px');
        applyProperty(tabs, '--dsc-view-width', box.width.toFixed(2) + 'px');
      } else {
        applyProperty(tabs, '--dsc-view-left', '0px');
        applyProperty(tabs, '--dsc-view-width', '0px');
      }
      observe(tabs);
    }
    observe(actions);
    prune();
    for (const [element, saved] of [...attributes]) if (!activeAttributes.has(element)) { restoreAttributes(element, saved); attributes.delete(element); }
    for (const [element, saved] of [...properties]) if (!activeProperties.has(element)) { restoreProperties(element, saved); properties.delete(element); }
  };
  sync();
  if (mutationObserver) mutationObserver.observe(header, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['aria-selected'] });
  observe(header);
  view.addEventListener?.('resize', schedule);
  try {
    const ready = documentRef?.fonts?.ready;
    if (ready && typeof ready.then === 'function') ready.then(() => { if (!disposed) schedule(); }).catch(() => {});
  } catch (_error) {}
  return {
    sync,
    dispose() {
      if (disposed) return;
      disposed = true;
      if (frame !== null) { cancelFrame(frame); frame = null; }
      mutationObserver?.disconnect();
      resizeObserver?.disconnect();
      view.removeEventListener?.('resize', schedule);
      for (const [element, saved] of attributes) restoreAttributes(element, saved);
      attributes.clear();
      for (const [element, saved] of properties) restoreProperties(element, saved);
      properties.clear();
      observed.clear();
    }
  };
}

// 公开的会话头 leading 座负责留位；仅收起二级侧栏时显示，不覆盖标题。
// 保留原生头部、视图按钮和子槽所有权，仅从公开锚点添加可释放的布局标记。
function useConversationHeaderChrome(marker, enabled) {
  useLayoutEffect(() => {
    if (!enabled) return undefined;
    const header = marker.current?.closest('header');
    if (!header) return undefined;
    const presenter = createConversationHeaderPresenter({ header });
    return () => presenter.dispose();
  }, [marker, enabled]);
}

// 工作区归属只读宿主公开数据：sessions.list 的 retainedBy.mainView 定位当前会话，
// Summary 的 cwd 与官方 ConversationContent 同一读取路径；workspaces.items 的
// sessionIds 是多引用权威归属。多引用时仅用 cwd 唯一消歧，无法消歧则不显示。
function normalizedWorkspacePath(value) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
}
function workspacePathRank(workspace, cwd) {
  const path = normalizedWorkspacePath(workspace?.path);
  if (!path || !cwd || (cwd !== path && !cwd.startsWith(path + '/'))) return -1;
  return path.length;
}
function currentMainSessionId(sessions) {
  const ids = Array.isArray(sessions?.ids) ? sessions.ids : [];
  const active = ids.filter(id => ((sessions.byId?.[id]?.retainedBy?.mainView ?? 0) > 0));
  return active.length === 1 ? active[0] : null;
}
function pickSessionWorkspace(sessions, workspaces) {
  const sessionId = currentMainSessionId(sessions);
  if (sessionId === null) return null;
  const items = Array.isArray(workspaces?.items) ? workspaces.items : [];
  const owners = items.filter(item => Array.isArray(item.sessionIds) && item.sessionIds.includes(sessionId));
  if (owners.length === 1) return owners[0];
  // 无权威成员或存在多个共享引用时，cwd 只用于唯一匹配；0/多匹配一律隐藏。
  const pool = owners.length > 1 ? owners : items;
  const cwd = normalizedWorkspacePath(sessions.byId?.[sessionId]?.cwd);
  if (!cwd) return null;
  const ranked = pool.map(workspace => [workspacePathRank(workspace, cwd), workspace]).filter(([rank]) => rank >= 0);
  if (ranked.length === 0) return null;
  const mostSpecific = Math.max(...ranked.map(([rank]) => rank));
  const best = ranked.filter(([rank]) => rank === mostSpecific);
  return best.length === 1 ? best[0][1] : null;
}
function makeCollapsedNewChat(ctx) {
  return function ConversationHeaderLeading() {
    const marker = useRef(null);
    const sessions = useSource(ctx.sessions.list);
    const workspaces = useSource(ctx.workspaces.list);
    const headerEnabled = useSource(headerPresentation);
    useConversationHeaderChrome(marker, headerEnabled);
    const workspace = useMemo(() => pickSessionWorkspace(sessions, workspaces), [sessions, workspaces]);
    const name = workspace ? workspace.title || workspace.path || '' : '';
    const anchor = useRef(null);
    const [tip, setTip] = useState(null);
    const showTip = useCallback(() => {
      const box = anchor.current?.getBoundingClientRect?.();
      if (box) setTip({ left: box.left + box.width / 2, top: box.top });
    }, []);
    const hideTip = useCallback(() => setTip(null), []);
    useEffect(() => { setTip(null); }, [name, workspace?.workspaceId, currentMainSessionId(sessions)]);
    // startSession 返回 void；异步创建、导航和失败通知都由宿主处理。
    return h('div', { ref: marker, className: 'dsc-ui dsc-header-leading' },
      name && h('span', {
        ref: anchor, className: 'dsc-workspace-mark', tabIndex: 0, 'aria-label': name,
        onPointerEnter: showTip, onPointerLeave: hideTip, onFocus: showTip, onBlur: hideTip
      }, headerEnabled
        ? h(PrototypeIcon, { name: 'siteFolder', className: 'dsc-site-icon' })
        : h(Icon, { name: 'folder' })),
      h('div', { className: 'dsc-collapsed-new-chat' },
        h('button', { type: 'button', className: 'dsc-icon-button', title: '新建对话', 'aria-label': '新建对话', onClick: () => ctx.uiWorkspace.startSession() }, h(PrototypeIcon, { name: 'siteNewChat', className: 'dsc-site-icon' }))),
      tip && createPortal(h('div', { className: 'dsc-ui dsc-workspace-tooltip', role: 'tooltip', style: { left: tip.left, top: tip.top - 6 } }, name), document.body));
  };
}

// 公开 sidebar.footer.action 的第三方入口：只在齿轮菜单打开时把宿主原生节点呈现为菜单上方独立分组。
// 只读公开 data-slot 锚点与 entries 计数；不重渲染、不复制、不搬移、不代发点击。
function footerActionRoot(documentRef) {
  const slot = documentRef && typeof documentRef.querySelector === 'function' ? documentRef.querySelector('[data-slot="sidebar.footer.action"]') : null;
  if (!slot || typeof slot.closest !== 'function') return null;
  if (!slot.closest('[data-slot="sidebar"]')) return null;
  // 抽屉布局里宿主列自带 transform 与裁剪，固定定位不可靠；按约定跳过。
  if (slot.closest('[data-sidebar-drawer]')) return null;
  const host = slot.parentElement;
  if (!host) return null;
  return { slot, host, base: host.parentElement };
}
// 分组紧贴菜单上方：0 个入口、抽屉布局或菜单尚未定位时不占空间。
function footerActionPlan({ entries, drawer, menuRect, viewportHeight }) {
  if (!(Number(entries) > 0) || drawer) return null;
  if (!menuRect || !(menuRect.width > 0)) return null;
  const height = Number(viewportHeight) > 0 ? Number(viewportHeight) : 0;
  const bottom = Math.max(8, Math.round(Math.max(0, height - menuRect.top) + 4));
  // 面板底边距视口底部 bottom，上方至少留得下 48px 的独立分组。
  const maxHeight = height - bottom - 8;
  if (maxHeight < 48) return null;
  return { left: Math.max(8, Math.round(menuRect.left)), width: Math.max(0, Math.round(menuRect.width)), bottom, maxHeight };
}
// 注册数大于 0 不代表已有可渲染入口：Cordis 无 inventory、插件返回 null、
// 渲染失败留下的 data-slot-error 空占位、display:none 的入口都可能是空的。
// 检查入口内的控件/文字及隐藏状态；不依赖侧栏祖先的布局矩形或 visibility，
// 因为收起态宿主会隐藏整个 footArea，而呈现器需要重新显示真实入口。
function footerActionHasContent(slot) {
  if (!slot || typeof slot.querySelectorAll !== 'function') return false;
  const available = node => {
    let current = node;
    while (current && current !== slot) {
      if (typeof current.hasAttribute === 'function' && (current.hasAttribute('hidden') || current.getAttribute('aria-hidden') === 'true')) return false;
      const view = current.ownerDocument && current.ownerDocument.defaultView;
      if (view && typeof view.getComputedStyle === 'function' && view.getComputedStyle(current).display === 'none') return false;
      current = current.parentElement;
    }
    return current === slot;
  };
  const isControl = node => {
    const tag = String((node && node.tagName) || '').toUpperCase();
    if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return true;
    if (tag === 'A') return !!(typeof node.hasAttribute === 'function' && node.hasAttribute('href'));
    if (tag === 'SVG' || tag === 'IMG' || tag === 'CANVAS' || tag === 'VIDEO') return true;
    return !!(node && typeof node.getAttribute === 'function' && node.getAttribute('role') === 'button');
  };
  const ownText = node => {
    if (!node || typeof node.textContent !== 'string') return false;
    if (node.childNodes && node.childNodes.length > 0) {
      for (const child of node.childNodes) if (child && child.nodeType === 3 && String(child.textContent || '').trim() !== '') return true;
      return false;
    }
    return node.textContent.trim() !== '';
  };
  for (const entry of slot.children ? [...slot.children] : []) {
    if (!entry) continue;
    if (typeof entry.hasAttribute === 'function' && entry.hasAttribute('hidden')) continue;
    const nodes = [entry];
    if (typeof entry.querySelectorAll === 'function') nodes.push(...entry.querySelectorAll('*'));
    for (const node of nodes) {
      if (!available(node)) continue;
      if (isControl(node) || ownText(node)) return true;
    }
  }
  return false;
}
// 可脱离 React 测试的 DOM 呈现器：加可释放标记/变量并把原生按钮移出 Tab 序列（方向键仍可达）。
function createFooterActionPresenter({ document: doc, window: win, readEntries, readPanelRect, onRoot = () => {} }) {
  const attributes = new Map();
  const properties = new Map();
  const tabIndexes = new Map();
  const clearMarked = new Map();
  let rootElement = null;
  let disposed = false;
  const rememberAttribute = (node, name) => {
    let saved = attributes.get(node);
    if (!saved) attributes.set(node, saved = new Map());
    if (!saved.has(name)) saved.set(name, node.getAttribute(name));
  };
  const mark = (node, name, value = '') => {
    if (!node) return;
    rememberAttribute(node, name);
    if (node.getAttribute(name) !== value) node.setAttribute(name, value);
  };
  const rememberProperty = (node, name) => {
    let saved = properties.get(node);
    if (!saved) properties.set(node, saved = new Map());
    if (saved.has(name) || !node.style) return;
    saved.set(name, [node.style.getPropertyValue(name), typeof node.style.getPropertyPriority === 'function' ? node.style.getPropertyPriority(name) : '']);
  };
  const applyProperty = (node, name, value) => {
    if (!node || !node.style) return;
    rememberProperty(node, name);
    if (node.style.getPropertyValue(name) !== value) node.style.setProperty(name, value);
  };
  const restoreProperty = (node, name) => {
    const saved = properties.get(node);
    if (!saved || !saved.has(name)) return;
    const [value, priority] = saved.get(name);
    if (node.isConnected && node.style) {
      if (value) node.style.setProperty(name, value, priority); else node.style.removeProperty(name);
    }
    saved.delete(name);
    if (saved.size === 0) properties.delete(node);
  };
  const unmark = (node, name) => {
    const saved = attributes.get(node);
    if (saved && saved.has(name)) {
      const value = saved.get(name);
      if (node.isConnected) {
        if (value === null) node.removeAttribute(name); else node.setAttribute(name, value);
      }
      saved.delete(name);
      if (saved.size === 0) attributes.delete(node);
    }
    clearMarked.delete(node);
  };
  // 分组落在宿主侧栏列层叠上下文内、低于自有 rail；菜单打开期间只让 rail 与分组
  // 竖向重叠的区段放行点击，其余 rail 面积由透明命中层继续阻挡，重叠的 rail 图标临时隐藏。
  const syncClear = (plan, host) => {
    const rail = doc && typeof doc.querySelector === 'function' ? doc.querySelector('.dsc-independent-rail') : null;
    const next = new Map();
    let clearTop = null;
    if (rail && typeof rail.getBoundingClientRect === 'function' && typeof host.getBoundingClientRect === 'function') {
      const railRect = rail.getBoundingClientRect();
      const hostRect = host.getBoundingClientRect();
      const horizontal = plan.left < railRect.right && plan.left + plan.width > railRect.left;
      const vertical = hostRect.bottom > railRect.top && hostRect.top < railRect.bottom;
      if (horizontal && vertical) {
        clearTop = Math.max(0, Math.min(railRect.height, Math.round(hostRect.top - railRect.top)));
        next.set(rail, 'data-dsc-app-footer-clear');
        if (typeof rail.querySelectorAll === 'function') {
          for (const item of rail.querySelectorAll('.dsc-rail__item')) {
            const box = typeof item.getBoundingClientRect === 'function' ? item.getBoundingClientRect() : null;
            if (box && box.bottom > hostRect.top && box.top < hostRect.bottom) next.set(item, 'data-dsc-app-footer-clear-item');
          }
        }
      }
    }
    for (const [node, marker] of [...clearMarked]) {
      if (next.get(node) === marker) continue;
      unmark(node, marker);
      if (marker === 'data-dsc-app-footer-clear') restoreProperty(node, '--dsc-app-footer-clear-top');
    }
    for (const [node, marker] of next) {
      if (clearMarked.get(node) !== marker) { mark(node, marker); clearMarked.set(node, marker); }
    }
    if (clearTop !== null) {
      for (const [node, marker] of next) {
        if (marker === 'data-dsc-app-footer-clear') applyProperty(node, '--dsc-app-footer-clear-top', clearTop + 'px');
      }
    }
  };
  const publishRoot = node => {
    if (rootElement === node) return;
    rootElement = node;
    onRoot(node);
  };
  const restore = () => {
    if (disposed && attributes.size === 0 && properties.size === 0 && tabIndexes.size === 0) return;
    for (const [node, saved] of attributes) {
      if (!node.isConnected) continue;
      for (const [name, value] of saved) {
        if (value === null) node.removeAttribute(name); else node.setAttribute(name, value);
      }
    }
    attributes.clear();
    for (const [node, saved] of properties) {
      if (!node.isConnected) continue;
      for (const [name, [value, priority]] of saved) {
        if (value) node.style.setProperty(name, value, priority); else node.style.removeProperty(name);
      }
    }
    properties.clear();
    for (const [node, value] of tabIndexes) if (node.isConnected) node.tabIndex = value;
    tabIndexes.clear();
    clearMarked.clear();
    publishRoot(null);
  };
  const sync = () => {
    if (disposed) return;
    let entries = 0;
    try { entries = Number(readEntries && readEntries()) || 0; } catch (_error) { entries = 0; }
    const target = footerActionRoot(doc);
    const menuRect = target ? readPanelRect && readPanelRect() : null;
    const plan = target ? footerActionPlan({ entries, drawer: false, menuRect, viewportHeight: win && win.innerHeight }) : null;
    // 注册数只说明“有人登记”，不足以证明已渲染；空 slot 不占样式、不改宿主布局。
    if (!target || !plan || !footerActionHasContent(target.slot)) { restore(); return; }
    const { slot, host, base } = target;
    mark(host, 'data-dsc-app-footer-host');
    mark(base, 'data-dsc-app-footer-base');
    applyProperty(host, '--dsc-app-footer-left', plan.left + 'px');
    applyProperty(host, '--dsc-app-footer-width', plan.width + 'px');
    applyProperty(host, '--dsc-app-footer-bottom', plan.bottom + 'px');
    applyProperty(host, '--dsc-app-footer-max-height', plan.maxHeight + 'px');
    for (const child of slot.children ? [...slot.children] : []) {
      if (!child || typeof child.tagName !== 'string') continue;
      mark(child, 'data-dsc-app-footer-entry');
      // 宿主收起态只给这些入口渲染图标（第三方按 wide=false 省略文字节点）；
      // 分组里用按钮的无障碍名称补一个可见标签，展开态已有原生文字时自动不生效。
      const button = typeof child.querySelectorAll === 'function' ? child.querySelectorAll('button')[0] : null;
      const text = typeof child.textContent === 'string' ? child.textContent.replace(/\s+/g, '') : '';
      const label = button ? String(button.getAttribute('aria-label') || button.getAttribute('title') || '').trim() : '';
      if (button && text === '' && label) mark(button, 'data-dsc-app-footer-label', label);
      else if (button) unmark(button, 'data-dsc-app-footer-label');
    }
    if (typeof host.querySelectorAll === 'function') {
      for (const node of host.querySelectorAll('button, a[href], input, select, textarea, [tabindex]')) {
        if (!tabIndexes.has(node)) tabIndexes.set(node, node.tabIndex);
        if (node.tabIndex !== -1) node.tabIndex = -1;
      }
    }
    syncClear(plan, host);
    publishRoot(host);
  };
  return {
    sync,
    root: () => rootElement,
    dispose() {
      disposed = true;
      restore();
    }
  };
}
// 入口可能在菜单打开期间返回 null、被隐藏或整组替换：只监听 slot 自身的子节点与
// 显示相关属性；本组件写入的 data-*/tabindex/CSS 变量不在观察范围内，不会自激。
function watchFooterActionSlot(schedule, documentRef, Observer = typeof MutationObserver === 'function' ? MutationObserver : null) {
  if (!documentRef || typeof Observer !== 'function') return () => {};
  let observer = null;
  let target = null;
  const bind = () => {
    const slot = documentRef.querySelector('[data-slot="sidebar.footer.action"]');
    if (slot === target) return;
    if (observer) observer.disconnect();
    target = slot;
    observer = slot ? new Observer(() => { bind(); schedule(); }) : null;
    if (observer) observer.observe(slot, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'hidden', 'class', 'aria-hidden'] });
  };
  bind();
  const disconnect = () => {
    if (observer) observer.disconnect();
    observer = null;
    target = null;
  };
  disconnect.refresh = bind;
  return disconnect;
}
// 菜单打开期间跟踪公开 footer 入口；关闭时恢复属性并把焦点送回齿轮。
function useHostFooterActions(ctx, open, menuRef, anchorRef) {
  const [groupRoot, setGroupRoot] = useState(null);
  useLayoutEffect(() => {
    if (!open || typeof document === 'undefined') { setGroupRoot(null); return undefined; }
    let frame = 0;
    let lastFooterFocus = null;
    const presenter = createFooterActionPresenter({
      document,
      window,
      readEntries: () => {
        try { return ctx.slots.entriesOfSlot('sidebar.footer.action').length; } catch (_error) { return 0; }
      },
      readPanelRect: () => {
        const panel = menuRef.current;
        return panel && panel.style.visibility !== 'hidden' ? panel.getBoundingClientRect() : null;
      },
      onRoot: element => { setGroupRoot(previous => (previous === element ? previous : element)); }
    });
    // 宿主移除按钮时 activeElement 可能先退回 body，再通知槽位观察器。
    const rememberFocus = e => { lastFooterFocus = presenter.root()?.contains(e.target) ? e.target : null; };
    document.addEventListener('focusin', rememberFocus, true);
    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        disconnectContent.refresh?.();
        const before = document.activeElement;
        const focused = presenter.root()?.contains(before) ? before : lastFooterFocus;
        presenter.sync();
        const active = document.activeElement;
        if (focused && (active === focused || active === document.body) &&
            (!presenter.root()?.contains(focused) || !focused.getClientRects().length)) {
          lastFooterFocus = null;
          anchorRef.current?.focus({ preventScroll: true });
        }
      });
    };
    const disconnectContent = watchFooterActionSlot(schedule, document);
    presenter.sync();
    const sidebar = document.querySelector('[data-slot="sidebar"]');
    const observer = sidebar && typeof MutationObserver === 'function' ? new MutationObserver(schedule) : null;
    if (observer && sidebar) observer.observe(sidebar, { childList: true, subtree: true });
    let unsubscribe = () => {};
    try {
      if (ctx.slots && typeof ctx.slots.subscribe === 'function') unsubscribe = ctx.slots.subscribe('sidebar.footer.action', schedule);
    } catch (_error) { unsubscribe = () => {}; }
    const panel = menuRef.current;
    const size = panel && typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
    size?.observe(panel);
    const movement = panel && typeof MutationObserver === 'function' ? new MutationObserver(schedule) : null;
    movement?.observe(panel, { attributes: true, attributeFilter: ['style'] });
    if (panel && typeof panel.addEventListener === 'function') panel.addEventListener('animationend', schedule);
    window.addEventListener('resize', schedule);
    return () => {
      if (frame) { cancelAnimationFrame(frame); frame = 0; }
      if (observer) observer.disconnect();
      disconnectContent();
      size?.disconnect();
      movement?.disconnect();
      if (panel && typeof panel.removeEventListener === 'function') panel.removeEventListener('animationend', schedule);
      unsubscribe();
      window.removeEventListener('resize', schedule);
      document.removeEventListener('focusin', rememberFocus, true);
      const host = presenter.root();
      if (host && typeof host.contains === 'function' && host.contains(document.activeElement)) anchorRef.current?.focus();
      presenter.dispose();
      setGroupRoot(null);
    };
  }, [ctx, open, menuRef, anchorRef]);
  return groupRoot;
}

function makeGearLauncher(ctx) {
  return function GearLauncher({ openSettings, settingsOpen, settingsShortcut }) {
    const [pane, setPane] = useState(null);
    const [profileName, setProfileName] = useState(null);
    const anchor = useRef(null);
    const menuRef = useRef(null);
    const helpAnchor = useRef(null);
    const helpPanel = useRef(null);
    const menuId = useId();
    const helpId = useId();
    const open = pane !== null && !settingsOpen;
    const helpOpen = open && pane === 'help';
    const footerRoot = useHostFooterActions(ctx, open, menuRef, anchor);
    const closeMenus = useCallback(() => { setPane(null); setProfileName(null); }, []);
    const closeOnUnfit = useCallback(() => {
      if (isInsideMenuTarget(document.activeElement, menuRef.current, [helpPanel])) anchor.current?.focus({ preventScroll: true });
      closeMenus();
    }, [closeMenus]);
    const closeHelp = useCallback(() => setPane(current => current === 'help' ? 'root' : current), []);
    const deferHelpEscape = useCallback(e => isInsideMenuTarget(e.target, helpPanel.current, [helpAnchor]), []);
    useEffect(() => { if (settingsOpen) closeMenus(); }, [settingsOpen, closeMenus]);
    useEffect(() => {
      if (!open) return;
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
    }, [open]);
    const keys = settingsShortcut?.keys ?? [];
    const settingsRow = h('button', {
      type: 'button', role: 'menuitem', className: 'dsc-app-menu__row',
      'aria-keyshortcuts': keys.length ? settingsShortcut?.aria : undefined,
      onClick: () => { closeMenus(); openSettings(); }
    }, h(PrototypeIcon, { name: 'settings', className: 'dsc-app-menu__glyph' }),
      h('span', { className: 'dsc-app-menu__label' }, '设置'),
      keys.length > 0 && h('kbd', { className: 'dsc-app-menu__keys', 'aria-hidden': true },
        keys.map((key, index) => h('span', { key: index }, key))));
    const helpGlyph = h('svg', {
      className: 'dsc-app-menu__glyph', viewBox: '0 0 16 16', width: 16, height: 16,
      fill: 'none', stroke: 'currentColor', strokeWidth: 1.25, strokeLinecap: 'round', 'aria-hidden': true
    }, h('circle', { cx: 8, cy: 8, r: 6.25 }),
      h('path', { d: 'M6.25 6.25a1.75 1.75 0 1 1 2.75 1.45C8.4 8.1 8 8.5 8 9.2' }),
      h('circle', { cx: 8, cy: 11.2, r: .65, fill: 'currentColor', stroke: 'none' }));
    const helpRow = h('button', {
      ref: helpAnchor, type: 'button', role: 'menuitem', className: 'dsc-app-menu__row',
      'aria-haspopup': 'menu', 'aria-expanded': helpOpen, 'aria-controls': helpOpen ? helpId : undefined,
      onClick: () => setPane(current => current === 'help' ? 'root' : 'help'),
      onKeyDown: e => {
        if (e.key !== 'ArrowRight') return;
        e.preventDefault();
        if (helpOpen) helpPanel.current?.querySelector('button')?.focus();
        else setPane('help');
      }
    }, helpGlyph, h('span', { className: 'dsc-app-menu__label' }, '帮助'),
      h(PrototypeIcon, { name: 'siteChevronRight', className: 'dsc-site-icon dsc-app-menu__chevron' }));
    const helpMenu = helpOpen && h(Popover, {
      id: helpId, anchor: helpAnchor, panelRef: helpPanel, sideAlignRef: menuRef, width: 180,
      placement: 'right-start', gap: 4, fitAnchorViewport: true, localKeys: true,
      label: '帮助', className: 'dsc-app-menu dsc-app-menu--help',
      pointerRoots: [menuRef, anchor, footerRoot], onClose: closeMenus, onUnfit: closeOnUnfit, onEscape: closeHelp
    }, [
      ['DSH 文档', 'https://github.com/deepseek-ai/deepseek-harness#readme'],
      ['插件说明', PLUGIN_SUPPORT_URL + '#readme']
    ].map(([label, url]) => h('button', {
      key: url, type: 'button', role: 'menuitem', className: 'dsc-app-menu__row dsc-app-menu__row--link',
      onKeyDown: e => {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          e.stopPropagation();
          closeHelp();
          helpAnchor.current?.focus();
        } else if (e.key === 'Tab') {
          closeMenus();
          anchor.current?.focus({ preventScroll: true });
        }
      },
      onClick: () => {
        closeMenus();
        anchor.current?.focus({ preventScroll: true });
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    }, h('span', { className: 'dsc-app-menu__label' }, label),
      h(Icon, { name: 'arrowUpRight', size: 12 }))));
    return createPortal(h('div', { className: 'dsc-ui dsc-gear-launcher' },
      h('button', {
        ref: anchor, type: 'button', className: 'dsc-gear-button', 'aria-label': '设置',
        'aria-haspopup': 'menu', 'aria-expanded': open, 'aria-controls': open ? menuId : undefined,
        onClick: () => {
          if (open) closeMenus();
          else if (!settingsOpen) { setProfileName(null); setPane('root'); }
        }
      }, h(PrototypeIcon, { name: 'settings' })),
      open && h(Popover, {
        id: menuId, anchor, onClose: closeMenus, onUnfit: closeOnUnfit, label: '设置与账号', width: 228,
        placement: 'right-end', gap: 4, fitAnchorViewport: true,
        className: 'dsc-app-menu', panelRef: menuRef, extraRoots: footerRoot ? [footerRoot] : [],
        pointerRoots: helpOpen ? [helpPanel] : [], deferEscape: helpOpen ? deferHelpEscape : undefined
      },
        h('div', { className: 'dsc-app-menu__identity', role: 'presentation' }, profileName ?? '账号'),
        h('div', { className: 'dsc-menu-separator', role: 'separator' }),
        settingsRow,
        h('div', { className: 'dsc-menu-separator', role: 'separator' }),
        helpRow),
      helpMenu), document.body);
  };
}

// hero 标题留在宿主 headline 行内；高度由 composer stack 正常参与布局。
function EmptyHero() {
  return h('span', { className: 'dsc-ui dsc-empty-hero-copy' }, h('h1', null, '我们要构建什么？'));
}
function composerContextEntries(workspaces, selectedId) {
  const items = Array.isArray(workspaces?.items) ? workspaces.items : [];
  const current = selectedId === undefined ? undefined : items.find(row => row.workspaceId === selectedId);
  return current ? [{ kind: 'project', workspaceId: current.workspaceId, label: current.title || current.path || '未命名项目' }] : [];
}

function setHeroAttribute(node, name, value = '') {
  const previous = node.getAttribute(name);
  node.setAttribute(name, value);
  return () => {
    if (previous === null) node.removeAttribute(name);
    else node.setAttribute(name, previous);
  };
}

function expandedHeroForgeTrigger(forge) {
  return forge?.querySelector('button[aria-haspopup="menu"][aria-expanded="true"]');
}

// rc.5 的 BaseMenu 不提供 aria-controls：用实测的原生 CSS 锚点唯一匹配 body 中的
// 菜单，再由同一个 menu token 识别 backing。不能把其他原生菜单当作 Forge。
function isInsideHeroForgePortal(target, forge, body = document.body) {
  let anchorName;
  for (let node = expandedHeroForgeTrigger(forge); node && node !== forge; node = node.parentElement) {
    if (/^--dsh-menu-trigger-[\w-]+$/.test(node.style.anchorName)) {
      anchorName = node.style.anchorName;
      break;
    }
  }
  if (!anchorName) return false;
  let layer = target;
  while (layer && layer.parentElement !== body) layer = layer.parentElement;
  if (!layer) return false;
  const menus = Array.from(body.children).filter(node => node.hasAttribute('data-menu-material') &&
    node.getAttribute('role') === 'menu' && node.style.positionAnchor === anchorName);
  if (menus.length !== 1) return false;
  const [menu] = menus;
  if (layer === menu) return true;
  const token = menu.style.getPropertyValue('--dsh-menu-anchor').trim();
  return Boolean(token && layer.hasAttribute('data-menu-backing') &&
    layer.style.getPropertyValue('--dsh-menu-anchor').trim() === token);
}

function HeroMorePanel({ row, forge, moreAnchor, branchOpening, onClose }) {
  const titleId = useId();
  const fallback = useRef(null);
  useLayoutEffect(() => {
    const panel = forge || fallback.current;
    const anchor = moreAnchor.current;
    if (!panel || !anchor || !row) return;
    // 仅将当前会话的原生根原位呈现为非模态设置；工作树输入、分支菜单和动作仍由宿主负责。
    const restore = forge ? [
      setHeroAttribute(forge, 'data-dsc-hero-more-panel'),
      setHeroAttribute(forge, 'role', 'dialog'),
      setHeroAttribute(forge, 'aria-labelledby', titleId),
      setHeroAttribute(forge, 'tabindex', '-1')
    ] : [];
    const place = () => {
      const anchorBox = anchor.getBoundingClientRect();
      const rowBox = row.getBoundingClientRect();
      const width = Math.min(260, Math.max(0, window.innerWidth - 24));
      const height = panel.getBoundingClientRect().height;
      const below = rowBox.bottom + 4;
      const above = rowBox.top - height - 4;
      const bottom = window.innerHeight - 12;
      const top = below + height <= bottom ? below : above >= 12 ? above : Math.max(12, bottom - height);
      row.style.setProperty('--dsc-hero-more-left', Math.max(12, Math.min(window.innerWidth - width - 12, anchorBox.right - width)) + 'px');
      row.style.setProperty('--dsc-hero-more-top', Math.max(12, top) + 'px');
    };
    place();
    const size = new ResizeObserver(place);
    size.observe(panel);
    size.observe(row);
    size.observe(anchor);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    const checkbox = () => forge?.querySelector('input[type="checkbox"]:not(:disabled)');
    (checkbox() || panel).focus({ preventScroll: true });
    // BaseMenu 异步加载分支：激活与 aria-expanded 更新之间先保留外层，
    // 否则宿主可能在触发器已隐藏之后才打开自己的 portal。
    let checkOpening;
    const opening = new MutationObserver(records => {
      const trigger = branchOpening.current;
      // 宿主可能在请求期间替换分支控件；已移除的节点不再阻止关闭。
      if (!trigger || !forge?.contains(trigger) || (records.some(record => record.type === 'attributes') &&
          (!trigger.disabled || trigger.getAttribute('aria-expanded') === 'true'))) finishOpening();
    });
    function finishOpening() {
      clearTimeout(checkOpening);
      opening.disconnect();
      branchOpening.current = null;
    }
    const click = event => {
      const trigger = event.target.closest?.('button[aria-haspopup="menu"][aria-expanded="false"]:not(:disabled)');
      if (!forge || !trigger || !forge.contains(trigger)) return;
      finishOpening();
      branchOpening.current = trigger;
      opening.observe(forge, { childList: true, subtree: true });
      opening.observe(trigger, { attributes: true, attributeFilter: ['disabled', 'aria-expanded'] });
      checkOpening = setTimeout(() => { if (!trigger.disabled) finishOpening(); }, 0);
    };
    const inside = target => isInsideMenuTarget(target, panel, [anchor]) || isInsideHeroForgePortal(target, forge);
    const pointer = event => {
      if (branchOpening.current || inside(event.target)) return;
      onClose(panel.contains(document.activeElement) || document.activeElement === document.body);
    };
    const focus = event => {
      if (!branchOpening.current && !expandedHeroForgeTrigger(forge) && !inside(event.target)) onClose(false);
    };
    const key = event => {
      if (event.defaultPrevented || expandedHeroForgeTrigger(forge)) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        if (!branchOpening.current) onClose(true);
      }
      if (event.key === 'Tab' && !branchOpening.current && forge?.contains(document.activeElement)) {
        // 原生 DOM 中分支先于 checkbox；设置面板以工作树开关为第一项。
        const check = checkbox();
        const branch = forge.querySelector('button:not(:disabled)');
        const current = document.activeElement;
        const next = event.shiftKey ? (current === branch ? check || anchor : current === check ? anchor : null)
          : current === check ? branch || anchor : current === branch ? anchor : null;
        if (!next) return;
        event.preventDefault();
        // 回到 More 前关闭设置；否则下一个反向 Tab 会按原生 DOM 又进 Forge。
        if (next === anchor) onClose(true);
        else next.focus({ preventScroll: true });
      }
    };
    document.addEventListener('pointerdown', pointer, true);
    document.addEventListener('click', click, true);
    document.addEventListener('focusin', focus);
    document.addEventListener('keydown', key, true);
    return () => {
      finishOpening();
      restore.forEach(dispose => dispose());
      row.style.removeProperty('--dsc-hero-more-left');
      row.style.removeProperty('--dsc-hero-more-top');
      size.disconnect();
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      document.removeEventListener('pointerdown', pointer, true);
      document.removeEventListener('click', click, true);
      document.removeEventListener('focusin', focus);
      document.removeEventListener('keydown', key, true);
    };
  }, [row, forge, moreAnchor, branchOpening, onClose, titleId]);
  const title = h('div', { id: titleId, className: 'dsc-hero-more-heading' }, '更多设置');
  const forgeIcon = (name, className) => h('svg', { width: 14, height: 14, className, 'aria-hidden': true },
    h('use', { href: '#dsw-icon-' + name + '-outline-regular' }));
  return forge ? createPortal(h(React.Fragment, null, title,
    forgeIcon('workspace-tree', 'dsc-hero-more-tree-icon'),
    h('span', { className: 'dsc-hero-more-branch-label', 'aria-hidden': true }, forgeIcon('branch'), '分支')), forge) : h('div', {
    ref: fallback, 'data-dsc-hero-more-panel': '', role: 'dialog', 'aria-labelledby': titleId, tabIndex: -1
  }, title, h('div', { className: 'dsc-hero-more-empty' }, '当前会话暂无可用的工作树设置'));
}

// 只认当前项目按钮的唯一原生 body portal；与 Forge 的菜单所有权判断独立。
function findHeroWorkspaceMenu(anchor, body = document.body) {
  const name = anchor?.style.anchorName;
  if (!/^--dsh-menu-trigger-[\w-]+$/.test(name || '')) return null;
  const menus = Array.from(body.children).filter(node =>
    node.hasAttribute('data-menu-material') &&
    node.getAttribute('role') === 'menu' &&
    node.style.positionAnchor === name);
  return menus.length === 1 ? menus[0] : null;
}

function HeroWorkspaceMenuPresentation({ anchor, open }) {
  const [glyphs, setGlyphs] = useState([]);
  useLayoutEffect(() => {
    if (!open) {
      setGlyphs(current => current.length ? [] : current);
      return;
    }
    const body = document.body;
    let owned = null;
    const release = (publish = true) => {
      if (!owned) return;
      const previous = owned;
      owned = null;
      previous.glyphs.forEach(glyph => {
        glyph.restore?.();
        glyph.seat.remove();
      });
      previous.restore.reverse().forEach(restore => restore());
      if (publish) setGlyphs([]);
    };
    const signature = menu => {
      if (!menu) return null;
      // rc.5: material、滚动 viewport、可选 footer 都是原位的直接子节点。
      const sections = Array.from(menu.children).filter(node => node.getAttribute('role') === 'presentation');
      if (sections.length < 1 || sections.length > 2) return null;
      const [list, footer] = sections;
      const buttons = Array.from(list.querySelectorAll('button[role="menuitem"]'));
      if (!buttons.length) return null;
      const folders = buttons.map(button => {
        const icons = button.querySelectorAll('svg[data-icon="dsw-icon-folder-close-regular"]');
        const svg = icons.length === 1 ? icons[0] : null;
        const parent = svg?.parentElement;
        return svg && parent?.matches('span[aria-hidden="true"]') && parent.parentElement === button &&
          button.parentElement?.parentElement === list ? { svg, parent } : null;
      });
      if (folders.some(folder => !folder)) return null;
      let add = null;
      if (footer) {
        const commands = footer.querySelectorAll('button[role="menuitem"]');
        const plus = footer.querySelectorAll('svg[data-icon="dsw-icon-plus-outline-regular"]');
        add = commands.length === 1 ? commands[0] : null;
        const icon = plus.length === 1 ? plus[0] : null;
        if (!add || !icon?.parentElement?.matches('span[aria-hidden="true"]') ||
            icon.parentElement.parentElement !== add || add.parentElement?.parentElement !== footer) return null;
      }
      return { menu, list, footer, add, folders };
    };
    const bind = () => {
      const next = body.getAttribute('data-dsc-host-windows') === '0.2.2-rc.5'
        ? signature(findHeroWorkspaceMenu(anchor.current, body)) : null;
      if (next && owned?.menu === next.menu && owned.list === next.list && owned.footer === next.footer &&
          owned.add === next.add && owned.glyphs.length === next.folders.length &&
          owned.glyphs.every((glyph, index) => glyph.svg === next.folders[index].svg &&
            glyph.parent === next.folders[index].parent && glyph.seat.parentElement === glyph.parent)) return;
      release();
      if (!next) return;
      const restore = [
        setHeroAttribute(next.menu, 'data-dsc-hero-workspace-menu'),
        setHeroAttribute(next.menu, 'aria-label', '选择项目'),
        setHeroAttribute(next.menu, 'data-anchor-side', 'top'),
        setHeroAttribute(next.list, 'data-dsc-hero-workspace-list')
      ];
      if (next.footer) restore.push(
        setHeroAttribute(next.footer, 'data-dsc-hero-workspace-footer'),
        setHeroAttribute(next.add, 'data-dsc-hero-workspace-add'));
      const seats = next.folders.map(folder => {
        const seat = document.createElement('span');
        seat.setAttribute('data-dsc-hero-project-glyph-seat', '');
        seat.setAttribute('aria-hidden', 'true');
        folder.parent.appendChild(seat);
        return { ...folder, seat };
      });
      owned = { ...next, restore, glyphs: seats };
      setGlyphs(seats);
    };
    const observer = new MutationObserver(records => {
      // 自有 portal 的 SVG/marker 更新不重新认领；bind 本身也只在签名变化时写入。
      if (records.some(record => !record.target.closest?.('[data-dsc-hero-project-glyph-seat]'))) bind();
    });
    observer.observe(body, { childList: true, subtree: true, attributes: true,
      attributeFilter: ['style', 'role', 'data-menu-material', 'data-icon', 'aria-hidden', 'data-dsc-host-windows'] });
    bind();
    return () => {
      observer.disconnect();
      release(false);
    };
  }, [anchor, open]);
  useLayoutEffect(() => {
    glyphs.forEach(glyph => {
      // React 已成功挂载原有 PrototypeIcon 才隐藏宿主 SVG；失败时保持原生可见。
      if (!glyph.restore && glyph.seat.isConnected && glyph.seat.querySelector('.dsc-project-picker-icon svg')) {
        glyph.restore = setHeroAttribute(glyph.svg, 'data-dsc-hero-project-native-glyph');
      }
    });
  }, [glyphs]);
  return glyphs.map((glyph, index) => createPortal(
    h(PrototypeIcon, { name: 'projectFolderClosed', className: 'dsc-project-picker-icon' }), glyph.seat, String(index)));
}

function heroWorkspaceMainSession(ctx) {
  const rows = Object.values(ctx.sessions?.list?.getSnapshot()?.byId || {});
  const owners = rows.filter(row => (row.retainedBy?.mainView || 0) > 0);
  return owners.length > 1 ? null : owners[0]?.id;
}

function makeHeroWorkspace(ctx) {
  return function HeroWorkspace({ open, anchorRef, selectedId, onPick, onClose, renderFactorySlot }) {
    const workspaces = useSource(ctx.workspaces.list);
    const items = Array.isArray(workspaces?.items) ? workspaces.items : [];
    const [project] = composerContextEntries(workspaces, selectedId);
    const contextRef = useRef(null);
    const projectAnchor = useRef(null);
    const moreAnchor = useRef(null);
    const branchOpening = useRef(null);
    const [seat, setSeat] = useState(null);
    const [forge, setForge] = useState(null);
    const [pane, setPane] = useState(() => open ? 'project' : null);
    const alive = useRef(false);
    const requestOwner = useRef(null);
    // Native flow forwards its latest callbacks. Pin the operation lineage,
    // not the latest UI request; only a real enabled command may replace it.
    const directoryOwner = useRef(null);
    const [directoryRequest, setDirectoryRequest] = useState(null);
    const pinDirectory = owner => {
      directoryOwner.current = owner;
      // Add/retry can run with pane already closed. Publish a new callback
      // snapshot before the native occupant delivers its latest outcome.
      setDirectoryRequest(owner);
    };
    const [request, setRequest] = useState(null);
    const selection = useRef(selectedId);
    // 回调捕获本次 owner；迟到结果不能借用后来请求的 token。
    if (selection.current !== selectedId) {
      selection.current = selectedId;
      requestOwner.current = null;
    }
    const beginProject = () => {
      const owner = {
        token: {}, selectedId,
        content: contextRef.current?.closest('[data-conversation-content]'),
        panelId: ctx.layout.panelInfo.getSnapshot()?.activePanelId,
        mainSessionId: heroWorkspaceMainSession(ctx)
      };
      requestOwner.current = owner;
      setRequest(owner);
      setPane('project');
    };
    useLayoutEffect(() => {
      alive.current = true;
      let main = heroWorkspaceMainSession(ctx);
      let panel = ctx.layout.panelInfo.getSnapshot()?.activePanelId;
      const invalidate = () => { requestOwner.current = null; };
      const offSessions = ctx.sessions.list.subscribe(() => {
        const next = heroWorkspaceMainSession(ctx);
        if (next !== main) invalidate();
        main = next;
      });
      const offPanel = ctx.layout.panelInfo.subscribe(() => {
        const next = ctx.layout.panelInfo.getSnapshot()?.activePanelId;
        if (next !== panel) invalidate();
        panel = next;
      });
      const offReset = ctx.on('connection/reset', invalidate);
      const content = contextRef.current?.closest('[data-conversation-content]');
      const observer = new MutationObserver(() => {
        if (content?.getAttribute('data-content-phase') !== 'hero') invalidate();
      });
      if (content) observer.observe(content, { attributes: true, attributeFilter: ['data-content-phase'] });
      return () => {
        alive.current = false;
        invalidate();
        offSessions(); offPanel(); offReset(); observer.disconnect();
      };
    }, []);
    useLayoutEffect(() => {
      const command = event => {
        const menu = findHeroWorkspaceMenu(projectAnchor.current);
        const button = event.target.closest?.('button[role="menuitem"]');
        if (!menu || !button || !menu.contains(button) || button.disabled ||
            button.getAttribute('aria-disabled') === 'true') return;
        // Observe the host command before React handles it, without changing
        // the event or the host nodes. Keyboard activation also emits click.
        if (button.querySelector('svg[data-icon="dsw-icon-plus-outline-regular"]')) {
          pinDirectory(requestOwner.current);
        } else directoryOwner.current = null;
      };
      document.addEventListener('click', command, true);
      return () => document.removeEventListener('click', command, true);
    }, []);
    // 输入卡的宿主请求只打开项目选择；More 不向宿主选择任何工作区。
    useLayoutEffect(() => {
      if (open) beginProject();
      else setPane(current => current === 'project' ? null : current);
    }, [open]);
    useEffect(() => { setPane(current => current === 'more' ? null : current); }, [selectedId]);

    useLayoutEffect(() => {
      const button = anchorRef?.current;
      const row = button?.parentElement;
      if (!row || !row.contains(contextRef.current)) return;
      const restoreRow = setHeroAttribute(row, 'data-dsc-hero-workspace-row');
      const restoreTrigger = setHeroAttribute(button, 'data-dsc-hero-workspace-trigger');
      const end = document.createElement('div');
      end.className = 'dsc-hero-more-seat';
      let native = null;
      let restoreForge;
      const bind = () => {
        // 只把插件自己的挂载座放在行尾；不搬动或重挂载任何宿主元素。
        if (end !== row.lastElementChild) row.appendChild(end);
        const options = Array.from(row.querySelectorAll('[data-slot="conversation.hero.options"] [data-forge-worktree]'));
        const next = options.length === 1 ? options[0] : null;
        if (next === native) return;
        restoreForge?.();
        if (native) setPane(current => current === 'more' ? null : current);
        native = next;
        restoreForge = native ? setHeroAttribute(native, 'data-dsc-hero-forge') : undefined;
        setForge(native);
      };
      bind();
      setSeat(end);
      const observer = new MutationObserver(bind);
      observer.observe(row, { childList: true, subtree: true });
      return () => {
        observer.disconnect();
        restoreForge?.();
        restoreTrigger();
        restoreRow();
        end.remove();
      };
    }, [anchorRef]);

    const closeProject = useCallback(() => {
      setPane(current => current === 'project' ? null : current);
      onClose?.();
    }, [onClose]);
    const nativeCloseContext = useRef(null);
    nativeCloseContext.current = { pane, closeProject };
    const closeNativeProject = useCallback(() => {
      // The host calls onClose before a real Add/retry. Ready-empty Add has
      // no menu; retry may run with the menu closed or enabled after an error.
      // A still-pending chooser's reopened menu is entirely disabled, so its
      // ordinary dismissal must NOT reauthorize that old operation. Plugin
      // dismissal uses closeProject directly, never this factory-only arm.
      const snapshot = ctx.workspaces.list.getSnapshot();
      const menu = findHeroWorkspaceMenu(projectAnchor.current);
      const enabled = menu?.querySelector('button[role="menuitem"]:not(:disabled):not([aria-disabled="true"])');
      if (nativeCloseContext.current.pane !== 'project' || enabled ||
          (snapshot?.phase === 'ready' && !snapshot.items?.length)) {
        pinDirectory(requestOwner.current);
      }
      nativeCloseContext.current.closeProject();
    }, []);
    const chooseWithOwner = (workspaceId, owner) => {
      if (!alive.current || !owner || requestOwner.current?.token !== owner.token ||
          !owner.content?.isConnected || owner.content.getAttribute('data-content-phase') !== 'hero' ||
          contextRef.current?.closest('[data-conversation-content]') !== owner.content ||
          selection.current !== owner.selectedId || owner.mainSessionId === null ||
          heroWorkspaceMainSession(ctx) !== owner.mainSessionId ||
          ctx.layout.panelInfo.getSnapshot()?.activePanelId !== owner.panelId) return;
      requestOwner.current = null;
      directoryOwner.current = null;
      setPane(null);
      projectAnchor.current?.focus({ preventScroll: true });
      onPick?.(workspaceId);
    };
    // The ref only distinguishes a synchronous ordinary command (cleared by
    // capture) from directory completion. Never borrow its future identity:
    // a surviving adoption must retain this render's immutable owner snapshot.
    const choose = workspaceId => chooseWithOwner(workspaceId,
      directoryOwner.current ? directoryRequest : request);
    const closeMore = useCallback(restoreFocus => {
      if (restoreFocus) moreAnchor.current?.focus({ preventScroll: true });
      setPane(current => current === 'more' ? null : current);
    }, []);
    const toggleMore = () => {
      if (branchOpening.current) return;
      if (open) onClose?.();
      setPane(current => current === 'more' ? null : 'more');
    };
    const fallbackMenu = pane === 'project' && h(Popover, { anchor: projectAnchor, label: '选择项目', onClose: closeProject, width: 280, placement: 'top-start' },
      h('div', { className: 'dsc-menu-heading' }, '选择项目'),
      items.map(row => h(Option, {
        key: row.workspaceId,
        title: row.title || row.path || '未命名项目',
        detail: row.path,
        leading: h(PrototypeIcon, { name: 'projectFolderClosed', className: 'dsc-project-picker-icon' }),
        selected: row.workspaceId === selectedId,
        onClick: () => { directoryOwner.current = null; chooseWithOwner(row.workspaceId, request); }
      })),
      !items.length && h('div', { className: 'dsc-empty' }, '当前宿主未提供目录选择器'));
    const menu = typeof renderFactorySlot === 'function'
      ? renderFactorySlot('workspace.picker', {
          open: pane === 'project',
          anchorRef: projectAnchor,
          selectedId,
          onPick: choose,
          onClose: closeNativeProject
        }, { fallback: fallbackMenu })
      : fallbackMenu;

    return h(React.Fragment, null,
      h('div', { ref: contextRef, className: 'dsc-composer-context', 'data-dsc-composer-context': '', 'aria-label': '项目' },
        h('button', {
          ref: projectAnchor,
          type: 'button',
          title: project?.label,
          'data-dsc-hero-project-selected': project ? '' : undefined,
          'aria-haspopup': 'menu',
          'aria-expanded': pane === 'project',
          onClick: () => {
            if (branchOpening.current) return;
            if (pane === 'project') closeProject(); else beginProject();
          }
        }, h(PrototypeIcon, { name: 'siteFolder', className: 'dsc-site-icon' }), h('span', null, project?.label || '选择项目'))),
      seat && createPortal(h(React.Fragment, null,
        h('button', {
          ref: moreAnchor,
          type: 'button',
          className: 'dsc-composer-context-more',
          title: '更多设置',
          'aria-label': '更多设置',
          'aria-haspopup': 'dialog',
          'aria-expanded': pane === 'more',
          onClick: toggleMore
        }, h(PrototypeIcon, { name: 'siteMore', className: 'dsc-site-icon' })),
        pane === 'more' && h(HeroMorePanel, { row: seat.parentElement, forge, moreAnchor, branchOpening, onClose: closeMore })), seat),
      menu,
      h(HeroWorkspaceMenuPresentation, { anchor: projectAnchor, open: pane === 'project' }));
  };
}

// DSH 0.2.2-rc.3 兼容边界：固定状态尚未公开为 ctx service。
// 只调用原 sidebar 注册的注入工厂，复用其闭包中的状态和动作；不创建第二份 pin 状态。
function createSidebarPinAdapter(ctx) {
  const empty = { available: false, unpinned: [] };
  const store = createSnapshotStore(empty);
  let source;
  let setPinned;
  let unsubscribe;
  let owner;
  const publish = () => {
    const unpinned = source?.getSnapshot();
    const previous = store.getSnapshot();
    const available = Array.isArray(unpinned) && typeof setPinned === 'function';
    const ids = available ? unpinned : empty.unpinned;
    if (previous.available !== available || previous.unpinned !== ids) store.set({ available, unpinned: ids });
  };
  const detach = () => {
    unsubscribe?.(); unsubscribe = undefined;
    owner = source = setPinned = undefined;
  };
  const sync = () => {
    // single slot 只返回当前生效注册；StoredEntry 的 inject/children 在顶层。
    const current = ctx.slots.entriesOfSlot('sidebar')[0];
    const entry = current?.children?.['sidebar.panellist.actions'] && typeof current.inject === 'function' ? current : undefined;
    if (entry === owner) return;
    detach();
    if (entry) {
      try {
        const injected = entry.inject();
        const candidate = injected?.hooks?.entryPins;
        if (typeof candidate?.getSnapshot === 'function' && typeof candidate.subscribe === 'function' && typeof injected.setPinned === 'function') {
          source = candidate;
          setPinned = injected.setPinned;
          owner = entry;
          unsubscribe = source.subscribe(publish);
        }
      } catch (error) {
        console.warn('codex-style: 无法接入当前 sidebar 固定状态', error);
      }
    }
    publish();
  };
  return {
    store,
    canPin: id => store.getSnapshot().available && id !== 'plugins',
    setPinned(id, pinned) {
      if (!store.getSnapshot().available) throw new Error('当前宿主未提供导航固定接口');
      if (id !== 'plugins') setPinned(id, pinned);
    },
    start() {
      const stop = ctx.slots.subscribe('sidebar', sync);
      sync();
      return () => { stop(); detach(); publish(); };
    }
  };
}

function createSidebarPinMenu() {
  const store = createSnapshotStore(null);
  return {
    store,
    open: entry => store.set(entry),
    close(restoreFocus = false) {
      const previous = store.getSnapshot();
      store.set(null);
      if (restoreFocus && previous) queueMicrotask(() => {
        const target = previous.anchor?.isConnected ? previous.anchor : document.querySelector('[data-dsc-preview-trigger="more"]');
        target?.focus({ preventScroll: true });
      });
    }
  };
}

function SidebarPinContextMenu({ sidebar }) {
  const menu = useSource(sidebar.pinMenu.store);
  const pins = useSource(sidebar.pins.store);
  const ref = useRef(null);
  const [error, setError] = useState('');
  useLayoutEffect(() => {
    if (!menu || !ref.current) return;
    const box = menu.anchor.getBoundingClientRect();
    const element = ref.current;
    const x = menu.x ?? box.right + 4;
    const y = menu.y ?? box.top;
    element.style.left = Math.max(8, Math.min(x, window.innerWidth - element.offsetWidth - 8)) + 'px';
    element.style.top = Math.max(8, Math.min(y, window.innerHeight - element.offsetHeight - 8)) + 'px';
    element.querySelector('button')?.focus({ preventScroll: true });
    setError('');
  }, [menu]);
  useEffect(() => {
    if (!menu) return;
    const outside = event => { if (!ref.current?.contains(event.target)) sidebar.pinMenu.close(); };
    const key = event => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); sidebar.pinMenu.close(true); }
      else if (event.key === 'Tab') sidebar.pinMenu.close();
    };
    const dismiss = () => sidebar.pinMenu.close();
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', key, true);
    window.addEventListener('resize', dismiss);
    window.addEventListener('blur', dismiss);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', key, true);
      window.removeEventListener('resize', dismiss);
      window.removeEventListener('blur', dismiss);
    };
  }, [menu, sidebar]);
  useEffect(() => {
    if (menu && (!pins.available || pins.unpinned.includes(menu.id))) sidebar.pinMenu.close(true);
  }, [menu, pins, sidebar]);
  if (!menu || !pins.available) return null;
  return createPortal(h('div', {
    ref, className: 'dsc-ui dsc-pin-context-menu', role: 'menu', 'aria-label': menu.label + '导航操作',
    onKeyDown: event => { if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End') { event.preventDefault(); ref.current?.querySelector('button')?.focus(); } }
  }, h('button', {
    type: 'button', role: 'menuitem', onClick: () => {
      try { sidebar.pins.setPinned(menu.id, false); sidebar.pinMenu.close(true); }
      catch (reason) { setError(errorText(reason)); }
    }
  }, h(Icon, { name: 'pin' }), '从左侧栏取消固定'), error && h('div', { role: 'alert' }, error)), document.body);
}

const React = require('react');
const { createPortal } = require('react-dom');
const { Button, Switch, Toast, useModalLayer, IconRefreshOutlineRegular, IconAgentPresetOutlineRegular, IconGlobeOutlineRegular } = require('@deepseek-ai/dsh-client-ui-primitives');
const { createSnapshotStore } = require('@deepseek-ai/dsh-client-store');
const h = React.createElement;
const { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback, useSyncExternalStore, useId } = React;
const PLUGIN_ID = 'dsh-codex-style';
const HOST_WINDOWS_MARKER = 'data-dsc-host-windows';
const HOST_WINDOWS_RELEASE = '0.2.2-rc.5';
const headerPresentation = createSnapshotStore(false);

// 自绘图标沿用本项目原型；功能与目录全部来自宿主。
const paths = {
  folder: 'M2.3 6.1c0-.75.6-1.35 1.35-1.35H6.2l1.5 1.6h4.85c.75 0 1.35.6 1.35 1.35v4.9c0 .75-.6 1.35-1.35 1.35h-8.9c-.75 0-1.35-.6-1.35-1.35Z',
  chat: 'M13 7.5a5 5 0 0 1-5 5H3l-1 1V7.5a5.5 5.5 0 1 1 11 0Z',
  pencil: 'M8.1 2.8H4.6a2 2 0 0 0-2 2v6.6a2 2 0 0 0 2 2h6.6a2 2 0 0 0 2-2V7.9m-2.3-5.2-5.3 5.3L5 10.4l2.4-.6 5.3-5.3a1.3 1.3 0 0 0-1.8-1.8ZM9.8 3.8l1.8 1.8',
  search: 'M10.5 10.5 14 14M11.5 7a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0Z',
  sliders: 'M2.5 5.5h11M2.5 10.5h11M5.6 3.2v4.6M10.4 8.2v4.6',
  plus: 'M8 3v10M3 8h10',
  more: 'M2 2h4v4H2zM2 10h4v4H2zM10 10h4v4h-4zM10 4h4M12 2v4',
  chevron: 'm5 6 3 3 3-3',
  arrowUp: 'M8 13V3m-4 4 4-4 4 4',
  arrowDown: 'M8 3v10m-4-4 4 4 4-4',
  back: 'm10 3-5 5 5 5',
  check: 'm3.5 8 3 3 6-6',
  fork: 'M4 5.5v5m1.5 1.5h2A4.5 4.5 0 0 0 12 7.5v-2M5.5 4a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Zm8 0a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Zm-8 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z',
  copy: 'M6.1 5.2h6.4c.7 0 1.3.6 1.3 1.3v6c0 .7-.6 1.3-1.3 1.3H6.1c-.7 0-1.3-.6-1.3-1.3v-6c0-.7.6-1.3 1.3-1.3ZM2.2 10.2V3.5c0-.7.6-1.3 1.3-1.3h6.7',
  file: 'M4.5 1.8h4.3l3.7 3.7v7.3a1.4 1.4 0 0 1-1.4 1.4H4.5a1.4 1.4 0 0 1-1.4-1.4V3.2a1.4 1.4 0 0 1 1.4-1.4ZM8.5 2v3.7h3.7',
  link: 'm6.5 9.5 3-3M5.8 7.6l-2 2a2 2 0 1 0 2.6 3.1l2.2-2.2m-1.2-5 2.2-2.2a2 2 0 1 1 2.6 3.1l-2 2',
  shield: 'M8 1.8 13 4v4.2c0 2.8-2.3 4.8-5 6-2.7-1.2-5-3.2-5-6V4ZM8 5v3.6m0 2.1v.1',
  pin: 'm5 2 6 0-1 4 2 2H9v5l-1 1V8H4l2-2Z',
  archive: 'M3 5.5v6.3c0 .9.7 1.7 1.7 1.7h6.6c1 0 1.7-.8 1.7-1.7V5.5M2.5 2.5h11v3h-11ZM6.2 8h3.6',
  monitor: 'M2 3h12v8H2zM5.5 13h5M8 11v2',
  arrowUpRight: 'M4.8 11.2 11.2 4.8M5.9 4.8h5.3v5.3',
  close: 'M4 4l8 8M12 4l-8 8',
  settings: 'M6.5 2.5 7 1h2l.5 1.5 1.6.9 1.5-.3 1 1.8-1 1.2v1.8l1 1.2-1 1.8-1.5-.3-1.6.9L9 13H7l-.5-1.5-1.6-.9-1.5.3-1-1.8 1-1.2V6.1l-1-1.2 1-1.8 1.5.3ZM10.2 7a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 0 1 4.4 0Z',
  skill: 'M8 2 14 5.2v5.6L8 14 2 10.8V5.2ZM8 2v6m6-2.8L8 11.4 2 5.2'
};
function Icon({ name, size = 16, ...props }) {
  return h('svg', { viewBox: '0 0 16 16', width: size, height: size, fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, ...props }, h('path', { d: paths[name] || paths.chat }));
}
const PLUGIN_SUPPORT_URL = 'https://github.com/AnthonyandNancy/dsh-codex-style';
function PluginSupportSection({ subject }) {
  if (subject?.kind !== 'bundle' || subject.pkg?.name !== PLUGIN_PACKAGE) return null;
  return h('aside', { className: 'dsc-plugin-support', 'aria-label': '支持插件开发' },
    h('p', null, '如果您认为插件使用体验不错，可以到github点一颗star支持我'),
    h('a', { href: PLUGIN_SUPPORT_URL, target: '_blank', rel: 'noopener noreferrer' },
      'GitHub · DSH-Codex-Style（作者：anthony）', h(Icon, { name: 'arrowUpRight', size: 14 })));
}
function registerArchiveSettings(ctx, archiveFallback, notificationForms) {
  if (!Switch) return undefined;
  return ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
    name: 'plugins.bundle.config',
    key: PLUGIN_PACKAGE
  }, function PluginArchiveSettings({ view } = {}) {
    if (view !== 'page') return null;
    return h(ArchiveSettingsSection, { ctx, archiveFallback, notificationForms });
  }));
}
function ArchiveSettingsSection({ ctx, archiveFallback, notificationForms }) {
  const { mode, write } = useArchiveVisibility(useWorkspaceView(ctx), archiveFallback);
  const [message, setMessage] = useState('');
  const titleId = useId();
  const label = '显示已归档对话';
  const onChange = async next => {
    if (!write) return;
    setMessage('');
    try { await write(next ? 'show' : 'default'); }
    catch (error) { setMessage('无法更改归档显示：' + errorText(error)); }
  };
  return h('section', { className: 'dsc-archive-settings', 'aria-labelledby': titleId },
    h('h4', { id: titleId }, '设置'),
    h('div', { className: 'dsc-archive-settings__card' },
      h('div', { className: 'dsc-archive-settings__row' },
        h('span', { className: 'dsc-archive-settings__label' }, label),
        h(Switch, { checked: mode !== 'default', disabled: !write, label, className: 'dsc-archive-settings__switch', onChange })),
      h(ErrorLine, { text: message }),
      notificationForms && h(SystemNotificationsSetting, { source: notificationForms })));
}
// 以页面时间轴零点对齐，错开开始、等待恢复和重新挂载的运行圈保持同一转角。
function syncSessionSpinner(svg) {
  if (!svg) return;
  for (const animation of svg.getAnimations()) {
    if (animation.animationName === 'dsc-session-spin') animation.startTime = 0;
  }
}
function useSource(source) {
  const subscribe = useCallback(fn => source.subscribe(fn), [source]);
  const snapshot = useCallback(() => source.getSnapshot(), [source]);
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

function createDerivedSource(source, select, equal = Object.is) {
  let ready = false;
  let value;
  const listeners = new Set();
  let off;

  const sync = () => {
    const next = select(source.getSnapshot());
    if (!ready) {
      ready = true;
      value = next;
      return false;
    }
    if (equal(value, next)) return false;
    value = next;
    return true;
  };

  const notify = () => {
    for (const listener of [...listeners]) {
      try { listener(); } catch (error) { console.error('codex-style: derived source listener failed', error); }
    }
  };

  return {
    getSnapshot() {
      sync();
      return value;
    },
    subscribe(listener) {
      listeners.add(listener);
      if (listeners.size === 1) {
        sync();
        off = source.subscribe(() => {
          if (sync()) notify();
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

function useDerivedSource(source, select, equal = Object.is) {
  const derived = useMemo(() => createDerivedSource(source, select, equal), [source, select, equal]);
  return useSource(derived);
}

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

// 社区版提醒：宿主公开 Toast 固定顶部居中；用户要求右下角，这里沿用 shell.overlay 自绘轻量提醒。
const COMMUNITY_NOTICE_TEXT = '检测到当前为社区版 DSH Desktop，不是 DeepSeek 官方版。本插件针对官方 DeepSeek Harness，效果可能一般。';
const COMMUNITY_NOTICE_HOLD_MS = 6000;
function createCommunityNotice() {
  let snapshot = null;
  const listeners = new Set();
  const publish = next => { snapshot = next; for (const listener of listeners) listener(); };
  return {
    getSnapshot: () => snapshot,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    show(text) { publish({ text }); },
    clear() { if (snapshot !== null) publish(null); }
  };
}
function CommunityNotice({ notice }) {
  const current = useSource(notice);
  const dismiss = useCallback(() => notice.clear(), [notice]);
  useEffect(() => {
    if (!current) return undefined;
    const timer = setTimeout(dismiss, COMMUNITY_NOTICE_HOLD_MS);
    return () => clearTimeout(timer);
  }, [current, dismiss]);
  if (!current) return null;
  return createPortal(h('div', { className: 'dsc-ui dsc-community-notice', role: 'status', 'aria-live': 'polite' }, h('span', { className: 'dsc-community-notice-text' }, current.text)), document.body);
}
// 归档成功提示：顶部居中「已归档」+ 真实撤销/关闭；停留 6 秒后用 1 秒原路淡出。
const ARCHIVE_NOTICE_HOLD_MS = 6000;
const ARCHIVE_NOTICE_FADE_MS = 1000;
function createArchiveNotice(unarchive) {
  const store = createSnapshotStore(null);
  let seq = 0;
  const show = sessionId => {
    seq += 1;
    store.set({ id: seq, sessionId, phase: 'visible', pending: false, error: '' });
  };
  const leave = id => {
    const current = store.getSnapshot();
    if (!current || current.id !== id || current.phase !== 'visible') return;
    store.set({ ...current, phase: 'leaving' });
  };
  const clear = id => {
    const current = store.getSnapshot();
    if (current && current.id === id) store.set(null);
  };
  const close = id => {
    const current = store.getSnapshot();
    if (!current || current.id !== id) return;
    store.set({ ...current, phase: 'leaving', pending: false });
  };
  const undo = async id => {
    const current = store.getSnapshot();
    if (!current || current.id !== id || current.pending || current.phase !== 'visible') return;
    store.set({ ...current, pending: true, error: '' });
    try {
      const result = await unarchive(current.sessionId);
      if (result?.ok === false) throw result.error || new Error('取消归档失败');
      const latest = store.getSnapshot();
      if (latest && latest.id === id) store.set({ ...latest, pending: false, phase: 'leaving' });
    } catch (error) {
      const latest = store.getSnapshot();
      if (latest && latest.id === id) store.set({ ...latest, pending: false, error: errorText(error) });
    }
  };
  // 停用插件时清空并推进序号，让在途的撤销/关闭完成回调失效。
  const dispose = () => { seq += 1; store.set(null); };
  return { store, show, leave, clear, close, undo, dispose };
}
function ArchiveNotice({ notice }) {
  const current = useSource(notice.store);
  const id = current?.id;
  const phase = current?.phase;
  const pending = current?.pending === true;
  const error = current?.error || '';
  useEffect(() => {
    if (id === undefined) return undefined;
    if (phase === 'leaving') {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
      const timer = setTimeout(() => notice.clear(id), reduced ? 0 : ARCHIVE_NOTICE_FADE_MS);
      return () => clearTimeout(timer);
    }
    if (pending || error) return undefined;
    const timer = setTimeout(() => notice.leave(id), ARCHIVE_NOTICE_HOLD_MS);
    return () => clearTimeout(timer);
  }, [id, phase, pending, error, notice]);
  if (!current) return null;
  return createPortal(h('div', { key: current.id, className: 'dsc-ui dsc-archive-notice', 'data-phase': current.phase, role: 'status', 'aria-live': 'polite' },
    h('div', { className: 'dsc-archive-notice-body' },
      h('span', { className: 'dsc-archive-notice-text' }, '已归档'),
      error && h('span', { className: 'dsc-archive-notice-error' }, '撤销失败：' + error)),
    h('button', { type: 'button', className: 'dsc-archive-notice-undo', disabled: pending, onClick: () => notice.undo(id) }, '撤销'),
    h('button', { type: 'button', className: 'dsc-archive-notice-close', 'aria-label': '关闭归档提示', onClick: () => notice.close(id) }, h(Icon, { name: 'close', size: 14 }))), document.body);
}
function createArchiveFlow(ctx, notice) {
  const confirmation = createSnapshotStore(null);
  const failure = createSnapshotStore(null);
  let current = null, generation = 0, sequence = 0, disposed = false, releaseEnter;
  const isArchived = id => ctx.workspaces.list.getSnapshot().archivedSessionIds?.includes(id);
  const canConfirm = typeof useModalLayer === 'function' && typeof Toast === 'function';
  const sameGeneration = request => !disposed && request.generation === generation;
  const isPending = request => request != null && current === request && confirmation.getSnapshot() === request;
  const reset = () => {
    generation += 1;
    current = null;
    releaseEnter?.();
    confirmation.set(null);
    failure.set(null);
  };
  const dispose = () => { disposed = true; reset(); };
  const clearFailure = id => { if (failure.getSnapshot()?.id === id) failure.set(null); };
  const checkResult = result => {
    if (result?.ok === false) throw result.error || new Error('归档失败');
  };
  const request = async (sessionId, focusTargets) => {
    if (disposed || current || isArchived(sessionId)) return;
    const checking = { id: ++sequence, generation, sessionId, focusTargets };
    current = checking;
    try {
      checkResult(await ctx.uiWorkspace.archiveSession(sessionId));
    } catch (error) {
      if (current !== checking) return;
      const refusal = error?.rpcError ?? error;
      if (refusal?.code !== 'workspace/session-active') {
        current = null;
        throw error;
      }
      const details = refusal.details;
      const activity = details?.activity;
      if (details?.sessionId !== sessionId || !Array.isArray(activity) || !activity.length
        || !Array.from(activity).every(entry => typeof entry?.kind === 'string' && entry.kind.trim())) {
        current = null;
        throw new Error('无法确认此会话的归档状态，请重试。');
      }
      if (!canConfirm) {
        current = null;
        throw new Error('当前宿主不支持停止并归档确认。');
      }
      if (isArchived(sessionId)) { current = null; return; }
      current = { ...checking, activity };
      confirmation.set(current);
      return;
    }
    if (current !== checking) return;
    current = null;
    notice.show(sessionId);
  };
  const cancel = pending => {
    if (!isPending(pending)) return;
    current = null;
    confirmation.set(null);
  };
  const confirm = async pending => {
    if (!isPending(pending)) return;
    confirmation.set(null); // 同步关闭；current 仍持有原 ID，直到 RPC 完成。
    const { sessionId } = pending;
    try {
      if (isArchived(sessionId)) return;
      checkResult(await ctx.uiWorkspace.archiveSession(sessionId, { stopActivity: true }));
      if (current === pending) notice.show(sessionId);
    } catch {
      if (current === pending) failure.set({ id: pending.id });
    } finally {
      if (current === pending) current = null;
    }
  };
  // 仅为打开的归档框发生的 Enter，吞掉同一次按压的后续重复；
  // 弹窗关闭后回焦也不得把这次重复落到侧栏或恢复动作。
  const holdEnter = view => {
    if (!view || releaseEnter) return;
    const unhold = () => {
      view.removeEventListener('keydown', onDown, true);
      view.removeEventListener('keyup', onUp, true);
      view.removeEventListener('blur', unhold);
      releaseEnter = undefined;
    };
    const onDown = event => {
      if (event.key !== 'Enter') return;
      if (!event.repeat) { unhold(); return; }
      event.preventDefault(); event.stopPropagation();
    };
    const onUp = event => { if (event.key === 'Enter') unhold(); };
    releaseEnter = unhold;
    view.addEventListener('keydown', onDown, true);
    view.addEventListener('keyup', onUp, true);
    view.addEventListener('blur', unhold);
  };
  return { confirmation, failure, request, isPending, cancel, confirm,
    isArchived, sameGeneration, clearFailure, holdEnter, reset, dispose };
}
function archiveConfirmCopy(activity, language) {
  const zh = /^zh(?:-|$)/i.test(language);
  const schedules = activity.filter(entry => entry.kind === 'schedule');
  const running = activity.some(entry => entry.kind !== 'schedule');
  const scheduleOnly = schedules.length > 0 && !running;
  const items = schedules.flatMap(entry => Array.isArray(entry.items) ? entry.items : []);
  const label = schedules.length === 1 && items.length === 1 && typeof items[0]?.label === 'string'
    ? items[0].label.trim() : '';
  const name = label ? h('strong', { key: 'task' }, label) : null;
  const restore = zh
    ? '你可以稍后在「自定义 → 插件 → DSH Codex Style → 设置」开启「显示已归档对话」，再在侧栏取消归档。'
    : 'To restore the chat, go to Customize (自定义) → Plugins → DSH Codex Style → Settings (设置), turn on Show archived conversations (显示已归档对话), then unarchive it from the sidebar.';
  const description = schedules.length === 0
    ? [zh ? '归档会停止所有正在进行的工作。' + restore : 'Archiving will stop any ongoing work. ' + restore]
    : scheduleOnly
      ? (zh
        ? (name
          ? ['此聊天有一项已开启的定时任务 ', name, '。将该聊天归档也会将其移除并停止后续运行。']
          : ['此聊天有已开启的定时任务。归档此聊天也会将其移除并停止后续运行。'])
        : (name
          ? ['This chat has an active scheduled task, ', name, '. Archiving the chat will also remove it and stop future runs.']
          : ['This chat has active scheduled work. Archiving the chat will remove it and stop future runs.']))
      : (zh
        ? (name
          ? ['归档会停止正在进行的工作，并移除已安排的任务 ', name, '，使其今后不再运行。' + restore]
          : ['归档会停止正在进行的工作并移除关联的定时任务，使其日后不再运行。' + restore])
        : (name
          ? ['Archiving will stop ongoing work and remove the scheduled task, ', name, ', preventing future runs. ' + restore]
          : ['Archiving will stop ongoing work and remove the associated scheduled tasks, preventing future runs. ' + restore]));
  return {
    description,
    title: zh
      ? (scheduleOnly ? '归档聊天并移除已安排的任务？' : '停止并归档此聊天？')
      : (scheduleOnly
        ? (items.length === 1 ? 'Archive chat and remove scheduled task?' : 'Archive chat and remove scheduled tasks?')
        : 'Stop and archive this chat?'),
    action: zh ? (scheduleOnly ? '归档并移除' : '停止并归档') : (scheduleOnly ? 'Archive and remove' : 'Stop and archive'),
    cancel: zh ? '取消' : 'Cancel',
    close: zh ? '关闭对话框' : 'Close dialog'
  };
}
function archiveFocusAvailable(node) {
  return node?.isConnected && !node.disabled
    && !node.closest('[inert], [hidden], [aria-hidden="true"]') && node.getClientRects().length > 0
    && node.ownerDocument.defaultView.getComputedStyle(node).visibility === 'visible';
}
function hasBlockingWindow(doc, ownPanel = null) {
  const available = node => node !== ownPanel && archiveFocusAvailable(node);
  let nativeModals;
  try { nativeModals = doc.querySelectorAll('dialog:modal'); }
  catch { nativeModals = doc.querySelectorAll('.dsc-permission-dialog[open]'); }
  return Array.from(nativeModals).some(available)
    || Array.from(doc.querySelectorAll('[role="dialog"][aria-modal="true"]'))
      .some(node => node.localName !== 'dialog' && available(node));
}

function restoreWindowFormFocus(doc, { opener, threadRow, projectRow }) {
  const active = doc.activeElement;
  if (hasBlockingWindow(doc)
    || (active !== doc.body && active !== doc.documentElement && archiveFocusAvailable(active))) return;
  for (const target of [opener, threadRow?.querySelector('.dsc-thread-main'), projectRow?.querySelector('.dsc-project-main'),
    ...doc.querySelectorAll('.dsc-window-sidebar-toggle button')]) {
    if (!archiveFocusAvailable(target) || target.getAttribute('aria-disabled') === 'true') continue;
    target.focus({ preventScroll: true });
    if (doc.activeElement === target) return;
  }
}

function hasBlockingArchiveWindow(doc, ownPanel) {
  if (hasBlockingWindow(doc, ownPanel)) return true;
  const body = doc.body;
  if (body?.getAttribute(HOST_WINDOWS_MARKER) !== HOST_WINDOWS_RELEASE) return false;
  // 宿主引导的 body portal 不是 ARIA 模态窗；不插手其 inert 与键盘管理。
  const stages = body.querySelectorAll(':scope > .kBGKfW_onboardingOverlay[role="presentation"] > .kBGKfW_onboardingStage');
  return Array.from(stages).some(stage => archiveFocusAvailable(stage.parentElement));
}

function restoreArchiveFocus(doc, archive, request) {
  if (!doc || !archive.sameGeneration(request) || archive.confirmation.getSnapshot()
    || hasBlockingArchiveWindow(doc)) return null;
  for (const target of [...(request.focusTargets || []), doc.querySelector('.dsc-window-sidebar-toggle button')]) {
    if (!archiveFocusAvailable(target)) continue;
    target.focus({ preventScroll: true });
    if (doc.activeElement === target) return target;
  }
  return null;
}
function ArchiveConfirmDialog({ archive, request, language, panel }) {
  const id = useId(), closing = useRef(false), returned = useRef(null);
  const copy = archiveConfirmCopy(request.activity, language);
  const ownsRequest = () => {
    const node = panel.current;
    return node && archive.isPending(request) && !archive.isArchived(request.sessionId)
      && !hasBlockingArchiveWindow(node.ownerDocument, node);
  };
  const cancel = () => {
    if (!ownsRequest()) return;
    // The opener's Enter may still be held when focus returns to the sidebar.
    archive.holdEnter(panel.current?.ownerDocument.defaultView);
    closing.current = true;
    archive.cancel(request);
  };
  useModalLayer(panel, true, cancel);
  useLayoutEffect(() => {
    const node = panel.current, doc = node?.ownerDocument;
    return () => {
      const settledHere = doc && archive.sameGeneration(request) && archive.isArchived(request.sessionId)
        && !hasBlockingArchiveWindow(doc, node);
      if (closing.current || settledHere) {
        queueMicrotask(() => { returned.current = restoreArchiveFocus(doc, archive, request); });
      }
    };
  }, [archive, request]);
  const submit = event => {
    event.preventDefault();
    if (!ownsRequest()) return;
    closing.current = true;
    const doc = panel.current?.ownerDocument;
    archive.confirm(request).then(() => {
      doc?.defaultView?.requestAnimationFrame(() => {
        if (returned.current && !archiveFocusAvailable(returned.current) && doc.activeElement === doc.body) {
          restoreArchiveFocus(doc, archive, request);
        }
      });
    });
  };
  const captureEnter = event => {
    if (event.key !== 'Enter') return;
    if (!ownsRequest() || event.repeat || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) {
      event.preventDefault(); event.stopPropagation(); return;
    }
    if (!event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      archive.holdEnter(event.currentTarget.ownerDocument.defaultView);
    }
  };
  return createPortal(h('div', { className: 'dsc-ui dsc-archive-confirm' },
    h('div', { className: 'dsc-archive-confirm__mask', 'aria-hidden': true, onClick: cancel }),
    h('form', { ref: panel, className: 'dsc-archive-confirm__panel', role: 'dialog', 'aria-modal': true,
      'aria-labelledby': id + '-title', 'aria-describedby': id + '-description', tabIndex: -1,
      onSubmit: submit, onKeyDownCapture: captureEnter },
      h('button', { className: 'dsc-archive-confirm__close', type: 'button', 'aria-label': copy.close, onClick: cancel },
        h(PrototypeIcon, { name: 'siteArchiveDialogClose', className: 'dsc-site-icon' })),
      h('h2', { id: id + '-title' }, copy.title),
      h('p', { id: id + '-description' }, ...copy.description),
      h('div', { className: 'dsc-archive-confirm__actions' },
        h('button', { className: 'dsc-archive-confirm__cancel', type: 'button', onClick: cancel }, copy.cancel),
        h('button', { className: 'dsc-archive-confirm__submit', type: 'submit',
          'data-modal-autofocus': '', 'data-archive-confirm-button': '' }, copy.action)))), document.body);
}
function ArchiveConfirmation({ archive, locale, workspaces }) {
  const request = useSource(archive.confirmation);
  const panel = useRef(null);
  const [visibleId, setVisibleId] = useState(null);
  useLayoutEffect(() => {
    if (!request) { setVisibleId(null); return; }
    const reconcile = () => {
      if (!archive.sameGeneration(request) || !archive.isPending(request)) return;
      const blocked = hasBlockingArchiveWindow(document, panel.current);
      if (archive.isArchived(request.sessionId)) {
        if (!blocked && panel.current) archive.holdEnter(document.defaultView);
        archive.cancel(request);
        return;
      }
      // Withdraw the presentation (including its host modal layer), not the consent request.
      setVisibleId(blocked ? null : request.id);
    };
    const observer = new MutationObserver(reconcile);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true,
      attributeFilter: ['open', 'role', 'aria-modal', 'aria-hidden', 'inert', 'hidden', 'class', 'style', HOST_WINDOWS_MARKER] });
    const unsubscribe = workspaces.subscribe(reconcile);
    reconcile();
    return () => { observer.disconnect(); unsubscribe(); };
  }, [archive, request, workspaces]);
  const error = useSource(archive.failure);
  const language = useSource(locale).active;
  const failureText = /^zh(?:-|$)/i.test(language)
    ? '未能确认归档结果。请检查会话的归档状态。'
    : 'Could not confirm the archive result. Check whether the chat was archived.';
  return h(React.Fragment, null,
    request?.id === visibleId && h(ArchiveConfirmDialog, { key: request.id, archive, request, language, panel }),
    error && h(Toast, { key: error.id, text: failureText,
      icon: h(Icon, { name: 'shield', 'data-dsc-archive-confirm-failure': '' }),
      onDone: () => archive.clearFailure(error.id) }));
}
function errorText(error) { return error?.message || String(error); }
function ErrorLine({ text }) { return text ? h('div', { className: 'dsc-error', role: 'alert' }, text) : null; }
// 用 aria-disabled 代替原生 disabled：避免全局 `.dsc-ui button:disabled { opacity: .45 }` 在提交瞬间造成变暗闪烁。
function Option({ title, detail, icon, leading, selected, onClick, disabled, warning, buttonRef, accessKeyHint }) {
  const menuKey = disabled ? undefined : accessKeyHint;
  const selection = typeof selected === 'boolean';
  return h('button', { ref: buttonRef, type: 'button', className: 'dsc-option', role: selection ? 'menuitemradio' : 'menuitem', 'aria-checked': selection ? selected : undefined, 'aria-disabled': disabled ? 'true' : undefined,
    'data-dsc-menu-key': menuKey, 'aria-keyshortcuts': menuKey, 'data-warning': !!warning, onClick: e => { if (disabled) return; onClick?.(e); } },
    leading ?? (icon && h(Icon, { name: icon })),
    h('span', { className: 'dsc-option-copy' }, h('span', null, title), detail && h('small', null, detail)),
    selected === true && h(Icon, { name: 'check' }),
    menuKey && h('kbd', { className: 'dsc-menu-key', 'aria-hidden': true }, menuKey));
}

// 齿轮菜单会把公开 sidebar.footer.action 的原生节点作为“菜单上方分组”一并显示；
// 这些节点不在 Popover 的 DOM 子树内，因此把“点内/键盘范围”判定独立出来，供菜单与测试复用。
function isInsideMenuTarget(target, primary, extras) {
  if (!target) return false;
  const node = root => root?.current !== undefined ? root.current : root;
  const inside = root => {
    const element = node(root);
    return Boolean(element && typeof element.contains === 'function' && element.contains(target));
  };
  return inside(primary) || (extras || []).some(inside);
}
// 视觉顺序：外部分组在菜单上方，先参与方向键循环；菜单自身按钮随后。
function menuFocusItems(primary, extras) {
  const items = [];
  for (const root of [...(extras || []), primary]) {
    if (!root || typeof root.querySelectorAll !== 'function') continue;
    for (const node of root.querySelectorAll('button:not(:disabled):not([role="menuitem"][aria-disabled="true"])')) items.push(node);
  }
  return items;
}

// 齿轮菜单可随窗口缩小换边；其余 Popover 调用保持原定位。
function fitSideMenuPosition({ box, side, width, height, vw, vh, placement, gap, anchorGap }) {
  const inset = 8, right = vw - inset, bottom = vh - inset;
  const w = Math.min(width, right - inset);
  if (w <= 0 || bottom - inset < 40) return null; // 至少容纳一行和面板内距。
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

// 所有浮层位于自己的 portal 根；只读取 anchor 与自己的 DOM，不查宿主私有选择器。
// placement: 'top' 为默认（上方优先、右缘对齐），'top-start' 为左缘对齐，
// 'top-center' 在锚点上方居中，并按可用高度换边；'bottom-start' 左缘对齐。
// 'right' 用于行尾菜单；'right-start' 可与父面板横向对齐；'right-end' 为齿轮底对齐。
function Popover({ anchor, point, onClose, onEscape = onClose, deferEscape, anchorEscapeWithin, restoreAnchorOnEscape = true, onPanelKeyDown, onFocus, onPointerEnter, onPointerLeave, label, width = 300, children, className = '', autoFocus = true, initialFocus, focusMenuWhenEmpty = false, role = 'menu', placement = 'top', anchorGap = 9, extraRoots = [], pointerRoots = [], panelRef, gap, sideAlignRef, localKeys = false, keyboardMode = 'menu', fitAnchorViewport = false, onUnfit = onClose, pinned = false, anchorRevision, avoidElement, id, exiting }) {
  const localRef = useRef(null);
  const ref = panelRef || localRef;
  const extras = useRef(extraRoots);
  extras.current = extraRoots;
  const pointerExtras = useRef(pointerRoots);
  pointerExtras.current = pointerRoots;
  const intrinsic = width === 'max-content';
  const fitSideMenu = fitAnchorViewport && typeof width === 'number' && (placement === 'right-end' || placement === 'right-start');
  const [position, setPosition] = useState({ visibility: 'hidden' });
  useLayoutEffect(() => {
    if (exiting !== undefined && ref.current) ref.current.inert = exiting;
  }, [exiting, ref]);
  useLayoutEffect(() => {
    if (exiting) return;
    const hide = () => setPosition(previous => previous.visibility === 'hidden' && previous.position === 'fixed'
      ? previous : { ...previous, position: 'fixed', visibility: 'hidden' });
    const place = () => {
      if (!ref.current) return;
      if (fitAnchorViewport && (!anchor.current?.isConnected || !anchor.current.getClientRects().length)) {
        if (pinned) hide();
        else onClose();
        return;
      }
      if (!anchor.current) return;
      const box = anchor.current.getBoundingClientRect();
      const panel = ref.current;
      if (fitSideMenu) {
        const next = fitSideMenuPosition({
          box, side: sideAlignRef?.current?.getBoundingClientRect() ?? box,
          width, height: panel.scrollHeight + panel.offsetHeight - panel.clientHeight,
          vw: window.innerWidth, vh: window.innerHeight, placement, gap: gap ?? 4, anchorGap
        });
        if (!next) {
          onUnfit();
          return;
        }
        setPosition(previous => previous.visibility !== 'hidden' && previous.left === next.left &&
          previous.top === next.top && previous.width === next.width && previous.maxHeight === next.maxHeight ? previous : next);
        return;
      }
      const size = panel.getBoundingClientRect();
      if (placement === 'top-center') {
        const inset = 12;
        const right = Math.max(inset, window.innerWidth - inset);
        const bottom = Math.max(inset, window.innerHeight - inset);
        const w = Math.min(width, right - inset);
        const left = Math.max(inset, Math.min(right - w, (box.left + box.right - w) / 2));
        const aboveEnd = Math.max(inset, Math.min(bottom, box.top - anchorGap));
        const belowStart = Math.max(inset, Math.min(bottom, box.bottom + anchorGap));
        const above = aboveEnd - inset, below = bottom - belowStart;
        const height = panel.scrollHeight + panel.offsetHeight - panel.clientHeight;
        const placeAbove = height <= above || above >= below;
        const maxHeight = placeAbove ? above : below;
        const top = placeAbove ? aboveEnd - Math.min(height, maxHeight) : belowStart;
        setPosition(current => current.left === left && current.top === top && current.width === w && current.maxHeight === maxHeight
          ? current : { position: 'fixed', left, top, width: w, maxHeight });
        return;
      }
      if (intrinsic) {
        const margin = 12, gap = 6;
        const limit = Math.max(margin, window.innerHeight - margin);
        const belowTop = Math.max(margin, Math.min(limit, box.bottom + gap));
        const aboveBottom = Math.max(margin, Math.min(limit, box.top - gap));
        const below = limit - belowTop;
        const above = aboveBottom - margin;
        // scrollHeight measures the contents even after the previous placement capped the panel.
        const naturalHeight = Math.max(panel.scrollHeight, size.height);
        const flip = naturalHeight > below && above > below;
        const maxHeight = flip ? above : below;
        const top = flip ? aboveBottom - Math.min(naturalHeight, above) : belowTop;
        const left = Math.max(margin, Math.min(box.left, window.innerWidth - size.width - margin));
        setPosition({ left, top, maxHeight });
        return;
      }
      if (fitAnchorViewport && placement === 'bottom-end') {
        const inset = 8, gap = 8;
        const right = window.innerWidth - inset, bottom = window.innerHeight - inset;
        const w = Math.min(width, Math.max(0, right - inset));
        const left = Math.max(inset, Math.min(right - w, box.right - w));
        // The pinned summary must leave the whole header usable even if the composer forces a flip.
        const header = pinned ? anchor.current.closest('header')?.getBoundingClientRect() : null;
        const belowStart = Math.max(inset, Math.min(bottom, Math.max(box.bottom, header?.bottom ?? box.bottom) + gap));
        const aboveEnd = Math.max(inset, Math.min(bottom, Math.min(box.top, header?.top ?? box.top) - gap));
        const seat = pinned && avoidElement?.isConnected && avoidElement.getClientRects().length &&
          getComputedStyle(avoidElement).visibility === 'visible' ? avoidElement.getBoundingClientRect() : null;
        const overlapsX = seat && seat.left < left + w && seat.right > left;
        const belowEnd = overlapsX && seat.top - gap < bottom && seat.bottom + gap > belowStart
          ? Math.min(bottom, seat.top - gap) : bottom;
        const aboveStart = overlapsX && seat.top - gap < aboveEnd && seat.bottom + gap > inset
          ? Math.max(inset, seat.bottom + gap) : inset;
        const below = Math.max(0, belowEnd - belowStart);
        const above = Math.max(0, aboveEnd - aboveStart);
        const borders = panel.offsetHeight - panel.clientHeight;
        const naturalHeight = panel.scrollHeight + borders;
        const placeAbove = naturalHeight > below && above > below;
        const maxHeight = placeAbove ? above : below;
        if (pinned) {
          const { paddingTop, paddingBottom } = getComputedStyle(panel);
          if (w <= 0 || maxHeight <= borders + parseFloat(paddingTop) + parseFloat(paddingBottom)) {
            hide();
            return;
          }
        }
        const top = placeAbove ? aboveEnd - Math.min(naturalHeight, maxHeight) : belowStart;
        setPosition(previous => previous.visibility !== 'hidden' && previous.left === left && previous.top === top &&
          previous.width === w && previous.maxHeight === maxHeight ? previous : { position: 'fixed', left, top, width: w, maxHeight });
        return;
      }
      const w = Math.min(width, window.innerWidth - 24);
      if (point) {
        const availableHeight = window.innerHeight - 24;
        const maxHeight = Math.max(fitAnchorViewport ? 0 : 100, availableHeight);
        const top = Math.max(12, Math.min(point.y, window.innerHeight - Math.min(size.height, maxHeight) - 12));
        setPosition({ position: 'fixed', left: Math.max(12, Math.min(point.x, window.innerWidth - w - 12)), top, width: w, maxHeight });
        return;
      }
      if (placement === 'bottom') {
        const left = Math.max(12, Math.min(window.innerWidth - w - 12, box.right - w));
        const top = Math.max(12, Math.min(box.bottom + 9, window.innerHeight - size.height - 12));
        setPosition({ position: 'fixed', left, top, width: w, maxHeight: Math.max(100, window.innerHeight - 24) });
        return;
      }
      if (placement === 'bottom-end') {
        const left = Math.max(12, Math.min(window.innerWidth - w - 12, box.right - w));
        const top = Math.max(12, Math.min(box.bottom + 9, window.innerHeight - size.height - 12));
        setPosition({ position: 'fixed', left, top, width: w, maxHeight: Math.max(100, window.innerHeight - 24) });
        return;
      }
      if (placement === 'bottom-start') {
        const left = Math.max(12, Math.min(window.innerWidth - w - 12, box.left));
        const top = Math.max(12, Math.min(box.bottom + (gap ?? 9), window.innerHeight - size.height - 12));
        setPosition({ position: 'fixed', left, top, width: w, maxHeight: Math.max(100, window.innerHeight - 24) });
        return;
      }
      if (placement === 'right-start') {
        const side = sideAlignRef?.current?.getBoundingClientRect() ?? box;
        const offset = gap ?? 6;
        const right = side.right + offset;
        const left = right + w <= window.innerWidth - 12 ? right : Math.max(12, side.left - w - offset);
        const top = Math.max(12, Math.min(box.top, window.innerHeight - size.height - 12));
        setPosition({ position: 'fixed', left, top, width: w, maxHeight: Math.max(100, window.innerHeight - 24) });
        return;
      }
      if (placement === 'right') {
        const spaceRight = window.innerWidth - box.right - 12;
        const left = spaceRight >= w ? box.right + 6 : Math.max(12, box.left - w - 6);
        const top = Math.max(12, Math.min(window.innerHeight - size.height - 12, box.top - 4));
        setPosition({ position: 'fixed', left, top, width: w, maxHeight: Math.max(100, window.innerHeight - 24) });
        return;
      }
      const left = Math.max(12, Math.min(window.innerWidth - w - 12, placement === 'top-start' ? box.left : box.right - w));
      const top = box.top - size.height - anchorGap >= 12 ? box.top - size.height - anchorGap : Math.max(12, Math.min(box.bottom + anchorGap, window.innerHeight - size.height - 12));
      setPosition({ position: 'fixed', left, top, width: w, maxHeight: Math.max(100, window.innerHeight - 24) });
    };
    place();
    const observer = new ResizeObserver(place);
    if (ref.current) observer.observe(ref.current);
    if (fitAnchorViewport && anchor.current) {
      observer.observe(anchor.current);
      // 原生右栏开合可移动锚点，但不一定改变它的 28px 尺寸。
      const header = anchor.current.closest('header');
      if (header) observer.observe(header);
      if (placement === 'top-center') {
        // An anchor can move when its containing layout resizes without changing its own size.
        const container = anchor.current.offsetParent;
        if (container) observer.observe(container);
      }
    }
    if (pinned && avoidElement?.isConnected) observer.observe(avoidElement, { box: 'border-box' });
    const side = sideAlignRef?.current;
    // 根面板先重定位，子面板随后读取更新后的边缘。
    const movement = side && new MutationObserver(place);
    movement?.observe(side, { attributes: true, attributeFilter: ['style'] });
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => { observer.disconnect(); movement?.disconnect(); window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [anchor, point, width, placement, anchorGap, panelRef, gap, sideAlignRef, fitAnchorViewport, fitSideMenu, fitSideMenu ? onUnfit : null, pinned, anchorRevision, avoidElement, fitAnchorViewport && !pinned ? onClose : null, exiting]);
  useEffect(() => {
    // 首次定位前菜单 visibility:hidden；等位置就绪再聚焦，冷启动从输入卡打开也能用 Escape。
    if (!autoFocus || exiting || position.visibility === 'hidden') return;
    const target = initialFocus ? initialFocus(ref.current) : keyboardMode === 'dialog' ? ref.current : ref.current?.querySelector('input, [aria-checked="true"], button, [role="slider"]');
    (target ?? (focusMenuWhenEmpty ? ref.current : null))?.focus({ preventScroll: !fitSideMenu });
  }, [autoFocus, position.visibility, keyboardMode, initialFocus, focusMenuWhenEmpty, fitSideMenu, exiting]);
  useEffect(() => {
    if (pinned || exiting) return;
    const pointer = e => {
      if (exiting !== undefined && ref.current?.inert) return;
      if (!isInsideMenuTarget(e.target, ref.current, extras.current) &&
        !isInsideMenuTarget(e.target, null, pointerExtras.current) &&
        !anchor.current?.contains(e.target)) onClose();
    };
    const key = (e, inAnchorScope = false) => {
      if ((exiting !== undefined && ref.current?.inert) || (localKeys && e.defaultPrevented)) return;
      const focusExtras = localKeys ? [] : extras.current;
      if (e.key === 'Escape') {
        const active = typeof document !== 'undefined' ? document.activeElement : null;
        // 焦点已进入第三方自己的弹窗时，不抢它的 Escape；菜单/分组内或焦点丢失时才关闭。
        const within = inAnchorScope || isInsideMenuTarget(active, ref.current, focusExtras) || isInsideMenuTarget(e.target, ref.current, focusExtras) || anchor.current?.contains(active) || active === null || (typeof document !== 'undefined' && active === document.body);
        if (!within || deferEscape?.(e)) return;
        e.preventDefault(); if (!localKeys) e.stopPropagation(); onEscape();
        if (restoreAnchorOnEscape) anchor.current?.focus();
        return;
      }
      if (keyboardMode === 'dialog') return;
      if (e.key === 'Tab') {
        const active = typeof document !== 'undefined' ? document.activeElement : null;
        const inExtras = focusExtras.some(root => root && typeof root.contains === 'function' && root.contains(active));
        if (!inExtras) return;
        const items = menuFocusItems(ref.current, []);
        if (!items.length) return;
        e.preventDefault();
        items[e.shiftKey ? items.length - 1 : 0].focus();
        return;
      }
      if (!isInsideMenuTarget(e.target, ref.current, focusExtras) || e.target.matches('input, [role="slider"]') || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
      const items = menuFocusItems(ref.current, focusExtras);
      if (!items.length) return;
      e.preventDefault();
      const index = items.indexOf(document.activeElement);
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1
        : focusMenuWhenEmpty && index < 0 ? (e.key === 'ArrowDown' ? 0 : items.length - 1)
        : (index + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    };
    const anchorEscape = e => {
      if (e.key === 'Escape' && (anchor.current?.contains(e.target) || anchorEscapeWithin?.(anchor.current, e.target))) key(e, true);
    };
    document.addEventListener('pointerdown', pointer, true);
    // 方向键仍只在本面板生效；Tab 回到触发器后，也能用 Escape 关闭。
    const keyTarget = localKeys ? ref.current : document;
    keyTarget?.addEventListener('keydown', key, true);
    if (localKeys) document.addEventListener('keydown', anchorEscape, true);
    return () => {
      document.removeEventListener('pointerdown', pointer, true);
      keyTarget?.removeEventListener('keydown', key, true);
      if (localKeys) document.removeEventListener('keydown', anchorEscape, true);
    };
  }, [anchor, onClose, onEscape, deferEscape, anchorEscapeWithin, restoreAnchorOnEscape, localKeys, keyboardMode, focusMenuWhenEmpty, pinned, exiting]);
  const style = fitSideMenu ? {
    position: 'fixed', boxSizing: 'border-box', width: `min(${width}px, max(0px, 100vw - 16px))`, ...position
  } : placement === 'top-center' ? {
    position: 'fixed', width: `min(${width}px, max(0px, 100vw - 24px))`, ...position
  } : intrinsic ? {
    position: 'fixed', boxSizing: 'border-box', width: 'max-content',
    minWidth: 'min(160px, calc(100vw - 24px))', maxWidth: 'calc(100vw - 24px)', ...position
  } : position;
  const onKeyDown = pinned ? event => {
    if (event.key !== 'Escape' || event.defaultPrevented || !event.currentTarget.contains(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
    anchor.current?.focus({ preventScroll: true });
  } : undefined;
  return createPortal(h('div', {
    ref, id: exiting ? undefined : id,
    tabIndex: !exiting && (keyboardMode === 'dialog' || focusMenuWhenEmpty) && role !== 'tooltip' ? -1 : undefined,
    className: 'dsc-ui dsc-menu ' + className + (exiting ? ' dsc-menu-closing' : ''), style,
    role: exiting ? undefined : role, 'aria-label': exiting ? undefined : label, 'aria-hidden': exiting || undefined,
    onKeyDown: pinned ? onKeyDown : onPanelKeyDown, onFocus, onPointerEnter, onPointerLeave
  }, children), document.body);
}

// 行悬停详情卡：按原型实测放置（右侧、与行顶对齐），不复用菜单的向上翻转定位。
// 项目卡与行顶对齐；会话卡宽 470px，从行顶向上错开 6px。
function HoverCard({ anchor, kind, onClose, onEnter, onLeave, children }) {
  const ref = useRef(null);
  const [position, setPosition] = useState({ visibility: 'hidden' });
  useLayoutEffect(() => {
    const place = () => {
      if (!anchor.current || !ref.current) return;
      const box = anchor.current.getBoundingClientRect();
      const card = ref.current;
      const width = card.offsetWidth;
      const height = card.offsetHeight;
      const gap = kind === 'project' ? 5 : 12;
      const limit = window.innerWidth - 8;
      let left = box.right + gap;
      let sideWidth;
      if (kind === 'project') {
        left = Math.round(left);
        const rightSpace = Math.floor(limit - left);
        const leftSpace = Math.floor(box.left - gap - 8);
        // 原 321px 卡能放在右侧时，不让略加宽的项目卡盖住相邻行。
        // 按首选宽度判断，避免 ResizeObserver 按限宽后的尺寸反复切换。
        if (rightSpace >= 321) {
          const preferredWidth = parseFloat(getComputedStyle(card).getPropertyValue('--dsc-project-card-width'));
          if (rightSpace < preferredWidth && leftSpace < preferredWidth) sideWidth = rightSpace;
        }
      }
      if (sideWidth === undefined && left + width > limit) left = Math.max(8, Math.min(box.left - gap - width, limit - width));
      let top = kind === 'project' ? box.top : box.top - 6;
      if (top + height > window.innerHeight - 8) top = Math.max(8, window.innerHeight - height - 8);
      if (top < 8) top = 8;
      setPosition({ position: 'fixed', left: Math.round(left), top: Math.round(top), width: sideWidth, visibility: 'visible' });
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [anchor, kind]);
  useEffect(() => {
    const onKey = event => { if (event.key === 'Escape') { event.preventDefault(); onClose(); } };
    const onScroll = event => { if (event.target !== ref.current) onClose(); };
    window.addEventListener('resize', onClose);
    window.addEventListener('scroll', onScroll, true);
    document.addEventListener('keydown', onKey, true);
    return () => { window.removeEventListener('resize', onClose); window.removeEventListener('scroll', onScroll, true); document.removeEventListener('keydown', onKey, true); };
  }, [onClose]);
  return createPortal(h('div', { ref, className: 'dsc-ui dsc-row-pop dsc-row-pop--' + kind, style: position, role: 'dialog', 'aria-label': kind === 'project' ? '项目详情' : '对话详情', onPointerEnter: onEnter, onPointerLeave: onLeave }, children), document.body);
}
// 图钉为真实状态指示：DSH 只有会话置顶、没有工作区置顶；源素材由 ChatGPT sprite 的 outline/fill 两态提供。
function PinMark({ filled }) {
  return h(PrototypeIcon, { name: filled ? 'sitePinFill' : 'sitePin', className: 'dsc-site-icon dsc-site-icon--pin' });
}
function ProjectHoverCard({ data, anchor, onReveal, onEdit, ...root }) {
  return h(HoverCard, { anchor, kind: 'project', ...root },
    h('div', { className: 'dsc-row-pop__head' },
      h('span', { className: 'dsc-row-pop__name' },
        h(PrototypeIcon, { name: 'projectFolderClosed', className: 'dsc-row-pop__name-icon' }),
        h('span', { className: 'dsc-row-pop__name-text' }, data.title)),
      h('span', { className: 'dsc-row-pop__pin', role: 'img', title: data.pinned ? '已置顶' : '未置顶（DSH 暂不支持工作区置顶）', 'aria-label': data.pinned ? '已置顶' : '未置顶' }, h(PinMark, { filled: data.pinned }))),
    h('div', { className: 'dsc-row-pop__line dsc-row-pop__line--count' }, h(Icon, { name: 'chat' }), h('span', null, `${data.count} 次聊天`)),
    data.path && h('div', { className: 'dsc-row-pop__sep' }),
    data.path && h('button', { type: 'button', className: 'dsc-row-pop__line dsc-row-pop__line--path', title: '在文件资源管理器中显示', onClick: onReveal },
      h(PrototypeIcon, { name: 'projectFolderClosed', className: 'dsc-row-pop__path-icon' }), h('span', { className: 'dsc-row-pop__path' }, data.path), h(Icon, { name: 'arrowUpRight', size: 14, className: 'dsc-row-pop__arrow' })),
    h('div', { className: 'dsc-row-pop__sep' }),
    h('button', { type: 'button', className: 'dsc-row-pop__line dsc-row-pop__line--action', onClick: onEdit }, h(Icon, { name: 'settings' }), h('span', null, '编辑项目')));
}
function ThreadHoverCard({ data, anchor, ...root }) {
  return h(HoverCard, { anchor, kind: 'thread', ...root },
    h('div', { className: 'dsc-row-pop__head' },
      h('p', { className: 'dsc-row-pop__excerpt' }, data.title),
      h('span', { className: 'dsc-row-pop__meta' }, h(Icon, { name: 'monitor', size: 14 }), data.status)),
    data.workspaceTitle && h('div', { className: 'dsc-row-pop__line' }, h(Icon, { name: 'folder', size: 15 }), h('span', null, data.workspaceTitle)),
    data.path && h('div', { className: 'dsc-row-pop__line' }, h(Icon, { name: 'folder', size: 15 }), h('span', { className: 'dsc-row-pop__path' }, data.path)));
}

function windowFormComposition(composing) {
  return {
    onCompositionStart: () => { composing.current = true; },
    onCompositionEnd: () => { composing.current = false; },
    onBlur: () => { composing.current = false; }
  };
}

// Return true when the form must not handle this key as an ordinary input action.
function windowFormKeyDown(event, close, composing = false) {
  const { nativeEvent, currentTarget: panel, key } = event;
  if (event.defaultPrevented || !panel.contains(event.target)) return true;
  const ime = composing || nativeEvent.isComposing || nativeEvent.keyCode === 229;
  if (key === 'Escape') {
    event.stopPropagation();
    if (!ime) {
      event.preventDefault();
      if (!nativeEvent.repeat) close();
    }
    return true;
  }
  if (key === 'Enter' && (ime || nativeEvent.repeat)) {
    event.preventDefault();
    event.stopPropagation();
    return true;
  }
  if (key !== 'Tab') return false;
  const active = panel.ownerDocument.activeElement;
  const items = Array.from(panel.querySelectorAll('input, button')).filter(archiveFocusAvailable);
  const first = items[0], last = items.at(-1);
  if (!first || active === panel || active === (event.shiftKey ? first : last)) {
    event.preventDefault();
    ((event.shiftKey ? last : first) || panel).focus();
  }
  return true;
}

function useWindowFormBusyFocus(panel, input, busy) {
  useLayoutEffect(() => {
    const node = panel.current, doc = node?.ownerDocument;
    if (!doc || hasBlockingWindow(doc, node)) return;
    if (busy && (doc.activeElement === doc.body || node.contains(doc.activeElement))) {
      node.focus({ preventScroll: true });
    } else if (!busy && doc.activeElement === node) {
      input.current?.focus();
    }
  }, [busy, input, panel]);
}

function RemoveWorkspaceDialog({ workspace, onCancel, getPendingDelete, onDelete, onSuccess }) {
  const id = useId();
  const [request, setRequest] = useState(() => getPendingDelete() ?? null);
  const busy = request !== null;
  const [error, setError] = useState('');
  const panel = useRef(null);
  const cancel = useRef(null);
  const submitting = useRef(busy);
  useLayoutEffect(() => {
    const node = panel.current;
    if (node && !hasBlockingWindow(node.ownerDocument, node)) (busy ? panel : cancel).current?.focus();
  }, [busy]);
  useLayoutEffect(() => {
    if (!request) return;
    let active = true;
    request.then(result => {
      if (!active) return;
      if (result?.ok !== false) { onSuccess(); return; }
      submitting.current = false;
      setRequest(null);
      setError(result.error ? errorText(result.error) : '移除项目失败');
    });
    return () => { active = false; };
  }, [request, onSuccess]);
  const close = useCallback(() => { if (!submitting.current) onCancel(); }, [onCancel]);
  const submit = event => {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setError('');
    setRequest(onDelete());
  };
  return createPortal(h('div', { className: 'dsc-ui dsc-modal' },
    h('div', { className: 'dsc-modal__mask', 'aria-hidden': true, onClick: close, onMouseDown: event => event.preventDefault() }),
    h('form', { ref: panel, tabIndex: -1, className: 'dsc-modal__panel dsc-modal__panel--remove-workspace', 'data-dsc-window': 'remove-workspace', role: 'dialog',
      'aria-modal': true, 'aria-labelledby': id + '-title', 'aria-describedby': id + '-description', 'aria-busy': busy, onSubmit: submit, onKeyDown: event => windowFormKeyDown(event, close) },
      h('div', { className: 'dsc-modal__head' }, h('h2', { id: id + '-title' }, '移除项目')),
      h('p', { className: 'dsc-modal__description', id: id + '-description' }, '确定移除「' + (workspace.title || '未命名项目') + '」？项目中的对话会保留在“最近”中。'),
      h(ErrorLine, { text: error }),
      h('div', { className: 'dsc-modal__actions' }, h('div', { className: 'dsc-modal__spacer' }),
        h('button', { ref: cancel, type: 'button', className: 'dsc-modal__cancel', disabled: busy, onClick: close }, '取消'),
        h('button', { type: 'submit', className: 'dsc-modal__remove', disabled: busy }, busy ? '正在移除…' : '移除项目')))), document.body);
}

// 「编辑项目」对话框：名称输入接真实工作区重命名，底部「移除本地项目」进入确认视图；
// 源文件夹只读展示当前路径，不提供添加/更换文件夹（DSH 无该能力）。
function EditWorkspaceDialog({ workspace, onClose, onRename, getPendingDelete, onDelete }) {
  const [name, setName] = useState(workspace.title || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const panel = useRef(null), input = useRef(null);
  const submitting = useRef(false), composing = useRef(false);
  const removeAction = useRef(null);
  const restoreRemoveFocus = useRef(false);
  useLayoutEffect(() => {
    if (confirming || hasBlockingWindow(document, panel.current)) return;
    if (restoreRemoveFocus.current) {
      restoreRemoveFocus.current = false;
      if (archiveFocusAvailable(removeAction.current)) removeAction.current.focus();
    } else {
      input.current?.focus(); input.current?.select();
    }
  }, [confirming]);
  useWindowFormBusyFocus(panel, input, busy);
  const close = () => { if (!submitting.current) onClose(); };
  const save = async () => {
    if (submitting.current) return;
    const title = name.trim();
    if (!title) { setError('项目名称不能为空'); input.current?.focus(); return; }
    if (title === (workspace.title || '')) { onClose(); return; }
    submitting.current = true; setBusy(true); setError('');
    try {
      const result = await onRename(title);
      if (result?.ok === false) throw result.error || new Error('项目重命名失败');
      onClose();
    } catch (e) { submitting.current = false; setError(errorText(e)); setBusy(false); }
  };
  const keyDown = event => {
    if (!windowFormKeyDown(event, close, composing.current) && event.key === 'Enter' && event.target === input.current) {
      event.preventDefault();
      save();
    }
  };
  if (confirming) return h(RemoveWorkspaceDialog, { workspace, getPendingDelete, onDelete, onSuccess: onClose, onCancel: () => {
    restoreRemoveFocus.current = true;
    setConfirming(false);
  } });
  return createPortal(h('div', { className: 'dsc-ui dsc-modal', role: 'presentation' },
    h('div', { className: 'dsc-modal__mask', 'aria-hidden': true, onClick: close, onMouseDown: event => event.preventDefault() }),
    h('div', { ref: panel, tabIndex: -1, onKeyDown: keyDown, 'aria-busy': busy, className: 'dsc-modal__panel', 'data-dsc-window': 'edit-workspace', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'dsc-edit-workspace-title' },
      h('div', { className: 'dsc-modal__head' },
        h('h2', { id: 'dsc-edit-workspace-title' }, '编辑项目'),
        h('button', { type: 'button', className: 'dsc-modal__close', title: '关闭', 'aria-label': '关闭', disabled: busy, onClick: close }, h(Icon, { name: 'close', size: 16 }))),
      h('div', { className: 'dsc-modal__field', 'data-dsc-window-control': 'name' },
        h(Icon, { name: 'folder', size: 16 }),
        h('input', { ref: input, className: 'dsc-modal__input', value: name, disabled: busy, onChange: e => setName(e.target.value), ...windowFormComposition(composing), 'aria-label': '项目名称', placeholder: '项目名称' })),
      h('div', { className: 'dsc-modal__label' }, '源文件夹'),
      h('div', { className: 'dsc-modal__source' }, h(Icon, { name: 'folder', size: 16 }), h('span', { className: 'dsc-modal__path', title: workspace.path || '' }, workspace.path || '未记录路径')),
      h(ErrorLine, { text: error }),
      h('div', { className: 'dsc-modal__actions' },
        h('button', { ref: removeAction, type: 'button', className: 'dsc-modal__remove', onClick: () => { if (!submitting.current) setConfirming(true); }, disabled: busy }, '移除本地项目'),
        h('div', { className: 'dsc-modal__spacer' }),
        h('button', { type: 'button', className: 'dsc-modal__cancel', onClick: close, disabled: busy }, '取消'),
        h('button', { type: 'button', className: 'dsc-modal__save', onClick: save, disabled: busy }, busy ? '保存中…' : '保存')))), document.body);
}

function RenameThreadDialog({ thread, onClose, onRename }) {
  const id = useId();
  const [name, setName] = useState(thread.title || '未命名对话');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const panel = useRef(null);
  const input = useRef(null);
  const submitting = useRef(false), composing = useRef(false);
  useLayoutEffect(() => {
    if (hasBlockingWindow(document, panel.current)) return;
    input.current?.focus(); input.current?.select();
  }, []);
  useWindowFormBusyFocus(panel, input, busy);
  const close = () => { if (!submitting.current) onClose(); };
  const save = async event => {
    event.preventDefault();
    if (submitting.current) return;
    const title = name.trim();
    if (!title) { setError('对话名称不能为空'); input.current?.focus(); return; }
    if (title === thread.title) { onClose(); return; }
    submitting.current = true; setBusy(true); setError('');
    try { await onRename(title); onClose(); }
    catch (e) { submitting.current = false; setBusy(false); setError(errorText(e)); }
  };
  return createPortal(h('div', { className: 'dsc-ui dsc-modal' },
    h('div', { className: 'dsc-modal__mask', 'aria-hidden': true, onClick: close, onMouseDown: event => event.preventDefault() }),
    h('form', { ref: panel, tabIndex: -1, className: 'dsc-modal__panel dsc-modal__panel--rename-thread', role: 'dialog', 'aria-modal': true, 'data-dsc-window': 'rename-thread', 'aria-labelledby': id + '-title', 'aria-describedby': id + '-description', 'aria-busy': busy, onSubmit: save, onKeyDown: event => windowFormKeyDown(event, close, composing.current) },
      h('div', { className: 'dsc-modal__head' }, h('h2', { id: id + '-title' }, '重命名聊天'),
        h('button', { type: 'button', className: 'dsc-modal__close', 'aria-label': '关闭重命名', disabled: busy, onClick: close }, h(Icon, { name: 'close' }))),
      h('p', { className: 'dsc-modal__subtitle', id: id + '-description' }, '保持简短且易于识别'),
      h('div', { className: 'dsc-modal__field', 'data-dsc-window-control': 'name' },
        h('input', { ref: input, className: 'dsc-modal__input', 'aria-label': '对话名称', value: name, disabled: busy, onChange: e => setName(e.target.value), ...windowFormComposition(composing) })),
      h(ErrorLine, { text: error }),
      h('div', { className: 'dsc-modal__actions' }, h('div', { className: 'dsc-modal__spacer' }),
        h('button', { type: 'button', className: 'dsc-modal__cancel', disabled: busy, onClick: close }, '取消'),
        h('button', { type: 'submit', className: 'dsc-modal__save', disabled: busy }, busy ? '保存中…' : '保存')))), document.body);
}

function relativeTime(value) {
  const timestamp = typeof value === 'number' ? value : Date.parse(value);
  if (!Number.isFinite(timestamp)) return '';
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  return minutes < 1 ? '刚刚' : minutes < 60 ? minutes + '分钟前' : minutes < 1440 ? Math.floor(minutes / 60) + '小时前' : Math.floor(minutes / 1440) + '天前';
}

function createTitleMeasurementBus() {
  const entries = new Map();
  const byTarget = new Map();
  let observer = null;
  let active = true;

  const ensure = () => {
    if (observer || typeof ResizeObserver !== 'function') return;
    observer = new ResizeObserver(changes => {
      const measured = new Set();
      for (const change of changes) {
        const entry = byTarget.get(change.target);
        if (!entry || measured.has(entry)) continue;
        measured.add(entry);
        entry.measure();
      }
    });
  };

  return {
    add(measure, viewport, text) {
      const entry = { measure, viewport, text };
      entries.set(viewport, entry);
      byTarget.set(viewport, entry);
      byTarget.set(text, entry);
      if (active) {
        ensure();
        observer?.observe(viewport);
        observer?.observe(text);
        measure();
      }
      return () => {
        entries.delete(viewport);
        byTarget.delete(viewport);
        byTarget.delete(text);
        observer?.unobserve?.(viewport);
        observer?.unobserve?.(text);
        if (entries.size > 0) return;
        observer?.disconnect();
        observer = null;
        byTarget.clear();
      };
    },
    setActive(next) {
      if (active === next) return;
      active = next;
      if (!active) {
        observer?.disconnect();
        observer = null;
        return;
      }
      if (!entries.size) return;
      ensure();
      for (const entry of entries.values()) {
        observer?.observe(entry.viewport);
        observer?.observe(entry.text);
        entry.measure();
      }
    }
  };
}

const sidebarTitleMeasurementBus = createTitleMeasurementBus();
sidebarTitleMeasurementBus.setActive(false);

// 测量标题当前可用宽度；侧栏拖宽、重命名都会重新计算。
function ThreadTitle({ title }) {
  const viewport = useRef(null);
  const text = useRef(null);
  useLayoutEffect(() => {
    const measure = () => {
      const view = viewport.current;
      const label = text.current;
      if (!view || !label) return;
      const overflow = Math.max(0, label.scrollWidth - view.clientWidth);
      view.dataset.overflow = String(overflow > 1);
      view.style.setProperty('--dsc-title-shift', -overflow + 'px');
      // 按距离计算时长，使轻微溢出与长标题都以录像约 30 CSS px/s 的速度移动。
      view.style.setProperty('--dsc-title-duration', overflow / 30 + 's');
    };
    const view = viewport.current;
    const label = text.current;
    if (!view || !label) return undefined;
    return sidebarTitleMeasurementBus.add(measure, view, label);
  }, [title]);

  return h('span', { ref: viewport, className: 'dsc-thread-title' }, h('span', { ref: text, className: 'dsc-thread-title-text' }, title));
}

// 提示 portal 到 body，避免被滚动区或正在开合的项目裁掉；延迟和进退由 CSS 控制。
function RowTooltip({ anchor, open, label, onClose }) {
  const ref = useRef(null);
  const [position, setPosition] = useState({});
  useLayoutEffect(() => {
    if (!open) return;
    const box = anchor.current.getBoundingClientRect();
    const tip = ref.current.getBoundingClientRect();
    const offset = 4;
    setPosition({ left: Math.max(8, Math.min(box.left + (box.width - tip.width) / 2, window.innerWidth - tip.width - 8)), top: box.top - tip.height - offset >= 8 ? box.top - tip.height - offset : box.bottom + offset });
    window.addEventListener('resize', onClose);
    window.addEventListener('scroll', onClose, true);
    return () => { window.removeEventListener('resize', onClose); window.removeEventListener('scroll', onClose, true); };
  }, [anchor, open, label, onClose]);
  return createPortal(h('div', { ref, className: 'dsc-ui dsc-row-tooltip', role: 'tooltip', 'aria-hidden': !open, 'data-open': open, style: position }, label), document.body);
}

function ThreadAction({ label, active, onIntent, onClick, className = '', pressed, children }) {
  const anchor = useRef(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const close = useCallback(() => { setHovered(false); setFocused(false); }, []);
  useEffect(() => { if (!active) close(); }, [active, close]);
  return h(React.Fragment, null,
    h('button', { ref: anchor, type: 'button', className: 'dsc-thread-action ' + className, 'aria-label': label, 'aria-pressed': pressed,
      onPointerEnter: () => { onIntent(); setHovered(true); }, onPointerLeave: () => setHovered(false),
      onFocus: e => { if (e.currentTarget.matches(':focus-visible')) { onIntent(); setFocused(true); } }, onBlur: () => setFocused(false),
      onClick: event => { close(); onIntent(); onClick(event); } }, children),
    h(RowTooltip, { anchor, open: active && (hovered || focused), label, onClose: close }));
}

function ProjectFold({ open, children, className = '' }) {
  const [retained, setRetained] = useState(open);
  useLayoutEffect(() => {
    if (open === retained) return;
    if (open) { setRetained(true); return; }
    // 折叠时保留内容至原过渡结束，之后卸载行和标题观察器。
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setRetained(false); return; }
    const timer = setTimeout(() => setRetained(false), 180);
    return () => clearTimeout(timer);
  }, [open, retained]);
  return h('div', { className: 'dsc-project-fold ' + className, 'data-open': open, 'aria-hidden': !open, ref: node => { if (node) node.inert = !open; } },
    h('div', { className: 'dsc-project-clip' }, (open || retained) && children()));
}

// 宿主完成提醒仅检查 mainView；此处补上窗口焦点和真实主区，状态只属于当前插件页面。
function createSessionCompletionTracker(ctx) {
  const store = createSnapshotStore(new Set());
  let previousRunning = new Map();
  let previousHostUnread = new Set();
  let windowFocused = false;
  const reconcile = () => {
    const catalog = ctx.sessions.list.getSnapshot();
    const status = ctx.uiSession.sessionStatus.getSnapshot();
    const panel = ctx.layout.panelInfo.getSnapshot();
    const viewingConversation = windowFocused && document.visibilityState === 'visible' && panel.activePanelId === null;
    const viewedId = viewingConversation ? catalog.ids.find(id => (catalog.byId[id]?.retainedBy?.mainView ?? 0) > 0) : undefined;
    const next = new Set(store.getSnapshot());
    const running = new Map();
    const hostUnread = new Set();
    for (const id of new Set([...catalog.ids, ...status.keys()])) {
      const state = status.get(id);
      const isRunning = state?.running ?? catalog.byId[id]?.running;
      running.set(id, isRunning);
      if (state?.completionUnread) hostUnread.add(id);
      const justCompleted = previousRunning.get(id) === true && isRunning === false;
      const hostCompleted = state?.completionUnread && !previousHostUnread.has(id);
      if (isRunning || id === viewedId) next.delete(id);
      else if (justCompleted || hostCompleted) next.add(id);
    }
    if (catalog.phase === 'ready') for (const id of next) if (!catalog.byId[id]) next.delete(id);
    previousRunning = running;
    previousHostUnread = hostUnread;
    const before = store.getSnapshot();
    if (next.size !== before.size || [...next].some(id => !before.has(id))) store.set(next);
  };
  const start = () => {
    windowFocused = document.hasFocus();
    const focus = () => { windowFocused = true; reconcile(); };
    const blur = () => { windowFocused = false; reconcile(); };
    const visibility = () => { windowFocused = document.hasFocus(); reconcile(); };
    const disposers = [ctx.sessions.list, ctx.uiSession.sessionStatus, ctx.layout.panelInfo].map(source => source.subscribe(reconcile));
    window.addEventListener('focus', focus);
    window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', visibility);
    reconcile();
    return () => {
      disposers.forEach(dispose => dispose());
      window.removeEventListener('focus', focus);
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', visibility);
    };
  };
  return { store, start };
}

const PROJECT_LIMIT = 5;
const PROJECT_SESSION_LIMIT = 5;
const SESSION_PAGE_SIZE = 20;
const SEARCH_RECENT_SESSION_LIMIT = 5;
const SEARCH_RECENT_PROJECT_LIMIT = 2;
const SEARCH_QUERY_SESSION_LIMIT = 20;
const SEARCH_QUERY_PROJECT_LIMIT = 8;

function sessionUpdatedAt(session) {
  return Number(session.updatedAt) || Date.parse(session.updatedAt) || 0;
}

function searchTimestamp(value) {
  const numeric = Number(value);
  if (Number.isFinite(numeric)) return numeric;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

// 搜索窗口只读宿主目录，生成独立、可渲染、可测试的最小投影。
function searchWindowProjection(catalog, workspaces, archivedFilter = 'default', query = '', limits = {}) {
  const items = Array.isArray(workspaces?.items) ? workspaces.items : [];
  const archivedIds = new Set(workspaces?.archivedSessionIds ?? []);
  const searchText = String(query ?? '').trim().toLowerCase();
  const sessionLimit = searchText
    ? (limits.sessionLimit ?? SEARCH_QUERY_SESSION_LIMIT)
    : (limits.recentSessionLimit ?? SEARCH_RECENT_SESSION_LIMIT);
  const projectLimit = searchText
    ? (limits.projectLimit ?? SEARCH_QUERY_PROJECT_LIMIT)
    : (limits.recentProjectLimit ?? SEARCH_RECENT_PROJECT_LIMIT);
  const owners = new Map();
  for (const workspace of items) {
    for (const sessionId of new Set(workspace.sessionIds ?? [])) {
      if (!owners.has(sessionId)) owners.set(sessionId, workspace);
    }
  }
  const sessions = [];
  for (const sessionId of catalog?.ids ?? []) {
    const session = catalog?.byId?.[sessionId];
    if (!session || session.origin === 'subagent' || session.blank) continue;
    const archived = archivedIds.has(session.id);
    if (archivedFilter === 'only' ? !archived : archivedFilter !== 'show' && archived) continue;
    const workspace = owners.get(session.id);
    const title = session.title || session.displayTitle || '未命名对话';
    const workspaceTitle = workspace?.title || '';
    if (searchText && !`${title} ${workspaceTitle}`.toLowerCase().includes(searchText)) continue;
    sessions.push({
      sessionId: session.id,
      title,
      workspaceId: workspace?.workspaceId,
      workspaceTitle,
      archived,
      updatedAt: searchTimestamp(session.updatedAt)
    });
  }
  sessions.sort((a, b) => b.updatedAt - a.updatedAt);
  const projects = items.map((workspace, order) => ({
    workspaceId: workspace.workspaceId,
    title: workspace.title || workspace.path || '未命名项目',
    path: workspace.path,
    sessionCount: new Set(workspace.sessionIds ?? []).size,
    updatedAt: searchTimestamp(workspace.updatedAt ?? workspace.createdAt),
    order
  })).filter(workspace =>
    !searchText || `${workspace.title} ${workspace.path ?? ''}`.toLowerCase().includes(searchText)
  ).sort((a, b) => b.updatedAt - a.updatedAt || a.order - b.order)
    .slice(0, projectLimit)
    .map(({ order: _order, ...workspace }) => workspace);
  return { sessions: sessions.slice(0, sessionLimit), projects };
}

// 项目拖拽落点：anchor 省略表示追加；move=false 表示不应调用宿主。
function projectDropTarget(items, sourceId, targetId, half) {
  const ids = items.map(item => item.workspaceId);
  const sourceIndex = ids.indexOf(sourceId);
  const targetIndex = ids.indexOf(targetId);
  if (sourceIndex === -1 || targetIndex === -1) return { move: false };
  const anchor = half === 'before' ? ids[targetIndex] : ids[targetIndex + 1];
  if (anchor === sourceId) return { move: false };
  if (anchor === ids[sourceIndex + 1]) return { move: false };
  if (anchor === undefined && sourceIndex === ids.length - 1) return { move: false };
  return { move: true, anchor };
}

// 手动排序遵循宿主已保存的账户顺序，再把新成员按置顶、普通、归档三段补入；
// 自动排序保持置顶优先。两者都基于完整成员，避免五行展示上限截断保存顺序。
function sortProjectMembers(members, savedOrder, pinnedOrder, archived, updatedAtOf, manual) {
  if (!manual) {
    return [...members].sort((a, b) => {
      const aPinned = !archived.has(a.sessionId) && pinnedOrder.has(a.sessionId);
      const bPinned = !archived.has(b.sessionId) && pinnedOrder.has(b.sessionId);
      if (aPinned !== bPinned) return aPinned ? -1 : 1;
      if (aPinned && bPinned) return pinnedOrder.get(a.sessionId) - pinnedOrder.get(b.sessionId);
      return updatedAtOf(b) - updatedAtOf(a);
    });
  }
  const byId = new Map(members.map(session => [session.sessionId, session]));
  const included = new Set();
  const ordered = [];
  for (const id of savedOrder ?? []) {
    const session = byId.get(id);
    if (!session || included.has(id)) continue;
    ordered.push(session);
    included.add(id);
  }
  const append = (filter, compare) => {
    const next = members.filter(session =>
      !included.has(session.sessionId) && filter(session));
    next.sort(compare);
    for (const session of next) {
      ordered.push(session);
      included.add(session.sessionId);
    }
  };
  append(
    session => !archived.has(session.sessionId) && pinnedOrder.has(session.sessionId),
    (a, b) => pinnedOrder.get(a.sessionId) - pinnedOrder.get(b.sessionId)
  );
  append(
    session => !archived.has(session.sessionId),
    (a, b) => updatedAtOf(b) - updatedAtOf(a)
  );
  append(
    session => archived.has(session.sessionId),
    (a, b) => updatedAtOf(b) - updatedAtOf(a)
  );
  return ordered;
}

// 计算下一份完整顺序，不丢失分页或归档过滤隐藏的成员。
function sessionDropOrder(order, sourceId, targetId, half) {
  const ids = order.map(session => session.sessionId);
  const sourceIndex = ids.indexOf(sourceId);
  const targetIndex = ids.indexOf(targetId);
  if (sourceIndex === -1 || targetIndex === -1 || sourceId === targetId) return null;
  const next = ids.filter(id => id !== sourceId);
  const targetAfterRemoval = next.indexOf(targetId);
  if (targetAfterRemoval === -1) return null;
  next.splice(targetAfterRemoval + (half === 'after' ? 1 : 0), 0, sourceId);
  return next;
}

const EMPTY_SIDEBAR_MENU_ITEMS = [];
const canSelectNative = item => Boolean(item && !item.disabled && item.children === undefined);
const firstSidebarMenuItem = panel => menuFocusItems(panel, [])[0];
const isAbsoluteHostPath = path => typeof path === 'string' &&
  (path.startsWith('/') || /^[A-Za-z]:[/\\]/.test(path) || path.startsWith('\\\\'));

function useSidebarMenuResolution(ctx, occurrence, target, isCurrent, reportError) {
  const owned = useRef(null);
  const [view, setView] = useState(null);
  useLayoutEffect(() => {
    if (!occurrence || !target) return;
    let resolution;
    try { resolution = ctx.get?.('contextMenus')?.resolve(target); }
    catch (error) { reportError(error); return; }
    if (!resolution) return;

    const owner = { occurrence, target, resolution, selected: false, ready: false };
    owned.current = owner;
    const publish = () => {
      if (owned.current === owner && !owner.selected) {
        setView({ owner, items: resolution.source.getSnapshot(), ready: owner.ready });
      }
    };
    const detach = resolution.source.subscribe(publish);
    publish();
    resolution.ready.then(() => {
      owner.ready = true;
      publish();
    }, error => {
      if (owned.current === owner && !owner.selected) reportError(error);
    });
    return () => {
      owned.current = null;
      detach();
      resolution.dispose();
    };
  }, [ctx, occurrence, target, reportError]);
  const owner = owned.current;
  const current = owner && owner.occurrence === occurrence && owner.target === target;
  const snapshot = current && view?.owner === owner ? view : null;
  return {
    items: snapshot?.items ?? EMPTY_SIDEBAR_MENU_ITEMS,
    ready: snapshot?.ready ?? false,
    select(id) {
      if (!current || owned.current !== owner || owner.selected || !isCurrent()) return false;
      if (!canSelectNative(owner.resolution.source.getSnapshot().find(item => item.id === id))) return false;
      owner.selected = true;
      try {
        owner.resolution.select(id);
        return true;
      } catch (error) { reportError(error); return false; }
    }
  };
}

function sidebarMenuAccess(ctx, kind, id, endpoint) {
  return id == null ? undefined : ctx.get?.('remoteAccess')?.source(kind, id, endpoint);
}
function useSidebarMenuAccess(ctx, kind, id, endpoint) {
  const source = useMemo(() => sidebarMenuAccess(ctx, kind, id, endpoint), [ctx, kind, id, endpoint]);
  return useSource(source ?? EMPTY_WORKSPACE_VIEW_SOURCE) !== false;
}

function sidebarMenuTriggerValid(trigger) {
  return Boolean(trigger?.isConnected && !trigger.closest('[inert]'));
}
function sidebarCommandEscapeWithin(trigger, target) {
  // 焦点回到侧栏（例如取消通知归档后），菜单仍先于侧栏收起；其他浮层的 DOM 不在此范围。
  return trigger?.closest('.dsc-sidebar-shell')?.contains(target) &&
    !target.closest?.('input, textarea, [contenteditable="true"], [aria-expanded="true"]');
}
function restoreSidebarThreadFocus(trigger) {
  if (!sidebarMenuTriggerValid(trigger)) return;
  trigger.focus({ preventScroll: true });
  if (document.activeElement === trigger) return;
  // 行尾按钮仅在悬停或键盘聚焦时可见；退回同一次触发所在行，而不是找另一份同 ID 行。
  const row = trigger.closest('.dsc-thread')?.querySelector('.dsc-thread-main');
  if (row !== trigger && sidebarMenuTriggerValid(row)) row.focus({ preventScroll: true });
}
function useSidebarMenuTrigger(occurrence, open, close) {
  useLayoutEffect(() => {
    if (occurrence && !open) close();
  }, [occurrence, open, close]);
  useEffect(() => {
    if (!open) return;
    const trigger = occurrence.trigger;
    const container = trigger.closest('.dsc-workspaces');
    if (!container) return;
    const watch = new MutationObserver(() => {
      if (!sidebarMenuTriggerValid(trigger)) close();
    });
    watch.observe(container, { childList: true, subtree: true, attributes: true, attributeFilter: ['inert'] });
    const onBlur = () => close();
    window.addEventListener('blur', onBlur);
    return () => { watch.disconnect(); window.removeEventListener('blur', onBlur); };
  }, [occurrence, open, close]);
}

function lacksWorkspaceMenu(registry) {
  const kinds = registry?.registeredKinds?.getSnapshot();
  return !registry || (Array.isArray(kinds) && !kinds.includes('workspace'));
}

function handleSidebarMenuAccessKey(event) {
  const panel = event.currentTarget;
  if (event.defaultPrevented || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229 || event.repeat ||
      event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      !panel.contains(event.target) || !panel.contains(document.activeElement) ||
      event.target.closest?.('input, textarea, [contenteditable="true"]') || !/^[a-z]$/i.test(event.key)) return;
  const key = event.key.toUpperCase();
  const item = menuFocusItems(panel, []).find(node => node.dataset.dscMenuKey === key);
  if (!item) return;
  event.preventDefault();
  event.stopPropagation();
  item.click();
}

function sidebarMenuGroups(groups) {
  return groups.filter(([, rows]) => rows.some(Boolean)).map(([key, rows], index) =>
    h(React.Fragment, { key }, index > 0 && h('div', { className: 'dsc-menu-separator', role: 'separator' }), rows));
}

function SessionRowStatus({ source, sessionId, active, render }) {
  const select = useCallback(snapshot => snapshot?.get?.(sessionId), [sessionId]);
  const status = useActiveDerivedSource(source, select, active);
  return render(status);
}

function makeWorkspaceTree(ctx, completionStore, archive) {
  // 浮动侧栏隐藏会卸载确认视图，不会撤回宿主请求；两个入口共用尚未完成的请求。
  const pendingRemovals = new Map();
  const workspaceById = id => ctx.workspaces.list.getSnapshot().items.find(item => item.workspaceId === id);
  const workspaceAccess = (id, endpoint) =>
    sidebarMenuAccess(ctx, 'workspace', id, endpoint)?.getSnapshot() !== false;
  const requireWorkspaceAccess = (id, endpoint) => {
    if (!workspaceById(id)) throw new Error('项目已不存在');
    if (!workspaceAccess(id, endpoint)) throw new Error('当前连接没有执行此项目操作的权限');
  };
  const removalActions = workspaceId => ({
    getPendingDelete: () => pendingRemovals.get(workspaceId),
    onDelete: () => {
      const pending = pendingRemovals.get(workspaceId);
      if (pending) return pending;
      const request = Promise.resolve()
        .then(() => {
          requireWorkspaceAccess(workspaceId, 'workspace/delete');
          return ctx.workspaces.delete(workspaceId);
        })
        .catch(error => ({ ok: false, error }))
        .finally(() => pendingRemovals.delete(workspaceId));
      pendingRemovals.set(workspaceId, request);
      return request;
    }
  });
  return function WorkspaceTree({
    query = '', tools = true, active = true, onNavigate, renderFactorySlot, useRemoteAccess, view, archivedFilter = 'default',
    viewAnchor, viewMenuOpen = false, onToggleViewMenu, onSessionOrder, onActiveOrders, onCommandMenuOpenChange
  }) {
    const catalog = useActiveSource(ctx.sessions.list, active);
    const workspaces = useActiveSource(ctx.workspaces.list, active);
    const completions = useActiveSource(completionStore, active);
    const panel = useActiveSource(ctx.layout.panelInfo, active);
    useLayoutEffect(() => {
      sidebarTitleMeasurementBus.setActive(active);
      return () => sidebarTitleMeasurementBus.setActive(false);
    }, [active]);
    const [expanded, setExpanded] = useState({});
    const [projectLimits, setProjectLimits] = useState({});
    // 项目模块默认展开全部项目；"收起"仍可缩回前几个，便于长列表快速浏览。
    const [allProjects, setAllProjects] = useState(true);
    const [recentLimit, setRecentLimit] = useState(SESSION_PAGE_SIZE);
    const [projectsOpen, setProjectsOpen] = useState(true);
    const [recentOpen, setRecentOpen] = useState(true);
    const [sessionDrag, setSessionDrag] = useState(null);
    const [message, setMessage] = useState('');
    const [adding, setAdding] = useState(false);
    const [workspacePickerOpen, setWorkspacePickerOpen] = useState(false);
    const addPending = useRef(false);
    const addAnchor = useRef(null);
    const closeWorkspacePicker = useCallback(() => setWorkspacePickerOpen(false), []);
    const canPickNativeDirectory = useRemoteAccess?.('directoryPicker/pick') ?? true;
    const browseDirectories = ctx.modules?.manifest?.plugins?.some(
      plugin => plugin.id === '@deepseek-ai/dsh-client-ui-directory-picker-browse');
    const [menu, setThreadMenu] = useState(null);
    const menuOwner = useRef(null);
    const menuSequence = useRef(0);
    const setMenu = useCallback(next => {
      menuOwner.current = next;
      setThreadMenu(next);
    }, []);
    const [projectMenu, setProjectOccurrence] = useState(null);
    const projectMenuOwner = useRef(null);
    const setProjectMenu = useCallback(next => {
      projectMenuOwner.current = next;
      setProjectOccurrence(next);
    }, []);
    const projectPanel = useRef(null);
    const projectFocus = useRef(null);
    const [projectDrag, setProjectDrag] = useState(null);
    const [hover, setHover] = useState(null);
    const [editing, setEditing] = useState(null);
    const [removing, setRemoving] = useState(null);
    const [renaming, setRenameOccurrence] = useState(null);
    const renameOwner = useRef(null);
    const setRenaming = useCallback(next => {
      renameOwner.current = next;
      setRenameOccurrence(next);
    }, []);
    const openForm = useRef(null), returnFormFocus = useRef(null);
    useLayoutEffect(() => {
      openForm.current = active ? editing ?? removing ?? renaming : null;
      const ending = returnFormFocus.current;
      returnFormFocus.current = null;
      if (ending && active && !openForm.current) restoreWindowFormFocus(ending.document, ending);
      return () => { openForm.current = null; };
    }, [active, editing, removing, renaming]);
    const closeForm = (target, clear) => {
      if (openForm.current !== target) return;
      returnFormFocus.current = target;
      clear(null);
    };
    const formFocusTarget = (opener, projectRow = opener?.closest('.dsc-project')) => ({
      opener, projectRow, document: opener?.ownerDocument ?? document
    });
    const projectDropCommitted = useRef(false);
    const sessionDropCommitted = useRef(false);
    const hoverAnchor = useRef(null);
    const hoverTimer = useRef(null);
    const alive = useRef(true);
    useEffect(() => { alive.current = true; return () => { alive.current = false; clearTimeout(hoverTimer.current); }; }, []);
    useEffect(() => {
      if (active) return;
      clearTimeout(hoverTimer.current);
      setHover(null); setMenu(null); setProjectMenu(null); setEditing(null); setRemoving(null); setRenaming(null);
    }, [active, setMenu, setProjectMenu, setRenaming]);
    useEffect(() => ctx.on?.('connection/reset', () => {
      setMenu(null);
      setProjectMenu(null);
      setRenaming(null);
    }), [setMenu, setProjectMenu, setRenaming]);
    const reportMenuError = useCallback(error => setMessage(errorText(error)), []);
    const run = async action => { setMessage(''); try { await action(); } catch (e) { if (alive.current) setMessage(errorText(e)); } };
    const archived = useMemo(() => new Set(workspaces.archivedSessionIds), [workspaces.archivedSessionIds]);
    const pinned = useMemo(() => new Set(workspaces.pinnedSessionIds), [workspaces.pinnedSessionIds]);
    const menuId = menu?.sessionId;
    const threadValid = snapshot => active && menu && menuOwner.current === menu &&
      sidebarMenuTriggerValid(menu.trigger) &&
      (snapshot.phase !== 'ready' || Boolean(snapshot.byId[menuId]));
    const threadOpen = Boolean(threadValid(catalog));
    const closeThreadMenu = useCallback((restoreFocus = false) => {
      if (!menu || menuOwner.current !== menu) return;
      const restore = restoreFocus === true && threadValid(ctx.sessions.list.getSnapshot());
      setMenu(null);
      if (restore) restoreSidebarThreadFocus(menu.trigger);
    }, [menu, setMenu, active]);
    useSidebarMenuTrigger(menu, threadOpen, closeThreadMenu);
    const threadIsCurrent = () => threadValid(ctx.sessions.list.getSnapshot());
    const sessionResolution = useSidebarMenuResolution(ctx, threadOpen ? menu : null, menu?.target, threadIsCurrent, reportMenuError);
    const invalidCwdOwner = useRef(null);
    const [invalidCwdMenu, setInvalidCwdMenu] = useState(null);
    const directoryTarget = menu?.directoryTarget;
    const currentCwd = catalog.byId[menuId]?.cwd;
    const directoryValid = threadOpen && directoryTarget && invalidCwdMenu !== menu && currentCwd === directoryTarget.value.path;
    useLayoutEffect(() => {
      if (!threadOpen || !directoryTarget || invalidCwdMenu === menu) return;
      const invalidateChangedPath = () => {
        if (menuOwner.current === menu && ctx.sessions.list.getSnapshot().byId[menuId]?.cwd !== directoryTarget.value.path) {
          // 快照可能在 React 提交前恢复旧路径；先同步拒绝这次菜单的旧回调。
          invalidCwdOwner.current = menu;
          setInvalidCwdMenu(menu);
        }
      };
      const detach = ctx.sessions.list.subscribe(invalidateChangedPath);
      invalidateChangedPath();
      return detach;
    }, [menu, menuId, threadOpen, directoryTarget, invalidCwdMenu]);
    const headerResolution = useSidebarMenuResolution(ctx, threadOpen ? menu : null, menu?.headerTarget, threadIsCurrent, reportMenuError);
    const directoryResolution = useSidebarMenuResolution(ctx, directoryValid ? menu : null, directoryTarget,
      () => threadIsCurrent() && invalidCwdOwner.current !== menu &&
        ctx.sessions.list.getSnapshot().byId[menuId]?.cwd === directoryTarget.value.path, reportMenuError);
    const copyChoices = [
      [sessionResolution, 'session.id/copy', '复制会话 ID', h(Icon, { name: 'copy' })],
      [headerResolution, 'session-log-download.export/copy', '复制为 Markdown', h(Icon, { name: 'file' })],
      [directoryResolution, 'open-in-app.directory/copyPath', '复制工作目录', h(PrototypeIcon, { name: 'siteFolder', className: 'dsc-site-icon' })]
    ].flatMap(([resolution, id, title, leading]) => resolution.items.some(item => item.id === id && canSelectNative(item))
      ? [{ id, title, leading, select: () => resolution.select(id) }] : []);
    const threadPanel = useRef(null);
    const copyPanel = useRef(null);
    const copyAnchor = useRef(null);
    const directCopy = useRef(null);
    const copyTimer = useRef(null);
    const threadFocus = useRef(null);
    const [copyMenu, setCopyMenu] = useState(null);
    const copyOpen = threadOpen && copyMenu?.owner === menu && copyChoices.length > 1;
    const copyPanelId = useId();
    const holdCopy = useCallback(() => clearTimeout(copyTimer.current), []);
    const closeCopy = useCallback((restoreFocus = false) => {
      holdCopy();
      setCopyMenu(current => current?.owner === menu ? null : current);
      if (restoreFocus === true && menuOwner.current === menu && copyAnchor.current?.isConnected) {
        copyAnchor.current.focus({ preventScroll: true });
      }
    }, [menu, holdCopy]);
    const unfitCopy = useCallback(() => closeCopy(copyPanel.current?.contains(document.activeElement)), [closeCopy]);
    useEffect(() => () => { holdCopy(); threadFocus.current = null; }, [menu, holdCopy]);
    useEffect(() => {
      if (!threadOpen) return;
      const focus = event => {
        if (!isInsideMenuTarget(event.target, threadPanel.current, [copyPanel])) threadFocus.current = null;
      };
      document.addEventListener('focusin', focus);
      return () => document.removeEventListener('focusin', focus);
    }, [threadOpen]);
    useLayoutEffect(() => {
      if (copyMenu?.owner === menu && !copyOpen) closeCopy();
      if (!threadOpen) return;
      const last = threadFocus.current;
      if (!last || last.owner !== menu || (last.node.isConnected && last.node.getAttribute('aria-disabled') !== 'true')) return;
      if (document.activeElement !== document.body && document.activeElement !== last.node) return;
      threadFocus.current = null;
      const next = (last.child && copyOpen ? firstSidebarMenuItem(copyPanel.current) : null) ??
        (last.copy ? copyAnchor.current ?? directCopy.current : null) ?? firstSidebarMenuItem(threadPanel.current) ?? threadPanel.current;
      if (next?.isConnected) next.focus({ preventScroll: true });
    });
    const enterCopy = focus => {
      if (menuOwner.current !== menu) return;
      holdCopy();
      if (focus && copyOpen) firstSidebarMenuItem(copyPanel.current)?.focus();
      setCopyMenu(current => current?.owner === menu && (current.focus || !focus) ? current : { owner: menu, focus });
    };
    const leaveCopy = () => {
      holdCopy();
      if (copyMenu?.focus || copyPanel.current?.contains(document.activeElement)) return;
      copyTimer.current = setTimeout(closeCopy, 150);
    };
    const rememberThreadFocus = (event, child = false) => {
      threadFocus.current = { owner: menu, node: event.target, child, copy: child || event.target === copyAnchor.current || event.target === directCopy.current };
    };
    const handleThreadPanelKey = (event, child = false) => {
      if (event.defaultPrevented || !event.currentTarget.contains(event.target)) return;
      if (event.key === 'Tab') closeThreadMenu(true);
      else if (child && event.key === 'ArrowLeft') {
        event.preventDefault(); event.stopPropagation(); closeCopy(true);
      }
    };
    const copyOption = (choice, buttonRef) => h(Option, { key: choice.id, buttonRef, title: choice.title, leading: choice.leading, onClick: () => {
      if (choice.select()) closeThreadMenu(true);
    } });
    const copyRow = copyChoices.length > 1 ? h('button', {
      key: 'copy-trigger', ref: copyAnchor, type: 'button', className: 'dsc-option dsc-sidebar-copy-trigger', role: 'menuitem',
      'aria-haspopup': 'menu', 'aria-expanded': copyOpen, 'aria-controls': copyOpen ? copyPanelId : undefined,
      onPointerEnter: () => enterCopy(false), onPointerLeave: leaveCopy,
      onClick: () => enterCopy(true), onKeyDown: event => {
        if (event.key !== 'ArrowRight') return;
        event.preventDefault(); event.stopPropagation(); enterCopy(true);
      }
    }, h(Icon, { name: 'copy' }), h('span', { className: 'dsc-option-copy' }, h('span', null, '复制')),
    h(PrototypeIcon, { name: 'siteChevronRight', className: 'dsc-site-icon dsc-sidebar-copy-chevron' })) :
      copyChoices.length === 1 ? copyOption(copyChoices[0], directCopy) : null;
    const menuPinned = pinned.has(menuId), menuArchived = archived.has(menuId);
    const pinEndpoint = menuPinned ? 'workspace/unpinSession' : 'workspace/pinSession';
    const archiveEndpoint = menuArchived ? 'workspace/unarchiveSession' : 'workspace/archiveSession';
    const showRename = useSidebarMenuAccess(ctx, 'session', menuId, 'session/rename');
    const showFork = useSidebarMenuAccess(ctx, 'session', menuId, 'session/fork');
    const showPin = useSidebarMenuAccess(ctx, 'session', menuId, pinEndpoint) && !menuArchived;
    const showArchive = useSidebarMenuAccess(ctx, 'session', menuId, archiveEndpoint);
    const onlyArchived = archivedFilter === 'only';
    const showArchivedRows = archivedFilter !== 'default';
    const manual = view?.orderBy === 'manual';
    const flatGrouping = view?.groupBy === 'flat';
    // 一次建立归属索引；保留多项目引用时的旧呈现，以及搜索/详情使用首个项目的语义。
    const memberships = useMemo(() => {
      const index = new Map();
      for (const workspace of workspaces.items) for (const id of new Set(workspace.sessionIds)) {
        if (!index.has(id)) index.set(id, []);
        index.get(id).push(workspace);
      }
      return index;
    }, [workspaces.items]);
    const workspaceOf = id => memberships.get(id)?.[0];
    const ordered = useMemo(() => catalog.ids.map(id => catalog.byId[id])
      .filter(s => s && s.origin !== 'subagent' && !s.blank)
      .map(s => ({ ...s, sessionId: s.id, title: s.title || s.displayTitle, workspaceId: memberships.get(s.id)?.[0]?.workspaceId }))
      .sort((a, b) => sessionUpdatedAt(b) - sessionUpdatedAt(a)), [catalog.ids, catalog.byId, memberships]);
    const currentId = useMemo(() => catalog.ids.find(id => (catalog.byId[id]?.retainedBy?.mainView ?? 0) > 0), [catalog.ids, catalog.byId]);
    const searchText = query.trim().toLowerCase();
    const visible = useMemo(() => ordered.filter(s => {
      if (onlyArchived && !archived.has(s.sessionId)) return false;
      if (!onlyArchived && !showArchivedRows && archived.has(s.sessionId)) return false;
      return !searchText || `${s.title || ''} ${memberships.get(s.sessionId)?.[0]?.title || ''}`.toLowerCase().includes(searchText);
    }), [ordered, archived, onlyArchived, showArchivedRows, searchText, memberships]);
    const visibleIds = useMemo(() => new Set(visible.map(session => session.sessionId)), [visible]);
    const projectMembers = useMemo(() => {
      const index = new Map();
      for (const workspace of workspaces.items) {
        const members = workspace.sessionIds
          .map(id => catalog.byId[id])
          .filter(session => session && session.origin !== 'subagent' && !session.blank)
          .map(session => ({
            ...session,
            sessionId: session.id,
            title: session.title || session.displayTitle,
            workspaceId: workspace.workspaceId
          }));
        index.set(workspace.workspaceId, members);
      }
      return index;
    }, [catalog.byId, workspaces.items]);
    const activeProjectOrders = useMemo(() => {
      const orders = new Map();
      const pinnedOrder = new Map(workspaces.pinnedSessionIds.map((id, index) => [id, index]));
      for (const [workspaceId, members] of projectMembers) {
        const saved = view?.sessionOrderByAccount?.[workspaceId];
        orders.set(workspaceId, sortProjectMembers(
          members, saved, pinnedOrder, archived, sessionUpdatedAt, manual
        ));
      }
      return orders;
    }, [projectMembers, view?.sessionOrderByAccount, workspaces.pinnedSessionIds, archived, manual]);
    const groups = useMemo(() => {
      const projects = new Map(), pins = [];
      for (const session of visible) if (pinned.has(session.sessionId)) pins.push(session);
      for (const workspace of workspaces.items) {
        const ordered = activeProjectOrders.get(workspace.workspaceId) ?? [];
        projects.set(workspace.workspaceId, ordered.filter(session => visibleIds.has(session.sessionId)));
      }
      return { projects, pins };
    }, [visible, visibleIds, pinned, workspaces.items, activeProjectOrders]);
    useEffect(() => {
      if (typeof onActiveOrders !== 'function') return;
      onActiveOrders(Object.fromEntries(
        [...activeProjectOrders].map(([workspaceId, rows]) => [
          workspaceId,
          rows.map(row => row.sessionId)
        ])
      ));
    }, [activeProjectOrders, onActiveOrders]);
    // 归属只读宿主公开目录：首次发现当前会话所属项目时固化为展开，避免切换会话后按 currentId 实时派生把它误折叠。
    // 已有记录（含用户显式收起）一律保留；空白会话或目录异步到达时，等 currentId / memberships 更新再补记。
    useLayoutEffect(() => {
      if (currentId === undefined) return;
      const owners = memberships.get(currentId);
      if (!owners?.length) return;
      setExpanded(previous => {
        if (owners.every(workspace => previous[workspace.workspaceId] !== undefined)) return previous;
        const next = { ...previous };
        for (const workspace of owners) if (next[workspace.workspaceId] === undefined) next[workspace.workspaceId] = true;
        return next;
      });
    }, [currentId, memberships]);
    const cancelHover = () => clearTimeout(hoverTimer.current);
    const hideHover = () => { clearTimeout(hoverTimer.current); setHover(null); };
    const closeHover = () => { cancelHover(); hoverTimer.current = setTimeout(() => setHover(null), 140); };
    const enterHover = (target, data) => {
      cancelHover();
      if (menu || projectMenu || editing || removing || renaming) return;
      hoverAnchor.current = target;
      if (hover) setHover(data);
      else hoverTimer.current = setTimeout(() => setHover(data), 300);
    };
    const revealWorkspace = hoverData => {
      hideHover();
      run(async () => {
        const sessionRemote = ctx.remote?.session;
        if (typeof sessionRemote?.openWorkspacePath !== 'function') throw new Error('当前宿主不支持在文件管理器中显示文件夹');
        const result = await sessionRemote.openWorkspacePath({ path: hoverData.path, action: 'reveal' });
        if (result?.ok === false) throw result.error;
      });
    };
    const editWorkspace = (workspace, opener) => {
      hideHover();
      setEditing({ workspace, ...formFocusTarget(opener) });
    };
    const renameWorkspace = async (workspaceId, title) => {
      requireWorkspaceAccess(workspaceId, 'workspace/rename');
      const result = await ctx.workspaces.rename(workspaceId, title);
      if (result?.ok === false) throw result.error;
    };
    const rename = async (row, title) => {
      const requireCurrentTarget = () => {
        if (!alive.current || !active || renameOwner.current !== row) throw new Error('此重命名操作已失效');
        const snapshot = ctx.sessions.list.getSnapshot();
        if (snapshot.phase === 'ready' && !snapshot.byId[row.sessionId]) throw new Error('对话已不存在');
        if (sidebarMenuAccess(ctx, 'session', row.sessionId, 'session/rename')?.getSnapshot() === false) {
          throw new Error('当前连接没有重命名此对话的权限');
        }
      };
      requireCurrentTarget();
      const result = await ctx.sessions.using(row.sessionId, { source: 'workspaceOperation' }, reference => {
        requireCurrentTarget(); // 获取 binding 期间也可能断线或撤回权限。
        return reference.binding.session.rename(title);
      });
      if (result?.ok === false) throw result.error;
    };
    const togglePin = s => run(() => pinned.has(s.sessionId) ? ctx.uiWorkspace.unpinSession(s.sessionId) : ctx.uiWorkspace.pinSession(s.sessionId));
    const toggleArchive = (s, trigger) => {
      hideHover();
      if (archived.has(s.sessionId)) return run(() => ctx.uiWorkspace.unarchiveSession(s.sessionId));
      const rowButton = trigger?.closest?.('.dsc-thread')?.querySelector('.dsc-thread-main');
      return run(() => archive.request(s.sessionId, [trigger, rowButton]));
    };
    // 同一会话可在多个分组出现；取这次触发的按钮，而非当前会话或另一个同 ID 行。
    const openThreadMenu = (event, s) => {
      event.preventDefault(); event.stopPropagation();
      const button = event.target.closest?.('button');
      const trigger = event.currentTarget.contains(button) ? button : event.currentTarget.querySelector('.dsc-thread-main');
      if (!active || editing || removing || renaming || !sidebarMenuTriggerValid(trigger)) return;
      const box = trigger.getBoundingClientRect();
      const point = event.type === 'contextmenu' && (event.clientX || event.clientY) ? { x: event.clientX, y: event.clientY } : { x: box.left + 16, y: box.bottom };
      const { sessionId, title } = s;
      const cwd = ctx.sessions.list.getSnapshot().byId[sessionId]?.cwd;
      holdCopy(); setCopyMenu(null);
      invalidCwdOwner.current = null; setInvalidCwdMenu(null);
      hideHover(); setProjectMenu(null); setMessage('');
      setMenu({ key: ++menuSequence.current, sessionId, title, point, trigger, anchor: { current: trigger },
        target: { kind: 'session', value: { sessionId, displayTitle: title || '未命名对话' } },
        headerTarget: { kind: 'sessionHeader', value: { sessionId } },
        directoryTarget: isAbsoluteHostPath(cwd) ? { kind: 'directory', value: { sessionId, path: cwd } } : null });
    };
    const withThreadAccess = (endpoint, action) => {
      if (!threadIsCurrent() || sidebarMenuAccess(ctx, 'session', menuId, endpoint)?.getSnapshot() === false) return;
      action();
    };
    const renderRow = (s, state, rowActive = active, reorderWorkspaceId = null) => {
      const actionsActive = rowActive && !menu && !projectMenu && !editing && !removing && !renaming;
      const pending = state?.pendingInteraction;
      const running = state?.running && !pending;
      const completed = completions.has(s.sessionId) && !pending && !state?.running;
      const activity = pending ? '等待处理' : state?.running ? '运行中' : completed ? '已完成' : relativeTime(s.updatedAt);
      const sessionDragProps = reorderWorkspaceId && typeof onSessionOrder === 'function' ? {
        draggable: !archived.has(s.sessionId),
        onDragStart: event => {
          event.stopPropagation();
          sessionDropCommitted.current = false;
          setSessionDrag({
            workspaceId: reorderWorkspaceId,
            sessionId: s.sessionId,
            pinned: pinned.has(s.sessionId),
            over: null
          });
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/plain', s.sessionId);
        },
        onDragOver: event => {
          if (!sessionDrag || sessionDrag.workspaceId !== reorderWorkspaceId) return;
          if (sessionDrag.sessionId === s.sessionId
            || sessionDrag.pinned !== pinned.has(s.sessionId)) {
            setSessionDrag(current => current?.over ? { ...current, over: null } : current);
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          event.dataTransfer.dropEffect = 'move';
          const box = event.currentTarget.getBoundingClientRect();
          const half = event.clientY < box.top + box.height / 2 ? 'before' : 'after';
          setSessionDrag(current => current === null ? current : { ...current, over: { id: s.sessionId, half } });
        },
        onDragLeave: event => {
          if (event.currentTarget.contains(event.relatedTarget)) return;
          setSessionDrag(current => current?.over?.id === s.sessionId ? { ...current, over: null } : current);
        },
        onDrop: event => {
          if (!sessionDrag || sessionDropCommitted.current
            || sessionDrag.workspaceId !== reorderWorkspaceId
            || sessionDrag.pinned !== pinned.has(s.sessionId)) return;
          event.preventDefault();
          event.stopPropagation();
          const half = sessionDrag.over?.id === s.sessionId ? sessionDrag.over.half : 'after';
          const drag = sessionDrag;
          const order = activeProjectOrders.get(reorderWorkspaceId) ?? [];
          const complete = sessionDropOrder(order, drag.sessionId, s.sessionId, half);
          sessionDropCommitted.current = true;
          setSessionDrag(null);
          if (complete === null) return;
          const current = order.map(row => row.sessionId);
          if (complete.length === current.length && complete.every((id, index) => id === current[index])) return;
          const initialOrders = Object.fromEntries(
            [...activeProjectOrders].map(([workspaceId, rows]) => [
              workspaceId,
              rows.map(row => row.sessionId)
            ])
          );
          const anchor = complete[complete.indexOf(drag.sessionId) + 1];
          run(async () => {
            await ctx.workspaces.insertSessionBefore(reorderWorkspaceId, drag.sessionId, anchor);
            onSessionOrder(reorderWorkspaceId, complete, initialOrders);
          });
        },
        onDragEnd: () => {
          setSessionDrag(null);
          sessionDropCommitted.current = false;
        },
      } : {};
      return h('div', { key: s.sessionId, className: 'dsc-thread' + (s.sessionId === currentId && panel.activePanelId === null ? ' is-active' : '') + (archived.has(s.sessionId) ? ' is-archived' : '') + (pinned.has(s.sessionId) ? ' is-pinned' : ''),
        'data-session-drop-before': sessionDrag?.over?.id === s.sessionId && sessionDrag.over.half === 'before' ? '' : undefined,
        'data-session-drop-after': sessionDrag?.over?.id === s.sessionId && sessionDrag.over.half === 'after' ? '' : undefined,
        ...sessionDragProps,
        onContextMenu: e => openThreadMenu(e, s), onKeyDown: e => { if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) openThreadMenu(e, s); },
        onPointerEnter: e => enterHover(e.currentTarget, { kind: 'thread', id: s.sessionId, title: s.title || '未命名对话', status: activity, workspaceTitle: workspaceOf(s.sessionId)?.title, path: workspaceOf(s.sessionId)?.path }), onPointerLeave: closeHover },
        h('button', { type: 'button', className: 'dsc-thread-main', 'aria-haspopup': 'menu', onClick: () => { if (archived.has(s.sessionId)) run(() => ctx.uiWorkspace.unarchiveSession(s.sessionId)); else { ctx.uiWorkspace.openSession(s.sessionId); onNavigate?.(); } } },
          h('span', { className: 'dsc-state', 'data-state': pending ? 'pending' : 'idle' }, pending && h(Icon, { name: 'chat', size: 14 })),
          h(ThreadTitle, { title: s.title || '未命名对话' }),
          running ? h('span', { className: 'dsc-thread-running', role: 'img', 'aria-label': '对话进行中', title: '对话进行中' },
            h('svg', { className: 'dsc-running-spinner', ref: syncSessionSpinner, onAnimationStart: event => syncSessionSpinner(event.currentTarget), viewBox: '0 0 16 16', width: 12, height: 12, fill: 'none', 'aria-hidden': true },
              h('circle', { cx: 8, cy: 8, r: 6.5, stroke: 'currentColor', strokeWidth: 1.6, opacity: .22 }),
              h('circle', { cx: 8, cy: 8, r: 6.5, stroke: 'currentColor', strokeWidth: 1.6, strokeDasharray: '30.6 10.2', strokeLinecap: 'round' })))
            : completed ? h('span', { className: 'dsc-thread-completion', role: 'img', 'aria-label': '对话已完成，未读', title: '对话已完成，未读' }) : h('small', { className: 'dsc-thread-time' }, activity)),
        h('div', { className: 'dsc-thread-actions' },
          h(ThreadAction, { label: pinned.has(s.sessionId) ? '取消置顶聊天' : '置顶聊天', className: 'dsc-pin-action', pressed: pinned.has(s.sessionId), active: actionsActive, onIntent: hideHover, onClick: () => togglePin(s) }, h(PinMark, { filled: pinned.has(s.sessionId) })),
          h(ThreadAction, { label: archived.has(s.sessionId) ? '取消归档聊天' : '归档聊天', active: actionsActive, onIntent: hideHover, onClick: event => toggleArchive(s, event?.currentTarget) }, h(PrototypeIcon, { name: 'siteArchive', className: 'dsc-site-icon' }))));
    };
    const row = (s, rowActive = active, reorderWorkspaceId = null) => h(SessionRowStatus, {
      key: s.sessionId,
      source: ctx.uiSession.sessionStatus,
      sessionId: s.sessionId,
      active,
      render: state => renderRow(s, state, rowActive, reorderWorkspaceId)
    });
    const openWorkspace = async workspaceId => {
      await ctx.uiWorkspace.openWorkspace(workspaceId);
      onNavigate?.();
    };
    const addWorkspace = async () => {
      if (addPending.current) return;
      hideHover();
      setMenu(null);
      setProjectMenu(null);
      setMessage('');
      if (browseDirectories && renderFactorySlot) {
        setWorkspacePickerOpen(true);
        return;
      }
      addPending.current = true;
      setAdding(true);
      await run(async () => {
        // NEXT exposes the same preload contract used by DSH's native directory flow.
        const desktop = globalThis.__DSH_DIRECTORY_PICKER__;
        const picked = canPickNativeDirectory && typeof desktop?.pick === 'function'
          ? await desktop.pick()
          : await ctx.uiWorkspace.pickDirectory();
        if (!picked) return;
        const path = typeof picked === 'string' ? picked : picked.path;
        if (!path) return;
        const created = await ctx.workspaces.create({ path });
        await openWorkspace(created.workspaceId);
      });
      addPending.current = false;
      if (alive.current) setAdding(false);
    };
    const projectHeading = h('div', { className: 'dsc-tree-tools', 'data-compact': !tools },
      flatGrouping
        ? h('span', { className: 'dsc-tree-tools-label' }, '会话')
        : h('button', { type: 'button', className: 'dsc-projects-toggle', 'aria-label': '项目', 'aria-expanded': projectsOpen, onClick: () => { hideHover(); setMenu(null); setProjectMenu(null); setProjectsOpen(!projectsOpen); } }, h('span', { className: 'dsc-tree-tools-label' }, '项目'), h(Icon, { name: 'chevron', size: 12 })),
      h('div', { className: 'dsc-tree-actions' },
        view && typeof onToggleViewMenu === 'function' && h('button', { type: 'button', ref: viewAnchor, className: 'dsc-icon-button', title: '视图选项', 'aria-label': '视图选项', 'aria-haspopup': 'menu', 'aria-expanded': viewMenuOpen, 'data-dsc-sidebar-view-options': '', onClick: onToggleViewMenu }, h(Icon, { name: 'sliders' })),
        h('button', { type: 'button', ref: addAnchor, className: 'dsc-icon-button', title: '添加工作区', onClick: addWorkspace, disabled: adding }, h(Icon, { name: 'plus' }))));
    const moreButton = (scope, collapse, onClick) => h('button', {
      type: 'button', className: 'dsc-project-more', 'data-dsc-sidebar-more': scope,
      'aria-expanded': scope === 'projects' ? collapse : undefined,
      onClick: () => { hideHover(); setMenu(null); setProjectMenu(null); onClick(); }
    }, collapse ? '收起' : '展开显示');
    const projectRow = w => {
      const children = groups.projects.get(w.workspaceId) || [];
      // 首帧沿用当前会话归属，useLayoutEffect 将尚无记录的所属项目固化为展开。
      const open = expanded[w.workspaceId] ?? w.sessionIds.includes(currentId);
      const limit = projectLimits[w.workspaceId] ?? PROJECT_SESSION_LIMIT;
      const allShown = limit >= children.length;
      const containsCurrent = panel.activePanelId === null && w.sessionIds.includes(currentId);
      const dragOver = projectDrag?.over?.id === w.workspaceId ? projectDrag.over.half : null;
      const dragProps = {
        draggable: true,
        onDragStart: event => {
          projectDropCommitted.current = false;
          setProjectDrag({ workspaceId: w.workspaceId, over: null });
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/plain', w.workspaceId);
        },
        onDragOver: event => {
          if (!projectDrag || projectDrag.workspaceId === w.workspaceId) return;
          event.preventDefault();
          event.stopPropagation();
          event.dataTransfer.dropEffect = 'move';
          const box = event.currentTarget.getBoundingClientRect();
          const half = event.clientY < box.top + box.height / 2 ? 'before' : 'after';
          setProjectDrag(current => current === null ? current : { ...current, over: { id: w.workspaceId, half } });
        },
        onDragLeave: event => {
          if (event.currentTarget.contains(event.relatedTarget)) return;
          setProjectDrag(current => current?.over?.id === w.workspaceId ? { ...current, over: null } : current);
        },
        onDrop: event => {
          event.preventDefault();
          event.stopPropagation();
          if (!projectDrag || projectDropCommitted.current) return;
          const half = projectDrag.over?.id === w.workspaceId ? projectDrag.over.half : 'after';
          const target = projectDropTarget(workspaces.items, projectDrag.workspaceId, w.workspaceId, half);
          projectDropCommitted.current = true;
          const sourceId = projectDrag.workspaceId;
          setProjectDrag(null);
          if (!target.move) return;
          run(() => ctx.workspaces.insertBefore(sourceId, target.anchor));
        },
        onDragEnd: () => {
          setProjectDrag(null);
          projectDropCommitted.current = false;
        },
      };
      return h('section', {
        key: w.workspaceId,
        'data-drop-before': dragOver === 'before' ? '' : undefined,
        'data-drop-after': dragOver === 'after' ? '' : undefined,
      }, h('div', { className: 'dsc-project', 'data-contains-current': containsCurrent ? '' : undefined, ...dragProps, onPointerEnter: e => enterHover(e.currentTarget, { kind: 'project', id: w.workspaceId, workspace: w, title: w.title || '未命名项目', count: children.length, path: w.path, pinned: w.pinned === true }), onPointerLeave: closeHover },
        h('button', {
          type: 'button', className: 'dsc-project-main',
          onClick: () => {
            hideHover();
            setMenu(null);
            setProjectMenu(null);
            if (!open) {
              setProjectLimits(previous => {
                if (!Object.hasOwn(previous, w.workspaceId)) return previous;
                const next = { ...previous };
                delete next[w.workspaceId];
                return next;
              });
            }
            setExpanded(previous => ({
              ...previous,
              [w.workspaceId]: !(previous[w.workspaceId] ?? w.sessionIds.includes(currentId))
            }));
          },
          'aria-expanded': open
        }, h(PrototypeIcon, { name: open ? 'projectFolderOpen' : 'projectFolderClosed', className: 'dsc-project-main__icon' }), h('span', { className: 'dsc-project-main__title' }, w.title || '未命名项目')),
        h('button', { type: 'button', className: 'dsc-row-action', title: '项目菜单', 'aria-label': '项目菜单', 'aria-haspopup': 'menu', 'aria-expanded': projectOpen && projectId === w.workspaceId, onClick: e => openProjectMenu(w.workspaceId, e.currentTarget) }, '⋯'),
        h('button', { type: 'button', className: 'dsc-row-action', title: '在此项目新建对话', 'aria-label': '在此项目新建对话', onClick: () => { ctx.uiWorkspace.startSession(w.workspaceId); onNavigate?.(); } }, h(Icon, { name: 'pencil', size: 14 }))),
        h(ProjectFold, { open }, () => h('div', { className: 'dsc-project-children' }, children.length
          ? h(React.Fragment, null, children.slice(0, limit).map(s => row(s, active && projectsOpen && open, w.workspaceId)),
            children.length > PROJECT_SESSION_LIMIT && moreButton('project', allShown, () => setProjectLimits(previous => ({
              ...previous, [w.workspaceId]: allShown ? PROJECT_SESSION_LIMIT : (previous[w.workspaceId] ?? PROJECT_SESSION_LIMIT) + SESSION_PAGE_SIZE
            }))))
          : h('small', { className: 'dsc-empty' }, '暂无对话'))));
    };
    const projectId = projectMenu?.workspaceId;
    const projectMenuIndex = projectId == null ? -1 : workspaces.items.findIndex(item => item.workspaceId === projectId);
    const projectValid = workspace => Boolean(active && projectMenu && projectMenuOwner.current === projectMenu &&
      workspace && workspace.path === projectMenu.path && sidebarMenuTriggerValid(projectMenu.trigger));
    const projectOpen = projectValid(workspaces.items[projectMenuIndex]);
    const projectIsCurrent = () => projectValid(workspaceById(projectId));
    const closeProjectMenu = useCallback((restoreFocus = false) => {
      if (!projectMenu || projectMenuOwner.current !== projectMenu) return;
      const restore = restoreFocus === true && projectIsCurrent();
      setProjectMenu(null);
      if (restore) projectMenu.trigger.focus({ preventScroll: true });
    }, [projectMenu, active, setProjectMenu]);
    useSidebarMenuTrigger(projectMenu, projectOpen, closeProjectMenu);
    useLayoutEffect(() => {
      if (!projectOpen) return;
      // 同一批发布中恢复路径也不能让已失效的菜单继续分派。
      const invalidateProject = () => {
        if (!projectIsCurrent()) closeProjectMenu();
      };
      const detach = ctx.workspaces.list.subscribe(invalidateProject);
      invalidateProject();
      return detach;
    }, [projectOpen, closeProjectMenu]);
    const legacyBlock = useRef(null);
    const [blockedLegacyMenu, setBlockedLegacyMenu] = useState(null);
    const openProjectMenu = (workspaceId, trigger) => {
      if (!active || editing || removing || renaming || !sidebarMenuTriggerValid(trigger)) return;
      const workspace = workspaceById(workspaceId);
      if (!workspace) return;
      hideHover(); setMenu(null); setMessage('');
      if (projectMenuOwner.current?.trigger === trigger) { setProjectMenu(null); return; }
      const { path, title } = workspace;
      // 只按打开时明确缺失的能力降级；空列表、禁用和撤回不等于旧版。
      const legacyReveal = lacksWorkspaceMenu(ctx.get?.('contextMenus'));
      const target = !legacyReveal && typeof path === 'string' && path.trim()
        ? { kind: 'workspace', value: { workspaceId, path, displayTitle: title || '未命名项目' } } : null;
      projectFocus.current = null;
      legacyBlock.current = null; setBlockedLegacyMenu(null);
      setProjectMenu({ key: ++menuSequence.current, workspaceId, path, trigger, anchor: { current: trigger }, legacyReveal, target });
    };
    const projectRegistry = projectOpen ? ctx.get?.('contextMenus') : null;
    const kindsSource = projectRegistry?.registeredKinds;
    useLayoutEffect(() => {
      if (!projectOpen || !projectMenu.legacyReveal || blockedLegacyMenu === projectMenu) return;
      const blockFallback = () => {
        if (projectMenuOwner.current === projectMenu && !lacksWorkspaceMenu(ctx.get?.('contextMenus'))) {
          // 一旦存在原生能力或无法确认缺失，撤回后也不恢复这次菜单的旧版动作。
          legacyBlock.current = projectMenu;
          setBlockedLegacyMenu(projectMenu);
        }
      };
      const detach = kindsSource?.subscribe(blockFallback);
      blockFallback();
      return detach;
    }, [ctx, projectMenu, projectOpen, blockedLegacyMenu, kindsSource]);
    const showLegacyReveal = projectOpen && projectMenu.legacyReveal && projectMenu !== blockedLegacyMenu &&
      projectMenu.path?.trim() && lacksWorkspaceMenu(projectRegistry) &&
      typeof ctx.remote?.session?.openWorkspacePath === 'function';
    const projectResolution = useSidebarMenuResolution(ctx, projectOpen ? projectMenu : null, projectMenu?.target,
      projectIsCurrent, reportMenuError);
    const nativeFolder = projectResolution.items.find(item => item.id === 'open-in-app.workspace/reveal' && item.children === undefined);
    const showProjectEdit = useSidebarMenuAccess(ctx, 'workspace', projectId, 'workspace/rename');
    const showProjectRemove = useSidebarMenuAccess(ctx, 'workspace', projectId, 'workspace/delete');
    const canMoveUp = projectMenuIndex > 0;
    const canMoveDown = projectMenuIndex >= 0 && projectMenuIndex < workspaces.items.length - 1;
    const moveMenuProject = direction => {
      const items = ctx.workspaces.list.getSnapshot().items;
      const index = items.findIndex(item => item.workspaceId === projectId);
      if (!projectValid(items[index]) || (direction === 'up' ? index === 0 : index === items.length - 1)) return;
      const before = items[index + (direction === 'up' ? -1 : 2)];
      closeProjectMenu(true);
      run(() => ctx.workspaces.insertBefore(projectId, before?.workspaceId));
    };
    useEffect(() => {
      if (!projectOpen) return;
      const focus = event => {
        if (!projectPanel.current?.contains(event.target)) projectFocus.current = null;
      };
      document.addEventListener('focusin', focus);
      return () => document.removeEventListener('focusin', focus);
    }, [projectOpen]);
    useLayoutEffect(() => {
      const last = projectFocus.current;
      if (!projectOpen || !last || (last.isConnected && last.getAttribute('aria-disabled') !== 'true') ||
          (document.activeElement !== last && document.activeElement !== document.body)) return;
      projectFocus.current = null;
      (firstSidebarMenuItem(projectPanel.current) ?? projectPanel.current)?.focus({ preventScroll: true });
    });
    const commandMenuOpen = threadOpen || projectOpen;
    useLayoutEffect(() => {
      onCommandMenuOpenChange?.(commandMenuOpen);
    }, [commandMenuOpen, onCommandMenuOpenChange]);
    useLayoutEffect(() => () => onCommandMenuOpenChange?.(false), [onCommandMenuOpenChange]);
    const content = h('div', {
      className: 'dsc-ui dsc-workspaces',
      'data-group-by': view?.groupBy ?? 'workspace'
    },
      browseDirectories && renderFactorySlot?.('workspace.picker', {
        open: workspacePickerOpen,
        anchorRef: addAnchor,
        onPick: workspaceId => { closeWorkspacePicker(); run(() => openWorkspace(workspaceId)); },
        onClose: closeWorkspacePicker
      }, { fallback: workspacePickerOpen && h(ErrorLine, { text: '当前宿主未提供目录选择器' }) }),
      h(ErrorLine, { text: message || (catalog.error && errorText(catalog.error)) || (workspaces.error && errorText(workspaces.error)) }),
      (query || flatGrouping) ? projectHeading : null,
      h('div', { className: 'dsc-tree-scroll' },
        query ? h(React.Fragment, null, h('div', { className: 'dsc-section-title' }, '搜索结果'), visible.map(s => row(s))) : flatGrouping
          ? h(React.Fragment, null,
            h('div', { className: 'dsc-section-title' }, '全部对话'),
            visible.map(s => row(s, active)))
          : h(React.Fragment, null,
            pinned.size > 0 && h('section', { 'data-dsc-sidebar-section': 'pinned' },
              h('div', { className: 'dsc-section-title' }, '置顶'),
              groups.pins.map(s => row(s))),
            h('section', { 'data-dsc-sidebar-section': 'projects' },
              h('div', { id: 'dsc-sidebar-projects-title' }, projectHeading),
              h(ProjectFold, { open: projectsOpen, className: 'dsc-project-list-fold' }, () => h('div', { className: 'dsc-project-list' },
                (allProjects ? workspaces.items : workspaces.items.slice(0, PROJECT_LIMIT)).map(projectRow),
                workspaces.items.length > PROJECT_LIMIT && moreButton('projects', allProjects, () => setAllProjects(value => !value))))),
            h('section', { 'data-dsc-sidebar-section': 'recent' },
              h('div', { className: 'dsc-section-title' },
                h('button', { type: 'button', className: 'dsc-recent-toggle', 'aria-expanded': recentOpen, onClick: () => {
                  hideHover();
                  setMenu(null);
                  setProjectMenu(null);
                  setRecentOpen(value => !value);
                } }, '最近', h(Icon, { name: 'chevron', size: 12 }))),
              h(ProjectFold, { open: recentOpen }, () => h('div', { className: 'dsc-recent-list' },
                visible.slice(0, recentLimit).map(s => row(s, active && recentOpen)),
                visible.length > SESSION_PAGE_SIZE && moreButton('recent', recentLimit >= visible.length,
                  () => setRecentLimit(limit => limit >= visible.length ? SESSION_PAGE_SIZE : limit + SESSION_PAGE_SIZE)))))),
        !visible.length && catalog.phase === 'ready' && h('div', { className: 'dsc-empty' }, query ? '没有匹配的对话' : '选择项目，开始新对话'),
        catalog.phase !== 'ready' && h('div', { className: 'dsc-empty', role: 'status' }, '正在加载会话…')),
      threadOpen && h(Popover, { key: menu.key, anchor: menu.anchor, point: menu.point, onClose: closeThreadMenu,
        onEscape: () => copyOpen ? closeCopy(true) : closeThreadMenu(true), restoreAnchorOnEscape: false,
        localKeys: true, anchorEscapeWithin: sidebarCommandEscapeWithin, initialFocus: firstSidebarMenuItem,
        focusMenuWhenEmpty: true, panelRef: threadPanel, extraRoots: [copyPanel],
        onPanelKeyDown: event => { handleThreadPanelKey(event); handleSidebarMenuAccessKey(event); },
        onFocus: rememberThreadFocus,
        label: '对话菜单', width: 228, fitAnchorViewport: true, className: 'dsc-sidebar-command-menu dsc-thread-context-menu' },
        sidebarMenuGroups([
          ['organize', [
            showRename && h(Option, { key: 'rename', title: '重命名', accessKeyHint: 'R', icon: 'pencil', onClick: () => withThreadAccess('session/rename', () => {
              closeThreadMenu(); hideHover();
              setRenaming({ ...menu, ...formFocusTarget(menu.trigger, null),
                threadRow: menu.trigger.closest('.dsc-thread') });
            }) }),
            showPin && h(Option, { key: 'pin', title: menuPinned ? '取消置顶' : '置顶', accessKeyHint: 'P',
              leading: h(PrototypeIcon, { name: menuPinned ? 'sitePinFill' : 'sitePin', className: 'dsc-site-icon' }), onClick: () => withThreadAccess(pinEndpoint, () => {
              const latest = ctx.workspaces.list.getSnapshot();
              if (latest.archivedSessionIds.includes(menuId) || latest.pinnedSessionIds.includes(menuId) !== menuPinned) return;
              closeThreadMenu(true); togglePin(menu);
            }) })
          ]],
          ['fork', [showFork && h(Option, { key: 'fork', title: '分叉对话', icon: 'fork', onClick: () => withThreadAccess('session/fork', () => {
            closeThreadMenu(true); run(() => ctx.uiWorkspace.forkSession(menuId));
          }) })]],
          ['copy', [copyRow]],
          ['archive', [showArchive && h(Option, { key: 'archive', title: menuArchived ? '取消归档' : '归档', accessKeyHint: menuArchived ? undefined : 'A',
            leading: h(PrototypeIcon, { name: 'siteArchive', className: 'dsc-site-icon' }), onClick: () => withThreadAccess(archiveEndpoint, () => {
            if (ctx.workspaces.list.getSnapshot().archivedSessionIds.includes(menuId) !== menuArchived) return;
            closeThreadMenu(true); toggleArchive(menu, menu.trigger);
          }) })]]
        ])),
      copyOpen && h(Popover, { key: 'copy-' + menu.key, id: copyPanelId, label: '复制', width: 188,
        anchor: copyAnchor, panelRef: copyPanel, sideAlignRef: threadPanel, placement: 'right-start', fitAnchorViewport: true, gap: 4,
        autoFocus: copyMenu.focus, initialFocus: firstSidebarMenuItem, localKeys: true, extraRoots: [threadPanel, menu.anchor],
        onClose: closeThreadMenu, onUnfit: unfitCopy, onEscape: () => closeCopy(true), restoreAnchorOnEscape: false,
        onPanelKeyDown: event => handleThreadPanelKey(event, true), onFocus: event => rememberThreadFocus(event, true),
        onPointerEnter: holdCopy, onPointerLeave: leaveCopy, className: 'dsc-sidebar-command-menu dsc-thread-context-menu dsc-sidebar-copy-menu'
      }, copyChoices.map(choice => copyOption(choice))),
      projectOpen && h(Popover, {
        key: 'project-' + projectMenu.key, anchor: projectMenu.anchor, panelRef: projectPanel, onClose: closeProjectMenu,
        onEscape: () => closeProjectMenu(true), restoreAnchorOnEscape: false, localKeys: true,
        anchorEscapeWithin: sidebarCommandEscapeWithin, initialFocus: firstSidebarMenuItem, focusMenuWhenEmpty: true,
        onPanelKeyDown: event => {
          if (event.key === 'Tab' && !event.defaultPrevented) closeProjectMenu(true);
          else handleSidebarMenuAccessKey(event);
        },
        onFocus: event => { projectFocus.current = event.target; },
        label: '项目菜单', width: 'max-content', placement: 'bottom-start', className: 'dsc-sidebar-command-menu dsc-sidebar-project-menu'
      }, sidebarMenuGroups([
        ['edit', [showProjectEdit && h(Option, { key: 'edit', title: '编辑', accessKeyHint: 'E', icon: 'pencil', onClick: () => {
          const workspace = workspaceById(projectId);
          if (!projectValid(workspace) || !workspaceAccess(projectId, 'workspace/rename')) return;
          closeProjectMenu();
          editWorkspace(workspace, projectMenu.trigger);
        } })]],
        ['open', [nativeFolder ? h(Option, {
          key: 'native-folder',
          title: /^win/i.test(navigator.userAgentData?.platform || navigator.platform) ? '在资源管理器中打开' : nativeFolder.label,
          leading: h(PrototypeIcon, { name: 'siteFolder', className: 'dsc-site-icon' }),
          accessKeyHint: 'O', disabled: !canSelectNative(nativeFolder),
          onClick: () => { if (projectResolution.select(nativeFolder.id)) closeProjectMenu(true); }
        }) : showLegacyReveal && h(Option, { key: 'legacy-folder', title: '在文件资源管理器中显示',
          leading: h(PrototypeIcon, { name: 'siteFolder', className: 'dsc-site-icon' }), onClick: () => {
          if (!projectIsCurrent() || legacyBlock.current === projectMenu ||
              !lacksWorkspaceMenu(ctx.get?.('contextMenus')) ||
              typeof ctx.remote?.session?.openWorkspacePath !== 'function') return;
          closeProjectMenu(true);
          revealWorkspace(projectMenu);
        } })]],
        ['order', [
          h(Option, { key: 'up', title: '上移', icon: 'arrowUp', disabled: !canMoveUp, onClick: () => moveMenuProject('up') }),
          h(Option, { key: 'down', title: '下移', icon: 'arrowDown', disabled: !canMoveDown, onClick: () => moveMenuProject('down') })
        ]],
        ['remove', [showProjectRemove && h(Option, { key: 'remove', title: '移除项目', icon: 'close', onClick: () => {
          const workspace = workspaceById(projectId);
          if (!projectValid(workspace) || !workspaceAccess(projectId, 'workspace/delete')) return;
          closeProjectMenu();
          hideHover();
          setRemoving({ workspaceId: projectId, title: workspace.title, ...formFocusTarget(projectMenu.trigger) });
        } })]]
      ])),
      hover && !menu && !projectMenu && (hover.kind === 'project'
        ? h(ProjectHoverCard, { key: hover.id, data: hover, anchor: hoverAnchor, onClose: hideHover, onEnter: cancelHover, onLeave: closeHover, onReveal: () => revealWorkspace(hover), onEdit: () => editWorkspace(hover.workspace, hoverAnchor.current?.querySelector('.dsc-project-main')) })
        : h(ThreadHoverCard, { key: hover.id, data: hover, anchor: hoverAnchor, onClose: hideHover, onEnter: cancelHover, onLeave: closeHover })),
      editing && h(EditWorkspaceDialog, { key: editing.workspace.workspaceId, workspace: editing.workspace,
        onClose: () => closeForm(editing, setEditing), onRename: title => renameWorkspace(editing.workspace.workspaceId, title),
        ...removalActions(editing.workspace.workspaceId) }),
      removing && h(RemoveWorkspaceDialog, { workspace: removing, ...removalActions(removing.workspaceId),
        onCancel: () => closeForm(removing, setRemoving), onSuccess: () => closeForm(removing, setRemoving) }),
      renaming && h(RenameThreadDialog, { key: renaming.key, thread: renaming,
        onClose: () => { if (renameOwner.current === renaming) closeForm(renaming, setRenaming); },
        onRename: title => rename(renaming, title) }));
    return content;
  };
}

// 权限目录只读 RPC + 事件通知；世代改变时清空旧 Host 的目录。
function permissionDirectory(ctx) {
  const store = createSnapshotStore({ value: null, error: null, revision: 0 });
  let epoch = 0;
  let disposed = false;
  let generation;
  const refresh = () => {
    const id = ctx.connection.generation.getSnapshot()?.id;
    const currentEpoch = ++epoch;
    store.set({ value: null, error: null, revision: currentEpoch });
    generation = id;
    if (id === undefined) return;
    ctx.remote.permissionPresets.catalog().then(result => {
      if (!result.ok) throw result.error;
      if (!disposed && epoch === currentEpoch && ctx.connection.generation.getSnapshot()?.id === id) store.set({ value: result.value, error: null, revision: currentEpoch });
    }).catch(error => {
      if (!disposed && epoch === currentEpoch) store.set({ value: null, error: errorText(error), revision: currentEpoch });
    });
  };
  const offCatalog = ctx.remote.$on('permission-presets/catalog-changed', refresh);
  const offGeneration = ctx.connection.generation.subscribe(() => {
    if (ctx.connection.generation.getSnapshot()?.id !== generation) refresh();
  });
  refresh();
  return { store, refresh, dispose() { disposed = true; ++epoch; offCatalog(); offGeneration(); } };
}

// 基础 bundle 只配置 sandbox/approval，不提供 description；内置项在宿主缺省时补回可核实的范围说明。
const PERMISSION_COPY = {
  'read-only': {
    title: '仅可查看',
    hostNames: ['Read Only'],
    description: '只读沙箱会阻止文件修改；需要扩大访问范围时会请求批准。'
  },
  'workspace-write': {
    title: '工作区内修改',
    hostNames: ['Workspace Write'],
    description: '可在工作区及允许的临时目录内修改文件；扩大访问范围前会请求批准。'
  },
  'danger-full-access': {
    title: '完全访问',
    hostNames: ['Full Access', 'Full access'],
    description: '可访问完整文件系统，且不再逐项请求批准。'
  },
  auto: {
    title: '自动审查 · EXP',
    hostNames: [],
    description: '无沙箱运行；每次原生工具调用和 PTC 内层调用前，由同一模型进行实验性审查。'
  },
  custom: {
    title: '自定义',
    hostNames: ['Custom'],
    description: '当前沙箱与审批设置不匹配任何已配置的权限预设。'
  }
};
function permissionCopy(option) {
  const fallback = PERMISSION_COPY[option.value];
  const hostName = typeof option.name === 'string' && option.name.trim() ? option.name : option.value;
  const useLocalizedTitle = fallback && (option.value === 'auto' || hostName === option.value || fallback.hostNames.includes(hostName));
  return {
    title: useLocalizedTitle ? fallback.title : hostName,
    description: option.description || fallback?.description || '具体范围由当前 DSH 配置提供。'
  };
}

// 只重绘提权确认；实际权限仍由当前会话的 /permission 命令保存。
const PERMISSION_RISK_COPY = {
  'danger-full-access': {
    title: '要开启完全访问权限吗？',
    description: 'DSH 将能够在未经你许可的情况下，在这台计算机上的任何位置运行命令、使用互联网，以及创建和编辑文件。这包括但不限于：',
    rows: [
      ['folder', '文件和文件夹', '读取、创建、修改、上传或删除此计算机上任意位置的文件'],
      ['terminal', '终端命令', '运行命令、安装软件和更改系统设置'],
      ['globe', '互联网和已启用的工具', '访问网站、发送数据并使用已启用的工具']
    ],
    warning: '这会带来敏感数据丢失或泄露、提示注入等风险。你可以将其关闭。',
    help: '完全访问不会逐项请求批准。请只在信任当前任务及所用工具时启用；完成后可在权限菜单中切回「工作区内修改」或「仅可查看」。'
  },
  auto: {
    title: '要启用自动审查吗？',
    description: 'DSH 将在无沙箱限制的环境中运行，由当前模型在工具执行前自动审查。启用后：',
    rows: [
      ['review', '模型自动审查', '每次工具调用前，由同一模型自动审查操作'],
      ['folder', '完整文件系统访问', '通过审查的操作可读取、修改或删除工作区以外的文件'],
      ['terminal', '命令与网络操作', '通过审查的操作可运行终端命令、访问网络和发送数据']
    ],
    warning: '自动审查是实验性能力，模型可能误判。它不提供沙箱隔离，仍有数据丢失或泄露的风险。',
    help: '自动审查由模型判断工具操作，不能保证识别所有风险，也不等同于你的逐项批准。需要限制文件访问时，请在权限菜单中选择「工作区内修改」或「仅可查看」。'
  }
};

function PermissionRiskIcon({ name, ...props }) {
  const common = { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'none', 'aria-hidden': true, ...props };
  if (name === 'folder') return h('svg', common,
    h('path', { d: 'M2 7a3 3 0 0 1 3-3h4l2 2h8a3 3 0 0 1 3 3v2H2Z', fill: '#4c9eff' }),
    h('path', { d: 'M2 10h20v9a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3Z', fill: '#74c6ff' }));
  if (name === 'terminal') return h('svg', common,
    h('rect', { x: 3, y: 3, width: 18, height: 18, rx: 4, fill: '#bdbdbd' }),
    h('path', { d: 'm7.5 9 3 3-3 3m6-1h3', stroke: '#fff', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }));
  if (name === 'globe') return h('svg', { ...common, stroke: '#4ed0f1', strokeWidth: 1.8 },
    h('circle', { cx: 12, cy: 12, r: 9 }), h('ellipse', { cx: 12, cy: 12, rx: 3.6, ry: 9 }), h('path', { d: 'M3 12h18' }));
  if (name === 'review') return h('svg', { ...common, stroke: '#aabaff', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' },
    h('path', { d: 'm12 2 8 3.5v6c0 4.5-3.7 7.8-8 10.5-4.3-2.7-8-6-8-10.5v-6Z' }), h('path', { d: 'm8.5 11.5 2.5 2.5 4.5-5' }));
  return h('svg', { ...common, stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' },
    h('path', { d: 'm10.4 3.7-8 14A1.8 1.8 0 0 0 4 20.4h16a1.8 1.8 0 0 0 1.6-2.7l-8-14a1.8 1.8 0 0 0-3.2 0Z' }),
    h('path', { d: 'M12 8v5m0 3v.2' }));
}

function PermissionRiskDialog({ value, disabled, returnFocus, onCancel, onConfirm }) {
  const copy = PERMISSION_RISK_COPY[value];
  const id = useId();
  const dialog = useRef(null);
  const cancel = useRef(null);
  const [help, setHelp] = useState(false);
  useLayoutEffect(() => {
    const element = dialog.current;
    const activeBefore = element.ownerDocument.activeElement;
    element.showModal();
    cancel.current.focus({ preventScroll: true });
    return () => {
      element.close();
      returnFocus.current = { activeBefore };
    };
  }, []);
  const close = () => { if (!disabled) onCancel(); };
  return createPortal(h('dialog', {
    ref: dialog, className: 'dsc-ui dsc-permission-dialog', 'data-mode': value,
    'aria-labelledby': id + '-title', 'aria-describedby': id + '-description ' + id + '-warning',
    onCancel: event => { event.preventDefault(); close(); },
    onClick: event => {
      if (event.target !== event.currentTarget) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
    }
  },
    h('div', { className: 'dsc-permission-dialog__heading' },
      h(PermissionRiskIcon, { name: value === 'auto' ? 'review' : 'warning', width: 18, height: 18 }),
      h('h2', { id: id + '-title' }, copy.title),
      value === 'auto' && h('span', { className: 'dsc-permission-dialog__badge' }, '实验性')),
    h('p', { id: id + '-description', className: 'dsc-permission-dialog__description' }, copy.description),
    h('ul', { className: 'dsc-permission-dialog__capabilities' }, copy.rows.map(([icon, title, detail]) =>
      h('li', { key: icon }, h(PermissionRiskIcon, { name: icon }),
        h('div', null, h('strong', null, title), h('span', null, detail))))),
    h('p', { id: id + '-warning', className: 'dsc-permission-dialog__warning' }, copy.warning,
      h('button', { type: 'button', className: 'dsc-permission-dialog__more', 'aria-expanded': help, 'aria-controls': id + '-help', onClick: () => setHelp(!help) }, '了解更多')),
    help && h('p', { id: id + '-help', className: 'dsc-permission-dialog__help' }, copy.help),
    h('div', { className: 'dsc-permission-dialog__actions' },
      h('button', { ref: cancel, type: 'button', className: 'dsc-permission-dialog__cancel', disabled, onClick: close }, '取消'),
      h('button', { type: 'button', className: 'dsc-permission-dialog__confirm', disabled, onClick: () => { if (!disabled) onConfirm(); } },
        h(PermissionRiskIcon, { name: 'warning', width: 16, height: 16 }), '确认'))), document.body);
}

function makePermissionPicker(ctx, directory, hasPendingArchive) {
  return function PermissionPicker({ sessionId, useProjection, locked }) {
    const selection = useProjection('permissions');
    const catalog = useSource(directory.store);
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [confirmation, setConfirmation] = useState(null);
    const [help, setHelp] = useState(false);
    const [error, setError] = useState('');
    const anchor = useRef(null), returnFocus = useRef(null);
    const alive = useRef(true);
    useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
    useEffect(() => { setOpen(false); setConfirmation(null); }, [catalog.revision, locked, sessionId]);
    useLayoutEffect(() => {
      if (confirmation || busy || !returnFocus.current) return;
      const { activeBefore } = returnFocus.current;
      returnFocus.current = null;
      const opener = anchor.current, doc = opener?.ownerDocument;
      // Do not divert focus from a waiting archive or another visible modal.
      if (!doc || hasPendingArchive?.() || hasBlockingWindow(doc) || !archiveFocusAvailable(opener)) return;
      const active = doc.activeElement;
      if (active === activeBefore || active === doc.body || !archiveFocusAvailable(active)) {
        opener.focus({ preventScroll: true });
      }
    }, [confirmation, busy, hasPendingArchive]);
    // 不用消失的控件掩盖目录失败；没有真实会话投影时只显示状态，不伪造可选权限。
    if (!selection) return h('span', { className: 'dsc-ui dsc-control-status', role: 'status', title: '宿主尚未提供此会话的权限状态' }, h(Icon, { name: 'shield' }), '权限未就绪');
    if (!catalog.value) return h('span', { className: 'dsc-ui dsc-control-status', role: 'status' }, h(Icon, { name: 'shield' }), catalog.error ? '权限加载失败' : '权限加载中…', catalog.error && h('button', { type: 'button', onClick: directory.refresh, title: catalog.error }, '重试'));
    const options = catalog.value.options;
    const current = options.find(x => x.value === selection.currentValue);
    const currentCopy = current ? permissionCopy(current) : permissionCopy({ value: selection.currentValue });
    const submit = async value => {
      const binding = ctx.sessions.binding(sessionId);
      if (!binding || locked || busy || !options.some(x => x.value === value)) return;
      setBusy(true); setError('');
      try {
        const result = await binding.session.command('/permission ' + value);
        if (!result.ok) throw result.error;
        if (!result.value.matched) throw new Error('宿主没有接受权限命令');
      } catch (e) { if (alive.current) setError(errorText(e)); }
      finally { if (alive.current) setBusy(false); }
    };
    const choose = value => {
      if (value === selection.currentValue) { setOpen(false); return; }
      if (value === 'danger-full-access' || value === 'auto') { setOpen(false); setConfirmation(value); return; }
      setOpen(false); submit(value);
    };
    return h('div', { className: 'dsc-ui dsc-permission' },
      h('button', { type: 'button', ref: anchor, className: 'dsc-pill', 'data-warning': selection.currentValue === 'danger-full-access', title: '更改权限', disabled: locked || busy, 'aria-haspopup': 'menu', 'aria-expanded': open, onClick: () => setOpen(!open) }, h(Icon, { name: 'shield' }), busy ? '保存中…' : currentCopy.title),
      open && h(Popover, { anchor, onClose: () => setOpen(false), label: '更改权限', width: 322, className: 'dsc-permission-menu' },
        h('div', { className: 'dsc-permission-heading' }, h('span', null, '应如何批准 DSH 操作？'), h('button', { type: 'button', 'aria-expanded': help, onClick: () => setHelp(!help) }, '了解更多')),
        help && h('p', { className: 'dsc-permission-help' }, '权限决定 DSH 可执行的操作范围。选择完全访问或自动审查时，请阅读确认说明；每个选项的具体范围见下方描述。'),
        options.map(option => {
          const copy = permissionCopy(option);
          return h(Option, { key: option.value, title: copy.title, detail: copy.description, icon: 'shield', warning: option.value === 'danger-full-access', selected: option.value === selection.currentValue, onClick: () => choose(option.value) });
        })),
      h(ErrorLine, { text: error }),
      confirmation && h(PermissionRiskDialog, { value: confirmation, disabled: locked || busy, returnFocus,
        onCancel: () => setConfirmation(null), onConfirm: () => { const value = confirmation; setConfirmation(null); submit(value); } }));
  };
}

function ReasoningSlider({ levels, index, modelName, pending, onCommit, onSelectModel, onReset }) {
  const [preview, setPreview] = useState(index);
  const [dragging, setDragging] = useState(false);
  const [burst, setBurst] = useState(0);
  const track = useRef(null);
  const current = useRef(index);
  const target = useRef(null);
  const count = levels.length;
  // 提交期间宿主状态可能先回旧档再落到新档；锁定目标档位，避免预览被中途值拉回造成闪烁。
  useEffect(() => {
    if (dragging) return;
    const wanted = target.current;
    if (wanted === null) { current.current = index; setPreview(index); return; }
    if (index === wanted) { target.current = null; current.current = index; setPreview(index); return; }
    if (pending) return;
    const timer = setTimeout(() => {
      if (target.current !== null && !pending) {
        target.current = null;
        current.current = index;
        setPreview(index);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [index, dragging, pending]);
  const stars = useMemo(() => Array.from({ length: 18 }, (_, i) => ({ left: `${8 + (i * 37) % 85}%`, top: `${22 + (i * 29) % 57}%`, width: `${1.2 + (i % 5) * .24}px`, height: `${1.2 + (i % 5) * .24}px`, '--dx': `${12 + i % 13}px`, '--dy': `${2 + i % 5}px`, '--pdur': `${2.6 + (i % 9) * .2}s`, '--pdelay': `${-(i % 6) * .7}s` })), []);
  const ratio = count > 1 ? preview / (count - 1) : 0;
  const thumbSize = 24;
  const inset = thumbSize / 2;
  const stopAt = fraction => 'calc(var(--dsc-effort-inset) + (100% - 2 * var(--dsc-effort-inset)) * ' + fraction + ')';
  const sliderStyle = {
    '--dsc-effort-thumb-size': thumbSize + 'px',
    '--dsc-effort-inset': inset + 'px',
    '--dsc-effort-progress': stopAt(ratio)
  };
  const level = levels[preview];
  const update = next => {
    const n = Math.max(0, Math.min(count - 1, next));
    if (levels[n].id === 'max' && levels[current.current]?.id !== 'max') setBurst(x => x + 1);
    current.current = n; setPreview(n);
  };
  const fromPointer = e => {
    const box = track.current.getBoundingClientRect();
    const fraction = (e.clientX - box.left - inset) / Math.max(1, box.width - 2 * inset);
    return Math.round(Math.max(0, Math.min(1, fraction)) * (count - 1));
  };
  const commit = () => {
    if (pending || levels[current.current].id === levels[index]?.id) return;
    target.current = current.current;
    onCommit(levels[current.current]);
  };
  return h('div', { className: 'dsc-reasoning', 'data-level': level.id },
    h('button', { type: 'button', className: 'dsc-reasoning-reset', 'aria-disabled': pending ? 'true' : undefined, onClick: () => { if (!pending) onReset(); }, title: '重置为默认推理强度', 'aria-label': '重置为默认推理强度' },
      h('span', { className: 'dsc-reasoning-reset-face' }, h('svg', { viewBox: '0 0 16 16', width: 15, height: 15, fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }, h('path', { d: 'M13.2 8a5.2 5.2 0 1 1-1.6-3.7M13.4 2.7v2.9h-2.9' })))),
    h('button', {
      type: 'button', className: 'dsc-reasoning-heading', 'aria-disabled': pending ? 'true' : undefined,
      title: '选择模型', onClick: () => { if (!pending) onSelectModel(); }
    }, h('span', { className: 'dsc-reasoning-heading-content' },
      h('strong', null, level.name),
      h(Icon, { name: 'chevron', size: 12, style: { transform: 'rotate(-90deg)' } }),
      h('span', { className: 'dsc-reasoning-model' }, modelName))),
    h('div', { ref: track, role: 'slider', tabIndex: pending ? -1 : 0, className: 'dsc-slider', 'data-level': level.id, 'aria-label': '思考强度', 'aria-valuemin': 0, 'aria-valuemax': count - 1, 'aria-valuenow': preview, 'aria-valuetext': level.name, 'aria-disabled': !!pending,
      style: sliderStyle,
      onPointerDown: e => { if (pending) return; e.preventDefault(); e.currentTarget.focus(); e.currentTarget.setPointerCapture(e.pointerId); setDragging(true); update(fromPointer(e)); },
      onPointerMove: e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) update(fromPointer(e)); },
      onPointerUp: e => { if (!e.currentTarget.hasPointerCapture(e.pointerId)) return; update(fromPointer(e)); e.currentTarget.releasePointerCapture(e.pointerId); setDragging(false); commit(); },
      onPointerCancel: e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId); setDragging(false); current.current = index; setPreview(index); },
      onKeyDown: e => { if (pending) return; const n = e.key === 'Home' ? 0 : e.key === 'End' ? count - 1 : ['ArrowLeft', 'ArrowDown'].includes(e.key) ? current.current - 1 : ['ArrowRight', 'ArrowUp'].includes(e.key) ? current.current + 1 : null; if (n === null) return; e.preventDefault(); e.stopPropagation(); update(n); commit(); } },
      h('div', { className: 'dsc-slider-track' }, h('div', { className: 'dsc-slider-fill' }), h('div', { className: 'dsc-slider-max' }), h('div', { className: 'dsc-stars' }, stars.map((style, i) => h('i', { key: i, style })))),
      levels.map((x, i) => h('span', { key: x.id ?? 'default', className: 'dsc-tick' + (i <= preview ? ' is-on' : ''), 'aria-hidden': true, style: { left: stopAt(count > 1 ? i / (count - 1) : 0) } })),
      h('div', { className: 'dsc-thumb-position' }, h('span', { className: 'dsc-thumb' }), burst > 0 && level.id === 'max' && h('span', { key: burst, className: 'dsc-burst' }, Array.from({ length: 12 }, (_, i) => h('i', { key: i, style: { '--bx': `${Math.cos(i * Math.PI / 6) * 27}px`, '--by': `${Math.sin(i * Math.PI / 6) * 27}px` } }))))),
    h('span', { className: 'dsc-sr-only', role: 'status' }, pending ? '正在保存…' : level.description || level.name));
}

// 模型控件渲染异常时在页面内显示原因，避免静默让位给宿主原生控件。
class ModelPickerBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error('codex-style: 模型控件渲染失败', error, info); }
  render() {
    if (!this.state.error) return this.props.children;
    const message = this.state.error?.message || String(this.state.error);
    return h('div', { className: 'dsc-ui dsc-error', role: 'alert', style: { maxWidth: 360 } }, `模型控件渲染失败：${message}`);
  }
}

function makeModelPicker(ctx) {
  function initialModelFocus(panel) {
    const list = panel?.querySelector('.dsc-model-list');
    const available = '[role="menuitemradio"]:not([aria-disabled="true"])';
    const row = list?.querySelector(available + '[aria-checked="true"]') || list?.querySelector(available);
    if (!row) return panel?.querySelector('.dsc-menu-heading');
    // 仅滚动模型列表，避免首次聚焦滚动宿主页面。
    const item = row.getBoundingClientRect(), viewport = list.getBoundingClientRect();
    if (item.top < viewport.top) list.scrollTop += item.top - viewport.top;
    else if (item.bottom > viewport.bottom) list.scrollTop += item.bottom - viewport.bottom;
    return row;
  }
  function ModelPicker({ sessionId, locked, directory }) {
    const rawState = useSource(directory.store);
    const state = { current: rawState?.current ?? null, groups: rawState?.groups ?? [], failures: rawState?.failures ?? [], status: rawState?.status, error: rawState?.error, pending: rawState?.pending, retainedEffort: rawState?.retainedEffort };
    const [pane, setPane] = useState(null);
    const [shown, setShown] = useState(null);
    const [closing, setClosing] = useState(false);
    const [query, setQuery] = useState('');
    const [error, setError] = useState('');
    const anchor = useRef(null);
    const alive = useRef(true);
    const subagent = ctx.sessions.subagentAddress(sessionId) !== undefined;
    useEffect(() => { alive.current = true; if (!subagent && typeof directory.load === 'function') directory.load().catch(e => { if (alive.current) setError(errorText(e)); }); return () => { alive.current = false; }; }, [directory, subagent]);
    const hasCurrent = state.current !== null;
    useEffect(() => { if (locked || !hasCurrent) setPane(null); }, [locked, hasCurrent]);
    // 关闭时保留一小段淡出，避免弹层硬切除；视图切换由 Popover 的 key 重放进场动画。
    useEffect(() => {
      if (pane) { setShown(pane); setClosing(false); return; }
      if (!shown) return;
      setClosing(true);
      const timer = setTimeout(() => { setShown(null); setClosing(false); }, 160);
      return () => clearTimeout(timer);
    }, [pane, shown]);
    const current = state.current;
    const group = state.groups.find(x => x.id === current?.provider);
    const model = group?.models?.find(x => x.id === current?.model);
    const reasoning = model?.reasoning;
    const levels = reasoning ? [...(reasoning.defaultEffort === undefined ? [{ id: undefined, name: '默认' }] : []), ...(reasoning.efforts ?? [])] : [];
    const index = Math.max(0, levels.findIndex(x => x.id === (current?.reasoningEffort ?? reasoning?.defaultEffort)));
    const pending = !!state.pending;
    const catalogGroups = state.groups.filter(g => g.models?.length);
    // 316px 的标准滚动区可容纳 11 个 28px 选项；过滤不改变搜索入口。
    const showSearch = catalogGroups.length > 1 || catalogGroups.some(g => g.models.length > 11);
    const keyword = showSearch ? query.toLowerCase() : '';
    // 清除时与搜索框的移除同一次提交，避免目录立即恢复时闪回旧查询。
    useLayoutEffect(() => { if (!showSearch && query) setQuery(''); }, [showSearch, query]);
    const select = async selection => {
      if (locked || pending || subagent) return false;
      setError('');
      try { const result = typeof directory.select === 'function' ? await directory.select(selection) : { ok: false, error: new Error('当前宿主不支持切换模型') }; if (!result.ok) throw result.error; return true; }
      catch (e) { if (alive.current) setError(errorText(e)); return false; }
    };
    if (subagent) return null;
    return h('div', { className: 'dsc-ui dsc-model' }, h('button', { ref: anchor, type: 'button', className: 'dsc-pill dsc-model-trigger', disabled: locked, 'aria-haspopup': 'dialog', 'aria-expanded': pane !== null, 'aria-busy': pending, title: reasoning ? '选择推理强度' : '选择模型', onClick: () => setPane(pane ? null : reasoning ? 'effort' : 'root') },
      model ? h(React.Fragment, null,
        h('span', { className: 'dsc-model-name' }, model.name),
        levels[index] && h('span', { className: 'dsc-effort-name' }, levels[index].name)) : h('span', { className: 'dsc-model-name' }, '选择模型'), h(Icon, { name: 'chevron', size: 12 })),
      shown && h(Popover, { key: shown, anchor, onClose: () => setPane(null), width: 254, anchorGap: 5, label: shown === 'effort' ? '选择推理强度' : '选择模型', initialFocus: shown === 'root' ? initialModelFocus : undefined, role: 'dialog', className: 'dsc-model-picker-popover ' + (shown === 'effort' ? 'dsc-reasoning-pop' : 'dsc-model-panel') + (closing ? ' dsc-menu-closing' : '') },
        shown === 'effort' ? (model && levels.length ? h(ReasoningSlider, { levels, index, modelName: model.name, pending, onSelectModel: () => setPane('root'), onReset: () => select({ provider: current.provider, model: current.model, ...(reasoning.defaultEffort === undefined ? {} : { reasoningEffort: reasoning.defaultEffort }) }), onCommit: level => select({ provider: current.provider, model: current.model, ...(level.id === undefined ? {} : { reasoningEffort: level.id }) }) }) : h('div', { className: 'dsc-empty' }, pending ? '正在加载推理档位…' : '该模型暂无可用的推理档位')) : h(React.Fragment, null,
          h('h2', { className: 'dsc-menu-heading', tabIndex: -1 }, '选择模型'),
          showSearch && h('input', { className: 'dsc-model-search', placeholder: '搜索模型或渠道', value: query, readOnly: pending, onChange: e => setQuery(e.target.value) }),
          h('div', { className: 'dsc-model-list' },
            catalogGroups.map(g => {
              const models = g.models.filter(m => `${g.name} ${m.name}`.toLowerCase().includes(keyword));
              return models.length ? h('section', { key: g.id }, showSearch && h('div', { className: 'dsc-model-group' }, g.name), models.map(m => h(Option, { key: m.id, title: m.name, selected: g.id === current?.provider && m.id === current?.model, disabled: pending, onClick: async () => { const isCurrent = g.id === current?.provider && m.id === current?.model; if (isCurrent) { const currentReasoning = m.reasoning; const hasLevels = currentReasoning ? (currentReasoning.defaultEffort === undefined ? 1 : 0) + (currentReasoning.efforts?.length ?? 0) : 0; setPane(hasLevels > 0 ? 'effort' : null); return; } const ok = await select({ provider: g.id, model: m.id, ...(m.reasoning?.defaultEffort === undefined ? {} : { reasoningEffort: m.reasoning.defaultEffort }) }); if (!ok) return; const snapshot = directory.store.getSnapshot(); const nextReasoning = (snapshot?.groups ?? []).find(item => item.id === g.id)?.models?.find(item => item.id === m.id)?.reasoning; const nextLevels = nextReasoning ? (nextReasoning.defaultEffort === undefined ? 1 : 0) + (nextReasoning.efforts?.length ?? 0) : 0; setPane(nextLevels > 0 ? 'effort' : null); } }))) : null;
            }),
            state.status === 'loading' && h('div', { className: 'dsc-empty' }, '正在加载模型…'),
            !state.groups.length && state.status !== 'loading' && h('div', { className: 'dsc-empty' }, '暂无可用模型'),
            state.failures.map(f => h(ErrorLine, { key: f.id, text: `${f.name}: ${f.message}` })))),
        h(ErrorLine, { text: error || state.error })),
      !pane && h(ErrorLine, { text: error || state.error }));
  }
  return function ModelPickerGuard(props) {
    if (!props.directory || !props.directory.store) return h('span', { className: 'dsc-ui dsc-control-status' }, '模型目录未就绪');
    return h(ModelPickerBoundary, null, h(ModelPicker, props));
  };
}

// 明暗由宿主 ThemeSnapshot.active.colorScheme 决定；不接管用户的主题偏好。
function mountCodexTheme(ctx, darkTokens, lightTokens) {
  ctx.effect(() => ctx.theme.overrideTokens(PLUGIN_ID, Object.fromEntries(Object.entries(darkTokens).map(([key, dark]) => [key, { light: lightTokens[key] ?? dark, dark }]))), 'codex-style: theme');
  ctx.effect(() => {
    const previous = document.body.getAttribute('data-dsc-color-scheme');
    const previousHostWindows = document.body.getAttribute(HOST_WINDOWS_MARKER);
    // 编译签名来自该宿主发行版；未知或没有 release 时只使用插件自有样式。
    // Cordis 的属性代理在服务缺失时会抛错；可选探测用服务查询。
    const supportedHostWindows = ctx.get('modules')?.manifest?.release?.version === HOST_WINDOWS_RELEASE;
    if (supportedHostWindows) document.body.setAttribute(HOST_WINDOWS_MARKER, HOST_WINDOWS_RELEASE);
    else if (previousHostWindows !== null) document.body.removeAttribute(HOST_WINDOWS_MARKER);
    // 旧版本曾把这个自定义 id 写为当前偏好；升级时仅迁回等价的内置深色。
    if (ctx.theme.getTheme()?.preference === 'dsh-codex-dark') ctx.theme.setTheme('dark');
    const sync = snapshot => document.body.setAttribute('data-dsc-color-scheme', snapshot.active.colorScheme);
    sync(ctx.theme.getTheme());
    const off = ctx.on('theme/change', sync);
    return () => {
      off();
      if (previousHostWindows !== null) document.body.setAttribute(HOST_WINDOWS_MARKER, previousHostWindows);
      else if (supportedHostWindows) document.body.removeAttribute(HOST_WINDOWS_MARKER);
      if (previous === null) document.body.removeAttribute('data-dsc-color-scheme');
      else document.body.setAttribute('data-dsc-color-scheme', previous);
    };
  }, 'codex-style: theme mode');
}

function apply(ctx) {
  console.warn('[codex-style] apply 开始 v' + PLUGIN_VERSION);
  mountCodexPresentation(ctx);
  ctx.inject(['slots', 'locale'], mountCodexTodo);
  ctx.inject(['slots', 'locale'], mountCodexQueue);
  ctx.inject(['slots', 'locale', 'configForms'], mountComposerContext);
  ctx.inject(['remote', 'remote.pluginInventory'], scope => scope.effect(() => watchCodexPresentation(scope), 'codex-style: presentation component states'));
  // 社区版提醒：每次主客户端激活最多一次；官方环境、读取失败、提前卸载均不显示。
  const communityNotice = createCommunityNotice();
  let communityNoticeShown = false;
  ctx.slots.inject('shell.overlay', () => ctx.slots.register({ name: 'shell.overlay', id: 'codex-style:community-notice' }, () => h(CommunityNotice, { notice: communityNotice })));
  ctx.inject(['remote', 'remote.codexStyleEnvironment'], scope => scope.effect(() => {
    let active = true;
    Promise.resolve(scope.remote.codexStyleEnvironment.status()).then(result => {
      if (!active || communityNoticeShown || result?.community !== true) return;
      communityNoticeShown = true;
      communityNotice.show(COMMUNITY_NOTICE_TEXT);
    }).catch(error => { if (active) console.warn('codex-style: 无法读取运行环境', error); });
    return () => { active = false; communityNotice.clear(); };
  }, 'codex-style: community notice'));
  const tokenValues = {
    '--dsw-alias-bg-base': '#111111', '--dsw-alias-bg-layer-1': '#212121', '--dsw-alias-bg-layer-2': '#282828', '--dsw-alias-bg-layer-3': '#2d2d2d', '--dsw-alias-bg-overlay': '#282828',
    '--dsw-alias-bg-module-platform': '#0f0f0f', '--dsw-alias-label-primary': '#fcfcfc', '--dsw-alias-label-secondary': 'rgba(255,255,255,.7)', '--dsw-alias-label-tertiary': 'rgba(255,255,255,.5)',
    '--dsw-alias-label-caption': 'rgba(255,255,255,.5)', '--dsw-alias-label-dimmed': 'rgba(255,255,255,.32)', '--dsw-alias-label-primary-dimmed': 'rgba(255,255,255,.6)', '--dsw-alias-label-primary-bluish': '#eef3ff', '--dsw-alias-label-primary-inverted': '#131313', '--dsw-alias-label-primary-foreground': '#ffffff',
    // 保留成熟深色值；浅色在下方提供独立语义值。
    '--dsw-alias-button-elevated-fill': 'var(--cx-active)', '--dsw-alias-button-floating-hover': 'rgba(255,255,255,.12)',
    '--dsw-alias-border-l1': 'rgba(255,255,255,.08)', '--dsw-alias-border-l2': 'rgba(255,255,255,.08)', '--dsw-alias-border-l3': 'rgba(255,255,255,.12)', '--dsw-alias-border-l4': 'rgba(255,255,255,.16)',
    // 主按钮/开关统一取 #0D0D0D；链接、焦点环与状态色保留各自语义。
    '--dsw-alias-brand-primary': '#0D0D0D', '--dsw-alias-link': '#339cff', '--dsw-alias-interactive-bg-hover': 'rgba(255,255,255,.08)', '--dsw-alias-interactive-bg-hover-solid': '#282828',
    // 2026-10-23 按用户 Codex 截图采样：顶栏/窗口 chrome #202020、用户气泡 #222222（对话区保持 #181818）。
    '--dsw-specific-sidebar-fill': '#0f0f0f', '--dsw-specific-bubble': '#1d1d1d', '--dsw-specific-input-major': '#2b2b2b', '--dsw-specific-menu': '#2d2d2d', '--dsw-specific-selector': 'transparent',
    // 设置页左栏与侧栏导航项：light 主题下宿主给浅色底，插件把文字固定为白色，会成白底白字；这里按宿主暗色主题成对补齐。
    '--dsw-specific-sidebar-nav-item-active': '#43454a', '--dsw-specific-sidebar-nav-item-hover': '#2c2c2e', '--dsw-specific-sidebar-nav-item-active-accent': '#353638',
    // markdown 代码外观：light 主题下 inline code / 代码块顶栏也是浅底，需一并转成与对话背景有区分的深色。
    '--dsw-alias-markdown-code-block': '#212121', '--dsw-alias-markdown-inline-code': '#292929', '--dsw-alias-markdown-code-block-banner': '#2c2c2e',
    '--dsw-alias-markdown-code-segment-selected': '#353638', '--dsw-alias-markdown-code-segment-unselected': '#1b1b1c',
    '--dsw-alias-state-business-primary': '#339cff', '--dsw-alias-state-business-tertiary': '#0285ff26', '--dsw-alias-state-error-primary': '#ff6764', '--dsw-alias-state-warn-primary': '#ff8549', '--dsw-alias-state-warn-secondary': '#ff8549bb', '--dsw-alias-state-warn-tertiary': '#ff854926',
    '--dsw-alias-scrollbar-bg-l1': '#ffffff26', '--dsw-alias-scrollbar-bg-l2': '#ffffff32', '--dsw-alias-scrollbar-hover-l2': '#ffffff59',
    '--dsw-radius-panel': '25px', '--dsw-menu-surface-fill': '#2d2d2d', '--dsw-elevation-soft': '0 0 0 .5px rgba(255,255,255,.16),0 3px 8px #0000000a'
  };
  const lightTokenValues = {
    '--dsw-alias-bg-base': '#ffffff', '--dsw-alias-bg-layer-1': '#f3f3f3', '--dsw-alias-bg-layer-2': '#ffffff', '--dsw-alias-bg-layer-3': '#ffffff', '--dsw-alias-bg-overlay': '#ffffff',
    '--dsw-alias-bg-module-platform': '#f3f3f3', '--dsw-alias-label-primary': '#0d0d0d', '--dsw-alias-label-secondary': 'rgba(0,0,0,.7)', '--dsw-alias-label-tertiary': 'rgba(0,0,0,.5)',
    '--dsw-alias-label-caption': 'rgba(0,0,0,.5)', '--dsw-alias-label-dimmed': 'rgba(0,0,0,.32)', '--dsw-alias-label-primary-dimmed': 'rgba(0,0,0,.6)', '--dsw-alias-label-primary-bluish': '#19355a', '--dsw-alias-label-primary-inverted': '#ffffff',
    '--dsw-alias-button-floating-hover': 'rgba(0,0,0,.08)',
    '--dsw-alias-border-l1': 'rgba(0,0,0,.08)', '--dsw-alias-border-l2': 'rgba(0,0,0,.08)', '--dsw-alias-border-l3': 'rgba(0,0,0,.12)', '--dsw-alias-border-l4': 'rgba(0,0,0,.16)',
    '--dsw-alias-brand-primary': '#0D0D0D', '--dsw-alias-link': '#2b68cb', '--dsw-alias-interactive-bg-hover': 'rgba(0,0,0,.045)', '--dsw-alias-interactive-bg-hover-solid': '#eeeeee',
    '--dsw-specific-sidebar-fill': '#f3f3f3', '--dsw-specific-bubble': '#f3f3f3', '--dsw-specific-input-major': '#ffffff', '--dsw-specific-menu': '#ffffff',
    '--dsw-specific-sidebar-nav-item-active': '#eeeeee', '--dsw-specific-sidebar-nav-item-hover': '#f3f3f3', '--dsw-specific-sidebar-nav-item-active-accent': '#e5e5e5',
    '--dsw-alias-markdown-code-block': '#f6f6f6', '--dsw-alias-markdown-inline-code': '#f1f1f1', '--dsw-alias-markdown-code-block-banner': '#eeeeee',
    '--dsw-alias-markdown-code-segment-selected': '#e5e5e5', '--dsw-alias-markdown-code-segment-unselected': '#fafafa',
    '--dsw-alias-state-business-primary': '#2b68cb', '--dsw-alias-state-business-tertiary': '#2b68cb18', '--dsw-alias-state-error-primary': '#c93632', '--dsw-alias-state-warn-primary': '#dd5512', '--dsw-alias-state-warn-secondary': '#dd5512bb', '--dsw-alias-state-warn-tertiary': '#dd551218',
    '--dsw-alias-scrollbar-bg-l1': '#00000018', '--dsw-alias-scrollbar-bg-l2': '#00000024', '--dsw-alias-scrollbar-hover-l2': '#00000040',
    '--dsw-menu-surface-fill': '#ffffff', '--dsw-elevation-soft': '0 0 0 .5px rgba(0,0,0,.08),0 3px 8px #0000000a'
  };
  mountCodexTheme(ctx, tokenValues, lightTokenValues);
  ctx.effect(() => {
    const previous = document.body.getAttribute('data-dsh-codex-style');
    document.body.setAttribute('data-dsh-codex-style', PLUGIN_VERSION);
    const style = document.createElement('style'); style.dataset.dshCodexStyle = PLUGIN_VERSION; style.textContent = CSS_TEXT; document.head.appendChild(style);
    const skillsStyle = document.createElement('style'); skillsStyle.dataset.dshCodexSkills = PLUGIN_VERSION; skillsStyle.textContent = SKILLS_CSS_TEXT; document.head.appendChild(skillsStyle);
    return () => { style.remove(); skillsStyle.remove(); if (previous === null) document.body.removeAttribute('data-dsh-codex-style'); else document.body.setAttribute('data-dsh-codex-style', previous); };
  }, 'codex-style: stylesheet');
  registerSkillsPage(ctx);
  const register = (scope, name, component, inject) => scope.slots.inject(name, () => {
    const priorities = scope.slots.entries(name).map(entry => entry.options.priority ?? 0);
    return scope.slots.register({ name, priority: Math.min(0, ...priorities) - 1, ...(inject ? { inject } : {}) }, component);
  });
  const components = {
    'sidebar.brand.mark': () => h('img', { className: 'dsc-brand-mark', src: BRAND_MARK, alt: '' }),
    'sidebar.brand.name': () => h('span', { className: 'dsc-ui dsc-brand' }, h('strong', null, 'deepseek'), h('small', null, 'HARNESS')),
    'settings.trigger': () => h('span', { className: 'dsc-ui dsc-settings-trigger' }, h(Icon, { name: 'settings', size: 18 }), '设置')
  };
  for (const [name, component] of Object.entries(components)) register(ctx, name, component);
  // 自研插件更新已退役：不再注册详情页更新按钮、更新提醒、Host 更新服务或定时网络查询。
  // 插件版本更新统一由 DSH 原生插件页/市场负责；本插件只保留 DSH 本体更新入口（见下方 desktopUpdates）。
  const archiveFallback = createSnapshotStore(undefined);
  let archiveFlow = null;
  registerArchiveSettings(ctx, archiveFallback, createSystemNotificationsFormSource(ctx));
  ctx.slots.inject('plugins.detail.section', () => ctx.slots.register({ name: 'plugins.detail.section', id: 'codex-style:support' }, PluginSupportSection));
  // 等各区域自己的服务就绪；权限 RPC 的命名空间不能由 remote 根服务存在来推断。
  ctx.inject(['sessions', 'uiSession', 'workspaces', 'uiWorkspace', 'layout', 'shortcuts', 'remote', 'locale', 'pluginNavigation', 'modules'], scope => {
    const sidebar = createSidebarPresentation();
    sidebar.pins = createSidebarPinAdapter(scope);
    sidebar.pinMenu = createSidebarPinMenu();
    scope.effect(() => sidebar.pins.start(), 'codex-style: sidebar pin compatibility');
    scope.effect(() => () => sidebar.pinMenu.close(), 'codex-style: sidebar pin menu');
    scope.effect(() => () => sidebar.dispose(), 'codex-style: sidebar presentation');
    // 归档提示状态由插件持有并独立注册到 shell.overlay：侧栏子树卸载仍可见，随插件 scope 卸载清理。
    const archiveNotice = createArchiveNotice(sessionId => scope.uiWorkspace.unarchiveSession(sessionId));
    const archive = createArchiveFlow(scope, archiveNotice);
    scope.effect(() => {
      archiveFlow = archive;
      const off = scope.on('connection/reset', archive.reset);
      return () => {
        if (archiveFlow === archive) archiveFlow = null;
        off();
        archive.dispose();
      };
    }, 'codex-style: archive request');
    scope.effect(() => () => archiveNotice.dispose(), 'codex-style: archive notice');
    scope.slots.inject('shell.overlay', () => scope.slots.register({ name: 'shell.overlay', id: 'codex-style:archive-notice' }, () => h(ArchiveNotice, { notice: archiveNotice })));
    scope.slots.inject('shell.overlay', () => scope.slots.register(
      { name: 'shell.overlay', id: 'codex-style:archive-confirmation' },
      () => h(ArchiveConfirmation, { archive, locale: scope.locale, workspaces: scope.workspaces.list })
    ));
    // 发布可选命名空间，侧栏本身不等待远端能力。
    const notifications = createNotificationSource();
    scope.effect(() => {
      if (typeof scope.remote.$mount !== 'function') return;
      return mountNotificationsRemote(scope).catch(error => {
        console.warn('codex-style: 无法挂载通知服务', error);
      });
    }, 'codex-style: notification remote methods');
    scope.inject(['remote', 'remote.codexStyleNotifications', 'uiSession'], inner => {
      inner.effect(() => notifications.start(inner), 'codex-style: notification inbox');
      inner.effect(() => notifications.startPending(inner), 'codex-style: pending notifications');
    });
    register(scope, 'sidebar.workspaces', makeSidebarChrome(scope, sidebar, archive, archiveFallback, notifications));
    scope.slots.inject('shell.overlay', () => scope.slots.register({ name: 'shell.overlay', id: 'codex-style:shell' }, makeShellChrome(scope, sidebar)));
    register(scope, 'conversation.header.leading', makeCollapsedNewChat(scope));
  });
  ctx.inject(['modules', 'locale', 'remote', 'remote.account'], scope => register(scope, 'settings.launcher', makeGearLauncher(scope)));
  const desktopUpdates = createDesktopUpdateSource();
  ctx.effect(() => desktopUpdates.start(globalThis.dshDesktop), 'codex-style: desktop update carrier');
  // 原生设置行指示器随被隐藏的宿主侧栏不可见；侧栏展开键上的蓝点由公开单槽位让给蓝圆入口。
  register(ctx, 'sidebar.toggle.badge', () => null);
  ctx.slots.inject('shell.overlay', () => ctx.slots.register({ name: 'shell.overlay', id: 'codex-style:desktop-update' }, () => createPortal(h('div', { className: 'dsc-ui dsc-desktop-update-launcher' }, h(DesktopUpdateRailButton, { source: desktopUpdates })), document.body)));
  ctx.inject(['workspaces'], scope => {
    register(scope, 'conversation.hero.brand.mark', EmptyHero);
  });
  ctx.inject(['workspaces', 'sessions', 'layout'], scope => {
    register(scope, 'conversation.hero.workspace', makeHeroWorkspace(scope));
  });
  // 由宿主等待目录、释放旧目录并在恢复后重新注册；保留 Session Remote 的访问声明。
  ctx.inject(['sessions', 'slots', 'locale', 'remote', 'remote.session', 'modelDirectories'], scope => {
    const directories = scope.modelDirectories;
    register(scope, 'conversation.input.model', makeModelPicker(scope), sessionId => ({ directory: directories.directoryFor(sessionId) }));
  });
  ctx.inject(['connection', 'sessions', 'remote', 'remote.permissionPresets'], scope => {
    const permissions = permissionDirectory(scope);
    scope.effect(() => () => permissions.dispose(), 'codex-style: permission directory');
    register(scope, 'conversation.input.permission', makePermissionPicker(scope, permissions, () => {
      const pending = archiveFlow?.confirmation.getSnapshot();
      return pending != null && archiveFlow.isPending(pending) && !archiveFlow.isArchived(pending.sessionId);
    }));
  });
  // 对话正文列与重绘后的输入框对齐：直接测量输入框卡片的视觉宽度并同步给正文列，
  // 避免宿主变量（正文 +32px）与实际渲染的卡宽不一致。
  ctx.effect(() => {
    let frame = 0;
    let card;
    const anchor = '[data-slot="conversation.composer.bar"], [data-composer-card]';
    const schedule = () => { if (!frame) frame = requestAnimationFrame(sync); };
    const observer = new ResizeObserver(schedule);
    const sync = () => {
      frame = 0;
      const current = document.querySelector('[data-slot="conversation.composer.bar"] [data-composer-card]');
      if (current !== card) {
        if (card) observer.unobserve(card);
        card = current;
        if (card) observer.observe(card);
      }
      const width = card?.getBoundingClientRect().width;
      const value = width > 0 ? `${Math.round(width)}px` : '';
      const style = document.documentElement.style;
      if (style.getPropertyValue('--dsc-composer-visual-width') !== value) {
        if (value) style.setProperty('--dsc-composer-visual-width', value);
        else style.removeProperty('--dsc-composer-visual-width');
      }
    };
    // 只在卡片挂载/替换时重绑尺寸观察；流式文本与其他节点变化不触发全页测量。
    const mounting = new MutationObserver(records => {
      if ((card && !card.isConnected) || records.some(record => [...record.addedNodes].some(node =>
        node.nodeType === 1 && (node.matches(anchor) || node.querySelector(anchor))))) schedule();
    });
    mounting.observe(document.body, { childList: true, subtree: true });
    schedule();
    return () => {
      observer.disconnect();
      mounting.disconnect();
      if (frame) cancelAnimationFrame(frame);
      document.documentElement.style.removeProperty('--dsc-composer-visual-width');
    };
  }, 'codex-style: composer width sync');
}
exports.name = 'codex-style';
exports.inject = ['slots', 'theme'];
exports.apply = apply;

const NO_NOTIFICATION_FORM = createSnapshotStore({ status: 'unavailable', writable: false });
const RETENTION_OPTIONS = [
  [1, '1 天'],
  [3, '3 天'],
  [7, '7 天'],
  [14, '14 天'],
  [30, '30 天'],
  [0, '不清理']
];
const RETENTION_VALUES = new Set(RETENTION_OPTIONS.map(([value]) => value));

function createSystemNotificationsFormSource(ctx) {
  const source = createSnapshotStore(undefined);
  let generation = 0;
  ctx.inject(['configForms'], scope => {
    if (typeof scope.configForms.get !== 'function') return;
    scope.effect(() => {
      const form = scope.configForms.get('ui-skin-codex-style');
      if (!form) return;
      const binding = { form, generation: ++generation };
      source.set(binding);
      return () => {
        if (source.getSnapshot() === binding) source.set(undefined);
      };
    }, 'codex-style: notification settings form');
  });
  return source;
}

function SystemNotificationsSetting({ source }) {
  const binding = useSource(source);
  return h(SystemNotificationsRow, { key: binding?.generation ?? 0, source, binding });
}

function SystemNotificationsRow({ source, binding }) {
  const snapshot = useSource(binding?.form ?? NO_NOTIFICATION_FORM);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [open, setOpen] = useState(false);
  const busy = useRef(false);
  const mounted = useRef(false);
  const selectButton = useRef(null);
  const description = useId();
  const retentionDescription = useId();
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const value = snapshot.value;
  const notifications = value?.notifications;
  const ready = snapshot.status === 'ready' && snapshot.writable;
  const configuredRetention = value?.notificationRetentionDays;
  const retention = configuredRetention === undefined
    ? (ready ? 3 : undefined)
    : RETENTION_VALUES.has(configuredRetention) ? configuredRetention : undefined;
  const retentionLabel = RETENTION_OPTIONS.find(([days]) => days === retention)?.[1] ?? '不可用';
  const notificationWritable = ready && typeof notifications === 'boolean';
  const retentionWritable = ready && retention !== undefined;
  const change = async (field, next) => {
    if (busy.current || !ready || source.getSnapshot() !== binding) return;
    busy.current = true;
    setPending(true);
    setMessage('');
    const current = () => mounted.current && source.getSnapshot() === binding;
    try {
      if (!await binding.form.set(field, next)) throw new Error('宿主未接受更改');
    } catch (error) {
      if (current()) {
        setMessage((field === 'notifications' ? '无法更改系统通知：' : '无法更改通知保留期限：') + errorText(error));
      }
    } finally {
      busy.current = false;
      if (current()) setPending(false);
    }
  };
  return h(React.Fragment, null,
    h('div', { className: 'dsc-archive-settings__row dsc-archive-settings__row--divided' },
      h('div', { className: 'dsc-archive-settings__label' },
        h('div', null, '系统通知'),
        h('small', { id: description }, '会话完成或等待你处理时显示系统通知。关闭后仍可在侧栏查看消息。')),
      h(Switch, {
        label: '系统通知', checked: notifications === true, disabled: !notificationWritable || pending,
        className: 'dsc-archive-settings__switch', 'aria-describedby': description,
        onChange: next => change('notifications', next)
      })),
    h('div', { className: 'dsc-archive-settings__row dsc-archive-settings__row--divided' },
      h('div', { className: 'dsc-archive-settings__label' },
        h('div', null, '通知保留期限'),
        h('small', { id: retentionDescription }, '超过所选期限的通知记录会被自动清理。默认 3 天。')),
      h(React.Fragment, null,
        h('button', {
          ref: selectButton,
          type: 'button',
          className: 'dsc-settings-select',
          'aria-label': '通知保留期限：' + retentionLabel,
          'aria-haspopup': 'menu',
          'aria-expanded': open,
          'aria-describedby': retentionDescription,
          disabled: !retentionWritable || pending,
          onClick: () => setOpen(current => !current)
        }, h('span', null, retentionLabel), h(Icon, { name: 'chevron', size: 12 })),
        open && h(Popover, {
          anchor: selectButton,
          onClose: () => setOpen(false),
          label: '通知保留期限',
          width: 160,
          placement: 'bottom-end',
          localKeys: true
        }, RETENTION_OPTIONS.map(([days, label]) => h(Option, {
          key: days,
          title: label,
          selected: days === retention,
          onClick: () => {
            setOpen(false);
            if (days !== retention) void change('notificationRetentionDays', days);
          }
        }))))),
    h(ErrorLine, { text: message }));
}

const EMPTY_NOTIFICATIONS = { status: 'unavailable', items: [] };
const EMPTY_ALL_READ = { pending: false, error: '' };
const NOTIFICATION_NAMESPACE = 'codexStyleNotifications';
const NOTIFICATION_KINDS = ['approval', 'question', 'plan-review', 'other'];
const NOTIFICATION_KIND_TEXT = {
  completion: '会话已完成',
  approval: '等待审批',
  question: '等待回答',
  'plan-review': '计划待审',
  other: '等待处理'
};
// 同代快照可替换同一条记录；跨连接时，旧行及在途操作不能作用于新 profile。
const notificationConnections = new WeakMap();
const notificationKey = item => item.id;

function normalizeNotificationKind(kind) {
  return ['approval', 'question', 'plan-review'].includes(kind) ? kind : 'other';
}

function pendingNoticeId(sessionId, pending) {
  const kind = normalizeNotificationKind(pending?.kind);
  const identity = typeof pending?.callId === 'string' && pending.callId.length > 0
    ? pending.callId
    : pending?.key;
  return `pending:${JSON.stringify([kind, sessionId, identity])}`;
}

function pendingNoticeOf(sessionId, pending) {
  if (!pending || typeof pending.key !== 'string' || pending.key.length === 0) return null;
  return {
    id: pendingNoticeId(sessionId, pending),
    sessionId,
    kind: normalizeNotificationKind(pending.kind)
  };
}

function validNotificationRow(row) {
  return typeof row?.id === 'string' && row.id.length > 0 && row.id.length <= 1024 &&
    typeof row.sessionId === 'string' && row.sessionId.length > 0 && row.sessionId.length <= 256 &&
    ['completion', ...NOTIFICATION_KINDS].includes(row.kind) &&
    Number.isSafeInteger(row.time) && row.time >= 0 && typeof row.read === 'boolean' &&
    (row.kind !== 'completion' || (Number.isSafeInteger(row.seq) && row.seq >= 0));
}

async function mountNotificationsRemote(ctx) {
  const { z } = require('zod');
  const idRequest = z.object({ id: z.string().min(1).max(1024) }).strict();
  const interactionRequest = z.object({
    id: z.string().min(1).max(1024),
    sessionId: z.string().min(1).max(256),
    kind: z.enum(NOTIFICATION_KINDS)
  }).strict();
  const descriptor = method => ({
    id: PLUGIN_PACKAGE + '#' + NOTIFICATION_NAMESPACE + '/' + method,
    service: NOTIFICATION_NAMESPACE, namespace: NOTIFICATION_NAMESPACE, method,
    invocation: { kind: 'direct' }, result: { mode: 'src-json' }
  });
  const requestParameter = (name, schema) => ({
    name: 'request', wire: 'request', source: 'json', codec: {
      mode: 'strict', typeSymbol: PLUGIN_PACKAGE + '#notifications-' + name,
      create: () => schema, jsonSchema: { type: 'object' }
    }
  });
  return ctx.remote.$mount({
    package: PLUGIN_PACKAGE + '/notifications',
    descriptors: [
      { ...descriptor('watch'), mode: 'stream', parameters: [], cancellation: { parameter: 'signal' } },
      { ...descriptor('markRead'), parameters: [requestParameter('mark-read', idRequest)] },
      { ...descriptor('markAllRead'), parameters: [] },
      { ...descriptor('recordInteraction'), parameters: [requestParameter('record-interaction', interactionRequest)] }
    ]
  });
}

function createNotificationSource() {
  const store = createSnapshotStore(EMPTY_NOTIFICATIONS);
  const actions = createSnapshotStore(new Map());
  const allRead = createSnapshotStore(EMPTY_ALL_READ);
  const history = createSnapshotStore(undefined);
  let binding;
  let connection;
  let generation = 0;
  function clear() {
    const previous = connection;
    connection = undefined;
    previous?.controller.abort();
    previous?.stream?.dispose();
    actions.set(new Map());
    allRead.set(EMPTY_ALL_READ);
  }
  function start(scope) {
    const service = scope.remote.codexStyleNotifications;
    const owner = {};
    binding = owner;
    const reconnect = () => {
      clear();
      const current = { generation: ++generation, service, controller: new AbortController(), writes: new Map() };
      connection = current;
      store.set({ status: 'loading', items: [] });
      void (async () => {
        try {
          current.stream = service.watch();
          for await (const frame of current.stream) {
            if (connection !== current) return;
            if (!Array.isArray(frame) || frame.length > 100) throw new Error('通知列表格式无效');
            const items = frame.map(row => {
              if (!validNotificationRow(row)) throw new Error('通知记录格式无效');
              const item = {
                id: row.id,
                sessionId: row.sessionId,
                kind: row.kind,
                ...(row.kind === 'completion' ? { seq: row.seq } : {}),
                time: row.time,
                read: row.read
              };
              notificationConnections.set(item, current.generation);
              return item;
            });
            const states = actions.getSnapshot();
            if (states.size) {
              const keys = new Set(items.map(notificationKey));
              const retained = new Map([...states].filter(([key]) => keys.has(key)));
              if (retained.size !== states.size) actions.set(retained);
            }
            store.set({ status: 'ready', items });
          }
        } catch {
          // 旧宿主、断连或 owner 校验失败只影响收件箱，不保留旧连接数据。
        } finally {
          if (connection === current) {
            clear();
            store.set(EMPTY_NOTIFICATIONS);
          }
        }
      })();
    };
    const off = scope.on('connection/reset', () => { if (binding === owner) reconnect(); });
    reconnect();
    return () => {
      off();
      if (binding !== owner) return;
      binding = undefined;
      clear();
      store.set(EMPTY_NOTIFICATIONS);
    };
  }

  async function markRead(id) {
    const current = connection;
    if (!current || store.getSnapshot().status !== 'ready') throw new Error('通知暂不可用');
    const request = { id };
    const key = notificationKey(request);
    const existing = current.writes.get(key);
    if (existing) return existing;
    const write = Promise.resolve().then(async () => {
      if (connection !== current) return;
      try {
        const result = await current.service.markRead(request);
        if (connection === current && (!result.ok || result.value?.read !== true)) {
          throw new Error(result.error?.message || '宿主未接受更改');
        }
      } catch (error) {
        if (connection === current) throw error;
      }
    }).finally(() => current.writes.delete(key));
    current.writes.set(key, write);
    return write;
  }

  async function markAllRead() {
    const current = connection;
    if (!current || store.getSnapshot().status !== 'ready') return;
    if (allRead.getSnapshot().pending) return;
    allRead.set({ pending: true, error: '' });
    try {
      const result = await current.service.markAllRead();
      if (connection !== current) return;
      if (!result.ok || !Number.isSafeInteger(result.value?.read) || result.value.read < 0) {
        throw new Error(result.error?.message || '宿主未接受更改');
      }
      allRead.set(EMPTY_ALL_READ);
    } catch (error) {
      if (connection === current) {
        allRead.set({ pending: false, error: '无法更改全部已读：' + errorText(error) });
      }
    }
  }

  async function recordInteraction(request) {
    const current = connection;
    if (!current) throw new Error('通知暂不可用');
    const result = await current.service.recordInteraction(request);
    if (!result.ok || typeof result.value?.added !== 'boolean') {
      throw new Error(result.error?.message || '宿主未接受待处理通知');
    }
  }

  function startPending(scope) {
    const status = scope.uiSession?.sessionStatus;
    if (typeof status?.subscribe !== 'function' || typeof status?.getSnapshot !== 'function') return;
    const seen = new Map();
    let active = true;
    const sync = () => {
      if (!active) return;
      const current = new Set();
      for (const [sessionId, state] of status.getSnapshot()) {
        const record = pendingNoticeOf(sessionId, state?.pendingInteraction);
        if (!record) continue;
        current.add(sessionId);
        if (seen.get(sessionId) === record.id) continue;
        seen.set(sessionId, record.id);
        void recordInteraction(record).catch(() => {
          if (active && seen.get(sessionId) === record.id) seen.delete(sessionId);
        });
      }
      for (const sessionId of seen.keys()) {
        if (!current.has(sessionId)) seen.delete(sessionId);
      }
    };
    const offStatus = status.subscribe(sync);
    const offReset = scope.on?.('connection/reset', () => {
      // The previous RPC may have been dropped with its connection. Host ids
      // deduplicate resubmission, so retrying every visible pending item is safe.
      seen.clear();
      sync();
    });
    sync();
    return () => {
      active = false;
      offStatus?.();
      offReset?.();
    };
  }

  function currentItem(item) {
    if (!connection || notificationConnections.get(item) !== connection.generation) return;
    return store.getSnapshot().items.find(row => row.id === item.id);
  }

  async function activate(ctx, item, status) {
    const current = connection;
    const key = notificationKey(item);
    if (!currentItem(item) || actions.getSnapshot().get(key)?.pending) return;
    const { sessionId } = item;
    const target = () => notificationTarget(ctx, sessionId, ctx.sessions.list.getSnapshot(), ctx.workspaces.list.getSnapshot());
    if (status === 'loading' || target().status !== status) return;
    const setAction = value => {
      if (connection !== current || !currentItem(item)) return;
      const next = new Map(actions.getSnapshot());
      if (value) next.set(key, value);
      else next.delete(key);
      actions.set(next);
    };

    setAction({ pending: true, error: '' });
    let error = '';
    let failure = '无法打开会话';
    try {
      if (status === 'visible') {
        const selection = ctx.uiWorkspace.openSession(sessionId);
        const result = typeof selection?.then === 'function' ? await selection : selection;
        if (result === false || result?.ok === false) throw new Error(result?.error?.message || '宿主未打开会话');
        if (connection !== current) return;
        // rc.5 selects synchronously; using waits for the retained history without taking over navigation.
        await ctx.sessions.using(sessionId, { source: 'workspaceOperation', signal: current.controller.signal }, ({ binding }) => {
          const session = binding.session.getSnapshot();
          if (session.openState !== 'open' || session.removed) throw new Error(session.openError?.message || '宿主未打开会话');
        });
        if (connection !== current) return;
        if (target().status !== 'visible' || !ctx.sessions.retainInfo(sessionId).getSnapshot().retainedBy.mainView) {
          throw new Error('会话已不可用或已切换');
        }
      }
      failure = '无法标为已读';
      if (currentItem(item)?.read === false) await markRead(item.id);
    } catch (reason) {
      error = failure + '：' + errorText(reason);
    } finally {
      setAction(error ? { pending: false, error } : undefined);
    }
  }

  function startHistory(scope) {
    const service = scope.remote.session;
    const events = service?.events;
    if (typeof events !== 'function') return;
    const binding = { events: events.bind(service) };
    history.set(binding);
    return () => { if (history.getSnapshot() === binding) history.set(undefined); };
  }

  return {
    store, start, startPending, markRead, markAllRead, recordInteraction,
    allRead, actions, activate, history, startHistory
  };
}

function notificationTarget(ctx, sessionId, catalog, workspaces) {
  if (catalog.phase !== 'ready' || workspaces.phase !== 'ready') return { status: 'loading' };
  const session = catalog.ids.includes(sessionId) ? catalog.byId[sessionId] : undefined;
  if (!session || workspaces.archivedSessionIds?.includes(sessionId) || typeof ctx.uiWorkspace.openSession !== 'function' ||
      typeof ctx.sessions.using !== 'function' || typeof ctx.sessions.retainInfo !== 'function') {
    return { status: 'unavailable' };
  }
  return { status: 'visible', title: session.title || session.displayTitle || '未命名对话' };
}

function notificationPreviewText(content) {
  if (!Array.isArray(content)) return undefined;
  let text = '', budget = 4096;
  for (const block of content) {
    if (budget-- <= 0) break;
    if (block?.type !== 'text' || typeof block.text !== 'string') continue;
    text += ' ';
    for (const char of block.text) {
      if (budget-- <= 0) break;
      text += char;
    }
  }
  const normalized = text.replace(/\s+/gu, ' ').trim();
  return Array.from(normalized).slice(0, 600).join('') || undefined;
}

function notificationPreviewOf(page, seq) {
  const records = page?.records;
  if (page?.cursor !== seq || !Array.isArray(records)) return undefined;
  const tail = records.at(-1);
  const end = tail?.event;
  const turn = end?.data?.turn;
  if (tail?.type !== 'event' || end?.seq !== seq || end.type !== 'turn/end' ||
      end.data?.reason?.kind !== 'completed' || !Number.isSafeInteger(turn) || turn < 0) return undefined;

  for (let offset = 2; offset <= Math.min(records.length, 256); offset++) {
    const record = records.at(-offset);
    const event = record?.event;
    if (record?.type !== 'event' || event?.seq !== seq + 1 - offset ||
        event.type === 'turn/start' || event.type === 'turn/end') break;
    const data = event.data;
    if (event.type !== 'assistant/message' || data?.turn !== turn || data.interrupted ||
        data.message?.role !== 'assistant') continue;
    const text = notificationPreviewText(data.message.content);
    if (text !== undefined) return text;
  }
  return undefined;
}

const notificationRowKey = item => notificationConnections.get(item) + ':' + notificationKey(item);

function isCurrentNotificationTarget(ctx, source, item, key) {
  const snapshot = source.store.getSnapshot();
  return snapshot.status === 'ready' && snapshot.items.some(row => notificationRowKey(row) === key) &&
    notificationTarget(ctx, item.sessionId, ctx.sessions.list.getSnapshot(), ctx.workspaces.list.getSnapshot()).status === 'visible';
}

function useNotificationPreviews(ctx, source, list, rows, history) {
  const [previews, setPreviews] = useState(new Map());
  const active = useRef(null);
  const pending = useRef(null);

  useLayoutEffect(() => {
    if (!history || !list || typeof IntersectionObserver !== 'function') return undefined;
    let entries = new Map(), keys = new Set();
    const visible = new Set();
    const cache = new Map();
    const publish = () => setPreviews(new Map(cache));
    const isCurrent = ({ item, key }) => source.history.getSnapshot() === history &&
      isCurrentNotificationTarget(ctx, source, item, key);

    function pump() {
      if (pending.current || active.current !== scope || !visible.size) return;
      const viewport = list.getBoundingClientRect();
      for (const [node, row] of entries) {
        if (!visible.has(node) || cache.has(row.key) || !isCurrent(row)) continue;
        // 滚动可能先于观察器回调；发出下一次读取前重新检查可视范围。
        const box = node.getBoundingClientRect();
        if (box.bottom <= viewport.top || box.top >= viewport.bottom) continue;
        const controller = new AbortController();
        const { item, key } = row;
        pending.current = { scope, key, controller };
        void (async () => {
          let preview;
          try {
            const result = await history.events({
              address: { kind: 'session', sessionId: item.sessionId },
              throughSeq: item.seq,
              maxMessages: 12,
              turnWindow: { minMessages: 1, minTurns: 1 }
            }, controller.signal);
            if (result?.ok === true && !controller.signal.aborted && isCurrent(row)) {
              preview = notificationPreviewOf(result.value, item.seq);
            }
          } catch {
            // 历史接口不可用不影响收件箱或会话导航。
          } finally {
            if (active.current === scope && !controller.signal.aborted && keys.has(key) && isCurrent(row)) {
              cache.set(key, preview);
              publish();
            }
            pending.current = null;
            active.current?.pump();
          }
        })();
        return;
      }
    }

    const observer = new IntersectionObserver(changes => {
      if (active.current !== scope) return;
      for (const { target, intersectionRatio } of changes) {
        if (intersectionRatio > 0 && entries.has(target)) visible.add(target);
        else visible.delete(target);
      }
      pump();
    }, { root: list, threshold: 0.0001 });
    const scope = {
      pump,
      sync(rows) {
        const next = new Map();
        rows.forEach((row, index) => {
          const node = list.children[index];
          if (node && row.target.status === 'visible' && row.item.kind === 'completion' &&
              Number.isSafeInteger(row.item.seq)) next.set(node, row);
        });
        for (const [node, row] of entries) {
          if (next.get(node)?.key === row.key) continue;
          observer.unobserve(node);
          visible.delete(node);
        }
        for (const [node, row] of next) {
          if (entries.get(node)?.key !== row.key) observer.observe(node);
        }
        entries = next;
        keys = new Set(Array.from(entries.values(), row => row.key));
        let changed = false;
        for (const key of cache.keys()) {
          if (keys.has(key)) continue;
          cache.delete(key);
          changed = true;
        }
        if (changed) publish();
        const request = pending.current;
        if (request?.scope === scope && !keys.has(request.key)) request.controller.abort();
        pump();
      }
    };
    active.current = scope;
    return () => {
      active.current = null;
      observer.disconnect();
      if (pending.current?.scope === scope) pending.current.controller.abort();
      if (cache.size) setPreviews(new Map());
    };
  }, [ctx, source, list, history]);
  useLayoutEffect(() => { active.current?.sync(rows); }, [ctx, source, list, rows, history]);
  return previews;
}

function NotificationRow({
  ctx, source, item, target, action, preview, pinned, anchor, archive, workspaceRequests, onArchiveConfirm
}) {
  const previewId = useId();
  const row = useRef(null), mark = useRef(null), archiveTrigger = useRef(null);
  const [workspaceError, setWorkspaceError] = useState('');
  // 保留在途按钮的焦点，使 Escape 仍由局部对话框接收；activate 负责防重。
  const pending = action?.pending || undefined;
  const act = () => source.activate(ctx, item, target.status);
  const visible = target.status === 'visible';
  const status = target.status === 'loading' ? '正在加载会话…' : '会话不可用';
  const kindText = NOTIFICATION_KIND_TEXT[item.kind] ?? NOTIFICATION_KIND_TEXT.other;
  const { sessionId } = item;
  const canPin = typeof ctx.uiWorkspace.pinSession === 'function' && typeof ctx.uiWorkspace.unpinSession === 'function';
  const canArchive = archive && typeof ctx.uiWorkspace.archiveSession === 'function';

  useLayoutEffect(() => {
    if (visible) return;
    setWorkspaceError('');
    const trigger = archiveTrigger.current;
    archiveTrigger.current = null;
    // 空闲归档更新目录时，若焦点原本在被移除的归档按钮上，则移到该条的可用操作。
    if (trigger && !trigger.isConnected && trigger.ownerDocument.activeElement === trigger.ownerDocument.body) {
      (mark.current ?? anchor.current)?.focus({ preventScroll: true });
    }
  }, [visible, anchor]);

  const runWorkspaceAction = async (kind, trigger) => {
    const key = notificationRowKey(item);
    const requestKey = JSON.stringify([notificationConnections.get(item), sessionId]);
    const isCurrent = () => row.current?.isConnected && isCurrentNotificationTarget(ctx, source, item, key);
    if (workspaceRequests.has(requestKey) || !isCurrent()) return;
    workspaceRequests.add(requestKey);
    setWorkspaceError('');
    try {
      if (kind === 'archive') {
        archiveTrigger.current = trigger.ownerDocument.activeElement === trigger ? trigger : null;
        const focusTargets = [anchor.current];
        await archive.request(sessionId, focusTargets);
        const confirmation = archive.confirmation.getSnapshot();
        if (confirmation?.sessionId === sessionId && confirmation.focusTargets === focusTargets) {
          if (isCurrent()) onArchiveConfirm(confirmation);
          else archive.cancel(confirmation);
        }
      } else {
        const current = ctx.workspaces.list.getSnapshot().pinnedSessionIds?.includes(sessionId);
        const result = current ? await ctx.uiWorkspace.unpinSession(sessionId) : await ctx.uiWorkspace.pinSession(sessionId);
        if (result === false || result?.ok === false) throw result?.error || new Error('宿主未接受更改');
      }
    } catch (error) {
      if (kind === 'archive') archiveTrigger.current = null;
      if (isCurrent()) setWorkspaceError((kind === 'archive' ? '无法归档会话：' : '无法更改置顶：') + errorText(error));
    } finally {
      workspaceRequests.delete(requestKey);
    }
  };

  return h('li', { ref: row, className: 'dsc-notification-row', 'data-unread': !item.read },
    visible ? h('div', { className: 'dsc-notification-entry' },
      h('button', {
        type: 'button', className: 'dsc-notification-open', 'aria-disabled': pending, 'aria-describedby': previewId,
        'aria-label': '打开会话：' + target.title + (item.read ? '（已读）' : ''), onClick: act
      },
        h('span', { className: 'dsc-notification-title', title: target.title }, target.title),
        h('span', { className: 'dsc-notification-preview', id: previewId },
          preview ?? (item.kind === 'completion' ? '暂无消息预览' : kindText))),
      (canPin || canArchive) && h('div', { className: 'dsc-notification-row-actions' },
        canPin && h(ThreadAction, {
          label: pinned ? '取消置顶聊天' : '置顶聊天', pressed: pinned, active: true, onIntent() {},
          onClick: event => runWorkspaceAction('pin', event.currentTarget)
        }, h(PinMark, { filled: pinned })),
        canArchive && h(ThreadAction, {
          label: '归档聊天', active: true, onIntent() {}, onClick: event => runWorkspaceAction('archive', event.currentTarget)
        }, h(PrototypeIcon, { name: 'siteArchive', className: 'dsc-site-icon' }))))
      : h('div', { className: 'dsc-notification-stale' },
        h('div', { className: 'dsc-notification-line' }, h('span', null, kindText),
          h('span', { className: 'dsc-notification-time' }, relativeTime(item.time))),
        h('div', { className: 'dsc-notification-line' },
          h('span', { className: 'dsc-notification-title' }, status),
          target.status === 'unavailable' && !item.read && h('button', {
            ref: mark, type: 'button', className: 'dsc-notification-read', 'aria-disabled': pending, onClick: act
          }, '标为已读'))),
    h(ErrorLine, { text: action?.error }),
    visible && h(ErrorLine, { text: workspaceError }));
}

function NotificationPanel({
  ctx, source, snapshot, anchor, panelRef, onClose, anchorRevision, id, canReadHistory, archive, onArchiveConfirm, workspaceRequests
}) {
  const catalog = useSource(ctx.sessions.list);
  const workspaces = useSource(ctx.workspaces.list);
  const actions = useSource(source.actions);
  const allRead = useSource(source.allRead);
  const historyBinding = useSource(source.history);
  const [list, setList] = useState(null);
  const unreadCount = snapshot.items.filter(item => !item.read).length;
  const rows = useMemo(() => snapshot.items.map(item => ({
    key: notificationRowKey(item), item, target: notificationTarget(ctx, item.sessionId, catalog, workspaces)
  })), [ctx, snapshot.items, catalog, workspaces]);
  const history = canReadHistory ? historyBinding : undefined;
  const previews = useNotificationPreviews(ctx, source, list, rows, history);
  const message = snapshot.status === 'loading' ? '正在加载通知…'
    : snapshot.status === 'unavailable' ? '通知暂不可用'
    : snapshot.items.length === 0 ? '暂无通知' : null;
  return h(Popover, {
    anchor, panelRef, onClose, label: '通知', id, role: 'dialog', className: 'dsc-notification-panel',
    placement: 'bottom-end', width: 300, keyboardMode: 'dialog', localKeys: true, fitAnchorViewport: true, anchorRevision
  },
    h('div', { className: 'dsc-notification-panel__header' },
      h('h2', null, '通知'),
      h('button', {
        type: 'button',
        className: 'dsc-notification-read-all',
        disabled: snapshot.status !== 'ready' || unreadCount === 0 || allRead.pending,
        onClick: () => source.markAllRead()
      }, '全部标为已读')),
    h(ErrorLine, { text: allRead.error }),
    message ? h('p', { className: 'dsc-notification-state', role: 'status' }, message)
      : h('ul', { ref: setList, className: 'dsc-notification-list', role: 'list' },
        rows.map(({ key, item, target }) => h(NotificationRow, {
          key, ctx, source, item, target, action: actions.get(notificationKey(item)),
          preview: history ? previews.get(key) : undefined, anchor, archive, onArchiveConfirm,
          pinned: workspaces.pinnedSessionIds?.includes(item.sessionId) === true, workspaceRequests
        }))));
}

// 图片批注：图片大预览、编号点评论与手绘标注编辑器。
// 本文件由 build 拼接进 client.js 的同一 factory，复用其 React/h/hooks/createPortal；
// 不使用 JSX、ESM import/export 或新依赖。数据层、几何/格式化函数保持纯函数，
// 便于 scripts/test-image-annotations.mjs 在 VM 中直接加载本文件做功能验证。
//
// 对外接口（由宿主适配器或后续集成单接线）：
//   createImageAnnotationStore() / ImageAnnotationViewer / ImageAnnotationPill /
//   formatImageAnnotationPrompt(groups) / exportImageAnnotationImage(image, state)

/* ------------------------------- 常量 ------------------------------- */

const imageAnnotationDotSize = 30;
const imageAnnotationPopupGap = 27;
const imageAnnotationPopupMargin = 8;
const imageAnnotationPopupWidth = 294;
const imageAnnotationNewHeight = 44;
const imageAnnotationEditHeight = 120;
const imageAnnotationDragThreshold = 8;
const imageAnnotationMinZoom = 0.15;
const imageAnnotationMaxZoom = 8;
const imageAnnotationDefaultColor = '#dc2626';
const imageAnnotationColors = ['#dc2626', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7', '#ffffff', '#111111'];
const imageAnnotationWidthRanges = { pen: [1, 32], text: [8, 128], select: [1, 32], shape: [1, 32] };
const imageAnnotationShapeList = [
  { id: 'line', label: '线条' },
  { id: 'arrow', label: '箭头' },
  { id: 'rect', label: '矩形' },
  { id: 'ellipse', label: '椭圆' }
];
const imageAnnotationFrozenEmptyState = Object.freeze({ comments: Object.freeze([]), marks: Object.freeze([]) });

/* ----------------------------- 数据存储 ----------------------------- */

function imageAnnotationNormalizeState(value) {
  const source = value && typeof value === 'object' ? value : {};
  return {
    ...source,
    comments: Array.isArray(source.comments) ? source.comments.filter(item => item && typeof item === 'object') : [],
    marks: Array.isArray(source.marks) ? source.marks.filter(item => item && typeof item === 'object') : [],
    markupUndo: Array.isArray(source.markupUndo) ? source.markupUndo.filter(item => Array.isArray(item)) : [],
    markupRedo: Array.isArray(source.markupRedo) ? source.markupRedo.filter(item => Array.isArray(item)) : []
  };
}

function imageAnnotationCreateEmptyState() {
  return { comments: [], marks: [], markupUndo: [], markupRedo: [] };
}

// 每张图片按宿主提供的 key 独立保存；未写过的 key 返回同一份只读空状态。
function createImageAnnotationStore() {
  const entries = new Map();
  const listeners = [];
  const notify = () => {
    for (const listener of listeners.slice()) {
      try {
        listener();
      } catch (error) {
        console.error('[codex-style] 图片批注订阅回调失败', error);
      }
    }
  };
  return {
    get(key) {
      return entries.get(key) || imageAnnotationFrozenEmptyState;
    },
    set(key, value) {
      entries.set(key, imageAnnotationNormalizeState(value));
      notify();
    },
    clear(key) {
      if (entries.delete(key)) notify();
    },
    // 胶囊叉号只清空这张图的评论，手绘 marks 由宿主决定是否随 clear 一并处理。
    clearComments(key) {
      const current = entries.get(key);
      if (!current || !current.comments.length) return;
      entries.set(key, { ...current, comments: [] });
      notify();
    },
    subscribe(listener) {
      if (typeof listener !== 'function') return () => {};
      listeners.push(listener);
      return () => {
        const index = listeners.indexOf(listener);
        if (index >= 0) listeners.splice(index, 1);
      };
    }
  };
}

/* --------------------------- 坐标与几何 --------------------------- */

function imageAnnotationClamp01(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  if (number < 0) return 0;
  if (number > 1) return 1;
  return number;
}

function imageAnnotationNormalizePoint(x, y) {
  return { x: imageAnnotationClamp01(x), y: imageAnnotationClamp01(y) };
}

function imageAnnotationPointFromClient(rect, clientX, clientY) {
  const left = Number(rect && rect.left) || 0;
  const top = Number(rect && rect.top) || 0;
  const width = Number(rect && rect.width) > 0 ? Number(rect.width) : 1;
  const height = Number(rect && rect.height) > 0 ? Number(rect.height) : 1;
  return imageAnnotationNormalizePoint((Number(clientX) - left) / width, (Number(clientY) - top) / height);
}

// 按下到抬起位移超过 8 个事件坐标像素视为拖动，不落点。
function imageAnnotationPointerMoved(start, event) {
  if (!start || !event) return false;
  const dx = Number(event.clientX) - Number(start.x);
  const dy = Number(event.clientY) - Number(start.y);
  return Math.sqrt(dx * dx + dy * dy) > imageAnnotationDragThreshold;
}

// 弹层定位：与点中心间距 27px（不是点边缘 + 27），避边 8px，优先右、左，再下、上。
function imageAnnotationPlacePopup(dot, size, viewport, options) {
  const gap = options && Number.isFinite(options.gap) ? options.gap : imageAnnotationPopupGap;
  const margin = options && Number.isFinite(options.margin) ? options.margin : imageAnnotationPopupMargin;
  const viewWidth = Math.max(0, Number(viewport && viewport.width) || 0);
  const viewHeight = Math.max(0, Number(viewport && viewport.height) || 0);
  const width = Math.max(0, Number(size && size.width) || 0);
  const height = Math.max(0, Number(size && size.height) || 0);
  const dotLeft = Number(dot && dot.left) || 0;
  const dotTop = Number(dot && dot.top) || 0;
  const dotWidth = Number(dot && dot.width) || 0;
  const dotHeight = Number(dot && dot.height) || 0;
  const centerX = dotLeft + dotWidth / 2;
  const centerY = dotTop + dotHeight / 2;
  const maxLeft = Math.max(margin, viewWidth - margin - width);
  const maxTop = Math.max(margin, viewHeight - margin - height);
  const clamp = (value, low, high) => Math.min(Math.max(value, low), high);
  const candidates = [
    { side: 'right', left: centerX + gap, top: centerY - height / 2 },
    { side: 'left', left: centerX - gap - width, top: centerY - height / 2 },
    { side: 'bottom', left: centerX - width / 2, top: centerY + gap },
    { side: 'top', left: centerX - width / 2, top: centerY - gap - height }
  ];
  const fits = candidate => candidate.left >= margin && candidate.left <= maxLeft && candidate.top >= margin && candidate.top <= maxTop;
  const picked = candidates.find(fits) || candidates[0];
  return {
    side: picked.side,
    left: clamp(picked.left, margin, maxLeft),
    top: clamp(picked.top, margin, maxTop)
  };
}

function imageAnnotationClampDrag(startRect, deltaX, deltaY, viewport, margin) {
  const safeMargin = Number.isFinite(margin) ? margin : imageAnnotationPopupMargin;
  const viewWidth = Math.max(0, Number(viewport && viewport.width) || 0);
  const viewHeight = Math.max(0, Number(viewport && viewport.height) || 0);
  let x = Number(deltaX) || 0;
  let y = Number(deltaY) || 0;
  const left = (Number(startRect && startRect.left) || 0) + x;
  const top = (Number(startRect && startRect.top) || 0) + y;
  const width = Number(startRect && startRect.width) || 0;
  const height = Number(startRect && startRect.height) || 0;
  if (viewWidth > 0) {
    if (left < safeMargin) x += safeMargin - left;
    else if (left + width > viewWidth - safeMargin) x -= left + width - (viewWidth - safeMargin);
  }
  if (viewHeight > 0) {
    if (top < safeMargin) y += safeMargin - top;
    else if (top + height > viewHeight - safeMargin) y -= top + height - (viewHeight - safeMargin);
  }
  return { x, y };
}

/* ----------------------------- 评论操作 ----------------------------- */

let imageAnnotationIdSeed = 0;

function imageAnnotationNextId(prefix) {
  imageAnnotationIdSeed += 1;
  return String(prefix || 'item') + '-' + Date.now().toString(36) + '-' + imageAnnotationIdSeed.toString(36);
}

function imageAnnotationNormalizedText(text) {
  return typeof text === 'string' ? text.trim() : '';
}

function imageAnnotationAddComment(state, input) {
  const base = imageAnnotationNormalizeState(state);
  const text = imageAnnotationNormalizedText(input && input.text);
  if (!text) return { ...base, comments: base.comments.slice() };
  const point = imageAnnotationNormalizePoint(input && input.x, input && input.y);
  const comment = {
    id: input && input.id ? input.id : imageAnnotationNextId('comment'),
    text,
    x: point.x,
    y: point.y
  };
  return { ...base, comments: base.comments.concat(comment) };
}

function imageAnnotationUpdateComment(state, id, text) {
  const base = imageAnnotationNormalizeState(state);
  const next = imageAnnotationNormalizedText(text);
  if (!next) return { ...base, comments: base.comments.slice() };
  return { ...base, comments: base.comments.map(comment => comment.id === id ? { ...comment, text: next } : comment) };
}

function imageAnnotationRemoveComment(state, id) {
  const base = imageAnnotationNormalizeState(state);
  return { ...base, comments: base.comments.filter(comment => comment.id !== id) };
}

function imageAnnotationCommentNumber(state, id) {
  const comments = Array.isArray(state && state.comments) ? state.comments : [];
  return comments.findIndex(comment => comment.id === id) + 1;
}

/* ----------------------------- 手绘操作 ----------------------------- */

function imageAnnotationCommitMarks(state, marks) {
  const base = imageAnnotationNormalizeState(state);
  const undo = base.markupUndo.concat([base.marks]).slice(-80);
  return { ...base, marks: Array.isArray(marks) ? marks : [], markupUndo: undo, markupRedo: [] };
}

function imageAnnotationAddMark(state, mark) {
  if (!mark || typeof mark !== 'object') return imageAnnotationNormalizeState(state);
  const base = imageAnnotationNormalizeState(state);
  const nextMark = mark.id ? mark : { ...mark, id: imageAnnotationNextId('mark') };
  return imageAnnotationCommitMarks(base, base.marks.concat([nextMark]));
}

function imageAnnotationReplaceMark(state, id, patch) {
  const base = imageAnnotationNormalizeState(state);
  const marks = base.marks.map(mark => mark.id === id ? { ...mark, ...(patch || {}) } : mark);
  return imageAnnotationCommitMarks(base, marks);
}

function imageAnnotationMoveMark(state, id, deltaX, deltaY) {
  const base = imageAnnotationNormalizeState(state);
  const dx = Number(deltaX) || 0;
  const dy = Number(deltaY) || 0;
  if (!dx && !dy) return base;
  const marks = base.marks.map(mark => {
    if (mark.id !== id) return mark;
    if (mark.type === 'stroke' && Array.isArray(mark.points)) {
      return { ...mark, points: mark.points.map(point => ({ x: point.x + dx, y: point.y + dy })) };
    }
    if (mark.type === 'text') return { ...mark, x: mark.x + dx, y: mark.y + dy };
    if (typeof mark.x1 === 'number') return { ...mark, x1: mark.x1 + dx, y1: mark.y1 + dy, x2: mark.x2 + dx, y2: mark.y2 + dy };
    return mark;
  });
  return imageAnnotationCommitMarks(base, marks);
}

function imageAnnotationRemoveMark(state, id) {
  const base = imageAnnotationNormalizeState(state);
  return imageAnnotationCommitMarks(base, base.marks.filter(mark => mark.id !== id));
}

function imageAnnotationUndoMarkup(state) {
  const base = imageAnnotationNormalizeState(state);
  if (!base.markupUndo.length) return base;
  const previous = base.markupUndo[base.markupUndo.length - 1];
  return {
    ...base,
    marks: previous.slice(),
    markupUndo: base.markupUndo.slice(0, -1),
    markupRedo: base.markupRedo.concat([base.marks.slice()])
  };
}

function imageAnnotationRedoMarkup(state) {
  const base = imageAnnotationNormalizeState(state);
  if (!base.markupRedo.length) return base;
  const next = base.markupRedo[base.markupRedo.length - 1];
  return {
    ...base,
    marks: next.slice(),
    markupRedo: base.markupRedo.slice(0, -1),
    markupUndo: base.markupUndo.concat([base.marks.slice()])
  };
}

function imageAnnotationMarkBounds(mark) {
  if (!mark || typeof mark !== 'object') return null;
  if (mark.type === 'stroke' && Array.isArray(mark.points) && mark.points.length) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const point of mark.points) {
      if (point.x < minX) minX = point.x;
      if (point.y < minY) minY = point.y;
      if (point.x > maxX) maxX = point.x;
      if (point.y > maxY) maxY = point.y;
    }
    return { x1: minX, y1: minY, x2: maxX, y2: maxY };
  }
  if (mark.type === 'text') {
    const size = Number(mark.size) || 0.03;
    return { x1: mark.x, y1: mark.y, x2: mark.x + Math.max(0.04, (String(mark.text || '').length || 1) * size * 0.55), y2: mark.y + size * 1.2 };
  }
  if (typeof mark.x1 === 'number') {
    return { x1: Math.min(mark.x1, mark.x2), y1: Math.min(mark.y1, mark.y2), x2: Math.max(mark.x1, mark.x2), y2: Math.max(mark.y1, mark.y2) };
  }
  return null;
}

/* --------------------------- 发送层格式化 --------------------------- */

function imageAnnotationPercent(value) {
  const percent = Math.round(imageAnnotationClamp01(value) * 1000) / 10;
  return String(percent);
}

// groups: [{imageNumber, name, comments:[{text,x,y}]}] -> "Image 1:\n1. (x: 25%, y: 40%) ..."
// 只供发送层使用；UI 不显示这段文字。
function formatImageAnnotationPrompt(groups) {
  const rows = [];
  const list = Array.isArray(groups) ? groups : [];
  for (let index = 0; index < list.length; index += 1) {
    const group = list[index];
    const comments = Array.isArray(group && group.comments) ? group.comments : [];
    const usable = comments.filter(comment => imageAnnotationNormalizedText(comment && comment.text));
    if (!usable.length) continue;
    const rawNumber = Number(group && group.imageNumber);
    const imageNumber = Number.isFinite(rawNumber) && rawNumber > 0 ? Math.round(rawNumber) : index + 1;
    const lines = ['Image ' + imageNumber + ':'];
    usable.forEach((comment, commentIndex) => {
      lines.push((commentIndex + 1) + '. (x: ' + imageAnnotationPercent(comment.x) + '%, y: ' + imageAnnotationPercent(comment.y) + '%) ' + imageAnnotationNormalizedText(comment.text));
    });
    rows.push(lines.join('\n'));
  }
  return rows.join('\n\n');
}

/* ----------------------------- 图片导出 ----------------------------- */

function imageAnnotationLoadImage(src) {
  return new Promise((resolve, reject) => {
    if (typeof Image !== 'function') {
      reject(new Error('当前环境不支持图片导出'));
      return;
    }
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('图片加载失败'));
    if (String(src || '').indexOf('data:') !== 0 && String(src || '').indexOf('blob:') !== 0) image.crossOrigin = 'anonymous';
    image.src = src || '';
  });
}

// 只有手绘 marks 会被合成到原图；普通点评论永远不烧进图片。
function imageAnnotationDrawMarks(context, marks, width, height) {
  if (!context || !Array.isArray(marks)) return;
  context.save();
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const mark of marks) {
    if (!mark || typeof mark !== 'object') continue;
    const ratio = Number(mark.width) || 0;
    const lineWidth = Math.max(1, ratio * width);
    const color = typeof mark.color === 'string' && mark.color ? mark.color : imageAnnotationDefaultColor;
    if (mark.type === 'stroke' && Array.isArray(mark.points) && mark.points.length > 1) {
      context.strokeStyle = color;
      context.lineWidth = lineWidth;
      context.beginPath();
      mark.points.forEach((point, index) => {
        const px = point.x * width;
        const py = point.y * height;
        if (index === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      });
      context.stroke();
    } else if (mark.type === 'text' && mark.text) {
      const fontSize = Math.max(1, (Number(mark.size) || 0.03) * width);
      context.fillStyle = color;
      context.font = '600 ' + Math.round(fontSize) + 'px "Segoe UI", "Microsoft YaHei", sans-serif';
      context.textBaseline = 'top';
      context.fillText(String(mark.text), mark.x * width, mark.y * height);
    } else if (typeof mark.x1 === 'number' && typeof mark.x2 === 'number') {
      const x1 = mark.x1 * width, y1 = mark.y1 * height, x2 = mark.x2 * width, y2 = mark.y2 * height;
      context.strokeStyle = color;
      context.fillStyle = color;
      context.lineWidth = lineWidth;
      if (mark.type === 'rect') {
        context.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
      } else if (mark.type === 'ellipse') {
        context.beginPath();
        context.ellipse((x1 + x2) / 2, (y1 + y2) / 2, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2, 0, 0, Math.PI * 2);
        context.stroke();
      } else {
        context.beginPath();
        context.moveTo(x1, y1);
        context.lineTo(x2, y2);
        context.stroke();
        if (mark.type === 'arrow') {
          const angle = Math.atan2(y2 - y1, x2 - x1);
          const head = Math.max(8, lineWidth * 3.2);
          context.beginPath();
          context.moveTo(x2, y2);
          context.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
          context.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
          context.closePath();
          context.fill();
        }
      }
    }
  }
  context.restore();
}

function imageAnnotationCanvasBlob(image, marks) {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
      reject(new Error('当前环境不支持画布导出'));
      return;
    }
    const width = Number(image && (image.naturalWidth || image.width)) || 0;
    const height = Number(image && (image.naturalHeight || image.height)) || 0;
    if (!width || !height) {
      reject(new Error('图片尺寸未知'));
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    if (!context) {
      reject(new Error('无法创建画布'));
      return;
    }
    context.drawImage(image, 0, 0, width, height);
    imageAnnotationDrawMarks(context, marks, width, height);
    if (typeof canvas.toBlob !== 'function') {
      reject(new Error('当前环境不支持导出 Blob'));
      return;
    }
    canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error('图片导出失败'));
    }, 'image/png');
  });
}

function exportImageAnnotationImage(image, state) {
  const marks = Array.isArray(state && state.marks) ? state.marks : [];
  const src = image && image.src;
  if (!marks.length && typeof fetch === 'function' && src) {
    return fetch(src).then(response => {
      if (!response || (typeof response.ok === 'boolean' && !response.ok)) throw new Error('图片下载失败');
      return response.blob();
    }).catch(() => imageAnnotationLoadImage(src).then(loaded => imageAnnotationCanvasBlob(loaded, [])));
  }
  return imageAnnotationLoadImage(src).then(loaded => imageAnnotationCanvasBlob(loaded, marks));
}

/* ------------------------------- 图标 ------------------------------- */

function imageAnnotationIcon(name, size) {
  const dimension = Number(size) > 0 ? Number(size) : 20;
  const common = {
    viewBox: '0 0 24 24',
    width: dimension,
    height: dimension,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
    focusable: 'false'
  };
  const paths = {
    close: ['M6 6l12 12', 'M18 6L6 18'],
    download: ['M12 4v11', 'M7 11l5 5 5-5', 'M5 20h14'],
    fit: ['M4 9V4h5', 'M20 9V4h-5', 'M4 15v5h5', 'M20 15v5h-5'],
    chevron: ['m7 10 5 5 5-5'],
    prev: ['m15 5-7 7 7 7'],
    next: ['m9 5 7 7-7 7'],
    select: ['M5 3l14 8-6 1.4L10.5 19 5 3Z'],
    pen: ['M4 20l4-1L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z', 'M13 7l4 4'],
    text: ['M5 6V4h14v2', 'M12 4v16', 'M8 20h8'],
    eraser: ['M9 20H4l-1.5-4L14 4.5l5.5 5.5L11 18.5', 'M10 20h10'],
    undo: ['M9 14 4 9l5-5', 'M4 9h9a6 6 0 0 1 0 12h-2'],
    redo: ['m15 14 5-5-5-5', 'M20 9h-9a6 6 0 0 0 0 12h2'],
    trash: ['M4 7h16', 'M9 7V4h6v3', 'M6 7l1 13h10l1-13'],
    arrowUp: ['M12 19V5', 'm6 11 6-6 6 6'],
    comment: ['M4 5h16v11H9l-5 4V5Z'],
    rect: ['M4 6h16v12H4z'],
    ellipse: ['M12 5c4.4 0 8 3.1 8 7s-3.6 7-8 7-8-3.1-8-7 3.6-7 8-7Z'],
    arrow: ['M4 20 20 4', 'M20 4h-6', 'M20 4v6'],
    line: ['M4 20 20 4'],
    grip: ['M9 6h.01', 'M15 6h.01', 'M9 12h.01', 'M15 12h.01', 'M9 18h.01', 'M15 18h.01']
  };
  const shape = paths[name] || paths.comment;
  return h('svg', common, shape.map((d, index) => h('path', { key: index, d })));
}

/* --------------------------- 小工具与常量 --------------------------- */

function imageAnnotationErrorText(error) {
  return (error && error.message) || String(error || '');
}

function imageAnnotationIsTextInput(target) {
  if (!target || typeof target !== 'object') return false;
  const tag = String(target.tagName || '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable === true;
}

function imageAnnotationViewportSize() {
  if (typeof window === 'undefined') return { width: 1280, height: 800 };
  return { width: Number(window.innerWidth) || 1280, height: Number(window.innerHeight) || 800 };
}

function imageAnnotationFitBox(natural, viewport) {
  const width = Math.max(0, Number(natural && natural.width) || 0);
  const height = Math.max(0, Number(natural && natural.height) || 0);
  const viewWidth = Math.max(0, Number(viewport && viewport.width) || 0);
  const viewHeight = Math.max(0, Number(viewport && viewport.height) || 0);
  const horizontalPadding = Math.min(160, Math.max(24, viewWidth * 0.12));
  const verticalPadding = Math.min(240, Math.max(132, viewHeight * 0.22));
  const availableWidth = Math.max(48, viewWidth - horizontalPadding * 2);
  const availableHeight = Math.max(48, viewHeight - verticalPadding);
  if (!width || !height) return { width: 0, height: 0, scale: 0 };
  const scale = Math.min(availableWidth / width, availableHeight / height);
  return { width: width * scale, height: height * scale, scale };
}

function imageAnnotationMarkStrokeWidth(mark, baseWidth) {
  return Math.max(0.5, (Number(mark && mark.width) || 0.004) * Math.max(1, baseWidth));
}

/* --------------------------- 评论弹层组件 --------------------------- */

// 纯展示组件（不持有 hooks），输入焦点由 Viewer 通过 inputRef 转交。
function imageAnnotationCommentPopup(props) {
  const draft = props.draft;
  const edit = draft.kind === 'edit';
  const canSave = imageAnnotationNormalizedText(draft.text).length > 0;
  const inputProps = {
    ref: props.inputRef,
    className: 'dsc-ia-popup-input',
    value: draft.text,
    placeholder: '添加评论…',
    'aria-label': edit ? '编辑批注内容' : '批注内容',
    onChange: event => props.onChange(event.target.value),
    onKeyDown: event => {
      if (event.key !== 'Tab') event.stopPropagation();
      if (event.key === 'Escape') {
        event.preventDefault();
        props.onCancel();
        return;
      }
      if (edit) {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
          event.preventDefault();
          if (canSave) props.onSave();
        }
        return;
      }
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        if (canSave) props.onSave();
      }
    }
  };
  return h('div', {
    className: 'dsc-ia-popup ' + (edit ? 'is-edit' : 'is-new') + (props.positioned ? '' : ' is-unpositioned'),
    style: props.position ? { left: props.position.left + 'px', top: props.position.top + 'px' } : undefined,
    role: 'dialog',
    'aria-label': edit ? '编辑批注' : '添加批注',
    'aria-modal': false,
    onPointerDown: event => event.stopPropagation(),
    onClick: event => event.stopPropagation()
  },
    edit
      ? h('textarea', { ...inputProps, rows: 2, className: 'dsc-ia-popup-input dsc-ia-popup-textarea' })
      : h('input', { ...inputProps, type: 'text', autoComplete: 'off', spellCheck: false }),
    edit
      ? h('div', { className: 'dsc-ia-popup-actions' },
        h('button', {
          type: 'button',
          className: 'dsc-ia-popup-trash',
          'aria-label': '删除这条批注',
          title: '删除这条批注',
          onClick: () => props.onDelete()
        }, imageAnnotationIcon('trash', 18)),
        h('div', { className: 'dsc-ia-popup-buttons' },
          h('button', { type: 'button', className: 'dsc-ia-popup-cancel', onClick: () => props.onCancel() }, '取消'),
          h('button', {
            type: 'button',
            className: 'dsc-ia-popup-save',
            disabled: !canSave,
            'aria-disabled': canSave ? undefined : 'true',
            onClick: () => { if (canSave) props.onSave(); }
          }, '保存')))
      : canSave
        ? h('button', {
          type: 'button',
          className: 'dsc-ia-popup-send',
          'aria-label': '保存这条批注',
          title: '保存这条批注',
          onClick: () => props.onSave()
        }, imageAnnotationIcon('arrowUp', 16))
        : null
  );
}

/* --------------------------- 工具条组件 --------------------------- */

function imageAnnotationMarkupToolbar(props) {
  const toolButton = (id, icon, label) => h('button', {
    key: id,
    type: 'button',
    className: 'dsc-ia-tool' + (props.tool === id ? ' is-active' : ''),
    'aria-label': label,
    title: label,
    'aria-pressed': props.tool === id,
    onClick: () => props.onTool(id)
  }, imageAnnotationIcon(icon, 20));
  const shapeMenu = props.shapeMenuOpen ? h('div', { className: 'dsc-ia-menu dsc-ia-shape-menu', role: 'menu', 'aria-label': '选择形状' },
    imageAnnotationShapeList.map(shape => h('button', {
      key: shape.id,
      type: 'button',
      role: 'menuitemradio',
      'aria-checked': props.shape === shape.id && props.tool === 'shape',
      className: 'dsc-ia-menu-item' + (props.shape === shape.id ? ' is-active' : ''),
      title: shape.label,
      onClick: () => props.onShape(shape.id)
    }, imageAnnotationIcon(shape.id, 18), h('span', null, shape.label)))) : null;
  const colorMenu = props.colorMenuOpen ? h('div', { className: 'dsc-ia-menu dsc-ia-color-menu', role: 'menu', 'aria-label': '选择标注颜色' },
    imageAnnotationColors.map(color => h('button', {
      key: color,
      type: 'button',
      role: 'menuitemradio',
      'aria-checked': props.color === color,
      'aria-label': '颜色 ' + color,
      title: color,
      className: 'dsc-ia-color-swatch' + (props.color === color ? ' is-active' : ''),
      style: { background: color },
      onClick: () => props.onColor(color)
    }))) : null;
  const shapeIcon = props.shape === 'ellipse' ? 'ellipse' : props.shape === 'arrow' ? 'arrow' : props.shape === 'line' ? 'line' : 'rect';
  return h('div', {
    className: 'dsc-ia-markup-toolbar',
    role: 'toolbar',
    'aria-label': '手绘标注工具'
  },
    h('button', {
      type: 'button',
      className: 'dsc-ia-grip',
      'data-drag-handle': 'true',
      'aria-label': '拖动标注工具条',
      title: '拖动标注工具条',
      onPointerDown: event => { event.stopPropagation(); props.onDragStart(event); }
    }, imageAnnotationIcon('grip', 16)),
    toolButton('select', 'select', '选择'),
    toolButton('pen', 'pen', '画笔'),
    toolButton('text', 'text', '文字'),
    h('div', { className: 'dsc-ia-tool-wrap' },
      h('button', {
        type: 'button',
        className: 'dsc-ia-tool' + (props.tool === 'shape' ? ' is-active' : ''),
        'aria-label': '形状',
        title: '形状',
        'aria-pressed': props.tool === 'shape',
        'aria-expanded': !!props.shapeMenuOpen,
        onClick: () => props.onTool('shape')
      }, imageAnnotationIcon(shapeIcon, 20)),
      shapeMenu),
    h('div', { className: 'dsc-ia-tool-wrap' },
      h('button', {
        type: 'button',
        className: 'dsc-ia-tool dsc-ia-tool-color',
        'aria-label': '标注颜色',
        title: '标注颜色',
        'aria-expanded': !!props.colorMenuOpen,
        onClick: () => props.onColorMenu()
      }, h('span', { className: 'dsc-ia-color-dot', style: { background: props.color } })),
      colorMenu),
    toolButton('eraser', 'eraser', '橡皮'),
    h('span', { className: 'dsc-ia-divider', 'aria-hidden': true }),
    h('button', {
      type: 'button',
      className: 'dsc-ia-tool',
      'aria-label': '撤销',
      title: '撤销',
      disabled: !props.canUndo,
      onClick: () => props.onUndo()
    }, imageAnnotationIcon('undo', 20)),
    h('button', {
      type: 'button',
      className: 'dsc-ia-tool',
      'aria-label': '重做',
      title: '重做',
      disabled: !props.canRedo,
      onClick: () => props.onRedo()
    }, imageAnnotationIcon('redo', 20)),
    h('span', { className: 'dsc-ia-divider', 'aria-hidden': true }),
    h('button', {
      type: 'button',
      className: 'dsc-ia-tool',
      'aria-label': '关闭标注',
      title: '关闭标注',
      onClick: () => props.onClose()
    }, imageAnnotationIcon('close', 20))
  );
}

function imageAnnotationSizeSlider(props) {
  const range = props.range;
  const min = range[0];
  const max = range[1];
  const value = Math.min(max, Math.max(min, Number(props.value) || min));
  const ratio = max > min ? (value - min) / (max - min) : 0;
  const sliderHeight = 192;
  const thumbSize = 16;
  return h('div', {
    className: 'dsc-ia-size-slider' + (props.dragging ? ' is-dragging' : ''),
    role: 'slider',
    tabIndex: 0,
    'aria-label': props.label || '笔宽',
    'aria-valuemin': min,
    'aria-valuemax': max,
    'aria-valuenow': value,
    'aria-valuetext': value + 'px',
    onPointerDown: event => { event.preventDefault(); if (typeof event.currentTarget.focus === 'function') event.currentTarget.focus({ preventScroll: true }); props.onDown(event); },
    onPointerMove: props.onMove,
    onPointerUp: props.onUp,
    onPointerCancel: props.onUp,
    onKeyDown: event => {
      const step = event.shiftKey ? 5 : 1;
      if (event.key === 'ArrowUp' || event.key === 'ArrowRight') { event.preventDefault(); props.onChange(Math.min(max, value + step)); }
      else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') { event.preventDefault(); props.onChange(Math.max(min, value - step)); }
      else if (event.key === 'Home') { event.preventDefault(); props.onChange(min); }
      else if (event.key === 'End') { event.preventDefault(); props.onChange(max); }
    }
  },
    h('div', { className: 'dsc-ia-size-rail', 'aria-hidden': true }),
    h('div', {
      className: 'dsc-ia-size-thumb',
      'aria-hidden': true,
      style: { top: (sliderHeight - thumbSize / 2 - ratio * (sliderHeight - thumbSize)) + 'px' }
    })
  );
}

/* --------------------------- 图片旁胶囊 --------------------------- */

function ImageAnnotationPill(props) {
  const count = Math.max(0, Math.floor(Number(props && props.count) || 0));
  if (!count) return null;
  const onOpen = typeof props.onOpen === 'function' ? props.onOpen : null;
  const onClear = typeof props.onClear === 'function' ? props.onClear : null;
  return h('span', { className: 'dsc-ia-pill' },
    h('button', {
      type: 'button',
      className: 'dsc-ia-pill-open',
      title: '查看图片批注',
      'aria-label': '查看图片批注（' + count + ' 条）',
      onClick: event => { event.stopPropagation(); if (onOpen) onOpen(); }
    },
      imageAnnotationIcon('comment', 14),
      h('span', { className: 'dsc-ia-pill-count' }, count + ' 条批注')),
    h('button', {
      type: 'button',
      className: 'dsc-ia-pill-clear',
      title: '清除这张图片的全部批注',
      'aria-label': '清除这张图片的 ' + count + ' 条批注',
      onClick: event => { event.stopPropagation(); if (onClear) onClear(); }
    }, imageAnnotationIcon('close', 12))
  );
}

/* ----------------------------- 主编辑器 ----------------------------- */

function ImageAnnotationViewer(props) {
  const images = Array.isArray(props && props.images) ? props.images.filter(item => item && item.key !== undefined) : [];
  const initialIndex = Number.isFinite(Number(props && props.initialIndex)) ? Math.round(Number(props.initialIndex)) : 0;
  const [index, setIndex] = useState(() => Math.min(Math.max(0, initialIndex), Math.max(0, images.length - 1)));
  const [mode, setMode] = useState('preview');
  const [revision, setRevision] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [viewport, setViewport] = useState(() => imageAnnotationViewportSize());
  const [natural, setNatural] = useState(() => {
    const first = images[Math.min(Math.max(0, initialIndex), Math.max(0, images.length - 1))];
    return { width: Math.max(0, Number(first && first.width) || 0), height: Math.max(0, Number(first && first.height) || 0) };
  });
  const [panning, setPanning] = useState(false);
  const [draft, setDraft] = useState(null);
  const [popupPosition, setPopupPosition] = useState(null);
  const [commentCursor, setCommentCursor] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false);
  const [markupTool, setMarkupTool] = useState('pen');
  const [markupColor, setMarkupColor] = useState(imageAnnotationDefaultColor);
  const [markupWidth, setMarkupWidth] = useState(4);
  const [markupTextSize, setMarkupTextSize] = useState(24);
  const [markupShape, setMarkupShape] = useState('rect');
  const [shapeMenuOpen, setShapeMenuOpen] = useState(false);
  const [colorMenuOpen, setColorMenuOpen] = useState(false);
  const [selectedMarkId, setSelectedMarkId] = useState(null);
  const [drawing, setDrawing] = useState(null);
  const [markDrag, setMarkDrag] = useState(null);
  const [textDraft, setTextDraft] = useState(null);
  const [textPosition, setTextPosition] = useState(null);
  const [sliderDrag, setSliderDrag] = useState(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const rootRef = useRef(null);
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const inputRef = useRef(null);
  const keyHandlerRef = useRef(null);
  const focusedDraftRef = useRef(null);
  const toolbarRef = useRef(null);
  const bottomRef = useRef(null);
  const markupToolbarRef = useRef(null);
  const fallbackStoreRef = useRef(null);
  if (!fallbackStoreRef.current) fallbackStoreRef.current = createImageAnnotationStore();
  const store = props && props.store && typeof props.store.get === 'function' ? props.store : fallbackStoreRef.current;
  const activeImage = images[index] || null;
  const activeMenuTarget = activeImage && typeof props.contextMenuTarget === 'function'
    ? props.contextMenuTarget(activeImage)
    : undefined;
  const activeMenuProps = props.contextMenuProps && typeof props.contextMenuProps.getTriggerProps === 'function'
    ? props.contextMenuProps.getTriggerProps(activeMenuTarget)
    : {};
  const activeKey = activeImage ? activeImage.key : undefined;
  const activeKeyRef = useRef(activeKey);
  activeKeyRef.current = activeKey;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const textDraftRef = useRef(textDraft);
  textDraftRef.current = textDraft;
  const drawingRef = useRef(drawing);
  drawingRef.current = drawing;
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const panRef = useRef(pan);
  panRef.current = pan;
  const stagePointerRef = useRef(null);
  const markupPointerRef = useRef(null);
  const markDragRef = useRef(null);
  const sliderRef = useRef(null);
  const sliderDragRef = useRef(false);
  const toolbarDragRef = useRef(null);
  const savingRef = useRef(false);
  const previousFocusRef = useRef(null);

  const state = store.get(activeKey);
  const comments = Array.isArray(state && state.comments) ? state.comments : [];
  const marks = Array.isArray(state && state.marks) ? state.marks : [];
  const canUndo = Array.isArray(state && state.markupUndo) && state.markupUndo.length > 0;
  const canRedo = Array.isArray(state && state.markupRedo) && state.markupRedo.length > 0;

  const bump = () => setRevision(value => value + 1);

  useEffect(() => {
    if (!store || typeof store.subscribe !== 'function') return undefined;
    return store.subscribe(() => bump());
  }, [store]);

  useEffect(() => {
    const handleResize = () => setViewport(imageAnnotationViewportSize());
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('resize', handleResize);
      return () => window.removeEventListener('resize', handleResize);
    }
    return undefined;
  }, []);

  useEffect(() => {
    setNatural({ width: Math.max(0, Number(activeImage && activeImage.width) || 0), height: Math.max(0, Number(activeImage && activeImage.height) || 0) });
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setSelectedMarkId(null);
    setDrawing(null);
    setTextDraft(null);
    setCommentCursor(null);
    setDraft(null);
    setPopupPosition(null);
  }, [activeKey]);

  useEffect(() => {
    const node = stageRef.current;
    if (!node || typeof node.addEventListener !== 'function') return undefined;
    const handleWheel = event => {
      event.preventDefault();
      const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
      setZoom(current => Math.min(imageAnnotationMaxZoom, Math.max(imageAnnotationMinZoom, current * factor)));
    };
    node.addEventListener('wheel', handleWheel, { passive: false });
    return () => node.removeEventListener('wheel', handleWheel);
  }, []);

  useLayoutEffect(() => {
    previousFocusRef.current = typeof document !== 'undefined' ? document.activeElement : null;
    const node = rootRef.current;
    if (node && typeof node.focus === 'function') node.focus({ preventScroll: true });
    return () => {
      const previous = previousFocusRef.current;
      if (previous && typeof previous.focus === 'function' && previous.isConnected !== false) previous.focus({ preventScroll: true });
    };
  }, []);

  // 点击图片后浏览器可能把焦点移到 body；此时 root 的合成事件收不到按键。
  // 用 document 兜底处理“焦点在对话框外”的 Esc/快捷键，并把 Tab 拉回对话框。
  useEffect(() => {
    if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return undefined;
    const listener = event => {
      const root = rootRef.current;
      const inside = !!(root && typeof root.contains === 'function' && root.contains(event.target));
      if (!inside && event.key === 'Tab') {
        event.preventDefault();
        if (root && typeof root.focus === 'function') root.focus({ preventScroll: true });
        return;
      }
      if (inside) return;
      const handler = keyHandlerRef.current;
      if (typeof handler === 'function') handler(event);
    };
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);

  // 弹层位置：点中心间隔 27px、避边 8px；缩放、平移、切图与窗口变化都重新定位。
  useLayoutEffect(() => {
    const target = draft || textDraft;
    if (!target) { setPopupPosition(null); setTextPosition(null); return; }
    const node = canvasRef.current;
    if (!node || typeof node.getBoundingClientRect !== 'function') return;
    const rect = node.getBoundingClientRect();
    const dotRect = {
      left: rect.left + target.x * rect.width - imageAnnotationDotSize / 2,
      top: rect.top + target.y * rect.height - imageAnnotationDotSize / 2,
      width: imageAnnotationDotSize,
      height: imageAnnotationDotSize
    };
    if (draft) {
      const edit = draft.kind === 'edit';
      setPopupPosition(imageAnnotationPlacePopup(dotRect, { width: imageAnnotationPopupWidth, height: edit ? imageAnnotationEditHeight : imageAnnotationNewHeight }, imageAnnotationViewportSize()));
    }
    if (textDraft) {
      setTextPosition(imageAnnotationPlacePopup(dotRect, { width: 240, height: 38 }, imageAnnotationViewportSize()));
    }
  }, [draft, textDraft, zoom, pan, index, viewport.width, viewport.height, revision]);

  // 定位就绪前弹层 visibility:hidden，focus() 不会生效；等位置写入后再聚焦一次。
  // 用草稿标识去重，文本变化重新定位不会重复聚焦或跳光标。
  useLayoutEffect(() => {
    const active = draft
      ? 'draft:' + draft.kind + ':' + (draft.kind === 'edit' ? draft.id : draft.x + ',' + draft.y)
      : textDraft
        ? 'text:' + (textDraft.id || textDraft.x + ',' + textDraft.y)
        : null;
    if (!active) {
      focusedDraftRef.current = null;
      return;
    }
    if (focusedDraftRef.current === active) return;
    if (draft && !popupPosition) return;
    if (textDraft && !textPosition) return;
    const node = inputRef.current;
    if (!node || typeof node.focus !== 'function') return;
    node.focus({ preventScroll: true });
    if (typeof node.setSelectionRange === 'function' && typeof node.value === 'string') {
      const end = node.value.length;
      node.setSelectionRange(end, end);
    }
    focusedDraftRef.current = active;
  }, [
    draft ? draft.kind + ':' + (draft.kind === 'edit' ? draft.id : draft.x + ',' + draft.y) : null,
    textDraft ? 'text:' + (textDraft.id || textDraft.x + ',' + textDraft.y) : null,
    popupPosition,
    textPosition
  ]);

  const naturalWidth = natural.width;
  const naturalHeight = natural.height;
  const fit = imageAnnotationFitBox({ width: naturalWidth, height: naturalHeight }, viewport);
  const baseWidth = fit.width;
  const baseHeight = fit.height;
  const imageName = (activeImage && (activeImage.name || activeImage.src)) || '图片';

  // 在打开草稿的同一事件里先算好位置，使弹层首帧即定位就绪，focus 才能生效。
  const measurePopupPosition = (target, isText) => {
    const node = canvasRef.current;
    if (!node || typeof node.getBoundingClientRect !== 'function') return null;
    const rect = node.getBoundingClientRect();
    const width = Math.max(1, Number(rect.width) || 1);
    const height = Math.max(1, Number(rect.height) || 1);
    const dotRect = {
      left: (Number(rect.left) || 0) + target.x * width - imageAnnotationDotSize / 2,
      top: (Number(rect.top) || 0) + target.y * height - imageAnnotationDotSize / 2,
      width: imageAnnotationDotSize,
      height: imageAnnotationDotSize
    };
    const size = isText
      ? { width: 240, height: 38 }
      : { width: imageAnnotationPopupWidth, height: target.kind === 'edit' ? imageAnnotationEditHeight : imageAnnotationNewHeight };
    return imageAnnotationPlacePopup(dotRect, size, imageAnnotationViewportSize());
  };

  const closeMenus = () => {
    setZoomMenuOpen(false);
    setShapeMenuOpen(false);
    setColorMenuOpen(false);
  };

  const flushDraft = () => {
    const current = draftRef.current;
    if (!current) return false;
    const key = activeKeyRef.current;
    const text = imageAnnotationNormalizedText(current.text);
    if (text) {
      if (current.kind === 'new') store.set(key, imageAnnotationAddComment(store.get(key), { text, x: current.x, y: current.y }));
      else store.set(key, imageAnnotationUpdateComment(store.get(key), current.id, text));
    }
    setDraft(null);
    draftRef.current = null;
    return true;
  };

  // 非空手绘文字草稿在切图/关闭/退出标注时提交；只有显式取消（Esc/取消按钮）才丢弃。
  const commitTextDraft = () => {
    const current = textDraftRef.current;
    if (!current) return false;
    const key = activeKeyRef.current;
    const text = imageAnnotationNormalizedText(current.text);
    if (text) {
      if (current.id) {
        store.set(key, imageAnnotationReplaceMark(store.get(key), current.id, { text }));
      } else {
        const color = current.color || markupColor;
        const size = (Number(current.size) || markupTextSize) / Math.max(1, baseWidth);
        store.set(key, imageAnnotationAddMark(store.get(key), { type: 'text', text, x: current.x, y: current.y, color, size }));
      }
    }
    setTextDraft(null);
    textDraftRef.current = null;
    setTextPosition(null);
    return true;
  };

  const openNewDraft = point => {
    commitTextDraft();
    flushDraft();
    closeMenus();
    setSelectedMarkId(null);
    const nextDraft = { kind: 'new', x: point.x, y: point.y, text: '' };
    setPopupPosition(measurePopupPosition(nextDraft));
    setDraft(nextDraft);
  };

  const openEditDraft = comment => {
    commitTextDraft();
    flushDraft();
    if (modeRef.current !== 'comment') setMode('comment');
    const nextDraft = { kind: 'edit', id: comment.id, text: comment.text, x: comment.x, y: comment.y };
    setPopupPosition(measurePopupPosition(nextDraft));
    setDraft(nextDraft);
  };

  const saveDraft = () => {
    const current = draftRef.current;
    if (!current) return;
    const text = imageAnnotationNormalizedText(current.text);
    if (!text) return;
    const key = activeKeyRef.current;
    if (current.kind === 'new') store.set(key, imageAnnotationAddComment(store.get(key), { text, x: current.x, y: current.y }));
    else store.set(key, imageAnnotationUpdateComment(store.get(key), current.id, text));
    setDraft(null);
    draftRef.current = null;
  };

  const cancelDraft = () => {
    setDraft(null);
    draftRef.current = null;
  };

  const deleteDraft = () => {
    const current = draftRef.current;
    if (current && current.kind === 'edit') store.set(activeKeyRef.current, imageAnnotationRemoveComment(store.get(activeKeyRef.current), current.id));
    setDraft(null);
    draftRef.current = null;
  };

  const requestClose = () => {
    commitTextDraft();
    flushDraft();
    if (typeof props.onClose === 'function') props.onClose();
  };

  const switchImage = nextIndex => {
    commitTextDraft();
    flushDraft();
    setIndex(nextIndex);
  };

  const enterMode = nextMode => {
    commitTextDraft();
    flushDraft();
    closeMenus();
    setSelectedMarkId(null);
    setDrawing(null);
    setDraft(null);
    setMode(nextMode);
  };

  const completeAnnotation = async () => {
    if (savingRef.current) return;
    commitTextDraft();
    flushDraft();
    const image = images[index];
    if (!image) return;
    if (typeof props.onComplete !== 'function') {
      if (typeof props.onClose === 'function') props.onClose();
      else setMode('preview');
      return;
    }
    const payload = {
      image,
      state: store.get(image.key),
      all: images.map((item, itemIndex) => ({ ...item, number: itemIndex + 1, state: store.get(item.key) }))
    };
    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      const pending = props.onComplete(payload);
      if (pending && typeof pending.then === 'function') await pending;
      savingRef.current = false;
      setSaving(false);
      if (typeof props.onClose === 'function') props.onClose();
      else setMode('preview');
    } catch (failure) {
      savingRef.current = false;
      setSaving(false);
      setError('批注保存失败：' + imageAnnotationErrorText(failure));
    }
  };

  const undoMarkup = () => store.set(activeKey, imageAnnotationUndoMarkup(store.get(activeKey)));
  const redoMarkup = () => store.set(activeKey, imageAnnotationRedoMarkup(store.get(activeKey)));
  const deleteSelectedMark = () => {
    if (!selectedMarkId) return;
    store.set(activeKey, imageAnnotationRemoveMark(store.get(activeKey), selectedMarkId));
    setSelectedMarkId(null);
  };

  const downloadImage = () => {
    if (!activeImage) return;
    if (typeof props.onDownload === 'function') { props.onDownload(activeImage); return; }
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') return;
    const link = document.createElement('a');
    link.href = activeImage.src || '';
    link.download = activeImage.name || 'image.png';
    link.rel = 'noopener';
    if (document.body && typeof document.body.appendChild === 'function') {
      document.body.appendChild(link);
      if (typeof link.click === 'function') link.click();
      if (typeof link.remove === 'function') link.remove();
      else if (typeof document.body.removeChild === 'function') document.body.removeChild(link);
    }
  };

  /* --------------------------- 指针与绘制 --------------------------- */

  const canvasPoint = event => {
    const node = canvasRef.current;
    if (!node || typeof node.getBoundingClientRect !== 'function') {
      return imageAnnotationPointFromClient({ left: 0, top: 0, width: 1, height: 1 }, event.clientX, event.clientY);
    }
    return imageAnnotationPointFromClient(node.getBoundingClientRect(), event.clientX, event.clientY);
  };

  const beginStagePointer = event => {
    if (event.button !== undefined && event.button !== 0) return;
    if (modeRef.current === 'markup') return;
    // 导航等交互控件自行处理点击；若在此捕获指针，click 目标会变成 stage，按钮失效并可能误落点。
    if (event.target && typeof event.target.closest === 'function' && event.target.closest('button, [role="button"], a, input, textarea, select')) return;
    if (typeof event.preventDefault === 'function') event.preventDefault();
    closeMenus();
    const point = canvasPoint(event);
    stagePointerRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
      mode: modeRef.current,
      point
    };
    if (typeof event.currentTarget.setPointerCapture === 'function') {
      try { event.currentTarget.setPointerCapture(event.pointerId); } catch (captureError) { /* 忽略不支持捕获的环境 */ }
    }
    if (modeRef.current === 'comment') setCommentCursor(point);
  };

  const moveStagePointer = event => {
    const pointer = stagePointerRef.current;
    if (!pointer) {
      if (modeRef.current === 'comment') setCommentCursor(canvasPoint(event));
      return;
    }
    const dx = event.clientX - pointer.startX;
    const dy = event.clientY - pointer.startY;
    if (!pointer.moved && Math.sqrt(dx * dx + dy * dy) > imageAnnotationDragThreshold) {
      pointer.moved = true;
      pointer.basePan = { x: panRef.current.x, y: panRef.current.y };
      setPanning(true);
      if (modeRef.current === 'comment') setCommentCursor(null);
    }
    if (pointer.moved) setPan({ x: pointer.basePan.x + dx, y: pointer.basePan.y + dy });
  };

  const endStagePointer = event => {
    const pointer = stagePointerRef.current;
    stagePointerRef.current = null;
    setPanning(false);
    setCommentCursor(null);
    if (!pointer) return;
    if (!pointer.moved && pointer.mode === 'comment') openNewDraft(canvasPoint(event));
  };

  const cancelStagePointer = () => {
    stagePointerRef.current = null;
    setPanning(false);
    setCommentCursor(null);
  };

  const beginMarkupPointer = event => {
    if (event.button !== undefined && event.button !== 0) return;
    if (!baseWidth || !baseHeight) return;
    const point = canvasPoint(event);
    closeMenus();
    if (markupTool === 'select') { setSelectedMarkId(null); return; }
    if (markupTool === 'text') {
      commitTextDraft();
      const nextDraft = { id: null, x: point.x, y: point.y, text: '', color: markupColor, size: markupTextSize };
      setTextPosition(measurePopupPosition(nextDraft, true));
      setTextDraft(nextDraft);
      textDraftRef.current = nextDraft;
      return;
    }
    if (markupTool === 'eraser') return;
    if (markupTool === 'pen') {
      markupPointerRef.current = { pointerId: event.pointerId, points: [point] };
      setDrawing({ kind: 'stroke', points: [point], color: markupColor, width: markupWidth });
    } else {
      markupPointerRef.current = { pointerId: event.pointerId, start: point, shape: markupShape };
      setDrawing({ kind: 'shape', shape: markupShape, x1: point.x, y1: point.y, x2: point.x, y2: point.y, color: markupColor, width: markupWidth });
    }
    if (typeof event.currentTarget.setPointerCapture === 'function') {
      try { event.currentTarget.setPointerCapture(event.pointerId); } catch (captureError) { /* 忽略 */ }
    }
  };

  const moveMarkupPointer = event => {
    const pointer = markupPointerRef.current;
    if (!pointer) return;
    const point = canvasPoint(event);
    const current = drawingRef.current;
    if (!current) return;
    if (current.kind === 'stroke') {
      pointer.points.push(point);
      setDrawing({ ...current, points: pointer.points.slice() });
    } else {
      setDrawing({ ...current, x2: point.x, y2: point.y });
    }
  };

  const endMarkupPointer = () => {
    const pointer = markupPointerRef.current;
    markupPointerRef.current = null;
    const current = drawingRef.current;
    setDrawing(null);
    if (!pointer || !current || !baseWidth || !baseHeight) return;
    const key = activeKeyRef.current;
    if (current.kind === 'stroke') {
      if (current.points.length < 2) return;
      store.set(key, imageAnnotationAddMark(store.get(key), {
        type: 'stroke',
        color: current.color,
        width: current.width / Math.max(1, baseWidth),
        points: current.points.map(point => ({ x: point.x, y: point.y }))
      }));
      return;
    }
    const dx = Math.abs(current.x2 - current.x1) * baseWidth;
    const dy = Math.abs(current.y2 - current.y1) * baseHeight;
    if (dx < 3 && dy < 3) return;
    store.set(key, imageAnnotationAddMark(store.get(key), {
      type: current.shape,
      color: current.color,
      width: current.width / Math.max(1, baseWidth),
      x1: current.x1,
      y1: current.y1,
      x2: current.x2,
      y2: current.y2
    }));
  };

  const beginMarkDrag = (event, mark) => {
    if (event.button !== undefined && event.button !== 0) return;
    event.stopPropagation();
    if (markupTool === 'eraser') {
      event.preventDefault();
      store.set(activeKeyRef.current, imageAnnotationRemoveMark(store.get(activeKeyRef.current), mark.id));
      return;
    }
    if (markupTool !== 'select') return;
    event.preventDefault();
    setSelectedMarkId(mark.id);
    markDragRef.current = { id: mark.id, startX: event.clientX, startY: event.clientY, dx: 0, dy: 0 };
    if (typeof event.currentTarget.setPointerCapture === 'function') {
      try { event.currentTarget.setPointerCapture(event.pointerId); } catch (captureError) { /* 忽略 */ }
    }
  };

  const moveMarkDrag = event => {
    const drag = markDragRef.current;
    if (!drag || !baseWidth || !baseHeight) return;
    const width = Math.max(1, baseWidth * zoomRef.current);
    const height = Math.max(1, baseHeight * zoomRef.current);
    drag.dx = (event.clientX - drag.startX) / width;
    drag.dy = (event.clientY - drag.startY) / height;
    setMarkDrag({ id: drag.id, dx: drag.dx, dy: drag.dy });
  };

  const endMarkDrag = () => {
    const drag = markDragRef.current;
    markDragRef.current = null;
    setMarkDrag(null);
    if (!drag || (!drag.dx && !drag.dy)) return;
    store.set(activeKeyRef.current, imageAnnotationMoveMark(store.get(activeKeyRef.current), drag.id, drag.dx, drag.dy));
  };

  const openTextEditor = (mark, event) => {
    if (event) event.stopPropagation();
    if (markupTool !== 'select') return;
    commitTextDraft();
    const nextDraft = { id: mark.id, x: mark.x, y: mark.y, text: mark.text || '', color: mark.color };
    setTextPosition(measurePopupPosition(nextDraft, true));
    setTextDraft(nextDraft);
    textDraftRef.current = nextDraft;
  };

  // 确定按钮/Enter 与关闭、切图共用同一提交逻辑：非空保存，空则清除。
  const saveTextDraft = () => {
    commitTextDraft();
  };

  const cancelTextDraft = () => {
    setTextDraft(null);
    textDraftRef.current = null;
    setTextPosition(null);
  };

  /* --------------------------- 拖动工具条 --------------------------- */

  const beginToolbarDrag = event => {
    if (event.button !== undefined && event.button !== 0) return;
    const target = event.target;
    if (target && typeof target.closest === 'function') {
      const handle = target.closest('[data-drag-handle]');
      if (!handle && target.closest('button, input, textarea, [role="slider"]')) return;
    }
    event.preventDefault();
    const node = event.currentTarget;
    const container = target && typeof target.closest === 'function' ? target.closest('[data-drag-container]') : null;
    const rectNode = container || node;
    if (!rectNode || typeof rectNode.getBoundingClientRect !== 'function') return;
    toolbarDragRef.current = { startX: event.clientX, startY: event.clientY, rect: rectNode.getBoundingClientRect(), startOffset: offset };
    if (typeof node.setPointerCapture === 'function') {
      try { node.setPointerCapture(event.pointerId); } catch (captureError) { /* 忽略不支持捕获的环境 */ }
    }
  };

  const moveToolbarDrag = event => {
    const drag = toolbarDragRef.current;
    if (!drag) return;
    const next = imageAnnotationClampDrag(drag.rect, event.clientX - drag.startX, event.clientY - drag.startY, imageAnnotationViewportSize(), 8);
    setOffset({ x: drag.startOffset.x + next.x, y: drag.startOffset.y + next.y });
  };

  const endToolbarDrag = () => {
    toolbarDragRef.current = null;
  };

  /* --------------------------- 尺寸滑条 --------------------------- */

  const activeSliderValue = markupTool === 'text' ? markupTextSize : markupWidth;
  const activeSliderRange = imageAnnotationWidthRanges[markupTool] || imageAnnotationWidthRanges.pen;

  const setSliderValue = value => {
    if (markupTool === 'text') setMarkupTextSize(value);
    else setMarkupWidth(value);
  };

  const sliderValueFromEvent = event => {
    const node = sliderRef.current;
    if (!node || typeof node.getBoundingClientRect !== 'function') return activeSliderValue;
    const rect = node.getBoundingClientRect();
    const inner = Math.max(1, rect.height - 32);
    const ratio = Math.min(1, Math.max(0, (rect.bottom - 16 - event.clientY) / inner));
    return Math.round(activeSliderRange[0] + ratio * (activeSliderRange[1] - activeSliderRange[0]));
  };

  const beginSliderDrag = event => {
    event.preventDefault();
    sliderDragRef.current = true;
    setSliderDrag(true);
    setSliderValue(sliderValueFromEvent(event));
    if (typeof event.currentTarget.setPointerCapture === 'function') {
      try { event.currentTarget.setPointerCapture(event.pointerId); } catch (captureError) { /* 忽略 */ }
    }
  };

  const moveSliderDrag = event => {
    if (!sliderDragRef.current) return;
    setSliderValue(sliderValueFromEvent(event));
  };

  const endSliderDrag = () => {
    sliderDragRef.current = false;
    setSliderDrag(false);
  };

  /* --------------------------- 键盘与焦点 --------------------------- */

  const handleRootKeyDown = event => {
    if (event.defaultPrevented) return;
    if (imageAnnotationIsTextInput(event.target)) return;
    const key = event.key;
    if (key === 'Escape') {
      event.preventDefault();
      if (draftRef.current) { cancelDraft(); return; }
      if (textDraftRef.current) { cancelTextDraft(); return; }
      if (zoomMenuOpen || shapeMenuOpen || colorMenuOpen) { closeMenus(); return; }
      if (selectedMarkId) { setSelectedMarkId(null); return; }
      requestClose();
      return;
    }
    if (key === 'Tab') {
      const root = rootRef.current;
      if (!root || typeof root.querySelectorAll !== 'function') return;
      const focusables = Array.from(root.querySelectorAll('button, [href], input, textarea, select, [tabindex]:not([tabindex="-1"])'))
        .filter(node => !node.disabled && node.getAttribute('aria-disabled') !== 'true' && node.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const current = typeof document !== 'undefined' ? document.activeElement : null;
      if (event.shiftKey && (current === first || !root.contains(current))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (current === last || !root.contains(current))) {
        event.preventDefault();
        first.focus();
      }
      return;
    }
    if (key === 'Delete' || key === 'Backspace') {
      if (selectedMarkId) { event.preventDefault(); deleteSelectedMark(); }
      return;
    }
    if (key === '+' || key === '=') {
      event.preventDefault();
      setZoom(current => Math.min(imageAnnotationMaxZoom, current * 1.2));
      return;
    }
    if (key === '-') {
      event.preventDefault();
      setZoom(current => Math.max(imageAnnotationMinZoom, current / 1.2));
      return;
    }
    if (key === '0') {
      event.preventDefault();
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    if (images.length > 1 && (key === 'ArrowLeft' || key === 'ArrowRight')) {
      event.preventDefault();
      const next = key === 'ArrowLeft' ? index - 1 : index + 1;
      if (next >= 0 && next < images.length) switchImage(next);
    }
  };
  keyHandlerRef.current = handleRootKeyDown;

  /* --------------------------- 渲染辅助 --------------------------- */

  const renderMarkElement = mark => {
    if (!baseWidth || !baseHeight) return null;
    const color = mark.color || imageAnnotationDefaultColor;
    const strokeWidth = imageAnnotationMarkStrokeWidth(mark, baseWidth);
    const selected = mark.id === selectedMarkId;
    const dragOffset = markDrag && markDrag.id === mark.id ? markDrag : null;
    const translate = dragOffset ? 'translate(' + dragOffset.dx * baseWidth + ' ' + dragOffset.dy * baseHeight + ')' : undefined;
    const handlers = {
      className: 'dsc-ia-mark',
      'data-mark-id': mark.id,
      onPointerDown: event => beginMarkDrag(event, mark),
      onPointerMove: moveMarkDrag,
      onPointerUp: endMarkDrag,
      onDoubleClick: event => openTextEditor(mark, event)
    };
    let shape = null;
    if (mark.type === 'stroke' && Array.isArray(mark.points) && mark.points.length > 1) {
      const points = mark.points.map(point => (point.x * baseWidth) + ',' + (point.y * baseHeight)).join(' ');
      shape = h('polyline', { points, fill: 'none', stroke: color, strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round' });
    } else if (mark.type === 'text') {
      shape = h('text', {
        x: mark.x * baseWidth,
        y: mark.y * baseHeight,
        fill: color,
        fontSize: Math.max(8, (Number(mark.size) || 0.03) * baseWidth),
        fontFamily: '"Segoe UI", "Microsoft YaHei", sans-serif',
        fontWeight: 600,
        dominantBaseline: 'hanging',
        style: { userSelect: 'none' }
      }, String(mark.text || ''));
    } else if (typeof mark.x1 === 'number') {
      const x1 = mark.x1 * baseWidth, y1 = mark.y1 * baseHeight, x2 = mark.x2 * baseWidth, y2 = mark.y2 * baseHeight;
      if (mark.type === 'rect') {
        shape = h('rect', { x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1), fill: 'none', stroke: color, strokeWidth });
      } else if (mark.type === 'ellipse') {
        shape = h('ellipse', { cx: (x1 + x2) / 2, cy: (y1 + y2) / 2, rx: Math.abs(x2 - x1) / 2, ry: Math.abs(y2 - y1) / 2, fill: 'none', stroke: color, strokeWidth });
      } else {
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const head = Math.max(8, strokeWidth * 3.2);
        const points = mark.type === 'arrow'
          ? [
            String(x2) + ',' + String(y2),
            String(x2 - head * Math.cos(angle - Math.PI / 6)) + ',' + String(y2 - head * Math.sin(angle - Math.PI / 6)),
            String(x2 - head * Math.cos(angle + Math.PI / 6)) + ',' + String(y2 - head * Math.sin(angle + Math.PI / 6))
          ].join(' ')
          : null;
        shape = h('g', null,
          h('line', { x1, y1, x2, y2, stroke: color, strokeWidth, strokeLinecap: 'round' }),
          points && h('polygon', { points, fill: color, stroke: 'none' }));
      }
    }
    const bounds = selected ? imageAnnotationMarkBounds(mark) : null;
    return h('g', {
      key: mark.id,
      transform: translate,
      ...handlers
    },
      shape,
      selected && bounds
        ? h('rect', {
          className: 'dsc-ia-selection',
          x: bounds.x1 * baseWidth - 3,
          y: bounds.y1 * baseHeight - 3,
          width: Math.max(6, (bounds.x2 - bounds.x1) * baseWidth + 6),
          height: Math.max(6, (bounds.y2 - bounds.y1) * baseHeight + 6),
          fill: 'none',
          stroke: '#8bc3fe',
          strokeWidth: 1,
          strokeDasharray: '4 3',
          pointerEvents: 'none'
        })
        : null);
  };

  const renderDrawing = () => {
    if (!drawing || !baseWidth || !baseHeight) return null;
    if (drawing.kind === 'stroke') {
      const points = drawing.points.map(point => (point.x * baseWidth) + ',' + (point.y * baseHeight)).join(' ');
      return h('polyline', { points, fill: 'none', stroke: drawing.color, strokeWidth: drawing.width, strokeLinecap: 'round', strokeLinejoin: 'round', pointerEvents: 'none' });
    }
    const x1 = drawing.x1 * baseWidth, y1 = drawing.y1 * baseHeight, x2 = drawing.x2 * baseWidth, y2 = drawing.y2 * baseHeight;
    if (drawing.shape === 'rect') return h('rect', { x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1), fill: 'none', stroke: drawing.color, strokeWidth: drawing.width, pointerEvents: 'none' });
    if (drawing.shape === 'ellipse') return h('ellipse', { cx: (x1 + x2) / 2, cy: (y1 + y2) / 2, rx: Math.abs(x2 - x1) / 2, ry: Math.abs(y2 - y1) / 2, fill: 'none', stroke: drawing.color, strokeWidth: drawing.width, pointerEvents: 'none' });
    return h('line', { x1, y1, x2, y2, stroke: drawing.color, strokeWidth: drawing.width, strokeLinecap: 'round', pointerEvents: 'none' });
  };

  const dots = comments.map((comment, commentIndex) => h('button', {
    key: comment.id,
    type: 'button',
    className: 'dsc-ia-dot' + (draft && draft.kind === 'edit' && draft.id === comment.id ? ' is-active' : ''),
    style: {
      left: (comment.x * 100) + '%',
      top: (comment.y * 100) + '%',
      '--dsc-ia-dot-scale': String(1 / Math.max(0.0001, zoom))
    },
    title: comment.text,
    'aria-label': '第 ' + (commentIndex + 1) + ' 条批注：' + comment.text,
    onPointerDown: event => event.stopPropagation(),
    onClick: event => { event.stopPropagation(); openEditDraft(comment); }
  }, h('span', { className: 'dsc-ia-dot-label', 'aria-hidden': true }, String(commentIndex + 1))));

  // 新建评论立即在落点显示下一个编号；保存后由正式点替换，不计入已保存数量。
  const draftDot = draft && draft.kind === 'new'
    ? h('span', {
      className: 'dsc-ia-dot is-active is-draft',
      'aria-hidden': true,
      style: {
        left: (draft.x * 100) + '%',
        top: (draft.y * 100) + '%',
        '--dsc-ia-dot-scale': String(1 / Math.max(0.0001, zoom))
      }
    }, h('span', { className: 'dsc-ia-dot-label' }, String(comments.length + 1)))
    : null;

  const toolbar = mode === 'preview'
    ? h('div', {
      ref: toolbarRef,
      className: 'dsc-ia-toolbar',
      role: 'toolbar',
      'aria-label': '图片操作',
      'data-drag-container': 'true',
      style: { transform: 'translateX(-50%) translate(' + offset.x + 'px, ' + offset.y + 'px)' },
      onPointerDown: beginToolbarDrag,
      onPointerMove: moveToolbarDrag,
      onPointerUp: endToolbarDrag,
      onPointerCancel: endToolbarDrag
    },
      h('button', { type: 'button', className: 'dsc-ia-toolbar-button', title: '手绘标注', onClick: () => enterMode('markup') }, imageAnnotationIcon('pen', 18), h('span', null, '标注')),
      h('button', { type: 'button', className: 'dsc-ia-toolbar-button', title: '添加评论', onClick: () => enterMode('comment') }, imageAnnotationIcon('comment', 18), h('span', null, '添加评论')))
    : null;

  const bottomBar = mode === 'comment'
    ? h('div', {
      ref: bottomRef,
      className: 'dsc-ia-bottom',
      role: 'toolbar',
      'aria-label': '批注操作',
      'data-drag-container': 'true',
      style: { transform: 'translateX(-50%) translate(' + offset.x + 'px, ' + offset.y + 'px)' },
      onPointerDown: beginToolbarDrag,
      onPointerMove: moveToolbarDrag,
      onPointerUp: endToolbarDrag,
      onPointerCancel: endToolbarDrag
    },
      h('button', {
        type: 'button',
        className: 'dsc-ia-grip',
        'data-drag-handle': 'true',
        'aria-label': '拖动批注栏',
        title: '拖动批注栏'
      }, imageAnnotationIcon('grip', 16)),
      h('span', { className: 'dsc-ia-bottom-label', role: 'status' }, comments.length ? comments.length + ' 条批注' : '点击图像以添加评论'),
      h('button', {
        type: 'button',
        className: 'dsc-ia-primary',
        'aria-busy': saving ? 'true' : undefined,
        onClick: completeAnnotation
      }, saving ? '保存中…' : '完成批注'),
      h('button', {
        type: 'button',
        className: 'dsc-ia-tool',
        'aria-label': '退出批注模式',
        title: '退出批注模式',
        onClick: () => { flushDraft(); closeMenus(); setMode('preview'); }
      }, imageAnnotationIcon('close', 18)))
    : null;

  const markupToolbar = mode === 'markup'
    ? h(React.Fragment, null,
      h('div', {
        ref: markupToolbarRef,
        className: 'dsc-ia-markup-anchor',
        'data-drag-container': 'true',
        style: { transform: 'translateX(-50%) translate(' + offset.x + 'px, ' + offset.y + 'px)' },
        onPointerDown: beginToolbarDrag,
        onPointerMove: moveToolbarDrag,
        onPointerUp: endToolbarDrag,
        onPointerCancel: endToolbarDrag
      },
        h(imageAnnotationMarkupToolbar, {
          tool: markupTool,
          shape: markupShape,
          color: markupColor,
          canUndo,
          canRedo,
          shapeMenuOpen,
          colorMenuOpen,
          onTool: nextTool => {
            closeMenus();
            setMarkupTool(nextTool);
            if (nextTool === 'shape') setShapeMenuOpen(true);
            setSelectedMarkId(null);
          },
          onShape: shapeId => { setMarkupShape(shapeId); setMarkupTool('shape'); setShapeMenuOpen(false); },
          onColorMenu: () => { closeMenus(); setColorMenuOpen(!colorMenuOpen); },
          onColor: color => { setMarkupColor(color); setColorMenuOpen(false); },
          onUndo: undoMarkup,
          onRedo: redoMarkup,
          onClose: () => { commitTextDraft(); closeMenus(); setSelectedMarkId(null); setDrawing(null); setMode('preview'); },
          onDragStart: beginToolbarDrag
        })),
      // 橡皮按对象擦除，没有半径语义；选择工具也没有笔宽，均不显示尺寸滑条。
      markupTool === 'select' || markupTool === 'eraser'
        ? null
        : h(imageAnnotationSizeSlider, {
          value: activeSliderValue,
          range: activeSliderRange,
          label: markupTool === 'text' ? '文字大小' : '笔宽',
          dragging: sliderDrag,
          onDown: event => { sliderRef.current = event.currentTarget; beginSliderDrag(event); },
          onMove: moveSliderDrag,
          onUp: endSliderDrag,
          onChange: value => setSliderValue(Math.min(activeSliderRange[1], Math.max(activeSliderRange[0], value)))
        }))
    : null;

  const popup = draft
    ? h(imageAnnotationCommentPopup, {
      draft,
      inputRef,
      position: popupPosition,
      positioned: !!popupPosition,
      onChange: value => setDraft(current => {
        if (!current) return current;
        const next = { ...current, text: value };
        draftRef.current = next;
        return next;
      }),
      onSave: saveDraft,
      onCancel: cancelDraft,
      onDelete: deleteDraft
    })
    : null;

  const textEditor = textDraft
    ? h('div', {
      className: 'dsc-ia-text-editor' + (textPosition ? '' : ' is-unpositioned'),
      style: textPosition ? { left: textPosition.left + 'px', top: textPosition.top + 'px' } : undefined,
      onPointerDown: event => event.stopPropagation(),
      onClick: event => event.stopPropagation()
    },
      h('input', {
        ref: inputRef,
        className: 'dsc-ia-text-input',
        value: textDraft.text,
        placeholder: '输入文字…',
        'aria-label': '标注文字',
        onChange: event => setTextDraft(current => {
          if (!current) return current;
          const next = { ...current, text: event.target.value };
          textDraftRef.current = next;
          return next;
        }),
        onKeyDown: event => {
          if (event.key !== 'Tab') event.stopPropagation();
          if (event.key === 'Escape') { event.preventDefault(); cancelTextDraft(); }
          else if (event.key === 'Enter') { event.preventDefault(); saveTextDraft(); }
        }
      }),
      h('div', { className: 'dsc-ia-text-actions' },
        h('button', { type: 'button', className: 'dsc-ia-popup-cancel', onClick: cancelTextDraft }, '取消'),
        h('button', { type: 'button', className: 'dsc-ia-popup-save', onClick: saveTextDraft, disabled: !imageAnnotationNormalizedText(textDraft.text) }, '确定')))
    : null;

  const zoomMenu = zoomMenuOpen
    ? h('div', { className: 'dsc-ia-menu dsc-ia-zoom-menu', role: 'menu', 'aria-label': '缩放比例' },
      h('button', { type: 'button', role: 'menuitem', className: 'dsc-ia-menu-item', onClick: () => { setZoom(1); setPan({ x: 0, y: 0 }); setZoomMenuOpen(false); } }, '适应窗口'),
      [0.5, 1, 2].map(level => h('button', {
        key: level,
        type: 'button',
        role: 'menuitem',
        className: 'dsc-ia-menu-item' + (Math.abs(zoom - level) < 0.001 ? ' is-active' : ''),
        onClick: () => { setZoom(level); setZoomMenuOpen(false); }
      }, Math.round(level * 100) + '%')))
    : null;

  const stage = h('div', {
    ref: stageRef,
    className: 'dsc-ia-stage' + (panning ? ' is-panning' : ''),
    'data-mode': mode,
    style: { cursor: mode === 'comment' ? 'crosshair' : mode === 'markup' ? 'default' : panning ? 'grabbing' : 'grab' },
    onPointerDown: beginStagePointer,
    onPointerMove: moveStagePointer,
    onPointerUp: endStagePointer,
    onPointerCancel: cancelStagePointer,
    onPointerLeave: () => setCommentCursor(null)
  },
    h('div', {
      ref: canvasRef,
      className: 'dsc-ia-canvas',
      style: {
        width: baseWidth ? baseWidth + 'px' : '1px',
        height: baseHeight ? baseHeight + 'px' : '1px',
        transform: 'translate(-50%, -50%) translate(' + pan.x + 'px, ' + pan.y + 'px) scale(' + zoom + ')'
      }
    },
      h('img', {
        key: activeKey === undefined ? 'empty' : String(activeKey),
        className: 'dsc-ia-image',
        src: activeImage ? activeImage.src : undefined,
        alt: (activeImage && activeImage.name) || '图片预览',
        draggable: false,
        ...activeMenuProps,
        onLoad: event => {
          const node = event.currentTarget;
          if (node && node.naturalWidth && node.naturalHeight) setNatural({ width: node.naturalWidth, height: node.naturalHeight });
        }
      }),
      // 手绘在所有模式可见；只有标注模式绑定绘制/选择/擦除事件，其余模式只读展示。
      (mode === 'markup' || marks.length > 0)
        ? h('svg', {
          className: 'dsc-ia-marks',
          'data-tool': mode === 'markup' ? markupTool : 'preview',
          viewBox: '0 0 ' + Math.max(1, baseWidth) + ' ' + Math.max(1, baseHeight),
          preserveAspectRatio: 'none',
          ...(mode === 'markup'
            ? {
              onPointerDown: beginMarkupPointer,
              onPointerMove: moveMarkupPointer,
              onPointerUp: endMarkupPointer,
              onPointerCancel: () => { markupPointerRef.current = null; setDrawing(null); }
            }
            : {})
        }, marks.map(renderMarkElement), mode === 'markup' ? renderDrawing() : null)
        : null,
      mode !== 'markup'
        ? h('div', { className: 'dsc-ia-dots' },
          dots,
          draftDot,
          mode === 'comment' && commentCursor && !draft
            ? h('span', {
              className: 'dsc-ia-cursor-dot',
              'aria-hidden': true,
              style: { left: commentCursor.x * 100 + '%', top: commentCursor.y * 100 + '%', '--dsc-ia-dot-scale': String(1 / Math.max(0.0001, zoom)) }
            })
            : null)
        : null),
    images.length > 1
      ? h(React.Fragment, null,
        h('button', {
          type: 'button',
          className: 'dsc-ia-nav dsc-ia-nav-prev',
          'aria-label': '上一张图片',
          title: '上一张图片',
          disabled: index <= 0,
          onPointerDown: event => event.stopPropagation(),
          onClick: () => switchImage(index - 1)
        }, imageAnnotationIcon('prev', 20)),
        h('button', {
          type: 'button',
          className: 'dsc-ia-nav dsc-ia-nav-next',
          'aria-label': '下一张图片',
          title: '下一张图片',
          disabled: index >= images.length - 1,
          onPointerDown: event => event.stopPropagation(),
          onClick: () => switchImage(index + 1)
        }, imageAnnotationIcon('next', 20)))
      : null);

  const topBar = h('div', { className: 'dsc-ia-top' },
    h('div', { className: 'dsc-ia-title' },
      h('span', { className: 'dsc-ia-title-name' }, imageName),
      images.length > 1 ? h('span', { className: 'dsc-ia-title-index' }, (index + 1) + ' / ' + images.length) : null),
    h('div', { className: 'dsc-ia-actions' },
      h('div', { className: 'dsc-ia-zoom-wrap' },
        h('button', {
          type: 'button',
          className: 'dsc-ia-action dsc-ia-zoom-button',
          'aria-label': '缩放比例',
          'aria-expanded': !!zoomMenuOpen,
          title: '缩放比例',
          onClick: () => { setZoomMenuOpen(!zoomMenuOpen); setShapeMenuOpen(false); setColorMenuOpen(false); }
        }, Math.round(zoom * 100) + '%', imageAnnotationIcon('chevron', 14)),
        zoomMenu),
      h('button', {
        type: 'button',
        className: 'dsc-ia-action',
        'aria-label': '适应窗口',
        title: '适应窗口',
        onClick: () => { setZoom(1); setPan({ x: 0, y: 0 }); }
      }, imageAnnotationIcon('fit', 18)),
      h('button', {
        type: 'button',
        className: 'dsc-ia-action',
        'aria-label': '下载图片',
        title: '下载图片',
        onClick: downloadImage
      }, imageAnnotationIcon('download', 18)),
      h('button', {
        type: 'button',
        className: 'dsc-ia-action dsc-ia-close',
        'aria-label': '关闭图片预览',
        title: '关闭图片预览',
        onClick: requestClose
      }, imageAnnotationIcon('close', 18))));

  const body = h(React.Fragment, null,
    topBar,
    images.length === 0
      ? h('div', { className: 'dsc-ia-empty' }, '没有可预览的图片')
      : h(React.Fragment, null, stage, toolbar, bottomBar, markupToolbar, popup, textEditor));

  const tree = h('div', {
    ref: rootRef,
    className: 'dsc-ia-root',
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': '图片预览与批注',
    tabIndex: -1,
    onKeyDown: handleRootKeyDown,
    onPointerDown: event => {
      if (event.target === event.currentTarget) {
        if (zoomMenuOpen) setZoomMenuOpen(false);
      }
    }
  },
    h('div', { className: 'dsc-ia-backdrop', 'aria-hidden': true }),
    body,
    error ? h('div', { className: 'dsc-ia-error', role: 'alert' }, error) : null,
    h('div', { className: 'dsc-ia-sr', role: 'status', 'aria-live': 'polite' }, saving ? '正在保存批注' : ''));

  if (typeof createPortal === 'function' && typeof document !== 'undefined' && document.body) return createPortal(tree, document.body);
  return tree;
}

// 图片批注客户端集成：把独立的预览/点批注/手绘 UI 接到宿主公开槽位与 Remote 服务。
//
// 约定（由 build 拼进主 client factory，全部顶层标识使用 imageAnnotationIntegration 前缀）：
// - 只消费公开契约：conversation.input.attachments / conversation.chat.user.images 的 owner props、
//   标准 props（sessionId/useInput/inputActions）、ctx.conversation.createDrafts/releaseDraftAttachment、
//   ctx.uiConversation 的授权图片 URL（经槽位 loadImage 回调）与 ctx.remote 手写 descriptor。
// - 不替换正文/编辑器、不拦截 DOM、不改宿主函数；拖放/附件 rail/非图片文件卡由本文件的叶组件自绘。
// - 批注文本只进入 Host prepare/recall，不写编辑器或可见正文。
// - 发送载体：文件名 '<原basename>.__dsc_ia_<uuid>__<扩展名>'；token 不含批注内容；显示层统一去后缀。

const imageAnnotationIntegrationCarrierMarker = '.__dsc_ia_';
const imageAnnotationIntegrationCarrierExpression = /^(.*)\.__dsc_ia_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})__(\.[^./\\]+)$/i;
const imageAnnotationIntegrationDefaultName = '图片';
const imageAnnotationIntegrationMaxExtension = 16;

// build.mjs 会定义两个 CSS 常量；未接线时（如仅加载本文件做测试）保持空字符串即可。
const imageAnnotationIntegrationOwnCssText = (function () {
  try {
    return typeof IMAGE_ANNOTATIONS_INTEGRATION_CSS_TEXT === 'string' ? IMAGE_ANNOTATIONS_INTEGRATION_CSS_TEXT : '';
  } catch (error) {
    return '';
  }
})();
const imageAnnotationIntegrationUiCssText = (function () {
  try {
    return typeof IMAGE_ANNOTATIONS_CSS_TEXT === 'string' ? IMAGE_ANNOTATIONS_CSS_TEXT : '';
  } catch (error) {
    return '';
  }
})();

/* ------------------------------ 纯函数 ------------------------------ */

// 拆分显示名：扩展名含点；没有扩展名时返回空串。
function imageAnnotationIntegrationSplitExtension(name) {
  const text = String(name || '');
  const index = text.lastIndexOf('.');
  if (index <= 0 || index === text.length - 1) return { base: text, extension: '' };
  const extension = text.slice(index);
  if (extension.length > imageAnnotationIntegrationMaxExtension || /[\\/]/.test(extension)) return { base: text, extension: '' };
  return { base: text.slice(0, index), extension };
}

// 解析发送载体文件名。返回 token/原 basename/扩展名/显示名；不是载体时返回 null。
function imageAnnotationIntegrationParseCarrier(name) {
  const match = imageAnnotationIntegrationCarrierExpression.exec(String(name || ''));
  if (!match) return null;
  const baseName = match[1];
  const token = match[2].toLowerCase();
  const extension = match[3];
  return { token, baseName, extension, displayName: baseName + extension };
}

// 显示层统一去掉中间后缀。
function imageAnnotationIntegrationStripCarrier(name) {
  const parsed = imageAnnotationIntegrationParseCarrier(name);
  return parsed ? parsed.displayName : String(name || '');
}

// 生成带 token 的发送载体名；扩展名缺失时补 .png，保证 Host 能稳定解析。
function imageAnnotationIntegrationCarrierName(displayName, token, extensionOverride) {
  const parts = imageAnnotationIntegrationSplitExtension(displayName);
  const extension = typeof extensionOverride === 'string' && extensionOverride.startsWith('.')
    ? extensionOverride
    : (parts.extension || '.png');
  return parts.base + imageAnnotationIntegrationCarrierMarker + token + '__' + extension;
}

// 随机 UUID（不含任何批注内容）。
function imageAnnotationIntegrationUuid() {
  const cryptoObject = typeof globalThis === 'object' ? globalThis.crypto : undefined;
  if (!cryptoObject || typeof cryptoObject.randomUUID !== 'function') throw new Error('当前环境不支持生成批注标识');
  return cryptoObject.randomUUID();
}

// 批注状态键按 session 隔离；token 是已发送图片的稳定身份。
function imageAnnotationIntegrationSentKey(sessionId, token) {
  return 'ia-sent|' + String(sessionId || '') + '|' + String(token || '');
}
function imageAnnotationIntegrationDraftKey(sessionId, draftId) {
  return 'ia-draft|' + String(sessionId || '') + '|' + String(draftId || '');
}
function imageAnnotationIntegrationHistoryKey(sessionId, attachmentId) {
  return 'ia-history|' + String(sessionId || '') + '|' + String(attachmentId || '');
}
function imageAnnotationIntegrationPreviewKey(sessionId, url) {
  return 'ia-preview|' + String(sessionId || '') + '|' + String(url || '');
}

function imageAnnotationIntegrationClamp(value, low, high) {
  const number = Number(value);
  if (!Number.isFinite(number)) return low;
  return Math.min(high, Math.max(low, number));
}

// Host prepare 只接受 trim 后非空、坐标 0..1 的评论。
function imageAnnotationIntegrationPreparedComments(state) {
  const comments = state && Array.isArray(state.comments) ? state.comments : [];
  const rows = [];
  for (const comment of comments) {
    if (!comment || typeof comment !== 'object') continue;
    const text = String(comment.text === undefined || comment.text === null ? '' : comment.text).trim();
    if (!text) continue;
    rows.push({ text, x: imageAnnotationIntegrationClamp(comment.x, 0, 1), y: imageAnnotationIntegrationClamp(comment.y, 0, 1) });
  }
  return rows;
}

// 恢复出来的评论补本地 id，UI 的编辑/删除/编号依赖它。
function imageAnnotationIntegrationRecalledComments(token, comments) {
  const list = Array.isArray(comments) ? comments : [];
  const prefix = 'recalled-' + String(token || '').slice(0, 8) + '-';
  const rows = [];
  let index = 0;
  for (const comment of list) {
    if (!comment || typeof comment !== 'object') continue;
    const text = String(comment.text === undefined || comment.text === null ? '' : comment.text).trim();
    if (!text) continue;
    rows.push({
      id: prefix + index,
      text,
      x: imageAnnotationIntegrationClamp(comment.x, 0, 1),
      y: imageAnnotationIntegrationClamp(comment.y, 0, 1)
    });
    index += 1;
  }
  return rows;
}

// 只比较批注内容本身，用于“目标是否还有未同步改动”的判断。
function imageAnnotationIntegrationContentParts(state) {
  const comments = imageAnnotationIntegrationPreparedComments(state);
  let marks = '[]';
  try {
    marks = JSON.stringify(state && Array.isArray(state.marks) ? state.marks : []);
  } catch (error) {
    marks = String(state && Array.isArray(state.marks) ? state.marks.length : 0);
  }
  return { comments, marks };
}

function imageAnnotationIntegrationSameIds(left, right) {
  const a = Array.isArray(left) ? left : [];
  const b = Array.isArray(right) ? right : [];
  if (a.length !== b.length) return false;
  for (let index = 0; index < a.length; index += 1) if (a[index] !== b[index]) return false;
  return true;
}

function imageAnnotationIntegrationFileSize(bytes) {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value < 0) return '';
  if (value < 1024) return value + ' B';
  if (value < 1024 * 1024) return (value / 1024).toFixed(value < 10240 ? 1 : 0) + ' KB';
  return (value / 1024 / 1024).toFixed(1) + ' MB';
}

function imageAnnotationIntegrationExtensionLabel(name) {
  const parts = imageAnnotationIntegrationSplitExtension(name);
  return parts.extension ? parts.extension.slice(1).toUpperCase().slice(0, 8) : 'FILE';
}

function imageAnnotationIntegrationSourceDimensions(source) {
  if (!source) return { width: 0, height: 0 };
  if (source.attachment) {
    return { width: Number(source.attachment.width) || 0, height: Number(source.attachment.height) || 0 };
  }
  if (source.preview) {
    return { width: Number(source.preview.width) || 0, height: Number(source.preview.height) || 0 };
  }
  return { width: 0, height: 0 };
}

// 历史图片呈现尺寸：单图长边 240、长宽比裁到 [0.25, 4] 且不放大；compact 用 64 方图。
function imageAnnotationIntegrationHistoryFit(dimensions, compact) {
  if (compact) return { width: 64, height: 64, objectPosition: 'center' };
  const width = Math.max(0, Number(dimensions && dimensions.width) || 0);
  const height = Math.max(0, Number(dimensions && dimensions.height) || 0);
  if (!width || !height) return { width: 240, height: 240, objectPosition: 'center', pending: true };
  const natural = width / height;
  const ratio = Math.min(4, Math.max(0.25, natural));
  const box = ratio >= 1 ? { width: 240, height: 240 / ratio } : { width: 240 * ratio, height: 240 };
  const scale = Math.min(1, width / box.width, height / box.height);
  return {
    width: Math.max(1, Math.round(box.width * scale)),
    height: Math.max(1, Math.round(box.height * scale)),
    objectPosition: natural < 0.25 ? 'center top' : natural > 4 ? 'left center' : 'center'
  };
}

/* ---------------------------- 浏览器小工具 ---------------------------- */

function imageAnnotationIntegrationCreateObjectUrl(value) {
  try {
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') return URL.createObjectURL(value);
  } catch (error) {
    // 忽略：调用方会在需要时给出明确错误。
  }
  return '';
}

function imageAnnotationIntegrationRevokeObjectUrl(url) {
  if (!url || typeof url !== 'string' || url.indexOf('blob:') !== 0) return;
  try {
    if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url);
  } catch (error) {
    // 忽略：失效 URL 不影响功能。
  }
}

// 拖放目录识别：目录在 File 上不可区分，只能由 entry API 提供；没有该 API 时视为普通文件。
function imageAnnotationIntegrationDroppedDirectories(dataTransfer, files) {
  const directories = new Set();
  if (!dataTransfer || !dataTransfer.items) return directories;
  let fileIndex = 0;
  for (const item of dataTransfer.items) {
    if (!item || item.kind !== 'file') continue;
    const file = files[fileIndex];
    fileIndex += 1;
    if (typeof item.webkitGetAsEntry !== 'function') continue;
    let entry = null;
    try {
      entry = item.webkitGetAsEntry();
    } catch (error) {
      entry = null;
    }
    if (!entry || entry.isDirectory !== true) continue;
    if (file !== undefined) directories.add(file);
  }
  return directories;
}

// 保留宿主原生的 document 级拖放语义：拖入计数、dropEffect、目录集合、drop 后重置。
function imageAnnotationIntegrationInstallDropListeners(documentObject, windowObject, canAcceptDrop, onAddFiles, dragDepth, setDragActive) {
  if (!documentObject || typeof documentObject.addEventListener !== 'function') return () => {};
  const fileTransfer = event => {
    const dataTransfer = event && event.dataTransfer;
    if (!dataTransfer || !dataTransfer.types || typeof dataTransfer.types.includes !== 'function') return null;
    return dataTransfer.types.includes('Files') ? dataTransfer : null;
  };
  const reset = () => {
    dragDepth.current = 0;
    setDragActive(false);
  };
  const onDragEnter = event => {
    if (fileTransfer(event) === null) return;
    event.preventDefault();
    dragDepth.current += 1;
    setDragActive(true);
  };
  const onDragOver = event => {
    const dataTransfer = fileTransfer(event);
    if (dataTransfer === null) return;
    event.preventDefault();
    try {
      dataTransfer.dropEffect = canAcceptDrop ? 'copy' : 'none';
    } catch (error) {
      // 只读 dropEffect 的合成事件忽略。
    }
  };
  const onDragLeave = event => {
    if (fileTransfer(event) === null) return;
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragActive(false);
    const viewWidth = windowObject && Number(windowObject.innerWidth) || 0;
    const viewHeight = windowObject && Number(windowObject.innerHeight) || 0;
    const leftViewport = Number(event.clientX) <= 0 || Number(event.clientY) <= 0
      || (viewWidth > 0 && Number(event.clientX) >= viewWidth)
      || (viewHeight > 0 && Number(event.clientY) >= viewHeight);
    if ((event.target === documentObject.documentElement || event.target === documentObject.body) && leftViewport) reset();
  };
  const onDrop = event => {
    const dataTransfer = fileTransfer(event);
    if (dataTransfer === null) return;
    event.preventDefault();
    reset();
    if (!canAcceptDrop) return;
    const files = dataTransfer.files ? Array.from(dataTransfer.files) : [];
    if (typeof onAddFiles !== 'function') return;
    onAddFiles(files, imageAnnotationIntegrationDroppedDirectories(dataTransfer, files));
  };
  documentObject.addEventListener('dragenter', onDragEnter);
  documentObject.addEventListener('dragover', onDragOver);
  documentObject.addEventListener('dragleave', onDragLeave);
  documentObject.addEventListener('drop', onDrop);
  if (windowObject && typeof windowObject.addEventListener === 'function') windowObject.addEventListener('dragend', reset);
  return () => {
    documentObject.removeEventListener('dragenter', onDragEnter);
    documentObject.removeEventListener('dragover', onDragOver);
    documentObject.removeEventListener('dragleave', onDragLeave);
    documentObject.removeEventListener('drop', onDrop);
    if (windowObject && typeof windowObject.removeEventListener === 'function') windowObject.removeEventListener('dragend', reset);
  };
}

/* ------------------------------ 运行时 ------------------------------ */

// 一次 mount 对应一个运行时：批注 store、目标映射、草稿状态、recall 缓存与订阅都在这里，
// 组件卸载/组件停用后整体丢弃；不写 localStorage，也不删除 Host 的持久 token 快照。
function createImageAnnotationIntegrationRuntime() {
  const revisionListeners = new Set();
  const viewerListeners = new Set();
  let revision = 0;
  let viewer = null;
  const runtime = {
    disposed: false,
    store: createImageAnnotationStore(),
    targets: new Map(),
    draftKeyByDraftId: new Map(),
    draftIdByKey: new Map(),
    recallStates: new Map(),
    recallPromises: new Map(),
    draftState: null,
    expectedDraftIds: null,
    draftErrorSink: null,
    inputActions: null,
    conversationService: null,
    remoteAccessor: null,
    subscribe(listener) {
      if (typeof listener !== 'function') return () => {};
      revisionListeners.add(listener);
      return () => revisionListeners.delete(listener);
    },
    getRevision() {
      return revision;
    },
    bump() {
      if (runtime.disposed) return;
      revision += 1;
      for (const listener of Array.from(revisionListeners)) {
        try {
          listener();
        } catch (error) {
          console.error('[codex-style] 图片批注订阅回调失败', error);
        }
      }
    },
    subscribeViewer(listener) {
      if (typeof listener !== 'function') return () => {};
      viewerListeners.add(listener);
      return () => viewerListeners.delete(listener);
    },
    getViewer() {
      return viewer;
    },
    setViewer(next) {
      if (runtime.disposed) return;
      viewer = next || null;
      for (const listener of Array.from(viewerListeners)) {
        try {
          listener();
        } catch (error) {
          console.error('[codex-style] 图片批注预览订阅回调失败', error);
        }
      }
    }
  };
  const offStore = runtime.store.subscribe(() => runtime.bump());
  runtime.dispose = function disposeImageAnnotationIntegrationRuntime() {
    if (runtime.disposed) return;
    runtime.disposed = true;
    offStore();
    revisionListeners.clear();
    viewerListeners.clear();
    viewer = null;
    runtime.targets.clear();
    runtime.draftKeyByDraftId.clear();
    runtime.draftIdByKey.clear();
    runtime.recallStates.clear();
    runtime.recallPromises.clear();
    runtime.draftState = null;
    runtime.expectedDraftIds = null;
    runtime.draftErrorSink = null;
    runtime.inputActions = null;
    runtime.conversationService = null;
    runtime.remoteAccessor = null;
  };
  return runtime;
}

function imageAnnotationIntegrationRemote(runtime) {
  if (!runtime || typeof runtime.remoteAccessor !== 'function') return undefined;
  try {
    return runtime.remoteAccessor();
  } catch (error) {
    return undefined;
  }
}

// 兼容两种 Remote 返回：直接返回服务结果，或传输层包一层 { ok, value }。
function imageAnnotationIntegrationRemoteValue(answer) {
  if (!answer || typeof answer !== 'object') return null;
  if (answer.ok === false) return null;
  return Object.prototype.hasOwnProperty.call(answer, 'value') ? answer.value : answer;
}

async function imageAnnotationIntegrationPrepare(runtime, sessionId, token, comments) {
  const remote = imageAnnotationIntegrationRemote(runtime);
  if (!remote || typeof remote.prepare !== 'function') throw new Error('宿主的图片批注服务尚未就绪');
  let answer;
  try {
    answer = await remote.prepare({ sessionId, token, comments });
  } catch (error) {
    throw new Error('图片批注准备失败：' + imageAnnotationErrorText(error));
  }
  const value = imageAnnotationIntegrationRemoteValue(answer);
  if (!value || value.ok === false) {
    throw new Error((value && value.error && value.error.message) || (answer && answer.error && answer.error.message) || '宿主未接受图片批注');
  }
}

async function imageAnnotationIntegrationRecall(runtime, sessionId, token) {
  const remote = imageAnnotationIntegrationRemote(runtime);
  if (!remote || typeof remote.recall !== 'function') {
    return { status: 'unavailable', error: new Error('宿主暂不支持恢复已发送图片的批注') };
  }
  let answer;
  try {
    answer = await remote.recall({ sessionId, token });
  } catch (error) {
    return { status: 'error', error };
  }
  if (!answer || answer.ok === false) {
    return { status: 'error', error: new Error((answer && answer.error && answer.error.message) || '恢复已发送图片的批注失败') };
  }
  const value = imageAnnotationIntegrationRemoteValue(answer);
  if (!value || typeof value !== 'object') return { status: 'error', error: new Error('批注恢复返回格式无效') };
  if (value.ok === false) return { status: 'missing' };
  return { status: 'ok', comments: Array.isArray(value.comments) ? value.comments : [] };
}

// 已发送图片已经烧录手绘；历史快照仅保留点评论，避免再次叠加或重复烧录。
// 刷新/重开之后内存丢失，再由 recall 从 Host 持久快照恢复 comments（marks 已烧进图片字节）。
function imageAnnotationIntegrationRememberSentState(runtime, sessionId, token, state) {
  const key = imageAnnotationIntegrationSentKey(sessionId, token);
  runtime.store.set(key, {
    comments: state && Array.isArray(state.comments) ? state.comments : [],
    marks: [],
    markupUndo: [],
    markupRedo: []
  });
}

// 当前 store 未恢复且 Host 支持 recall 时，异步恢复该 token 的评论；重复调用会自动去重。
function imageAnnotationIntegrationHydrateRecall(runtime, sessionId, token, state) {
  for (const target of runtime.targets.values()) {
    if (target.sessionId !== sessionId || target.token !== token || target.recallHydrated) continue;
    const current = runtime.store.get(target.key);
    const edited = JSON.stringify(imageAnnotationIntegrationPreparedComments(current)) !== JSON.stringify(target.syncedComments || []);
    if (!edited && JSON.stringify(current.comments) !== JSON.stringify(state.comments)) {
      runtime.store.set(target.key, { ...current, comments: state.comments });
    }
    target.syncedComments = imageAnnotationIntegrationPreparedComments(state);
    target.recallHydrated = true;
  }
}

function imageAnnotationIntegrationScheduleRecall(runtime, sessionId, target) {
  if (!runtime || runtime.disposed || !sessionId || !target || !target.token) return;
  const key = imageAnnotationIntegrationSentKey(sessionId, target.token);
  const phase = runtime.recallStates.get(key);
  if (phase && phase.phase === 'ready') {
    imageAnnotationIntegrationHydrateRecall(runtime, sessionId, target.token, runtime.store.get(key));
    return;
  }
  if (phase && (phase.phase === 'loading' || phase.phase === 'missing' || phase.phase === 'error')) return;
  if (runtime.recallPromises.has(key)) return;
  const local = runtime.store.get(key);
  if (local && Array.isArray(local.comments) && local.comments.length > 0) {
    imageAnnotationIntegrationHydrateRecall(runtime, sessionId, target.token, local);
    runtime.recallStates.set(key, { phase: 'ready' });
    return;
  }
  runtime.recallStates.set(key, { phase: 'loading' });
  runtime.bump();
  const promise = (async () => {
    const result = await imageAnnotationIntegrationRecall(runtime, sessionId, target.token);
    if (runtime.disposed) return;
    if (result.status === 'ok') {
      const existing = runtime.store.get(key);
      const merged = {
        comments: imageAnnotationIntegrationRecalledComments(target.token, result.comments),
        marks: existing && Array.isArray(existing.marks) ? existing.marks : [],
        markupUndo: [],
        markupRedo: []
      };
      runtime.store.set(key, merged);
      imageAnnotationIntegrationHydrateRecall(runtime, sessionId, target.token, merged);
      // token 快照已经代表当前图片内容：把它记为“已同步”，避免用户只打开/关闭预览时误判为未同步。
      target.syncedComments = imageAnnotationIntegrationPreparedComments(merged);
      target.syncedMarks = imageAnnotationIntegrationContentParts(merged).marks;
      runtime.recallStates.set(key, { phase: 'ready' });
    } else if (result.status === 'missing') {
      // 带 token 却查不到快照不能静默当无批注：给出明确错误并允许重试。
      runtime.recallStates.set(key, {
        phase: 'missing',
        missing: true,
        error: '未找到该图片已保存的批注记录'
      });
    } else {
      runtime.recallStates.set(key, {
        phase: 'error',
        unavailable: result.status === 'unavailable',
        error: imageAnnotationErrorText(result.error) || '恢复已发送图片的批注失败'
      });
    }
    runtime.bump();
  })().catch(error => {
    if (runtime.disposed) return;
    runtime.recallStates.set(key, { phase: 'error', error: imageAnnotationErrorText(error) });
    runtime.bump();
  }).finally(() => {
    runtime.recallPromises.delete(key);
  });
  runtime.recallPromises.set(key, promise);
}

function imageAnnotationIntegrationRetryRecall(runtime, sessionId, target) {
  if (!runtime || runtime.disposed || !sessionId || !target || !target.token) return;
  const key = imageAnnotationIntegrationSentKey(sessionId, target.token);
  runtime.recallStates.delete(key);
  imageAnnotationIntegrationScheduleRecall(runtime, sessionId, target);
}

function imageAnnotationIntegrationRecallError(runtime, key) {
  const phase = runtime.recallStates.get(key);
  if (!phase) return '';
  if (phase.phase === 'error' || phase.phase === 'missing') return phase.error || '批注恢复失败';
  return '';
}

/* --------------------------- 目标与草稿状态 --------------------------- */

function imageAnnotationIntegrationEnsureDraftTarget(runtime, sessionId, attachment) {
  const draftId = attachment && attachment.id;
  const fileName = attachment && attachment.file && typeof attachment.file.name === 'string' ? attachment.file.name : '';
  const parsed = imageAnnotationIntegrationParseCarrier(fileName);
  let key = runtime.draftKeyByDraftId.get(draftId);
  if (!key) key = imageAnnotationIntegrationDraftKey(sessionId, draftId);
  let target = runtime.targets.get(key);
  // 附件替换后的 store 通知可能先于 owner props 更新；旧 props 不能把目标绑回已释放的旧 id。
  if (target && target.draftId !== draftId && imageAnnotationIntegrationDraftIdLive(runtime, sessionId, target.draftId)
    && !imageAnnotationIntegrationDraftIdLive(runtime, sessionId, draftId)) return { key, target };
  if (!target) {
    const initialState = runtime.store.get(key);
    const parts = imageAnnotationIntegrationContentParts(initialState);
    target = {
      kind: 'draft',
      key,
      sessionId,
      draftId,
      token: parsed ? parsed.token : null,
      displayName: parsed ? parsed.displayName : (fileName || imageAnnotationIntegrationDefaultName),
      baseFile: attachment && attachment.file ? attachment.file : null,
      currentFile: attachment && attachment.file ? attachment.file : null,
      width: attachment && attachment.width,
      height: attachment && attachment.height,
      src: attachment && attachment.previewUrl ? attachment.previewUrl : '',
      // synced* 记录“当前草稿文件已经代表的批注内容”；null 表示未知，需要先同步一次。
      syncedComments: parsed && parsed.token ? parts.comments : [],
      syncedMarks: parsed && parsed.token ? parts.marks : '[]',
      attachment: null
    };
    runtime.targets.set(key, target);
  } else {
    target.draftId = draftId;
    target.sessionId = sessionId;
    if (attachment) {
      if (attachment.width !== undefined) target.width = attachment.width;
      if (attachment.height !== undefined) target.height = attachment.height;
      if (attachment.previewUrl) target.src = attachment.previewUrl;
      if (!target.baseFile && attachment.file) target.baseFile = attachment.file;
      if (attachment.file) target.currentFile = attachment.file;
    }
    if (parsed) {
      if (!target.token) target.token = parsed.token;
      if (!target.baseFile) target.displayName = parsed.displayName;
    }
    if (target.syncedComments === undefined) target.syncedComments = [];
    if (target.syncedMarks === undefined) target.syncedMarks = '[]';
  }
  runtime.draftKeyByDraftId.set(draftId, key);
  runtime.draftIdByKey.set(key, draftId);
  return { key, target };
}

function imageAnnotationIntegrationEnsureHistoryTarget(runtime, sessionId, source) {
  if (!source) return null;
  if (source.attachment) {
    const attachment = source.attachment;
    const parsed = imageAnnotationIntegrationParseCarrier(attachment.name || '');
    const token = parsed ? parsed.token : null;
    const key = token
      ? imageAnnotationIntegrationSentKey(sessionId, token)
      : imageAnnotationIntegrationHistoryKey(sessionId, attachment.attachmentId || '');
    let target = runtime.targets.get(key);
    if (!target) {
      const initialState = runtime.store.get(key);
      const parts = imageAnnotationIntegrationContentParts(initialState);
      target = {
        kind: 'history',
        key,
        sessionId,
        token,
        attachmentId: attachment.attachmentId || '',
        attachment,
        displayName: parsed ? parsed.displayName : (attachment.name || imageAnnotationIntegrationDefaultName),
        width: attachment.width,
        height: attachment.height,
        src: '',
        baseBytes: null,
        baseType: null,
        draftId: null,
        syncedComments: token ? parts.comments : [],
        syncedMarks: token ? parts.marks : '[]'
      };
      runtime.targets.set(key, target);
    } else {
      target.attachment = attachment;
      if (attachment.width !== undefined) target.width = attachment.width;
      if (attachment.height !== undefined) target.height = attachment.height;
      if (parsed) {
        target.token = token;
        target.displayName = parsed.displayName;
      }
    }
    return { key, target };
  }
  if (source.preview) {
    const preview = source.preview;
    const parsed = imageAnnotationIntegrationParseCarrier(preview.name || '');
    const token = parsed ? parsed.token : null;
    const key = token
      ? imageAnnotationIntegrationSentKey(sessionId, token)
      : imageAnnotationIntegrationPreviewKey(sessionId, preview.url || '');
    let target = runtime.targets.get(key);
    if (!target) {
      const initialState = runtime.store.get(key);
      const parts = imageAnnotationIntegrationContentParts(initialState);
      target = {
        kind: 'preview',
        key,
        sessionId,
        token,
        displayName: parsed ? parsed.displayName : (preview.name || imageAnnotationIntegrationDefaultName),
        width: preview.width,
        height: preview.height,
        src: preview.url || '',
        baseBytes: null,
        baseType: null,
        draftId: null,
        syncedComments: token ? parts.comments : [],
        syncedMarks: token ? parts.marks : '[]'
      };
      runtime.targets.set(key, target);
    } else {
      if (preview.url) target.src = preview.url;
      if (parsed) {
        target.token = token;
        target.displayName = parsed.displayName;
      }
    }
    return { key, target };
  }
  return null;
}

function imageAnnotationIntegrationDraftIdLive(runtime, sessionId, draftId) {
  const state = runtime.draftState;
  return !!state && state.sessionId === sessionId && Array.isArray(state.ids) && state.ids.indexOf(draftId) >= 0;
}

function imageAnnotationIntegrationRequireDraftState(runtime, sessionId) {
  const state = runtime.draftState;
  if (!state || state.sessionId !== sessionId) throw new Error('草稿尚未就绪，请稍后重试');
  if (state.phase === 'adjudicating' || state.phase === 'submitting') throw new Error('消息正在发送，暂时无法更新图片附件');
  if (!Array.isArray(state.ids)) throw new Error('草稿附件状态不可用');
  return state;
}

function imageAnnotationIntegrationRequireInputActions(runtime) {
  const actions = runtime.inputActions;
  // 真实公开契约：addAttachments/removeAttachment 返回 void（rc.3 :14958-14960），
  // 不得把宿主内部 Shell 的 boolean 当契约使用；这里只确认方法存在。
  if (!actions || typeof actions.addAttachments !== 'function' || typeof actions.removeAttachment !== 'function') {
    throw new Error('宿主输入服务不可用，暂时无法更新草稿附件');
  }
  return actions;
}

function imageAnnotationIntegrationDraftAdd(runtime, ids) {
  const actions = imageAnnotationIntegrationRequireInputActions(runtime);
  try {
    actions.addAttachments(ids.slice());
  } catch (error) {
    throw new Error('无法把图片加入草稿：' + imageAnnotationErrorText(error));
  }
}

function imageAnnotationIntegrationDraftRemove(runtime, id) {
  const actions = imageAnnotationIntegrationRequireInputActions(runtime);
  try {
    actions.removeAttachment(id);
  } catch (error) {
    throw new Error('无法更新草稿图片附件：' + imageAnnotationErrorText(error));
  }
}

function imageAnnotationIntegrationReleaseDraft(runtime, draftId) {
  const conversation = runtime.conversationService;
  if (conversation && typeof conversation.releaseDraftAttachment === 'function') {
    try {
      conversation.releaseDraftAttachment(draftId);
    } catch (error) {
      console.warn('[codex-style] 释放草稿附件失败', error);
    }
  }
}

// 记录期望的附件顺序；组件在下一次 useInput 快照里核对，不一致时按期望顺序重同步。
function imageAnnotationIntegrationCommitDraftState(runtime, sessionId, ids, phase) {
  runtime.draftState = { sessionId, ids: ids.slice(), phase: phase || 'plain' };
  runtime.expectedDraftIds = { sessionId, ids: ids.slice() };
}

// void 批量重同步：先移除所有可能存在的候选 id（含重复项），再按目标顺序添加。
// 仅在可编辑（plain）状态下调用；不读取任何返回值，只以公开 actions 的真实副作用为准。
function imageAnnotationIntegrationResyncDraft(runtime, sessionId, expectedIds) {
  const state = runtime.draftState;
  if (!state || state.sessionId !== sessionId) return;
  const actions = imageAnnotationIntegrationRequireInputActions(runtime);
  const counts = new Map();
  for (const id of state.ids || []) counts.set(id, (counts.get(id) || 0) + 1);
  const candidates = new Set([].concat(state.ids || [], expectedIds));
  for (const id of candidates) {
    // 同 id 可能因宿主拒绝移除而重复出现：多调用几次确保清空。
    const times = (counts.get(id) || 0) + 1;
    for (let attempt = 0; attempt < times; attempt += 1) {
      try {
        actions.removeAttachment(id);
      } catch (error) {
        // 单步失败继续尝试；最终由下一次快照核对暴露问题。
      }
    }
  }
  for (const id of expectedIds) actions.addAttachments([id]);
  runtime.draftState = { sessionId, ids: expectedIds.slice(), phase: state.phase || 'plain' };
}

function imageAnnotationIntegrationRestoreDraft(runtime, sessionId, originalIds, newDraftId) {
  const actions = runtime.inputActions;
  if (!actions) return;
  const candidates = new Set([].concat(originalIds, [newDraftId], runtime.draftState && runtime.draftState.ids ? runtime.draftState.ids : []));
  for (const id of candidates) {
    try {
      actions.removeAttachment(id);
    } catch (error) {
      // 尽力恢复；忽略单步失败。
    }
  }
  try {
    actions.addAttachments(originalIds.slice());
  } catch (error) {
    console.warn('[codex-style] 恢复草稿附件失败', error);
  }
  runtime.draftState = { sessionId, ids: originalIds.slice(), phase: runtime.draftState ? runtime.draftState.phase : 'plain' };
  // 让下一次快照核对继续兜底（若宿主侧仍未恢复成功，会在组件里重同步一次并报错）。
  runtime.expectedDraftIds = { sessionId, ids: originalIds.slice() };
}

// 追加新草稿附件（历史图片首次批注）：顺序追加，不改历史消息。
function imageAnnotationIntegrationAppendDraft(runtime, sessionId, target, newDraftId) {
  const state = imageAnnotationIntegrationRequireDraftState(runtime, sessionId);
  imageAnnotationIntegrationDraftAdd(runtime, [newDraftId]);
  const ids = state.ids.concat([newDraftId]);
  imageAnnotationIntegrationCommitDraftState(runtime, sessionId, ids, state.phase);
  runtime.draftKeyByDraftId.set(newDraftId, target.key);
  runtime.draftIdByKey.set(target.key, newDraftId);
  target.draftId = newDraftId;
  return ids;
}

// 原位替换草稿附件：先追加新附件，再按“移除旧 → 依次把旧位置之后的附件移到末尾”重排，
// 保证 Image N 顺序不变；全程同步、不读返回值、不中途 await；旧附件在成功后才会 release。
function imageAnnotationIntegrationReplaceDraft(runtime, sessionId, target, newDraftId) {
  const state = imageAnnotationIntegrationRequireDraftState(runtime, sessionId);
  const originalIds = state.ids.slice();
  const oldDraftId = target.draftId;
  const index = originalIds.indexOf(oldDraftId);
  if (index < 0) throw new Error('原图片附件已不在草稿中');
  imageAnnotationIntegrationDraftAdd(runtime, [newDraftId]);
  try {
    imageAnnotationIntegrationDraftRemove(runtime, oldDraftId);
    const tail = originalIds.slice(index + 1);
    for (const id of tail) {
      imageAnnotationIntegrationDraftRemove(runtime, id);
      imageAnnotationIntegrationDraftAdd(runtime, [id]);
    }
  } catch (error) {
    // 恢复原顺序；新 draft 由上层 SyncTarget 统一释放，避免重复 release。
    imageAnnotationIntegrationRestoreDraft(runtime, sessionId, originalIds, newDraftId);
    throw new Error('草稿图片顺序更新失败，请重试');
  }
  const finalIds = originalIds.slice(0, index).concat([newDraftId], originalIds.slice(index + 1));
  imageAnnotationIntegrationCommitDraftState(runtime, sessionId, finalIds, state.phase);
  imageAnnotationIntegrationReleaseDraft(runtime, oldDraftId);
  runtime.draftKeyByDraftId.delete(oldDraftId);
  runtime.draftKeyByDraftId.set(newDraftId, target.key);
  runtime.draftIdByKey.set(target.key, newDraftId);
  target.draftId = newDraftId;
  return finalIds;
}

// 判断目标内容是否还没有同步进当前草稿文件；以“最后一次成功同步的内容”为准，
// 不能使用 viewer 打开时的本地快照（否则关闭/重开会把未 prepare 的草稿误判成已同步）。
function imageAnnotationIntegrationTargetDirty(runtime, sessionId, target, state) {
  const parts = imageAnnotationIntegrationContentParts(state);
  const hasDraft = !!target.draftId && imageAnnotationIntegrationDraftIdLive(runtime, sessionId, target.draftId);
  if (parts.comments.length === 0 && parts.marks === '[]' && !hasDraft) return false;
  if (target.syncedComments === undefined || target.syncedComments === null || target.syncedMarks === undefined || target.syncedMarks === null) return true;
  const syncedComments = Array.isArray(target.syncedComments) ? target.syncedComments : [];
  return JSON.stringify(parts.comments) !== JSON.stringify(syncedComments) || parts.marks !== target.syncedMarks;
}

/* ------------------------------ 图片字节 ------------------------------ */

// 读取目标的原图字节：草稿图取创建时保存的原始 File；历史图在内存缓存中取，
// 没有缓存时用槽位授权的 loadImage URL（blob:）一次性读取。原始 bytes 只留内存，不写 localStorage。
async function imageAnnotationIntegrationBaseSource(runtime, target) {
  if (target.kind === 'draft') {
    if (!target.baseFile) throw new Error('缺少原图数据，无法导出批注');
    const url = imageAnnotationIntegrationCreateObjectUrl(target.baseFile);
    return {
      blob: target.baseFile,
      type: target.baseFile.type || 'image/png',
      displayName: target.displayName || imageAnnotationIntegrationDefaultName,
      src: url,
      release: () => imageAnnotationIntegrationRevokeObjectUrl(url)
    };
  }
  if (target.baseBytes) {
    const url = imageAnnotationIntegrationCreateObjectUrl(target.baseBytes);
    return {
      blob: target.baseBytes,
      type: target.baseType || target.baseBytes.type || 'image/png',
      displayName: target.displayName || imageAnnotationIntegrationDefaultName,
      src: url,
      release: () => imageAnnotationIntegrationRevokeObjectUrl(url)
    };
  }
  if (!target.src) throw new Error('图片尚未加载完成，请稍后重试');
  let response;
  try {
    if (typeof fetch !== 'function') throw new Error('当前环境不支持读取图片');
    response = await fetch(target.src);
  } catch (error) {
    throw new Error('读取原图失败：' + imageAnnotationErrorText(error));
  }
  if (!response || (typeof response.ok === 'boolean' && !response.ok)) throw new Error('读取原图失败');
  let blob;
  try {
    blob = await response.blob();
  } catch (error) {
    throw new Error('读取原图失败：' + imageAnnotationErrorText(error));
  }
  target.baseBytes = blob;
  target.baseType = blob && blob.type ? blob.type : 'image/png';
  const url = imageAnnotationIntegrationCreateObjectUrl(blob);
  return {
    blob,
    type: target.baseType,
    displayName: target.displayName || imageAnnotationIntegrationDefaultName,
    src: url,
    release: () => imageAnnotationIntegrationRevokeObjectUrl(url)
  };
}

// 由当前批注状态生成待发送文件：有 comments 先 prepare 再用 token 载体名；
// 有 marks 时从原图重新烧录（绝不在已烧录图上二次合成）；两者皆无则回退无 token 原图。
async function imageAnnotationIntegrationBuildTargetFile(runtime, target, state) {
  if (typeof File !== 'function') throw new Error('当前环境不支持生成图片文件');
  const comments = imageAnnotationIntegrationPreparedComments(state);
  const marks = state && Array.isArray(state.marks) ? state.marks : [];
  const token = comments.length > 0 ? imageAnnotationIntegrationUuid() : null;
  if (token) await imageAnnotationIntegrationPrepare(runtime, target.sessionId, token, comments);
  const base = await imageAnnotationIntegrationBaseSource(runtime, target);
  try {
    let blob;
    let type;
    let burned = false;
    if (marks.length > 0) {
      blob = await exportImageAnnotationImage({
        key: target.key,
        src: base.src,
        name: base.displayName,
        width: base.width,
        height: base.height
      }, { comments: [], marks });
      type = 'image/png';
      burned = true;
    } else {
      blob = base.blob;
      type = base.type || 'image/png';
    }
    const parts = imageAnnotationIntegrationSplitExtension(base.displayName);
    const displayName = burned ? parts.base + '.png' : base.displayName;
    const name = token
      ? imageAnnotationIntegrationCarrierName(base.displayName, token, burned ? '.png' : undefined)
      : displayName;
    return {
      token,
      file: new File([blob], name, { type }),
      displayName,
      comments,
      marks
    };
  } finally {
    base.release();
  }
}

// 把一次完成/清除同步到草稿：prepare（或空）→ 生成文件 → createDrafts → 原位替换/追加。
// 每个 await 之后都检查组件是否已被停用：停用后不再创建/改动草稿，避免留下孤立附件。
async function imageAnnotationIntegrationSyncTarget(runtime, sessionId, target, state) {
  const conversation = runtime.conversationService;
  if (!conversation || typeof conversation.createDrafts !== 'function') throw new Error('宿主的会话服务尚未就绪');
  const built = await imageAnnotationIntegrationBuildTargetFile(runtime, target, state);
  if (runtime.disposed) throw new Error('图片批注组件已停用');
  imageAnnotationIntegrationRequireDraftState(runtime, sessionId);
  imageAnnotationIntegrationRequireInputActions(runtime);
  let drafts;
  try {
    drafts = conversation.createDrafts(sessionId, [built.file]);
  } catch (error) {
    throw new Error('无法把批注图片加入草稿：' + imageAnnotationErrorText(error));
  }
  if (runtime.disposed) {
    const created = Array.isArray(drafts) ? drafts[0] : drafts;
    if (created && created.id) imageAnnotationIntegrationReleaseDraft(runtime, created.id);
    throw new Error('图片批注组件已停用');
  }
  const draft = Array.isArray(drafts) ? drafts[0] : drafts;
  if (!draft || !draft.id) throw new Error('无法把批注图片加入草稿');
  try {
    if (target.draftId && imageAnnotationIntegrationDraftIdLive(runtime, sessionId, target.draftId)) {
      imageAnnotationIntegrationReplaceDraft(runtime, sessionId, target, draft.id);
    } else {
      imageAnnotationIntegrationAppendDraft(runtime, sessionId, target, draft.id);
    }
  } catch (error) {
    imageAnnotationIntegrationReleaseDraft(runtime, draft.id);
    throw error;
  }
  target.token = built.token;
  target.displayName = built.displayName;
  target.currentFile = built.file;
  target.syncedComments = built.comments;
  target.syncedMarks = imageAnnotationIntegrationContentParts({ marks: built.marks }).marks;
  if (built.token) {
    imageAnnotationIntegrationRememberSentState(runtime, sessionId, built.token, runtime.store.get(target.key));
    // token 载体已经代表当前批注内容：历史/回显出现该 token 时无需再当作未同步。
  }
  runtime.bump();
  return built;
}

// 胶囊叉号：清空这张图的评论但保留图片与手绘；若当前草稿里该图带着已 prepare 的 token，
// 同步换成无 token 文件（保留 marks），避免下一条消息继续携带旧批注快照。
async function imageAnnotationIntegrationClearComments(runtime, sessionId, target) {
  const previousToken = target.token;
  const state = runtime.store.get(target.key);
  const comments = state && Array.isArray(state.comments) ? state.comments : [];
  const marks = state && Array.isArray(state.marks) ? state.marks : [];
  if (!comments.length) return false;
  const draftId = target.draftId;
  const draftLive = draftId && imageAnnotationIntegrationDraftIdLive(runtime, sessionId, draftId);
  if (draftLive && target.token) {
    const built = await imageAnnotationIntegrationBuildTargetFile(runtime, target, { comments: [], marks });
    if (runtime.disposed) throw new Error('图片批注组件已停用');
    const conversation = runtime.conversationService;
    if (!conversation || typeof conversation.createDrafts !== 'function') throw new Error('宿主的会话服务尚未就绪');
    let drafts;
    try {
      drafts = conversation.createDrafts(sessionId, [built.file]);
    } catch (error) {
      throw new Error('无法更新草稿图片：' + imageAnnotationErrorText(error));
    }
    if (runtime.disposed) {
      const created = Array.isArray(drafts) ? drafts[0] : drafts;
      if (created && created.id) imageAnnotationIntegrationReleaseDraft(runtime, created.id);
      throw new Error('图片批注组件已停用');
    }
    const draft = Array.isArray(drafts) ? drafts[0] : drafts;
    if (!draft || !draft.id) throw new Error('无法更新草稿图片');
    try {
      imageAnnotationIntegrationReplaceDraft(runtime, sessionId, target, draft.id);
    } catch (error) {
      imageAnnotationIntegrationReleaseDraft(runtime, draft.id);
      throw error;
    }
    target.displayName = built.displayName;
    target.currentFile = built.file;
    target.syncedComments = [];
    target.syncedMarks = imageAnnotationIntegrationContentParts({ marks }).marks;
  } else {
    // 草稿里本来就是无 token 文件：只清本地评论；marks 是否已烧录以最后一次成功同步为准，保持不变。
    target.syncedComments = [];
  }
  if (previousToken) {
    const remote = imageAnnotationIntegrationRemote(runtime);
    if (!remote || typeof remote.clear !== 'function') throw new Error('宿主批注删除服务尚未就绪，请重试');
    const answer = imageAnnotationIntegrationRemoteValue(await remote.clear({ sessionId, token: previousToken }));
    if (runtime.disposed) return false;
    if (!answer || answer.ok !== true) throw new Error('保存批注删除状态失败，请重试');
    runtime.store.clearComments(imageAnnotationIntegrationSentKey(sessionId, previousToken));
    for (const related of runtime.targets.values()) {
      if (related.sessionId !== sessionId || related.token !== previousToken) continue;
      runtime.store.clearComments(related.key);
      related.syncedComments = [];
    }
    if (draftLive) target.token = null;
  }
  if (marks.length > 0) runtime.store.clearComments(target.key);
  else runtime.store.clear(target.key);
  runtime.bump();
  return true;
}

/* ------------------------------ 预览流程 ------------------------------ */

function imageAnnotationIntegrationOpenViewer(runtime, sessionId, kind, images, initialIndex) {
  if (!runtime || runtime.disposed) return;
  const list = Array.isArray(images) ? images.filter(image => image && image.key !== undefined) : [];
  if (!list.length) return;
  const index = Math.max(0, Math.min(Math.round(Number(initialIndex) || 0), list.length - 1));
  // 不记录 viewer 打开时的本地 store 快照：是否同步以每个 target 的“最后成功同步内容”为准，
  // 否则“新增评论 → 关闭预览 → 重新打开 → 完成”会因为基线包含本地评论而漏 prepare。
  runtime.setViewer({ sessionId, kind, images: list, initialIndex: index });
}

function imageAnnotationIntegrationCloseViewer(runtime) {
  if (!runtime || runtime.disposed) return;
  runtime.setViewer(null);
}

// “完成批注”：以 target.synced* 判断哪些图片有真正未同步的改动；无改动完成不产生任何附件。
// prepare/替换失败或部分成功时，只更新已成功 target 的同步记录；关闭/重开不会把未同步草稿标成已同步。
async function imageAnnotationIntegrationCompleteViewer(runtime, viewer, payload) {
  if (!runtime || runtime.disposed || !viewer) return;
  const sessionId = viewer.sessionId;
  const all = payload && Array.isArray(payload.all) ? payload.all : [];
  const dirty = [];
  for (const item of all) {
    if (!item || item.key === undefined) continue;
    const target = runtime.targets.get(item.key);
    if (!target) continue;
    const state = runtime.store.get(item.key);
    if (imageAnnotationIntegrationTargetDirty(runtime, sessionId, target, state)) dirty.push({ item, target, state });
  }
  if (!dirty.length) return;
  for (const entry of dirty) {
    if (runtime.disposed) throw new Error('图片批注组件已停用');
    await imageAnnotationIntegrationSyncTarget(runtime, sessionId, entry.target, entry.state);
  }
}

/* ------------------------------ React 基础设施 ------------------------------ */

function imageAnnotationIntegrationNoopHook() {
  return undefined;
}

// 订阅运行时 revision：store、映射、recall 状态变化都会刷新胶囊/marker。
function imageAnnotationIntegrationUseRevision(runtime) {
  const [revision, setRevision] = useState(() => runtime.getRevision());
  useEffect(() => {
    if (!runtime || runtime.disposed) return undefined;
    const off = runtime.subscribe(() => {
      if (!runtime.disposed) setRevision(runtime.getRevision());
    });
    setRevision(runtime.getRevision());
    return off;
  }, [runtime]);
  return revision;
}

function imageAnnotationIntegrationUseViewer(runtime) {
  const [viewer, setLocalViewer] = useState(() => runtime.getViewer());
  useEffect(() => {
    if (!runtime || runtime.disposed) return undefined;
    const off = runtime.subscribeViewer(() => {
      if (!runtime.disposed) setLocalViewer(runtime.getViewer());
    });
    setLocalViewer(runtime.getViewer());
    return off;
  }, [runtime]);
  return viewer;
}

/* ------------------------------ 组件：拖放遮罩 ------------------------------ */

function ImageAnnotationDropOverlay(props) {
  const blocked = props.blocked === true;
  const limits = props.limits || null;
  const desc = limits && Number(limits.count) > 0
    ? '最多 ' + limits.count + ' 张图片' + (limits.size ? '，每张不超过 ' + limits.size : '')
    : '';
  return h('div', { className: 'dsc-iai-drop' + (blocked ? ' is-blocked' : ''), 'data-slot': 'image-annotation-drop', 'aria-hidden': true },
    h('div', { className: 'dsc-iai-drop-card' },
      h('div', { className: 'dsc-iai-drop-title' }, blocked ? '消息发送中，暂不能添加附件' : '拖放图片或文件到此处'),
      !blocked && desc ? h('div', { className: 'dsc-iai-drop-desc' }, desc) : null));
}

/* ------------------------------ 组件：文件卡 ------------------------------ */

function imageAnnotationIntegrationRenderFileCard(attachment, uploads, props) {
  const upload = uploads ? uploads[attachment.id] : undefined;
  const state = upload === undefined || upload.status === 'uploading' ? 'uploading'
    : upload.status === 'ready' ? 'ready' : 'error';
  const file = attachment.file || {};
  const name = file.name || '文件';
  const bytes = Number(file.size) || 0;
  const extension = imageAnnotationIntegrationExtensionLabel(name);
  const meta = state === 'uploading'
    ? '正在上传'
    : state === 'error'
      ? '上传失败，点击重试'
      : [extension, imageAnnotationIntegrationFileSize(bytes)].filter(Boolean).join(' ');
  const progress = state === 'uploading' && upload && Number(upload.total) > 0
    ? Math.min(1, Math.max(0, Number(upload.loaded) / Number(upload.total)))
    : undefined;
  return h('div', { key: attachment.id, className: 'dsc-iai-file' + (state === 'error' ? ' is-error' : ''), title: name, 'data-file-id': attachment.id },
    h('span', { className: 'dsc-iai-file-icon', 'aria-hidden': true },
      state === 'uploading' ? h('span', { className: 'dsc-iai-spinner' }) : extension),
    state === 'error'
      ? h('button', {
        type: 'button',
        className: 'dsc-iai-file-body dsc-iai-file-retry',
        'aria-label': '重试上传 ' + name,
        onClick: () => { if (typeof props.onRetryFile === 'function') props.onRetryFile(attachment.id); }
      },
        h('span', { className: 'dsc-iai-file-name' }, name),
        h('span', { className: 'dsc-iai-file-meta is-error' }, meta))
      : h('span', { className: 'dsc-iai-file-body' },
        h('span', { className: 'dsc-iai-file-name' }, name),
        h('span', { className: 'dsc-iai-file-meta' }, meta)),
    h('button', {
      type: 'button',
      className: 'dsc-iai-remove',
      title: '移除附件',
      'aria-label': '移除附件 ' + name,
      onClick: event => {
        event.stopPropagation();
        if (typeof props.onRemoveAttachment === 'function') props.onRemoveAttachment(attachment.id);
      }
    }, imageAnnotationIcon('close', 12)),
    state === 'uploading'
      ? h('span', { className: 'dsc-iai-progress', 'aria-hidden': true },
        h('span', { className: 'dsc-iai-progress-bar', style: progress === undefined ? undefined : { width: (progress * 100).toFixed(1) + '%' } }))
      : null);
}

/* --------------------------- 组件：待发附件 rail --------------------------- */

function makeImageAnnotationIntegrationComposer(runtime) {
  return function CodexImageAnnotationComposer(props) {
    const sessionId = props.sessionId;
    const attachments = Array.isArray(props.attachments) ? props.attachments : [];
    const canAcceptDrop = props.canAcceptDrop === true;
    const uploads = props.uploads || {};
    const dropLimits = props.dropLimits;
    const useInputHook = typeof props.useInput === 'function' ? props.useInput : imageAnnotationIntegrationNoopHook;
    const input = useInputHook(state => state);
    imageAnnotationIntegrationUseRevision(runtime);
    const [dragActive, setDragActive] = useState(false);
    const [error, setError] = useState('');
    const dragDepth = useRef(0);
    const railRef = useRef(null);
    const lastCount = useRef(0);

    // 草稿同步失败/自动重同步的可见错误出口。
    useEffect(() => {
      runtime.draftErrorSink = message => setError(message ? String(message) : '');
      return () => {
        if (runtime.draftErrorSink) runtime.draftErrorSink = null;
      };
    }, []);

    // 供“完成批注”同步排序使用的最新草稿状态；同时用公开 useInput 的最新快照核对
    // 上一次 void 批量替换/重排的实际结果，不一致时按期望顺序重同步一次（不依赖任何返回值）。
    useEffect(() => {
      if (!sessionId || !input) return;
      const ids = Array.isArray(input.attachmentIds) ? input.attachmentIds.slice() : [];
      runtime.draftState = { sessionId, ids, phase: input.phase || 'plain' };
      runtime.inputActions = props.inputActions || null;
      const expected = runtime.expectedDraftIds;
      if (!expected || expected.sessionId !== sessionId) return;
      if (imageAnnotationIntegrationSameIds(ids, expected.ids)) {
        runtime.expectedDraftIds = null;
        return;
      }
      if (!expected.retried) {
        expected.retried = true;
        try {
          imageAnnotationIntegrationResyncDraft(runtime, sessionId, expected.ids);
        } catch (failure) {
          runtime.expectedDraftIds = null;
          if (typeof runtime.draftErrorSink === 'function') runtime.draftErrorSink('草稿附件同步失败：' + imageAnnotationErrorText(failure));
        }
        return;
      }
      runtime.expectedDraftIds = null;
      if (typeof runtime.draftErrorSink === 'function') runtime.draftErrorSink('草稿附件同步失败：宿主附件顺序未能恢复，请检查后重试。');
    }, [sessionId, input && input.attachmentIds, input && input.phase, props.inputActions]);

    // 文档级拖放监听：与宿主原生语义一致（文件类型判断、嵌套 drag 计数、目录集合、可接受状态）。
    useEffect(() => {
      if (typeof document === 'undefined') return undefined;
      const windowObject = typeof window === 'undefined' ? undefined : window;
      return imageAnnotationIntegrationInstallDropListeners(
        document,
        windowObject,
        canAcceptDrop,
        props.onAddFiles,
        dragDepth,
        setDragActive
      );
    }, [canAcceptDrop, props.onAddFiles]);

    // 新附件加入后滚动到 rail 末尾，保持宿主原有“新项可见”行为。
    useEffect(() => {
      const count = attachments.length;
      if (count > lastCount.current && railRef.current) {
        const node = railRef.current;
        try {
          node.scrollLeft = node.scrollWidth;
        } catch (failure) {
          // 合成环境可能没有滚动属性。
        }
      }
      lastCount.current = count;
    }, [attachments.length]);

    // 注意：本槽位为 session-maybe，同一实例会从“无会话”过渡到“有会话”；
    // 任何提前 return 都必须放在全部 Hook 之后，否则 Hook 数量变化导致 React #310 崩溃。
    const imageItems = [];
    const imageItemByDraftId = new Map();
    for (const attachment of attachments) {
      if (!sessionId || !attachment || attachment.kind !== 'image') continue;
      const info = imageAnnotationIntegrationEnsureDraftTarget(runtime, sessionId, attachment);
      const item = { key: info.key, target: info.target, attachment };
      imageItems.push(item);
      imageItemByDraftId.set(attachment.id, item);
    }

    // 草稿图若已带 token（本运行时同步过，或宿主恢复了带 token 的草稿），尝试 recall 找回评论。
    const recallTokens = imageItems.map(item => item.target.token || '').join('|');
    useEffect(() => {
      if (!sessionId) return;
      for (const item of imageItems) {
        if (item.target.token) imageAnnotationIntegrationScheduleRecall(runtime, sessionId, item.target);
      }
    }, [sessionId, recallTokens]);

    if (!sessionId) return null;

    const openViewerAt = index => {
      const viewerImages = imageItems.map(item => ({
        key: item.key,
        src: item.attachment.previewUrl || item.target.src || '',
        name: item.target.displayName,
        width: item.attachment.width,
        height: item.attachment.height
      }));
      imageAnnotationIntegrationOpenViewer(runtime, sessionId, 'draft', viewerImages, index);
    };

    const clearItem = async item => {
      setError('');
      try {
        await imageAnnotationIntegrationClearComments(runtime, sessionId, item.target);
      } catch (failure) {
        setError('清除图片批注失败：' + imageAnnotationErrorText(failure));
      }
    };

    const children = [];
    for (const attachment of attachments) {
      if (attachment.kind === 'file') {
        children.push(imageAnnotationIntegrationRenderFileCard(attachment, uploads, props));
        continue;
      }
      const item = imageItemByDraftId.get(attachment.id);
      if (!item) continue;
      const count = runtime.store.get(item.key).comments.length;
      const recallError = imageAnnotationIntegrationRecallError(runtime, imageAnnotationIntegrationSentKey(sessionId, item.target.token || ''));
      children.push(h('div', { key: attachment.id, className: 'dsc-iai-rail-item', 'data-image-id': attachment.id },
        h('div', { className: 'dsc-iai-rail-image' },
          h('button', {
            type: 'button',
            className: 'dsc-iai-thumb',
            title: '预览并批注 ' + item.target.displayName,
            'aria-label': '预览并批注 ' + item.target.displayName,
            onClick: () => openViewerAt(imageItems.indexOf(item))
          }, h('img', { src: attachment.previewUrl, alt: item.target.displayName })),
          h('button', {
            type: 'button',
            className: 'dsc-iai-remove',
            title: '移除附件',
            'aria-label': '移除附件 ' + item.target.displayName,
            onClick: event => {
              event.stopPropagation();
              if (typeof props.onRemoveAttachment === 'function') props.onRemoveAttachment(attachment.id);
            }
          }, imageAnnotationIcon('close', 12))),
        count > 0
          ? h('div', { className: 'dsc-iai-pill-row' },
            h(ImageAnnotationPill, {
              count,
              onOpen: () => openViewerAt(imageItems.indexOf(item)),
              onClear: () => { void clearItem(item); }
            }))
          : null,
        recallError
          ? h('button', {
            type: 'button',
            className: 'dsc-iai-recall-error',
            title: recallError,
            onClick: () => imageAnnotationIntegrationRetryRecall(runtime, sessionId, item.target)
          }, '批注恢复失败 · 重试')
          : null));
    }

    // 输入卡片是带 gap 的纵向 flex：无附件也无错误时不能留下空容器，否则会多出一个间隙，
    // 把提示语推离卡片顶部。拖放层为 fixed 定位，不占流内间隙。
    const dropOverlay = dragActive ? h(ImageAnnotationDropOverlay, { blocked: !canAcceptDrop, limits: dropLimits }) : null;
    if (children.length === 0 && !error) return dropOverlay;
    return h('div', { className: 'dsc-iai-rail-wrap', 'data-slot': 'image-annotation-attachments' },
      dropOverlay,
      children.length > 0
        ? h('div', {
          className: 'dsc-iai-rail',
          ref: railRef,
          onWheel: event => {
            const node = railRef.current;
            if (!node || !event || !event.deltaY) return;
            if (node.scrollWidth <= node.clientWidth) return;
            node.scrollLeft += event.deltaY;
          }
        }, children)
        : null,
      error ? h('div', { className: 'dsc-iai-inline-error', role: 'alert' }, error) : null);
  };
}

/* --------------------------- 组件：历史用户图片 --------------------------- */

/* --------------------------- 组件：历史用户图片 --------------------------- */

// 单张历史/回显图片：durable 走授权 loadImage，本地回显直接用 object URL；每张独立 recall/胶囊。
function imageAnnotationIntegrationHistoryCell(props) {
  const runtime = props.runtime;
  const sessionId = props.sessionId;
  const source = props.source;
  const index = props.index;
  const loadImage = props.loadImage;
  imageAnnotationIntegrationUseRevision(runtime);
  const useContextMenu = typeof props.useContextMenu === 'function' ? props.useContextMenu : null;
  const menuBindings = useContextMenu === null ? null : useContextMenu();
  const [loaded, setLoaded] = useState(() => (source && source.preview && source.preview.url ? source.preview.url : null));
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [actionError, setActionError] = useState('');

  const targetInfo = sessionId && source ? imageAnnotationIntegrationEnsureHistoryTarget(runtime, sessionId, source) : null;
  const attachment = source && source.attachment ? source.attachment : null;
  const preview = source && source.preview ? source.preview : null;

  // 历史/回显图片：durable 走授权 loadImage；本地回显直接用自己的 object URL。
  useEffect(() => {
    if (!targetInfo) return undefined;
    if (preview) {
      setLoaded(preview.url || null);
      setLoadError(false);
      if (preview.url) {
        targetInfo.target.src = preview.url;
        if (typeof props.onLoaded === 'function') props.onLoaded(index, preview.url);
      }
      return undefined;
    }
    if (!attachment || typeof loadImage !== 'function') {
      setLoadError(true);
      return undefined;
    }
    let live = true;
    setLoadError(false);
    Promise.resolve(loadImage(attachment)).then(url => {
      if (!live) return;
      setLoaded(url || null);
      if (url) {
        targetInfo.target.src = url;
        if (typeof props.onLoaded === 'function') props.onLoaded(index, url);
      }
    }).catch(() => {
      if (live) setLoadError(true);
    });
    return () => { live = false; };
  }, [sessionId, attachment, preview && preview.url, loadImage, attempt]);

  // 已发送图片带 token 且本地 store 未恢复时，用 Host 持久快照恢复评论。
  const recallToken = targetInfo && targetInfo.target.token ? targetInfo.target.token : '';
  useEffect(() => {
    if (sessionId && targetInfo && recallToken) imageAnnotationIntegrationScheduleRecall(runtime, sessionId, targetInfo.target);
  }, [sessionId, recallToken]);

  if (!source || !targetInfo) return null;

  const count = runtime.store.get(targetInfo.key).comments.length;
  const recallError = imageAnnotationIntegrationRecallError(runtime, targetInfo.key);
  const dimensions = imageAnnotationIntegrationSourceDimensions(source);
  const fit = imageAnnotationIntegrationHistoryFit(dimensions, props.compact === true);
  const displayName = targetInfo.target.displayName;
  const src = loaded || (preview && preview.url) || null;

  const openViewer = () => {
    if (typeof props.onOpen === 'function') props.onOpen(index);
  };

  const menuTarget = src === null ? undefined : {
    kind: 'image',
    value: {
      url: src,
      name: displayName,
      ...(attachment && attachment.mediaType !== undefined ? { mediaType: attachment.mediaType } : {})
    }
  };
  const menuProps = menuBindings && typeof menuBindings.getTriggerProps === 'function'
    ? menuBindings.getTriggerProps(menuTarget, { onClick: openViewer })
    : { onClick: openViewer };

  const clearItem = async () => {
    setActionError('');
    try {
      await imageAnnotationIntegrationClearComments(runtime, sessionId, targetInfo.target);
    } catch (failure) {
      setActionError('清除图片批注失败：' + imageAnnotationErrorText(failure));
    }
  };

  const retryRecall = () => {
    setActionError('');
    imageAnnotationIntegrationRetryRecall(runtime, sessionId, targetInfo.target);
  };

  return h('div', { className: 'dsc-iai-history', 'data-align': props.align === 'start' ? 'start' : 'end' },
    loadError
      ? h('button', {
        type: 'button',
        className: 'dsc-iai-history-error',
        'aria-label': '图片加载失败，点击重试',
        onClick: () => setAttempt(value => value + 1)
      }, '图片加载失败 · 重试')
      : h('button', {
        type: 'button',
        className: 'dsc-iai-history-frame',
        style: { width: fit.width + 'px', height: fit.height + 'px' },
        title: '预览并批注 ' + displayName,
        'aria-label': '预览并批注 ' + displayName,
        ...menuProps
      },
        src
          ? h('img', { src, alt: displayName, style: { objectPosition: fit.objectPosition } })
          : h('span', { className: 'dsc-iai-history-loading' }, '加载中…')),
    count > 0
      ? h('div', { className: 'dsc-iai-pill-row' },
        h(ImageAnnotationPill, { count, onOpen: openViewer, onClear: () => { void clearItem(); } }))
      : null,
    recallError
      ? h('button', { type: 'button', className: 'dsc-iai-recall-error', title: recallError, onClick: retryRecall }, '批注恢复失败 · 重试')
      : null,
    actionError ? h('div', { className: 'dsc-iai-inline-error', role: 'alert' }, actionError) : null);
}

// 一个历史图片 slot：普通 Chat 每次传 1 张；若某个 owner 一次传多张，则完整渲染并支持多图预览导航。
function makeImageAnnotationIntegrationMessageImage(runtime) {
  return function CodexImageAnnotationMessageImages(props) {
    const sessionId = props.sessionId;
    const sources = Array.isArray(props.images) ? props.images : [];
    imageAnnotationIntegrationUseRevision(runtime);
    const loadedRef = useRef(new Map());
    const registerLoaded = useCallback((index, url) => {
      if (url) loadedRef.current.set(index, url);
      else loadedRef.current.delete(index);
    }, []);

    const openAt = async index => {
      if (!sessionId || runtime.disposed) return;
      const entries = [];
      for (let position = 0; position < sources.length; position += 1) {
        const info = imageAnnotationIntegrationEnsureHistoryTarget(runtime, sessionId, sources[position]);
        if (!info) continue;
        let src = loadedRef.current.get(position) || info.target.src || (sources[position].preview && sources[position].preview.url) || '';
        if (!src && typeof props.loadImage === 'function' && sources[position].attachment) {
          try {
            src = await props.loadImage(sources[position].attachment);
          } catch (failure) {
            src = '';
          }
          if (runtime.disposed) return;
          if (src) {
            info.target.src = src;
            loadedRef.current.set(position, src);
          }
        }
        const dimensions = imageAnnotationIntegrationSourceDimensions(sources[position]);
        entries.push({
          key: info.key,
          src: src || '',
          name: info.target.displayName,
          width: dimensions.width,
          height: dimensions.height,
          sourceIndex: position,
          mediaType: sources[position].attachment && sources[position].attachment.mediaType
        });
      }
      if (!entries.length) return;
      const found = entries.findIndex(entry => entry.sourceIndex === index);
      imageAnnotationIntegrationOpenViewer(runtime, sessionId, 'history', entries, found >= 0 ? found : 0);
    };

    if (!sources.length) return null;
    const cells = sources.map((source, index) => h(imageAnnotationIntegrationHistoryCell, {
      key: 'history-image:' + index,
      runtime,
      sessionId,
      source,
      index,
      loadImage: props.loadImage,
      align: props.align,
      compact: props.compact,
      useContextMenu: props.useContextMenu,
      onOpen: openAt,
      onLoaded: registerLoaded
    }));
    if (cells.length === 1) return cells[0];
    return h('div', { className: 'dsc-iai-history-group', 'data-align': props.align === 'start' ? 'start' : 'end' }, cells);
  };
}

/* --------------------------- 组件：预览宿主 --------------------------- */

function makeImageAnnotationIntegrationHost(runtime) {
  return function CodexImageAnnotationHost(props) {
    const viewer = imageAnnotationIntegrationUseViewer(runtime);
    const useContextMenu = props && typeof props.useContextMenu === 'function' ? props.useContextMenu : null;
    const menuBindings = useContextMenu === null ? null : useContextMenu();
    if (!viewer || typeof document === 'undefined' || typeof createPortal !== 'function') return null;
    const menuTarget = image => image && image.src
      ? {
        kind: 'image',
        value: {
          url: image.src,
          name: image.name,
          ...(image.mediaType === undefined ? {} : { mediaType: image.mediaType })
        }
      }
      : undefined;
    const viewerNode = h(ImageAnnotationViewer, {
      images: viewer.images,
      initialIndex: viewer.initialIndex,
      store: runtime.store,
      contextMenuTarget: menuTarget,
      contextMenuProps: menuBindings && typeof menuBindings.getTriggerProps === 'function' ? menuBindings : null,
      onClose: () => imageAnnotationIntegrationCloseViewer(runtime),
      onComplete: payload => imageAnnotationIntegrationCompleteViewer(runtime, viewer, payload)
    });
    return createPortal(viewerNode, document.body);
  };
}

/* ------------------------------ 样式与 Remote ------------------------------ */

function imageAnnotationIntegrationInstallStyles() {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return () => {};
  const style = document.createElement('style');
  style.dataset.dscImageAnnotations = '';
  style.textContent = [imageAnnotationIntegrationUiCssText, imageAnnotationIntegrationOwnCssText].filter(Boolean).join('\n');
  document.head.appendChild(style);
  return () => {
    style.remove();
  };
}

// 客户端 Remote：准备、恢复和显式清除均使用本插件公开服务。
function mountImageAnnotationIntegrationRemote(ctx) {
  const { z } = require('zod');
  const comment = z.object({
    text: z.string().min(1),
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1)
  }).strict();
  const prepareRequest = z.object({
    sessionId: z.string().min(1),
    token: z.string().uuid(),
    comments: z.array(comment).min(1)
  }).strict();
  const prepareResult = z.object({ ok: z.boolean() }).passthrough();
  const recallRequest = z.object({
    sessionId: z.string().min(1),
    token: z.string().uuid()
  }).strict();
  const recallResult = z.object({
    ok: z.boolean(),
    comments: z.array(comment).optional()
  }).passthrough();
  const remote = ctx.remote && typeof ctx.remote.$mount === 'function' ? ctx.remote : null;
  if (!remote) throw new Error('remote 服务尚未就绪');
  return remote.$mount({
    package: PLUGIN_PACKAGE + '/image-annotations',
    descriptors: [
      {
        id: PLUGIN_PACKAGE + '#codexStyleImageAnnotations/clear',
        service: 'codexStyleImageAnnotations', namespace: 'codexStyleImageAnnotations', method: 'clear',
        invocation: { kind: 'direct' },
        parameters: [{ name: 'request', wire: 'request', source: 'json', codec: {
          mode: 'strict', typeSymbol: PLUGIN_PACKAGE + '#image-annotations-clear',
          create: () => recallRequest, jsonSchema: { type: 'object' }
        } }],
        result: { mode: 'strict', typeSymbol: PLUGIN_PACKAGE + '#image-annotations-clear-result', create: () => prepareResult }
      },
      {
        id: PLUGIN_PACKAGE + '#codexStyleImageAnnotations/prepare',
        service: 'codexStyleImageAnnotations',
        namespace: 'codexStyleImageAnnotations',
        method: 'prepare',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: {
            mode: 'strict',
            typeSymbol: PLUGIN_PACKAGE + '#image-annotations-prepare',
            create: () => prepareRequest,
            jsonSchema: { type: 'object' }
          }
        }],
        result: {
          mode: 'strict',
          typeSymbol: PLUGIN_PACKAGE + '#image-annotations-prepare-result',
          create: () => prepareResult
        }
      },
      {
        id: PLUGIN_PACKAGE + '#codexStyleImageAnnotations/recall',
        service: 'codexStyleImageAnnotations',
        namespace: 'codexStyleImageAnnotations',
        method: 'recall',
        invocation: { kind: 'direct' },
        parameters: [{
          name: 'request',
          wire: 'request',
          source: 'json',
          codec: {
            mode: 'strict',
            typeSymbol: PLUGIN_PACKAGE + '#image-annotations-recall',
            create: () => recallRequest,
            jsonSchema: { type: 'object' }
          }
        }],
        result: {
          mode: 'strict',
          typeSymbol: PLUGIN_PACKAGE + '#image-annotations-recall-result',
          create: () => recallResult
        }
      }
    ]
  });
}

/* ------------------------------ 槽位注册 ------------------------------ */

// 单槽位：沿用项目里 scope.slots.entries 计算优先级的方式，压过宿主自带条目；
// 组件停用后条目被移除，宿主原渲染自动恢复。
function imageAnnotationIntegrationRegisterSingleSlot(scope, name, component) {
  return scope.slots.inject(name, () => {
    const priorities = scope.slots.entries(name).map(entry => {
      const value = entry && entry.options ? entry.options.priority : undefined;
      return typeof value === 'number' ? value : 0;
    });
    return scope.slots.register({ name, priority: Math.min(0, ...priorities) - 1 }, component);
  });
}

/* ------------------------------ 挂载入口 ------------------------------ */

// 由外部开关 watcher 调用；返回幂等 dispose，禁用时移除样式/槽位/Remote/监听并丢弃内存状态，
// 不删除 Host 的持久 token 快照（重启后可 resume + recall 恢复）。
function mountCodexImageAnnotations(ctx) {
  const runtime = createImageAnnotationIntegrationRuntime();
  const disposers = [];
  let disposed = false;
  const remember = value => {
    if (!value) return;
    if (typeof value === 'function') disposers.push(value);
    else if (typeof value.dispose === 'function') disposers.push(() => value.dispose());
  };
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    runtime.dispose();
    const list = disposers.splice(0).reverse();
    for (const item of list) {
      try {
        item();
      } catch (error) {
        console.error('[codex-style] 清理图片批注集成失败', error);
      }
    }
  };

  remember(ctx.effect(() => imageAnnotationIntegrationInstallStyles(), 'codex-style: image annotation styles'));

  const remoteFiber = ctx.inject(['remote'], scope => {
    scope.effect(() => mountImageAnnotationIntegrationRemote(scope), 'codex-style: image annotation remote methods');
    // gateway 把命名空间发布为独立服务 'remote.codexStyleImageAnnotations'；
    // Cordis 只允许声明了它的作用域读取，故由子 inject 在发布后接上访问器。
    scope.inject(['remote.codexStyleImageAnnotations'], inner => inner.effect(() => {
      const service = inner.remote.codexStyleImageAnnotations;
      runtime.remoteAccessor = () => service;
      return () => { if (runtime.remoteAccessor && runtime.remoteAccessor() === service) runtime.remoteAccessor = null; };
    }, 'codex-style: image annotation service connection'));
  });
  remember(remoteFiber);

  const conversationFiber = ctx.inject(['conversation'], scope => {
    runtime.conversationService = scope.conversation;
  });
  remember(conversationFiber);

  const slotsFiber = ctx.inject(['slots'], scope => {
    scope.slots.inject('shell.overlay', () => scope.slots.register(
      { name: 'shell.overlay', id: 'codex-style:image-annotations-host' },
      makeImageAnnotationIntegrationHost(runtime)
    ));
    imageAnnotationIntegrationRegisterSingleSlot(scope, 'conversation.input.attachments', makeImageAnnotationIntegrationComposer(runtime));
    imageAnnotationIntegrationRegisterSingleSlot(scope, 'conversation.chat.user.images', makeImageAnnotationIntegrationMessageImage(runtime));
  });
  remember(slotsFiber);

  ctx.effect(() => dispose, 'codex-style: image annotation integration lifetime');
  // 供测试/诊断观察本次挂载的内部状态（不参与宿主契约）。
  try {
    Object.defineProperty(dispose, 'runtime', { value: runtime, configurable: true });
  } catch (error) {
    dispose.runtime = runtime;
  }
  return dispose;
}

// 技能页：直接消费本插件 Host 半提供的 codexStyleSkills 只读目录/正文，不复制宿主技能数据。
// 页面只新增“展示 + 导航 + 草稿初始化”，不提供启停、卸载、安装或 frontmatter 编辑。
const SKILLS_PANEL_ID = 'codex-style-skills';
const SKILLS_PAGE_SIZE = 6;

const SKILL_SOURCE_GROUPS = [
  { id: 'project', label: '项目', sources: ['project-dsh', 'project-agents'] },
  { id: 'personal', label: '个人', sources: ['user-dsh', 'user-agents', 'custom'] },
  { id: 'bundled', label: '内置', sources: ['bundled'] }
];
const SKILL_SOURCE_GROUP_OTHER = { id: 'other', label: '其他来源' };

function mountSkillsRemote(ctx) {
  const { z } = require('zod');
  const scope = z.object({ sessionId: z.string().optional(), cwd: z.string().optional() }).passthrough();
  const skill = z.object({
    name: z.string(), description: z.string(), whenToUse: z.string().optional(), path: z.string().optional(),
    invocation: z.object({ modelInvocable: z.boolean(), userInvocable: z.boolean() }).passthrough(),
    source: z.string(), provider: z.string()
  }).passthrough();
  const catalog = z.object({
    skills: z.array(skill), complete: z.boolean(), unavailable: z.string().optional(),
    scope: z.object({ cwd: z.string().optional(), session: z.boolean().optional(), preset: z.string().optional() }).passthrough().optional()
  }).passthrough();
  const definition = z.union([z.null(), skill.extend({ content: z.string() }).passthrough()]);
  return ctx.remote.$mount({
    package: PLUGIN_PACKAGE + '/skills',
    descriptors: [
      { id: PLUGIN_PACKAGE + '#codexStyleSkills/catalog', service: 'codexStyleSkills', namespace: 'codexStyleSkills', method: 'catalog', invocation: { kind: 'direct' },
        parameters: [{ name: 'request', wire: 'request', source: 'json', codec: { mode: 'strict', typeSymbol: PLUGIN_PACKAGE + '#skills-scope', create: () => scope, jsonSchema: { type: 'object' } } }],
        result: { mode: 'strict', typeSymbol: PLUGIN_PACKAGE + '#skills-catalog', create: () => catalog } },
      { id: PLUGIN_PACKAGE + '#codexStyleSkills/content', service: 'codexStyleSkills', namespace: 'codexStyleSkills', method: 'content', invocation: { kind: 'direct' },
        parameters: [{ name: 'request', wire: 'request', source: 'json', codec: { mode: 'strict', typeSymbol: PLUGIN_PACKAGE + '#skills-content-request', create: () => z.object({ name: z.string(), sessionId: z.string().optional(), cwd: z.string().optional() }).passthrough(), jsonSchema: { type: 'object' } } }],
        result: { mode: 'strict', typeSymbol: PLUGIN_PACKAGE + '#skills-content', create: () => definition } }
    ]
  });
}

function unwrapRemote(answer) {
  if (answer !== null && typeof answer === 'object' && 'ok' in answer) {
    if (!answer.ok) throw new Error(answer.error?.message || '技能服务返回错误');
    return answer.value;
  }
  return answer;
}

/**
 * Resolve the visible scope. No retained main Session means the global catalog, never a guessed project;
 * `agentPreset` rides along so a new draft keeps a preset that carries this skill.
 */
function skillScopeOf(ctx) {
  const sessions = ctx.sessions.list.getSnapshot();
  const workspaces = ctx.workspaces.list.getSnapshot();
  const byId = sessions.byId || {};
  const sessionId = (sessions.ids || []).find(id => (byId[id]?.retainedBy?.mainView ?? 0) > 0);
  if (sessionId === undefined) return { cwd: undefined, workspaceTitle: '' };
  const workspace = (workspaces.items || []).find(row => row.sessionIds?.includes(sessionId));
  const summary = byId[sessionId] || {};
  return {
    sessionId,
    cwd: summary.cwd,
    workspaceId: workspace?.workspaceId,
    workspaceTitle: workspace?.title || workspace?.path || '',
    agentPreset: summary.projectionValues?.agentPreset
  };
}

function scopeKeyOf(scope) { return JSON.stringify([scope.sessionId ?? null, scope.cwd ?? null]); }
function scopeRequest(scope) {
  return { ...(scope.sessionId === undefined ? {} : { sessionId: scope.sessionId }), ...(scope.cwd === undefined ? {} : { cwd: scope.cwd }) };
}

function createSkillsController(ctx) {
  const initialScope = skillScopeOf(ctx);
  const store = createSnapshotStore({ phase: 'idle', skills: [], complete: true, unavailable: '', error: '', refreshing: false, scope: initialScope, scopeKey: scopeKeyOf(initialScope) });
  let generation = 0;
  let disposed = false;
  // Cordis 只在声明了 'remote.codexStyleSkills' 的作用域里暴露该命名空间；由独立 inject 连接注入。
  let service;
  let connectedListener = null;
  // 作用范围一变就丢弃旧范围的数据；详情由页面按 scopeKey 关闭，避免同名技能串正文。
  const syncScope = scope => {
    const key = scopeKeyOf(scope);
    const current = store.getSnapshot();
    if (key === current.scopeKey) return current;
    const next = { ...current, scope, scopeKey: key, skills: [], complete: true, unavailable: '', error: '', phase: current.phase === 'idle' ? 'idle' : 'loading' };
    store.set(next);
    return next;
  };
  const load = async () => {
    if (disposed) return;
    const scope = skillScopeOf(ctx);
    syncScope(scope);
    const key = scopeKeyOf(scope);
    const current = generation += 1;
    store.set({ ...store.getSnapshot(), refreshing: true, error: '', unavailable: '' });
    try {
      const remote = service;
      if (remote === undefined) {
        if (!disposed && current === generation) store.set({ ...store.getSnapshot(), phase: 'unavailable', unavailable: '技能服务尚未就绪', refreshing: false });
        return;
      }
      const value = unwrapRemote(await remote.catalog(scopeRequest(scope)));
      if (disposed || current !== generation) return;
      const latest = store.getSnapshot();
      if (latest.scopeKey !== key) return;
      // complete=false 只代表来源不完整；同 scope 已有一份成功数据时保留它并提示。
      const keepPrevious = value.complete === false && latest.skills.length > 0;
      store.set({ ...latest, phase: 'ready', skills: keepPrevious ? latest.skills : (value.skills || []), complete: value.complete !== false, unavailable: '', error: '', refreshing: false });
    } catch (error) {
      if (disposed || current !== generation) return;
      const latest = store.getSnapshot();
      if (latest.scopeKey !== key) return;
      const message = error?.message || String(error);
      store.set({ ...latest, phase: latest.skills.length > 0 ? 'ready' : 'error', error: message, refreshing: false });
    }
  };
  const content = async (skill, scope) => {
    const remote = service;
    if (remote === undefined) throw new Error('技能服务尚未就绪');
    return unwrapRemote(await remote.content({ name: skill.name, ...scopeRequest(scope) }));
  };
  // 命名空间就绪/断开时由外部调用；已显示“尚未就绪”的页面在连上后自动重读。
  const connect = remote => {
    service = remote;
    if (typeof connectedListener === 'function') connectedListener();
    return () => { if (service === remote) service = undefined; };
  };
  const onConnected = listener => { connectedListener = listener; return () => { if (connectedListener === listener) connectedListener = null; }; };
  return { store, load, content, connect, onConnected, dispose() { disposed = true; generation += 1; service = undefined; connectedListener = null; } };
}

function groupSkills(skills) {
  const groups = [];
  const rest = [];
  for (const skill of skills) {
    const group = SKILL_SOURCE_GROUPS.find(row => row.sources.includes(skill.source));
    if (group === undefined) { rest.push(skill); continue; }
    let bucket = groups.find(row => row.id === group.id);
    if (bucket === undefined) { bucket = { id: group.id, label: group.label, skills: [] }; groups.push(bucket); }
    bucket.skills.push(skill);
  }
  if (rest.length > 0) groups.push({ ...SKILL_SOURCE_GROUP_OTHER, skills: rest });
  return groups.filter(group => group.skills.length > 0);
}

// 自绘实心立方体：无真实图标元数据时的唯一 fallback，按名称在黄 / 紫两款原创配色中选择。
function SkillCube({ size = 40, tone = 'amber' }) {
  const palette = tone === 'violet'
    ? { top: '#9b7cf2', left: '#7350d8', right: '#5a3cb8', edge: '#c3b0ff' }
    : { top: '#f4c95d', left: '#d59b2d', right: '#a9741c', edge: '#ffe29a' };
  return h('svg', { viewBox: '0 0 40 40', width: size, height: size, 'aria-hidden': true, className: 'dsc-skill-cube' },
    h('path', { d: 'M20 4 35 12.5 20 21 5 12.5Z', fill: palette.top }),
    h('path', { d: 'M5 12.5 20 21v15L5 27.5Z', fill: palette.left }),
    h('path', { d: 'M35 12.5 20 21v15l15-8.5Z', fill: palette.right }),
    h('path', { d: 'M20 4 35 12.5 20 21 5 12.5Z', fill: 'none', stroke: palette.edge, strokeWidth: 1.1, opacity: .55 }));
}
function cubeTone(skill) {
  let hash = 0;
  for (const char of String(skill.name)) hash = (hash * 31 + char.charCodeAt(0)) % 997;
  return hash % 2 === 0 ? 'amber' : 'violet';
}

function SkillCard({ skill, onOpen }) {
  return h('button', { type: 'button', className: 'dsc-skill-card', onClick: e => onOpen(skill, e.currentTarget) },
    h('span', { className: 'dsc-skill-card-icon' }, h(SkillCube, { tone: cubeTone(skill) })),
    h('span', { className: 'dsc-skill-card-copy' },
      h('span', { className: 'dsc-skill-card-title' }, skill.name),
      h('span', { className: 'dsc-skill-card-desc' }, skill.description)),
    skill.invocation?.modelInvocable && h('span', { className: 'dsc-skill-card-flag', title: '模型可自动调用', 'aria-label': '模型可自动调用' }, h(Icon, { name: 'check', size: 14 })));
}

function SkillSection({ group, expanded, onToggle, onOpen, query }) {
  const visible = query === '' && !expanded ? group.skills.slice(0, SKILLS_PAGE_SIZE) : group.skills;
  const hidden = group.skills.length - visible.length;
  const names = group.skills.slice(SKILLS_PAGE_SIZE).map(skill => skill.name).slice(0, 2).join('、');
  return h('section', { className: 'dsc-skills-section' },
    h('h2', { className: 'dsc-skills-section-title' }, group.label),
    h('div', { className: 'dsc-skills-grid' }, visible.map(skill => h(SkillCard, { key: skill.name, skill, onOpen }))),
    query === '' && group.skills.length > SKILLS_PAGE_SIZE && h('button', { type: 'button', className: 'dsc-skills-more', onClick: onToggle },
      expanded ? '收起' : `查看 ${names}，另有 ${hidden} 项`));
}

/** Mirror the native client helper exactly: no empty-segment filtering, colons kept literal. */
function skillFileAddress(sessionId, cwd, path) {
  const encodeSegment = segment => encodeURIComponent(segment).replace(/%3A/gi, ':');
  const encodePath = value => value.split('/').map(encodeSegment).join('/');
  const normalized = path.replace(/\\/g, '/');
  const root = (cwd || '').replace(/\\/g, '/').replace(/\/+$/, '');
  const address = root !== '' && normalized.startsWith(root + '/') ? normalized.slice(root.length + 1) : normalized;
  return 'dsh-resource://file/session/' + encodeSegment(sessionId) + '/' + encodePath(address);
}

function draftFailureText(error) { return error?.message || String(error); }

async function startFreshDraft(ctx, scope, prompt) {
  // 新建 Session 后打开；用宿主 retained reference 等待就绪，再用 reference.binding 初始化草稿。
  // 绝不调用发送、提交或模型接口；只对新建 ID 写命令。
  const request = {};
  if (scope?.workspaceId !== undefined) request.workspaceId = scope.workspaceId;
  else if (scope?.cwd !== undefined) request.cwd = scope.cwd;
  if (scope?.agentPreset !== undefined) request.agentPreset = scope.agentPreset;
  const sessionId = await ctx.sessions.create(request);
  if (typeof sessionId !== 'string' || sessionId === '') throw new Error('宿主未返回新会话');
  ctx.uiWorkspace.openSession(sessionId);
  const conversation = ctx.get('conversation');
  if (conversation?.input?.requestDraftInitialization === undefined) throw new Error('当前宿主未提供草稿初始化接口');
  await ctx.sessions.using(sessionId, { source: 'codexStyleSkills' }, async reference => {
    const binding = reference?.binding;
    if (binding === undefined) throw new Error('新会话尚未就绪');
    const outcome = conversation.input.requestDraftInitialization(binding, { prompt, whenDraftExists: 'replace' });
    if (outcome === 'blocked') throw new Error('草稿初始化被宿主拒绝');
  });
  ctx.layout.selectPanel(null);
  return sessionId;
}

class MarkdownBoundary extends React.Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) {
      return h('div', { className: 'dsc-skills-preview-note', role: 'alert' }, 'Markdown 渲染失败，已显示原始正文。', h('pre', { className: 'dsc-skills-plain' }, this.props.text));
    }
    return this.props.children;
  }
}

let SKILL_PRIMITIVES;
function skillPrimitives() {
  if (SKILL_PRIMITIVES === undefined) {
    try { SKILL_PRIMITIVES = require('@deepseek-ai/dsh-client-ui-primitives'); } catch { SKILL_PRIMITIVES = null; }
  }
  return SKILL_PRIMITIVES;
}
// 契约取自宿主客户端 markdownLabels：code.copyLabel / copiedLabel / toolbarLabels{codeLabel,wrapLabel,unwrapLabel}
// 与 footnotes；中文值取自 @deepseek-ai/dsh-client-locale 的 zh 字典，缺失任一键会被代码块组件直接读取而崩溃。
const SKILL_MARKDOWN_LABELS = {
  code: {
    copyLabel: '复制',
    copiedLabel: '复制成功',
    toolbarLabels: { codeLabel: '代码块', wrapLabel: '自动换行', unwrapLabel: '取消自动换行' }
  },
  footnotes: '脚注'
};
function SkillMarkdown({ text }) {
  const primitives = skillPrimitives();
  if (primitives?.MarkdownText === undefined) return h('pre', { className: 'dsc-skills-plain' }, text);
  return h(MarkdownBoundary, { text }, h(primitives.MarkdownText, { text, labels: SKILL_MARKDOWN_LABELS }));
}

function dialogFocusables(dialog) {
  if (!dialog) return [];
  return [...dialog.querySelectorAll('button, [href], input, [tabindex]:not([tabindex="-1"])')].filter(node => !node.disabled && node.getClientRects().length > 0);
}

function SkillsDetail({ ctx, controller, scope, skill, onClose, restoreFocus }) {
  const [state, setState] = useState({ phase: 'loading', content: '', error: '' });
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [trying, setTrying] = useState(false);
  const busy = useRef(false);
  const menuAnchor = useRef(null);
  const dialogRef = useRef(null);
  const closeButton = useRef(null);
  useEffect(() => {
    let active = true;
    setState({ phase: 'loading', content: '', error: '' });
    controller.content(skill, scope).then(value => { if (active) setState({ phase: 'ready', content: value?.content || '', error: value === null ? '该技能已不在当前范围' : '' }); },
      error => { if (active) setState({ phase: 'error', content: '', error: draftFailureText(error) }); });
    return () => { active = false; };
  }, [skill.name, scope.sessionId, scope.cwd]);
  useEffect(() => {
    closeButton.current?.focus();
    return () => { restoreFocus?.(); };
  }, []);
  const run = async action => {
    setNotice('');
    try { await action(); } catch (error) { setNotice(draftFailureText(error)); }
  };
  const withMenu = action => { setMenuOpen(false); run(action); };
  const openResource = () => {
    if (skill.path === undefined) return Promise.reject(new Error('该技能没有可打开的文件'));
    if (scope.sessionId !== undefined && ctx.sidebarRight?.openResource !== undefined) {
      ctx.sidebarRight.openResource(skillFileAddress(scope.sessionId, scope.cwd, skill.path));
      return Promise.resolve();
    }
    return ctx.remote.session.openWorkspacePath({ path: skill.path }).then(answer => {
      if (!answer?.ok) throw new Error('宿主未能打开该文件');
    });
  };
  const reveal = () => skill.path === undefined ? Promise.reject(new Error('该技能没有文件路径'))
    : ctx.remote.session.openWorkspacePath({ path: skill.path, action: 'reveal' }).then(answer => { if (!answer?.ok) throw new Error('宿主未能定位该文件'); });
  const copyMarkdown = async () => {
    let content = state.content;
    if (content === '') { const value = await controller.content(skill, scope); content = value?.content || ''; }
    if (content === '') throw new Error('该技能没有可复制的正文');
    if (navigator.clipboard?.writeText === undefined) throw new Error('当前窗口不支持剪贴板');
    await navigator.clipboard.writeText(content);
  };
  const tryNow = async () => {
    if (busy.current) return;
    busy.current = true;
    setTrying(true);
    setNotice('');
    try {
      await startFreshDraft(ctx, scope, `/${skill.name} `);
      onClose();
    } catch (error) { setNotice(draftFailureText(error)); } finally { busy.current = false; setTrying(false); }
  };
  const onKeyDown = event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (menuOpen) setMenuOpen(false); else onClose();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = dialogFocusables(dialogRef.current);
    if (focusable.length === 0) return;
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  };
  const hasPath = skill.path !== undefined;
  // 原生 MarkdownText 的 labels 代码块契约不可为空；userInvocable=false 时不得出现“立即试用”命令按钮。
  const canTry = skill.invocation?.userInvocable !== false;
  const iconNode = h('span', { className: 'dsc-skills-dialog-icon' }, h(SkillCube, { tone: cubeTone(skill) }));
  const actionsNode = h('div', { className: 'dsc-skills-dialog-headactions' },
    h('button', { type: 'button', ref: menuAnchor, className: 'dsc-icon-button', title: '更多', 'aria-label': '更多', 'aria-haspopup': 'menu', 'aria-expanded': menuOpen, onClick: () => setMenuOpen(!menuOpen) },
      h('svg', { viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': true }, [4, 8, 12].map(x => h('circle', { key: x, cx: x, cy: 8, r: 1.4, fill: 'currentColor' })))),
    h('button', { type: 'button', ref: closeButton, className: 'dsc-icon-button', title: '关闭', 'aria-label': '关闭', onClick: onClose }, h(Icon, { name: 'close', size: 16 })));
  const headRow = h('div', { className: 'dsc-skills-dialog-headrow' }, iconNode, actionsNode);
  const menuNode = menuOpen && h(Popover, { anchor: menuAnchor, onClose: () => setMenuOpen(false), label: '技能操作', width: 220, placement: 'bottom' },
    hasPath && h(Option, { title: '打开', icon: 'arrowUpRight', onClick: () => withMenu(openResource) }),
    hasPath && h(Option, { title: '在文件资源管理器中显示', icon: 'folder', onClick: () => withMenu(reveal) }),
    h(Option, { title: '复制 Markdown', onClick: () => withMenu(copyMarkdown) }));
  const previewNode = h('div', { className: 'dsc-skills-preview' },
    state.phase === 'loading' && h('div', { className: 'dsc-skills-preview-note' }, '正在读取正文…'),
    state.phase === 'error' && h('div', { className: 'dsc-skills-preview-note', role: 'alert' }, state.error),
    state.phase === 'ready' && state.content === '' && h('div', { className: 'dsc-skills-preview-note' }, state.error || '该技能没有正文'),
    state.phase === 'ready' && state.content !== '' && h(SkillMarkdown, { text: state.content }));
  const footNode = h('div', { className: 'dsc-skills-dialog-foot' },
    notice !== '' && h('span', { className: 'dsc-skills-dialog-notice', role: 'alert' }, notice),
    canTry && h('button', { type: 'button', className: 'dsc-skills-try', disabled: trying, 'aria-disabled': trying ? 'true' : undefined, onClick: tryNow }, h(Icon, { name: 'chat', size: 15 }), trying ? '正在新建草稿…' : '立即试用'));
  // dialog 必须是 overlay 的唯一子节点，且完整包住 headrow / 标题 / 描述 / 预览 / 底栏。
  const dialogNode = h('div', { ref: dialogRef, className: 'dsc-skills-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'dsc-skill-title', tabIndex: -1, onKeyDown },
    headRow,
    menuNode,
    h('div', { className: 'dsc-skills-dialog-title' }, h('h2', { id: 'dsc-skill-title' }, skill.name), h('span', { className: 'dsc-skills-dialog-kind' }, 'Skill')),
    h('p', { className: 'dsc-skills-dialog-desc' }, skill.description),
    previewNode,
    footNode);
  return createPortal(h('div', { className: 'dsc-ui dsc-skills-overlay', onPointerDown: e => { if (e.target === e.currentTarget) onClose(); } }, dialogNode), document.body);
}

function SkillsPage({ ctx, controller, active }) {
  const [expanded, setExpanded] = useState({});
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const state = useSource(controller.store);
  const sessions = useSource(ctx.sessions.list);
  const workspaces = useSource(ctx.workspaces.list);
  const scope = useMemo(() => skillScopeOf(ctx), [sessions, workspaces]);
  useEffect(() => { if (active) controller.load(); }, [active, scope.sessionId, scope.cwd]);
  useEffect(() => (active ? controller.onConnected(() => controller.load()) : undefined), [active]);
  useEffect(() => { setSelected(null); }, [state.scopeKey]);
  const filtered = query === '' ? state.skills : state.skills.filter(skill => (skill.name + ' ' + skill.description + ' ' + (skill.whenToUse || '')).toLowerCase().includes(query.toLowerCase()));
  const groups = groupSkills(filtered);
  const rangeLabel = scope.workspaceTitle || (scope.cwd ? scope.cwd.replace(/^.*[\\/]/, '') : '全局技能');
  const onOpen = (skill, anchor) => setSelected({ skill, scope: { ...scope }, anchor });
  const closeDetail = () => {
    const anchor = selected?.anchor;
    setSelected(null);
    if (anchor?.isConnected) anchor.focus();
  };
  return h('div', { className: 'dsc-ui dsc-skills-page' },
    h('header', { className: 'dsc-skills-header' },
      h('div', { className: 'dsc-skills-heading' }, h('h1', null, '技能'), h('p', null, '通过任务专用技能扩展 DSH')),
      h('div', { className: 'dsc-skills-toolbar' },
        h('span', { className: 'dsc-skills-scope', title: scope.cwd || '全局' }, rangeLabel),
        h('label', { className: 'dsc-skills-search' }, h(Icon, { name: 'search', size: 14 }), h('input', { type: 'search', value: query, placeholder: '搜索技能', 'aria-label': '搜索技能', onChange: e => setQuery(e.target.value) })),
        h('button', { type: 'button', className: 'dsc-icon-button', title: '刷新', 'aria-label': '刷新', onClick: () => controller.load() }, h(IconRefreshOutlineRegular, { size: 16 })))),
    state.phase === 'loading' && h('div', { className: 'dsc-skills-state' }, '正在读取技能…'),
    state.phase === 'unavailable' && h('div', { className: 'dsc-skills-state' }, `技能服务尚未就绪：${state.unavailable}`),
    state.phase === 'error' && h('div', { className: 'dsc-skills-state dsc-skills-state-error', role: 'alert' }, state.error, h('button', { type: 'button', onClick: () => controller.load() }, '重试')),
    state.phase === 'ready' && state.error !== '' && h('div', { className: 'dsc-skills-state dsc-skills-state-warn', role: 'alert' }, `刷新失败，显示上次结果：${state.error}`),
    state.phase === 'ready' && !state.complete && h('div', { className: 'dsc-skills-state dsc-skills-state-warn' }, '部分来源暂不可见，目录可能不完整。'),
    state.phase === 'ready' && groups.length === 0 && h('div', { className: 'dsc-skills-state' }, query === '' ? '当前范围没有技能' : `没有匹配“${query}”的技能`),
    groups.map(group => h(SkillSection, { key: group.id, group, query, expanded: expanded[group.id] === true, onToggle: () => setExpanded({ ...expanded, [group.id]: !(expanded[group.id] === true) }), onOpen })),
    selected !== null && h(SkillsDetail, { ctx, controller, scope: selected.scope, skill: selected.skill, onClose: closeDetail, restoreFocus: () => { if (selected.anchor?.isConnected) selected.anchor.focus(); } }));
}

function registerSkillsPage(ctx) {
  // 单次注入：先 $mount 发布 namespace，再注册页面；页面本身不等待 remote.codexStyleSkills。
  // 只声明 remote 与页面所需服务，避免"等 namespace、namespace 等 $mount"的循环。
  return ctx.inject(['slots', 'remote', 'sessions', 'workspaces', 'uiSession', 'uiWorkspace', 'layout', 'sidebarRight'], scope => {
    scope.effect(() => mountSkillsRemote(scope), 'codex-style: skills remote methods');
    const controller = createSkillsController(scope);
    scope.effect(() => () => controller.dispose(), 'codex-style: skills catalog');
    // 页面不等命名空间；命名空间由 $mount 发布后，这个子 inject 才激活并把服务交给 controller。
    scope.inject(['remote.codexStyleSkills'], inner => inner.effect(() => controller.connect(inner.remote.codexStyleSkills), 'codex-style: skills service connection'));
    scope.slots.inject('main', function* () {
      yield scope.slots.register({ name: 'main', key: SKILLS_PANEL_ID }, function SkillsMain() {
        const panel = useSource(scope.layout.panelInfo);
        return h(SkillsPage, { ctx: scope, controller, active: panel.activePanelId === SKILLS_PANEL_ID });
      });
    });
  });
}

// 自研插件更新已退役：本文件只保留 DSH 本体更新入口。
// 沿用 Electron preload 的 dshDesktop.updates（与原生设置行指示器同一入口）；
// 检查、下载、校验、停止任务确认与重启安装全部由宿主主进程负责，这里只呈现状态并转交点击。
const DESKTOP_UPDATE_BUSY = ['checking', 'downloading', 'verifying', 'installing'];
const DESKTOP_UPDATE_FAILURES = {
  check: '检查更新失败，请稍后重试。', 'check-network': '检查更新失败，请检查网络连接后重试。',
  download: '下载更新失败，请重试。', 'download-network': '下载更新失败，请检查网络连接后重试。',
  install: '安装更新失败，请稍后重试。', 'install-network': '安装更新失败，请检查网络连接后重试。',
  'stop-failed': '未能安全停止任务，更新尚未安装，请稍后重试。', 'tasks-changed': '有新任务开始运行，请重新确认是否停止任务并更新。',
  'tasks-unavailable': '无法确认任务状态，请在工作区就绪后重试更新。'
};
function createDesktopUpdateSource() {
  const store = createSnapshotStore({ available: false, failed: false, opening: false });
  let bridge, live = false;
  const patch = next => { if (live) store.set({ ...store.getSnapshot(), ...next }); };
  return {
    store,
    start(carrier) {
      const candidate = carrier?.protocolVersion === 1 ? carrier.updates : undefined;
      if (!candidate || ['status', 'open', 'subscribe'].some(name => typeof candidate[name] !== 'function')) return;
      bridge = candidate; live = true;
      let received = false;
      store.set({ available: true, failed: false, opening: false });
      const unsubscribe = bridge.subscribe(presentation => { received = true; patch({ presentation, failed: false }); });
      bridge.status().then(presentation => { if (!received) patch({ presentation }); }, () => { if (!received) patch({ failed: true }); });
      return () => { live = false; bridge = undefined; unsubscribe?.(); store.set({ available: false, failed: false, opening: false }); };
    },
    // 与原生指示器一致：忙碌阶段忽略点击，后续点击并入宿主正在进行的同一操作。
    open() {
      const state = store.getSnapshot();
      if (!live || state.opening || DESKTOP_UPDATE_BUSY.includes(state.presentation?.phase)) return;
      const target = bridge;
      patch({ opening: true });
      Promise.resolve().then(() => target.open()).catch(() => patch({ failed: true })).finally(() => patch({ opening: false }));
    }
  };
}
function desktopUpdateView({ presentation: state, failed, opening }) {
  if (failed) return { kind: 'error', label: '重试更新', detail: '暂时无法读取更新状态，点击重试。' };
  if (!state || state.phase === 'idle') return null;
  const version = state.version ? 'v' + state.version : '';
  const percent = Math.min(100, Math.max(0, Math.floor(state.percent ?? 0)));
  const view = {
    available: { kind: 'download', label: '有可用更新', detail: (version ? '新版本 ' + version + '，' : '') + '点击下载并安装' },
    downloading: { kind: 'progress', percent, label: '正在下载更新 ' + percent + '%', detail: version && '目标版本 ' + version },
    verifying: { kind: 'busy', label: '正在校验更新文件…', detail: version },
    ready: { kind: 'download', label: '更新已就绪', detail: (version ? version + ' 已下载，' : '') + '点击安装并重启' },
    installing: { kind: 'busy', label: '正在准备重启…', detail: version },
    checking: { kind: 'busy', label: '正在检查更新…', detail: '' },
    error: { kind: 'error', label: '重试更新', detail: DESKTOP_UPDATE_FAILURES[state.failure] ?? DESKTOP_UPDATE_FAILURES.install }
  }[state.phase];
  return view && opening && view.kind !== 'progress' ? { ...view, kind: 'busy' } : view ?? null;
}
const DESKTOP_UPDATE_RING = 2 * Math.PI * 6;
function DesktopUpdateGlyph({ view }) {
  const svg = (children, props = {}) => h('svg', { viewBox: '0 0 16 16', width: 16, height: 16, fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, ...props }, children);
  if (view.kind === 'progress') return svg([
    h('circle', { key: 'track', cx: 8, cy: 8, r: 6, strokeOpacity: 0.32, strokeWidth: 2 }),
    h('circle', { key: 'value', className: 'dsc-desktop-update-ring', cx: 8, cy: 8, r: 6, strokeWidth: 2, strokeLinecap: 'butt', transform: 'rotate(-90 8 8)', strokeDasharray: DESKTOP_UPDATE_RING * view.percent / 100 + ' ' + DESKTOP_UPDATE_RING })
  ]);
  if (view.kind === 'busy') return svg(h('path', { d: 'M8 2.5a5.5 5.5 0 1 1-5.5 5.5' }), { className: 'dsc-update-spin' });
  if (view.kind === 'error') return svg(h('path', { d: 'M8 4v5m0 2.6v.1', strokeWidth: 1.9 }));
  return svg(h('path', { d: 'M8 2.8v7.1M5.2 7.3 8 10.1l2.8-2.8M3.2 9.8v1.4c0 1 .8 1.8 1.8 1.8h6c1 0 1.8-.8 1.8-1.8V9.8' }));
}
// 位于设置齿轮正上方：发现新版显示蓝圆箭头，下载中换为环形进度，悬停显示进度与目标版本。
function DesktopUpdateRailButton({ source }) {
  const state = useSource(source.store);
  const tipId = useId();
  const view = state.available ? desktopUpdateView(state) : null;
  if (!view) return null;
  const busy = view.kind === 'busy' || view.kind === 'progress';
  return h('div', { className: 'dsc-desktop-update', 'data-update-phase': state.failed ? 'failed' : state.presentation.phase },
    h('button', { type: 'button', className: 'dsc-desktop-update-button', 'aria-label': view.label, 'aria-describedby': tipId, 'aria-disabled': busy, onClick: () => { if (!busy) source.open(); } },
      h('span', { className: 'dsc-desktop-update-dot', 'data-kind': view.kind }, h(DesktopUpdateGlyph, { view }))),
    h('span', { id: tipId, role: 'tooltip', className: 'dsc-desktop-update-tip' },
      h('strong', null, view.label),
      view.detail && h('span', null, view.detail),
      view.kind === 'progress' && h('span', { className: 'dsc-update-progress', 'aria-hidden': true }, h('span', { className: 'dsc-update-progress-fill', style: { transform: 'scaleX(' + view.percent / 100 + ')' } }))));
}

// 可选正文呈现：只使用公开组件清单、Slot 与 data-* 锚点。
// 子路径宿主组件没有独立客户端包，主界面按它的实际 Cordis 启停装卸本效果。
// DSH 0.2.2 默认保留所有助手回复；收起过程时补齐过程自述的可见性。
// 回复行由公开 turn/kind/group-part 锚点定位，最终回答沿用宿主的最后回复边界。
function bodyCollapsedReplyCss(turn, hasAnswer) {
  const reply = `[data-chat-turn="${turn}"][data-chat-flow-kind="assistant-step"]:not([data-chat-group-part="reasoning"])`;
  const earlier = hasAnswer ? `:has(~ ${reply})` : '';
  return `body[data-dsc-codex-body] [data-chat-turn="${turn}"][data-chat-flow-kind="turn-process"]:has(.dsc-body-turn__label[aria-expanded="false"]) ~ ${reply}${earlier} { display: none; }`;
}

function bodyDuration(milliseconds) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return `${hours ? hours + '小时' : ''}${minutes ? minutes + '分钟' : ''}${seconds % 60}秒`;
}

function CodexTurnProcess({ node, turnProcess, useSession }) {
  const turn = node.location.kind === 'turn' || node.location.kind === 'step' ? node.location.turn : undefined;
  const sessionRunning = useSession(snapshot => snapshot.running);
  const running = turn?.status === 'open' && sessionRunning;
  const start = turn?.start?.time;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!running || !Number.isFinite(start)) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running, start]);
  if (!turn || (!running && turn.status !== 'closed')) return null;
  const end = running ? now : turn.end?.time;
  const duration = Number.isFinite(start) && Number.isFinite(end) ? bodyDuration(Math.max(0, end - start)) : '';
  const reason = turn.end?.data?.reason?.kind;
  const stopped = reason === 'aborted' || reason === 'interrupted';
  const failed = reason === 'error';
  // 异常和中断保持原回合始终展开的语义，不隐藏失败与审批信息。
  const canCollapse = !running && !stopped && !failed && !!turnProcess?.foldable && !!turnProcess?.hasContent;
  const open = !turnProcess?.foldable || !!turnProcess?.open;
  const label = `已处理${duration ? ' ' + duration : ''}${stopped ? ' · 已停止' : failed ? ' · 出错' : ''}`;
  return h('div', { className: 'dsc-body-turn', 'data-dsc-body-running': running || undefined },
    h('span', { className: 'dsc-body-turn__status', role: 'status', 'aria-live': 'polite', 'aria-atomic': true }, running ? '正在处理' : stopped ? '已停止' : failed ? '处理出错' : '处理完成'),
    h('button', {
      type: 'button', className: 'dsc-body-turn__label', disabled: !canCollapse,
      'data-turn-process': node.data.turn,
      'data-turn-process-messages': node.data.messageCount,
      'data-turn-process-tool-calls': node.data.toolCallCount,
      'data-turn-process-subagents': node.data.subagentCount,
      'aria-expanded': canCollapse ? open : undefined,
      onClick: canCollapse ? () => turnProcess.setOpen(!open) : undefined
    }, h('span', null, label), canCollapse && h('svg', { viewBox: '0 0 16 16', width: 12, height: 12, fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, 'aria-hidden': true }, h('path', { d: 'm5 6 3 3 3-3' }))),
    h('div', { className: 'dsc-body-turn__divider', 'aria-hidden': true }),
    canCollapse && !open && h('style', null, bodyCollapsedReplyCss(node.data.turn, turnProcess.spec.answerStep != null)));
}

const DSC_BODY_EXPAND_CONTROL = '.dsc-body-turn__label[aria-expanded], [data-process-activity][aria-controls][aria-expanded], [data-sample="bash"][aria-expanded], [data-tool] [data-disclosure-row][aria-expanded], [data-variant="think"] [data-disclosure-row][aria-expanded]';
const DSC_BODY_THINKING_HOST = '[data-process-activity="thinking"]';
const DSC_BODY_THINKING_HEADER = `${DSC_BODY_THINKING_HOST}:has(> [data-shimmer])`;
const DSC_BODY_THINKING_TEXT = ':scope > [data-shimmer] > :first-child > :first-child';
const DSC_BODY_THINKING_DETAIL = 'data-dsc-body-thinking-detail';
const DSC_BODY_THINKING_LABEL = '正在思考';

function dscBodyTurnRows(header) {
  const turn = header.closest('[data-chat-flow-kind="turn-process"][data-chat-turn]');
  if (!turn) return [];
  const rows = [];
  for (let row = turn.nextElementSibling; row && row.dataset.chatTurn === turn.dataset.chatTurn; row = row.nextElementSibling) {
    rows.push(row);
  }
  return rows;
}

function dscBodyDetails(control) {
  return control.matches('[data-sample="bash"]')
    ? control.nextElementSibling
    : control.closest('[data-disclosure-header]')?.nextElementSibling;
}

function dscBodyExpansionTargets(control) {
  if (control.matches('.dsc-body-turn__label')) return dscBodyTurnRows(control);
  if (control.hasAttribute('data-process-activity')) {
    const content = document.getElementById(control.getAttribute('aria-controls'));
    return content?.matches('[data-step-process-body]') ? [content] : [];
  }
  return [dscBodyDetails(control)].filter(Boolean);
}

function mountBodyExpansion() {
  if (typeof Element === 'undefined' || typeof Element.prototype.animate !== 'function') return () => {};
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Map();
  const pending = new Map();
  let frame = 0;

  const stop = element => {
    active.get(element)?.cancel();
    active.delete(element);
  };
  const clear = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    pending.clear();
    for (const element of active.keys()) stop(element);
  };

  const flush = () => {
    frame = 0;
    const targets = new Map();
    for (const [control, { opening, prior }] of pending) {
      if (!control.isConnected || (control.getAttribute('aria-expanded') === 'true') !== opening) continue;
      if (opening) {
        for (const element of dscBodyExpansionTargets(control)) {
          // 整轮只动画从折叠状态恢复的节点。最终答复此前可见，保持原位。
          if (prior && !prior.has(element)) continue;
          if (!element.closest('[hidden], [data-chat-motion="collapse"]')) targets.set(element, prior?.get(element));
        }
      } else {
        for (const element of dscBodyExpansionTargets(control)) stop(element);
      }
    }
    pending.clear();
    for (const element of active.keys()) {
      if (!element.isConnected || element.closest('[hidden], [data-chat-motion="collapse"]')) stop(element);
    }

    // 先统一读取展开尺寸，再启动短动画。后续每帧由浏览器采样，不接管宿主滚动。
    const boxes = [];
    for (const [element, from] of targets) {
      const style = getComputedStyle(element);
      const height = Number.parseFloat(style.height);
      if (!(height > 0)) continue;
      boxes.push({ element, height, marginTop: style.marginTop, from });
    }
    for (const { element, height, marginTop, from } of boxes) {
      stop(element);
      const animation = element.animate([
        { height: `${Math.min(from?.height ?? 0, height)}px`, marginTop: from?.marginTop ?? '0px', opacity: from?.opacity ?? 0, overflow: 'hidden' },
        { height: `${height}px`, marginTop, opacity: 1, overflow: 'hidden' }
      ], { id: 'dsc-body-expand', duration: 200, easing: 'cubic-bezier(.25,.7,.25,1)' });
      active.set(element, animation);
      animation.finished.then(() => {
        if (active.get(element) === animation) active.delete(element);
      }, () => {});
    }
  };

  const onActivate = event => {
    if (document.hidden || reduce.matches || !(event.target instanceof Element)) return;
    const control = event.target.closest(DSC_BODY_EXPAND_CONTROL);
    if (!control?.closest('[data-chat-flow]')) return;
    if (event.type === 'keydown' && (control.tagName === 'BUTTON' || event.repeat || !['Enter', ' '].includes(event.key))) return;
    const opening = control.getAttribute('aria-expanded') === 'false';
    let prior;
    if (opening && control.matches('.dsc-body-turn__label, [data-process-activity], [data-variant="think"] [data-disclosure-row]')) {
      prior = new Map();
      for (const element of dscBodyExpansionTargets(control)) {
        if (element.dataset.chatMotion === 'collapse') {
          const style = getComputedStyle(element);
          prior.set(element, { height: Number.parseFloat(style.height) || 0, marginTop: style.marginTop, opacity: Number(style.opacity) });
        } else if (element.hasAttribute('hidden') || control.hasAttribute('data-process-activity') || getComputedStyle(element).display === 'none') {
          prior.set(element, undefined);
        }
      }
    }
    pending.set(control, { opening, prior });
    if (!frame) frame = requestAnimationFrame(flush);
  };
  document.addEventListener('click', onActivate, true);
  document.addEventListener('keydown', onActivate, true);
  document.addEventListener('visibilitychange', clear);
  reduce.addEventListener('change', clear);
  return () => {
    clear();
    document.removeEventListener('click', onActivate, true);
    document.removeEventListener('keydown', onActivate, true);
    document.removeEventListener('visibilitychange', clear);
    reduce.removeEventListener('change', clear);
  };
}

// 正文流式平滑：宿主每次到达都会把末尾段落整体重写，插件无法包裹字符，
// 所以不减少渲染，只限制“露出来”的速度——把正文容器裁到当前揭示行，再用同色
// 柔边盖住当前行光标之后的字符，并按顺序推进已收到的文本块。
const DSC_BODY_SMOOTH = {
  tailKeep: 8,      // 仅仍在增长的末尾文本单元保留的未揭示字数
  minCps: 62.5,     // 每秒最低揭示字数
  drainMs: 700,     // 积压按该时长摊平
  finishCps: 900,   // data-streaming 移除后的最低排空速度
  frameMs: 1000 / 144, // 正文揭示和布局测量的帧间预算
  holdMs: 400       // 文本停止增长超过该时长后不再保留末尾缓冲
};
// 只按公开块级标签识别 Markdown 文本块与揭示单元，不依赖宿主的哈希类名。
const DSC_BODY_MD_BLOCKS = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'PRE', 'BLOCKQUOTE', 'TABLE', 'HR', 'FIGURE', 'DL']);

// 按顺序收集互不重叠的语义单元。表格、图片等非正文块不作为揭示单元，但仍会被
// 正文容器的裁剪挡住，不会绕过其前方尚未揭示的文字。
function dscBodyCollectUnits(container) {
  const units = [];
  for (const wrapper of container.children) {
    if (wrapper.nodeType !== 1) continue;
    if (DSC_BODY_MD_BLOCKS.has(wrapper.tagName)) {
      dscBodyCollectBlock(wrapper, units);
      continue;
    }
    let markdown = false;
    for (const child of wrapper.children) {
      if (DSC_BODY_MD_BLOCKS.has(child.tagName)) { markdown = true; break; }
    }
    if (!markdown) continue;
    for (const block of wrapper.children) dscBodyCollectBlock(block, units);
  }
  return units;
}

function dscBodyCollectBlock(block, units) {
  switch (block.tagName) {
    case 'P': case 'H1': case 'H2': case 'H3': case 'H4': case 'H5': case 'H6':
      units.push({ el: block, leaf: true, fade: dscBodyHasNonTextInline(block) });
      break;
    case 'PRE':
      // 代码块无法逐字裁剪，整块淡入。
      units.push({ el: block, leaf: false, fade: true });
      break;
    case 'BLOCKQUOTE':
      // 引用块以不重叠单元整体揭示，不拆到内部段落。
      units.push({ el: block, leaf: false, fade: true });
      break;
    case 'UL': case 'OL':
      if (dscBodySimpleList(block)) {
        for (const item of block.children) {
          if (item.tagName === 'LI') units.push({ el: item, leaf: true, fade: dscBodyHasNonTextInline(item) });
        }
      } else {
        units.push({ el: block, leaf: false, fade: true });
      }
      break;
    default:
      break;
  }
}

// 粗体、链接及行内代码仍由 Range 按其文字节点揭示；无法按文本定位的媒体才整块淡入。
function dscBodyHasNonTextInline(element) {
  if (element.querySelector('img,video,audio,canvas,iframe,input,button,math')) return true;
  for (const svg of element.querySelectorAll('svg')) {
    // 宿主给普通链接附加 aria-hidden 图标；它不应让整段文字绕过揭示。
    if (svg.getAttribute('aria-hidden') === 'true' && svg.closest('a')?.textContent.trim()) continue;
    return true;
  }
  return false;
}

// 列表项只含行内内容时逐项揭示；含嵌套块时整表作为一个单元，避免父子单元重叠。
function dscBodySimpleList(list) {
  if (!list.children.length) return false;
  for (const item of list.children) {
    if (item.tagName !== 'LI') return false;
    for (const child of item.children) {
      if (DSC_BODY_MD_BLOCKS.has(child.tagName)) return false;
    }
  }
  return true;
}

const DSC_BODY_REASONING_GROUP = '[data-chat-group-part="reasoning"]';
const DSC_BODY_REASONING = `${DSC_BODY_REASONING_GROUP}, [data-variant="think"]`;

// 宿主的正文和思考分组共用 AssistantMarkdown，思考摘要也有 data-streaming。
// 按宿主公开标记排除思考，然后检查它是否是带正文容器的流式根。
function dscBodyIsRoot(root) {
  if (!root || root.nodeType !== 1 || root.tagName !== 'DIV') return false;
  if (!root.hasAttribute('data-streaming')) return false;
  const body = root.firstElementChild;
  return body?.tagName === 'DIV' && !root.closest(DSC_BODY_REASONING);
}

function dscBodyNodeHasRoot(node) {
  if (!node || node.nodeType !== 1 || node.closest(DSC_BODY_REASONING)) return false;
  if (dscBodyIsRoot(node)) return true;
  for (const root of node.querySelectorAll('div[data-streaming]')) if (dscBodyIsRoot(root)) return true;
  return false;
}

// 当前单元之后是否还有元素内容（正文块或其他非正文块），用于判断是否仍在写最后一段。
function dscBodyHasFollowing(container, element) {
  let node = element;
  while (node && node !== container) {
    let sibling = node.nextElementSibling;
    while (sibling?.classList.contains('dsc-body-edge-viewport')) sibling = sibling.nextElementSibling;
    if (sibling) return true;
    node = node.parentElement;
  }
  return false;
}

function dscBodyCharRect(element, index) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, null);
  let remain = Math.max(0, Math.floor(index));
  let node;
  while ((node = walker.nextNode())) {
    if (node.length === 0) continue;
    if (remain < node.length) {
      const range = document.createRange();
      try {
        range.setStart(node, remain);
        range.setEnd(node, remain + 1);
      } catch {
        return null;
      }
      for (const rect of range.getClientRects()) {
        if (rect.width > 0.2 && rect.height > 0.2) return rect;
      }
      return null;
    }
    remain -= node.length;
  }
  return null;
}

function dscBodyInlineBounds(element, originTop) {
  const bounds = [];
  for (const inline of element.querySelectorAll('a, code, a svg[aria-hidden="true"]')) {
    // 折行链接按可见片段测量，不能用整个链接跨多行的外接矩形。
    for (const rect of inline.getClientRects()) {
      if (rect.width && rect.height) bounds.push({ top: rect.top - originTop, bottom: rect.bottom - originTop });
    }
  }
  return { element, bounds };
}

// 取正文所在滚动区实际底色；取不到时调用方降级为整块淡入（不能只裁不遮）。
function dscBodyEdgeColor(root) {
  const scroller = root.closest('[data-conversation-scroll]');
  let node = scroller || root;
  while (node) {
    const color = getComputedStyle(node).backgroundColor;
    if (color && color !== 'transparent' && color !== 'rgba(0, 0, 0, 0)') return color;
    node = node.parentElement;
  }
  return null;
}

const BODY_MUTATION_ATTRIBUTES = Object.freeze([
  'data-streaming',
  'data-conversation-session',
  'data-ds-dark-theme',
  'hidden',
  'data-process-activity',
  'data-shimmer',
  'data-state',
  'aria-expanded',
  'data-chat-flow-kind',
  'data-submission-echo',
  'data-message-bubble'
]);

function createMutationBus(root, options = {}) {
  const Observer = options.MutationObserver || globalThis.MutationObserver;
  const doc = options.document || root?.ownerDocument || globalThis.document;
  if (!root || typeof Observer !== 'function') return null;

  const subscribers = new Set();
  let observer = null;
  let connected = false;
  let listening = false;
  let disposed = false;

  const report = (label, error) => {
    console.error('[codex-style] ' + label + ' failed', error);
  };

  const deliver = records => {
    if (disposed || !records.length) return;
    for (const subscriber of subscribers) {
      const selected = [];
      for (const record of records) {
        if (!subscriber.types.has(record.type)) continue;
        if (record.type === 'attributes' && subscriber.attributes &&
            !subscriber.attributes.has(record.attributeName)) continue;
        selected.push(record);
      }
      if (!selected.length) continue;
      try { subscriber.onRecords(selected); } catch (error) { report('mutation subscriber', error); }
    }
  };

  const connect = () => {
    if (disposed || connected || !subscribers.size || doc?.visibilityState === 'hidden') return;
    observer ??= new Observer(deliver);
    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: BODY_MUTATION_ATTRIBUTES
    });
    connected = true;
  };

  const disconnect = () => {
    if (!connected) return;
    observer?.disconnect();
    connected = false;
  };

  const onVisibility = () => {
    if (disposed) return;
    if (doc?.visibilityState === 'hidden') {
      for (const subscriber of subscribers) {
        try { subscriber.onSuspend?.(); } catch (error) { report('mutation suspend', error); }
      }
      disconnect();
      return;
    }
    connect();
    for (const subscriber of subscribers) {
      try { subscriber.onResume?.(); } catch (error) { report('mutation resume', error); }
    }
  };

  const listen = () => {
    if (disposed || listening) return;
    doc?.addEventListener?.('visibilitychange', onVisibility);
    listening = true;
  };
  const unlisten = () => {
    if (!listening) return;
    doc?.removeEventListener?.('visibilitychange', onVisibility);
    listening = false;
  };

  return {
    subscribe(spec) {
      if (disposed) return () => {};
      const subscriber = {
        types: new Set(spec.types || ['childList']),
        attributes: Array.isArray(spec.attributes) ? new Set(spec.attributes) : null,
        onRecords: spec.onRecords,
        onSuspend: spec.onSuspend,
        onResume: spec.onResume
      };
      if (!subscribers.size) listen();
      subscribers.add(subscriber);
      connect();
      return () => {
        subscribers.delete(subscriber);
        if (!subscribers.size) {
          disconnect();
          unlisten();
        }
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      subscribers.clear();
      disconnect();
      observer = null;
      unlisten();
    }
  };
}

function mountBodySmoothing(bus) {
  if (typeof MutationObserver !== 'function' || typeof requestAnimationFrame !== 'function') return () => {};
  const ownBus = bus ?? createMutationBus(document.body);
  if (!ownBus) return () => {};
  const states = new Map();
  const layers = new Set();
  const seenViews = new WeakMap();
  const shownRoots = new WeakSet();
  const reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  let frame = 0;
  let wakeTimer = 0;
  let wakeAt = 0;
  let nextFrameAt = 0;
  let disposed = false;
  const isReduced = () => !!(reduce && reduce.matches);
  const isHidden = () => document.visibilityState === 'hidden';
  const watchedViews = new Map();
  const sizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(entries => {
    if (disposed) return;
    let resumed = false;
    let geometryChanged = false;
    for (const entry of entries) {
      const target = entry.target;
      if (watchedViews.has(target)) {
        if (!target.isConnected) { sizeObserver.unobserve(target); watchedViews.delete(target); continue; }
        const visible = !!target.getClientRects().length;
        const wasVisible = watchedViews.get(target);
        watchedViews.set(target, visible);
        if (!visible) {
          for (const state of [...states.values()]) if (state.view === target) release(state);
        } else if (!wasVisible) resumed = true;
      } else {
        for (const state of states.values()) {
          if (state.container !== target || state.width === entry.contentRect.width) continue;
          state.width = entry.contentRect.width;
          state.paintKey = null;
          geometryChanged = true;
        }
      }
    }
    if (resumed) syncStates(false, true);
    if (resumed || geometryChanged) schedule();
  }) : null;

  function watchView(view) {
    if (!view || watchedViews.has(view) || !sizeObserver) return;
    watchedViews.set(view, !!view.getClientRects().length);
    sizeObserver.observe(view);
  }

  function schedule() {
    if (frame || disposed) return;
    frame = requestAnimationFrame(step);
  }

  // 缓冲区等待新增文字时无需逐帧空转；到期后再排空末尾。
  function scheduleWake(at) {
    if (disposed || (wakeTimer && wakeAt <= at)) return;
    if (wakeTimer) clearTimeout(wakeTimer);
    wakeAt = at;
    wakeTimer = setTimeout(() => { wakeTimer = 0; wakeAt = 0; schedule(); }, Math.max(1, at - performance.now()));
  }

  function cancelWake() {
    if (wakeTimer) clearTimeout(wakeTimer);
    wakeTimer = 0;
    wakeAt = 0;
  }

  // 每个正文 root 独立持有柔边层，避免多个 root 抢用同一层遮罩。
  function ensureLayer(state) {
    if (state.layer && state.layer.isConnected) return state.layer;
    const viewport = document.createElement('div');
    viewport.className = 'dsc-body-edge-viewport';
    viewport.setAttribute('aria-hidden', 'true');
    const layer = document.createElement('div');
    layer.className = 'dsc-body-edge';
    viewport.appendChild(layer);
    // 与文字共享布局和滚动坐标；宿主在 ResizeObserver 中跟随尾部时无需追帧校准。
    state.container.appendChild(viewport);
    layers.add(viewport);
    state.viewport = viewport;
    state.layer = layer;
    // 实色由遮罩的渐变淡出（CSS），不解析颜色字符串，主题/color() 写法都能用。
    if (state.color) layer.style.backgroundColor = state.color;
    return layer;
  }

  function hideLayer(state) {
    if (state.layer && state.layer.style.opacity !== '0') state.layer.style.opacity = '0';
    if (state.viewport) state.viewport.style.display = 'none';
  }

  // 只写 max-height 与裁剪类，并保存容器原有内联值，还原时原样写回。
  function applyClip(state, height) {
    const el = state.container;
    if (!el) return;
    if (state.clipSaved === null) {
      state.clipSaved = {
        value: el.style.getPropertyValue('max-height'),
        priority: el.style.getPropertyPriority('max-height'),
        hadClass: el.classList.contains('dsc-body-smooth-clip')
      };
    }
    const value = `${Math.max(0, Math.ceil(height))}px`;
    if (state.clipValue !== value) {
      el.style.setProperty('max-height', value);
      state.clipValue = value;
    }
    if (!el.classList.contains('dsc-body-smooth-clip')) el.classList.add('dsc-body-smooth-clip');
  }

  function clearClip(state) {
    const el = state.container;
    const saved = state.clipSaved;
    state.clipSaved = null;
    state.clipValue = '';
    if (!el || !saved) return;
    if (!saved.hadClass) el.classList.remove('dsc-body-smooth-clip');
    if (saved.value) el.style.setProperty('max-height', saved.value, saved.priority || '');
    else el.style.removeProperty('max-height');
  }

  function release(state) {
    shownRoots.add(state.root);
    clearClip(state);
    hideLayer(state);
    if (state.layer) {
      state.viewport.remove();
      layers.delete(state.viewport);
      state.viewport = null;
      state.layer = null;
    }
    for (const el of state.fadedEls) el.classList.remove('dsc-body-smooth-fade');
    state.fadedEls.clear();
    if (states.get(state.root) === state) states.delete(state.root);
    if (sizeObserver && state.container && ![...states.values()].some(other => other.container === state.container)) sizeObserver.unobserve(state.container);
  }

  function releaseAll() {
    for (const state of [...states.values()]) release(state);
  }

  function paintMask(state, rect, maskLeft, origin) {
    const layer = ensureLayer(state);
    if (!layer) return;
    const viewport = state.viewport;
    const set = (style, property, value) => { if (style[property] !== value) style[property] = value; };
    set(viewport.style, 'top', `${rect.top - origin.top}px`);
    set(viewport.style, 'height', `${rect.height}px`);
    set(viewport.style, 'display', 'block');
    // 本地坐标不受上方折叠、滚动或宿主尾随影响；裁剪由祖先的 overflow 负责。
    set(layer.style, 'transform', `translateX(${maskLeft - origin.left}px)`);
    if (layer.style.opacity !== '1') layer.style.opacity = '1';
  }

  // 当前单元裁到光标所在行底部；完全揭示后柔边放在最后一个字符右侧，挡住后续新增。
  function paintClipUnit(state) {
    const el = state.container;
    const unit = state.units[state.index];
    if (!el || !unit) { paintEnd(state); return; }
    const total = unit.el.textContent.length;
    const atEnd = state.cursor >= total;
    const key = `${state.index}:${Math.floor(state.cursor)}:${total}:${atEnd}`;
    // 局部遮罩无需追踪窗口坐标；光标还在同一字符时不重复测量整段排版。
    if (state.paintKey === key) return;
    if (state.paintKey === null) state.inlineBounds = null;
    state.paintKey = key;
    const box = el.getBoundingClientRect();
    if (total === 0) {
      applyClip(state, unit.el.getBoundingClientRect().top - box.top);
      hideLayer(state);
      return;
    }
    let index = atEnd ? total - 1 : Math.floor(state.cursor);
    let rect = dscBodyCharRect(unit.el, index);
    if (!rect) {
      // 折叠空白/换行没有可测量字形，寻找同方向的可见字符，不能放开整个队列。
      const text = unit.el.textContent;
      if (atEnd) index = text.trimEnd().length - 1;
      else {
        const next = text.slice(index).search(/\S/);
        index = next < 0 ? -1 : index + next;
      }
      if (index >= 0) rect = dscBodyCharRect(unit.el, index);
    }
    if (!rect) { paintBoundary(state); return; }
    const origin = { top: box.top + el.clientTop, left: box.left + el.clientLeft };
    // 字形的 Range 不包含链接/行内代码的背景和边框；合入同一行的实际盒子。
    if (state.inlineBounds?.element !== unit.el) state.inlineBounds = dscBodyInlineBounds(unit.el, origin.top);
    const lineTop = rect.top - origin.top;
    const lineBottom = rect.bottom - origin.top;
    let top = lineTop;
    let bottom = lineBottom;
    for (const inline of state.inlineBounds.bounds) {
      if (inline.bottom <= lineTop || inline.top >= lineBottom) continue;
      top = Math.min(top, inline.top);
      bottom = Math.max(bottom, inline.bottom);
    }
    applyClip(state, bottom + el.clientTop);
    paintMask(state, { top: top + origin.top, height: bottom - top }, atEnd ? rect.right : rect.left, origin);
  }

  function paintBoundary(state) {
    const el = state.container;
    const unit = state.units[state.index];
    if (!el || !unit) { paintEnd(state); return; }
    applyClip(state, unit.el.getBoundingClientRect().top - el.getBoundingClientRect().top);
    hideLayer(state);
  }

  // 队列清空后不再裁剪；新内容到达时由 MutationObserver 先同步遮住再逐帧揭示。
  function paintEnd(state) {
    state.paintKey = null;
    if (state.clipSaved !== null) clearClip(state);
    hideLayer(state);
  }

  function paintState(state) {
    if (state.index >= state.units.length) { paintEnd(state); return; }
    const unit = state.units[state.index];
    if (state.fadeAll || unit.fade) { paintBoundary(state); return; }
    paintClipUnit(state);
  }

  // 单元只在末尾追加；节点被替换或文本缩短时按身份/包含/位置对齐，不重放历史也不整段放开。
  function refreshUnits(state, baseline) {
    state.paintKey = null;
    state.queuedLength = null;
    const container = state.container;
    const next = container ? dscBodyCollectUnits(container) : [];
    if (baseline) {
      state.units = next;
      state.index = 0;
      state.cursor = 0;
      state.seenTotal = -1;
      state.grewAt = 0;
      if (!next.length) return true;
      if (state.fadeAll) { state.index = next.length; return true; }
      const last = next.length - 1;
      if (next[last].fade) { state.index = next.length; return true; }
      state.index = last;
      state.cursor = next[last].el.textContent.length;
      state.seenTotal = state.cursor;
      return true;
    }
    const prev = state.units;
    const prevIndex = state.index;
    const prevCursor = state.cursor;
    let same = prev.length === next.length;
    if (same) {
      for (let i = 0; i < next.length; i++) {
        if (prev[i].el !== next[i].el) { same = false; break; }
      }
    }
    if (same) { state.units = next; return false; }
    let index = next.length;
    let cursor = 0;
    if (prevIndex < prev.length) {
      const current = prev[prevIndex].el;
      let found = next.findIndex(unit => unit.el === current);
      let advanceTo = prevCursor;
      if (found < 0) {
        const absorbed = next.findIndex(unit => unit.el.contains(current));
        if (absorbed >= 0) { found = absorbed; advanceTo = Number.POSITIVE_INFINITY; }
      }
      if (found < 0 && prevIndex < next.length) { found = prevIndex; advanceTo = prevCursor; }
      if (found >= 0) { index = found; cursor = advanceTo; }
    } else if (next.length) {
      const known = new Set(prev.map(unit => unit.el));
      let first = -1;
      for (let i = 0; i < next.length; i++) {
        if (!known.has(next[i].el)) { first = i; break; }
      }
      if (prev.length === 0) { index = 0; cursor = 0; }
      else if (first > 0) { index = first; cursor = 0; }
      // 整批单元被宿主重建时按已展示基线处理，不重放历史内容。
    }
    state.units = next;
    state.seenTotal = -1;
    if (index >= next.length) { state.index = next.length; state.cursor = 0; return true; }
    const unit = next[index];
    const total = unit.el.textContent.length;
    state.index = index;
    state.cursor = unit.fade ? 0 : Math.min(cursor, total);
    return true;
  }

  function adoptContainer(state, container) {
    clearClip(state);
    if (sizeObserver && state.container) sizeObserver.unobserve(state.container);
    state.container = container;
    if (state.viewport) container.appendChild(state.viewport);
    if (sizeObserver && container) sizeObserver.observe(container);
    state.clipSaved = null;
    state.clipValue = '';
    state.paintKey = null;
    state.width = null;
  }

  function createState(root, baseline) {
    const state = {
      root,
      container: root.firstElementChild,
      units: [],
      index: 0,
      cursor: 0,
      seenTotal: -1,
      last: 0,
      grewAt: 0,
      finishing: false,
      finishRate: null,
      queuedLength: null,
      view: root.closest('[data-conversation-session]'),
      fadeUntil: 0,
      color: dscBodyEdgeColor(root),
      layer: null,
      viewport: null,
      clipSaved: null,
      clipValue: '',
      paintKey: null,
      inlineBounds: null,
      width: null,
      fadedEls: new Set()
    };
    state.fadeAll = state.color === null;
    states.set(root, state);
    state.session = state.view?.getAttribute('data-conversation-session');
    watchView(state.view);
    if (sizeObserver && state.container) sizeObserver.observe(state.container);
    refreshUnits(state, baseline);
    return state;
  }

  // 与 DOM 对账：新建/丢弃状态、更新流式标记，并在结构变化时同步建立遮蔽（早于绘制）。
  function syncStates(structureChanged, baseline = false) {
    if (disposed) return;
    for (const state of [...states.values()]) {
      if (!state.root.isConnected || (state.view &&
        (state.view.getAttribute('data-conversation-session') !== state.session || !state.view.getClientRects().length))) release(state);
    }
    if (isReduced() || isHidden()) { releaseAll(); return; }
    const views = new Map();
    for (const root of document.querySelectorAll('[data-streaming]')) {
      if (!dscBodyIsRoot(root)) continue;
      const view = root.closest('[data-conversation-session]');
      if (view && !view.getClientRects().length) { shownRoots.add(root); continue; }
      const session = view?.getAttribute('data-conversation-session');
      const entering = view && seenViews.get(view) !== session;
      if (view) views.set(view, session);
      let state = states.get(root);
      if (!state) {
        // 启用/恢复/切回会话不重放；当前会话中新出现的输出从首块开始揭示。
        state = createState(root, baseline || entering || shownRoots.has(root));
        paintState(state);
        continue;
      }
      state.finishing = false;
      state.finishRate = null;
      if (!structureChanged) continue;
      const container = root.firstElementChild;
      if (container && container !== state.container) adoptContainer(state, container);
      refreshUnits(state, false);
      paintState(state);
    }
    for (const [view, session] of views) seenViews.set(view, session);
    // 空会话也建立基线，随后到达的第一批输出不能被当作历史。
    for (const view of document.querySelectorAll('[data-conversation-session]')) {
      watchView(view);
      if (view.getClientRects().length) seenViews.set(view, view.getAttribute('data-conversation-session'));
    }
    for (const state of [...states.values()]) {
      if (state.root.hasAttribute('data-streaming')) continue;
      state.finishing = true;
      if (!structureChanged || !state.root.isConnected) continue;
      const container = state.root.firstElementChild;
      if (container && container !== state.container) adoptContainer(state, container);
      refreshUnits(state, false);
      paintState(state);
    }
  }

  function advance(state, now) {
    const finishing = state.finishing;
    const delta = state.last ? Math.min(64, Math.max(0, now - state.last)) : 16;
    state.last = now;
    if (state.queuedLength === null) {
      state.queuedLength = 0;
      if (!state.fadeAll) {
        for (let i = state.index; i < state.units.length; i++) {
          const unit = state.units[i];
          if (!unit.fade) state.queuedLength += unit.el.textContent.length;
        }
      }
    }
    const catchupRate = Math.max(0, state.queuedLength - state.cursor) * 1000 / DSC_BODY_SMOOTH.drainMs;
    let rate = Math.max(DSC_BODY_SMOOTH.minCps, catchupRate);
    if (finishing) {
      // 结束后按整队剩余字数排空；补到的尾部文字仍可提高排空速度。
      state.finishRate = Math.max(state.finishRate ?? DSC_BODY_SMOOTH.finishCps, catchupRate);
      rate = state.finishRate;
    }
    let budget = rate * delta / 1000;
    let guard = 0;
    for (;;) {
      if (guard++ > 64) { paintState(state); return true; }
      if (state.index >= state.units.length) {
        if (finishing && now >= state.fadeUntil) { release(state); return false; }
        if (finishing) scheduleWake(state.fadeUntil);
        paintEnd(state);
        return false;
      }
      const unit = state.units[state.index];
      if (!unit.el.isConnected) { refreshUnits(state, false); continue; }
      // 代码块和无法按文字定位的媒体淡入一次后推进队列。
      if (state.fadeAll || unit.fade) {
        if (!state.fadedEls.has(unit.el)) {
          if (!unit.el.classList.contains('dsc-body-smooth-fade')) {
            state.fadedEls.add(unit.el);
            unit.el.classList.add('dsc-body-smooth-fade');
            state.fadeUntil = Math.max(state.fadeUntil, now + 200);
          }
        }
        state.index += 1;
        state.cursor = 0;
        state.seenTotal = -1;
        continue;
      }
      const total = unit.el.textContent.length;
      // 文本被宿主缩短时先夹紧进度，避免 cursor 越界后把整段内容一次放开。
      if (state.cursor > total) state.cursor = total;
      if (total > state.seenTotal) state.grewAt = now;
      state.seenTotal = total;
      const last = state.index === state.units.length - 1;
      // 只有“之后没有任何内容”的末段才保留末尾缓冲；其后还有块时视为已冻结，继续摊平。
      const tail = last && !dscBodyHasFollowing(state.container, unit.el);
      const live = tail && !finishing && now - state.grewAt <= DSC_BODY_SMOOTH.holdMs;
      const backlog = total - state.cursor;
      const available = live ? backlog - DSC_BODY_SMOOTH.tailKeep : backlog;
      if (available > 0.01) {
        const revealed = Math.min(available, budget);
        state.cursor += revealed;
        budget -= revealed;
      }
      if (state.cursor < total - 0.01) {
        paintClipUnit(state);
        if (live && total - state.cursor <= DSC_BODY_SMOOTH.tailKeep) {
          scheduleWake(state.grewAt + DSC_BODY_SMOOTH.holdMs + 1);
          return false;
        }
        return true;
      }
      state.cursor = total;
      if (finishing || !last) {
        if (state.queuedLength !== null) state.queuedLength -= total;
        state.index += 1;
        state.cursor = 0;
        state.seenTotal = -1;
        continue;
      }
      if (tail) {
        if (live) {
          paintClipUnit(state);
          scheduleWake(state.grewAt + DSC_BODY_SMOOTH.holdMs + 1);
          return false;
        }
        paintEnd(state);
        return false;
      }
      paintEnd(state);
      return false;
    }
  }

  function step(timestamp) {
    frame = 0;
    if (disposed) return;
    if (isReduced() || isHidden()) { releaseAll(); return; }
    const now = typeof timestamp === 'number' && Number.isFinite(timestamp) ? timestamp : performance.now();
    if (!states.size) return;
    // 保留到期点的相位，让 240 Hz 等刷新率也能按 144 Hz 的预算推进。
    if (now + 0.5 < nextFrameAt) { schedule(); return; }
    const { frameMs } = DSC_BODY_SMOOTH;
    nextFrameAt += frameMs;
    if (nextFrameAt <= now) nextFrameAt = now + frameMs;
    let needsFrame = false;
    for (const state of [...states.values()]) {
      if (!state.root.isConnected || (state.view && state.view.getAttribute('data-conversation-session') !== state.session)) {
        release(state);
        continue;
      }
      if (advance(state, now)) needsFrame = true;
    }
    if (needsFrame) schedule();
  }

  function ownMutation(record) {
    let own = false;
    for (const node of record.addedNodes) { if (!layers.has(node)) return false; own = true; }
    for (const node of record.removedNodes) { if (!layers.has(node)) return false; own = true; }
    return own;
  }

  function meaningful(record) {
    for (const node of record.addedNodes) {
      if (node.nodeType === 1 && (node.hasAttribute('data-conversation-session') || node.querySelector('[data-conversation-session]'))) return true;
    }
    for (const node of record.addedNodes) if (dscBodyNodeHasRoot(node)) return true;
    for (const node of record.removedNodes) if (dscBodyNodeHasRoot(node)) return true;
    return false;
  }

  // 样式与 class 不在观察范围，避免自己写入的变化触发新一轮揭示。
  const onRecords = records => {
    if (disposed) return;
    let elementsRemoved = false;
    let structure = false;
    let streaming = false;
    let textChanged = false;
    let themeChanged = false;
    let geometryChanged = false;
    const dirty = new Map();
    for (const record of records) {
      const target = record.target;
      const element = target.nodeType === 1 ? target : target.parentElement;
      if (element?.closest(DSC_BODY_REASONING)) continue;
      if (record.type === 'attributes') {
        if (record.attributeName === 'data-ds-dark-theme') { themeChanged ||= record.target === document.body; continue; }
        if (record.attributeName === 'hidden') {
          for (const state of states.values()) {
            if (!state.view?.contains(record.target)) continue;
            state.paintKey = null;
            if (state.clipSaved !== null) geometryChanged = true;
          }
          continue;
        }
        if (record.attributeName === 'data-conversation-session') structure = true;
        else if (states.has(record.target) || dscBodyIsRoot(record.target)) streaming = true;
        continue;
      }
      if (record.type === 'childList' && !ownMutation(record)) {
        let local = false;
        // 宿主以 textContent 替换文本节点；只有元素增删才会改变 Markdown 单元。
        // 普通 token 到达复用现有队列，避免重扫已完成的段落、列表和媒体。
        const removed = Array.from(record.removedNodes).some(node => node.nodeType === 1);
        elementsRemoved ||= removed;
        const elementsChanged = removed || Array.from(record.addedNodes).some(node => node.nodeType === 1);
        for (const state of states.values()) {
          if (state.root.isConnected && state.root.contains(record.target)) {
            state.paintKey = null;
            state.queuedLength = null;
            dirty.set(state, dirty.get(state) || elementsChanged);
            local = true;
          }
        }
        if (local) {
          // 消息内普通更新只刷新所属 root；新嵌套流仍需发现。
          for (const node of record.addedNodes) if (dscBodyNodeHasRoot(node)) structure = true;
          for (const node of record.removedNodes) if (dscBodyNodeHasRoot(node)) structure = true;
        } else if (meaningful(record)) structure = true;
      }
      if (record.type === 'characterData' && states.size > 0) {
        // 裁剪已撤掉的尾段重新增长时，先同步遮住新增字符，避免先完整绘制一帧。
        for (const state of states.values()) {
          if (!state.root.contains(target)) continue;
          state.paintKey = null;
          state.queuedLength = null;
          textChanged = true;
          if (state.clipSaved !== null) continue;
          const current = state.units[state.index];
          if (current && current.el.contains(target)) paintState(state);
        }
      }
    }
    if (sizeObserver && elementsRemoved) {
      for (const view of watchedViews.keys()) {
        if (!view.isConnected) { sizeObserver.unobserve(view); watchedViews.delete(view); }
      }
    }
    if (themeChanged) {
      for (const state of states.values()) {
        state.color = dscBodyEdgeColor(state.root);
        state.paintKey = null;
        state.queuedLength = null;
        state.fadeAll = state.color === null;
        if (state.layer && state.color) state.layer.style.backgroundColor = state.color;
      }
    }
    if (structure) syncStates(true);
    else {
      if (streaming) syncStates(false);
      for (const [state, elementsChanged] of dirty) {
        if (states.get(state.root) !== state) continue;
        const container = state.root.firstElementChild;
        if (container && container !== state.container) adoptContainer(state, container);
        if (elementsChanged) refreshUnits(state, false);
        // 普通文字增量沿用当前裁剪与柔边，留到下一次动画推进一起重新定位。
        if (elementsChanged || state.clipSaved === null) paintState(state);
      }
    }
    if (!structure && !streaming && !dirty.size && !textChanged && !themeChanged && !geometryChanged) return;
    schedule();
  };

  const suspend = () => {
    releaseAll();
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
    cancelWake();
  };
  const resume = () => {
    syncStates(false, true);
    schedule();
  };

  const offBus = ownBus.subscribe({
    types: ['childList', 'characterData', 'attributes'],
    attributes: ['data-streaming', 'data-conversation-session', 'data-ds-dark-theme', 'hidden'],
    onRecords,
    onSuspend: suspend,
    onResume: resume
  });
  const onReduce = () => {
    if (isReduced()) {
      releaseAll();
      if (frame) { cancelAnimationFrame(frame); frame = 0; }
      cancelWake();
      return;
    }
    syncStates(false, true);
    schedule();
  };
  const onGeometry = () => {
    for (const state of states.values()) {
      state.paintKey = null;
    }
    if (states.size) schedule();
  };
  if (reduce && reduce.addEventListener) reduce.addEventListener('change', onReduce);
  window.addEventListener('resize', onGeometry);
  syncStates(false, true);
  schedule();

  return () => {
    disposed = true;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    cancelWake();
    offBus();
    if (!bus) ownBus.dispose();
    if (sizeObserver) sizeObserver.disconnect();
    watchedViews.clear();
    if (reduce && reduce.removeEventListener) reduce.removeEventListener('change', onReduce);
    window.removeEventListener('resize', onGeometry);
    releaseAll();
  };
}

const DSC_BODY_TOOL_FLOW = '[data-chat-flow]:not([data-step-process-content])';
const DSC_BODY_TOOL_ACTIVITY = '[data-process-activity]:not([data-process-activity="thinking"])';
const DSC_BODY_TOOL_ROW = ':is([data-tool], [data-sample="bash"])';
const DSC_BODY_TOOL_LABEL = `[data-tool] [data-disclosure-row] > [data-shimmer], [data-sample="bash"] > [data-shimmer], ${DSC_BODY_TOOL_ACTIVITY} > [data-shimmer]`;
const DSC_BODY_TOOL_INTRO = 'data-dsc-body-tool-intro';
const DSC_BODY_TOOL_EXCLUDED = '[data-chat-flow-kind="assistant-step"], [data-streaming], [data-shimmer] > span';

function dscBodyGroupCall(ctx, session, groupKey) {
  const binding = session && ctx?.get?.('sessions')?.binding(session);
  const conversation = binding && ctx.get('uiConversation')?.binding(binding);
  const group = conversation?.snapshot.getSnapshot()?.views.grouped('chat')?.groupSource(groupKey)?.getSnapshot();
  const summary = group?.data.summary;
  if (!summary?.running || group.data.closed) return;
  const nodes = conversation.target('chat').getSnapshot()?.nodes;
  if (!nodes) return;
  let latest;
  const visit = tool => {
    if (!('kind' in tool) && (!latest || tool.time >= latest.time)) latest = tool;
    for (const child of tool.subCalls) visit(child);
  };
  // 组头展示的是宿主工具树里时间最近的活跃调用，DOM 标题自身没有调用 ID。
  for (const member of group.members) {
    const node = nodes.get(member.key);
    if (node?.kind === 'tool-call') visit(node.data.root);
  }
  if (!latest) return;
  const t = ctx.get('locale')?.bind('chat');
  const title = t?.(`message.stepProcess.${summary.preparing ? 'prepare.' : ''}${summary.running}`);
  const detail = summary.runningDetail;
  return { key: `call:${latest.callId}`, activity: summary.running,
    title, fullTitle: title && detail ? title + t('message.turnProcess.separator') + detail : title };
}

// 宿主把运行中思考组的标题和实时摘要渲染在同一个文本节点里。这里只把摘要
// 拆到插件属性上，交给样式显示“正在思考 + 摘要”；原文本保留给无障碍回退。
// data-shimmer 只存在于运行中的 TextShimmer，完成后的组不会命中。
function mountBodyThinkingHeader(ctx, bus) {
  if (typeof MutationObserver !== 'function') return () => {};
  const ownBus = bus ?? createMutationBus(document.body);
  if (!ownBus) return () => {};
  const decorated = new Set();
  const priorLabel = new WeakMap();
  const separator = () => ctx.get('locale')?.bind('chat')?.('message.turnProcess.separator') || ' · ';
  const decorate = header => {
    if (!header.isConnected || !header.matches(DSC_BODY_THINKING_HEADER)) return;
    const text = header.querySelector(DSC_BODY_THINKING_TEXT);
    if (!text) return;
    if (!decorated.has(header)) {
      decorated.add(header);
      priorLabel.set(header, header.getAttribute('aria-label'));
    }
    const raw = text.textContent ?? '';
    const mark = separator();
    const at = raw.indexOf(mark);
    const detail = at === -1 ? '' : raw.slice(at + mark.length);
    const attribute = detail === '' ? '' : ' ' + detail;
    const label = detail === '' ? DSC_BODY_THINKING_LABEL : DSC_BODY_THINKING_LABEL + ' ' + detail;
    if (text.getAttribute(DSC_BODY_THINKING_DETAIL) !== attribute) text.setAttribute(DSC_BODY_THINKING_DETAIL, attribute);
    if (header.getAttribute('aria-label') !== label) header.setAttribute('aria-label', label);
  };
  const forget = header => {
    if (!decorated.delete(header)) return;
    header.querySelector(`[${DSC_BODY_THINKING_DETAIL}]`)?.removeAttribute(DSC_BODY_THINKING_DETAIL);
    const previous = priorLabel.get(header);
    if (previous === null) header.removeAttribute('aria-label');
    else header.setAttribute('aria-label', previous);
    priorLabel.delete(header);
  };
  const hostOf = node => {
    const element = node instanceof Element ? node : node?.parentElement;
    return element?.closest?.(DSC_BODY_THINKING_HOST) ?? null;
  };
  const scan = root => {
    for (const header of root.querySelectorAll?.(DSC_BODY_THINKING_HEADER) ?? []) decorate(header);
  };
  scan(document);
  const onResume = () => {
    for (const header of [...decorated]) {
      if (!header.isConnected || !header.matches(DSC_BODY_THINKING_HEADER)) forget(header);
    }
    scan(document);
  };
  const offBus = ownBus.subscribe({
    types: ['childList', 'characterData', 'attributes'],
    attributes: ['data-process-activity', 'data-shimmer'],
    onRecords: records => {
      const candidates = new Set();
      for (const record of records) {
        const header = hostOf(record.target);
        if (header) candidates.add(header);
        for (const node of record.addedNodes ?? []) {
          if (!(node instanceof Element)) continue;
          const owner = node.closest?.(DSC_BODY_THINKING_HOST);
          if (owner) candidates.add(owner);
          for (const inner of node.querySelectorAll?.(DSC_BODY_THINKING_HOST) ?? []) candidates.add(inner);
        }
      }
      for (const header of candidates) {
        if (header.isConnected && header.matches(DSC_BODY_THINKING_HEADER)) decorate(header);
        else forget(header);
      }
    },
    onResume
  });
  return () => {
    offBus();
    if (!bus) ownBus.dispose();
    for (const header of [...decorated]) forget(header);
  };
}

function mountBodyToolEntrance(ctx, bus) {
  if (typeof MutationObserver !== 'function') return () => {};
  const ownBus = bus ?? createMutationBus(document.body);
  if (!ownBus) return () => {};
  const flows = new WeakMap();
  const decorated = new Map();
  const pending = new Map();
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');

  function clear(label) {
    label.removeAttribute(DSC_BODY_TOOL_INTRO);
    decorated.delete(label);
  }

  function clearAll() {
    for (const label of decorated.keys()) clear(label);
    for (const group of pending.keys()) unwatch(group);
  }

  function onAnimation(event) {
    const label = event.target;
    if (event.animationName !== 'dsc-body-tool-entrance' || !decorated.has(label) ||
      label.getAttribute(DSC_BODY_TOOL_INTRO) !== 'entering') return;
    // 复用的组头可能在上一个动画结束事件派发前已开始播放下一次。
    if (label.getAnimations().some(animation => animation.animationName === event.animationName && animation.playState === 'running')) return;
    if (event.type === 'animationend' && label.matches(DSC_BODY_TOOL_LABEL)) label.setAttribute(DSC_BODY_TOOL_INTRO, 'shown');
    else clear(label);
  }

  function play(label, key) {
    if (reduce?.matches || document.visibilityState === 'hidden') return;
    if (label.getAttribute(DSC_BODY_TOOL_INTRO) === 'entering') {
      for (const animation of label.getAnimations({ subtree: true })) {
        if (animation.animationName !== 'dsc-body-tool-entrance') continue;
        animation.currentTime = 0;
        animation.play();
      }
    }
    decorated.set(label, key);
    label.setAttribute(DSC_BODY_TOOL_INTRO, 'entering');
  }

  function hidden(label) {
    return label.closest('[hidden], [aria-hidden="true"], [inert]') || !label.getClientRects().length;
  }

  function registerRow(label, seen, baseline) {
    const row = label.closest(DSC_BODY_TOOL_ROW);
    const seat = row?.closest('[data-chat-call-id], [data-chat-node-key]');
    if (!seat || !row.matches('[data-state="preparing"], [data-state="running"]')) return;
    const key = seat.hasAttribute('data-chat-call-id') ? `call:${seat.dataset.chatCallId}` : `node:${seat.dataset.chatNodeKey}`;
    if (seen.has(key) || (!baseline && hidden(label))) return;
    seen.add(key);
    if (!baseline) play(label, key);
  }

  function unwatch(group) {
    pending.get(group)?.disconnect();
    pending.delete(group);
  }

  function registerGroup(group, state, baseline = false) {
    const titleRow = group.querySelector(':scope > :first-child > [data-process-activity]');
    const label = titleRow?.querySelector(':scope > [data-shimmer]');
    if (!label || (!baseline && (titleRow.getAttribute('aria-expanded') === 'true' || hidden(label)))) {
      unwatch(group);
      return;
    }
    const call = dscBodyGroupCall(ctx, state.session, group.dataset.chatGroupKey);
    if (!call) {
      unwatch(group);
      return;
    }
    if (decorated.get(label) === call.key || (state.seen.has(call.key) && !decorated.has(label))) {
      unwatch(group);
      return;
    }
    // rc.5 会暂留旧标题。只在这段等待期观察组头文字，普通流式内容无需额外观察。
    const primary = label.firstElementChild?.textContent;
    if (!baseline && (titleRow.dataset.processActivity !== call.activity || (call.title &&
      primary !== call.title && primary !== call.fullTitle))) {
      if (!pending.has(group)) {
        const watcher = new MutationObserver(() => registerGroup(group, state));
        watcher.observe(titleRow, { subtree: true, childList: true, characterData: true });
        pending.set(group, watcher);
      }
      return;
    }
    unwatch(group);
    if (state.seen.has(call.key)) {
      clear(label);
      return;
    }
    state.seen.add(call.key);
    if (!baseline) play(label, call.key);
  }

  function getFlow(flow) {
    const session = flow.closest('[data-conversation-session]')?.getAttribute('data-conversation-session');
    const previous = flows.get(flow);
    if (previous && previous.session === session) return previous;
    if (previous) {
      for (const label of decorated.keys()) if (label.closest(DSC_BODY_TOOL_FLOW) === flow) clear(label);
      for (const group of pending.keys()) if (group.closest(DSC_BODY_TOOL_FLOW) === flow) unwatch(group);
    }
    const state = { session, seen: new Set() };
    flows.set(flow, state);
    for (const label of flow.querySelectorAll(DSC_BODY_TOOL_LABEL)) registerRow(label, state.seen, true);
    for (const group of flow.querySelectorAll('[data-chat-group-key]')) registerGroup(group, state, true);
    return state;
  }

  for (const flow of document.querySelectorAll(DSC_BODY_TOOL_FLOW)) getFlow(flow);
  const offBus = ownBus.subscribe({
    types: ['childList', 'attributes'],
    attributes: ['data-process-activity', 'data-shimmer', 'data-state', 'aria-expanded', 'data-conversation-session'],
    onRecords: records => {
      const candidates = new Set();
      const groups = new Set();
      let checkDecorated = false;
      for (const record of records) {
        checkDecorated ||= record.removedNodes.length > 0 || record.type === 'attributes';
        if (record.type === 'attributes') {
          if (record.attributeName === 'data-conversation-session') {
            if (record.target.matches(DSC_BODY_TOOL_FLOW)) getFlow(record.target);
            for (const flow of record.target.querySelectorAll(DSC_BODY_TOOL_FLOW)) getFlow(flow);
            continue;
          }
          const group = record.target.closest('[data-chat-group-key]');
          if (group && (record.target.matches('[data-process-activity], [data-shimmer]') || record.target.matches(DSC_BODY_TOOL_ROW))) groups.add(group);
          const label = record.attributeName === 'data-shimmer' ? record.target
            : record.attributeName === 'data-state' && record.target.matches(DSC_BODY_TOOL_ROW) ? record.target.querySelector(DSC_BODY_TOOL_LABEL) : null;
          if (label?.matches(DSC_BODY_TOOL_LABEL)) candidates.add(label);
          continue;
        }
        if (!record.addedNodes.length || record.target.closest?.(DSC_BODY_TOOL_EXCLUDED)) continue;
        const parentFlow = record.target.closest?.(DSC_BODY_TOOL_FLOW);
        for (const node of record.addedNodes) {
          if (node.nodeType !== 1) continue;
          if (node.matches(DSC_BODY_TOOL_FLOW)) { getFlow(node); continue; }
          if (!parentFlow) {
            for (const flow of node.querySelectorAll(DSC_BODY_TOOL_FLOW)) getFlow(flow);
            continue;
          }
          if (node.matches('[data-chat-call-id]') || node.querySelector('[data-chat-call-id]')) {
            const group = node.closest('[data-chat-group-key]');
            if (group) groups.add(group);
          }
          if (node.matches(DSC_BODY_TOOL_LABEL)) candidates.add(node);
          else if (node.matches('[aria-hidden="true"]') && node.parentElement?.matches(DSC_BODY_TOOL_LABEL)) {
            // TextShimmer 原地切换到运行态时只挂入无障碍隐藏的高光副本。
            candidates.add(node.parentElement);
          } else {
            for (const label of node.querySelectorAll(DSC_BODY_TOOL_LABEL)) candidates.add(label);
          }
        }
      }
      if (checkDecorated) {
        for (const label of decorated.keys()) if (!label.isConnected || !label.matches(DSC_BODY_TOOL_LABEL)) clear(label);
        for (const group of pending.keys()) if (!group.isConnected) unwatch(group);
      }
      for (const label of candidates) {
        const flow = label.closest(DSC_BODY_TOOL_FLOW);
        if (!flow?.isConnected) continue;
        const group = label.closest('[data-chat-group-key]');
        if (group) groups.add(group);
        registerRow(label, getFlow(flow).seen, false);
      }
      for (const group of groups) {
        const flow = group.closest(DSC_BODY_TOOL_FLOW);
        if (flow?.isConnected) registerGroup(group, getFlow(flow));
      }
    },
    onSuspend: clearAll,
    onResume: clearAll
  });
  for (const name of ['animationend', 'animationcancel']) document.addEventListener(name, onAnimation);
  reduce?.addEventListener('change', clearAll);

  return () => {
    offBus();
    if (!bus) ownBus.dispose();
    clearAll();
    reduce?.removeEventListener('change', clearAll);
    for (const name of ['animationend', 'animationcancel']) document.removeEventListener(name, onAnimation);
  };
}

const DSC_BODY_MESSAGE_FOLD = 'data-dsc-body-message-fold';
const DSC_BODY_MESSAGE_FOLD_TOGGLE = 'dsc-body-message-fold-toggle';
const DSC_BODY_MESSAGE_ROW = '[data-chat-flow-kind="user"], [data-submission-echo]';
const DSC_BODY_MESSAGE_BUBBLE = '[data-message-bubble]';
const DSC_BODY_MESSAGE_FOLD_FALLBACK = { cap: 320, fade: 40 };
const DSC_BODY_MESSAGE_FOLD_TEXT = { more: '展开全文', less: '收起' };

// 长用户消息折叠：宿主拥有行、气泡和消息动作，插件只写自己的折叠标记并在气泡后放一个按钮。
// 结构变化按行定向处理，气泡尺寸和行宽由 ResizeObserver 复核，避免助手流式增长触发全量扫描。
function mountBodyMessageFold(bus) {
  if (typeof MutationObserver !== 'function' || typeof ResizeObserver !== 'function' ||
    typeof requestAnimationFrame !== 'function') return () => {};
  const ownBus = bus ?? createMutationBus(document.body);
  if (!ownBus) return () => {};
  const choices = new WeakMap();
  const decided = new WeakMap();
  const under = new WeakMap();
  const owners = new WeakMap();
  const rowBubbles = new WeakMap();
  const watchedBubbles = new Set();
  const rowWidths = new Map();
  const touched = new Set();
  let frame = 0;
  let sweep = true;
  let disposed = false;

  const messageRowOf = node => {
    const element = node instanceof Element ? node : node?.parentElement;
    if (!element) return null;
    return element.matches(DSC_BODY_MESSAGE_ROW) ? element : element.closest(DSC_BODY_MESSAGE_ROW);
  };

  function schedule() {
    if (disposed || frame) return;
    frame = requestAnimationFrame(run);
  }

  function dropToggle(bubble) {
    const toggle = under.get(bubble);
    if (!toggle) return;
    under.delete(bubble);
    owners.delete(toggle);
    toggle.remove();
  }

  function release(bubble) {
    watchedBubbles.delete(bubble);
    touched.delete(bubble);
    sizes.unobserve(bubble);
    decided.delete(bubble);
    bubble.removeAttribute(DSC_BODY_MESSAGE_FOLD);
    dropToggle(bubble);
  }

  function watchBubble(bubble) {
    if (watchedBubbles.has(bubble)) return;
    watchedBubbles.add(bubble);
    sizes.observe(bubble);
  }

  function watchRow(row) {
    if (rowWidths.has(row)) return;
    rowWidths.set(row, undefined);
    sizes.observe(row);
  }

  function unwatchRow(row) {
    sizes.unobserve(row);
    rowWidths.delete(row);
    const bubble = rowBubbles.get(row);
    rowBubbles.delete(row);
    if (bubble) release(bubble);
  }

  function bubbleOf(row) {
    const held = rowBubbles.get(row);
    if (held?.isConnected && held.closest(DSC_BODY_MESSAGE_ROW) === row) return held;
    if (held) release(held);
    const bubble = row.querySelector(DSC_BODY_MESSAGE_BUBBLE);
    if (!bubble) return null;
    rowBubbles.set(row, bubble);
    watchRow(row);
    watchBubble(bubble);
    return bubble;
  }

  function decide(bubble) {
    const known = decided.get(bubble);
    if (known !== undefined) return known;
    watchBubble(bubble);
    const style = getComputedStyle(bubble);
    const cap = Number.parseFloat(style.getPropertyValue('--dsc-body-message-fold-cap')) ||
      DSC_BODY_MESSAGE_FOLD_FALLBACK.cap;
    const fade = Number.parseFloat(style.getPropertyValue('--dsc-body-message-fold-fade')) ||
      DSC_BODY_MESSAGE_FOLD_FALLBACK.fade;
    const tall = bubble.scrollHeight >= cap + fade;
    decided.set(bubble, tall);
    return tall;
  }

  function buildToggle(bubble) {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = DSC_BODY_MESSAGE_FOLD_TOGGLE;
    owners.set(toggle, bubble);
    under.set(bubble, toggle);
    bubble.after(toggle);
    return toggle;
  }

  function writeToggle(toggle, text) {
    if (toggle.textContent !== text) toggle.textContent = text;
    if (toggle.getAttribute('aria-label') !== text) toggle.setAttribute('aria-label', text);
  }

  function apply(bubble, tall = decided.get(bubble) === true) {
    const collapsed = tall && choices.get(bubble) !== 'expanded';
    if (collapsed) {
      if (bubble.getAttribute(DSC_BODY_MESSAGE_FOLD) !== 'collapsed') {
        bubble.setAttribute(DSC_BODY_MESSAGE_FOLD, 'collapsed');
      }
    } else {
      bubble.removeAttribute(DSC_BODY_MESSAGE_FOLD);
    }
    if (!tall) {
      dropToggle(bubble);
      return;
    }
    let toggle = under.get(bubble);
    if (!toggle?.isConnected) {
      if (toggle) {
        owners.delete(toggle);
        under.delete(bubble);
      }
      toggle = buildToggle(bubble);
    }
    writeToggle(toggle, collapsed ? DSC_BODY_MESSAGE_FOLD_TEXT.more : DSC_BODY_MESSAGE_FOLD_TEXT.less);
  }

  function settleRow(row) {
    if (!row.isConnected) return;
    const bubble = bubbleOf(row);
    if (!bubble) return;
    watchRow(row);
    apply(bubble, decide(bubble));
  }

  function scanAll() {
    const liveRows = new Set(document.querySelectorAll(DSC_BODY_MESSAGE_ROW));
    for (const row of liveRows) settleRow(row);
    for (const row of [...rowWidths.keys()]) if (!liveRows.has(row)) unwatchRow(row);
    for (const bubble of [...watchedBubbles]) if (!bubble.isConnected) release(bubble);
  }

  function run() {
    frame = 0;
    if (disposed) return;
    if (sweep) {
      sweep = false;
      scanAll();
    } else {
      for (const bubble of touched) {
        if (bubble.isConnected) apply(bubble, decide(bubble));
      }
    }
    touched.clear();
  }

  function markRow(row) {
    const bubble = bubbleOf(row);
    if (!bubble) return;
    decided.delete(bubble);
    touched.add(bubble);
    schedule();
  }

  const sizes = new ResizeObserver(entries => {
    if (disposed) return;
    let dirty = false;
    for (const entry of entries) {
      const target = entry.target;
      if (rowWidths.has(target)) {
        const width = entry.contentRect.width;
        const previous = rowWidths.get(target);
        rowWidths.set(target, width);
        if (previous !== undefined && width !== previous) {
          const bubble = bubbleOf(target);
          if (bubble) {
            decided.delete(bubble);
            touched.add(bubble);
            dirty = true;
          }
        }
        continue;
      }
      if (!watchedBubbles.has(target)) continue;
      decided.delete(target);
      if (target.isConnected) {
        touched.add(target);
        dirty = true;
      }
    }
    if (dirty) schedule();
  });

  const offBus = ownBus.subscribe({
    types: ['childList', 'attributes'],
    attributes: ['data-chat-flow-kind', 'data-submission-echo', 'data-message-bubble'],
    onRecords: records => {
      if (disposed) return;
      let structural = false;
      for (const record of records) {
        const row = messageRowOf(record.target);
        if (row) {
          if (bubbleOf(row)) markRow(row);
          else structural = true;
          continue;
        }
        if (record.type === 'attributes') {
          structural = true;
          continue;
        }
        if (record.type !== 'childList') continue;
        for (const node of [...record.addedNodes, ...record.removedNodes]) {
          if (!(node instanceof Element)) continue;
          if (node.matches(DSC_BODY_MESSAGE_ROW) || node.querySelector(DSC_BODY_MESSAGE_ROW)) {
            structural = true;
            break;
          }
        }
      }
      if (structural) sweep = true;
      if (structural || touched.size) schedule();
    },
    onResume: () => { sweep = true; schedule(); }
  });

  function onPress(event) {
    if (!(event.target instanceof Element)) return;
    const toggle = event.target.closest('.' + DSC_BODY_MESSAGE_FOLD_TOGGLE);
    if (!toggle || !owners.has(toggle)) return;
    const bubble = owners.get(toggle);
    if (!bubble) return;
    event.preventDefault();
    event.stopPropagation();
    const expanded = choices.get(bubble) === 'expanded';
    choices.set(bubble, expanded ? 'collapsed' : 'expanded');
    decided.delete(bubble);
    apply(bubble, decide(bubble));
  }

  function onResize() {
    sweep = true;
    schedule();
  }

  document.addEventListener('click', onPress, true);
  window.addEventListener('resize', onResize);
  scanAll();

  return () => {
    disposed = true;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    offBus();
    if (!bus) ownBus.dispose();
    sizes.disconnect();
    document.removeEventListener('click', onPress, true);
    window.removeEventListener('resize', onResize);
    for (const bubble of [...watchedBubbles]) {
      bubble.removeAttribute(DSC_BODY_MESSAGE_FOLD);
      dropToggle(bubble);
    }
    watchedBubbles.clear();
    touched.clear();
    rowWidths.clear();
  };
}

function mountCodexBody(ctx) {
  const bus = createMutationBus(document.body);
  ctx.effect(() => () => bus?.dispose(), 'codex-style: body mutation bus');
  ctx.effect(() => {
    document.body.setAttribute('data-dsc-codex-body', '');
    const style = document.createElement('style');
    style.dataset.dscCodexBody = '';
    style.textContent = BODY_CSS_TEXT;
    document.head.appendChild(style);
    return () => { style.remove(); document.body.removeAttribute('data-dsc-codex-body'); };
  }, 'codex-style: body stylesheet');
  ctx.effect(() => mountBodySmoothing(bus), 'codex-style: streaming text smoothing');
  ctx.effect(() => mountBodyExpansion(), 'codex-style: process expansion');
  ctx.effect(() => mountBodyThinkingHeader(ctx, bus), 'codex-style: thinking header summary');
  ctx.effect(() => mountBodyToolEntrance(ctx, bus), 'codex-style: tool title entrance');
  ctx.effect(() => mountBodyMessageFold(bus), 'codex-style: user message folding');
  ctx.slots.inject('conversation.chat.node', () => {
    const priorities = ctx.slots.entries('conversation.chat.node').filter(entry => entry.options.key === 'turn-process').map(entry => entry.options.priority ?? 0);
    return ctx.slots.register({ name: 'conversation.chat.node', key: 'turn-process', priority: Math.min(0, ...priorities) - 1 }, CodexTurnProcess);
  });
}

// 正文与顶部是主界面固定效果；随主客户端及所需槽位的生命周期装卸。
function mountCodexPresentation(ctx) {
  mountCodexHeader(ctx);
  ctx.inject(['slots'], mountCodexBody);
}

// 前进后退、图片批注按子组件启停；摘要子组件的开关只决定默认展开状态。
function watchCodexPresentation(ctx) {
  let disposed = false;
  let revision = 0;
  const effects = [
    { path: '/navigation', name: 'codex-style-navigation-presentation', apply: mountCodexNavigation, inject: ['slots', 'layout', 'sessions', 'uiWorkspace', 'shortcuts'] },
    { path: '/image-annotations', name: 'codex-style-image-annotations-presentation', apply: mountCodexImageAnnotations, inject: ['slots', 'sessions', 'uiSession', 'conversation', 'remote'] }
  ];
  const summaryDefaultOpen = createSnapshotStore(false);
  const summary = {
    path: '/session-summary',
    name: 'codex-style-session-summary-presentation',
    apply: scope => mountCodexSessionSummary(scope, summaryDefaultOpen),
    inject: ['slots', 'sessions', 'uiConversation', 'sidebarRight', 'uiWorkspace', 'conversation', 'locale']
  };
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
      for (const effect of effects) setEnabled(effect, entries.some(row => row.moduleName === PLUGIN_PACKAGE + effect.path && row.enabled && row.fiberPhase === 'active'));
      // Disabled rows still describe an installed summary; preserve the last successful state on read errors.
      const summaryRow = entries.find(row => row.moduleName === PLUGIN_PACKAGE + summary.path);
      if (summaryRow) summaryDefaultOpen.set(summaryRow.enabled === true);
      setEnabled(summary, Boolean(summaryRow));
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
    setEnabled(summary, false);
  };
}

// 顶部重绘随主界面启停；原生会话、视图与按钮动作继续由宿主持有。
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
}

function deriveTodoProgress(todos) {
  const total = todos?.length ?? 0;
  if (!total) return null;
  const active = todos.findIndex(item => item.status === 'in_progress');
  const next = todos.findIndex(item => item.status !== 'completed');
  const done = todos.filter(item => item.status === 'completed').length;
  return { step: (active >= 0 ? active : next >= 0 ? next : total - 1) + 1, total, percent: 100 * done / total };
}

function mountCodexTodo(ctx) {
  const name = 'conversation.input.dock';
  const TodoDock = makeCodexTodoDock(ctx);
  ctx.slots.inject(name, () => {
    const priorities = ctx.slots.entries(name)
      .filter(entry => entry.options.id === 'todo')
      .map(entry => entry.options.priority ?? 0);
    return ctx.slots.register({ name, id: 'todo', order: 0, priority: Math.min(0, ...priorities) - 1, locale: 'conversation' }, TodoDock);
  });
}

function makeCodexTodoDock(ctx) {
  return function CodexTodoDock({ useProjection, sessionId, t }) {
    const todos = useProjection('todos');
    const language = useSource(ctx.locale).active;
    const progress = deriveTodoProgress(todos);
    if (!progress) return null;
    const { step, total } = progress;
    const label = /^zh(?:-|$)/i.test(language) ? `第 ${step} 步 / 共 ${total} 步` : `Step ${step} / ${total}`;
    return h(CodexTodoProgress, { key: sessionId, todos, progress, label, t });
  };
}

// The task snapshot stays with the host; only hover/focus presentation is local.
function CodexTodoProgress({ todos, progress, label, t }) {
  const anchor = useRef(null), panel = useRef(null);
  const blocked = useRef(false);
  const [open, setOpen] = useState(false);
  const id = useId();
  const show = () => { if (!blocked.current) setOpen(true); };
  const close = useCallback(() => setOpen(false), []);
  const contains = target => anchor.current?.contains(target) || panel.current?.contains(target);
  const focusOut = event => {
    if (contains(event.relatedTarget)) return;
    blocked.current = false;
    setOpen(false);
  };
  useEffect(() => {
    if (!open) return;
    const pointer = event => {
      if (event.pointerType === 'touch' || contains(document.activeElement)) return;
      if (contains(event.target)) return;
      const a = anchor.current?.getBoundingClientRect(), b = panel.current?.getBoundingClientRect();
      // A bounded bridge only between the two surfaces, never over the composer.
      if (a && b && event.clientX >= Math.min(a.left, b.left) && event.clientX <= Math.max(a.right, b.right) &&
          event.clientY >= Math.min(a.bottom, b.bottom) && event.clientY <= Math.max(a.top, b.top)) return;
      close();
    };
    const outside = event => {
      if (contains(event.target)) return;
      blocked.current = true;
      close();
    };
    const key = event => {
      if (event.key !== 'Escape') return;
      if (!contains(document.activeElement) && document.activeElement !== document.body) return;
      event.preventDefault(); event.stopPropagation();
      blocked.current = true;
      if (panel.current?.contains(document.activeElement)) anchor.current?.focus({ preventScroll: true });
      close();
    };
    const blur = () => { blocked.current = true; close(); };
    window.addEventListener('blur', blur);
    document.addEventListener('pointermove', pointer);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('blur', blur);
      document.removeEventListener('pointermove', pointer);
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', key);
    };
  }, [open, close]);
  return h('div', { className: 'dsc-ui dsc-todo-dock' },
    h('button', {
      ref: anchor, type: 'button', 'data-dsc-todo-trigger': '',
      'aria-expanded': open, 'aria-controls': open ? id : undefined,
      onPointerEnter: () => { blocked.current = false; show(); },
      onFocus: show, onBlur: focusOut,
      onClick: () => { blocked.current = false; setOpen(true); },
      onKeyDown: event => {
        if (event.key === 'Tab' && !event.shiftKey && open && panel.current) {
          event.preventDefault(); panel.current.querySelector('ul')?.focus({ preventScroll: true });
        }
      }
    }, h(TodoProgressRing, { percent: progress.percent }), h('span', null, label)),
    open && h(TodoTaskPopover, { anchor, panel, id, todos, t, onClose: close, onBlur: focusOut }));
}

function TodoProgressRing({ percent }) {
  const [ready, setReady] = useState(false);
  const [initial, setInitial] = useState(true);
  useEffect(() => {
    const start = setTimeout(() => setReady(true), 150);
    const finish = setTimeout(() => setInitial(false), 450);
    return () => { clearTimeout(start); clearTimeout(finish); };
  }, []);
  return h('svg', { className: 'dsc-todo-ring', viewBox: '0 0 12 12', width: 12, height: 12, 'aria-hidden': true,
    style: { '--dsc-todo-ring-target': 100 - percent } },
    h('circle', { className: 'dsc-todo-ring-track', cx: 6, cy: 6, r: 5, fill: 'none', stroke: 'currentColor', strokeWidth: 2 }),
    h('circle', { className: 'dsc-todo-ring-fill', 'data-initial': initial || undefined,
      cx: 6, cy: 6, r: 5, pathLength: 100, fill: 'none', stroke: 'currentColor', strokeWidth: 2,
      strokeDasharray: 100, strokeDashoffset: ready ? 100 - percent : 100, transform: 'rotate(-90 6 6)' }));
}

function TodoTaskPopover({ anchor, panel, id, todos, t, onClose, onBlur }) {
  const list = useRef(null);
  const [position, setPosition] = useState({ visibility: 'hidden' });
  const [edges, setEdges] = useState({ top: false, bottom: false });
  const syncEdges = useCallback(() => {
    const node = list.current;
    if (!node) return;
    const next = { top: node.scrollTop > 1, bottom: node.scrollTop + node.clientHeight < node.scrollHeight - 1 };
    setEdges(previous => previous.top === next.top && previous.bottom === next.bottom ? previous : next);
  }, []);
  useLayoutEffect(() => {
    const place = () => {
      const trigger = anchor.current, node = panel.current;
      if (!trigger?.isConnected || !node) { onClose(); return; }
      const a = trigger.getBoundingClientRect();
      const viewport = window.visualViewport;
      const leftEdge = viewport?.offsetLeft ?? 0, topEdge = viewport?.offsetTop ?? 0;
      const width = viewport?.width ?? window.innerWidth, height = viewport?.height ?? window.innerHeight;
      if (a.bottom <= topEdge || a.top >= topEdge + height || a.right <= leftEdge || a.left >= leftEdge + width) { onClose(); return; }
      const above = Math.max(0, a.top - topEdge - 20 - 8), below = Math.max(0, topEdge + height - a.bottom - 20 - 8);
      const natural = Math.min(320, list.current?.scrollHeight ?? 0) + 26;
      const useAbove = above >= natural || above >= below;
      const available = useAbove ? above : below;
      const maxHeight = Math.max(1, Math.min(346, available));
      const maxWidth = Math.max(1, Math.min(384, width - 40));
      node.style.maxWidth = `${maxWidth}px`;
      node.style.maxHeight = `${maxHeight}px`;
      if (list.current) list.current.style.maxHeight = `${Math.max(1, maxHeight - 26)}px`;
      const b = node.getBoundingClientRect();
      const left = Math.max(leftEdge + 20, Math.min(a.left + a.width / 2 - b.width / 2, leftEdge + width - b.width - 20));
      const top = useAbove ? Math.max(topEdge + 20, a.top - b.height - 8) : a.bottom + 8;
      const next = { position: 'fixed', left, top, maxWidth, maxHeight, visibility: 'visible' };
      setPosition(previous => Object.keys(next).every(key => previous[key] === next[key]) ? previous : next);
      syncEdges();
    };
    place();
    const resize = new ResizeObserver(place);
    if (anchor.current) resize.observe(anchor.current);
    if (panel.current) resize.observe(panel.current);
    if (list.current) resize.observe(list.current);
    const mounting = new MutationObserver(() => { if (!anchor.current?.isConnected) onClose(); });
    mounting.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    window.visualViewport?.addEventListener('resize', place);
    window.visualViewport?.addEventListener('scroll', place);
    return () => {
      resize.disconnect(); mounting.disconnect();
      window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true);
      window.visualViewport?.removeEventListener('resize', place); window.visualViewport?.removeEventListener('scroll', place);
    };
  }, [anchor, panel, onClose, syncEdges, todos]);
  return createPortal(h('section', {
    ref: panel, id, role: 'region', 'aria-label': t('todo.title'), 'data-dsc-todo-popover': '',
    className: 'dsc-ui dsc-todo-popover', style: position, onBlur
  }, h('ul', {
    ref: list, tabIndex: 0, 'aria-label': t('todo.title'), className: 'dsc-todo-list',
    'data-fade-top': edges.top || undefined, 'data-fade-bottom': edges.bottom || undefined,
    onScroll: syncEdges,
    onKeyDown: event => {
      if (event.key !== 'Tab') return;
      if (event.shiftKey) { event.preventDefault(); anchor.current?.focus({ preventScroll: true }); return; }
      // Portal DOM order is not conversation tab order. Resume after the trigger.
      const focusable = [...document.querySelectorAll('button, a[href], input, textarea, select, [tabindex]')]
        .filter(node => node.tabIndex >= 0 && !node.disabled && node.getClientRects().length && !panel.current?.contains(node) && !node.closest('[inert]'));
      const next = focusable[focusable.indexOf(anchor.current) + 1];
      if (next) { event.preventDefault(); next.focus({ preventScroll: true }); }
      onClose();
    }
  }, todos.map((item, index) => h('li', { key: index, 'data-status': item.status },
    h(PrototypeIcon, { name: item.status === 'completed' ? 'todoCompleted' : item.status === 'in_progress' ? 'todoInProgress' : 'todoPending', className: 'dsc-todo-glyph' }),
    h('span', { className: 'dsc-sr-only' }, t(`todo.status.${item.status}`) + ': '),
    h('span', { className: 'dsc-todo-text' }, item.content))))), document.body);
}

const queuePrimitives = require('@deepseek-ai/dsh-client-ui-primitives');

function mountCodexQueue(ctx) {
  const slots = ctx.slots;
  const name = 'conversation.input.dock';
  if (typeof slots.entries !== 'function' || typeof slots.subscribe !== 'function'
    || ['Menu', 'InlineEditor', 'Tooltip', 'FileTypeIcon', 'fileSizeText',
      'IconTrashOutlineRegular',
      'IconEllipsisOutlineRegular', 'IconEditOutlineRegular', 'IconChevronUpOutlineRegular',
      'IconChevronDownOutlineRegular', 'IconCheckOutlineRegular', 'IconCloseOutlineRegular'
    ].some(key => queuePrimitives[key] == null)) return;
  const Dock = makeCodexQueueDock(ctx);
  return slots.inject(name, () => {
    let owner, ownEntry, dispose;
    let stopped = false, scheduled = false;
    const sync = () => {
      const entries = Array.from(slots.entries(name));
      const queue = entries.filter(entry => entry.options.id === 'queue' && entry !== ownEntry);
      const native = queue.find(entry => entry.registrant === 'conversation-queue-dock'
        && entry.options.order === 20 && entry.locale === 'conversation'
        && typeof entry.inject === 'function');
      const priority = native && Math.min(0, ...queue.map(entry => entry.options.priority ?? 0)) - 1;
      if (native === owner && priority === ownEntry?.options.priority) return;
      dispose?.();
      owner = native;
      dispose = ownEntry = undefined;
      if (!native) return;
      dispose = slots.register({ name, id: 'queue', order: native.options.order,
        priority, locale: native.locale, inject: native.inject }, Dock);
      ownEntry = slots.entries(name).find(entry => !entries.includes(entry)
        && entry.options.id === 'queue' && entry.options.priority === priority
        && entry.locale === native.locale && entry.inject === native.inject);
    };
    // 注册和注销也会触发订阅；等当前变更完成后再协调。
    const unsubscribe = slots.subscribe(name, () => {
      if (stopped || scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        if (!stopped) sync();
      });
    });
    sync();
    return () => {
      stopped = true;
      unsubscribe();
      dispose?.();
    };
  });
}

const QUEUE_PREVIEW_FACTS = { collapseWhitespace: true, trimWhitespace: true };

function getQueueDockRows(inbox, pendingSubmissions) {
  const inChat = new Set(pendingSubmissions.filter(item => item.placement === 'transcript').map(item => item.requestId));
  const queue = (inbox?.['next-turn'] ?? []).filter(({ source }) =>
    source.kind !== 'user' || !('rpcId' in source) || !inChat.has(source.rpcId));
  const admitted = new Set(queue.flatMap(({ source }) =>
    source.kind === 'user' && 'rpcId' in source ? [source.rpcId] : []));
  return { queue, pendingQueue: pendingSubmissions.filter(item =>
    item.placement === 'queued' && !admitted.has(item.requestId)) };
}

function makeCodexQueueDock(ctx) {
  return function CodexQueueDock(props) {
    if (['useSession', 'useProjection', 'updateQueue', 'notify', 'loadImage', 'renderFactorySlot', 't']
      .some(key => typeof props[key] !== 'function')) {
      // A normal session list entry can abdicate; the renderer then elects the native queue.
      throw new Error('Codex queue: incompatible session slot props');
    }
    return h(CodexQueueSession, { ...props, key: props.sessionId, locale: ctx.locale });
  };
}

function CodexQueueSession({ useSession, useProjection, updateQueue, notify, loadImage, renderFactorySlot, t, locale }) {
  const inbox = useProjection('inbox');
  const pendingSubmissions = useSession(s => s.pendingSubmissions);
  const running = useSession(s => s.running);
  const mutable = useSession(s => s.subagent === null || s.subagent.address.mode === 'continuable');
  const { active: language } = useSource(locale);
  const { queue, pendingQueue } = useMemo(() => getQueueDockRows(inbox, pendingSubmissions), [inbox, pendingSubmissions]);
  const [editing, setEditing] = useState(null);
  const [openMenu, setOpenMenu] = useState(null);
  const [busy, setBusy] = useState(false);
  const [collapsed, setCollapsed] = useState(true);
  const inFlight = useRef(false), mounted = useRef(false);
  const listId = useId();
  const rowCount = queue.length + pendingQueue.length;
  const editRow = mutable && editing ? queue.find(row => row.id === editing.id) : undefined;
  const editDraft = editRow?.content.every(block => block.type === 'text') ? editing : null;
  const interactionActive = mutable && (!!editDraft || busy);
  const expanded = !collapsed || interactionActive;
  const listVisible = rowCount === 1 || expanded;
  const menuRow = mutable && listVisible && !busy && !editDraft ? queue.find(row => row.id === openMenu) : undefined;
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    if (editing && !editDraft) setEditing(null);
    if (openMenu !== null && !menuRow) setOpenMenu(null);
    if (!rowCount && !collapsed) setCollapsed(true);
  }, [editing, editDraft, openMenu, menuRow, rowCount, collapsed]);

  if (!rowCount) return null;

  const applyAction = async (row, action) => {
    if (!mounted.current || inFlight.current || !mutable || !queue.includes(row)
      || (action.kind === 'steer' && !running)) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await updateQueue(row.id, action);
      if (mounted.current && action.kind === 'edit') setEditing(null);
    } catch {
      if (mounted.current) notify('error', t(`queue.${action.kind}Failed`));
    } finally {
      if (mounted.current) {
        inFlight.current = false;
        setBusy(false);
      }
    }
  };

  const { IconChevronDownOutlineRegular, IconChevronUpOutlineRegular,
    IconCheckOutlineRegular, IconCloseOutlineRegular, IconTrashOutlineRegular,
    InlineEditor } = queuePrimitives;
  const lead = () => h(PrototypeIcon, { name: 'queueLead', className: 'dsc-queue-lead' });
  const preview = text => h('span', { className: 'dsc-queue-preview' },
    text && renderFactorySlot('conversation.user.text', {
      text, facts: QUEUE_PREVIEW_FACTS, interactive: false, ellipsis: true
    }));
  const status = () => h('span', { className: 'dsc-queue-status', role: 'status' }, t('queue.sending'));
  const nativeSteer = t('queue.steer');
  const chinese = /^zh(?:-|$)/i.test(language);
  const steerText = chinese ? '引导' : /^en(?:-|$)/i.test(language) ? 'Steer' : nativeSteer;
  const steerLabel = chinese ? `${steerText}（${nativeSteer}）` : nativeSteer;
  return h('div', { 'data-dsc-queue-dock': '' },
    rowCount > 1 && h('button', {
      type: 'button', className: 'dsc-queue-header', 'aria-controls': listId, 'aria-expanded': expanded,
      disabled: interactionActive, onClick: () => { setOpenMenu(null); setCollapsed(value => !value); }
    }, lead(), h('span', { className: 'dsc-queue-preview' }, t('queue.count', { n: rowCount })),
    !listVisible && pendingQueue.length > 0 && status(),
    h(expanded ? IconChevronDownOutlineRegular : IconChevronUpOutlineRegular, { className: 'dsc-queue-lead', 'aria-hidden': true })),
    h('ul', { id: listId, className: 'dsc-queue-list', hidden: !listVisible },
      listVisible && queue.map(row => {
        const text = row.content.filter(block => block.type === 'text').map(block => block.text).join('');
        const attachments = row.content.filter(block => (block.type === 'image' || block.type === 'file') && block.attachment)
          .map(block => ({ type: block.type, value: block.attachment }));
        const editable = row.content.every(block => block.type === 'text');
        const draft = editDraft?.id === row.id ? editDraft : null;
        const cancel = () => { if (!inFlight.current) setEditing(null); };
        const save = () => {
          if (draft?.text.trim()) void applyAction(row, { kind: 'edit', content: [{ type: 'text', text: draft.text }] });
        };
        return h('li', { key: 'queue:' + row.id, className: 'dsc-queue-row', 'data-editing': draft ? '' : undefined },
          lead(),
          draft ? h(InlineEditor, {
            value: draft.text, label: t('queue.edit'), className: 'dsc-queue-editor',
            onChange: text => { if (!inFlight.current) setEditing({ id: row.id, text }); },
            onSave: save, onCancel: cancel
          }) : h(React.Fragment, null, h(CodexQueueAttachments, { attachments, loadImage, t }), preview(text)),
          mutable && h('div', { className: 'dsc-queue-actions' }, draft
            ? h(React.Fragment, null,
              h(CodexQueueButton, { icon: IconCheckOutlineRegular, label: t('queue.save'), disabled: busy || !draft.text.trim(), onClick: save }),
              h(CodexQueueButton, { icon: IconCloseOutlineRegular, label: t('queue.cancelEdit'), disabled: busy, onClick: cancel }))
            : h(React.Fragment, null,
              h(CodexQueueButton, { glyph: h(PrototypeIcon, { name: 'queueSteer' }), label: steerLabel, tooltip: nativeSteer, text: steerText,
                unavailable: running ? undefined : t('queue.steer.unavailable'), disabled: busy || !running,
                onClick: () => { void applyAction(row, { kind: 'steer' }); } }),
              h(CodexQueueButton, { icon: IconTrashOutlineRegular, label: t('queue.remove'), disabled: busy,
                onClick: () => { void applyAction(row, { kind: 'remove' }); } }),
              h(CodexQueueMore, {
                open: menuRow === row, editable, disabled: busy || !!editDraft, t,
                onToggle: () => setOpenMenu(id => id === row.id ? null : row.id),
                onClose: () => setOpenMenu(null),
                onEdit: () => { setOpenMenu(null); setEditing({ id: row.id, text }); }
              }))));
      }),
      listVisible && pendingQueue.map(submission => h('li', {
        key: 'pending:' + submission.requestId, className: 'dsc-queue-row', 'data-submission-echo': ''
      }, lead(), h(CodexQueueAttachments, { attachments: submission.attachments, t }), preview(submission.text), status()))
    ));
}

function CodexQueueButton({ icon: Icon, glyph, label, tooltip = label, text, unavailable, buttonRef, ...buttonProps }) {
  return h(queuePrimitives.Tooltip, { label: tooltip, disabled: !!unavailable, side: 'bottom', delayMs: 500, portal: true },
    h('button', {
      ...buttonProps, ref: buttonRef, type: 'button', className: text ? 'dsc-queue-action dsc-queue-steer' : 'dsc-queue-action',
      'aria-label': label, title: unavailable
    }, glyph ?? h(Icon, { size: 14, 'aria-hidden': true }),
    text && h('span', { className: 'dsc-queue-steer-label' }, text)));
}

function CodexQueueMore({ open, editable, disabled, t, onToggle, onClose, onEdit }) {
  const { Menu, IconEllipsisOutlineRegular, IconEditOutlineRegular } = queuePrimitives;
  const anchorRef = useRef(null);
  const returnFocus = useCallback(() => {
    const button = anchorRef.current;
    return button?.isConnected && !button.disabled ? button : null;
  }, []);
  const label = t('queue.edit');
  return h(Menu, {
    anchor: h(CodexQueueButton, {
      buttonRef: anchorRef, icon: IconEllipsisOutlineRegular, label: t('header.more'), disabled,
      'aria-haspopup': 'menu', 'aria-expanded': open, onClick: onToggle
    }),
    anchorRef, returnFocus, open, onClose, autoFocus: true, align: 'end', portal: true,
    listClassName: 'dsc-queue-menu',
    items: [{
      id: 'edit', label: editable ? label : label + ' — ' + t('queue.edit.unsupported'),
      disabled: !editable, icon: h(IconEditOutlineRegular, { size: 14, 'aria-hidden': true })
    }],
    onSelect: id => { if (id === 'edit' && editable && !disabled) onEdit(); }
  });
}

function CodexQueueAttachments({ attachments, loadImage, t }) {
  if (!attachments.length) return null;
  return h('span', { className: 'dsc-queue-attachments' }, attachments.map(({ type, value }, index) => {
    const key = `${value.attachmentId ?? value.previewUrl}:${index}`;
    if (type === 'image') {
      const label = t('queue.image');
      return loadImage
        ? h(CodexQueueImage, { key, attachment: value, loadImage, label })
        : h('img', { key, className: 'dsc-queue-thumb', src: value.previewUrl, alt: label });
    }
    const { FileTypeIcon, fileSizeText } = queuePrimitives;
    return h('span', { key, className: 'dsc-queue-file', title: value.name, 'aria-label': t('queue.file', { name: value.name }) },
      h('span', { 'aria-hidden': true }, h(FileTypeIcon, { path: value.name, size: 16 })),
      h('span', { className: 'dsc-queue-file-name' }, value.name),
      h('span', { className: 'dsc-queue-file-size' }, fileSizeText(value.bytes)));
  }));
}

function CodexQueueImage({ attachment, loadImage, label }) {
  const [loaded, setLoaded] = useState(null);
  useEffect(() => {
    let live = true;
    loadImage(attachment).then(url => {
      if (live) setLoaded({ attachment, loadImage, url });
    }, () => {});
    return () => { live = false; };
  }, [attachment, loadImage]);
  return loaded?.attachment === attachment && loaded.loadImage === loadImage && loaded.url
    ? h('img', { className: 'dsc-queue-thumb', src: loaded.url, alt: label })
    : h('span', { className: 'dsc-queue-thumb', 'aria-hidden': true });
}

const COMPOSER_CONTEXT_LOCALE = 'codexStyleComposerContext';
const COMPOSER_DOCK = 'conversation.composer.dock';
const COMPOSER_STATS_IDS = ['activity', 'usage'];

function deriveComposerOccupancy(pressure) {
  const used = pressure?.projectedTokens ?? pressure?.pressureTokens;
  const capacity = pressure?.contextWindow;
  if (!Number.isFinite(used) || used < 0 || !Number.isFinite(capacity) || capacity <= 0) return null;
  return { used, capacity, percent: Math.min(100, Math.round(100 * (used / capacity))) };
}

function ComposerContextRing({ percent }) {
  return h('svg', {
    className: 'dsc-composer-context-ring', viewBox: '0 0 12 12', width: 12, height: 12, 'aria-hidden': true
  },
  h('circle', { className: 'dsc-composer-context-ring-track', cx: 6, cy: 6, r: 5, fill: 'none', stroke: 'currentColor', strokeWidth: 2 }),
  percent != null && percent > 0 && h('circle', {
    cx: 6, cy: 6, r: 5, pathLength: 100, fill: 'none', stroke: 'currentColor', strokeWidth: 2,
    strokeDasharray: 100, strokeDashoffset: 100 - percent, strokeLinecap: 'round', transform: 'rotate(-90 6 6)'
  }));
}

function formatComposerContextTokens(value) {
  if (value < 1000) return String(value);
  const million = value >= 1000000;
  const scaled = value / (million ? 1000000 : 1000);
  return (scaled >= 100 ? Math.round(scaled) : Math.round(scaled * 10) / 10) + (million ? 'M' : 'K');
}

// This checks the host's election, not the owner of a registration. If an ID
// has another candidate (even a losing one), leave the entire dock alone.
function composerStatsUncontested(slots) {
  if (typeof slots?.entries !== 'function' || typeof slots.entriesOfSlot !== 'function') return false;
  const entries = slots.entries(COMPOSER_DOCK);
  const winners = slots.entriesOfSlot(COMPOSER_DOCK);
  const pair = COMPOSER_STATS_IDS.map(id => entries.filter(entry => entry.options.id === id));
  return pair.every(([entry, ...rest], order) => {
    const elected = winners.filter(winner => winner.options.id === COMPOSER_STATS_IDS[order]);
    return rest.length === 0 && elected.length === 1 && entry === elected[0] &&
      entry.options.order === order && (entry.options.priority ?? 0) === 0 &&
      entry.locale === 'chat' && entry.store === undefined && entry.children === undefined &&
      typeof entry.inject === 'function';
  }) && pair[0][0].inject === pair[1][0].inject;
}

function formatComposerCache(read, input) {
  if (input === 0) return null;
  if (read === input) return '100';
  // Work in exact percentage units. Add a decimal only if the current
  // precision would turn a partial hit into a displayed full hit.
  const denominator = BigInt(input);
  let numerator = BigInt(read) * 100n;
  let full = 100n;
  let places = 0;
  let units;
  do {
    units = (2n * numerator + denominator) / (2n * denominator);
    if (units < full) break;
    numerator *= 10n;
    full *= 10n;
    places += 1;
  } while (true);
  const digits = String(units);
  return places === 0 ? digits : digits.slice(0, -places) + '.' + digits.slice(-places);
}

function formatComposerStatsDuration(ms, t) {
  const seconds = ms / 1000;
  if (seconds < 60) return t('stats.seconds', { seconds: Math.round(seconds * 10) / 10 });
  const total = Math.round(seconds);
  return t('stats.minutes', { minutes: Math.floor(total / 60), seconds: total % 60 });
}

function deriveComposerStats(stats, usage, mode, t) {
  let activity = null, billing = null;
  if (mode !== 'detailed' && mode !== 'compact') return { activity, usage: billing };
  const count = value => Number.isSafeInteger(value) && value >= 0;
  const duration = value => Number.isFinite(value) && value >= 0;
  const exact = value => composerContextExact(value, t);
  const join = (primary, secondary) => secondary === null ? primary : primary + ' · ' + secondary;

  if (stats && [stats.turns, stats.steps, stats.ttftSteps, stats.decodeTokens].every(count) &&
      [stats.llmMs, stats.toolMs, stats.ttftMs, stats.decodeMs].every(duration)) {
    const tps = stats.decodeMs > 0 ? stats.decodeTokens / (stats.decodeMs / 1000) : null;
    const speed = Number.isFinite(tps) ? t('stats.speed', { tps: tps >= 10 ? Math.round(tps) : Math.round(tps * 10) / 10 }) : null;
    if (tps === null || speed !== null) {
      if (mode === 'compact') {
        if (speed !== null) activity = { value: speed, details: [] };
      } else if (stats.steps > 0) {
        const counts = t('stats.counts', { turns: stats.turns, steps: stats.steps });
        const details = [];
        if (stats.llmMs > 0) details.push(['stats.llm', formatComposerStatsDuration(stats.llmMs, t)]);
        if (stats.toolMs > 0) details.push(['stats.tool', formatComposerStatsDuration(stats.toolMs, t)]);
        if (stats.ttftSteps > 0) details.push(['stats.ttft', formatComposerStatsDuration(stats.ttftMs / stats.ttftSteps, t)]);
        if (speed !== null) details.push(['stats.decode', speed]);
        activity = { value: join(counts, speed), titleValue: counts, details };
      }
    }
  }

  if (usage) {
    const { uncachedInputTokens, cacheReadTokens, cacheWriteTokens, outputTokens } = usage;
    if ([uncachedInputTokens, cacheReadTokens, cacheWriteTokens, outputTokens].every(count)) {
      const input = uncachedInputTokens + cacheReadTokens + cacheWriteTokens;
      const total = input + outputTokens;
      if (count(total) && total > 0) {
        const percent = formatComposerCache(cacheReadTokens, input);
        const cache = percent === null ? null : t('stats.cache', { percent });
        if (mode === 'compact') {
          if (cache !== null) billing = { value: cache, details: [] };
        } else {
          const details = [];
          if (percent !== null) details.push(['stats.cacheLabel', percent + '%']);
          details.push(['stats.input', exact(uncachedInputTokens)], ['stats.cacheRead', exact(cacheReadTokens)]);
          if (cacheWriteTokens > 0) details.push(['stats.cacheWrite', exact(cacheWriteTokens)]);
          details.push(['stats.output', exact(outputTokens)]);
          billing = {
            value: join(t('stats.tokens', { count: formatComposerContextTokens(total) }), cache),
            titleValue: t('stats.tokens', { count: exact(total) }),
            details
          };
        }
      }
    }
  }
  return { activity, usage: billing };
}

const COMPOSER_CONTEXT_RIGHT = 'conversation.input.right';
const COMPOSER_CONTEXT_MODEL = 'conversation.input.model';
const COMPOSER_CONTEXT_RETIRED = 'data-dsc-context-retired';
const COMPOSER_CONTEXT_EMPTY = 'data-dsc-context-empty';

function composerContextLayout(trigger) {
  const card = trigger?.closest('[data-composer-card]');
  const root = card?.parentElement;
  const right = trigger?.parentElement;
  const controls = right?.parentElement;
  const dock = card?.nextElementSibling;
  return { card, root, right, controls, dock, modelSlot: right?.nextElementSibling };
}

function composerContextVisible(node) {
  return !!node?.getClientRects().length &&
    !node.closest('[hidden], [inert], [aria-hidden="true"]') &&
    node.ownerDocument.defaultView.getComputedStyle(node).visibility === 'visible';
}

function composerContextRingFits(trigger, model) {
  if (trigger.disabled || trigger.parentElement.closest('[inert], [hidden], [aria-hidden="true"]')) return false;
  // Measure the candidate in its final flex position without retiring anything
  // or exposing an intermediate paint. Keep the hidden state itself unchanged.
  const measuring = 'data-dsc-context-measuring';
  trigger.setAttribute(measuring, '');
  try {
    const ring = trigger.getBoundingClientRect(), button = model.getBoundingClientRect();
    const css = trigger.ownerDocument.defaultView.getComputedStyle(trigger);
    return ring.width > 0 && ring.height > 0 && button.width > 0 && button.height > 0 &&
      ring.right <= button.left + 0.5 && Math.abs((ring.top + ring.bottom - button.top - button.bottom) / 2) <= 2 &&
      css.visibility === 'visible' && css.pointerEvents !== 'none' &&
      (trigger.checkVisibility?.({ opacityProperty: true }) ?? true);
  } finally {
    trigger.removeAttribute(measuring);
  }
}

function composerContextTargets(layout, model, expected) {
  const { root, right, controls, dock, modelSlot } = layout;
  if (!root || !right.matches('[data-slot="' + COMPOSER_CONTEXT_RIGHT + '"]') ||
      !modelSlot?.matches('[data-slot="' + COMPOSER_CONTEXT_MODEL + '"]') ||
      !composerContextVisible(controls) || !composerContextVisible(model) ||
      !dock?.matches('[data-composer-dock]') ||
      root.querySelectorAll(':scope > [data-composer-dock], :scope > [data-composer-card]').length !== 2) return null;

  const outlets = dock.querySelectorAll('[data-slot="' + COMPOSER_DOCK + '"]');
  const outlet = outlets[0];
  if (outlets.length !== 1 || outlet.parentElement !== dock || outlet.querySelector('[data-slot-error]')) return null;
  const targets = [];
  for (const id of COMPOSER_STATS_IDS) {
    const nodes = outlet.querySelectorAll('[data-composer-stat="' + id + '"]');
    const node = nodes[0];
    if (nodes.length !== Number(!!expected[id])) return null;
    if (!node) continue;
    const buttons = node.querySelectorAll('button[aria-haspopup="dialog"]');
    if (node.parentElement !== outlet || node.tagName !== 'SPAN' || buttons.length !== Number(expected[id] === 'detail') ||
        (buttons.length && !node.style.anchorName?.startsWith('--dsh-stat-'))) return null;
    targets.push(node);
  }

  const meters = Array.from(dock.children).filter(node => node.style?.anchorName?.startsWith('--dsh-context-'));
  if (meters.length !== Number(expected.context)) return null;
  if (meters.length) {
    if (meters[0].tagName !== 'SPAN' || meters[0].querySelectorAll('button[aria-haspopup="dialog"]').length !== 1) return null;
    targets.push(meters[0]);
  }
  const focus = root.ownerDocument.activeElement;
  if (targets.some(node => node.contains(focus) || node.querySelector('button[aria-expanded="true"]'))) return null;

  const meaningful = node => node.nodeType === 1 || (node.nodeType === 3 && node.textContent.trim() !== '');
  const empty = !Array.from(dock.childNodes).some(node => node !== outlet && meaningful(node) && !targets.includes(node)) &&
    !Array.from(outlet.childNodes).some(node => meaningful(node) && !targets.includes(node));
  return { targets, empty };
}

// The plugin owns only these marks. The host keeps every node in its original
// tree, including dialogs, unknown dock contents and the elected registrations.
function useComposerContextTakeover(slots, anchor, expected) {
  const [ready, setReady] = useState(false);
  const latest = useRef(expected), refresh = useRef(null);
  useLayoutEffect(() => {
    latest.current = expected;
    refresh.current?.();
  }, [expected]);
  useLayoutEffect(() => {
    const trigger = anchor.current;
    if (!trigger) return;
    trigger.hidden = true;
    if (typeof slots?.subscribe !== 'function') return;
    const doc = trigger.ownerDocument, view = doc.defaultView;
    let active = true, queued = false, dockOwner = null, marked = [];
    let watched = [], measured = [];
    const replaceMarks = (nodes, dock) => {
      for (const node of marked) if (!nodes.includes(node)) node.removeAttribute(COMPOSER_CONTEXT_RETIRED);
      for (const node of nodes) if (!marked.includes(node)) node.setAttribute(COMPOSER_CONTEXT_RETIRED, '');
      if (dockOwner !== dock) {
        dockOwner?.removeAttribute(COMPOSER_CONTEXT_EMPTY);
        dock?.setAttribute(COMPOSER_CONTEXT_EMPTY, '');
      }
      marked = nodes;
      dockOwner = dock;
    };
    const release = () => {
      if (!trigger.hidden) trigger.hidden = true;
      replaceMarks([], null);
      setReady(false);
    };
    const schedule = () => {
      if (!active || queued) return;
      queued = true;
      // Wait for the host and the seat to finish the same React update.
      queueMicrotask(() => { queued = false; if (active) sync(); });
    };
    // Native Escape can leave focus on the old trigger. Wait until the browser
    // finishes transferring focus (including Tab between two native entries).
    let focusFrame = null;
    const afterDockBlur = () => {
      if (focusFrame !== null) return;
      focusFrame = view.requestAnimationFrame(() => {
        focusFrame = null;
        schedule();
      });
    };
    const mutations = new MutationObserver(schedule), resize = new ResizeObserver(schedule);
    const sync = () => {
      const layout = composerContextLayout(trigger);
      const { root, card, right, controls, dock, modelSlot } = layout;
      const buttons = modelSlot?.matches('[data-slot="' + COMPOSER_CONTEXT_MODEL + '"]')
        ? Array.from(modelSlot.querySelectorAll('button')) : [];
      const nodes = [root, card, controls, dock];
      if (nodes.some((node, index) => node !== watched[index])) {
        mutations.disconnect();
        mutations.observe(doc.body, { attributes: true, attributeFilter: ['data-dsh-codex-style'] });
        if (root) mutations.observe(root, { childList: true });
        if (card) mutations.observe(card, { attributes: true, attributeFilter: ['hidden', 'inert', 'aria-hidden', 'data-composer-card'] });
        if (controls) mutations.observe(controls, {
          childList: true, subtree: true, attributes: true,
          attributeFilter: ['hidden', 'inert', 'aria-hidden', 'class', 'style', 'data-slot']
        });
        if (dock) mutations.observe(dock, {
          childList: true, characterData: true, subtree: true, attributes: true,
          attributeFilter: ['aria-expanded', 'aria-haspopup', 'data-composer-stat', 'data-composer-dock', 'style', 'data-slot', 'data-slot-error']
        });
        if (dock !== watched[3]) {
          watched[3]?.removeEventListener('focusout', afterDockBlur);
          dock?.addEventListener('focusout', afterDockBlur);
        }
        watched = nodes;
      }
      const sizes = [controls, card, trigger, ...buttons].filter(Boolean);
      if (sizes.length !== measured.length || sizes.some((node, index) => node !== measured[index])) {
        resize.disconnect();
        for (const node of sizes) resize.observe(node);
        measured = sizes;
      }
      const visible = buttons.filter(composerContextVisible);
      if (!latest.current || !doc.body.hasAttribute('data-dsh-codex-style') || !trigger.isConnected ||
          right?.lastChild !== trigger || visible.length !== 1 || !composerStatsUncontested(slots)) return release();
      const result = composerContextTargets(layout, visible[0], latest.current);
      if (!result || !composerContextRingFits(trigger, visible[0])) return release();
      if (focusFrame !== null) return;
      // Commit both surfaces together; React's next render controls the popup,
      // not whether the old and new toolbar buttons are visible simultaneously.
      replaceMarks(result.targets, result.empty ? dock : null);
      if (trigger.hidden) trigger.hidden = false;
      setReady(true);
    };
    const dispose = slots.subscribe(COMPOSER_DOCK, () => {
      if (!composerStatsUncontested(slots)) release();
      schedule();
    });
    refresh.current = schedule;
    view.addEventListener('resize', schedule);
    schedule();
    return () => {
      active = false;
      refresh.current = null;
      mutations.disconnect();
      resize.disconnect();
      watched[3]?.removeEventListener('focusout', afterDockBlur);
      if (focusFrame !== null) view.cancelAnimationFrame(focusFrame);
      view.removeEventListener('resize', schedule);
      dispose();
      trigger.hidden = true;
      replaceMarks([], null);
    };
  }, [slots, anchor]);
  return ready;
}

function composerContextExact(value, t) {
  return String(value).replace(/^(\d+)(?=\.|$)/, integer =>
    integer.replace(/\B(?=(\d{3})+(?!\d))/g, () => t('stats.groupSeparator')));
}

function composerContextReadings(reading, projected, breakdown, summary, stats, t) {
  const details = [];
  if (reading) {
    details.push(['context.usedTokens', (projected ? '~' : '') + composerContextExact(reading.used, t)],
      ['context.capacity', composerContextExact(reading.capacity, t)]);
    for (const [key, label] of [['systemTokens', 'context.system'], ['toolsTokens', 'context.tools'], ['messageTokens', 'context.messages']]) {
      const value = breakdown?.[key];
      if (Number.isFinite(value) && value >= 0) details.push([label, '~' + formatComposerContextTokens(value)]);
    }
  }
  return {
    context: { label: t('context.occupancy'), value: summary, details },
    activity: stats.activity && { ...stats.activity, label: t('stats.activity') },
    usage: stats.usage && { ...stats.usage, label: t('stats.usage') }
  };
}

function ComposerContextSummaryRow({ name, row, choose, surface }) {
  const button = useRef(null), lostFocus = useRef(false);
  const rememberFocus = useCallback(node => {
    const previous = button.current;
    // React detaches the ref before removing the active button.
    if (!node && previous?.ownerDocument.activeElement === previous) lostFocus.current = true;
    button.current = node;
  }, []);
  const action = !!row?.details.length;
  useLayoutEffect(() => {
    if (!lostFocus.current) return;
    lostFocus.current = false;
    const panel = surface.current;
    if (panel && !panel.inert && panel.ownerDocument.activeElement === panel.ownerDocument.body) {
      panel.focus({ preventScroll: true });
    }
  }, [action, surface]);
  if (!row) return null;
  return h(action ? 'button' : 'div', {
    'data-dsc-context-row': name,
    ...(action ? { ref: rememberFocus, type: 'button', onClick: () => choose(name) } : {})
  }, h('span', { className: 'dsc-context-label' }, row.label), h('span', { className: 'dsc-context-value' }, row.value),
  action ? h(Icon, { name: 'back', className: 'dsc-context-chevron', size: 11 }) : null);
}

function ComposerContextPanel({ view, title, rows, t, choose, back, surface }) {
  if (view === 'summary') return h('section', { 'data-dsc-context-panel': view },
    h('h2', { className: 'dsc-context-heading' }, title),
    Object.entries(rows).map(([key, row]) => h(ComposerContextSummaryRow, { key, name: key, row, choose, surface })));
  const detail = rows[view];
  return h('section', { 'data-dsc-context-panel': view },
    h('header', { className: 'dsc-context-detail-header' },
      h('button', { type: 'button', 'data-dsc-context-back': '', 'aria-label': t('context.back'), onClick: () => back(view) },
        h(Icon, { name: 'back', size: 13 })),
      h('h2', { className: 'dsc-context-heading' }, detail.label),
      detail.titleValue && h('span', { className: 'dsc-context-value' }, detail.titleValue)),
    h('dl', { className: 'dsc-composer-context-breakdown' }, detail.details.map(([key, value]) =>
      h(React.Fragment, { key }, h('dt', null, t(key)), h('dd', null, value)))));
}

const COMPOSER_CONTEXT_CLOSED = { phase: 'closed', leaving: false };
const COMPOSER_CONTEXT_REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const COMPOSER_CONTEXT_EXIT_MS = 160; // Matches dsc-pop-out; interaction ends before this tail.

function ComposerContextSeat({ useProjection, t, slots, settings }) {
  const pressure = useProjection('contextPressure'), breakdown = useProjection('contextBreakdown');
  const sessionStats = useProjection('sessionStats'), usage = useProjection('tokenUsage');
  const accepted = useSource(settings)?.value?.performanceUsage;
  const mode = accepted === undefined ? 'detailed' : accepted;
  const reading = deriveComposerOccupancy(pressure);
  const stats = deriveComposerStats(sessionStats, usage, mode, t);
  const projected = pressure?.projectedTokens != null;
  const title = t('context.title');
  const summary = reading ? t('context.used', { percent: reading.percent }) : t('context.unavailable');
  const tokenLine = reading ? t('context.tokens', {
    used: (projected ? '~' : '') + formatComposerContextTokens(reading.used), total: formatComposerContextTokens(reading.capacity)
  }) : t('context.tokensUnavailable');
  const rows = composerContextReadings(reading, projected, breakdown, summary, stats, t);

  const anchor = useRef(null), panel = useRef(null), timer = useRef(null);
  const restoringFocus = useRef(false), backTo = useRef(null);
  const activityFace = stats.activity ? (stats.activity.details.length ? 'detail' : 'plain') : null;
  const usageFace = stats.usage ? (stats.usage.details.length ? 'detail' : 'plain') : null;
  const supported = mode === 'detailed' || mode === 'compact', hasContext = reading !== null;
  const expected = useMemo(() => supported ? { activity: activityFace, usage: usageFace, context: hasContext } : null,
    [supported, activityFace, usageFace, hasContext]);
  const ready = useComposerContextTakeover(slots, anchor, expected);
  const [{ phase, leaving }, setPopup] = useState(COMPOSER_CONTEXT_CLOSED);
  const view = Object.hasOwn(rows, phase) && !rows[phase]?.details.length ? 'summary' : phase;
  const preview = ready && view === 'preview';
  const opened = ready && !leaving && view !== 'closed' && view !== 'preview';
  const exiting = ready && leaving;
  const id = useId();

  const show = useCallback(phase => setPopup({ phase, leaving: false }), []);
  const cancelPreview = useCallback(() => { clearTimeout(timer.current); timer.current = null; }, []);
  const close = useCallback(() => {
    cancelPreview();
    backTo.current = null;
    const animate = !window.matchMedia(COMPOSER_CONTEXT_REDUCED_MOTION).matches;
    setPopup(current => {
      if (current.leaving || current.phase === 'closed') return current;
      return animate && current.phase !== 'preview' ? { ...current, leaving: true } : COMPOSER_CONTEXT_CLOSED;
    });
  }, [cancelPreview]);
  const closeByEscape = useCallback(() => {
    restoringFocus.current = true;
    close();
    queueMicrotask(() => { restoringFocus.current = false; });
  }, [close]);
  const back = useCallback(key => { backTo.current = key; show('summary'); }, [show]);
  const detailEscape = useCallback(event => {
    if (view === 'summary') return false;
    event.preventDefault();
    event.stopPropagation();
    back(view);
    return true;
  }, [view, back]);

  useLayoutEffect(() => {
    if (!ready) {
      backTo.current = null;
      setPopup(COMPOSER_CONTEXT_CLOSED);
    }
    return cancelPreview;
  }, [ready, cancelPreview]);

  // Keep only the painted surface on close, never its dialogs or hit areas.
  useEffect(() => {
    if (!exiting) return;
    const motion = window.matchMedia(COMPOSER_CONTEXT_REDUCED_MOTION);
    const finish = () => setPopup(current => current.leaving ? COMPOSER_CONTEXT_CLOSED : current);
    if (motion.matches) { finish(); return; }
    const changed = () => { if (motion.matches) finish(); };
    const exitTimer = setTimeout(finish, COMPOSER_CONTEXT_EXIT_MS);
    motion.addEventListener('change', changed);
    return () => { clearTimeout(exitTimer); motion.removeEventListener('change', changed); };
  }, [exiting]);

  useLayoutEffect(() => {
    if (!opened || !panel.current) return;
    panel.current.scrollTop = 0;
    if (view !== 'summary') {
      panel.current.querySelector('[data-dsc-context-back]')?.focus({ preventScroll: true });
      return;
    }
    const key = backTo.current ?? (phase !== view ? phase : null);
    backTo.current = null;
    if (key) (panel.current.querySelector('button[data-dsc-context-row="' + key + '"]') ?? panel.current).focus();
    if (phase !== view) show(view);
  }, [opened, phase, view, show]);

  useEffect(() => {
    if (!preview) return;
    const followsMouse = event => event.pointerType === 'mouse' && !anchor.current?.matches(':focus-visible');
    const move = event => {
      if (!followsMouse(event)) return;
      if (anchor.current?.contains(event.target) || panel.current?.contains(event.target)) return;
      const a = anchor.current?.getBoundingClientRect(), b = panel.current?.getBoundingClientRect();
      if (a && b && event.clientX >= Math.min(a.left, b.left) && event.clientX <= Math.max(a.right, b.right) &&
          event.clientY >= Math.min(a.bottom, b.bottom) && event.clientY <= Math.max(a.top, b.top)) return;
      close();
    };
    const leaveViewport = event => {
      if (event.relatedTarget === null && followsMouse(event)) close();
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerout', leaveViewport);
    return () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerout', leaveViewport);
    };
  }, [preview, close]);

  return h(React.Fragment, null,
    h('button', {
      ref: anchor, type: 'button', 'data-dsc-composer-context-trigger': '',
      'aria-haspopup': 'dialog', 'aria-label': title + ' · ' + summary, 'aria-expanded': opened,
      'aria-describedby': preview ? id : undefined, 'aria-controls': opened ? id : undefined,
      onPointerEnter: event => {
        if (event.pointerType !== 'mouse' || phase !== 'closed') return;
        cancelPreview();
        timer.current = setTimeout(() => { timer.current = null; show('preview'); }, 200);
      },
      onPointerLeave: cancelPreview,
      onFocus: event => {
        if (restoringFocus.current || !event.currentTarget.matches(':focus-visible')) return;
        cancelPreview();
        setPopup(current => current.phase === 'closed' ? { phase: 'preview', leaving: false } : current);
      },
      onBlur: () => { if (!opened) close(); },
      onClick: () => { if (opened) close(); else { cancelPreview(); show('summary'); } }
    }, h(ComposerContextRing, { percent: reading?.percent })),
    (preview || opened || exiting) && h(Popover, {
      key: preview ? 'preview' : 'window', anchor, panelRef: panel, id, onClose: close, onEscape: closeByEscape, exiting,
      role: preview ? 'tooltip' : 'dialog', label: opened ? title : undefined, placement: 'top-center',
      width: preview ? 160 : 308, anchorGap: preview ? 4 : 6, autoFocus: opened, keyboardMode: 'dialog',
      fitAnchorViewport: true, deferEscape: opened ? detailEscape : undefined,
      className: preview ? 'dsc-composer-context-preview' : 'dsc-composer-context-details'
    }, preview ? h('div', { className: 'dsc-composer-context-summary' },
      h('div', { 'data-dsc-context-line': 'title' }, title),
      h('div', { 'data-dsc-context-line': 'used' }, summary),
      h('div', { 'data-dsc-context-line': 'tokens' }, tokenLine)) :
      h(ComposerContextPanel, { key: view, view, title, rows, t, choose: show, back, surface: panel })));
}

function mountComposerContext(ctx) {
  const name = COMPOSER_CONTEXT_RIGHT, { slots } = ctx;
  const settings = ctx.configForms?.get?.('ui-chat');
  if (typeof settings?.getSnapshot !== 'function' || typeof settings.subscribe !== 'function') return;
  ctx.effect(() => ctx.locale.register(COMPOSER_CONTEXT_LOCALE, COMPOSER_CONTEXT_MESSAGES), 'codex-style: composer context locale');
  return slots.inject(name, () => slots.register({
    name, id: 'codex-style:composer-context', order: 1000, locale: COMPOSER_CONTEXT_LOCALE
  }, function ComposerContextEntry(props) {
    if (!props.sessionId || typeof props.useProjection !== 'function') return null;
    return h(ComposerContextSeat, { ...props, key: props.sessionId, slots, settings });
  }));
}

// 页面前进后退（独立可选组件）：只使用公开 layout.panelInfo、sessions.list、
// uiWorkspace.openSession、slots 与 shortcuts。非宿主原生导航；历史仅本次运行内存，
// 不持久化，不恢复设置弹窗、页面子状态或滚动位置。
const NAVIGATION_BACK_ID = 'codex-style.navigation.back';
const NAVIGATION_FORWARD_ID = 'codex-style.navigation.forward';
const NAVIGATION_NATIVE_SHIFT = '68px';
const NAVIGATION_EMPTY = { entries: [], index: -1, canBack: false, canForward: false, busy: false };
// 后退/前进是直杆箭头；侧栏按钮继续使用现有按钮。
const NAVIGATION_BACK_PATH = 'M12 8H3 M7 4 3 8l4 4';
const NAVIGATION_FORWARD_PATH = 'M4 8h9 M9 4l4 4-4 4';

// 会话 route 为 {panelId:null, sessionId}；主面板 route 为 {panelId, sessionId:null}，
// 主面板期间不记录后台会话，避免后台会话变化制造同一面板的假历史。
// 无主会话空态是 {null,null}，公开面无法清除已有会话，故不记录、不作为可返回目标。
function navigationRouteOf(panelInfo, sessions) {
  if (!panelInfo) return null;
  const panelId = panelInfo.activePanelId === undefined ? null : panelInfo.activePanelId;
  if (panelId !== null) return { panelId, sessionId: null };
  const ids = sessions && Array.isArray(sessions.ids) ? sessions.ids : null;
  const byId = sessions && sessions.byId ? sessions.byId : null;
  if (!ids || !byId) return null;
  for (const id of ids) {
    const retained = byId[id] && byId[id].retainedBy;
    if (((retained && retained.mainView) || 0) > 0) return { panelId: null, sessionId: id };
  }
  return null;
}

function sameNavigationRoute(left, right) {
  return left !== null && right !== null && left.panelId === right.panelId && left.sessionId === right.sessionId;
}

function navigationRouteKey(route) {
  if (route === null) return '';
  return route.panelId === null ? 'session:' + route.sessionId : 'panel:' + route.panelId;
}

// 纯内存历史模型：同一轮通知合并到一次微任务；首次稳定快照为 base；
// 同页去重；后退后新导航截断 forward；恢复期间 busy 防连点。
function createNavigationController({ read, restore, schedule = queueMicrotask, onState = () => {} }) {
  let entries = [];
  let index = -1;
  let pending = false;
  let base = false;
  let busy = false;
  let disposed = false;
  const state = () => ({
    entries: entries.slice(),
    index,
    canBack: index > 0,
    canForward: index >= 0 && index < entries.length - 1,
    busy
  });
  const publish = () => { if (!disposed) onState(state()); };
  const observe = () => {
    const route = read();
    if (route === null) return;
    if (!base) {
      base = true;
      entries = [route];
      index = 0;
      return;
    }
    if (sameNavigationRoute(route, entries[index])) return;
    entries = entries.slice(0, index + 1);
    entries.push(route);
    index = entries.length - 1;
  };
  const flush = () => {
    if (disposed) return;
    pending = false;
    observe();
    busy = false;
    publish();
  };
  const refresh = () => {
    if (disposed || pending) return;
    pending = true;
    schedule(flush);
  };
  // 沿同方向跳过不可恢复目标：最近可恢复者优先；全部失效时保持位置，
  // 由下一轮读取按实际页面记录，不伪造位置，也不新增历史。
  const move = direction => {
    if (disposed || busy || direction === 0) return false;
    let target = index + direction;
    if (target < 0 || target >= entries.length) return false;
    busy = true;
    let moved = false;
    while (target >= 0 && target < entries.length) {
      let restored = false;
      try { restored = restore(entries[target]) !== false; } catch (_error) { restored = false; }
      if (restored) { index = target; moved = true; break; }
      target += direction;
    }
    refresh();
    publish();
    return moved;
  };
  return {
    refresh,
    observe,
    getState: state,
    back: () => move(-1),
    forward: () => move(1),
    dispose() {
      disposed = true;
      pending = false;
      entries = [];
      index = -1;
      busy = false;
    }
  };
}

// 恢复目标前先使宿主旧的异步新建导航失效；校验会话仍存在、panels 仍注册。
function restoreNavigationRoute(ctx, route) {
  if (route === null) return false;
  try { ctx.layout.beginNavigation(); } catch (_error) { /* 旧宿主没有该动作时仍可恢复 */ }
  const panels = typeof ctx.slots.entriesOfSlot === 'function' ? ctx.slots.entriesOfSlot('main') : ctx.slots.entries('main');
  if (route.panelId === null) {
    const sessions = ctx.sessions.list.getSnapshot();
    if (!route.sessionId || !(sessions.byId && sessions.byId[route.sessionId])) return false;
    ctx.uiWorkspace.openSession(route.sessionId);
    return true;
  }
  if (!panels.some(entry => entry && entry.options && entry.options.key === route.panelId)) return false;
  try { ctx.layout.selectPanel(route.panelId); } catch (_error) { return false; }
  return true;
}

// catalog 是键位的唯一真源：命令存在但未绑定/被取消/冲突时 keys 为空，
// 提示不显示键位胶囊；catalog 尚未就绪时同样不猜默认组合。
function navigationCatalogKeys(catalog, id) {
  if (!Array.isArray(catalog)) return [];
  const row = catalog.find(entry => entry && entry.id === id);
  return row && Array.isArray(row.keys) ? row.keys : [];
}

function NavigationShortcutChip({ label }) {
  return h('span', { className: 'dsc-nav-tooltip__key', 'aria-hidden': true }, label);
}

// 悬停/聚焦提示：深灰圆角，近窗口左边 8px 防越界，按钮下 2–4px；键位读 shortcuts.catalog。
function NavigationTooltip({ id, label, keys, left, top }) {
  const width = 8 + label.length * 13 + keys.length * 20;
  const x = Math.max(8, Math.min(left, (typeof window !== 'undefined' ? window.innerWidth : 1024) - width - 8));
  return createPortal(h('div', {
    className: 'dsc-ui dsc-nav-tooltip', role: 'tooltip', 'data-navigation-tip': id,
    style: { left: x, top: top + 3 }
  }, h('span', null, label), h('span', { className: 'dsc-nav-tooltip__keys' }, keys.map((key, position) => key === '+'
    ? h('span', { key: 'plus-' + position, className: 'dsc-nav-tooltip__plus', 'aria-hidden': true }, '+')
    : h(NavigationShortcutChip, { key: key + '-' + position, label: key })))), document.body);
}

function makeNavigationControls(ctx, controls, controller) {
  return function NavigationControls() {
    const state = useSource(controls);
    const catalog = useSource(ctx.shortcuts.catalog);
    const [tip, setTip] = useState(null);
    const anchors = useRef({ back: null, forward: null });
    const backKeys = navigationCatalogKeys(catalog, NAVIGATION_BACK_ID);
    const forwardKeys = navigationCatalogKeys(catalog, NAVIGATION_FORWARD_ID);
    const buttons = [
      { id: 'back', label: '返回', path: NAVIGATION_BACK_PATH, keys: backKeys, enabled: state.canBack, run: () => controller.back() },
      { id: 'forward', label: '前进', path: NAVIGATION_FORWARD_PATH, keys: forwardKeys, enabled: state.canForward, run: () => controller.forward() }
    ];
    const shown = tip !== null && state.entries.length > 0 ? tip : null;
    return createPortal(h(React.Fragment, null,
      h('div', { className: 'dsc-ui dsc-nav-controls', role: 'group', 'aria-label': '页面历史' }, buttons.map(button => h('button', {
        key: button.id, type: 'button', ref: node => { anchors.current[button.id] = node; },
        className: 'dsc-nav-button', 'aria-label': button.label, 'aria-disabled': button.enabled ? undefined : 'true',
        'data-navigation-button': button.id,
        onPointerEnter: () => setTip(button.id), onPointerLeave: () => setTip(null),
        onFocus: () => setTip(button.id), onBlur: () => setTip(null),
        onClick: () => { if (button.enabled) { setTip(null); button.run(); } }
      }, h('svg', { viewBox: '0 0 16 16', width: 16, height: 16, fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }, h('path', { d: button.path }))))),
      shown !== null && (() => {
        const button = buttons.find(item => item.id === shown);
        const anchor = anchors.current[shown];
        const box = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { left: 8, bottom: 36 };
        return h(NavigationTooltip, { id: shown, label: button.label, keys: button.keys, left: box.left, top: box.bottom });
      })()), document.body);
  };
}

// Windows 应用菜单由 preload 挂成 body 子元素 [data-windows-menu]，位置由 CSS 外边距跟随宿主；
// 这里只处理侧栏里的原生固定按钮：左侧切换键由自绘按钮替代（隐藏），其余按钮右移。
// 只给最小宿主节点加自有 data-* 并还原；不改 DOM、不读 hashed class、不依赖元素插入时序。
function createNavigationTitlebarMarker() {
  const saved = [];
  let observer = null;
  let timer = 0;
  let disposed = false;
  const mark = (element, name) => {
    if (!element || element.hasAttribute(name)) return;
    saved.push([element, name, element.getAttribute(name)]);
    element.setAttribute(name, '');
  };
  const restore = () => {
    for (const [element, name, previous] of saved.reverse()) {
      if (previous === null) element.removeAttribute(name); else element.setAttribute(name, previous);
    }
    saved.length = 0;
  };
  const apply = () => {
    if (disposed) return;
    timer = 0;
    if (typeof document === 'undefined' || !document.documentElement || !document.documentElement.hasAttribute('data-windows-titlebar')) return;
    // 先清掉上一轮标记并在无 transform 的布局下完成全部测量与分类，
    // 再统一写标记；避免祖先 transform 改变 fixed 包含块后误判原生按钮。
    restore();
    const pending = [];
    const sidebar = document.querySelector('[data-slot="sidebar"]');
    const buttons = sidebar && typeof sidebar.querySelectorAll === 'function' ? [...sidebar.querySelectorAll('button')] : [];
    const classified = [];
    for (const button of buttons) {
      const style = typeof getComputedStyle === 'function' ? getComputedStyle(button) : null;
      if (!style || style.position !== 'fixed') continue;
      const box = button.getBoundingClientRect ? button.getBoundingClientRect() : { top: 0, left: 0 };
      if (box.top >= 48) continue;
      // 左侧窄按钮由自绘切换键替代；其余固定按钮右移。
      if (box.left < 40) classified.push([button, 'data-dsc-navigation-native-toggle']);
      else classified.push([button, 'data-dsc-navigation-native-shift']);
    }
    pending.push(...classified);
    for (const [element, name] of pending) mark(element, name);
  };
  const schedule = () => {
    if (disposed || timer) return;
    timer = requestAnimationFrame(apply);
  };
  const start = () => {
    let attemptsLeft = 60;
    const retry = () => {
      if (disposed) return;
      timer = 0;
      apply();
      attemptsLeft--;
      if (typeof document !== 'undefined' && !document.querySelector('[data-slot="sidebar"]') && attemptsLeft > 0) { timer = requestAnimationFrame(retry); return; }
      const frameElement = typeof document !== 'undefined' ? document.querySelector('[data-dsc-frame]') : null;
      if (frameElement && typeof MutationObserver === 'function') {
        observer = new MutationObserver(schedule);
        observer.observe(frameElement, { attributes: true, attributeFilter: ['data-sidebar-collapsed'] });
      }
      if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('resize', schedule);
    };
    retry();
  };
  return {
    start,
    dispose() {
      disposed = true;
      if (timer) { cancelAnimationFrame(timer); timer = 0; }
      if (observer) { observer.disconnect(); observer = null; }
      if (typeof window !== 'undefined' && window.removeEventListener) window.removeEventListener('resize', schedule);
      restore();
    }
  };
}

function registerNavigationShortcuts(ctx, controller) {
  const make = (id, label, code, run) => ctx.shortcuts.register({
    id, label: () => label, aliases: [],
    // 仅声明 Desktop 三个 profile；Web 不声明该绑定（宿主 Web 白名单不接受单修饰 Bracket）。
    defaults: {
      'desktop:macos': { code, modifiers: ['primary'] },
      'desktop:windows': { code, modifiers: ['primary'] },
      'desktop:linux': { code, modifiers: ['primary'] }
    },
    regions: ['page', 'editable'], modals: [],
    resolve: context => context && context.modal ? { status: 'pass' } : { status: 'handled', run }
  });
  const disposeBack = make(NAVIGATION_BACK_ID, '返回', 'BracketLeft', () => controller.back());
  const disposeForward = make(NAVIGATION_FORWARD_ID, '前进', 'BracketRight', () => controller.forward());
  return () => { disposeBack(); disposeForward(); };
}

function mountCodexNavigation(ctx) {
  const controls = createSnapshotStore(NAVIGATION_EMPTY);
  const controller = createNavigationController({
    read: () => navigationRouteOf(ctx.layout.panelInfo.getSnapshot(), ctx.sessions.list.getSnapshot()),
    restore: route => restoreNavigationRoute(ctx, route),
    schedule: callback => queueMicrotask(callback),
    onState: state => {
      const previous = controls.getSnapshot();
      if (previous.canBack === state.canBack && previous.canForward === state.canForward && previous.busy === state.busy && previous.index === state.index && previous.entries.length === state.entries.length) return;
      controls.set(state);
    }
  });
  const disposeEffect = ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.dscCodexNavigation = '';
    style.textContent = typeof NAVIGATION_CSS_TEXT === 'string' ? NAVIGATION_CSS_TEXT : '';
    document.head.appendChild(style);
    const body = document.body;
    const previous = body.getAttribute('data-dsc-codex-navigation');
    body.setAttribute('data-dsc-codex-navigation', '');
    const unsubscribeLayout = ctx.layout.panelInfo.subscribe(() => controller.refresh());
    const unsubscribeSessions = ctx.sessions.list.subscribe(() => controller.refresh());
    const marker = createNavigationTitlebarMarker();
    const disposeShortcuts = registerNavigationShortcuts(ctx, controller);
    marker.start();
    controller.refresh();
    return () => {
      controller.dispose();
      disposeShortcuts();
      marker.dispose();
      unsubscribeSessions();
      unsubscribeLayout();
      if (previous === null) body.removeAttribute('data-dsc-codex-navigation'); else body.setAttribute('data-dsc-codex-navigation', previous);
      style.remove();
      controls.set(NAVIGATION_EMPTY);
    };
  }, 'codex-style: optional navigation history');
  const NavigationControls = makeNavigationControls(ctx, controls, controller);
  const disposeSlot = ctx.slots.inject('shell.overlay', () => ctx.slots.register({ name: 'shell.overlay', id: 'codex-style:navigation' }, NavigationControls));
  return () => {
    disposeSlot();
    disposeEffect();
  };
}

const SESSION_SUMMARY_LOCALE = 'codexStyleSessionSummary';
const SUMMARY_ABSENT = { getSnapshot: () => undefined, subscribe: () => () => {} };
const SUMMARY_AGENT_PREVIEW = 6;
const SUMMARY_AGENT_REVEAL = 50;
const SUMMARY_AGENT_STATUSES = ['running', 'completed', 'unknownStatus'];

const summaryText = value => typeof value === 'string' && value.trim() !== '';
const summaryRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function collectSummaryOutputs(chat) {
  const outputs = new Map();
  for (const turn of chat?.timeline?.turnOrder ?? []) {
    const presented = chat.timeline.turns.get(turn)?.data.get('deliverables')?.presented;
    if (!Array.isArray(presented)) continue;
    for (const row of presented) {
      if (!summaryText(row?.path) || !Number.isSafeInteger(row.seq) || row.seq < 0 ||
          !Number.isSafeInteger(row.index) || row.index < 0) continue;
      const previous = outputs.get(row.path);
      if (!previous || row.seq > previous.seq || (row.seq === previous.seq && row.index > previous.index)) {
        outputs.set(row.path, { path: row.path, seq: row.seq, index: row.index });
      }
    }
  }
  return [...outputs.values()].sort((a, b) => b.seq - a.seq || b.index - a.index);
}

const summaryChangeCount = count => Number.isSafeInteger(count) && count >= 0;

function summaryForgePanelSource(checkout) {
  if (!summaryRecord(checkout) || checkout.state !== 'ready' ||
      typeof checkout.checkout?.linked !== 'boolean') return null;
  return checkout.checkout.linked ? 'worktree' : 'branch';
}

function summaryPathName(value) {
  if (!summaryText(value)) return null;
  const name = value.replace(/[\\/]+$/, '').split(/[\\/]/).filter(Boolean).at(-1);
  return name || null;
}

function summaryForgePanelTitle(panel, checkout, source) {
  const repository = summaryText(panel.repository?.name) ? panel.repository.name
    : summaryPathName(panel.worktree?.created?.repositoryRoot) ?? summaryPathName(checkout.checkout.root);
  const branch = summaryText(checkout.checkout.branch) ? checkout.checkout.branch
    : summaryText(panel.worktree?.created?.branch) ? panel.worktree.created.branch : null;
  return { kind: source, title: [repository, branch].filter(Boolean).join(' · ') || null };
}

function decodeForgeSummaryPanel(panel) {
  if (!summaryRecord(panel) || !summaryRecord(panel.checkout)) return null;
  const source = summaryForgePanelSource(panel.checkout);
  if (panel.checkout.state === 'pending') return { state: 'pending', source: null, data: null };
  if (source === null) {
    return panel.checkout.state === 'none' || panel.checkout.state === 'failed'
      ? { state: 'unavailable', source: null, data: null } : null;
  }
  const context = summaryForgePanelTitle(panel, panel.checkout, source);
  const local = panel.local;
  if (local === null) return { state: 'ready', source, context, data: null };
  if (!summaryRecord(local) || !summaryText(local.base) || !Array.isArray(local.files)) return null;
  const files = [];
  let added = 0, deleted = 0;
  for (const [index, file] of local.files.entries()) {
    if (!summaryRecord(file) || !summaryText(file.path) || file.path.includes('\0') ||
        !summaryChangeCount(file.additions) || !summaryChangeCount(file.deletions) ||
        typeof file.binary !== 'boolean' ||
        !Number.isSafeInteger(added + file.additions) ||
        !Number.isSafeInteger(deleted + file.deletions)) return null;
    added += file.additions;
    deleted += file.deletions;
    files.push({
      index,
      path: file.path,
      display: file.path,
      added: file.additions,
      deleted: file.deletions,
      binary: file.binary
    });
  }
  return {
    state: 'ready',
    source,
    context,
    data: { base: local.base, files, total: files.length, added, deleted }
  };
}

function selectSummaryWorkspaceChange(chat) {
  let latest = null;
  for (const turn of chat?.timeline?.turnOrder ?? []) {
    if (!Number.isSafeInteger(turn) || turn < 1 || (latest && turn <= latest.turn)) continue;
    const seq = chat.timeline.turns.get(turn)?.data.get('deliverables')?.changes?.seq;
    if (Number.isSafeInteger(seq) && seq >= 0) latest = { turn, seq };
  }
  return latest;
}

function decodeSummaryWorkspaceChanges(value, turn) {
  if (!summaryRecord(value) || value.turn !== turn || !Array.isArray(value.files) ||
      ![value.total, value.added, value.deleted].every(summaryChangeCount) ||
      value.total < value.files.length) return null;
  const files = [];
  for (const [index, file] of value.files.entries()) {
    if (!summaryRecord(file) || !summaryText(file.path) || !summaryText(file.display) ||
        ![file.added, file.deleted].every(summaryChangeCount) ||
        (file.binary !== undefined && typeof file.binary !== 'boolean') ||
        (file.oversized !== undefined && typeof file.oversized !== 'boolean')) return null;
    const { path, display, added, deleted, binary, oversized } = file;
    files.push({ path, display, added, deleted, binary, oversized, index });
  }
  return { turn, files, total: value.total, added: value.added, deleted: value.deleted };
}

async function readSummaryWorkspaceChanges(request, signal) {
  if (signal.aborted) return null;
  const query = new URLSearchParams({ sessionId: request.scope.sessionId, seq: String(request.announced.seq) });
  try {
    const response = await fetch('api/changes.summary?' + query, { method: 'GET', signal });
    if (signal.aborted) return null;
    if (response.status === 404) return { state: 'missing' };
    if (response.ok) {
      const data = decodeSummaryWorkspaceChanges(await response.json(), request.announced.turn);
      if (signal.aborted) return null;
      if (data) return { state: 'ready', data };
    }
  } catch {
    if (signal.aborted) return null;
  }
  return { state: 'unavailable' };
}

function decodeForgeSummaryChanges(value) {
  if (!summaryRecord(value) || (value.base !== null && typeof value.base !== 'string') ||
      !Array.isArray(value.files) || !summaryChangeCount(value.omitted)) return null;
  const files = [];
  for (const [index, file] of value.files.entries()) {
    if (!summaryRecord(file) || !summaryText(file.path) || file.path.includes('\0') ||
        (file.previousPath !== null && typeof file.previousPath !== 'string') ||
        !['added', 'deleted', 'modified', 'renamed'].includes(file.status) ||
        !['binary', 'oversized', 'untracked'].every(key => typeof file[key] === 'boolean') ||
        !Array.isArray(file.hunks) || !summaryText(file.layer) || !summaryText(file.digest) ||
        !['additions', 'deletions'].every(key => !Object.hasOwn(file, key) || summaryChangeCount(file[key]))) return null;
    const { path, previousPath, status, binary, oversized, untracked, additions, deletions, hunks, layer, digest } = file;
    files.push({ path, display: path, previousPath, status, binary, oversized, untracked,
      additions, deletions, added: additions, deleted: deletions, hunks, layer, digest, index });
  }
  const aggregate = key => files.every(file => summaryChangeCount(file[key]))
    ? files.reduce((sum, file) => sum + file[key], 0) : undefined;
  const total = files.length + value.omitted, added = aggregate('added'), deleted = aggregate('deleted');
  if (!summaryChangeCount(total) || [added, deleted].some(count => count !== undefined && !summaryChangeCount(count))) return null;
  return { base: value.base, files, omitted: value.omitted, total, added, deleted };
}

async function readForgeSummaryChanges(forgePanel, sessionId, signal) {
  if (signal.aborted) return null;
  try {
    if (typeof forgePanel?.localDiff !== 'function') return { state: 'unavailable' };
    const result = await forgePanel.localDiff(sessionId, { kind: 'branch', base: null, commits: null }, signal);
    if (signal.aborted) return null;
    if (summaryRecord(result) && result.ok === true) {
      const data = decodeForgeSummaryChanges(result.value);
      if (data) return { state: 'ready', data };
    }
  } catch {
    if (signal.aborted) return null;
  }
  return { state: 'unavailable' };
}

function summaryWebUrl(value) {
  if (!summaryText(value)) return null;
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

// Match only the paired, settled root web result schema; transcript text never becomes a source.
function summaryWebResult(result) {
  if (result?.kind !== 'tool-result' || result.parentCallId !== undefined || result.isError !== false ||
      !result.call || !summaryRecord(result.meta) || typeof result.meta.truncated !== 'boolean') return null;
  const { call, meta } = result;
  let args;
  try { args = JSON.parse(call.argsRaw); } catch { return null; }
  if (!summaryRecord(args)) return null;
  if (call.name === 'web_search') {
    if (!Array.isArray(args.queries) || !args.queries.length || !args.queries.every(summaryText) ||
        (meta.answer !== undefined && typeof meta.answer !== 'string') ||
        !Array.isArray(meta.sources) || !meta.sources.every(source => summaryRecord(source) && typeof source.url === 'string' &&
          ['title', 'snippet', 'publishedAt'].every(key => source[key] === undefined || typeof source[key] === 'string'))) return null;
    return { search: true, truncated: meta.truncated, sources: meta.sources };
  }
  if (call.name !== 'web_fetch' || !summaryWebUrl(args.url) || !summaryWebUrl(meta.url) ||
      !Number.isInteger(meta.statusCode) || meta.statusCode < 200 || meta.statusCode >= 300) return null;
  return { search: false, truncated: meta.truncated, sources: [{ url: meta.url }] };
}

function summaryImageAttachmentName(name) {
  const displayName = imageAnnotationIntegrationStripCarrier(name);
  // The local attachment store clips names to 255 UTF-16 code units.
  if (displayName !== name || name.length !== 255) return displayName;
  const marker = imageAnnotationIntegrationCarrierMarker;
  const start = name.lastIndexOf(marker);
  if (start <= 0) return name;
  const tail = name.slice(start + marker.length);
  const shape = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx__.';
  // Require at least the UUID version digit, then match every surviving character.
  if (tail.length < 15 || tail.length > shape.length) return name;
  for (let i = 0; i < tail.length; i++) {
    const part = shape[i], char = tail[i];
    if (!(part === 'x' ? /[0-9a-f]/.test(char) : part === 'y' ? /[89ab]/.test(char) : char === part)) return name;
  }
  return name.slice(0, start);
}

function collectSummaryChatFacts(chat) {
  const attachments = new Map(), webSources = new Map();
  const messages = [];
  let hasWebSearch = false, webTruncated = false;
  for (const node of chat?.nodes?.values() ?? []) {
    if (node.kind === 'user' || node.kind === 'steering') messages.push(node);
    if (node.kind !== 'tool-call') continue;
    const result = summaryWebResult(node.data?.root);
    if (!result) continue;
    hasWebSearch ||= result.search;
    webTruncated ||= result.truncated;
    for (const entry of result.sources) {
      const target = summaryWebUrl(entry.url);
      if (!target) continue;
      const url = target.href;
      target.hash = '';
      if (!webSources.has(target.href)) webSources.set(target.href, { url, title: entry.title });
    }
  }
  for (const message of messages.sort((a, b) => a.anchorSeq - b.anchorSeq)) {
    for (const block of message.data?.content ?? []) {
      const id = block?.attachment?.attachmentId;
      if ((block?.type !== 'file' && block?.type !== 'image') || !summaryText(id)) continue;
      const rawName = block.attachment.name;
      const displayName = summaryText(rawName) && block.type === 'image'
        ? summaryImageAttachmentName(rawName) : rawName;
      const name = summaryText(displayName) ? displayName : undefined;
      const previous = attachments.get(id);
      if (!previous) attachments.set(id, { id, type: block.type, name });
      else if (!previous.name && name) attachments.set(id, { ...previous, name });
    }
  }
  const outputs = collectSummaryOutputs(chat);
  return { outputs, attachments: [...attachments.values()],
    webSources: [...webSources.values()], hasWebSearch, webTruncated };
}

function selectSummarySubagents(sessionId, sessionsSnapshot, statuses) {
  const rows = new Map();
  const catalog = sessionsSnapshot.projectionsBySession?.[sessionId]?.values?.subagentCatalog;
  if (!Array.isArray(catalog)) return [];
  for (const entry of catalog) {
    if (!summaryText(entry?.id) || rows.has(entry.id) ||
        !['external', 'one-shot', 'continuable', 'unknown'].includes(entry.mode)) continue;
    const { id, mode } = entry;
    const summary = sessionsSnapshot.byId?.[id], projection = sessionsSnapshot.projectionsBySession?.[id];
    const running = statuses?.get(id)?.running ?? summary?.running;
    const timing = projection?.values?.subagentTiming ?? summary?.projectionValues?.subagentTiming;
    const status = mode === 'external' ? 'unknownStatus' : running === true ? 'running'
      : timing?.lastTurnCompleted === true && !timing.active ? 'completed' : 'unknownStatus';
    rows.set(id, {
      id, mode, status,
      title: [entry.name, entry.label, id].find(summaryText),
      navigable: mode !== 'external' && summary?.formatStatus !== 'migration-required' &&
        projection?.state !== 'migration-required' && projection?.state !== 'error'
    });
  }
  return [...rows.values()];
}

function summaryHistoryCoverage(session, provider, published) {
  if (!session || session.removed || !provider || session.openState === 'error') return 'unavailable';
  if (session.openState !== 'open' || !published) return 'loading';
  return session.hasMore || session.loadingOlder || ['loading', 'pendingConsumption'].includes(session.historyLoadStatus)
    ? 'partial' : 'ready';
}

function summaryCatalogCoverage(projection, refreshFailed = false) {
  const present = Array.isArray(projection?.values?.subagentCatalog);
  if (refreshFailed || ['migration-required', 'error'].includes(projection?.state)) return present ? 'partial' : 'unavailable';
  if (projection?.state === 'loading') return present ? 'partial' : 'loading';
  if (present) return 'ready';
  return projection?.state === 'ready' ? 'unavailable' : 'loading';
}

function summaryRegistrySource(registry) {
  return { subscribe: listener => registry.subscribe(listener), getSnapshot: () => registry.entries() };
}

function summaryChatSource(ctx, binding, registered) {
  if (!binding || !registered) return SUMMARY_ABSENT;
  try { return ctx.uiConversation.binding(binding).target('chat'); }
  catch { return SUMMARY_ABSENT; }
}

// Reuse the bound durable event delta, never Chat token revisions or a second follow stream.
function summaryForgeRefreshSource(scope) {
  const source = scope.binding?.eventSource;
  if (typeof source?.getSnapshot !== 'function' || typeof source.subscribe !== 'function') return SUMMARY_ABSENT;
  let revision = 0, previous = source.getSnapshot(), off;
  const listeners = new Set();
  const stop = () => {
    off?.();
    off = undefined;
    scope.signal.removeEventListener('abort', stop);
  };
  const sync = () => {
    if (!scope.isCurrent()) { stop(); return; }
    const snapshot = source.getSnapshot();
    if (snapshot === previous) return;
    previous = snapshot;
    const change = snapshot?.change;
    if (change?.kind !== 'replace' && !(change?.kind === 'append' && Array.isArray(change.entries) && change.entries.some(entry =>
      entry?.type === 'event' && ['tool/result', 'working-directory/change', 'sandbox/mode'].includes(entry.event?.type)))) return;
    revision++;
    for (const listener of [...listeners]) listener();
  };
  return {
    getSnapshot: () => revision,
    subscribe(listener) {
      if (!scope.isCurrent()) return () => {};
      listeners.add(listener);
      if (!off) {
        off = source.subscribe(sync);
        scope.signal.addEventListener('abort', stop, { once: true });
        sync();
      }
      return () => { listeners.delete(listener); if (!listeners.size) stop(); };
    }
  };
}

function isCurrentSummaryChange(capabilities, request) {
  const { scope, forge, refreshSource, refresh } = request ?? {};
  return Boolean(scope?.isCurrent() && forge && !forge.signal.aborted &&
    capabilities?.forge?.getSnapshot() === forge && (!refreshSource || refreshSource.getSnapshot() === refresh));
}

function useSummaryChanges(scope, capabilities) {
  const forge = useSource(capabilities?.forge ?? SUMMARY_ABSENT);
  const registry = useSource(capabilities?.tabs ?? SUMMARY_ABSENT);
  const address = summaryChangeReviewAddress({ scope });
  const reviewType = useSource(useMemo(() => registry?.subscribe ? {
    subscribe: listener => registry.subscribe(listener),
    getSnapshot: () => summaryChangeReviewType(registry, address)
  } : SUMMARY_ABSENT, [registry, address]));
  const followAvailable = typeof forge?.remote?.follow === 'function';
  const refreshSource = useMemo(() => followAvailable ? SUMMARY_ABSENT : summaryForgeRefreshSource(scope),
    [followAvailable, scope]);
  const refresh = useSource(refreshSource);
  const canRead = scope.isCurrent() && forge && !forge.signal.aborted;
  const panelRequest = useMemo(() => canRead && followAvailable ? { scope, forge } : null,
    [canRead, followAvailable, scope, forge]);
  const request = useMemo(() => canRead && !followAvailable ? { scope, forge, refreshSource, refresh } : null,
    [canRead, followAvailable, scope, forge, refreshSource, refresh]);
  const [loaded, setLoaded] = useState(null);
  const [panelLoaded, setPanelLoaded] = useState(null);
  useEffect(() => {
    if (!request || !isCurrentSummaryChange(capabilities, request)) return;
    const controller = new AbortController();
    const abort = () => controller.abort();
    const signals = [scope.signal, request.forge.signal];
    for (const signal of signals) signal.addEventListener('abort', abort, { once: true });
    void readForgeSummaryChanges(request.forge.remote, scope.sessionId, controller.signal).then(result => {
      if (result && !controller.signal.aborted && isCurrentSummaryChange(capabilities, request)) {
        setLoaded({ request, result });
      }
    });
    return () => {
      abort();
      for (const signal of signals) signal.removeEventListener('abort', abort);
    };
  }, [request, scope, capabilities, address]);
  useEffect(() => {
    if (!panelRequest || !followAvailable) return;
    const controller = new AbortController();
    const abort = () => controller.abort();
    const signals = [scope.signal, panelRequest.forge.signal];
    for (const signal of signals) signal.addEventListener('abort', abort, { once: true });
    void (async () => {
      try {
        for await (const panel of panelRequest.forge.remote.follow(scope.sessionId, controller.signal)) {
          if (controller.signal.aborted || !isCurrentSummaryChange(capabilities, panelRequest)) return;
          const result = decodeForgeSummaryPanel(panel) ??
            { state: 'unavailable', source: null, data: null };
          setPanelLoaded({ request: panelRequest, result });
        }
      } catch {
        // Scope and capability lifetimes own visibility; the summary never shows follow errors.
      } finally {
        if (!controller.signal.aborted && isCurrentSummaryChange(capabilities, panelRequest)) {
          setPanelLoaded({
            request: panelRequest,
            result: { state: 'unavailable', source: null, data: null }
          });
        }
      }
    })();
    return () => {
      abort();
      for (const signal of signals) signal.removeEventListener('abort', abort);
    };
  }, [panelRequest, followAvailable, scope, capabilities]);
  const result = followAvailable
    ? (panelLoaded?.request === panelRequest ? panelLoaded.result : undefined)
    : (loaded?.request === request ? loaded.result : undefined);
  return { kind: 'forge', forge, request: followAvailable ? panelRequest : request, reviewType, result };
}

function useSummaryWorkspaceChanges(scope, capabilities, announced) {
  const registry = useSource(capabilities?.tabs ?? SUMMARY_ABSENT);
  const address = announced ? summaryWorkspaceChangeReviewAddress({ scope }, announced) : null;
  const reviewType = useSource(useMemo(() => registry?.subscribe && address ? {
    subscribe: listener => registry.subscribe(listener),
    getSnapshot: () => summaryChangeReviewType(registry, address, SUMMARY_WORKSPACE_REVIEW_KIND)
  } : SUMMARY_ABSENT, [registry, address]));
  const request = useMemo(() => scope.isCurrent() && announced ? { scope, announced } : null,
    [scope, announced]);
  const [loaded, setLoaded] = useState(null);
  useEffect(() => {
    if (!request || !scope.isCurrent()) return;
    const controller = new AbortController();
    const abort = () => controller.abort();
    scope.signal.addEventListener('abort', abort, { once: true });
    void readSummaryWorkspaceChanges(request, controller.signal).then(result => {
      if (result && !controller.signal.aborted && scope.isCurrent()) setLoaded({ request, result });
    });
    return () => {
      abort();
      scope.signal.removeEventListener('abort', abort);
    };
  }, [request, scope]);
  return { kind: 'workspace', request, reviewType,
    result: loaded?.request === request ? loaded.result : undefined };
}

// Borrow only the generation that is already on screen. Invalidation aborts even before React unmounts.
function beginSessionSummary(ctx, sessionId, lifetime, binding) {
  const controller = new AbortController();
  const { signal } = controller;
  const isCurrent = () => !signal.aborted && !lifetime.aborted &&
    ctx.sidebarRight.mounted.getSnapshot() === sessionId && ctx.sessions.binding(sessionId) === binding;
  return { sessionId, binding, signal, isCurrent, close: () => controller.abort() };
}

function watchSessionSummaryScope(ctx, sessionId, lifetime, publish) {
  if (lifetime.aborted) return () => {};
  const mounted = ctx.sidebarRight.mounted;
  let live = true, scope;
  const reconcile = (reset = false) => {
    if (!live || lifetime.aborted) return;
    const binding = mounted.getSnapshot() === sessionId ? ctx.sessions.binding(sessionId) : undefined;
    if (!reset && scope !== undefined && scope?.binding === binding) return;
    scope?.close();
    scope = binding ? beginSessionSummary(ctx, sessionId, lifetime, binding) : null;
    publish(scope);
  };
  const change = () => reconcile();
  const off = [
    mounted.subscribe(change), ctx.sessions.list.subscribe(change),
    ctx.sessions.retainInfo?.(sessionId)?.subscribe(change),
    ctx.on('connection/reset', () => reconcile(true))
  ];
  const stop = () => {
    if (!live) return;
    live = false;
    scope?.close();
    scope = null;
    lifetime.removeEventListener('abort', abort);
    for (const unsubscribe of off) unsubscribe?.();
  };
  const abort = () => { stop(); publish(null); };
  lifetime.addEventListener('abort', abort, { once: true });
  reconcile();
  return stop;
}

async function openSummaryOutput(ctx, scope, row) {
  if (!scope.binding || !scope.isCurrent() ||
      !ctx.uiConversation.events.entries().some(entry => entry.kind === 'deliverables')) return;
  const registered = ctx.uiConversation.views.entries().some(entry => entry.target === 'chat');
  const current = summaryChatSource(ctx, scope.binding, registered).getSnapshot();
  if (!collectSummaryOutputs(current).some(item => item.path === row.path && item.seq === row.seq && item.index === row.index)) return;
  const query = new URLSearchParams({ sessionId: scope.sessionId, seq: String(row.seq), index: String(row.index) });
  let status;
  try {
    const result = await fetch('api/present.open?' + query, { method: 'POST', signal: scope.signal });
    if (!result.ok) status = result.status === 422 ? 'openUnavailable' : 'openError';
  } catch {
    status = 'openError';
  }
  return scope.isCurrent() ? status : undefined;
}

function summaryChildAddress(ctx, sessionId, row) {
  if (!row?.navigable) return null;
  const address = ctx.sessions.subagentAddress(row.id);
  if (address?.parentSessionId !== sessionId || address.childSessionId !== row.id) return null;
  return { parentSessionId: sessionId, childSessionId: row.id, mode: row.mode };
}

function openSummarySubagent(ctx, scope, id) {
  if (!scope.binding || !scope.isCurrent()) return false;
  const row = selectSummarySubagents(scope.sessionId, ctx.sessions.list.getSnapshot()).find(item => item.id === id);
  const address = summaryChildAddress(ctx, scope.sessionId, row);
  if (!address) return false;
  ctx.uiWorkspace.openSession(address);
  return true;
}

function prepareSummaryDraft(ctx, scope, prompt) {
  if (!scope.binding || !scope.isCurrent()) return 'blocked';
  try { return ctx.conversation.input.requestDraftInitialization(scope.binding, { prompt, whenDraftExists: 'keep' }); }
  catch { return 'blocked'; }
}

function summaryComposerSeat(marker, sessionId) {
  // Match the current main session, not any nested conversation or composer.
  const main = marker?.closest('[data-slot="conversation.header"]')?.parentElement;
  const content = [...(main?.children ?? [])].find(node =>
    node.matches('[data-conversation-content]') && node.getAttribute('data-conversation-session') === sessionId);
  const scroll = content?.querySelector('[data-conversation-scroll]');
  return [...(scroll?.children ?? [])].find(node => node.matches('[data-composer-seat]')) ?? null;
}

function summaryEditableComposer(marker, sessionId, seat = summaryComposerSeat(marker, sessionId)) {
  const input = seat?.querySelector('[data-composer-input][contenteditable="true"]');
  return input?.getClientRects().length && !input.closest('[inert], [hidden], [aria-disabled="true"]') ? input : null;
}

function useSummaryComposer(marker, sessionId) {
  const [composer, setComposer] = useState({ seat: null, editable: false });
  useLayoutEffect(() => {
    if (sessionId === undefined) {
      setComposer(previous => previous.seat ? { seat: null, editable: false } : previous);
      return;
    }
    const main = marker.current?.closest('[data-slot="conversation.header"]')?.parentElement;
    if (!main) return undefined;
    const sync = () => {
      const seat = summaryComposerSeat(marker.current, sessionId);
      const editable = Boolean(summaryEditableComposer(marker.current, sessionId, seat));
      setComposer(previous => previous.seat === seat && previous.editable === editable ? previous : { seat, editable });
    };
    sync();
    const observer = new MutationObserver(records => {
      // Chat mutations do not affect the main seat unless its composer or its container changes.
      if (records.some(({ target }) => !target.closest?.('[data-conversation-scroll]') ||
          target.matches?.('[data-conversation-scroll]') || target.closest?.('[data-composer-seat]'))) sync();
    });
    observer.observe(main, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ['contenteditable', 'data-conversation-session', 'inert', 'hidden', 'aria-disabled']
    });
    return () => observer.disconnect();
  }, [marker, sessionId]);
  return composer;
}

function useSummaryRemovedControlFocus(scope, panelRef) {
  const removed = useRef(null);
  useLayoutEffect(() => {
    const node = removed.current;
    removed.current = null;
    if (node && !node.isConnected && document.activeElement === document.body && scope.isCurrent()) {
      panelRef.current?.focus({ preventScroll: true });
    }
  });
  return navigationRef => {
    let current;
    return node => {
      if (!node && current && current === document.activeElement) removed.current = current;
      current = node;
      if (navigationRef) navigationRef.current = node;
    };
  };
}

function summarySection(t, label, action, ...rows) {
  return h('section', { className: 'dsc-summary-section', 'aria-label': t(label) },
    h('div', { className: 'dsc-summary-section-heading' },
      h('h2', { tabIndex: label === 'subagents' || label === 'subagentDetails' ? -1 : undefined }, t(label)), action),
    ...rows);
}

function summaryPlus(t, key, onClick, ref) {
  return h('button', {
    ref, type: 'button', className: 'dsc-summary-plus', title: t(key), 'aria-label': t(key), onClick
  }, h(Icon, { name: 'plus', size: 14 }));
}

const SUMMARY_CHANGE_PREVIEW = 3;
const SUMMARY_REVIEW_KIND = 'forge-changes';
const SUMMARY_WORKSPACE_REVIEW_KIND = 'changes-review';

function summaryChangeReviewAddress({ scope }) {
  return 'dsh-resource://forge-changes/' + encodeURIComponent(scope.sessionId) + '/local';
}

function summaryWorkspaceChangeReviewAddress({ scope }, announced) {
  return 'dsh-resource://changes-review/session/' + encodeURIComponent(scope.sessionId) + '/' +
    announced.seq + '/' + announced.turn;
}

function summaryChangeReviewType(registry, address, kind = SUMMARY_REVIEW_KIND) {
  try {
    const type = registry?.get(kind);
    return type && type.canOpen?.(address) !== false ? type : undefined;
  } catch {
    return undefined;
  }
}

function openSummaryChange(ctx, capabilities, request, data, file) {
  if (!file || !summaryChangeCount(file.index) || data?.files?.[file.index] !== file ||
      !isCurrentSummaryChange(capabilities, request)) return;
  const address = summaryChangeReviewAddress(request);
  if (!summaryChangeReviewType(capabilities.tabs?.getSnapshot(), address)) return 'changeReviewUnavailable';
  try {
    ctx.sidebarRight.openResource(address, { params: { path: file.path } });
  } catch {
    if (isCurrentSummaryChange(capabilities, request)) return 'changeReviewError';
  }
}

function openSummaryWorkspaceChange(ctx, capabilities, request, data, file) {
  if (!file || !summaryChangeCount(file.index) || data?.files?.[file.index] !== file ||
      !request?.scope.isCurrent()) return;
  const address = summaryWorkspaceChangeReviewAddress(request, request.announced);
  if (!summaryChangeReviewType(capabilities.tabs?.getSnapshot(), address, SUMMARY_WORKSPACE_REVIEW_KIND)) {
    return 'changeReviewUnavailable';
  }
  try {
    ctx.sidebarRight.openResource(address, { params: { index: file.index } });
  } catch {
    if (request.scope.isCurrent()) return 'changeReviewError';
  }
}

function SummaryBranchIcon({ size = 16 } = {}) {
  return h('svg', {
    xmlns: 'http://www.w3.org/2000/svg', width: size, height: size, viewBox: '0 0 20 20',
    fill: 'none', 'aria-hidden': true, focusable: 'false'
  }, h('g', { transform: 'translate(2.87695 2.45996)' },
    h('path', { d: 'M2.54004 0C3.94284 0 5.08008 1.13724 5.08008 2.54004C5.08008 3.71238 4.28484 4.69567 3.20508 4.98828V10.0908C4.28496 10.3833 5.08008 11.3676 5.08008 12.54C5.08008 13.9428 3.94284 15.0801 2.54004 15.0801C1.13724 15.0801 0 13.9428 0 12.54C0 11.3676 0.795113 10.3833 1.875 10.0908V4.98828C0.795239 4.69567 0 3.71238 0 2.54004C0 1.13724 1.13724 0 2.54004 0ZM2.54004 11.3301C1.87177 11.3301 1.33008 11.8718 1.33008 12.54C1.33008 13.2083 1.87177 13.75 2.54004 13.75C3.2083 13.75 3.75 13.2083 3.75 12.54C3.75 11.8718 3.2083 11.3301 2.54004 11.3301ZM2.54004 1.33008C1.87177 1.33008 1.33008 1.87177 1.33008 2.54004C1.33008 3.2083 1.87177 3.75 2.54004 3.75C3.2083 3.75 3.75 3.2083 3.75 2.54004C3.75 1.87177 3.2083 1.33008 2.54004 1.33008Z', fill: 'currentColor' }),
    h('path', { d: 'M11.707 10C13.1096 10.0003 14.2471 11.1374 14.2471 12.54C14.2471 13.9427 13.1096 15.0798 11.707 15.0801C10.3042 15.0801 9.16699 13.9428 9.16699 12.54C9.16699 11.1372 10.3042 10 11.707 10ZM11.707 11.3301C11.0388 11.3301 10.4971 11.8718 10.4971 12.54C10.4971 13.2083 11.0388 13.75 11.707 13.75C12.3751 13.7497 12.917 13.2081 12.917 12.54C12.917 11.8719 12.3751 11.3303 11.707 11.3301Z', fill: 'currentColor' }),
    h('path', { d: 'M11.7031 5.79004C12.2554 5.79004 12.7031 6.23775 12.7031 6.79004C12.7031 7.34232 12.2554 7.79004 11.7031 7.79004C11.1508 7.79004 10.7031 7.34232 10.7031 6.79004C10.7031 6.23775 11.1508 5.79004 11.7031 5.79004Z', fill: 'currentColor' }),
    h('path', { d: 'M11.7031 1.54004C12.2554 1.54004 12.7031 1.98775 12.7031 2.54004C12.7031 3.09232 12.2554 3.54004 11.7031 3.54004C11.1508 3.54004 10.7031 3.09232 10.7031 2.54004C10.7031 1.98775 11.1508 1.54004 11.7031 1.54004Z', fill: 'currentColor' })));
}

function summaryChangeStats(t, row) {
  if (row.binary || row.oversized) return h('span', { className: 'dsc-summary-meta' },
    t(row.binary ? 'changeBinary' : 'changeOversized'));
  const addedKnown = summaryChangeCount(row.added);
  const deletedKnown = summaryChangeCount(row.deleted);
  if (!addedKnown && !deletedKnown) return null;
  const title = [addedKnown && '+' + row.added,
    deletedKnown && '−' + row.deleted].filter(Boolean).join(' / ');
  return h('span', { className: 'dsc-summary-meta dsc-summary-change-stats', title },
    addedKnown && h('span', { className: 'dsc-summary-change-add' }, '+' + row.added),
    deletedKnown && h('span', { className: 'dsc-summary-change-del' }, '−' + row.deleted));
}

function hasRenderableSummaryChanges({ request, result }) {
  if (!request?.scope.isCurrent() || result?.state !== 'ready' || !summaryRecord(result.data)) return false;
  return Array.isArray(result.data.files) && result.data.files.length > 0;
}

function summarySessionChangeContext(sessions, sessionId) {
  const title = summaryPathName(sessions?.byId?.[sessionId]?.cwd);
  return title ? { kind: 'branch', title } : null;
}

function SummaryChangesSection({ ctx, capabilities, t, scope, panelRef, changes }) {
  const { request, result, reviewType } = changes;
  const rememberFocus = useSummaryRemovedControlFocus(scope, panelRef);
  if (!hasRenderableSummaryChanges(changes)) return null;
  const { data } = result;
  const files = Array.isArray(data.files) ? data.files : [];
  const stats = summaryChangeStats(t, data);
  const review = file => {
    if (changes.kind === 'workspace') openSummaryWorkspaceChange(ctx, capabilities, request, data, file);
    else openSummaryChange(ctx, capabilities, request, data, file);
  };
  const rows = files.slice(0, SUMMARY_CHANGE_PREVIEW).map(file => {
    const statusKey = file.untracked ? 'changeUntracked' : {
      renamed: 'changeRenamed', deleted: 'changeDeleted', added: 'changeAdded', modified: 'changeModified'
    }[file.status];
    const previousPath = file.previousPath ? t('changePreviousPath').replace('{path}', () => file.previousPath) : null;
    const title = previousPath ? file.path + '\n' + previousPath : file.path;
    const description = [statusKey && t(statusKey), previousPath,
      file.binary && t('changeBinary'), file.oversized && t('changeOversized')].filter(Boolean).join(' · ');
    const props = { className: 'dsc-summary-row dsc-summary-change-row', title, key: file.index,
      'aria-description': description || undefined };
    const children = [h(Icon, { name: 'file', size: 14, key: 'icon' }),
      h('span', { className: 'dsc-summary-label', key: 'file' }, file.display),
      statusKey && h('span', { className: 'dsc-summary-meta', key: 'status' }, t(statusKey))];
    return reviewType ? h('button', { ...props, type: 'button', ref: rememberFocus(),
      'aria-label': t('reviewChange').replace('{name}', () => file.display), onClick: () => review(file)
    }, ...children, summaryChangeStats(t, file))
      : h('div', props, ...children, summaryChangeStats(t, file));
  });
  const sourceTitle = result.context?.title || t('changes');
  return summarySection(t, 'changes', null,
    h('div', { className: 'dsc-summary-row dsc-summary-change-row',
      'data-dsc-summary-change-source': result.context?.kind },
    h(SummaryBranchIcon, { size: 16 }),
    h('span', { className: 'dsc-summary-label', title: sourceTitle }, sourceTitle),
    stats),
    ...rows,
    reviewType && files.length > SUMMARY_CHANGE_PREVIEW && h('button', {
      className: 'dsc-summary-row dsc-summary-details', type: 'button', ref: rememberFocus(),
      onClick: () => review(files[SUMMARY_CHANGE_PREVIEW])
    }, t('reviewMoreChanges').replace('{count}', String(files.length - SUMMARY_CHANGE_PREVIEW))));
}

const SUMMARY_AGENT_GLYPHS = [
  ['M8 8V1.5C11.6 1.5 14.5 4.4 14.5 8ZM8 8v6.5A6.5 6.5 0 0 1 1.5 8Z',
   'M8 8H1.5A6.5 6.5 0 0 1 8 1.5ZM8 8h6.5A6.5 6.5 0 0 1 8 14.5Z'],
  ['M8 8C2.8 7.6 2.7 2.3 5.6 2.3 7.4 2.3 8 5.6 8 8Zm0 0c5.2.4 5.3 5.7 2.4 5.7C8.6 13.7 8 10.4 8 8Z',
   'M8 8c.4-5.2 5.7-5.3 5.7-2.4C13.7 7.4 10.4 8 8 8Zm0 0c-.4 5.2-5.7 5.3-5.7 2.4C2.3 8.6 5.6 8 8 8Z'],
  ['M2 12A6 6 0 0 1 8 6v6Zm7 0 4.8-4.8A6.8 6.8 0 0 1 15 12Z',
   'M8 12V2a10 10 0 0 1 6.2 2.1Z'],
  ['M2 2h5.5v5.5H2Zm6.5 6.5H14V14H8.5Z',
   'M8.5 2H14v5.5H8.5ZM2 8.5h5.5V14H2Z'],
  ['M8 1.5 9.8 6.2 14.5 8l-4.7 1.8L8 14.5 6.2 9.8 1.5 8l4.7-1.8Z',
   'M8 4.8 9.2 6.8 11.2 8 9.2 9.2 8 11.2 6.8 9.2 4.8 8 6.8 6.8Z']
];

function summaryAgentAvatar(id) {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  const variant = hash % SUMMARY_AGENT_GLYPHS.length;
  const [ink, soft] = SUMMARY_AGENT_GLYPHS[variant];
  return h('svg', {
    key: id, className: 'dsc-summary-agent-avatar', 'data-variant': variant,
    width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': true, focusable: 'false'
  }, h('path', { d: ink, fill: 'currentColor' }),
  h('path', { d: soft, fill: 'var(--dsc-summary-agent-soft)' }));
}

function SessionSummaryContent({ ctx, scope, marker, panelRef, t, useSessionStatus, editable, changesCapabilities,
  renderPanel, onPanelPresence }) {
  const { binding, sessionId } = scope;
  const views = useSource(useMemo(() => summaryRegistrySource(ctx.uiConversation.views), [ctx.uiConversation.views]));
  const events = useSource(useMemo(() => summaryRegistrySource(ctx.uiConversation.events), [ctx.uiConversation.events]));
  const chatRegistered = views.some(entry => entry.target === 'chat');
  const deliverables = events.some(entry => entry.kind === 'deliverables');
  const source = useMemo(() => summaryChatSource(ctx, binding, chatRegistered), [ctx, binding, chatRegistered]);
  const chat = useSource(source);
  const session = useSource(binding?.session ?? SUMMARY_ABSENT);
  const sessions = useSource(ctx.sessions.list);
  const statuses = useSessionStatus(value => value);
  const facts = useMemo(() => collectSummaryChatFacts(chat), [chat]);
  const subagents = useMemo(() => binding ? selectSummarySubagents(sessionId, sessions, statuses) : [],
    [binding, sessionId, sessions, statuses]);
  const agentGroups = useMemo(() => {
    const groups = { running: [], completed: [], unknownStatus: [] };
    subagents.forEach((row, index) => {
      const value = sessions.byId?.[row.id]?.updatedAt;
      const updatedAt = Number.isFinite(value) && value > 0 ? value : 0;
      groups[row.status].push({ row, index, updatedAt });
    });
    for (const group of Object.values(groups)) group.sort((a, b) => b.updatedAt - a.updatedAt || a.index - b.index);
    return groups;
  }, [subagents, sessions]);
  const [projectionFailed, setProjectionFailed] = useState(false);
  const projectionStarted = useRef(false);
  useEffect(() => {
    if (!binding || !scope.isCurrent() || projectionStarted.current) return;
    projectionStarted.current = true;
    void (async () => {
      try { await ctx.sessions.refreshProjections(sessionId); }
      catch { if (scope.isCurrent()) setProjectionFailed(true); }
    })();
  }, [ctx, binding, scope, sessionId]);

  const catalog = binding && !session?.removed ? summaryCatalogCoverage(sessions.projectionsBySession?.[sessionId], projectionFailed) : 'unavailable';
  const [page, setPage] = useState('overview');
  const sourceNavigation = useRef(null);
  const focusSourceNavigation = useRef(false);
  const showSourceDetail = visible => {
    if (!scope.isCurrent()) return;
    focusSourceNavigation.current = true;
    setPage(visible ? 'sources' : 'overview');
  };
  useLayoutEffect(() => {
    if (!focusSourceNavigation.current) return;
    focusSourceNavigation.current = false;
    if (!scope.isCurrent()) return;
    if (sourceNavigation.current) sourceNavigation.current.focus();
    else panelRef.current?.focus({ preventScroll: true });
  }, [page, panelRef, scope]);
  const rememberFocus = useSummaryRemovedControlFocus(scope, panelRef);

  const [detailGroup, setDetailGroup] = useState(null);
  const [overviewLimit, setOverviewLimit] = useState(SUMMARY_AGENT_PREVIEW);
  const [detailLimit, setDetailLimit] = useState(SUMMARY_AGENT_PREVIEW);
  const agentListId = useId();
  const overviewAgents = catalog === 'unavailable' ? [] : agentGroups.running;
  const detailAgents = page === 'subagents' && catalog !== 'unavailable'
    ? [detailGroup, ...SUMMARY_AGENT_STATUSES.filter(status => status !== detailGroup)]
      .flatMap(status => agentGroups[status] ?? [])
    : [];
  useLayoutEffect(() => {
    if (overviewAgents.length <= SUMMARY_AGENT_PREVIEW && overviewLimit !== SUMMARY_AGENT_PREVIEW) setOverviewLimit(SUMMARY_AGENT_PREVIEW);
    if (page === 'subagents' && detailAgents.length <= SUMMARY_AGENT_PREVIEW && detailLimit !== SUMMARY_AGENT_PREVIEW) setDetailLimit(SUMMARY_AGENT_PREVIEW);
  }, [overviewAgents.length, overviewLimit, page, detailAgents.length, detailLimit]);

  const agentBack = useRef(null);
  const focusAgentNavigation = useRef(null);
  const removedAgentFocus = useRef(null);
  const showAgentDetail = status => {
    if (!scope.isCurrent()) return;
    setDetailGroup(status);
    setDetailLimit(SUMMARY_AGENT_PREVIEW);
    focusAgentNavigation.current = 'back';
    setPage('subagents');
  };
  const hideAgentDetail = () => {
    if (!scope.isCurrent()) return;
    focusAgentNavigation.current = detailGroup;
    setPage('overview');
  };
  const rememberAgentFocus = (status, id) => {
    let node;
    return next => {
      if (!next && node && node === document.activeElement) removedAgentFocus.current = { status, id, node };
      node = next;
    };
  };
  useLayoutEffect(() => {
    const navigation = focusAgentNavigation.current;
    const removed = removedAgentFocus.current;
    focusAgentNavigation.current = null;
    removedAgentFocus.current = null;
    const panel = panelRef.current;
    if (!panel || !scope.isCurrent()) return;
    const aggregate = status => panel.querySelector('[data-dsc-summary-agent-aggregate="' + status + '"]');
    const heading = () => panel.querySelector('.dsc-summary-section h2[tabindex="-1"]');
    if (navigation) {
      const next = navigation === 'back' ? agentBack.current : aggregate(navigation);
      (next ?? heading() ?? panel).focus();
      return;
    }
    if (!removed || page === 'sources' || document.activeElement !== document.body) return;
    const row = removed.id && [...panel.querySelectorAll('button[data-dsc-summary-agent-id]')]
      .find(button => button.dataset.dscSummaryAgentId === removed.id);
    const current = removed.id && subagents.find(item => item.id === removed.id);
    const next = row ?? aggregate(current?.status ?? removed.status) ??
      panel.querySelector('.dsc-summary-agent-disclosure') ?? heading() ?? panel;
    // A keyed row can be temporarily detached while it is reordered.
    if (!removed.node.isConnected || row === removed.node) next.focus();
  });

  const [inputNotice, setInputNotice] = useState(null);
  const [outputStatus, setOutputStatus] = useState({});
  const pendingOutputs = useRef(new Set());
  const composerAvailable = editable && Boolean(binding) && typeof ctx.conversation.input?.for === 'function';
  const coverage = summaryHistoryCoverage(session, source !== SUMMARY_ABSENT, Boolean(chat));
  const forgeChanges = useSummaryChanges(scope, changesCapabilities);
  const announcedWorkspaceChange = useMemo(() => selectSummaryWorkspaceChange(chat), [chat]);
  const workspaceChanges = useSummaryWorkspaceChanges(scope, changesCapabilities, announcedWorkspaceChange);
  const changes = hasRenderableSummaryChanges(forgeChanges) ? forgeChanges
    : hasRenderableSummaryChanges(workspaceChanges) ? {
      ...workspaceChanges,
      result: {
        ...workspaceChanges.result,
        context: forgeChanges.result?.context ?? summarySessionChangeContext(sessions, sessionId)
      }
    } : forgeChanges;
  const focusComposer = () => {
    if (!scope.isCurrent() || !binding || !summaryEditableComposer(marker.current, sessionId)) return false;
    try {
      ctx.conversation.input.for(binding.ctx).focus();
      return true;
    } catch { return false; }
  };
  const createOutput = () => {
    if (!scope.isCurrent() || !summaryEditableComposer(marker.current, sessionId)) return;
    const result = prepareSummaryDraft(ctx, scope, t('outputDraftPrompt'));
    if (result === 'blocked') setInputNotice({ section: 'outputs', key: 'draftBlocked' });
    else setInputNotice(focusComposer() ? null : { section: 'outputs', key: 'unavailable' });
  };
  const sourceHandoff = () => setInputNotice(focusComposer() ? null : { section: 'sources', key: 'unavailable' });
  const runOpen = async (row, key) => {
    if (!scope.isCurrent() || pendingOutputs.current.has(key) || outputStatus[key] === 'openUnavailable') return;
    pendingOutputs.current.add(key);
    setOutputStatus(previous => ({ ...previous, [key]: 'opening' }));
    const status = await openSummaryOutput(ctx, scope, row);
    if (!scope.isCurrent()) return;
    pendingOutputs.current.delete(key);
    setOutputStatus(previous => ({ ...previous, [key]: status }));
  };

  const outputs = deliverables && coverage !== 'unavailable' ? facts.outputs : [];
  const outputRows = outputs.map(row => {
    const key = row.seq + ':' + row.index;
    const status = outputStatus[key];
    return h('div', { key },
      h('button', {
        type: 'button', className: 'dsc-summary-row', title: row.path, ref: rememberFocus(),
        disabled: status === 'opening' || status === 'openUnavailable', onClick: () => void runOpen(row, key)
      }, h(Icon, { name: 'file', size: 14 }),
      h('span', { className: 'dsc-summary-label' }, row.path.split(/[\\/]/).filter(Boolean).at(-1) || row.path)),
      status && h('div', { className: 'dsc-summary-notice', role: 'status' }, t(status)));
  });
  const renderAgent = ({ row }) => {
    const props = {
      className: 'dsc-summary-row dsc-summary-agent-row', title: row.title, 'data-dsc-summary-agent-id': row.id
    };
    const content = [
      h('span', { className: 'dsc-summary-agent-icon', key: 'icon', 'aria-hidden': true }, summaryAgentAvatar(row.id)),
      h('span', { className: 'dsc-summary-label', key: 'label' }, row.title),
      h('span', { className: 'dsc-summary-meta', key: 'status' }, t(row.status))
    ];
    return h('div', { key: row.id, role: 'listitem' },
      summaryChildAddress(ctx, sessionId, row) ? h('button', {
        ...props, type: 'button', ref: rememberAgentFocus(row.status, row.id),
        onClick: () => openSummarySubagent(ctx, scope, row.id)
      }, content) : h('div', props, content));
  };
  const renderAgentList = (rows, limit, setLimit, id) => {
    if (!rows.length) return null;
    const remaining = Math.min(SUMMARY_AGENT_REVEAL, Math.max(0, rows.length - limit));
    return h(React.Fragment, null,
      h('div', { id, role: 'list', 'aria-label': t('subagents') }, rows.slice(0, limit).map(renderAgent)),
      rows.length > SUMMARY_AGENT_PREVIEW && h('button', {
        type: 'button', className: 'dsc-summary-row dsc-summary-agent-row dsc-summary-agent-disclosure',
        'aria-expanded': limit > SUMMARY_AGENT_PREVIEW, 'aria-controls': id,
        ref: rememberAgentFocus(),
        onClick: () => setLimit(remaining ? limit + remaining : SUMMARY_AGENT_PREVIEW)
      }, remaining ? t('showMoreAgents').replace('{count}', String(remaining)) : t('showFewerAgents')));
  };
  const renderAgentAggregate = status => {
    const rows = agentGroups[status];
    if (!rows.length || catalog === 'unavailable') return null;
    const completed = status === 'completed';
    const label = t(completed ? 'completedAgentsCount' : 'unknownGroup').replace('{count}', String(rows.length));
    return h('button', {
      type: 'button', className: 'dsc-summary-row dsc-summary-agent-row dsc-summary-agent-aggregate',
      'aria-label': label + ' · ' + t('openSubagentDetails'), 'data-dsc-summary-agent-aggregate': status,
      ref: rememberAgentFocus(status), onClick: () => showAgentDetail(status)
    }, completed && h('span', { className: 'dsc-summary-agent-avatars', 'aria-hidden': true },
      rows.slice(0, 4).map(({ row }) => summaryAgentAvatar(row.id))),
    h('span', { className: 'dsc-summary-label' }, label));
  };

  const sourceRows = coverage !== 'unavailable' ? [
    ...facts.attachments.map(row => {
      const name = row.name || t('unnamedAttachment');
      return h('div', { key: 'file:' + row.id, className: 'dsc-summary-row', title: name },
        h(Icon, { name: 'file', size: 14 }), h('span', { className: 'dsc-summary-label' }, name));
    }),
    ...facts.webSources.map(row => h('a', {
      key: 'web:' + row.url, className: 'dsc-summary-row', ref: rememberFocus(),
      href: row.url, title: row.url, target: '_blank', rel: 'noopener noreferrer',
      onClick: event => { if (!scope.isCurrent()) event.preventDefault(); }
    }, h(Icon, { name: 'link', size: 14 }), h('span', { className: 'dsc-summary-label' }, row.title || row.url)))
  ] : [];
  const search = coverage !== 'unavailable' && facts.hasWebSearch;
  const hasOutputs = outputs.length > 0;
  const hasSubagents = catalog !== 'unavailable' && subagents.length > 0;
  const hasSources = sourceRows.length > 0 || search;
  const composerNotice = section => inputNotice?.section === section &&
    h('div', { className: 'dsc-summary-notice', role: 'status' }, t(inputNotice.key));

  const hasData = scope.isCurrent() && (hasRenderableSummaryChanges(changes) || hasOutputs || hasSubagents || hasSources);
  useLayoutEffect(() => {
    onPanelPresence(scope, hasData);
    if (!hasData && page !== 'overview') {
      focusSourceNavigation.current = false;
      focusAgentNavigation.current = null;
      setPage('overview');
    }
  }, [scope, hasData, page, onPanelPresence]);

  if (!hasData) return null;
  if (page === 'subagents') return renderPanel(summarySection(t, 'subagentDetails', h('button', {
    ref: agentBack, className: 'dsc-summary-plus', type: 'button',
    title: t('back'), 'aria-label': t('back'), onClick: hideAgentDetail
  }, h(Icon, { name: 'back', size: 14 })),
    renderAgentList(detailAgents, detailLimit, setDetailLimit, agentListId + '-detail')));

  if (page === 'sources') return renderPanel(summarySection(t, 'sourceDetails', h('button', {
    ref: rememberFocus(sourceNavigation), className: 'dsc-summary-plus', type: 'button',
    title: t('back'), 'aria-label': t('back'), onClick: () => showSourceDetail(false)
  }, h(Icon, { name: 'back', size: 14 })), ...sourceRows,
    search && sourceRows.length === 0 && h('div', { className: 'dsc-summary-row' }, t('webSearch'))));

  return renderPanel(h(React.Fragment, null,
    h(SummaryChangesSection, { ctx, capabilities: changesCapabilities, t, scope, panelRef, changes }),
    hasOutputs && summarySection(t, 'outputs', outputs.length > 0 && composerAvailable &&
      typeof ctx.conversation.input.requestDraftInitialization === 'function' &&
      summaryPlus(t, 'createOutput', createOutput, rememberFocus()),
      ...outputRows, composerNotice('outputs')),
    hasSubagents && summarySection(t, 'subagents', null,
      renderAgentList(overviewAgents, overviewLimit, setOverviewLimit, agentListId + '-overview'),
      renderAgentAggregate('completed'),
      renderAgentAggregate('unknownStatus')),
    hasSources && summarySection(t, 'sources', composerAvailable && summaryPlus(t, 'addSource', sourceHandoff, rememberFocus()),
      ...sourceRows.slice(0, 3), search && h('div', { className: 'dsc-summary-row' },
        h(IconGlobeOutlineRegular, { size: 14, 'aria-hidden': true }), h('span', { className: 'dsc-summary-label' }, t('webSearch'))),
      composerNotice('sources'),
      (sourceRows.length > 3 || search && sourceRows.length > 0) && h('button', {
        ref: rememberFocus(sourceNavigation), className: 'dsc-summary-row dsc-summary-details', type: 'button', onClick: () => showSourceDetail(true)
      }, h(Icon, { name: 'link', size: 14 }), t('viewAll')))));
}

function makeSessionSummaryEntry(ctx, lifetime, changesCapabilities, defaultOpen) {
  const mounted = ctx.sidebarRight.mounted;
  if (!mounted) return () => null;
  const choices = new Map();
  return function SessionSummaryEntry(props) {
    const sessionId = useSource(mounted);
    return sessionId && sessionId === props.sessionId
      ? h(SessionSummarySeat, { ...props, ctx, lifetime, changesCapabilities, defaultOpen, choices, key: sessionId }) : null;
  };
}

function SummaryPanel({ ctx, sessionId, anchor, panelRef, ...props }) {
  useLayoutEffect(() => {
    const panel = panelRef.current;
    return () => {
      if (!panel?.contains(document.activeElement)) return;
      const trigger = anchor.current;
      queueMicrotask(() => {
        if (trigger?.isConnected && ctx.sidebarRight.mounted.getSnapshot() === sessionId &&
            document.activeElement === document.body) trigger.focus({ preventScroll: true });
      });
    };
  }, [ctx, sessionId, anchor, panelRef]);
  return h(Popover, { ...props, anchor, panelRef });
}

function SessionSummarySeat({ ctx, lifetime, sessionId, t, useSessionStatus, changesCapabilities, defaultOpen, choices }) {
  const marker = useRef(null);
  const anchor = useRef(null);
  const panelRef = useRef(null);
  const focusOnOpen = useRef(false);
  const stopScope = useRef(null);
  const targetRef = useRef(undefined);
  const revision = useRef(0);
  const [target, setTarget] = useState(undefined);
  const [display, setDisplay] = useState(null);
  const [panelScope, setPanelScope] = useState(null);
  const [choice, setChoice] = useState(() => choices.get(sessionId));
  const fallbackOpen = useSource(defaultOpen);
  const open = choice ?? fallbackOpen;
  const visible = target !== undefined && !lifetime.aborted;
  const wantsOpen = visible && open;
  const showPanel = wantsOpen && Boolean(display && panelScope === display.scope);
  const onPanelPresence = useCallback((scope, present) => {
    setPanelScope(previous => present && scope.isCurrent() ? scope : previous === scope ? null : previous);
  }, []);
  const { seat, editable } = useSummaryComposer(marker, wantsOpen ? sessionId : undefined);
  useLayoutEffect(() => {
    if (!wantsOpen) {
      setDisplay(null);
      setPanelScope(null);
      return;
    }
    const stop = watchSessionSummaryScope(ctx, sessionId, lifetime, scope => {
      setDisplay(scope ? { scope, key: ++revision.current } : null);
    });
    stopScope.current = stop;
    return () => { stopScope.current = null; stop(); };
  }, [ctx, sessionId, lifetime, wantsOpen]);
  useLayoutEffect(() => {
    const element = marker.current;
    const header = element?.closest('header[data-window-drag]');
    if (!header?.querySelector('[data-conversation-header-leading]')) return undefined;
    const sync = () => {
      const tabs = header.querySelector('[data-conversation-tabs]');
      const row = tabs?.parentElement;
      const next = row?.hasAttribute('data-dsc-header-view-row') && tabs.closest('header') === header && !row.contains(element)
        ? row : null;
      if (next === targetRef.current) return;
      targetRef.current = next;
      setTarget(next);
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(header, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-dsc-header-view-row'] });
    return () => observer.disconnect();
  }, []);
  const label = t('title');
  const id = useId();
  const initialFocus = useCallback(panel => {
    if (!focusOnOpen.current) return null;
    focusOnOpen.current = false;
    return anchor.current === document.activeElement ? panel : null;
  }, []);
  const button = visible && h('button', {
    ref: anchor, 'data-dsc-session-summary-trigger': '', 'data-dsc-summary-pinned': showPanel ? '' : undefined,
    type: 'button', className: 'dsc-ui dsc-session-summary-trigger',
    title: label, 'aria-label': label, 'aria-haspopup': 'dialog',
    'aria-expanded': showPanel, 'aria-controls': showPanel ? id : undefined,
    onClick: () => {
      if (lifetime.aborted || ctx.sidebarRight.mounted.getSnapshot() !== sessionId) return;
      const next = !open;
      if (!next) stopScope.current?.();
      choices.set(sessionId, next);
      focusOnOpen.current = next;
      anchor.current?.focus({ preventScroll: true });
      setChoice(next);
    }
  }, h(PrototypeIcon, { name: 'siteSessionSummary' }));
  return h(React.Fragment, null,
    h('span', { ref: marker, hidden: true }),
    target ? createPortal(button, target) : button,
    wantsOpen && display && h(SessionSummaryContent, {
      key: display.key, ctx, scope: display.scope, marker, panelRef, t, useSessionStatus, editable, changesCapabilities,
      onPanelPresence,
      renderPanel: children => h(SummaryPanel, {
        ctx, sessionId, id, anchor, label, panelRef, role: 'dialog', placement: 'bottom-end',
        keyboardMode: 'dialog', fitAnchorViewport: true, pinned: true, initialFocus,
        anchorRevision: target, avoidElement: seat, className: 'dsc-session-summary'
      }, children)
    }));
}

function mountSummaryChangesCapabilities(ctx) {
  const forge = createSnapshotStore(undefined);
  const tabs = createSnapshotStore(undefined);
  // The existing Forge contribution owns the namespace; this optional consumer never mounts it.
  ctx.inject(['remote'], scope => {
    scope.inject(['remote.forgePanel'], inner => inner.effect(() => {
      const controller = new AbortController();
      const entry = { remote: inner.remote.forgePanel, signal: controller.signal };
      forge.set(entry);
      return () => {
        controller.abort();
        if (forge.getSnapshot() === entry) forge.set(undefined);
      };
    }, 'codex-style: summary Forge service'));
  });
  ctx.inject(['sidebarRightTabs'], inner => {
    inner.effect(() => {
      const registry = inner.sidebarRightTabs;
      tabs.set(registry);
      return () => { if (tabs.getSnapshot() === registry) tabs.set(undefined); };
    }, 'codex-style: summary changes review registry');
  });
  return { forge, tabs };
}

function mountCodexSessionSummary(ctx, defaultOpen) {
  const lifetime = new AbortController();
  const changesCapabilities = mountSummaryChangesCapabilities(ctx);
  ctx.effect(() => () => lifetime.abort(), 'codex-style: session summary lifetime');
  ctx.effect(() => ctx.locale.register(SESSION_SUMMARY_LOCALE, SESSION_SUMMARY_MESSAGES), 'codex-style: session summary locale');
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.dscSessionSummary = '';
    style.textContent = SESSION_SUMMARY_CSS_TEXT;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'codex-style: session summary stylesheet');
  ctx.effect(() => ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
    name: 'conversation.session.header.utilities',
    id: 'codex-style:session-summary',
    locale: SESSION_SUMMARY_LOCALE
  }, makeSessionSummaryEntry(ctx, lifetime.signal, changesCapabilities, defaultOpen))), 'codex-style: session summary entry');
}

    return module.exports;
  }
});

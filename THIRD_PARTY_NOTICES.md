# 第三方说明

本插件由社区独立开发，与 OpenAI 或 DeepSeek 无关联，未获其赞助或背书。OpenAI、Codex、DeepSeek 等名称及品牌归各自权利人所有；此处用于描述界面风格和宿主兼容性，不表示商标授权。

## DeepSeek Harness 品牌图

`assets/dsh-mark.png` 从 DeepSeek Harness 公开源码中的应用图标生成：提取鲸鱼区域、转成白色透明剪影并缩小。它仅用于已安装 DSH 内的宿主品牌识别，不作为本插件的独立官方身份标识。

- 来源：[deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness)。
- 固定版本：`687f282e8625c6b8d11ff58211a90524be2e4317`。
- 源文件：`apps/desktop/resources/icon.png`。
- 源文件 Git blob SHA：`d7b136f2bd8b8f15b632904826629546b23f2ebe`。
- 版权：Copyright (c) 2026 DeepSeek。
- 许可：MIT，完整文本随附于 `licenses/DeepSeek-Harness-LICENSE`；该说明同时适用于编入 `lib/client.js` 的图片副本。
- 品牌使用遵循上游 [品牌素材使用规范](https://github.com/deepseek-ai/deepseek-harness/blob/687f282e8625c6b8d11ff58211a90524be2e4317/BRAND_GUIDELINES.zh.md)。

## Codex 通知铃铛字形

`assets/icons.json` 中的 `notificationBell` 单枚 UI 字形取自 Codex 设计规范的公开图标清单 [icons-real.json](https://codex-design.beacon.host/icons-real.json) 的 `bell` 项；该清单标注其路径读取自 ChatGPT.app 26.901。仅用于已安装 DSH 内的通知入口识别。

- OpenAI、Codex 名称及相关图形归其权利人所有。
- 本插件与 OpenAI 无隶属、赞助或背书关系，也不表示获得商标或图形授权。
- 该说明只覆盖铃铛字形；不随包分发 OpenAI 截图、录屏、字体、声音或其他官方图标。

## 运行依赖与界面参考

React、客户端模块与宿主服务由 DSH 的模块加载器提供，本包没有捆绑这些第三方运行库。除上述通知铃铛字形外，图标、组件及样式由本项目实现；尺寸、色值与交互节奏参考 Codex 桌面界面测量，不随包分发 OpenAI 截图、录屏、字体、声音或官方图标。

设计参数整理时参考了 [codex-ui-kit](https://github.com/JaminZhou/codex-ui-kit) 的数值资料；本项目不引入该库或复制其组件实现。

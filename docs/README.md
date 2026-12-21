# 项目文档

- [产品设计](../DESIGN.md)记录目标体验与成功标准。
- [项目约定](../AGENTS.local.md)记录开发与验证规则。

## 实现与升级

[客户端](../src/client/index.ts) 在 `ctx.effect` 内挂载一张样式表，停用时删除。
插件不注册定时器、事件监听器或 DOM 观察器。
页面仍由原生组件渲染，实际更新次数取决于计时、输出和其他可见内容。

以 DSH `0.3.0-rc.4` 为适配基线。聊天运行状态下仅在动态蒙版和静态 SVG 成对出现时切换鲸尾。
共享文字扫光仅隐藏不可交互的装饰层。运行圆环仅取消转子与弧段的动画，沿用原生静止角度。
使用相同原生组件的扩展也会呈现静态效果。

其余规则使用 CSS Modules 完整类名，避免误伤同名控件。
升级时核对以下模块的无限循环动画。类名改变后，旧规则会失效。
更新前确认停在默认位置仍能区分状态。

| 区域 | 核对对象 |
| --- | --- |
| 会话与连接 | TurnNavigator 忙碌标记、InputBar 待发送和发送中、ConnectionIndicator 省略号 |
| 加载占位 | WorkspaceBrowser、PluginManagerPage、DiscoverSection、DetailDocument |
| 附件 | FileCard、ComposerAttachments 的不定进度条，FileCard、MessageImage 的转圈图标。保留有内联进度的条形图。 |
| 更新与账号 | DesktopUpdateIndicator、DesktopChannelRow、SignInDialog、PlatformOverlay 的旋转图标和 DesktopOnboarding 选中边框 |
| 朗读 | ReadAloud 加载点和播放波形 |

## 验证

运行 `npm test` 和 `npm run check`。
默认工作区中已构建 `dsh-plugin-shots` 且已安装 DSH CLI 和 Chrome 时，在本项目运行 `node scripts/verify-web.mts`。
该[实页测试](../scripts/verify-web.mts)使用临时 Web 配置和本地模拟模型，在同一会话中依次检查初装、
鼠标启用、键盘停用，并核对运行计时、无障碍提示、窄屏宽度和控制台错误。
实测前浏览器应允许动效，便于比较启停效果。

2026-12-20 在 DSH `0.3.0-rc.4` 的中文浅色和英文深色页面复测。
每段约 2.5 秒，两轮 CDP `DrawFrame` 计数均为 150 → 8 → 150。
两轮都保留了计时和状态提示，390 像素宽时文字可读。
测试使用无头 Chrome，关闭 GPU 加速，结果只反映此场景的绘帧变化，不能换算为桌面版节电比例。
另对照安装版样式核实了上表范围内的 21 个选择器，未逐一触发所有页面状态。

# Ovia 客户端设计系统

业务界面从 `src/design/index.ts` 导入公共组件。组件负责几何、颜色、键盘交互和辅助技术语义。页面负责文案、数据和操作。亮暗主题使用同一组黑白灰语义变量，媒体预览、画布色板、用户作品和供应商品牌图独立呈现。

## 操作与导航

- `DesignButton`、`WorkbenchButton` 共用尺寸、全圆角和主次样式。首选 `primary`、`default`、`ghost`、`danger`。纯图标操作使用 `IconActionButton` 或 `WorkbenchIconButton` 并提供可访问名称。
- `ActionCard` 用于带说明的大卡片入口。`DecisionBar` 保持确认操作的顺序、禁用与加载状态。`OviaOverflowRow` 在可用宽度不足时把次要操作移入菜单。
- `OviaSegmented` 是分段选择和面板标签的公共实现。`semantics` 可选 `radio`、`tabs` 或 `buttons`，分别用于单选、标签页和按压按钮组。选用与页面一致的 ARIA 语义，并通过选项传递按钮锚点。
- `CopyButton` 在剪贴板写入成功后显示复制反馈。可传入成功和失败回调。
- `WorkbenchMenu`、`WorkbenchContextMenu` 负责操作菜单、子菜单、勾选与单选项。图标采用 `ICON_TIERS`。

面板、列表、工具栏、媒体预览、字段和文字的共用布局类分别由 `panelStyles`、`listStyles`、`toolbarStyles`、`mediaStyles`、`fieldStyles` 和 `textStyles` 提供。如果两个元素仅共享外观，可将同一组类用在各自的原生元素上。

## 输入与表单

- `DesignTextInput`、`DesignTextarea`、`DesignNumberInput`、`DesignCheckbox`、`DesignSwitch` 提供输入控件。`OviaSelect` 用于选择项目。
- `DesignSearchInput` 支持内嵌筛选、工具栏和页面搜索。需要延迟过滤较大列表时使用 `src/hooks/useSearchQuery`，输入内容始终即时显示。
- `FormField` 关联字段标签、说明、校验反馈和控件。使用 `SettingsRow` 的 trailing 槽排列一行偏好设置。可展开的设置使用 `DisclosureSection`。

## 容器与状态

- `Surface` 绘制面板表面，`DividedList` 提供行分隔线，两者均支持语义化容器。`SettingsPageHeader`、`SettingsGroup`、`SettingsRow`、`SettingsLogoFrame` 统一设置页的导航、分组、行和徽标框。
- `StatusDot`、`StatusBadge`、`DesignBadge` 使用同一套语义色。用文字或图标区分状态。媒体上的标签使用适用于预览背景的样式。
- `InlineAlert` 用于可见的错误、警告、成功和提示。`LoadingSpinner`、`OviaLoadingMark` 与 `OviaSkeleton` 分别用于带状态名称的局部加载、品牌加载标和占位骨架；`DesignProgress` 用于可量化的进度。
- `DesignEmptyState` 提供面板、行内和画布节点空态。所属页面传入适用的操作、可读名称与内容。

## 浮层与品牌

- `DesignModal` 管理弹窗与输入层。`ConfirmDialogHost` 提供 `confirmDialog`、`confirmDialogWithToggle`、`alertDialog`、`promptDialog`。
- `AnchoredPopover` 跟踪锚点。外点关闭、Escape、层级及跨容器挂载使用 `useFloatingOutsideDismiss`、`useOverlayEscape`、`OVIA_OVERLAY_Z_INDEX`、`BodyPortal`。轻提示使用 `Tooltip`，悬浮预览使用 `HoverCard`。
- 品牌和身份采用 `OviaBrand`、`OviaLogoMark`、`OviaWordmark`、`OviaAgentFace`、`OviaAILabel`、`OviaIdentityIcon`、`VendorLogoImage` 与 `OviaStepper`。

## 通用逻辑

`src/hooks/` 管理异步读取、作用域取消、游标、搜索与轮询。账单使用 `src/workbench/common/money.ts` 精确格式化纳积分，货币本地化使用同目录的 `formatMoney.ts`。IPC、订单结算、画布编辑和持久化的业务决策属于调用方。

行内重命名使用 `InlineRenameInput`，统一处理输入法、取消和失焦提交。运行 `npm run check:shared-ui` 检查重复的具名函数体和静态样式组合。

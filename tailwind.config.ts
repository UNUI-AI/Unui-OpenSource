import type { Config } from 'tailwindcss'
import plugin from 'tailwindcss/plugin'
import { OVIA_DURATION_VARS, OVIA_EASE_VARS } from './src/design/motion'

function motionUtilities(prefix: string, vars: Record<string, string>) {
  return Object.fromEntries(Object.keys(vars).map((key) => [key.replace(prefix, 'ovia-'), `var(${key})`]))
}
import {
  OVIA_OVERLAY_Z_INDEX_CSS_VARS,
  OVIA_OVERLAY_Z_INDEX_TAILWIND_SCALE,
} from './src/design/overlayLayers'

/**
 * token 色接入 Tailwind 透明度修饰符（`/85`、`/[0.78]`…）的唯一通道。
 * 裸 var() 色 Tailwind 无法注入 alpha——带 `/` 修饰的类会被 JIT **静默丢弃**（连类都不生成，
 * 元素无背景/描边裸奔）。Issue #32（手势提示条、场景卡信息条压在图上失读）root cause 即此，
 * 当时全仓 60+ 处中招。color-mix 包一层 `<alpha-value>` 占位：不带修饰符时 calc(1*100%) 与原色
 * 恒等；带修饰符按比例向 transparent 混。新增 token 色映射必须走这里，别再写裸 var()。
 *
 * ⚠️ 混合空间必须是 `in oklab`，别改成 `in oklch`。oklch 是极坐标，色相是**独立分量**，
 * Chromium 在把低彩度色转进 oklch 时会把色相判成 powerless 写成 `none`、却**保留彩度**——
 * 于是 `none` 落地当 h=0，一个淡蓝被渲染成淡粉。实测（Chromium 140，浅色主题）：
 *   color-mix(in oklch, rgb(229 238 247) 100%, transparent) → oklch(0.945 0.0155 none) = 淡粉
 *   color-mix(in oklab, rgb(229 238 247) 100%, transparent) → oklab(0.945 -0.006 -0.013) = 淡蓝 ✓
 * 高彩度色不中招（rgb(30 80 200) → h=263.5 稳），所以 --ovia-accent 一直是对的，
 * 而 --ovia-accent-soft / -danger-soft / -warning-soft 这一族 12% 淡底（c≈0.015）全被染粉——
 * 2026-09-06 用户看 Agent 面板 v4 介入槽「头部为什么是粉的」实锤，画布上 80+ 个 accent-soft
 * 选中态/chip 同病。2026-08-02 那次把 token 定义从 `in oklch` 改成 `in srgb` 只修了内层，
 * 外层这一包还在 oklch，病灶原地搬了个家。oklab 是直角坐标、没有色相分量，无从可漂：
 * 对**每一个**现有 token（55 个，明暗两套）逐一比对过，除上述被染粉的几个外渲染值恒等。
 */
const tokenColor = (cssVar: string): string =>
  `color-mix(in oklab, var(${cssVar}) calc(<alpha-value> * 100%), transparent)`

// Editing controls match :focus-visible even after a pointer click in Chromium.
// One semantic selector owns both their reset and the non-text ring exclusion.
const textFocusControl = ':is(input:not([type="hidden"], [type="button"], [type="submit"], [type="reset"], [type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="file"], [type="image"], [type="date"], [type="time"], [type="datetime-local"], [type="month"], [type="week"]), textarea, [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"])'
const validTextFocus = `${textFocusControl}:focus:not([aria-invalid="true"], [data-error])`

const workbenchBasePlugin = plugin(({ addBase, addUtilities }) => {
  // 无边框窗口拖拽区（Windows 自绘标题栏）。.app-drag 整块可拖窗，内部交互元素自动 no-drag（否则按钮拖不动窗也点不动）。
  addUtilities({
    '.app-drag': { 'app-region': 'drag', '-webkit-app-region': 'drag' },
    '.app-no-drag': { 'app-region': 'no-drag', '-webkit-app-region': 'no-drag' },
    '.app-no-drag *': { 'app-region': 'no-drag', '-webkit-app-region': 'no-drag' },
    '.app-drag button': { 'app-region': 'no-drag', '-webkit-app-region': 'no-drag' },
    '.app-drag input': { 'app-region': 'no-drag', '-webkit-app-region': 'no-drag' },
    '.app-drag textarea': { 'app-region': 'no-drag', '-webkit-app-region': 'no-drag' },
    '.app-drag select': { 'app-region': 'no-drag', '-webkit-app-region': 'no-drag' },
    '.app-drag a': { 'app-region': 'no-drag', '-webkit-app-region': 'no-drag' },
    '.app-drag label': { 'app-region': 'no-drag', '-webkit-app-region': 'no-drag' },
    '.app-drag summary': { 'app-region': 'no-drag', '-webkit-app-region': 'no-drag' },
    '.app-drag [role="button"]': { 'app-region': 'no-drag', '-webkit-app-region': 'no-drag' },
    '.app-drag [role="toolbar"]': { 'app-region': 'no-drag', '-webkit-app-region': 'no-drag' },
    '.app-drag [role="navigation"]': { 'app-region': 'no-drag', '-webkit-app-region': 'no-drag' },
    '.app-drag [contenteditable="true"]': { 'app-region': 'no-drag', '-webkit-app-region': 'no-drag' },
  })

  /**
   * 全局浮层层级契约（`src/design/overlayLayers.ts`）镜像成 CSS 变量。
   * 有了它，className 侧才有合法出口（`z-dialog` / `z-confirmation` …），
   * 不必再硬写 `z-[9999]` 去压过花钱确认卡。数字只有 TS 常量那一份，这里纯派生。
   */
  addBase({ ':root': OVIA_OVERLAY_Z_INDEX_CSS_VARS })
  addBase({
    ':root': {
      '--ovia-bg': '#eceee8',
      '--ovia-paper': '#f5f6f1',
      '--ovia-ink': '#1a1614',
      '--ovia-ink-80': '#413c38',
      '--ovia-ink-60': '#6b6966',
      '--ovia-ink-40': '#706d68',
      '--ovia-ink-30': '#a39f98',
      '--ovia-ink-20': '#deded7',
      '--ovia-ink-10': '#e7e8e1',
      '--ovia-ink-05': '#eff0ea',
      // 外壳底色（10-08 外壳重设计）：顶栏、左栏和工作面四周那一圈；内容是浮在它上面的圆角工作面，层次靠底色不靠线。
      // 浅色恰与 ink-05 同值，暗色比 bg 再深一档（0.155 < 0.18），所以单立一个 token、不借 ink-05。
      '--ovia-chrome': '#eceee8',
      '--ovia-line': '#deded7',
      '--ovia-line-soft': '#e4e5de',
      // 2026-11-30 用户拍板「纯黑白灰」：与 LocalProvider 网页控制台（frontend/src/styles/console.css）同一套
      // 中性色——强调色不再是一个带色相的颜色，而是墨色本身（主按钮黑底白字、选中态灰底黑字）。
      // 颜色只留给状态（danger / warning / success）和数据分类（分组色、时间轴轨道色）。
      '--ovia-accent': '#9c5125',
      // ⚠️ 必须 in srgb，别改回 in oklch：oklch 插值会对**色相走最短弧**，而 --ovia-paper 显式钉了色相
      // （浅 h=0 / 暗 h=80）。白/近中性色的色相在感知上无意义，但只要在 oklch() 里写成数字，color-mix
      // 就当真拿它插值 —— accent(h250) 被拽向 paper 的色相：浅色落 h≈347（粉）、暗色落 h≈124（橄榄绿），
      // 全 App 80+ 个选中态/chip 跟着跑色（Chromium 126 实测）。in srgb 无色相分量，结果 h≈248 稳住蓝。
      // 同类雷（有色相的色 × 钉了色相的中性色，用 in oklch 混）已由 check:tokens 门岗设闸拦住。
      '--ovia-accent-soft': 'color-mix(in srgb, var(--ovia-accent) 8%, var(--ovia-paper))',
      // ── 根层语义状态色（设计系统 ① 层，四语义 × 四档）。2026-09-07 用户拍板「候选 C + danger 提到 0.13」。
      // 三条约束（抄 Primer/Geist/Linear 的克制）：
      //   ① base 亮度平台对齐 accent（浅 0.55 / 暗 0.70–0.72）——语义靠色相区分，不靠「谁更亮更艳」；
      //   ② 彩度 ≤ accent 的 0.13（warning/success 压到 0.085–0.09）——状态色不许抢 accent 的戏；
      //   ③ soft/edge 是**色阶上独立的一档**，不是 base 的 alpha。
      // ③ 是 2026-09-07 修掉的错规格：原写法 `color-mix(base 18%, transparent)` 把 L0.55 的暗 base
      // 摊薄成浅底，实测落在 L≈0.92 —— 比成熟系统的浅底档暗 4 个点，看上去发灰发土（警告条从奶油
      // 变米灰、错误条从淡粉变脏粉，见 scratchpad/final-vs-C-ps-03 并排）。那是 GitHub 的**暗色** chip
      // 配方，套到浅色上不成立。实测参照：Geist red-200 #FFEBEB 是 L0.960 C0.022，Mantine 浅底
      // L0.959–0.977 C0.017–0.024 —— 都是独立一档，且**贴着 sRGB 色域天花板**（L≥0.955 时红/蓝的
      // 最大彩度只有 0.020–0.023，所以浅底不可能"又浅又艳"，只能取到天花板的九成）。
      //   浅色 soft：L 0.955–0.968、C 取该 L/色相下 sRGB 上限的 ~92%；edge（描边）深一档：L 0.895–0.905。
      //   暗色 soft：L≈0.295–0.30、C≤0.048；edge：L≈0.395–0.40（见下方暗色块）。
      // -ink 是**必需**的字色档（不是可选装饰）：base 压在自己的浅底上只有 4.25–4.51 对比，够不到 WCAG
      // 小字的 4.5。浅色字压到 L0.45、暗色字提到 L0.82（色相彩度不动）后实测 6.48–6.90（浅）/ 7.19–8.09（暗）。
      // 历史注：--workbench-danger 曾只活在 .workbench-shell 作用域、portal 浮层够不到
      // （任务中心实锤 rgb(201,201,201)）；现 --workbench-* 已同在 :root（见下方工作区语义块）。
      '--ovia-danger': '#171717',
      '--ovia-danger-ink': '#171717',
      '--ovia-danger-soft': '#ededed',
      '--ovia-danger-edge': '#969696',
      '--ovia-warning': '#525252',
      '--ovia-warning-ink': '#404040',
      '--ovia-warning-soft': '#f2f2f2',
      '--ovia-warning-edge': '#b4b4b4',
      '--ovia-success': '#494949',
      '--ovia-success-ink': '#333333',
      '--ovia-success-soft': '#f5f5f5',
      '--ovia-success-edge': '#c2c2c2',
      // info 只剩 ink / soft 两档（小字与底色）。2026-10-10 用户拍板去掉蓝色描边：info 不再有
      // 「base」（曾是 accent 别名，无人使用）与「edge」（只用来画蓝边），描边一律走灰线。
      '--ovia-info-ink': '#333333',
      '--ovia-info-soft': '#f2f2f2',
      // 全局焦点环色（ink 70%，深色环）。所有交互控件 :focus-visible 统一用它，覆盖 macOS 系统强调色的
      // outline:auto（用户设了橙/黄就冒橙环）。全局 :root → portal 到 body 的面板也生效。
      // 2026-10-10 用户拍板「蓝色描边不需要」：键盘焦点环保留（无障碍），改深色，不再别名到 accent。
      '--ovia-focus': 'color-mix(in srgb, var(--ovia-ink) 70%, transparent)',
      '--ovia-track-text': 'oklch(0.57 0.13 300)',
      '--ovia-group-neutral': 'oklch(0.68 0.01 80)',
      '--ovia-group-ocean': 'oklch(0.55 0.13 250)',
      '--ovia-group-teal': 'oklch(0.58 0.12 174)',
      '--ovia-group-amber': 'oklch(0.68 0.14 75)',
      '--ovia-group-coral': 'oklch(0.59 0.14 25)',
      '--ovia-group-violet': 'oklch(0.57 0.13 300)',
      '--ovia-group-rose': 'oklch(0.60 0.13 350)',
      '--ovia-group-neutral-soft': 'oklch(0.955 0.004 85)',
      '--ovia-group-ocean-soft': 'oklch(0.955 0.022 250)',
      '--ovia-group-teal-soft': 'oklch(0.955 0.024 174)',
      '--ovia-group-amber-soft': 'oklch(0.958 0.04 75)',
      '--ovia-group-coral-soft': 'oklch(0.955 0.04 28)',
      '--ovia-group-violet-soft': 'oklch(0.955 0.03 300)',
      '--ovia-group-rose-soft': 'oklch(0.955 0.03 330)',
      '--ovia-track-image': 'oklch(0.7 0.13 200)',
      '--ovia-track-video': 'oklch(0.65 0.13 150)',
      '--ovia-snap': 'oklch(0.72 0.18 30)',
      '--ovia-snap-tag': 'oklch(0.45 0.18 30)',
      // 品牌 mark 底色（深底+白笔画 §3.9）。浅色=深底；暗色提亮到能在暗背景上看出方块轮廓（用户拍板）。
      '--ovia-logo-ground': 'oklch(0.22 0.01 80)',
      // 3D 轴向语义色(X/Y/Z)。主题无关——明暗两模式同色（用户拍板：3D 渲染色不动）。
      '--ovia-axis-x': '#ef4444',
      '--ovia-axis-y': '#16a34a',
      '--ovia-axis-z': '#3b82f6',
      // 导演台时间轴片段 / 关键帧色（主题无关——与 3D 轴向色同理：路径 sky-600 / 特写 rose-600 / 动作 emerald-700 / 姿态 amber-700 / 视线 indigo-700，
      // 关键帧 路径 sky-400 / 骨骼 amber-400 / 激活 red-500，路径激活边 cyan-400）
      '--ovia-clip-path': '#0084d1',
      '--ovia-clip-closeup': '#ec003f',
      '--ovia-clip-action': '#007a55',
      '--ovia-clip-pose': '#bb4d00',
      '--ovia-clip-lookat': '#432dd7',
      // 片段状态配色：保留 OKLCH 原值，文字/选中白不随主题反转。
      '--ovia-clip-path-hover': 'oklch(68.5% .169 237.323)',
      '--ovia-clip-path-text': 'oklch(97.7% .013 236.62)',
      '--ovia-clip-closeup-hover': 'oklch(64.5% .246 16.439)',
      '--ovia-clip-closeup-text': 'oklch(96.9% .015 12.422)',
      '--ovia-clip-action-hover': 'oklch(59.6% .145 163.225)',
      '--ovia-clip-action-text': 'oklch(95% .052 163.051)',
      '--ovia-clip-pose-hover': 'oklch(66.6% .179 58.318)',
      '--ovia-clip-pose-text': 'oklch(96.2% .059 95.617)',
      '--ovia-clip-lookat-hover': 'oklch(51.1% .262 276.966)',
      '--ovia-clip-lookat-text': 'oklch(93% .034 272.788)',
      '--ovia-clip-path-active-text': 'oklch(98.4% .019 200.873)',
      '--ovia-clip-selected': '#ffffff',
      '--ovia-key-path': '#00bcff',
      '--ovia-key-bone': '#ffb900',
      '--ovia-key-active': '#fb2c36',
      '--ovia-clip-path-active': '#00d3f2',
      // 媒体浮层（图上 scrim / 徽章 / 底部标题渐变）。此前仅存于未加载的 ovia-tokens.css → 运行时 undefined，
      // 现补进真源（live = 本 addBase），消费点：提示词库/技能库/库页 scrim、引导旅途背景。
      '--ovia-scrim': 'oklch(0.2 0.01 80 / 0.42)',
      // 图上徽章/标题遮罩承载白字，压在任意亮度媒体上（暗色卡底常是白衬衫等亮区）——opacity 提到稳定托住白字。
      // 2026-09-01 用户反馈「徽标黑底黑字 / 标题融背景」；镜像见 src/theme/ovia-tokens.css。
      '--ovia-overlay-chip': 'oklch(0.18 0.01 80 / 0.64)',
      '--ovia-media-ink': 'oklch(1 0 0)',
      '--ovia-overlay-chip-strong': 'oklch(0.16 0.01 80 / 0.82)',
      '--ovia-media-veil': 'oklch(0.12 0.01 80 / 0.74)',
      '--ovia-shadow-sm': '0 1px 2px oklch(0 0 0 / 0.05)',
      '--ovia-shadow-md': '0 1px 2px oklch(0 0 0 / 0.05), 0 8px 28px oklch(0 0 0 / 0.09)',
      '--ovia-shadow-lg': '0 4px 8px oklch(0 0 0 / 0.05), 0 20px 50px oklch(0 0 0 / 0.08)',
      '--ovia-radius-sm': '6px',
      '--ovia-radius': '8px',
      '--ovia-radius-lg': '12px',
      ...OVIA_DURATION_VARS,
      ...OVIA_EASE_VARS,
      '--ovia-font-sans': '"Instrument Sans", -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif',
      '--ovia-font-display': 'var(--ovia-font-sans)',
      '--ovia-font-mono': '"DM Mono", ui-monospace, "SF Mono", Menlo, monospace',
      'color-scheme': 'light',
      // ── 工作区语义层（--workbench-*，设计系统 §2.1 ② 层）。定义在 :root 而非 .workbench-shell：
      // CSS 自定义属性沿 DOM 树继承，作用域定义让 portal 到 body / 挂在 app 根 / 库页的浮层全部
      // 解析失败、静默退回继承色（任务中心、库页确认卡勾勾两度实锤 rgb(201,201,201)），还逼出
      // 「每个 portal 补挂 workbench-shell 类」的桥（Scene3D 全屏/AI 面板/模型弹窗/toast，已删）。
      // 根层定义后解析与挂载点无关，整类根除；再写作用域定义会被 check:tokens 第 6 类当场拦。
      '--workbench-topbar-height': '56px',
      '--workbench-timeline-height': '188px',
      // 预览时间轴：标尺28 + 3×52 + 间距/内距 ≈ 222px，贴合内容高度（上手清单聚光在预览区锚此 var）。
      '--workbench-preview-timeline-height': '222px',
      '--workbench-preview-source-width': '268px',
      // 132px（原 112）：112 减掉 pr-3 后只剩 100，被类型点 + 静音钮 + 计数 chip 占去七成，
      // 「视频轨」被挤成「视…」。标尺/播放头/各行都读这一个 token，改这里就整体对齐。
      '--workbench-timeline-label-width': '132px',
      '--workbench-bg': 'var(--ovia-bg)',
      '--workbench-surface': 'var(--ovia-paper)',
      '--workbench-surface-solid': 'var(--ovia-paper)',
      '--workbench-surface-soft': 'var(--ovia-ink-05)',
      '--workbench-border': 'var(--ovia-line)',
      '--workbench-border-soft': 'var(--ovia-line-soft)',
      '--workbench-border-strong': 'var(--ovia-ink-30)',
      '--workbench-muted': 'var(--ovia-ink-60)',
      '--workbench-muted-soft': 'var(--ovia-ink-40)',
      '--workbench-ink': 'var(--ovia-ink)',
      '--workbench-accent': 'var(--ovia-accent)',
      '--workbench-accent-soft': 'var(--ovia-accent-soft)',
      // ── 工作区状态色：不再各写一份 iOS hex（曾是 #34c759/#ff3b30 与根层 oklch 并行的第二真相源，
      // 两边各自漂移、明暗切换只有一边跟着动）。2026-09-07 起全部指回根层 --ovia-*（P1 加新必删旧）。
      // 全仓 130+ 处 `text-workbench-danger` / `bg-workbench-success-soft` 消费点零改动跟着变。
      '--workbench-success': 'var(--ovia-success)',
      '--workbench-success-soft': 'var(--ovia-success-soft)',
      '--workbench-success-ink': 'var(--ovia-success-ink)',
      '--workbench-danger': 'var(--ovia-danger)',
      '--workbench-danger-soft': 'var(--ovia-danger-soft)',
      '--workbench-danger-ink': 'var(--ovia-danger-ink)',
      '--workbench-warning': 'var(--ovia-warning)',
      '--workbench-warning-soft': 'var(--ovia-warning-soft)',
      '--workbench-warning-ink': 'var(--ovia-warning-ink)',
      '--workbench-video': '#00a886',
      '--workbench-video-soft': 'rgba(0, 168, 134, 0.11)',
      '--workbench-audio': '#8b5cf6',
      '--workbench-audio-soft': 'rgba(139, 92, 246, 0.11)',
      // 文字轨（字幕/标题卡）：紫，与图片轨蓝(accent)、媒体轨青(video)区分。
      '--workbench-text': 'oklch(0.56 0.17 305)',
      '--workbench-text-soft': 'oklch(0.56 0.17 305 / 0.13)',
      '--workbench-hover': 'rgba(60, 60, 67, 0.06)',
      '--workbench-pressed': 'rgba(60, 60, 67, 0.09)',
      '--workbench-overlay': 'rgba(255, 255, 255, 0.82)',
      '--workbench-overlay-strong': 'rgba(255, 255, 255, 0.94)',
      '--workbench-backdrop': 'rgba(29, 29, 31, 0.16)',
      // 顶边高光斜面/内描边：浅色是微妙立体感，暗色必须淡到几乎无——否则白高光在暗底变刺眼白线/白框。
      // 消费点：时间轴顶(TimelinePanel)、片段顶(TimelineClip)、分组框(GroupFrame/generationCanvas.css)。
      '--workbench-bevel': 'rgba(255, 255, 255, 0.7)',
      '--workbench-frame-ring': 'rgba(255, 255, 255, 0.58)',
      '--workbench-veil-chip': 'rgba(255, 255, 255, 0.3)',
      '--workbench-code-bg': '#1d1d1f',
      '--workbench-code-ink': '#f5f5f7',
      '--workbench-radius': 'var(--ovia-radius)',
      '--workbench-shadow-sm': 'var(--ovia-shadow-sm)',
      '--workbench-shadow-md': 'var(--ovia-shadow-md)',
      '--workbench-shadow-pop': 'var(--ovia-shadow-lg)',
      '--workbench-control-size': '32px',
      '--workbench-control-size-sm': '26px',
      '--workbench-control-radius': '7px',
      '--workbench-icon-size': '16px',
      '--workbench-icon-stroke': '2',
      '--canvas-surface-bg': 'var(--workbench-bg)',
      '--tc-spotlight-grid-color': 'rgba(60, 60, 67, 0.22)',
      '--workbench-ai-header-height': '60px',
      '--workbench-ai-composer-min-height': '112px',
      '--workbench-ai-panel-bg': 'var(--workbench-surface)',
      '--workbench-ai-message-bg': 'var(--workbench-surface)',
      '--workbench-ai-user-bg': 'var(--workbench-accent-soft)',
      '--workbench-ai-composer-bg': 'var(--workbench-surface-soft)',
      '--workbench-ai-border': 'var(--workbench-border-soft)',
      '--workbench-ai-border-strong': 'var(--workbench-border)',
      '--workbench-ai-radius': '8px',
      '--workbench-ai-control-radius': '7px',
      '--tc-radius-sharp': '0px',
      '--tc-radius-field': '6px',
      '--tc-radius-panel': '10px',
      '--tc-radius-modal': '14px',
      '--tc-radius-pill': '999px',
      '--tc-space-1': '4px',
      '--tc-space-2': '8px',
      '--tc-space-3': '12px',
      '--tc-space-4': '16px',
      '--tc-space-5': '20px',
      '--tc-space-6': '24px',
      '--tc-font-size-body': '14px',
      '--tc-font-size-body-sm': '13px',
      '--tc-font-size-caption': '12px',
      '--tc-font-size-title': '16px',
      '--handle-hit-outside': '20px',
      '--handle-hit-inside': '8px',
      '--handle-hit-vertical': '18px',
      '--handle-color-image': '#7dd3fc',
      '--handle-color-audio': '#34d399',
      '--handle-color-subtitle': '#facc15',
      '--handle-color-video': '#c084fc',
      '--handle-color-character': '#f472b6',
      '--handle-color-any': '#94a3b8',
      '--handle-surface': 'rgba(4, 7, 18, 0.88)',
      '--handle-border': 'rgba(255, 255, 255, 0.42)',
      '--tc-snap-outline': 'rgba(147, 197, 253, 0.55)',
      '--tc-snap-shadow': '0 0 0 3px rgba(147, 197, 253, 0.7), 0 0 30px rgba(147, 197, 253, 0.35)',
      '--tc-gen-overlay-bg': 'rgba(255, 255, 255, 0.07)',
      '--tc-gen-overlay-border': 'rgba(255, 255, 255, 0.10)',
      '--tc-gen-overlay-sheen': 'rgba(255, 255, 255, 0.28)',
      '--tc-gen-overlay-body-from': 'rgba(0, 0, 0, 0.35)',
      '--tc-gen-overlay-body-to': 'rgba(0, 0, 0, 0.05)',
      '--tc-gen-overlay-text': 'rgba(255, 255, 255, 0.85)',
      '--tc-color-app-bg': '#05070b',
      '--tc-color-app-bg-strong': '#020409',
      '--tc-color-surface': '#0b0f14',
      '--tc-color-surface-raised': '#10161d',
      '--tc-color-surface-subtle': '#131a22',
      '--tc-color-surface-inline': 'rgba(255, 255, 255, 0.035)',
      '--tc-color-surface-inline-weak': 'rgba(255, 255, 255, 0.03)',
      '--tc-color-border-subtle': 'rgba(226, 232, 240, 0.08)',
      '--tc-color-border-strong': 'rgba(125, 211, 252, 0.24)',
      '--tc-color-text-primary': '#edf3ff',
      '--tc-color-text-secondary': '#aab7ca',
      '--tc-color-text-tertiary': '#73839a',
      '--tc-color-accent-blue': '#60a5fa',
      '--tc-color-accent-cyan': '#22d3ee',
      '--tc-color-success': 'var(--ovia-success)',
      '--tc-color-warning': 'var(--ovia-warning)',
      '--tc-color-danger': 'var(--ovia-danger)',
      '--tc-color-info': 'var(--ovia-info-ink)',
    },
    ':root[data-mantine-color-scheme="light"]': {
      '--handle-color-image': '#2563eb',
      '--handle-color-audio': '#0d9488',
      '--handle-color-subtitle': '#ca8a04',
      '--handle-color-video': '#7c3aed',
      '--handle-color-character': '#db2777',
      '--handle-color-any': '#475569',
      '--handle-surface': 'rgba(255, 255, 255, 0.96)',
      '--handle-border': 'rgba(15, 23, 42, 0.2)',
      '--tc-snap-outline': 'rgba(37, 99, 235, 0.22)',
      '--tc-snap-shadow': '0 0 0 3px rgba(37, 99, 235, 0.18), 0 0 26px rgba(37, 99, 235, 0.12)',
      '--tc-gen-overlay-bg': 'rgba(15, 23, 42, 0.05)',
      '--tc-gen-overlay-border': 'rgba(15, 23, 42, 0.10)',
      '--tc-gen-overlay-sheen': 'rgba(15, 23, 42, 0.10)',
      '--tc-gen-overlay-body-from': 'rgba(255, 255, 255, 0.85)',
      '--tc-gen-overlay-body-to': 'rgba(255, 255, 255, 0.35)',
      '--tc-gen-overlay-text': 'rgba(15, 23, 42, 0.72)',
    },
    // ── 深色主题（暖灰 oklch，与浅色同色相、低明度反转）。token-only → 翻这一组即翻全局。
    //    3D 轴色(--ovia-axis-*)刻意不覆盖：主题无关的渲染语义色，明暗同色（用户拍板）。
    ':root[data-mantine-color-scheme="dark"]': {
      'color-scheme': 'dark',
      '--ovia-bg': '#1a1614',
      '--ovia-paper': '#292421',
      '--ovia-ink': '#f4f4ed',
      '--ovia-ink-80': '#dad6cf',
      '--ovia-ink-60': '#beb9b2',
      // 中低档比浅色对应位整体抬一档：暗底下次级文字/占位/边框/斜纹对比不足（用户反馈+设计审），
      // 只抬 40 及以下（60 以上主文字已够，避免矫枉过正）。
      '--ovia-ink-40': '#aaa49d',
      '--ovia-ink-30': '#857d75',
      '--ovia-ink-20': '#514a44',
      '--ovia-ink-10': '#38312d',
      '--ovia-ink-05': '#302a26',
      '--ovia-chrome': '#1a1614',
      '--ovia-line': '#433c37',
      '--ovia-line-soft': '#38322d',
      '--ovia-accent': '#e3a47b',
      // 暗底下 soft 混合比要更高，否则选中高亮(侧栏行/节点选中/上手步骤)几乎看不出（浅色 12% 够、暗色压没）。
      // in srgb 的原因见浅色块同名 token 处（暗色 paper h=80，走 oklch 会把选中态混成橄榄绿）。
      '--ovia-accent-soft': 'color-mix(in srgb, var(--ovia-accent) 14%, var(--ovia-paper))',
      // ── 根层语义状态色（暗色）。约束与浅色块同（见那里的长注）：base 亮度平台对齐 accent 的 0.70，
      // 彩度 ≤ 0.13，-ink 字色档提到 L0.82（浅色是压到 0.45）。
      // soft/edge 在暗色**必须另写一档**（不能靠 alpha 自动翻）——浅色那档是 L≈0.96 的近白底，
      // 直接拿到暗色上是刺眼的白块。暗色底走低亮度路线：soft L≈0.295–0.30 / C≤0.048，
      // edge L≈0.395–0.40。实测参照 Geist/Primer 暗色 chip 底 L≈0.29、C≤0.05。
      '--ovia-danger': '#ededed',
      '--ovia-danger-ink': '#fafafa',
      '--ovia-danger-soft': '#303030',
      '--ovia-danger-edge': '#848484',
      '--ovia-warning': '#cccccc',
      '--ovia-warning-ink': '#e0e0e0',
      '--ovia-warning-soft': '#2b2b2b',
      '--ovia-warning-edge': '#707070',
      '--ovia-success': '#d6d6d6',
      '--ovia-success-ink': '#e9e9e9',
      '--ovia-success-soft': '#292929',
      '--ovia-success-edge': '#686868',
      '--ovia-info-ink': '#d2d2d2',
      '--ovia-info-soft': '#292929',
      // 暗底上深色（浅 ink）环要比亮色更实一点才看得清。
      '--ovia-focus': 'color-mix(in srgb, var(--ovia-ink) 85%, transparent)',
      // 时间轴三轨：暗底提亮以保持可辨（fork 未覆盖，本次补）。
      '--ovia-track-text': 'oklch(0.75 0.15 305)',
      '--ovia-group-neutral': 'oklch(0.62 0.006 85)',
      '--ovia-group-ocean': 'oklch(0.70 0.13 250)',
      '--ovia-group-teal': 'oklch(0.72 0.12 174)',
      '--ovia-group-amber': 'oklch(0.78 0.14 75)',
      '--ovia-group-coral': 'oklch(0.72 0.14 25)',
      '--ovia-group-violet': 'oklch(0.70 0.13 300)',
      '--ovia-group-rose': 'oklch(0.73 0.13 350)',
      '--ovia-group-neutral-soft': 'oklch(0.30 0.005 85)',
      '--ovia-group-ocean-soft': 'oklch(0.30 0.04 250)',
      '--ovia-group-teal-soft': 'oklch(0.30 0.035 174)',
      '--ovia-group-amber-soft': 'oklch(0.32 0.05 75)',
      '--ovia-group-coral-soft': 'oklch(0.31 0.055 28)',
      '--ovia-group-violet-soft': 'oklch(0.30 0.04 300)',
      '--ovia-group-rose-soft': 'oklch(0.31 0.045 330)',
      '--ovia-track-image': 'oklch(0.72 0.13 200)',
      '--ovia-track-video': 'oklch(0.70 0.13 150)',
      '--ovia-snap': 'oklch(0.78 0.18 30)',
      '--ovia-snap-tag': 'oklch(0.62 0.18 30)',
      '--ovia-logo-ground': 'oklch(0.30 0.01 80)',
      '--ovia-scrim': 'oklch(0.08 0.004 80 / 0.58)',
      // 媒体浮层在暗色主题下同样承载白字，且卡底媒体可能是亮区——opacity 提到托得住白字（镜像见 ovia-tokens.css）。
      '--ovia-overlay-chip': 'oklch(0.06 0.004 80 / 0.78)',
      '--ovia-overlay-chip-strong': 'oklch(0.05 0.004 80 / 0.88)',
      '--ovia-media-veil': 'oklch(0.05 0.004 80 / 0.86)',
      '--ovia-shadow-sm': '0 1px 2px oklch(0 0 0 / 0.4)',
      '--ovia-shadow-md': '0 1px 2px oklch(0 0 0 / 0.4), 0 8px 28px oklch(0 0 0 / 0.5)',
      '--ovia-shadow-lg': '0 4px 10px oklch(0 0 0 / 0.30), 0 24px 64px oklch(0 0 0 / 0.40)',
      // ── 工作区语义层深色覆盖：只重定义「硬编码字面值」那些（success/danger/video/text/hover/
      // pressed/overlay/backdrop/code/bevel/spotlight-grid）；其余派生自 --ovia-* → 随上方自动翻。
      // （audio 刻意无深色覆盖：明暗同色，沿用收口前行为。）
      // 状态色（success/danger/warning）不再在此重定义：浅色块已让它们指向 --ovia-*，
      // 而 --ovia-* 自己在本块翻暗 → 工作区层自动跟着翻（P1：一份定义，不是两份）。
      '--workbench-video': '#35d0b0',
      '--workbench-video-soft': 'rgba(53, 208, 176, 0.16)',
      '--workbench-text': 'oklch(0.75 0.15 305)',
      '--workbench-text-soft': 'oklch(0.75 0.15 305 / 0.17)',
      '--workbench-hover': 'oklch(1 0 0 / 0.055)',
      '--workbench-pressed': 'oklch(1 0 0 / 0.085)',
      '--workbench-overlay': 'oklch(0.24 0.007 80 / 0.86)',
      '--workbench-overlay-strong': 'oklch(0.24 0.007 80 / 0.96)',
      '--workbench-backdrop': 'oklch(0.06 0.004 80 / 0.56)',
      '--workbench-code-bg': 'oklch(0.15 0.006 80)',
      '--workbench-code-ink': 'var(--ovia-ink)',
      '--tc-spotlight-grid-color': 'rgba(255, 255, 255, 0.18)',
      // 高光斜面/内描边在暗底淡到几乎无（治时间轴顶白线那一类）。
      '--workbench-bevel': 'rgba(255, 255, 255, 0.05)',
      '--workbench-frame-ring': 'rgba(255, 255, 255, 0.08)',
      '--workbench-veil-chip': 'rgba(255, 255, 255, 0.12)',
    },
    '*': {
      'box-sizing': 'border-box',
      'scrollbar-width': 'thin',
      'scrollbar-color': 'color-mix(in srgb, var(--ovia-ink) 24%, transparent) transparent',
    },
    '*::-webkit-scrollbar': {
      width: '6px',
      height: '6px',
    },
    '*::-webkit-scrollbar-track': {
      background: 'transparent',
    },
    '*::-webkit-scrollbar-thumb': {
      background: 'color-mix(in srgb, var(--ovia-ink) 24%, transparent)',
      'border-radius': '999px',
    },
    '*::-webkit-scrollbar-thumb:hover': {
      background: 'color-mix(in srgb, var(--ovia-ink) 38%, transparent)',
    },
    '*::-webkit-scrollbar-corner': {
      background: 'transparent',
    },
    // The base owns focus for portals and future controls too; no per-composer patch.
    ':root :focus': { outline: 'none' },
    [`:root :focus-visible:not(${textFocusControl})`]: {
      outline: '2px solid var(--ovia-focus)',
      'outline-offset': '2px',
    },
    // Preserve border widths/layout and error colors. Borderless inner fields pass
    // the indication to their direct or nearest bordered container, including editors.
    [`:root ${validTextFocus}, :root :not([aria-invalid="true"], [data-error]):has(> ${validTextFocus}), :root .border:has(${validTextFocus}[contenteditable]):not(:has(.border ${validTextFocus}[contenteditable])):not([aria-invalid="true"], [data-error], .border-workbench-danger, .border-ovia-danger)`]: {
      'border-color': 'var(--ovia-ink-40)',
    },
    'html, body, #root': {
      width: '100%',
      height: '100%',
      background: 'var(--ovia-bg)',
    },
    'html, body': {
      'overscroll-behavior': 'none',
      overflow: 'hidden',
      'scrollbar-gutter': 'auto',
    },
    body: {
      margin: '0',
      'min-height': '100%',
      'font-family': 'var(--ovia-font-sans)',
      background: 'var(--ovia-bg)',
      color: 'var(--ovia-ink)',
    },
    '#root': {
      position: 'relative',
      isolation: 'isolate',
    },
    '#root::before': {
      content: "''",
      position: 'absolute',
      inset: '0',
      'pointer-events': 'none',
      'background-image':
        'linear-gradient(120deg, rgba(255,255,255,0.026) 1px, transparent 1px), linear-gradient(0deg, rgba(255,255,255,0.026) 1px, transparent 1px)',
      'background-size': '60px 60px',
      opacity: '0.08',
      'z-index': '-1',
    },
    ':root[data-mantine-color-scheme="light"] #root::before': {
      opacity: '0.08',
    },
    '.ovia-loading-mark': {
      background: 'conic-gradient(from 35deg, transparent, currentColor)',
      'mask-image': 'radial-gradient(closest-side, transparent 68%, black 72%)',
    },
    '.mantine-Tooltip-tooltip': {
      'white-space': 'nowrap !important',
      'word-break': 'normal !important',
      'overflow-wrap': 'normal !important',
      'max-width': 'min(80vw, 520px)',
      overflow: 'hidden',
      'text-overflow': 'ellipsis',
    },
    '.tc-panel-card .mantine-Paper-root[data-with-border], .tc-panel-card .mantine-Card-root[data-with-border], .mantine-Paper-root[data-with-border] .mantine-Paper-root[data-with-border], .mantine-Paper-root[data-with-border] .mantine-Card-root[data-with-border], .mantine-Card-root[data-with-border] .mantine-Paper-root[data-with-border], .mantine-Card-root[data-with-border] .mantine-Card-root[data-with-border]': {
      'border-radius': '0 !important',
      'border-color': 'transparent !important',
      'box-shadow': 'none !important',
      background: 'var(--tc-color-surface-inline) !important',
    },
    '.mantine-Button-root[data-variant="subtle"]': {
      background: 'transparent !important',
    },
    '.asset-panel-shell .mantine-Button-root': {
      'min-height': '22px',
      'padding-inline': '8px',
    },
    '.asset-panel-shell .mantine-ActionIcon-root': {
      width: '22px',
      'min-width': '22px',
      height: '22px',
    },
    '.asset-panel-shell .mantine-SegmentedControl-root': {
      'min-height': '22px',
    },
    '.asset-panel-shell .mantine-SegmentedControl-label': {
      'min-height': '20px',
      'padding-inline': '7px',
    },
    '.asset-panel-shell .mantine-Tabs-tab': {
      'min-height': '24px',
      padding: '0 8px',
    },
    '.asset-panel-shell .mantine-Badge-root': {
      'min-height': '16px',
      'padding-inline': '6px',
    },
    '.asset-panel-shell .mantine-Input-input, .asset-panel-shell .mantine-Select-input': {
      'min-height': '24px',
      'padding-inline': '8px',
    },
    '.ai-character-library-root .mantine-ActionIcon-root, .ai-character-library-detail-root .mantine-ActionIcon-root': {
      width: '24px',
      'min-width': '24px',
      height: '24px',
    },
    '.ai-character-library-root .mantine-Input-input, .ai-character-library-detail-root .mantine-Input-input': {
      'min-height': '24px',
    },
    ':root[data-mantine-color-scheme="light"] .mantine-Button-root[data-variant="outline"]': {
      border: 'none !important',
      background: 'rgba(59, 130, 246, 0.06) !important',
      'box-shadow': '0 10px 20px rgba(15, 23, 42, 0.08)',
    },
    ':root[data-mantine-color-scheme="light"] .mantine-Button-root[data-variant="outline"]:hover': {
      border: 'none !important',
      background: 'rgba(59, 130, 246, 0.12) !important',
    },
    ':root[data-mantine-color-scheme="light"] .mantine-Paper-root[data-with-border]:not(.template-panel-shell):not(.template-panel-card):not(.template-space):not(.template-detail)': {
      border: 'none !important',
      'box-shadow': '0 15px 40px rgba(15, 23, 42, 0.08)',
    },
    ':root[data-mantine-color-scheme="light"] [data-ux-panel]': {
      'scrollbar-width': 'thin',
      'scrollbar-color': 'color-mix(in srgb, var(--ovia-ink) 25%, transparent) transparent',
    },
    ':root[data-mantine-color-scheme="light"] [data-ux-panel] *::-webkit-scrollbar': {
      width: '6px',
      height: '6px',
    },
    ':root[data-mantine-color-scheme="light"] [data-ux-panel] *::-webkit-scrollbar-thumb': {
      background: 'rgba(15, 23, 42, 0.2)',
      'border-radius': '8px',
    },
    ':root[data-mantine-color-scheme="light"] [data-ux-panel] *::-webkit-scrollbar-thumb:hover': {
      background: 'rgba(15, 23, 42, 0.35)',
    },
    ':root[data-mantine-color-scheme="light"] [data-ux-panel] *::-webkit-scrollbar-track': {
      background: 'transparent',
    },
    '[data-compact="true"] .mantine-Button-root': {
      padding: '4px 8px !important',
    },
    '[data-compact="true"] .mantine-NumberInput-input, [data-compact="true"] .mantine-TextInput-input, [data-compact="true"] textarea': {
      padding: '6px 8px !important',
    },
    '[data-compact="true"] .mantine-Stack-root': {
      gap: '6px !important',
    },
    '[data-compact="true"] .mantine-Group-root': {
      gap: '6px !important',
    },
    '.workbench-editor__scroll > div': {
      'min-height': '100%',
      display: 'flex',
    },
    '.workbench-editor__scroll .ProseMirror, .workbench-editor__scroll .tiptap': {
      'min-height': '100%',
      width: '100%',
      'box-sizing': 'border-box',
    },
    '.workbench-editor__scroll, .workbench-creation-ai__messages': {
      'scrollbar-color': 'transparent transparent',
      'scrollbar-width': 'thin',
    },
    '.workbench-editor__scroll:hover, .workbench-editor__scroll:focus-within, .workbench-editor__scroll.workbench-scrollbar-visible, .workbench-creation-ai__messages:hover, .workbench-creation-ai__messages:focus-within, .workbench-creation-ai__messages.workbench-scrollbar-visible': {
      'scrollbar-color': 'color-mix(in srgb, var(--ovia-ink) 22%, transparent) transparent',
    },
    '.workbench-editor__scroll::-webkit-scrollbar, .workbench-creation-ai__messages::-webkit-scrollbar': {
      width: '0',
      height: '0',
    },
    '.workbench-editor__scroll:hover::-webkit-scrollbar, .workbench-editor__scroll:focus-within::-webkit-scrollbar, .workbench-editor__scroll.workbench-scrollbar-visible::-webkit-scrollbar, .workbench-creation-ai__messages:hover::-webkit-scrollbar, .workbench-creation-ai__messages:focus-within::-webkit-scrollbar, .workbench-creation-ai__messages.workbench-scrollbar-visible::-webkit-scrollbar': {
      width: '6px',
      height: '6px',
    },
    '.workbench-editor__scroll::-webkit-scrollbar-track, .workbench-creation-ai__messages::-webkit-scrollbar-track': {
      background: 'transparent',
    },
    '.workbench-editor__scroll::-webkit-scrollbar-thumb, .workbench-creation-ai__messages::-webkit-scrollbar-thumb': {
      'border-radius': '999px',
      background: 'transparent',
    },
    '.workbench-editor__scroll:hover::-webkit-scrollbar-thumb, .workbench-editor__scroll:focus-within::-webkit-scrollbar-thumb, .workbench-editor__scroll.workbench-scrollbar-visible::-webkit-scrollbar-thumb, .workbench-creation-ai__messages:hover::-webkit-scrollbar-thumb, .workbench-creation-ai__messages:focus-within::-webkit-scrollbar-thumb, .workbench-creation-ai__messages.workbench-scrollbar-visible::-webkit-scrollbar-thumb': {
      background: 'color-mix(in srgb, var(--ovia-ink) 18%, transparent)',
    },
  })
  addBase({
    '@media (prefers-reduced-motion: reduce)': {
      ':root': Object.fromEntries(Object.keys(OVIA_DURATION_VARS).map((key) => [key, '0ms'])),
      '.animate-spin, .animate-pulse, .animate-remove-bg-pulse, .animate-remove-bg-pulse-slow': {
        animation: 'none !important',
        opacity: '0.65',
      },
    },
  })
})

export default {
  /**
   * 扫 `.ts` 和 `.tsx` 两种后缀。**别只扫 `.tsx`**：类名字符串住在哪个后缀里，
   * 是 R9 分层的结果（纯换算函数该从壳里搬出去，搬出去就落进 `.ts`），
   * 和「这段类名要不要生成」毫无关系。只扫 `.tsx` 会把这两件事绑死——纯函数一搬进
   * `.ts`，它拼出来的类当场不再生成，而且**完全静默**：不报错、不警告，只是那几条 CSS
   * 不存在，界面掉回默认排版（2026-09-06 实测：`residentItemClassName` 一搬进
   * `resident/residentShellDisplay.ts`，用户气泡的 `ml-auto` / `max-w-[86%]` 当场消失，
   * 从右侧小卡片变成整行通栏）。防线建在构建层（R28）：让扫描面覆盖真实的类名来源，
   * 就不需要门岗去禁止搬函数，也不需要人记住这条。
   * 排除项与 `.tsx` 一一对齐——测试/规格/类型声明/第三方源码里出现的类名不是产品用的类名。
   * 守住这条不再退回去的是 `scripts/build-tailwind.test.ts`（真跑一次 Tailwind，断言只在 `.ts`
   * 出现的哨兵类进了 CSS）。全仓 4 处历史失效的盘点见
   * `docs/lessons/tailwind-content-ts-classnames-silently-dropped.md`。
   */
  content: [
    './node_modules/streamdown/dist/*.js',
    './node_modules/@streamdown/code/dist/*.js',
    './index.html',
    './src/**/*.tsx',
    // 纯 .ts 也扫：片段配色（director/timeline/clipTone.ts）这类「类名住在零 React 的 .ts 里」的写法不扫就静默透明（2026-09-02 栽过）
    './src/**/*.ts',
    '!./src/**/*.test.tsx',
    '!./src/**/*.test.ts',
    '!./src/**/*.spec.tsx',
    '!./src/**/*.test.ts',
    '!./src/**/*.spec.ts',
    '!./src/**/*.d.ts',
    '!./src/vendor/**',
  ],
  safelist: [
    ...Object.keys(OVIA_DURATION_VARS).map(key => key.replace('--ovia-duration-', 'duration-ovia-')),
    'mantine-Tooltip-tooltip',
    'tc-panel-card',
    'mantine-Paper-root',
    'mantine-Card-root',
    'mantine-Button-root',
    'asset-panel-shell',
    'mantine-ActionIcon-root',
    'mantine-SegmentedControl-root',
    'mantine-SegmentedControl-label',
    'mantine-Tabs-tab',
    'mantine-Badge-root',
    'mantine-Input-input',
    'mantine-Select-input',
    'ai-character-library-root',
    'ai-character-library-detail-root',
    'mantine-NumberInput-input',
    'mantine-TextInput-input',
    'mantine-Stack-root',
    'mantine-Group-root',
  ],
  darkMode: ['selector', '[data-mantine-color-scheme="dark"]'],
  theme: {
    extend: {
      colors: {
        // 旧 --tc-color-* 暗色层已删(§14.1)+ 4 个过渡键的最后消费者(PanoramaViewer/dead surfaces)
        // 已收口到 --ovia-* 类，过渡键随之删净。新增颜色一律进 ovia-tokens.css 的 --ovia-*，
        // 映射必须走 tokenColor()（文件顶部）——否则 `/85` 类透明度类被 JIT 静默丢弃（Issue #32 根因）。
        ovia: {
          bg: tokenColor('--ovia-bg'),
          paper: tokenColor('--ovia-paper'),
          'media-ink': tokenColor('--ovia-media-ink'),
          ink: tokenColor('--ovia-ink'),
          'ink-80': tokenColor('--ovia-ink-80'),
          'ink-60': tokenColor('--ovia-ink-60'),
          'ink-40': tokenColor('--ovia-ink-40'),
          'ink-30': tokenColor('--ovia-ink-30'),
          'ink-20': tokenColor('--ovia-ink-20'),
          'ink-10': tokenColor('--ovia-ink-10'),
          'ink-05': tokenColor('--ovia-ink-05'),
          chrome: tokenColor('--ovia-chrome'),
          line: tokenColor('--ovia-line'),
          'line-soft': tokenColor('--ovia-line-soft'),
          accent: tokenColor('--ovia-accent'),
          'accent-soft': tokenColor('--ovia-accent-soft'),
          // 四语义 × 四档（base / -ink 字色 / -soft 底 / -edge 边）。-ink 是承载小字时的必需档：
          // base 压在自己的 18% soft 底上只有 3.0–4.5 对比，够不到 WCAG 小字的 4.5（详见 addBase 长注）。
          // P4 S5 旧注保留：此前 --ovia-warning 有 CSS 变量但无 Tailwind 映射、--ovia-success 根本不存在
          // → text-ovia-success 静默失色。现在四档全部有出口，portal/画布层都解析得到。
          danger: tokenColor('--ovia-danger'),
          'danger-ink': tokenColor('--ovia-danger-ink'),
          'danger-soft': tokenColor('--ovia-danger-soft'),
          'danger-edge': tokenColor('--ovia-danger-edge'),
          warning: tokenColor('--ovia-warning'),
          'warning-ink': tokenColor('--ovia-warning-ink'),
          'warning-soft': tokenColor('--ovia-warning-soft'),
          'warning-edge': tokenColor('--ovia-warning-edge'),
          success: tokenColor('--ovia-success'),
          'clip-path': tokenColor('--ovia-clip-path'),
          'clip-closeup': tokenColor('--ovia-clip-closeup'),
          'clip-action': tokenColor('--ovia-clip-action'),
          'clip-pose': tokenColor('--ovia-clip-pose'),
          'clip-lookat': tokenColor('--ovia-clip-lookat'),
          'clip-path-hover': tokenColor('--ovia-clip-path-hover'),
          'clip-path-text': tokenColor('--ovia-clip-path-text'),
          'clip-closeup-hover': tokenColor('--ovia-clip-closeup-hover'),
          'clip-closeup-text': tokenColor('--ovia-clip-closeup-text'),
          'clip-action-hover': tokenColor('--ovia-clip-action-hover'),
          'clip-action-text': tokenColor('--ovia-clip-action-text'),
          'clip-pose-hover': tokenColor('--ovia-clip-pose-hover'),
          'clip-pose-text': tokenColor('--ovia-clip-pose-text'),
          'clip-lookat-hover': tokenColor('--ovia-clip-lookat-hover'),
          'clip-lookat-text': tokenColor('--ovia-clip-lookat-text'),
          'clip-path-active-text': tokenColor('--ovia-clip-path-active-text'),
          'clip-selected': tokenColor('--ovia-clip-selected'),
          'key-path': tokenColor('--ovia-key-path'),
          'key-bone': tokenColor('--ovia-key-bone'),
          'key-active': tokenColor('--ovia-key-active'),
          'clip-path-active': tokenColor('--ovia-clip-path-active'),
          'success-ink': tokenColor('--ovia-success-ink'),
          'success-soft': tokenColor('--ovia-success-soft'),
          'success-edge': tokenColor('--ovia-success-edge'),
          'info-ink': tokenColor('--ovia-info-ink'),
          'info-soft': tokenColor('--ovia-info-soft'),
          'group-neutral': tokenColor('--ovia-group-neutral'),
          'group-ocean': tokenColor('--ovia-group-ocean'),
          'group-teal': tokenColor('--ovia-group-teal'),
          'group-amber': tokenColor('--ovia-group-amber'),
          'group-coral': tokenColor('--ovia-group-coral'),
          'group-violet': tokenColor('--ovia-group-violet'),
          'group-rose': tokenColor('--ovia-group-rose'),
          'group-neutral-soft': tokenColor('--ovia-group-neutral-soft'),
          'group-ocean-soft': tokenColor('--ovia-group-ocean-soft'),
          'group-teal-soft': tokenColor('--ovia-group-teal-soft'),
          'group-amber-soft': tokenColor('--ovia-group-amber-soft'),
          'group-coral-soft': tokenColor('--ovia-group-coral-soft'),
          'group-violet-soft': tokenColor('--ovia-group-violet-soft'),
          'group-rose-soft': tokenColor('--ovia-group-rose-soft'),
          // 时间轴三轨语义色。变量早在上方 addBase，但一直没映射进 theme —— `bg-ovia-track-video` 静默无
          // 底色，另两处只能退回 `bg-[var(--ovia-track-video)]` 任意值逃生口。补映射后两者一起收口。
          'track-text': tokenColor('--ovia-track-text'),
          'track-image': tokenColor('--ovia-track-image'),
          'track-video': tokenColor('--ovia-track-video'),
          scrim: tokenColor('--ovia-scrim'),
          'overlay-chip': tokenColor('--ovia-overlay-chip'),
          'overlay-chip-strong': tokenColor('--ovia-overlay-chip-strong'),
          'media-veil': tokenColor('--ovia-media-veil'),
        },
        workbench: {
          bg: tokenColor('--workbench-bg'),
          surface: tokenColor('--workbench-surface'),
          'surface-solid': tokenColor('--workbench-surface-solid'),
          'surface-soft': tokenColor('--workbench-surface-soft'),
          border: tokenColor('--workbench-border'),
          'border-soft': tokenColor('--workbench-border-soft'),
          'border-strong': tokenColor('--workbench-border-strong'),
          ink: tokenColor('--workbench-ink'),
          muted: tokenColor('--workbench-muted'),
          'muted-soft': tokenColor('--workbench-muted-soft'),
          accent: tokenColor('--workbench-accent'),
          'accent-soft': tokenColor('--workbench-accent-soft'),
          success: tokenColor('--workbench-success'),
          'success-soft': tokenColor('--workbench-success-soft'),
          // --workbench-success-ink 明暗两套值一直都在（明 #248a3d / 暗 #7ee8aa），漏的只是这行映射 →
          // 全 App 10 处「已完成」绿字/绿勾（常驻卡、助手时间轴、生成节点、任务卡）静默掉回继承色。
          'success-ink': tokenColor('--workbench-success-ink'),
          danger: tokenColor('--workbench-danger'),
          'danger-soft': tokenColor('--workbench-danger-soft'),
          'danger-ink': tokenColor('--workbench-danger-ink'),
          warning: tokenColor('--workbench-warning'),
          'warning-soft': tokenColor('--workbench-warning-soft'),
          'warning-ink': tokenColor('--workbench-warning-ink'),
          // 时间轴媒体三轨（视频青 / 音频紫 / 文字紫）。video 有类名消费者（ClipNode 时间轴段）；
          // audio/text 目前只被 `bg-[var(--workbench-audio)]` 一类任意值消费，一并映射以免同族再漏。
          video: tokenColor('--workbench-video'),
          'video-soft': tokenColor('--workbench-video-soft'),
          audio: tokenColor('--workbench-audio'),
          'audio-soft': tokenColor('--workbench-audio-soft'),
          text: tokenColor('--workbench-text'),
          'text-soft': tokenColor('--workbench-text-soft'),
          hover: tokenColor('--workbench-hover'),
          pressed: tokenColor('--workbench-pressed'),
          overlay: tokenColor('--workbench-overlay'),
          backdrop: tokenColor('--workbench-backdrop'),
          'code-bg': tokenColor('--workbench-code-bg'),
          'code-ink': tokenColor('--workbench-code-ink'),
        },
      },
      borderRadius: {
        // 旧 --tc-radius-* 已删(§14.1)；恢复为字面值（与 oviaTheme.ts oviaDesignTokens.radius 一致）。
        sharp: '0px',
        field: '6px',
        panel: '8px',
        modal: '12px',
        pill: '999px',
        ovia: 'var(--ovia-radius)',
        'ovia-sm': 'var(--ovia-radius-sm)',
        'ovia-lg': 'var(--ovia-radius-lg)',
        workbench: 'var(--workbench-radius)',
        'workbench-control': 'var(--workbench-control-radius)',
      },
      fontSize: {
        // 旧 --tc-font-size-* 已删(§14.1)；恢复为字面值（与 oviaTheme.ts oviaDesignTokens.fontSize 一致）。
        // 仅 font-size、不带 line-height，与原 --tc-* 行为一致，避免改动既有布局。
        micro: '11px',
        body: '14px',
        'body-sm': '13px',
        caption: '12px',
        title: '16px',
        h2: '20px',
        h1: '24px',
        display: '28px',
      },
      fontFamily: {
        'ovia-sans': 'var(--ovia-font-sans)',
        'ovia-display': 'var(--ovia-font-display)',
        'ovia-mono': 'var(--ovia-font-mono)',
      },
      boxShadow: {
        'ovia-sm': 'var(--ovia-shadow-sm)',
        'ovia-md': 'var(--ovia-shadow-md)',
        'ovia-lg': 'var(--ovia-shadow-lg)',
        'workbench-sm': 'var(--workbench-shadow-sm)',
        'workbench-md': 'var(--workbench-shadow-md)',
        'workbench-pop': 'var(--workbench-shadow-pop)',
      },
      keyframes: {
        'ovia-fade': { from: { opacity: '0' }, to: { opacity: '1' } },
        'ovia-panel-pop': {
          from: { opacity: '0', transform: 'translateY(-4px) scale(0.985)' },
          to: { opacity: '1', transform: 'none' },
        },
        // 局部图像操作（抠背景/局部重绘）待处理时的呼吸。原先手写在 src/styles/index.css，
        // 靠「index.css 是 tailwind 入口、原样透传」才出现在产物里——keyframes 有两个家。
        // 收进这里当唯一真相源；Tailwind 只在有 animation utility 引用时才吐 @keyframes，
        // 所以下面 animation 里必须同时登记（1.2s / 1.5s 两个既有时长各一条）。
        'remove-bg-pulse': {
          '0%, 100%': { opacity: '0.5' },
          '50%': { opacity: '0.8' },
        },
        // 窗口拉宽跨回窄窗阈值（WindowNarrow 板 agent.collapse-motion）：面板从右侧展回停靠栏（拉窄时收进顶栏入口，不播动画）。
        // 每次跨阈值**只播一次**，减弱动效时由调用处的 motion-safe: 直接换掉。
        'ovia-agent-dock-in': {
          '0%': { transform: 'translateX(24px)', opacity: '0' },
          '100%': { transform: 'none', opacity: '1' },
        },
        // Agent 形象（OviaAgentFace）的动作周期。时长是这个组件的常量，不是全局 token（设计卡
        // docs/plan/2026-10-27-agent-persona.md「实现时的取舍」第 4 条）；减弱动效时组件一律 motion-reduce:animate-none。
        // 在跑时眼睛低头左右扫（±0.8 个形象单位）。
        'ovia-agent-scan': {
          '0%': { transform: 'translateX(calc(var(--ovia-agent-u) * -0.8))' },
          '100%': { transform: 'translateX(calc(var(--ovia-agent-u) * 0.8))' },
        },
        // 刚做完轻跳一下（只跳一次）。
        'ovia-agent-hop': {
          '0%, 100%': { transform: 'translateY(0)' },
          '35%': { transform: 'translateY(calc(var(--ovia-agent-u) * -3))' },
        },
        // 眨一下眼（一次性；约 20 秒一次由组件里的定时器触发，不是无限循环）。
        'ovia-agent-blink': {
          '0%, 100%': { transform: 'scaleY(1)' },
          '50%': { transform: 'scaleY(0.1)' },
        },
      },
      animation: {
        'ovia-fade': 'ovia-fade var(--ovia-duration-normal) var(--ovia-ease-out)',
        'ovia-panel-pop': 'ovia-panel-pop var(--ovia-duration-fast) var(--ovia-ease-out)',
        'remove-bg-pulse': 'remove-bg-pulse 1.2s var(--ovia-ease-in-out) infinite',
        'remove-bg-pulse-slow': 'remove-bg-pulse 1.5s var(--ovia-ease-in-out) infinite',
        'ovia-agent-dock-in': 'ovia-agent-dock-in var(--ovia-duration-normal) var(--ovia-ease-out) 1',
        'ovia-agent-scan': 'ovia-agent-scan 1.4s var(--ovia-ease-in-out) infinite alternate',
        'ovia-agent-hop': 'ovia-agent-hop 700ms var(--ovia-ease-morph) 1',
        'ovia-agent-blink': 'ovia-agent-blink 600ms var(--ovia-ease-in-out) 1',
        'ovia-agent-spin': 'spin 1.1s linear infinite',
      },
      // 层级刻度由 OVIA_OVERLAY_Z_INDEX 派生（见 src/design/overlayLayers.ts）。
      zIndex: OVIA_OVERLAY_Z_INDEX_TAILWIND_SCALE,
      transitionDuration: {
        DEFAULT: 'var(--ovia-duration-micro)',
        ...motionUtilities('--ovia-duration-', OVIA_DURATION_VARS),
      },
      transitionTimingFunction: {
        DEFAULT: 'var(--ovia-ease-out)',
        ...motionUtilities('--ovia-ease-', OVIA_EASE_VARS),
      },
    },
  },
  plugins: [workbenchBasePlugin],
} satisfies Config

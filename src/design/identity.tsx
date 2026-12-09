import brandLogo from './ovia-logo.png'
import brandIcon from '../../build/icon.png'
import { shouldReduceMotion } from './motion'
import React, { type JSX, type CSSProperties, type HTMLAttributes } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '../utils/cn'

type OviaBrandProps = {
  markSize?: number
  wordSize?: number
  className?: string
}

type OviaLogoMarkProps = {
  size?: number
  className?: string
}

export type OviaLoadingMarkProps = {
  /** Hide a decorative spinner when its parent already labels the loading state. */
  decorative?: boolean
  size?: number
  className?: string
  label?: string
}

type OviaAILabelProps = {
  markSize?: number
  wordSize?: number
  className?: string
  suffix?: string
}

type OviaStepperProps = {
  value: 'creation' | 'storyboard' | 'generation' | 'preview'
  onChange: (mode: 'creation' | 'storyboard' | 'generation' | 'preview') => void
  /**
   * 每段后面那格真实进度（10-08 外壳拍板稿：「生成 5/6」「预览 0:26」）。由宿主算好的事实，不在这里猜；
   * 没有就不画（不填 0、不填占位）。
   */
  meta?: Partial<Record<'creation' | 'generation' | 'preview', string>>
  /**
   * 顶栏挤到第 ③ 步时藏起进度数字（OviaEntryTopbar 板 topbar.segment-meta）：只藏显示，悬停 title 照旧带数字。
   * 不传 = 照常画。
   */
  hideMeta?: boolean
}

type OviaWordmarkProps = {
  /** 字号 px；缺省则继承父级 font-size（如放进 h1 用 text-display）。 */
  fontSize?: number
  className?: string
} & HTMLAttributes<HTMLSpanElement>

export function OviaWordmark({ fontSize, className, ...rest }: OviaWordmarkProps): JSX.Element {
  const { t } = useTranslation()
  return (
    <span
      className={cn('ovia-wordmark', 'font-ovia-display font-normal tracking-[-0.02em] leading-none', className)}
      style={fontSize ? { fontSize } : undefined}
      {...rest}
    >
      {t('brand.name')}
    </span>
  )
}

export function OviaBrand({ markSize = 26, className }: OviaBrandProps): JSX.Element {
  const { t } = useTranslation()

  return (
    <div
      className={cn('ovia-brand', 'inline-flex items-center gap-2 shrink-0', className)}
      aria-label={t('brand.name')}
    >
      <img src={brandLogo} height={markSize} alt="" style={{ height: markSize, width: 'auto' }} className="dark:invert" />
    </div>
  )
}

export function OviaLogoMark({ size = 24, className }: OviaLogoMarkProps): JSX.Element {
  return (
    <img
      src={brandIcon}
      width={size}
      height={size}
      alt=""
      className={cn('ovia-logo-mark', 'block shrink-0', className)}
    />
  )
}

/**
 * Agent 形象（Ovia 这个角色）的姿态。四个基本状态 + 「有新消息」变体；状态 → 姿态的映射由宿主做
 * （顶栏 Ovia 入口见 src/ui/app-shell/shell/oviaEntryLook.ts），这里只画。「等你确认」不是一副脸：
 * 入口那颗浅橙胶囊 / 角标由宿主自己画（OviaEntryTopbar 板，2026-11-22）。
 * 拍板：docs/design/boards/2026-10-27-agent-persona/（G · 去框：logo 同一块底色、同一个圆角比例的形 + 两只眼）。
 */
export type OviaAgentPose = 'idle' | 'unread' | 'running' | 'done' | 'failed'

type OviaAgentFaceProps = {
  pose?: OviaAgentPose
  /**
   * live = 活形象（开合移交舞台：收起时在顶栏 ShellOviaEntry 值班，打开时坐镇 AgentPanelV4Panel 头部）：
   *   28 个形象单位的方舞台贴在宿主右缘，状态之间连续形变、眨眼、在跑转弧；
   * mark = 静态脸：填满 size×size 的方框，空闲那一副长相，没有任何动效、没有状态。
   */
  variant?: 'live' | 'mark'
  /** live：舞台边长（默认 26 = 顶栏入口的脸）；mark：方框边长（默认 16）。 */
  size?: number
  /** 在跑那段弧上的额外属性（宿主的走查探针，如 data-ovia-entry-progress）。 */
  ringProps?: Record<`data-${string}`, string | boolean | undefined>
  className?: string
}

/** 舞台边长（形象单位）。空闲身体 22、圆角 5.5 = 边长 25%，与 logo mark（28 / rx 7）同一比例。 */
const AGENT_STAGE_UNITS = 28
type AgentBodyGeometry = { right: number; top: number; width: number; height: number; radius: number; rotate: number }
type AgentEyeGeometry = { top: number; width: number; height: number; radius: number; left: readonly [number, number]; opacity: number }
type AgentPoseGeometry = { body: AgentBodyGeometry; eyes: AgentEyeGeometry; smile: { top: number; opacity: number } }

/**
 * 每种姿态的几何（形象单位；身体按舞台右缘 / 上缘定位，眼睛和笑眼按身体定位）。照拍板小样
 * source/AgentPersona.dc.html 的 .st-* 规则逐项抄；小样用 left 定位身体，这里换成 right（同一个框），
 * 和宿主「贴右缘」的摆法一致。
 */
const AGENT_IDLE_EYES: AgentEyeGeometry = { top: 6.6, width: 3.4, height: 6.6, radius: 1.7, left: [6.2, 12.4], opacity: 1 }
const AGENT_IDLE_BODY: AgentBodyGeometry = { right: 3, top: 4, width: 22, height: 22, radius: 5.5, rotate: 0 }
const OVIA_AGENT_POSES: Readonly<Record<OviaAgentPose, AgentPoseGeometry>> = {
  idle: { body: AGENT_IDLE_BODY, eyes: AGENT_IDLE_EYES, smile: { top: 9, opacity: 0 } },
  // 有新消息：眼睛往屏幕里（左上）看。
  unread: { body: AGENT_IDLE_BODY, eyes: { ...AGENT_IDLE_EYES, top: 5.8, left: [5.4, 11.6] }, smile: { top: 9, opacity: 0 } },
  // 在跑：变圆，眼睛低头。
  running: { body: { right: 4, top: 5, width: 20, height: 20, radius: 10, rotate: 0 }, eyes: { ...AGENT_IDLE_EYES, top: 8, height: 4.6, left: [5.6, 11] }, smile: { top: 9, opacity: 0 } },
  // 刚做完：压扁一点、眯眼笑（眼睛收起，两道笑眼弧出来）。
  done: { body: { right: 2, top: 8, width: 24, height: 18, radius: 8, rotate: 0 }, eyes: { ...AGENT_IDLE_EYES, top: 8.6, height: 0, opacity: 0, left: [7, 13.6] }, smile: { top: 7.2, opacity: 1 } },
  // 出错：歪 9°，眼睛塌成两条。
  failed: { body: { ...AGENT_IDLE_BODY, height: 21, rotate: -9 }, eyes: { ...AGENT_IDLE_EYES, top: 10, height: 1.7, radius: 0.85 }, smile: { top: 9, opacity: 0 } },
}

/** 小样里笑眼弧的几何（形象单位，按身体定位）。 */
const AGENT_SMILE = { left: [6.4, 12.6] as const, width: 5, height: 2.6, stroke: 1.6 }
/** 约 20 秒眨一次眼；眨眼本身 600ms（与 tailwind.config.ts 的 ovia-agent-blink 同一个数）。组件常量，不是全局 token。 */
const OVIA_AGENT_BLINK_EVERY_MS = 20_000
const AGENT_BLINK_MS = 600

const au = (value: number): string => `calc(var(--ovia-agent-u) * ${value})`

function bodyStyle(pose: OviaAgentPose): CSSProperties {
  const body = OVIA_AGENT_POSES[pose].body
  return { right: au(body.right), top: au(body.top), width: au(body.width), height: au(body.height), borderRadius: au(body.radius), transform: `rotate(${body.rotate}deg)` }
}

function eyeStyle(pose: OviaAgentPose, side: 0 | 1): CSSProperties {
  const eyes = OVIA_AGENT_POSES[pose].eyes
  return { top: au(eyes.top), left: au(eyes.left[side]), width: au(eyes.width), height: au(eyes.height), borderRadius: au(eyes.radius), opacity: eyes.opacity }
}

function smileStyle(pose: OviaAgentPose, side: 0 | 1): CSSProperties {
  const smile = OVIA_AGENT_POSES[pose].smile
  const radius = au(AGENT_SMILE.height)
  return {
    top: au(smile.top),
    left: au(AGENT_SMILE.left[side]),
    width: au(AGENT_SMILE.width),
    height: au(AGENT_SMILE.height),
    borderWidth: au(AGENT_SMILE.stroke),
    borderBottomWidth: 0,
    borderRadius: `${radius} ${radius} 0 0`,
    opacity: smile.opacity,
  }
}

/**
 * 空闲 / 有新消息时约 20 秒眨一下：定时器给脸根加一次 data-blink、眨完摘掉（不进 React state）。
 * 窗口在后台或系统开了减弱动效就这一轮不眨；不用无限循环的 CSS 动画，空闲时没有在跑的动画。
 */
function useAgentBlink(root: React.RefObject<HTMLSpanElement | null>, enabled: boolean): void {
  React.useEffect(() => {
    const element = root.current
    if (!enabled || !element || typeof element.setAttribute !== 'function' || typeof element.removeAttribute !== 'function') return undefined
    let open: ReturnType<typeof setTimeout> | undefined
    const tick = (): void => {
      if (document.hidden || shouldReduceMotion()) return
      element.setAttribute('data-blink', '')
      open = setTimeout(() => element.removeAttribute('data-blink'), AGENT_BLINK_MS)
    }
    const timer = setInterval(tick, OVIA_AGENT_BLINK_EVERY_MS)
    return () => {
      clearInterval(timer)
      if (open) clearTimeout(open)
      element.removeAttribute('data-blink')
    }
  }, [root, enabled])
}

/**
 * Agent 形象（§3.9 第七个品牌组件）。只画、不判断：姿态由宿主传；眼睛不跟鼠标（OviaEntryTopbar 板「不做」）。
 * 所有元素都是装饰：aria-hidden、不吃指针事件，宿主的原生按钮照旧是唯一能点、能 Tab 到的东西。
 * 减弱动效：形变、跳、扫眼、眨眼全部硬切 / 停下，「在跑」那段弧停转但留着。
 */
export function OviaAgentFace({ pose = 'idle', variant = 'live', size, ringProps, className }: OviaAgentFaceProps): JSX.Element {
  const root = React.useRef<HTMLSpanElement>(null)
  useAgentBlink(root, variant === 'live' && (pose === 'idle' || pose === 'unread'))
  if (variant === 'mark') {
    // 静态脸：与活形象空闲时同一套几何（身体 22、圆角 5.5、眼睛 3.4×6.6 在 6.2 / 12.4），按方框等比缩放。
    const side = size ?? 16
    return (
      <svg width={side} height={side} viewBox="0 0 22 22" fill="none" aria-hidden="true" className={cn('ovia-agent-face', 'block shrink-0', className)} data-ovia-agent-face="mark">
        <rect width={AGENT_IDLE_BODY.width} height={AGENT_IDLE_BODY.height} rx={AGENT_IDLE_BODY.radius} fill="var(--ovia-logo-ground)" />
        {AGENT_IDLE_EYES.left.map((x) => (
          <rect key={x} x={x} y={AGENT_IDLE_EYES.top} width={AGENT_IDLE_EYES.width} height={AGENT_IDLE_EYES.height} rx={AGENT_IDLE_EYES.radius} fill="white" />
        ))}
      </svg>
    )
  }
  const stage = size ?? 26
  const morph = 'duration-ovia-morph ease-ovia-morph motion-reduce:transition-none'
  return (
    <span
      ref={root}
      aria-hidden="true"
      data-ovia-agent-face={pose}
      data-persona-stage="live"
      className={cn('ovia-agent-face', 'group/agent-face pointer-events-none absolute inset-0 block', className)}
      style={{ '--ovia-agent-u': `${stage / AGENT_STAGE_UNITS}px` } as CSSProperties}
    >
      <span
        className={cn('absolute right-0 top-0 block', pose === 'done' && 'animate-ovia-agent-hop motion-reduce:animate-none')}
        style={{ width: au(AGENT_STAGE_UNITS), height: au(AGENT_STAGE_UNITS) }}
      >
        <span
          className={cn(
            'absolute block overflow-hidden shadow-ovia-md ring-1',
            'transition-[right,top,width,height,border-radius,box-shadow,transform]',
            morph,
            // 压在深色画面上 / 暗色模式：一圈浅描边，免得身体被背景吃掉（浅色画布上白描边本来就看不见）。
            'bg-[var(--ovia-logo-ground)] ring-ovia-media-ink/30 dark:ring-ovia-media-ink/[0.14]',
          )}
          style={bodyStyle(pose)}
          data-ovia-agent-body=""
        >
          {([0, 1] as const).map((side) => (
            <span
              key={side}
              className={cn(
                'absolute block bg-ovia-media-ink transition-[left,top,width,height,border-radius,opacity]',
                morph,
                pose === 'running' && 'animate-ovia-agent-scan motion-reduce:animate-none',
                (pose === 'idle' || pose === 'unread') && 'group-data-[blink]/agent-face:animate-ovia-agent-blink motion-reduce:animate-none',
              )}
              style={eyeStyle(pose, side)}
              data-ovia-agent-eye=""
            />
          ))}
          {([0, 1] as const).map((side) => (
            <span key={side} className={cn('absolute box-border block border-solid border-ovia-media-ink transition-[top,opacity]', morph)} style={smileStyle(pose, side)} data-ovia-agent-smile="" />
          ))}
        </span>
        {pose === 'running' ? (
          // 在跑：外圈一段 accent 弧绕着转；减弱动效时停转，弧留着，看得出在跑。
          <span
            {...ringProps}
            className="absolute block rounded-full border-solid border-transparent border-t-ovia-accent animate-ovia-agent-spin motion-reduce:animate-none"
            style={{ left: au(2.4), top: au(3.4), width: au(23.2), height: au(23.2), borderWidth: au(1.4) }}
          />
        ) : null}
      </span>
    </span>
  )
}

export function OviaLoadingMark({ size = 18, className, label, decorative = false }: OviaLoadingMarkProps): JSX.Element {
  const { t } = useTranslation()
  return (
    <span
      className={cn(
        'ovia-loading-mark',
        'inline-block flex-none rounded-full motion-safe:animate-spin',
        className,
      )}
      aria-label={decorative ? undefined : label ?? t('common.loading')}
      aria-hidden={decorative || undefined}
      role={decorative ? undefined : 'status'}
      aria-busy={decorative ? undefined : true}
      style={{ width: size, height: size }}
    />
  )
}

export function OviaAILabel({ markSize = 22, wordSize = 14, className, suffix = 'AI' }: OviaAILabelProps): JSX.Element {
  const { t } = useTranslation()
  return (
    <div
      className={cn('ovia-ai-label', 'inline-flex items-center gap-2 shrink-0', className)}
      aria-label={t('brand.aiLabel', { suffix })}
    >
      <OviaLogoMark size={markSize} />
      <span className={cn('ovia-ai-label__text', 'leading-none')} style={{ fontSize: wordSize }}>
        <OviaWordmark className="ovia-ai-label__word text-ovia-ink" />
        <span className={cn('ovia-ai-label__suffix', 'font-ovia-display text-ovia-ink-60 tracking-[-0.01em]')}>
          {' '}
          {suffix}
        </span>
      </span>
    </div>
  )
}

export function OviaStepper({ value, onChange, meta, hideMeta = false }: OviaStepperProps): JSX.Element {
  const { t } = useTranslation()
  const visibleValue = value === 'storyboard' ? 'creation' : value
  const tabs: { mode: OviaStepperProps['value']; label: string }[] = [
    { mode: 'creation', label: t('workspace.creationTab') },
    { mode: 'generation', label: t('workspace.generationTab') },
    { mode: 'preview', label: t('workspace.previewTab') },
  ]
  return (
    <nav
      className={cn(
        'ovia-stepper',
        'inline-flex h-7 items-center gap-0.5 p-0.5 rounded-full bg-ovia-ink-10',
      )}
      aria-label={t('workspace.switchLabel')}
    >
      {tabs.map((tab) => (
        <button
          key={tab.mode}
          className={cn(
            'ovia-stepper__step',
            'inline-flex h-6 items-center gap-1.5 px-3 border-0 rounded-full bg-transparent text-ovia-ink-60 font-inherit text-body-sm cursor-pointer',
            'transition-[background,color,box-shadow] ease-ovia-fast',
            'hover:text-ovia-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ovia-ink',
            'data-[state=active]:bg-ovia-paper data-[state=active]:font-medium data-[state=active]:text-ovia-ink data-[state=active]:shadow-ovia-sm',
          )}
          type="button"
          aria-current={visibleValue === tab.mode ? 'page' : undefined}
          data-state={visibleValue === tab.mode ? 'active' : 'idle'}
          data-mode={tab.mode}
          // 无障碍名只是阶段名（「生成」）：进度（「5/6」）是附属信息，进名字会让「按名字找这一步」的读屏与走查全部对不上
          // （10-09 实测：getByRole('button', { name: 'Generate', exact: true }) 因名字变成「Generate 0/1」而落空）。
          aria-label={tab.label}
          title={tab.mode !== 'storyboard' && meta?.[tab.mode] ? `${tab.label} · ${meta[tab.mode]}` : undefined}
          onClick={() => onChange(tab.mode)}
        >
          {tab.label}
          {tab.mode !== 'storyboard' && meta?.[tab.mode] ? (
            <span className={cn('text-micro font-normal tabular-nums text-ovia-ink-40', hideMeta && 'hidden')} data-stepper-meta={tab.mode} aria-hidden="true">{meta[tab.mode]}</span>
          ) : null}
        </button>
      ))}
    </nav>
  )
}

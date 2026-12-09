/**
 * [INPUT]: 依赖 ../model/timelineTracks 的 ClipTone
 * [OUTPUT]: 对外提供 ClipDragZone、clipToneClass
 * [POS]: director/timeline 的片段完整配色单一真相：家族底色与文字色成对，选中优先于激活，激活只属于路径；主题无关。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import type { ClipTone } from '../model/timelineTracks'

export type ClipDragZone = 'body' | 'left' | 'right'

// 状态整套选择，不能给 selected 叠普通 hover。
const CLIP_TONES: Record<ClipTone, { normal: string; selected: string }> = {
  trajectory: { normal: 'bg-ovia-clip-path/90 hover:bg-ovia-clip-path-hover/90 text-ovia-clip-path-text', selected: 'bg-ovia-clip-path' },
  action: { normal: 'bg-ovia-clip-action/80 hover:bg-ovia-clip-action-hover/80 text-ovia-clip-action-text', selected: 'bg-ovia-clip-action' },
  pose: { normal: 'bg-ovia-clip-pose/80 hover:bg-ovia-clip-pose-hover/80 text-ovia-clip-pose-text', selected: 'bg-ovia-clip-pose' },
  lookat: { normal: 'bg-ovia-clip-lookat/80 hover:bg-ovia-clip-lookat-hover/80 text-ovia-clip-lookat-text', selected: 'bg-ovia-clip-lookat' },
  closeup: { normal: 'bg-ovia-clip-closeup/90 hover:bg-ovia-clip-closeup-hover/90 text-ovia-clip-closeup-text', selected: 'bg-ovia-clip-closeup' },
}

export function clipToneClass(tone: ClipTone, selected: boolean, active = false): string {
  if (selected) return `${CLIP_TONES[tone].selected} border-ovia-clip-selected text-ovia-clip-selected z-10`
  if (tone === 'trajectory' && active) return 'bg-ovia-clip-path/95 border-ovia-clip-path-active text-ovia-clip-path-active-text z-10'
  return `${CLIP_TONES[tone].normal} border-transparent`
}

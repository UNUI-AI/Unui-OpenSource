/**
 * Group chrome has no border: the surface is a soft tint (neutral grey by default, the group's color soft token when chosen,
 * see model/groupColor.ts). Selection adds no outline; interaction accent remains transient.
 */
export const GROUP_VISUAL_CLASS = {
  dropTarget: 'border-dashed border-ovia-ink-60 bg-ovia-ink-05',
  marker: 'border-2',
  collapsedCard: 'shadow-ovia-lg',
  emptyIcon: 'bg-ovia-ink text-ovia-paper shadow-ovia-md',
  stackRear: 'bg-ovia-paper shadow-ovia-md',
  stackTrigger: 'border-ovia-line bg-ovia-paper text-ovia-ink shadow-ovia-md',
} as const

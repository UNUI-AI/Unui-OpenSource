import type { ModelProviderGroup } from '@deepseek-ai/dsh-api-remotes/client'

/** Shared provider display order for the composer and command model pickers. */

/**
 * Put the account and official providers first, preserving every other relative order.
 * @param groups - Provider groups in catalog order.
 * @returns a sorted copy; model order within each group is unchanged.
 */
export function orderModelProviders<T extends { readonly id: string }>(groups: readonly T[]): T[] {
  return groups.toSorted((left, right) =>
    (left.id === 'deepseek-account' ? 0 : left.id === 'deepseek-official' ? 1 : 2)
      - (right.id === 'deepseek-account' ? 0 : right.id === 'deepseek-official' ? 1 : 2))
}

/** Keep the saved route id for selection, while presenting LocalProvider's catalog publishers. */
export function modelMenuGroups(groups: readonly ModelProviderGroup[], other: string): (ModelProviderGroup & { key: string })[] {
  return orderModelProviders(groups).flatMap<ModelProviderGroup & { key: string }>(group => {
    if (group.id !== 'localProvider') return [{ ...group, key: JSON.stringify([group.id]) }]
    const publishers = new Map<string, ModelProviderGroup['models'][number][]>()
    for (const model of group.models) {
      const name = model.description || other
      const models = publishers.get(name)
      if (models) models.push(model)
      else publishers.set(name, [model])
    }
    return Array.from(publishers, ([name, models]) => ({
      id: group.id, key: JSON.stringify([group.id, name]), name, models,
    }))
  })
}

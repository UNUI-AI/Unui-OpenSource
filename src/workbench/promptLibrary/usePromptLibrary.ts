import React from 'react'
import { fetchPromptLibrary, type LibraryPrompt } from '../api/promptLibraryApi'
import { useTranslation } from 'react-i18next'

type State = { items: LibraryPrompt[]; loading: boolean; error: string | null }

// 模块级缓存:面板反复开关不重拉(主进程也有 1h 缓存,这层省 IPC 往返+解析)。
let cached: LibraryPrompt[] | null = null
let generation = 0
let pending: Promise<LibraryPrompt[]> | null = null
const listeners = new Set<() => void>()

export function invalidatePromptLibrary(): void {
  generation += 1
  cached = null
  pending = null
  for (const listener of listeners) listener()
}

/** 不在 React 里取库（一键派生要按效果 id 取正文）：命中同一份模块缓存，没有就拉一次。 */
export async function loadPromptLibraryItems(): Promise<LibraryPrompt[]> {
  if (cached) return cached
  if (pending) return pending
  const current = generation
  pending = fetchPromptLibrary().then(items => {
    if (current !== generation) return loadPromptLibraryItems()
    cached = items
    return items
  }).finally(() => { if (current === generation) pending = null })
  return pending
}

/** 提示词库数据:首次打开拉取,之后命中模块缓存;失败给可重试态。 */
export function usePromptLibrary(opened: boolean): State & { reload: () => void } {
  const { t } = useTranslation()
  const [state, setState] = React.useState<State>({ items: cached ?? [], loading: false, error: null })

  const load = React.useCallback(
    (force: boolean) => {
      if (!force && cached) {
        // 已在内存里且屏上就是它：不再 setState（每次挂生成框都会走这里，白提交一次）。
        const items = cached
        setState((prev) => (prev.items === items && !prev.loading && !prev.error ? prev : { items, loading: false, error: null }))
        return
      }
      setState((prev) => ({ ...prev, loading: true, error: null }))
      if (force) cached = null
      loadPromptLibraryItems()
        .then((items) => {
          setState({ items, loading: false, error: null })
        })
        .catch((error: unknown) => {
          setState({
            items: cached ?? [],
            loading: false,
            error: error instanceof Error ? error.message : t('runtime.promptLibrary.loadFailed'),
          })
        })
    },
    [t],
  )

  React.useEffect(() => {
    if (!opened) return
    const refresh = () => load(false)
    listeners.add(refresh)
    refresh()
    return () => { listeners.delete(refresh) }
  }, [opened, load])

  return { ...state, reload: () => load(true) }
}

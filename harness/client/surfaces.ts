import { createContext } from 'react'

export const CodingSurfaces = createContext<{
  workspace: HTMLElement | null
  settings: HTMLElement | null
}>({ workspace: null, settings: null })

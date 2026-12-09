export type HarnessBridge = {
  mount(): Promise<void>
  unmount(): Promise<void>
  mountSettings(): Promise<void>
  unmountSettings(): Promise<void>
  state(): Promise<{ extensions: string[]; folder: string }>
  reload(): Promise<void>
  addExtension(): Promise<void>
  removeExtension(file: string): Promise<void>
  onRestart(listener: () => void): () => void
}

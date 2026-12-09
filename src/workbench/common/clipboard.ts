/** A resolved write is the only signal that copy feedback may be shown. */
export async function writeClipboardText(text: string): Promise<void> {
  if (!navigator.clipboard) throw new Error('clipboard_unavailable')
  await navigator.clipboard.writeText(text)
}

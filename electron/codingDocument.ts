let active: { contents: number; url: string } | undefined
export function setCodingDocument(contents?: number, url?: string) {
  active = contents && url ? { contents, url: url.split('#')[0] } : undefined
}
export function isCodingDocument(contents: number | undefined, url: string): boolean {
  return active !== undefined && active.contents === contents && active.url === url.split('#')[0]
}

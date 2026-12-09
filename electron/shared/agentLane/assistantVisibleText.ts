/** Providers may embed private reasoning in a plain-text block and omit its closing tag. */
export function assistantVisibleText(text: string, streaming: boolean, hiddenTag = '') {
  let visible = ''
  let start = 0
  for (const marker of text.matchAll(/<(\/?)(think(?:ing)?)>/gi)) {
    if (!hiddenTag) visible += text.slice(start, marker.index)
    const name = marker[2].toLowerCase()
    if (!marker[1]) hiddenTag = name
    else if (hiddenTag === name) hiddenTag = ''
    start = marker.index! + marker[0].length
  }
  if (!hiddenTag) visible += text.slice(start)
  if (streaming) {
    const tail = visible.slice(visible.lastIndexOf('<')).toLowerCase()
    if (tail.startsWith('<') && ['<thinking>', '<think>'].some(tag => tag.startsWith(tail))) visible = visible.slice(0, -tail.length)
  }
  return { visible, hiddenTag }
}

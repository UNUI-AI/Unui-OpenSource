;(() => {
  const values = new Map(Object.entries(JSON.parse(globalThis.oviaSaved)))
  const store = {
    get length() {
      return values.size
    },
    key: (index) => Array.from(values.keys())[index] ?? null,
    getItem: (key) => values.get(String(key)) ?? null,
    setItem: (key, value) => {
      values.set(String(key), String(value))
    },
    removeItem: (key) => {
      values.delete(String(key))
    },
    clear: () => values.clear(),
  }
  Object.defineProperty(window, 'localStorage', { configurable: true, value: store })
  const styles = new Set()
  const create = Document.prototype.createElement
  Document.prototype.createElement = function (...args) {
    const node = create.apply(this, args)
    if (node.localName === 'webview' && typeof node.getURL !== 'function') {
      for (const method of [
        'getURL',
        'getTitle',
        'isLoading',
        'canGoBack',
        'canGoForward',
        'goBack',
        'goForward',
        'clearHistory',
        'reload',
      ]) {
        node[method] = () => globalThis.oviaBrowserTag.inspect(node.getAttribute('name'), method)
      }
      node.loadURL = (url) => globalThis.oviaBrowserTag.navigate(node.getAttribute('name'), url)
    }
    if (node.localName === 'style') styles.add(node)
    return node
  }
  globalThis.oviaAppendMarkup = (html) => {
    const template = document.createElement('template')
    template.innerHTML = html
    for (const elem of template.content.querySelectorAll('*')) {
      if (!['DIV', 'SPAN', 'P', 'B', 'I', 'STRONG', 'BR'].includes(elem.tagName)) {
        elem.remove()
        continue
      }
      for (const attr of Array.from(elem.attributes))
        if (attr.name !== 'class') elem.removeAttribute(attr.name)
    }
    document.getElementById('ovia-coding-panels')?.append(template.content)
  }
  let previous = globalThis.oviaSaved
  const save = () => {
    const text = JSON.stringify(Object.fromEntries(values))
    if (previous !== text && window.oviaPluginHost.save(text)) previous = text
  }
  globalThis.oviaFlush = save
  const timer = setInterval(save, 1500)
  window.addEventListener('pagehide', save)
  globalThis.oviaRelease = () => {
    save()
    clearInterval(timer)
    window.removeEventListener('pagehide', save)
    Document.prototype.createElement = create
    for (const style of styles) style.remove()
    globalThis.OviaCoding = undefined
  }
})()

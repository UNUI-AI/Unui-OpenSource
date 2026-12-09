import type { ClientResource } from '../../../electron/shared/contracts/clientResources'

// Leave the cached catalog and category identifiers intact across language changes.
export function catalogDisplay(locale: string) {
  const language = locale.split(/[-_]/)[0]
  function display(item: ClientResource) {
    const text = item.localized?.[language]
    if (typeof text?.name !== 'string' || !text.name.trim()) return item
    return { ...item, name: text.name, description: typeof text.description === 'string' && text.description.trim() ? text.description : item.description }
  }
  function categoryLabel(item: ClientResource) {
    const label = item.category_names?.[language]
    return typeof label === 'string' && label.trim() ? label : item.category
  }
  return { display, categoryLabel }
}

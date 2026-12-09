import ko from './locales/modelDisplayText.ko.json'
import hi from './locales/modelDisplayText.hi.json'
import es from './locales/modelDisplayText.es.json'
import ar from './locales/modelDisplayText.ar.json'
import jaModelDisplayText from './locales/modelDisplayText.ja.json'
import i18n from './index'
import { enModelDisplayText } from './locales/modelDisplayText'

const localizedModels: Readonly<Record<string, Readonly<Record<string, string>>>> = { ko, hi, es, ar }

export function translateModelDisplayText(value: string): string {
  const language = i18n.resolvedLanguage || i18n.language
  if (Object.prototype.hasOwnProperty.call(localizedModels, language)) {
    const labels = localizedModels[language]
    return (labels[value] ?? value).replace(/已连上 ComfyUI|没连上（确认 ComfyUI 已在该地址启动）/g, key => labels[key] ?? key)
  }
  if (language === 'ja') {
    const labels: Readonly<Record<string, string>> = jaModelDisplayText
    return (labels[value] ?? value)
      .replace('已连上 ComfyUI', 'ComfyUI に接続しました')
      .replace('没连上（确认 ComfyUI 已在该地址启动）', '接続できません。指定したアドレスで ComfyUI が起動しているか確認してください。')
  }
  if (!language.startsWith('en')) return value
  return (enModelDisplayText[value] ?? value)
    .replace(/\s显存\b/g, ' VRAM')
    .replace('已连上 ComfyUI', 'Connected to ComfyUI')
    .replace('没连上（确认 ComfyUI 已在该地址启动）', 'Not connected (make sure ComfyUI is running at this address)')
}

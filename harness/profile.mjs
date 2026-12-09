import { createRequire } from 'node:module'
import { dirname, basename, delimiter, extname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { readFileSync, existsSync, writeFileSync, realpathSync, lstatSync, symlinkSync, unlinkSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { bundlePatchPaths, evaluatePluginCompatibility, initProfile, loadProfileDirectory, loadOverlayPatches } from '@deepseek-ai/dsh-app-boot'
import { entryListSchema } from '@deepseek-ai/cordis-plugin-include'
import yaml from 'js-yaml'

const parseEntryYaml = text => yaml.load(text, { schema: entryListSchema })

const host = createRequire(import.meta.url)

// Anchor each layer at its own installation. This also supports Electron builds
// where the optional native Cordis ESM-loader helper is unavailable.
function anchor(rows, file) {
  const local = createRequire(file)
  for (const row of rows) {
    if (row.name && !row.name.startsWith('cordis:') && !row.name.startsWith('file:')) {
      let entry
      try { entry = local.resolve(row.name) }
      catch (error) {
        if (row.name.startsWith('.') || row.name.startsWith('/')) throw error
        entry = host.resolve(row.name)
      }
      row.name = pathToFileURL(entry).href
    }
    if ((row.group || row.name === 'cordis:group') && Array.isArray(row.config)) anchor(row.config, file)
  }
}

function layer(file, entries = false) {
  const patches = entries ? [{ insert: parseEntryYaml(readFileSync(file, 'utf8')) }] : loadOverlayPatches('Ovia', file)
  for (const patch of patches) if (patch.insert) anchor(patch.insert, file)
  return patches
}

function extension(file) {
  let entry = file
  if (basename(file) === 'package.json') {
    const manifest = JSON.parse(readFileSync(file, 'utf8'))
    const issue = evaluatePluginCompatibility(manifest)
    if (issue) throw new Error('此插件要求 ' + JSON.stringify(issue.requirements) + '，当前插件接口版本为 ' + issue.runtimeVersion)
    if (manifest.dsh?.bundle) return bundlePatchPaths(dirname(file), manifest.dsh.bundle).flatMap(patch => layer(patch))
    const local = createRequire(file)
    try { entry = local.resolve(manifest.name) }
    catch { entry = local.resolve(dirname(file)) }
  } else if (['.yml', '.yaml'].includes(extname(file))) {
    const document = parseEntryYaml(readFileSync(file, 'utf8'))
    if (!Array.isArray(document)) throw new Error('Cordis 配置需要包含条目或补丁列表')
    return layer(file, document.some(row => row.name && !row.insert) && !file.includes('.patch.'))
  }
  return [{ insert: [{ id: 'extension-' + createHash('sha256').update(file).digest('hex').slice(0, 16), name: pathToFileURL(entry).href }] }]
}

function profilePatches(profile, skillConfig) {
  const patches = profile.layers.flatMap(bundle => bundle.patchPaths.flatMap(patch => layer(patch)))
  for (const patch of patches) {
    for (const row of patch.insert || []) {
      // Built-in presets use the same account-scoped skill directory as the workbench.
      for (const plugin of row.config?.plugins || []) {
        if (plugin.name === '@deepseek-ai/dsh-skill-filesystem') plugin.config = { ...plugin.config, ...skillConfig }
      }
    }
  }
  for (const patch of profile.patches) if (patch.insert) anchor(patch.insert, profile.patchPath)
  return [...patches, ...profile.patches]
}

export function buildProfile({ model, cwd, extensions, home, skillRoot, remoteExtensionRoot, studioMcp, remoteMcp = [] }) {
  const dir = join(home, 'profiles', 'ovia')
  const installAnchor = fileURLToPath(new URL('./package.json', import.meta.url))
  initProfile(dir, ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app'])
  // The account owns this parent module search path. Node resolves installed
  // profile packages first, then the shipped SDK (also for require.resolve).
  const modules = join(dirname(installAnchor), 'node_modules')
  for (const root of [home, remoteExtensionRoot].filter(Boolean)) {
    const inherited = join(root, 'node_modules')
    const stat = lstatSync(inherited, { throwIfNoEntry: false })
    if (stat?.isSymbolicLink() && (!existsSync(inherited) || realpathSync(inherited) !== realpathSync(modules))) unlinkSync(inherited)
    if (!existsSync(inherited)) symlinkSync(modules, inherited, process.platform === 'win32' ? 'junction' : 'dir')
  }
  const profile = loadProfileDirectory('Ovia', dir, installAnchor)
  const rootConfig = join(dir, 'cordis.yml')
  if (!existsSync(rootConfig)) writeFileSync(rootConfig, '[]\n')
  const skillConfig = { dshHome: home, ...(skillRoot ? { customSkillDirs: [skillRoot] } : {}) }
  const selected = extensions.flatMap(file => {
    try { return extension(file) }
    catch (error) { throw new Error(basename(file) + ' · ' + error.message, { cause: error }) }
  })
  // Keep installed plugin namespaces intact if a catalog happens to use the same name.
  let studioName = 'ovia_studio'
  for (let i = 2; remoteMcp.some(row => row.serverName === studioName); i++) studioName = 'ovia_studio_' + i
  const servers = studioMcp ? [{ ...studioMcp, serverName: studioName }, ...remoteMcp] : remoteMcp
  const overlays = [
    ...selected,
    ...servers.map(config => ({insert:[{id: 'remote-mcp-'+config.serverName, name:pathToFileURL(host.resolve('@deepseek-ai/dsh-mcp-client')).href, config}]})),
    ...['ui-settings-models', 'ui-settings-account', 'ui-account-notifications', 'hmr'].map(id => ({ id, disabled: true })),
    ...['llm-pi-ai', 'llm-deepseek', 'llm-deepseek-account', 'deepseek-account',
      'harness-dev-context', 'web-search-deepseek', 'web-deepseek-api', 'plugin-package-inventory-deepseek',
      'deepseek-llm-api-extensions', 'session-log-deepseek', 'ui-settings-session-log', 'otel', 'session-telemetry-otel',
      'desktop-product-telemetry', 'product-analytics', 'message-feedback', 'ui-message-feedback', 'command-feedback'].map(id => ({ id, disabled: true })),
    { id: 'system-prompt', config: { includeHarnessIdentity: false } },
    { id: 'agent-default-model', config: { provider: 'localProvider', model } },
    { id: 'working-directory', config: { defaultDirectory: cwd } },
    { id: 'sandbox-policy', config: { mode: 'workspace-write', workspaceRoot: cwd } },
    { id: 'approval', config: { policy: 'ask' } },
    { id: 'skill-filesystem', config: skillConfig },
  ]
  const dependencies = join(dirname(installAnchor), 'primary-runtime', 'dependencies')
  const nodeBin = join(dependencies, 'node', 'bin')
  const node = join(nodeBin, process.platform === 'win32' ? 'node.exe' : 'node')
  const pnpmRoot = join(dependencies, 'pnpm')
  const pnpm = join(pnpmRoot, host(join(pnpmRoot, 'package.json')).bin.pnpm)
  const profileContext = {
    name: 'ovia', dir, cwd, home, installAnchor, patchPath: profile.patchPath, overlays,
    startedBundles: profile.layers.map(b => b.packageName), telemetryDisabledEnv: '1',
    packageManager: { command: node, args: [pnpm], env: { PATH: nodeBin + delimiter + (process.env.PATH ?? '') } },
  }
  return { rootConfig, profileContext, patches: [...profilePatches(profile, skillConfig), ...overlays],
    readCurrentPatches: () => [...profilePatches(loadProfileDirectory('Ovia', dir, installAnchor), skillConfig), ...overlays], skipped: profile.skippedBundles }
}

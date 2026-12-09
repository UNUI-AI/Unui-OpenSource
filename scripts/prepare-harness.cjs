const path = require('node:path')
const fs = require('node:fs')
const { execFileSync } = require('node:child_process')
const { normalizeArch } = require('./packaging/native-binaries.cjs')

const root = path.resolve(__dirname, '..')
const source = path.join(root, 'harness')
async function build(context) {
  // Retire the old generated CJS agent-loop bundle from incremental builds.
  fs.rmSync(path.join(root, 'dist-electron/harness-core.cjs'), { force: true })
  const platform = context?.electronPlatformName || process.platform
  const arch = context ? normalizeArch(context.arch) : process.arch
  const target = context ? path.join(root, '.tmp', 'harness-runtime', platform + '-' + arch) : source
  fs.mkdirSync(target, { recursive: true })
  const client = path.join(source, 'client')
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
  const clientLock = fs.readFileSync(path.join(client, 'package-lock.json'))
  const clientStamp = path.join(client, 'node_modules', '.ovia-client-lock')
  if (!fs.existsSync(clientStamp) || !fs.readFileSync(clientStamp).equals(clientLock)) {
    execFileSync(npm, ['ci', '--include=dev', '--ignore-scripts', '--no-audit', '--no-fund'], {
      cwd: client,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    })
    fs.writeFileSync(clientStamp, clientLock)
  }
  const viteRequire = require('node:module').createRequire(require.resolve('vite/package.json'))
  await viteRequire('esbuild').build({
    entryPoints: [path.join(source, 'source/agent-loop/index.ts')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    packages: 'external',
    outfile: path.join(source, 'composition/base/agent-loop.mjs'),
  })
  for (const [entry, filename] of [
    ['native', 'native.cjs'],
    ['preload', 'preload.cjs'],
    ['resolve-drag', 'resolve-drag.mjs'],
  ]) {
    await viteRequire('esbuild').build({
      entryPoints: [path.join(source, 'source/desktop', entry + '.ts')],
      bundle: true,
      platform: 'node',
      format: filename.endsWith('.mjs') ? 'esm' : 'cjs',
      packages: 'external',
      outfile: path.join(source, 'generated', filename),
    })
  }
  fs.copyFileSync(path.join(source, 'source/desktop/scope.js'), path.join(source, 'generated/scope.js'))
  if (context) fs.copyFileSync(path.join(source, 'source/LICENSE'), path.join(target, 'LICENSE'))
  if (context) {
    // The staging tree survives incremental packaging. Replace both compiled
    // directories so removed entry points never reach a later installer.
    for (const name of ['composition', 'generated', 'cordis.yml'])
      fs.rmSync(path.join(target, name), { recursive: true, force: true })
    fs.cpSync(path.join(source, 'composition'), path.join(target, 'composition'), { recursive: true })
  }
  if (context) {
    for (const name of [
      'package.json',
      'package-lock.json',
      'host.cjs',
      'worker.mjs',
      'core.mjs',
      'transport.mjs',
      'peer.cjs',
      'profile.mjs',
      'localProvider.mjs',
      'NOTICE.md',
    ]) {
      fs.copyFileSync(path.join(source, name), path.join(target, name))
    }
  }
  const lock = fs.readFileSync(path.join(target, 'package-lock.json'))
  const stamp = path.join(target, 'node_modules', '.ovia-runtime-lock')
  if (!fs.existsSync(stamp) || !fs.readFileSync(stamp).equals(lock)) {
    execFileSync(
      process.platform === 'win32' ? 'npm.cmd' : 'npm',
      ['ci', '--omit=dev', '--ignore-scripts', '--no-fund', '--no-audit', '--os=' + platform, '--cpu=' + arch],
      { cwd: target, stdio: 'inherit', shell: process.platform === 'win32' },
    )
    const pty = path.join(target, 'node_modules/node-pty/prebuilds', platform + '-' + arch, 'spawn-helper')
    if (fs.existsSync(pty)) fs.chmodSync(pty, 0o755)
    fs.writeFileSync(stamp, lock)
  }
  if (context) fs.rmSync(path.join(target, 'node_modules/@deepseek-ai/dsh-agent-preset/skills'), { recursive: true, force: true })
  // Apply the desktop's relay pressure policy to every preset, including installed plugins.
  const { applyPatch, parsePatch, reversePatch } = require('diff')
  const compactionFile = require.resolve('@deepseek-ai/dsh-compaction-basic', { paths: [target] })
  const [patch] = parsePatch(fs.readFileSync(path.join(root, 'patches/harness-compaction-localProvider.patch'), 'utf8'))
  const compaction = fs.readFileSync(compactionFile, 'utf8')
  if (applyPatch(compaction, reversePatch(patch)) === false) {
    const patched = applyPatch(compaction, patch)
    if (patched === false) throw new Error('Harness compaction changed; review the LocalProvider pressure policy patch')
    fs.writeFileSync(compactionFile, patched)
  }
  const bootFile = require.resolve('@deepseek-ai/dsh-app-boot', { paths: [target] })
  const [resolverPatch] = parsePatch(fs.readFileSync(path.join(root, 'patches/harness-plugin-resource-resolver.patch'), 'utf8'))
  const boot = fs.readFileSync(bootFile, 'utf8')
  if (applyPatch(boot, reversePatch(resolverPatch)) === false) {
    const patched = applyPatch(boot, resolverPatch)
    if (patched === false) throw new Error('Review Electron plugin metadata resolver compatibility patch')
    fs.writeFileSync(bootFile, patched)
  }
  const managerFile = require.resolve('@deepseek-ai/dsh-plugin-manager', { paths: [target] })
  const [uninstallPatch] = parsePatch(fs.readFileSync(path.join(root, 'patches/harness-desktop-plugin-uninstall.patch'), 'utf8'))
  const manager = fs.readFileSync(managerFile, 'utf8')
  if (applyPatch(manager, reversePatch(uninstallPatch)) === false) {
    const patched = applyPatch(manager, uninstallPatch)
    if (patched === false) throw new Error('Review desktop plugin uninstall compatibility patch')
    fs.writeFileSync(managerFile, patched)
  }
  if (platform === 'win32' && arch === 'arm64') {
    const modulePath = require.resolve('@deepseek-ai/dsh-tool-workspace-dependencies', { paths: [target] })
    const original = fs.readFileSync(modulePath, 'utf8')
    const [compat] = parsePatch(fs.readFileSync(path.join(root, 'patches/harness-win-arm64-tools.patch'), 'utf8'))
    if (applyPatch(original, reversePatch(compat)) === false) {
      const patched = applyPatch(original, compat)
      if (patched === false) throw new Error('Review Windows ARM workspace runtime compatibility patch')
      fs.writeFileSync(modulePath, patched)
    }
  }
  // These interpreters run in separate processes under Windows 11's x64 emulation.
  // Native modules loaded in Electron still target the actual desktop architecture.
  const runtimeArch = platform === 'win32' && arch === 'arm64' ? 'x64' : arch
  const targetName = { darwin: 'mac', win32: 'win', linux: 'linux' }[platform] + '-' + runtimeArch
  const primaryLock = require('../harness/source/primary-runtime/lock.json')
  const prepareModule = path.join(source, '.tmp', 'prepare-primary.mjs')
  await viteRequire('esbuild').build({
    entryPoints: [path.join(source, 'source/primary-runtime/prepare.ts')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    packages: 'external',
    outfile: prepareModule,
  })
  const primary = await import(require('node:url').pathToFileURL(prepareModule).href)
  const pnpmVersion = require(path.join(target, 'node_modules/pnpm/package.json')).version
  const expected = primary.primaryRuntimePayloadDigest(targetName, primaryLock, pnpmVersion)
  const out = path.join(target, 'primary-runtime')
  const current = (dir) =>
    fs.existsSync(path.join(dir, 'runtime.json')) &&
    JSON.parse(fs.readFileSync(path.join(dir, 'runtime.json'), 'utf8')).payloadDigest === expected
  if (!current(out)) {
    const local = path.join(source, 'primary-runtime')
    const staging = fs.mkdtempSync(path.join(target, '.primary-stage-'))
    const payload = path.join(staging, 'primary-runtime')
    try {
      if (context && current(local)) {
        fs.cpSync(local, payload, { recursive: true, verbatimSymlinks: true })
      } else {
        await primary.preparePrimaryRuntime({
          target: targetName,
          output: staging,
          cache: path.join(root, '.tmp', 'primary-downloads'),
          version: require('../package.json').version,
        })
      }
      primary.smokePrimaryRuntime(payload)
      fs.rmSync(out, { recursive: true, force: true })
      fs.renameSync(payload, out)
    } finally {
      fs.rmSync(staging, { recursive: true, force: true })
    }
  }
  execFileSync(
    process.execPath,
    [
      path.join(root, 'node_modules/vite/bin/vite.js'),
      'build',
      '--logLevel',
      'error',
      '--config',
      path.join(client, 'vite.config.mjs'),
    ],
    { cwd: root, stdio: 'inherit' },
  )
  if (context) fs.cpSync(path.join(source, 'generated'), path.join(target, 'generated'), { recursive: true })
}
module.exports = build
if (require.main === module)
  build().catch((error) => {
    console.error(error)
    process.exitCode = 1
  })

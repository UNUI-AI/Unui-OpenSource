import { localDragResource } from './generated/resolve-drag.mjs'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { boot, recomposeProfile } from '@deepseek-ai/dsh-app-boot'
import { LocalProviderAdapter } from './localProvider.mjs'
import { desktopTransport } from './transport.mjs'
import { buildProfile } from './profile.mjs'

// The same Ovia-owned graph serves desktop UI slots, agent tools and extensions.
export async function createHarness(options, request, mediaRequest) {
  const profile = buildProfile(options)
  let updates = Promise.resolve()
  let adapter
  const ctx = await boot('Ovia', profile.rootConfig, profile.patches, root => {
    if (options.activity) {
      const activity = new Int32Array(options.activity)
      const running = new Set()
      const changed = (id, busy) => {
        if (busy) running.add(id)
        else running.delete(id)
        Atomics.store(activity, 0, running.size)
      }
      root.on('agent/status', ({ agent, status }) => changed(agent.id, status === 'running'), { global: true })
      root.on('agent/disposed', ({ agent }) => changed(agent.id, false), { global: true })
    }
    // Electron has no Node HMR module cache. For removal, apply the saved
    // composition and await the dropped fibers' disposal before pnpm runs.
    profile.profileContext.unloadDesktopBundle = async name => {
      const result = await recomposeProfile(root, profile.readCurrentPatches(), 'Ovia')
      if (result.restartReason) throw Error('插件仍在使用，请重启工作台后重试')
      profile.profileContext.startedBundles = profile.profileContext.startedBundles.filter(bundle => bundle !== name)
      return result
    }
    root.provide('profileContext', profile.profileContext)
    root.provide('webStartup', { host: '127.0.0.1', port: 0, openBrowser: false, trustedHosts: [] })
    root.inject(['systemPrompt', 'workingDirectory'], scope => {
      const directories = scope.workingDirectory
      scope.systemPrompt.variable('cwd', ({ agent }) =>
        agent ? directories.get(agent.session) : directories.defaultDirectory)
    })
    root.inject(['llm', 'attachments'], scope => {
      adapter = new LocalProviderAdapter(request, scope.attachments, options.models)
      scope.llm.registerAdapter(['localProvider'], adapter)
    })
  })
  try {
    await ctx.workspaceRegistry.create(options.cwd)
    return {
      ...desktopTransport(ctx),
      modelsChanged(models) {
        const previousDefault = [...adapter.models.values()].some(model => model.managedDefault)
        adapter.setModels(models)
        const first = models[0]
        updates = updates.then(async () => {
          const current = ctx.agentDefaultModel.currentSelection()
          if (first && (first.managedDefault || !models.some(model => model.id === current.model) || previousDefault) && current.model !== first.id) {
            const overlay = profile.profileContext.overlays.find(row => row.id === 'agent-default-model')
            const entry = [...ctx.loader.entries()].find(row => row.options.id === overlay.id)
            const config = { provider: 'localProvider', model: first.id }
            await entry.update({ config })
            overlay.config = config
          }
          ctx.emit('llm/models-updated', 'localProvider')
        }).catch(error => ctx.logger.warn('Could not update the default Unui model: %s', error))
        return updates
      },
      drag: (address, signal) => localDragResource(ctx, address, signal),
      close: () => ctx.fiber.dispose(),
    }
  } catch (error) { await ctx.fiber.dispose(); throw error }
}

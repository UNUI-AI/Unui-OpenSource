import { readFileSync } from 'node:fs'
import { applyPatch, parsePatch } from 'diff'
import { defineConfig } from 'vite'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = dirname(fileURLToPath(import.meta.url))
const clientPatches = new Map()
for (const filename of ['harness-shared-workspace.patch', 'harness-workspace-list.patch', 'harness-cordis-lifetime.patch', 'harness-plugin-library.patch', 'harness-chat-images.patch']) {
  for (const patch of parsePatch(readFileSync(resolve(root, '../../patches', filename), 'utf8'))) {
    const source = patch.oldFileName.slice(2)
    const key = source.startsWith('dsh-') ? source : 'dsh-client-ui-workspace/src/client/' + source
    clientPatches.set(key, patch)
  }
}
export default defineConfig({
  root, base: './', esbuild: {jsx: 'automatic'}, publicDir: false,
  plugins: [{
    // Scope Ovia's action geometry to the imported button and segmented-control
    // sheets. Other primitives, including inputs and menu rows, use the stock scale.
    name: 'ovia-action-radius',
    enforce: 'pre',
    transform(css, id) {
      if (!/\/dsh-client-ui-primitives\/(?:lib|src)\/(?:Button|SegmentedControl|SegmentedTabs)\.module\.css$/.test(id)) return
      return css.replace(/border-radius:[^;]+;/g, 'border-radius: var(--tc-radius-pill); corner-shape: round;')
    },
  }, {
    name: 'ovia-client-source-patches',
    enforce: 'pre',
    transform(code, id) {
      const source = id.split('/@deepseek-ai/').at(-1)
      const patch = clientPatches.get(source)
      if (!patch) return
      const adapted = applyPatch(code, patch)
      if (adapted === false) throw new Error('Review the Unui client patch for ' + source)
      return adapted
    },
  }, {
    name: 'ovia-chat-running-status',
    enforce: 'pre',
    resolveId(source, importer) {
      if (source === './RunningStatus.tsx' && importer?.endsWith('/dsh-client-ui-chat/src/client/chat/ChatFlow.tsx')) {
        return resolve(root, 'ui-chat/RunningStatus.tsx')
      }
    },
  }],
  resolve: {dedupe:['react','react-dom','@deepseek-ai/cordis','zod'], alias: [
    {find: 'ovia:workspace-image', replacement: resolve(root,'ui-chat/WorkspaceImage.tsx')},
    {find: 'ovia:plugin-lifetime', replacement: resolve(root,'plugin-lifetime.ts')},
    {find: 'node:module', replacement: resolve(root,'boot/node-module-stub.ts')},
  ]},
  define: {'process.versions.node':'"0.0.0"','process.execArgv':'[]','process.env.CORDIS_SHARED':'undefined','process.env.NODE_ENV':'"production"','process.env.DSH_CLIENT_TITLE':'"Unui"','process.env.DSH_CLIENT_VERSION':'"0.2.2-rc.5"','process.env.DSH_CLIENT_COMMIT_HASH':'undefined','process.env.DSH_CLIENT_GIT_DIRTY':'"false"'},
  build:{lib:{entry:resolve(root,'workbench.tsx'),name:'OviaCoding',formats:['iife'],fileName:()=> 'workspace.js',cssFileName:'workspace'},rollupOptions:{output:{inlineDynamicImports:true}},outDir:resolve(root,'../generated/client'),emptyOutDir:true,target:'es2022',chunkSizeWarningLimit:5000},
})

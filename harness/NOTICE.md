Ovia's coding workbench incorporates MIT-licensed source from DeepSeek Harness 0.2.2-rc.5, commit 9c2670d3bce5275e0d1610272958121af87787bb (https://github.com/deepseek-ai/deepseek-harness). The source license is in source/LICENSE and is distributed as Resources/harness/LICENSE.

The agent loop, base and workspace compositions, four agent presets, browser boot, shared layout, sidebar, conversation modules, and Electron desktop integrations are built from source in this repository. Ovia owns the application entry, account, model transport and window lifecycle. Remaining Cordis services and plugin implementations resolve from the pinned dependency locks and retain their package licenses.

The host runs in a Node worker thread of the Ovia main process. The renderer mounts plugin slots in the project library document, communicates over Ovia IPC, and uses the library's existing account, navigation and theme tokens. No Harness executable, frontend server, or separate workbench document is used.

The workspace dependency tool uses the upstream platform lock to ship Node, pnpm, Python and the Office skill libraries. Their licenses accompany the corresponding distributions in primary-runtime.

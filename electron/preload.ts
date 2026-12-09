import { type DesktopLocale } from './desktopLocale'
import { clientResourcesBridge } from './preload/clientResourcesBridge'
import { createCodingBridge } from './preload/codingBridge'
import { contextBridge, ipcRenderer, webUtils } from "electron";
import { createCanvasReadSurfacePreloadBridge } from './surfacePortPreloadBridge';
import { getSetChannels, invokeSync } from "./preload/ipcCall";
// 四族桥面各自成模块（R9：preload.ts 是组装层，桥面本身不占它的额度）。形状逐字节不变。
import { creationBridge } from "./preload/creationBridge";
import { mediaBridge } from "./preload/mediaBridge";
import { modelOnboardingBridge } from "./preload/modelOnboardingBridge";
import { runtimeBridge } from "./preload/runtimeBridge";
import type { ProjectDeleteIntent } from "./shared/projectDeleteIntent";
import type { UserPromptRestoreSnapshot } from "./shared/contracts/promptLibrary";

// The coding document runs trusted extensions with their own host API. Only
// Ovia's studio entry receives the video, filesystem and account IPC bridge.
const devEntry = process.env.VITE_DEV_SERVER_URL || process.env.OVIA_RENDERER_URL ||
  (process.env.OVIA_DESKTOP_DEV ? 'http://127.0.0.1:5273' : undefined)
if (location.protocol === 'file:' || (devEntry && location.origin === new URL(devEntry).origin)) {
  exposeStudio()

}

function exposeStudio() {
ipcRenderer.on("ovia:workspace-cloud-changed", () => window.dispatchEvent(new Event("ovia-workspace-cloud-changed")));
type ProductionDeepLinkPayload = { projectId: string; runId?: string; nodeId?: string; artifactId?: string };
let queuedProductionDeepLink: ProductionDeepLinkPayload | null = null;
const productionDeepLinkListeners = new Set<(payload: ProductionDeepLinkPayload) => void>();
ipcRenderer.on("ovia:production-deep-link", (_event, payload: ProductionDeepLinkPayload) => {
  queuedProductionDeepLink = payload;
  for (const listener of productionDeepLinkListeners) listener(payload);
  if (productionDeepLinkListeners.size > 0) queuedProductionDeepLink = null;
});

contextBridge.exposeInMainWorld("oviaDesktop", {
  clientResources: clientResourcesBridge,
  platform: process.platform,
  harness: createCodingBridge(),
  i18n: {
    setLocale: (locale: DesktopLocale, automatic = false) => ipcRenderer.send("ovia:i18n:set-locale", locale, automatic),
    // 首启探测系统语言用；拿不到就返回 ""（渲染层据此回落默认语言，绝不抛断首帧）。
    // 测试铁律：E2E/走查默认关探测（否则跟随 CI 机器系统语言 → 全批中文选择器测试崩），
    // 回落默认中文；仅「首启语言探测」专项走查显式 OVIA_TEST_SYSTEM_LOCALE=1 才真探测。
    getSystemLocale: (): string => {
      if (process.env.OVIA_E2E === "1" && process.env.OVIA_TEST_SYSTEM_LOCALE !== "1") return "";
      try {
        return invokeSync<string>("ovia:i18n:get-system-locale");
      } catch {
        return "";
      }
    },
  },
  // 窗口：按钮是系统原生的（Windows titleBarOverlay / macOS 红绿灯）；渲染层只报主题色、接关窗确认。
  window: {
    setTitleBarOverlay: (colors: { color: string; symbolColor: string }) => ipcRenderer.invoke("ovia:window:set-titlebar-overlay", colors),
    confirmClose: (requestId: string) =>
      ipcRenderer.send("ovia:window:close-response", { requestId, confirmed: true }),
    cancelClose: (requestId: string) =>
      ipcRenderer.send("ovia:window:close-response", { requestId, confirmed: false }),
    onCloseRequest: (cb: (payload: { requestId: string }) => void) => {
      const listener = (_: unknown, payload: { requestId: string }) => {
        ipcRenderer.send("ovia:window:close-response", { requestId: payload.requestId, ack: true });
        cb(payload);
      };
      ipcRenderer.on("ovia:window:close-request", listener);
      return () => ipcRenderer.removeListener("ovia:window:close-request", listener);
    },
    // 关机 / 注销：主进程请渲染层静默存一次项目，存完回执（回执就是 ok，抛错回 ok:false）。
    onProjectFlushRequest: (cb: () => Promise<void>) => {
      const listener = async (_: unknown, payload: { requestId: string }) => {
        let ok = true;
        try { await cb(); } catch { ok = false; }
        ipcRenderer.send("ovia:project:shutdown-flush-response", { requestId: payload.requestId, ok });
      };
      ipcRenderer.on("ovia:project:shutdown-flush-request", listener);
      return () => ipcRenderer.removeListener("ovia:project:shutdown-flush-request", listener);
    },
    onCanvasZoomShortcut: (cb: (direction: -1 | 1) => void) => {
      const listener = (_: unknown, direction: -1 | 1) => cb(direction);
      ipcRenderer.on("ovia:canvas:zoom-shortcut", listener);
      return () => ipcRenderer.removeListener("ovia:canvas:zoom-shortcut", listener);
    },
  },
  // 渲染层 → 主进程日志的唯一通道。渲染层只经 src/desktop/rendererLog.ts 调它；形状校验、脱敏、限流在主进程。
  log: {
    report: (entry: unknown) => ipcRenderer.send("ovia:log:renderer", entry),
  },
  // 卡顿时间线：渲染层把 ≥200ms 的长帧和当前场景单向报给主进程（只写本机，不进遥测）。
  diagnostics: {
    reportStall: (report: unknown) => ipcRenderer.send("ovia:diagnostics:stall-report", report),
  },
  app: {
    reopenLibraryWindow: () => ipcRenderer.send("ovia:app:reopen-library-window"),
    hardReloadWindow: () => ipcRenderer.send("ovia:app:hard-reload-window"),
    onProductionDeepLink: (cb: (payload: ProductionDeepLinkPayload) => void) => {
      productionDeepLinkListeners.add(cb);
      if (queuedProductionDeepLink) {
        const pending = queuedProductionDeepLink;
        queueMicrotask(() => cb(pending));
        queuedProductionDeepLink = null;
      }
      return () => productionDeepLinkListeners.delete(cb);
    },
  },
  settings: {
    projectLocation: {
      get: () => ipcRenderer.invoke("ovia:settings:project-location-get"),
      check: () => ipcRenderer.invoke("ovia:settings:project-location-check"),
      pick: () => ipcRenderer.invoke("ovia:settings:project-location-pick"),
      reset: () => ipcRenderer.invoke("ovia:settings:project-location-reset"),
      reveal: () => ipcRenderer.invoke("ovia:settings:project-location-reveal"),
    },
    automationPolicy: getSetChannels("ovia:settings:automation-policy-get", "ovia:settings:automation-policy-set"),
    assetRelay: getSetChannels("ovia:settings:asset-relay-get", "ovia:settings:asset-relay-set"),
    systemPrompts: getSetChannels("ovia:settings:system-prompts-get", "ovia:settings:system-prompts-set"),
    generationModelDefaults: getSetChannels("ovia:settings:generation-model-defaults-get", "ovia:settings:generation-model-defaults-set"),
    attentionSound: {
      get: () => ipcRenderer.invoke("ovia:settings:attention-sound-get"),
      set: (value: unknown) => ipcRenderer.invoke("ovia:settings:attention-sound-set", value),
      pick: () => ipcRenderer.invoke("ovia:settings:attention-sound-pick"),
      reset: () => ipcRenderer.invoke("ovia:settings:attention-sound-reset"),
      preview: () => ipcRenderer.invoke("ovia:settings:attention-sound-preview"),
      stop: () => ipcRenderer.invoke("ovia:settings:attention-sound-stop"),
    },
    vendorPreference: getSetChannels("ovia:settings:vendor-preference-get", "ovia:settings:vendor-preference-set"),
    modelBoxPreference: getSetChannels("ovia:settings:model-box-preference-get", "ovia:settings:model-box-preference-set"),
    canvasMenuPreference: getSetChannels("ovia:settings:canvas-menu-preference-get", "ovia:settings:canvas-menu-preference-set"),
    diagnostics: {
      exportBundle: () => ipcRenderer.invoke("ovia:diagnostics:export"),
      submitBundle: () => ipcRenderer.invoke("ovia:diagnostics:submit"),
      openTraceDirectory: (laneName?: string) => ipcRenderer.invoke("ovia:diagnostics:open-agent-trace", laneName),
    },
  },
  proxy: {
    get: () => ipcRenderer.invoke("ovia:proxy:get"),
    set: (payload: unknown) => ipcRenderer.invoke("ovia:proxy:set", payload),
    test: () => ipcRenderer.invoke("ovia:proxy:test"),
  },
  workspace: {
    selectFolder: () => ipcRenderer.invoke("ovia:workspace:select-folder"),
    openFolder: (payload: unknown) => ipcRenderer.invoke("ovia:workspace:open-folder", payload),
    listFiles: (payload: unknown) => ipcRenderer.invoke("ovia:workspace:list-files", payload),
    revealFile: (payload: unknown) => ipcRenderer.invoke("ovia:workspace:reveal-file", payload),
    deleteAssets: (payload: unknown) => ipcRenderer.invoke("ovia:workspace:delete-assets", payload),
    deleteFiles: (payload: unknown) => ipcRenderer.invoke("ovia:workspace:delete-files", payload),
    revealProjectFolder: (payload: unknown) => ipcRenderer.invoke("ovia:workspace:reveal-project-folder", payload),
    syncInspect: (payload: string | { projectId: string; adopt?: boolean }) => ipcRenderer.invoke("ovia:workspace:sync-inspect", payload),
    syncInspectMany: (projectIds: string[]) => ipcRenderer.invoke("ovia:workspace:sync-inspect-many", projectIds),
    syncReveal: (projectId: string) => ipcRenderer.invoke("ovia:workspace:sync-reveal", projectId),
    syncCopyConflict: (payload: unknown) => ipcRenderer.invoke("ovia:workspace:sync-copy-conflict", payload),
  },
  // 系统通知：任务跑完且窗口失焦时才发（判失焦在渲染层，主进程只负责发+点击拉回窗口）。
  notifications: {
    show: (payload: unknown) => ipcRenderer.invoke("ovia:notifications:show", payload),
  },
  projects: {
    listAsync: () => ipcRenderer.invoke("ovia:projects:list-async"),
    create: (record: unknown) => invokeSync("ovia:projects:create", record),
    read: (projectId: string) => invokeSync("ovia:projects:read", projectId),
    readAsync: (projectId: string) => ipcRenderer.invoke("ovia:projects:read-async", projectId),
    quarantineWrite: (projectId: string, items: unknown) => ipcRenderer.invoke("ovia:projects:quarantine-write", projectId, items),
    diagnose: (projectId: string) => ipcRenderer.invoke("ovia:projects:diagnose", projectId),
    recover: (projectId: string) => ipcRenderer.invoke("ovia:projects:recover", projectId),
    // Keep the envelope as ordinary data across contextBridge; renderer unwraps it once.
    save: (projectId: string, record: unknown) =>
      ipcRenderer.invoke("ovia:projects:save-async", projectId, record),
    applyCanvasNodePatch: (input: { projectId: string; nodeId: string; patch: Record<string, unknown>; expectedBinding?: unknown }) =>
      ipcRenderer.invoke("ovia:projects:apply-canvas-node-patch", input),
    delete: (projectId: string, intent: ProjectDeleteIntent) => ipcRenderer.invoke("ovia:projects:delete", projectId, intent),
  },
  clipboard: {
    readFilePaths: () => ipcRenderer.invoke("ovia:clipboard:read-file-paths") as Promise<string[]>,
    getPathForFile: (file: File) => webUtils.getPathForFile(file),
  },
  // `promptLibrary` 这一支**故意**留在组装层，不随各族桥面搬家：它里面的 `textBrain.status`
  // 字面量联合是 check:vocabularies 在册的 debt site，而 debt 的身份含文件路径——搬一次家就被读成
  // 「新开一处 debt」，而真正的收敛（中立合同）是另一件事。
  onboarding: {
    integrationHandoffList: () => ipcRenderer.invoke("ovia:integration-handoff:list"),
    integrationHandoffAck: (requestId: string) => ipcRenderer.invoke("ovia:integration-handoff:ack", requestId),
    integrationHandoffSubscribe: (callback: (entry: unknown) => void) => {
      const listener = (_event: unknown, entry: unknown) => callback(entry)
      ipcRenderer.on("ovia:integration-handoff:changed", listener as never)
      ipcRenderer.send("ovia:integration-handoff:subscribe")
      return () => ipcRenderer.removeListener("ovia:integration-handoff:changed", listener as never)
    },
    integrationSessionSaveCredential: (payload: { sessionId: string; expectedRevision: number; apiKey: string }) =>
      ipcRenderer.invoke("ovia:integration-session:credential", payload),
    integrationSessionPrepareComfy: (payload: {
      vendorKey: string; name: string; workflow: string; binding: unknown; modelKey?: string;
      enumOptions?: unknown; uiWorkflow?: string;
    }) => ipcRenderer.invoke("ovia:integration-session:comfyui:prepare", payload),
    integrationSessionStartSelfCheck: (payload: { sessionId: string; expectedRevision: number }) =>
      ipcRenderer.invoke("ovia:integration-session:start-self-check", payload),
    integrationSessionGet: (sessionId: string) => ipcRenderer.invoke("ovia:integration-session:get", { sessionId }),
    antigravityStatus: () => ipcRenderer.invoke("ovia:antigravity:status"),
    antigravityTest: (payload?: unknown) => ipcRenderer.invoke("ovia:antigravity:test", payload),
    antigravityCancel: () => ipcRenderer.invoke("ovia:antigravity:cancel"),
    httpConnectionConfigure: (payload: unknown) =>
      ipcRenderer.invoke("ovia:integration-certification:http:configure", payload),
    httpCertificationStart: (payload: unknown) =>
      ipcRenderer.invoke("ovia:integration-certification:http:start", payload),
    certificationGet: (payload: unknown) =>
      ipcRenderer.invoke("ovia:integration-certification:get", payload),
    certificationCancel: (payload: unknown) =>
      ipcRenderer.invoke("ovia:integration-certification:cancel", payload),
    certificationList: (payload: unknown) =>
      ipcRenderer.invoke("ovia:integration-certification:list", payload),
    httpConnectionListModels: (payload: unknown) =>
      ipcRenderer.invoke("ovia:integration-certification:http:existing:list-models", payload),
    httpCertificationStartExisting: (payload: unknown) =>
      ipcRenderer.invoke("ovia:integration-certification:http:existing:start", payload),
    httpCertificationRetry: (payload: unknown) =>
      ipcRenderer.invoke("ovia:integration-certification:http:retry", payload),
    guessKinds: (payload: unknown) =>
      ipcRenderer.invoke("ovia:onboarding:guess-kinds", payload) as Promise<{
        kinds: Record<string, "text" | "image" | "video" | "audio">;
      }>,
    listModels: (payload: unknown) =>
      ipcRenderer.invoke("ovia:onboarding:list-models", payload) as Promise<{
        ok: boolean;
        models?: string[];
        status?: number;
        error?: string;
      }>,
    modelAccount: (vendorKey: string, refresh?: boolean) => ipcRenderer.invoke("ovia:onboarding:model-account", vendorKey, refresh) as Promise<import("./shared/contracts/modelSettingsAccount").ModelAccountBalance | null>,
    modelUsage: (vendorKey: string) => ipcRenderer.invoke("ovia:onboarding:model-usage", vendorKey) as Promise<import("./shared/contracts/modelSettingsAccount").ModelUsagePeriods | null>,
    modelUnitPrices: (vendorKey: string) => ipcRenderer.invoke("ovia:onboarding:model-unit-prices", vendorKey) as Promise<import("./shared/contracts/modelSettingsAccount").ModelUnitPrice[]>,
    vendorPricePreview: (payload: import("./shared/contracts/vendorPricePreview").VendorPriceRequest) =>
      ipcRenderer.invoke("ovia:onboarding:vendor-price-preview", payload) as Promise<import("./shared/contracts/vendorPricePreview").VendorPricePreview | null>,
    vendorAccountBalance: (payload: import("./shared/contracts/vendorAccountBalance").VendorAccountBalanceRequest) =>
      ipcRenderer.invoke("ovia:onboarding:vendor-account-balance", payload) as Promise<import("./shared/contracts/vendorAccountBalance").VendorAccountBalance | null>,
  },
  promptLibrary: {
    list: () =>
      ipcRenderer.invoke("ovia:prompt-library:list") as Promise<{ ok: boolean; prompts: unknown[]; error?: string }>,
    textBrain: (preference?: { vendorKey: string; modelKey: string; strict?: boolean }) =>
      ipcRenderer.invoke("ovia:prompt-library:text-brain", preference) as Promise<{
        ok: boolean;
        brain: { vendor: string; modelKey: string } | null;
        status: "ok" | "locked" | "missing";
        preferredUnavailable?: boolean;
      }>,
    userList: () =>
      ipcRenderer.invoke("ovia:prompt-library:user-list") as Promise<{
        ok: boolean;
        prompts: unknown[];
        error?: string;
      }>,
    userAdd: (input: { title?: string; prompt: string; promptType: "image" | "video"; tags?: string[]; referenceImages?: { url: string; title?: string; sourceUrl?: string }[] }) =>
      ipcRenderer.invoke("ovia:prompt-library:user-add", input) as Promise<{
        ok: boolean;
        prompts: unknown[];
        error?: string;
      }>,
    userUpdate: (id: string, patch: { title?: string; prompt?: string; promptType?: "image" | "video" }) =>
      ipcRenderer.invoke("ovia:prompt-library:user-update", { id, patch }) as Promise<{
        ok: boolean;
        prompts: unknown[];
        error?: string;
      }>,
    userDelete: (id: string) =>
      ipcRenderer.invoke("ovia:prompt-library:user-delete", { id }) as Promise<{
        ok: boolean;
        prompts: unknown[];
        deleted?: unknown;
        error?: string;
      }>,
    userRestore: (snapshot: UserPromptRestoreSnapshot) =>
      ipcRenderer.invoke("ovia:prompt-library:user-restore", snapshot) as Promise<{
        ok: boolean;
        prompts: unknown[];
        error?: string;
      }>,
  },
  ...runtimeBridge,
  ...mediaBridge,
  ...creationBridge,
  ...modelOnboardingBridge,
  surface: createCanvasReadSurfacePreloadBridge(
    (channel, payload) => ipcRenderer.invoke(channel, payload),
    {
      subscribe: (channel, listener) => {
        const wrapped = (_event: unknown, payload: unknown) => listener(payload);
        ipcRenderer.on(channel, wrapped);
        return () => ipcRenderer.removeListener(channel, wrapped);
      },
      send: (channel, payload) => ipcRenderer.send(channel, payload),
    },
  ),
});

}

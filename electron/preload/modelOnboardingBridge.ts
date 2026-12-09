/**
 * 接入模型一族（引导 / 模型目录 / 连接器 / 更新）的 preload 桥面。
 *
 * 从 electron/preload.ts 抽出来（R9：preload.ts 顶着 800 行硬上限，每加一条桥都在撞线）。
 * 这里**只搬家、不改行为**：每个键、每条频道名、每句注释都逐字保留，preload.ts 用 `...modelOnboardingBridge` 组装，暴露给渲染层的对象形状逐字节不变。
 */
import { ipcRenderer } from "electron";
import { invokeSync, unwrapIpcResult } from "./ipcCall";

export const modelOnboardingBridge = {
  modelCatalog: {
    onChanged: (cb: () => void) => {
      const listener = () => cb();
      ipcRenderer.on("ovia:model-catalog:changed", listener);
      return () => ipcRenderer.removeListener("ovia:model-catalog:changed", listener);
    },
    // 目录读一律异步（同步那几条已删，scripts/check-renderer-sync-ipc.mjs 只减不增）。
    listVendors: () => ipcRenderer.invoke("ovia:model-catalog:vendors:list") as Promise<unknown[]>,
    listModels: (params?: unknown) => ipcRenderer.invoke("ovia:model-catalog:models:list", params) as Promise<unknown[]>,
    listMappings: (params?: unknown) => ipcRenderer.invoke("ovia:model-catalog:mappings:list", params) as Promise<unknown[]>,
    health: () => ipcRenderer.invoke("ovia:model-catalog:health") as Promise<unknown>,
    upsertVendor: (payload: unknown) => invokeSync("ovia:model-catalog:vendor:upsert", payload),
    deleteVendor: (key: string) => invokeSync("ovia:model-catalog:vendor:delete", key),
    upsertVendorApiKey: async (vendorKey: string, payload: unknown) => {
      const channel = "ovia:model-catalog:vendor-api-key:upsert";
      return unwrapIpcResult(await ipcRenderer.invoke(channel, vendorKey, payload), channel);
    },
    recheckApimartBalance: () => ipcRenderer.invoke("ovia:onboarding:vendor-account-balance", { vendorKey: "apimart", source: "apimart-connect" }),
    clearVendorApiKey: (vendorKey: string) => invokeSync("ovia:model-catalog:vendor-api-key:clear", vendorKey),
    /** 「验这家的 key 要不要花钱、大概多少」——接入页按钮文案的唯一料源（T-MO-10）。 */
    upsertModel: (payload: unknown) => invokeSync("ovia:model-catalog:model:upsert", payload),
    /** 改类型 = 改 kind + 按新 kind 重建调用通道（单事务）。见 catalog/modelRetype.ts。 */
    retypeModel: (payload: { vendorKey: string; modelKey: string; kind: string }) =>
      invokeSync("ovia:model-catalog:model:retype", payload),
    customCallContract: () => invokeSync("ovia:model-catalog:custom-call:contract"),
    customCallConfigGet: (vendorKey: string) =>
      invokeSync("ovia:model-catalog:custom-call:config:get", vendorKey),
    customCallConfigSave: (vendorKey: string, payload: unknown) =>
      invokeSync("ovia:model-catalog:custom-call:config:save", vendorKey, payload),
    customCallAiInstruction: (payload: unknown) => invokeSync("ovia:model-catalog:custom-call:ai-instruction", payload),
    customCallTestRun: (payload: unknown) => ipcRenderer.invoke("ovia:model-catalog:custom-call:test-run", payload),
    customCallTestGet: (payload: unknown) => ipcRenderer.invoke("ovia:model-catalog:custom-call:test-get", payload),
    customCallTestLatest: (payload: unknown) => ipcRenderer.invoke("ovia:model-catalog:custom-call:test-latest", payload),
    customCallTestCancel: (payload: unknown) => ipcRenderer.invoke("ovia:model-catalog:custom-call:test-cancel", payload),
    customCallDraftCreate: (payload: unknown) => invokeSync("ovia:model-catalog:custom-call:draft-create", payload),
    customCallDraftFinalize: (payload: unknown) => invokeSync("ovia:model-catalog:custom-call:draft-finalize", payload),
    deleteModel: (vendorKey: string, modelKey: string) =>
      invokeSync("ovia:model-catalog:model:delete", vendorKey, modelKey),
    deleteModels: (targets: { vendorKey: string; modelKey: string }[]) =>
      invokeSync("ovia:model-catalog:models:delete", targets),
    upsertMapping: (payload: unknown) => invokeSync("ovia:model-catalog:mapping:upsert", payload),
    deleteMapping: (id: string) => invokeSync("ovia:model-catalog:mapping:delete", id),
    exportPackage: () => invokeSync("ovia:model-catalog:export"),
    importPackage: (payload: unknown, options?: unknown) => invokeSync("ovia:model-catalog:import", payload, options),
    testMapping: (id: string, payload: unknown) => ipcRenderer.invoke("ovia:model-catalog:mapping:test", id, payload),
    fetchDocs: (payload: unknown) => ipcRenderer.invoke("ovia:model-catalog:docs:fetch", payload),
    probeComfyui: (baseUrl?: string) => ipcRenderer.invoke("ovia:model-catalog:comfyui:probe", baseUrl),
    // 本地文本模型（Ollama / LM Studio / LocalAI）：探端口 + 能力预检。旧 preload 无此口 → UI 兜住 undefined。
    probeLocalTextEndpoints: () => ipcRenderer.invoke("ovia:local-text:probe"),
    probeLocalTextCapability: (payload: { baseUrl: string; modelId: string }) =>
      ipcRenderer.invoke("ovia:local-text:capability", payload),
    analyzeComfyWorkflow: (text: string) => invokeSync("ovia:model-catalog:comfyui:analyze-workflow", text),
    reconcileComfyWorkflow: (text: string, vendorKey?: string) =>
      ipcRenderer.invoke("ovia:model-catalog:comfyui:reconcile-workflow", text, vendorKey),
    reconcileComfyWorkflows: (items: Array<{ id: string; text: string }>, vendorKey?: string) =>
      ipcRenderer.invoke("ovia:model-catalog:comfyui:reconcile-workflows", items, vendorKey),
    // T1：贴什么格式都吃（界面格式借 ComfyUI 前端自动转 API）。
    analyzeComfyWorkflowSmart: (text: string, vendorKey?: string) =>
      ipcRenderer.invoke("ovia:model-catalog:comfyui:analyze-workflow-smart", text, vendorKey),
    // T2：读用户自己 ComfyUI 里的官方模板库。
    listComfyuiTemplates: (vendorKey?: string) =>
      ipcRenderer.invoke("ovia:model-catalog:comfyui:templates", vendorKey),
    getComfyuiTemplateDetail: (name: string, vendorKey?: string) =>
      ipcRenderer.invoke("ovia:model-catalog:comfyui:template-detail", name, vendorKey),
    listComfyuiPresets: () => invokeSync("ovia:model-catalog:comfyui:presets"),
    importComfyWorkflow: (payload: { text: string; binding: unknown; labelZh: string; enumOptions?: unknown; vendorKey?: string; uiWorkflowText?: string }) =>
      invokeSync("ovia:model-catalog:comfyui:import-workflow", payload),
    updateComfyWorkflow: (payload: { modelKey: string; text: string; binding: unknown; labelZh: string; enumOptions?: unknown; vendorKey?: string; uiWorkflowText?: string }) =>
      invokeSync("ovia:model-catalog:comfyui:update-workflow", payload),
  },
  connector: {
    tikhub: {
      keyStatus: () => ipcRenderer.invoke("ovia:connector:tikhub:key-status") as Promise<unknown>,
      saveKey: (payload: unknown) => ipcRenderer.invoke("ovia:connector:tikhub:save-key", payload) as Promise<unknown>,
      clearKey: () => ipcRenderer.invoke("ovia:connector:tikhub:clear-key") as Promise<unknown>,
      routeStatus: () => ipcRenderer.invoke("ovia:connector:tikhub:route-status") as Promise<unknown>,
      setRoute: (payload: unknown) => ipcRenderer.invoke("ovia:connector:tikhub:set-route", payload) as Promise<unknown>,
      resolveShareUrl: (payload: unknown) => ipcRenderer.invoke("ovia:connector:tikhub:resolve-share-url", payload) as Promise<unknown>,
      importToProject: (payload: unknown) => ipcRenderer.invoke("ovia:connector:tikhub:import-to-project", payload) as Promise<unknown>,
      searchReferences: (payload: unknown) => ipcRenderer.invoke("ovia:connector:tikhub:search-references", payload) as Promise<unknown>,
      importReference: (payload: unknown) => ipcRenderer.invoke("ovia:connector:tikhub:import-reference", payload) as Promise<unknown>,
    },
  },
  update: {
    appInfo: () => ipcRenderer.invoke("ovia:app:version"),
    check: () => ipcRenderer.invoke("ovia:update:check"),
    snapshot: () => ipcRenderer.invoke("ovia:update:snapshot"),
    download: () => ipcRenderer.invoke("ovia:update:download"),
    install: () => ipcRenderer.invoke("ovia:update:install"),
    openDownload: () => ipcRenderer.invoke("ovia:update:open-download"),
    dismiss: (request: unknown) => ipcRenderer.invoke("ovia:update:dismiss", request),
    onEvent: (cb: (payload: unknown) => void) => {
      const listener = (_event: Electron.IpcRendererEvent, payload: unknown) => cb(payload);
      ipcRenderer.on("ovia:update:event", listener);
      return () => ipcRenderer.removeListener("ovia:update:event", listener);
    },
    reportBusy: (count: number) => ipcRenderer.invoke("ovia:update:report-busy", count),
  },
};

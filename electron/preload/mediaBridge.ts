/**
 * 素材 / 视频 / 截图 / 导出这一族的 preload 桥面。
 *
 * 从 electron/preload.ts 抽出来（R9：preload.ts 顶着 800 行硬上限，每加一条桥都在撞线）。
 * 这里**只搬家、不改行为**：每个键、每条频道名、每句注释都逐字保留，preload.ts 用 `...mediaBridge` 组装，暴露给渲染层的对象形状逐字节不变。
 */
import { ipcRenderer, webUtils } from "electron";
import type { AssetLocalizationEvent } from "../shared/assets/assetLocalizationEvent";
import { invokeSync } from "./ipcCall";
import { importNativeFileFromPreload } from "../assets/nativeFileBridge";

export const mediaBridge = {
  assets: {
    list: (payload: unknown) => ipcRenderer.invoke("ovia:assets:list", payload),
    // 素材文件夹（素材面收敛 2026-07-22 转正）：per-project 落盘,素材库唯一消费者。
    foldersGet: (payload: unknown) => ipcRenderer.invoke("ovia:assets:folders-get", payload),
    foldersSave: (payload: unknown) => ipcRenderer.invoke("ovia:assets:folders-save", payload),
    // 素材写入层（writeAsset/moveAssetFile）落盘即广播——素材库面板/素材盒徽章的统一回流信号，
    // 任何导入路径（浏览器捕捞/拖拽/上传/agent）免费获得刷新（M0 捕捞窗私有 onImported 的接任者）。
    onUpdated: (cb: (payload: unknown) => void) => {
      const listener = (_: unknown, v: unknown) => cb(v);
      ipcRenderer.on("ovia:assets:updated", listener);
      return () => ipcRenderer.removeListener("ovia:assets:updated", listener);
    },
    // 一条通道两种用法：生成本地化只发一次（无 bytes）；本地导入在拷贝流上连发（带 copiedBytes/totalBytes）。
    onLocalizationStarted: (cb: (payload: AssetLocalizationEvent) => void) => {
      const listener = (_: unknown, value: AssetLocalizationEvent) => cb(value);
      ipcRenderer.on("ovia:assets:localization-started", listener);
      return () => ipcRenderer.removeListener("ovia:assets:localization-started", listener);
    },
    importRemoteUrl: (payload: unknown) => ipcRenderer.invoke("ovia:assets:import-remote-url", payload),
    importFile: (payload: unknown) => ipcRenderer.invoke("ovia:assets:import-file", payload),
    // 原生文件选择器返回的 File 由 preload 就地解析路径；路径不暴露给页面，且大视频不再整份穿过 renderer IPC。
    importNativeFile: (file: File, payload: Record<string, unknown>) => importNativeFileFromPreload(file, payload, {
      getPathForFile: (nativeFile) => webUtils.getPathForFile(nativeFile),
      invoke: (channel, request) => ipcRenderer.invoke(channel, request),
    }),
    copyFiles: (payload: unknown) => ipcRenderer.invoke("ovia:assets:copy-files", payload),
    storageCapacity: (payload: unknown) => ipcRenderer.invoke("ovia:assets:storage-capacity", payload),
    reportVideoCodecs: (payload: unknown) => ipcRenderer.invoke("ovia:assets:report-video-codecs", payload),
    copyProjectAsset: (payload: unknown) => ipcRenderer.invoke("ovia:assets:copy-project-asset", payload),
    // 播放懒自愈：ovia-local 视频解不了（HEVC 存量/供应商 HEVC 产物）→ 主进程转码出新 MP4 资产。
    ensurePlayable: (payload: unknown) => ipcRenderer.invoke("ovia:assets:ensure-playable", payload),
    ensurePreview: (payload: unknown) => ipcRenderer.invoke("ovia:assets:ensure-preview", payload),
    cancelPreview: (payload: unknown) => ipcRenderer.invoke("ovia:assets:cancel-preview", payload),
    // 引导示例项目：把随包成图落成项目资产，回 clientId → ovia-local URL（渲染侧算不出稳定地址）。
    seedOnboardingDemo: (payload: unknown) => ipcRenderer.invoke("ovia:assets:seed-onboarding-demo", payload),
    download: (payload: unknown) =>
      ipcRenderer.invoke("ovia:assets:download", payload) as Promise<{
        ok: boolean;
        canceled?: boolean;
        path?: string;
      }>,
    // 自动另存（生成完成即调，best-effort）+ 集中设置页读写/选目录。
    autoSave: (payload: unknown) =>
      ipcRenderer.invoke("ovia:assets:auto-save", payload) as Promise<{ ok: boolean; path?: string }>,
    getAutoSavePrefs: () =>
      ipcRenderer.invoke("ovia:settings:auto-save-get") as Promise<{ enabled: boolean; dir: string }>,
    setAutoSavePrefs: (payload: unknown) =>
      ipcRenderer.invoke("ovia:settings:auto-save-set", payload) as Promise<{ enabled: boolean; dir: string }>,
    pickSaveDir: () => ipcRenderer.invoke("ovia:settings:pick-dir") as Promise<{ dir: string }>,
  },
  video: {
    extractFrame: (payload: unknown) =>
      ipcRenderer.invoke("ovia:video:extract-frame", payload) as Promise<{ url: string }>,
    trim: (payload: unknown) =>
      ipcRenderer.invoke("ovia:video:trim", payload) as Promise<{ url: string; assetId?: string; durationSeconds: number }>,
    cancelTrim: (payload: unknown) =>
      ipcRenderer.invoke("ovia:video:trim-cancel", payload) as Promise<{ ok: boolean }>,
    onTrimProgress: (callback: (event: { jobId: string; ratio: number }) => void) => {
      const listener = (_event: unknown, payload: { jobId: string; ratio: number }) => callback(payload);
      ipcRenderer.on("ovia:video:trim-progress", listener);
      return () => { ipcRenderer.removeListener("ovia:video:trim-progress", listener); };
    },
    extractFilmstrip: (payload: unknown) =>
      ipcRenderer.invoke("ovia:video:extract-filmstrip", payload) as Promise<{ url: string; tiles: number; tileHeight: number }>,
    detectShotCuts: (payload: unknown) =>
      ipcRenderer.invoke("ovia:video:detect-shot-cuts", payload) as Promise<unknown>,
    onDeconstructionProgress: (callback: (event: unknown) => void) => {
      const listener = (_event: unknown, payload: unknown) => callback(payload);
      ipcRenderer.on("ovia:video:deconstruction-progress", listener);
      return () => { ipcRenderer.removeListener("ovia:video:deconstruction-progress", listener); };
    },
    deconstruct: (payload: unknown) =>
      ipcRenderer.invoke("ovia:video:deconstruct", payload) as Promise<unknown>,
    cancelDeconstruct: (payload: unknown) =>
      ipcRenderer.invoke("ovia:video:deconstruct-cancel", payload) as Promise<{ ok: boolean }>,
  },
  screenshot: {
    get: () => ipcRenderer.invoke("ovia:screenshot:get") as Promise<unknown>,
    set: (payload: unknown) => ipcRenderer.invoke("ovia:screenshot:set", payload) as Promise<unknown>,
    openPermissionSettings: () => ipcRenderer.invoke("ovia:screenshot:open-permission-settings") as Promise<unknown>,
    // 走查专用：对应的 handler 只在主进程 OVIA_E2E=1 时注册，生产环境这里会直接 reject（门禁在主进程侧）。
    e2eCapture: () => ipcRenderer.invoke("ovia:screenshot:e2e-capture") as Promise<unknown>,
    onCaptured: (cb: (payload: { url: string; width: number; height: number; surfaceBinding: unknown }) => void) => {
      const listener = (_: unknown, value: { url: string; width: number; height: number; surfaceBinding: unknown }) => cb(value);
      ipcRenderer.on("ovia:screenshot:captured", listener);
      return () => ipcRenderer.removeListener("ovia:screenshot:captured", listener);
    },
    onDenied: (cb: (payload: { screenAccess: string }) => void) => {
      const listener = (_: unknown, value: { screenAccess: string }) => cb(value);
      ipcRenderer.on("ovia:screenshot:denied", listener);
      return () => ipcRenderer.removeListener("ovia:screenshot:denied", listener);
    },
    onFailed: (cb: (payload: { reason: string }) => void) => {
      const listener = (_: unknown, value: { reason: string }) => cb(value);
      ipcRenderer.on("ovia:screenshot:failed", listener);
      return () => ipcRenderer.removeListener("ovia:screenshot:failed", listener);
    },
  },
  videoDepth: {
    prepare: (payload: unknown) => ipcRenderer.invoke("ovia:video-depth:prepare", payload) as Promise<unknown>,
    readFrames: (payload: unknown) =>
      ipcRenderer.invoke("ovia:video-depth:read-frames", payload) as Promise<{ frames: Uint8Array[] }>,
    writeFrames: (payload: unknown) => ipcRenderer.invoke("ovia:video-depth:write-frames", payload) as Promise<{ ok: true }>,
    finish: (payload: unknown) =>
      ipcRenderer.invoke("ovia:video-depth:finish", payload) as Promise<{ url: string; assetId?: string; frames: number }>,
    cancel: (payload: unknown) => ipcRenderer.invoke("ovia:video-depth:cancel", payload) as Promise<{ ok: true }>,
    onEvent: (callback: (event: unknown) => void) => {
      const listener = (_event: unknown, payload: unknown) => callback(payload);
      ipcRenderer.on("ovia:video-depth:event", listener as never);
      return () => {
        ipcRenderer.removeListener("ovia:video-depth:event", listener as never);
      };
    },
  },
  exports: {
    startJob: (payload: unknown) => ipcRenderer.invoke("ovia:exports:start-job", payload),
    list: () => ipcRenderer.invoke("ovia:exports:list"),
    writeTempInput: (payload: unknown) => ipcRenderer.invoke("ovia:exports:write-temp-input", payload),
    finishTempInput: (payload: unknown) => ipcRenderer.invoke("ovia:exports:finish-temp-input", payload),
    status: (jobId: string) => ipcRenderer.invoke("ovia:exports:status", jobId),
    verify: (jobId: string) => ipcRenderer.invoke("ovia:exports:verify", jobId),
    cancel: (jobId: string) => ipcRenderer.invoke("ovia:exports:cancel", jobId),
    onEvent: (callback: (event: unknown) => void) => {
      const listener = (_event: unknown, payload: unknown) => callback(payload);
      ipcRenderer.on("ovia:exports:event", listener as never);
      return () => {
        ipcRenderer.removeListener("ovia:exports:event", listener as never);
      };
    },
    showInFolder: (payload: unknown) => ipcRenderer.invoke("ovia:exports:show-in-folder", payload),
  },
  assetTransport: {
    /** 每种媒体类型现在实际会走的第一条上传通道（设置页状态卡；优先级真相在 main 的解析器里）。 */
    describeChannels: () => invokeSync("ovia:asset-transport:channels:describe"),
  },
};

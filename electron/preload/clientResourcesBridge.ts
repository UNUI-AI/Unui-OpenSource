import { ipcRenderer } from "electron";
import type { ClientResourcesBridge, ResourceProgress } from "../shared/contracts/clientResources";

export const clientResourcesBridge: ClientResourcesBridge = {
  list: () => ipcRenderer.invoke("ovia:resources:list"),
  refresh: () => ipcRenderer.invoke("ovia:resources:refresh"),
  install: (kind, slug) => ipcRenderer.invoke("ovia:resources:install", kind, slug),
  uninstall: (kind, slug) => ipcRenderer.invoke("ovia:resources:uninstall", kind, slug),
  setPluginEnabled: (slug, enabled) => ipcRenderer.invoke("ovia:resources:enable", slug, enabled),
  openRelease: (id) => ipcRenderer.invoke("ovia:resources:release", id),
  onChanged(listener) {
    const handler = () => listener();
    ipcRenderer.on("ovia:resources:changed", handler);
    return () => {
      ipcRenderer.off("ovia:resources:changed", handler);
    };
  },
  onProgress(listener) {
    const handler = (_event: Electron.IpcRendererEvent, ...args: Parameters<ResourceProgress>) => listener(...args);
    ipcRenderer.on("ovia:resources:progress", handler);
    return () => {
      ipcRenderer.off("ovia:resources:progress", handler);
    };
  },
};

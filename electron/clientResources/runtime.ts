import { desktopT } from "../desktopStrings";
import { app, BrowserWindow, dialog, ipcMain, shell } from "electron";
import { assertTrustedSender } from "../ipcSenderGuard";
import { updatePlatform } from "../update/downloadPage";
import { createResourceStore, type ClientResourceStore } from "./store";
import type { ClientPackageKind } from "../shared/contracts/clientResources";

let store: ClientResourceStore | undefined;
const pluginListeners = new Set<() => void>();
export function onRemotePluginsChanged(listener: () => void) {
  pluginListeners.add(listener);
}
function broadcast(channel: string, ...args: unknown[]) {
  for (const win of BrowserWindow.getAllWindows()) if (!win.isDestroyed()) win.webContents.send(channel, ...args);
}
export function clientResources() {
  return (store ??= createResourceStore(
    updatePlatform(process.platform, process.arch) || process.platform,
    app.getVersion(),
    () => broadcast("ovia:resources:changed"),
    (...args) => broadcast("ovia:resources:progress", ...args),
    () => {
      for (const listener of pluginListeners) listener();
    },
  ));
}
export function registerClientResources() {
  ipcMain.handle("ovia:resources:list", (event) => {
    assertTrustedSender(event);
    return clientResources().state();
  });
  ipcMain.handle("ovia:resources:refresh", (event) => {
    assertTrustedSender(event);
    return clientResources().refresh();
  });
  ipcMain.handle("ovia:resources:install", (event, kind: ClientPackageKind, slug: string) => {
    assertTrustedSender(event);
    return clientResources().install(kind, slug);
  });
  ipcMain.handle("ovia:resources:uninstall", (event, kind: ClientPackageKind, slug: string) => {
    assertTrustedSender(event);
    return clientResources().uninstall(kind, slug);
  });
  ipcMain.handle("ovia:resources:enable", (event, slug: string, enabled: boolean) => {
    assertTrustedSender(event);
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win || win.isDestroyed()) throw new Error(desktopT("workspace.windowClosed"));
    return clientResources().setPluginEnabled(slug, enabled, async (plugin) => {
      const result = await dialog.showMessageBox(win, {
        type: "question",
        message: desktopT("workspace.trustPlugin", {name:plugin.name}),
        detail: desktopT("workspace.pluginRunsAsUser") + "\n" + JSON.stringify(plugin.manifest, null, 2),
        buttons: [desktopT("common.cancel"), desktopT("workspace.trustEnable")],
        defaultId: 0,
        cancelId: 0,
      });
      return !win.isDestroyed() && result.response === 1;
    });
  });
  ipcMain.handle("ovia:resources:release", (event, id: number) => {
    assertTrustedSender(event);
    return shell.openExternal(clientResources().releaseUrl(id));
  });
  void app
    .whenReady()
    .then(() => clientResources().refresh())
    .catch((error) => console.warn("Client catalog startup:", String(error)));
}

// 运行时基础设施层 —— 路径 / 目录 / JSON 读取的共享地基（见
// docs/plan/2026-06-04-runtime-split-execution.md）。projects / assets / catalog /
// skills 等域都依赖这一层；先抽出来才能解开它们之间的循环依赖。
import { app } from "electron";
import fs from "node:fs";
import path from "node:path";
import type { WorkspaceRepositoryDeps } from "./workspace/workspaceRepository";
import { readProjectLocationSettings } from "./settings/projectLocationSettings";
export { getSettingsRoot, SETTINGS_ROOT_ENV } from "./settings/settingsRoot";
import { getSettingsRoot } from "./settings/settingsRoot";

export const PROJECT_FILE = "project.json";
export const PROJECT_ROOT_ENV = "OVIA_PROJECTS_DIR";
export const CATALOG_FILE = "model-catalog.json";
export const SKILLS_ROOT_ENV = "OVIA_SKILLS_DIR";

export type ProjectLocationSource = "environment" | "custom" | "default";
export type ProjectLocationState = { path: string; source: ProjectLocationSource };

export function defaultProjectsFolderName(appName: string): string {
  const normalized = String(appName || "").trim();
  if (!normalized || /^(ovia|unui)$/i.test(normalized)) return "Unui";
  if (/^(ovia|unui) preview$/i.test(normalized)) return "Unui Preview Projects";
  return `${normalized} Projects`;
}

// Older projects and integrations can contain absolute paths. A directory link keeps
// those references and the new display path pointed at the same files.
function legacyProjectsFolderName(name: string): string | null {
  return name === "Unui" ? "Ovia" : name === "Unui Preview Projects" ? "Ovia Preview Projects" : null;
}

export function resolveDefaultProjectsRoot(documents: string, appName: string): string {
  const name = defaultProjectsFolderName(appName);
  const root = path.join(documents, name);
  const legacyName = legacyProjectsFolderName(name);
  if (!legacyName || fs.existsSync(root)) return root;
  const legacy = path.join(documents, legacyName);
  if (!fs.lstatSync(legacy, { throwIfNoEntry: false })?.isDirectory()) return root;
  try {
    fs.symlinkSync(legacy, root, process.platform === "win32" ? "junction" : "dir");
    return root;
  } catch {
    // Another process may have created the link, or this volume may disallow links.
    return fs.existsSync(root) ? root : legacy;
  }
}

export function getProjectLocationState(): ProjectLocationState {
  const configured = String(process.env[PROJECT_ROOT_ENV] || "").trim();
  if (configured) return { path: configured, source: "environment" };

  const customRoot = readProjectLocationSettings().projectsRoot;
  const documents = app.getPath("documents");
  const appName = typeof app.getName === "function" ? app.getName() : "Ovia";
  if (customRoot) {
    const folder = defaultProjectsFolderName(appName);
    const oldName = legacyProjectsFolderName(folder);
    if (oldName && customRoot === path.join(documents, oldName) && fs.existsSync(customRoot)) {
      const root = resolveDefaultProjectsRoot(documents, appName);
      if (fs.existsSync(root) && fs.realpathSync(root) === fs.realpathSync(customRoot)) {
        return { path: root, source: "custom" };
      }
    }
    return { path: customRoot, source: "custom" };
  }
  return { path: resolveDefaultProjectsRoot(documents, appName), source: "default" };
}

export function getProjectsRoot(): string {
  return getProjectLocationState().path;
}

export function getWorkspaceRepositoryDeps(): WorkspaceRepositoryDeps {
  return {
    settingsRoot: getSettingsRoot(),
    defaultProjectsRoot: getProjectsRoot(),
  };
}

/**
 * 可写的用户 skills 目录（userData/skills）—— 导入/创建的 skill 落这里。
 * 分享导入与在线下载均使用此用户目录；可显式指定额外的发现路径。
 */
export function getUserSkillsRoot(): string {
  return path.join(getSettingsRoot(), "skills");
}

export function getSkillsRoots(): string[] {
  const candidates = [
    String(process.env[SKILLS_ROOT_ENV] || "").trim(),
    getUserSkillsRoot(),
  ].filter(Boolean);
  return Array.from(new Set(candidates.map((item) => path.resolve(item))));
}

export function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}

export function readJson<T>(filePath: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
  } catch {
    return fallback;
  }
}

export function readText(filePath: string): string {
  try {
    return fs.readFileSync(filePath, "utf8");
  } catch {
    return "";
  }
}

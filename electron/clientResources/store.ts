import { desktopT } from "../desktopStrings";
import { registerCatalogMedia, registerInstalledSkillImages } from "./mediaRegistry";
import { hydrateLibraryMedia } from "./onlineMedia";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { appFetch } from "../appFetch";
import { writeJsonFileAtomic } from "../jsonFile";
import { getSettingsRoot } from "../settings/settingsRoot";
import { broadcastSkillLibraryChanged } from "../skills/skillLibraryBroadcast";
import { MARKER, MAX_PACKAGE, preparePackage, validSlug } from "./archive";
import type {
  ClientCatalog,
  ClientPackageKind,
  ClientResourceState,
  InstalledResource,
  ResourceProgress,
} from "../shared/contracts/clientResources";

const emptyCatalog = (): ClientCatalog => ({
  releases: [],
  skills: [],
  plugins: [],
  prompts: [],
  policy: { minimum_version: "", update_mode: "none", changelog: "", announcement: "" },
});
function checkIdentity(kind: string, slug: string) {
  if (!["skills", "plugins"].includes(kind) || typeof slug !== "string" || !validSlug(slug))
    throw new Error(desktopT("resource.invalidId"));
}
function validateCatalog(raw: ClientCatalog) {
  if (
    !raw ||
    !Array.isArray(raw.releases) ||
    !raw.policy ||
    typeof raw.policy.minimum_version !== "string" ||
    typeof raw.policy.announcement !== "string" ||
    typeof raw.policy.changelog !== "string" ||
    !raw.releases.every(
      (r) =>
        r &&
        Number.isSafeInteger(r.id) &&
        r.id > 0 &&
        typeof r.platform === "string" &&
        typeof r.version === "string" &&
        typeof r.extension === "string",
    ) ||
    !["none", "recommended", "forced"].includes(raw.policy.update_mode)
  )
    throw new Error(desktopT("resource.invalidRelease"));
  for (const kind of ["skills", "prompts", "plugins"] as const) {
    if (!Array.isArray(raw[kind])) throw new Error(desktopT("resource.invalidCatalog"));
    const seen = new Set<string>();
    for (const item of raw[kind]) {
      if (
        !item ||
        !validSlug(item.slug) ||
        seen.has(item.slug) ||
        typeof item.name !== "string" ||
        typeof item.version !== "string"
      )
        throw new Error(desktopT("resource.invalidItem"));
      if (
        ![item.summary, item.description, item.category, item.plugin_type].every(
          (value) => value === undefined || typeof value === "string",
        ) ||
        ![item.tags, item.modes, item.variables].every(
          (value) => value === undefined || (Array.isArray(value) && value.every((v) => typeof v === "string")),
        )
      )
        throw new Error(desktopT("resource.invalidDescription"));
      seen.add(item.slug);
      if (
        kind === "prompts"
          ? typeof item.body !== "string"
          : !Number.isSafeInteger(item.size) || !/^[a-f0-9]{64}$/.test(item.sha256 || "")
      )
        throw new Error(desktopT("resource.invalidContent"));
    }
  }
  return raw;
}
async function boundedBody(response: Response, max: number, onChunk?: (n: number) => void) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error(desktopT("resource.emptyResponse"));
  let n = 0;
  const parts: Uint8Array[] = [];
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      n += part.value.byteLength;
      if (n > max) throw new Error(desktopT("resource.responseTooLarge"));
      parts.push(part.value);
      onChunk?.(n);
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  }
  return Buffer.concat(parts, n);
}
type Marker = InstalledResource & { accounts?: string[] };
function readMarker(dir: string): Marker | undefined {
  const file = path.join(dir, MARKER);
  if (!fs.lstatSync(file, { throwIfNoEntry: false })?.isFile()) return;
  try {
    const record: Marker = JSON.parse(fs.readFileSync(file, "utf8"));
    if (
      record &&
      record.source === "remote:" + record.slug &&
      validSlug(record.slug) &&
      path.basename(dir) === "remote-" + record.slug &&
      typeof record.name === "string" &&
      typeof record.version === "string" &&
      /^[a-f0-9]{64}$/.test(record.sha256)
    )
      return record;
  } catch {
    /* A damaged marker does not hide other locally installed resources. */
  }
}
export class ClientResourceStore {
  private pending?: Promise<ClientResourceState>;
  private busy = new Set<string>();
  private cache?: { etag: string; catalog: ClientCatalog };
  private error = "";
  private verified = false;
  private recoveredStaging = false;
  constructor(
    private root: () => string,
    private fetcher: typeof fetch,
    private platform: string,
    private appVersion: string,
    private changed: () => void,
    private progress: ResourceProgress,
    private pluginsChanged: () => void,
    private account: () => string = () => "",
    private hydrateMedia?: (catalog: ClientCatalog) => Promise<void>,
  ) {}
  private accountKey() {
    const id = this.account();
    return id ? createHash("sha256").update(id).digest("hex") : "";
  }

  private base(kind: ClientPackageKind) {
    return path.join(this.root(), kind === "skills" ? "skills" : "extensions");
  }
  private remoteDir(kind: ClientPackageKind, slug: string) {
    return path.join(this.base(kind), "remote-" + slug);
  }
  private cachePath() {
    return path.join(this.root(), "client-catalog.json");
  }
  catalog() {
    if (!this.cache) {
      try {
        const file = JSON.parse(fs.readFileSync(this.cachePath(), "utf8"));
        this.cache = { etag: file.version === 2 ? String(file.etag || "") : "", catalog: validateCatalog(file.catalog) };
        registerCatalogMedia(this.cache.catalog);
      } catch {
        this.cache = { etag: "", catalog: emptyCatalog() };
      }
    }
    return this.cache.catalog;
  }
  private installed(kind: ClientPackageKind) {
    const base = this.base(kind);
    const entries: Record<string, InstalledResource> = Object.create(null);
    if (!fs.existsSync(base)) return entries;
    for (const entry of fs.readdirSync(base, { withFileTypes: true })) {
      if (!entry.isDirectory() || !entry.name.startsWith("remote-")) continue;
      const item = readMarker(path.join(base, entry.name));
      if (item) {
        const { accounts, ...record } = item;
        if (kind === "plugins") record.enabled = Array.isArray(accounts) && accounts.includes(this.accountKey());
        entries[item.slug] = record;
      }
    }
    return entries;
  }
  state(): ClientResourceState {
    this.recover();
    const skills = this.installed("skills");
    registerInstalledSkillImages(Object.values(skills));
    return {
      catalog: this.catalog(),
      installed: { skills, plugins: this.installed("plugins") },
      offline: !!this.error,
      catalogVerified: this.verified,
      error: this.error || undefined,
      platform: this.platform,
      appVersion: this.appVersion,
    };
  }
  private recover() {
    if (!this.recoveredStaging) {
      // No entry here is discoverable. A process exit may leave a partially extracted package.
      const staging = path.join(this.root(), "client-resource-staging");
      if (fs.existsSync(staging)) {
        for (const entry of fs.readdirSync(staging, { withFileTypes: true })) {
          if (entry.isDirectory() && /^(install|remove)-[a-zA-Z0-9]+$/.test(entry.name))
            fs.rmSync(path.join(staging, entry.name), { recursive: true, force: true });
        }
      }
      this.recoveredStaging = true;
    }
    const root = path.join(this.root(), "client-resource-backup");
    if (!fs.existsSync(root)) return;
    for (const kind of ["skills", "plugins"] as const) {
      const base = path.join(root, kind);
      if (!fs.existsSync(base)) continue;
      for (const backup of fs.readdirSync(base, { withFileTypes: true })) {
        if (!backup.isDirectory() || !validSlug(backup.name)) continue;
        const dir = this.remoteDir(kind, backup.name);
        const old = path.join(base, backup.name);
        if (fs.lstatSync(dir, { throwIfNoEntry: false })) fs.rmSync(old, { recursive: true });
        else fs.renameSync(old, dir);
      }
    }
  }
  refresh() {
    if (!this.pending)
      this.pending = this.fetchCatalog().finally(() => {
        this.pending = undefined;
      });
    return this.pending;
  }
  private async fetchCatalog() { return this.state(); }
  private notify(kind: ClientPackageKind, wasActive = false) {
    if (kind === "skills") broadcastSkillLibraryChanged();
    else if (wasActive) this.pluginsChanged();
    this.changed();
  }
  private acquire(kind: ClientPackageKind, slug: string) {
    checkIdentity(kind, slug);
    const key = kind + "/" + slug;
    if (this.busy.has(key)) throw new Error(desktopT("resource.busy"));
    this.recover();
    this.busy.add(key);
    return () => this.busy.delete(key);
  }
  async install(_kind: ClientPackageKind, _slug: string): Promise<never> { throw new Error("Local packages only"); }
  uninstall(kind: ClientPackageKind, slug: string) {
    const release = this.acquire(kind, slug);
    try {
      this.recover();
      const old = this.installed(kind)[slug];
      if (old) {
        const parent = path.join(this.root(), "client-resource-staging");
        fs.mkdirSync(parent, { recursive: true });
        const trash = fs.mkdtempSync(path.join(parent, "remove-"));
        fs.renameSync(this.remoteDir(kind, slug), path.join(trash, "package"));
        this.notify(kind, old.enabled);
        fs.rmSync(trash, { recursive: true, force: true });
      }
      return this.state();
    } finally {
      release();
    }
  }
  async setPluginEnabled(slug: string, enabled: boolean, confirm: (record: InstalledResource) => Promise<boolean>) {
    const release = this.acquire("plugins", slug);
    try {
      const record = this.state().installed.plugins[slug];
      if (!record || typeof enabled !== "boolean") throw new Error(desktopT("resource.pluginMissing"));
      const account = this.accountKey();
      if (!account) throw new Error(desktopT("account.signInFirst"));
      if (record.enabled !== enabled && (!enabled || (await confirm(record)))) {
        if (account !== this.accountKey()) throw new Error(desktopT("account.changed"));
        const dir = this.remoteDir("plugins", slug);
        const marker = readMarker(dir);
        if (!marker || record.sha256 !== marker.sha256) throw new Error(desktopT("resource.pluginChanged"));
        const accounts = new Set(Array.isArray(marker.accounts) ? marker.accounts : []);
        if (enabled) {
          const command = marker.manifest?.command;
          if (marker.plugin_type === "mcp" && typeof command === "string" && command.startsWith("./"))
            fs.chmodSync(path.join(dir, command), 0o700);
          accounts.add(account);
        } else accounts.delete(account);
        writeJsonFileAtomic(path.join(dir, MARKER), { ...marker, enabled: false, accounts: Array.from(accounts) });
        this.notify("plugins", true);
      }
      return this.state();
    } finally {
      release();
    }
  }
  releaseUrl(_id: number): never { throw new Error("No remote releases"); }
  harnessPlugins() {
    this.recover();
    const extensions: string[] = [];
    const mcp: Record<string, unknown>[] = [];
    for (const plugin of Object.values(this.installed("plugins"))) {
      if (!plugin.enabled || !plugin.manifest) continue;
      const dir = this.remoteDir("plugins", plugin.slug);
      const manifest = plugin.manifest;
      if (plugin.plugin_type === "mcp") {
        const serverName =
          plugin.slug.length <= 32
            ? plugin.slug
            : plugin.slug.slice(0, 20) + "-" + createHash("sha256").update(plugin.slug).digest("hex").slice(0, 10);
        mcp.push(
          typeof manifest.url === "string"
            ? { serverName, transport: "streamable-http", url: manifest.url }
            : { serverName, transport: "stdio", command: manifest.command, args: manifest.args ?? [], cwd: dir },
        );
      } else if (typeof manifest.entry === "string") extensions.push(path.join(dir, manifest.entry));
    }
    return {
      extensions,
      mcp,
      skillRoot: this.base("skills"),
      extensionRoot: extensions.length ? this.base("plugins") : undefined,
    };
  }
}
export function createResourceStore(
  platform: string,
  version: string,
  changed: () => void,
  progress: ResourceProgress,
  pluginsChanged: () => void,
) {
  return new ClientResourceStore(
    getSettingsRoot,
    appFetch,
    platform,
    version,
    changed,
    progress,
    pluginsChanged,
    () => "local",
    hydrateLibraryMedia,
  );
}

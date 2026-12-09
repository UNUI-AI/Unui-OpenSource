export type ClientPackageKind = "skills" | "plugins";
export type ClientResource = {
  slug: string;
  name: string;
  version: string;
  media_url?: string;
  /** Cover explicitly published in the LocalProvider catalog, before library enrichment. */
  published_media_url?: string;
  media_type?: "image" | "video";
  description?: string;
  category?: string;
  category_names?: Record<string, string>;
  localized?: Record<string, { name: string; description?: string }>;
  tags?: string[];
  summary?: string;
  body?: string;
  variables?: string[];
  modes?: string[];
  plugin_type?: string;
  manifest?: Record<string, unknown>;
  size?: number;
  sha256?: string;
  package_url?: string;
  package_format?: string;
};
export type ClientRelease = {
  id: number;
  platform: string;
  version: string;
  extension: string;
  size: number;
  sha256: string;
  changelog?: string;
  published_at?: string;
};
export type ClientCatalog = {
  releases: ClientRelease[];
  policy: {
    minimum_version: string;
    update_mode: "none" | "recommended" | "forced";
    changelog: string;
    announcement: string;
  };
  skills: ClientResource[];
  prompts: ClientResource[];
  plugins: ClientResource[];
};
export type InstalledResource = ClientResource & { source: string; enabled: boolean; sha256: string };
export type ClientResourceState = {
  catalog: ClientCatalog;
  installed: Record<ClientPackageKind, Record<string, InstalledResource>>;
  offline: boolean;
  catalogVerified?: boolean;
  error?: string;
  platform: string;
  appVersion: string;
};
export type ResourceProgress = (kind: ClientPackageKind, slug: string, received: number, total: number) => void;
export interface ClientResourcesBridge {
  list(): Promise<ClientResourceState>;
  refresh(): Promise<ClientResourceState>;
  install(kind: ClientPackageKind, slug: string): Promise<ClientResourceState>;
  uninstall(kind: ClientPackageKind, slug: string): Promise<ClientResourceState>;
  setPluginEnabled(slug: string, enabled: boolean): Promise<ClientResourceState>;
  openRelease(id: number): Promise<void>;
  onProgress(listener: ResourceProgress): () => void;
  onChanged(listener: () => void): () => void;
}

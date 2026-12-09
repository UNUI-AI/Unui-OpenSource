import { LIBRARY_ORIGIN } from "../shared/libraryMedia";
import type { ClientCatalog } from "../shared/contracts/clientResources";

let skillPreviews: ClientCatalog["skills"] = [];
const publishedCovers = new Set<string>();
export const isPublishedCover = (url: string) => publishedCovers.has(url);
const mediaUrls = new Set<string>();

let installedImages = new Set<string>();
export function registerInstalledSkillImages(skills: ClientCatalog["skills"]) {
  installedImages = new Set(skills.flatMap(item =>
    item.media_url?.startsWith("https://") && item.media_type !== "video" ? [item.media_url.split("#")[0]] : []));
}

export function isLibraryCover(url: string) {
  return isOnlineLibraryMedia(url) || installedImages.has(url);
}

export function registerCatalogMedia(catalog: ClientCatalog) {
  skillPreviews = catalog.skills;
  mediaUrls.clear();
  publishedCovers.clear();
  for (const item of catalog.prompts) {
    if (item.published_media_url?.startsWith("https://")) publishedCovers.add(item.published_media_url);
  }
  for (const item of [...catalog.skills, ...catalog.prompts]) {
    if (item.media_url?.startsWith("https://")) mediaUrls.add(item.media_url.split("#")[0]);
  }
}

export function catalogSkillPreviews() {
  return skillPreviews;
}

export function isOnlineLibraryMedia(url: string) {
  return url.startsWith(LIBRARY_ORIGIN + "/") || mediaUrls.has(url);
}

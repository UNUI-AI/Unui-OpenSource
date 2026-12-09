import { desktopT } from "../desktopStrings";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { unzipSync } from "fflate";
import { skillPackageIdentity } from "../skills/skillPackage";
import type { ClientResource } from "../shared/contracts/clientResources";

export const MAX_PACKAGE = 32 * 1024 * 1024;
export const MARKER = ".ovia-remote";
export const VALID_SLUG = /^[a-z0-9][a-z0-9_-]{0,95}$/;
const reservedDevice = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i;
export function validSlug(slug: unknown): slug is string {
  return typeof slug === "string" && VALID_SLUG.test(slug) && !reservedDevice.test(slug);
}
const MAX_INFLATED = 128 * 1024 * 1024;
function safePath(name: string) {
  return (
    name.length <= 1024 &&
    !/[<>"|?*\\:\x00-\x1f]/.test(name) &&
    name
      .split("/")
      .every(
        (segment) =>
          segment &&
          Buffer.byteLength(segment, "utf8") <= 255 &&
          segment !== "." &&
          segment !== ".." &&
          segment.trim() === segment &&
          !segment.endsWith(".") &&
          !reservedDevice.test(segment) &&
          segment.toLowerCase() !== MARKER &&
          segment !== "__proto__",
      )
  );
}

// Only create ordinary files in a new directory. ZIP attributes never create links or devices.
export function unpackResource(bytes: Uint8Array, root: string, required: string) {
  let size = 0;
  const names = new Set<string>();
  const files = unzipSync(bytes, {
    filter(info) {
      const name = info.name.replace(/\/$/, "");
      const key = name.normalize("NFC").toLowerCase();
      if (!safePath(name) || names.has(key) || names.size >= 2048) throw new Error(desktopT("resource.archivePaths"));
      names.add(key);
      size += info.originalSize;
      if (size > MAX_INFLATED) throw new Error(desktopT("resource.archiveLarge"));
      return (
        !info.name.endsWith("/") &&
        !name.split("/").some((s) => s === "__MACOSX" || s === ".DS_Store" || s.startsWith("._"))
      );
    },
  });
  const paths = Object.keys(files);
  const prefix = Object.hasOwn(files, required) ? "" : paths[0]?.split("/")[0] + "/";
  if (!Object.hasOwn(files, prefix + required) || paths.some((name) => !name.startsWith(prefix)))
    throw new Error(desktopT("resource.archiveMissing", {file:required}));
  for (const [name, data] of Object.entries(files)) {
    const relative = name.slice(prefix.length);
    if (required === "SKILL.md" && /^assets\/(cover|preview)\.(png|jpe?g|webp)$/i.test(relative)) continue;
    const target = path.join(root, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, data, { flag: "wx", mode: 0o600 });
  }
}

export function preparePackage(
  dir: string,
  bytes: Buffer,
  item: ClientResource,
  kind: "skills" | "plugins",
  mime: string,
) {
  if (bytes.length !== item.size || createHash("sha256").update(bytes).digest("hex") !== item.sha256)
    throw new Error(desktopT("resource.archiveChecksum"));
  if (kind === "skills") {
    unpackResource(bytes, dir, "SKILL.md");
    const identity = skillPackageIdentity(fs.readFileSync(path.join(dir, "SKILL.md"), "utf8"));
    if (identity.error || !identity.name) throw new Error(identity.error || desktopT("resource.skillNoName"));
    return undefined;
  }
  const manifestPath = path.join(dir, "manifest.json");
  if (mime.split(";")[0] === "application/json") fs.writeFileSync(manifestPath, bytes, { flag: "wx", mode: 0o600 });
  else unpackResource(bytes, dir, "manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as Record<string, unknown>;
  if (item.plugin_type === "mcp") {
    if (typeof manifest.url === "string") {
      const endpoint = new URL(manifest.url);
      if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password)
        throw new Error(desktopT("resource.mcpHttps"));
    } else if (
      typeof manifest.command !== "string" ||
      !manifest.command.trim() ||
      (manifest.args !== undefined &&
        (!Array.isArray(manifest.args) || !manifest.args.every((a) => typeof a === "string")))
    )
      throw new Error(desktopT("resource.mcpCommand"));
    if (typeof manifest.command === "string" && manifest.command.startsWith("./")) {
      const command = manifest.command.slice(2);
      if (!safePath(command) || !fs.statSync(path.join(dir, command), { throwIfNoEntry: false })?.isFile())
        throw new Error(desktopT("resource.mcpPackageCommand"));
    }
  } else {
    const entry = typeof manifest.entry === "string" ? manifest.entry.replace(/^\.\//, "") : undefined;
    manifest.entry = entry;
    if (
      typeof entry !== "string" ||
      !safePath(entry) ||
      !/(?:\.(?:[cm]?js|ya?ml)|(?:^|\/)package\.json)$/i.test(entry) ||
      !fs.statSync(path.join(dir, entry), { throwIfNoEntry: false })?.isFile()
    )
      throw new Error(desktopT("resource.extensionEntry"));
  }
  return manifest;
}

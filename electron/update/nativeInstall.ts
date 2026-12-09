import fs from "node:fs";
import path from "node:path";
import yaml from "js-yaml";
import { spawnSync } from "node:child_process";

export function supportsNativeInstall(platform: string): boolean {
  if (platform === "windows-x64") {
    // NSIS uses this installed config to verify the publisher before executing an update.
    try {
      const config = yaml.load(fs.readFileSync(path.join(process.resourcesPath, "app-update.yml"), "utf8")) as { publisherName?: unknown };
      const names = [config?.publisherName].flat();
      return names.length > 0 && names.every(name => typeof name === "string" && name.trim().length > 0);
    } catch {
      return false;
    }
  }
  if (!platform.startsWith("mac-")) return false;
  const result = spawnSync("/usr/bin/codesign", ["-dv", "--verbose=4", process.execPath], { encoding: "utf8", timeout: 3000 });
  return result.status === 0 && /^Authority=Developer ID Application:/m.test(result.stderr);
}


export function updatePlatform(platform: NodeJS.Platform, arch: string): string | null {
  if (platform === "darwin" && (arch === "x64" || arch === "arm64")) return `mac-${arch}`;
  return platform === "win32" && arch === "x64" ? "windows-x64" : null;
}

export function updateFeed(_platform: string): never { throw new Error("No update service") }
export function releaseArtifact(_files: readonly { url: string }[], _platform: string | null): URL | null { return null }

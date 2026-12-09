const fs = require('node:fs');
const { normalizeArch } = require('./packaging/native-binaries.cjs');
const { execFileSync } = require("node:child_process");
const path = require("node:path");
const { prunePlatformBinaries } = require("./packaging/platform-binaries.cjs");
// eslint-disable-next-line @typescript-eslint/no-require-imports -- electron-builder 以 CommonJS 加载本钩子，取同目录的 CommonJS 模块只有 require（上面三行的存量冻结在 eslint-suppressions.json）
const { writeInstallerManifest } = require("./packaging/installer-manifest.cjs");

exports.default = async function afterPack(context) {
  const resourcesPath = context.electronPlatformName === "darwin"
    ? path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`, "Contents", "Resources")
    : path.join(context.appOutDir, "resources");
  const archive = path.join(resourcesPath, "app.asar");
  const { statFile } = require("@electron/asar");
  const manifest = JSON.parse(fs.readFileSync(path.join(context.packager.projectDir, "package.json"), "utf8"));
  const missing = Object.keys(manifest.dependencies).filter(name => {
    try {
      return !statFile(archive, path.join("node_modules", name, "package.json"));
    } catch {
      return true;
    }
  });
  if (missing.length) {
    throw new Error(`Missing runtime dependencies in app.asar: ${missing.join(", ")}. Package with ${manifest.packageManager}.`);
  }
  const harnessStage = path.join(context.packager.projectDir, '.tmp', 'harness-runtime', context.electronPlatformName + '-' + normalizeArch(context.arch));
  const harnessTarget = path.join(resourcesPath, 'harness');
  const windows = context.electronPlatformName === 'win32';
  const omit = new Set();
  const platform = context.electronPlatformName;
  if (platform === 'darwin') omit.add(path.join('node_modules', '@mixmark-io', 'domino', 'test'));
  if (windows || platform === 'darwin') {
    const officeScope = path.join('node_modules', '@deepseek-ai');
    const engineDir = path.join(harnessStage, officeScope, 'libreoffice-kit-' + platform + '-' + normalizeArch(context.arch));
    const metadata = path.join(engineDir, 'prebuilds.json');
    if (fs.existsSync(metadata)) {
      const engine = JSON.parse(fs.readFileSync(metadata, 'utf8'));
      if (engine.platform !== platform + '-' + normalizeArch(context.arch) || engine.status !== 'built' ||
          !fs.statSync(path.join(engineDir, engine.engine.executable)).isFile() ||
          !fs.statSync(path.join(engineDir, engine.engine.programDirectory)).isDirectory()) {
        throw new Error('Incomplete native Office payload: ' + engineDir);
      }
      omit.add(path.join(officeScope, 'libreoffice-kit-wasm'));
    }
    const bundledPnpm = path.join(harnessStage, 'primary-runtime', 'dependencies', 'pnpm');
    if (fs.existsSync(path.join(bundledPnpm, 'dist', 'pnpm.mjs')) &&
        require(path.join(bundledPnpm, 'package.json')).version === require(path.join(harnessStage, 'node_modules/pnpm/package.json')).version) {
      omit.add(path.join('node_modules', 'pnpm'));
    }
  }
  fs.cpSync(harnessStage, harnessTarget, { recursive: true, verbatimSymlinks: true, filter(file) {
    const relative = path.relative(harnessStage, file);
    if (omit.has(relative) || (windows && relative.toLowerCase().endsWith('.pdb'))) return false;
    if (relative.split(path.sep)[0] === 'primary-runtime') return true;
    const name = path.basename(file);
    if (platform === 'darwin' && /\.d\.(?:mts|cts)$/.test(name)) return false;
    return name !== '.bin' && name !== '.ovia-runtime-lock' && !name.endsWith('.map') && !name.endsWith('.d.ts');
  } });
  if (platform === 'darwin') {
    // The vendor ships LibreOffice resources in an incomplete .app shell. dsoffice
    // takes its resource path from prebuilds.json and runs as a standalone executable.
    const office = path.join(harnessTarget, 'node_modules', '@deepseek-ai', 'libreoffice-kit-darwin-' + normalizeArch(context.arch));
    const oldPrefix = 'program/LibreOfficeDev.app/';
    const newPrefix = 'program/office-runtime/';
    if (fs.existsSync(path.join(office, oldPrefix))) {
      const manifestPath = path.join(office, 'prebuilds.json');
      const prebuild = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      if (prebuild.engine.programDirectory !== oldPrefix + 'Contents/Resources' ||
          fs.existsSync(path.join(office, oldPrefix, 'Contents/MacOS'))) {
        throw new Error('Review the layout of the macOS Office engine before packaging');
      }
      fs.renameSync(path.join(office, oldPrefix), path.join(office, newPrefix));
      prebuild.engine.programDirectory = newPrefix + 'Contents/Resources';
      prebuild.files = Object.fromEntries(Object.entries(prebuild.files).map(([file, hash]) =>
        [file.startsWith(oldPrefix) ? newPrefix + file.slice(oldPrefix.length) : file, hash]));
      fs.writeFileSync(manifestPath, JSON.stringify(prebuild, null, 2) + '\n');
    }
  }
  prunePlatformBinaries(path.join(harnessTarget, "node_modules"), context.electronPlatformName, context.arch);
  const unpackedNodeModulesPath = path.join(resourcesPath, "app.asar.unpacked", "node_modules");
  if (context.electronPlatformName === 'win32' && normalizeArch(context.arch) === 'arm64') {
    const mediaDir = path.join(resourcesPath, 'ffmpeg');
    fs.mkdirSync(mediaDir, { recursive: true });
    for (const tool of ['ffmpeg', 'ffprobe']) {
      const scope = '@' + tool + '-installer';
      const resolver = require.resolve(scope + '/' + tool + '/package.json');
      const source = require.resolve(scope + '/win32-x64/' + tool + '.exe', { paths: [path.dirname(resolver)] });
      fs.copyFileSync(source, path.join(mediaDir, tool + '.exe'));
    }
  }
  const pruned = prunePlatformBinaries(unpackedNodeModulesPath, context.electronPlatformName, context.arch);
  console.log(`[afterPack] target ${pruned.target}; removed ${pruned.removed.length} foreign-platform packages/binaries${pruned.removed.length ? `: ${pruned.removed.join(", ")}` : ""}`);

  if (context.electronPlatformName === "win32") {
    // 安装器清单必须在剪完平台二进制之后算：build/installer.nsh 卸载时只删清单里的条目（见 installer-manifest.cjs 头注释）。
    const written = writeInstallerManifest({
      appOutDir: context.appOutDir,
      projectDir: context.packager.projectDir,
      productFilename: context.packager.appInfo.productFilename,
      version: context.packager.appInfo.version,
      arch: context.arch,
      nsisOptions: context.packager.config.nsis || {},
      fileAssociations: context.packager.fileAssociations,
    });
    console.log(`[afterPack] installer manifest: ${written.manifest.files.length} files, ${written.manifest.dirs.length} dirs -> ${path.relative(context.packager.projectDir, written.nsh)}`);
    return;
  }

  if (context.electronPlatformName !== "darwin") return;

  const appPath = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  signMacSubmission(appPath, context.packager.appInfo.productFilename, normalizeArch(context.arch));
};

function signMacSubmission(appPath, product, arch) {
  const sign = ["--force", "--sign", "-", "--timestamp=none"];
  execFileSync("/usr/bin/codesign", [...sign, "--deep", appPath], { stdio: "inherit" });
  const frameworks = path.join(appPath, "Contents", "Frameworks");
  const jit = path.resolve(__dirname, "../build/ovia-jit.plist");
  const office = path.join(appPath, "Contents", "Resources", "harness", "node_modules",
    "@deepseek-ai", "libreoffice-kit-darwin-" + arch, "bin", "dsoffice");
  if (fs.existsSync(office)) {
    execFileSync("/usr/bin/codesign", [...sign, "--entitlements", jit, office], { stdio: "inherit" });
  }
  for (const suffix of ["", " (Renderer)", " (GPU)"]) {
    const helper = path.join(frameworks, product + " Helper" + suffix + ".app");
    execFileSync("/usr/bin/codesign", [...sign, "--entitlements", jit, helper], { stdio: "inherit" });
  }
  // Seal the outer bundle after changing nested signatures.
  execFileSync("/usr/bin/codesign", [...sign, "--entitlements", jit, appPath], { stdio: "inherit" });
}
exports.signMacSubmission = signMacSubmission;

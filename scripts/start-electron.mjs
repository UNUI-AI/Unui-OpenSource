import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { installChildProcessLifecycle } from "./child-process-lifecycle.mjs";
import { assertElectronBuildArtifacts } from "./electron-build-artifacts.mjs";
import { assertElectronInstallIdentity } from "./electron-install-identity.mjs";

const require = createRequire(import.meta.url);
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
assertElectronInstallIdentity(repoRoot);
const electron = require("electron");
assertElectronBuildArtifacts(repoRoot);

const env = {
  ...process.env,
  OVIA_LAUNCHER_PID: String(process.pid),
};
delete env.ELECTRON_RUN_AS_NODE;

const args = process.argv.length > 2 ? process.argv.slice(2) : ["."];

const childProcessLifecycle = installChildProcessLifecycle();
const child = childProcessLifecycle.track(spawn(electron, args, {
  stdio: "inherit",
  shell: false,
  env,
}));

child.on("exit", (code, signal) => {
  if (childProcessLifecycle.isShuttingDown()) return;
  childProcessLifecycle.shutdown("SIGTERM", code ?? (signal ? 1 : 0));
});

import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { join } from "node:path";

const execFileAsync = promisify(execFile);
const variant = process.argv[2];

if (variant !== "current" && variant !== "baseline") {
  throw new Error('Expected variant to be "current" or "baseline"');
}

const stencilBin = join(
  process.cwd(),
  "node_modules",
  ".bin",
  process.platform === "win32" ? "stencil.cmd" : "stencil",
);
const configFile =
  variant === "baseline" ? "stencil.baseline.config.ts" : "stencil.config.ts";

const child = spawn(
  stencilBin,
  ["build", "--no-cache", "--config", configFile],
  {
    env: process.env,
    stdio: ["ignore", "pipe", "pipe"],
  },
);

child.stdout.pipe(process.stdout);
child.stderr.pipe(process.stderr);

let peakDartProcesses = 0;
let peakDartRssKiB = 0;
let peakTreeRssKiB = 0;
let sampling = false;

async function sample() {
  if (sampling || child.exitCode !== null) return;
  sampling = true;

  try {
    const { stdout } = await execFileAsync("ps", [
      "-axo",
      "pid=,ppid=,rss=,command=",
    ]);
    const processes = stdout
      .split("\n")
      .map((line) => line.trim().match(/^(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/))
      .filter(Boolean)
      .map((match) => ({
        pid: Number(match[1]),
        ppid: Number(match[2]),
        rssKiB: Number(match[3]),
        command: match[4],
      }));

    const tree = new Set([child.pid]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const process of processes) {
        if (tree.has(process.ppid) && !tree.has(process.pid)) {
          tree.add(process.pid);
          changed = true;
        }
      }
    }

    const treeProcesses = processes.filter((process) => tree.has(process.pid));
    const dartProcesses = treeProcesses.filter((process) =>
      /dart.*sass\.snapshot.*--embedded/.test(process.command),
    );
    const treeRssKiB = treeProcesses.reduce(
      (total, process) => total + process.rssKiB,
      0,
    );
    const dartRssKiB = dartProcesses.reduce(
      (total, process) => total + process.rssKiB,
      0,
    );

    peakDartProcesses = Math.max(peakDartProcesses, dartProcesses.length);
    peakDartRssKiB = Math.max(peakDartRssKiB, dartRssKiB);
    peakTreeRssKiB = Math.max(peakTreeRssKiB, treeRssKiB);
  } finally {
    sampling = false;
  }
}

const startedAt = performance.now();
const monitor = setInterval(sample, 20);
await sample();

const exitCode = await new Promise((resolve, reject) => {
  child.on("error", reject);
  child.on("close", resolve);
});

clearInterval(monitor);
const durationSeconds = (performance.now() - startedAt) / 1000;

console.log("\nBenchmark result");
console.log(
  JSON.stringify(
    {
      variant,
      stencilSassVersion: variant === "current" ? "3.3.2" : "3.0.12",
      componentCount: Number.parseInt(process.env.COMPONENT_COUNT ?? "50", 10),
      durationSeconds: Number(durationSeconds.toFixed(2)),
      peakDartProcesses,
      peakDartRssMiB: Number((peakDartRssKiB / 1024).toFixed(1)),
      peakProcessTreeRssMiB: Number((peakTreeRssKiB / 1024).toFixed(1)),
      exitCode,
    },
    null,
    2,
  ),
);

process.exitCode = Number(exitCode);

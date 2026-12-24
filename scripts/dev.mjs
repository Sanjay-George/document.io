#!/usr/bin/env node
// Cross-platform one-command dev startup: env files, deps, MongoDB, backend + ui.
// Usage: node scripts/dev.mjs [--setup-only]
import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ui = path.join(root, "ui");
const isWindows = process.platform === "win32";
const NPM_DIRS = [".", "ui", "companion", "companion/ui", "plugin"];

const run = (cmd, args, cwd = root) =>
    spawnSync(cmd, args, { cwd, stdio: "inherit", shell: isWindows }).status === 0;

function fail(message) {
    console.error(`\n✖ ${message}`);
    process.exit(1);
}

function ensureEnvFile(dir) {
    const env = path.join(dir, ".env");
    if (existsSync(env)) return;
    copyFileSync(path.join(dir, ".env.example"), env);
    console.log(`• Created ${path.relative(root, env) || ".env"} from .env.example`);
}

function installDependencies(dir) {
    console.log(`• Installing dependencies in ./${path.relative(root, dir)}`);
    if (!run("npm", ["install"], dir)) fail(`npm install failed in ./${path.relative(root, dir)}`);
}

function ensureDependencies(dir) {
    if (!existsSync(path.join(dir, "node_modules"))) installDependencies(dir);
}

function startDatabase() {
    console.log("• Starting MongoDB (docker compose)");
    if (!run("docker", ["compose", "up", "-d", "mongo", "mongo-express"])) {
        fail("Could not start MongoDB. Is Docker installed and running?");
    }
}

const COLORS = { server: "\x1b[36m", ui: "\x1b[35m" };
const children = [];

/** Runs `npm run <script>` in `cwd`, prefixing each output line with `name`. */
function startService(name, script, cwd) {
    const child = spawn("npm", ["run", script], {
        cwd,
        shell: isWindows,
        detached: !isWindows, // own process group, so the whole tree can be killed
        env: { ...process.env, FORCE_COLOR: "1" },
    });
    const prefix = `${COLORS[name]}[${name}]\x1b[0m `;
    for (const stream of [child.stdout, child.stderr]) {
        let buffered = "";
        stream.on("data", (chunk) => {
            const lines = (buffered + chunk).split(/\r?\n/);
            buffered = lines.pop();
            for (const line of lines) process.stdout.write(prefix + line + "\n");
        });
    }
    child.on("exit", (code) => {
        console.log(`${prefix}exited with code ${code}`);
        shutdown(code ?? 0);
    });
    children.push(child);
}

let shuttingDown = false;
function shutdown(code = 0) {
    if (shuttingDown) return;
    shuttingDown = true;
    for (const child of children) {
        if (child.exitCode !== null) continue;
        try {
            if (isWindows) spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"]);
            else process.kill(-child.pid, "SIGTERM");
        } catch { /* already gone */ }
    }
    console.log("\nDev servers stopped. MongoDB keeps running (stop it with `make stop` / `npm run stop`).");
    process.exit(code);
}

ensureEnvFile(root);
ensureEnvFile(ui);
if (process.argv.includes("--setup-only")) {
    for (const dir of NPM_DIRS) installDependencies(path.join(root, dir));
    process.exit(0);
}
ensureDependencies(root);
ensureDependencies(ui);

startDatabase();
process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
process.on("SIGHUP", () => shutdown(0)); // terminal closed
startService("server", "dev:server", root);
startService("ui", "dev", ui);

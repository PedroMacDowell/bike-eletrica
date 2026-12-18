import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const wrangler = path.join(
  projectRoot,
  "node_modules",
  "wrangler",
  "bin",
  "wrangler.js",
);
const config = path.join(projectRoot, "dist", "server", "wrangler.json");
const storage = process.env.SFINGE_LOCAL_STATE_DIR
  ? path.resolve(process.env.SFINGE_LOCAL_STATE_DIR)
  : path.join(projectRoot, ".wrangler", "render-state");
const port = Number(process.env.PORT ?? 10000);
const accessKey = process.env.SFINGE_ACCESS_KEY;

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT precisa ser um número de porta válido.");
}
if (!accessKey || !/^[a-zA-Z0-9_-]{28}$/.test(accessKey)) {
  throw new Error("Configure SFINGE_ACCESS_KEY com a chave de 28 caracteres.");
}

mkdirSync(storage, { recursive: true });

const varsFile = path.join(storage, "render.dev.vars");
writeFileSync(
  varsFile,
  `SFINGE_ACCESS_KEY=${accessKey}\nSFINGE_TRUST_PROXY=true\n`,
  { mode: 0o600 },
);

const commonArgs = [
  "--config",
  config,
  "--local",
  "--persist-to",
  storage,
];
const migration = spawnSync(
  process.execPath,
  [
    wrangler,
    "d1",
    "migrations",
    "apply",
    "DB",
    ...commonArgs,
  ],
  { cwd: projectRoot, stdio: "inherit" },
);
if (migration.error) throw migration.error;
if (migration.status !== 0) {
  throw new Error("Não foi possível aplicar as migrações do banco local.");
}

const server = spawn(
  process.execPath,
  [
    wrangler,
    "dev",
    ...commonArgs,
    "--ip",
    "0.0.0.0",
    "--port",
    String(port),
    "--env-file",
    varsFile,
    "--inspector-port",
    "0",
  ],
  { cwd: projectRoot, stdio: "inherit" },
);

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.kill(signal));
}
server.on("error", (error) => {
  console.error("Não foi possível iniciar o serviço Render.", error);
  process.exitCode = 1;
});
server.on("close", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exitCode = code ?? 1;
});

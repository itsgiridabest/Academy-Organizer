import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build as esbuild } from "esbuild";
import esbuildPluginPino from "esbuild-plugin-pino";
import { rm, mkdir, cp, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

// Point require resolution at api-server so esbuild-plugin-pino can find pino
globalThis.require = createRequire(
  path.join(path.dirname(fileURLToPath(import.meta.url)), "artifacts/api-server/package.json"),
);

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const vercelProjectRoot = path.resolve(process.env.INIT_CWD ?? __dirname);
const outputDir = process.env.VERCEL_OUTPUT_DIR
  ? path.resolve(vercelProjectRoot, process.env.VERCEL_OUTPUT_DIR)
  : path.join(vercelProjectRoot, ".vercel/output");

async function runPnpm(args, env = {}) {
  const npmExecPath = process.env.npm_execpath;

  if (npmExecPath?.includes("pnpm")) {
    return execFileAsync(process.execPath, [npmExecPath, ...args], {
      cwd: __dirname,
      env: { ...process.env, ...env },
      maxBuffer: 10 * 1024 * 1024,
    });
  }

  const command = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
  return execFileAsync(command, args, {
    cwd: __dirname,
    env: { ...process.env, ...env },
    maxBuffer: 10 * 1024 * 1024,
  });
}

async function buildVercel() {
  const staticDir = path.join(outputDir, "static");
  const funcDir = path.join(outputDir, "functions/api/index.func");

  console.log(`Writing Vercel output to ${outputDir}`);

  // 1. Clean output dir
  await rm(outputDir, { recursive: true, force: true });
  await mkdir(staticDir, { recursive: true });
  await mkdir(funcDir, { recursive: true });

  // 2. Build Vite frontend
  console.log("Building frontend...");
  const { stdout: frontStdout, stderr: frontStderr } = await runPnpm(
    ["--filter", "@workspace/study-app", "run", "build"],
    { BASE_PATH: "/" },
  );
  if (frontStdout) process.stdout.write(frontStdout);
  if (frontStderr) process.stderr.write(frontStderr);

  // 3. Copy static files into .vercel/output/static
  console.log("Copying static files...");
  await cp(
    path.join(__dirname, "artifacts/study-app/dist/public"),
    staticDir,
    { recursive: true },
  );

  // 4. Bundle the Express API into the function directory
  console.log("Building API function...");
  await esbuild({
    entryPoints: [{ in: path.join(__dirname, "artifacts/api-server/src/app.ts"), out: "index" }],
    platform: "node",
    bundle: true,
    format: "esm",
    outdir: funcDir,
    outExtension: { ".js": ".mjs" },
    logLevel: "info",
    external: [
      "*.node",
      "sharp",
      "better-sqlite3",
      "sqlite3",
      "canvas",
      "bcrypt",
      "argon2",
      "fsevents",
      "re2",
      "farmhash",
      "xxhash-addon",
      "bufferutil",
      "utf-8-validate",
      "ssh2",
      "cpu-features",
      "dtrace-provider",
      "isolated-vm",
      "lightningcss",
      "pg-native",
      "oracledb",
      "mongodb-client-encryption",
      "nodemailer",
      "handlebars",
      "knex",
      "typeorm",
      "protobufjs",
      "onnxruntime-node",
      "@tensorflow/*",
      "@prisma/client",
      "@mikro-orm/*",
      "@grpc/*",
      "@swc/*",
      "@aws-sdk/*",
      "@azure/*",
      "@opentelemetry/*",
      "@google-cloud/*",
      "@google/*",
      "googleapis",
      "firebase-admin",
      "@parcel/watcher",
      "@sentry/profiling-node",
      "@tree-sitter/*",
      "aws-sdk",
      "classic-level",
      "dd-trace",
      "ffi-napi",
      "grpc",
      "hiredis",
      "kerberos",
      "leveldown",
      "miniflare",
      "mysql2",
      "newrelic",
      "odbc",
      "piscina",
      "realm",
      "ref-napi",
      "rocksdb",
      "sass-embedded",
      "sequelize",
      "serialport",
      "snappy",
      "tinypool",
      "usb",
      "workerd",
      "wrangler",
      "zeromq",
      "zeromq-prebuilt",
      "playwright",
      "puppeteer",
      "puppeteer-core",
      "electron",
    ],
    sourcemap: false,
    plugins: [esbuildPluginPino({ transports: ["pino-pretty"] })],
    banner: {
      js: `import { createRequire as __bannerCrReq } from 'node:module';
import __bannerPath from 'node:path';
import __bannerUrl from 'node:url';
globalThis.require = __bannerCrReq(import.meta.url);
globalThis.__filename = __bannerUrl.fileURLToPath(import.meta.url);
globalThis.__dirname = __bannerPath.dirname(globalThis.__filename);
`,
    },
  });

  // 5. Write the Vercel function config
  await writeFile(
    path.join(funcDir, ".vc-config.json"),
    JSON.stringify(
      {
        runtime: "nodejs20.x",
        handler: "index.mjs",
        launcherType: "Nodejs",
        shouldAddHelpers: true,
      },
      null,
      2,
    ),
  );

  // 6. Write the Vercel output routing config
  await writeFile(
    path.join(outputDir, "config.json"),
    JSON.stringify(
      {
        version: 3,
        routes: [
          { src: "/api/(.*)", dest: "/api/index" },
          { handle: "filesystem" },
          { src: "/(.*)", dest: "/index.html" },
        ],
      },
      null,
      2,
    ),
  );

  console.log("Vercel build complete!");
}

buildVercel().catch((err) => {
  console.error(err);
  process.exit(1);
});

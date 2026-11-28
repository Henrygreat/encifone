import { cpSync } from "node:fs";
import { isBuiltin, createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { build } from "esbuild";

const appRequire = createRequire(import.meta.url);
const runtime = resolve(process.argv[2]);
const runtimeManifest = resolve(runtime, "package.json");
const runtimeRequire = createRequire(runtimeManifest);
const { dependencies } = runtimeRequire(runtimeManifest);

async function main() {
  const result = await build({
    entryPoints: ["src/workers/index.ts"],
    outfile: resolve(runtime, "worker.cjs"),
    platform: "node",
    target: "node22",
    packages: "external",
    bundle: true,
    metafile: true,
  });
  for (const { path } of Object.values(result.metafile.outputs)[0].imports) {
    if (isBuiltin(path)) continue;
    const name = path.split("/").slice(0, path.startsWith("@") ? 2 : 1).join("/");
    if (!Object.hasOwn(dependencies, name)) {
      throw new Error(`Declare worker runtime dependency "${name}" in docker/runtime/worker/package.json.`);
    }
    runtimeRequire.resolve(path);
  }

  const prismaPackage = "@prisma/client/package.json";
  const installed = runtimeRequire.resolve(prismaPackage);
  if (runtimeRequire(prismaPackage).version !== appRequire(prismaPackage).version) {
    throw new Error("App and worker Prisma client versions must match.");
  }
  const generated = appRequire.resolve(".prisma/client/default", { paths: [appRequire.resolve(prismaPackage)] });
  cpSync(dirname(generated), resolve(dirname(installed), "../../.prisma/client"), { recursive: true });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

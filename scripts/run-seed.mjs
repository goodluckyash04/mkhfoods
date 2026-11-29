import { buildSync } from "esbuild";
import { pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";

const outfile = path.join(process.cwd(), ".next", "seed-bundle.mjs");
fs.mkdirSync(path.dirname(outfile), { recursive: true });

buildSync({
  entryPoints: [path.join(process.cwd(), "src", "db", "seed.ts")],
  outfile,
  bundle: true,
  platform: "node",
  format: "esm",
  packages: "external",
});

await import(pathToFileURL(outfile).href);

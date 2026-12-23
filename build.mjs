import { build } from "esbuild";
import { readFileSync } from "node:fs";
const { version } = JSON.parse(readFileSync("package.json"));
// es2019: also loads in the older browsers Home Assistant still serves (a wall tablet that no longer updates).
await build({ entryPoints: ["src/card.js"], outfile: "dist/ha-global-search.js", bundle: true, minify: true, format: "esm", target: "es2019", legalComments: "none", define: { __VERSION__: JSON.stringify(version) }, banner: { js: `/*! Global Search ${version} | MIT License */` } });

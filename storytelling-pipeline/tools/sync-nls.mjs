#!/usr/bin/env node
/**
 * Kopiert die NLS-Bibliothek in ein HyperFrames-Projekt.
 *   node tools/sync-nls.mjs <projektordner>
 *
 * docs/tokens.css, docs/motion.js, docs/fonts.css  → <projekt>/assets/nls/
 * assets/fonts/*.woff2                              → <projekt>/assets/fonts/
 * assets/logo/nls-logo-{white,navy}.png             → <projekt>/assets/logo/
 *
 * Quelle der Wahrheit bleibt docs/ und assets/ im Videoordner; im Projekt nie direkt ändern.
 */
import { copyFileSync, mkdirSync, readdirSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const target = process.argv[2] ? resolve(process.cwd(), process.argv[2]) : null;

if (!target || !existsSync(join(target, "hyperframes.json"))) {
  process.stderr.write("Aufruf: node tools/sync-nls.mjs <HyperFrames-Projektordner mit hyperframes.json>\n");
  process.exit(1);
}

const jobs = [
  ["docs/tokens.css", "assets/nls/tokens.css"],
  ["docs/motion.js", "assets/nls/motion.js"],
  ["docs/fonts.css", "assets/nls/fonts.css"],
  ["assets/logo/nls-logo-white.png", "assets/logo/nls-logo-white.png"],
  ["assets/logo/nls-logo-navy.png", "assets/logo/nls-logo-navy.png"],
  ...readdirSync(join(root, "assets/fonts"))
    .filter((f) => f.endsWith(".woff2"))
    .map((f) => [`assets/fonts/${f}`, `assets/fonts/${f}`]),
];

for (const [from, to] of jobs) {
  const dest = join(target, to);
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(join(root, from), dest);
}
process.stdout.write(`${jobs.length} Dateien nach ${target} kopiert\n`);

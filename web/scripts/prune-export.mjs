// Measure pages are linked with plain <a> (full page loads), so their client-navigation
// payloads (*.txt and per-segment folders) are never requested. Dropping them keeps the
// static deploy under Cloudflare's 20,000-file limit.
import fs from "node:fs";
import path from "node:path";

const dir = path.join(process.cwd(), "out", "medidas");
let removed = 0;
for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
  if (!/^\d+(\.txt)?$/.test(entry.name)) continue;
  fs.rmSync(path.join(dir, entry.name), { recursive: true, force: true });
  removed++;
}
const count = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? count(path.join(d, e.name)) : 1), 0);
const total = count(path.join(process.cwd(), "out"));
console.log(`pruned ${removed} measure payload entries; ${total} files in out/`);
if (total > 19000) {
  console.error("Too many files for Cloudflare's free tier (20,000).");
  process.exit(1);
}

// Checks that every line the game speaks has its pre-generated voice file (see generate-voices.py).
import { readFileSync, existsSync } from "node:fs";
const src = readFileSync("app/game/RestaurantScene.tsx", "utf8").replace(/\r\n/g, "\n");
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const need = [];
for (const m of src.matchAll(/who: "(\w+)", text: "((?:[^"\\]|\\.)*)"/g)) need.push([m[1], m[2]]);
const fn = src.match(/function speech\([\s\S]*?\n}\n/)[0];
for (const m of fn.matchAll(/(?:return|\?|:)\s+"((?:[^"\\]|\\.)+)"/g)) need.push(["girl", m[1]]);
for (const m of src.match(/const VERDICTS[^\n]*/)[0].matchAll(/: "([^"]+)"/g)) need.push(["girl", m[1]]);
const missing = need.filter(([w, t]) => !existsSync(`public/voices/${w}/${slug(t)}.mp3`));
console.log(`${need.length} spoken lines checked, ${missing.length} missing`);
missing.forEach(([w, t]) => console.log(`  missing: ${w}: ${t}`));
process.exit(missing.length ? 1 : 0);

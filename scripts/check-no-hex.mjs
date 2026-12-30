// US-036 CA1 / R20 : aucun code hexadécimal de couleur dans les composants et features.
// Les couleurs passent exclusivement par les tokens de globals.css.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const roots = ['src/components', 'src/features'];
const hex = /#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?(?:[0-9a-fA-F]{2})?\b/g;
const hits = [];

function walk(dir) {
  let entries;
  try { entries = readdirSync(dir); } catch { return; }
  for (const name of entries) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (/\.(tsx?|css)$/.test(name) && !/\.test\.tsx?$/.test(name)) {
      readFileSync(path, 'utf8').split('\n').forEach((line, i) => {
        for (const m of line.matchAll(hex)) hits.push(`${path}:${i + 1}  ${m[0]}`);
      });
    }
  }
}

roots.forEach(walk);
if (hits.length) {
  console.error(`Codes hexadécimaux interdits (utiliser les tokens du thème) :\n${hits.join('\n')}`);
  process.exit(1);
}
console.log('check:hex — aucun code hexadécimal dans src/components et src/features');

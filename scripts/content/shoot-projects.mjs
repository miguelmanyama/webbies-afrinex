/** Captures 16:9 des sites en ligne (rendus de secours des projets, R15).  node scripts/content/shoot-projects.mjs <dossier> */
import { chromium } from 'playwright';
const out = process.argv[2];
const b = await chromium.launch({ args: ['--disable-gpu'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
for (const [n, u] of [['onecollect', 'https://onecollect.afrinexit.com'], ['meneja', 'https://meneja.app']]) {
  await p.goto(u, { waitUntil: 'load', timeout: 90000 }).catch((e) => console.log(n, e.message));
  await p.waitForTimeout(2500);
  await p.screenshot({ path: `${out}/project-${n}.png`, timeout: 120000, animations: 'disabled' });
  console.log(n, await p.title());
}
await b.close();

// Test de fumée : lance l'appli dans Chromium, joue un scénario d'utilisation
// et vérifie qu'aucune erreur JavaScript ne survient.
// Usage : npm test            (construit puis teste dist/)
//         node tests/smoke.mjs <url> [prefixe-captures]
import { chromium } from 'playwright';
import { spawn, execSync } from 'node:child_process';

let url = process.argv[2], server = null;
const shots = process.argv[3];
if (!url) {
  execSync('npx vite build', { stdio: 'ignore' });
  server = spawn('npx', ['vite', 'preview', '--port', '4174', '--strictPort'], { stdio: 'ignore', detached: true });
  url = 'http://localhost:4174/';
  for (let i = 0; i < 100; i++) {
    try { await fetch(url); break; } catch { await new Promise(r => setTimeout(r, 200)); }
  }
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 850 } });
page.setDefaultTimeout(3000);
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
await page.goto(url);
await page.waitForTimeout(500);

const step = async (name, fn) => { try { await fn(); } catch (e) { errors.push(name + ': ' + e.message); } await page.waitForTimeout(120); };
const shot = async n => shots && page.screenshot({ path: `${shots}-${n}.png` });

// 2D : sélection, propriétés, rotation, duplication, annulation
await step('sélection Key', () => page.click('[data-pick="3"]'));
await step('optique', () => page.selectOption('#p_head', 'spot'));
await step('gobo', () => page.selectOption('#p_gobo', 'blinds'));
await step('variateur', () => page.fill('#p_dim', '55').catch(() => page.$eval('#p_dim', el => { el.value = 55; el.dispatchEvent(new Event('input')); el.dispatchEvent(new Event('change')); })));
await step('rotation', () => page.keyboard.press('r'));
await step('dupliquer', () => page.keyboard.press('Control+d'));
await shot('edit');
await step('annuler', () => page.keyboard.press('Control+z'));
await step('échap', async () => { await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press('Escape'); });
// caméra
await step('sélection caméra', () => page.click('[data-pick="2"]'));
await step('capteur', () => page.selectOption('#p_sensor', 'ff'));
await step('zoom', () => page.selectOption('[data-cam=lens]', 'z24-70'));
await step('focale max', () => page.click('[data-cz=max]'));
await step('échap', async () => { await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press('Escape'); });
// réflecteur
await step('sélection réflecteur', () => page.click('[data-pick="6"]'));
await step('surface', () => page.selectOption('#p_sub', 'silver'));
await step('retourner', () => page.click('[data-act=flip]'));
await step('échap', async () => { await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press('Escape'); });
// bibliothèque : poser un projecteur et un drapeau
await step('choisir HMI', () => page.click('[data-id="L:hmi"]'));
await step('poser HMI', () => page.mouse.click(900, 300));
await step('choisir drapeau', () => page.click('[data-id="M:1"]'));
await step('poser drapeau', () => page.mouse.click(800, 600));
// flèche caméra
await step('outil flèche', () => page.keyboard.press('c'));
await step('tracer flèche', async () => { await page.mouse.move(400, 700); await page.mouse.down(); await page.mouse.move(600, 720, { steps: 5 }); await page.mouse.up(); });
// sélection par zone, déplacement de groupe
await step('zone', async () => { await page.mouse.move(300, 120); await page.mouse.down(); await page.mouse.move(1000, 780, { steps: 5 }); await page.mouse.up(); });
await step('pivoter groupe', () => page.keyboard.press('r'));
await step('échap', async () => { await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press('Escape'); });
// options et sets
await step('fausses couleurs', () => page.click('[data-o=fc]'));
await step('set nuit', () => page.click('[data-set=night]'));
await step('azimut', () => page.$eval('#s_az', el => { el.value = 120; el.dispatchEvent(new Event('input')); el.dispatchEvent(new Event('change')); }));
await shot('night');
await step('fausses couleurs off', () => page.click('[data-o=fc]'));
// 3D
await step('3D', () => page.click('#b3d'));
await step('orbite', async () => { await page.mouse.move(700, 600); await page.mouse.down(); await page.mouse.move(760, 560, { steps: 4 }); await page.mouse.up(); });
await step('marche', () => page.click('[data-m3=walk]'));
await step('avancer', async () => { await page.keyboard.down('z'); await page.waitForTimeout(200); await page.keyboard.up('z'); });
await step('vue caméra', () => page.click('[data-m3=cam]'));
await shot('cam');
await step('dessus', () => page.click('[data-m3=top]'));
await step('2D', () => page.click('#b3d'));
// export / import
await step('exporter', () => page.click('#bExport'));
const exported = await page.$eval('#mtx', el => el.value).catch(() => '');
await step('fermer', () => page.click('#mClose'));
await step('nouveau', () => page.click('#bNew'));
await step('importer', async () => { await page.click('#bImport'); await page.fill('#mtx', exported); await page.click('#mLoad'); });
await step('image', async () => { await page.click('#bImg'); await page.click('#mClose'); });
await shot('final');

const state = await page.evaluate(() => localStorage.getItem('pdf_plan'));
const nObjs = JSON.parse(state || '{"objs":[]}').objs.length;
console.log('éléments dans le plan :', nObjs);
console.log('empreinte de l\'état :', state ? state.length + ' car.' : 'vide');
if (process.env.DUMP) console.log(state);
await browser.close();
if (server) process.kill(-server.pid);
if (errors.length || nObjs < 10) { console.error('ÉCHEC', errors); process.exit(1); }
console.log('OK : aucune erreur');

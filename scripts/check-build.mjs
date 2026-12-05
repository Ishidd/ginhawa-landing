import { readFile, readdir, stat } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';
import assert from 'node:assert/strict';

const root = resolve('dist');
async function files(dir) {
  const paths = await Promise.all((await readdir(dir, { withFileTypes: true })).map(entry => entry.isDirectory() ? files(join(dir, entry.name)) : join(dir, entry.name)));
  return paths.flat();
}
const built = await files(root);
const pages = built.filter(path => path.endsWith('.html'));
let checked = 0;
for (const page of pages) {
  const html = await readFile(page, 'utf8');
  assert.equal((html.match(/<h1\b/g) || []).length, 1, `${page}: expected one h1`);
  assert.match(html, /name="description"/);
  assert.doesNotMatch(html, /<script\b(?![^>]*\b(?:src=|type="application\/ld\+json"))[^>]*>\s*[^<\s]/i, 'Inline scripts would be blocked by the Vercel CSP');
  assert.doesNotMatch(html, /href="[^"]*(?:apps\.apple|play\.google)/, 'Unconfigured app-store CTAs must remain hidden');
  for (const match of html.matchAll(/href="(mailto:[^"]+)"/g)) assert.equal(match[1], 'mailto:ginhawa.support@gmail.com', 'Only the app support email is approved');
  for (const match of html.matchAll(/\b(?:src|href|poster)="([^"<>]+)"/g)) {
    const url = new URL(match[1].replaceAll('&amp;', '&'), `https://build.local/${page.slice(root.length + 1).replaceAll('\\', '/')}`);
    if (url.origin !== 'https://build.local') continue;
    let target = resolve(root, '.' + decodeURIComponent(url.pathname));
    assert.ok(target.startsWith(root), 'Asset outside build');
    if (url.pathname.endsWith('/')) target = join(target, 'index.html');
    await stat(target).catch(() => { throw new Error(`Broken reference in ${page}: ${match[1]}`); });
    if (url.hash && extname(target) === '.html') {
      const linked = await readFile(target, 'utf8');
      assert.ok(linked.includes(`id="${decodeURIComponent(url.hash.slice(1))}"`), `Missing anchor ${match[1]}`);
    }
    checked++;
  }
}
const home = await readFile(join(root, 'index.html'), 'utf8');
assert.match(home, /<section[^>]+id="team"/, 'Homepage needs the team section');
for (const name of ['Kenneth Terrado Reyes', 'Julius Linel Patio', 'John Miguel Gutierrez', 'Jhon Leoniel Carnites']) assert.ok(home.includes(name), `Team member missing: ${name}`);
assert.match(home, /href="https:\/\/github\.com\/Ishidd"/, 'Lead developer GitHub link missing');
assert.ok(home.indexOf('id="team"') < home.indexOf('id="faq"'), 'Team section must come before the FAQ');
assert.match(home, /<h2 id="faq-title"><em>FAQs<\/em><\/h2>/, 'FAQ heading should read FAQs in the accent color');
assert.ok(home.includes('Can I download ginhawa now?'), 'FAQ uses the lowercase brand name');
assert.ok(home.indexOf('What is ginhawa?') < home.indexOf('Can I download ginhawa now?'), 'FAQ opens with What is ginhawa?');
assert.match(home, /stress check app and wellness app[^<]*Registered Guidance Counselor \(RGC\)[^<]*stress factors/, 'What is ginhawa? explains the app');
assert.ok(home.indexOf('id="faq"') < home.indexOf('id="download"'), 'Get started panel must come after the FAQ');
assert.ok(!home.includes('for a calmer day.</em>'), 'Old download section must be gone');
for (const label of ['01 · Our purpose', '02 · Meet Chika', '03 · The experience', '04 · AI guidance']) assert.ok(home.includes(label), `Chapter label missing: ${label}`);
const ld = [...home.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(match => JSON.parse(match[1]));
assert.ok(ld.length >= 1, 'Homepage needs JSON-LD');
const app = ld.flat().find(item => item['@type'] === 'MobileApplication');
assert.equal(app?.author?.name, 'Kenneth Terrado Reyes');
assert.deepEqual(app.author.sameAs, ['https://github.com/Ishidd']);
assert.deepEqual(app.contributor.map(person => person.name), ['Julius Linel Patio', 'John Miguel Gutierrez', 'Jhon Leoniel Carnites']);
assert.match(home, /<title>[^<]*Stress Check App PH[^<]*Student[^<]*STI College Caloocan[^<]*<\/title>/, 'Title needs student search words');
assert.ok(home.includes('Your stress check app in the PH.'), 'Hero names the stress check app PH');
assert.match(home, /name="description" content="[^"]*stress check app[^"]*PH[^"]*stress app/, 'Description carries the stress app keywords');
assert.match(app.keywords, /stress app, stress check app, stress check app PH/, 'JSON-LD keywords missing');
assert.doesNotMatch(home, /therapy|diagnos(?:e|is) your/i);
assert.doesNotMatch(home, /—/, 'No em dashes in homepage copy');
await stat(join(root, 'sitemap.xml'));
const questionnaires = await readFile(join(root, 'stress-questionnaires', 'index.html'), 'utf8');
for (const name of ['PSS-10', 'Kessler K6', 'PSQ-20', 'Cohen', 'Kessler, R. C.', 'Fliege']) assert.ok(questionnaires.includes(name), `Questionnaires page missing: ${name}`);
assert.match(questionnaires, /name="description" content="[^"]*PSS-10 app[^"]*K6 app[^"]*PSQ-20 app/, 'Questionnaires page needs its app keywords');
assert.doesNotMatch(questionnaires, /—/, 'No em dashes on the questionnaires page');
assert.ok(home.includes('href="/stress-questionnaires/"'), 'Footer and homepage link the questionnaires page');
assert.ok((await readFile(join(root, 'sitemap.xml'), 'utf8')).includes('/stress-questionnaires/'), 'Sitemap lists the questionnaires page');
for (const match of home.matchAll(/<meta (?:property|name)="(?:og|twitter):(?:image|url)" content="([^"]*)"/g)) assert.match(match[1], /^https:\/\//, 'Social preview URLs must be absolute');
for (const path of built.filter(file => ['.js', '.html', '.css', '.json'].includes(extname(file)))) {
  const text = await readFile(path, 'utf8');
  assert.doesNotMatch(text, /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/);
  if (path.endsWith('.html') && !path.includes('delete-account')) assert.doesNotMatch(text, /AIza[0-9A-Za-z_-]{30,}|firebaseConfig|firebaseapp\.com|collection\(db,/);
}
const scripts = built.filter(path => path.endsWith('.js'));
const scriptBytes = (await Promise.all(scripts.map(path => stat(path)))).reduce((sum, item) => sum + item.size, 0);
const marketingScripts = new Set();
for (const page of pages.filter(path => !path.includes('delete-account'))) {
  for (const match of (await readFile(page, 'utf8')).matchAll(/<script[^>]+src="([^"]+)"/g)) if (match[1].startsWith('/')) marketingScripts.add(resolve(root, '.' + match[1]));
}
const marketingBytes = (await Promise.all([...marketingScripts].map(path => stat(path)))).reduce((sum, item) => sum + item.size, 0);
assert.ok(marketingBytes < 20000, 'Marketing entry scripts budget exceeded');
// The requested R3F/Three/GSAP renderer is a separate, near-viewport dynamic import.
const orbScripts = scripts.filter(path => /[\\/]AdaptiveGuidanceOrb\.[^\\/]+\.js$/.test(path));
const orbBytes = (await Promise.all(orbScripts.map(path => stat(path)))).reduce((sum, item) => sum + item.size, 0);
assert.ok(scriptBytes - orbBytes < 850000, 'Non-orb browser scripts budget exceeded');
assert.ok(orbBytes < 1400000, 'Lazy 3D renderer budget exceeded');
console.log(`PASS: ${pages.length} pages; ${checked} local references; no missing anchors/assets; deployment CSP compatible; no private keys or unconfigured store links; approved support email only; Firebase clients limited to the deletion surface. Initial marketing JS: ${marketingBytes.toLocaleString()} bytes; lazy 3D renderer: ${orbBytes.toLocaleString()} bytes; total browser JS: ${scriptBytes.toLocaleString()} bytes.`);

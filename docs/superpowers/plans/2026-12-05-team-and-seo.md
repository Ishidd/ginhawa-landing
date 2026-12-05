# Team section and SEO Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a "Built by students, for students" team section to the homepage and rewrite the homepage search wording, with JSON-LD and a sitemap.

**Architecture:** One new Astro component (`Team.astro`) rendered after `<Faq />` in `src/pages/index.astro`, styled in `src/styles/cinematic.css` with existing tokens.
SEO lives in the `<head>` of `index.astro`: new title, description, and a JSON-LD block.
A static `public/sitemap.xml` is referenced from `public/robots.txt`.
`scripts/check-build.mjs` is the project's test and gains the new assertions.

**Tech Stack:** Astro 7 static output, plain CSS, Node 24 assertion script.

**Spec:** `docs/superpowers/specs/2026-12-05-team-and-seo-design.md`

## Global Constraints

- Never use the em dash in copy; use "-".
- No diagnosis or treatment wording ("therapy", "mental health treatment"), per PRODUCT.md.
- The visible hero headline "Find your calm, one moment at a time." stays.
- No portfolio link, no member photos, no separate /team/ page.
- No new dependencies (no @astrojs/sitemap).
- The Vercel CSP forbids executable inline scripts; JSON-LD is data and is the only allowed inline `<script>`.
- Canonical site URL: `https://ginhawa-ph.vercel.app` (from `.env.example`), used when `Astro.site` is unset.
- Reduced motion, keyboard access and responsive layouts are required (reuse `.reveal`).

## Review Focus

- 390px mobile width: the featured card and the three member cards must stack with no horizontal overflow.
- Long names ("Julius Linel Patio", "John Miguel Gutierrez") must wrap without breaking the card layout.
- The GitHub link opens github.com/Ishidd and has an accessible name naming Kenneth Reyes, not just "GitHub".
- JSON-LD must be valid JSON after Astro escaping (no `&quot;` from `{}` interpolation; use `set:html={JSON.stringify(...)}`).
- Only one `<h1>` per page still holds after adding the section (team headings are `h2`/`h3`).

---

### Task 1: Team section

**Files:**
- Create: `src/data/team.ts`
- Create: `src/components/Team.astro`
- Modify: `src/pages/index.astro` (import, render `<Team />` after `<Faq />`)
- Modify: `src/styles/cinematic.css` (append `.team*` rules)
- Test: `scripts/check-build.mjs`

**Interfaces:**
- Produces: `src/data/team.ts` exporting `team: { name: string; role: string; github?: string }[]`, in this exact order, used by Task 2's JSON-LD:
  1. `Kenneth Reyes` - `Lead Developer & UI/UX Designer` - `https://github.com/Ishidd`
  2. `Julius Linel Patio` - `Assistant Developer, QA & Research`
  3. `John Miguel Gutierrez` - `Visual Assets & QA`
  4. `Jhon Leoniel Carnites` - `Research & Documentation`

- [ ] **Step 1: Add failing assertions to `scripts/check-build.mjs`** (after the page loop, reading `dist/index.html`)

```js
const home = await readFile(join(root, 'index.html'), 'utf8');
assert.match(home, /<section[^>]+id="team"/, 'Homepage needs the team section');
for (const name of ['Kenneth Reyes', 'Julius Linel Patio', 'John Miguel Gutierrez', 'Jhon Leoniel Carnites']) assert.ok(home.includes(name), `Team member missing: ${name}`);
assert.match(home, /href="https:\/\/github\.com\/Ishidd"/, 'Lead developer GitHub link missing');
```

- [ ] **Step 2: Run the check and see it fail**

Run: `npx astro build && npm run check`
Expected: FAIL with "Homepage needs the team section".
(`npm run build` also queries GitHub releases; `npx astro build` is enough locally.)

- [ ] **Step 3: Implement**

`Team.astro`: `<section class="team section wrap" id="team" aria-labelledby="team-title">`, heading `<h2 id="team-title">Built by students, <em>for students.</em></h2>`, intro `<p>ginhawa is a BSCS capstone project by four students at STI College Caloocan.</p>`.
Kenneth gets a featured card (larger, first); the other three sit in a three-column row below, one column on mobile.
Each card: initials monogram (no photos), `h3` name, role line.
Kenneth's card has `<a href="https://github.com/Ishidd" rel="me noopener" target="_blank" aria-label="Kenneth Reyes on GitHub">GitHub ↗</a>`.
Cards reuse `var(--surface)`, `var(--line)`, `var(--mint)`, radius 16px like `.faq-card`, and `.reveal`.

- [ ] **Step 4: Run the check and see it pass**

Run: `npx astro build && npm run check`
Expected: `PASS: ...`

- [ ] **Step 5: Visual check** at 1440px and 390px in the browser pane (`npm run preview`): no overflow, cards aligned, focus ring on the GitHub link.

- [ ] **Step 6: Commit** `feat: add team section to landing page`

### Task 2: SEO wording, JSON-LD and sitemap

**Files:**
- Modify: `src/pages/index.astro` (head `title`, `description`, JSON-LD; hero subline)
- Modify: `scripts/check-build.mjs` (allow ld+json, assert it)
- Create: `public/sitemap.xml`
- Modify: `public/robots.txt`

**Interfaces:**
- Consumes: `team` from `src/data/team.ts`.

- [ ] **Step 1: Add failing assertions**

Change the inline-script assertion to skip `type="application/ld+json"`:
`/<script\b(?![^>]*\b(?:src=|type="application\/ld\+json"))[^>]*>\s*[^<\s]/i`.
Then for the homepage:

```js
const ld = [...home.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
assert.ok(ld.length >= 1, 'Homepage needs JSON-LD');
const app = ld.flat().find(item => item['@type'] === 'MobileApplication');
assert.equal(app.author.name, 'Kenneth Reyes');
assert.deepEqual(app.author.sameAs, ['https://github.com/Ishidd']);
assert.match(home, /<title>[^<]*Student[^<]*STI College Caloocan[^<]*<\/title>/, 'Title needs student search words');
assert.doesNotMatch(home, /therapy|diagnos(?:e|is) your/i);
await stat(join(root, 'sitemap.xml'));
```

- [ ] **Step 2: Run and see it fail** - `npx astro build && npm run check`, expected FAIL "Homepage needs JSON-LD".

- [ ] **Step 3: Implement**

Exact copy:
- `title`: `ginhawa | Student Stress Check & Wellbeing App - STI College Caloocan`
- `description`: `ginhawa is a student wellbeing app for STI College Caloocan. Take a stress check, log your daily mood, and get small, guided steps toward a calmer day.`
- Hero subline becomes: `A stress check and wellbeing app for students.<br class="desktop-break" /> Find small steps toward a calmer day.`

JSON-LD (`<script type="application/ld+json" set:html={JSON.stringify(ld)} />`), an array of:
- `WebSite`: name `ginhawa`, url = site URL.
- `MobileApplication`: name `ginhawa`, operatingSystem `Android`, applicationCategory `LifestyleApplication`, description = description, url = site URL, `author` = Person `Kenneth Reyes`, jobTitle `Lead Developer & UI/UX Designer`, `sameAs: ['https://github.com/Ishidd']`, `contributor` = the other three as Person with `jobTitle`, `sourceOrganization` = `{ "@type": "CollegeOrUniversity", name: "STI College Caloocan" }`.

`public/sitemap.xml`: `/`, `/support-resources/`, `/privacy/`, `/terms/`, `/disclaimer/`, `/delete-account/` under `https://ginhawa-ph.vercel.app`.
`robots.txt`: append `Sitemap: https://ginhawa-ph.vercel.app/sitemap.xml`.

- [ ] **Step 4: Run and see it pass** - `npx astro build && npm run check`, expected `PASS: ...`.

- [ ] **Step 5: Validate** the built JSON-LD by eye against schema.org types; check the hero subline at 390px does not wrap badly.

- [ ] **Step 6: Commit** `feat: improve landing page SEO with structured data and sitemap`

### After both tasks

You push to GitHub yourself, then submit `https://ginhawa-ph.vercel.app/sitemap.xml` in Google Search Console.
Add `ginhawa-ph.vercel.app` to the GitHub profile's website field so the link runs both ways.

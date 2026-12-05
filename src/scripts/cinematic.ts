import { screens, screenPath, type ScreenTheme } from '../data/showcase';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const carousel = document.querySelector<HTMLElement>('.screen-carousel')!;
const phones = [...carousel.querySelectorAll<HTMLButtonElement>('.gallery-phone')];
let theme: ScreenTheme = 'dark';
let active = 'home';
let position = 0;
let destination = 0;
let animation = 0;
let moveRevision = 0;
const decodedImages = new Map<string, Promise<HTMLImageElement>>();
function loadScreenshot(source: string) {
  let ready = decodedImages.get(source);
  if (!ready) {
    const image = new Image();
    image.src = source;
    ready = image.decode().then(() => image).catch(error => { decodedImages.delete(source); throw error; });
    decodedImages.set(source, ready);
  }
  return ready;
}
async function decodePhone(phone: HTMLButtonElement) {
  const image = phone.querySelector('img')!;
  // A hidden, transformed phone must not wait for native lazy-loading heuristics.
  image.loading = 'eager';
  await image.decode();
}
let order = [...screens].sort((a, b) => a[theme] - b[theme]);


// Sample the track itself throughout the tween. Interpolating only end transforms
// would make a straight diagonal move, not the shallow spatial arc in the brief.
function paintPhones() {
  const mobile = carousel.clientWidth < 760;
  const radius = mobile ? Math.min(365, carousel.clientWidth * .62) : Math.min(590, carousel.clientWidth * .54);
  for (const phone of phones) {
    const index = order.findIndex(screen => screen.id === phone.dataset.screenId);
    let offset = ((index - position + 4.5) % 9 + 9) % 9 - 4.5;
    const angle = offset * .48;
    const x = Math.sin(angle) * radius;
    const z = (Math.cos(angle) - 1) * radius - Math.abs(offset) * 34;
    const y = (1 - Math.cos(angle)) * 62;
    const isActive = phone.dataset.screenId === active;
    const visible = Math.abs(offset) < 2.7;
    phone.style.transform = `translateX(-50%) translate3d(${x}px,${y}px,${z}px) rotateY(${-offset * 17}deg) scale(${1 - Math.min(Math.abs(offset), 3) * .055})`;
    phone.style.filter = `brightness(${1 - Math.min(Math.abs(offset), 3) * .18})`;
    phone.style.opacity = String(clamp(3 - Math.abs(offset), 0, 1));
    phone.style.visibility = visible ? 'visible' : 'hidden';
    phone.style.zIndex = String(10 - Math.round(Math.abs(offset) * 2));
    phone.tabIndex = visible ? 0 : -1;
    phone.setAttribute('aria-pressed', String(isActive));
    phone.setAttribute('aria-hidden', String(!visible));
  }
}

function caption() {
  const screen = screens.find(screen => screen.id === active)!;
  document.querySelector('#screen-announcement')!.textContent = `Screen ${screen[theme]} of 9: ${screen.title}. ${screen.description}`;
  document.querySelector('.gallery-count b')!.textContent = String(screen[theme]).padStart(2, '0');
  document.querySelectorAll<HTMLButtonElement>('.feature-menu button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.focusScreen === active)));
}

async function moveTo(target: number) {
  const revision = ++moveRevision;
  destination = target;
  const targetScreen = order[((target % 9) + 9) % 9];
  carousel.setAttribute('aria-busy', 'true');
  try {
    await Promise.all(phones.map(decodePhone));
  } catch {
    if (revision !== moveRevision) return;
    destination = order.findIndex(screen => screen.id === active);
    carousel.setAttribute('aria-busy', 'false');
    document.querySelector('#screen-announcement')!.textContent = 'This screen could not load. Please try again.';
    return;
  }
  if (revision !== moveRevision) return;
  cancelAnimationFrame(animation);
  carousel.setAttribute('aria-busy', 'false');
  active = targetScreen.id;
  caption();
  const from = position;
  const started = performance.now();
  const frame = (now: number) => {
    const progress = reducedMotion.matches ? 1 : clamp((now - started) / 850, 0, 1);
    // Quintic ease-out: deliberate travel, soft landing, no overshoot while reading.
    position = from + (target - from) * (1 - Math.pow(1 - progress, 5));
    paintPhones();
    if (progress < 1) animation = requestAnimationFrame(frame);
  };
  animation = requestAnimationFrame(frame);
}

phones.forEach(phone => phone.addEventListener('click', () => {
  if (suppressClick) return;
  const index = order.findIndex(screen => screen.id === phone.dataset.screenId);
  const current = ((destination % 9) + 9) % 9;
  const delta = ((index - current + 13) % 9) - 4;
  moveTo(destination + delta);
}));
document.querySelectorAll<HTMLElement>('[data-focus-screen]').forEach(control => control.addEventListener('click', () => {
  const index = order.findIndex(screen => screen.id === control.dataset.focusScreen);
  if (index < 0) return;
  const current = ((destination % 9) + 9) % 9;
  const delta = ((index - current + 13) % 9) - 4;
  moveTo(destination + delta);
}));
document.querySelectorAll<HTMLButtonElement>('[data-step]').forEach(button => button.addEventListener('click', () => moveTo(destination + Number(button.dataset.step))));
carousel.addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  // Keep keyboard focus stable when the previously focused side phone retreats.
  carousel.focus({preventScroll:true});
  if (event.key === 'Home') moveTo(0);
  else if (event.key === 'End') moveTo(8);
  else moveTo(destination + (event.key === 'ArrowRight' ? 1 : -1));
});

let gesture: {x:number; y:number; id:number} | null = null;
let suppressClick = false;
carousel.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  gesture = {x:event.clientX, y:event.clientY, id:event.pointerId};
  suppressClick = false;
});
carousel.addEventListener('pointermove', event => {
  if (!gesture || gesture.id !== event.pointerId) return;
  const dx = event.clientX - gesture.x;
  const dy = event.clientY - gesture.y;
  if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.3) {
    suppressClick = true;
    carousel.setPointerCapture(event.pointerId);
  }
});
carousel.addEventListener('pointerup', event => {
  if (!gesture || gesture.id !== event.pointerId) return;
  const dx = event.clientX - gesture.x;
  const dy = event.clientY - gesture.y;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) moveTo(destination + (dx < 0 ? 1 : -1));
  gesture = null;
  // The click synthesized after pointerup must not select the phone underneath.
  setTimeout(() => { suppressClick = false; }, 0);
});
carousel.addEventListener('pointercancel', () => {gesture = null; suppressClick = false;});

let themeRevision = 0;
document.querySelectorAll<HTMLButtonElement>('[data-theme]').forEach(button => button.addEventListener('click', async () => {
  const next = button.dataset.theme as ScreenTheme;
  const revision = ++themeRevision;
  // Clicking the already displayed theme cancels a pending opposite-theme load.
  if (next === theme) { carousel.setAttribute('aria-busy', 'false'); return; }
  carousel.setAttribute('aria-busy', 'true');
  let prepared: HTMLImageElement[];
  try {
    prepared = await Promise.all(phones.map(phone => {
      const screen = screens.find(screen => screen.id === phone.dataset.screenId)!;
      return loadScreenshot(screenPath(screen, next));
    }));
  } catch {
    if (revision !== themeRevision) return;
    carousel.setAttribute('aria-busy', 'false');
    document.querySelector('#screen-announcement')!.textContent = 'That theme could not load. Please try again.';
    return;
  }
  if (revision !== themeRevision) return;
  ++moveRevision;
  cancelAnimationFrame(animation);
  // Swap already decoded image elements together, then change the track order.
  // The current theme remains fully visible until every replacement is ready.
  phones.forEach((phone, index) => {
    const old = phone.querySelector('img')!;
    const replacement = prepared[index];
    for (const attribute of old.attributes) if (attribute.name !== 'src') replacement.setAttribute(attribute.name, attribute.value);
    replacement.loading = 'eager';
    old.replaceWith(replacement);
  });
  theme = next;
  order = [...screens].sort((a, b) => a[theme] - b[theme]);
  position = destination = order.findIndex(screen => screen.id === active);
  document.querySelector('.theme-switch')!.setAttribute('data-theme', theme);
  document.querySelectorAll<HTMLButtonElement>('.theme-switch button').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  carousel.setAttribute('aria-busy', 'false');
  caption();
  paintPhones();
}));
// Warm the actual DOM images before the gallery enters view, including hidden neighbors.
const galleryPreload = new IntersectionObserver(entries => {
  if (!entries.some(entry => entry.isIntersecting)) return;
  galleryPreload.disconnect();
  void Promise.allSettled(phones.map(decodePhone));
}, {rootMargin:'700px'});
galleryPreload.observe(carousel);
new ResizeObserver(paintPhones).observe(carousel);
paintPhones();

// Like the supplied line-draw reference, the tip follows a reading line at 55%
// of the viewport. The SVG lives in page space; it never continues into the footer.
const journey = document.querySelector<SVGSVGElement>('.scroll-journey')!;
const path = journey.querySelector<SVGPathElement>('.journey-draw')!;
const trail = journey.querySelector<SVGPathElement>('.journey-trail')!;
const tip = journey.querySelector<SVGGElement>('.journey-tip')!;
// Chapters in reading order. The route is one spine in the left page margin, so it
// never crosses content; it swings into the centre only in the open space above FAQ.
const sections = ['home', 'why', 'chika', 'explore', 'personalized', 'team', 'faq'].map(id => document.getElementById(id)!);
const nodes = [...journey.querySelectorAll<SVGCircleElement>('.journey-node')];
const main = document.querySelector<HTMLElement>('#main')!;
const hero = document.querySelector<HTMLElement>('.hero')!;
const heroPhone = document.querySelector<HTMLElement>('.hero-phone')!;
let pathLength = 0;
let mainTop = 0;
let startY = 0;
// Chika merges into each chapter at its label and emerges below its content.
let chapters: {merge:number; emerge:number; label:HTMLElement}[] = [];
let scrollFrame = 0;
let measureFrame = 0;
let tiltX = 0, tiltY = 0;
let targetDistance = 0;
let drawnDistance = 0;
let journeyFrame = 0;
let journeyTime = 0;

function lengthAtY(y: number) {
  if (pathLength === 0 || y <= startY) return 0;
  let low = 0, high = pathLength;
  for (let i = 0; i < 18; i++) {
    const middle = (low + high) / 2;
    if (path.getPointAtLength(middle).y < y) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

function measure() {
  measureFrame = 0;
  mainTop = main.getBoundingClientRect().top + scrollY;
  const pageWidth = main.clientWidth;
  // No route on phones: there is no free margin for it beside the content.
  if (innerWidth <= 760) {
    pathLength = 0;
    chapters = [];
    journey.classList.remove('is-measured');
    document.querySelectorAll('.eyebrow.is-merged').forEach(label => label.classList.remove('is-merged'));
    return;
  }
  // Layout offsets ignore reveal transforms, so the route stays still as text enters.
  const layoutBox = (element: HTMLElement) => {
    let x = 0, y = 0;
    for (let item: HTMLElement | null = element; item && item !== main; item = item.offsetParent as HTMLElement | null) {
      x += item.offsetLeft;
      y += item.offsetTop;
    }
    return {x, y, width: element.offsetWidth, height: element.offsetHeight};
  };
  // Bottom of what a reader sees in a section (absolute decorations excluded).
  const contentBottom = (section: HTMLElement) => Math.max(...[...section.children]
    .filter(child => child instanceof HTMLElement && getComputedStyle(child).position !== 'absolute')
    .map(child => { const box = layoutBox(child as HTMLElement); return box.y + box.height; }));
  // The spine sits halfway between the page edge and the content column.
  const x = layoutBox(sections[1].querySelector<HTMLElement>('.eyebrow')!).x / 2;
  startY = contentBottom(sections[0]) + 24;
  chapters = sections.slice(1, -1).map(section => {
    const label = section.querySelector<HTMLElement>('.eyebrow')!;
    const box = layoutBox(label);
    return {merge: box.y + box.height / 2, emerge: contentBottom(section) + 24, label};
  });
  // Final swing: below the team cards, across the open space, landing centred on FAQs.
  const heading = sections[sections.length - 1].querySelector<HTMLElement>('h2')!;
  const text = document.createRange();
  text.selectNodeContents(heading);
  const textBox = text.getBoundingClientRect();
  const endX = textBox.left - main.getBoundingClientRect().left + textBox.width / 2;
  const endY = layoutBox(heading).y - 44;
  const turnY = chapters[chapters.length - 1].emerge;
  const d = `M ${x} ${startY} V ${turnY} C ${x} ${endY - 20}, ${endX} ${turnY + 10}, ${endX} ${endY}`;
  journey.style.height = `${endY + 40}px`;
  journey.setAttribute('viewBox', `0 0 ${pageWidth} ${endY + 40}`);
  path.setAttribute('d', d);
  trail.setAttribute('d', d);
  pathLength = path.getTotalLength();
  path.style.strokeDasharray = String(pathLength);
  nodes.forEach((node, i) => {
    node.setAttribute('cx', String(x));
    node.setAttribute('cy', String(chapters[i].merge));
  });
  journey.classList.add('is-measured');
  // A resize or disclosure changes the route itself; remap in place rather than
  // tweening from obsolete coordinates. Ordinary scrolling uses the eased path.
  cancelAnimationFrame(journeyFrame);
  journeyFrame = 0;
  targetDistance = drawnDistance = lengthAtY(scrollY + innerHeight * .55 - mainTop);
  updateScroll();
  paintJourney();
}

function paintJourney() {
  path.style.strokeDashoffset = String(pathLength - drawnDistance);
  const point = path.getPointAtLength(drawnDistance);
  // Chika shrinks into a chapter as she reaches its label, hides while it is read,
  // and grows back in below its content. She stays once she lands on FAQ.
  const fade = 48;
  let presence = clamp((point.y - startY) / fade, 0, 1);
  for (const chapter of chapters) {
    const outside = point.y < chapter.merge ? chapter.merge - point.y : point.y > chapter.emerge ? point.y - chapter.emerge : 0;
    presence = Math.min(presence, clamp(outside / fade, 0, 1));
  }
  tip.setAttribute('transform', `translate(${point.x} ${point.y}) scale(${(.4 + .6 * presence).toFixed(3)})`);
  tip.style.opacity = String(presence);
  // The chapter Chika last merged into glows, and so does its dot on the spine.
  const merged = chapters.filter(chapter => drawnDistance > 0 && point.y >= chapter.merge - .5).pop();
  chapters.forEach((chapter, i) => {
    chapter.label.classList.toggle('is-merged', chapter === merged);
    nodes[i].classList.toggle('is-read', drawnDistance > 0 && point.y >= chapter.merge - .5);
  });
}

function easeJourney(now: number) {
  journeyFrame = 0;
  const dt = Math.max(0, now - journeyTime);
  journeyTime = now;
  const delta = targetDistance - drawnDistance;
  if (reducedMotion.matches || document.hidden || Math.abs(delta) < .5) {
    drawnDistance = targetDistance;
  } else {
    // Time-based damping is identical on 60/120 Hz screens. A speed ceiling
    // softens cross-page turns, with catch-up for long anchor/keyboard jumps.
    const speed = Math.max(innerWidth <= 760 ? 700 : 1100, Math.abs(delta) * 2.5);
    const step = Math.min(Math.abs(delta) * (1 - Math.exp(-dt / 280)), speed * dt / 1000);
    drawnDistance += Math.sign(delta) * step;
  }
  if (Math.abs(targetDistance - drawnDistance) < .5) drawnDistance = targetDistance;
  paintJourney();
  if (Math.abs(targetDistance - drawnDistance) >= .5) journeyFrame = requestAnimationFrame(easeJourney);
}

function updateScroll() {
  scrollFrame = 0;
  if (pathLength > 0) {
    targetDistance = lengthAtY(scrollY + innerHeight * .55 - mainTop);
    if (reducedMotion.matches || document.hidden) {
      cancelAnimationFrame(journeyFrame);
      journeyFrame = 0;
      drawnDistance = targetDistance;
      paintJourney();
    } else if (!journeyFrame) {
      journeyTime = performance.now();
      journeyFrame = requestAnimationFrame(easeJourney);
    }
  }
  const turn = 1 - clamp(scrollY / (hero.offsetHeight * .75), 0, 1);
  heroPhone.style.transform = reducedMotion.matches ? 'none' : `rotateX(${8 * turn + tiltX}deg) rotateY(${-18 * turn + tiltY}deg)`;
}
function scheduleScroll() {if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);}
function scheduleMeasure() {if (!measureFrame) measureFrame = requestAnimationFrame(measure);}
addEventListener('scroll', scheduleScroll, {passive:true});
addEventListener('resize', scheduleMeasure);
// Native FAQ disclosures and font swaps can move route anchors. Remeasure the real
// content, not just the viewport, including while an answer expands/collapses.
new ResizeObserver(scheduleMeasure).observe(main);
document.fonts.ready.then(scheduleMeasure);
measure();
hero.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || reducedMotion.matches) return;
  const bounds = hero.getBoundingClientRect();
  tiltY = (event.clientX / bounds.width - .5) * 5;
  tiltX = (.5 - (event.clientY - bounds.top) / bounds.height) * 3;
  scheduleScroll();
});
hero.addEventListener('pointerleave', () => {tiltX = 0; tiltY = 0; scheduleScroll();});

const images = [...document.querySelectorAll<HTMLImageElement>('.chika-animation')];
function applyMotion() {
  images.forEach(img => img.src = !reducedMotion.matches && !document.hidden && img.dataset.inView === 'true' ? img.dataset.animated! : (img.dataset.still || '/assets/chika-still.webp'));
  if (reducedMotion.matches) moveTo(destination);
  updateScroll();
}
const chikaObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => (entry.target as HTMLElement).dataset.inView = String(entry.isIntersecting));
  applyMotion();
}, {rootMargin:'80px'});
images.forEach(img => chikaObserver.observe(img));
reducedMotion.addEventListener('change', applyMotion);
document.addEventListener('visibilitychange', applyMotion);
applyMotion();
const reveals = new IntersectionObserver(entries => entries.forEach(entry => {
  if (entry.isIntersecting) {
    entry.target.classList.remove('reveal-wait');
    reveals.unobserve(entry.target);
  }
}), {threshold:0, rootMargin:'0px 0px -9% 0px'});
document.querySelectorAll<HTMLElement>('.reveal').forEach(element => {
  // Content is visible by default without JavaScript; never hide a restored
  // scroll position, a hash destination already on screen, or keyboard focus.
  if (!reducedMotion.matches && element.getBoundingClientRect().top >= innerHeight) element.classList.add('reveal-wait');
  reveals.observe(element);
  element.addEventListener('focusin', () => {
    element.classList.remove('reveal-wait');
    reveals.unobserve(element);
  }, {once:true});
});

// The guidance seal catches light only while the hero is in view.
const badge = document.querySelector<HTMLElement>('.validation-badge')!;
const badgeObserver = new IntersectionObserver(([entry]) => badge.classList.toggle('is-visible', entry.isIntersecting));
badgeObserver.observe(badge);
badge.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || reducedMotion.matches) return;
  const bounds = badge.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width - .5;
  const y = (event.clientY - bounds.top) / bounds.height - .5;
  badge.style.setProperty('--badge-x', `${-y * 10}deg`);
  badge.style.setProperty('--badge-y', `${x * 12}deg`);
});
badge.addEventListener('pointerleave', () => {
  badge.style.setProperty('--badge-x', '0deg');
  badge.style.setProperty('--badge-y', '0deg');
});
document.addEventListener('visibilitychange', () => badge.classList.toggle('is-hidden', document.hidden));

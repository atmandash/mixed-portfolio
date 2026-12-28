import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { createInk, TRAIL } from './ink.js';
import { mountGraphics } from './graphics.js';
import { createRibbon } from './ribbon.js';

gsap.registerPlugin(ScrollTrigger, SplitText);

const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const lerp = (a, b, t) => a + (b - a) * t;
const GROUP = 0.62; // screens of scrolling given to each group of skills
const STEP = 0.65; // screens of scrolling from one project to the next
const ease = (t) => t * t * (3 - 2 * t);

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
// Someone changing the setting mid-visit gets the matching page.
reduced.addEventListener('change', () => location.reload());

const watcher = mountGraphics(reduced.matches);

if (!reduced.matches) start().catch((e) => {
  console.error(e);
  root.classList.remove('motion'); // the still page is complete on its own
});

async function start() {
  const canvas = $('#ink');
  root.classList.add('motion');
  const base = import.meta.env.BASE_URL;
  const [ink] = await Promise.all([
    createInk(canvas, `${base}people/atman.webp`, `${base}people/suyash.webp`, `${base}scrapbook.webp`),
    document.fonts.load('850 40px "Mona Sans Variable"').catch(() => {}),
  ]);
  if (!ink) return root.classList.remove('motion');

  const strip = createRibbon($('#projects .pin'), ink.paper);
  if (strip) {
    root.classList.add('ribbon');
    strip.panels.forEach((p) => watcher.unobserve(p.art)); // the strip runs its own scenes
  }

  const lenis = new Lenis({ lerp: 0.12 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.lagSmoothing(0);

  let W, H, tall, keys, ctx, stageEnd = 0, stackEnd = 0, boardEnd = 0, contactFrom = 0;

  /* ---------- Where both inks and both portraits are at each scroll position ---------- */
  function measure() {
    W = innerWidth;
    H = innerHeight;
    tall = W < 900 || W <= H;
  }
  // Positions inside a pinned panel, unaffected by any animation in progress.
  const foot0 = (s) => { const e = $(s); return e.offsetLeft + e.offsetWidth; };
  const foot = (s) => { const e = $(s); return e.offsetTop + e.offsetHeight; };

  function plan() {
    const u = Math.min(W, H), v = H, flood = Math.hypot(W, H) * 1.25;
    const top = (s) => $(s).getBoundingClientRect().top + scrollY;
    const S = top('#top'), V = top('#stack'), P = top('#projects'), C = top('#contact');
    const end = root.scrollHeight - innerHeight;
    const gut = $('.intro').offsetLeft;
    const hold = Math.max(P + 1, C - v * 0.6); // the board keeps its green ground until the contact page nears

    // ink: [x, y, r]; portrait: [centre x, bottom, height, printed, developed]
    const k = (y, a, b, pa, pb, warp = 90, feather = 46, linear = false) => ({
      y, linear,
      ax: a[0], ay: a[1], ar: a[2], bx: b[0], by: b[1], br: b[2],
      pax: pa[0], pay: pa[1], pah: pa[2], pai: pa[3], pad: pa[4],
      pbx: pb[0], pby: pb[1], pbh: pb[2], pbi: pb[3], pbd: pb[4],
      warp, feather, fill: 0,
    });
    const cx = W / 2;
    const aA = ink.aspectA, aB = ink.aspectB;

    // The two portraits standing together: total width, and each centre, per unit of height.
    const PAIR = aA + aB - 0.13, atA = aA / 2 - PAIR / 2, atB = PAIR / 2 - aB / 2;

    // Hero: the names are placed first, then each photo hangs from the centre of its own name.
    const headA = 0.357, headB = 0.456; // where the head is across each cut-out photo, 0 to 1
    const [tagA, tagB] = $$('.tag'), tagH = tagA.offsetHeight + (tall ? 10 : 16);
    const wA = tagA.offsetWidth, wB = tagB.offsetWidth;
    const roof = (tall ? foot('.intro') + 22 : Math.max(74, H * 0.09)) + tagH;
    const most = Math.min(tall ? W * 1.24 : Infinity, (H - roof) * (tall ? 1.4 : 1.36));
    const nudge = tall ? 0 : gut - W * 0.012; // Suyash stands a little past the margin, toward the edge
    const reach = Math.max((wA + wB) / 2 + W * 0.05 + nudge, tall ? most * 0.5 : 0); // from one name's centre to the other's
    const nameB = Math.min(W - gut + nudge - wB / 2, tall ? cx + reach / 2 : W);
    const nameA = Math.max(gut + wA / 2, nameB - reach);
    const textEdge = tall ? -W : Math.max(foot0('h1'), foot0('.intro')) + 14;
    const h0 = Math.min(most, (nameB - nameA) / 0.45, (nameA - textEdge) / (headA * aA));
    const y0 = Math.max(H, roof + h0);
    const xA = nameA + (0.5 - headA) * aA * h0, xB = nameB + (0.5 - headB) * aB * h0;
    gsap.set(tagA, { x: nameA - wA / 2, y: y0 - h0 - tagH });
    gsap.set(tagB, { x: nameB - wB / 2, y: y0 - h0 - tagH });

    // Profiles: as large as the space allows.
    const person = (sel, asp, zoom) => {
      if (!tall) {
        const h = Math.min(H * zoom, (W * 0.53) / asp); // the text has the other half
        return [Math.max(H, H * 0.07 + h), h];
      }
      const free = H - foot(sel + ' .text') - 12, h = Math.min(W * 1.45, free * 1.55);
      return [H + Math.max(0, h - free), h];
    };
    const [yA, hA] = person('#atman', aA, 1.32), [yB, hB] = person('#suyash', aB, 1.5);
    const ax = tall ? cx + hA * aA * 0.1 : $('#atman .text').offsetLeft / 2, bx = tall ? cx : (foot0('#suyash .text') + W) / 2;
    const offL = -hA * 0.6, offR = W + hB * 0.6;

    // Two fields of ink, edge to edge, meeting between the figures. Each person stands on the other's colour.
    const seam = (xA + xB) / 2 + h0 * 0.03, R = Math.max(W, H) * 1.7;
    const heroA = tall ? [W * 1.25, roof - tagH + W * 0.545 + 34, W * 0.72] : [seam + R - h0 * 0.05, H * 0.42, R];
    const heroB = tall ? [-W * 0.5, H * 0.2, Math.hypot(W * 1.5, H * 0.2) * 1.12] : [seam - R - h0 * 0.02, H * 0.42, R];
    const pA0 = [xA, y0, h0, 1, 0], pB0 = [xB, y0, h0, 1, 0];

    const goneA = [offL, H, hA, 1, 0], goneB = [offR, H, hB, 1, 0];

    // Contact: between the two addresses, under the heading.
    const hBottom = $('#h-contact').offsetTop + $('#h-contact').offsetHeight - $('#contact').offsetTop;
    const mail = Math.max(...$$('address').map((e) => Math.max(...[...e.children].map((c) => c.offsetWidth))));
    const ends = $('.ends'), endsFoot = ends.offsetTop + ends.offsetHeight - $('#contact').offsetTop;
    const free = tall ? H - endsFoot - 16 : H - hBottom - 24;
    const hC = tall ? Math.min(W * 1.1, Math.max(180, free * 1.35)) : Math.min((W - 2 * (gut + mail + 22)) / PAIR, free * 1.12);
    const yC = tall ? Math.max(H, H - free + hC) : Math.max(H, hBottom + 24 + hC);
    const cA = cx + hC * atA, cB = cx + hC * atB;
    const below = (x) => [x, H + hC * 1.05, hC, 1, 0];

    // Skills: the ground changes ink with each group. [blue, yellow] printed or not, ending on the green of Projects.
    const inkA = (on) => [-W * 0.02, H * 0.85, on * flood], inkB = (on) => [W * 1.02, H * 0.15, on * flood];
    const skills = [k(V, [W * 0.2, H * 0.7, flood], [W * 1.02, H * 0.15, 0], goneA, [bx, yB - v, hB, 1, 0], 60, 40, true)];
    [[1, 0], [1, 1], [0, 1], [0, 0], [1, 0], [0, 1], [1, 1]].forEach(([a, b], i) => {
      skills.push(k(V + v * (i ? GROUP * i - 0.02 : 0.05), inkA(a), inkB(b), goneA, goneB), k(V + v * (GROUP * i + 0.28), inkA(a), inkB(b), goneA, goneB));
    });

    // Profiles are printed like the opening: each person on the other's colour.
    keys = [
      k(S, heroA, heroB, pA0, pB0),
      k(S + v * 0.26, heroA, heroB, pA0, pB0),
      k(S + v * 1.0, [W * 1.15, H * 0.9, 0], [W * 0.25, H * 0.6, flood], [ax, yA, hA, 1, 0], [offR, y0, h0, 1, 0]),
      k(S + v * 1.75, [W * 1.15, H * 0.9, 0], [W * 0.25, H * 0.6, flood], [ax, yA, hA, 1, 0], [offR, yB, hB, 1, 0]),
      k(S + v * 2.3, [W * 0.9, H * 0.6, flood * 0.72], [W * 0.1, H * 0.6, flood], [lerp(ax, offL, 0.7), yA, hA, 1, 0], [lerp(bx, offR, 0.25), yB, hB, 1, 0]),
      k(S + v * 2.8, [W * 0.75, H * 0.6, flood], [-W * 0.2, H * 0.6, 0], goneA, [bx, yB, hB, 1, 0]),
      k(S + v * 3.4, [W * 0.75, H * 0.6, flood], [-W * 0.2, H * 0.6, 0], goneA, [bx, yB, hB, 1, 0]),
      ...skills,
      k(P - v * 0.02, [cx, H * 0.6, flood], [cx, H * 0.6, flood], goneA, goneB),
      // Both portraits are off-screen here, so they change places unseen (two keys 1px apart).
      k(hold, [cx, H * 0.6, flood], [cx, H * 0.6, flood], goneA, goneB),
      k(hold + 1, [cx, H * 0.6, flood], [cx, H * 0.6, flood], below(cA), below(cB)),
      // The portraits rise at least as fast as the text above them, so they never touch it.
      k(Math.min(end, C) - Math.min(v * 0.45, H + hC * 1.05 - yC), [cx, H * 0.6, flood], [cx, H * 0.6, flood], below(cA), below(cB)),
      k(Math.min(end, C),
        tall ? [W * 0.26, H * 0.88, u * 0.36] : [cx - u * 0.3, H * 0.78, u * 0.3],
        tall ? [W * 0.78, H * 0.88, u * 0.36] : [cx + u * 0.3, H * 0.78, u * 0.3],
        [cA, yC, hC, 1, 0], [cB, yC, hC, 1, 0], 90, 46, true),
    ];
    keys[0].fill = keys[1].fill = 1;
    // The profile photos belong to the opening: they are cut off where it ends.
    stageEnd = V; stackEnd = P; boardEnd = C; contactFrom = C - v * 1.1;
  }

  const state = {};
  function sample(y) {
    let i = 0;
    while (i < keys.length - 2 && y >= keys[i + 1].y) i++;
    const a = keys[i], b = keys[i + 1];
    // Keys 1px apart are a cut, not a move.
    let t = b.y - a.y <= 1 ? 0 : gsap.utils.clamp(0, 1, (y - a.y) / (b.y - a.y));
    if (!b.linear) t = ease(t);
    for (const n in a) if (n !== 'y' && n !== 'linear') state[n] = lerp(a[n], b[n], t);
    state.clip = y < contactFrom ? Math.max(0, stageEnd - y) : 1e5;
    return state;
  }

  // The paper scrolls with the words on it, and holds still while a section is pinned.
  function paperAt(y) {
    const held = (from, to) => gsap.utils.clamp(0, to - from, y - from);
    return y - held(0, stageEnd - H) - held(stageEnd, stackEnd - H) - (strip ? held(stackEnd, boardEnd - H) : 0);
  }

  // Which point of the strip is in the middle. It rests on pairs, lingering without ever stopping dead.
  function projectAt(y) {
    const p = Math.min(strip.moves, (y - stackEnd) / (H * STEP)), i = Math.floor(p), f = p - i;
    return strip.first + (p < 0 ? p : i + lerp(f, ease(f), 0.75));
  }

  /* ---------- Page choreography ---------- */
  const lines = (el) => SplitText.create(el, { type: 'lines', mask: 'lines', linesClass: 'ln' }).lines;

  function build() {
    ctx?.revert();
    measure();
    strip?.resize();
    if (strip) $('#projects').style.height = `${(1.2 + STEP * strip.moves) * 100}svh`;
    ctx = gsap.context(() => {
      const scrub = (trigger) => ({ trigger, start: 'top top', end: 'bottom bottom', scrub: true });
      const once = (trigger, start = 'top 82%') => ({ trigger, start, once: true });

      // Opening: each person gets a full page of ink.
      const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: scrub('#top') });
      tl.to('.hero h1, .intro', { y: -36, autoAlpha: 0, duration: 0.2, ease: 'power1.in' }, 0.06)
        .to('.tag', { autoAlpha: 0, duration: 0.14 }, 0.08);
      const person = (sel, at, out) => {
        const el = $(sel);
        const parts = [$('.big', el), $('.lead', el), ...$$('.does li', el), $('.edu', el), $('.links', el)];
        tl.set(el, { visibility: 'visible' }, at)
          .fromTo(parts, { y: 34, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.26, stagger: 0.02, ease: 'power2.out' }, at);
        if (out) tl.to($('.text', el), { y: -36, autoAlpha: 0, duration: 0.2, ease: 'power1.in' }, out).set(el, { visibility: 'hidden' }, out + 0.21);
      };
      person('#atman', 0.72, 1.76);
      person('#suyash', 2.32, 0);
      tl.set({}, {}, 3.4);

      // Skills: like a camera moving over one big sheet. Each move picks its own side, and both groups
      // travel the same way, so they never cross. The words spread out as they go: whichever is ahead moves furthest.
      const st = gsap.timeline({ defaults: { ease: 'power2.inOut' }, scrollTrigger: scrub('#stack') });
      const groups = $$('.group'), names = $$('.index span');
      const sides = [[1, 0], [0, 1], [-1, 0], [1, 0], [0, -1], [-1, 0]]; // where the next group comes from
      const words = groups.map((g) => [...g.querySelectorAll('h3, li')]);
      const spread = (dx, dy) => {
        const lead = (el) => { // 0 to 1: how far ahead this word is in the direction of travel
          const g = el.closest('.group'), x = (el.offsetLeft + (dx > 0 ? el.offsetWidth : 0)) / g.clientWidth, y = el.offsetTop / g.clientHeight;
          return dx ? (dx > 0 ? x : 1 - x) : (dy > 0 ? y : 1 - y) + x * 0.04;
        };
        return { x: (n, el) => dx * innerWidth * 0.6 * lead(el), y: (n, el) => dy * innerHeight * 0.7 * lead(el) };
      };
      gsap.set(names.slice(1), { opacity: 0.45 });
      sides.forEach(([dx, dy], i) => {
        const at = GROUP * i + 0.26, time = GROUP - 0.24, out = groups[i], next = groups[i + 1];
        const to = (sign) => ({ x: () => sign * dx * innerWidth, y: () => sign * dy * innerHeight });
        st.to(out, { ...to(-1), duration: time }, at)
          .to(words[i], { ...spread(-dx, -dy), duration: time }, at)
          .set(out, { visibility: 'hidden' }, at + time)
          .fromTo(next, { ...to(1), visibility: 'visible' }, { x: 0, y: 0, duration: time }, at)
          .fromTo(words[i + 1], spread(dx, dy), { x: 0, y: 0, duration: time }, at)
          .to(names[i], { opacity: 0.45, duration: 0.1 }, at + time / 2).to(names[i + 1], { opacity: 1, duration: 0.1 }, at + time / 2);
      });
      st.fromTo('.bar-of i', { scaleX: 1 / 7 }, { scaleX: 1, duration: GROUP * 6, ease: 'none' }, 0.1);
      $$('.ghost p').forEach((p, i) => {
        const far = () => innerWidth * 0.9 - p.offsetWidth;
        st.fromTo(p, { x: i % 2 ? far : () => innerWidth * 0.1 }, { x: i % 2 ? () => innerWidth * 0.1 : far, duration: 4.2, ease: 'none' }, 0);
      });
      st.set({}, {}, 4.2);

      // Headings rise line by line; the rest follows quietly.
      ['#h-stack', '#h-projects', '#h-contact'].forEach((h) => gsap.from(lines(h), { yPercent: 105, duration: 1, stagger: 0.09, ease: 'power3.out', scrollTrigger: once(h, 'top 88%') }));
      // Projects without the strip: the five tiles are laid down on the page, one after another.
      if (!strip) gsap.from('.tile', { y: 70, rotation: (i) => [-2.5, 2, 2.5, -1.5, 2][i], autoAlpha: 0, duration: 0.95, stagger: 0.09, ease: 'power3.out', scrollTrigger: once('.board', 'top 80%') });
    });
    ScrollTrigger.refresh();
    lenis.resize(); // the page's length has just changed
    plan();
  }

  /* ---------- Pointer: a trail that pulls both inks ---------- */
  const trail = new Float32Array(TRAIL * 3);
  const pts = Array.from({ length: TRAIL }, () => ({ x: -999, y: -999 }));
  const ptr = { x: 0, y: 0, power: 0, seen: false };
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    addEventListener('pointermove', (e) => {
      if (!ptr.seen) pts.forEach((p) => { p.x = e.clientX; p.y = e.clientY; });
      const d = Math.hypot(e.clientX - ptr.x, e.clientY - ptr.y);
      if (ptr.seen) ptr.power = Math.min(1, ptr.power + d * 0.005);
      Object.assign(ptr, { x: e.clientX, y: e.clientY, seen: true });
    }, { passive: true });
  }

  /* ---------- Frame loop ---------- */
  const back = location.hash === '#projects'; // returning from a project page: no opening again
  const intro = back ? { r: 1, p: 1 } : { r: 0, p: 0 };
  const marks = $$('.mark i');
  let slow = 0, frames = 0;
  gsap.ticker.add((time, dt) => {
    lenis.raf(time * 1000);
    const s = sample(lenis.scroll);
    if (intro.r < 1) { s.ar *= intro.r; s.br *= intro.r; s.fill *= intro.r; }
    if (intro.p < 1) { s.pai *= intro.p; s.pbi *= intro.p; }

    ptr.power *= 0.96;
    let tx = ptr.x, ty = ptr.y;
    pts.forEach((p, i) => {
      const f = i ? 0.34 : 0.42;
      p.x += (tx - p.x) * f; p.y += (ty - p.y) * f; tx = p.x; ty = p.y;
      trail[i * 3] = p.x; trail[i * 3 + 1] = p.y;
      trail[i * 3 + 2] = ptr.seen ? (40 - i * 4.5) * Math.sqrt(ptr.power) : 0;
    });
    s.page = paperAt(lenis.scroll);
    ink.draw(s, time, trail);
    strip?.draw(projectAt(lenis.scroll), lenis.velocity, gsap.utils.clamp(0, 1, (lenis.scroll - boardEnd) / H + 1), lenis.scroll > stackEnd - H && lenis.scroll < boardEnd - 1);

    // The mark's two dots slide together when the inks do.
    const gap = gsap.utils.clamp(0, 1, Math.hypot(s.ax - s.bx, s.ay - s.by) / (W * 0.6));
    marks[0].style.transform = `translateX(${(1 - gap) * 7}px)`;
    marks[1].style.transform = `translateX(${(gap - 1) * 7}px)`;

    // On a slow GPU, drop canvas resolution rather than frames.
    if (++frames > 40 && document.visibilityState === 'visible') {
      slow = dt > 24 && dt < 200 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 25) { ink.soften(); slow = 0; frames = 0; }
    }
  });

  /* ---------- Navigation ---------- */
  const nav = $('.nav');
  lenis.on('scroll', ({ scroll, direction }) => {
    nav.classList.toggle('on', scroll > innerHeight * 0.2);
    if (direction) nav.classList.toggle('up', direction > 0 && scroll > innerHeight * 0.2);
  });
  const at = (s) => $(s).getBoundingClientRect().top + scrollY;
  const spot = {
    '#top': () => 0,
    '#atman': () => innerHeight * 1.4,
    '#suyash': () => innerHeight * 3.1,
    '#stack': () => at('#stack') + innerHeight * 0.05,
    '#projects': () => at('#projects'),
    '#contact': () => root.scrollHeight,
  };
  const stopFor = (i) => gsap.utils.clamp(0, strip.moves, i - 1); // the stop at which project i is in full view
  // Tabbing through the projects brings each one to the middle.
  strip?.panels.forEach((p, i) => p.link.addEventListener('focus', () => {
    if (p.link.matches(':focus-visible')) lenis.scrollTo(at('#projects') + stopFor(i) * STEP * innerHeight, { force: true });
  }));
  const go = (hash, immediate, onComplete) => spot[hash] && lenis.scrollTo(spot[hash](), { immediate, onComplete, force: true, duration: 1.6, easing: (t) => 1 - Math.pow(1 - t, 4) });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || !spot[a.hash]) return;
    e.preventDefault();
    const target = $(a.hash);
    // Focus on arrival: the profile panels are hidden until the page reaches them.
    go(a.hash, false, () => { target.tabIndex = -1; target.focus({ preventScroll: true }); });
    history.replaceState(null, '', a.hash === '#top' ? location.pathname : a.hash);
  });

  /* ---------- Go ---------- */
  build();
  if (location.hash) go(location.hash, true);
  const last = strip?.panels.findIndex((p) => p.art.dataset.art === sessionStorage.getItem('project'));
  if (back && last > 1) lenis.scrollTo(at('#projects') + stopFor(last) * STEP * innerHeight, { immediate: true, force: true });
  sessionStorage.removeItem('project');

  const w = { v: innerWidth, h: innerHeight };
  let timer;
  addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      ink.resize();
      // Phone toolbars change the height constantly; only a real resize rebuilds.
      if (innerWidth !== w.v || Math.abs(innerHeight - w.h) > 140) { w.v = innerWidth; w.h = innerHeight; build(); }
    }, 160);
  });

  if (!back) gsap.timeline()
    .to(intro, { r: 1, duration: 1.8, ease: 'power3.out' }, 0.05)
    .to(intro, { p: 1, duration: 1.4, ease: 'power2.inOut' }, 0.25)
    .from('h1 span, .intro > *', { y: 40, opacity: 0, duration: 0.95, stagger: 0.08, ease: 'power3.out' }, 0.45)
    .from('.tag', { opacity: 0, duration: 0.7, stagger: 0.12 }, 1.3)
    .from('.nav > *', { opacity: 0, duration: 0.7 }, 0.8);

  // For checking layouts: where the inks and portraits are right now.
  if (import.meta.env.DEV) window.__ink = { state, ink };
}

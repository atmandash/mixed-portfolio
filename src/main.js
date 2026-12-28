import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { createInk, TRAIL } from './ink.js';

gsap.registerPlugin(ScrollTrigger, SplitText);

const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
// Someone changing the setting mid-visit gets the matching page.
reduced.addEventListener('change', () => location.reload());

if (!reduced.matches) start().catch((e) => {
  console.error(e);
  root.classList.remove('motion'); // the still page is complete on its own
});

async function start() {
  const canvas = $('#ink');
  root.classList.add('motion');
  const base = import.meta.env.BASE_URL;
  const [ink] = await Promise.all([
    createInk(canvas, `${base}people/atman.webp`, `${base}people/suyash.webp`),
    document.fonts.load('850 40px "Mona Sans Variable"').catch(() => {}),
  ]);
  if (!ink) return root.classList.remove('motion');

  const lenis = new Lenis({ lerp: 0.12 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.lagSmoothing(0);

  let W, H, tall, keys, ctx, stageEnd = 0, contactFrom = 0;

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
    const S = top('#top'), V = top('#stack'), K = top('#skills'), P = top('#projects'), L = top('#lost'), C = top('#contact');
    const end = root.scrollHeight - innerHeight;
    const gut = $('.intro').offsetLeft;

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
    const person = (sel, asp) => {
      if (!tall) {
        const room = W / 2 - gut * 0.6; // the text has the other half
        const h = Math.min(H * 1.14, room / asp);
        return [Math.max(H, H * 0.08 + h), h];
      }
      const free = H - foot(sel + ' .text') - 12, h = Math.min(W * 1.45, free * 1.55);
      return [H + Math.max(0, h - free), h];
    };
    const [yA, hA] = person('#atman', aA), [yB, hB] = person('#suyash', aB);
    const ax = tall ? cx + hA * aA * 0.1 : gut * 0.3 + (hA * aA) / 2, bx = tall ? cx : W * 0.77;
    const offL = -hA * 0.6, offR = W + hB * 0.6;

    // Two fields of ink, edge to edge, meeting between the figures. Each person stands on the other's colour.
    const seam = (xA + xB) / 2 + h0 * 0.03, R = Math.max(W, H) * 1.7;
    const heroA = tall ? [W * 1.25, roof - tagH + W * 0.545 + 34, W * 0.72] : [seam + R - h0 * 0.05, H * 0.42, R];
    const heroB = tall ? [-W * 0.5, H * 0.2, Math.hypot(W * 1.5, H * 0.2) * 1.12] : [seam - R - h0 * 0.02, H * 0.42, R];
    const pA0 = [xA, y0, h0, 1, 0], pB0 = [xB, y0, h0, 1, 0];

    const cy = tall ? H * 0.575 : H * 0.57;
    const vr = tall ? Math.min(W * 0.47, H * 0.22) : Math.min(H * 0.38, W * 0.265);
    const side = (d) => (tall ? [[cx, cy - d, vr], [cx, cy + d, vr]] : [[cx - d, cy, vr], [cx + d, cy, vr]]);
    const [f1, f2] = side(tall ? vr * 1.06 : vr * 1.3), [n1, n2] = side(vr * 0.56);
    const goneA = [offL, H, hA, 0, 1], goneB = [offR, H, hB, 0, 1];

    // Contact: between the two addresses, under the heading.
    const hBottom = $('#h-contact').offsetTop + $('#h-contact').offsetHeight - $('#contact').offsetTop;
    const mail = Math.max(...$$('address').map((e) => Math.max(...[...e.children].map((c) => c.offsetWidth))));
    const ends = $('.ends'), endsFoot = ends.offsetTop + ends.offsetHeight - $('#contact').offsetTop;
    const free = tall ? H - endsFoot - 16 : H - hBottom - 24;
    const hC = tall ? Math.min(W * 1.1, Math.max(180, free * 1.35)) : Math.min((W - 2 * (gut + mail + 22)) / PAIR, free * 1.12);
    const yC = tall ? Math.max(H, H - free + hC) : Math.max(H, hBottom + 24 + hC);
    const cA = cx + hC * atA, cB = cx + hC * atB;
    const below = (x) => [x, H + hC * 1.05, hC, 1, 0];

    keys = [
      k(S, heroA, heroB, pA0, pB0),
      k(S + v * 0.26, heroA, heroB, pA0, pB0),
      k(S + v * 1.0, [W * 0.25, H * 0.6, flood], [W * 1.15, H * 0.9, 0], [ax, yA, hA, 1, 1], [offR, y0, h0, 1, 0]),
      k(S + v * 1.75, [W * 0.25, H * 0.6, flood], [W * 1.15, H * 0.9, 0], [ax, yA, hA, 1, 1], [offR, yB, hB, 1, 0]),
      k(S + v * 2.3, [W * 0.1, H * 0.6, flood], [W * 0.9, H * 0.6, flood * 0.72], [offL, yA, hA, 1, 1], [lerp(bx, offR, 0.4), yB, hB, 1, 0.1]),
      k(S + v * 2.8, [-W * 0.2, H * 0.6, 0], [W * 0.75, H * 0.6, flood], goneA, [bx, yB, hB, 1, 1]),
      k(S + v * 3.4, [-W * 0.2, H * 0.6, 0], [W * 0.75, H * 0.6, flood], goneA, [bx, yB, hB, 1, 1]),
      k(V, f1, f2, goneA, [bx, yB - v, hB, 0.999, 1], 24, 20, true),
      k(V + v * 0.25, f1, f2, goneA, [bx, yB - v * 1.25, hB, 0, 1], 24, 20, true),
      k(V + v * 0.95, n1, n2, goneA, goneB, 16, 16),
      k(V + v * 1.7, n1, n2, goneA, goneB, 16, 16),
      // Skills: the circles leave upward with the section and wait as two small pools at the edges.
      k(K, [-W * 0.02, H * 0.2, u * 0.13], [W * 1.02, H * 0.8, u * 0.16], goneA, goneB, 60, 40),
      k(Math.max(K + 1, P - v * 0.7), [-W * 0.02, H * 0.7, u * 0.13], [W * 1.02, H * 0.3, u * 0.16], goneA, goneB, 60, 40),
      k(P - v * 0.02, [cx, H * 0.6, flood], [cx, H * 0.6, flood], goneA, goneB),
      k(L - v * 0.9, [cx, H * 0.6, flood], [cx, H * 0.6, flood], goneA, goneB),
      // Lost and Found: yellow drains to one drop, which drifts down the page beside the text.
      k(L, [cx, H * 0.6, flood], [W * 0.95, H * 0.95, u * 0.12], goneA, goneB, 60, 40),
      k(C - v * 1.0 - 1, [cx, H * 0.6, flood], [W * 1.0, H * 0.25, u * 0.12], goneA, goneB, 60, 40),
      // Both portraits are off-screen here, so they change places unseen (two keys 1px apart).
      k(C - v * 1.0, [cx, H * 0.6, flood], [W * 1.0, H * 0.25, u * 0.12], below(cA), below(cB), 60, 40),
      // The portraits rise at least as fast as the text above them, so they never touch it.
      k(Math.min(end, C) - Math.min(v * 0.45, H + hC * 1.05 - yC), [W * 0.3, H * 0.6, flood], [W * 0.98, H * 0.6, u * 0.16], below(cA), below(cB)),
      k(Math.min(end, C),
        tall ? [W * 0.26, H * 0.88, u * 0.36] : [cx - u * 0.3, H * 0.78, u * 0.3],
        tall ? [W * 0.78, H * 0.88, u * 0.36] : [cx + u * 0.3, H * 0.78, u * 0.3],
        [cA, yC, hC, 1, 0], [cB, yC, hC, 1, 0], 90, 46, true),
    ];
    keys[0].fill = keys[1].fill = 1;
    // The profile photos belong to the opening: they are cut off where it ends.
    stageEnd = V; contactFrom = C - v * 1.1;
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

  /* ---------- Page choreography ---------- */
  const lines = (el) => SplitText.create(el, { type: 'lines', mask: 'lines', linesClass: 'ln' }).lines;

  // The 27 is a counter: each digit is a strip of numbers behind a window.
  $$('.dig').forEach((d, i) => {
    const to = +d.textContent, run = i ? [...Array(10 + to + 1).keys()].map((n) => n % 10) : [...Array(to + 1).keys()];
    d.innerHTML = `<span>${run.map((n) => `<b>${n}</b>`).join('')}</span>`;
    d.firstChild.dataset.run = run.length;
  });

  function build() {
    ctx?.revert();
    measure();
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
      person('#suyash', 2.45, 0);
      tl.set({}, {}, 3.4);

      // Stack: names settle once the two circles have met.
      const st = gsap.timeline({ defaults: { ease: 'power2.out' }, scrollTrigger: scrub('#stack') });
      st.fromTo('.ca > *, .cb > *', { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.22, stagger: 0.03 }, 0.72)
        .fromTo('.cm h3, .cm li', { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.2, stagger: 0.03 }, 0.86);
      st.set({}, {}, 1.7);

      // Headings rise line by line; rows follow quietly.
      ['#h-stack', '#h-skills', '#h-projects', '#h-contact'].forEach((h) => gsap.from(lines(h), { yPercent: 105, duration: 1, stagger: 0.09, ease: 'power3.out', scrollTrigger: once(h, 'top 88%') }));
      $$('#skills dl > div').forEach((row) => {
        gsap.from($$('.pill', row), { y: 22, autoAlpha: 0, duration: 0.55, stagger: 0.035, ease: 'power3.out', scrollTrigger: once(row, 'top 90%') });
      });
      $$('.list .t').forEach((t) => gsap.from(lines(t), { yPercent: 105, duration: 1, ease: 'power3.out', scrollTrigger: once(t, 'top 92%') }));
      $$('.parts li').forEach((li) => gsap.from(li.children, { y: 30, autoAlpha: 0, duration: 0.8, stagger: 0.08, ease: 'power3.out', scrollTrigger: once(li) }));
      $$('.work .lead, .work .tech, .work .links').forEach((el) => gsap.from(el, { y: 24, autoAlpha: 0, duration: 0.8, ease: 'power3.out', scrollTrigger: once(el, 'top 90%') }));

      // Solveathon: the counter runs up to 27 and stops, last digit last.
      $$('.dig > span').forEach((s, i) => {
        gsap.fromTo(s, { yPercent: 0 }, { yPercent: -100 * (1 - 1 / s.dataset.run), duration: i ? 1.7 : 1.1, ease: 'power3.inOut', scrollTrigger: once('.num', 'top 78%') });
      });

      // Lost and Found: the two words start apart and are brought together.
      const [lost, and, found] = $$('.huge span');
      const wt = gsap.timeline({ defaults: { ease: 'power1.out' }, scrollTrigger: { trigger: '.huge', start: 'top 100%', end: 'top 32%', scrub: true } });
      wt.from(lost, { x: () => -innerWidth * 0.42, duration: 1 }, 0).from(found, { x: () => innerWidth * 0.42, duration: 1 }, 0).from(and, { autoAlpha: 0, duration: 0.3 }, 0.7);
    });
    ScrollTrigger.refresh();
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
  const intro = { r: 0, p: 0 };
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
    ink.draw(s, time, trail);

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
    '#stack': () => at('#stack') + innerHeight * 1.4,
    '#skills': () => at('#skills'),
    '#projects': () => at('#projects'),
    '#solveathon': () => at('#solveathon'),
    '#lost': () => at('#lost'),
    '#contact': () => root.scrollHeight,
  };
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

  gsap.timeline()
    .to(intro, { r: 1, duration: 1.8, ease: 'power3.out' }, 0.05)
    .to(intro, { p: 1, duration: 1.4, ease: 'power2.inOut' }, 0.25)
    .from('h1 span, .intro > *', { y: 40, opacity: 0, duration: 0.95, stagger: 0.08, ease: 'power3.out' }, 0.45)
    .from('.tag', { opacity: 0, duration: 0.7, stagger: 0.12 }, 1.3)
    .from('.nav > *', { opacity: 0, duration: 0.7 }, 0.8);

  // For checking layouts: where the inks and portraits are right now.
  if (import.meta.env.DEV) window.__ink = { state, ink };
}

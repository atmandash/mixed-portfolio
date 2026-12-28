// One small looping scene per project, used on the board and again, larger, on the project's own page.
// Colours come from CSS: --c is the ground, --d the accent.
import gsap from 'gsap';

const KEY = 'var(--key)', ACC = 'var(--d)', PAPER = 'var(--paper)';
const svg = (inner) => `<svg viewBox="0 0 400 240" fill="none" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const all = (el, s) => [...el.querySelectorAll(s)];

const scenes = {
  // A scoreboard of dots that counts up to 27.
  solveathon(el) {
    const font = ['01110100011001110101110011000101110', '00100011000010000100001000010001110', '01110100010000100010001000100011111', '11111000100010000010000011000101110', '00010001100101010010111110001000010', '11111100001111000001000011000101110', '00110010001000011110100011000101110', '11111000010001000100010000100001000', '01110100011000101110100011000101110', '01110100011000101111000010001001100'];
    const cols = 15, rows = 9, gap = 26;
    let dots = '';
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) dots += `<circle cx="${18 + c * gap}" cy="${16 + r * gap}" r="11.5" fill="${KEY}"/>`;
    el.innerHTML = svg(dots);
    const d = all(el, 'circle'), tiny = 0.2;
    const lit = (n) => d.map((_, i) => {
      const c = i % cols - 2, r = Math.floor(i / cols) - 1;
      if (r < 0 || r > 6 || c < 0 || c > 10 || c === 5) return tiny;
      return font[c < 5 ? Math.floor(n / 10) : n % 10][r * 5 + (c < 5 ? c : c - 6)] === '1' ? 1 : tiny;
    });
    const tl = gsap.timeline();
    gsap.set(d, { transformOrigin: '50% 50%', scale: tiny });
    let t = 0.2;
    [0, 4, 9, 13, 17, 20, 22, 24, 25, 26, 27].forEach((n, i) => {
      const s = lit(n);
      tl.to(d, { scale: (k) => s[k], duration: 0.26, ease: 'power2.out' }, t);
      t += 0.24 + i * i * 0.006;
    });
    tl.addLabel('rest', t + 0.4);
    tl.to(d, { scale: tiny, duration: 0.5, ease: 'power2.in', stagger: { grid: [rows, cols], from: 'start', axis: 'x', amount: 0.5 } }, t + 4);
    return tl;
  },

  // Three lost things find their own outline.
  lost(el) {
    const shapes = [
      '<rect x="-38" y="-52" width="76" height="104" rx="9"/><circle cx="0" cy="-16" r="15"/><path d="M-20 18H20M-12 33H12"/>',
      '<path d="M-9 -15.500 A30 30 0 1 1 9 -15.500 L9 62 L-9 62 L-9 50 L-24 50 L-24 36 L-9 36 Z" /><circle cx="0" cy="-46" r="10"/>',
      '<path d="M-14 -58H14V-40C26 -34 30 -26 30 -14V50A10 10 0 0 1 20 60H-20A10 10 0 0 1 -30 50V-14C-30 -26 -26 -34 -14 -40Z"/><path d="M-30 2H30M-30 30H30"/>',
    ];
    const x = [68, 200, 332], fill = [PAPER, ACC, PAPER];
    el.innerHTML = svg(shapes.map((s, i) => `<g transform="translate(${x[i]} 118) scale(1.4)"><g class="gap" stroke="${KEY}" stroke-width="3" stroke-dasharray="1 9">${s}</g><g class="it" fill="${fill[i]}" stroke="${KEY}" stroke-width="4">${s}</g></g>`).join(''));
    const it = all(el, '.it'), tl = gsap.timeline();
    const from = [[-190, -40, -50], [30, -230, 40], [200, -60, 50]]; // never from below, where the title is
    [1, 0, 2].forEach((k, n) => {
      const at = 0.3 + n * 0.75, [fx, fy, r] = from[k];
      tl.fromTo(it[k], { x: fx, rotation: r, svgOrigin: '0 0' }, { x: 0, rotation: 0, duration: 1.5, ease: 'power3.out' }, at)
        .fromTo(it[k], { y: fy }, { y: 0, duration: 1.5, ease: 'power2.inOut' }, at);
    });
    tl.addLabel('rest', 3.6);
    tl.to(it, { y: -230, duration: 0.9, ease: 'power2.in', stagger: 0.12 }, 6.4);
    return tl;
  },

  // A parcel goes from doctor to pharmacy to driver to camp.
  karuna(el) {
    const p = [[52, 176], [150, 70], [250, 170], [348, 66]];
    const icon = [
      '<path d="M0 -13V13M-13 0H13" stroke-width="7"/>',
      '<g transform="rotate(-40)"><rect x="-17" y="-8.500" width="34" height="17" rx="8.500"/><path d="M0 -8V8"/></g>',
      '<path d="M-19 -10H4V9H-19ZM4 -3H13L19 3V9H4"/><circle cx="-10" cy="11" r="4"/><circle cx="11" cy="11" r="4"/>',
      '<path d="M0 -15L20 13H-20ZM0 0L7 13M0 0L-7 13"/>',
    ];
    const route = `M${p[0]} C110 176 92 70 ${p[1]} S192 170 ${p[2]} S290 66 ${p[3]}`;
    el.innerHTML = svg(`<path d="${route}" stroke="${KEY}" stroke-width="3" stroke-dasharray="1 9"/><path class="line" d="${route}" stroke="${KEY}" stroke-width="5"/>
      ${p.map(([x, y], i) => `<g transform="translate(${x} ${y})"><circle r="35" fill="${PAPER}"/><circle class="on" r="35" fill="${ACC}"/><circle r="35" stroke="${KEY}" stroke-width="4"/><g stroke="${KEY}" stroke-width="3.500">${icon[i]}</g></g>`).join('')}
      <circle class="parcel" r="0" fill="${KEY}"/>`);
    const line = el.querySelector('.line'), dot = el.querySelector('.parcel'), on = all(el, '.on');
    const L = line.getTotalLength(), s = { v: 0 };
    // Where along the route each stop sits.
    const stops = p.map(([x, y]) => { let best = 0, m = 1e9; for (let i = 0; i <= 300; i++) { const q = line.getPointAtLength(L * i / 300), e = Math.hypot(q.x - x, q.y - y); if (e < m) { m = e; best = i / 300; } } return best; });
    const place = () => { const q = line.getPointAtLength(L * s.v); dot.setAttribute('cx', q.x); dot.setAttribute('cy', q.y); line.style.strokeDashoffset = L * (1 - s.v); };
    line.style.strokeDasharray = L;
    gsap.set(on, { scale: 0, transformOrigin: '50% 50%' });
    place();
    const tl = gsap.timeline({ onUpdate: place });
    tl.to(on[0], { scale: 1, duration: 0.5, ease: 'power2.out' }, 0.3);
    [1, 2, 3].forEach((i) => {
      const at = 0.7 + (i - 1) * 1.45;
      tl.to(dot, { attr: { r: 10 }, duration: 0.25 }, at + 0.15)
        .to(s, { v: stops[i], duration: 1.15, ease: 'power2.inOut' }, at)
        .to(dot, { attr: { r: 0 }, duration: 0.2 }, at + 0.85)
        .to(on[i], { scale: 1, duration: 0.5, ease: 'power2.out' }, at + 0.95);
    });
    tl.addLabel('rest', 5.4);
    tl.to(on, { scale: 0, duration: 0.4, ease: 'power2.in', stagger: 0.06 }, 7.6).to([line], { opacity: 0, duration: 0.4 }, 7.6).set(s, { v: 0 }, 8.2);
    return tl;
  },

  // A dense paragraph turns into three clear lines, then gets read out.
  readable(el) {
    const small = [], widths = [46, 70, 34, 58, 82, 40, 64, 30, 52];
    let n = 0;
    for (let r = 0; r < 9; r++) { let x = 40; while (x < 340) { const w = Math.min(widths[n++ % 9], 360 - x); small.push([x, 24 + r * 22, w, 9]); x += w + 9; } }
    const large = [[40, 34, 120, 34], [174, 34, 186, 34], [40, 103, 170, 34], [224, 103, 104, 34], [40, 172, 92, 34], [146, 172, 150, 34]];
    const pick = large.map((_, i) => Math.round((i + 0.5) * small.length / large.length)); // which small words grow
    el.innerHTML = svg(small.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${KEY}"/>`).join('')
      + large.map(([x, y, , h]) => `<rect class="say" x="${x}" y="${y}" width="0" height="${h}" rx="${h / 2}" fill="${ACC}"/>`).join('')
      + large.map(([x, y, w, h]) => `<rect class="ring" x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" stroke="${KEY}" stroke-width="4" opacity="0"/>`).join(''));
    const w = all(el, 'rect:not(.say):not(.ring)'), say = all(el, '.say'), ring = all(el, '.ring');
    const big = pick.map((i) => w[i]), rest = w.filter((_, i) => !pick.includes(i));
    const tl = gsap.timeline();
    tl.to(rest, { opacity: 0, duration: 0.5, stagger: { amount: 0.4 } }, 1.1)
      .to(big, { attr: { x: (i) => large[i][0], y: (i) => large[i][1], width: (i) => large[i][2], height: 34, rx: 17 }, duration: 1.1, ease: 'power3.inOut', stagger: 0.05 }, 1.3)
      .set(ring, { opacity: 1 }, 2.8);
    large.forEach((l, i) => tl.to(say[i], { attr: { width: l[2] }, duration: l[2] / 230, ease: 'none' }, i ? '>0.06' : 3));
    tl.addLabel('rest', '>0.3');
    tl.to([...say, ...ring, ...big], { opacity: 0, duration: 0.5 }, '>1.8')
      .set(big, { attr: { x: (i) => small[pick[i]][0], y: (i) => small[pick[i]][1], width: (i) => small[pick[i]][2], height: 9, rx: 4.5 } })
      .to(w, { opacity: 1, duration: 0.5 });
    return tl;
  },

  // A question is asked, confirmed, and the matching rows step out of the table.
  engql(el) {
    const rows = [0, 1, 2, 3, 4], hit = [1, 3];
    el.innerHTML = svg(`<path d="M30 40H138A12 12 0 0 1 150 52V108A12 12 0 0 1 138 120H72L48 142V120H30A12 12 0 0 1 18 108V52A12 12 0 0 1 30 40Z" fill="${PAPER}" stroke="${KEY}" stroke-width="4"/>
      <path class="say" pathLength="1" d="M42 68H126" stroke="${KEY}" stroke-width="7"/><path class="say" pathLength="1" d="M42 92H98" stroke="${KEY}" stroke-width="7"/>
      <g transform="translate(112 180)"><circle class="ok" r="26" fill="${ACC}" stroke="${KEY}" stroke-width="4"/><path class="tick" pathLength="1" d="M-11 1L-3 9L12 -8" stroke="${KEY}" stroke-width="6"/></g>
      ${rows.map((r) => `<g class="row"><rect x="196" y="${22 + r * 40}" width="172" height="34" rx="6" fill="${PAPER}"/><rect class="fill" x="196" y="${22 + r * 40}" width="172" height="34" rx="6" fill="${ACC}" opacity="0"/><rect x="196" y="${22 + r * 40}" width="172" height="34" rx="6" stroke="${KEY}" stroke-width="4"/><path d="M212 ${39 + r * 40}H${[244, 236, 248, 240, 234][r]}M268 ${39 + r * 40}H${[300, 306, 292, 304, 298][r]}M324 ${39 + r * 40}H${[350, 344, 352, 340, 348][r]}" stroke="${KEY}" stroke-width="5"/></g>`).join('')}`);
    const say = all(el, '.say'), tick = el.querySelector('.tick'), ok = el.querySelector('.ok'), row = all(el, '.row'), fill = all(el, '.fill');
    gsap.set([...say, tick], { strokeDasharray: '1 1.2', strokeDashoffset: 1.1 });
    const others = row.filter((_, i) => !hit.includes(i));
    const tl = gsap.timeline();
    tl.to(say, { strokeDashoffset: 0, duration: 0.7, ease: 'power1.inOut', stagger: 0.6 }, 0.4)
      .fromTo(ok, { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.45, ease: 'power3.out' }, 1.9)
      .to(tick, { strokeDashoffset: 0, duration: 0.35, ease: 'power2.out' }, 2.15)
      .to(others, { opacity: 0.28, duration: 0.5 }, 2.7)
      .to(hit.map((i) => fill[i]), { opacity: 1, duration: 0.4, stagger: 0.18 }, 2.8)
      .to(hit.map((i) => row[i]), { x: -18, duration: 0.6, ease: 'power3.out', stagger: 0.18 }, 2.8)
      .addLabel('rest', 3.9)
      .to(row, { x: 0, opacity: 1, duration: 0.5, ease: 'power2.inOut' }, 6.4)
      .to(fill, { opacity: 0, duration: 0.5 }, 6.4)
      .to([...say, tick], { strokeDashoffset: 1.1, duration: 0.5 }, 6.4)
      .to(ok, { scale: 0, duration: 0.4, ease: 'power2.in' }, 6.4);
    return tl;
  },
};

// Fill every [data-art] on the page. Scenes run only while they are on screen.
export function mountGraphics(still) {
  const see = new IntersectionObserver((list) => list.forEach((e) => e.target.scene.paused(!e.isIntersecting)), { threshold: 0.15 });
  document.querySelectorAll('[data-art]').forEach((el) => {
    const tl = scenes[el.dataset.art](el);
    if (still) return tl.pause('rest');
    el.scene = tl.repeat(-1).repeatDelay(0.4).pause();
    see.observe(el);
  });
  return see;
}

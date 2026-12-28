// The projects as one long strip that bends at both ends of the screen: down on the left, up on the right.
// Each panel is a small 2D canvas (paper, title and the project's moving scene) laid over a curved WebGL mesh.
const VERT = `#version 300 es
in vec2 a; uniform vec2 uRes, uSize; uniform float uX, uCy, uBend, uFlat; out vec2 uv; out float shade;
uniform float uH;
void main(){
  float s=uX+(a.x-.5)*uSize.x, u=s/(uRes.x*.5), e=max(abs(u)-uFlat,0.), k=e*e*uBend, side=sign(u);
  float x=s-side*uRes.x*.5*k*(side<0.?.3:.12);
  float y=uCy-side*k*uH*(side<0.?.38:.46)+(a.y-.5)*uSize.y*(1.+k*.42);
  uv=a; shade=1.-min(e,1.)*(side<0.?.34:.1);
  gl_Position=vec4(x/(uRes.x*.5),1.-y/(uRes.y*.5),0.,1.);
}`;
const FRAG = `#version 300 es
precision highp float; in vec2 uv; in float shade; uniform sampler2D t; out vec4 o;
void main(){
  vec2 w=fwidth(uv), q=smoothstep(vec2(0.),w*1.5,uv)*smoothstep(vec2(0.),w*1.5,1.-uv);
  float a=q.x*q.y; o=vec4(texture(t,uv).rgb*shade*a,a);
}`;
const COLS = 64;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/* ---------- Drawing a live SVG scene onto a 2D canvas ---------- */
function reader(svg, colour) {
  const num = (s) => (s || '').split(/[\s,]+/).map(parseFloat).filter((n) => !Number.isNaN(n));
  const read = (el, up) => {
    const at = (n) => el.getAttribute(n);
    const st = { fill: at('fill') ?? up.fill, stroke: at('stroke') ?? up.stroke, width: +(at('stroke-width') ?? up.width), dash: at('stroke-dasharray') ?? up.dash };
    const node = { el, st, tag: el.tagName, unit: 1 };
    if (node.tag === 'path') { node.path = new Path2D(at('d')); if (at('pathLength')) node.unit = el.getTotalLength(); }
    node.kids = [...el.children].map((c) => read(c, st));
    return node;
  };
  const tree = read(svg, { fill: 'none', stroke: 'none', width: 1, dash: '' });
  const paint = (c, n) => {
    const { el, st } = n, alpha = parseFloat(el.style.opacity || el.getAttribute('opacity') || 1);
    if (alpha < 0.01) return;
    c.save();
    c.globalAlpha *= alpha;
    const m = n.tag !== 'svg' && el.transform.baseVal.consolidate()?.matrix;
    if (m) c.transform(m.a, m.b, m.c, m.d, m.e, m.f);
    if (n.kids.length) n.kids.forEach((k) => paint(c, k));
    else {
      let p = n.path;
      if (n.tag === 'circle') { const r = el.r.baseVal.value; if (r > 0) { p = new Path2D(); p.arc(el.cx.baseVal.value, el.cy.baseVal.value, r, 0, 7); } }
      if (n.tag === 'rect') { const w = el.width.baseVal.value, h = el.height.baseVal.value; if (w > 0) { p = new Path2D(); p.roundRect(el.x.baseVal.value, el.y.baseVal.value, w, h, Math.min(el.rx.baseVal.value, w / 2, h / 2)); } }
      if (p) {
        if (st.fill !== 'none') { c.fillStyle = colour(st.fill); c.fill(p); }
        if (st.stroke !== 'none') {
          c.strokeStyle = colour(st.stroke); c.lineWidth = st.width; c.lineCap = c.lineJoin = 'round';
          c.setLineDash(num(el.style.strokeDasharray || st.dash).map((d) => d * n.unit));
          c.lineDashOffset = (parseFloat(el.style.strokeDashoffset) || 0) * n.unit;
          c.stroke(p);
        }
      }
    }
    c.restore();
  };
  return (c) => paint(c, tree);
}

export function createRibbon(pin, paper) {
  const canvas = document.createElement('canvas');
  canvas.className = 'strip';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!gl) return null;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); return null; }
  gl.useProgram(prog);
  const grid = [];
  for (let i = 0; i <= COLS; i++) grid.push(i / COLS, 0, i / COLS, 1);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(grid), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const u = Object.fromEntries(['uRes', 'uSize', 'uX', 'uCy', 'uBend', 'uFlat', 'uH'].map((n) => [n, gl.getUniformLocation(prog, n)]));

  const caption = document.createElement('p');
  caption.className = 'caption';
  caption.setAttribute('aria-hidden', 'true');
  pin.append(canvas, caption);

  const panels = [...pin.querySelectorAll('.tile')].map((li) => {
    const css = getComputedStyle(li), art = li.querySelector('.art'), memo = {};
    const colour = (v) => memo[v] ??= v.startsWith('var(') ? css.getPropertyValue(v.slice(4, -1)).trim() : v;
    const line = document.createElement('span');
    line.textContent = li.querySelector('.m').textContent;
    caption.append(line);
    return { li, link: li.querySelector('a'), art, line, colour, draw: reader(art.firstElementChild, colour), title: li.querySelector('.t').textContent, face: document.createElement('canvas'), back: document.createElement('canvas'), tex: gl.createTexture() };
  });

  let W = 1, H = 1, pw = 1, ph = 1, gap = 0, cy = 0, dpr = 1, ratio = 1, tick = 0, bend = 1, small = false, flat = 0.5;

  // Everything on a panel that does not move: paper, title, arrow.
  function base(p) {
    p.fresh = true;
    for (const c of [p.face, p.back]) { c.width = Math.round(pw * ratio); c.height = Math.round(ph * ratio); }
    const c = p.back.getContext('2d'), pad = pw * 0.045;
    c.scale(ratio, ratio);
    c.fillStyle = p.colour('var(--c)');
    c.fillRect(0, 0, pw, ph);
    c.globalCompositeOperation = 'hard-light';
    for (let x = 0; x < pw; x += 1024) for (let y = 0; y < ph; y += 1024) c.drawImage(paper, x, y, 1024, 1024);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = c.strokeStyle = p.colour('var(--key)');
    let size = Math.min(pw * 0.13, ph * 0.2);
    const set = () => { c.font = `850 ${size}px "Mona Sans Variable", "Helvetica Neue", sans-serif`; if ('letterSpacing' in c) c.letterSpacing = `${-size * 0.035}px`; };
    set();
    size = Math.min(size, size * (pw - pad * 2 - (small ? 0 : pw * 0.1)) / c.measureText(p.title).width);
    set();
    c.fillText(p.title, pad, ph - pad * 1.05);
    p.titleTop = ph - pad * 1.05 - size * 0.8;
    if (small) return; // no room for the arrow on a phone
    const k = clamp(pw * 0.05, 22, 44) / 24;
    c.translate(pw - pad - 22 * k, ph - pad - 20 * k);
    c.scale(k, k);
    c.lineWidth = 3; c.lineCap = c.lineJoin = 'round';
    c.stroke(new Path2D('M4 12H20M13 5L20 12L13 19'));
  }

  function paint(p) {
    const c = p.face.getContext('2d'), pad = pw * 0.045;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(p.back, 0, 0);
    const room = p.titleTop - pad * 1.6, k = Math.min((pw - pad * 2) / 400, room / 240);
    c.setTransform(ratio * k, 0, 0, ratio * k, ratio * (pw - 400 * k) / 2, ratio * (pad * 0.8 + (room - 240 * k) / 2));
    p.draw(c);
    gl.bindTexture(gl.TEXTURE_2D, p.tex);
    if (p.fresh) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p.face);
      for (const [n, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, n, v);
      p.fresh = false;
    } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, p.face);
  }

  return {
    panels,
    resize() {
      W = pin.clientWidth; H = pin.clientHeight;
      const tall = W < 900 || W <= H, aspect = tall ? 0.64 : 1.16;
      dpr = Math.min(devicePixelRatio || 1, 2);
      ratio = Math.min(dpr, 1.6);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * 1.25 * dpr); // reaches below the screen, so a dipping card is never sliced off
      gl.viewport(0, 0, canvas.width, canvas.height);
      // Three cards and their gaps fill the width, so at least two are whole at any moment. Phones: two.
      pw = Math.min(W * (tall ? 0.45 : 0.3), H * 0.52 * aspect);
      flat = tall ? 0.68 : 0.42; // the middle stays flat, so the cards there are easy to read
      this.first = tall ? 0.5 : 1; // where the strip starts, and how many moves it makes
      this.moves = panels.length - 1 - this.first * 2;
      ph = pw / aspect;
      gap = Math.max(10, W * 0.018);
      cy = H * (tall ? 0.48 : 0.52);
      small = pw < 260;
      caption.style.top = `${cy + ph / 2 + Math.max(16, H * 0.03)}px`;
      panels.forEach((p) => {
        base(p);
        Object.assign(p.line.style, { width: `${pw}px`, left: `${(W - pw) / 2}px` });
        Object.assign(p.link.style, { width: `${pw}px`, height: `${ph}px`, top: `${cy - ph / 2}px`, left: `${(W - pw) / 2}px` });
      });
    },
    // pos: which point of the strip is in the middle; 0.5 is between the first two panels.
    // leaving: 0 to 1 as the section scrolls away. The strip flattens, so no card hangs into the next section.
    draw(pos, speed, leaving, shown) {
      canvas.style.visibility = shown ? '' : 'hidden';
      panels.forEach((p, i) => {
        p.x = (i - pos) * (pw + gap);
        p.on = shown && Math.abs(p.x) < W * 0.62 + pw / 2;
        if (p.art.scene.paused() === p.on) p.art.scene.paused(!p.on);
      });
      if (!shown) return;
      tick++;
      bend += (1 + Math.min(Math.abs(speed) / 90, 0.2) - bend) * 0.08; // the strip flexes a little more at speed
      const curve = bend * (1 - 0.5 * Math.min(1, leaving * 1.6));
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.uRes, W, H * 1.25);
      gl.uniform1f(u.uH, H);
      gl.uniform2f(u.uSize, pw, ph);
      gl.uniform1f(u.uCy, cy);
      gl.uniform1f(u.uBend, curve);
      gl.uniform1f(u.uFlat, flat);
      panels.forEach((p, i) => {
        p.link.style.visibility = p.on ? '' : 'hidden';
        p.line.style.opacity = clamp((W * 0.45 - Math.abs(p.x)) / (W * 0.1), 0, 1);
        // On the left the strip dips, so the caption sinks with it.
        const e = Math.max(0, -p.x / (W / 2) + 0.2 - flat);
        p.line.style.transform = `translate(${p.x}px, ${p.x < 0 ? e * e * curve * (H * 0.38 + ph * 0.21) : 0}px)`;
        if (!p.on) return;
        p.link.style.transform = `translateX(${p.x}px)`;
        if (p.fresh || (tick + i) % 2 === 0) paint(p); // scenes refresh every other frame
        gl.bindTexture(gl.TEXTURE_2D, p.tex);
        gl.uniform1f(u.uX, p.x);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, (COLS + 1) * 2);
      });
    },
  };
}

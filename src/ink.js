// The ink layer: one fixed WebGL2 canvas behind the whole page.
// Two inks (blue, yellow) are printed as halftone onto rough scrapbook paper and multiplied,
// so wherever they overlap the page turns green. The two portraits are printed
// in the same pass, and can "develop" from halftone into the real photo.

export const TRAIL = 7;

const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uDpr, uT, uWarp, uFeather, uCell;
uniform vec3 uA, uB;              // x, y, radius in css px
uniform vec3 uTrail[${TRAIL}];    // pointer trail: x, y, radius
uniform float uFill;              // opening screen: yellow fills whatever blue leaves bare
uniform float uClip;              // portraits stop at this height
uniform vec4 uRA, uRB;            // portrait rects: x, y, w, h
uniform vec2 uFA, uFB;            // portrait: printed 0..1, developed 0..1
uniform sampler2D uTA, uTB, uTS;  // portraits, scrapbook sheet
uniform float uPage, uTile;       // how far the paper has scrolled; width of one repeat
out vec4 o;

const vec3 PAPER = vec3(.973,.976,.965);
const vec3 BLUE  = vec3(.23,.745,1.);
const vec3 YEL   = vec3(1.,.882,.102);
const vec3 KEY   = vec3(.055,.059,.071);

float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y);
}
float fbm(vec2 p){ return noise(p)*.55 + noise(p*2.03+7.1)*.29 + noise(p*4.1+3.7)*.16; }
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float smin(float a, float b, float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }

// Round-dot screen. cov 0 = bare paper, 1 = solid ink.
float dots(vec2 p, float cov, float cell, float ang){
  if(cov<=.004) return 0.;
  if(cov>=.985) return 1.;
  vec2 f=fract(rot(ang)*p/cell)-.5;
  float r=sqrt(cov)*.74, aa=.75/(cell*uDpr);
  return 1.-smoothstep(r-aa,r+aa,length(f));
}

float inkField(vec2 p, vec3 c, float seed, float ang){
  float n=fbm(p*.0021+seed+vec2(uT*.045,-uT*.03))-.5;
  float d=length(p-c.xy)-c.z + n*uWarp*2.4;
  for(int i=0;i<${TRAIL};i++){
    if(uTrail[i].z>1.) d=smin(d, length(p-uTrail[i].xy)-uTrail[i].z + n*22., 70.);
  }
  // Fully dry (r<=0) inks must leave no trace.
  float alive=smoothstep(0.,40.,c.z);
  return dots(p, smoothstep(uFeather,-uFeather*.35,d)*max(alive, step(1.,uTrail[0].z)*.0), uCell, ang);
}

void portrait(vec2 p, vec4 R, vec2 F, sampler2D t, float ang, float gam, out float ink, out float key, out vec4 photo){
  ink=0.; key=0.; photo=vec4(0.);
  if((F.x<=.001 && F.y<=.001)||p.y>uClip) return;
  vec2 uv=(p-R.xy)/R.zw;
  if(uv.x<.004||uv.x>.996||uv.y<0.||uv.y>1.) return;
  float texH=float(textureSize(t,0).y), sharp=max(0.,log2(texH/(R.w*uDpr))), a=textureLod(t,uv,sharp).a;
  float cell=max(uCell*.56,2.6);
  mat2 m=rot(ang);
  vec2 cc=(transpose(m)*((floor(m*p/cell)+.5)*cell)-R.xy)/R.zw;
  float lod=max(0., log2(cell*texH/R.w)-.6);
  vec4 s=textureLod(t,cc,lod);
  float L=dot(s.rgb/max(s.a,.01), vec3(.3,.59,.11));
  L=clamp((pow(L,gam)-.04)/.86,0.,1.);
  float grow=smoothstep(0.,1.,F.x);
  ink=a*max(dots(p, (1.-smoothstep(.72,1.05,L)*.8)*grow, cell, ang+.6), 0.);
  key=a*dots(p, pow(1.-L,1.25)*grow, cell, ang);
  if(F.y>0.){
    float j=noise(p*.006)*.55;
    float dev=dots(p, clamp(F.y*1.6-j,0.,1.), uCell*2.2, .35);
    vec4 c=textureLod(t,uv,sharp);
    photo=vec4(c.rgb/max(c.a,.001), smoothstep(.12,.92,c.a)*dev);
    float hide=1.-dev; ink*=hide; key*=hide;
  }
}

float cut(vec2 p, vec4 R, vec2 F, sampler2D t){
  vec2 uv=(p-R.xy)/R.zw;
  if(p.y>uClip||F.x<=.001||uv.x<.004||uv.x>.996||uv.y<0.||uv.y>1.) return 0.;
  return textureLod(t,uv,1.).a*F.x;
}
void main(){
  vec2 p=vec2(gl_FragCoord.x, uRes.y*uDpr-gl_FragCoord.y)/uDpr;
  float a=inkField(p,uA,3.1,.26), b=inkField(p,uB,19.7,1.31);
  float ia,ib,ka,kb; vec4 pa,pb;
  portrait(p,uRA,uFA,uTA,.785,.70,ia,ka,pa);
  portrait(p,uRB,uFB,uTB,.52,.62,ib,kb,pb);
  // A printed figure knocks the other person's pool out of its own silhouette, so faces stay one ink.
  b=max(b,uFill*(1.-a));
  float sa=a, sb=b;
  float ca=cut(p,uRA,uFA,uTA), cb=cut(p,uRB,uFB,uTB), bare=1.-max(ca,cb); // bare: page not under a person
  a=max(sa*(1.-cb),ia); b=max(sb*(1.-ca),ib);
  float g=noise(p*.9)*.05+noise(p*.012)*.04;       // slight uneven lay of ink
  vec3 col=PAPER;
  col*=mix(vec3(1.),BLUE+g*.6,a);
  col*=mix(vec3(1.),YEL+vec3(0.,g*.4,g),b);
  // Tooth and fibres of the paper. Hard light around mid grey: the inks keep their colour.
  float s=mix(.5, texture(uTS,(p+vec2(0.,uPage))/uTile).r, .25+.75*bare);
  col=s<.5 ? col*2.*s : 1.-(1.-col)*2.*(1.-s);
  col=mix(col,KEY,max(ka,kb)*.94);
  col=mix(col,pa.rgb,pa.a);
  col=mix(col,pb.rgb,pb.a);
  o=vec4(col,1.);
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}

const load = (src) =>
  new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error('Could not load ' + src));
    i.src = src;
  });

export async function createInk(canvas, srcA, srcB, srcPaper) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const [imgA, imgB, paper] = await Promise.all([load(srcA), load(srcB), load(srcPaper)]);

  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const u = {};
  for (const n of ['uRes', 'uDpr', 'uT', 'uWarp', 'uFeather', 'uCell', 'uA', 'uB', 'uTrail', 'uClip', 'uFill', 'uRA', 'uRB', 'uFA', 'uFB', 'uTA', 'uTB', 'uTS', 'uPage', 'uTile'])
    u[n] = gl.getUniformLocation(prog, n);

  [imgA, imgB, paper].forEach((img, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, i < 2 ? gl.CLAMP_TO_EDGE : gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, i < 2 ? gl.CLAMP_TO_EDGE : gl.REPEAT);
  });
  gl.uniform1i(u.uTA, 0);
  gl.uniform1i(u.uTB, 1);
  gl.uniform1i(u.uTS, 2);

  let W = 1, H = 1, dpr = 1, cap = 2;
  const resize = () => {
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, cap);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize();

  return {
    paper,
    aspectA: imgA.naturalWidth / imgA.naturalHeight,
    aspectB: imgB.naturalWidth / imgB.naturalHeight,
    resize,
    // Drop resolution on slow GPUs rather than dropping frames.
    soften() {
      if (cap <= 0.75) return;
      cap = Math.max(0.75, Math.min(dpr, cap) - 0.4);
      resize();
    },
    draw(s, t, trail) {
      gl.uniform1f(u.uClip, s.clip);
      gl.uniform1f(u.uFill, s.fill);
      gl.uniform2f(u.uRes, W, H);
      gl.uniform1f(u.uDpr, dpr);
      gl.uniform1f(u.uT, t);
      const tile = 1024;
      gl.uniform1f(u.uTile, tile);
      gl.uniform1f(u.uPage, s.page % tile);
      gl.uniform1f(u.uWarp, s.warp);
      gl.uniform1f(u.uFeather, s.feather);
      gl.uniform1f(u.uCell, W < 700 ? 5.2 : Math.max(6, W / 215));
      gl.uniform3f(u.uA, s.ax, s.ay, s.ar);
      gl.uniform3f(u.uB, s.bx, s.by, s.br);
      gl.uniform3fv(u.uTrail, trail);
      const rect = (l, cx, bottom, h, asp) => gl.uniform4f(l, cx - (h * asp) / 2, bottom - h, h * asp, h);
      rect(u.uRA, s.pax, s.pay, s.pah, this.aspectA);
      rect(u.uRB, s.pbx, s.pby, s.pbh, this.aspectB);
      gl.uniform2f(u.uFA, s.pai, s.pad);
      gl.uniform2f(u.uFB, s.pbi, s.pbd);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

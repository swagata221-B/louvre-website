// WebGL drawing for "Restore a masterpiece": the photograph of the painting, with simulated dust, yellowed
// varnish and later retouches laid over it, cleared where the visitor's mask says so. No three.js needed.

const VERT = `attribute vec2 p; varying vec2 vUv; void main(){ vUv = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }`;

const BAKE = `precision highp float;
varying vec2 vUv;
uniform float uAspect, uPass;
float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x), mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a*noise(p); p = p*2.03 + 7.1; a *= .5; } return s; }
float crack(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 8., d2 = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 g = vec2(float(x), float(y));
    vec2 r = g + vec2(hash(i+g), hash(i+g+17.)) - f; float d = dot(r,r);
    if (d < d1){ d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return sqrt(d2) - sqrt(d1); }

void main(){
  vec2 q = vUv*vec2(uAspect, 1.);
  if (uPass < .5) gl_FragColor = vec4(.25 + .5*fbm(q*9.), .18 + .64*fbm(q*3.1 + 3.),
    (.78 + .32*fbm(q*2.6) + .22*smoothstep(.25, .75, length((vUv-.5)*vec2(1.,1.2)))) / 1.4, 1. - smoothstep(0., .035, crack(q*46.)));
  else gl_FragColor = vec4(smoothstep(.3, .8, fbm(q*4.5 + 11.)), smoothstep(.972, .994, noise(q*240.)), fbm(q*70.), .8 + .3*fbm(q*7.) - .3);
}`;

const FRAG = `precision highp float;
varying vec2 vUv;
uniform sampler2D uImg, uMask, uN1, uN2;
uniform vec2 uRes, uMouse, uLight;
uniform float uAspect, uRadius, uTool, uIntro, uSplit, uCursor, uTime, uLens;
uniform vec4 uSeg[5];

float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x), mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a*noise(p); p = p*2.03 + 7.1; a *= .5; } return s; }
float crack(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 8., d2 = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 g = vec2(float(x), float(y));
    vec2 r = g + vec2(hash(i+g), hash(i+g+17.)) - f; float d = dot(r,r);
    if (d < d1){ d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return sqrt(d2) - sqrt(d1); }
float lum(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
float front(float x, float n){ return smoothstep(n-.24, n+.24, x); }
// Where the simulated retouches sit: thin strokes along the folds of the dress.
float retArea(vec2 uv){ float a = 0.;
  for (int i = 0; i < 5; i++){ vec2 A = uSeg[i].xy*vec2(uAspect,1.), B = uSeg[i].zw*vec2(uAspect,1.), p = uv*vec2(uAspect,1.);
    vec2 ab = B - A; float t = clamp(dot(p-A, ab)/dot(ab,ab), 0., 1.);
    float d = length(p - A - t*ab) + .0025*(noise(vec2(t*30., float(i)*3.)) - .5);
    float w = .0048*(1. - pow(abs(t - .5)*2., 3.));
    float broken = smoothstep(.28, .5, noise(vec2(t*14., float(i)*7.)));
    a = max(a, (1. - smoothstep(w*.45, w, d)) * broken * (.55 + .45*noise(p*900.))); }
  return a; }

// The surface as found (amounts 1) or as cleaned (amounts 0), on top of the photograph.
vec3 surface(vec3 clean, vec3 haze, float dust, float varn, float ret, vec4 n1, vec4 n2){
  vec3 c = clean;
  c = mix(c, c*vec3(1.16,.9,.62) + vec3(.08,.03,0.), ret*.5);                  // later orange retouches
  vec3 v = mix(c, haze, .34) * vec3(.98,.83,.52) * .88 + vec3(.06,.042,0.);    // yellowed, flattened varnish
  c = mix(c, v, clamp(varn, 0., 1.));
  c *= 1. - n1.a*.22*clamp(varn*.7 + dust, 0., 1.);                           // grime held in the cracks
  vec3 d = mix(c, vec3(.5,.48,.44), .2 + .22*n2.r) * (.95 + .05*n2.b);          // grey veil of dust, thicker in places
  c = mix(c, d, dust);
  c *= 1. - dust * n2.g * .45;                                                // a few specks
  return c;
}

void main(){
  vec2 uv = vUv, q = uv*vec2(uAspect, 1.), px = 1./uRes;
  vec3 clean = texture2D(uImg, uv).rgb;
  vec3 haze = (texture2D(uImg, uv+vec2(7.,0.)*px).rgb + texture2D(uImg, uv-vec2(7.,0.)*px).rgb
             + texture2D(uImg, uv+vec2(0.,7.)*px).rgb + texture2D(uImg, uv-vec2(0.,7.)*px).rgb) * .25;
  vec4 m = texture2D(uMask, uv), n1 = texture2D(uN1, uv), n2 = texture2D(uN2, uv);
  float thick = n1.b*1.4;
  float dust = 1. - front(m.r, n1.r);
  float varn = (1. - front(min(m.g, m.r), n1.g)) * thick;
  float area = retArea(uv);
  float ret = area * (1. - m.a);
  vec3 col = surface(clean, haze, dust, varn, ret, n1, n2);
  if (uSplit >= 0. && uv.x < uSplit) col = surface(clean, haze, 1., thick, area, n1, n2);

  // Raking light from the visitor's side: the photograph's own brushwork as relief.
  float gx = lum(texture2D(uImg, uv+vec2(px.x,0.)).rgb) - lum(texture2D(uImg, uv-vec2(px.x,0.)).rgb);
  float gy = lum(texture2D(uImg, uv+vec2(0.,px.y)).rgb) - lum(texture2D(uImg, uv-vec2(0.,px.y)).rgb);
  vec3 N = normalize(vec3(-gx*5., gy*5., 1.));
  vec3 L = normalize(vec3((uLight - uv)*vec2(uAspect, -1.), .45));
  float diff = dot(N, L);
  col *= .92 + .16*diff;
  float wet = m.b;
  vec3 H = normalize(L + vec3(0.,0.,1.));
  col = col*(1. - wet*.12) + wet*(pow(max(dot(N, H), 0.), 40.)*.5 + .03);

  // Lamp: the room is dark until the visitor's light finds the canvas.
  float pool = exp(-dot((uv-uLight)*vec2(uAspect,1.), (uv-uLight)*vec2(uAspect,1.)) / .09);
  col *= mix(.06 + .9*pool, 1., uIntro);

  // Ultraviolet lens: old varnish fluoresces green, later retouches stay dark.
  vec2 dm = (uv - uMouse)*vec2(uAspect, 1.);
  float dist = length(dm);
  if (uLens > 0.) {
    float lr = uRadius*2.4;
    vec3 uvc = vec3(.08,.06,.17)*(.45 + .9*lum(clean));
    uvc = mix(uvc, vec3(.42,.52,.44)*(n2.a + .3), clamp(varn, 0., 1.)*.7);
    uvc *= 1. - ret*.9;
    float lens = (1. - smoothstep(lr - .003, lr, dist)) * uLens;
    col = mix(col, uvc, lens);
    col += vec3(.45,.3,.9) * (smoothstep(lr - .006, lr - .002, dist) - smoothstep(lr - .002, lr + .002, dist)) * uLens * .8;
  }
  if (uCursor > 0.) {
    float ring = smoothstep(uRadius - .004, uRadius - .0015, dist) - smoothstep(uRadius + .0015, uRadius + .004, dist);
    col = mix(col, vec3(.98,.93,.8), ring*.7*uCursor);
  }
  if (uSplit >= 0.) col = mix(col, vec3(.95,.86,.6), 1. - smoothstep(0., 1.5*px.x, abs(uv.x - uSplit)));
  gl_FragColor = vec4(col, 1.);
}`;

export interface RestoreFrame {
  mouse: [number, number]; light: [number, number]; radius: number; tool: number; intro: number;
  split: number; cursor: number; lens: number;
}

export interface RestoreRenderer {
  setImage(img: HTMLImageElement): void;
  setMask(bytes: Uint8Array, w: number, h: number): void;
  draw(f: RestoreFrame): void;
  resize(w: number, h: number, dpr: number): void;
  dispose(): void;
}

export function createRenderer(canvas: HTMLCanvasElement, aspect: number, segments: number[][]): RestoreRenderer | null {
  const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader'); return s; };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const tex = (unit: number) => { const t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t; };
  const img = tex(0), mask = tex(1), n1 = tex(2), n2 = tex(3);
  // The dust, varnish and crack patterns never change: draw them once into two textures.
  const bp = gl.createProgram()!;
  gl.attachShader(bp, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(bp, sh(gl.FRAGMENT_SHADER, BAKE)); gl.linkProgram(bp);
  gl.useProgram(bp); gl.uniform1f(gl.getUniformLocation(bp, 'uAspect'), aspect);
  const bl = gl.getAttribLocation(bp, 'p'); gl.enableVertexAttribArray(bl); gl.vertexAttribPointer(bl, 2, gl.FLOAT, false, 0, 0);
  const BW = 1024, BH = Math.round(BW / aspect), fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, BW, BH);
  for (const [i, t] of [[0, n1], [1, n2]] as const) {
    gl.activeTexture(gl.TEXTURE2 + i); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, BW, BH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.uniform1f(gl.getUniformLocation(bp, 'uPass'), i); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(prog);
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.uniform1i(u('uImg'), 0); gl.uniform1i(u('uMask'), 1); gl.uniform1i(u('uN1'), 2); gl.uniform1i(u('uN2'), 3); gl.uniform1f(u('uAspect'), aspect);
  gl.uniform4fv(u('uSeg'), new Float32Array(segments.flat()));
  let source: HTMLImageElement | null = null, maskSize = [0, 0];
  const scratch = document.createElement('canvas');
  const upload = () => {
    if (!source) return;
    // The photograph is scaled to the drawing size first, so a 2048-pixel original does not shimmer.
    const w = Math.min(source.naturalWidth, canvas.width), h = Math.round(w / aspect);
    scratch.width = w; scratch.height = h;
    const c = scratch.getContext('2d')!; c.imageSmoothingQuality = 'high'; c.drawImage(source, 0, 0, w, h);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, img);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, scratch);
  };
  const t0 = performance.now();
  return {
    setImage(i) { source = i; upload(); },
    setMask(bytes, w, h) {
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mask);
      if (maskSize[0] !== w || maskSize[1] !== h) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes); maskSize = [w, h]; }
      else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    },
    resize(w, h, dpr) {
      const W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr));
      if (canvas.width === W && canvas.height === H) return;
      canvas.width = W; canvas.height = H; gl.viewport(0, 0, W, H); gl.uniform2f(u('uRes'), W, H); upload();
    },
    draw(f) {
      gl.uniform2f(u('uMouse'), f.mouse[0], f.mouse[1]); gl.uniform2f(u('uLight'), f.light[0], f.light[1]);
      gl.uniform1f(u('uRadius'), f.radius); gl.uniform1f(u('uTool'), f.tool); gl.uniform1f(u('uIntro'), f.intro);
      gl.uniform1f(u('uSplit'), f.split); gl.uniform1f(u('uCursor'), f.cursor); gl.uniform1f(u('uLens'), f.lens);
      gl.uniform1f(u('uTime'), (performance.now() - t0) / 1000);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}

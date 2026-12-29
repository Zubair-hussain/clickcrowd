/** The thumbnail scene: a quiet hill where mouse cursors grow like flowers. Runs in a browser page. */
import { rng } from '../src/crowd.ts';

export interface Look { grass: [string, string, string, string]; sky: [string, string, string]; shade: string; sun: string }
export const LOOKS: Record<string, Look> = {
  cases: { grass: ['#0f2b26', '#1f5a48', '#4f9a68', '#cfe39a'], sky: ['#9fbcc9', '#c9dcdd', '#f6ecd9'], shade: '#adc2cb', sun: '#fffbf0' },
  dataset: { grass: ['#3d1218', '#7d2429', '#c4513f', '#f2a071'], sky: ['#a9b8bd', '#c9d3d4', '#f1e4df'], shade: '#b3bfcb', sun: '#fff8f2' },
  model: { grass: ['#1b1c42', '#373a80', '#6f6fc4', '#c4b3ee'], sky: ['#a7b3cb', '#cdd2e2', '#f6e3dc'], shade: '#b1b7d2', sun: '#fffaf5' },
};

export const W = 1200, H = 630, SECONDS = 4;
const TAU = Math.PI * 2;
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
type RGB = [number, number, number];
const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => v + (b[i] - v) * t) as RGB;
const css = (c: RGB, a = 1) => `rgba(${c.map((v) => Math.round(clamp(v, 0, 255))).join(',')},${a})`;

// ---------- sky and clouds, on the graphics card ----------
const SHADER = `#version 300 es
precision highp float; out vec4 o; uniform vec2 size; uniform vec3 top, mid, low, shade, sun;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}
float ball(vec3 p,vec3 c,float r){return length(p-c)-r;}
float su(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float shape(vec3 p){
 float d=ball(p,vec3(640,300,0),128.); d=su(d,ball(p,vec3(770,330,10),112.),26.); d=su(d,ball(p,vec3(520,350,-6),104.),26.);
 d=su(d,ball(p,vec3(700,232,-10),86.),20.); d=su(d,ball(p,vec3(890,376,0),84.),24.); d=su(d,ball(p,vec3(400,398,10),82.),24.);
 d=su(d,ball(p,vec3(300,428,0),56.),22.); d=su(d,ball(p,vec3(985,412,8),58.),20.); d=su(d,ball(p,vec3(590,226,14),56.),18.);
 float e=ball(p,vec3(80,404,0),52.); e=su(e,ball(p,vec3(24,420,0),66.),18.); e=su(e,ball(p,vec3(142,432,0),40.),16.);
 e=min(e,su(ball(p,vec3(1142,398,0),42.),su(ball(p,vec3(1092,422,0),32.),ball(p,vec3(1196,420,0),38.),14.),14.)); return min(d,e);}
float density(vec3 p){float d=shape(p); if(d>40.)return 0.; vec3 q=p*vec3(.021,.023,.021);
 float n=fbm(q)+.45*fbm(q*2.7+3.); return smoothstep(0.,1.,(-d+(n-.68)*74.)*.075);}
void main(){vec2 u=gl_FragCoord.xy/size; vec2 p=vec2(u.x*1200.,(1.-u.y)*630.);
 // small brush wobble keeps the edges painterly
 p+=(vec2(n3(vec3(p*.09,1.)),n3(vec3(p*.09,5.)))-.5)*5.;
 float g=p.y/630.; vec3 c=mix(top,mid,smoothstep(0.,.42,g+.16*(1.-u.x)));
 c=mix(c,low,smoothstep(.3,.78,g+.12*(1.-u.x))); c=mix(c,sun,.5*exp(-length((p-vec2(150,60))/vec2(520,360))*1.6));
 c+=(fbm(vec3(p*.006,2.))-.5)*.05;
 vec3 L=normalize(vec3(-.62,-.66,.55)); float T=1.; vec3 acc=vec3(0); float st=9.;
 for(int i=0;i<44;i++){vec3 q=vec3(p,190.-float(i)*st); float d=density(q); if(d<.01)continue;
  float s=0.; for(int j=1;j<6;j++)s+=density(q+L*float(j*j)*3.6); float lit=exp(-s*.3);
  float under=smoothstep(200.,470.,q.y); vec3 k=mix(shade,sun,clamp(lit*1.12+.2-under*.14,0.,1.));
  float a=1.-exp(-d*st*.075); acc+=T*a*k; T*=1.-a; if(T<.02)break;}
 c=acc+c*T; float haze=smoothstep(330.,470.,p.y); c=mix(c,low,haze*.35);
 c+=(h3(vec3(gl_FragCoord.xy,3.))-.5)*.016; o=vec4(c,1);}`;

function sky(look: Look, scale: number): HTMLCanvasElement {
  const canvas = Object.assign(document.createElement('canvas'), { width: W * scale, height: H * scale });
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true })!;
  const program = gl.createProgram();
  for (const [type, text] of [[gl.VERTEX_SHADER, '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0,1);}'], [gl.FRAGMENT_SHADER, SHADER]] as const) {
    const s = gl.createShader(type)!; gl.shaderSource(s, text); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    gl.attachShader(program, s);
  }
  gl.linkProgram(program); gl.useProgram(program); gl.viewport(0, 0, canvas.width, canvas.height);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);
  gl.uniform2f(gl.getUniformLocation(program, 'size'), canvas.width, canvas.height);
  const colours: [string, string][] = [['top', look.sky[0]], ['mid', look.sky[1]], ['low', look.sky[2]], ['shade', look.shade], ['sun', look.sun]];
  for (const [name, c] of colours) gl.uniform3fv(gl.getUniformLocation(program, name), rgb(c).map((v) => v / 255));
  gl.drawArrays(gl.TRIANGLES, 0, 3); return canvas;
}

// ---------- the hill ----------
const wave = (x: number, z: number) => Math.sin(x * .011 + z * 5) * Math.cos(x * .0047 - z * 3.1);
/** Where the hill meets the sky, and how high the front slope stands over it. */
const ridge = (x: number) => 452 - 44 * Math.exp(-(((x - 640) / 300) ** 2)) - 14 * Math.exp(-(((x - 1000) / 210) ** 2)) + 12 * Math.sin(x * .0042 + .6);
const ground = (x: number, d: number) => ridge(x) + (H + 34 - ridge(x)) * d ** 1.55 + wave(x, d) * 9 * d * (1 - d) * 4;
/** Sunlight falls on the middle of the hill; the rest sits under cloud shadow. */
const light = (x: number, d: number) => clamp(.1 + 1.06 * Math.exp(-(((x - 610 + d * 190) / 330) ** 2) - (((d - .13) / .26) ** 2)) + .3 * smooth(.1, .9, wave(x * 1.6, d * 1.4) * .5 + .5) * (1 - d) - .1 * d);
const size = (d: number) => 1.6 + 20 * d ** 1.2;

const ARROW: [number, number][] = [[0, 0], [0, 1], [.235, .775], [.385, 1.13], [.545, 1.06], [.395, .715], [.72, .7]];
function arrow(g: CanvasRenderingContext2D, x: number, y: number, s: number, turn: number, face: string, side: string) {
  g.save(); g.translate(x, y); g.rotate(turn); g.lineJoin = 'round';
  const trace = (dx: number, dy: number) => { g.beginPath(); ARROW.forEach(([a, b], i) => (i ? g.lineTo(a * s + dx, b * s - s * 1.13 + dy) : g.moveTo(a * s + dx, b * s - s * 1.13 + dy))); g.closePath(); };
  g.fillStyle = g.strokeStyle = side; g.lineWidth = s * .1;
  for (let i = 3; i > 0; i--) { trace(i * s * .035, i * s * .02); g.fill(); g.stroke(); }
  trace(0, 0); g.fillStyle = g.strokeStyle = face; g.lineWidth = s * .07; g.fill(); g.stroke(); g.restore();
}

interface Flower { x: number; d: number; turn: number; s: number; seed: number }

export function meadow(look: Look, scale: number) {
  const r = rng(29), [deep, dark, base, bright] = look.grass.map(rgb);
  const make = () => { const c = Object.assign(document.createElement('canvas'), { width: W * scale, height: H * scale }), g = c.getContext('2d', { willReadFrequently: true })!; g.scale(scale, scale); return [c, g] as const; };
  const tone = (l: number): RGB => (l < .3 ? mix(deep, dark, l / .3) : l < .68 ? mix(dark, base, (l - .3) / .38) : mix(base, bright, (l - .68) / .32));

  // Grass goes into eight strips, far to near, so flowers can stand between them.
  const STRIPS = 8;
  const strips = Array.from({ length: STRIPS }, (_, k) => {
    const [c, g] = make(), from = k / STRIPS, to = (k + 1) / STRIPS;
    if (k === 0) { g.beginPath(); g.moveTo(-5, H); for (let x = -5; x <= W + 5; x += 5) g.lineTo(x, ridge(x) + 1); g.lineTo(W + 5, H); g.fillStyle = css(dark); g.fill(); }
    g.lineCap = 'round';
    const rows = 30 + k * 2;
    for (let j = 0; j < rows; j++) {
      const d = from + ((j + r() * .9) / rows) * (to - from), s = size(d), step = 1.15 + s * .17;
      for (let x = -10 + r() * step; x < W + 10; x += step * (.5 + r())) {
        const y = ground(x, d), l = clamp(light(x, d) + (r() - .5) * .34), tall = s * (.7 + r() * .8), lean = (r() - .46) * s * .8;
        g.strokeStyle = css(tone(l), .92); g.lineWidth = Math.max(.7, s * .085);
        g.beginPath(); g.moveTo(x, y + s * .3); g.quadraticCurveTo(x + lean * .2, y - tall * .5, x + lean, y - tall); g.stroke();
      }
    }
    return c;
  });

  const flowers: Flower[] = [];
  for (let i = 0; i < 2600; i++) {
    const d = .015 + r() ** 1.35 * .96, x = -20 + r() * (W + 40), patch = Math.sin(x * .013 + d * 9) + Math.sin(x * .031 - d * 14) * .6;
    if (patch + r() * 1.7 < .55 || r() > 1.08 - d * .84) continue;
    flowers.push({ x, d, turn: (r() - .5) * .42, s: size(d) * (1.25 + r() * .55), seed: r() });
  }
  flowers.sort((a, b) => a.d - b.d);
  const cream: RGB = [255, 244, 232];

  const [back, b] = make(); b.setTransform(1, 0, 0, 1, 0, 0); b.drawImage(sky(look, scale), 0, 0); // copied once: reading the graphics card for every frame is slow
  const [frame, g] = make();
  /** Draws the moment t (0 to 1). The last frame runs into the first. */
  function draw(t: number) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(back, 0, 0); g.setTransform(scale, 0, 0, scale, 0, 0);
    let k = 0;
    strips.forEach((strip, i) => {
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(strip, 0, 0); g.restore();
      for (; k < flowers.length && (flowers[k].d < (i + 1) / STRIPS || i === STRIPS - 1); k++) {
        const { x, d, turn, s, seed } = flowers[k], y = ground(x, d) + s * .16;
        const gust = Math.max(0, Math.cos(TAU * (t - x / W * .8 - d * .15))) ** 6;
        const l = clamp(light(x, d) * .95 + .34 + gust * .42 + (seed - .5) * .14), face = mix(mix(base, bright, .45), cream, l);
        arrow(g, x, y, s, turn + gust * .3, css(face), css(mix(deep, base, clamp(l * .8))));
      }
    });
    const v = g.createLinearGradient(0, H * .72, 0, H); v.addColorStop(0, css(deep, 0)); v.addColorStop(1, css(deep, .5)); g.fillStyle = v; g.fillRect(0, H * .72, W, H * .28);
  }
  return { frame, draw };
}

export function mark(size: number, colour: string): string {
  return `<svg width="${size}" height="${size * 1.13}" viewBox="-.06 -.06 .9 1.26" style="overflow:visible"><path d="M${ARROW.map((p) => p.join(' ')).join('L')}Z" fill="${colour}" stroke="${colour}" stroke-width=".07" stroke-linejoin="round"/></svg>`;
}

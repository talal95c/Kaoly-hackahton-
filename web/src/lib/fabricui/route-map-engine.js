import { ORIGIN, BUILDINGS } from "./route-map-city";

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const RAD = Math.PI / 180;
const TURN = ORIGIN.turn * RAD;
const M_LAT = 111132.92 - 559.82 * Math.cos(2 * ORIGIN.lat * RAD), M_LNG = 111412.84 * Math.cos(ORIGIN.lat * RAD);
const DATA_R = 600;            // how far round the middle the city goes, m
const PITCH = 0.98;            // how far the camera looks down, rad
const FOV = 34 * RAD;

/** A place, latitude and longitude → metres on the city's plan (x across the avenues, y up them). */
function toPlan(lat, lng) {
  const x = (lng - ORIGIN.lng) * M_LNG, y = (lat - ORIGIN.lat) * M_LAT;
  return [x * Math.cos(TURN) - y * Math.sin(TURN), x * Math.sin(TURN) + y * Math.cos(TURN)];
}

/** The buildings, unpacked once: each an outline (counter-clockwise, metres) and a height. */
let city = null;
function buildings() {
  if (city) return city;
  const bin = atob(BUILDINGS), v = new DataView(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) v.setUint8(i, bin.charCodeAt(i));
  const out = [];
  for (let o = 0; o < bin.length;) {
    const n = v.getUint16(o, true), h = v.getUint16(o + 2, true) / 4;
    o += 4;
    const pts = [];
    for (let k = 0; k < n; k++, o += 4) pts.push([v.getInt16(o, true) / 4, v.getInt16(o + 2, true) / 4]);
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x; cy += y; }
    out.push({ pts, h, cx: cx / n, cy: cy / n });
  }
  return (city = out);
}

/** A roof's triangles: ear clipping (an outline counter-clockwise, no holes). */
function triangulate(pts) {
  const idx = pts.map((_, i) => i), out = [];
  const inside = (p, a, b, c) => {
    const s = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]);
    return s(a, b, p) >= 0 && s(b, c, p) >= 0 && s(c, a, p) >= 0;
  };
  let guard = 0;
  while (idx.length > 3 && guard++ < 4 * pts.length) {
    let cut = false;
    for (let i = 0; i < idx.length; i++) {
      const a = idx[(i + idx.length - 1) % idx.length], b = idx[i], c = idx[(i + 1) % idx.length];
      const A = pts[a], B = pts[b], C = pts[c];
      if ((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) <= 1e-7) continue;   // a dent, or flat
      if (idx.some(j => j !== a && j !== b && j !== c && inside(pts[j], A, B, C))) continue;
      out.push(a, b, c); idx.splice(i, 1); cut = true;
      break;
    }
    if (!cut) break;
  }
  for (let i = 1; i < idx.length - 1; i++) out.push(idx[0], idx[i], idx[i + 1]);   // what's left (or a bad outline): a fan
  return out;
}

// ---------------------------------------------------------------- the street grid (metres on the plan)

// the streets, 46th to 60th, and the avenues, 7th to Park, down their middles
const STREETS = [-579.5, -499.5, -420, -340.5, -261, -181.5, -102, -22, 56.5, 136.5, 215.5, 301, 386, 467, 546];
const AVES = [[-401, "7th Av"], [-127.5, "6th Av"], [183, "5th Av"], [338.5, "Madison Av"], [494.5, "Park Av"]];
const GAPS = ["7th & 8th Av", "6th & 7th Av", "5th & 6th Av", "5th & Madison", "Madison & Park", "Park & Lexington"];
const FIFTH = 183, PARK_S = 470;   // Central Park: west of 5th Av and north of 59th St, no streets
const nth = n => n + ((n / 10 | 0) % 10 === 1 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
const street = (j, x) => (46 + j === 59 && x < FIFTH ? "Central Park S" : `${x < FIFTH ? "W" : "E"} ${nth(46 + j)} St`);

/** The grid as a graph: the crossings, and the stretches of street and avenue between them. */
let streets = null;
function grid() {
  if (streets) return streets;
  const xs = [-660, ...AVES.map(a => a[0]), 660], nodes = [], edges = [], ids = new Map();
  const node = (i, j) => {
    const k = i * 100 + j;
    if (!ids.has(k)) { ids.set(k, nodes.length); nodes.push([xs[i], STREETS[j]]); }
    return ids.get(k);
  };
  STREETS.forEach((y, j) => {
    for (let i = 0; i + 1 < xs.length; i++) if (!(y > PARK_S && xs[i] < FIFTH)) edges.push({ a: node(i, j), b: node(i + 1, j), st: j });
  });
  AVES.forEach(([x], k) => {
    for (let j = 0; j + 1 < STREETS.length; j++) if (!(x < FIFTH && STREETS[j + 1] > PARK_S)) edges.push({ a: node(k + 1, j), b: node(k + 1, j + 1), av: k, j });
  });
  return (streets = { nodes, edges });
}

/** The nearest point on the grid to `p`: which stretch, and where on it. */
function nearest(N, E, p) {
  let best = { k: -1, q: p, d: Infinity };
  E.forEach((e, k) => {
    const [ax, ay] = N[e.a], [bx, by] = N[e.b], dx = bx - ax, dy = by - ay;
    const u = clamp(((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const q = [ax + dx * u, ay + dy * u], d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d < best.d) best = { k, q, d };
  });
  return best;
}

/** A building's door: the nearest point on the street to its middle, and the street's name. */
function door(b) {
  const { nodes, edges } = grid(), { k, q } = nearest(nodes, edges, [b.cx, b.cy]), e = edges[k];
  const gap = AVES.filter(([x]) => x < q[0]).length;
  const name = e.st != null ? `${street(e.st, q[0])} · ${GAPS[gap]}` : `${AVES[e.av][1]} · ${nth(46 + e.j)}–${nth(47 + e.j)} St`;
  return { at: q, name };
}

/** The way from one point to another along the streets: the shortest, with a turn costing 30 m (so fewer turns). Its corners. */
/** The nearest point on a street to `p` (where a route to it ends; a place off the streets, like the park, is met there). */
function onStreet(p) {
  const g = grid();
  return nearest(g.nodes, g.edges, p).q;
}

function way(from, to) {
  const g = grid(), N = g.nodes.slice(), E = g.edges.slice();
  const put = p => {
    const { k, q } = nearest(N, E, p), e = E[k], v = N.length;
    N.push(q); E.splice(k, 1, { ...e, b: v }, { ...e, a: v });
    return v;
  };
  const s = put(from), goal = put(to), n = N.length, W = n + 1;
  const adj = N.map(() => []);
  for (const { a, b } of E) { adj[a].push(b); adj[b].push(a); }
  // the states are (where, came from), so a turn can cost something
  const D = new Float64Array(n * W).fill(Infinity), back = new Int32Array(n * W).fill(-1), shut = new Uint8Array(n * W), open = [s * W + n];
  D[s * W + n] = 0;
  let end = -1;
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (D[open[i]] < D[open[bi]]) bi = i;
    const k = open[bi];
    open[bi] = open[open.length - 1]; open.pop();
    if (shut[k]) continue;
    shut[k] = 1;
    const v = (k / W) | 0, p = k % W;
    if (v === goal) { end = k; break; }
    for (const w of adj[v]) {
      if (w === p) continue;
      const vx = N[w][0] - N[v][0], vy = N[w][1] - N[v][1], lv = Math.hypot(vx, vy);
      let turn = 0;
      if (p < n) {
        const ux = N[v][0] - N[p][0], uy = N[v][1] - N[p][1], lu = Math.hypot(ux, uy);
        if (lu > 0.5 && lv > 0.5 && Math.abs(ux * vy - uy * vx) / (lu * lv) > 0.2) turn = 30;
      }
      const nk = w * W + v, nd = D[k] + lv + turn;
      if (nd < D[nk]) { D[nk] = nd; back[nk] = k; open.push(nk); }
    }
  }
  if (end < 0) return null;
  const path = [];
  for (let k = end; k >= 0; k = back[k]) path.push(N[(k / W) | 0]);
  path.reverse();
  // only the corners
  const out = [path[0]];
  for (const q of path.slice(1)) {
    const l = out[out.length - 1];
    if (Math.hypot(q[0] - l[0], q[1] - l[1]) < 0.5) continue;
    const a = out[out.length - 2];
    if (a && Math.abs((l[0] - a[0]) * (q[1] - l[1]) - (l[1] - a[1]) * (q[0] - l[0])) < 1e-3 * Math.hypot(l[0] - a[0], l[1] - a[1]) * Math.hypot(q[0] - l[0], q[1] - l[1])) out[out.length - 1] = q;
    else out.push(q);
  }
  return out;
}

/** A route with its corners rounded off (radius `R`, m), so what follows it turns smoothly; and where along it each corner is. */
function rounded(P, R = 10) {
  const out = [P[0]], corners = [];
  const add = q => { const l = out[out.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 0.05) out.push(q); };
  for (let i = 1; i < P.length - 1; i++) {
    const [ax, ay] = P[i - 1], [px, py] = P[i], [bx, by] = P[i + 1];
    const l1 = Math.hypot(px - ax, py - ay) || 1, l2 = Math.hypot(bx - px, by - py) || 1;
    const d1 = [(px - ax) / l1, (py - ay) / l1], d2 = [(bx - px) / l2, (by - py) / l2];
    const th = Math.acos(clamp(d1[0] * d2[0] + d1[1] * d2[1], -1, 1));
    if (th < 0.05) { add(P[i]); continue; }
    const t = Math.min(R * Math.tan(th / 2), l1 / 2, l2 / 2);
    const s0 = [px - d1[0] * t, py - d1[1] * t], s1 = [px + d2[0] * t, py + d2[1] * t];
    for (let k = 0; k <= 8; k++) {
      const u = k / 8, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
      add([a * s0[0] + b * px + c * s1[0], a * s0[1] + b * py + c * s1[1]]);
      if (k === 4) corners.push(out.length - 1);
    }
  }
  add(P[P.length - 1]);
  return { pts: out, corners };
}

const smoother = x => x * x * x * (x * (x * 6 - 15) + 10);
const mix = (a, b, k) => a + (b - a) * k;
const mix3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const angle = a => Math.atan2(Math.sin(a), Math.cos(a));   // to −π…π

const rgbOf = s => {
  s = (s || "").trim();
  if (s.startsWith("#")) {
    const h = s.length === 4 ? s.slice(1).split("").map(c => c + c).join("") : s.slice(1, 7);
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  }
  const m = s.match(/[\d.]+/g);
  return m ? m.slice(0, 3).map(v => +v / 255) : [1, 1, 1];
};

// ---------------------------------------------------------------- shaders

const RISE = `
uniform float u_rise; uniform vec2 u_tg; uniform float u_far; uniform float u_hl; uniform float u_hv;
float rise(vec2 c) { float k = clamp((u_rise - 0.75 * length(c - u_tg) / u_far) / 0.9, 0.0, 1.0); return 1.0 - pow(1.0 - k, 3.0); }
float fog(vec2 p) { return 1.0 - smoothstep(u_far * 0.5, u_far, length(p - u_tg)); }`;

const FACE_VS = `#version 300 es
layout(location = 0) in vec3 a_p; layout(location = 1) in float a_s; layout(location = 2) in float a_id; layout(location = 3) in vec2 a_c;
uniform mat4 u_m;${RISE}
out float v_s; out float v_y; out float v_fog; out float v_hl; out float v_hv; out float v_k; out float v_id;
void main() {
  float k = rise(a_c);
  vec3 p = a_p; p.y *= max(k, 0.0005);
  v_s = a_s; v_y = p.y; v_k = k; v_fog = fog(p.xz); v_id = a_id;
  v_hl = abs(a_id - u_hl) < 0.5 ? 1.0 : 0.0; v_hv = abs(a_id - u_hv) < 0.5 ? 1.0 : 0.0;
  gl_Position = u_m * vec4(p, 1.0);
}`;
const FACE_FS = `#version 300 es
precision highp float;
in float v_s; in float v_y; in float v_fog; in float v_hl; in float v_hv; in float v_k;
uniform vec3 u_roof; uniform vec3 u_wall; uniform vec3 u_acc; uniform float u_stripe; uniform float u_ao; uniform float u_hla; uniform float u_hva; uniform float u_glow;
out vec4 o;
void main() {
  if (u_glow > 0.0) {
    // the chosen building, seen through everything: a faint fill of the accent
    if (v_hl < 0.5) discard;
    float a = u_glow * v_k;
    o = vec4(u_acc * a, a);
    return;
  }
  vec3 c = mix(u_wall, u_roof, v_s);
  if (v_s < 0.999) {
    c *= mix(u_ao, 1.0, smoothstep(0.0, 70.0, v_y));   // darker down in the streets
    // a fine line at each floor, fading out where the floors get too close to draw
    float w = fwidth(v_y), d = abs(fract(v_y / 3.8 + 0.5) - 0.5) * 3.8;
    c += u_stripe * (1.0 - smoothstep(0.0, w * 1.3, d)) * (1.0 - smoothstep(0.12, 0.5, w));
  }
  c = mix(c, u_acc, max(v_hl * u_hla * 0.3, v_hv * u_hva * 0.12));
  float a = v_fog * smoothstep(0.0, 0.12, v_k);
  o = vec4(c * a, a);
}`;

const LINE_VS = `#version 300 es
in vec3 a_p; in float a_id; in vec2 a_c;
uniform mat4 u_m;${RISE}
out float v_fog; out float v_hl; out float v_hv; out float v_k;
void main() {
  float k = rise(a_c);
  vec3 p = a_p; p.y *= max(k, 0.0005);
  v_k = k; v_fog = fog(p.xz); v_hl = abs(a_id - u_hl) < 0.5 ? 1.0 : 0.0; v_hv = abs(a_id - u_hv) < 0.5 ? 1.0 : 0.0;
  gl_Position = u_m * vec4(p, 1.0);
}`;
const LINE_FS = `#version 300 es
precision highp float;
in float v_fog; in float v_hl; in float v_hv; in float v_k;
uniform vec3 u_line; uniform vec3 u_acc; uniform float u_a; uniform float u_hla; uniform float u_hlA; uniform float u_hva; uniform float u_only;
out vec4 o;
void main() {
  if (u_only > 0.5 && v_hl < 0.5) discard;
  // the destination's edges in the accent; the one under the pointer, nearly as bright
  float h = v_hl * u_hla, g = v_hv * u_hva * 0.85;
  vec3 c = mix(u_line, u_acc, max(h, g * 0.8));
  float a = mix(mix(u_a * v_fog, u_hlA, h), u_hlA, g) * smoothstep(0.0, 0.2, v_k);
  o = vec4(c * a, a);
}`;

const ROUTE_VS = `#version 300 es
in vec2 a_p; in float a_s; in float a_x;
uniform mat4 u_m; uniform vec2 u_tg; uniform float u_far;
out float v_s; out float v_x; out float v_fog;
void main() {
  v_s = a_s; v_x = a_x; v_fog = 1.0 - smoothstep(u_far * 0.5, u_far, length(a_p - u_tg));
  gl_Position = u_m * vec4(a_p.x, 0.4, a_p.y, 1.0);
}`;
const ROUTE_FS = `#version 300 es
precision highp float;
in float v_s; in float v_x; in float v_fog;
uniform float u_draw; uniform float u_done; uniform vec3 u_acc; uniform vec3 u_line; uniform float u_a; uniform float u_thin;
out vec4 o;
void main() {
  if (v_s > u_draw) discard;
  // a flat band with crisp edges: a fine line down each side, a pixel wide or so, over a fill
  // (down in the street it narrows to a lane's middle, so it doesn't swamp the view)
  float x = abs(v_x) / mix(1.0, 0.4, u_thin), fw = max(fwidth(x), 1e-4);
  if (x > 1.0) discard;
  float inside = 1.0 - smoothstep(1.0 - fw, 1.0, x), ew = min(1.6 * fw, 0.35);
  float edge = smoothstep(1.0 - ew - fw, 1.0 - ew, x) * inside;
  bool done = v_s <= u_done;
  vec3 c = done ? u_acc : u_line;
  float a = (done ? max(0.3 * mix(1.0, 0.7, u_thin) * inside, 0.95 * edge) : max(0.06 * inside, 0.3 * edge)) * u_a * v_fog;
  o = vec4(c * a, a);
}`;

const DOT_VS = `#version 300 es
in vec3 a_p; in float a_k;
uniform mat4 u_m; uniform float u_px; uniform float u_max; uniform vec2 u_tg; uniform float u_far;
out float v_k; out float v_fog;
void main() {
  v_k = a_k; v_fog = 1.0 - smoothstep(u_far * 0.5, u_far, length(a_p.xz - u_tg));
  gl_Position = u_m * vec4(a_p, 1.0);
  // the courier a fixed size; the dots smaller further off
  gl_PointSize = a_k > 1.5 ? u_px : min(u_px / gl_Position.w, u_max) * (a_k > 0.5 ? 0.42 : 0.3);
}`;
const DOT_FS = `#version 300 es
precision highp float;
in float v_k; in float v_fog;
uniform vec3 u_acc; uniform vec3 u_dot; uniform vec3 u_line; uniform float u_a; uniform float u_pulse;
out vec4 o;
void main() {
  float r = length(gl_PointCoord * 2.0 - 1.0);
  if (v_k > 1.5) {
    // the courier: a bright core in an accent disc, a ring breathing out round it
    float core = 1.0 - smoothstep(0.17, 0.23, r), disc = 1.0 - smoothstep(0.3, 0.36, r);
    float ring = exp(-pow((r - mix(0.38, 0.95, u_pulse)) / 0.05, 2.0)) * (1.0 - u_pulse);
    vec3 c = mix(u_acc, u_dot, core);
    float a = max(disc, ring * 0.8) * u_a;
    o = vec4(c * a, a);
    return;
  }
  float a = (1.0 - smoothstep(0.45, 1.0, r)) * (v_k > 0.5 ? 1.0 : 0.45) * u_a * v_fog;
  vec3 c = v_k > 0.5 ? u_dot : u_line;
  o = vec4(c * a, a);
}`;

// the building under a point: each one's number, in the colour (the ones faded out by the fog don't count)
const PICK_FS = `#version 300 es
precision highp float;
in float v_fog; in float v_k; in float v_id;
out vec4 o;
void main() {
  if (v_fog < 0.3 || v_k < 0.9) discard;
  float i = v_id + 1.0;
  o = vec4(mod(i, 256.0) / 255.0, floor(i / 256.0) / 255.0, 0.0, 1.0);
}`;

const RING_VS = `#version 300 es
in vec2 a_p;
uniform mat4 u_m; uniform vec2 u_at; uniform float u_size;
out vec2 v_q;
void main() { v_q = a_p * u_size; gl_Position = u_m * vec4(u_at.x + v_q.x, 0.5, u_at.y + v_q.y, 1.0); }`;
const RING_FS = `#version 300 es
precision highp float;
in vec2 v_q;
uniform float u_r; uniform float u_w; uniform float u_a; uniform float u_fill; uniform vec3 u_acc;
out vec4 o;
void main() {
  // a crisp line u_w pixels wide at radius u_r, over (u_fill) a wash inside it, strongest at its edge
  float d = length(v_q), fw = max(fwidth(d), 1e-4);
  float line = 1.0 - smoothstep(u_w * 0.5 - 0.5, u_w * 0.5 + 0.5, abs(d - u_r) / fw);
  float fill = min(1.0, u_fill * (1.0 - smoothstep(u_r - fw, u_r, d)) * mix(0.6, 1.0, pow(clamp(d / max(u_r, 1e-3), 0.0, 1.0), 2.0)));
  float a = max(line, fill) * u_a;
  if (a < 0.003) discard;
  o = vec4(u_acc * a, a);
}`;

// ---------------------------------------------------------------- matrices (column-major)

function perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
  return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
}
function lookAt(e, t) {
  let zx = e[0] - t[0], zy = e[1] - t[1], zz = e[2] - t[2], l = Math.hypot(zx, zy, zz);
  zx /= l; zy /= l; zz /= l;
  let xx = zz, xy = 0, xz = -zx; l = Math.hypot(xx, xz) || 1; xx /= l; xz /= l;   // up × z, up = y
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  return [xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
    -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1];
}
function mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0;
    for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
    o[c * 4 + r] = s;
  }
  return o;
}


/** @typedef {[number, number]} LatLng */
/**
 * @typedef {{ phase: "pick" | "route" | "ride" | "arrive" | "done", hover: string | null,
 *   to: { name: string, metres: number, minutes: number } | null, left: number }} PickState
 *   phase: nothing picked yet · the route drawing in to the building picked · riding it · arriving · done (pick
 *   again) · hover: the street of the building under the pointer · to: the one picked, how far, how long by bike ·
 *   left: metres still to go, riding
 */

const FLY = 2.4;       // the camera coming down into the street, s
const LEAD = 1.0;      // the courier sets off this far into it, s
const RISE_UP = 3.0;   // and going back up over the city at the end, s

export class RouteMap {
  /** Latitude and longitude → metres on the city's plan. */
  static toPlan = toPlan;

  /**
   * How far it is to walk from one place to another along the streets, in metres (0 if there's no way).
   * @param {LatLng} from @param {LatLng} to
   */
  static walk(from, to) {
    const r = way(toPlan(...from), toPlan(...to));
    let m = 0;
    for (let i = 1; i < (r?.length ?? 0); i++) m += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]);
    return m;
  }

  /**
   * @param {HTMLElement} root  the map's root, holding `canvas.rtm-canvas` and the `.rtm-tag--from`, `--to` and `--courier` labels
   * @param {{ route?: LatLng[], from?: LatLng, to?: LatLng, progress?: number, pick?: boolean | "places", onState?: (s: PickState) => void }} options
   *   route: the way, corner by corner, along the streets · from, to: where the start and end labels stand (the
   *   route's ends by default; the end's building is the one lit) · progress: 0–1 along the route, for a delivery
   *   (leave it out for directions) · pick: let people pick the destination, from `from`: no route needed; `true`,
   *   by clicking a building; "places", from a list of your own, sent with `go()` · onState: told how it's going
   */
  constructor(root, options) {
    this.root = root;
    this.cv = /** @type {HTMLCanvasElement} */ (root.querySelector(".rtm-canvas"));
    this.reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.yaw = -0.62; this.yv = 0;         // the camera's turn round the route (rad) and its spin
    this.drift = 0;                        // when the camera last stopped being dragged (it drifts again after a while)
    this.shown = 0;                        // the courier's progress as drawn, catching up with the one set
    this.arrivedAt = -1;
    this.t = 0; this.raf = 0; this.last = 0; this.visible = false; this.start = -1;
    /** @type {{ x: number, y: number, z: number, span: number } | null} */
    this.cam = null;                       // what the camera's framing, up over the city (null: go straight to `want`)
    this.want = { x: 0, y: 0, z: 0, span: 200 };
    this.b = 0;                            // 0: the camera up over the city … 1: down in the street behind the courier
    this.s = 0;                            // riding: the courier's metres along the route
    this.pick = false; this.phase = "pick"; this.hover = -1; this.hvId = -1; this.hva = 0; this.pickId = -1;
    /** @type {{ p: number[], at: number, gone: number }[]} */
    this.peeks = [];                       // places being previewed (picking from places): a marker each, coming or going
    this.peekNew = false;
    this.room = this.roomTo = 0;
    this.endDir = [0, 1];                  // which way the last street of the route runs (on the plan)           // px kept clear on the left, for a menu (eased; and where it's going)
    this.hl = -1; this.progress = null; this.pts = null; this.raw = null;
    this.frame = this.frame.bind(this);

    this.gl = /** @type {WebGL2RenderingContext | null} */ (this.cv.getContext("webgl2", { antialias: true, premultipliedAlpha: true, alpha: true }));
    if (!this.gl || this.gl.isContextLost()) { this.gl = null; root.setAttribute("data-fallback", ""); return; }
    this.#programs();
    this.#city();
    this.set(options);
    this.#wire();

    this.ro = new ResizeObserver(() => this.#resize());
    this.ro.observe(root);
    this.io = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
      if (this.visible && this.start < 0) this.start = this.t;   // the city rises the first time it's seen
      if (this.visible) this.#kick();
    }, { threshold: 0.15 });
    this.io.observe(root);
    this.themes = new MutationObserver(recs => { if (recs.some(r => r.target.contains(root))) this.colours = null; });
    this.themes.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"], subtree: true });
    this.cv.addEventListener("webglcontextlost", e => e.preventDefault());
    this.cv.addEventListener("webglcontextrestored", () => { this.#programs(); this.#city(); if (this.raw) this.#route(); });
    this.#resize();
  }

  /** @param {{ route?: LatLng[], from?: LatLng, to?: LatLng, progress?: number, pick?: boolean | "places", onState?: (s: PickState) => void }} o */
  set({ route, from, to, progress, pick, onState }) {
    if (!this.gl) return;
    if (onState) this.onState = onState;
    if (pick) {
      const home = toPlan(...(from ?? route?.[0] ?? [ORIGIN.lat, ORIGIN.lng]));
      const kind = pick === "places" ? "places" : "buildings";
      if (!this.pick || kind !== this.pickKind || home[0] !== this.home[0] || home[1] !== this.home[1]) {
        // a fresh start: the whole city round the start, nothing picked
        this.pick = true; this.pickKind = kind; this.home = home; this.fromAt = home;
        this.raw = this.pts = null; this.hl = this.pickId = -1; this.progress = null; this.to = null;
        this.phase = "pick"; this.b = 0; this.arrivedAt = -1;
        this.overview = { x: home[0] * 0.3, y: 0, z: -home[1] * 0.3, span: 600 };
        this.want = { ...this.overview };
        this.cam = null;
        this.root.toggleAttribute("data-delivery", false); this.root.toggleAttribute("data-arrived", false);
      }
      this.#kick();
      return;
    }
    this.pick = false;
    const key = JSON.stringify([route, from, to]);
    if (route && key !== this.key) {
      this.key = key;
      this.raw = route.map(([la, ln]) => toPlan(la, ln));
      this.fromAt = from ? toPlan(...from) : this.raw[0];
      this.toAt = to ? toPlan(...to) : this.raw[this.raw.length - 1];
      this.pickId = -1;
      this.#route();
      this.cam = null;
      this.arrivedAt = -1;
    }
    const was = this.progress;
    this.progress = progress == null ? null : clamp(progress, 0, 1);
    if (this.progress == null) this.shown = 1;
    // set back to the start (a new delivery), or reduced motion: straight there, no driving backwards
    else if (this.reduce.matches || was == null || this.progress < this.shown - 0.2) this.shown = this.progress;
    this.root.toggleAttribute("data-delivery", this.progress != null);
    this.#kick();
  }

  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect(); this.io?.disconnect(); this.themes?.disconnect(); this.ac?.abort();
    // (the context stays: the same canvas hands it to the next map made on it, as React's Strict Mode does)
  }

  // ---------------------------------------------------------------- set up

  #programs() {
    const gl = this.gl;
    const make = (vs, fs) => {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader");
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
      return { p, u, a: name => gl.getAttribLocation(p, name) };
    };
    this.P = {
      face: make(FACE_VS, FACE_FS), pick: make(FACE_VS, PICK_FS), line: make(LINE_VS, LINE_FS),
      route: make(ROUTE_VS, ROUTE_FS), dot: make(DOT_VS, DOT_FS), ring: make(RING_VS, RING_FS),
    };
    this.ringBuf = this.#vao(this.P.ring, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), [["a_p", 2]]);
    this.dotBuf = this.#vao(this.P.dot, new Float32Array(4096), [["a_p", 3], ["a_k", 1]], "dynamic");
    // picking: the building under a point, drawn into a single pixel and read back
    const tex = gl.createTexture(), depth = gl.createRenderbuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, 1, 1);
    this.pickFb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.pickFb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.px = new Uint8Array(4);
  }

  /** A vertex array for `data`, laid out as `attrs` ([name, size] each, interleaved floats). */
  #vao(prog, data, attrs, index) {
    const gl = this.gl, vao = gl.createVertexArray(), buf = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, index === "dynamic" ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    const stride = attrs.reduce((s, [, n]) => s + n, 0) * 4;
    let off = 0;
    for (const [name, n] of attrs) {
      const loc = prog.a(name);
      if (loc >= 0) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride, off); }
      off += n * 4;
    }
    if (index instanceof Uint32Array) {
      const ib = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    }
    gl.bindVertexArray(null);
    return { vao, buf };
  }

  /** The buildings, as faces (walls with their shading and roofs) and edges (roof and ground outlines, corners). */
  #city() {
    const B = buildings(), face = [], idx = [], line = [];
    const L = [-0.42, -0.91];                     // the light, across the plan: from the south-west
    B.forEach((b, id) => {
      const { pts, h, cx, cy } = b, n = pts.length;
      for (let i = 0; i < n; i++) {
        const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % n];
        const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, nx = dy / l, ny = -dx / l;
        const s = 0.18 + 0.62 * Math.max(0, nx * L[0] + ny * L[1]);
        const v = face.length / 7;
        face.push(x1, 0, -y1, s, id, cx, -cy, x2, 0, -y2, s, id, cx, -cy, x2, h, -y2, s, id, cx, -cy, x1, h, -y1, s, id, cx, -cy);
        idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
        line.push(x1, h, -y1, id, cx, -cy, x2, h, -y2, id, cx, -cy, x1, 0, -y1, id, cx, -cy, x2, 0, -y2, id, cx, -cy);
        // an upright edge where the wall turns a corner (not along a curve)
        const [x0, y0] = pts[(i + n - 1) % n], ax = x1 - x0, ay = y1 - y0, al = Math.hypot(ax, ay) || 1;
        if ((ax * dx + ay * dy) / (al * l) < 0.93) line.push(x1, 0, -y1, id, cx, -cy, x1, h, -y1, id, cx, -cy);
      }
      const v = face.length / 7;
      for (const [x, y] of pts) face.push(x, h, -y, 1, id, cx, -cy);
      for (const k of triangulate(pts)) idx.push(v + k);
    });
    this.faces = this.#vao(this.P.face, new Float32Array(face), [["a_p", 3], ["a_s", 1], ["a_id", 1], ["a_c", 2]], new Uint32Array(idx));
    this.faceCount = idx.length;
    this.edges = this.#vao(this.P.line, new Float32Array(line), [["a_p", 3], ["a_id", 1], ["a_c", 2]]);
    this.edgeCount = line.length / 6;
  }

  /** The route (its corners rounded): its strip along the ground, its length, the lit building, the camera's framing. */
  #route() {
    const gl = this.gl, W = 3.4, { pts: P, corners } = rounded(this.raw), n = P.length;
    this.pts = P;
    this.lens = [0];
    for (let i = 1; i < n; i++) this.lens.push(this.lens[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    this.len = this.lens[n - 1] || 1;
    this.corners = corners.map(i => this.lens[i]);

    // the strip: each side set out along the bisector at every point, so it bends without overlapping itself
    const dir = [], off = [], strip = [];
    for (let i = 1; i < n; i++) {
      const l = this.lens[i] - this.lens[i - 1] || 1;
      dir.push([(P[i][0] - P[i - 1][0]) / l, (P[i][1] - P[i - 1][1]) / l]);
    }
    for (let i = 0; i < n && dir.length; i++) {
      const a = dir[Math.max(0, i - 1)], b = dir[Math.min(dir.length - 1, i)];
      let mx = -(a[1] + b[1]), my = a[0] + b[0];
      const ml = Math.hypot(mx, my) || 1, k = W / Math.max(0.4, (mx * -b[1] + my * b[0]) / ml);
      off.push([(mx / ml) * k, (my / ml) * k]);
    }
    for (let i = 1; i < n; i++) {
      const q = [
        [P[i - 1][0] + off[i - 1][0], P[i - 1][1] + off[i - 1][1], this.lens[i - 1], 1], [P[i - 1][0] - off[i - 1][0], P[i - 1][1] - off[i - 1][1], this.lens[i - 1], -1],
        [P[i][0] + off[i][0], P[i][1] + off[i][1], this.lens[i], 1], [P[i][0] - off[i][0], P[i][1] - off[i][1], this.lens[i], -1],
      ];
      for (const k of [0, 1, 2, 2, 1, 3]) strip.push(q[k][0], -q[k][1], q[k][2], q[k][3]);
    }
    if (this.strip) { gl.deleteVertexArray(this.strip.vao); gl.deleteBuffer(this.strip.buf); }
    this.strip = this.#vao(this.P.route, new Float32Array(strip), [["a_p", 2], ["a_s", 1], ["a_x", 1]]);
    this.stripCount = strip.length / 4;

    // the building the route goes to: the one picked, or the one standing on its end, or the nearest to it
    const [tx, ty] = this.toAt, B = buildings();
    let best = this.pickId, bd = 30;
    if (best === -1) B.forEach((b, i) => {
      let d = Infinity, inside = false;
      for (let k = 0, m = b.pts.length; k < m; k++) {
        const [x1, y1] = b.pts[k], [x2, y2] = b.pts[(k + 1) % m];
        if ((y1 > ty) !== (y2 > ty) && tx < x1 + ((ty - y1) / (y2 - y1)) * (x2 - x1)) inside = !inside;
        const dx = x2 - x1, dy = y2 - y1, u = clamp(((tx - x1) * dx + (ty - y1) * dy) / (dx * dx + dy * dy || 1), 0, 1);
        d = Math.min(d, Math.hypot(x1 + u * dx - tx, y1 + u * dy - ty));
      }
      if (inside) d = -1;
      if (d < bd) { bd = d; best = i; }
    });
    this.hl = best;
    this.toTop = best >= 0 ? B[best].h : 0;

    // frame it: the middle of the route (and its building), far enough back to see it all with the blocks round it
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of [...this.raw, this.toAt, this.fromAt]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    // (picked, room for a tall building and its label: the camera looks a little way up it)
    const tall = this.pick ? this.toTop : 0;
    this.want = { x: (x0 + x1) / 2, y: Math.min(tall * 0.3, 60), z: -(y0 + y1) / 2, span: Math.max(x1 - x0, y1 - y0, 60) + tall * 0.4 };

    // riding it: a metre near a corner takes longer, so the courier slows into each turn
    const T = new Float32Array(Math.ceil(this.len / 2) + 2);
    for (let i = 1; i < T.length; i++) {
      let c = 1;
      for (const s of this.corners) c += 1.3 * Math.exp(-(((i * 2 - s) / 16) ** 2));
      T[i] = T[i - 1] + c * 2;
    }
    this.T = T;
    this.rideFor = clamp(3 + this.len / 70, 5, 12);
  }

  // ---------------------------------------------------------------- input

  #wire() {
    const r = this.root, on = { signal: (this.ac = new AbortController()).signal };
    // where a pointer is over the map, in its own pixels
    const local = e => {
      const b = r.getBoundingClientRect();
      return [(e.clientX - b.left) * (r.clientWidth / (b.width || 1)), (e.clientY - b.top) * (r.clientHeight / (b.height || 1))];
    };
    let drag = null;
    r.addEventListener("pointerdown", e => {
      if (e.button !== 0 || /** @type {Element} */ (e.target).closest?.(".rtm-ui")) return;   // (not on its own controls)
      drag = { x: e.clientX, t: performance.now(), id: e.pointerId, moved: false };
      this.yv = 0;
    }, on);
    r.addEventListener("pointermove", e => {
      if (e.pointerType === "mouse" && !drag?.moved) { this.pointer = /** @type {Element} */ (e.target).closest?.(".rtm-ui") ? null : local(e); this.moved = true; this.#kick(); }
      if (!drag || drag.id !== e.pointerId || this.b > 0) return;   // (riding, the camera's the courier's)
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) < 3) return;
      if (!drag.moved) { drag.moved = true; try { r.setPointerCapture(e.pointerId); } catch { /* fine */ } r.toggleAttribute("data-dragging", true); }
      const now = performance.now(), dt = Math.max(8, now - drag.t) / 1000, d = -dx * 0.0062;
      this.yaw += d; this.yv = this.yv * 0.4 + (d / dt) * 0.6;
      drag.x = e.clientX; drag.t = now;
      this.drift = this.t;
      this.#kick();
    }, on);
    const up = e => {
      if (!drag || drag.id !== e.pointerId) return;
      if (e.type === "pointerup" && !drag.moved) { this.tap = local(e); this.#kick(); }   // a click, not a turn
      if (performance.now() - drag.t > 90) this.yv = 0;
      drag = null; this.drift = this.t;
      r.toggleAttribute("data-dragging", false);
    };
    r.addEventListener("pointerup", up, on);
    r.addEventListener("pointercancel", up, on);
    r.addEventListener("pointerleave", () => { this.pointer = null; this.moved = true; }, on);
    this.dragging = () => !!drag?.moved;
  }

  /** Whether a building can be picked now: once the city's up, and not while riding. */
  #pickable() {
    return this.pick && this.pickKind === "buildings" && this.b === 0 && this.phase !== "ride" && this.phase !== "arrive" && this.start >= 0 && this.t - this.start > 1.8;
  }

  /** Picks a building: the route to its door, drawn in, then the ride. */
  #choose(id) {
    const B = buildings()[id], d = door(B);
    this.#go(d.at, [B.cx, B.cy], id, d.name);
  }

  /**
   * Picking from places: the route there, drawn in, then the ride (as for a building, but no building lit; the
   * label stands on the ground there). `null` clears it, back to the whole city. Not while riding.
   * @param {LatLng | null} at
   */
  go(at) {
    if (!this.gl || !this.pick || this.phase === "ride" || this.phase === "arrive") return;
    if (at) { const p = onStreet(toPlan(...at)); this.#go(p, p, -2, ""); this.#kick(); return; }
    this.raw = this.pts = null; this.hl = this.pickId = -1; this.progress = null; this.to = null; this.arrivedAt = -1;
    this.phase = "pick"; this.want = { ...this.overview };
    this.root.toggleAttribute("data-delivery", false); this.root.toggleAttribute("data-arrived", false);
    this.#kick();
  }

  /**
   * Picking from places: a marker at `at` for a moment, while it's being looked at in the list (a pad on the ground,
   * a beacon running out from it, the `.rtm-tag--peek` label over it). `null` takes it away.
   * @param {LatLng | null} at
   */
  peek(at) {
    if (!this.gl) return;
    const p = at ? onStreet(toPlan(...at)) : null, cur = this.peeks.find(k => k.gone < 0);
    if (cur && p && Math.hypot(cur.p[0] - p[0], cur.p[1] - p[1]) < 0.5) return;
    if (cur) cur.gone = this.t;
    if (p) { this.peeks.push({ p, at: this.t, gone: -1 }); this.peekNew = true; }
    this.#kick();
  }

  /**
   * Keeps the left `px` of the map clear, for a menu open over it: the picture slides over and shrinks a little to
   * sit in the rest (not when that would leave too little). 0 gives it all back.
   * @param {number} px
   */
  inset(px) {
    this.roomTo = Math.max(0, px || 0);
    this.#kick();
  }

  /** The route from the start to `target` (on the plan), its label at `tag`; `id` the building to light (−2: none). */
  #go(target, tag, id, name) {
    const raw = way(this.home, target);
    if (!raw || raw.length < 2) return;
    let len = 0;
    for (let i = 1; i < raw.length; i++) len += Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]);
    if (len < 40) return;   // next door to the start: nowhere to go
    this.raw = raw; this.pickId = id; this.toAt = tag;
    for (const k of this.peeks) if (k.gone < 0 && Math.hypot(k.p[0] - target[0], k.p[1] - target[1]) < 1) k.gone = this.t + 1.15;
    this.#route();
    // the way the last street runs (not a few metres' turn off it to the door): the camera ends up looking along it
    let k = raw.length - 1;
    while (k > 1 && Math.hypot(raw[k][0] - raw[k - 1][0], raw[k][1] - raw[k - 1][1]) < 25) k--;
    const dl = Math.hypot(raw[k][0] - raw[k - 1][0], raw[k][1] - raw[k - 1][1]) || 1;
    this.endDir = [(raw[k][0] - raw[k - 1][0]) / dl, (raw[k][1] - raw[k - 1][1]) / dl];
    this.progress = this.shown = this.s = 0; this.arrivedAt = -1;
    this.root.toggleAttribute("data-delivery", true); this.root.toggleAttribute("data-arrived", false);
    this.to = { name, metres: Math.round(this.len / 10) * 10, minutes: Math.max(1, Math.round(this.len / 250)) };
    this.chosenAt = this.t;
    // while it draws in, the camera turns round to behind where the courier sets off
    const [x0, y0] = this.pts[0], [x1, y1] = this.#at(30);
    this.yawTo = Math.atan2(-(x1 - x0), y1 - y0);
    this.yv = 0;
    this.phase = "route";
    if (this.reduce.matches) { this.#arrive(); this.phase = "done"; }
  }

  /** At the door: the rings, and the camera to go back up to: the whole city again, ready for the next pick (looking the way the courier came). */
  #arrive() {
    this.phase = "arrive"; this.arriveAt = this.arrivedAt = this.t;
    this.s = this.len; this.progress = this.shown = 1;
    this.root.toggleAttribute("data-arrived", true);
    this.yaw = Math.atan2(-this.endDir[0], this.endDir[1]) + 0.5; this.yv = 0;
    // up over the city with both ends of the way in view (somewhere far, like the park, isn't left at the edge)
    const [hx, hy] = this.home, [zx, zy] = this.pts[this.pts.length - 1], far = Math.hypot(zx - hx, zy - hy);
    this.want = far < 260 ? { ...this.overview } : { x: (hx + zx) / 2, y: 0, z: -(hy + zy) / 2, span: Math.max(this.overview.span, far * 1.3) };
    this.cam = { ...this.want };
  }

  /** Tells `onState` when what it would show has changed. */
  #emit() {
    if (!this.onState) return;
    const left = this.phase === "ride" ? Math.max(10, Math.round((this.len - this.s) / 10) * 10) : 0;
    const hover = this.hover >= 0 ? this.hoverName : null;
    const key = `${this.phase}|${hover}|${this.to?.name}|${left}`;
    if (key === this.said) return;
    this.said = key;
    this.onState({ phase: /** @type {PickState["phase"]} */ (this.phase), hover, to: this.to ?? null, left });
  }

  // ---------------------------------------------------------------- frame

  #resize() {
    const w = this.root.clientWidth, h = this.root.clientHeight;
    if (!w || !h) return;
    const d = Math.min(2, devicePixelRatio || 1);
    this.w = w; this.h = h; this.d = d;
    this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d);
    this.#kick();
  }

  #kick() {
    if (this.raf || this.dead || !this.gl) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  frame(now) {
    this.raf = 0;
    const dt = Math.min(1 / 30, Math.max(0, (now - this.last) / 1000));
    this.last = now; this.t += dt;
    this.#step(dt);
    this.#draw();
    if (this.visible) this.raf = requestAnimationFrame(this.frame);
  }

  #step(dt) {
    const reduce = this.reduce.matches, t = this.t;
    // the framing eases to where it's wanted (or goes straight there)
    if (!this.cam) this.cam = { ...this.want };
    const k = 1 - Math.exp(-dt * 2.4);
    for (const q of /** @type {const} */ (["x", "y", "z", "span"])) this.cam[q] += (this.want[q] - this.cam[q]) * k;
    // the camera: carried on by a flick, then (showing a route) drifting slowly round once it's been left a while
    if (!this.dragging()) {
      this.yaw += this.yv * dt;
      this.yv *= Math.exp(-dt * 3.2);
      if (!this.pick && !reduce && t - this.drift > 2.5) this.yaw += dt * 0.035 * clamp((t - this.drift - 2.5) / 2, 0, 1);
      if (this.pick && this.phase === "route") this.yaw += angle(this.yawTo - this.yaw) * (1 - Math.exp(-dt * 2));
    }
    // room made for a menu, eased in and out
    const room = this.roomTo < this.w * 0.45 ? this.roomTo : 0;
    this.room = reduce ? room : this.room + (room - this.room) * (1 - Math.exp(-dt * 7));
    if (this.pick) {
      // the route drawn in, then down into the street, the ride, the door, and back up
      if (this.phase === "route" && t - this.chosenAt > 1.9) { this.phase = "ride"; this.goAt = t; }
      if (this.phase === "ride") {
        const u = (t - this.goAt - LEAD) / this.rideFor;
        this.s = this.#rideAt(u); this.progress = this.shown = this.s / this.len;
        this.b = smoother(clamp((t - this.goAt) / FLY, 0, 1));
        if (u >= 1) this.#arrive();
      }
      if (this.phase === "arrive") {
        const up = clamp((t - this.arriveAt - 0.5) / RISE_UP, 0, 1);
        this.b = 1 - smoother(up);
        if (up >= 1) this.phase = "done";
      }
      this.root.setAttribute("data-phase", this.phase);
      // the building under the pointer lights up quickly, and goes out as quickly
      if (this.hover >= 0 && this.hover !== this.hvId) { this.hvId = this.hover; this.hva = 0; }
      this.hva += ((this.hover >= 0 ? 1 : 0) - this.hva) * (1 - Math.exp(-dt * 16));
      this.#emit();
      return;
    }
    // the courier catches up with its progress, without overshooting
    if (this.progress != null && !reduce) {
      const gap = this.progress - this.shown;
      this.shown += Math.sign(gap) * Math.min(Math.abs(gap), Math.max(Math.abs(gap) * dt * 2.5, dt * 0.004));
    }
    if (this.progress != null && this.shown >= 0.999 && this.arrivedAt < 0) {
      this.arrivedAt = t;
      this.root.toggleAttribute("data-arrived", true);
    } else if (this.progress != null && this.progress < 0.999 && this.arrivedAt >= 0) {
      this.arrivedAt = -1;
      this.root.toggleAttribute("data-arrived", false);
    }
  }

  /** Riding, `u` (0–1) of the way through in time → metres along: easing off and on at the ends, slowing into the corners. */
  #rideAt(u) {
    u = clamp(u, 0, 1);
    const T = this.T, want = (u - Math.sin(2 * Math.PI * u) / (2 * Math.PI)) * T[T.length - 1];
    let lo = 0, hi = T.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= want) lo = m; else hi = m; }
    return Math.min(this.len, (lo + (want - T[lo]) / (T[hi] - T[lo] || 1)) * 2);
  }

  /** Where along the route s metres is (running straight on past either end). */
  #at(s) {
    const L = this.lens, P = this.pts;
    if (P.length < 2) return P[0];
    let i = 1;
    while (i < L.length - 1 && L[i] < s) i++;
    let k = (s - L[i - 1]) / (L[i] - L[i - 1] || 1);
    if (i > 1) k = Math.max(k, 0);
    if (i < L.length - 1) k = Math.min(k, 1);
    return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k];
  }

  /** The camera: up over the city round what's framed, or (b → 1) down in the street behind the courier; and the fog round it. */
  #camera() {
    const c = this.cam, aspect = this.w / this.h, cp = Math.cos(PITCH), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const dist = clamp(c.span * 1.5 + 360, 440, 900) * clamp(1.45 / aspect, 1, 1.6);
    // aimed a little past the middle, so the route sits low and the labels rising off it have room above
    const ax = c.x - sy * dist * 0.06, az = c.z - cy * dist * 0.06;
    let eye = [ax + dist * cp * sy, c.y + dist * Math.sin(PITCH), az + dist * cp * cy], look = [ax, c.y, az];
    let fov = FOV, near = 5, fx = c.x, fz = c.z, far = Math.min(dist * 1.05, DATA_R - Math.hypot(c.x, c.z) - 20), px = 15 * 380;
    const b = this.b;
    if (b > 0 && this.pts) {
      // in the street: behind the courier and a little above it, looking up the road; both points follow the
      // rounded route, averaged along it, so the camera leans into a corner before it and comes out smoothly
      // (looking ahead stops at the door, so coming up to it the camera turns onto it and it ends up in the middle)
      const avg = (ds, upTo = Infinity) => ds.map(d => this.#at(Math.min(this.s + d, upTo))).reduce((m, p, _, all) => [m[0] + p[0] / all.length, m[1] + p[1] / all.length], [0, 0]);
      let [ex, ey] = avg([-28, -24, -20]);
      const [lx, ly] = avg([28, 34, 40, 46, 52], this.len);
      // the last few tens of metres: the camera straightens up behind the door, squarely along the last street,
      // whatever corner it came round just before
      const end = smoother(clamp((46 - (this.len - this.s)) / 38, 0, 1));
      if (end > 0) {
        const [qx, qy] = this.#at(this.s), [dx, dy] = this.endDir;
        ex = mix(ex, qx - dx * 24, end); ey = mix(ey, qy - dy * 24, end);
      }
      const E = [ex, 12, -ey], L = [lx, 2, -ly], hl = Math.hypot(L[0] - E[0], L[2] - E[2]) || 1;
      const hx = (L[0] - E[0]) / hl, hz = (L[2] - E[2]) / hl;
      // getting there: a curve from up over the city that comes down from behind and settles in
      const P2 = [E[0] - hx * 70, E[1] + 60, E[2] - hz * 70], P1 = mix3(eye, P2, 0.35), u = 1 - b;
      eye = [0, 1, 2].map(i => u * u * u * eye[i] + 3 * u * u * b * P1[i] + 3 * u * b * b * P2[i] + b * b * b * E[i]);
      look = mix3(look, L, b);
      fov = mix(FOV, 60 * RAD, b * b); near = mix(5, 0.5, b);
      const [qx, qy] = this.#at(this.s);
      fx = mix(c.x, qx, b); fz = mix(c.z, -qy, b);
      far = mix(far, clamp(DATA_R - Math.hypot(qx, qy) - 10, 200, 340), b);
      px = mix(px, 2.4 * (this.h / 2) / Math.tan(fov / 2), b);   // the dots: a couple of metres across, close up
    }
    let M = mul(perspective(fov, aspect, near, Math.max(dist * 3, 1600)), lookAt(eye, look));
    // a menu open over the top left of it: the picture shrinks into the corner opposite, so nothing's under it
    const r = this.room / this.w;
    if (r > 0.001) M = mul([1 - r, 0, 0, 0, 0, 1 - r, 0, 0, 0, 0, 1, 0, r, -r, 0, 1], M);
    return { M, fx, fz, far, px };
  }

  #draw() {
    const gl = this.gl;
    if (!this.w || !this.cam) return;
    if (!this.colours) {
      const cs = getComputedStyle(this.root), v = n => cs.getPropertyValue(n);
      this.colours = {
        roof: rgbOf(v("--rtm-roof")), wall: rgbOf(v("--rtm-wall")), line: rgbOf(v("--rtm-edge")), acc: rgbOf(v("--rtm-accent")), dot: rgbOf(v("--rtm-dot")),
        light: !!this.root.closest('[data-theme="light"]'),
      };
    }
    const C = this.colours, reduce = this.reduce.matches;
    const t = this.t, age = this.start < 0 ? 0 : reduce ? 99 : t - this.start;
    const { M, fx: tx, fz: tz, far, px } = this.#camera();
    this.M = M;

    gl.viewport(0, 0, this.cv.width, this.cv.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.DEPTH_TEST);

    const rise = age > 4 ? 99 : age;                // the buildings come up over the first second and a half
    // then the route draws itself in (picking: when a building's picked)
    const drawIn = !this.pts ? 0 : reduce ? 1 : clamp((this.pick ? t - this.chosenAt - 0.1 : age - 1.0) / 0.9, 0, 1);
    const hla = !this.pts ? 0 : this.pick ? clamp((t - this.chosenAt) / 0.5, 0, 1)
      : clamp((age - 1.4) / 0.6, 0, 1) * (this.progress != null ? 0.55 + 0.45 * clamp((this.shown - 0.85) / 0.15, 0, 1) : 1);
    const hva = this.pick ? this.hva : 0;
    const bind = (p, m = M) => {
      gl.useProgram(p.p);
      gl.uniformMatrix4fv(p.u.u_m, false, m);
      if (p.u.u_rise) gl.uniform1f(p.u.u_rise, rise);
      if (p.u.u_tg) gl.uniform2f(p.u.u_tg, tx, tz);
      if (p.u.u_far) gl.uniform1f(p.u.u_far, far);
      if (p.u.u_hl) gl.uniform1f(p.u.u_hl, this.hl);
      if (p.u.u_hv) gl.uniform1f(p.u.u_hv, this.hvId);
      if (p.u.u_acc) gl.uniform3fv(p.u.u_acc, C.acc);
    };

    // 1. the faces, filling the depth buffer (nudged back, so their own edges draw over them)
    const F = this.P.face;
    bind(F);
    gl.uniform3fv(F.u.u_roof, C.roof); gl.uniform3fv(F.u.u_wall, C.wall);
    gl.uniform1f(F.u.u_stripe, C.light ? mix(-0.035, -0.055, this.b) : 0.03);
    // the shade down in the streets: from above it gives the white model its depth; down in the street, where all
    // there is to see is the bottoms of the walls, it's only a touch
    gl.uniform1f(F.u.u_ao, C.light ? mix(0.7, 0.93, smoother(this.b)) : 0.55); gl.uniform1f(F.u.u_hla, hla); gl.uniform1f(F.u.u_hva, hva); gl.uniform1f(F.u.u_glow, 0);
    gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 2);
    gl.bindVertexArray(this.faces.vao);
    gl.drawElements(gl.TRIANGLES, this.faceCount, gl.UNSIGNED_INT, 0);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.depthMask(false);

    // 2. the edges: in front, then (fainter) behind
    const E = this.P.line;
    bind(E);
    gl.uniform3fv(E.u.u_line, C.line); gl.uniform1f(E.u.u_hla, hla); gl.uniform1f(E.u.u_hva, hva); gl.uniform1f(E.u.u_only, 0);
    gl.bindVertexArray(this.edges.vao);
    for (const [fn, a, hA] of [[gl.LEQUAL, C.light ? mix(0.34, 0.5, this.b) : 0.3, 0.95], [gl.GREATER, C.light ? 0.07 : 0.075, 0.5]]) {
      gl.depthFunc(fn); gl.uniform1f(E.u.u_a, a); gl.uniform1f(E.u.u_hlA, hA);
      gl.drawArrays(gl.LINES, 0, this.edgeCount);
    }

    let courier = null;
    if (this.pts) {
      // 3. the route, its dots, and the rings: where they're seen, then fainter through the buildings
      const done = this.progress == null ? this.len : this.shown * this.len;
      const R = this.P.route;
      bind(R);
      gl.uniform1f(R.u.u_draw, drawIn * this.len + (drawIn >= 1 ? 1 : 0)); gl.uniform1f(R.u.u_done, done); gl.uniform3fv(R.u.u_line, C.line); gl.uniform1f(R.u.u_thin, this.b);
      gl.bindVertexArray(this.strip.vao);
      for (const [fn, a] of [[gl.LEQUAL, 1], [gl.GREATER, 0.4]]) { gl.depthFunc(fn); gl.uniform1f(R.u.u_a, a); gl.drawArrays(gl.TRIANGLES, 0, this.stripCount); }

      // the dots: streaming along the route (along the lit part, for a delivery), every 7 m
      const dots = [], gap = 7, flow = reduce ? 0 : (t * 9) % gap, upTo = drawIn * this.len;
      for (let s = flow; s < upTo; s += gap) {
        const [x, y] = this.#at(s);
        dots.push(x, 0.9, -y, s <= done ? 1 : 0);
      }
      const D = this.P.dot;
      bind(D);
      gl.uniform3fv(D.u.u_dot, C.light ? C.acc : C.dot); gl.uniform3fv(D.u.u_line, C.line);
      gl.uniform1f(D.u.u_px, px * this.d); gl.uniform1f(D.u.u_max, 16 * this.d); gl.uniform1f(D.u.u_pulse, 0);
      if (dots.length) {
        gl.bindVertexArray(this.dotBuf.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.dotBuf.buf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(dots.slice(0, 4096)));
        for (const [fn, a] of [[gl.LEQUAL, 1], [gl.GREATER, 0.35]]) { gl.depthFunc(fn); gl.uniform1f(D.u.u_a, a); gl.drawArrays(gl.POINTS, 0, Math.min(1024, dots.length / 4)); }
      }

      // on the ground at the door, fine crisp lines over a faint fill: the drop-off pad (a ring round a dot, which pops
      // in as the route finishes drawing and kicks when the courier arrives); a slow beacon round it for directions;
      // and when a delivery arrives, three rings running out one after another, radar-like
      const G = this.P.ring, rings = [];   // [radius m, line px, alpha, fill]
      const [ex, ey] = this.pts[this.pts.length - 1];
      if (drawIn >= 1) {
        const pop = reduce ? 1 : clamp(((this.pick ? t - this.chosenAt - 0.1 : age - 1.0) - 0.9) / 0.45, 0, 1);
        const kick = this.arrivedAt >= 0 && !reduce ? Math.sin(Math.PI * clamp((t - this.arrivedAt) / 0.55, 0, 1)) : 0;
        const back = 1 + 2.4 * (pop - 1) * (pop - 1) * (pop - 1) + 1.4 * (pop - 1) * (pop - 1);   // ease out, a touch past and back
        const R = 5.5 * back * (1 + 0.3 * kick);
        if (pop > 0) rings.push([R, 2, pop, 0.22 + 0.25 * kick], [1.7 * back, 0, pop, 2]);
      }
      if (!reduce && drawIn >= 1) {
        if (this.progress == null) { const u = ((t - this.start) % 2.8) / 2.8; rings.push([5.5 + u * 30, 1.5, (1 - u) * 0.6, 0.12]); }
        if (this.arrivedAt >= 0) {
          const since = t - this.arrivedAt;
          [[0, 2.5, 1, 0.14], [0.22, 1.5, 0.75, 0.1], [0.44, 1.2, 0.5, 0.08]].forEach(([d0, w, k, fill]) => {
            const u = clamp((since - d0) / 1.7, 0, 1);
            if (u > 0 && u < 1) rings.push([5.5 + (1 - Math.pow(1 - u, 3)) * 90, w, k * Math.pow(1 - u, 1.3), fill]);
          });
        }
      }
      if (rings.length) {
        bind(G);
        gl.uniform2f(G.u.u_at, ex, -ey); gl.uniform1f(G.u.u_size, 110);
        gl.bindVertexArray(this.ringBuf.vao);
        for (const [r, w, a, wash] of rings) {
          gl.uniform1f(G.u.u_r, r); gl.uniform1f(G.u.u_w, w * this.d); gl.uniform1f(G.u.u_fill, wash);
          for (const [fn, k] of [[gl.LEQUAL, 1], [gl.GREATER, 0.35]]) { gl.depthFunc(fn); gl.uniform1f(G.u.u_a, a * k); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
        }
      }

      // 4. the chosen building, through everything: a faint fill and its edges
      gl.disable(gl.DEPTH_TEST);
      if (this.hl >= 0 && hla > 0) {
        bind(F);
        gl.uniform1f(F.u.u_glow, (C.light ? 0.07 : 0.1) * hla * (1 - 0.65 * this.b));
        gl.bindVertexArray(this.faces.vao);
        gl.drawElements(gl.TRIANGLES, this.faceCount, gl.UNSIGNED_INT, 0);
        bind(E);
        gl.uniform1f(E.u.u_only, 1); gl.uniform1f(E.u.u_hla, hla); gl.uniform1f(E.u.u_hva, 0); gl.uniform1f(E.u.u_hlA, 0.35 * hla); gl.uniform3fv(E.u.u_line, C.line); gl.uniform1f(E.u.u_a, 0);
        gl.bindVertexArray(this.edges.vao);
        gl.drawArrays(gl.LINES, 0, this.edgeCount);
      }

      // 5. the courier, always on top
      if (this.progress != null && drawIn >= 1) {
        // arrived, it stays at the door, settled on the pad: its breathing ring stops
        const arrived = this.arrivedAt >= 0;
        courier = this.#at(done);
        {
          bind(D);
          gl.uniform3fv(D.u.u_dot, C.light ? [1, 1, 1] : C.dot); gl.uniform1f(D.u.u_px, 30 * this.d); gl.uniform1f(D.u.u_pulse, arrived ? 1 : reduce ? 0.4 : (t % 1.6) / 1.6);
          gl.uniform1f(D.u.u_a, 1);
          gl.bindVertexArray(this.dotBuf.vao);
          gl.bindBuffer(gl.ARRAY_BUFFER, this.dotBuf.buf);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array([courier[0], 0.6, -courier[1], 2]));
          gl.drawArrays(gl.POINTS, 0, 1);
        }
      }
    }

    // places being previewed: a pad that pops up with a beacon running out of it, shrinking away when let go
    this.peeks = this.peeks.filter(k => k.gone < 0 || t - k.gone < 0.3);
    const marks = [];
    for (const k of this.peeks) {
      const pop = reduce ? 1 : clamp((t - k.at) / 0.45, 0, 1), fade = (k.gone < 0 || t < k.gone ? 1 : 1 - clamp((t - k.gone) / 0.25, 0, 1)) * (1 - this.b);
      const back = 1 + 2.4 * (pop - 1) ** 3 + 1.4 * (pop - 1) ** 2, R = 5.5 * back * (0.8 + 0.2 * fade), u = ((t - k.at) % 1.8) / 1.8;
      if (fade <= 0) continue;
      marks.push([R, 2, fade, 0.22, k.p], [1.7 * back, 0, fade, 2, k.p]);
      if (!reduce) marks.push([5.5 + u * 28, 1.5, (1 - u) * 0.7 * fade * pop, 0.1, k.p]);
    }
    if (marks.length) {
      const G = this.P.ring;
      gl.enable(gl.DEPTH_TEST);
      bind(G);
      gl.uniform1f(G.u.u_size, 110);
      gl.bindVertexArray(this.ringBuf.vao);
      for (const [r, w, a, fill, [mx, my]] of marks) {
        gl.uniform2f(G.u.u_at, mx, -my); gl.uniform1f(G.u.u_r, r); gl.uniform1f(G.u.u_w, w * this.d); gl.uniform1f(G.u.u_fill, fill);
        for (const [fn, k] of [[gl.LEQUAL, 1], [gl.GREATER, 0.35]]) { gl.depthFunc(fn); gl.uniform1f(G.u.u_a, a * k); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      }
    }
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);

    // picking: the building under the pointer (looked for when it moves, and now and then as the view moves), and a click's
    if (this.pick) {
      const can = this.#pickable();
      if (this.moved || (t * 60 | 0) % 4 === 0) {
        this.moved = false;
        const id = can && this.pointer && !this.dragging() ? this.#pickAt(this.pointer, bind) : -1;
        if (id !== this.hover) {
          this.hover = id;
          this.hoverName = id >= 0 ? door(buildings()[id]).name : null;
          this.root.toggleAttribute("data-hover", id >= 0);
        }
      }
      if (this.tap) {
        const at = this.tap;
        this.tap = null;
        const id = can ? this.#pickAt(at, bind) : -1;
        if (id >= 0) this.#choose(id);
      }
    }

    // the labels, pinned to their places
    const tag = k => this.root.querySelector(`.rtm-tag--${k}`);
    const fromEl = tag("from"), toEl = tag("to"), courEl = tag("courier");
    this.root.toggleAttribute("data-ready", drawIn >= 1);
    this.root.toggleAttribute("data-up", age > 1.4);   // the city's up: its own controls can come in
    fromEl?.toggleAttribute("data-on", this.pick ? age > 1.6 && this.b < 0.2 : drawIn >= 1);
    toEl?.toggleAttribute("data-on", drawIn >= 1);
    courEl?.toggleAttribute("data-on", drawIn >= 1);
    const a = this.#tag(fromEl, this.fromAt, 0, far, tx, tz);
    const b = this.pts ? this.#tag(toEl, this.toAt, this.toTop, far, tx, tz, this.b > 0) : null;
    // two labels in each other's way: the higher one's line grows, lifting its words clear
    let push = [0, 0];
    if (a && b) {
      const lo = this.lift, box = (q, extra) => ({ x0: q.flip ? q.x - 18 - q.w : q.x + 18, x1: q.flip ? q.x - 18 : q.x + 18 + q.w, y1: q.y - lo - extra, y0: q.y - lo - extra - 40 });
      const A = box(a, 0), B = box(b, 0);
      if (A.x0 < B.x1 + 8 && B.x0 < A.x1 + 8 && A.y0 < B.y1 + 6 && B.y0 < A.y1 + 6) {
        const up = a.y < b.y ? 0 : 1, need = up === 0 ? A.y1 - B.y0 + 6 : B.y1 - A.y0 + 6;
        push[up] = Math.max(0, need);
      }
    }
    for (const [k, el] of [[0, fromEl], [1, toEl]]) {
      if (!el) continue;
      el.__push = (el.__push || 0) + (push[k] - (el.__push || 0)) * 0.18;
      el.style.setProperty("--rtm-push", `${el.__push.toFixed(1)}px`);
    }
    if (courEl) {
      if (courier && this.arrivedAt < 0) this.#tag(courEl, courier, 0, far, tx, tz);
      else courEl.style.visibility = "hidden";
    }
    // the previewed place's label: drawn up afresh for each new one
    const peekEl = tag("peek"), live = [...this.peeks].reverse().find(k => (k.gone < 0 || t < k.gone) && this.b === 0);
    if (peekEl) {
      if (live && this.peekNew) { peekEl.removeAttribute("data-on"); void peekEl.offsetWidth; }
      this.peekNew = false;
      peekEl.toggleAttribute("data-on", !!live);
      if (live) this.#tag(peekEl, live.p, 0, far, tx, tz);
    }
  }

  /** The building under a point on the map (its own pixels), or −1: the city drawn into one pixel there, as numbers. */
  #pickAt([x, y], bind) {
    const gl = this.gl, S = this.cv.width, T = this.cv.height, nx = (x / this.w) * 2 - 1, ny = 1 - (y / this.h) * 2;
    const m = mul([S, 0, 0, 0, 0, T, 0, 0, 0, 0, 1, 0, -S * nx, -T * ny, 0, 1], this.M);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.pickFb);
    gl.viewport(0, 0, 1, 1);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    bind(this.P.pick, m);
    gl.bindVertexArray(this.faces.vao);
    gl.drawElements(gl.TRIANGLES, this.faceCount, gl.UNSIGNED_INT, 0);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindVertexArray(null);
    gl.depthMask(false); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
    return this.px[0] + this.px[1] * 256 - 1;
  }

  /** A label to a place on the plan (`h` m up), on screen; hidden off it or out in the fog (unless `keep`). Where it went, for the overlap check. */
  #tag(el, [x, y], h, far, tx, tz, keep = false) {
    if (!el) return null;
    if (!this.lift) this.lift = parseFloat(getComputedStyle(el).getPropertyValue("--rtm-lift")) || 58;
    const M = this.M, X = x, Y = h, Z = -y;
    const cx = M[0] * X + M[4] * Y + M[8] * Z + M[12], cy = M[1] * X + M[5] * Y + M[9] * Z + M[13], cw = M[3] * X + M[7] * Y + M[11] * Z + M[15];
    const fade = keep ? 1 : 1 - clamp((Math.hypot(X - tx, Z - tz) - far * 0.5) / (far * 0.5), 0, 1);
    if (cw <= 0.5 || fade <= 0) { el.style.visibility = "hidden"; return null; }
    const sx = (cx / cw * 0.5 + 0.5) * this.w, sy = (0.5 - cy / cw * 0.5) * this.h;
    el.style.visibility = "";
    el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
    // words that would run off the right edge go on the left of the line instead (measured now and then, not every frame)
    if (!el.__w || (this.t * 60 | 0) % 30 === 0) el.__w = el.querySelector(".rtm-tag__text")?.offsetWidth || 0;
    const flip = !el.classList.contains("rtm-tag--courier") && sx + 18 + el.__w > this.w - 8 && sx - 18 - el.__w > 8;
    el.toggleAttribute("data-flip", flip);
    el.style.setProperty("--rtm-fade", fade.toFixed(3));
    return { x: sx, y: sy, w: el.__w, flip };
  }
}

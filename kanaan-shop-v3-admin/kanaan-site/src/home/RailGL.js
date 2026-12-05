/* The rail in real 3D (three.js, the same engine as the shop walk — fetched only when the rail comes near).

   Every piece is a body, not a picture: its photo is wrapped over a rounded front built from the piece's own
   outline (public/rail/<piece>.d.webp: how far each point stands out), closed by a back in the garment's colour,
   hollow at the neck. It hangs from a wire hanger on the rail, is lit by the shop's spots, throws a shadow on the
   wall and wears a paper price tag on a string.

   It moves like cloth on a hanger: the shoulders follow the hook, the hem follows the shoulders a moment later,
   the tag later still; a push on the rail swings and twists it, the air keeps it barely alive when nothing is
   touched. The piece in the middle turns to face the shopper; a colour spins the hanger right round. */
import * as THREE from "three";

const HOOK = 40;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };

const VERT = /* glsl */ `
uniform sampler2D dmap; uniform float side, thick, time, ripple; uniform vec2 size, pivot; uniform vec4 sway;
varying vec2 vUv; varying float vV;
void main() {
  vUv = uv; float v = 1.0 - uv.y; vV = v;
  vec4 d = texture2D(dmap, uv);
  float depth = side > 0.0 ? d.r : d.b;
  vec3 p = vec3(position.x * size.x, position.y * size.y, side * depth * thick);
  p.z += sin(v * 7.0 - time * 5.2) * ripple * v * v;
  p.xy -= pivot;
  float tw = mix(sway.z, sway.w, v); float ct = cos(tw), st = sin(tw);
  p.xz = vec2(ct * p.x + st * p.z, -st * p.x + ct * p.z);
  float a = mix(sway.x, sway.y, smoothstep(0.0, 1.0, v)); float ca = cos(a), sa = sin(a);
  p.xy = vec2(ca * p.x - sa * p.y, sa * p.x + ca * p.y);
  p.xy += pivot;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const FRAG = /* glsl */ `
uniform sampler2D map, dmap; uniform float side, thick, dim; uniform vec2 size, texel; uniform vec3 tint; uniform vec4 sway;
uniform mat3 nrm;
varying vec2 vUv; varying float vV;
float dep(vec2 u) { vec4 s = texture2D(dmap, u); return side > 0.0 ? s.r : s.b; }
void main() {
  vec4 d = texture2D(dmap, vUv);
  float alpha; vec3 base;
  if (side > 0.0) { vec4 t = texture2D(map, vUv); alpha = t.a; base = t.rgb; }
  else { alpha = d.g; base = tint * (0.5 + 0.12 * vV); }
  alpha = clamp((alpha - 0.5) / max(fwidth(alpha), 0.0001) + 0.5, 0.0, 1.0);
  if (alpha < 0.02) discard;
  // the surface's slope, from the shape map
  float l = dep(vUv - vec2(texel.x, 0.0)), r = dep(vUv + vec2(texel.x, 0.0));
  float dn = dep(vUv - vec2(0.0, texel.y)), up = dep(vUv + vec2(0.0, texel.y));
  vec3 n = normalize(vec3(-side * (r - l) * thick / (2.0 * texel.x * size.x), -side * (up - dn) * thick / (2.0 * texel.y * size.y), 1.0));
  float tw = mix(sway.z, sway.w, vV);
  n.xz = vec2(cos(tw) * n.x + sin(tw) * n.z, -sin(tw) * n.x + cos(tw) * n.z);
  n = normalize(nrm * n);
  if (!gl_FrontFacing) n = -n;
  float key = max(dot(n, normalize(vec3(-0.38, 0.62, 0.72))), 0.0);
  float fill = max(dot(n, normalize(vec3(0.6, 0.1, 0.5))), 0.0);
  float rim = smoothstep(0.0, 0.55, n.z);
  vec3 col = base * (0.5 + 0.62 * key + 0.16 * fill) * mix(0.7, 1.0, rim);
  col += pow(max(dot(reflect(normalize(vec3(0.38, -0.62, -0.72)), n), vec3(0.0, 0.0, 1.0)), 0.0), 18.0) * 0.05;
  gl_FragColor = vec4(col * dim, alpha);
  #include <colorspace_fragment>
}`;
const SHADOW_FRAG = /* glsl */ `
uniform sampler2D dmap; uniform float strength; uniform vec2 texel; varying vec2 vUv;
void main() {
  float a = 0.0;
  for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) a += texture2D(dmap, vUv + vec2(float(i), float(j)) * texel * 2.2).g;
  gl_FragColor = vec4(0.03, 0.03, 0.05, a / 25.0 * strength);
}`;

function tagTexture(text, sale) {
  const c = document.createElement("canvas"); c.width = 160; c.height = 208; const g = c.getContext("2d");
  g.fillStyle = "#F7F4EE"; g.beginPath(); g.moveTo(22, 0); g.lineTo(138, 0); g.lineTo(160, 22); g.lineTo(160, 208); g.lineTo(0, 208); g.lineTo(0, 22); g.closePath(); g.fill();
  g.fillStyle = "#B9B6AE"; g.beginPath(); g.arc(80, 24, 9, 0, 7); g.fill(); g.fillStyle = "#8d8a83"; g.beginPath(); g.arc(80, 24, 4, 0, 7); g.fill();
  g.fillStyle = sale ? "#C93412" : "#14141A"; g.textAlign = "center"; g.font = "700 54px 'Space Grotesk', sans-serif"; g.fillText(text, 80, 112, 140);
  g.fillStyle = "#14141A"; g.font = "700 15px 'Space Grotesk', sans-serif"; g.fillText("K A N A A N", 80, 168);
  g.strokeStyle = "rgba(20,20,26,.14)"; g.lineWidth = 2; g.beginPath(); g.moveTo(26, 136); g.lineTo(134, 136); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function createRailGL({ canvas, dark }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(22, 1, 10, 6000);
  const loader = new THREE.TextureLoader();
  const plane = new THREE.PlaneGeometry(1, 1, 44, 56);
  const flat = new THREE.PlaneGeometry(1, 1);
  const steel = new THREE.MeshBasicMaterial({ color: dark ? 0xd2d2da : 0x1b1b21 });
  const clipMat = new THREE.MeshBasicMaterial({ color: dark ? 0x8a8a94 : 0x55555f });
  const stringMat = new THREE.LineBasicMaterial({ color: dark ? 0xd2d2da : 0x2a2a31 });
  let items = [], W = 1, H = 1, G = 200, SLOT = 150, dpr = 1, disposed = false, t0 = performance.now();

  const tex = (url, linear) => { const t = loader.load(url); if (!linear) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = !linear; t.minFilter = linear ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter; return t; };

  function wire(points, radius) { return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2] || 0))), 28, radius, 6), steel); }

  function build(piece, cut, price, sale) {
    const top = piece.part === 0;
    let w = top ? G : G * 0.66; let h = (w * cut.h) / cut.w;
    const maxH = top ? G * 1.08 : G * 1.3;
    if (h > maxH) { w = (w * maxH) / h; h = maxH; }
    const group = new THREE.Group(); // origin: the hook's top, on the rail
    const body = new THREE.Group(); group.add(body);
    const hx = (cut.nx - 0.5) * w; // the hang point, from the piece's centre
    const yTop = -(top ? HOOK - 7 : HOOK - 1); // where the piece begins, below the rail
    const pivot = new THREE.Vector2(hx, h / 2 - yTop); // the hook's top, seen from the piece's centre
    const uni = () => ({ map: { value: null }, dmap: { value: null }, side: { value: 1 }, thick: { value: w * 0.1 }, time: { value: 0 }, ripple: { value: 0 }, size: { value: new THREE.Vector2(w, h) }, pivot: { value: pivot }, sway: { value: new THREE.Vector4() }, texel: { value: new THREE.Vector2(3 / cut.w, 3 / cut.h) }, tint: { value: new THREE.Color() }, dim: { value: 1 }, nrm: { value: new THREE.Matrix3() } });
    const mk = (side) => { const m = new THREE.ShaderMaterial({ uniforms: uni(), vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, alphaToCoverage: true }); m.uniforms.side.value = side; if (side < 0) m.uniforms.thick.value = w * 0.075; return m; };
    const front = new THREE.Mesh(plane, mk(1)), back = new THREE.Mesh(plane, mk(-1));
    for (const m of [front, back]) { m.position.set(-hx, yTop - h / 2, 0); m.frustumCulled = false; body.add(m); }
    const shadow = new THREE.Mesh(flat, new THREE.ShaderMaterial({ uniforms: { dmap: { value: null }, strength: { value: dark ? 0.5 : 0.26 }, texel: { value: new THREE.Vector2(3 / cut.w, 3 / cut.h) } }, vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: SHADOW_FRAG, transparent: true, depthWrite: false }));
    shadow.scale.set(w * 1.06, h * 1.06, 1); shadow.renderOrder = -1; group.add(shadow);
    // the hanger: a wire hook over the rail; shoulders inside a top, a bar with two clips for trousers
    const hanger = new THREE.Group(); body.add(hanger);
    hanger.rotation.order = "ZYX";
    hanger.add(wire([[0, yTop + 4], [0, -9], [1, 2], [5, 7], [9.5, 4], [10.5, -2], [8.5, -5]], 1.5));
    if (top) {
      const arm = w * 0.17;
      hanger.add(wire([[-arm, yTop - 22, -3], [-arm * 0.45, yTop - 7, -3], [0, yTop + 3, -3], [arm * 0.45, yTop - 7, -3], [arm, yTop - 22, -3]], 1.9));
    } else {
      const a = -hx + (cut.wl - 0.5) * w + (cut.wr - cut.wl) * w * 0.1, b = -hx + (cut.wr - 0.5) * w - (cut.wr - cut.wl) * w * 0.1;
      hanger.add(wire([[a - 9, yTop + 6, 0], [b + 9, yTop + 6, 0]], 1.9));
      for (const cx of [a, b]) { const c = new THREE.Mesh(new THREE.BoxGeometry(13, 22, w * 0.2), steel); c.position.set(cx, yTop - 2, 0); hanger.add(c); const g = new THREE.Mesh(new THREE.BoxGeometry(7, 5, w * 0.2 + 2), clipMat); g.position.set(cx, yTop - 6, 0); hanger.add(g); }
    }
    // the price tag, on its string
    const tagW = clamp(G * 0.19, 36, 50), tagH = tagW * 1.3;
    const tagPivot = new THREE.Group(); tagPivot.position.set(top ? w * 0.17 : (cut.wr - 0.5) * w - hx - w * 0.16, yTop + (top ? 2 : -6), w * 0.13 + 7); hanger.add(tagPivot);
    const len = top ? h * 0.2 : h * 0.13;
    const tag = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: tagTexture(price, sale), transparent: true, side: THREE.DoubleSide }));
    tag.scale.set(tagW, tagH, 1); tag.position.set(0, -len - tagH / 2 + tagH * 0.12, 0); tagPivot.add(tag);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -len, 0)]), stringMat); tagPivot.add(line);
    tagPivot.rotation.z = top ? 0.32 : 0.3;
    scene.add(group);
    const it = { group, body, hanger, front, back, shadow, tagPivot, w, h, hx, yTop, top, a: 0, av: 0, b: 0, bv: 0, c: 0, cv: 0, tw: 0, twv: 0, tb: 0, tbv: 0, spin: 0, spinFrom: 0, spinTo: 0, spinT: -1, pending: null, seed: Math.random() * 10, tagBase: top ? 0.32 : 0.3 };
    setCut(it, cut);
    return it;
  }
  function setCut(it, cut) {
    const m = tex("/rail/" + cut.file), d = tex("/rail/" + cut.depth, true);
    for (const mesh of [it.front, it.back]) { mesh.material.uniforms.map.value = m; mesh.material.uniforms.dmap.value = d; mesh.material.uniforms.tint.value.setRGB(cut.col[0] / 255, cut.col[1] / 255, cut.col[2] / 255, THREE.SRGBColorSpace); }
    it.shadow.material.uniforms.dmap.value = d;
  }

  return {
    setPieces(list, g, slot, priceOf) {
      for (const it of items) scene.remove(it.group);
      G = g; SLOT = slot;
      items = list.map((x) => build(x.piece, x.cut, priceOf(x.piece).text, priceOf(x.piece).sale));
    },
    resize(w, h) {
      W = w; H = h; dpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.position.set(0, 0, (h / 2) / Math.tan((camera.fov * Math.PI) / 360)); camera.updateProjectionMatrix();
    },
    /* a colour: the hanger spins right round and comes back wearing it */
    spin(i, cut) { const it = items[i]; if (!it) return; it.spinFrom = it.spin; it.spinTo = it.spin + Math.PI * 2; it.spinT = 0; it.pending = cut; it.av += 1.2; },
    nudge(i, amount) { const it = items[i]; if (it) { it.av += amount; it.twv += amount * 1.6; } },
    /* one frame. scrollX: the scroller's position; v: its speed in px/s; px, py: the mouse over the wall (−1..1) */
    frame(now, dt, scrollX, v, px, py) {
      if (disposed) return -1;
      const time = (now - t0) / 1000;
      const railY = H / 2 - 16.5; // the rail's centre line, from the canvas's centre
      let mid = 0, best = 1e9;
      const target = clamp(v * 0.0002, -0.3, 0.3);
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const d = (i * SLOT - scrollX) / SLOT; const ad = Math.abs(d);
        if (ad < best) { best = ad; mid = i; }
        it.group.visible = ad < 5.5;
        if (!it.group.visible) { it.a = it.b = it.c = it.tw = it.tb = 0; it.av = it.bv = it.cv = it.twv = it.tbv = 0; continue; }
        const open = 1 - smooth(ad);
        // the hanger: swung by the rail's speed, kept barely alive by the air
        // the hanger: swung by the rail's speed, kept barely alive by the air. Stepped in small steps, so a slow
        // phone swings exactly as a fast one does.
        const air = Math.sin(time * 0.9 + it.seed) * 0.012 + Math.sin(time * 0.53 + it.seed * 2.1) * 0.008;
        const k = 52 + (i % 4) * 5;
        // it turns: toward the middle of the rail, to the mouse when it is the middle one, and with the push
        const face = -clamp(d, -1.4, 1.4) * 0.5 * smooth(ad) + open * (px || 0) * 0.5 + Math.sin(time * 0.6 + it.seed * 1.7) * 0.035;
        const steps = Math.max(1, Math.ceil(dt / 0.012)), h = dt / steps;
        for (let n = 0; n < steps; n++) {
          it.av += (k * (target + air - it.a) - 3.6 * it.av) * h; it.a += it.av * h;
          it.bv += (30 * (it.a * 1.5 - it.b) - 3.0 * it.bv) * h; it.b += it.bv * h; // the hem follows the shoulders
          it.cv += (22 * (it.b * 1.3 - it.c) - 2.2 * it.cv) * h; it.c += it.cv * h; // the tag follows the hem
          it.twv += (40 * (face + target * 1.6 - it.tw) - 5.5 * it.twv) * h; it.tw += it.twv * h;
          it.tbv += (20 * (it.tw - it.tb) - 2.6 * it.tbv) * h; it.tb += it.tbv * h; // the hem twists after the shoulders
        }
        if (it.spinT >= 0) {
          it.spinT += dt / 0.9; const e = smooth(Math.min(1, it.spinT));
          const was = it.spin; it.spin = it.spinFrom + (it.spinTo - it.spinFrom) * e;
          if (it.pending && Math.cos(it.spin) < 0 && Math.cos(was) >= 0) { /* its back is to the shopper: change now */ setCut(it, it.pending); it.pending = null; }
          if (it.spinT >= 1) { it.spinT = -1; it.spin = 0; if (it.pending) { setCut(it, it.pending); it.pending = null; } }
        }
        const room = Math.sign(d) * smooth(ad * 1.2) * G * 0.1;
        const scale = 0.8 + 0.2 * open;
        it.group.position.set((i * SLOT - scrollX) + room, railY, open * 60 - 30);
        it.group.scale.setScalar(scale);
        it.body.rotation.y = it.spin;
        it.body.rotation.x = open * (py || 0) * -0.12;
        const tw = it.tw, tb = it.tb + (it.tb - it.tw) * 0.6;
        const ripple = clamp(Math.abs(it.bv) * 3.2, 0, 5);
        it.body.updateMatrixWorld(true);
        for (const mesh of [it.front, it.back]) {
          const u = mesh.material.uniforms; u.sway.value.set(it.a, it.b, tw, tb); u.time.value = time + it.seed; u.ripple.value = ripple; u.dim.value = 0.86 + 0.14 * open;
          u.nrm.value.setFromMatrix4(it.body.matrixWorld);
        }
        it.hanger.rotation.z = it.a; it.hanger.rotation.y = tw;
        it.tagPivot.rotation.z = it.tagBase + (it.c - it.a) * 1.4; it.tagPivot.rotation.y = clamp((it.tb - it.tw) * 0.8 + it.c * 0.5, -0.5, 0.5);
        it.shadow.position.set(-it.hx + 10 + Math.sin(it.b) * it.h * 0.5, it.yTop - it.h / 2 - 12, -46);
        it.shadow.rotation.z = it.b * 0.8;
      }
      renderer.render(scene, camera);
      return mid;
    },
    dispose() { disposed = true; for (const it of items) scene.remove(it.group); renderer.dispose(); try { renderer.forceContextLoss(); } catch { /* fine */ } },
  };
}

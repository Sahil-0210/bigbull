// The 3D board: a printed board top (one big canvas texture), metal pieces, props, towers, dice and a camera that follows the action.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makePiece, makeProp, makeTower } from './pieces.js';

const gsap = window.gsap;
const S = 12, C = 1.6, W = (S - 2 * C) / 9, TOP = 0.181; // board size, corner size, side-square width, board-top height
const N = 2048, K = N / S; // canvas pixels per board unit
const CORNER_ROT = { 0: -Math.PI / 4, 10: Math.PI / 4, 20: (3 * Math.PI) / 4, 30: (-3 * Math.PI) / 4 };
const SIDE_ROT = { b: 0, l: Math.PI / 2, t: Math.PI, r: -Math.PI / 2 };
const CAM_AZ = { b: 0, l: -Math.PI / 2, t: Math.PI, r: Math.PI / 2, 0: Math.PI / 4, 10: -Math.PI / 4, 20: (-3 * Math.PI) / 4, 30: (3 * Math.PI) / 4 };
const CORNER_TEXT = { start: ['OPENING', 'BELL'], jail: ['JAIL', ''], parking: ['FREE', 'PARKING'], gotojail: ['BUSTED!', ''] };
const SPECIAL = {
  airport: { img: 'airport', bg: '#eaf2ff' }, tax: { img: 'tax', bg: '#fff3dc' },
  wire: { bg: '#dff1ff', label: ['MARKET', 'WIRE'], ink: '#0b4c8c' }, boardroom: { bg: '#fff0c9', label: ['BOARD', 'ROOM'], ink: '#7a4d00' },
  alley: { bg: '#272338', label: ['BACK', 'ALLEY'], ink: '#ffc94a' },
};
export const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// centre (board units), rotation (canvas radians) and size of square i; index 0 is bottom-right, going clockwise
export function sqRect(i) {
  const h = S / 2 - C / 2;
  if (i % 10 === 0) {
    const [x, z] = { 0: [h, h], 10: [-h, h], 20: [-h, -h], 30: [h, -h] }[i];
    return { x, z, rot: CORNER_ROT[i], w: C, h: C, side: String(i) };
  }
  const k = (i % 10) - 0.5;
  if (i < 10) return { x: S / 2 - C - k * W, z: h, rot: SIDE_ROT.b, w: W, h: C, side: 'b' };
  if (i < 20) return { x: -h, z: S / 2 - C - k * W, rot: SIDE_ROT.l, w: W, h: C, side: 'l' };
  if (i < 30) return { x: -S / 2 + C + k * W, z: -h, rot: SIDE_ROT.t, w: W, h: C, side: 't' };
  return { x: h, z: -S / 2 + C + k * W, rot: SIDE_ROT.r, w: W, h: C, side: 'r' };
}
// local square coordinates (lx along the edge, ly towards the outside) -> board position
function local(r, lx, ly) {
  const c = Math.cos(r.rot), s = Math.sin(r.rot);
  return { x: r.x + lx * c - ly * s, z: r.z + lx * s + ly * c };
}
const loadImg = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });

export class Board3D {
  constructor(el, data) {
    this.el = el; this.SQ = data.SQUARES; this.R = data.REGIONS;
    this.pieces = {}; this.busy = {}; this.imgs = {}; this.towers = {}; this.paintKey = '';
    this.onSquare = null; this.hold = 0;

    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }));
    const mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 1000; this.mobile = mobile;
    r.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    r.outputColorSpace = THREE.SRGBColorSpace;
    el.prepend(r.domElement);
    r.domElement.className = 'board3d';

    const scene = (this.scene = new THREE.Scene());
    scene.background = new THREE.Color(0x070b18);
    scene.fog = new THREE.Fog(0x070b18, 28, 60);
    const pm = new THREE.PMREMGenerator(r);
    this.env = scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.55;

    scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x1a1030, 0.9));
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
    sun.position.set(6, 14, 8); sun.castShadow = true;
    sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
    scene.add(sun);
    const rim = new THREE.PointLight(0xb46bff, 30, 30); rim.position.set(-9, 5, -9); scene.add(rim);
    const rim2 = new THREE.PointLight(0x2be38b, 18, 30); rim2.position.set(9, 4, -6); scene.add(rim2);

    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 120);
    this.controls = new OrbitControls(this.camera, r.domElement);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, minDistance: 5, maxDistance: 34, maxPolarAngle: 1.25, enablePan: false, rotateSpeed: 0.6 });
    let dn = null, dragged = false;
    r.domElement.addEventListener('pointerdown', (e) => { dn = [e.clientX, e.clientY]; dragged = false; });
    r.domElement.addEventListener('pointermove', (e) => { if (dn && !dragged && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) > 6) { dragged = true; this.hold = Infinity; clearTimeout(this.holdT); if (this.camTween) this.camTween.kill(); } });
    this.controls.addEventListener('end', () => { dn = null; if (!dragged) return; dragged = false; this.hold = performance.now() + 7000; clearTimeout(this.holdT); this.holdT = setTimeout(() => this.overview(), 7000); });

    this.buildTable();
    this.buildBoard();
    this.buildDice();
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffc94a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.glow.rotation.x = -Math.PI / 2; this.glow.position.y = TOP + 0.004; scene.add(this.glow);
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.28, 4), new THREE.MeshStandardMaterial({ color: 0xffc94a, emissive: 0xffa000, emissiveIntensity: 1.3, metalness: 0.6, roughness: 0.3 }));
    this.arrow.rotation.x = Math.PI; scene.add(this.arrow); this.arrow.visible = false;
    this.meRing = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.46, 40), new THREE.MeshBasicMaterial({ color: 0xffc94a, transparent: true, opacity: 0.8, depthWrite: false }));
    this.meRing.rotation.x = -Math.PI / 2; scene.add(this.meRing); this.meRing.visible = false;

    this.cam = { az: 0, pol: 0.78, dist: 20, tx: 0, ty: 0, tz: 0.4 };
    this.resize();
    this.overview(0);
    new ResizeObserver(() => this.resize()).observe(el);
    this.setupPicking();
    this.clock = new THREE.Clock();
    r.setAnimationLoop(() => this.frame()); this.active = true;
  }

  setActive(on) {
    if (on === this.active) return;
    this.active = on;
    this.renderer.setAnimationLoop(on ? () => this.frame() : null);
    if (on) this.resize();
  }

  // ---------------- scene ----------------
  buildTable() {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(256, 256, 20, 256, 256, 256);
    grad.addColorStop(0, '#1d2a55'); grad.addColorStop(0.55, '#111833'); grad.addColorStop(1, '#070b18');
    g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -0.02; floor.receiveShadow = true;
    this.scene.add(floor);
  }

  buildBoard() {
    const base = new THREE.Mesh(new RoundedBoxGeometry(S + 0.7, 0.34, S + 0.7, 4, 0.12), new THREE.MeshStandardMaterial({ color: 0x141a33, metalness: 0.3, roughness: 0.45 }));
    base.position.y = 0.0; base.castShadow = base.receiveShadow = true; this.scene.add(base);
    const trim = new THREE.Mesh(new RoundedBoxGeometry(S + 0.26, 0.3, S + 0.26, 4, 0.06), new THREE.MeshStandardMaterial({ color: 0xffc34d, metalness: 1, roughness: 0.22 }));
    trim.position.y = 0.025; trim.receiveShadow = true; this.scene.add(trim);
    this.canvas = document.createElement('canvas'); this.canvas.width = this.canvas.height = N;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const top = (this.top = new THREE.Mesh(new THREE.PlaneGeometry(S, S), new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.55, metalness: 0.02 })));
    top.rotation.x = -Math.PI / 2; top.position.y = TOP; top.receiveShadow = true; this.scene.add(top);

    // 3D props on the special squares
    for (const sq of this.SQ) {
      if (!['wire', 'boardroom', 'alley', 'start', 'jail', 'parking', 'gotojail'].includes(sq.type)) continue;
      const r = sqRect(sq.i), p = makeProp(sq.type, sq.name);
      const corner = sq.i % 10 === 0;
      const at = corner ? local(r, 0, sq.type === 'jail' ? -0.28 : -0.32) : local(r, 0, -0.2 * C);
      p.position.set(at.x, TOP, at.z);
      p.rotation.y = corner ? -r.rot : -r.rot;
      p.scale.setScalar(sq.type === 'jail' ? 0.85 : corner ? 1.1 : 1);
      this.scene.add(p);
      if (sq.type === 'start' || sq.type === 'gotojail') gsap.to(p.rotation, { y: '+=' + Math.PI * 2, duration: 12, repeat: -1, ease: 'none' });
    }
    // card decks in the middle
    const deck = (label, sub, col, ink, x, z, ry) => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 360;
      const g = c.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 512, 360); gr.addColorStop(0, col[0]); gr.addColorStop(1, col[1]);
      g.fillStyle = gr; g.fillRect(0, 0, 512, 360);
      g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 10; g.strokeRect(22, 22, 468, 316);
      g.fillStyle = ink; g.textAlign = 'center'; g.font = '900 72px Inter, sans-serif'; g.fillText(label, 256, 190);
      g.font = '700 30px Inter, sans-serif'; g.globalAlpha = 0.75; g.fillText(sub, 256, 250);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      const side = new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.7 });
      const m = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 1.55), [side, side, new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, metalness: 0.1 }), side, side, side]);
      m.position.set(x, TOP + 0.08, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true;
      this.scene.add(m);
    };
    deck('MARKET WIRE', 'big swings · moves you', ['#7cc4ff', '#2f6bff'], '#06224d', -2.2, -1.9, 0.5);
    deck('BOARDROOM', 'money in · money out', ['#ffe08a', '#f5ae1f'], '#4a2f00', 2.2, -1.9, -0.5);
  }

  buildDice() {
    const face = (n) => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = '#fbfbff'; g.fillRect(0, 0, 128, 128);
      const P = { 1: [[64, 64]], 2: [[34, 34], [94, 94]], 3: [[30, 30], [64, 64], [98, 98]], 4: [[34, 34], [94, 34], [34, 94], [94, 94]], 5: [[30, 30], [98, 30], [64, 64], [30, 98], [98, 98]], 6: [[34, 28], [94, 28], [34, 64], [94, 64], [34, 100], [94, 100]] }[n];
      g.fillStyle = n === 1 ? '#e8344f' : '#16192b';
      for (const [x, y] of P) { g.beginPath(); g.arc(x, y, n === 1 ? 17 : 12, 0, 7); g.fill(); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.25, metalness: 0 });
    };
    const mats = [face(3), face(4), face(1), face(6), face(2), face(5)]; // +x -x +y -y +z -z
    this.dice = [0, 1].map((k) => {
      const d = new THREE.Mesh(new RoundedBoxGeometry(0.55, 0.55, 0.55, 4, 0.1), mats);
      d.castShadow = true; d.rotation.order = 'YXZ';
      d.position.set(k ? 0.5 : -0.5, TOP + 0.275, 2.3);
      this.scene.add(d);
      return d;
    });
  }

  // throw both dice and land on d = [a, b]
  roll(d) {
    const FACE = { 1: [0, 0], 6: [Math.PI, 0], 2: [-Math.PI / 2, 0], 5: [Math.PI / 2, 0], 3: [0, Math.PI / 2], 4: [0, -Math.PI / 2] };
    return Promise.all(this.dice.map((m, k) => new Promise((res) => {
      const [fx, fz] = FACE[d[k]];
      const tx = (k ? 0.55 : -0.55) + (Math.random() - 0.5) * 0.4, tz = 2.3 + (Math.random() - 0.5) * 0.4;
      const tl = gsap.timeline({ onComplete: res });
      m.position.set(tx - 3.5 + k * 0.3, TOP + 2.6, tz + 3);
      m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      tl.to(m.position, { x: tx, z: tz, duration: 0.95, ease: 'power2.out' }, 0)
        .to(m.position, { y: TOP + 0.275, duration: 0.95, ease: 'bounce.out' }, 0)
        .to(m.rotation, { x: fx + Math.PI * 2 * (2 + k), y: Math.random() * 6, z: fz + Math.PI * 2 * (1 + k), duration: 0.9, ease: 'power3.out' }, 0);
    })));
  }

  // ---------------- the printed board top ----------------
  async loadArt() {
    await document.fonts.load('800 40px Inter').catch(() => {});
    const want = { airport: '/art/icons/airport.png', power: '/art/icons/power.png', data: '/art/icons/data.png', tax: '/art/icons/tax.png', center: '/art/center.png' };
    for (const sq of this.SQ) if (sq.type === 'city') want['city:' + sq.i] = `/art/cities/${slug(sq.name)}.jpg`;
    await Promise.all(Object.entries(want).map(async ([k, src]) => { this.imgs[k] = await loadImg(src); }));
    this.paintKey = ''; if (this.lastState) this.paint(this.lastState); else this.draw(null);
  }

  paint(state) {
    this.lastState = state;
    const key = JSON.stringify([state.owners, state.regionMult, state.players.map((p) => p.color)]);
    if (key !== this.paintKey) { this.paintKey = key; this.draw(state); this.placeTowers(state); }
  }

  draw(state) {
    const g = this.canvas.getContext('2d');
    g.fillStyle = '#1b2036'; g.fillRect(0, 0, N, N);
    this.drawCenter(g);
    const colorOf = state ? Object.fromEntries(state.players.map((p) => [p.id, p.color])) : {};
    for (const sq of this.SQ) {
      const r = sqRect(sq.i);
      g.save();
      g.translate((r.x + S / 2) * K, (r.z + S / 2) * K);
      g.rotate(sq.i % 10 === 0 ? 0 : r.rot);
      const w = r.w * K - 4, h = r.h * K - 4;
      g.translate(-w / 2, -h / 2);
      if (sq.i % 10 === 0) this.drawCorner(g, sq, w, r.rot);
      else this.drawSide(g, sq, w, h, state);
      const o = state && state.owners[sq.i];
      if (o) {
        g.strokeStyle = colorOf[o.owner] || '#888'; g.lineWidth = 9; rr(g, 4.5, 4.5, w - 9, h - 9, 10); g.stroke();
        if (o.mortgaged) {
          g.fillStyle = 'rgba(15,18,32,.62)'; rr(g, 0, 0, w, h, 10); g.fill();
          g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2); g.fillStyle = '#fff'; g.font = '900 30px Inter'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MORTGAGED', 0, 0); g.restore();
        }
      }
      g.restore();
    }
    this.tex.needsUpdate = true;
  }

  drawCenter(g) {
    const a = C * K + 2, b = N - 2 * C * K - 4;
    const grad = g.createRadialGradient(N / 2, N / 2, 40, N / 2, N / 2, b * 0.7);
    grad.addColorStop(0, '#203b7a'); grad.addColorStop(0.6, '#0f1a3d'); grad.addColorStop(1, '#0a1029');
    g.fillStyle = grad; g.fillRect(a, a, b, b);
    const art = this.imgs.center;
    if (art) { g.save(); g.globalAlpha = 0.28; g.filter = 'blur(2px) saturate(1.3)'; const s = b * 0.78; g.drawImage(art, N / 2 - s / 2, N / 2 - s / 2 + 80, s, s); g.restore(); }
    // chart-line decoration
    g.save(); g.globalAlpha = 0.5; g.strokeStyle = '#2be38b'; g.lineWidth = 10; g.lineJoin = 'round'; g.beginPath();
    const pts = [0, 0.2, 0.12, 0.38, 0.3, 0.33, 0.55, 0.5, 0.48, 0.72, 0.68, 0.92, 1];
    pts.forEach((v, k) => { const x = a + 120 + (k / (pts.length - 1)) * (b - 240), y = a + b * 0.83 - v * b * 0.22; k ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.stroke(); g.restore();
    // logo
    g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 230px Inter, sans-serif';
    const lg = g.createLinearGradient(N / 2 - 600, 0, N / 2 + 600, 0); lg.addColorStop(0, '#2be38b'); lg.addColorStop(0.5, '#ffe08a'); lg.addColorStop(1, '#ffb020');
    g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 30; g.shadowOffsetY = 12;
    g.fillStyle = lg; g.fillText('BIGBULL', N / 2, N / 2 + 20);
    g.shadowBlur = 0; g.shadowOffsetY = 0;
    g.font = '700 50px Inter, sans-serif'; g.fillStyle = 'rgba(234,240,255,.72)';
    g.fillText('BUY THE WORLD · PLAY THE MARKET', N / 2, N / 2 + 170);
    g.restore();
    g.strokeStyle = 'rgba(255,201,74,.55)'; g.lineWidth = 6; g.strokeRect(a + 24, a + 24, b - 48, b - 48);
  }

  drawSide(g, sq, w, h, state) {
    const sp = SPECIAL[sq.type] || {};
    const bg = sp.bg || '#f6f0e2';
    g.fillStyle = bg; rr(g, 0, 0, w, h, 10); g.fill();
    const ink = sp.ink || '#1b2036';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (sq.type === 'city') {
      const reg = this.R[sq.group];
      const bandH = h * 0.17;
      const bgr = g.createLinearGradient(0, 0, 0, bandH); bgr.addColorStop(0, shade(reg.color, 0.18)); bgr.addColorStop(1, reg.color);
      g.fillStyle = bgr; rr(g, 0, 0, w, bandH, [10, 10, 0, 0]); g.fill();
      g.fillStyle = 'rgba(255,255,255,.92)'; g.font = '800 15px Inter'; g.fillText(reg.name.toUpperCase(), w / 2, bandH / 2 + 1, w - 10);
      const py = bandH + 6, ph = h * 0.47;
      const img = this.imgs['city:' + sq.i];
      g.save(); rr(g, 6, py, w - 12, ph, 8); g.clip();
      if (img) coverImg(g, img, 6, py, w - 12, ph);
      else skyline(g, 6, py, w - 12, ph, reg.color, sq.i);
      g.restore();
      const k = state && state.regionMult[sq.group];
      if (k && Math.abs(k - 1) > 0.01) {
        const t = (k > 1 ? '+' : '−') + Math.round(Math.abs(k - 1) * 100) + '%';
        g.fillStyle = k > 1 ? '#13a865' : '#d93654'; rr(g, w - 64, py + 6, 54, 28, 14); g.fill();
        g.fillStyle = '#fff'; g.font = '800 17px Inter'; g.fillText(t, w - 37, py + 21);
      }
      nameText(g, sq.name, w / 2, py + ph + 40, w - 8, ink);
      g.fillStyle = '#5a6078'; g.font = '700 22px JBM, monospace'; g.fillText('$' + sq.price, w / 2, h - 24);
    } else if (sq.type === 'airport' || sq.type === 'utility' || sq.type === 'tax') {
      const key = sq.type === 'utility' ? (/Power/.test(sq.name) ? 'power' : 'data') : sp.img;
      const img = this.imgs[key];
      if (img) { g.save(); rr(g, 8, 14, w - 16, w - 16, 12); g.clip(); g.drawImage(img, 8, 14, w - 16, w - 16); g.restore(); }
      nameText(g, sq.name, w / 2, w + 46, w - 8, ink);
      g.fillStyle = sq.type === 'tax' ? '#c0283f' : '#5a6078'; g.font = '700 22px JBM, monospace';
      g.fillText(sq.type === 'tax' ? 'PAY $' + sq.amount : '$' + sq.price, w / 2, h - 24);
    } else {
      // props stand on the inner half; the label sits on the outer half
      g.fillStyle = ink; g.font = '900 25px Inter';
      g.fillText(sp.label[0], w / 2, h * 0.7); g.fillText(sp.label[1], w / 2, h * 0.7 + 30);
      g.font = '600 15px Inter'; g.globalAlpha = 0.7;
      g.fillText(sq.type === 'alley' ? 'insider tips' : 'draw a card', w / 2, h - 22); g.globalAlpha = 1;
    }
  }

  drawCorner(g, sq, w, rot) {
    const bgs = { start: ['#fff6d8', '#ffe39a'], jail: ['#f1f1f6', '#d7d9e6'], parking: ['#e6f0ff', '#c7dbff'], gotojail: ['#ffe8ec', '#ffc4cf'] }[sq.type];
    const gr = g.createLinearGradient(0, 0, w, w); gr.addColorStop(0, bgs[0]); gr.addColorStop(1, bgs[1]);
    g.fillStyle = gr; rr(g, 0, 0, w, w, 12); g.fill();
    g.save(); g.translate(w / 2, w / 2); g.rotate(rot);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1b2036';
    const [a, b] = CORNER_TEXT[sq.type];
    g.font = '900 40px Inter'; g.fillText(a, 0, w * 0.27); if (b) g.fillText(b, 0, w * 0.27 + 42);
    if (sq.type === 'start') { g.font = '700 20px Inter'; g.fillStyle = '#7a5600'; g.fillText('COLLECT $200 SALARY', 0, w * 0.27 + 80); }
    if (sq.type === 'jail') { g.font = '700 18px Inter'; g.fillStyle = '#5a6078'; g.fillText('JUST VISITING', 0, w * 0.27 + 40); }
    g.restore();
  }

  placeTowers(state) {
    const want = {};
    for (const [i, o] of Object.entries(state.owners)) if (o.towers) want[i] = o.towers;
    for (const [i, grp] of Object.entries(this.towers)) {
      if (grp.userData.n === want[i]) continue;
      this.scene.remove(grp); gsap.killTweensOf(grp.scale);
      grp.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) [].concat(m.material).forEach((x) => x.dispose()); });
      delete this.towers[i];
    }
    for (const [i, towers] of Object.entries(want)) {
      if (this.towers[i]) continue;
      const r = sqRect(+i), grp = new THREE.Group();
      const n = towers >= 5 ? 1 : towers;
      for (let k = 0; k < n; k++) {
        const t = makeTower(towers, k);
        const at = local(r, n === 1 ? 0 : (k - (n - 1) / 2) * 0.2, -C * 0.41);
        t.position.set(at.x, TOP, at.z);
        grp.add(t);
      }
      grp.userData.n = towers;
      this.scene.add(grp); this.towers[i] = grp;
      gsap.from(grp.scale, { y: 0.01, duration: 0.5, ease: 'back.out(2)' });
    }
  }

  // ---------------- pieces ----------------
  spot(i, slot = 0, count = 1, jailed = false) {
    const r = sqRect(i);
    if (i === 10) {
      if (jailed) { const at = local(r, 0, -0.28); return { x: at.x + (slot % 2) * 0.2 - 0.1, z: at.z + Math.floor(slot / 2) * 0.2 - 0.1 }; }
      if (count > 3) { const per = Math.ceil(count / 2), row = Math.floor(slot / per), inRow = Math.min(per, count - row * per); return local(r, (slot % per - (inRow - 1) / 2) * 0.3, C * 0.3 - row * 0.32); }
      const t = (slot - (count - 1) / 2) * 0.36; return local(r, t, C * 0.3);
    }
    if (i % 10 === 0) {
      if (count > 3) { const per = Math.ceil(count / 2), row = Math.floor(slot / per), inRow = Math.min(per, count - row * per); return local(r, (slot % per - (inRow - 1) / 2) * 0.32, 0.3 - row * 0.34); }
      const t = (slot - (count - 1) / 2) * 0.36; return local(r, t, 0.3 + Math.abs(t) * -0.2);
    }
    if (count === 1) return local(r, 0, C * 0.12);
    if (count > 4) { const col = slot % 3, row = Math.floor(slot / 3); return local(r, (col - 1) * 0.3, C * 0.02 + row * 0.34 - 0.1); }
    const col = slot % 2, row = Math.floor(slot / 2);
    return local(r, (col - 0.5) * 0.46, C * 0.02 + row * 0.38);
  }

  sync(players, meId, turnPid) {
    this.players = players; this.meId = meId; this.turnPid = turnPid;
    for (const p of players) {
      let pc = this.pieces[p.id];
      if (!pc) {
        pc = makePiece(p.avatar, p.color);
        pc.scale.setScalar(1.55);
        pc.userData.pos = p.pos;
        this.scene.add(pc); this.pieces[p.id] = pc;
        const s = this.spot(p.pos); pc.position.set(s.x, TOP, s.z);
      }
      pc.visible = !p.out;
      pc.scale.setScalar(players.filter((q) => !q.out && q.pos === p.pos).length >= 5 ? 1.25 : 1.55);
      pc.userData.jailed = p.jail > 0;
      if (!this.busy[p.id]) pc.userData.pos = p.pos;
    }
    this.placeAll();
  }

  placeAll() {
    if (!this.players) return;
    const by = {};
    for (const p of this.players) { if (p.out) continue; const pc = this.pieces[p.id]; const key = pc.userData.pos + (pc.userData.jailed ? 'j' : ''); (by[key] = by[key] || []).push(p.id); }
    for (const ids of Object.values(by)) ids.forEach((pid, k) => {
      if (this.busy[pid]) return;
      const pc = this.pieces[pid];
      const s = this.spot(pc.userData.pos, k, ids.length, pc.userData.jailed);
      gsap.to(pc.position, { x: s.x, z: s.z, y: TOP, duration: 0.4, ease: 'power2.out' });
      const r = sqRect(pc.userData.pos);
      gsap.to(pc.rotation, { y: turnTo(pc.rotation.y, -r.rot), duration: 0.4 });
    });
  }

  // hop square by square; the camera follows the piece and swings round as it turns the corners
  hop(pid, path, onStep, jump = false) {
    const pc = this.pieces[pid];
    if (!pc || !path.length) return Promise.resolve();
    this.queue = this.queue || {}; this.qn = this.qn || {};
    this.busy[pid] = true; this.qn[pid] = (this.qn[pid] || 0) + 1;
    const run = () => new Promise((res) => {
      gsap.killTweensOf(pc.position); gsap.killTweensOf(pc.rotation);
      const body = pc.userData.body;
      const tl = gsap.timeline();
      const per = jump ? 0.55 : 0.26;
      for (const i of path) {
        const s = this.spot(i), r = sqRect(i);
        tl.call(() => this.follow(i, jump ? 1.0 : 0.6))
          .to(pc.position, { x: s.x, z: s.z, duration: per, ease: 'power1.inOut' }, '>')
          .to(pc.position, { y: TOP + (jump ? 2.2 : 0.55), duration: per / 2, ease: 'power2.out', yoyo: true, repeat: 1 }, '<')
          .to(pc.rotation, { y: () => turnTo(pc.rotation.y, -r.rot), duration: per }, '<')
          .to(body.scale, { x: 1.25, y: 0.72, z: 1.25, duration: 0.06, yoyo: true, repeat: 1 }, '>-0.03')
          .call(() => { pc.userData.pos = i; this.flash(i); onStep && onStep(i); });
      }
      tl.eventCallback('onComplete', res);
    });
    const p = (this.queue[pid] || Promise.resolve()).then(run).then(() => {
      if (--this.qn[pid] > 0) return;
      this.busy[pid] = false; this.placeAll();
      clearTimeout(this.backT); this.backT = setTimeout(() => this.overview(), 1600);
    });
    this.queue[pid] = p.catch(() => {});
    return p;
  }

  flash(i) {
    const r = sqRect(i);
    this.glow.position.x = r.x; this.glow.position.z = r.z;
    this.glow.scale.set(Math.abs(Math.cos(r.rot)) > 0.5 || i % 10 === 0 ? r.w : r.h, Math.abs(Math.cos(r.rot)) > 0.5 || i % 10 === 0 ? r.h : r.w, 1);
    gsap.fromTo(this.glow.material, { opacity: 0.55 }, { opacity: 0, duration: 0.9, ease: 'power2.out' });
  }

  // where a player's piece is on screen, in pixels relative to the board element
  screenPos(pid) {
    const pc = this.pieces[pid]; if (!pc) return null;
    const v = pc.position.clone(); v.y += 0.8; v.project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * this.w, y: (-v.y * 0.5 + 0.5) * this.h };
  }

  // ---------------- camera ----------------
  fitDist() {
    const t = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    return Math.max((S * 0.5) / t, (S * 0.62) / (t * this.camera.aspect)) + 1.2;
  }
  overview(dur = 1.2) { this.camTo({ az: 0, pol: 0.72, dist: this.fitDist(), tx: 0, ty: 0, tz: 0.5 }, dur); }
  follow(i, dur) {
    if (performance.now() < this.hold) return;
    const r = sqRect(i);
    this.camTo({ az: CAM_AZ[r.side], pol: 0.88, dist: Math.min(this.fitDist() * 0.62, 13), tx: r.x * 0.82, ty: 0, tz: r.z * 0.82 }, dur);
  }
  camTo(t, dur) {
    if (performance.now() < this.hold) return;
    const off = this.camera.position.clone().sub(this.controls.target);
    const sph = new THREE.Spherical().setFromVector3(off);
    const cur = { az: sph.theta, pol: sph.phi, dist: sph.radius, tx: this.controls.target.x, ty: this.controls.target.y, tz: this.controls.target.z };
    let d = t.az - cur.az; d = Math.atan2(Math.sin(d), Math.cos(d));
    const goal = { ...t, az: cur.az + d };
    if (this.camTween) this.camTween.kill();
    if (!dur) { Object.assign(this.cam, goal); this.applyCam(); return; }
    Object.assign(this.cam, cur);
    this.camTween = gsap.to(this.cam, { ...goal, duration: dur, ease: 'power2.inOut', onUpdate: () => this.applyCam() });
  }
  applyCam() {
    const c = this.cam;
    this.controls.target.set(c.tx, c.ty, c.tz);
    this.camera.position.set(c.tx + c.dist * Math.sin(c.pol) * Math.sin(c.az), c.ty + c.dist * Math.cos(c.pol), c.tz + c.dist * Math.sin(c.pol) * Math.cos(c.az));
    this.camera.lookAt(this.controls.target);
  }

  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (!this.camTween || !this.camTween.isActive()) { if (performance.now() >= this.hold) this.overview(0); }
  }

  setupPicking() {
    const ray = new THREE.Raycaster(), v = new THREE.Vector2();
    let down = null;
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
    el.addEventListener('pointerup', (e) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
      const b = el.getBoundingClientRect();
      v.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
      ray.setFromCamera(v, this.camera);
      const hit = ray.intersectObject(this.top)[0];
      if (!hit) return;
      const i = this.squareAt(hit.point.x, hit.point.z);
      if (i != null && this.onSquare) this.onSquare(i);
    });
  }
  squareAt(x, z) {
    for (const sq of this.SQ) {
      const r = sqRect(sq.i);
      const vert = Math.abs(Math.sin(r.rot)) > 0.9 && sq.i % 10;
      const hw = (vert ? r.h : r.w) / 2, hh = (vert ? r.w : r.h) / 2;
      if (Math.abs(x - r.x) <= hw && Math.abs(z - r.z) <= hh) return sq.i;
    }
    return null;
  }

  frame() {
    const t = this.clock.getElapsedTime();
    if (!this.camTween || !this.camTween.isActive()) this.controls.update();
    const turn = this.turnPid && this.pieces[this.turnPid];
    this.arrow.visible = !!(turn && turn.visible);
    if (turn) { this.arrow.position.set(turn.position.x, turn.position.y + 1.25 + Math.sin(t * 4) * 0.08, turn.position.z); this.arrow.rotation.y = t * 2; }
    const me = this.meId && this.pieces[this.meId];
    this.meRing.visible = !!(me && me.visible);
    if (me) { this.meRing.position.set(me.position.x, TOP + 0.005, me.position.z); this.meRing.material.opacity = 0.45 + Math.sin(t * 3) * 0.3; }
    this.renderer.render(this.scene, this.camera);
  }
}

// shortest turn from angle a to angle b
function turnTo(a, b) { const d = b - a; return a + Math.atan2(Math.sin(d), Math.cos(d)); }

// ---------------- 2D helpers for the board texture ----------------
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), f = (c) => Math.min(255, Math.round(c + (255 - c) * k));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
function coverImg(g, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height), iw = img.width * s, ih = img.height * s;
  g.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
}
function nameText(g, name, cx, cy, maxW, ink) {
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '800 24px Inter';
  if (g.measureText(name).width <= maxW || !name.includes(' ')) { g.fillText(name, cx, cy, maxW); return; }
  const [a, ...b] = name.split(' ');
  g.font = '800 21px Inter'; g.fillText(a, cx, cy - 12, maxW); g.fillText(b.join(' '), cx, cy + 12, maxW);
}
// a stand-in city picture until a real photo is in public/art/cities
function skyline(g, x, y, w, h, color, seed) {
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, shade(color, 0.75)); gr.addColorStop(1, shade(color, 0.35));
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(x + w * 0.75, y + h * 0.28, h * 0.11, 0, 7); g.fill();
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  g.fillStyle = color;
  for (let bx = x; bx < x + w; ) {
    const bw = 10 + rnd() * 18, bh = h * (0.25 + rnd() * 0.5);
    g.fillRect(bx, y + h - bh, bw, bh);
    if (rnd() > 0.7) { g.beginPath(); g.moveTo(bx, y + h - bh); g.lineTo(bx + bw / 2, y + h - bh - 16); g.lineTo(bx + bw, y + h - bh); g.fill(); }
    bx += bw + 2;
  }
}

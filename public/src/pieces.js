// Shiny metal playing pieces and the 3D props that sit on special squares, all built in code.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const gsap = window.gsap;

export const PIECES = ['bull', 'rocket', 'car', 'diamond', 'briefcase', 'crown'];
export const PIECE_NAMES = { bull: 'Gold Bull', rocket: 'Rocket', car: 'Sports Car', diamond: 'Diamond', briefcase: 'Briefcase', crown: 'Crown' };

const metal = (color, rough = 0.18) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: rough });
const paint = (color, rough = 0.35, metalness = 0.3) => new THREE.MeshStandardMaterial({ color, metalness, roughness: rough });
const glow = (color, k = 2) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k });
const GOLD = 0xffc34d, SILVER = 0xe8ecf4, BRONZE = 0xd08a4a;

function add(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}

// ---------------- playing pieces: polished collector tokens on an enamel stand ----------------
const V2 = (a) => a.map(([x, y]) => new THREE.Vector2(x, y));
const lathe = (pts, seg = 48) => new THREE.LatheGeometry(V2(pts), seg);
const tube = (pts, r, seg = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))), seg, r, 10, false);
const ext = (pts, depth, bevel = 0.01) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(V2(pts)), { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 12 }); g.translate(0, 0, -depth / 2); return g; };
const gem = (color) => new THREE.MeshPhysicalMaterial({ color, metalness: 0, roughness: 0.05, clearcoat: 1, emissive: color, emissiveIntensity: 0.25 });
const glass = () => new THREE.MeshPhysicalMaterial({ color: 0x1d3550, metalness: 0.3, roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.88 });
const sc = (m, x, y, z) => { m.scale.set(x, y, z); return m; };

function pedestal(g, color) {
  const pewter = metal(0x6f7486, 0.32);
  add(g, lathe([[0, 0], [0.25, 0], [0.262, 0.012], [0.262, 0.03], [0.248, 0.044], [0.228, 0.048], [0.214, 0.07], [0.2, 0.078], [0, 0.078]]), pewter);
  add(g, new THREE.TorusGeometry(0.262, 0.011, 12, 64), new THREE.MeshPhysicalMaterial({ color, metalness: 0.2, roughness: 0.15, clearcoat: 1 }), 0, 0.022, 0, Math.PI / 2);
  add(g, new THREE.CylinderGeometry(0.185, 0.185, 0.006, 48), new THREE.MeshPhysicalMaterial({ color, metalness: 0.3, roughness: 0.2, clearcoat: 1 }), 0, 0.08, 0);
  add(g, new THREE.TorusGeometry(0.19, 0.008, 8, 64), metal(GOLD, 0.15), 0, 0.082, 0, Math.PI / 2);
}

export function makePiece(kind, color = '#ffc94a') {
  const g = new THREE.Group();
  pedestal(g, color);
  const body = new THREE.Group();
  body.position.y = 0.084;
  g.add(body);
  const gold = metal(GOLD, 0.16), silver = metal(SILVER, 0.12), dark = paint(0x16161c, 0.5, 0.2);

  if (kind === 'bull') {
    // charging bull in polished gold
    const B = body, ivory = metal(0xfff3d1, 0.2);
    sc(add(B, new THREE.SphereGeometry(1, 32, 24), gold, -0.01, 0.25, 0), 0.19, 0.115, 0.105);
    const hump = add(B, new THREE.SphereGeometry(1, 24, 18), gold, 0.08, 0.29, 0); hump.scale.set(0.12, 0.11, 0.1);
    const head = add(B, new THREE.SphereGeometry(1, 24, 18), gold, 0.215, 0.245, 0, 0, 0, -0.5); head.scale.set(0.1, 0.082, 0.078);
    const snout = add(B, new THREE.SphereGeometry(1, 20, 14), gold, 0.275, 0.215, 0); snout.scale.set(0.045, 0.04, 0.05);
    for (const z of [-0.022, 0.022]) add(B, new THREE.SphereGeometry(0.009, 8, 6), dark, 0.315, 0.21, z);
    for (const z of [-0.05, 0.05]) add(B, new THREE.SphereGeometry(0.011, 10, 8), dark, 0.25, 0.285, z);
    for (const s of [-1, 1]) {
      const ear = add(B, new THREE.SphereGeometry(1, 12, 8), gold, 0.19, 0.3, s * 0.075, s * 0.5, 0, 0); ear.scale.set(0.022, 0.014, 0.04);
      add(B, tube([[0.2, 0.3, s * 0.045], [0.21, 0.33, s * 0.11], [0.25, 0.37, s * 0.13], [0.29, 0.385, s * 0.1]], 0.012), ivory);
      add(B, new THREE.ConeGeometry(0.012, 0.03, 10), ivory, 0.3, 0.385, s * 0.09, 0, 0, -1.2);
    }
    // legs: front pair stepping forward, back pair pushing
    for (const [x, z, a] of [[0.11, 0.055, -0.35], [0.12, -0.055, -0.1], [-0.12, 0.055, 0.25], [-0.13, -0.055, 0.05]]) {
      const leg = new THREE.Group(); leg.position.set(x, 0.17, z); leg.rotation.z = a; B.add(leg);
      add(leg, new THREE.CylinderGeometry(0.04, 0.025, 0.15, 12), gold, 0, -0.075, 0);
      add(leg, new THREE.CylinderGeometry(0.021, 0.024, 0.025, 12), dark, 0, -0.16, 0);
    }
    add(B, tube([[-0.19, 0.28, 0], [-0.24, 0.26, 0], [-0.26, 0.19, 0], [-0.25, 0.14, 0]], 0.009), gold);
    const tuft = add(B, new THREE.SphereGeometry(1, 12, 10), gold, -0.25, 0.13, 0); tuft.scale.set(0.02, 0.03, 0.02);
    B.scale.setScalar(1.05);
  } else if (kind === 'rocket') {
    const red = metal(0xe8344f, 0.22);
    add(body, lathe([[0.04, 0], [0.066, 0.03], [0.08, 0.09], [0.083, 0.2], [0.078, 0.3], [0.072, 0.33], [0, 0.33]]), silver);
    add(body, lathe([[0.072, 0.33], [0.06, 0.38], [0.04, 0.43], [0.018, 0.465], [0, 0.475]]), red);
    for (const y of [0.09, 0.3]) add(body, new THREE.TorusGeometry(0.082, 0.008, 8, 48), red, 0, y, 0, Math.PI / 2);
    add(body, new THREE.TorusGeometry(0.034, 0.008, 10, 32), metal(GOLD), 0, 0.22, 0.077);
    add(body, new THREE.CircleGeometry(0.03, 24), glass(), 0, 0.22, 0.08);
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; add(body, new THREE.SphereGeometry(0.004, 6, 4), metal(GOLD), Math.cos(a) * 0.084, 0.15, Math.sin(a) * 0.084); }
    for (let k = 0; k < 3; k++) {
      const f = new THREE.Group(); f.rotation.y = (k / 3) * Math.PI * 2 + Math.PI / 6; body.add(f);
      add(f, ext([[0, 0], [0.085, -0.035], [0.095, -0.08], [0.05, -0.06], [0, 0.1]], 0.012, 0.005), red, 0.07, 0.12, 0);
    }
    add(body, lathe([[0.03, 0.01], [0.042, -0.02], [0.05, -0.035], [0.035, -0.035]], 32), dark, 0, 0.0, 0);
    const fl = add(body, new THREE.ConeGeometry(0.035, 0.09, 20), glow(0xff8a2a, 2.5), 0, -0.07, 0, Math.PI); fl.castShadow = false;
    const fl2 = add(body, new THREE.ConeGeometry(0.018, 0.06, 16), glow(0xfff1a0, 3), 0, -0.06, 0, Math.PI); fl2.castShadow = false;
    gsap.to(fl.scale, { y: 1.35, x: 0.85, z: 0.85, duration: 0.12, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    body.position.y += 0.075;
    add(g, new THREE.CylinderGeometry(0.012, 0.02, 0.075, 10), gold, 0, 0.12, 0);
  } else if (kind === 'car') {
    const red = new THREE.MeshPhysicalMaterial({ color: 0xd81e3a, metalness: 0.6, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 });
    add(body, ext([[-0.22, 0.03], [0.2, 0.03], [0.225, 0.05], [0.225, 0.08], [0.17, 0.105], [0.06, 0.115], [-0.02, 0.12], [-0.16, 0.12], [-0.22, 0.105]], 0.16, 0.018), red);
    add(body, ext([[0.06, 0.115], [0.0, 0.175], [-0.09, 0.178], [-0.15, 0.12]], 0.13, 0.012), glass());
    add(body, ext([[-0.205, 0.12], [-0.17, 0.12], [-0.17, 0.145], [-0.215, 0.15]], 0.17, 0.004), red);
    for (const [x, z] of [[0.13, 1], [0.13, -1], [-0.14, 1], [-0.14, -1]]) {
      const w = new THREE.Group(); w.position.set(x, 0.05, z * 0.093); body.add(w);
      add(w, new THREE.TorusGeometry(0.036, 0.016, 12, 28), dark, 0, 0, 0);
      add(w, new THREE.CylinderGeometry(0.03, 0.03, 0.012, 24), silver, 0, 0, 0.0, Math.PI / 2);
      for (let k = 0; k < 5; k++) add(w, new THREE.BoxGeometry(0.006, 0.05, 0.004), metal(0x9aa3b8), 0, 0, z * 0.007, 0, 0, (k / 5) * Math.PI);
      add(w, new THREE.CylinderGeometry(0.01, 0.01, 0.016, 12), metal(GOLD), 0, 0, 0, Math.PI / 2);
    }
    for (const z of [-0.055, 0.055]) {
      add(body, new THREE.SphereGeometry(0.016, 12, 8), glow(0xfff6cc, 2), 0.222, 0.07, z);
      add(body, new THREE.BoxGeometry(0.008, 0.014, 0.04), glow(0xff2244, 2), -0.232, 0.085, z);
      add(body, new THREE.BoxGeometry(0.02, 0.012, 0.012), red, 0.03, 0.13, z * 1.6);
    }
    add(body, new THREE.BoxGeometry(0.005, 0.02, 0.09), dark, 0.228, 0.055, 0);
    body.scale.setScalar(1.08);
  } else if (kind === 'diamond') {
    const ice = new THREE.MeshPhysicalMaterial({ color: 0xd9f3ff, metalness: 0, roughness: 0, transmission: 0.92, thickness: 0.4, ior: 2.42, iridescence: 1, iridescenceIOR: 1.6, clearcoat: 1, flatShading: true, envMapIntensity: 2.2 });
    add(body, new THREE.CylinderGeometry(0.016, 0.05, 0.11, 16), gold, 0, 0.055, 0);
    add(body, new THREE.TorusGeometry(0.06, 0.012, 10, 32), gold, 0, 0.11, 0, Math.PI / 2);
    for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + Math.PI / 4; add(body, new THREE.CylinderGeometry(0.008, 0.006, 0.11, 8), gold, Math.cos(a) * 0.1, 0.17, Math.sin(a) * 0.1, Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55); }
    const d = add(body, lathe([[0, 0], [0.18, 0.15], [0.18, 0.165], [0.13, 0.215], [0, 0.215]], 10), ice, 0, 0.085, 0); d.castShadow = false;
    for (let k = 0; k < 3; k++) { const s = add(body, new THREE.OctahedronGeometry(0.014), glow(0xffffff, 3), Math.cos(k * 2.1) * 0.14, 0.32 + k * 0.02, Math.sin(k * 2.1) * 0.14); s.castShadow = false; gsap.to(s.scale, { x: 0.2, y: 0.2, z: 0.2, duration: 0.7 + k * 0.2, yoyo: true, repeat: -1, ease: 'sine.inOut' }); }
  } else if (kind === 'briefcase') {
    const leather = new THREE.MeshPhysicalMaterial({ color: 0x4a2414, roughness: 0.45, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.3 });
    add(body, new RoundedBoxGeometry(0.38, 0.26, 0.12, 4, 0.03), leather, 0, 0.135, 0);
    add(body, new RoundedBoxGeometry(0.385, 0.012, 0.125, 2, 0.005), paint(0x2b140b, 0.6, 0), 0, 0.2, 0);
    for (const x of [-0.17, 0.17]) for (const y of [0.025, 0.245]) add(body, new RoundedBoxGeometry(0.05, 0.04, 0.13, 3, 0.012), metal(GOLD, 0.2), x, y, 0);
    for (const x of [-0.09, 0.09]) {
      add(body, new RoundedBoxGeometry(0.05, 0.04, 0.02, 2, 0.006), metal(GOLD, 0.15), x, 0.2, 0.063);
      add(body, new THREE.CylinderGeometry(0.005, 0.005, 0.01, 8), dark, x, 0.195, 0.074, Math.PI / 2);
    }
    add(body, tube([[-0.06, 0.265, 0], [-0.055, 0.31, 0], [0, 0.325, 0], [0.055, 0.31, 0], [0.06, 0.265, 0]], 0.012), paint(0x2b140b, 0.5, 0.1));
    for (const x of [-0.06, 0.06]) add(body, new RoundedBoxGeometry(0.03, 0.02, 0.04, 2, 0.006), metal(GOLD, 0.2), x, 0.267, 0);
    add(body, new THREE.BoxGeometry(0.12, 0.05, 0.004), paint(0x6fbf73, 0.7, 0), 0.06, 0.255, 0.03, 0, 0, 0.25);
    add(body, new THREE.BoxGeometry(0.11, 0.045, 0.004), paint(0x8fd694, 0.7, 0), 0.07, 0.258, 0.035, 0, 0, 0.32);
  } else { // crown
    const velvet = paint(0x9c1030, 0.8, 0);
    add(body, lathe([[0.13, 0], [0.138, 0.01], [0.142, 0.06], [0.152, 0.1], [0.148, 0.1], [0.138, 0.06], [0.124, 0.01], [0.124, 0]]), gold);
    add(body, new THREE.TorusGeometry(0.135, 0.014, 10, 48), gold, 0, 0.008, 0, Math.PI / 2);
    const cap = add(body, new THREE.SphereGeometry(0.135, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), velvet, 0, 0.06, 0); cap.scale.y = 0.9;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const big = k % 2 === 0;
      add(body, new THREE.ConeGeometry(0.03, big ? 0.1 : 0.065, 4), gold, Math.cos(a) * 0.147, 0.1 + (big ? 0.05 : 0.032), Math.sin(a) * 0.147, 0, -a, 0);
      add(body, new THREE.SphereGeometry(0.013, 12, 10), metal(0xfff8e8, 0.08), Math.cos(a) * 0.147, big ? 0.205 : 0.17, Math.sin(a) * 0.147);
      add(body, new THREE.SphereGeometry(0.017, 14, 10), gem([0xe8344f, 0x18b866, 0x2f6bff, 0xe8344f][k % 4]), Math.cos(a + 0.39) * 0.142, 0.045, Math.sin(a + 0.39) * 0.142);
    }
    for (const r of [0, Math.PI / 2]) add(body, new THREE.TorusGeometry(0.135, 0.011, 10, 40, Math.PI), gold, 0, 0.1, 0, 0, r, 0);
    add(body, new THREE.SphereGeometry(0.03, 20, 14), gold, 0, 0.255, 0);
    add(body, new THREE.BoxGeometry(0.012, 0.06, 0.012), gold, 0, 0.3, 0);
    add(body, new THREE.BoxGeometry(0.04, 0.012, 0.012), gold, 0, 0.305, 0);
    body.scale.setScalar(1.12);
  }
  g.userData.body = body;
  return g;
}

// Render a piece to a small transparent image (for the lobby, players list, podium).
const thumbCache = {};
let thumbR = null, thumbEnv = null;
export function pieceThumb(kind) {
  if (thumbCache[kind]) return thumbCache[kind];
  if (!thumbR) {
    thumbR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    thumbR.setSize(160, 160); thumbR.toneMapping = THREE.ACESFilmicToneMapping; thumbR.outputColorSpace = THREE.SRGBColorSpace;
    thumbEnv = new THREE.PMREMGenerator(thumbR).fromScene(new RoomEnvironment(), 0.04).texture;
  }
  const scene = new THREE.Scene();
  scene.environment = thumbEnv;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x334466, 1));
  const d = new THREE.DirectionalLight(0xffffff, 2.5); d.position.set(2, 3, 2); scene.add(d);
  const p = makePiece(kind, '#4da3ff');
  scene.add(p);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 10);
  cam.position.set(0.78, 0.66, 0.98); cam.lookAt(0, 0.26, 0);
  thumbR.render(scene, cam);
  return (thumbCache[kind] = thumbR.domElement.toDataURL('image/png'));
}

// ---------------- props on special squares ----------------
export function makeProp(type, name) {
  const g = new THREE.Group();
  if (type === 'airport') {
    const white = paint(0xf4f6fb, 0.3, 0.2), blue = paint(0x2f6bff, 0.3, 0.4);
    add(g, new THREE.CapsuleGeometry(0.07, 0.42, 6, 16), white, 0, 0.3, 0, 0, 0, Math.PI / 2 - 0.25);
    add(g, new THREE.BoxGeometry(0.16, 0.015, 0.6), blue, 0, 0.3, 0, 0, 0, -0.25);
    add(g, new THREE.BoxGeometry(0.08, 0.15, 0.015), blue, -0.24, 0.39, 0, 0, 0, -0.5);
    add(g, new THREE.BoxGeometry(0.06, 0.01, 0.22), blue, -0.25, 0.25, 0, 0, 0, -0.25);
  } else if (type === 'utility' && /Power/.test(name)) {
    const shape = new THREE.Shape([[0.05, 0.3], [-0.1, 0.02], [0, 0.02], [-0.06, -0.3], [0.12, 0.06], [0.02, 0.06], [0.1, 0.3]].map(([x, y]) => new THREE.Vector2(x, y)));
    add(g, new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012 }), glow(0xffcc00, 0.9), 0, 0.36, -0.03);
  } else if (type === 'utility') {
    const dark = paint(0x1f2633, 0.4, 0.6);
    for (let k = 0; k < 2; k++) {
      add(g, new THREE.BoxGeometry(0.22, 0.42, 0.24), dark, (k - 0.5) * 0.26, 0.21, 0);
      for (let r = 0; r < 5; r++) add(g, new THREE.BoxGeometry(0.18, 0.02, 0.01), glow(r % 2 ? 0x4da3ff : 0x2be38b, 2), (k - 0.5) * 0.26, 0.06 + r * 0.075, 0.125);
    }
  } else if (type === 'tax') {
    for (let k = 0; k < 5; k++) add(g, new THREE.CylinderGeometry(0.12, 0.12, 0.035, 28), metal(GOLD, 0.25), (k % 2) * 0.02, 0.02 + k * 0.038, 0);
    for (let k = 0; k < 3; k++) add(g, new THREE.CylinderGeometry(0.12, 0.12, 0.035, 28), metal(GOLD, 0.25), 0.24, 0.02 + k * 0.038, 0.05);
  } else if (type === 'wire') {
    add(g, new THREE.CylinderGeometry(0.02, 0.03, 0.3, 10), metal(SILVER), 0, 0.15, 0);
    add(g, new THREE.SphereGeometry(0.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2.6), paint(0xeef2f8, 0.3, 0.5), 0, 0.33, 0.04, -2.2);
    add(g, new THREE.SphereGeometry(0.035, 12, 10), glow(0xff3355, 3), 0, 0.45, 0.16);
  } else if (type === 'boardroom') {
    add(g, new THREE.BoxGeometry(0.42, 0.28, 0.12), paint(0x1b1b24, 0.35, 0.3), 0, 0.15, 0);
    add(g, new THREE.TorusGeometry(0.07, 0.018, 8, 20, Math.PI), metal(GOLD), 0, 0.29, 0);
    add(g, new THREE.BoxGeometry(0.43, 0.02, 0.13), metal(GOLD), 0, 0.2, 0);
    add(g, new THREE.BoxGeometry(0.2, 0.06, 0.02), paint(0x3fbf6a, 0.6, 0), 0.08, 0.31, 0.04, 0, 0, 0.3);
  } else if (type === 'alley') {
    const felt = paint(0x2b2d36, 0.8, 0);
    add(g, new THREE.CylinderGeometry(0.28, 0.28, 0.02, 32), felt, 0, 0.12, 0);
    add(g, new THREE.CylinderGeometry(0.15, 0.17, 0.18, 32), felt, 0, 0.22, 0);
    add(g, new THREE.CylinderGeometry(0.172, 0.172, 0.04, 32), paint(0x8a1f2e, 0.5, 0), 0, 0.15, 0);
    add(g, new THREE.BoxGeometry(0.26, 0.004, 0.17), paint(0xf2e6c8, 0.7, 0), 0.05, 0.01, 0.22, 0, 0.4, 0);
  } else if (type === 'start') {
    const pts = []; for (let k = 0; k <= 12; k++) { const t = k / 12; pts.push(new THREE.Vector2(0.06 + 0.3 * t ** 1.8, 0.55 - t * 0.45)); }
    add(g, new THREE.LatheGeometry(pts, 40), metal(GOLD, 0.15), 0, 0.05, 0);
    add(g, new THREE.SphereGeometry(0.06, 16, 12), metal(GOLD), 0, 0.1, 0);
    add(g, new THREE.TorusGeometry(0.05, 0.015, 8, 20), metal(GOLD), 0, 0.62, 0);
  } else if (type === 'jail') {
    add(g, new THREE.BoxGeometry(0.9, 0.05, 0.9), paint(0x3b3f52, 0.6, 0.4), 0, 0.025, 0);
    add(g, new THREE.BoxGeometry(0.9, 0.05, 0.9), paint(0x3b3f52, 0.6, 0.4), 0, 0.72, 0);
    const bar = metal(0x9aa3b8, 0.3);
    for (let k = 0; k < 7; k++) {
      const t = -0.42 + k * 0.14;
      add(g, new THREE.CylinderGeometry(0.018, 0.018, 0.7, 8), bar, t, 0.37, 0.42);
      add(g, new THREE.CylinderGeometry(0.018, 0.018, 0.7, 8), bar, 0.42, 0.37, t);
    }
    add(g, new THREE.BoxGeometry(0.1, 0.12, 0.05), metal(GOLD), 0.15, 0.36, 0.46);
  } else if (type === 'parking') {
    add(g, new THREE.CylinderGeometry(0.025, 0.025, 0.6, 10), metal(SILVER), 0, 0.3, 0);
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'); x.fillStyle = '#2f6bff'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#fff'; x.font = 'bold 100px Inter, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('P', 64, 70);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    add(g, new THREE.BoxGeometry(0.4, 0.4, 0.04), [paint(0x2f6bff), paint(0x2f6bff), paint(0x2f6bff), paint(0x2f6bff), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 }), paint(0x2f6bff)], 0, 0.75, 0);
  } else if (type === 'gotojail') {
    add(g, new THREE.BoxGeometry(0.7, 0.08, 0.2), paint(0x1b1f2e, 0.4, 0.5), 0, 0.04, 0);
    add(g, new THREE.BoxGeometry(0.3, 0.12, 0.18), glow(0xff2244, 2.5), -0.18, 0.14, 0);
    add(g, new THREE.BoxGeometry(0.3, 0.12, 0.18), glow(0x2266ff, 2.5), 0.18, 0.14, 0);
    const star = new THREE.Shape(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 0.09 : 0.2, a = (k / 10) * Math.PI * 2 - Math.PI / 2; k ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    add(g, new THREE.ExtrudeGeometry(star, { depth: 0.04, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01 }), metal(GOLD), 0, 0.45, 0);
  }
  return g;
}

// little city buildings for towers; level 5 = gold skyscraper
export function makeTower(level, k) {
  const g = new THREE.Group();
  if (level >= 5) {
    add(g, new THREE.BoxGeometry(0.22, 0.55, 0.22), metal(GOLD, 0.2), 0, 0.275, 0);
    add(g, new THREE.ConeGeometry(0.03, 0.18, 8), metal(GOLD), 0, 0.64, 0);
  } else {
    const h = 0.16 + (k % 2) * 0.06;
    add(g, new THREE.BoxGeometry(0.13, h, 0.13), paint([0x4da3ff, 0x2be38b, 0xb46bff, 0xff8a3d][k % 4], 0.3, 0.5), 0, h / 2, 0);
    add(g, new THREE.BoxGeometry(0.135, 0.02, 0.135), glow(0xfff2b0, 1.2), 0, h * 0.7, 0);
  }
  return g;
}

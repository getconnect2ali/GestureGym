// Gym Tracker 3D trainer: a white studio mannequin with a small FK + two-bone IK rig,
// gym props, target-muscle highlights and smooth rep animation. Built only from three.js primitives.
import * as THREE from "./lib/three.module.min.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const D2R = Math.PI / 180;

// ---------------------------------------------------------------- materials
const skin = new THREE.MeshStandardMaterial({ color: 0xecebe6, roughness: 0.46, metalness: 0.0 });
const cloth = new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.82 });
const iron = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.35, metalness: 0.55 });
const steel = new THREE.MeshStandardMaterial({ color: 0xb9bcc2, roughness: 0.25, metalness: 0.9 });
const pad = new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.7 });
const frame = new THREE.MeshStandardMaterial({ color: 0x3a3d44, roughness: 0.45, metalness: 0.6 });
const mat = new THREE.MeshStandardMaterial({ color: 0x1f3b2a, roughness: 0.9 });
const MUSCLE = {
  primary: new THREE.MeshStandardMaterial({ color: 0xff6a3d, roughness: 0.5, emissive: 0xff3a10, emissiveIntensity: 0.28 }),
  secondary: new THREE.MeshStandardMaterial({ color: 0xffb547, roughness: 0.5, emissive: 0xff8a00, emissiveIntensity: 0.12 }),
};

// ---------------------------------------------------------------- geometry helpers
// Smooth lathe "limb" hanging down from its joint (y=0) to y=-len. radii: samples along the length.
function limbGeo(len, radii, seg = 20) {
  const n = radii.length, pts = [];
  const r0 = radii[0], r1 = radii[n - 1];
  pts.push(new THREE.Vector2(0.0001, r0 * 0.55));
  for (let k = 1; k <= 4; k++) { const a = (k / 4) * Math.PI / 2; pts.push(new THREE.Vector2(r0 * Math.sin(a), r0 * 0.55 * Math.cos(a))); }
  const curve = new THREE.SplineCurve(radii.map((r, i) => new THREE.Vector2(r, -len * i / (n - 1))));
  curve.getPoints(28).forEach((p, i) => { if (i > 0 && i < 28) pts.push(p); });
  for (let k = 0; k <= 4; k++) { const a = (k / 4) * Math.PI / 2; pts.push(new THREE.Vector2(r1 * Math.cos(a) + 0.0001, -len - r1 * 0.55 * Math.sin(a))); }
  pts.reverse();
  const g = new THREE.LatheGeometry(pts, seg);
  g.computeVertexNormals();
  return g;
}
// Torso-like lathe going UP from 0 to h, profile as [r at fraction]
function trunkGeo(h, radii, seg = 28) {
  const curve = new THREE.SplineCurve(radii.map((r, i) => new THREE.Vector2(r, h * i / (radii.length - 1))));
  const pts = curve.getPoints(30);
  pts.unshift(new THREE.Vector2(0.0001, -0.002));
  pts.push(new THREE.Vector2(0.0001, h + 0.002));
  const g = new THREE.LatheGeometry(pts, seg); g.computeVertexNormals(); return g;
}
function mesh(geo, m, parent, pos, scale, rot) {
  const o = new THREE.Mesh(geo, m);
  if (pos) o.position.copy(pos);
  if (scale) o.scale.copy(scale);
  if (rot) o.rotation.set(rot[0], rot[1], rot[2]);
  o.castShadow = true; o.receiveShadow = true;
  parent.add(o); return o;
}
const SPH = new THREE.SphereGeometry(1, 24, 18);
const group = (parent, pos) => { const g = new THREE.Group(); if (pos) g.position.copy(pos); parent.add(g); return g; };

// ---------------------------------------------------------------- body dimensions
export const DIM = {
  hipY: 0.98, spine: 0.05, abdomen: 0.17, chest: 0.29,
  shoulderX: 0.175, shoulderY: 0.235, upper: 0.285, fore: 0.255, grip: 0.075,
  hipX: 0.09, hipDrop: 0.06, thigh: 0.43, shin: 0.42,
};

// ---------------------------------------------------------------- the mannequin
function buildBody() {
  const muscles = {}; // name -> [meshes]
  const M = (name, geo, parent, pos, scale, rot) => {
    const o = mesh(geo, skin, parent, pos, scale, rot); (muscles[name] = muscles[name] || []).push(o); return o;
  };
  const root = new THREE.Group();          // pelvis
  // shorts / pelvis
  mesh(trunkGeo(0.2, [0.118, 0.152, 0.158, 0.148, 0.132]), cloth, root, V(0, -0.13, 0), V(1, 1, 0.74));
  M("glutes", SPH, root, V(0.068, -0.07, -0.07), V(0.085, 0.09, 0.06));
  M("glutes", SPH, root, V(-0.068, -0.07, -0.07), V(0.085, 0.09, 0.06));
  const spine = group(root, V(0, DIM.spine, 0));
  mesh(trunkGeo(DIM.abdomen + 0.03, [0.126, 0.122, 0.124, 0.13]), skin, spine, V(0, -0.02, 0), V(1, 1, 0.7));
  // abs: 3 rows of soft pads
  for (let r = 0; r < 3; r++) for (const sx of [-1, 1])
    M("abs", SPH, spine, V(sx * 0.031, 0.035 + r * 0.05, 0.074), V(0.029, 0.023, 0.011));
  M("obliques", SPH, spine, V(0.1, 0.07, 0.035), V(0.03, 0.07, 0.04));
  M("obliques", SPH, spine, V(-0.1, 0.07, 0.035), V(0.03, 0.07, 0.04));
  M("lowerback", SPH, spine, V(0.03, 0.08, -0.07), V(0.028, 0.08, 0.02));
  M("lowerback", SPH, spine, V(-0.03, 0.08, -0.07), V(0.028, 0.08, 0.02));
  const chest = group(spine, V(0, DIM.abdomen, 0));
  mesh(trunkGeo(DIM.chest, [0.128, 0.142, 0.158, 0.168, 0.17, 0.15, 0.07]), skin, chest, V(0, -0.01, 0), V(1, 1, 0.64));
  M("chest", SPH, chest, V(0.066, 0.175, 0.07), V(0.074, 0.058, 0.04), [0, 0.25, -0.12]);
  M("chest", SPH, chest, V(-0.066, 0.175, 0.07), V(0.074, 0.058, 0.04), [0, -0.25, 0.12]);
  M("lats", SPH, chest, V(0.115, 0.1, -0.035), V(0.05, 0.11, 0.06), [0, 0, 0.25]);
  M("lats", SPH, chest, V(-0.115, 0.1, -0.035), V(0.05, 0.11, 0.06), [0, 0, -0.25]);
  M("upperback", SPH, chest, V(0.06, 0.17, -0.075), V(0.06, 0.07, 0.03));
  M("upperback", SPH, chest, V(-0.06, 0.17, -0.075), V(0.06, 0.07, 0.03));
  M("traps", SPH, chest, V(0.065, 0.265, -0.02), V(0.07, 0.035, 0.045), [0, 0, -0.35]);
  M("traps", SPH, chest, V(-0.065, 0.265, -0.02), V(0.07, 0.035, 0.045), [0, 0, 0.35]);
  const neck = group(chest, V(0, DIM.chest - 0.01, 0));
  mesh(limbGeo(0.1, [0.048, 0.052]), skin, neck, V(0, 0.1, 0.0));
  const head = group(neck, V(0, 0.1, 0.01));
  mesh(SPH, skin, head, V(0, 0.07, 0.008), V(0.083, 0.108, 0.095));
  mesh(SPH, skin, head, V(0, 0.015, 0.035), V(0.062, 0.06, 0.07)); // jaw

  const arms = {}, legs = {};
  for (const s of [1, -1]) {
    const k = s > 0 ? "L" : "R";
    const sh = group(chest, V(s * DIM.shoulderX, DIM.shoulderY, 0));
    const upper = group(sh);
    mesh(limbGeo(DIM.upper, [0.05, 0.05, 0.046, 0.04, 0.037]), skin, upper);
    M("shoulders", SPH, upper, V(s * 0.008, -0.045, 0), V(0.054, 0.08, 0.057));
    M("biceps", SPH, upper, V(0, -0.14, 0.022), V(0.036, 0.085, 0.034));
    M("triceps", SPH, upper, V(0, -0.13, -0.022), V(0.037, 0.095, 0.035));
    const elbow = group(upper, V(0, -DIM.upper, 0));
    const fore = group(elbow);
    mesh(limbGeo(DIM.fore, [0.037, 0.042, 0.036, 0.029, 0.026]), skin, fore);
    M("forearms", SPH, fore, V(0, -0.075, 0.008), V(0.036, 0.075, 0.034));
    const hand = group(fore, V(0, -DIM.fore, 0));
    mesh(SPH, skin, hand, V(0, -0.045, 0.004), V(0.04, 0.052, 0.022));      // palm
    mesh(SPH, skin, hand, V(0, -0.082, 0.012), V(0.037, 0.026, 0.026));     // curled fingers
    mesh(SPH, skin, hand, V(s * 0.03, -0.045, 0.02), V(0.012, 0.03, 0.014), [0.3, 0, s * 0.3]); // thumb
    arms[k] = { s, sh, upper, elbow, fore, hand };

    const hip = group(root, V(s * DIM.hipX, -DIM.hipDrop, 0));
    const thigh = group(hip);
    mesh(limbGeo(DIM.thigh, [0.085, 0.082, 0.072, 0.06, 0.05]), skin, thigh);
    mesh(limbGeo(0.17, [0.094, 0.092, 0.088]), cloth, thigh, V(0, 0.01, 0));   // shorts leg
    M("quads", SPH, thigh, V(0, -0.22, 0.032), V(0.055, 0.15, 0.045));
    M("hamstrings", SPH, thigh, V(0, -0.22, -0.03), V(0.05, 0.14, 0.045));
    const knee = group(thigh, V(0, -DIM.thigh, 0));
    const shin = group(knee);
    mesh(limbGeo(DIM.shin, [0.05, 0.054, 0.046, 0.034, 0.031]), skin, shin);
    M("calves", SPH, shin, V(0, -0.12, -0.022), V(0.042, 0.095, 0.04));
    const ankle = group(root); // foot is oriented in world space, so parent to root and solve later
    mesh(SPH, skin, ankle, V(0, -0.045, 0.055), V(0.042, 0.035, 0.115));
    mesh(SPH, skin, ankle, V(0, -0.04, -0.005), V(0.036, 0.04, 0.05));
    legs[k] = { s, hip, thigh, knee, shin, ankle };
  }
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { root, spine, chest, neck, head, arms, legs, muscles };
}

// ---------------------------------------------------------------- props
function dumbbellGeo() {
  const g = new THREE.Group();
  const handle = new THREE.CylinderGeometry(0.015, 0.015, 0.14, 12);
  const plate = new THREE.CylinderGeometry(0.058, 0.058, 0.07, 24);
  const m1 = mesh(handle, steel, g); m1.rotation.z = Math.PI / 2;
  for (const s of [1, -1]) { const p = mesh(plate, iron, g, V(s * 0.105, 0, 0)); p.rotation.z = Math.PI / 2; }
  return g;
}
function barbell(len = 1.9, plateR = 0.225) {
  const g = new THREE.Group();
  const bar = mesh(new THREE.CylinderGeometry(0.014, 0.014, len, 12), steel, g); bar.rotation.z = Math.PI / 2;
  const plate = new THREE.CylinderGeometry(plateR, plateR, 0.045, 32);
  const plate2 = new THREE.CylinderGeometry(plateR * 0.78, plateR * 0.78, 0.035, 28);
  for (const s of [1, -1]) {
    const p = mesh(plate, iron, g, V(s * (len / 2 - 0.2), 0, 0)); p.rotation.z = Math.PI / 2;
    const q = mesh(plate2, iron, g, V(s * (len / 2 - 0.16), 0, 0)); q.rotation.z = Math.PI / 2;
    const c = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 12), steel, g, V(s * (len / 2 - 0.125), 0, 0)); c.rotation.z = Math.PI / 2;
  }
  return g;
}
function box(parent, w, h, d, m, pos, rot) {
  return mesh(new THREE.BoxGeometry(w, h, d), m, parent, pos, null, rot);
}
function benchFlat(z0 = -0.75, z1 = 0.45, top = 0.44) {
  const g = new THREE.Group();
  const L = z1 - z0, cz = (z0 + z1) / 2;
  box(g, 0.29, 0.06, L, pad, V(0, top - 0.03, cz));
  box(g, 0.06, top - 0.06, 0.06, frame, V(0, (top - 0.06) / 2, z0 + 0.12));
  box(g, 0.06, top - 0.06, 0.06, frame, V(0, (top - 0.06) / 2, z1 - 0.12));
  box(g, 0.42, 0.04, 0.06, frame, V(0, 0.02, z0 + 0.12));
  box(g, 0.42, 0.04, 0.06, frame, V(0, 0.02, z1 - 0.12));
  return g;
}
// Seat + inclined back pad. angle: degrees from vertical (0 = upright)
function benchIncline(angle, seatTop = 0.47, seatZ = 0.12) {
  const g = new THREE.Group();
  box(g, 0.3, 0.06, 0.36, pad, V(0, seatTop - 0.03, seatZ));
  const back = new THREE.Group(); back.position.set(0, seatTop - 0.02, seatZ - 0.2); back.rotation.x = -angle * D2R; g.add(back);
  box(back, 0.3, 0.8, 0.06, pad, V(0, 0.42, -0.02));
  box(g, 0.06, seatTop - 0.06, 0.06, frame, V(0, (seatTop - 0.06) / 2, seatZ));
  box(g, 0.06, 0.06, 0.8, frame, V(0, 0.03, seatZ - 0.15));
  box(g, 0.46, 0.04, 0.06, frame, V(0, 0.02, seatZ - 0.5));
  box(g, 0.46, 0.04, 0.06, frame, V(0, 0.02, seatZ + 0.2));
  const strut = box(g, 0.05, 0.5, 0.05, frame, V(0, 0.28, seatZ - 0.42)); strut.rotation.x = -0.35;
  return g;
}
function floorMat() {
  const g = new THREE.Group();
  const m = mesh(new THREE.BoxGeometry(0.7, 0.012, 1.9), mat, g, V(0, 0.006, -0.1)); m.castShadow = false;
  return g;
}
function latMachine() {
  const g = new THREE.Group();
  box(g, 0.34, 0.07, 0.36, pad, V(0, 0.44, 0.02));                     // seat
  box(g, 0.06, 0.42, 0.06, frame, V(0, 0.2, 0.02));
  box(g, 0.36, 0.08, 0.1, pad, V(0, 0.74, 0.36));                       // thigh pad
  box(g, 0.06, 0.35, 0.06, frame, V(0, 0.58, 0.46));
  box(g, 0.09, 2.35, 0.09, frame, V(0, 1.175, 0.62));                    // column
  box(g, 0.09, 0.09, 0.6, frame, V(0, 2.32, 0.36));                      // top arm
  box(g, 0.5, 0.04, 0.8, frame, V(0, 0.02, 0.3));
  box(g, 0.2, 0.55, 0.14, iron, V(0, 0.4, 0.72));                        // weight stack
  const pul = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 20), steel, g, V(0, 2.25, 0.1)); pul.rotation.z = Math.PI / 2;
  return g;
}
function cableRow() {
  const g = new THREE.Group();
  box(g, 0.3, 0.06, 1.3, pad, V(0, 0.36, 0.2));                         // long low bench
  box(g, 0.06, 0.33, 0.06, frame, V(0, 0.165, -0.3));
  box(g, 0.06, 0.33, 0.06, frame, V(0, 0.165, 0.6));
  box(g, 0.5, 0.36, 0.05, frame, V(0, 0.2, 0.92), [0.3, 0, 0]);          // foot plate
  box(g, 0.12, 1.4, 0.12, frame, V(0, 0.7, 1.15));
  box(g, 0.2, 0.5, 0.14, iron, V(0, 0.55, 1.3));
  const pul = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 20), steel, g, V(0, 0.62, 1.07)); pul.rotation.z = Math.PI / 2;
  return g;
}
function latBar() {
  const g = new THREE.Group();
  const b = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.82, 12), steel, g); b.rotation.z = Math.PI / 2;
  for (const s of [1, -1]) {
    const e = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 12), steel, g, V(s * 0.5, -0.05, 0)); e.rotation.z = s * (Math.PI / 2 + 0.42);
    const gr = mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.12, 12), iron, g, V(s * 0.25, 0, 0)); gr.rotation.z = Math.PI / 2;
  }
  return g;
}
function vHandle() {
  const g = new THREE.Group();
  const a = mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.16, 10), steel, g, V(0, 0, 0.06)); a.rotation.x = Math.PI / 2;
  const h = mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.13, 10), iron, g, V(0, 0, 0));
  return g;
}

// ---------------------------------------------------------------- math helpers
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
function basisQuat(x, y, z) { _m.makeBasis(x, y, z); return new THREE.Quaternion().setFromRotationMatrix(_m); }
function setWorldQuat(obj, qWorld) {
  obj.parent.getWorldQuaternion(_q2);
  obj.quaternion.copy(_q2.invert().multiply(qWorld));
}
function setWorldPos(obj, pWorld) {
  obj.position.copy(obj.parent.worldToLocal(pWorld.clone()));
}
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ---------------------------------------------------------------- trainer
export class Trainer {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance", preserveDrawingBuffer: !!window.__keepBuffer });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    r.outputColorSpace = THREE.SRGBColorSpace;
    const sc = this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.05, 30);
    sc.add(new THREE.HemisphereLight(0xffffff, 0x1d2b20, 0.9));
    const key = new THREE.DirectionalLight(0xffffff, 2.3);
    key.position.set(1.6, 3.4, 2.6); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = -1.6; key.shadow.camera.right = 1.6;
    key.shadow.camera.top = 2.4; key.shadow.camera.bottom = -0.6; key.shadow.camera.near = 0.5; key.shadow.camera.far = 8;
    key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
    sc.add(key); this.key = key;
    const rim1 = new THREE.DirectionalLight(0xd8ffc8, 1.0); rim1.position.set(-2.5, 2.2, -2.5); sc.add(rim1);
    const rim2 = new THREE.DirectionalLight(0xffffff, 0.9); rim2.position.set(2.5, 1.5, -2.2); sc.add(rim2);
    const fill = new THREE.DirectionalLight(0xffffff, 0.45); fill.position.set(-2, 1.0, 2.5); sc.add(fill);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.38 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; sc.add(ground);
    // soft contact glow under the figure
    const gc = document.createElement("canvas"); gc.width = gc.height = 128;
    const gx = gc.getContext("2d"); const grd = gx.createRadialGradient(64, 64, 4, 64, 64, 64);
    grd.addColorStop(0, "rgba(0,0,0,0.45)"); grd.addColorStop(1, "rgba(0,0,0,0)"); gx.fillStyle = grd; gx.fillRect(0, 0, 128, 128);
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gc), transparent: true, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2; blob.position.y = 0.002; sc.add(blob); this.blob = blob;

    this.body = buildBody(); sc.add(this.body.root);
    this.props = new THREE.Group(); sc.add(this.props);
    this.db = [dumbbellGeo(), dumbbellGeo()];
    this.db2 = dumbbellGeo();
    this.bar = barbell(); this.barS = barbell(1.5, 0.13); this.latbar = latBar(); this.vhandle = vHandle();
    const cm = new THREE.LineBasicMaterial({ color: 0x111111 });
    this.cable = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(), V(0, 1, 0)]), cm);
    this.cable.frustumCulled = false;
    for (const p of [...this.db, this.db2, this.bar, this.barS, this.latbar, this.vhandle, this.cable]) { p.visible = false; sc.add(p); }

    this.ex = null; this.t = 0; this.playing = true; this.speed = 1;
    this.yaw = 0; this.pitch = 0; this.zoom = 1; this.auto = 0;
    this._bindOrbit();
    this._last = 0; this._raf = 0; this.running = false;
    this._loop = this._loop.bind(this);
  }

  // ------------------------------------------------ camera orbit (drag / pinch)
  _bindOrbit() {
    const c = this.canvas; let px = 0, py = 0, down = false, pts = new Map(), pd = 0;
    c.style.touchAction = "none";
    c.addEventListener("pointerdown", e => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); down = true; px = e.clientX; py = e.clientY; this._touched = performance.now(); });
    c.addEventListener("pointermove", e => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pd) this.zoom = Math.min(1.6, Math.max(0.6, this.zoom * pd / d)); pd = d; return;
      }
      if (!down) return;
      this.yaw -= (e.clientX - px) * 0.008; this.pitch = Math.max(-0.35, Math.min(0.9, this.pitch + (e.clientY - py) * 0.005));
      px = e.clientX; py = e.clientY; this._touched = performance.now(); this.kick();
    });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pd = 0; if (!pts.size) down = false; };
    c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up);
    c.addEventListener("wheel", e => { e.preventDefault(); this.zoom = Math.min(1.6, Math.max(0.6, this.zoom * (1 + Math.sign(e.deltaY) * 0.08))); this.kick(); }, { passive: false });
  }
  resetView() { this.yaw = 0; this.pitch = 0; this.zoom = 1; this.kick(); }

  // ------------------------------------------------ exercise setup
  setExercise(ex) {
    this.ex = ex; this.t = 0;
    while (this.props.children.length) this.props.remove(this.props.children[0]);
    for (const p of [...this.db, this.db2, this.bar, this.barS, this.latbar, this.vhandle, this.cable]) p.visible = false;
    const P = ex.props || [];
    for (const p of P) {
      if (p === "bench") this.props.add(benchFlat());
      else if (p === "benchX") { const b = benchFlat(-0.6, 0.6); b.rotation.y = Math.PI / 2; b.position.z = -0.38; this.props.add(b); }
      else if (p === "benchSide") { const b = benchFlat(-0.75, 0.75); b.position.x = 0.2; this.props.add(b); }
      else if (p === "incline") this.props.add(benchIncline(ex.benchAngle ?? 45));
      else if (p === "upright") this.props.add(benchIncline(8, 0.47, 0.08));
      else if (p === "seat") { const b = benchFlat(-0.3, 0.42, 0.47); this.props.add(b); }
      else if (p === "mat") this.props.add(floorMat());
      else if (p === "lat") this.props.add(latMachine());
      else if (p === "row") this.props.add(cableRow());
      else if (p === "db") this.db.forEach(d => d.visible = true);
      else if (p === "db2") this.db2.visible = true;
      else if (p === "bar") this.bar.visible = true;
      else if (p === "barS") this.barS.visible = true;
      else if (p === "latbar") { this.latbar.visible = true; this.cable.visible = true; this.cableFrom = V(0, 2.25, 0.1); }
      else if (p === "vhandle") { this.vhandle.visible = true; this.cable.visible = true; this.cableFrom = V(0, 0.62, 1.07); }
    }
    this.props.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    // muscles
    for (const [name, list] of Object.entries(this.body.muscles))
      for (const m of list) m.material = ex.primary?.includes(name) ? MUSCLE.primary : ex.secondary?.includes(name) ? MUSCLE.secondary : skin;
    this.resetView();
    this.apply(0);
    this.kick();
  }

  // ------------------------------------------------ animation timeline
  // tempo: [concentric, hold top, eccentric, hold bottom] seconds. frames: [start, ..., end]
  phaseAt(t) {
    const ex = this.ex, tp = ex.tempo || [1.1, 0.35, 1.5, 0.45];
    const T = tp[0] + tp[1] + tp[2] + tp[3]; let x = t % T;
    const ease = u => u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    if (x < tp[0]) return ease(x / tp[0]);
    x -= tp[0]; if (x < tp[1]) return 1;
    x -= tp[1]; if (x < tp[2]) return 1 - ease(x / tp[2]);
    return 0;
  }
  poseAt(u) {
    const F = this.ex.frames; const n = F.length - 1;
    const f = Math.min(n - 1e-6, u * n), i = Math.floor(f), w = f - i;
    return [F[i], F[Math.min(n, i + 1)], w];
  }

  apply(u) {
    const [A, B, w] = this.poseAt(u);
    const b = this.body;
    const get = (k, def) => [A[k] ?? def, B[k] ?? A[k] ?? def];
    // root
    const [p0, p1] = get("p", [0, DIM.hipY, 0]);
    const [r0, r1] = get("r", [0, 0, 0]);
    const p = lerp3(p0, p1, w), r = lerp3(r0, r1, w);
    b.root.position.set(p[0], p[1], p[2]);
    b.root.rotation.set(r[0] * D2R, r[1] * D2R, r[2] * D2R, "YXZ");
    const fk = (obj, k) => { const [a0, a1] = get(k, [0, 0, 0]); const a = lerp3(a0, a1, w); obj.rotation.set(a[0] * D2R, a[1] * D2R, a[2] * D2R, "YXZ"); };
    fk(b.spine, "spine"); fk(b.chest, "chest"); fk(b.neck, "neck"); fk(b.head, "head");
    const [s0, s1] = get("shrug", 0); const sh = lerp(s0, s1, w);
    for (const k of ["L", "R"]) b.arms[k].sh.position.y = DIM.shoulderY + sh;
    b.root.updateMatrixWorld(true);
    // arms
    for (const k of ["L", "R"]) {
      const a0 = A["arm" + k] || A.arms && mirrorArm(A.arms, k), a1 = B["arm" + k] || B.arms && mirrorArm(B.arms, k) || a0;
      this.solveArm(k, a0, a1, w);
    }
    for (const k of ["L", "R"]) {
      const l0 = A["leg" + k] || A.legs && mirrorLeg(A.legs, k) || mirrorLeg(STAND_LEGS, k), l1 = B["leg" + k] || B.legs && mirrorLeg(B.legs, k) || l0;
      this.solveLeg(k, l0, l1, w);
    }
    b.root.updateMatrixWorld(true);
    this.placeProps(lerp(A.grip ?? 0, B.grip ?? A.grip ?? 0, w));
  }

  // convert a point/dir from a named space to world
  toWorld(v, space, isDir) {
    const vv = V(v[0], v[1], v[2]);
    if (!space || space === "world") return vv;
    const o = space === "chest" ? this.body.chest : this.body.root;
    if (isDir) return vv.applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion())).normalize();
    return o.localToWorld(vv);
  }

  // two-bone IK. anchor = shoulder/hip world pos. returns elbow/knee world pos.
  ik(S, T, a, b, pole) {
    const d0 = T.clone().sub(S); let d = d0.length();
    const u = d0.normalize();
    d = Math.min(a + b - 1e-4, Math.max(Math.abs(a - b) + 1e-3, d));
    const ca = (a * a + d * d - b * b) / (2 * a * d);
    const al = Math.acos(Math.min(1, Math.max(-1, ca)));
    const v = pole.clone().sub(u.clone().multiplyScalar(pole.dot(u)));
    if (v.lengthSq() < 1e-8) v.set(0, 0, 1).sub(u.clone().multiplyScalar(u.z));
    v.normalize();
    const E = S.clone().add(u.clone().multiplyScalar(a * Math.cos(al))).add(v.multiplyScalar(a * Math.sin(al)));
    const Tc = S.clone().add(u.multiplyScalar(d));
    return [E, Tc];
  }

  targetFor(spec, anchorW) {
    // returns world target, interpolated outside
    return this.toWorld(spec.t, spec.s);
  }

  solveArm(k, s0, s1, w) {
    const A = this.body.arms[k];
    const S = A.sh.getWorldPosition(V());
    const t0 = this.toWorld(s0.t, s0.s), t1 = this.toWorld(s1.t, s1.s);
    let T;
    if (s0.arc || s1.arc) {               // swing around the shoulder: slerp direction, lerp distance
      const d0 = t0.clone().sub(S), d1 = t1.clone().sub(S);
      const l = lerp(d0.length(), d1.length(), w);
      const q = new THREE.Quaternion().setFromUnitVectors(d0.clone().normalize(), d1.clone().normalize());
      const qq = new THREE.Quaternion().slerp(q, w);
      T = S.clone().add(d0.normalize().applyQuaternion(qq).multiplyScalar(l));
    } else T = t0.clone().lerp(t1, w);
    const pole = this.toWorld(s0.pole || [0, 0, -1], s0.ps || s0.s, true).lerp(this.toWorld(s1.pole || s0.pole || [0, 0, -1], s1.ps || s1.s || s0.s, true), w).normalize();
    const a = DIM.upper, bl = DIM.fore + DIM.grip;
    const [E, Tc] = this.ik(S, T, a, bl, pole);
    const down = E.clone().sub(S).normalize();
    const fdir = Tc.clone().sub(E).normalize();
    // bend plane: from the forearm when the elbow is clearly bent, from the pole when the arm is near straight
    const fp = fdir.clone().sub(down.clone().multiplyScalar(fdir.dot(down)));
    const pp = pole.clone().negate().sub(down.clone().multiplyScalar(-pole.dot(down))).normalize();
    const kb = Math.min(1, Math.max(0, (Math.acos(Math.min(1, fdir.dot(down))) - 0.08) / 0.4));
    const z = fp.lengthSq() > 1e-8 ? fp.normalize().multiplyScalar(kb).add(pp.multiplyScalar(1 - kb)) : pp;
    z.normalize();
    const y = down.clone().negate();
    const x = new THREE.Vector3().crossVectors(y, z).normalize();
    setWorldQuat(A.upper, basisQuat(x, y, z.clone().crossVectors(x, y)));
    A.upper.updateMatrixWorld(true);
    const y2 = fdir.clone().negate(); const z2 = new THREE.Vector3().crossVectors(x, y2).normalize();
    const tw = lerp(s0.tw ?? 0, s1.tw ?? s0.tw ?? 0, w) * D2R;
    const qf = basisQuat(x, y2, z2);
    qf.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), A.s * tw));
    setWorldQuat(A.fore, qf);
    A.fore.updateMatrixWorld(true);
    A.grip = Tc; A.gripDir = fdir;
  }

  solveLeg(k, s0, s1, w) {
    const L = this.body.legs[k];
    const H = L.hip.getWorldPosition(V());
    const t0 = this.toWorld(s0.t, s0.s), t1 = this.toWorld(s1.t, s1.s);
    let T;
    if (s0.arc || s1.arc) {
      const d0 = t0.clone().sub(H), d1 = t1.clone().sub(H);
      const l = lerp(d0.length(), d1.length(), w);
      const q = new THREE.Quaternion().setFromUnitVectors(d0.clone().normalize(), d1.clone().normalize());
      T = H.clone().add(d0.normalize().applyQuaternion(new THREE.Quaternion().slerp(q, w)).multiplyScalar(l));
    } else T = t0.clone().lerp(t1, w);
    const pole = this.toWorld(s0.pole || [0, 0, 1], s0.ps || s0.s, true).lerp(this.toWorld(s1.pole || s0.pole || [0, 0, 1], s1.ps || s1.s || s0.s, true), w).normalize();
    const [K, Tc] = this.ik(H, T, DIM.thigh, DIM.shin, pole);
    const down = K.clone().sub(H).normalize(), sdir = Tc.clone().sub(K).normalize();
    const back = sdir.clone().sub(down.clone().multiplyScalar(sdir.dot(down)));
    const pp = pole.clone().sub(down.clone().multiplyScalar(pole.dot(down))).normalize();
    const kb = Math.min(1, Math.max(0, (Math.acos(Math.min(1, sdir.dot(down))) - 0.08) / 0.4));
    const z = back.lengthSq() > 1e-8 ? back.normalize().negate().multiplyScalar(kb).add(pp.multiplyScalar(1 - kb)) : pp;
    z.normalize();
    const y = down.clone().negate(), x = new THREE.Vector3().crossVectors(y, z).normalize();
    setWorldQuat(L.thigh, basisQuat(x, y, new THREE.Vector3().crossVectors(x, y)));
    L.thigh.updateMatrixWorld(true);
    const y2 = sdir.clone().negate(), z2 = new THREE.Vector3().crossVectors(x, y2).normalize();
    setWorldQuat(L.shin, basisQuat(x, y2, z2));
    // foot
    setWorldPos(L.ankle, Tc);
    let fd;
    const f0 = s0.foot || {}, f1 = s1.foot || f0;
    if ((f0.rel ?? null) !== null) {        // relative to shin: angle between shin(down) and foot
      const ang = lerp(f0.rel, f1.rel ?? f0.rel, w) * D2R;
      fd = sdir.clone().multiplyScalar(Math.cos(ang)).add(z2.clone().multiplyScalar(Math.sin(ang))).normalize();
    } else {
      const rootYaw = this.body.root.rotation.y;
      const yaw = rootYaw + L.s * lerp(f0.out ?? 8, f1.out ?? f0.out ?? 8, w) * D2R;
      const pitch = lerp(f0.pitch ?? 0, f1.pitch ?? f0.pitch ?? 0, w) * D2R;
      fd = V(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    }
    let fx = new THREE.Vector3().crossVectors(V(0, 1, 0), fd);
    if (fx.lengthSq() < 1e-4) fx = x.clone();
    fx.normalize(); if (fx.dot(x) < 0 && Math.abs(fd.y) > 0.7) fx.negate();
    const fy = new THREE.Vector3().crossVectors(fd, fx).normalize();
    setWorldQuat(L.ankle, basisQuat(fx, fy, fd));
  }

  placeProps(gripMode) {
    const { L, R } = this.body.arms;
    const gl = L.grip, gr = R.grip;
    if (this.db[0].visible) {
      for (const [d, A] of [[this.db[0], L], [this.db[1], R]]) {
        A.hand.getWorldPosition(d.position);
        d.position.copy(A.grip);
        A.hand.getWorldQuaternion(d.quaternion);
      }
    }
    if (this.bar.visible || this.barS.visible || this.latbar.visible || this.vhandle.visible) {
      const mid = gl.clone().add(gr).multiplyScalar(0.5);
      const ax = gl.clone().sub(gr).normalize();
      const fw = L.gripDir.clone().add(R.gripDir).normalize();
      const up = new THREE.Vector3().crossVectors(fw, ax).normalize();
      const z = new THREE.Vector3().crossVectors(ax, up).normalize();
      const q = basisQuat(ax, up, z);
      for (const o of [this.bar, this.barS, this.latbar]) if (o.visible) { o.position.copy(mid); o.quaternion.copy(q); }
      if (this.vhandle.visible) {
        this.vhandle.position.copy(mid);
        // handle grips vertical, stem pointing to the cable
        const toC = this.cableFrom.clone().sub(mid).normalize();
        const side = new THREE.Vector3().crossVectors(V(0, 1, 0), toC).normalize();
        const yy = new THREE.Vector3().crossVectors(toC, side).normalize();
        this.vhandle.quaternion.copy(basisQuat(side, yy, toC));
      }
      if (this.cable.visible) {
        const a = this.cableFrom, bpt = this.latbar.visible ? mid.clone().add(up.clone().multiplyScalar(0.01)) : mid.clone().add(this.cableFrom.clone().sub(mid).normalize().multiplyScalar(0.13));
        const pos = this.cable.geometry.attributes.position; pos.setXYZ(0, a.x, a.y, a.z); pos.setXYZ(1, bpt.x, bpt.y, bpt.z); pos.needsUpdate = true;
      }
    }
    if (this.db2.visible) {
      // one dumbbell held by both hands, standing along the forearms
      const mid = gl.clone().add(gr).multiplyScalar(0.5);
      const dir = this.ex.db2Up ? V(0, 1, 0).applyQuaternion(this.body.chest.getWorldQuaternion(new THREE.Quaternion())) : L.gripDir.clone().add(R.gripDir).normalize();
      this.db2.position.copy(mid.add(dir.clone().multiplyScalar(0.1)));
      this.db2.quaternion.setFromUnitVectors(V(1, 0, 0), dir);
    }
  }

  // ------------------------------------------------ camera + render
  frameCamera() {
    const ex = this.ex || {}; const c = ex.cam || {};
    const az = (c.az ?? 30) * D2R + this.yaw, el = (c.el ?? 8) * D2R + this.pitch;
    const tgt = V(...(c.target || [0, 0.9, 0]));
    const dist = (c.dist ?? 4.2) * 1.18 * this.zoom;
    const asp = this.camera.aspect; const k = asp < 0.75 ? 0.75 / asp : 1;  // fit tall phone canvases
    const R = dist * Math.min(1.5, k);
    this.camera.position.set(tgt.x + R * Math.sin(az) * Math.cos(el), tgt.y + R * Math.sin(el), tgt.z + R * Math.cos(az) * Math.cos(el));
    this.camera.lookAt(tgt);
  }
  resize() {
    const c = this.canvas, w = c.clientWidth | 0, h = c.clientHeight | 0;
    if (!w || !h) return;
    if (c.width !== Math.round(w * this.renderer.getPixelRatio()) || c.height !== Math.round(h * this.renderer.getPixelRatio())) {
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    }
  }
  renderFrame() {
    if (!this.ex) return;
    this.resize();
    this.apply(this.phaseAt(this.t));
    const rp = this.body.root.position; this.blob.position.x = rp.x; this.blob.position.z = rp.z;
    this.frameCamera();
    this.renderer.render(this.scene, this.camera);
  }
  _loop(ts) {
    if (!this.running) return;
    const dt = Math.min(0.05, (ts - (this._last || ts)) / 1000); this._last = ts;
    if (this.playing) this.t += dt * this.speed;
    this.renderFrame();
    this._raf = requestAnimationFrame(this._loop);
  }
  start() { if (this.running) return; this.running = true; this._last = 0; this._raf = requestAnimationFrame(this._loop); }
  stop() { this.running = false; cancelAnimationFrame(this._raf); }
  kick() { if (!this.running) this.renderFrame(); }
  setTime(t) { this.t = t; this.renderFrame(); }
}

// ---------------------------------------------------------------- default stances
export const STAND_LEGS = { t: [0.115, 0.08, 0.03], s: "world", pole: [0.1, 0, 1], foot: { out: 8 } };
function mirrorArm(a, k) {
  if (k === "L") return a;
  const m = { ...a, t: [-a.t[0], a.t[1], a.t[2]] };
  if (a.pole) m.pole = [-a.pole[0], a.pole[1], a.pole[2]];
  return m;
}
function mirrorLeg(l, k) {
  if (k === "L") return l;
  const m = { ...l, t: [-l.t[0], l.t[1], l.t[2]] };
  if (l.pole) m.pole = [-l.pole[0], l.pole[1], l.pole[2]];
  return m;
}

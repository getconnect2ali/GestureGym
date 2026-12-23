// Gym Tracker 3D trainer: a white studio mannequin with a small FK + two-bone IK rig,
// gym props, target-muscle highlights and smooth rep animation. Built only from three.js primitives.
import * as THREE from "./lib/three.module.min.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const D2R = Math.PI / 180;

// ---------------------------------------------------------------- materials
const skin = new THREE.MeshStandardMaterial({ color: 0xeeede8, roughness: 0.42, metalness: 0.0, envMapIntensity: 0.55 });
const cloth = new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.85, envMapIntensity: 0.3 });
const iron = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.32, metalness: 0.6 });
const steel = new THREE.MeshStandardMaterial({ color: 0xc4c7cd, roughness: 0.22, metalness: 0.95 });
const pad = new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.7 });
const frame = new THREE.MeshStandardMaterial({ color: 0x3a3d44, roughness: 0.4, metalness: 0.7 });
const mat = new THREE.MeshStandardMaterial({ color: 0x1f3b2a, roughness: 0.9 });

// Working-muscle material: warm colour + emissive "pump" + a fresnel rim, all driven by uPump (0..1) each frame.
const PUMP = { value: 0 };
function muscleMat(color, emissive, base, rim) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.45, emissive, emissiveIntensity: base, envMapIntensity: 0.4 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uPump = PUMP; sh.uniforms.uRim = { value: rim }; sh.uniforms.uRimCol = { value: new THREE.Color(emissive) };
    sh.fragmentShader = "uniform float uPump; uniform float uRim; uniform vec3 uRimCol;\n" + sh.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
       float fres = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 2.2);
       totalEmissiveRadiance *= (0.65 + 1.5 * uPump);
       totalEmissiveRadiance += uRimCol * fres * uRim * (0.55 + 1.2 * uPump);`);
  };
  return m;
}
const MUSCLE = {
  primary: muscleMat(0xff7a4a, 0xff3d12, 0.42, 1.6),
  secondary: muscleMat(0xffbe5c, 0xff8c00, 0.18, 0.7),
};
// soft additive glow shell around primary muscles (fake bloom)
const glowMat = new THREE.ShaderMaterial({
  uniforms: { uPump: PUMP, uCol: { value: new THREE.Color(0xff5a1f) } },
  vertexShader: `varying vec3 vN; varying vec3 vV;
    void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform float uPump; uniform vec3 uCol; varying vec3 vN; varying vec3 vV;
    void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); float a = pow(f, 1.4) * (0.22 + 0.6 * uPump);
      gl_FragColor = vec4(uCol * a, a); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
});

// ---------------------------------------------------------------- geometry helpers
// Smooth lathe "limb" hanging down from its joint (y=0) to y=-len. radii: samples along the length.
function limbGeo(len, radii, seg = 22) {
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
function trunkGeo(h, radii, seg = 32) {
  const curve = new THREE.SplineCurve(radii.map((r, i) => new THREE.Vector2(r, h * i / (radii.length - 1))));
  const pts = curve.getPoints(34);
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
const SPH = new THREE.SphereGeometry(1, 28, 20);
const SPHs = new THREE.SphereGeometry(1, 14, 10);
const CAP = new THREE.CapsuleGeometry(1, 1, 6, 12);   // radius 1, length 1, along y
const group = (parent, pos) => { const g = new THREE.Group(); if (pos) g.position.copy(pos); parent.add(g); return g; };

// ---------------------------------------------------------------- body dimensions
export const DIM = {
  hipY: 0.98, spine: 0.05, abdomen: 0.17, chest: 0.29,
  shoulderX: 0.182, shoulderY: 0.235, upper: 0.285, fore: 0.255, grip: 0.075,
  hipX: 0.09, hipDrop: 0.06, thigh: 0.43, shin: 0.42,
};

// ---------------------------------------------------------------- the mannequin
function buildBody() {
  const muscles = {}; // name -> [meshes]
  const M = (name, geo, parent, pos, scale, rot) => {
    const o = mesh(geo, skin, parent, pos, scale, rot); o.userData.base = o.scale.clone();
    (muscles[name] = muscles[name] || []).push(o); return o;
  };
  const S = (geo, parent, pos, scale, rot) => mesh(geo, skin, parent, pos, scale, rot);
  const root = new THREE.Group();          // pelvis
  // shorts / pelvis
  mesh(trunkGeo(0.2, [0.114, 0.15, 0.156, 0.144, 0.126]), cloth, root, V(0, -0.13, 0), V(1, 1, 0.74));
  const wb = mesh(new THREE.TorusGeometry(0.126, 0.009, 8, 40), new THREE.MeshStandardMaterial({ color: 0x3a3e45, roughness: 0.6 }), root, V(0, 0.068, 0), V(1, 0.74, 1), [Math.PI / 2, 0, 0]); // waistband
  M("glutes", SPH, root, V(0.064, -0.075, -0.07), V(0.078, 0.086, 0.056)).userData.def = cloth;
  M("glutes", SPH, root, V(-0.064, -0.075, -0.07), V(0.078, 0.086, 0.056)).userData.def = cloth;
  const spine = group(root, V(0, DIM.spine, 0));
  mesh(trunkGeo(DIM.abdomen + 0.03, [0.124, 0.12, 0.122, 0.128]), skin, spine, V(0, -0.02, 0), V(1, 1, 0.68));
  // six-pack: 3 rows, with a little gap down the middle
  for (let r = 0; r < 3; r++) for (const sx of [-1, 1])
    M("abs", SPH, spine, V(sx * 0.029, 0.032 + r * 0.049, 0.068), V(0.027, 0.023, 0.01));
  for (const sx of [-1, 1]) {
    M("obliques", SPH, spine, V(sx * 0.088, 0.07, 0.034), V(0.022, 0.072, 0.03), [0, 0, sx * 0.12]);
    M("lowerback", SPH, spine, V(sx * 0.03, 0.08, -0.068), V(0.026, 0.085, 0.02));
  }
  const chest = group(spine, V(0, DIM.abdomen, 0));
  mesh(trunkGeo(DIM.chest, [0.13, 0.142, 0.16, 0.176, 0.184, 0.164, 0.07]), skin, chest, V(0, -0.012, 0), V(1, 1, 0.64));
  for (const sx of [-1, 1]) {
    // pecs: a big fan + the lower edge
    M("chest", SPH, chest, V(sx * 0.064, 0.18, 0.082), V(0.074, 0.058, 0.036), [0, sx * 0.22, -sx * 0.16]);
    M("chest", SPH, chest, V(sx * 0.07, 0.153, 0.086), V(0.06, 0.03, 0.028), [0, sx * 0.25, -sx * 0.05]);
    M("lats", SPH, chest, V(sx * 0.118, 0.1, -0.035), V(0.052, 0.12, 0.06), [0, 0, sx * 0.25]);
    M("upperback", SPH, chest, V(sx * 0.058, 0.17, -0.074), V(0.058, 0.072, 0.03));
    M("traps", SPH, chest, V(sx * 0.066, 0.264, -0.022), V(0.074, 0.036, 0.046), [0, 0, -sx * 0.38]);
    M("traps", SPH, chest, V(sx * 0.03, 0.215, -0.07), V(0.04, 0.07, 0.024));
  }
  const neck = group(chest, V(0, DIM.chest - 0.01, 0));
  mesh(limbGeo(0.1, [0.046, 0.05]), skin, neck, V(0, 0.1, 0.0));
  const head = group(neck, V(0, 0.1, 0.01));
  S(SPH, head, V(0, 0.072, 0.006), V(0.083, 0.106, 0.094));                 // skull
  S(SPH, head, V(0, 0.022, 0.014), V(0.058, 0.058, 0.064));                  // jaw
  for (const sx of [-1, 1]) {
    S(SPHs, head, V(sx * 0.082, 0.066, -0.004), V(0.012, 0.026, 0.018));    // ears
  }

  const arms = {}, legs = {};
  for (const s of [1, -1]) {
    const k = s > 0 ? "L" : "R";
    const sh = group(chest, V(s * DIM.shoulderX, DIM.shoulderY, 0));
    const upper = group(sh);
    mesh(limbGeo(DIM.upper, [0.05, 0.049, 0.045, 0.039, 0.036]), skin, upper);
    M("shoulders", SPH, upper, V(s * 0.01, -0.045, 0), V(0.058, 0.084, 0.06));                 // deltoid cap
    M("shoulders", SPH, upper, V(s * 0.016, -0.08, 0.004), V(0.032, 0.05, 0.036));             // side head
    M("biceps", SPH, upper, V(s * 0.008, -0.145, 0.026), V(0.026, 0.08, 0.028));               // long head
    M("biceps", SPH, upper, V(-s * 0.01, -0.15, 0.024), V(0.022, 0.07, 0.025));                // short head
    M("triceps", SPH, upper, V(s * 0.012, -0.12, -0.024), V(0.03, 0.085, 0.03));               // lateral head
    M("triceps", SPH, upper, V(-s * 0.008, -0.16, -0.026), V(0.026, 0.08, 0.028));             // long head
    const elbow = group(upper, V(0, -DIM.upper, 0));
    S(SPHs, elbow, V(0, 0, -0.012), V(0.032, 0.03, 0.03));
    const fore = group(elbow);
    mesh(limbGeo(DIM.fore, [0.036, 0.041, 0.035, 0.028, 0.025]), skin, fore);
    M("forearms", SPH, fore, V(s * 0.012, -0.07, 0.01), V(0.026, 0.075, 0.03));                // brachioradialis
    M("forearms", SPH, fore, V(-s * 0.012, -0.08, 0.004), V(0.024, 0.07, 0.026));              // flexors
    const hand = group(fore, V(0, -DIM.fore, 0));
    S(SPH, hand, V(0, -0.042, 0.004), V(0.038, 0.048, 0.02));                                   // palm
    for (let f = 0; f < 4; f++) {                                                                // curled fingers
      const fx = (f - 1.5) * 0.019;
      S(CAP, hand, V(fx, -0.083, 0.016), V(0.0095, 0.022, 0.0095), [1.15, 0, 0]);
      S(SPHs, hand, V(fx, -0.075, 0.036), V(0.0098, 0.01, 0.0098));
    }
    S(CAP, hand, V(s * 0.03, -0.05, 0.022), V(0.01, 0.024, 0.01), [0.6, 0, s * 0.5]);            // thumb
    arms[k] = { s, sh, upper, elbow, fore, hand };

    const hip = group(root, V(s * DIM.hipX, -DIM.hipDrop, 0));
    const thigh = group(hip);
    mesh(limbGeo(DIM.thigh, [0.084, 0.08, 0.07, 0.058, 0.048]), skin, thigh);
    mesh(limbGeo(0.17, [0.094, 0.092, 0.088]), cloth, thigh, V(0, 0.01, 0));   // shorts leg
    M("quads", SPH, thigh, V(0, -0.21, 0.04), V(0.036, 0.13, 0.034));                            // rectus femoris
    M("quads", SPH, thigh, V(s * 0.034, -0.24, 0.022), V(0.036, 0.13, 0.04));                    // vastus lateralis
    M("quads", SPH, thigh, V(-s * 0.03, -0.34, 0.03), V(0.034, 0.06, 0.032));                    // teardrop
    M("hamstrings", SPH, thigh, V(s * 0.016, -0.23, -0.034), V(0.034, 0.13, 0.036));
    M("hamstrings", SPH, thigh, V(-s * 0.018, -0.24, -0.03), V(0.032, 0.12, 0.034));
    M("glutes", SPH, thigh, V(-s * 0.04, -0.1, 0.0), V(0.026, 0.07, 0.034)).userData.def = cloth;     // adductors (inner thigh)
    const knee = group(thigh, V(0, -DIM.thigh, 0));
    S(SPHs, knee, V(0, 0.01, 0.042), V(0.026, 0.03, 0.016));                                     // kneecap
    const shin = group(knee);
    mesh(limbGeo(DIM.shin, [0.049, 0.052, 0.044, 0.033, 0.03]), skin, shin);
    M("calves", SPH, shin, V(s * 0.014, -0.11, -0.024), V(0.028, 0.085, 0.032));                 // gastrocnemius lateral
    M("calves", SPH, shin, V(-s * 0.012, -0.12, -0.026), V(0.03, 0.09, 0.034));                  // medial
    S(SPH, shin, V(s * 0.012, -0.14, 0.03), V(0.018, 0.1, 0.018));                               // tibialis
    const ankle = group(root); // foot is oriented in world space, so parent to root and solve later
    S(SPH, ankle, V(0, -0.046, 0.05), V(0.042, 0.033, 0.11));
    S(SPH, ankle, V(0, -0.052, 0.14), V(0.04, 0.022, 0.04));                                      // toes
    S(SPH, ankle, V(0, -0.04, -0.008), V(0.034, 0.04, 0.048));                                   // heel
    for (const sx of [-1, 1]) S(SPHs, ankle, V(sx * 0.03, -0.006, 0.0), V(0.01, 0.012, 0.012));  // ankle bones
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
  box(g, 0.5, 0.04, 0.8, pad, V(0, 0.02, 0.3));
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
  // classic lat pulldown bar: straight middle, smooth bends, grips on the angled ends
  const g = new THREE.Group();
  const pts = [[-0.6, -0.105], [-0.5, -0.06], [-0.36, 0.0], [-0.26, 0.032], [-0.15, 0.045], [0, 0.047], [0.15, 0.045], [0.26, 0.032], [0.36, 0.0], [0.5, -0.06], [0.6, -0.105]]
    .map(([x, y]) => V(x, y, 0));
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  mesh(new THREE.TubeGeometry(curve, 96, 0.0135, 12, false), steel, g);
  for (const s of [1, -1]) {
    // rubber grip sleeve following the slope around x = ±0.4
    const a = V(s * 0.31, 0.022, 0), b = V(s * 0.5, -0.06, 0);
    const sub = new THREE.CatmullRomCurve3([a, V(s * 0.36, 0.0, 0), V(s * 0.43, -0.027, 0), b], false, "centripetal");
    mesh(new THREE.TubeGeometry(sub, 24, 0.0185, 12, false), iron, g);
    const cap = mesh(new THREE.SphereGeometry(0.015, 12, 8), steel, g, V(s * 0.6, -0.105, 0));
  }
  // centre eyelet for the cable
  const ring = mesh(new THREE.TorusGeometry(0.018, 0.005, 8, 16), steel, g, V(0, 0.07, 0));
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

function gripHandle() {
  const g = new THREE.Group();
  const h = mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.13, 12), iron, g); h.rotation.z = Math.PI / 2;
  return g;
}
function kettlebell() {
  const g = new THREE.Group();
  mesh(new THREE.SphereGeometry(0.1, 24, 18), iron, g, V(0, -0.13, 0));
  const hdl = mesh(new THREE.TorusGeometry(0.06, 0.013, 10, 24, Math.PI), iron, g, V(0, -0.04, 0)); hdl.rotation.z = 0;
  return g;
}
function pullBar() {
  const g = new THREE.Group();
  for (const s of [1, -1]) box(g, 0.08, 2.4, 0.08, frame, V(s * 0.75, 1.2, -0.15));
  const b = mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.6, 12), steel, g, V(0, 2.25, 0)); b.rotation.z = Math.PI / 2;
  for (const s of [1, -1]) box(g, 0.08, 0.08, 0.2, frame, V(s * 0.75, 2.25, -0.06));
  box(g, 1.7, 0.04, 0.6, pad, V(0, 0.02, -0.15));
  return g;
}
function dipBars() {
  const g = new THREE.Group();
  for (const s of [1, -1]) {
    const b = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 12), steel, g, V(s * 0.27, 1.2, 0.05)); b.rotation.x = Math.PI / 2;
    for (const z of [-0.3, 0.4]) box(g, 0.06, 1.2, 0.06, frame, V(s * 0.27, 0.6, z));
  }
  box(g, 0.7, 0.04, 0.9, pad, V(0, 0.02, 0.05));
  return g;
}
function treadmill() {
  const g = new THREE.Group();
  box(g, 0.7, 0.1, 1.7, frame, V(0, 0.06, 0.05));
  box(g, 0.56, 0.02, 1.5, new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.9 }), V(0, 0.115, 0.05));
  for (const s of [1, -1]) { const p = box(g, 0.05, 1.1, 0.05, frame, V(s * 0.33, 0.6, 0.78)); p.rotation.x = -0.15; }
  box(g, 0.72, 0.06, 0.06, steel, V(0, 1.12, 0.68));
  box(g, 0.5, 0.22, 0.08, pad, V(0, 1.25, 0.86), [0.5, 0, 0]);
  return g;
}
function bike() {
  const g = new THREE.Group();
  box(g, 0.5, 0.05, 1.1, frame, V(0, 0.025, 0.1));
  const fw = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.07, 32), iron, g, V(0, 0.36, 0.42)); fw.rotation.z = Math.PI / 2;
  const post = box(g, 0.07, 0.75, 0.07, frame, V(0, 0.48, -0.08)); post.rotation.x = 0.2;
  box(g, 0.2, 0.05, 0.28, pad, V(0, 0.86, -0.12));                       // saddle
  const st = box(g, 0.07, 0.75, 0.07, frame, V(0, 0.65, 0.5)); st.rotation.x = -0.25;
  const hb = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 12), steel, g, V(0, 1.02, 0.52)); hb.rotation.z = Math.PI / 2;
  const crank = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 12), steel, g, V(0, 0.35, 0.28)); crank.rotation.z = Math.PI / 2;
  return g;
}
function rower() {
  const g = new THREE.Group();
  box(g, 0.14, 0.06, 2.2, frame, V(0, 0.22, -0.15));
  for (const z of [-1.2, 0.9]) box(g, 0.5, 0.2, 0.08, frame, V(0, 0.1, z));
  box(g, 0.32, 0.06, 0.36, pad, V(0, 0.28, 0));                          // seat (static marker)
  const fw = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 32), iron, g, V(0, 0.42, 1.0)); fw.rotation.z = Math.PI / 2;
  for (const s of [1, -1]) box(g, 0.14, 0.03, 0.2, pad, V(s * 0.13, 0.32, 0.68), [-0.9, 0, 0]);   // foot plates
  return g;
}
function legPressMachine() {
  const g = new THREE.Group();
  const seat = new THREE.Group(); seat.position.set(0, 0.42, -0.05); seat.rotation.x = 0.0; g.add(seat);
  box(seat, 0.42, 0.06, 0.45, pad, V(0, 0, 0.0));
  const back = new THREE.Group(); back.position.set(0, 0.42, -0.25); back.rotation.x = -0.8; g.add(back);
  box(back, 0.42, 0.75, 0.06, pad, V(0, 0.38, -0.02));
  box(g, 0.5, 0.06, 2.0, frame, V(0, 0.03, 0.4));
  for (const s of [1, -1]) { const r = box(g, 0.06, 0.06, 1.3, steel, V(s * 0.38, 0.85, 0.75)); r.rotation.x = -0.75; }
  box(g, 0.06, 0.42, 0.06, frame, V(0, 0.21, -0.05));
  return g;
}
function seatMachine() {              // upright seat with side frame: chest press, pec deck, leg extension
  const g = new THREE.Group();
  box(g, 0.4, 0.07, 0.42, pad, V(0, 0.45, 0.04));
  box(g, 0.4, 0.75, 0.07, pad, V(0, 0.9, -0.2));
  box(g, 0.07, 0.42, 0.07, frame, V(0, 0.21, 0.02));
  box(g, 0.55, 0.04, 0.7, pad, V(0, 0.02, 0));
  for (const s of [1, -1]) box(g, 0.06, 1.6, 0.06, frame, V(s * 0.42, 0.8, -0.22));
  box(g, 0.9, 0.06, 0.06, frame, V(0, 1.6, -0.22));
  return g;
}
function preacher() {
  const g = new THREE.Group();
  box(g, 0.36, 0.06, 0.32, pad, V(0, 0.62, -0.05));
  box(g, 0.06, 0.62, 0.06, frame, V(0, 0.31, -0.05));
  const p = new THREE.Group(); p.position.set(0, 1.0, 0.28); p.rotation.x = -0.75; g.add(p);
  box(p, 0.5, 0.34, 0.07, pad, V(0, 0, 0));
  box(g, 0.06, 0.95, 0.06, frame, V(0, 0.5, 0.36));
  box(g, 0.5, 0.04, 0.8, frame, V(0, 0.02, 0.15));
  return g;
}
function cableTower(points) {
  const g = new THREE.Group();
  for (const c of points) {
    const [x, y, z] = c;
    box(g, 0.1, 2.3, 0.1, frame, V(x + Math.sign(x || 0.0001) * 0.08 * (x ? 1 : 0), 1.15, z + (x ? 0 : 0.1)));
    const pul = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 18), steel, g, V(x, y, z)); pul.rotation.z = Math.PI / 2;
    box(g, 0.18, 0.5, 0.12, iron, V(x + Math.sign(x || 0.0001) * 0.08 * (x ? 1 : 0), 0.3, z + (x ? 0 : 0.18)));
  }
  return g;
}

// ---------------------------------------------------------------- sculpted skinned body (male / female)
const MUS_IDS = ["chest", "shoulders", "biceps", "triceps", "forearms", "lats", "upperback", "traps", "lowerback", "abs", "obliques", "glutes", "quads", "hamstrings", "calves"];
const MASK = { value: new Float32Array(16) };
const bodyCache = {};
async function fetchBody(url) {
  const r = await fetch(url); if (!r.ok) throw new Error("body " + r.status);
  let buf = await r.arrayBuffer();
  const u8 = new Uint8Array(buf, 0, 2);
  if (u8[0] === 0x1f && u8[1] === 0x8b) {           // gzip (some servers already unzip it for us)
    if (!("DecompressionStream" in window)) throw new Error("no gzip");
    buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  }
  const dv = new DataView(buf), hl = dv.getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hl)));
  const nv = head.nv, al = n => (n + 3) & ~3; let o = 8 + hl;
  const q = new Uint16Array(buf, o, nv * 3); o += al(nv * 6);
  const n8 = new Int8Array(buf, o, nv * 3); o += al(nv * 3);
  const col = new Uint8Array(buf, o, nv * 3); o += al(nv * 3);
  const ji = new Uint8Array(buf, o, nv * 4); o += nv * 4;
  const jw = new Uint8Array(buf, o, nv * 4); o += nv * 4;
  const MC = head.muscle2 ? 4 : 2, mu = new Uint8Array(buf, o, nv * MC); o += al(nv * MC);
  const idx = new Uint32Array(buf, o, head.ni); o += head.ni * 4;
  const morphs = [];
  if (head.morph) {                                   // open-hand shapes (left, right), relative to the gripping hands
    const mr = head.morph.range / 32767;
    for (let k = 0; k < (head.morph.names || ["open"]).length; k++) {
      const mq = new Int16Array(buf, o, nv * 3), md = new Float32Array(nv * 3);
      for (let i = 0; i < nv * 3; i++) md[i] = mq[i] * mr;
      morphs.push(new THREE.BufferAttribute(md, 3)); o += al(nv * 6);
    }
  }
  const pos = new Float32Array(nv * 3), lo = head.lo, sz = head.hi.map((h, k) => h - lo[k]);
  for (let i = 0; i < nv * 3; i++) { const k = i % 3; pos[i] = lo[k] + q[i] / 65535 * sz[k]; }
  const mus = new Float32Array(nv * 4);
  for (let i = 0; i < nv; i++) {
    mus[i * 4] = mu[i * MC]; mus[i * 4 + 1] = mu[i * MC + 1] / 255;
    if (MC === 4) { mus[i * 4 + 2] = mu[i * 4 + 2]; mus[i * 4 + 3] = mu[i * 4 + 3] / 255; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(n8, 3, true));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3, true));
  g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(Uint16Array.from(ji), 4));
  g.setAttribute("skinWeight", new THREE.BufferAttribute(jw, 4, true));
  g.setAttribute("muscle", new THREE.BufferAttribute(mus, 4));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  if (morphs.length) { g.morphAttributes.position = morphs; g.morphTargetsRelative = true; }
  const clothF = new Float32Array(nv * 4);
  if (head.cloth) { const cq = new Int16Array(buf, o, nv * 4), sc = head.cloth.scale; for (let i = 0; i < nv * 4; i++) clothF[i] = cq[i] * sc; o += al(nv * 8); }
  else for (let i = 0; i < nv; i++) { clothF[i * 4] = -1; clothF[i * 4 + 1] = -1; }
  g.setAttribute("cloth", new THREE.BufferAttribute(clothF, 4));
  g.computeBoundingSphere();
  return { g, head };
}
const FEMALE = { value: 0 }, BRA = { value: new THREE.Vector2(1.435, 1.23) };
function bodyMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0, envMapIntensity: 0.6 });
  m.extensions = { derivatives: true };
  m.onBeforeCompile = sh => {
    sh.uniforms.uMask = MASK; sh.uniforms.uPump = PUMP; sh.uniforms.uFemale = FEMALE; sh.uniforms.uBra = BRA;
    sh.vertexShader = "attribute vec4 muscle;\nattribute vec4 cloth;\nuniform float uMask[16];\nuniform float uPump;\nvarying float vMus;\nvarying float vPri;\nvarying vec4 vCloth;\nvarying vec3 vBind;\n" +
      sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        float mk = uMask[int(muscle.x + 0.5)], mk2 = uMask[int(muscle.z + 0.5)];
        float a1 = muscle.y * step(0.01, mk), a2 = muscle.w * step(0.01, mk2);
        vMus = clamp(a1 + a2, 0.0, 1.0); vPri = (a1 * mk + a2 * mk2) / max(a1 + a2, 1e-3);
        vCloth = cloth; vBind = position;
        transformed += objectNormal * vMus * step(0.75, vPri) * uPump * 0.0045 * (1.0 - step(0.0, max(cloth.x, cloth.y)) * 0.6);`);
    sh.fragmentShader = "uniform float uPump;\nuniform vec2 uBra;\nuniform float uFemale;\nvarying float vMus;\nvarying float vPri;\nvarying vec4 vCloth;\nvarying vec3 vBind;\n" +
      `float gLine(float d, float w) { float a = fwidth(d) + 1e-5; return 1.0 - smoothstep(w - a, w + a, abs(d)); }
       float gFade(float ph) { return clamp(1.0 - fwidth(ph) * 0.35, 0.0, 1.0); }
       float gHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
       float gNoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
         return mix(mix(mix(gHash(i), gHash(i + vec3(1,0,0)), f.x), mix(gHash(i + vec3(0,1,0)), gHash(i + vec3(1,1,0)), f.x), f.y),
                    mix(mix(gHash(i + vec3(0,0,1)), gHash(i + vec3(1,0,1)), f.x), mix(gHash(i + vec3(0,1,1)), gHash(i + vec3(1,1,1)), f.x), f.y), f.z); }\n` +
      sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
        // ---------------- garments (drawn from signed-distance fields baked on the body)
        float aaB = fwidth(vCloth.x) + 1e-5, aaT = fwidth(vCloth.y) + 1e-5;
        // sports bra: drawn analytically from the bind-pose position (perfectly smooth edges)
        float bx = abs(vBind.x), by = vBind.y, bz = vBind.z, shY = uBra.x, yb = uBra.y;
        float frontW = smoothstep(-0.03, 0.0, bz);
        float scoop = shY - 0.06 - 0.04 * clamp(1.0 - (vBind.x / 0.085) * (vBind.x / 0.085), 0.0, 1.0);
        float topY = mix(shY - 0.075, scoop, frontW);
        float dcore = min(min(by - yb, topY - by), 0.19 - bx);
        float sc = 0.082 + 0.012 * clamp((by - (shY - 0.06)) / 0.1, 0.0, 1.0);
        float so = min(min(0.0135 - abs(bx - sc), by - yb), shY + 0.1 - by);
        float kk = 0.012, hh = clamp(0.5 + 0.5 * (so - dcore) / kk, 0.0, 1.0);
        float dT = mix(dcore, so, hh) + kk * hh * (1.0 - hh);
        dT = min(dT, vCloth.y + 0.02);          // baked field keeps it off the arms and head
        aaT = fwidth(dT) + 1e-5;
        float inB = smoothstep(-aaB, aaB, vCloth.x), inT = smoothstep(-aaT, aaT, dT) * uFemale;
        float cl = max(inB, inT);
        float zc = inT > 0.5 ? by - yb : vCloth.z;
        // knit: fine diagonal interlock + soft vertical ribs, faded out where it would shimmer
        float p1 = (vBind.x * 0.8 + vBind.z * 0.6 + vBind.y * 0.9) * 2600.0, p2 = (vBind.x * 0.8 + vBind.z * 0.6 - vBind.y * 0.9) * 2600.0;
        float p3 = (vBind.x * 0.75 + vBind.z * 0.66) * 1500.0;
        float knit = (sin(p1) * sin(p2)) * 0.5 * gFade(p1) * gFade(p2) + sin(p3) * 0.35 * gFade(p3);
        float band = (1.0 - smoothstep(0.034 - aaB, 0.034 + aaB, zc)) * step(-0.004, zc) * cl;
        float hem = inB * (1.0 - smoothstep(0.013 - aaB, 0.013 + aaB, vCloth.x)) * step(0.06, zc);
        float bands = max(band, hem);
        float pr = (vBind.x * 0.7 + vBind.z * 0.7) * 2200.0;
        float bandRib = sin(pr) * gFade(pr);
        // stitching: dashed double needle along band edges, hems and seams
        float dash1 = step(0.0, sin((vBind.x * 0.7 + vBind.z * 0.7) * 900.0)), dash2 = step(0.0, sin(vBind.y * 900.0 + vBind.x * 300.0));
        float st = 0.0;
        st = max(st, (gLine(zc - 0.0375, 0.0005) + gLine(zc - 0.0415, 0.0005)) * cl * dash1);
        st = max(st, (gLine(vCloth.x - 0.0165, 0.0005) + gLine(vCloth.x - 0.0205, 0.0005)) * inB * step(0.06, zc) * dash1);
        st = max(st, (gLine(vCloth.w - 0.0035, 0.00045) + gLine(vCloth.w + 0.0035, 0.00045)) * inB * step(0.04, zc) * dash2);
        float seamGroove = gLine(vCloth.w, 0.0012) * inB * step(0.04, zc);
        // palette
        vec3 baseC = mix(vec3(0.075, 0.08, 0.09), vec3(0.09, 0.095, 0.11), uFemale);
        vec3 bandC = vec3(0.035, 0.037, 0.042);
        vec3 lime = vec3(0.62, 0.86, 0.12);
        float panel = uFemale * inB * step(0.06, zc) * (1.0 - smoothstep(0.016, 0.018, vCloth.w));      // leggings side panel
        float dots = panel * step(0.55, sin(vBind.y * 2400.0) * sin((vBind.x * 0.7 + vBind.z * 0.7) * 2400.0)) * gFade(vBind.y * 2400.0);
        vec3 fab = baseC * (1.0 + 0.10 * knit);
        fab = mix(fab, vec3(0.055, 0.058, 0.066), panel);
        fab = mix(fab, bandC * (1.0 + 0.12 * bandRib), bands);
        // brand stripe in the waistband / underband, trim at the bra neckline
        float stripe = gLine(zc - 0.017, 0.0016) * band;
        float trim = uFemale * inT * gLine(dT - 0.0055, 0.0011) * smoothstep(0.045, 0.06, zc);
        fab = mix(fab, lime, max(stripe, trim) * 0.9);
        fab = mix(fab, vec3(0.22, 0.23, 0.25), st * 0.85);
        fab *= 1.0 - 0.5 * seamGroove;
        fab *= 1.0 - 0.6 * dots;
        float cav = clamp(dot(vColor.rgb, vec3(0.333)) / 0.92, 0.6, 1.05);
        diffuseColor.rgb = mix(diffuseColor.rgb, fab * cav, cl);
        // skin: fine pores + soft unevenness (procedural, so it stays sharp at any zoom)
        float sk1 = gNoise(vBind * 1400.0), sk2 = gNoise(vBind * 380.0);
        float skinFade = clamp(1.0 - fwidth(vBind.x * 1400.0) * 0.5, 0.0, 1.0);
        float skinH = (sk1 - 0.5) * 0.00003 * skinFade + (sk2 - 0.5) * 0.00005;
        diffuseColor.rgb *= 1.0 + (1.0 - cl) * (sk2 - 0.5) * 0.035;
        float hgt = (1.0 - cl) * skinH + cl * (knit * 0.00012 + bands * bandRib * 0.00018 - st * 0.00025 - seamGroove * 0.0004 - dots * 0.00015);
        // ---------------- muscle highlight
        vec3 mcol = vPri > 0.75 ? vec3(0.92, 0.17, 0.06) : vec3(1.0, 0.56, 0.14);
        diffuseColor.rgb = mix(diffuseColor.rgb, mcol, smoothstep(0.05, 0.6, vMus) * (vPri > 0.75 ? 0.72 : 0.5) * (1.0 - 0.8 * cl));`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor * (0.92 + 0.16 * sk1), 0.78 - 0.18 * max(stripe, trim) - 0.1 * bands, cl);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {
          vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
          float dhx = dFdx(hgt), dhy = dFdy(hgt);
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
          float det = dot(dpx, r1);
          vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
          normal = normalize(abs(det) * normal - grad);
        }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float fr = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 2.0);
        totalEmissiveRadiance += vec3(0.05, 0.055, 0.06) * fr * cl;                      // soft fabric sheen
        vec3 gcol = vPri > 0.75 ? vec3(1.0, 0.25, 0.05) : vec3(1.0, 0.55, 0.0);
        float gi = vMus * (vPri > 0.75 ? 1.0 : 0.45) * (1.0 - 0.85 * cl);
        totalEmissiveRadiance += gcol * gi * (0.3 + 0.8 * uPump) + gcol * fr * gi * (0.8 + 1.6 * uPump);`);
  };
  return m;
}

// soft studio reflections: a gradient dome with two softboxes, prefiltered once
function studioEnv(renderer) {
  const es = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 top = vec3(0.55,0.58,0.56); vec3 mid = vec3(0.16,0.22,0.17); vec3 bot = vec3(0.03,0.05,0.035); gl_FragColor = vec4(h > 0.0 ? mix(mid, top, h) : mix(mid, bot, -h), 1.0); }",
  }));
  es.add(dome);
  const box = (w, h, pos, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.copy(pos); m.lookAt(0, 0, 0); es.add(m); };
  box(6, 4, V(4, 6, 5), 0xffffff);
  box(3, 6, V(-6, 3, -4), 0xcfffb8);
  const pm = new THREE.PMREMGenerator(renderer);
  const t = pm.fromScene(es, 0.04).texture; pm.dispose();
  return t;
}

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
    sc.environment = studioEnv(r);
    sc.add(new THREE.HemisphereLight(0xffffff, 0x1d2b20, 0.55));
    const key = new THREE.DirectionalLight(0xffffff, 2.1);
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
    this.gender = "m"; this.skinned = null;
    this.ready = this.setGender(window.__gymGender || "m").catch(e => { console.warn("Gym Tracker: sculpted body unavailable, using the simple one.", e); });
    this.props = new THREE.Group(); sc.add(this.props);
    this.db = [dumbbellGeo(), dumbbellGeo()];
    this.db2 = dumbbellGeo();
    this.bar = barbell(); this.barS = barbell(1.5, 0.13);
    this.cbar = new THREE.Group(); { const b = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.62, 12), steel, this.cbar); b.rotation.z = Math.PI / 2; } this.latbar = latBar(); this.vhandle = vHandle();
    const cm = new THREE.LineBasicMaterial({ color: 0x111111 });
    this.cable = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(), V(0, 1, 0)]), cm);
    this.cable.frustumCulled = false;
    for (const p of [...this.db, this.db2, this.bar, this.barS, this.cbar, this.latbar, this.vhandle, this.cable]) { p.visible = false; sc.add(p); }
    // dynamic props that follow the hands / feet
    this.grips = [gripHandle(), gripHandle()];
    this.kb = kettlebell();
    this.rope = new THREE.Line(new THREE.BufferGeometry().setFromPoints([...Array(40)].map(() => V())), new THREE.LineBasicMaterial({ color: 0x15171a }));
    this.rope.frustumCulled = false;
    this.plate = new THREE.Group(); box(this.plate, 0.6, 0.5, 0.05, frame, V(0, 0, -0.04));
    this.roller = new THREE.Group(); { const c = mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.42, 20), pad, this.roller); c.rotation.z = Math.PI / 2; }
    this.cables = [0, 1].map(() => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(), V(0, 1, 0)]), cm); l.frustumCulled = false; l.visible = false; sc.add(l); return l; });
    this.extra = [...this.grips, this.kb, this.rope, this.plate, this.roller];
    for (const p of this.extra) { p.visible = false; sc.add(p); }

    this.ex = null; this.t = 0; this.playing = true; this.speed = 1;
    this.yaw = 0; this.pitch = 0; this.zoom = 1; this.auto = 0;
    this._bindOrbit();
    this._last = 0; this._raf = 0; this.running = false;
    this._loop = this._loop.bind(this);
  }

  // ------------------------------------------------ sculpted body
  async setGender(g) {
    g = g === "f" ? "f" : "m"; this.gender = g;
    const url = new URL(`./models/body_${g}.bin.gz`, import.meta.url).href;
    const data = await (bodyCache[g] ||= fetchBody(url));
    if (this.gender !== g) return;
    if (this.skinned) { this.scene.remove(this.skinned); this.skinned = null; }
    const b = this.body;
    if (!this.bones) {
      // one bone per rig joint, parented to the rig so the IK drives the skin directly
      const A = data.head.bind.armA, Bb = data.head.bind.legB, D = DIM;
      const S = D.hipY + D.spine + D.abdomen + D.shoulderY, hipY = D.hipY - D.hipDrop;
      const def = [["root", b.root, [0, D.hipY, 0], 0], ["spine", b.spine, [0, D.hipY + D.spine, 0], 0], ["chest", b.chest, [0, D.hipY + D.spine + D.abdomen, 0], 0],
        ["neck", b.neck, [0, D.hipY + D.spine + D.abdomen + D.chest - 0.01, 0], 0], ["head", b.head, [0, D.hipY + D.spine + D.abdomen + D.chest - 0.01 + 0.1, 0.01], 0]];
      for (const [k, sx] of [["L", 1], ["R", -1]]) {
        const a = sx * A, dx = Math.sin(a), dy = -Math.cos(a);
        const sh = [sx * D.shoulderX, S, 0], el = [sh[0] + dx * D.upper, sh[1] + dy * D.upper, 0], wr = [el[0] + dx * D.fore, el[1] + dy * D.fore, 0];
        def.push(["upper" + k, b.arms[k].upper, sh, a], ["fore" + k, b.arms[k].fore, el, a], ["hand" + k, b.arms[k].hand, wr, a]);
      }
      for (const [k, sx] of [["L", 1], ["R", -1]]) {
        const a = sx * Bb, dx = Math.sin(a), dy = -Math.cos(a);
        const hp = [sx * D.hipX, hipY, 0], kn = [hp[0] + dx * D.thigh, hp[1] + dy * D.thigh, 0], an = [kn[0] + dx * D.shin, kn[1] + dy * D.shin, 0];
        def.push(["thigh" + k, b.legs[k].thigh, hp, a], ["shin" + k, b.legs[k].shin, kn, a], ["foot" + k, b.legs[k].ankle, an, 0]);
      }
      const byName = Object.fromEntries(def.map(d => [d[0], d]));
      // helper bones (elbows, knees, shoulders, hips, wrists) sit at the joint and take half the child's rotation
      const helpers = Object.fromEntries((data.head.helpers || []).map(([h, p, c]) => [h, [p, c]]));
      this.helpers = [];
      this.bones = data.head.bones.map(n => {
        const bn = new THREE.Bone(); bn.name = n;
        if (helpers[n]) { bn.matrixAutoUpdate = false; this.scene.add(bn); this.helpers.push([bn, ...helpers[n]]); }
        else byName[n][1].add(bn);
        return bn;
      });
      const bindOf = n => {
        if (helpers[n]) { const [p, c] = helpers[n]; return [byName[c][2], (byName[p][3] + byName[c][3]) / 2]; }
        return [byName[n][2], byName[n][3]];
      };
      this.boneInv = data.head.bones.map(n => {
        const [p, rz] = bindOf(n);
        return new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), rz), V(1, 1, 1)).invert();
      });
      this.boneByName = Object.fromEntries(this.bones.map(b => [b.name, b]));
    }
    this.gripLocal = data.head.grip || null;
    FEMALE.value = g === "f" ? 1 : 0;
    if (data.head.cloth?.shY) BRA.value.set(data.head.cloth.shY, data.head.cloth.yb);
    const mesh = new THREE.SkinnedMesh(data.g, this.bodyMat ||= bodyMaterial());
    mesh.bind(new THREE.Skeleton(this.bones, this.boneInv), new THREE.Matrix4());
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    this.scene.add(mesh); this.skinned = mesh;
    // hide the simple primitive body
    b.root.traverse(o => { if (o.isMesh) o.visible = false; });
    if (this.ex) { this.setMask(this.ex); this.setGrip(this.ex); }
    this.kick();
  }
  setGrip(ex) {
    const HOLD = ["db", "db2", "bar", "barS", "cbar", "latbar", "vhandle", "grips", "kb", "rope", "plate", "row", "legpress", "seatMachine",
      "preacher", "cableTower", "pullbar", "dipbars", "rower", "bike", "treadmill"];
    const P = ex.props || [];
    const hold = P.some(p => HOLD.includes(p));
    const hL = ex.gripL ?? (P.includes("dbR") && !P.includes("dbL") && !hold ? false : hold || P.includes("dbL"));
    const hR = ex.gripR ?? (P.includes("dbL") && !P.includes("dbR") && !hold ? false : hold || P.includes("dbR"));
    const mi = this.skinned?.morphTargetInfluences;
    if (mi) { mi[0] = hL ? 0 : 1; if (mi.length > 1) mi[1] = hR ? 0 : 1; }
  }
  setMask(ex) {
    MASK.value.fill(0);
    MUS_IDS.forEach((m, i) => { if (ex.primary?.includes(m)) MASK.value[i + 1] = 1; else if (ex.secondary?.includes(m)) MASK.value[i + 1] = 0.5; });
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
    for (const p of [...this.db, this.db2, this.bar, this.barS, this.cbar, this.latbar, this.vhandle, this.cable, ...this.extra]) p.visible = false;
    for (const l of this.cables) l.visible = false;
    if (ex.cable) ex.cable.forEach((c, i) => { if (this.cables[i]) this.cables[i].visible = true; });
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
      else if (p === "dbL") this.db[0].visible = true;
      else if (p === "dbR") this.db[1].visible = true;
      else if (p === "db2") this.db2.visible = true;
      else if (p === "bar") this.bar.visible = true;
      else if (p === "barS") this.barS.visible = true;
      else if (p === "cbar") this.cbar.visible = true;
      else if (p === "latbar") { this.latbar.visible = true; this.cable.visible = true; this.cableFrom = V(0, 2.25, 0.1); }
      else if (p === "vhandle") { this.vhandle.visible = true; this.cable.visible = true; this.cableFrom = V(0, 0.62, 1.07); }
      else if (p === "benchBack") { const b = benchFlat(-0.45, 0.45); b.rotation.y = Math.PI / 2; b.position.z = -0.78; this.props.add(b); }
      else if (p === "benchLong") { this.props.add(benchFlat(-0.62, 0.78)); }
      else if (p === "pullbar") this.props.add(pullBar());
      else if (p === "dipbars") this.props.add(dipBars());
      else if (p === "box") { const b = box(this.props, 0.6, 0.45, 0.5, pad, V(0, 0.225, ex.boxZ ?? 0.32)); }
      else if (p === "wall") { const w = box(this.props, 1.6, 2.2, 0.06, frame, V(0, 1.1, -0.36)); }
      else if (p === "treadmill") this.props.add(treadmill());
      else if (p === "bike") this.props.add(bike());
      else if (p === "rower") this.props.add(rower());
      else if (p === "legpress") this.props.add(legPressMachine());
      else if (p === "seatMachine") this.props.add(seatMachine());
      else if (p === "preacher") this.props.add(preacher());
      else if (p === "cableTower") this.props.add(cableTower(ex.cable || []));
      else if (p === "grips") this.grips.forEach(g => g.visible = true);
      else if (p === "kb") this.kb.visible = true;
      else if (p === "rope") this.rope.visible = true;
      else if (p === "plate") this.plate.visible = true;
      else if (p === "roller") this.roller.visible = true;
    }
    this.props.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    // muscles
    for (const [name, list] of Object.entries(this.body.muscles))
      for (const m of list) {
        const pri = ex.primary?.includes(name);
        m.material = pri ? MUSCLE.primary : ex.secondary?.includes(name) ? MUSCLE.secondary : (m.userData.def || skin);
        m.scale.copy(m.userData.base);
        if (m.userData.glow) { m.remove(m.userData.glow); m.userData.glow = null; }
        if (pri) { const g = new THREE.Mesh(m.geometry, glowMat); g.scale.setScalar(1.28); g.castShadow = false; g.receiveShadow = false; m.add(g); m.userData.glow = g; }
      }
    this.setMask(ex);
    this.setGrip(ex);
    if (this.skinned) this.body.root.traverse(o => { if (o.isMesh) o.visible = false; });
    this.resetView();
    this.apply(0);
    this.kick();
  }

  // ------------------------------------------------ animation timeline
  // tempo: [concentric, hold top, eccentric, hold bottom] seconds. frames: [start, ..., end]
  phaseAt(t) {
    const ex = this.ex;
    if (ex.loop) return (t % (ex.period || 1.2)) / (ex.period || 1.2);
    const tp = ex.tempo || [1.1, 0.35, 1.5, 0.45];
    const T = tp[0] + tp[1] + tp[2] + tp[3]; let x = t % T;
    const ease = u => u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    if (x < tp[0]) return ease(x / tp[0]);
    x -= tp[0]; if (x < tp[1]) return 1;
    x -= tp[1]; if (x < tp[2]) return 1 - ease(x / tp[2]);
    return 0;
  }
  poseAt(u) {
    const F = this.ex.frames;
    if (this.ex.loop) {          // cyclic: 0 -> 1 -> ... -> n-1 -> 0
      const m = F.length, f = (u % 1) * m, i = Math.floor(f) % m, x = f - Math.floor(f);
      const w = this.ex.linear ? x : x * x * (3 - 2 * x);
      return [F[i], F[(i + 1) % m], w];
    }
    const n = F.length - 1;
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
    if (this.skinned && this.gripLocal) for (const [A, k] of [[L, "L"], [R, "R"]]) {   // centre of the curled fingers
      A.grip = A.hand.localToWorld(V(...this.gripLocal[k]));
    }
    const gl = L.grip, gr = R.grip;
    if (this.db[0].visible || this.db[1].visible) {
      for (const [d, A] of [[this.db[0], L], [this.db[1], R]]) {
        A.hand.getWorldPosition(d.position);
        d.position.copy(A.grip);
        A.hand.getWorldQuaternion(d.quaternion);
      }
    }
    if (this.bar.visible || this.barS.visible || this.cbar.visible || this.latbar.visible || this.vhandle.visible) {
      const mid = gl.clone().add(gr).multiplyScalar(0.5);
      const ax = gl.clone().sub(gr).normalize();
      const fw = L.gripDir.clone().add(R.gripDir).normalize();
      const up = new THREE.Vector3().crossVectors(fw, ax).normalize();
      const z = new THREE.Vector3().crossVectors(ax, up).normalize();
      const q = basisQuat(ax, up, z);
      for (const o of [this.bar, this.barS, this.cbar, this.latbar]) if (o.visible) { o.position.copy(mid); o.quaternion.copy(q); }
      if (this.vhandle.visible) {
        this.vhandle.position.copy(mid);
        // handle grips vertical, stem pointing to the cable
        const toC = this.cableFrom.clone().sub(mid).normalize();
        const side = new THREE.Vector3().crossVectors(V(0, 1, 0), toC).normalize();
        const yy = new THREE.Vector3().crossVectors(toC, side).normalize();
        this.vhandle.quaternion.copy(basisQuat(side, yy, toC));
      }
      if (this.cable.visible) {
        const a = this.cableFrom, bpt = this.latbar.visible ? mid.clone().add(up.clone().multiplyScalar(0.085)) : mid.clone().add(this.cableFrom.clone().sub(mid).normalize().multiplyScalar(0.13));
        const pos = this.cable.geometry.attributes.position; pos.setXYZ(0, a.x, a.y, a.z); pos.setXYZ(1, bpt.x, bpt.y, bpt.z); pos.needsUpdate = true;
      }
    }
    // grips / kettlebell / cables / feet props
    if (this.grips[0].visible) for (const [g, A] of [[this.grips[0], L], [this.grips[1], R]]) { g.position.copy(A.grip); A.hand.getWorldQuaternion(g.quaternion); }
    if (this.kb.visible) {
      const mid = gl.clone().add(gr).multiplyScalar(0.5);
      this.kb.position.copy(mid);
      const dn = L.gripDir.clone().add(R.gripDir).normalize();
      this.kb.quaternion.setFromUnitVectors(V(0, -1, 0), dn);
    }
    if (this.ex.cable) this.ex.cable.forEach((c, i) => {
      const l = this.cables[i]; if (!l) return;
      const to = this.ex.cable.length === 1 ? gl.clone().add(gr).multiplyScalar(0.5) : (i === 0 ? gl : gr);
      const pos = l.geometry.attributes.position; pos.setXYZ(0, c[0], c[1], c[2]); pos.setXYZ(1, to.x, to.y, to.z); pos.needsUpdate = true;
    });
    if (this.plate.visible || this.roller.visible) {
      const fl = this.body.legs.L.ankle.getWorldPosition(V()), fr = this.body.legs.R.ankle.getWorldPosition(V());
      const mid = fl.add(fr).multiplyScalar(0.5);
      if (this.plate.visible) { this.plate.position.copy(mid); this.plate.rotation.set(this.ex.plateTilt ?? -0.8, 0, 0); this.plate.translateZ(0.06); }
      if (this.roller.visible) { this.roller.position.copy(mid).add(V(0, this.ex.rollerOff?.[1] ?? 0, this.ex.rollerOff?.[2] ?? 0.06)); }
    }
    if (this.rope.visible) {
      const th = (this._u ?? 0) * Math.PI * 2, pos = this.rope.geometry.attributes.position;
      const c = gl.clone().add(gr).multiplyScalar(0.5);
      for (let k = 0; k < 40; k++) {
        const s = k / 39, p = gl.clone().lerp(gr, s), bulge = Math.sin(Math.PI * s);
        const ry = Math.cos(th) * 0.95 - 0.05, rz = Math.sin(th) * 0.55;
        p.y += bulge * (ry - (c.y - 1.0) * 0 + (1.0 - c.y) * (ry < 0 ? 1 : 0)) ; p.z += bulge * rz;
        if (p.y < 0.01) p.y = 0.01;
        pos.setXYZ(k, p.x, p.y, p.z);
      }
      pos.needsUpdate = true;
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
    const u = this._forceU ?? this.phaseAt(this.t);
    this._u = u;
    this.apply(u);
    // pump: muscles swell and glow as the rep contracts (holds breathe slowly)
    const pump = this.ex.hold ? 0.45 + 0.35 * Math.sin(this.t * 2.2) : this.ex.loop ? 0.55 + 0.4 * Math.sin(u * Math.PI * 4) : this.ex.pumpAtStart ? 1 - u : u;
    PUMP.value = pump;
    const k = 1 + 0.08 * pump;
    for (const list of Object.values(this.body.muscles)) for (const m of list)
      if (m.material === MUSCLE.primary) m.scale.copy(m.userData.base).multiplyScalar(k);
    const rp = this.body.root.position; this.blob.position.x = rp.x; this.blob.position.z = rp.z;
    this.frameCamera();
    this.updateHelpers();
    this.renderer.render(this.scene, this.camera);
  }
  updateHelpers() {
    if (!this.helpers?.length || !this.skinned) return;
    this.scene.updateMatrixWorld();
    const qp = new THREE.Quaternion(), qc = new THREE.Quaternion(), pos = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), tmp = new THREE.Vector3();
    for (const [bn, p, c] of this.helpers) {
      const P = this.boneByName[p], C = this.boneByName[c];
      P.matrixWorld.decompose(tmp, qp, s); C.matrixWorld.decompose(pos, qc, s);
      bn.matrix.compose(pos, qp.slerp(qc, 0.5), s.set(1, 1, 1)); bn.matrixWorld.copy(bn.matrix);
    }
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
  renderAt(u) { this._forceU = u; this.renderFrame(); this._forceU = undefined; }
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

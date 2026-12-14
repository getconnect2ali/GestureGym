// Real-time form check with the front camera (MediaPipe Pose, runs on the phone; video never leaves the device).
// Counts reps, checks a few key angles per exercise and tells the user what to fix, next to the 3D coach demo.
import { EX } from "./exercises.js";

const CDN = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3";
const POSE_MODEL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
const L = { nose: 0, sh: [11, 12], el: [13, 14], wr: [15, 16], hip: [23, 24], kn: [25, 26], an: [27, 28] };
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32]];

// ---------------------------------------------------------------- geometry
let ASP = 4 / 3;                                     // video width / height, so angles are in real proportions
const P = (lm, i) => ({ x: lm[i].x * ASP, y: lm[i].y, v: lm[i].visibility ?? 1 });
function ang(a, b, c) {                              // angle at b, degrees
  const ux = a.x - b.x, uy = a.y - b.y, vx = c.x - b.x, vy = c.y - b.y;
  const d = Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1;
  return Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / d))) * 180 / Math.PI;
}
const fromVert = (a, b) => Math.abs(Math.atan2(a.x - b.x, b.y - a.y) * 180 / Math.PI);   // line b→a vs straight up
const vis = (lm, ids) => ids.every(i => (lm[i].visibility ?? 1) > 0.5);
/** pick the side the camera sees best (side view), or both */
function side(lm) { const s = k => [11, 13, 15, 23, 25, 27].map(i => lm[i + k].visibility ?? 1).reduce((a, b) => a + b); return s(0) >= s(1) ? 0 : 1; }
const J = (lm, k, s) => P(lm, L[k][s]);
const both = (lm, f) => (f(0) + f(1)) / 2;
const torsoLen = lm => Math.hypot(...[0, 1].map(k => ((lm[11].x + lm[12].x) / 2 - (lm[23].x + lm[24].x) / 2) * (k ? 0 : ASP) + (k ? (lm[11].y + lm[12].y) / 2 - (lm[23].y + lm[24].y) / 2 : 0))) || 0.3;
const frontOn = lm => Math.abs(lm[11].x - lm[12].x) * ASP > torsoLen(lm) * 0.45;      // shoulders wide apart → facing camera

// ---------------------------------------------------------------- exercise rules
// metric(lm) → value; reps go top → bottom → top. checks run each frame (msg + joints to colour red).
const kneeAng = (lm, s) => ang(J(lm, "hip", s), J(lm, "kn", s), J(lm, "an", s));
const hipAng = (lm, s) => ang(J(lm, "sh", s), J(lm, "hip", s), J(lm, "kn", s));
const elbAng = (lm, s) => ang(J(lm, "sh", s), J(lm, "el", s), J(lm, "wr", s));
const armTorso = (lm, s) => ang(J(lm, "hip", s), J(lm, "sh", s), J(lm, "el", s));
const torsoLean = lm => fromVert({ x: (lm[11].x + lm[12].x) / 2 * ASP, y: (lm[11].y + lm[12].y) / 2 }, { x: (lm[23].x + lm[24].x) / 2 * ASP, y: (lm[23].y + lm[24].y) / 2 });
const bodyLine = (lm, s) => ang(J(lm, "sh", s), J(lm, "hip", s), J(lm, "an", s));
function hipsSag(lm, s) {                           // + below the shoulder–ankle line (sag), − above (pike)
  const a = J(lm, "sh", s), b = J(lm, "an", s), h = J(lm, "hip", s);
  const t = ((h.x - a.x) * (b.x - a.x) + (h.y - a.y) * (b.y - a.y)) / ((b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1);
  return h.y - (a.y + t * (b.y - a.y));
}
export const RULES = {
  squat: {
    view: "Stand side-on (or facing the camera) with your whole body in view.",
    need: [23, 24, 25, 26, 27, 28], metric: lm => Math.min(kneeAng(lm, 0), kneeAng(lm, 1)), top: 160, bottom: 105,
    checks: [
      (lm, st) => st.v < 135 && torsoLean(lm) > 50 ? ["Keep your chest up", [11, 12, 23, 24]] : null,
      (lm, st) => st.v < 135 && frontOn(lm) && Math.abs(lm[25].x - lm[26].x) < Math.abs(lm[27].x - lm[28].x) * 0.75 ? ["Push your knees out over your toes", [25, 26]] : null,
    ],
    partial: "Go a little deeper: thighs to parallel",
  },
  lunge: {
    view: "Stand side-on so the camera sees both legs.",
    need: [23, 24, 25, 26, 27, 28], metric: lm => Math.min(kneeAng(lm, 0), kneeAng(lm, 1)), top: 158, bottom: 105,
    checks: [(lm, st) => st.v < 140 && torsoLean(lm) > 25 ? ["Keep your torso upright", [11, 12, 23, 24]] : null],
    partial: "Drop your back knee lower",
  },
  hinge: {
    view: "Stand side-on. Keep your whole body in view.",
    need: [11, 23, 25, 27], metric: lm => hipAng(lm, side(lm)), top: 162, bottom: 115,
    checks: [
      (lm, st) => { const s = side(lm), w = J(lm, "wr", s), k = J(lm, "kn", s); return st.v < 150 && vis(lm, [L.wr[s]]) && Math.abs(w.x - k.x) > torsoLen(lm) * 0.55 ? ["Keep the weight close to your legs", [L.wr[s]]] : null; },
    ],
    partial: "Push your hips further back",
  },
  rdl: {
    view: "Stand side-on. Keep your whole body in view.",
    need: [11, 23, 25, 27], metric: lm => hipAng(lm, side(lm)), top: 162, bottom: 115,
    checks: [(lm, st) => { const s = side(lm); return st.v < 150 && kneeAng(lm, s) < 135 ? ["Less knee bend: push your hips back", [L.kn[s]]] : null; }],
    partial: "Hinge a little further (feel the hamstrings)",
  },
  curl: {
    view: "Face the camera or stand side-on, upper body and hips in view.",
    need: [11, 12, 13, 14, 15, 16, 23, 24], metric: lm => both(lm, s => elbAng(lm, s)), top: 145, bottom: 65,
    checks: [
      lm => armTorso(lm, 0) > 30 || armTorso(lm, 1) > 30 ? ["Keep your elbows by your sides", [13, 14]] : null,
      (lm, st) => Math.abs(torsoLean(lm) - st.base) > 12 ? ["Don't swing your body", [11, 12, 23, 24]] : null,
    ],
    partial: "Curl all the way up",
  },
  press: {
    view: "Face the camera, from the hips up.",
    need: [11, 12, 13, 14, 15, 16], metric: lm => both(lm, s => elbAng(lm, s)), top: 95, bottom: 155, up: true,
    checks: [
      lm => Math.abs(lm[15].y - lm[16].y) > torsoLen(lm) * 0.25 ? ["Press both arms evenly", [15, 16]] : null,
      (lm, st) => vis(lm, [23, 24]) && torsoLean(lm) - st.base > 12 ? ["Don't lean back. Brace your core", [11, 12, 23, 24]] : null,
    ],
    partial: "Press all the way up",
  },
  raise: {
    view: "Face the camera, from the knees up.",
    need: [11, 12, 13, 14, 23, 24], metric: lm => both(lm, s => armTorso(lm, s)), top: 30, bottom: 75, up: true,
    checks: [
      lm => armTorso(lm, 0) > 108 || armTorso(lm, 1) > 108 ? ["Stop at shoulder height", [13, 14]] : null,
      (lm, st) => st.v > 50 && (elbAng(lm, 0) < 125 || elbAng(lm, 1) < 125) ? ["Keep a soft bend, arms nearly straight", [13, 14]] : null,
      (lm, st) => Math.abs(torsoLean(lm) - st.base) > 12 ? ["Don't swing. Lighter weight if needed", [11, 12, 23, 24]] : null,
    ],
    partial: "Raise to shoulder height",
  },
  pushup: {
    view: "Put the phone on the floor, side-on, whole body in view.",
    need: [11, 13, 15, 23, 27], metric: lm => elbAng(lm, side(lm)), top: 150, bottom: 100,
    checks: [
      lm => { const s = side(lm), d = hipsSag(lm, s) / torsoLen(lm); return d > 0.14 ? ["Hips are sagging: squeeze glutes and abs", [L.hip[s]]] : d < -0.18 ? ["Lower your hips into a straight line", [L.hip[s]]] : null; },
    ],
    partial: "Lower your chest closer to the floor",
  },
  row: {
    view: "Stand side-on, whole body in view.",
    need: [11, 13, 15, 23], metric: lm => elbAng(lm, side(lm)), top: 145, bottom: 85,
    checks: [(lm, st) => st.hinge && torsoLean(lm) < 30 ? ["Hinge forward more: chest towards the floor", [11, 12, 23, 24]] : null],
    partial: "Pull your elbows further back",
  },
  plank: {
    view: "Phone on the floor, side-on, whole body in view.",
    need: [11, 23, 27], hold: true, metric: lm => bodyLine(lm, side(lm)),
    checks: [
      lm => { const s = side(lm), d = hipsSag(lm, s) / torsoLen(lm); return d > 0.12 ? ["Hips are sagging: squeeze glutes and abs", [L.hip[s]]] : d < -0.16 ? ["Hips too high: make a straight line", [L.hip[s]]] : null; },
    ],
  },
  jacks: {
    view: "Face the camera, whole body in view.",
    need: [11, 12, 15, 16, 27, 28], metric: lm => (lm[15].y < lm[11].y && lm[16].y < lm[12].y && Math.abs(lm[27].x - lm[28].x) > Math.abs(lm[23].x - lm[24].x) * 1.6) ? 1 : 0, top: 0.5, bottom: 0.5, up: true, binary: true,
    checks: [],
  },
  general: {
    view: "Keep your whole body in view. We'll show your posture live.",
    need: [11, 12, 23, 24], hold: true, metric: lm => torsoLean(lm),
    checks: [lm => frontOn(lm) && Math.abs(lm[11].y - lm[12].y) > torsoLen(lm) * 0.15 ? ["Level your shoulders", [11, 12]] : null],
  },
};
const MAP = {
  squat: "squat", goblet_squat: "squat", sumo_squat: "squat", front_squat: "squat", squat_jump: "squat", thruster: "squat", wall_sit: "squat",
  lunge: "lunge", bulgarian_split: "lunge", step_up: "lunge", side_lunge: "lunge",
  deadlift: "hinge", kb_swing: "hinge", hip_thrust: "general", back_ext: "hinge", rdl: "rdl",
  bb_curl: "curl", hammer_curl: "curl", preacher_curl: "curl",
  ohp: "press", bb_ohp: "press", arnold_press: "press",
  lateral_raise: "raise", front_raise: "raise",
  pushup: "pushup", chest_dip: "pushup", bench_dip: "pushup", close_grip_bench: "general",
  bb_row: "row", one_arm_row: "row", upright_row: "general",
  plank: "plank", side_plank: "plank", mountain_climber: "plank",
  jumping_jacks: "jacks",
};
export const ruleFor = id => RULES[MAP[id] || "general"];
export const supported = id => !!MAP[id];

// ---------------------------------------------------------------- rep / feedback state machine (pure, testable)
export function tracker(id) {
  const R = ruleFor(id), st = { reps: 0, phase: "top", v: null, lo: 1e9, hi: -1e9, base: null, msg: null, msgAt: 0, issue: null, issueSince: 0, good: 0, holdMs: 0, last: 0, events: [], hinge: MAP[id] === "row" && id === "bb_row" };
  const deep = v => R.up ? v >= R.bottom : v <= R.bottom, home = v => R.up ? v <= R.top : v >= R.top;
  st.step = (lm, t) => {
    st.events.length = 0;
    if (!R.need.every(i => (lm[i]?.visibility ?? 1) > 0.45)) { st.ready = false; return st; }
    st.ready = true;
    const raw = R.metric(lm); st.v = st.v == null || R.binary ? raw : st.v * 0.55 + raw * 0.45;
    if (st.base == null) st.base = torsoLean(lm); else if (!st.issue) st.base = st.base * 0.98 + torsoLean(lm) * 0.02;
    // checks: an issue must last 350 ms before we call it out
    let found = null; for (const c of R.checks) { found = c(lm, st); if (found) break; }
    if (found) { if (st.issue?.[0] !== found[0]) { st.issue = found; st.issueSince = t; } }
    else st.issue = null;
    const active = st.issue && t - st.issueSince > 350 ? st.issue : null;
    if (active && active[0] !== st.msg) { st.msg = active[0]; st.msgAt = t; st.events.push({ type: "fix", msg: active[0] }); }
    st.bad = active ? active[1] : [];
    if (R.hold) {
      const dt = st.last ? Math.min(200, t - st.last) : 0; st.last = t;
      if (!active) st.holdMs += dt;
      if (!active && t - st.msgAt > 1500) st.msg = null;
      return st;
    }
    st.lo = Math.min(st.lo, st.v); st.hi = Math.max(st.hi, st.v);
    const ext = () => R.up ? st.hi : st.lo;                 // how far this rep went
    if (st.phase === "top" && deep(st.v)) st.phase = "bottom";
    if (st.phase === "bottom" && home(st.v)) {
      st.reps++; st.phase = "top";
      const good = !st.hadIssue;
      st.events.push({ type: "rep", n: st.reps, good });
      if (good) { st.good++; if (!active && t - st.msgAt > 1200) st.msg = null; }
      st.lo = 1e9; st.hi = -1e9; st.hadIssue = false;
    } else if (st.phase === "top" && !R.binary && R.partial && home(st.v)) {
      // came back without reaching the end of the movement: say what to change
      const moved = R.up ? st.hi - R.top : R.top - st.lo, need = Math.abs(R.top - R.bottom);
      if (moved > need * 0.4) { const m = R.partial; if (st.msg !== m) { st.msg = m; st.msgAt = t; st.events.push({ type: "fix", msg: m }); } }
      if (moved > need * 0.4) { st.lo = 1e9; st.hi = -1e9; }
    }
    if (active) st.hadIssue = true;
    if (!active && st.msg && t - st.msgAt > 2500) st.msg = null;
    return st;
  };
  return st;
}

// ---------------------------------------------------------------- UI
let vision = null, landmarker = null;
async function loadModel() {
  if (landmarker) return landmarker;
  vision ||= (await import(/* @vite-ignore */ CDN)).default;
  const fs = await vision.FilesetResolver.forVisionTasks(CDN + "/wasm");
  const opts = d => ({ baseOptions: { modelAssetPath: POSE_MODEL, delegate: d }, runningMode: "VIDEO", numPoses: 1 });
  try { landmarker = await vision.PoseLandmarker.createFromOptions(fs, opts("GPU")); }
  catch (_) { landmarker = await vision.PoseLandmarker.createFromOptions(fs, opts("CPU")); }
  return landmarker;
}

export async function open(id, { Trainer, track = () => {}, esc = s => s, onReps } = {}) {
  const e = EX[id], R = ruleFor(id), generic = !supported(id);
  const el = document.createElement("div"); el.className = "fcx"; el.innerHTML = `
    <div class="fcx-top"><button class="fcx-x" aria-label="Close">✕</button><div><small>Form check</small><b>${esc(e.name)}</b></div><button class="fcx-voice on" aria-label="Voice">🔊</button></div>
    <div class="fcx-stage"><video playsinline muted autoplay></video><canvas class="fcx-sk"></canvas>
      <div class="fcx-demo"><canvas></canvas><span>How to do it</span></div>
      <div class="fcx-state">Starting camera…</div></div>
    <div class="fcx-panel"><div class="fcx-count"><b>0</b><small>${R.hold ? "seconds in good form" : "reps"}</small></div>
      <div class="fcx-msg">${esc(R.view)}</div>
      <div class="fcx-good"><span>Good reps</span><b>0</b></div></div>
    <p class="fcx-note">${generic ? "Live posture view. Rep counting isn't available for this exercise yet." : "Tip: prop your phone up 2–3 m away."} Video stays on your phone.</p>`;
  document.body.appendChild(el); document.body.style.overflow = "hidden";
  const video = el.querySelector("video"), sk = el.querySelector(".fcx-sk"), ctx = sk.getContext("2d");
  const stateEl = el.querySelector(".fcx-state"), msgEl = el.querySelector(".fcx-msg"), cntEl = el.querySelector(".fcx-count b"), goodEl = el.querySelector(".fcx-good b");
  let voice = true, raf = 0, stream = null, closed = false, demo = null, lastSay = 0;
  const say = t => { if (!voice || !("speechSynthesis" in window)) return; const n = performance.now(); if (n - lastSay < 1800) return; lastSay = n; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.rate = 1.05; speechSynthesis.speak(u); } catch (_) {} };
  const close = () => {
    if (closed) return; closed = true; cancelAnimationFrame(raf);
    stream?.getTracks().forEach(t => t.stop()); try { speechSynthesis.cancel(); } catch (_) {}
    if (demo) { demo.stop(); demo.renderer.dispose(); demo.renderer.forceContextLoss?.(); }
    el.remove(); document.body.style.overflow = "";
    if (trk.reps && onReps) onReps(trk.reps);
    track("gym_formcheck_close", { exercise: id, reps: trk.reps, good: trk.good });
  };
  el.querySelector(".fcx-x").onclick = close;
  el.querySelector(".fcx-voice").onclick = ev => { voice = !voice; ev.currentTarget.classList.toggle("on", voice); ev.currentTarget.textContent = voice ? "🔊" : "🔇"; };
  const trk = tracker(id);
  // 3D demo in the corner
  if (Trainer) { try { demo = new Trainer(el.querySelector(".fcx-demo canvas")); await demo.ready; demo.setExercise(e); demo.playing = true; demo.start(); } catch (_) {} }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    if (closed) { stream.getTracks().forEach(t => t.stop()); return; }
    video.srcObject = stream; await video.play();
  } catch (err) {
    stateEl.innerHTML = `Camera blocked.<br><small>Allow camera access for this site in your browser settings, then try again.</small>`; return;
  }
  stateEl.textContent = "Loading pose tracking…";
  try { await loadModel(); } catch (err) { stateEl.innerHTML = `Couldn't load pose tracking.<br><small>Check your internet connection and try again.</small>`; return; }
  if (closed) return;
  track("gym_formcheck_open", { exercise: id });
  let lastT = -1;
  const loop = () => {
    if (closed) return; raf = requestAnimationFrame(loop);
    if (video.readyState < 2) return;
    const vw = video.videoWidth, vh = video.videoHeight; ASP = vw / vh;
    if (sk.width !== vw) { sk.width = vw; sk.height = vh; }
    const t = performance.now(); if (t - lastT < 30) return; lastT = t;
    let res; try { res = landmarker.detectForVideo(video, t); } catch (_) { return; }
    ctx.clearRect(0, 0, vw, vh);
    const lm = res.landmarks?.[0];
    if (!lm) { stateEl.textContent = "Step into view"; stateEl.hidden = false; return; }
    trk.step(lm, t);
    if (!trk.ready) { stateEl.textContent = "Step back so your whole body is in view"; stateEl.hidden = false; }
    else stateEl.hidden = true;
    // skeleton
    const bad = new Set(trk.bad || []);
    ctx.lineCap = "round"; ctx.lineWidth = Math.max(4, vw / 110);
    for (const [a, b] of BONES) {
      if ((lm[a].visibility ?? 1) < 0.4 || (lm[b].visibility ?? 1) < 0.4) continue;
      ctx.strokeStyle = bad.has(a) || bad.has(b) ? "#ff4d3a" : "#c6f432";
      ctx.beginPath(); ctx.moveTo(lm[a].x * vw, lm[a].y * vh); ctx.lineTo(lm[b].x * vw, lm[b].y * vh); ctx.stroke();
    }
    for (const i of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) {
      if ((lm[i].visibility ?? 1) < 0.4) continue;
      ctx.fillStyle = bad.has(i) ? "#ff4d3a" : "#ffffff"; ctx.beginPath(); ctx.arc(lm[i].x * vw, lm[i].y * vh, ctx.lineWidth * 0.9, 0, 7); ctx.fill();
    }
    // panel
    if (R.hold) cntEl.textContent = Math.floor(trk.holdMs / 1000);
    else cntEl.textContent = trk.reps;
    goodEl.textContent = R.hold ? (trk.msg ? "Fix it" : "✓") : trk.good;
    if (trk.ready) {
      msgEl.textContent = trk.msg || (R.hold ? "Good form ✓ Keep holding" : trk.reps ? "Good form ✓" : "Start when ready");
      msgEl.className = "fcx-msg " + (trk.msg ? "bad" : "ok");
    }
    for (const ev of trk.events) {
      if (ev.type === "fix") { say(ev.msg); navigator.vibrate?.(40); }
      if (ev.type === "rep") { cntEl.parentElement.classList.remove("pop"); void cntEl.offsetWidth; cntEl.parentElement.classList.add("pop"); if (ev.good) say(String(ev.n)); }
    }
  };
  loop();
}

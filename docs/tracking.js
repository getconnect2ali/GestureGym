// Gesture Gym — webcam tracking bridge.
// Runs MediaPipe Face, Hand and Pose Landmarkers in the browser and sends compact frames to Unity:
//   unityInstance.SendMessage("InputHub", "OnFrame", json)
// Only the trackers the current screen needs are run (models load on first use), which keeps phones smooth.
// Video never leaves the device: frames are processed locally and only numbers are passed to the game.

import vision from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3";
const { FilesetResolver, FaceLandmarker, HandLandmarker, PoseLandmarker } = vision;

const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm";
const FACE_MODEL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
const HAND_MODEL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const POSE_MODEL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
// for the home page's live panel (the first 13 are the originals; the rest fill in the face)
const FACE_POINTS = [468, 473, 1, 61, 291, 14, 13, 10, 152, 234, 454, 105, 334,
  338, 297, 284, 389, 356, 361, 397, 379, 400, 176, 150, 172, 132, 127, 162, 54, 67, 109,   // face outline
  70, 107, 300, 336,                                                                         // brows
  33, 133, 159, 145, 362, 263, 386, 374,                                                     // eye corners and lids
  6, 4, 98, 327,                                                                             // nose
  0, 17, 39, 269, 181, 405];                                                                 // lips
// Dense face outline for the home page avatar (sent only while it is on screen):
// oval 36 · eye 16 · eye 16 · brow 5 · brow 5 · lips outer 20 · lips inner 20 · nose bridge 6 · nose base 5 · irises 2
const FACE_DENSE = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377,
  152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109,
  33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7,
  263, 466, 388, 387, 386, 385, 384, 398, 362, 382, 381, 380, 374, 373, 390, 249,
  70, 63, 105, 66, 107,
  300, 293, 334, 296, 336,
  61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146,
  78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95,
  168, 6, 197, 195, 5, 4,
  98, 97, 2, 326, 327,
  468, 473];
let detail = false;
const HAND_LINKS = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
const POSE_LINKS = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[0,11],[0,12]];

const GG = (window.GG = window.GG || {});
let status = "idle";
let video, fileset, lastVideoTime = -1, lastSent = 0;
const want = { face: true, hands: true, pose: false };
const model = { face: null, hands: null, pose: null };
const loading = { face: false, hands: false, pose: false };
let preview = false, lastFace = null, lastHands = [], lastPose = null;
const pcan = document.getElementById("preview-canvas");
const pctx = pcan ? pcan.getContext("2d") : null;
const pbox = document.getElementById("preview");

function send(method, arg) {
  if (window.unityInstance) window.unityInstance.SendMessage("InputHub", method, arg);
}
function setStatus(s) { status = s; send("OnStatus", s); }
GG.onUnityReady = () => send("OnStatus", status);

GG.setPreview = (on) => {
  preview = on;
  if (pbox) pbox.classList.toggle("on", on && status === "running");
};

GG.setDetail = (on) => { detail = !!on; };
GG.setTrackers = (face, hands, pose) => {
  want.face = !!face; want.hands = !!hands; want.pose = !!pose;
  if (status === "running") ensureModels();
};

GG.openUrl = (url) => { if (url.startsWith("mailto:") || !/^https?:/i.test(url)) window.location.href = url; else window.open(url, "_blank", "noopener"); };   // relative links (gym/) open in the same tab

async function create(kind) {
  const opts = (delegate) => {
    if (kind === "face") return { baseOptions: { modelAssetPath: FACE_MODEL, delegate }, runningMode: "VIDEO", numFaces: 1, outputFaceBlendshapes: true };
    if (kind === "hands") return { baseOptions: { modelAssetPath: HAND_MODEL, delegate }, runningMode: "VIDEO", numHands: 2,
      // a little more forgiving so a second hand (or a hand at the edge) is not dropped
      minHandDetectionConfidence: 0.35, minHandPresenceConfidence: 0.35, minTrackingConfidence: 0.35 };
    return { baseOptions: { modelAssetPath: POSE_MODEL, delegate }, runningMode: "VIDEO", numPoses: 1 };
  };
  const Task = kind === "face" ? FaceLandmarker : kind === "hands" ? HandLandmarker : PoseLandmarker;
  try { return await Task.createFromOptions(fileset, opts("GPU")); }
  catch (e) { console.warn("GPU unavailable for " + kind + ", using CPU", e); return await Task.createFromOptions(fileset, opts("CPU")); }
}

async function ensureModels() {
  for (const kind of ["face", "hands", "pose"]) {
    if (want[kind] && !model[kind] && !loading[kind]) {
      loading[kind] = true;
      try { model[kind] = await create(kind); } catch (e) { console.error("Could not load " + kind + " model", e); }
      loading[kind] = false;
    }
  }
}

GG.start = async () => {
  if (status === "loading" || status === "running") return;
  setStatus("loading");
  try {
    video = document.createElement("video");
    video.playsInline = true; video.muted = true; video.autoplay = true;
    video.setAttribute("playsinline", "");
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" }, audio: false });
    video.srcObject = stream;
    await video.play();
    fileset = await FilesetResolver.forVisionTasks(WASM);
    await ensureModels();
    setStatus("running");
    GG.setPreview(preview);
    requestAnimationFrame(loop);
  } catch (e) {
    console.error("Gesture Gym tracking failed:", e);
    if (window.GGA) GGA.track("camera_failed", { reason: (e && e.name) || "unknown" });
    setStatus("error");
  }
};

function loop() {
  requestAnimationFrame(loop);
  const now = performance.now();
  if (now - lastSent < 33 || video.readyState < 2 || video.currentTime === lastVideoTime) return; // ~30 fps
  lastVideoTime = video.currentTime;
  lastSent = now;

  const aspect = video.videoWidth / Math.max(1, video.videoHeight);
  const msg = { aspect, face: 0, body: 0, hands: [] };

  lastFace = null;
  if (want.face && model.face) {
    const fr = model.face.detectForVideo(video, now);
    if (fr.faceLandmarks && fr.faceLandmarks.length) faceFields(msg, fr, aspect);
  }

  lastHands = [];
  if (want.hands && model.hands) {
    const hr = model.hands.detectForVideo(video, now);
    lastHands = hr.landmarks || [];
    const hd = hr.handednesses || hr.handedness || [];
    lastHands.forEach((h, i) => {
      const p = [];
      for (const q of h) p.push(+(1 - q.x).toFixed(4), +q.y.toFixed(4), +q.z.toFixed(4));
      // handedness label + confidence let Unity follow the same physical hand and drop weak detections
      const c = hd[i] && hd[i][0];
      msg.hands.push({ p, s: c ? +c.score.toFixed(3) : 1, h: c ? (c.categoryName === "Left" ? 0 : 1) : -1 });
    });
  }

  lastPose = null;
  if (want.pose && model.pose) {
    const pr = model.pose.detectForVideo(video, now);
    if (pr.landmarks && pr.landmarks.length) {
      lastPose = pr.landmarks[0];
      msg.body = 1;
      msg.pose = [];
      for (const q of lastPose) msg.pose.push(+(1 - q.x).toFixed(4), +q.y.toFixed(4), +((q.visibility ?? 1)).toFixed(3));
    }
  }

  send("OnFrame", JSON.stringify(msg));
  if (preview) drawPreview();
}

function faceFields(msg, fr, aspect) {
  const L = fr.faceLandmarks[0];
  lastFace = L;
  const m = (i) => ({ x: 1 - L[i].x, y: L[i].y }); // mirror to selfie view
  const bs = {};
  if (fr.faceBlendshapes && fr.faceBlendshapes[0]) for (const c of fr.faceBlendshapes[0].categories) bs[c.categoryName] = c.score;

  msg.face = 1;
  msg.blinkL = bs.eyeBlinkLeft || 0;
  msg.blinkR = bs.eyeBlinkRight || 0;
  msg.jaw = bs.jawOpen || 0;
  msg.smile = ((bs.mouthSmileLeft || 0) + (bs.mouthSmileRight || 0)) / 2;
  msg.brow = Math.max(bs.browInnerUp || 0, ((bs.browOuterUpLeft || 0) + (bs.browOuterUpRight || 0)) / 2);
  msg.pucker = bs.mouthPucker || 0;

  let l = m(33), r = m(263);
  if (l.x > r.x) [l, r] = [r, l];
  const dx = (r.x - l.x) * aspect, dy = r.y - l.y;
  const ed = Math.max(1e-4, Math.hypot(dx, dy));
  const nose = m(1), mid = { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2 };
  msg.hx = nose.x; msg.hy = nose.y; msg.hs = ed;
  msg.roll = Math.atan2(dy, dx);
  msg.yaw = ((nose.x - mid.x) * aspect) / ed;
  msg.pitch = (nose.y - mid.y) / ed;

  if (L.length >= 478) {
    const eye = (c1, c2, top, bot, iris) => {
      const a = m(c1), b = m(c2), t = m(top), bo = m(bot), ir = m(iris);
      const minx = Math.min(a.x, b.x), maxx = Math.max(a.x, b.x);
      return [((ir.x - minx) / Math.max(1e-4, maxx - minx)) * 2 - 1, ((ir.y - t.y) / Math.max(1e-4, bo.y - t.y)) * 2 - 1];
    };
    const g1 = eye(33, 133, 159, 145, 468), g2 = eye(362, 263, 386, 374, 473);
    msg.ex = (g1[0] + g2[0]) / 2;
    msg.ey = (g1[1] + g2[1]) / 2;
  }
  msg.fp = [];
  for (const i of FACE_POINTS) { const p = m(i < L.length ? i : (i === 468 ? 33 : 263)); msg.fp.push(+p.x.toFixed(4), +p.y.toFixed(4)); }
  if (detail) {
    msg.fd = [];
    for (const i of FACE_DENSE) { const p = m(i < L.length ? i : (i === 468 ? 159 : 386)); msg.fd.push(+p.x.toFixed(4), +p.y.toFixed(4)); }
    // the whole face mesh as dots (3 decimals keeps the message small)
    msg.fm = [];
    for (let i = 0; i < L.length; i++) msg.fm.push(+(1 - L[i].x).toFixed(3), +L[i].y.toFixed(3));
  }
}


function drawPreview() {
  if (!pctx) return;
  const w = pcan.width, h = pcan.height;
  pctx.save();
  pctx.translate(w, 0); pctx.scale(-1, 1); // mirror like a selfie
  pctx.drawImage(video, 0, 0, w, h);
  pctx.restore();
  pctx.fillStyle = "rgba(13,14,18,0.35)";
  pctx.fillRect(0, 0, w, h);

  if (lastPose) {
    pctx.strokeStyle = "#B8A6F2"; pctx.lineWidth = 3;
    pctx.beginPath();
    for (const [a, b] of POSE_LINKS) {
      if ((lastPose[a].visibility ?? 1) < 0.5 || (lastPose[b].visibility ?? 1) < 0.5) continue;
      pctx.moveTo((1 - lastPose[a].x) * w, lastPose[a].y * h);
      pctx.lineTo((1 - lastPose[b].x) * w, lastPose[b].y * h);
    }
    pctx.stroke();
  }
  if (lastFace) {
    pctx.fillStyle = "#FF7A59";
    for (let i = 0; i < lastFace.length; i += 6) { const p = lastFace[i]; pctx.fillRect((1 - p.x) * w - 1, p.y * h - 1, 2, 2); }
    pctx.fillStyle = "#C6F432";
    for (const i of [468, 473]) if (lastFace[i]) { const p = lastFace[i]; pctx.beginPath(); pctx.arc((1 - p.x) * w, p.y * h, 4, 0, 7); pctx.fill(); }
  }
  pctx.strokeStyle = "#6FC3FF"; pctx.lineWidth = 2;
  for (const hand of lastHands) {
    pctx.beginPath();
    for (const [a, b] of HAND_LINKS) {
      pctx.moveTo((1 - hand[a].x) * w, hand[a].y * h);
      pctx.lineTo((1 - hand[b].x) * w, hand[b].y * h);
    }
    pctx.stroke();
  }
}

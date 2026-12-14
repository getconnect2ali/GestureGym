// Share images: the daily workout card and the profile card (1080 x 1350, Instagram/WhatsApp friendly).
const F = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const LIME = "#c6f432", TXT = "#f2f2ee", MUT = "#9aa39a";

function rr(x, c, y, w, h, r) { x.beginPath(); x.moveTo(c + r, y); x.arcTo(c + w, y, c + w, y + h, r); x.arcTo(c + w, y + h, c, y + h, r); x.arcTo(c, y + h, c, y, r); x.arcTo(c, y, c + w, y, r); x.closePath(); }
function bg(x, W, H) {
  const g = x.createRadialGradient(W * 0.62, H * 0.34, 40, W * 0.55, H * 0.45, W * 0.95);
  g.addColorStop(0, "#2b4a2b"); g.addColorStop(0.45, "#132116"); g.addColorStop(1, "#070a08");
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // subtle grid
  x.strokeStyle = "rgba(255,255,255,0.035)"; x.lineWidth = 2;
  for (let i = 0; i < W; i += 90) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, H); x.stroke(); }
  for (let j = 0; j < H; j += 90) { x.beginPath(); x.moveTo(0, j); x.lineTo(W, j); x.stroke(); }
}
function logo(x, X, Y, s) {
  x.fillStyle = LIME; rr(x, X, Y, s, s, s * 0.26); x.fill();
  x.fillStyle = "#0b0d10";
  const u = s / 64;
  x.fillRect(X + 16 * u, Y + 29 * u, 32 * u, 6 * u);
  rr(x, X + 12 * u, Y + 19 * u, 8 * u, 26 * u, 3 * u); x.fill(); rr(x, X + 44 * u, Y + 19 * u, 8 * u, 26 * u, 3 * u); x.fill();
  rr(x, X + 6 * u, Y + 25 * u, 6 * u, 14 * u, 2 * u); x.fill(); rr(x, X + 52 * u, Y + 25 * u, 6 * u, 14 * u, 2 * u); x.fill();
}
function avatar(x, X, Y, r, emoji, letter) {
  const g = x.createLinearGradient(X - r, Y - r, X + r, Y + r); g.addColorStop(0, "#2c3a1a"); g.addColorStop(1, "#1a2412");
  x.fillStyle = g; x.beginPath(); x.arc(X, Y, r, 0, Math.PI * 2); x.fill();
  x.strokeStyle = LIME; x.lineWidth = 5; x.stroke();
  x.textAlign = "center"; x.textBaseline = "middle";
  if (emoji) { x.font = `${r * 1.05}px ${F}`; x.fillText(emoji, X, Y + r * 0.06); }
  else { x.fillStyle = LIME; x.font = `800 ${r}px ${F}`; x.fillText((letter || "?").toUpperCase(), X, Y + 4); }
  x.textAlign = "left"; x.textBaseline = "alphabetic";
}
function stat(x, X, Y, w, val, label, fs = 64) {
  x.fillStyle = "rgba(255,255,255,0.06)"; rr(x, X, Y, w, 170, 28); x.fill();
  x.strokeStyle = "rgba(255,255,255,0.08)"; x.lineWidth = 2; x.stroke();
  x.fillStyle = TXT; x.font = `800 ${fs}px ${F}`; x.fillText(val, X + (fs < 64 ? 24 : 30), Y + 88);
  x.fillStyle = MUT; x.font = `600 ${fs < 64 ? 25 : 28}px ${F}`; x.fillText(label, X + (fs < 64 ? 24 : 30), Y + 136);
}
function fit(x, text, max, size, weight = 800) {
  let s = size; x.font = `${weight} ${s}px ${F}`;
  while (x.measureText(text).width > max && s > 30) { s -= 4; x.font = `${weight} ${s}px ${F}`; }
  return s;
}
const short = n => n >= 10000 ? (n / 1000).toFixed(n >= 100000 ? 0 : 1) + "k" : Math.round(n).toLocaleString();

/** d: {title, dateLabel, sets, volume, exercises, minutes, streak, level, prs, name, username, avatar, link}, pose: canvas|img */
export function workoutCard(d, pose) {
  const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d");
  bg(x, W, H);
  // glow behind the coach
  const gl = x.createRadialGradient(780, 520, 10, 780, 520, 420); gl.addColorStop(0, "rgba(198,244,50,0.22)"); gl.addColorStop(1, "rgba(198,244,50,0)");
  x.fillStyle = gl; x.fillRect(300, 80, 780, 900);
  if (pose) x.drawImage(pose, 430, 150, 660, 660);
  logo(x, 70, 70, 76);
  x.fillStyle = TXT; x.font = `800 34px ${F}`; x.fillText("GYM TRACKER", 166, 106);
  x.fillStyle = MUT; x.font = `600 26px ${F}`; x.fillText(d.dateLabel, 166, 142);

  x.fillStyle = LIME; x.font = `800 34px ${F}`; x.fillText(d.complete === false ? "TODAY'S WORKOUT 💪" : "WORKOUT COMPLETE ✓", 70, 300);
  const t = (d.title + " day").toUpperCase();
  const words = t.split(" "); let line = "", y = 400; const lines = [];
  for (const w of words) { const tt = line ? line + " " + w : w; x.font = `900 104px ${F}`; if (x.measureText(tt).width > 520 && line) { lines.push(line); line = w; } else line = tt; }
  lines.push(line);
  x.fillStyle = TXT;
  for (const l of lines.slice(0, 3)) { fit(x, l, 560, 104, 900); x.fillText(l, 70, y); y += 108; }

  if (d.streak > 0) {
    x.fillStyle = "rgba(255,106,61,0.16)"; rr(x, 70, y - 30, 330, 74, 37); x.fill();
    x.fillStyle = "#ffb08f"; x.font = `800 34px ${F}`; x.fillText(`🔥 ${d.streak}-day streak`, 96, y + 18);
  }
  // stats grid
  const gy = 860, cols = d.kcal ? 4 : 3, gw = (W - 140 - 20 * (cols - 1)) / cols;
  const S4 = [[String(d.sets), "sets"], [short(d.volume), "kg lifted"], ...(d.kcal ? [[String(d.kcal), "kcal burned"]] : []), [String(d.exercises), "exercises"]];
  S4.forEach(([v, l], i) => stat(x, 70 + (gw + 20) * i, gy, gw, v, l, cols === 4 ? 54 : 64));
  if (d.prs > 0) { x.fillStyle = LIME; x.font = `800 32px ${F}`; x.fillText(`🏆 ${d.prs} new personal record${d.prs > 1 ? "s" : ""}`, 70, gy + 225); }

  // footer: player
  x.fillStyle = "rgba(0,0,0,0.35)"; rr(x, 50, H - 200, W - 100, 150, 40); x.fill();
  avatar(x, 140, H - 125, 50, d.avatar, d.name?.[0]);
  x.fillStyle = TXT; fit(x, d.name || "Athlete", 460, 40); x.fillText(d.name || "Athlete", 215, H - 132);
  x.fillStyle = MUT; x.font = `600 28px ${F}`; x.fillText(d.username ? "@" + d.username + (d.level ? "  ·  Level " + d.level : "") : (d.level ? "Level " + d.level : ""), 215, H - 90);
  x.textAlign = "right"; x.fillStyle = LIME; x.font = `800 28px ${F}`; x.fillText("Train with me", W - 90, H - 132);
  x.fillStyle = MUT; x.font = `600 24px ${F}`; x.fillText(d.link || "getconnect2ali.github.io/GestureGym/gym", W - 90, H - 92);
  x.textAlign = "left";
  return c;
}

/** p: {name, username, avatar, level, xp, xpPct, streak, best, workouts, weekWorkouts, badges:[emoji], link} */
export function profileCard(p, pose) {
  const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d");
  bg(x, W, H);
  if (pose) { x.globalAlpha = 0.9; x.drawImage(pose, 520, 260, 560, 560); x.globalAlpha = 1; }
  logo(x, 70, 70, 76);
  x.fillStyle = TXT; x.font = `800 34px ${F}`; x.fillText("GYM TRACKER", 166, 120);
  avatar(x, 190, 380, 110, p.avatar, p.name?.[0]);
  x.fillStyle = TXT; fit(x, p.name || "Athlete", 600, 80, 900); x.fillText(p.name || "Athlete", 70, 580);
  x.fillStyle = MUT; x.font = `700 38px ${F}`; x.fillText("@" + (p.username || "athlete"), 70, 636);
  // level bar
  x.fillStyle = LIME; x.font = `800 36px ${F}`; x.fillText("LEVEL " + (p.level || 1), 70, 730);
  x.fillStyle = "rgba(255,255,255,0.1)"; rr(x, 70, 752, 480, 18, 9); x.fill();
  x.fillStyle = LIME; rr(x, 70, 752, Math.max(18, 480 * (p.xpPct || 0)), 18, 9); x.fill();
  x.fillStyle = MUT; x.font = `600 26px ${F}`; x.fillText((p.xp || 0).toLocaleString() + " XP", 70, 808);
  const gy = 870, gw = (W - 140 - 40) / 3;
  stat(x, 70, gy, gw, "🔥" + (p.streak || 0), "day streak");
  stat(x, 70 + gw + 20, gy, gw, String(p.workouts || 0), "workouts");
  stat(x, 70 + (gw + 20) * 2, gy, gw, String(p.best || 0), "best streak");
  if (p.badges?.length) { x.font = `56px ${F}`; x.fillText(p.badges.slice(0, 10).join(" "), 70, gy + 250); }
  x.textAlign = "center"; x.fillStyle = LIME; x.font = `800 32px ${F}`; x.fillText("Add me on Gym Tracker", W / 2, H - 110);
  x.fillStyle = MUT; x.font = `600 26px ${F}`; x.fillText(p.link || "getconnect2ali.github.io/GestureGym/gym", W / 2, H - 68);
  x.textAlign = "left";
  return c;
}

export function toBlob(canvas) { return new Promise(r => canvas.toBlob(r, "image/png")); }

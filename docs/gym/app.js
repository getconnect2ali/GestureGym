// Gym Tracker app: plan, set logging, rest timer, body progress, cloud sync (Supabase) and the 3D coach.
import { EX, PLAN, MUSCLE_NAMES } from "./exercises.js";

// ---------------------------------------------------------------- config
const SUPA_URL = "https://wsagsgnfwbappqnvbrhp.supabase.co";
const SUPA_KEY = "sb_publishable_Ysig1mA7QE0jQKYTh_VF7w_V6VgMHr_";   // public publishable key (safe in the browser)
const KEY = "gym_v1";

const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad2 = n => String(n).padStart(2, "0");
const dkey = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const dayIdx = (d = new Date()) => (d.getDay() + 6) % 7;            // Mon = 0
const now = () => Date.now();
const fmt = (n, d = 1) => (Math.round(n * 10 ** d) / 10 ** d).toString();
const track = (e, p) => { try { window.GGA && GGA.track(e, p || {}); } catch (_) {} };
const hex = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, "0")).join("");
const ICON = {
  chev: '<svg viewBox="0 0 24 24"><path d="M9 5.6 10.4 4.2 18.2 12l-7.8 7.8L9 18.4 15.4 12z"/></svg>',
  tick: '<svg viewBox="0 0 24 24"><path d="M9.5 16.2 5.3 12l-1.4 1.4 5.6 5.6L20.6 7.9l-1.4-1.4z"/></svg>',
  prev: '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M15 5.6 13.6 4.2 5.8 12l7.8 7.8 1.4-1.4L8.6 12z"/></svg>',
};

// ---------------------------------------------------------------- state
function blank() {
  let gg = {}; try { gg = JSON.parse(localStorage.getItem("gg_player") || "{}"); } catch (_) {}
  return { v: 1, key: hex(16), player: gg.id || "", profile: { name: /^Player [0-9A-F]{4}$/.test(gg.name || "") ? "" : (gg.name || ""), heightCm: 170, startKg: null, goalKg: null, t: 0 }, body: {}, logs: {} };
}
let S;
try { S = JSON.parse(localStorage.getItem(KEY)) || blank(); } catch (_) { S = blank(); }
if (!S.key) S.key = hex(16);
S.body ||= {}; S.logs ||= {}; S.profile ||= blank().profile;
(function adoptGG() {             // name / id from Gesture Gym (same site)
  try {
    const gg = JSON.parse(localStorage.getItem("gg_player") || "{}");
    if (gg.id && !S.player) S.player = gg.id;
    if (gg.name && !/^Player [0-9A-F]{4}$/.test(gg.name) && !S.profile.name) { S.profile.name = gg.name; S.profile.t = now(); }
  } catch (_) {}
})();
let saveT = 0;
function save(sync = true) {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (_) {}
  if (sync) { clearTimeout(saveT); saveT = setTimeout(push, 1500); }
}

// ---------------------------------------------------------------- cloud sync
const sync = { state: "idle", at: 0, msg: "" };
async function rpc(fn, body) {
  const r = await fetch(`${SUPA_URL}/rest/v1/rpc/${fn}`, {
    method: "POST", headers: { apikey: SUPA_KEY, "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(r.status + " " + (await r.text()).slice(0, 120));
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
function mergeMap(a = {}, b = {}) {          // per-entry last-write-wins
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) if (!out[k] || (v && (v.t || 0) > (out[k].t || 0))) out[k] = v;
  return out;
}
function mergeLogs(a = {}, b = {}) {
  const out = { ...a };
  for (const [d, exs] of Object.entries(b)) out[d] = mergeMap(out[d], exs);
  return out;
}
function merge(remote) {
  if (!remote || typeof remote !== "object") return;
  S.body = mergeMap(S.body, remote.body);
  S.logs = mergeLogs(S.logs, remote.logs);
  if ((remote.profile?.t || 0) > (S.profile.t || 0)) S.profile = { ...S.profile, ...remote.profile };
}
async function pull() {
  setSync("busy", "Syncing…");
  try { const r = await rpc("gym_load", { p_key: S.key }); merge(r); save(false); setSync("ok", "Saved to cloud"); render(); }
  catch (e) { setSync("err", String(e.message).startsWith("404") ? "Cloud not set up yet. Saved on this phone." : "Offline. Saved on this phone."); }
}
async function push() {
  if (!navigator.onLine) { setSync("err", "Offline. Saved on this phone."); return; }
  setSync("busy", "Saving…");
  try {
    const remote = await rpc("gym_load", { p_key: S.key }).catch(() => null);
    if (remote) merge(remote);
    await rpc("gym_save", { p_key: S.key, p_player: S.player || null, p_name: S.profile.name || null, p_data: { v: 1, profile: S.profile, body: S.body, logs: S.logs } });
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (_) {}
    setSync("ok", "Saved to cloud");
  } catch (e) { setSync("err", String(e.message).startsWith("404") ? "Cloud not set up yet. Saved on this phone." : "Couldn't reach the cloud. Saved on this phone."); }
}
function setSync(state, msg) {
  sync.state = state; sync.msg = msg; if (state === "ok") sync.at = now();
  const el = $("#syncState"); if (el) { el.className = "sync " + state; el.innerHTML = `<i></i>${esc(msg)}`; }
}
window.addEventListener("online", () => push());

// ---------------------------------------------------------------- helpers over data
const exLog = (d, id) => S.logs[d]?.[id];
function lastFor(id, before = dkey()) {
  const days = Object.keys(S.logs).filter(d => d < before && S.logs[d][id]?.sets?.some(s => s.done)).sort();
  if (!days.length) return null;
  const d = days[days.length - 1]; return { d, sets: S.logs[d][id].sets.filter(s => s.done) };
}
function dayStats(d) {
  const L = S.logs[d] || {}; let sets = 0, vol = 0;
  for (const e of Object.values(L)) for (const s of e.sets || []) if (s.done) { sets++; vol += (+s.kg || 0) * (+s.r || 0); }
  return { sets, vol };
}
function weekDates(ref = new Date()) {
  const m = new Date(ref); m.setHours(12, 0, 0, 0); m.setDate(m.getDate() - dayIdx(m));
  return [...Array(7)].map((_, i) => { const x = new Date(m); x.setDate(m.getDate() + i); return x; });
}
function plannedSets(p) { return p.list.reduce((a, x) => a + x[1], 0); }
function doneSetsFor(d, p) {
  let n = 0; for (const [id, sets] of p.list) n += Math.min(sets, (exLog(d, id)?.sets || []).filter(s => s.done).length); return n;
}
function weights() { return Object.entries(S.body).filter(([, v]) => v.kg).sort(([a], [b]) => a < b ? -1 : 1); }
function latestMeasure(k) { const e = Object.entries(S.body).filter(([, v]) => v[k]).sort(([a], [b]) => a < b ? -1 : 1); return e.length ? [e[0][1][k], e[e.length - 1][1][k]] : null; }
function streak() {
  let n = 0; const d = new Date();
  if (!dayStats(dkey(d)).sets) d.setDate(d.getDate() - 1);
  for (;;) {
    const p = PLAN[dayIdx(d)];
    if (dayStats(dkey(d)).sets) n++; else if (p.list.length) break;   // rest days don't break a streak
    d.setDate(d.getDate() - 1); if (n > 400) break;
  }
  return n;
}

// ---------------------------------------------------------------- toast + modal
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("on"), 1900); }
function modal(html, onMount) {
  const m = $("#modal"), c = $("#modalCard"); c.innerHTML = html; m.hidden = false;
  m.onclick = e => { if (e.target === m) closeModal(); };
  onMount && onMount(c);
}
function closeModal() { $("#modal").hidden = true; }

// ---------------------------------------------------------------- routing
let tab = "today", viewDay = dayIdx();
document.getElementById("tabs").addEventListener("click", e => {
  const b = e.target.closest("button[data-tab]"); if (!b) return;
  tab = b.dataset.tab; if (tab === "today") viewDay = dayIdx();
  document.querySelectorAll("#tabs button").forEach(x => x.classList.toggle("on", x === b));
  render(); window.scrollTo({ top: 0 });
});
function render() {
  $("#hello").textContent = S.profile.name ? `Hi ${S.profile.name.split(" ")[0]}, let's train` : "Let's train";
  const v = $("#view");
  if (tab === "today") v.innerHTML = viewToday();
  else if (tab === "week") v.innerHTML = viewWeek();
  else if (tab === "progress") v.innerHTML = viewProgress();
  else v.innerHTML = viewMe();
  if (tab === "today") fillThumbs();
  setSync(sync.state, sync.msg || (sync.state === "idle" ? "Not synced yet" : ""));
}

// ---------------------------------------------------------------- TODAY
function viewToday() {
  const p = PLAN[viewDay], wd = weekDates()[viewDay], d = dkey(wd), isToday = viewDay === dayIdx();
  const strip = PLAN.map((x, i) => {
    const dd = dkey(weekDates()[i]); const full = x.list.length && doneSetsFor(dd, x) >= plannedSets(x);
    return `<button class="day ${i === viewDay ? "on" : ""} ${i === dayIdx() ? "today" : ""} ${full ? "done" : ""}" data-day="${i}"><small>${x.day}</small><b>${x.title.split(" ")[0]}</b></button>`;
  }).join("");
  if (!p.list.length) return `<div class="days">${strip}</div>
    <div class="card restday"><div class="big">🌿</div><h1>Rest day</h1><p class="muted">${esc(p.focus)}.</p>
    <p class="muted">Muscles grow while you rest. Eat well and sleep 7–9 hours.</p>
    <button class="btn ghost" data-act="weigh" style="margin-top:10px">Log today's weight</button></div>`;
  const total = plannedSets(p), done = doneSetsFor(d, p), pct = total ? done / total : 0;
  const C = 2 * Math.PI * 31;
  const mins = Math.round(p.list.reduce((a, [id, s, , rest]) => a + s * (0.9 + rest / 60), 0) + 8);
  const items = p.list.map(([id, sets, reps, rest], i) => {
    const e = EX[id], lg = exLog(d, id), n = (lg?.sets || []).filter(s => s.done).length, last = lastFor(id, d);
    const lastTxt = last ? `Last time: ${last.sets.map(s => (s.kg ? s.kg + "kg×" : "") + s.r).slice(0, 4).join(", ")}` : "";
    return `<button class="ex ${n >= sets ? "complete" : ""}" data-open="${i}">
      <div class="thumb"><img data-thumb="${id}" alt=""><span class="n">${i + 1}</span></div>
      <div><h3>${esc(e.name)}</h3><div class="meta">${sets} × ${esc(reps)} · rest ${rest}s</div>
      ${lastTxt ? `<div class="last">${esc(lastTxt)}</div>` : ""}
      <div class="prog">${[...Array(sets)].map((_, k) => `<i class="${k < n ? "on" : ""}"></i>`).join("")}</div></div>
      <span class="go">${n >= sets ? ICON.tick : ICON.chev}</span></button>`;
  }).join("");
  return `<div class="days">${strip}</div>
    <div class="hero">
      <div class="eyebrow">${isToday ? "Today" : p.day} · ${wd.toLocaleDateString(undefined, { day: "numeric", month: "short" })}</div>
      <h1>${esc(p.title)} day</h1><p>${esc(p.focus)}</p>
      <div class="stats"><div><b>${p.list.length}</b><small>exercises</small></div><div><b>${total}</b><small>sets</small></div><div><b>~${mins}</b><small>minutes</small></div></div>
      <div class="ringwrap"><svg viewBox="0 0 74 74"><circle cx="37" cy="37" r="31"/><circle class="v" cx="37" cy="37" r="31" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}"/></svg><b>${Math.round(pct * 100)}%</b></div>
    </div>
    <details class="card warm"><summary>Warm-up first · 8 min <span class="chip lime">Do this</span></summary><ul>
      <li>5 min easy treadmill, cycle or skipping</li><li>Arm circles, hip circles, 10 bodyweight squats</li>
      <li>First exercise: 2 light sets of 10 before your working sets</li></ul></details>
    <h2>Workout</h2><div class="list">${items}</div>
    <p class="muted" style="font-size:13px;margin-top:14px">Tip: when you hit the top of the rep range on every set, add 1–2.5 kg next time.</p>`;
}

// ---------------------------------------------------------------- WEEK
function viewWeek() {
  const wd = weekDates();
  const rows = PLAN.map((p, i) => {
    const d = dkey(wd[i]), full = p.list.length ? doneSetsFor(d, p) >= plannedSets(p) : false, some = dayStats(d).sets > 0;
    return `<button class="card wk ${i === dayIdx() ? "today" : ""}" data-goday="${i}"><span class="dname">${p.day}</span>
      <div><h3>${esc(p.title)}</h3><div class="muted" style="font-size:13px">${p.list.length ? p.list.length + " exercises · " + plannedSets(p) + " sets" : esc(p.focus)}</div>
      <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">${p.list.slice(0, 3).map(([id]) => `<span class="chip">${esc(EX[id].name.replace(/^(Barbell|Dumbbell) /, ""))}</span>`).join("")}${p.list.length > 3 ? `<span class="chip">+${p.list.length - 3}</span>` : ""}</div></div>
      <span class="tick ${full ? "on" : ""}">${full ? ICON.tick : some ? "•" : ""}</span></button>`;
  }).join("");
  const wkSets = wd.reduce((a, x) => a + dayStats(dkey(x)).sets, 0);
  return `<h1>Your week</h1><p class="muted">One muscle group a day, Sunday off. Every muscle also gets work on Saturday.</p>
    <div class="grid3" style="margin:14px 0 6px">
      <div class="card kpi"><b>${wd.filter((x, i) => PLAN[i].list.length && doneSetsFor(dkey(x), PLAN[i]) >= plannedSets(PLAN[i])).length}/6</b><small>days done</small></div>
      <div class="card kpi"><b>${wkSets}</b><small>sets this week</small></div>
      <div class="card kpi"><b>${streak()}</b><small>day streak</small></div></div>
    <div class="list" style="margin-top:12px">${rows}</div>`;
}

// ---------------------------------------------------------------- PROGRESS
function chartSVG(pts, goal) {
  if (pts.length < 2) return `<div class="muted" style="padding:28px 0;text-align:center">Log your weight a few times to see the graph.</div>`;
  const W = 600, H = 170, P = 18;
  const xs = pts.map(p => new Date(p[0]).getTime()), ys = pts.map(p => p[1]);
  let lo = Math.min(...ys), hi = Math.max(...ys); if (goal && goal < hi + 6) hi = Math.max(hi, goal); lo -= 0.8; hi += 0.8;
  const x0 = xs[0], x1 = xs[xs.length - 1] || x0 + 1;
  const X = t => P + (W - 2 * P) * (x1 === x0 ? 0.5 : (t - x0) / (x1 - x0)), Y = v => H - P - (H - 2 * P) * (v - lo) / (hi - lo);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${X(xs[i]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join("");
  const area = line + `L${X(x1)},${H - P}L${X(x0)},${H - P}Z`;
  const g = goal && goal <= hi ? `<line x1="${P}" x2="${W - P}" y1="${Y(goal)}" y2="${Y(goal)}" stroke="#c6f432" stroke-dasharray="5 6" stroke-opacity=".5"/><text x="${W - P}" y="${Y(goal) - 6}" fill="#c6f432" font-size="13" text-anchor="end">Goal ${goal} kg</text>` : "";
  const dots = pts.map((p, i) => `<circle cx="${X(xs[i])}" cy="${Y(p[1])}" r="3.5" fill="#c6f432"/>`).join("");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c6f432" stop-opacity=".28"/><stop offset="1" stop-color="#c6f432" stop-opacity="0"/></linearGradient></defs>
    <path d="${area}" fill="url(#ga)"/><path d="${line}" fill="none" stroke="#c6f432" stroke-width="2.5" vector-effect="non-scaling-stroke"/>${g}${dots}</svg>`;
}
function viewProgress() {
  const w = weights(), cur = w.length ? w[w.length - 1][1].kg : null, start = S.profile.startKg || (w.length ? w[0][1].kg : null);
  const goal = S.profile.goalKg, h = (S.profile.heightCm || 170) / 100;
  const diff = cur && start ? cur - start : 0;
  const prog = cur && start && goal && goal !== start ? Math.max(0, Math.min(1, (cur - start) / (goal - start))) : 0;
  const bmi = cur ? cur / (h * h) : null;
  const M = [["chest", "Chest"], ["arm", "Arms"], ["shoulders", "Shoulders"], ["waist", "Waist"], ["thigh", "Thighs"], ["calf", "Calves"]];
  const meas = M.map(([k, n]) => { const v = latestMeasure(k); return `<div><small>${n}</small><b>${v ? fmt(v[1]) + '<small> cm</small>' : "—"}</b>${v && v[1] !== v[0] ? `<span class="delta ${v[1] >= v[0] ? "up" : "down"}">${v[1] >= v[0] ? "+" : ""}${fmt(v[1] - v[0])}</span>` : ""}</div>`; }).join("");
  // monthly stats
  const days = Object.keys(S.logs).filter(d => dayStats(d).sets).sort().reverse();
  const month = dkey().slice(0, 7), mDays = days.filter(d => d.startsWith(month));
  const hist = days.slice(0, 8).map(d => { const st = dayStats(d), dt = new Date(d + "T12:00"); const p = PLAN[dayIdx(dt)];
    return `<div class="hist"><div><b>${esc(p.title)}</b><div class="muted" style="font-size:13px">${dt.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</div></div><div style="text-align:right"><b>${st.sets} sets</b><div class="muted" style="font-size:13px">${Math.round(st.vol).toLocaleString()} kg lifted</div></div></div>`; }).join("");
  return `<h1>Progress</h1>
    <div class="card" style="margin-top:12px">
      <div class="row between"><div class="kpi"><small>Body weight</small><b>${cur ? fmt(cur) + " kg" : "—"}</b>
        ${cur && start ? `<span class="delta ${diff >= 0 ? "up" : "down"}">${diff >= 0 ? "+" : ""}${fmt(diff)} kg since start</span>` : `<span class="muted" style="font-size:13px">Log it once a week, same time, before breakfast</span>`}</div>
        <button class="btn small" data-act="weigh">+ Log weight</button></div>
      ${goal ? `<div class="bar"><i style="width:${prog * 100}%"></i></div><div class="row between muted" style="font-size:12px;margin-top:6px"><span>Start ${start ?? "—"} kg</span><span>${Math.round(prog * 100)}% to goal</span><span>Goal ${goal} kg</span></div>` : `<p class="muted" style="font-size:13px;margin:10px 0 0">Set a goal weight in <b>Me</b> to see how close you are.</p>`}
      ${chartSVG(w.map(([d, v]) => [d + "T12:00", v.kg]), goal)}
      ${bmi ? `<div class="muted" style="font-size:13px">BMI ${fmt(bmi)} · ${bmi < 18.5 ? "under the healthy range (18.5–25)" : bmi < 25 ? "healthy range" : "above 25"}</div>` : ""}
    </div>
    <h2 class="row between"><span>Body size</span><button class="btn small ghost" data-act="measure">Update</button></h2>
    <div class="meas">${meas}</div>
    <h2>This month</h2>
    <div class="grid3"><div class="card kpi"><b>${mDays.length}</b><small>workouts</small></div><div class="card kpi"><b>${mDays.reduce((a, d) => a + dayStats(d).sets, 0)}</b><small>sets</small></div><div class="card kpi"><b>${streak()}</b><small>streak</small></div></div>
    <h2>History</h2><div class="card" style="padding:4px 16px">${hist || '<div class="muted" style="padding:16px 0">Your finished workouts will show here.</div>'}</div>`;
}

// ---------------------------------------------------------------- ME
function viewMe() {
  const P = S.profile;
  return `<h1>Me</h1>
    <div class="card" style="margin-top:12px">
      <label class="f"><span>Name</span><input class="in" id="pName" value="${esc(P.name)}" maxlength="30" placeholder="Your name"></label>
      <div class="grid3">
        <label class="f"><span>Height (cm)</span><input class="in" id="pH" type="number" inputmode="decimal" value="${P.heightCm ?? ""}"></label>
        <label class="f"><span>Start (kg)</span><input class="in" id="pS" type="number" inputmode="decimal" value="${P.startKg ?? ""}"></label>
        <label class="f"><span>Goal (kg)</span><input class="in" id="pG" type="number" inputmode="decimal" value="${P.goalKg ?? ""}"></label>
      </div>
      <button class="btn" data-act="saveProfile" style="margin-top:14px">Save</button>
    </div>
    <h2>Cloud backup</h2>
    <div class="card">
      <div id="syncState" class="sync"><i></i></div>
      <p class="muted" style="font-size:13px;margin:10px 0 8px">Everything is saved on this phone and backed up to the cloud. To open your data on another phone or laptop, use this private code there. Don't share it.</p>
      <div class="code" id="code">${esc(S.key.match(/.{1,4}/g).join("-"))}</div>
      <div class="grid2" style="margin-top:10px"><button class="btn small ghost" data-act="copy">Copy code</button><button class="btn small ghost" data-act="usecode">Use another code</button></div>
    </div>
    <h2>Eating to gain weight</h2>
    <div class="card tips"><ul style="margin:0;padding-left:18px">
      <li>Eat a bit more than you burn: about 300–500 extra calories a day.</li>
      <li>Protein at every meal: eggs, chicken, fish, paneer, dal, curd, milk. Aim for roughly 1.6–2 g per kg of body weight a day.</li>
      <li>Carbs fuel training: rice, roti, oats, bananas, potatoes.</li>
      <li>Easy calories: peanut butter, nuts, milk shakes, ghee in moderation.</li>
      <li>Sleep 7–9 hours. Aim to gain about 0.25–0.5 kg a week.</li></ul></div>
    <h2>Data</h2>
    <div class="card"><button class="btn danger" data-act="reset">Clear data on this phone</button></div>
    <p class="muted" style="font-size:12px;text-align:center;margin-top:18px">Gym Tracker · part of Gesture Gym · made by Ali Hussain</p>`;
}

// ---------------------------------------------------------------- global clicks
document.addEventListener("click", e => {
  const t = e.target.closest("[data-day],[data-goday],[data-open],[data-act]"); if (!t) return;
  if (t.dataset.day) { viewDay = +t.dataset.day; render(); return; }
  if (t.dataset.goday) { viewDay = +t.dataset.goday; tab = "today"; document.querySelectorAll("#tabs button").forEach(x => x.classList.toggle("on", x.dataset.tab === "today")); render(); scrollTo({ top: 0 }); return; }
  if (t.dataset.open) { openExercise(viewDay, +t.dataset.open); return; }
  const a = t.dataset.act;
  if (a === "weigh") weighModal();
  else if (a === "measure") measureModal();
  else if (a === "saveProfile") {
    const n = v => { const x = parseFloat(v); return isFinite(x) && x > 0 ? x : null; };
    S.profile = { ...S.profile, name: $("#pName").value.trim().slice(0, 30), heightCm: n($("#pH").value), startKg: n($("#pS").value), goalKg: n($("#pG").value), t: now() };
    save(); render(); toast("Saved"); track("gym_profile_saved");
  } else if (a === "copy") {
    const c = S.key.match(/.{1,4}/g).join("-");
    (navigator.clipboard?.writeText(c) || Promise.reject()).then(() => toast("Code copied"), () => prompt("Copy your code", c));
  } else if (a === "usecode") codeModal();
  else if (a === "reset") {
    if (confirm("Clear all Gym Tracker data on this phone? Your cloud backup stays, and you can restore it with your code.")) {
      const k = S.key; S = blank(); S.key = k; save(false); render(); toast("Cleared on this phone");
    }
  }
});

function weighModal() {
  const d = dkey(), cur = S.body[d]?.kg || weights().slice(-1)[0]?.[1].kg || S.profile.startKg || "";
  modal(`<h3 style="font-size:20px">Today's weight</h3><p class="muted" style="margin:4px 0 0">Best measured in the morning before breakfast.</p>
    <label class="f"><span>Weight (kg)</span><input class="in" id="wIn" type="number" inputmode="decimal" step="0.1" value="${cur}"></label>
    <div class="grid2" style="margin-top:14px"><button class="btn ghost" id="mCancel">Cancel</button><button class="btn" id="mOk">Save</button></div>`, c => {
    $("#mCancel", c).onclick = closeModal;
    $("#mOk", c).onclick = () => {
      const v = parseFloat($("#wIn", c).value); if (!(v > 20 && v < 300)) { toast("Enter your weight in kg"); return; }
      S.body[d] = { ...(S.body[d] || {}), kg: v, t: now() };
      if (!S.profile.startKg) { S.profile.startKg = v; S.profile.t = now(); }
      save(); closeModal(); render(); toast("Weight saved"); track("gym_weight_logged");
    };
    setTimeout(() => $("#wIn", c).select(), 50);
  });
}
function measureModal() {
  const d = dkey(), F = [["chest", "Chest"], ["arm", "Arm (flexed)"], ["shoulders", "Shoulders"], ["waist", "Waist (at navel)"], ["thigh", "Thigh"], ["calf", "Calf"]];
  const last = k => latestMeasure(k)?.[1] ?? "";
  modal(`<h3 style="font-size:20px">Body size (cm)</h3><p class="muted" style="margin:4px 0 0">Use a soft tape, relaxed, same spot each time. Every 2–4 weeks is enough.</p>
    <div class="grid2">${F.map(([k, n]) => `<label class="f"><span>${n}</span><input class="in" data-m="${k}" type="number" inputmode="decimal" step="0.1" value="${last(k)}"></label>`).join("")}</div>
    <div class="grid2" style="margin-top:14px"><button class="btn ghost" id="mCancel">Cancel</button><button class="btn" id="mOk">Save</button></div>`, c => {
    $("#mCancel", c).onclick = closeModal;
    $("#mOk", c).onclick = () => {
      const e = { ...(S.body[d] || {}) }; let any = false;
      c.querySelectorAll("[data-m]").forEach(i => { const v = parseFloat(i.value); if (v > 5 && v < 300) { e[i.dataset.m] = v; any = true; } });
      if (!any) { toast("Fill at least one"); return; }
      e.t = now(); S.body[d] = e; save(); closeModal(); render(); toast("Saved"); track("gym_measure_logged");
    };
  });
}
function codeModal() {
  modal(`<h3 style="font-size:20px">Use a code</h3><p class="muted" style="margin:4px 0 0">Paste the code from your other device. Data on both will be combined.</p>
    <label class="f"><span>Code</span><input class="in" id="cIn" placeholder="xxxx-xxxx-…" autocomplete="off" autocapitalize="off"></label>
    <div class="grid2" style="margin-top:14px"><button class="btn ghost" id="mCancel">Cancel</button><button class="btn" id="mOk">Load</button></div>`, c => {
    $("#mCancel", c).onclick = closeModal;
    $("#mOk", c).onclick = async () => {
      const k = $("#cIn", c).value.toLowerCase().replace(/[^0-9a-f]/g, "");
      if (k.length !== 32) { toast("That code doesn't look right"); return; }
      try {
        const r = await rpc("gym_load", { p_key: k });
        if (!r) { toast("No data found for that code"); return; }
        S.key = k; merge(r); save(); closeModal(); render(); toast("Data loaded"); track("gym_code_used");
      } catch (_) { toast("Couldn't reach the cloud"); }
    };
  });
}

// ---------------------------------------------------------------- 3D coach + exercise sheet
let coach = null, coachP = null, thumbR = null, cur = { day: 0, i: 0 };
const THUMB_V = "4"; const THUMBS = {};
try { Object.assign(THUMBS, JSON.parse(localStorage.getItem("gym_thumbs_" + THUMB_V) || "{}")); } catch (_) {}
function loadCoach() {
  if (!coachP) coachP = import("./trainer.js").then(m => { coach = new m.Trainer($("#coach")); window.__Trainer = m.Trainer; return coach; });
  return coachP;
}
async function fillThumbs() {
  const imgs = [...document.querySelectorAll("img[data-thumb]")];
  const need = imgs.filter(im => { const t = THUMBS[im.dataset.thumb]; if (t) { im.src = t; im.classList.add("ok"); } return !t; });
  if (!need.length) return;
  await loadCoach();
  await new Promise(r => (window.requestIdleCallback || setTimeout)(r, { timeout: 400 }));
  if (!thumbR) {
    const cv = document.createElement("canvas"); cv.style.cssText = "position:fixed;left:-9999px;top:0;width:180px;height:180px";
    document.body.appendChild(cv); thumbR = new window.__Trainer(cv); thumbR.renderer.setPixelRatio(1);
  }
  for (const im of need) {
    const id = im.dataset.thumb, e = EX[id];
    if (!THUMBS[id]) {
      thumbR.setExercise({ ...e, cam: { ...(e.cam || {}), dist: (e.cam?.dist ?? 4.2) * 0.72 } });
      thumbR.apply(e.hold ? 0 : 0.62); thumbR.resize(); thumbR.frameCamera();
      thumbR.renderer.render(thumbR.scene, thumbR.camera);
      THUMBS[id] = thumbR.canvas.toDataURL("image/png");
    }
    document.querySelectorAll(`img[data-thumb="${id}"]`).forEach(x => { x.src = THUMBS[id]; x.classList.add("ok"); });
    await new Promise(r => setTimeout(r, 0));
  }
  try { localStorage.setItem("gym_thumbs_" + THUMB_V, JSON.stringify(THUMBS)); } catch (_) {}
}

async function openExercise(day, i) {
  cur = { day, i };
  const sh = $("#sheet"); sh.classList.add("open"); sh.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  history.pushState({ sheet: 1 }, "");
  drawSheet();
  $("#coachLoading").classList.remove("off");
  const c = await loadCoach();
  const [id] = PLAN[cur.day].list[cur.i];
  c.setExercise(EX[id]); c.playing = true; $("#play").textContent = "Pause"; c.start();
  $("#coachLoading").classList.add("off");
  $("#hint").style.opacity = 1; setTimeout(() => $("#hint").style.opacity = 0, 2600);
  track("gym_exercise_open", { exercise: id });
}
function closeSheet(fromPop) {
  const sh = $("#sheet"); if (!sh.classList.contains("open")) return;
  sh.classList.remove("open"); sh.setAttribute("aria-hidden", "true"); document.body.style.overflow = "";
  coach && coach.stop(); render();
  if (!fromPop && history.state?.sheet) history.back();
}
window.addEventListener("popstate", () => closeSheet(true));
$("#close").onclick = () => closeSheet();
$("#play").onclick = () => { if (!coach) return; coach.playing = !coach.playing; $("#play").textContent = coach.playing ? "Pause" : "Play"; };
$("#speed").onclick = () => { if (!coach) return; coach.speed = coach.speed === 1 ? 0.5 : coach.speed === 0.5 ? 1.5 : 1; $("#speed").textContent = coach.speed + "×"; };
$("#view3d").onclick = () => coach && coach.resetView();
document.addEventListener("visibilitychange", () => { if (!coach) return; if (document.hidden) coach.stop(); else if ($("#sheet").classList.contains("open")) coach.start(); });

function drawSheet() {
  const p = PLAN[cur.day], [id, sets, reps, rest] = p.list[cur.i], e = EX[id], d = dkey(weekDates()[cur.day]);
  const lg = ensureLog(d, id, sets);
  const chips = [...(e.primary || []).map(m => `<span class="chip p">${MUSCLE_NAMES[m]}</span>`), ...(e.secondary || []).map(m => `<span class="chip s">${MUSCLE_NAMES[m]}</span>`)].join("");
  const last = lastFor(id, d);
  const isBW = /Bodyweight|Mat/.test(e.equip) && !/plate/.test(e.equip);
  const rows = lg.sets.map((s, k) => `<div class="set ${s.done ? "done" : ""}" data-set="${k}">
      <span class="no">${k + 1}</span>
      <div class="step"><button data-inc="kg:-2.5">−</button><input data-f="kg" inputmode="decimal" value="${s.kg ?? ""}" placeholder="${isBW ? "BW" : "0"}"><em>kg</em><button data-inc="kg:2.5">+</button></div>
      <div class="step"><button data-inc="r:-1">−</button><input data-f="r" inputmode="numeric" value="${s.r ?? ""}" placeholder="0"><em>${e.hold ? "s" : ""}</em><button data-inc="r:1">+</button></div>
      <button class="check" data-done="${k}">${ICON.tick}</button></div>`).join("");
  const first = cur.i === 0, lastEx = cur.i === p.list.length - 1;
  $("#sheetBody").innerHTML = `<div class="grab"></div>
    <div class="muted" style="font-size:13px;font-weight:600">${p.title} · ${cur.i + 1} of ${p.list.length}</div>
    <h1>${esc(e.name)}</h1>
    <div class="muted" style="font-size:14px">${esc(e.equip)} · ${sets} × ${esc(reps)} · rest ${rest}s</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">${chips}</div>
    <h2 class="row between"><span>Your sets</span>${last ? `<span class="muted" style="font-size:13px;font-weight:500">Last: ${last.sets.map(s => (s.kg ? s.kg + "×" : "") + s.r).join(", ")}</span>` : ""}</h2>
    <div class="sethead"><span>Set</span><span>Weight</span><span>${e.hold ? "Seconds" : "Reps"}</span><span>Done</span></div>
    <div class="sets" id="sets">${rows}</div>
    <button class="addset" data-addset="1">+ Add a set</button>
    <h2>How to do it</h2>
    <div class="how">
      <div class="card"><h3>Set up</h3><ul>${e.setup.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
      <div class="card do"><h3>Movement</h3><ol>${e.cues.map(x => `<li>${esc(x)}</li>`).join("")}</ol></div>
      <div class="card"><h3>Breathing</h3><p style="margin:0">${esc(e.breathe)}</p></div>
      <div class="card avoid"><h3>Avoid</h3><ul>${e.avoid.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
    </div>
    <div class="navbar"><button class="btn ghost" id="prevEx" ${first ? "disabled style='opacity:.4'" : ""}>${ICON.prev}</button>
      <button class="btn" id="nextEx">${lastEx ? "Finish workout" : "Next: " + esc(EX[p.list[cur.i + 1][0]].name)}</button></div>`;
  $("#prevEx").onclick = () => { if (!first) switchEx(cur.i - 1); };
  $("#nextEx").onclick = () => { if (!lastEx) switchEx(cur.i + 1); else finishWorkout(); };
  $("#sheetBody").scrollTop = 0;
}
function switchEx(i) {
  cur.i = i; drawSheet();
  const [id] = PLAN[cur.day].list[i]; coach && coach.setExercise(EX[id]);
}
function ensureLog(d, id, sets) {
  S.logs[d] ||= {};
  let lg = S.logs[d][id];
  if (!lg) {
    const last = lastFor(id, d);
    lg = { t: 0, sets: [...Array(sets)].map((_, k) => { const ls = last?.sets[Math.min(k, last.sets.length - 1)]; return { kg: ls?.kg ?? null, r: ls?.r ?? null, done: false }; }) };
    S.logs[d][id] = lg;              // not saved until something is ticked (t = 0)
  }
  return lg;
}
function curLog() { const p = PLAN[cur.day], [id, sets] = p.list[cur.i]; return ensureLog(dkey(weekDates()[cur.day]), id, sets); }
$("#sheetBody").addEventListener("click", e => {
  const inc = e.target.closest("[data-inc]"), dn = e.target.closest("[data-done]"), add = e.target.closest("[data-addset]");
  const lg = curLog();
  if (inc) {
    const row = inc.closest("[data-set]"), k = +row.dataset.set, [f, by] = inc.dataset.inc.split(":"); const s = lg.sets[k];
    const v = Math.max(0, (+s[f] || 0) + +by); s[f] = f === "kg" ? Math.round(v * 4) / 4 : Math.round(v);
    $(`[data-f="${f}"]`, row).value = s[f] || ""; if (s.done) { lg.t = now(); save(); }
    if (navigator.vibrate) navigator.vibrate(6);
  } else if (dn) {
    const k = +dn.dataset.done, s = lg.sets[k], row = dn.closest("[data-set]");
    readRow(row, s);
    s.done = !s.done; lg.t = now();
    // carry the numbers down to empty later sets
    if (s.done) for (let j = k + 1; j < lg.sets.length; j++) { const n = lg.sets[j]; if (!n.done) { if (n.kg == null && s.kg != null) n.kg = s.kg; if (n.r == null && s.r != null) n.r = s.r; } }
    save(); drawSheetSets();
    if (s.done) {
      if (navigator.vibrate) navigator.vibrate(20);
      const p = PLAN[cur.day], [, , , rest] = p.list[cur.i];
      const remaining = lg.sets.some(x => !x.done);
      startRest(rest, remaining ? `Set ${k + 2} of ${EX[p.list[cur.i][0]].name}` : cur.i < p.list.length - 1 ? `Next: ${EX[p.list[cur.i + 1][0]].name}` : "Last set done!");
      track("gym_set_done", { exercise: p.list[cur.i][0], set: k + 1, kg: s.kg, reps: s.r });
    }
  } else if (add) {
    const lastS = lg.sets[lg.sets.length - 1]; lg.sets.push({ kg: lastS?.kg ?? null, r: lastS?.r ?? null, done: false }); lg.t = now(); save(); drawSheetSets();
  }
});
$("#sheetBody").addEventListener("change", e => {
  const inp = e.target.closest("input[data-f]"); if (!inp) return;
  const row = inp.closest("[data-set]"), lg = curLog(), s = lg.sets[+row.dataset.set];
  readRow(row, s); if (s.done || lg.t) { lg.t = now(); save(); }
});
function readRow(row, s) {
  const kg = parseFloat($('[data-f="kg"]', row).value), r = parseFloat($('[data-f="r"]', row).value);
  s.kg = isFinite(kg) ? kg : null; s.r = isFinite(r) ? Math.round(r) : null;
}
function drawSheetSets() {
  const lg = curLog(), e = EX[PLAN[cur.day].list[cur.i][0]], isBW = /Bodyweight|Mat/.test(e.equip) && !/plate/.test(e.equip);
  $("#sets").innerHTML = lg.sets.map((s, k) => `<div class="set ${s.done ? "done" : ""}" data-set="${k}">
      <span class="no">${k + 1}</span>
      <div class="step"><button data-inc="kg:-2.5">−</button><input data-f="kg" inputmode="decimal" value="${s.kg ?? ""}" placeholder="${isBW ? "BW" : "0"}"><em>kg</em><button data-inc="kg:2.5">+</button></div>
      <div class="step"><button data-inc="r:-1">−</button><input data-f="r" inputmode="numeric" value="${s.r ?? ""}" placeholder="0"><em>${e.hold ? "s" : ""}</em><button data-inc="r:1">+</button></div>
      <button class="check" data-done="${k}">${ICON.tick}</button></div>`).join("");
}
function finishWorkout() {
  const d = dkey(weekDates()[cur.day]), st = dayStats(d);
  closeSheet(); stopRest();
  modal(`<div style="text-align:center"><div style="font-size:48px">💪</div><h3 style="font-size:22px">Workout done</h3>
    <p class="muted">${st.sets} sets · ${Math.round(st.vol).toLocaleString()} kg lifted</p>
    <p class="muted" style="font-size:14px">Eat a protein-rich meal in the next couple of hours. See you tomorrow.</p>
    <button class="btn" id="mOk" style="margin-top:8px">Nice</button></div>`, c => { $("#mOk", c).onclick = closeModal; });
  track("gym_workout_done", { day: PLAN[cur.day].title, sets: st.sets });
}

// ---------------------------------------------------------------- rest timer
let restEnd = 0, restLen = 0, restRaf = 0, beeped = false;
function startRest(sec, next) {
  restLen = sec; restEnd = now() + sec * 1000; beeped = false;
  $("#restNext").textContent = next; $("#rest").hidden = false; $("#rest").classList.remove("over");
  cancelAnimationFrame(restRaf); tickRest();
}
function stopRest() { $("#rest").hidden = true; cancelAnimationFrame(restRaf); }
function tickRest() {
  const left = (restEnd - now()) / 1000;
  $("#restT").textContent = left > 0 ? Math.ceil(left) : "Go";
  $("#restArc").style.strokeDashoffset = 119.4 * (1 - Math.max(0, left) / restLen);
  if (left <= 0 && !beeped) { beeped = true; $("#rest").classList.add("over"); beep(); if (navigator.vibrate) navigator.vibrate([120, 80, 120]); setTimeout(() => { if (beeped && restEnd - now() < -9000) stopRest(); }, 10000); }
  if (left > -10) restRaf = requestAnimationFrame(tickRest); else stopRest();
}
$("#restSkip").onclick = stopRest;
$("#restPlus").onclick = () => { restEnd += 15000; restLen += 15; beeped = false; $("#rest").classList.remove("over"); cancelAnimationFrame(restRaf); tickRest(); };
let actx;
function beep() {
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    for (const [f, t0] of [[880, 0], [1175, 0.18]]) {
      const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = f; o.connect(g); g.connect(actx.destination);
      const t = actx.currentTime + t0; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.start(t); o.stop(t + 0.18);
    }
  } catch (_) {}
}
document.addEventListener("pointerdown", () => { try { actx ||= new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch (_) {} }, { once: true });

// ---------------------------------------------------------------- boot
render();
pull();
if (S.player) try { window.GGA && GGA.identify && GGA.identify(S.player, { name: S.profile.name }); } catch (_) {}
track("gym_open", { day: PLAN[dayIdx()].title });
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
// warm the 3D coach after first paint so the first tap is instant
(window.requestIdleCallback || setTimeout)(() => loadCoach(), { timeout: 1500 });

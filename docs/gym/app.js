// Gym Tracker app: plan, set logging, rest timer, body progress, cloud sync (Supabase) and the 3D coach.
import { EX, MUSCLE_NAMES } from "./exercises.js";
import { GROUPS } from "./library.js";
import { makePlan, GOALS, pickerLists, dose, LIB_COUNT, allowed } from "./plan.js";
import * as Social from "./social.js";
import * as Fuel from "./fuel.js";

// ---------------------------------------------------------------- config
const SUPA_URL = window.GG_SUPA_URL || "https://wsagsgnfwbappqnvbrhp.supabase.co";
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
S.body ||= {}; S.logs ||= {}; S.food ||= {}; S.profile ||= blank().profile; S.flags ||= {}; S.best ||= 0;
window.__gymGender = S.profile.gender === "f" ? "f" : "m";
// weekly plan: personal, goal-based, editable (older users keep the original 6-day muscle-gain plan)
if (!S.plan?.week) { S.plan = makePlan({ goal: "gain", days: 6, place: "gym", level: "regular" }); S.plan.t = 0; }
let PLAN = S.plan.week;
const cleanPlan = () => { for (const d of S.plan.week) d.list = d.list.filter(x => EX[x[0]]); PLAN = S.plan.week; };
cleanPlan();
// one private key shared with Gesture Gym (account.js); keep any older Gym Tracker backup attached
if (window.GGAccount) { const k = GGAccount.key(); if (S.key !== k) { if (S.key && Object.keys(S.logs).length) S.oldKey = S.key; S.key = k; } }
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
  S.food = Fuel.mergeFood(S.food, remote.food);
  if ((remote.profile?.t || 0) > (S.profile.t || 0)) S.profile = { ...S.profile, ...remote.profile };
  if (remote.plan?.week && (remote.plan.t || 0) > (S.plan?.t || 0)) { S.plan = remote.plan; cleanPlan(); }
  if (remote.flags?.setupDone) S.flags.setupDone = true;
}
async function pull() {
  setSync("busy", "Syncing…");
  try {
    const r = await rpc("gym_load", { p_key: S.key }); merge(r);
    if (S.oldKey) { try { merge(await rpc("gym_load", { p_key: S.oldKey })); } catch (_) {} }
    save(false); setSync("ok", "Saved to cloud"); render(); if (S.oldKey) push();
  }
  catch (e) { setSync("err", String(e.message).startsWith("404") ? "Cloud not set up yet. Saved on this phone." : "Offline. Saved on this phone."); }
}
async function push() {
  if (!navigator.onLine) { setSync("err", "Offline. Saved on this phone."); return; }
  setSync("busy", "Saving…");
  try {
    const remote = await rpc("gym_load", { p_key: S.key }).catch(() => null);
    if (remote) merge(remote);
    await rpc("gym_save", { p_key: S.key, p_player: S.player || null, p_name: S.profile.name || null, p_data: { v: 3, profile: S.profile, body: S.body, logs: S.logs, food: recentFood(), plan: S.plan, flags: { setupDone: !!S.flags.setupDone } } });
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (_) {}
    setSync("ok", "Saved to cloud");
    if (S.oldKey) { delete S.oldKey; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (_) {} }
    Social.pushStats();
  } catch (e) { setSync("err", String(e.message).startsWith("404") ? "Cloud not set up yet. Saved on this phone." : "Couldn't reach the cloud. Saved on this phone."); }
}
function recentFood() {           // keep the last ~120 days of food in the cloud copy
  const cut = dkey(new Date(Date.now() - 120 * 864e5)), out = {};
  for (const [d, v] of Object.entries(S.food || {})) if (d >= cut) out[d] = v;
  return out;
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

// ---------------------------------------------------------------- stats, XP, levels, badges, PRs
const isoWeek = (d0 = new Date()) => {
  const d = new Date(Date.UTC(d0.getFullYear(), d0.getMonth(), d0.getDate()));
  const day = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() + 4 - day);
  const y = d.getUTCFullYear(), w = Math.ceil(((d - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7);
  return `${y}-W${String(w).padStart(2, "0")}`;
};
const xpFor = L => 50 * L * (L - 1);                       // XP needed to reach level L
const levelOf = xp => Math.max(1, Math.floor((1 + Math.sqrt(1 + 0.08 * xp)) / 2));
// best weight per exercise before a given day (for PRs)
function bestBefore(id, before) {
  let best = 0;
  for (const [d, L] of Object.entries(S.logs)) if (d < before) for (const st of L[id]?.sets || []) if (st.done) best = Math.max(best, +st.kg || 0);
  return best;
}
function prsOn(d) {
  let n = 0;
  for (const [id, L] of Object.entries(S.logs[d] || {})) {
    const top = Math.max(0, ...(L.sets || []).filter(x => x.done).map(x => +x.kg || 0));
    const prev = bestBefore(id, d);
    if (top > 0 && prev > 0 && top > prev) n++;
  }
  return n;
}
function dayCard(d) {
  const st = dayStats(d); if (!st.sets) return null;
  const dt = new Date(d + "T12:00"), p = PLAN[dayIdx(dt)];
  const ids = Object.keys(S.logs[d] || {}).filter(id => (S.logs[d][id].sets || []).some(x => x.done));
  return { day: d, title: p.list.length ? p.title : "Bonus", sets: st.sets, volume: Math.round(st.vol), exercises: ids.length, prs: prsOn(d), firstEx: ids[0] || "bench_press",
    complete: p.list.length ? doneSetsFor(d, p) >= plannedSets(p) : true, kcal: Fuel.burned(d).kcal, minutes: Fuel.burned(d).minutes,
    dateLabel: dt.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }) };
}
export const BADGES = [
  { id: "first", icon: "🏁", name: "First workout", desc: "Finish your first workout", t: s => s.total_workouts >= 1 },
  { id: "w10", icon: "💪", name: "Ten strong", desc: "10 workouts", t: s => s.total_workouts >= 10 },
  { id: "w50", icon: "🏆", name: "Half century", desc: "50 workouts", t: s => s.total_workouts >= 50 },
  { id: "s3", icon: "🔥", name: "On fire", desc: "3-day streak", t: s => s.best_streak >= 3 },
  { id: "s7", icon: "⚡", name: "Unstoppable", desc: "7-day streak", t: s => s.best_streak >= 7 },
  { id: "s30", icon: "👑", name: "Iron habit", desc: "30-day streak", t: s => s.best_streak >= 30 },
  { id: "sets100", icon: "💯", name: "Century", desc: "100 sets done", t: s => s.total_sets >= 100 },
  { id: "ton10", icon: "🏋️", name: "10 tonnes", desc: "Lift 10,000 kg in total", t: s => s.total_volume >= 10000 },
  { id: "fullweek", icon: "📅", name: "Perfect week", desc: "6 workouts in one week", t: s => s.max_week >= 6 },
  { id: "pr", icon: "🥇", name: "Record breaker", desc: "Set a personal record", t: s => s.total_prs >= 1 },
  { id: "weigh", icon: "⚖️", name: "Tracker", desc: "Log your weight 4 times", t: s => s.weigh_ins >= 4 },
  { id: "friend", icon: "🤝", name: "Gym buddy", desc: "Add your first friend", t: () => (S.flags.friends || 0) >= 1 },
  { id: "share", icon: "📣", name: "Show-off", desc: "Share a workout card", t: () => (S.flags.shared || 0) >= 1 },
];
const badgeIcon = id => BADGES.find(b => b.id === id)?.icon || "⭐";
const badgeName = id => BADGES.find(b => b.id === id)?.name || id;
let _stats = null, _statsAt = "";
function computeStats() {
  const sig = JSON.stringify([Object.keys(S.logs).length, S.logs[dkey()], Object.keys(S.body).length, S.flags, dkey()]);
  if (_stats && _statsAt === sig) return _stats;
  const days = Object.keys(S.logs).filter(d => dayStats(d).sets > 0).sort();
  const workoutDays = days.filter(d => dayStats(d).sets >= 3);
  let total_sets = 0, total_volume = 0, full = 0, total_prs = 0;
  const weeks = {};
  for (const d of days) {
    const st = dayStats(d); total_sets += st.sets; total_volume += st.vol;
    const p = PLAN[dayIdx(new Date(d + "T12:00"))];
    if (p.list.length && doneSetsFor(d, p) >= plannedSets(p)) full++;
    total_prs += prsOn(d);
    if (st.sets >= 3) { const w = isoWeek(new Date(d + "T12:00")); weeks[w] = (weeks[w] || 0) + 1; }
  }
  const wk = isoWeek(), wd = weekDates().map(x => dkey(x));
  let week_sets = 0, week_volume = 0, week_workouts = 0;
  for (const d of wd) { const st = dayStats(d); week_sets += st.sets; week_volume += st.vol; if (st.sets >= 3) week_workouts++; }
  const cur = streak(); S.best = Math.max(S.best || 0, cur);
  const weigh_ins = Object.values(S.body).filter(v => v.kg).length;
  const xp = total_sets * 10 + workoutDays.length * 40 + full * 30 + weigh_ins * 5 + total_prs * 25;
  const level = levelOf(xp);
  const st = { v: 1, streak: cur, best_streak: S.best, last_day: cur > 0 ? dkey() : (days[days.length - 1] || ""), week: wk,
    week_workouts, week_sets, week_volume: Math.round(week_volume), xp, level, lvl_from: xpFor(level), lvl_to: xpFor(level + 1),
    total_sets, total_workouts: workoutDays.length, total_volume: Math.round(total_volume), total_prs, weigh_ins,
    max_week: Math.max(0, ...Object.values(weeks)), days: days.slice(-60), today: null, badges: [], daily: {}, goal: S.plan.goal };
  for (const d of days.slice(-35)) {
    const ds = dayStats(d); let mins = 0;
    for (const [id, L] of Object.entries(S.logs[d] || {})) if (EX[id]?.unit === "min") for (const x of L.sets || []) if (x.done) mins += +x.r || 0;
    st.daily[d] = [ds.sets, Math.round(ds.vol), ds.sets >= 3 || mins >= 10 ? 1 : 0, mins];
  }
  const last = days[days.length - 1]; if (last) st.today = (({ day, title, sets, volume, exercises, prs }) => ({ day, title, sets, volume, exercises, prs }))(dayCard(last));
  st.badges = BADGES.filter(b => b.t(st)).map(b => b.id);
  _stats = st; _statsAt = sig; return st;
}
function checkBadges() {
  const had = new Set(S.flags.badges || []), now = computeStats().badges;
  const fresh = now.filter(b => !had.has(b));
  S.flags.badges = now;
  if (fresh.length && had.size + fresh.length > 0 && S.flags.badgesInit) setTimeout(() => { toast(`${badgeIcon(fresh[0])} Badge unlocked: ${badgeName(fresh[0])}`); confetti(); }, 600);
  S.flags.badgesInit = true;
}

// ---------------------------------------------------------------- confetti
function confetti() {
  const c = document.createElement("canvas"); c.className = "confetti"; document.body.appendChild(c);
  const W = c.width = innerWidth * devicePixelRatio, H = c.height = innerHeight * devicePixelRatio, x = c.getContext("2d");
  const cols = ["#c6f432", "#ff6a3d", "#ffb547", "#6cc3ff", "#ffffff"];
  const P = [...Array(140)].map(() => ({ x: W / 2 + (Math.random() - 0.5) * W * 0.3, y: H * 0.35, vx: (Math.random() - 0.5) * 22, vy: -Math.random() * 26 - 8, r: Math.random() * 6 + 4, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.3, c: cols[Math.random() * 5 | 0] }));
  let t = 0;
  (function f() {
    x.clearRect(0, 0, W, H); t++;
    for (const p of P) { p.vy += 0.7; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); x.restore(); }
    if (t < 140) requestAnimationFrame(f); else c.remove();
  })();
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
document.addEventListener("click", e => { const g = e.target.closest("[data-tab-go]"); if (g) document.querySelector(`#tabs [data-tab="${g.dataset.tabGo}"]`)?.click(); });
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
  else if (tab === "friends") { v.innerHTML = Social.viewFriends(); Social.bindSearch(); if (!render._soc) { render._soc = 1; Social.afterFriends().finally(() => render._soc = 0); } }
  else v.innerHTML = viewMe();
  if (tab === "today") fillThumbs();
  const st = computeStats(); $("#lvlPill").innerHTML = `<b>🔥 ${st.streak}</b><span>Lv ${st.level}</span>`;
  const inc = (window.__socInc = Social.incoming()); const fb = document.querySelector('#tabs [data-tab="friends"]'); if (fb) fb.dataset.n = inc || "";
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
    <button class="btn ghost" data-act="weigh" style="margin-top:10px">Log today's weight</button></div>
    ${isToday ? `<h2>Food & calories</h2>${Fuel.todayCardHTML(d)}` : ""}`;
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
      ${dayStats(d).sets ? `<button class="sharebtn" data-s="shareToday" data-d="${d}">📤 Share card</button>` : ""}
      <div class="ringwrap"><svg viewBox="0 0 74 74"><circle cx="37" cy="37" r="31"/><circle class="v" cx="37" cy="37" r="31" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}"/></svg><b>${Math.round(pct * 100)}%</b></div>
    </div>
    ${!S.flags.setupDone ? `<button class="card cta" data-act="wizard"><span class="cta-ic">🎯</span><div><b>Personalise your plan</b><small>Pick your goal (gain, lose weight, tone, strength or health), days and gym/home. We'll recommend the right exercises.</small></div><span class="go">›</span></button>` : ""}
    ${isToday ? motivation(d, done, total) : ""}
    ${isToday ? Social.todayStrip() : ""}
    <details class="card warm"><summary>Warm-up first · 8 min <span class="chip lime">Do this</span></summary><ul>
      <li>5 min easy treadmill, cycle or skipping</li><li>Arm circles, hip circles, 10 bodyweight squats</li>
      <li>First exercise: 2 light sets of 10 before your working sets</li></ul></details>
    <h2>Workout</h2><div class="list">${items}</div>
    <p class="muted" style="font-size:13px;margin-top:14px">Tip: when you hit the top of the rep range on every set, add 1–2.5 kg next time.</p>
    ${isToday ? `<h2>Food & calories</h2>${Fuel.todayCardHTML(d)}` : ""}`;
}

// ---------------------------------------------------------------- WEEK
const DISCLAIMER = "Gym Tracker gives general fitness guidance, not medical advice. Check your plan and exercise form with a qualified trainer (and your doctor if you have an injury, a health condition, are pregnant or new to exercise). Start light, warm up, and stop if anything hurts.";
const DISCLAIMER_SMALL = `<div class="disc"><span>⚠️</span><p>Confirm exercises and form with a qualified trainer before going heavy. Stop if you feel pain, dizziness or chest discomfort.</p></div>`;
const goalOf = () => GOALS.find(g => g.id === S.plan.goal) || GOALS[0];
function setPlan(p) { S.plan = p; cleanPlan(); _stats = null; save(); }

function viewWeek() {
  const wd = weekDates(), G = goalOf();
  const rows = PLAN.map((p, i) => {
    const d = dkey(wd[i]), full = p.list.length ? doneSetsFor(d, p) >= plannedSets(p) : false, some = dayStats(d).sets > 0;
    return `<div class="card wk ${i === dayIdx() ? "today" : ""}">
      <button class="wk-main" data-goday="${i}"><span class="dname">${p.day}</span>
      <div><h3>${esc(p.title)}</h3><div class="muted" style="font-size:13px">${p.list.length ? p.list.length + " exercises · " + plannedSets(p) + " sets" : esc(p.focus)}</div>
      <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">${p.list.slice(0, 3).map(([id]) => `<span class="chip">${esc(EX[id].name.replace(/^(Barbell|Dumbbell) /, ""))}</span>`).join("")}${p.list.length > 3 ? `<span class="chip">+${p.list.length - 3}</span>` : ""}</div></div></button>
      <div class="wk-side"><span class="tick ${full ? "on" : ""}">${full ? ICON.tick : some ? "•" : ""}</span><button class="edit-btn" data-editday="${i}" aria-label="Edit ${p.day}">✎</button></div></div>`;
  }).join("");
  const trainDays = PLAN.filter(p => p.list.length).length;
  const wkSets = wd.reduce((a, x) => a + dayStats(dkey(x)).sets, 0);
  return `<h1>Your plan</h1>
    <div class="goalcard"><span class="g-ic">${G.icon}</span><div><small>YOUR GOAL</small><b>${esc(G.name)}</b><span>${trainDays} days a week · ${S.plan.place === "home" ? "🏠 Home" : "🏋️ Gym"} · ${S.plan.level === "beginner" ? "Beginner" : "Regular"}</span></div>
      <button class="btn small ghost" data-act="wizard">Change</button></div>
    <div class="grid3" style="margin:12px 0 6px">
      <div class="card kpi"><b>${wd.filter((x, i) => PLAN[i].list.length && doneSetsFor(dkey(x), PLAN[i]) >= plannedSets(PLAN[i])).length}/${trainDays}</b><small>days done</small></div>
      <div class="card kpi"><b>${wkSets}</b><small>sets this week</small></div>
      <div class="card kpi"><b>${streak()}</b><small>day streak</small></div></div>
    <p class="muted" style="font-size:13px;margin:12px 2px 8px">Tap ✎ to add, remove or reorder exercises. We show the recommended ones for your goal first, and you can pick from all ${LIB_COUNT} exercises.</p>
    <div class="list">${rows}</div>
    ${DISCLAIMER_SMALL}`;
}

// ---------------------------------------------------------------- goal wizard
function openWizard(first = false) {
  const P = S.profile, cur = S.plan || {};
  const fresh = !S.flags.setupDone && !Object.keys(S.logs).length;
  const st = { sex: P.gender === "f" ? "f" : "m", goal: cur.goal || "gain", days: fresh ? 4 : cur.days || 4, place: cur.place || "gym", level: fresh ? "beginner" : cur.level || "beginner", step: 0, agree: !!S.flags.disclaimer };
  const draw = c => {
    const dots = `<div class="wz-dots">${[0, 1, 2, 3].map(i => `<i class="${i <= st.step ? "on" : ""}"></i>`).join("")}</div>`;
    let body = "";
    if (st.step === 0) body = `<h3>What's your goal?</h3><p class="muted">We'll build your weekly plan and recommend the right exercises.</p>
      <div class="goals">${GOALS.map(g => `<button class="goal ${g.id === st.goal ? "on" : ""}" data-g="${g.id}"><span>${g.icon}</span><div><b>${esc(g.name)}</b><small>${esc(g.desc)}</small></div></button>`).join("")}</div>`;
    else if (st.step === 1) body = `<h3>Your week</h3>
      <label class="f"><span>Days per week</span><div class="seg" id="wDays">${[3, 4, 5, 6].map(n => `<button data-d="${n}" class="${n === st.days ? "on" : ""}">${n} days</button>`).join("")}</div></label>
      <label class="f"><span>Where do you train?</span><div class="seg">${[["gym", "🏋️ Gym"], ["home", "🏠 Home"]].map(([k, n]) => `<button data-p="${k}" class="${k === st.place ? "on" : ""}">${n}</button>`).join("")}</div></label>
      <label class="f"><span>Experience</span><div class="seg">${[["beginner", "🌱 New / returning"], ["regular", "💪 Training regularly"]].map(([k, n]) => `<button data-l="${k}" class="${k === st.level ? "on" : ""}">${n}</button>`).join("")}</div></label>
      <p class="muted" style="font-size:12.5px;margin-top:10px">${st.place === "home" ? "Home plans use bodyweight, dumbbells and a kettlebell. No machines." : "Gym plans use free weights, machines and cardio equipment."}</p>`;
    else if (st.step === 2) body = `<h3>About you</h3><p class="muted">Used for your coach, calories, progress graph and BMI.</p>
      <label class="f"><span>Your coach</span><div class="seg" id="wSex">${[["m", "🙋‍♂️ Male"], ["f", "🙋‍♀️ Female"]].map(([k, n]) => `<button data-sx="${k}" class="${k === st.sex ? "on" : ""}">${n}</button>`).join("")}</div></label>
      <div class="grid2"><label class="f"><span>Age</span><input class="in" id="wA" type="number" inputmode="numeric" value="${st.age ?? P.age ?? ""}"></label><div></div></div>
      <div class="grid3"><label class="f"><span>Height (cm)</span><input class="in" id="wH" type="number" inputmode="decimal" value="${P.heightCm ?? ""}"></label>
      <label class="f"><span>Weight (kg)</span><input class="in" id="wS" type="number" inputmode="decimal" value="${(weights().slice(-1)[0]?.[1].kg) ?? P.startKg ?? ""}"></label>
      <label class="f"><span>Goal (kg)</span><input class="in" id="wG" type="number" inputmode="decimal" value="${P.goalKg ?? ""}"></label></div>`;
    else body = `<h3>Before you start</h3><div class="disc big"><span>⚠️</span><p>${DISCLAIMER}</p></div>
      <label class="agree"><input type="checkbox" id="wAgree" ${st.agree ? "checked" : ""}><span>I understand and will check with a trainer or doctor if I'm unsure.</span></label>`;
    c.innerHTML = `<div class="wz">${dots}${body}
      <div class="grid2" style="margin-top:16px">${st.step ? `<button class="btn ghost" id="wBack">Back</button>` : first ? `<button class="btn ghost" id="wSkip">Skip</button>` : `<button class="btn ghost" id="wBack">Cancel</button>`}
      <button class="btn" id="wNext">${st.step < 3 ? "Next" : "Build my plan"}</button></div></div>`;
    c.querySelectorAll("[data-g]").forEach(b => b.onclick = () => { st.goal = b.dataset.g; draw(c); });
    c.querySelectorAll("[data-d]").forEach(b => b.onclick = () => { st.days = +b.dataset.d; draw(c); });
    c.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { st.place = b.dataset.p; draw(c); });
    c.querySelectorAll("[data-l]").forEach(b => b.onclick = () => { st.level = b.dataset.l; draw(c); });
    c.querySelectorAll("[data-sx]").forEach(b => b.onclick = () => { keepBody(); st.sex = b.dataset.sx; draw(c); });
    const keepBody = () => { if (st.step === 2) { const n = v => { const x = parseFloat(v); return x > 0 ? x : null; }; st.h = n($("#wH", c).value); st.w = n($("#wS", c).value); st.g = n($("#wG", c).value); const a = n($("#wA", c).value); st.age = a && a >= 10 && a < 100 ? Math.round(a) : null; } };
    $("#wSkip", c) && ($("#wSkip", c).onclick = () => { S.flags.setupDone = true; S.flags.disclaimer = true; save(); closeModal(); Social.boot(); });
    $("#wBack", c) && ($("#wBack", c).onclick = () => { keepBody(); if (st.step) { st.step--; draw(c); } else closeModal(); });
    $("#wNext", c).onclick = () => {
      keepBody();
      if (st.step < 3) { st.step++; draw(c); return; }
      if (!$("#wAgree", c).checked) { toast("Please tick the box to continue"); return; }
      const same = S.plan && S.plan.goal === st.goal && S.plan.days === st.days && S.plan.place === st.place && S.plan.level === st.level && S.plan.t;
      if (!same) setPlan(makePlan({ goal: st.goal, days: st.days, place: st.place, level: st.level }));
      S.flags.setupDone = true; S.flags.disclaimer = true;
      S.profile = { ...S.profile, gender: st.sex, age: st.age ?? S.profile.age ?? null, heightCm: st.h ?? S.profile.heightCm, goalKg: st.g ?? S.profile.goalKg, startKg: S.profile.startKg ?? st.w, t: Date.now() };
      applyGender();
      if (st.w && !S.body[dkey()]?.kg) S.body[dkey()] = { ...(S.body[dkey()] || {}), kg: st.w, t: Date.now() };
      save(); closeModal(); render(); toast(`${goalOf().icon} Your ${st.days}-day plan is ready`); track("gym_goal_set", { goal: st.goal, days: st.days, place: st.place });
      if (first) Social.boot();
    };
  };
  modal("", c => draw(c));
}

// ---------------------------------------------------------------- day editor + exercise picker
let draft = null;
function editDay(i) {
  draft = { i, day: JSON.parse(JSON.stringify(PLAN[i])) };
  $("#editor").hidden = false; document.body.style.overflow = "hidden"; drawEditor();
}
function drawEditor() {
  const d = draft.day, el = $("#editor");
  const items = d.list.map(([id, sets, reps, rest], k) => `<div class="ed-row" data-k="${k}">
      <div class="thumb sm"><img data-thumb="${id}" alt=""></div>
      <div class="ed-main"><b>${esc(EX[id].name)}</b><small>${esc(EX[id].equip)}</small>
        <div class="ed-ctl"><div class="mini"><button data-ed="sets:-1">−</button><span>${sets} sets</span><button data-ed="sets:1">+</button></div>
        <input class="mini-in" data-reps value="${esc(reps)}" aria-label="Reps"><select class="mini-in" data-rest>${[0, 20, 30, 45, 60, 75, 90, 120, 150, 180].map(r => `<option value="${r}" ${r === rest ? "selected" : ""}>${r ? r + "s rest" : "no rest"}</option>`).join("")}</select></div></div>
      <div class="ed-move"><button data-ed="up" ${k ? "" : "disabled"}>↑</button><button data-ed="down" ${k < d.list.length - 1 ? "" : "disabled"}>↓</button><button data-ed="del" class="del">✕</button></div></div>`).join("");
  el.innerHTML = `<div class="ed">
    <div class="ed-head"><button class="round" data-ed="close">✕</button><h3>Edit ${esc(d.day)}</h3><button class="btn small" data-ed="save">Save</button></div>
    <label class="f"><span>Day name</span><input class="in" id="edTitle" value="${esc(d.title)}" maxlength="24"></label>
    ${d.list.length ? `<div class="ed-list">${items}</div>` : `<div class="card empty" style="margin-top:14px"><div style="font-size:34px">🌿</div><p class="muted">Rest day. Add exercises to make it a training day.</p></div>`}
    <button class="btn" data-ed="add" style="margin-top:14px">+ Add exercises</button>
    <div class="grid2" style="margin-top:10px"><button class="btn ghost small" data-ed="rest">${d.list.length ? "Make rest day" : "Use recommended"}</button><button class="btn ghost small" data-ed="reset">Reset to recommended</button></div>
    ${DISCLAIMER_SMALL}</div>`;
  fillThumbs();
}
document.addEventListener("click", e => {
  const ed = e.target.closest("[data-editday]"); if (ed) { editDay(+ed.dataset.editday); return; }
  const b = e.target.closest("#editor [data-ed]"); if (!b) return;
  const a = b.dataset.ed, d = draft.day, row = b.closest("[data-k]"), k = row ? +row.dataset.k : -1;
  const title = $("#edTitle"); if (title) d.title = title.value.trim() || d.title;
  if (a === "close") { $("#editor").hidden = true; document.body.style.overflow = ""; return; }
  if (a === "save") {
    S.plan.week[draft.i] = d; S.plan.t = Date.now(); setPlan(S.plan);
    $("#editor").hidden = true; document.body.style.overflow = ""; render(); toast("Plan saved"); track("gym_plan_edit"); return;
  }
  if (a === "add") return openPicker();
  if (a === "rest") { if (d.list.length) { d.list = []; d.title = "Rest"; } else { const w = makePlan({ ...S.plan, days: 6 }).week; const fresh = w[draft.i].list.length ? w[draft.i] : w[0]; Object.assign(d, { ...fresh, day: d.day }); } }
  if (a === "reset") { const fresh = makePlan({ goal: S.plan.goal, days: S.plan.days, place: S.plan.place, level: S.plan.level }).week[draft.i]; Object.assign(d, fresh); }
  if (a === "del") d.list.splice(k, 1);
  if (a === "up" && k > 0) [d.list[k - 1], d.list[k]] = [d.list[k], d.list[k - 1]];
  if (a === "down" && k < d.list.length - 1) [d.list[k + 1], d.list[k]] = [d.list[k], d.list[k + 1]];
  if (a.startsWith("sets:")) d.list[k][1] = Math.max(1, Math.min(10, d.list[k][1] + +a.split(":")[1]));
  drawEditor();
});
document.addEventListener("change", e => {
  const r = e.target.closest("#editor [data-reps],#editor [data-rest]"); if (!r) return;
  const k = +r.closest("[data-k]").dataset.k;
  if (r.matches("[data-reps]")) draft.day.list[k][2] = r.value.trim().slice(0, 12) || "10"; else draft.day.list[k][3] = +r.value;
});

function openPicker() {
  const sel = new Set(), lists = pickerLists(draft.day, S.plan);
  let tab = "rec", grp = "all", q = "";
  const row = id => { const e = EX[id], m = e.place; const tag = m === "gym" ? "🏋️ Gym" : m === "home" ? "🏠 Home" : "🏋️ 🏠";
    return `<button class="pk-row ${sel.has(id) ? "on" : ""} ${lists.inDay.has(id) ? "has" : ""}" data-pick="${id}" ${lists.inDay.has(id) ? "disabled" : ""}>
      <div class="thumb sm"><img data-thumb="${id}" alt=""></div><div class="pk-main"><b>${esc(e.name)}</b><small>${(e.primary || []).map(x => MUSCLE_NAMES[x]).join(", ")} · ${tag}</small></div>
      <span class="pk-eye" data-preview="${id}">👁</span><span class="pk-box">${lists.inDay.has(id) ? "Added" : sel.has(id) ? "✓" : "+"}</span></button>`; };
  const draw = c => {
    let ids;
    if (tab === "rec") ids = lists.rec;
    else ids = (grp === "all" ? Object.keys(EX).filter(id => EX[id].g) : lists.byGroup.find(g => g[0] === grp)[3]);
    if (q) ids = Object.keys(EX).filter(id => EX[id].g && (EX[id].name.toLowerCase().includes(q) || (EX[id].primary || []).some(m => m.includes(q))));
    if (tab !== "rec" && !q) ids = [...ids].sort((a, b) => allowed(b, S.plan.place) - allowed(a, S.plan.place) || (EX[a].pri || 9) - (EX[b].pri || 9));
    c.innerHTML = `<div class="pk">
      <div class="row between"><h3 style="margin:0">Add exercises</h3><button class="round" id="pkX" style="background:var(--card2)">✕</button></div>
      <div class="seg big" style="margin:12px 0"><button data-tab2="rec" class="${tab === "rec" ? "on" : ""}">⭐ Recommended</button><button data-tab2="all" class="${tab === "all" ? "on" : ""}">All ${LIB_COUNT}</button></div>
      ${tab === "all" ? `<div class="search" style="margin-bottom:8px"><svg viewBox="0 0 24 24"><path d="M10 4a6 6 0 1 0 3.5 10.9l4.8 4.8 1.4-1.4-4.8-4.8A6 6 0 0 0 10 4zm0 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8z"/></svg><input id="pkQ" placeholder="Search exercises or muscles" value="${esc(q)}"></div>
        <div class="chips-row" style="margin-bottom:8px"><button class="chip ${grp === "all" ? "lime" : ""}" data-grp="all">All</button>${GROUPS.map(([g, n, ic]) => `<button class="chip ${grp === g ? "lime" : ""}" data-grp="${g}">${ic} ${n}</button>`).join("")}</div>`
        : `<p class="muted" style="font-size:13px;margin:0 0 8px">Best picks for <b>${esc(draft.day.title)}</b> and your goal (${esc(goalOf().name.toLowerCase())}).</p>`}
      <div class="pk-list">${ids.length ? ids.map(row).join("") : `<p class="muted" style="text-align:center;padding:20px 0">Nothing found.</p>`}</div>
      <button class="btn" id="pkAdd" style="margin-top:12px" ${sel.size ? "" : "disabled"}>${sel.size ? `Add ${sel.size} exercise${sel.size > 1 ? "s" : ""}` : "Select exercises"}</button></div>`;
    $("#pkX", c).onclick = closeModal;
    c.querySelectorAll("[data-tab2]").forEach(b => b.onclick = () => { tab = b.dataset.tab2; draw(c); });
    c.querySelectorAll("[data-grp]").forEach(b => b.onclick = () => { grp = b.dataset.grp; draw(c); });
    const qi = $("#pkQ", c); if (qi) { qi.oninput = () => { q = qi.value.trim().toLowerCase(); const pos = qi.selectionStart; draw(c); const n = $("#pkQ", c); n.focus(); n.setSelectionRange(pos, pos); }; }
    c.querySelectorAll("[data-pick]").forEach(b => b.onclick = ev => {
      if (ev.target.closest("[data-preview]")) { openPreview(ev.target.closest("[data-preview]").dataset.preview); return; }
      const id = b.dataset.pick; sel.has(id) ? sel.delete(id) : sel.add(id); draw(c);
    });
    $("#pkAdd", c).onclick = () => { for (const id of sel) draft.day.list.push(dose(id, S.plan.goal, S.plan.level)); if (!draft.day.groups?.length) draft.day.groups = [...new Set([...sel].flatMap(id => EX[id].g || []))]; if (draft.day.title === "Rest") draft.day.title = "Workout"; closeModal(); drawEditor(); };
    fillThumbs();
  };
  modal("", c => draw(c));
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
    return `<div class="hist"><div><b>${esc(p.title)}</b><div class="muted" style="font-size:13px">${dt.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</div></div><div style="text-align:right"><b>${st.sets} sets</b><div class="muted" style="font-size:13px">${Math.round(st.vol).toLocaleString()} kg · 🔥 ${Fuel.burned(d).kcal} kcal</div></div></div>`; }).join("");
  return `<h1>Progress</h1>
    <div class="card" style="margin-top:12px">
      <div class="row between"><div class="kpi"><small>Body weight</small><b>${cur ? fmt(cur) + " kg" : "—"}</b>
        ${cur && start ? `<span class="delta ${(goal && goal < start ? diff <= 0 : diff >= 0) ? "up" : "down"}">${diff >= 0 ? "+" : ""}${fmt(diff)} kg since start</span>` : `<span class="muted" style="font-size:13px">Log it once a week, same time, before breakfast</span>`}</div>
        <button class="btn small" data-act="weigh">+ Log weight</button></div>
      ${goal ? `<div class="bar"><i style="width:${prog * 100}%"></i></div><div class="row between muted" style="font-size:12px;margin-top:6px"><span>Start ${start ?? "—"} kg</span><span>${Math.round(prog * 100)}% to goal</span><span>Goal ${goal} kg</span></div>` : `<p class="muted" style="font-size:13px;margin:10px 0 0">Set a goal weight in <b>Me</b> to see how close you are.</p>`}
      ${chartSVG(w.map(([d, v]) => [d + "T12:00", v.kg]), goal)}
      ${bmi ? `<div class="muted" style="font-size:13px">BMI ${fmt(bmi)} · ${bmi < 18.5 ? "under the healthy range (18.5–25)" : bmi < 25 ? "healthy range" : "above 25"}</div>` : ""}
    </div>
    <h2 class="row between"><span>Body size</span><button class="btn small ghost" data-act="measure">Update</button></h2>
    <div class="meas">${meas}</div>
    <h2>This month</h2>
    <div class="grid3"><div class="card kpi"><b>${mDays.length}</b><small>workouts</small></div><div class="card kpi"><b>${mDays.reduce((a, d) => a + dayStats(d).sets, 0)}</b><small>sets</small></div><div class="card kpi"><b>${streak()}</b><small>streak</small></div></div>
    ${Fuel.weekHTML()}
    <h2>History</h2><div class="card" style="padding:4px 16px">${hist || '<div class="muted" style="padding:16px 0">Your finished workouts will show here.</div>'}</div>`;
}

// ---------------------------------------------------------------- ME
function tipsHTML() {
  const T = {
    gain: ["Eating to gain weight", ["Eat a bit more than you burn: about 300–500 extra calories a day.", "Protein at every meal: eggs, chicken, fish, paneer, dal, curd, milk. Roughly 1.6–2 g per kg of body weight a day.", "Carbs fuel training: rice, roti, oats, bananas, potatoes.", "Easy calories: peanut butter, nuts, milk shakes.", "Sleep 7–9 hours. Aim to gain about 0.25–0.5 kg a week."]],
    lose: ["Eating to lose weight", ["Eat a little less than you burn: about 300–500 fewer calories a day. No crash diets.", "Keep protein high (about 1.6 g per kg) so you keep your muscle.", "Fill half your plate with vegetables; cut sugary drinks and fried snacks first.", "Walk more: 7,000–10,000 steps a day adds up.", "Aim to lose about 0.5 kg a week. Sleep 7–9 hours."]],
    tone: ["Eating to get toned", ["Eat around your maintenance calories.", "Protein at every meal (about 1.6 g per kg a day).", "Whole foods most of the time: vegetables, fruit, whole grains, lean protein.", "Stay hydrated and sleep 7–9 hours."]],
    strength: ["Eating for strength", ["Eat enough: maintenance or a small surplus.", "Protein about 1.6–2 g per kg a day.", "Carbs before training help heavy sessions.", "Sleep 8 hours when you can. Strength comes from recovery."]],
    health: ["Healthy habits", ["Move every day, even a 20-minute walk.", "Balanced plates: protein, vegetables, whole grains.", "Drink water through the day.", "Sleep 7–9 hours and take rest days."]],
  }[S.plan.goal] || [];
  return `<h2>${T[0] || "Tips"}</h2><div class="card tips"><ul style="margin:0;padding-left:18px">${(T[1] || []).map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
    <p class="muted" style="font-size:12px;margin-top:8px">General guidance only. For a diet plan, talk to a registered dietitian or doctor.</p>`;
}
function viewMe() {
  const P = S.profile;
  return `<h1>Profile</h1>
    ${Social.profileTabHTML()}
    <h2>Body goals</h2>
    <div class="card">
      <label class="f" style="margin-top:0"><span>Name</span><input class="in" id="pName" value="${esc(P.name)}" maxlength="30" placeholder="Your name"></label>
      <label class="f"><span>Coach character</span><div class="seg" id="pSex">${[["m", "🙋‍♂️ Male"], ["f", "🙋‍♀️ Female"]].map(([k, n]) => `<button data-sx="${k}" class="${(P.gender === "f" ? "f" : "m") === k ? "on" : ""}">${n}</button>`).join("")}</div></label>
      <label class="f"><span>Age</span><input class="in" id="pA" type="number" inputmode="numeric" value="${P.age ?? ""}" placeholder="for calorie estimates"></label>
      <div class="grid3">
        <label class="f"><span>Height (cm)</span><input class="in" id="pH" type="number" inputmode="decimal" value="${P.heightCm ?? ""}"></label>
        <label class="f"><span>Start (kg)</span><input class="in" id="pS" type="number" inputmode="decimal" value="${P.startKg ?? ""}"></label>
        <label class="f"><span>Goal (kg)</span><input class="in" id="pG" type="number" inputmode="decimal" value="${P.goalKg ?? ""}"></label>
      </div>
      <button class="btn" data-act="saveProfile" style="margin-top:14px">Save</button>
    </div>
    <h2>Account & login</h2>
    <div class="card">
      <div class="acct-row"><div class="acct-av">${esc(((P.name || window.GGAccount?.username() || "?")[0] || "?").toUpperCase())}</div>
        <div><b>${esc(P.name || "No name yet")}</b><small>${window.GGAccount?.username() ? "@" + esc(GGAccount.username()) : "No username yet"}</small></div></div>
      <div id="syncState" class="sync"><i></i></div>
      <p class="muted" style="font-size:13px;margin:10px 0 8px">One account for Gym Tracker and Gesture Gym. Your data is backed up to the cloud. To use it on another phone or computer, log in there with your login code.</p>
      <div class="grid2" style="margin-top:10px"><button class="btn small" data-act="account">Login code</button><button class="btn small ghost" data-act="usecode">Log in with a code</button></div>
    </div>
    ${tipsHTML()}
    <h2>Data</h2>
    <div class="card"><button class="btn danger" data-act="reset">Clear data on this phone</button></div>
    <p class="muted" style="font-size:12px;text-align:center;margin-top:18px">Gym Tracker · part of Gesture Gym · made by Ali Hussain</p>`;
}

// ---------------------------------------------------------------- global clicks
document.addEventListener("click", e => {
  const sx = e.target.closest("#pSex [data-sx]");
  if (sx) { S.profile = { ...S.profile, gender: sx.dataset.sx, t: now() }; save(); applyGender(); render(); toast(sx.dataset.sx === "f" ? "Female coach selected" : "Male coach selected"); track("gym_gender", { g: sx.dataset.sx }); return; }
  const fd = e.target.closest("[data-food]");
  if (fd) { Fuel.openFood(fd.dataset.food); return; }
  const fc = e.target.closest("[data-formcheck]");
  if (fc) { openFormCheck(fc.dataset.formcheck); return; }
  const t = e.target.closest("[data-day],[data-goday],[data-open],[data-act]"); if (!t) return;
  if (t.dataset.day) { viewDay = +t.dataset.day; render(); return; }
  if (t.dataset.goday) { viewDay = +t.dataset.goday; tab = "today"; document.querySelectorAll("#tabs button").forEach(x => x.classList.toggle("on", x.dataset.tab === "today")); render(); scrollTo({ top: 0 }); return; }
  if (t.dataset.open) { openExercise(viewDay, +t.dataset.open); return; }
  const a = t.dataset.act;
  if (a === "weigh") weighModal();
  else if (a === "measure") measureModal();
  else if (a === "wizard") openWizard();
  else if (a === "saveProfile") {
    const n = v => { const x = parseFloat(v); return isFinite(x) && x > 0 ? x : null; };
    const age = n($("#pA").value);
    S.profile = { ...S.profile, name: $("#pName").value.trim().slice(0, 30), age: age && age >= 10 && age < 100 ? Math.round(age) : null, heightCm: n($("#pH").value), startKg: n($("#pS").value), goalKg: n($("#pG").value), t: now() };
    save(); render(); toast("Saved"); track("gym_profile_saved");
  } else if (a === "copy") {
    const c = S.key.match(/.{1,4}/g).join("-");
    (navigator.clipboard?.writeText(c) || Promise.reject()).then(() => toast("Code copied"), () => prompt("Copy your code", c));
  } else if (a === "usecode") codeModal();
  else if (a === "account") window.GGAccount?.ui("account", { name: S.profile.name || "" });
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
  if (window.GGAccount?.ui) { GGAccount.ui("login", { back: "account" }); return; }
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
        S.key = k; window.GGAccount?.setKey(k); merge(r); save(); closeModal(); render(); toast("Data loaded"); track("gym_code_used"); Social.boot();
      } catch (_) { toast("Couldn't reach the cloud"); }
    };
  });
}

// ---------------------------------------------------------------- 3D coach + exercise sheet
let coach = null, coachP = null, thumbR = null, cur = { day: 0, i: 0 };
const THUMB_V = "10"; const THUMBS = {};
const thumbKey = () => "gym_thumbs_" + THUMB_V + window.__gymGender;
const loadThumbs = () => { for (const k in THUMBS) delete THUMBS[k]; try { Object.assign(THUMBS, JSON.parse(localStorage.getItem(thumbKey()) || "{}")); } catch (_) {} };
loadThumbs();
function applyGender() {
  const g = S.profile.gender === "f" ? "f" : "m"; if (g === window.__gymGender) return;
  window.__gymGender = g; loadThumbs();
  coach?.setGender(g); thumbR?.setGender(g);
}
function loadCoach() {
  if (!coachP) coachP = import("./trainer.js").then(m => { coach = new m.Trainer($("#coach")); window.__Trainer = m.Trainer; return coach.ready.then(() => coach); });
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
  await thumbR.ready;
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
  try { localStorage.setItem(thumbKey(), JSON.stringify(THUMBS)); } catch (_) {}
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
  const wasPreview = !!cur.preview;
  sh.classList.remove("open", "top"); sh.setAttribute("aria-hidden", "true"); if (!wasPreview && $("#editor").hidden) document.body.style.overflow = "";
  coach && coach.stop(); if (!wasPreview) render();
  if (!fromPop && history.state?.sheet) history.back();
}
window.addEventListener("popstate", () => closeSheet(true));
$("#close").onclick = () => closeSheet();
$("#play").onclick = () => { if (!coach) return; coach.playing = !coach.playing; $("#play").textContent = coach.playing ? "Pause" : "Play"; };
$("#speed").onclick = () => { if (!coach) return; coach.speed = coach.speed === 1 ? 0.5 : coach.speed === 0.5 ? 1.5 : 1; $("#speed").textContent = coach.speed + "×"; };
$("#view3d").onclick = () => coach && coach.resetView();
document.addEventListener("visibilitychange", () => { if (!coach) return; if (document.hidden) coach.stop(); else if ($("#sheet").classList.contains("open")) coach.start(); });

function drawSheet() {
  if (cur.preview) return drawPreview();
  const p = PLAN[cur.day], [id, sets, reps, rest] = p.list[cur.i], e = EX[id], d = dkey(weekDates()[cur.day]);
  const lg = ensureLog(d, id, sets);
  const chips = [...(e.primary || []).map(m => `<span class="chip p">${MUSCLE_NAMES[m]}</span>`), ...(e.secondary || []).map(m => `<span class="chip s">${MUSCLE_NAMES[m]}</span>`)].join("");
  const last = lastFor(id, d);
  const isBW = /Bodyweight|Mat/.test(e.equip) && !/plate/.test(e.equip);
  const rows = setRows(lg, e);
  const first = cur.i === 0, lastEx = cur.i === p.list.length - 1;
  $("#sheetBody").innerHTML = `<div class="grab"></div>
    <div class="muted" style="font-size:13px;font-weight:600">${p.title} · ${cur.i + 1} of ${p.list.length}</div>
    <h1>${esc(e.name)}</h1>
    <div class="muted" style="font-size:14px">${esc(e.equip)} · ${sets} × ${esc(reps)} · rest ${rest}s</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">${chips}</div>
    ${formBtn(id)}
    <h2 class="row between"><span>Your sets</span>${last ? `<span class="muted" style="font-size:13px;font-weight:500">Last: ${last.sets.map(s => (s.kg ? s.kg + "×" : "") + s.r).join(", ")}</span>` : ""}</h2>
    ${(e.unit || (e.hold ? "sec" : "reps")) === "reps" ? `<div class="sethead"><span>Set</span><span>Weight (kg)</span><span>Reps</span><span>Done</span></div>` : `<div class="sethead timed"><span>Set</span><span>${e.unit === "min" ? "Minutes" : "Seconds"}</span><span>Done</span></div>`}
    <div class="sets" id="sets">${rows}</div>
    <button class="addset" data-addset="1">+ Add a set</button>
    <h2>How to do it</h2>
    <div class="how">
      <div class="card"><h3>Set up</h3><ul>${e.setup.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
      <div class="card do"><h3>Movement</h3><ol>${e.cues.map(x => `<li>${esc(x)}</li>`).join("")}</ol></div>
      <div class="card"><h3>Breathing</h3><p style="margin:0">${esc(e.breathe)}</p></div>
      <div class="card avoid"><h3>Avoid</h3><ul>${e.avoid.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
    </div>
    ${DISCLAIMER_SMALL}
    <div class="navbar"><button class="btn ghost" id="prevEx" ${first ? "disabled style='opacity:.4'" : ""}>${ICON.prev}</button>
      <button class="btn" id="nextEx">${lastEx ? "Finish workout" : "Next: " + esc(EX[p.list[cur.i + 1][0]].name)}</button></div>`;
  $("#prevEx").onclick = () => { if (!first) switchEx(cur.i - 1); };
  $("#nextEx").onclick = () => { if (!lastEx) switchEx(cur.i + 1); else finishWorkout(); };
  $("#sheetBody").scrollTop = 0;
}
const FC_OK = new Set(["squat", "goblet_squat", "sumo_squat", "front_squat", "squat_jump", "thruster", "wall_sit", "lunge", "bulgarian_split", "step_up", "side_lunge", "deadlift", "kb_swing", "back_ext", "rdl", "bb_curl", "hammer_curl", "preacher_curl", "ohp", "bb_ohp", "arnold_press", "lateral_raise", "front_raise", "pushup", "chest_dip", "bench_dip", "bb_row", "one_arm_row", "plank", "side_plank", "mountain_climber", "jumping_jacks"]);
const formBtn = id => `<button class="fcbtn" data-formcheck="${id}"><span>📷</span><div><b>Check my form</b><small>${FC_OK.has(id) ? "Live camera coach: counts reps and tells you what to fix" : "Live camera posture view next to the 3D demo"}</small></div><span class="go">›</span></button>`;
async function openFormCheck(id) {
  coach?.stop();
  await loadCoach().catch(() => {});
  const m = await import("./formcheck.js");
  m.open(id, { Trainer: window.__Trainer, track, esc, onReps: n => {
    if (cur.preview || !$("#sheet").classList.contains("open")) { toast(`${n} reps counted`); return; }
    const lg = curLog(), s = lg.sets.find(x => !x.done);
    if (s && EX[id].unit !== "min" && !EX[id].hold) { s.r = n; drawSheetSets(); toast(`${n} reps counted. Tick the set when you're done`); }
  } }).finally?.(() => {});
  const back = () => { if ($("#sheet").classList.contains("open") && !document.querySelector(".fcx")) { coach?.start(); } else setTimeout(back, 500); };
  setTimeout(back, 800);
}
function drawPreview() {
  const e = EX[cur.preview];
  const chips = [...(e.primary || []).map(m => `<span class="chip p">${MUSCLE_NAMES[m]}</span>`), ...(e.secondary || []).map(m => `<span class="chip s">${MUSCLE_NAMES[m]}</span>`)].join("");
  $("#sheetBody").innerHTML = `<div class="grab"></div><div class="muted" style="font-size:13px;font-weight:600">Exercise preview</div><h1>${esc(e.name)}</h1>
    <div class="muted" style="font-size:14px">${esc(e.equip)}</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">${chips}</div>
    ${formBtn(cur.preview)}
    <h2>How to do it</h2><div class="how">
      <div class="card"><h3>Set up</h3><ul>${e.setup.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
      <div class="card do"><h3>Movement</h3><ol>${e.cues.map(x => `<li>${esc(x)}</li>`).join("")}</ol></div>
      <div class="card"><h3>Breathing</h3><p style="margin:0">${esc(e.breathe)}</p></div>
      <div class="card avoid"><h3>Avoid</h3><ul>${e.avoid.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div></div>
    ${DISCLAIMER_SMALL}
    <div class="navbar"><button class="btn" id="pvClose">Back</button></div>`;
  $("#pvClose").onclick = () => closeSheet();
  $("#sheetBody").scrollTop = 0;
}
async function openPreview(id) {
  cur = { preview: id };
  const sh = $("#sheet"); sh.classList.add("open", "top"); sh.setAttribute("aria-hidden", "false");
  history.pushState({ sheet: 1 }, ""); drawSheet();
  $("#coachLoading").classList.remove("off");
  const c = await loadCoach(); c.setExercise(EX[id]); c.playing = true; $("#play").textContent = "Pause"; c.start();
  $("#coachLoading").classList.add("off");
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
      const prev = bestBefore(p.list[cur.i][0], dkey(weekDates()[cur.day]));
      const todayTop = Math.max(0, ...lg.sets.filter((x, j) => x.done && j !== k).map(x => +x.kg || 0));
      if (prev > 0 && (+s.kg || 0) > prev && (+s.kg || 0) > todayTop) { setTimeout(() => toast(`🏆 New PR! ${s.kg} kg on ${EX[p.list[cur.i][0]].name}`), 300); confetti(); if (navigator.vibrate) navigator.vibrate([30, 40, 30]); }
      checkBadges(); save();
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
  const kg = parseFloat($('[data-f="kg"]', row)?.value), r = parseFloat($('[data-f="r"]', row)?.value);
  s.kg = isFinite(kg) ? kg : null; s.r = isFinite(r) ? Math.round(r) : null;
}
function drawSheetSets() {
  const lg = curLog(), e = EX[PLAN[cur.day].list[cur.i][0]];
  $("#sets").innerHTML = setRows(lg, e);
}
// one row per set. Timed exercises (cardio minutes, holds/intervals in seconds) get a single time field.
function setRows(lg, e) {
  const isBW = /Bodyweight|Mat|wall|Outdoors/i.test(e.equip) && !/plate/.test(e.equip);
  const u = e.unit || (e.hold ? "sec" : "reps");
  return lg.sets.map((s, k) => {
    const time = u !== "reps";
    const step = u === "min" ? 1 : 5;
    return `<div class="set ${s.done ? "done" : ""} ${time ? "timed" : ""}" data-set="${k}">
      <span class="no">${k + 1}</span>
      ${time ? "" : `<div class="step"><button data-inc="kg:-2.5">−</button><input data-f="kg" inputmode="decimal" enterkeyhint="done" autocomplete="off" maxlength="6" value="${s.kg ?? ""}" placeholder="${isBW ? "BW" : "0"}"><button data-inc="kg:2.5">+</button></div>`}
      <div class="step"><button data-inc="r:-${time ? step : 1}">−</button><input data-f="r" inputmode="numeric" enterkeyhint="done" autocomplete="off" maxlength="4" value="${s.r ?? ""}" placeholder="0">${time ? `<em>${u}</em>` : ""}<button data-inc="r:${time ? step : 1}">+</button></div>
      <button class="check" data-done="${k}">${ICON.tick}</button></div>`;
  }).join("");
}
function finishWorkout() {
  const d = dkey(weekDates()[cur.day]), st = dayStats(d);
  closeSheet(); stopRest();
  const all = computeStats(), card = dayCard(d);
  confetti(); checkBadges(); save();
  modal(`<div class="done-modal"><div class="big">💪</div><h3>${esc(PLAN[cur.day].title)} day done!</h3>
    <div class="grid3 pc-stats" style="margin:14px 0"><div><b>${st.sets}</b><small>sets</small></div><div><b>${Math.round(st.vol).toLocaleString()}</b><small>kg lifted</small></div><div><b>🔥 ${all.streak}</b><small>streak</small></div></div>
    ${card?.prs ? `<p class="lime-t">🏆 ${card.prs} new personal record${card.prs > 1 ? "s" : ""}</p>` : ""}
    ${Fuel.finishHTML(d)}
    <div class="pc-xp"><div class="row between"><b>Level ${all.level}</b><small class="muted">${all.xp.toLocaleString()} / ${all.lvl_to.toLocaleString()} XP</small></div><div class="bar"><i style="width:${Math.min(100, (all.xp - all.lvl_from) / Math.max(1, all.lvl_to - all.lvl_from) * 100)}%"></i></div></div>
    <button class="btn" id="mShare" style="margin-top:16px">📤 Share workout card</button>
    <button class="btn ghost" id="mOk" style="margin-top:8px">Done</button>
    <p class="muted" style="font-size:13px;margin-top:12px">Calories are an estimate from your weight, sets and rest. See you tomorrow!</p></div>`, c => {
    $("#mOk", c).onclick = closeModal; $("#mShare", c).onclick = () => Social.shareWorkout(d);
  });
  Social.pushStats();
  track("gym_workout_done", { day: PLAN[cur.day].title, sets: st.sets, kcal: Fuel.burned(d).kcal });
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

// ---------------------------------------------------------------- 3D pose snapshots for share cards
async function renderPose(id, size = 640) {
  await loadCoach();
  const cv = document.createElement("canvas"); cv.width = cv.height = size; cv.style.cssText = `position:fixed;left:-9999px;top:0;width:${size}px;height:${size}px`;
  document.body.appendChild(cv);
  const tr = new window.__Trainer(cv); tr.renderer.setPixelRatio(1); tr.renderer.setClearColor(0x000000, 0); await tr.ready;
  const e = EX[id] || EX.bench_press;
  tr.setExercise({ ...e, cam: { ...(e.cam || {}), dist: (e.cam?.dist ?? 4.2) * 0.8 } });
  tr.renderAt(e.hold ? 0.5 : 0.9);
  const out = document.createElement("canvas"); out.width = out.height = size; out.getContext("2d").drawImage(cv, 0, 0);
  tr.renderer.dispose(); tr.renderer.forceContextLoss?.(); cv.remove();
  return out;
}
function motivation(d, done, total) {
  const st = computeStats(), h = new Date().getHours();
  const goal = 5, wkw = st.week_workouts;
  let msg = "";
  if (done >= total && total) msg = `<b>Workout complete ✓</b><small>Nice work. Share your card and cheer a friend.</small>`;
  else if (st.streak > 0 && !dayStats(d).sets && h >= 17) msg = `<b>🔥 Keep your ${st.streak}-day streak alive</b><small>Train today so it doesn't reset tomorrow.</small>`;
  else if (!dayStats(d).sets) msg = `<b>${["Small steps, big gains.", "Show up. That's 80% of it.", "Your future self is watching 💪", "One more rep than last time."][new Date().getDate() % 4]}</b><small>Today: ${PLAN[dayIdx()].title} · earn ~${PLAN[dayIdx()].list.reduce((a, x) => a + x[1], 0) * 10 + 70} XP</small>`;
  else msg = `<b>${done}/${total} sets done</b><small>${total - done} to go. You've got this.</small>`;
  return `<div class="card moti"><div>${msg}</div><div class="wk-goal"><small>Week goal</small><b>${Math.min(wkw, goal)}/${goal}</b><div class="dots">${[...Array(goal)].map((_, i) => `<i class="${i < wkw ? "on" : ""}"></i>`).join("")}</div></div></div>`;
}

// ---------------------------------------------------------------- shared account events (account.js)
window.addEventListener("ggaccount", async e => {
  const d = e.detail || {};
  if (d.name && d.type !== "login") { S.profile = { ...S.profile, name: d.name, t: now() }; save(); }
  if (d.type === "login" && d.key && d.key !== S.key) {
    try {
      const r = await rpc("gym_load", { p_key: d.key });
      S.key = d.key; if (r) merge(r); save(); toast("Logged in" + (d.username ? " as @" + d.username : "")); track("gym_code_used");
    } catch (_) { S.key = d.key; save(); toast("Logged in. We'll sync when you're online."); }
    Social.boot();
  }
  render();
});

// ---------------------------------------------------------------- boot
Fuel.init({ get S() { return S; }, save, track, esc, modal, closeModal, toast, render, dkey });
if (!S.flags.setupDone && !Object.keys(S.logs).length) setTimeout(() => openWizard(true), 400); else setTimeout(() => Social.boot(), 0);
Social.init({ S, esc, save, render, toast, modal, closeModal, track, dkey, confetti, computeStats, dayCard, renderPose,
  BADGES, badgeIcon, badgeName, tab: () => tab });
render();
pull().finally(() => { checkBadges(); save(false); });
if (S.player) try { window.GGA && GGA.identify && GGA.identify(S.player, { name: S.profile.name }); } catch (_) {}
track("gym_open", { day: PLAN[dayIdx()].title });
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
// warm the 3D coach after first paint so the first tap is instant
(window.requestIdleCallback || setTimeout)(() => loadCoach(), { timeout: 1500 });

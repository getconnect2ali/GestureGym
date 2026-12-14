// Gym Tracker social: username onboarding, profile cards, friends, buddy streaks, cheers, compare,
// top-10 leaderboard and sharing (WhatsApp, Instagram, Facebook, LinkedIn, X, Telegram).
import { workoutCard, profileCard, toBlob } from "./card.js";

let C;                                   // context from app.js
const A = () => window.GGAccount;
const SITE = "https://getconnect2ali.github.io/GestureGym/gym/index.html";
const SOC_KEY = "gym_social_v1";
let SOC = { me: null, friends: null, lb: {}, tab: "friends", metric: "xp", scope: "global", q: "", results: null };
try { Object.assign(SOC, JSON.parse(localStorage.getItem(SOC_KEY) || "{}"), { q: "", results: null }); } catch (_) {}
const keep = () => { try { localStorage.setItem(SOC_KEY, JSON.stringify({ me: SOC.me, friends: SOC.friends, duels: SOC.duels, lb: SOC.lb, tab: SOC.tab, metric: SOC.metric, scope: SOC.scope })); } catch (_) {} };

export const AVATARS = ["💪", "🔥", "⚡", "🦁", "🐯", "🐺", "🦅", "🦍", "🐉", "🚀", "👑", "🥊", "🏋️", "🧠", "😎", "🌟", "🐼", "🦈"];
const METRICS = [["xp", "XP", "All-time XP"], ["streak", "Streak", "Day streak"], ["week_workouts", "Workouts", "Workouts this week"], ["week_volume", "Volume", "Kg lifted this week"]];
const CHEERS = [["fire", "🔥"], ["muscle", "💪"], ["clap", "👏"], ["crown", "👑"]];

export function init(ctx) { C = ctx; }
const esc = s => C.esc(s);
const hasAcct = () => !!A()?.username();
const me = () => A()?.username() || "";

// ---------------------------------------------------------------- avatar + small bits
export function av(p, size = 44) {
  const e = p?.avatar, l = (p?.name || p?.username || "?")[0];
  return `<span class="av" style="width:${size}px;height:${size}px;font-size:${Math.round(size * (e ? 0.55 : 0.42))}px">${e ? esc(e) : esc(l.toUpperCase())}</span>`;
}
const lvl = p => `<span class="lvl">Lv ${p?.level || p?.stats?.level || 1}</span>`;
const fmtK = n => n >= 10000 ? (n / 1000).toFixed(n >= 100000 ? 0 : 1) + "k" : Math.round(n || 0).toLocaleString();

// buddy streak: consecutive days where both trained; a day where neither trained doesn't break it
export function buddyStreak(myDays = [], theirDays = []) {
  const a = new Set(myDays), b = new Set(theirDays); let n = 0;
  const d = new Date(); d.setHours(12, 0, 0, 0);
  const k = x => C.dkey(x);
  if (!(a.has(k(d)) && b.has(k(d)))) d.setDate(d.getDate() - 1);   // today still open
  for (let i = 0; i < 400; i++) {
    const kk = k(d), A1 = a.has(kk), B1 = b.has(kk);
    if (A1 && B1) n++; else if (A1 || B1) break;
    d.setDate(d.getDate() - 1);
    if (!A1 && !B1 && i > 3 && n === 0) break;
  }
  return n;
}

// ---------------------------------------------------------------- server calls
const key = () => A().key();
async function call(fn, body) { return A().rpc(fn, { p_key: key(), ...body }); }
export async function refreshMe() {
  if (!A()) return null;
  try {
    const p = await A().whoami();
    SOC.me = p; keep();
    if (p?.cheers?.length) {
      const today = C.dkey(), seen = JSON.parse(localStorage.getItem("gym_cheers_seen") || "[]");
      const fresh = p.cheers.filter(c => c.day === today && !seen.includes(c.username + c.day));
      if (fresh.length) {
        C.toast(`${fresh.map(c => (CHEERS.find(x => x[0] === c.kind)?.[1] || "🔥")).join("")} ${fresh.length === 1 ? "@" + fresh[0].username + " cheered you" : fresh.length + " friends cheered you"}`);
        localStorage.setItem("gym_cheers_seen", JSON.stringify([...seen, ...fresh.map(c => c.username + c.day)].slice(-200)));
      }
    }
    return p;
  } catch (_) { return undefined; }      // undefined = server unreachable / not set up, null = no account yet
}
export async function refreshFriends() {
  if (!hasAcct()) return;
  try { SOC.friends = await call("gg_friends", {}); keep(); C.S.flags.friends = SOC.friends.friends?.length || 0; } catch (_) {}
}
export const incoming = () => (SOC.friends?.incoming?.length || SOC.me?.incoming || 0) + (SOC.duels || []).filter(d => d.status === "pending" && !d.mine).length;
export async function pushStats() {
  if (!hasAcct()) return;
  try { await call("gg_push_stats", { p_stats: C.computeStats() }); } catch (_) {}
}

// ---------------------------------------------------------------- onboarding (create username)
export function openOnboarding({ then } = {}) {
  const P = C.S.profile;
  let pick = SOC.me?.avatar || "💪", vis = "public", status = "", t = 0;
  const suggest = A().clean((P.name || "").replace(/\s+/g, "_")).replace(/[^a-z0-9_.]/g, "").slice(0, 16);
  C.modal(`<div class="onb">
      <div class="onb-hero"><span class="logo big"><i></i><i></i></span></div>
      <h3>Create your username</h3>
      <p class="muted">Friends find you by it, and it shows on leaderboards in Gym Tracker and Gesture Gym.</p>
      <div class="avpick">${AVATARS.map(a => `<button class="${a === pick ? "on" : ""}" data-av="${a}">${a}</button>`).join("")}</div>
      <label class="f"><span>Your name</span><input class="in" id="oName" maxlength="30" value="${esc(P.name || "")}" placeholder="e.g. Ali Hussain"></label>
      <label class="f"><span>Username</span><div class="uname"><b>@</b><input class="in" id="oUser" maxlength="20" autocapitalize="off" autocomplete="off" spellcheck="false" value="${esc(me() || suggest)}" placeholder="ali_fit"></div><small id="oMsg" class="umsg"></small></label>
      <label class="f"><span>Who can see your stats?</span>
        <div class="seg" id="oVis"><button data-vis="public" class="on">🌍 Everyone</button><button data-vis="friends">👥 Friends</button><button data-vis="private">🔒 Only me</button></div></label>
      <button class="btn" id="oGo" style="margin-top:16px">Create account</button>
      <button class="link" id="oSkip">Not now</button></div>`, c => {
    const u = c.querySelector("#oUser"), msg = c.querySelector("#oMsg"), go = c.querySelector("#oGo");
    const check = () => {
      clearTimeout(t); const v = A().clean(u.value); u.value = v.replace(/[^a-z0-9_.]/g, "");
      if (!u.value) { msg.textContent = ""; return; }
      if (!A().valid(u.value)) { msg.className = "umsg bad"; msg.textContent = "3–20 letters, numbers, _ or ."; status = "invalid"; return; }
      msg.className = "umsg"; msg.textContent = "Checking…";
      t = setTimeout(async () => {
        const val = u.value;
        try { status = await A().check(val); } catch (e) { status = "error"; msg.className = "umsg bad"; msg.textContent = A().errText(e); return; }
        if (val !== u.value) return;
        msg.className = "umsg " + (status === "ok" ? "good" : "bad");
        msg.textContent = status === "ok" ? "✓ @" + val + " is available" : status === "taken" ? "That username is taken" : "3–20 letters, numbers, _ or .";
      }, 350);
    };
    u.addEventListener("input", check); check();
    c.querySelectorAll("[data-av]").forEach(b => b.onclick = () => { pick = b.dataset.av; c.querySelectorAll("[data-av]").forEach(x => x.classList.toggle("on", x === b)); });
    c.querySelectorAll("[data-vis]").forEach(b => b.onclick = () => { vis = b.dataset.vis; c.querySelectorAll("[data-vis]").forEach(x => x.classList.toggle("on", x === b)); });
    c.querySelector("#oSkip").onclick = () => { C.S.flags.onbSkip = Date.now(); C.save(false); C.closeModal(); };
    go.onclick = async () => {
      const name = c.querySelector("#oName").value.trim() || u.value;
      if (!A().valid(u.value)) { msg.className = "umsg bad"; msg.textContent = "Pick a username first"; u.focus(); return; }
      go.disabled = true; go.textContent = "Creating…";
      try {
        await A().claim(u.value, name, C.S.player || null);
        await call("gg_update", { p_name: name, p_avatar: pick, p_bio: null, p_visibility: vis });
        C.S.profile = { ...C.S.profile, name, t: Date.now() }; C.save();
        await refreshMe(); pushStats(); refreshFriends();
        C.closeModal(); C.toast("Welcome, @" + A().username() + " 🎉"); C.confetti(); C.track("gym_username_created");
        C.render(); then && then();
      } catch (e) {
        go.disabled = false; go.textContent = "Create account";
        msg.className = "umsg bad"; msg.textContent = A().errText(e);
      }
    };
  });
}

// ---------------------------------------------------------------- Today: friends strip + motivation
export function todayStrip() {
  const f = SOC.friends?.friends || [];
  if (!hasAcct()) return `<button class="card cta" data-s="onboard"><span class="cta-ic">👥</span><div><b>Train with friends</b><small>Create a username to add friends, keep streaks together and join the leaderboard.</small></div><span class="go">›</span></button>`;
  if (!f.length) return `<button class="card cta" data-s="invite"><span class="cta-ic">🤝</span><div><b>Invite a gym buddy</b><small>Friends who train together keep their streaks 2× longer. Share your link on WhatsApp or Instagram.</small></div><span class="go">›</span></button>`;
  const today = C.dkey();
  const items = f.slice(0, 12).map(p => {
    const t = p.stats?.today, done = t?.day === today;
    return `<button class="fr-chip ${done ? "done" : ""}" data-s="profile" data-u="${esc(p.username)}">${av(p, 52)}<small>${esc(p.name.split(" ")[0] || p.username)}</small>${done ? `<em>✓</em>` : ""}</button>`;
  }).join("");
  const doneN = f.filter(p => p.stats?.today?.day === today).length;
  return `<div class="card friends-today"><div class="row between"><b>Friends today</b><small class="muted">${doneN}/${f.length} trained</small></div><div class="fr-row">${items}</div></div>`;
}

// ---------------------------------------------------------------- Friends tab
export function viewFriends() {
  if (!hasAcct()) return `<h1>Friends</h1>
    <div class="card onb-cta"><div class="big">🤝</div><h3>Train together</h3>
    <p class="muted">Pick a unique username so friends can find you. Then add friends, cheer each other, keep buddy streaks and climb the leaderboard.</p>
    <button class="btn" data-s="onboard">Create username</button></div>`;
  const nIn = (SOC.duels || []).filter(d => d.status === "pending" && !d.mine).length;
  const seg = `<div class="seg big three" style="margin:10px 0 14px"><button data-s="tab" data-v="friends" class="${SOC.tab === "friends" ? "on" : ""}">Friends</button><button data-s="tab" data-v="vs" class="${SOC.tab === "vs" ? "on" : ""}">⚔️ 1v1${nIn ? ` <i class="dotn">${nIn}</i>` : ""}</button><button data-s="tab" data-v="board" class="${SOC.tab === "board" ? "on" : ""}">Top 10</button></div>`;
  const title = SOC.tab === "board" ? "Leaderboard" : SOC.tab === "vs" ? "1v1 Challenges" : "Friends";
  return `<div class="row between"><h1>${title}</h1>${SOC.tab === "vs" ? `<button class="btn small" data-s="newDuel">+ Challenge</button>` : `<button class="btn small" data-s="invite">+ Invite</button>`}</div>${seg}<div id="socBody">${bodyHTML()}</div>`;
}
function bodyHTML() { return SOC.tab === "board" ? boardHTML() : SOC.tab === "vs" ? vsHTML() : friendsHTML(); }
const dots7 = days => { const set = new Set(days || []); const d = new Date(); d.setHours(12); const out = [];
  for (let i = 6; i >= 0; i--) { const x = new Date(d); x.setDate(d.getDate() - i); out.push(`<i class="${set.has(C.dkey(x)) ? "on" : ""}" title="${C.dkey(x)}"></i>`); } return `<span class="dots7">${out.join("")}</span>`; };
function friendsHTML() {
  const F = SOC.friends || { friends: [], incoming: [], outgoing: [] }, myDays = C.computeStats().days, today = C.dkey();
  const search = `<div class="search"><svg viewBox="0 0 24 24"><path d="M10 4a6 6 0 1 0 3.5 10.9l4.8 4.8 1.4-1.4-4.8-4.8A6 6 0 0 0 10 4zm0 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8z"/></svg>
    <input id="fq" placeholder="Find people by username" autocapitalize="off" autocomplete="off" spellcheck="false" value="${esc(SOC.q)}"></div>
    <div id="fres">${resultsHTML()}</div>`;
  const inc = F.incoming?.length ? `<h2>Requests <span class="badge-n">${F.incoming.length}</span></h2><div class="list">${F.incoming.map(p => `
    <div class="card person">${av(p)}<div class="who" data-s="profile" data-u="${esc(p.username)}"><b>${esc(p.name)}</b><small>@${esc(p.username)} · ${lvl(p)}</small></div>
    <div class="acts"><button class="btn small" data-s="accept" data-u="${esc(p.username)}">Accept</button><button class="btn small ghost" data-s="decline" data-u="${esc(p.username)}">✕</button></div></div>`).join("")}</div>` : "";
  const list = (F.friends || []).map(p => {
    const t = p.stats?.today, done = t?.day === today, bs = buddyStreak(myDays, p.stats?.days || []), st = p.stats || {};
    const pact = (SOC.duels || []).find(d => d.kind === "streak" && d.status === "active" && d.them.username === p.username);
    return `<div class="fcard ${done ? "done" : ""}">
      <button class="fc-top" data-s="profile" data-u="${esc(p.username)}">
        <span class="fc-av">${av(p, 56)}${p.active ? '<i class="online"></i>' : ""}</span>
        <span class="fc-id"><b>${esc(p.name)}</b><small>@${esc(p.username)}</small>
          <span class="fc-chips"><em class="lv">Lv ${p.level || st.level || 1}</em><em class="fl">🔥 ${st.streak ?? 0}</em>${bs ? `<em class="bd">🤝 ${bs}</em>` : ""}${pact ? `<em class="pc">⚔️ pact</em>` : ""}</span></span>
        <span class="fc-week"><small>7 days</small>${dots7(st.days)}</span></button>
      <div class="fc-bot"><span class="fc-today ${done ? "ok" : ""}">${done ? `✓ ${esc(t.title)} day · ${t.sets} sets` : st.days ? "⏳ Not trained yet today" : "🔒 Stats hidden"}</span>
        <span class="fc-acts"><button class="cheer ${p.cheered ? "on" : ""}" data-s="cheer" data-u="${esc(p.username)}" aria-label="Cheer">${p.cheered ? "✓" : "🔥"}</button>
        <button class="cheer vs" data-s="newDuel" data-u="${esc(p.username)}" aria-label="Challenge">⚔️</button></span></div></div>`;
  }).join("");
  const out = F.outgoing?.length ? `<h2>Sent</h2><div class="list">${F.outgoing.map(p => `<div class="card person slim">${av(p, 36)}<div class="who" data-s="profile" data-u="${esc(p.username)}"><b>@${esc(p.username)}</b><small>Waiting for them to accept</small></div><button class="btn small ghost" data-s="decline" data-u="${esc(p.username)}">Cancel</button></div>`).join("")}</div>` : "";
  return `${search}${inc}<h2>Your friends <span class="muted" style="font-weight:500">${F.friends?.length || 0}</span></h2>
    ${list ? `<div class="flist">${list}</div>` : `<div class="card empty"><p class="muted">No friends yet. Search a username above or tap <b>Invite</b> to share your link on WhatsApp, Instagram and more.</p></div>`}${out}`;
}
function resultsHTML() {
  if (!SOC.q) return "";
  if (SOC.results === null) return `<p class="muted" style="margin:8px 4px">Searching…</p>`;
  if (!SOC.results.length) return `<p class="muted" style="margin:8px 4px">No one found for “${esc(SOC.q)}”.</p>`;
  return `<div class="list" style="margin-top:8px">${SOC.results.map(p => `<div class="card person">${av(p)}<div class="who" data-s="profile" data-u="${esc(p.username)}"><b>${esc(p.name)}</b><small>@${esc(p.username)} · ${lvl(p)}</small></div>${relBtn(p)}</div>`).join("")}</div>`;
}
function relBtn(p) {
  const u = esc(p.username);
  if (p.rel === "friend") return `<span class="chip lime">Friends ✓</span>`;
  if (p.rel === "outgoing") return `<span class="chip">Requested</span>`;
  if (p.rel === "incoming") return `<button class="btn small" data-s="accept" data-u="${u}">Accept</button>`;
  if (p.rel === "self") return `<span class="chip">You</span>`;
  return `<button class="btn small" data-s="add" data-u="${u}">+ Add</button>`;
}
function boardHTML() {
  const k = SOC.metric + ":" + SOC.scope, d = SOC.lb[k];
  const chips = METRICS.map(([m, n]) => `<button class="chip ${m === SOC.metric ? "lime" : ""}" data-s="metric" data-v="${m}">${n}</button>`).join("");
  const scope = `<div class="seg" style="margin-top:10px"><button data-s="scope" data-v="global" class="${SOC.scope === "global" ? "on" : ""}">🌍 Everyone</button><button data-s="scope" data-v="friends" class="${SOC.scope === "friends" ? "on" : ""}">👥 Friends</button></div>`;
  const unit = m => m === "week_volume" ? " kg" : m === "xp" ? " XP" : m === "streak" ? " days" : "";
  const medal = r => r === 1 ? "🥇" : r === 2 ? "🥈" : r === 3 ? "🥉" : r;
  const rows = !d ? `<p class="muted" style="padding:20px 0;text-align:center">Loading…</p>` : !d.top?.length ? `<p class="muted" style="padding:24px 0;text-align:center">No scores yet this week. Be the first! 💪</p>` :
    d.top.map(r => `<button class="lb-row ${r.me ? "me" : ""} r${r.rank}" data-s="profile" data-u="${esc(r.username)}"><span class="rk">${medal(r.rank)}</span>${av(r, 40)}<span class="nm"><b>${esc(r.name)}</b><small>@${esc(r.username)} · Lv ${r.level}</small></span><span class="val">${fmtK(r.value)}<small>${unit(d.metric)}</small></span></button>`).join("");
  const mine = d?.me && !d.top?.some(r => r.me) ? `<div class="lb-row me pinned"><span class="rk">${d.me.rank ? "#" + d.me.rank : "–"}</span>${av(SOC.me || {}, 40)}<span class="nm"><b>You</b><small>${d.me.rank ? "Keep going to reach the top 10" : "Train to get on the board"}</small></span><span class="val">${fmtK(d.me.value)}<small>${unit(d.metric)}</small></span></div>` : "";
  const desc = METRICS.find(x => x[0] === SOC.metric)[2];
  return `<div class="chips-row">${chips}</div>${scope}
    <div class="card lb"><div class="row between" style="margin-bottom:6px"><b>Top 10 · ${desc}</b><small class="muted">${d?.players ? d.players + " players" : ""}</small></div>${rows}</div>${mine}
    <p class="muted" style="font-size:12px;margin-top:10px">Weekly boards reset every Monday. Private profiles don't appear on the public board.</p>`;
}
export async function afterFriends() {
  if (!hasAcct()) return;
  if (SOC.tab === "vs") { await refreshDuels(); redrawSoc(); return; }
  if (SOC.tab === "board") {
    const k = SOC.metric + ":" + SOC.scope;
    try { SOC.lb[k] = await A().rpc("gg_leaderboard", { p_key: key(), p_metric: SOC.metric, p_scope: SOC.scope }); keep(); } catch (_) { if (!SOC.lb[k]) SOC.lb[k] = { top: [], players: 0 }; }
  } else await refreshFriends();
  redrawSoc();
}
function redrawSoc() { const b = document.getElementById("socBody"); if (b && C.tab() === "friends") { b.innerHTML = bodyHTML(); bindSearch(); } }
let qT = 0;
export function bindSearch() {
  const i = document.getElementById("fq"); if (!i) return;
  i.oninput = () => {
    SOC.q = A().clean(i.value); clearTimeout(qT);
    if (SOC.q.length < 2) { SOC.results = null; document.getElementById("fres").innerHTML = SOC.q ? `<p class="muted" style="margin:8px 4px">Type at least 2 letters</p>` : ""; return; }
    SOC.results = null; document.getElementById("fres").innerHTML = resultsHTML();
    qT = setTimeout(async () => {
      const q = SOC.q;
      try { const r = await call("gg_search", { p_q: q }); if (q === SOC.q) { SOC.results = r || []; document.getElementById("fres").innerHTML = resultsHTML(); } }
      catch (e) { document.getElementById("fres").innerHTML = `<p class="muted" style="margin:8px 4px">${esc(A().errText(e))}</p>`; }
    }, 300);
  };
}


// ---------------------------------------------------------------- 1v1: duels + streak pacts (with anyone)
const MET = { workouts: ["Workouts", 2, ""], sets: ["Sets", 0, " sets"], volume: ["Kg lifted", 1, " kg"], minutes: ["Cardio minutes", 3, " min"] };
export async function refreshDuels() { if (!hasAcct()) return; try { SOC.duels = await call("gg_duels", {}); keep(); } catch (_) { SOC.duels ||= []; } }
const addDays = (d, n) => { const x = new Date(d + "T12:00"); x.setDate(x.getDate() + n); return C.dkey(x); };
function myDaily() { return C.computeStats().daily || {}; }
function duelScore(daily, from, to, idx) { let n = 0; for (const [d, v] of Object.entries(daily || {})) if (d >= from && d <= to) n += +v[idx] || 0; return n; }
function pactStreak(a, b, from) {
  let n = 0; const d = new Date(); d.setHours(12);
  const has = (m, k) => !!(m[k] && m[k][2]);
  if (!(has(a, C.dkey(d)) && has(b, C.dkey(d)))) d.setDate(d.getDate() - 1);
  for (let i = 0; i < 400; i++) {
    const k = C.dkey(d); if (k < from) break;
    const x = has(a, k), y = has(b, k);
    if (x && y) n++; else if (x || y) break;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
function duelCard(d) {
  const them = d.them, me = { ...d.me, daily: { ...(d.me.daily || {}), ...myDaily() } }, today = C.dkey(), u = esc(them.username);
  const head = `<div class="dv-head"><div>${av(SOC.me || me, 46)}<b>You</b></div><span class="vs-b">${d.kind === "streak" ? "🔥" : "VS"}</span><div>${av(them, 46)}<b>${esc((them.name || them.username).split(" ")[0])}</b></div></div>`;
  if (d.status === "pending") {
    const what = d.kind === "streak" ? "Streak pact: train every day together" : `${d.days}-day duel · most ${MET[d.metric][0].toLowerCase()}`;
    return `<div class="duel pending">${head}<p class="dv-what">${what}</p>
      ${d.mine ? `<div class="dv-act"><span class="muted">Waiting for @${u} to accept…</span><button class="btn small ghost" data-s="duelEnd" data-id="${d.id}">Cancel</button></div>`
        : `<div class="dv-act"><button class="btn small" data-s="duelYes" data-id="${d.id}">Accept</button><button class="btn small ghost" data-s="duelNo" data-id="${d.id}">Decline</button></div>`}</div>`;
  }
  if (d.kind === "streak") {
    const n = pactStreak(me.daily, them.daily || {}, d.start), mine = !!me.daily[today]?.[2], theirs = !!them.daily?.[today]?.[2];
    return `<div class="duel pact"><div class="pact-big"><span>🔥</span><b>${n}</b><small>day streak together</small></div>
      <div class="pact-who"><button data-s="profile" data-u="${u}">${av(them, 40)}</button><div><b>with @${u}</b><small>since ${esc(d.start)}</small></div></div>
      <div class="pact-today"><span class="${mine ? "ok" : ""}">${mine ? "✓" : "⏳"} You today</span><span class="${theirs ? "ok" : ""}">${theirs ? "✓" : "⏳"} @${u} today</span></div>
      ${!mine && theirs ? `<p class="lime-t" style="font-size:13px;margin:8px 0 0">@${u} trained today. Your turn to keep it alive!</p>` : ""}
      <div class="dv-act"><button class="btn small ghost" data-s="cheerPick" data-u="${u}">🔥 Nudge</button><button class="link danger" data-s="duelEnd" data-id="${d.id}" style="margin:0">End pact</button></div></div>`;
  }
  const end = addDays(d.start, d.days - 1), over = today > end, [mname, idx, unit] = MET[d.metric];
  const a = duelScore(me.daily, d.start, end, idx), b = duelScore(them.daily, d.start, end, idx), mx = Math.max(a, b, 1);
  const left = Math.max(0, Math.round((new Date(end + "T23:59") - new Date()) / 86400000));
  const verdict = over ? (a > b ? "🏆 You won!" : a < b ? `@${u} won this one` : "🤝 It's a draw") : a > b ? "You're ahead 💪" : a < b ? "You're behind. Go train! 🔥" : "Tied ⚔️";
  return `<div class="duel ${over ? "over" : ""}">${head}
    <p class="dv-what">${d.days}-day duel · ${mname}${over ? " · finished" : ` · ${left} day${left === 1 ? "" : "s"} left`}</p>
    <div class="dv-bars"><div><b>${fmtK(a)}<small>${unit}</small></b><span class="bar"><i style="width:${a / mx * 100}%"></i></span></div>
      <div><b>${fmtK(b)}<small>${unit}</small></b><span class="bar them"><i style="width:${b / mx * 100}%"></i></span></div></div>
    <p class="dv-verdict">${verdict}</p>
    <div class="dv-act">${over ? `<button class="btn small" data-s="newDuel" data-u="${u}" data-k="duel">Rematch</button><button class="btn small ghost" data-s="duelEnd" data-id="${d.id}">Dismiss</button>` : `<button class="btn small ghost" data-s="cheerPick" data-u="${u}">🔥 Trash-talk cheer</button><button class="link danger" data-s="duelEnd" data-id="${d.id}" style="margin:0">Give up</button>`}</div></div>`;
}
function vsHTML() {
  const D = SOC.duels;
  if (!D) return `<p class="muted" style="text-align:center;padding:24px 0">Loading…</p>`;
  const inc = D.filter(d => d.status === "pending" && !d.mine), pacts = D.filter(d => d.kind === "streak" && d.status === "active"),
    duels = D.filter(d => d.kind === "duel" && d.status === "active"), sent = D.filter(d => d.status === "pending" && d.mine);
  const sec = (t, arr) => arr.length ? `<h2>${t}</h2><div class="list">${arr.map(duelCard).join("")}</div>` : "";
  const empty = !D.filter(d => d.status !== "ended" && d.status !== "declined").length;
  return `<div class="card vs-intro"><div class="vs-kinds"><div><span>⚔️</span><b>Duel</b><small>Who trains more in 3–30 days: workouts, sets, kg or cardio minutes.</small></div>
      <div><span>🔥</span><b>Streak pact</b><small>Train every day together. If one of you skips, the streak resets.</small></div></div>
      <p class="muted" style="font-size:12.5px;margin:10px 0 0">Challenge anyone by username, not just friends.</p>
      <button class="btn" data-s="newDuel" style="margin-top:10px">+ New challenge</button></div>
    ${sec("Challenges for you", inc)}${sec("🔥 Streak pacts", pacts)}${sec("⚔️ Active duels", duels)}${sec("Sent", sent)}
    ${empty && !inc.length ? `<p class="muted" style="text-align:center;margin-top:16px">No challenges yet. Start one and make it competitive 💪</p>` : ""}`;
}
function newDuel(username, kind) {
  if (!hasAcct()) return openOnboarding();
  let who = username || "", k = kind || "duel", metric = "workouts", days = 7, res = [], qT2 = 0;
  const friends = SOC.friends?.friends || [];
  const draw = c => {
    c.innerHTML = `<div class="nd"><h3>New 1v1 challenge</h3>
      <label class="f"><span>Challenge</span><div class="uname"><b>@</b><input class="in" id="ndU" value="${esc(who)}" placeholder="any username" autocapitalize="off" autocomplete="off" spellcheck="false"></div></label>
      <div id="ndRes" class="nd-res">${res.map(p => `<button data-pickuser="${esc(p.username)}">${av(p, 30)}<span>@${esc(p.username)}</span></button>`).join("")}</div>
      ${friends.length && !who ? `<div class="nd-res">${friends.slice(0, 8).map(p => `<button data-pickuser="${esc(p.username)}">${av(p, 30)}<span>@${esc(p.username)}</span></button>`).join("")}</div>` : ""}
      <label class="f"><span>Type</span><div class="seg"><button data-k="duel" class="${k === "duel" ? "on" : ""}">⚔️ Duel</button><button data-k="streak" class="${k === "streak" ? "on" : ""}">🔥 Streak pact</button></div></label>
      ${k === "duel" ? `<label class="f"><span>Who does more…</span><div class="seg wrap">${Object.entries(MET).map(([m, v]) => `<button data-m="${m}" class="${m === metric ? "on" : ""}">${v[0]}</button>`).join("")}</div></label>
        <label class="f"><span>For how long?</span><div class="seg">${[3, 7, 14, 30].map(n => `<button data-days="${n}" class="${n === days ? "on" : ""}">${n} days</button>`).join("")}</div></label>`
        : `<p class="muted" style="font-size:13px;margin-top:10px">Both of you train every day (rest days you both take don't count). Miss a day while they train and it resets. No end date.</p>`}
      <button class="btn" id="ndGo" style="margin-top:16px">Send challenge</button><button class="link" id="ndX">Cancel</button></div>`;
    const ui = c.querySelector("#ndU");
    ui.oninput = () => { who = A().clean(ui.value); clearTimeout(qT2); if (who.length < 2) return; qT2 = setTimeout(async () => { try { res = (await call("gg_search", { p_q: who })) || []; const pos = ui.selectionStart; draw(c); const n = c.querySelector("#ndU"); n.focus(); n.setSelectionRange(pos, pos); } catch (_) {} }, 300); };
    c.querySelectorAll("[data-pickuser]").forEach(b => b.onclick = () => { who = b.dataset.pickuser; res = []; draw(c); });
    c.querySelectorAll("[data-k]").forEach(b => b.onclick = () => { k = b.dataset.k; draw(c); });
    c.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { metric = b.dataset.m; draw(c); });
    c.querySelectorAll("[data-days]").forEach(b => b.onclick = () => { days = +b.dataset.days; draw(c); });
    c.querySelector("#ndX").onclick = C.closeModal;
    c.querySelector("#ndGo").onclick = async () => {
      who = A().clean(c.querySelector("#ndU").value); if (!A().valid(who)) { C.toast("Enter a username"); return; }
      try { await call("gg_duel_create", { p_username: who, p_kind: k, p_metric: metric, p_days: days }); C.closeModal(); C.toast(`⚔️ Challenge sent to @${who}`); C.track("gym_duel_create", { kind: k, metric, days });
        SOC.tab = "vs"; keep(); if (C.tab() !== "friends") document.querySelector('#tabs [data-tab="friends"]')?.click(); else { C.render(); afterFriends(); } }
      catch (e) { const m = String(e.message); C.toast(/already/.test(m) ? "You already have one going with them" : /no such user/.test(m) ? `@${who} not found` : /that is you/.test(m) ? "You can't challenge yourself 😄" : A().errText(e)); }
    };
  };
  C.modal("", c => draw(c));
}
document.addEventListener("click", async e => {
  const t = e.target.closest("[data-s='duelYes'],[data-s='duelNo'],[data-s='duelEnd']"); if (!t) return;
  const a = t.dataset.s, id = t.dataset.id;
  try {
    if (a === "duelYes") { await call("gg_duel_respond", { p_id: id, p_accept: true }); C.toast("Challenge accepted ⚔️ Let's go!"); C.confetti(); C.track("gym_duel_accept"); }
    else if (a === "duelNo") await call("gg_duel_respond", { p_id: id, p_accept: false });
    else { if (!confirm("End this challenge?")) return; await call("gg_duel_end", { p_id: id }); }
    await refreshDuels(); redrawSoc(); C.render();
  } catch (err) { C.toast(A().errText(err)); }
});

// ---------------------------------------------------------------- profile card (anyone)
export async function openProfile(username) {
  username = A().clean(username);
  if (!username) return;
  C.modal(`<div class="pc-loading"><span class="spin"></span></div>`, () => {});
  let p = null;
  if (username === me() && SOC.me) p = SOC.me;
  try { p = await A().rpc("gg_profile", { p_key: hasAcct() ? key() : null, p_username: username }); } catch (e) { if (!p) { C.modal(`<p class="muted">${esc(A().errText(e))}</p><button class="btn ghost" onclick="document.getElementById('modal').hidden=true">Close</button>`); return; } }
  if (!p) { C.modal(`<div style="text-align:center"><div style="font-size:42px">🤷</div><h3>@${esc(username)} not found</h3><button class="btn ghost" id="x" style="margin-top:12px">Close</button></div>`, c => c.querySelector("#x").onclick = C.closeModal); return; }
  if (p.rel === "self") SOC.me = { ...SOC.me, ...p };
  C.modal(profileHTML(p), c => c.querySelector("[data-close]")?.addEventListener("click", C.closeModal));
}
function profileHTML(p) {
  const s = p.stats, self = p.rel === "self";
  const u = esc(p.username);
  const actions = self ? `<button class="btn" data-s="shareProfile">Share my profile</button><button class="btn ghost" data-s="editProfile">Edit profile</button>`
    : p.rel === "friend" ? `<button class="btn ${p.cheered ? "ghost" : ""}" data-s="cheerPick" data-u="${u}">${p.cheered ? "Cheered today ✓" : "🔥 Send a cheer"}</button><button class="btn ghost" data-s="compare" data-u="${u}">Compare</button>`
    : p.rel === "incoming" ? `<button class="btn" data-s="accept" data-u="${u}">Accept request</button><button class="btn ghost" data-s="decline" data-u="${u}">Decline</button>`
    : p.rel === "outgoing" ? `<button class="btn ghost" disabled>Request sent</button><button class="btn ghost" data-s="decline" data-u="${u}">Cancel</button>`
    : hasAcct() ? `<button class="btn" data-s="add" data-u="${u}">+ Add friend</button>` : `<button class="btn" data-s="onboard">Create username to add</button>`;
  const vs = !self && hasAcct() ? `<div class="pc-actions" style="margin-top:8px"><button class="btn ghost" data-s="newDuel" data-u="${u}" data-k="duel">⚔️ Challenge 1v1</button><button class="btn ghost" data-s="newDuel" data-u="${u}" data-k="streak">🔥 Start a streak</button></div>` : "";
  const vis = { public: "🌍 Public", friends: "👥 Friends only", private: "🔒 Private" }[p.visibility];
  const t = s?.today, today = C.dkey();
  const bs = p.rel === "friend" && s ? buddyStreak(C.computeStats().days, s.days || []) : 0;
  const xpPct = s ? Math.min(1, (s.xp - (s.lvl_from || 0)) / Math.max(1, (s.lvl_to || 100) - (s.lvl_from || 0))) : 0;
  const statsBlock = s ? `
    <div class="pc-xp"><div class="row between"><b>Level ${s.level || 1}</b><small class="muted">${(s.xp || 0).toLocaleString()} XP</small></div><div class="bar"><i style="width:${xpPct * 100}%"></i></div></div>
    <div class="grid3 pc-stats"><div><b>🔥 ${s.streak || 0}</b><small>streak</small></div><div><b>${s.total_workouts || 0}</b><small>workouts</small></div><div><b>${s.best_streak || 0}</b><small>best streak</small></div>
      <div><b>${s.week_workouts || 0}</b><small>this week</small></div><div><b>${fmtK(s.week_volume || 0)}</b><small>kg this week</small></div><div><b>${fmtK(s.total_volume || 0)}</b><small>kg total</small></div></div>
    ${bs ? `<div class="card bs-card">🤝 <b>${bs}-day buddy streak</b> with you. Train today to keep it!</div>` : ""}
    ${t ? `<div class="card today-card ${t.day === today ? "fresh" : ""}"><small>${t.day === today ? "TODAY" : "LAST WORKOUT · " + esc(t.day)}</small><b>${esc(t.title)} day ✓</b><span>${t.sets} sets · ${fmtK(t.volume)} kg · ${t.exercises} exercises${t.prs ? ` · 🏆 ${t.prs} PR` : ""}</span></div>` : ""}
    ${s.badges?.length ? `<div class="pc-badges">${s.badges.map(b => `<span title="${esc(C.badgeName(b))}">${C.badgeIcon(b)}</span>`).join("")}</div>` : ""}`
    : `<div class="card locked"><div style="font-size:30px">🔒</div><p class="muted">${p.visibility === "friends" ? "Stats are visible to friends only." : "This profile is private."}</p></div>`;
  return `<div class="pc">
    <button class="round pc-x" data-close aria-label="Close">✕</button>
    <div class="pc-head">${av(p, 92)}<div><h3>${esc(p.name)} ${p.active ? '<i class="online"></i>' : ""}</h3><div class="muted">@${u}</div>
      <div class="pc-tags"><span class="chip">${vis}</span><span class="chip lime">Lv ${p.level || 1}</span>${p.cheers_today ? `<span class="chip p">🔥 ${p.cheers_today} cheer${p.cheers_today > 1 ? "s" : ""} today</span>` : ""}</div></div></div>
    ${p.bio ? `<p class="pc-bio">${esc(p.bio)}</p>` : ""}
    ${statsBlock}
    <div class="pc-actions">${actions}</div>${vs}
    ${p.rel === "friend" ? `<button class="link danger" data-s="unfriend" data-u="${u}">Remove friend</button>` : ""}
  </div>`;
}

// compare me vs friend
async function openCompare(username) {
  let p; try { p = await A().rpc("gg_profile", { p_key: key(), p_username: username }); } catch (e) { C.toast(A().errText(e)); return; }
  const a = C.computeStats(), b = p?.stats || {};
  const rows = [["🔥 Streak", a.streak, b.streak || 0], ["Workouts this week", a.week_workouts, b.week_workouts || 0], ["Sets this week", a.week_sets, b.week_sets || 0],
    ["Kg this week", a.week_volume, b.week_volume || 0], ["Total workouts", a.total_workouts, b.total_workouts || 0], ["Best streak", a.best_streak, b.best_streak || 0], ["XP", a.xp, b.xp || 0]];
  let wa = 0, wb = 0;
  const html = rows.map(([n, x, y]) => { const m = Math.max(x, y, 1); if (x > y) wa++; else if (y > x) wb++;
    return `<div class="cmp-row"><span class="${x >= y ? "win" : ""}">${fmtK(x)}</span><div class="cmp-mid"><small>${n}</small><div class="cmp-bars"><i class="l" style="width:${x / m * 50}%"></i><i class="r" style="width:${y / m * 50}%"></i></div></div><span class="${y >= x ? "win" : ""}">${fmtK(y)}</span></div>`; }).join("");
  const bs = buddyStreak(a.days, b.days || []);
  C.modal(`<div class="cmp"><button class="round pc-x" data-close>✕</button>
    <div class="cmp-head"><div>${av(SOC.me || { name: C.S.profile.name }, 64)}<b>You</b></div><div class="vs">VS</div><div>${av(p, 64)}<b>${esc(p.name.split(" ")[0])}</b></div></div>
    <div class="cmp-score"><b>${wa}</b><span>${wa > wb ? "You're ahead 💪" : wa < wb ? "They're ahead. Time to train! 🔥" : "Neck and neck ⚔️"}</span><b>${wb}</b></div>
    ${html}
    ${bs ? `<div class="card bs-card" style="margin-top:12px">🤝 ${bs}-day buddy streak together</div>` : `<p class="muted" style="text-align:center;font-size:13px;margin-top:12px">Both train on the same day to start a buddy streak 🤝</p>`}
    <button class="btn" data-s="cheerPick" data-u="${esc(p.username)}" style="margin-top:12px">🔥 Challenge with a cheer</button></div>`, c => c.querySelector("[data-close]").onclick = C.closeModal);
  C.track("gym_compare");
}
function cheerPick(username) {
  C.modal(`<h3 style="text-align:center">Send @${esc(username)} a cheer</h3><div class="cheers">${CHEERS.map(([k, e]) => `<button data-k="${k}">${e}</button>`).join("")}</div>
    <p class="muted" style="text-align:center;font-size:13px">One cheer per friend per day. They'll see it when they open the app.</p>`, c => {
    c.querySelectorAll("[data-k]").forEach(b => b.onclick = async () => {
      try { await call("gg_cheer", { p_username: username, p_kind: b.dataset.k }); C.closeModal(); C.toast(`${b.textContent} Cheer sent to @${username}`); C.track("gym_cheer"); await refreshFriends(); redrawSoc(); }
      catch (e) { C.toast(A().errText(e)); }
    });
  });
}
function editProfile() {
  const p = SOC.me || {}; let pick = p.avatar || "💪", vis = p.visibility || "public";
  C.modal(`<h3 style="font-size:20px">Edit profile</h3>
    <div class="avpick">${AVATARS.map(a => `<button class="${a === pick ? "on" : ""}" data-av="${a}">${a}</button>`).join("")}</div>
    <label class="f"><span>Name</span><input class="in" id="eName" maxlength="30" value="${esc(p.name || C.S.profile.name || "")}"></label>
    <label class="f"><span>Username</span><div class="uname"><b>@</b><input class="in" id="eUser" maxlength="20" autocapitalize="off" autocomplete="off" spellcheck="false" value="${esc(me())}"></div><small id="eMsg" class="umsg"></small></label>
    <label class="f"><span>Bio</span><input class="in" id="eBio" maxlength="120" value="${esc(p.bio || "")}" placeholder="e.g. Gaining 20 kg in 2027 💪"></label>
    <label class="f"><span>Who can see your stats?</span>
      <div class="seg" id="eVis"><button data-vis="public" class="${vis === "public" ? "on" : ""}">🌍 Everyone</button><button data-vis="friends" class="${vis === "friends" ? "on" : ""}">👥 Friends</button><button data-vis="private" class="${vis === "private" ? "on" : ""}">🔒 Only me</button></div>
      <small class="muted" style="display:block;margin-top:6px">Everyone can still find your username. Private profiles stay off the public leaderboard.</small></label>
    <div class="grid2" style="margin-top:16px"><button class="btn ghost" id="eC">Cancel</button><button class="btn" id="eOk">Save</button></div>`, c => {
    c.querySelectorAll("[data-av]").forEach(b => b.onclick = () => { pick = b.dataset.av; c.querySelectorAll("[data-av]").forEach(x => x.classList.toggle("on", x === b)); });
    c.querySelectorAll("[data-vis]").forEach(b => b.onclick = () => { vis = b.dataset.vis; c.querySelectorAll("[data-vis]").forEach(x => x.classList.toggle("on", x === b)); });
    c.querySelector("#eC").onclick = C.closeModal;
    c.querySelector("#eOk").onclick = async () => {
      const name = c.querySelector("#eName").value.trim(), u = A().clean(c.querySelector("#eUser").value), msg = c.querySelector("#eMsg");
      try {
        if (u !== me()) await A().claim(u, name, C.S.player || null);
        SOC.me = await call("gg_update", { p_name: name, p_avatar: pick, p_bio: c.querySelector("#eBio").value.trim(), p_visibility: vis }); keep();
        if (name) { C.S.profile = { ...C.S.profile, name, t: Date.now() }; C.save(); }
        C.closeModal(); C.toast("Profile saved"); C.render();
      } catch (e) { msg.className = "umsg bad"; msg.textContent = A().errText(e); }
    };
  });
}

// ---------------------------------------------------------------- Me tab header (profile card)
export function profileTabHTML() {
  const st = C.computeStats(), p = SOC.me || {};
  const name = p.name || C.S.profile.name || "Athlete";
  const vis = { public: "🌍 Public", friends: "👥 Friends only", private: "🔒 Private" }[p.visibility || "public"];
  const pct = Math.min(1, (st.xp - st.lvl_from) / Math.max(1, st.lvl_to - st.lvl_from));
  return `<div class="pcard">
    <div class="pc-head">${av({ ...p, name }, 78)}<div style="min-width:0"><h3>${esc(name)}</h3>
      ${hasAcct() ? `<div class="muted">@${esc(me())}</div>` : `<button class="link" data-s="onboard" style="padding:0;margin:2px 0 0">Create your username ›</button>`}
      <div class="pc-tags">${hasAcct() ? `<span class="chip">${vis}</span>` : ""}<span class="chip lime">Lv ${st.level}</span>${SOC.me?.friends ? `<span class="chip">👥 ${SOC.me.friends}</span>` : ""}</div></div></div>
    <div class="pc-xp"><div class="row between"><small class="muted">Level ${st.level} → ${st.level + 1}</small><small class="muted">${st.xp.toLocaleString()} / ${st.lvl_to.toLocaleString()} XP</small></div><div class="bar"><i style="width:${pct * 100}%"></i></div></div>
    <div class="grid3 pc-stats"><div><b>🔥 ${st.streak}</b><small>streak</small></div><div><b>${st.total_workouts}</b><small>workouts</small></div><div><b>${st.best_streak}</b><small>best streak</small></div></div>
    ${hasAcct() ? `<div class="grid2" style="margin-top:12px"><button class="btn small ghost" data-s="editProfile">Edit profile</button><button class="btn small" data-s="shareProfile">Share profile</button></div>` : ""}
  </div>
  <h2>Badges <span class="muted" style="font-weight:500">${st.badges.length}/${C.BADGES.length}</span></h2>
  <div class="badges">${C.BADGES.map(b => `<div class="bdg ${st.badges.includes(b.id) ? "on" : ""}"><span>${b.icon}</span><b>${esc(b.name)}</b><small>${esc(b.desc)}</small></div>`).join("")}</div>`;
}

// ---------------------------------------------------------------- sharing
function shareTargets(text, url) {
  const t = encodeURIComponent(text), u = encodeURIComponent(url), tu = encodeURIComponent(text + " " + url);
  return [
    ["WhatsApp", "#25D366", `https://wa.me/?text=${tu}`, "wa"],
    ["Instagram", "#E1306C", null, "ig"],
    ["Facebook", "#1877F2", `https://www.facebook.com/sharer/sharer.php?u=${u}&quote=${t}`, "fb"],
    ["LinkedIn", "#0A66C2", `https://www.linkedin.com/sharing/share-offsite/?url=${u}`, "li"],
    ["X", "#111", `https://twitter.com/intent/tweet?text=${t}&url=${u}`, "x"],
    ["Telegram", "#229ED9", `https://t.me/share/url?url=${u}&text=${t}`, "tg"],
  ];
}
const SVG = {
  wa: '<path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2s-1 .3-3.4-.7a11.7 11.7 0 0 1-4.6-4.1c-.4-.5-1-1.6-1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.4.6-.4.4c-.1.2-.3.3-.1.6.1.3.7 1.1 1.4 1.8 1 .9 1.8 1.1 2.1 1.3.2.1.4.1.6-.1l.8-1c.2-.2.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.8-.1 1.4z"/>',
  ig: '<path d="M12 7.3A4.7 4.7 0 1 0 16.7 12 4.7 4.7 0 0 0 12 7.3zm0 7.7a3 3 0 1 1 3-3 3 3 0 0 1-3 3zm6-7.9a1.1 1.1 0 1 1-1.1-1.1A1.1 1.1 0 0 1 18 7.1zM21.9 7.2a5.4 5.4 0 0 0-1.5-3.8 5.5 5.5 0 0 0-3.8-1.5C15.1 1.8 8.9 1.8 7.4 1.9a5.5 5.5 0 0 0-3.8 1.5A5.4 5.4 0 0 0 2.1 7.2c-.1 1.5-.1 7.7 0 9.2a5.4 5.4 0 0 0 1.5 3.8 5.5 5.5 0 0 0 3.8 1.5c1.5.1 7.7.1 9.2 0a5.4 5.4 0 0 0 3.8-1.5 5.5 5.5 0 0 0 1.5-3.8c.1-1.5.1-7.7 0-9.2zM19.9 18a3 3 0 0 1-1.7 1.7c-1.2.5-4 .4-6.2.4s-5 .1-6.2-.4A3 3 0 0 1 4.1 18c-.5-1.2-.4-4-.4-6.2s-.1-5 .4-6.2A3 3 0 0 1 5.8 4c1.2-.5 4-.4 6.2-.4s5-.1 6.2.4a3 3 0 0 1 1.7 1.7c.5 1.2.4 4 .4 6.2s.1 5-.4 6.2z"/>',
  fb: '<path d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9a15 15 0 0 1 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.4v7A10 10 0 0 0 22 12z"/>',
  li: '<path d="M20.4 2H3.6A1.6 1.6 0 0 0 2 3.6v16.8A1.6 1.6 0 0 0 3.6 22h16.8a1.6 1.6 0 0 0 1.6-1.6V3.6A1.6 1.6 0 0 0 20.4 2zM8 19H5V9.5h3zM6.5 8.2a1.7 1.7 0 1 1 1.7-1.7 1.7 1.7 0 0 1-1.7 1.7zM19 19h-3v-4.6c0-1.1 0-2.5-1.5-2.5S12.7 13 12.7 14.3V19h-3V9.5h2.8v1.3a3.1 3.1 0 0 1 2.8-1.5c3 0 3.6 2 3.6 4.6z"/>',
  x: '<path d="M17.8 3h3.1l-6.8 7.7 8 10.3h-6.3l-4.9-6.4L5.3 21H2.2l7.3-8.3L1.8 3h6.4l4.4 5.9zm-1.1 16.2h1.7L7.4 4.7H5.6z"/>',
  tg: '<path d="M21.9 4.6 18.7 19.6c-.2 1-.9 1.3-1.7.8l-4.7-3.5-2.3 2.2c-.2.2-.5.5-1 .5l.3-4.8 8.8-7.9c.4-.3-.1-.5-.6-.2L6.7 13.5 2 12c-1-.3-1-1 .2-1.5L20.6 3.4c.9-.3 1.6.2 1.3 1.2z"/>',
};
async function nativeShare(data) {
  try { if (navigator.share && (!data.files || navigator.canShare?.({ files: data.files }))) { await navigator.share(data); return true; } } catch (e) { if (e?.name === "AbortError") return true; }
  return false;
}
function download(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
async function copy(text) { try { await navigator.clipboard.writeText(text); C.toast("Link copied"); } catch (_) { prompt("Copy this link", text); } }

export function shareSheet({ title, text, url, canvas, filename = "gym-tracker.png", kind = "link" }) {
  const img = canvas ? canvas.toDataURL("image/jpeg", 0.85) : null;
  const T = shareTargets(text, url);
  C.modal(`<div class="share">
    <h3>${esc(title)}</h3>
    ${img ? `<img class="share-prev" src="${img}" alt="">` : ""}
    ${canvas ? `<button class="btn" data-sh="native">📤 Share image</button>` : `<button class="btn" data-sh="native">📤 Share…</button>`}
    <div class="share-grid">${T.map(([n, col, , ic]) => `<button data-sh="${ic}"><span style="background:${col}"><svg viewBox="0 0 24 24">${SVG[ic]}</svg></span><small>${n}</small></button>`).join("")}
      <button data-sh="copy"><span style="background:#2a2f37"><svg viewBox="0 0 24 24"><path d="M10.6 13.4a1 1 0 0 0 1.4 0l4-4a3 3 0 0 0-4.2-4.2l-1.5 1.5 1.4 1.4 1.5-1.5a1 1 0 0 1 1.4 1.4l-4 4a1 1 0 0 0 0 1.4zm2.8-2.8a1 1 0 0 0-1.4 0l-4 4a3 3 0 0 0 4.2 4.2l1.5-1.5-1.4-1.4-1.5 1.5a1 1 0 0 1-1.4-1.4l4-4a1 1 0 0 0 0-1.4z"/></svg></span><small>Copy link</small></button>
      ${canvas ? `<button data-sh="save"><span style="background:#2a2f37"><svg viewBox="0 0 24 24"><path d="M11 4h2v8.2l3.3-3.3 1.4 1.4L12 16 6.3 10.3l1.4-1.4 3.3 3.3zM5 18h14v2H5z"/></svg></span><small>Save</small></button>` : ""}</div>
    <p class="muted share-note">Instagram: tap <b>Share image</b> and pick Instagram (Story or Post), or Save and post it from your gallery.</p>
    <button class="btn ghost" data-sh="close">Done</button></div>`, c => {
    c.querySelectorAll("[data-sh]").forEach(b => b.onclick = async () => {
      const k = b.dataset.sh;
      C.S.flags.shared = (C.S.flags.shared || 0) + (k === "close" ? 0 : 1); C.save(false);
      if (k === "close") return C.closeModal();
      C.track("gym_share", { kind, to: k });
      const blob = canvas ? await toBlob(canvas) : null;
      const file = blob ? new File([blob], filename, { type: "image/png" }) : null;
      if (k === "native" || k === "ig") {
        if (await nativeShare(file ? { files: [file], text: text + " " + url, title } : { text, url, title })) return;
        if (k === "ig") { if (blob) download(blob, filename); copy(url); C.toast("Image saved. Open Instagram and post it 📸"); return; }
        if (blob) download(blob, filename); else copy(text + " " + url);
        return;
      }
      if (k === "copy") return copy(url);
      if (k === "save") { if (blob) download(blob, filename); return; }
      const href = T.find(x => x[3] === k)?.[2]; if (href) window.open(href, "_blank", "noopener");
    });
  });
}
export function shareInvite() {
  const u = me(); const url = u ? `${SITE}?add=${encodeURIComponent(u)}` : SITE;
  shareSheet({ title: "Invite friends", text: u ? `Train with me on Gym Tracker 💪 Add me: @${u}` : "Train with me on Gym Tracker 💪", url, kind: "invite" });
}
export async function shareWorkout(d = C.dkey()) {
  const st = C.dayCard(d); if (!st) { C.toast("Finish a few sets first 💪"); return; }
  const P = SOC.me || {}; const pose = await C.renderPose(st.firstEx, 640);
  const all = C.computeStats();
  const canvas = workoutCard({ ...st, streak: all.streak, level: all.level, name: P.name || C.S.profile.name || "Athlete", username: me(), avatar: P.avatar, link: "getconnect2ali.github.io/GestureGym/gym" }, pose);
  const url = me() ? `${SITE}?add=${encodeURIComponent(me())}` : SITE;
  shareSheet({ title: "Share today's workout", text: `${st.title} day done ✓ ${st.sets} sets, ${Math.round(st.volume).toLocaleString()} kg lifted 💪 #GymTracker`, url, canvas, filename: `gym-${d}.png`, kind: "workout" });
}
async function shareProfile() {
  const st = C.computeStats(), P = SOC.me || {}; const pose = await C.renderPose("bb_curl", 560);
  const canvas = profileCard({ name: P.name || C.S.profile.name, username: me(), avatar: P.avatar, level: st.level, xp: st.xp, xpPct: (st.xp - st.lvl_from) / Math.max(1, st.lvl_to - st.lvl_from), streak: st.streak, best: st.best_streak, workouts: st.total_workouts, badges: st.badges.map(b => C.badgeIcon(b)) }, pose);
  shareSheet({ title: "Share your profile", text: `Add me on Gym Tracker: @${me()} 💪`, url: `${SITE}?add=${encodeURIComponent(me())}`, canvas, filename: `gym-${me()}.png`, kind: "profile" });
}

// ---------------------------------------------------------------- actions
document.addEventListener("click", async e => {
  const t = e.target.closest("[data-s]"); if (!t) return;
  const a = t.dataset.s, u = t.dataset.u;
  if (a === "onboard") return openOnboarding();
  if (a === "invite") return shareInvite();
  if (a === "profile") return openProfile(u);
  if (a === "tab") { SOC.tab = t.dataset.v; keep(); C.render(); return afterFriends(); }
  if (a === "metric") { SOC.metric = t.dataset.v; keep(); redrawSoc(); return afterFriends(); }
  if (a === "scope") { SOC.scope = t.dataset.v; keep(); redrawSoc(); return afterFriends(); }
  if (a === "editProfile") return editProfile();
  if (a === "shareProfile") return shareProfile();
  if (a === "shareToday") return shareWorkout(t.dataset.d || C.dkey());
  if (a === "compare") return openCompare(u);
  if (a === "cheerPick") return cheerPick(u);
  if (a === "cheer") return cheerPick(u);
  if (a === "newDuel") return newDuel(u, t.dataset.k);
  if (a === "duelOpen") return; 
  try {
    if (a === "add") { t.disabled = true; const r = await call("gg_friend_request", { p_username: u }); C.toast(r === "friend" ? `You and @${u} are now friends 🤝` : `Request sent to @${u}`); C.track("gym_friend_add"); }
    else if (a === "accept") { await call("gg_friend_respond", { p_username: u, p_accept: true }); C.toast(`You and @${u} are now friends 🤝`); C.confetti(); C.track("gym_friend_accept"); }
    else if (a === "decline") { await call("gg_friend_respond", { p_username: u, p_accept: false }); }
    else if (a === "unfriend") { if (!confirm(`Remove @${u} from friends?`)) return; await call("gg_friend_remove", { p_username: u }); C.closeModal(); }
    else return;
    if (SOC.results) SOC.results = SOC.results.map(r => r.username === u ? { ...r, rel: a === "add" ? "outgoing" : a === "accept" ? "friend" : "none" } : r);
    if (!document.getElementById("modal").hidden && (a === "add" || a === "accept" || a === "decline")) openProfile(u);
    await refreshFriends(); refreshMe(); redrawSoc(); if (C.tab() === "today") C.render();
  } catch (err) { t.disabled = false; C.toast(A().errText(err)); }
});

// ---------------------------------------------------------------- boot: account + deep links
export async function boot() {
  const params = new URLSearchParams(location.search);
  const target = params.get("add") || params.get("u");
  if (target) history.replaceState(null, "", location.pathname);
  const p = await refreshMe();
  if (p) { Promise.all([refreshFriends(), refreshDuels()]).then(() => { if (C.tab() === "today" || C.tab() === "friends") C.render(); }); pushStats(); }
  const go = () => target && openProfile(target);
  if (!hasAcct()) {
    const skipped = C.S.flags.onbSkip && Date.now() - C.S.flags.onbSkip < 3 * 86400e3;
    if (p === null && (target || !skipped)) openOnboarding({ then: go });
  } else go();
  C.render();
}

// Calories burned, food diary and pre/post-workout meal guidance.
// Estimates only: MET values from the Compendium of Physical Activities, BMR from Mifflin–St Jeor.
import { EX } from "./exercises.js";

let C = null;                       // context from app.js
export function init(ctx) { C = ctx; }
const $ = (s, r = document) => r.querySelector(s);

// ---------------------------------------------------------------- calories burned
const MET_ID = {
  treadmill: 9.0, incline_walk: 6.0, brisk_walk: 4.3, bike: 7.0, rower: 7.0, jump_rope: 11.0, jumping_jacks: 8.0,
  burpee: 8.0, high_knees: 8.0, box_jump: 8.0, squat_jump: 8.0, mountain_climber: 8.0, kb_swing: 9.0, thruster: 7.0,
  farmer_walk: 6.0, plank: 3.8, side_plank: 3.8, wall_sit: 4.0, dead_bug: 3.5, crunch: 3.8, leg_raise: 3.8,
  bicycle_crunch: 4.0, russian_twist: 4.0, hanging_leg_raise: 4.0, pushup: 5.0, pullup: 6.0, chinup: 6.0,
  squat: 6.0, deadlift: 6.0, front_squat: 6.0, leg_press: 5.5, lunge: 5.5, bulgarian_split: 5.5, step_up: 5.5,
};
export function metFor(id) {
  const e = EX[id] || {};
  if (MET_ID[id]) return MET_ID[id];
  if (e.type === "cardio" || e.unit === "min") return 7.0;
  if (e.type === "hiit") return 8.0;
  if (e.type === "hold" || e.type === "core" || (e.g || []).includes("abs")) return 3.8;
  return 5.0;                       // resistance training, vigorous
}
export function bodyKg() {
  const w = Object.entries(C.S.body).filter(([, v]) => v.kg).sort(([a], [b]) => a < b ? -1 : 1);
  return w.length ? w[w.length - 1][1].kg : (C.S.profile.startKg || (C.S.profile.gender === "f" ? 58 : 68));
}
const kcalMin = (met, kg) => met * 3.5 * kg / 200;
function restFor(id) {
  for (const day of C.S.plan.week) for (const x of day.list) if (x[0] === id) return x[3] || 75;
  return 75;
}
/** { kcal, minutes } for one day's logged training */
export function burned(d) {
  const L = C.S.logs[d] || {}, kg = bodyKg(); let kcal = 0, mins = 0;
  for (const [id, lg] of Object.entries(L)) {
    const e = EX[id]; if (!e) continue;
    const done = (lg.sets || []).filter(s => s.done); if (!done.length) continue;
    const met = metFor(id), u = e.unit || (e.hold ? "sec" : "reps"), rest = restFor(id) / 60;
    for (const s of done) {
      let work;
      if (u === "min") work = +s.r || 10;
      else if (u === "sec") work = (+s.r || 30) / 60;
      else work = Math.max(0.5, (+s.r || 10) * 3.5 / 60);        // ~3.5 s per rep
      kcal += kcalMin(met, kg) * work + kcalMin(1.8, kg) * (u === "min" ? 0 : rest);
      mins += work + (u === "min" ? 0 : rest);
    }
  }
  return { kcal: Math.round(kcal), minutes: Math.round(mins) };
}

// ---------------------------------------------------------------- daily energy
export function bmr() {
  const P = C.S.profile, kg = bodyKg(), h = P.heightCm || (P.gender === "f" ? 160 : 170), a = P.age || 25;
  return Math.round(10 * kg + 6.25 * h - 5 * a + (P.gender === "f" ? -161 : 5));
}
const GOAL_ADJ = { gain: 400, lose: -450, tone: -200, strength: 250, health: 0 };
const PROT = { gain: 1.8, lose: 1.8, tone: 1.6, strength: 1.8, health: 1.2 };
/** daily target: everyday life (BMR × 1.3) plus what you burned training, adjusted for the goal */
export function target(d) {
  const life = Math.round(bmr() * 1.3), b = burned(d).kcal, adj = GOAL_ADJ[C.S.plan.goal] ?? 0;
  return { life, burned: b, adj, kcal: Math.max(1200, life + b + adj), protein: Math.round(bodyKg() * (PROT[C.S.plan.goal] || 1.6)) };
}
export function eaten(d) {
  const F = C.S.food?.[d] || {}; let kcal = 0, p = 0, c = 0, f = 0;
  for (const x of Object.values(F)) if (!x.del) { kcal += x.kcal * x.q; p += (x.p || 0) * x.q; c += (x.c || 0) * x.q; f += (x.f || 0) * x.q; }
  return { kcal: Math.round(kcal), p: Math.round(p), c: Math.round(c), f: Math.round(f) };
}

// ---------------------------------------------------------------- food database (per serving)
// [name, serving, kcal, protein g, carbs g, fat g, tags]
export const FOODS = [
  ["Egg, boiled", "1 large", 78, 6.3, 0.6, 5.3, "pre post"], ["Egg whites", "3 whites", 51, 10.8, 0.7, 0.2, "post"], ["Omelette (2 eggs)", "1 omelette", 190, 13, 2, 14, ""],
  ["Chicken breast, cooked", "100 g", 165, 31, 0, 3.6, "post"], ["Chicken curry", "1 bowl (200 g)", 290, 26, 8, 17, ""], ["Tandoori chicken", "2 pieces", 260, 30, 4, 13, "post"],
  ["Fish, grilled", "100 g", 140, 26, 0, 3.5, "post"], ["Fish curry", "1 bowl", 240, 22, 7, 13, ""], ["Mutton curry", "1 bowl", 340, 25, 6, 24, ""],
  ["Paneer", "100 g", 265, 18, 3.6, 20, "post"], ["Paneer bhurji", "1 bowl", 300, 17, 7, 23, ""], ["Tofu", "100 g", 76, 8, 1.9, 4.8, "post"],
  ["Dal (cooked)", "1 bowl", 180, 11, 28, 3, ""], ["Rajma", "1 bowl", 210, 12, 33, 3, ""], ["Chole", "1 bowl", 240, 11, 34, 7, ""], ["Sprouts salad", "1 bowl", 120, 8, 20, 1, "pre"],
  ["Soya chunks (cooked)", "50 g dry", 172, 26, 16, 0.3, "post"], ["Curd / dahi", "1 bowl (150 g)", 92, 5, 7, 5, "post"], ["Greek yogurt", "150 g", 146, 15, 6, 7, "post"],
  ["Milk, toned", "1 glass (250 ml)", 150, 8, 12, 8, "post"], ["Buttermilk", "1 glass", 40, 2, 5, 1, ""], ["Whey protein", "1 scoop", 120, 24, 3, 1.5, "post"],
  ["Banana", "1 medium", 105, 1.3, 27, 0.4, "pre"], ["Apple", "1 medium", 95, 0.5, 25, 0.3, "pre"], ["Dates", "3 dates", 70, 0.6, 18, 0, "pre"], ["Orange", "1 medium", 62, 1.2, 15, 0.2, "pre"],
  ["Mango", "1 cup", 100, 1.4, 25, 0.6, ""], ["Papaya", "1 cup", 55, 0.9, 14, 0.2, ""], ["Grapes", "1 cup", 104, 1.1, 27, 0.2, "pre"], ["Watermelon", "1 cup", 46, 0.9, 12, 0.2, ""],
  ["Oats (cooked with water)", "1 bowl (40 g dry)", 150, 5, 27, 2.5, "pre"], ["Oats with milk", "1 bowl", 260, 12, 38, 7, "pre post"], ["Poha", "1 plate", 250, 5, 45, 6, "pre"],
  ["Upma", "1 plate", 230, 6, 38, 6, "pre"], ["Idli", "2 idlis", 120, 4, 24, 0.6, "pre"], ["Dosa, plain", "1 dosa", 170, 4, 29, 4, ""], ["Masala dosa", "1 dosa", 330, 6, 45, 14, ""],
  ["Sambar", "1 bowl", 130, 6, 18, 4, ""], ["Coconut chutney", "2 tbsp", 70, 1, 3, 6, ""], ["Pongal", "1 bowl", 290, 7, 42, 10, ""], ["Uttapam", "1 uttapam", 200, 5, 33, 5, ""],
  ["Parotta", "1 parotta", 260, 5, 36, 11, ""], ["Chapati / roti", "1 roti", 105, 3, 18, 3, ""], ["Phulka (no oil)", "1 phulka", 70, 2.5, 15, 0.4, ""], ["Paratha, plain", "1 paratha", 230, 4, 32, 9, ""],
  ["Aloo paratha", "1 paratha", 300, 6, 42, 12, ""], ["White rice, cooked", "1 cup (160 g)", 205, 4.3, 45, 0.4, "post"], ["Brown rice, cooked", "1 cup", 216, 5, 45, 1.8, "post"],
  ["Curd rice", "1 bowl", 250, 7, 40, 7, ""], ["Chicken biryani", "1 plate", 500, 25, 60, 18, ""], ["Veg biryani", "1 plate", 400, 9, 62, 13, ""], ["Veg pulao", "1 bowl", 260, 5, 42, 8, ""],
  ["Khichdi", "1 bowl", 240, 9, 38, 6, ""], ["Mixed veg sabzi", "1 bowl", 120, 3, 12, 7, ""], ["Palak paneer", "1 bowl", 280, 14, 9, 21, ""], ["Aloo sabzi", "1 bowl", 180, 3, 25, 8, ""],
  ["Green salad", "1 bowl", 35, 1.5, 7, 0.2, ""], ["Bread, whole wheat", "1 slice", 70, 3.5, 12, 1, "pre"], ["Peanut butter", "1 tbsp", 95, 3.5, 3, 8, "pre"], ["Peanut butter toast", "1 slice", 165, 7, 15, 9, "pre"],
  ["Peanuts, roasted", "30 g", 170, 7, 5, 14, ""], ["Almonds", "10 almonds", 70, 2.6, 2.5, 6, ""], ["Mixed nuts", "30 g", 180, 5, 6, 16, ""], ["Roasted chana", "30 g", 110, 6, 18, 2, "pre"],
  ["Sweet potato, boiled", "1 medium", 115, 2, 27, 0.2, "pre"], ["Boiled potato", "1 medium", 130, 3, 30, 0.2, ""], ["Corn, boiled", "1 cup", 135, 5, 29, 2, ""],
  ["Banana shake", "1 glass", 230, 9, 38, 5, "post"], ["Protein shake with milk", "1 glass", 270, 32, 15, 9, "post"], ["Lassi, sweet", "1 glass", 220, 7, 34, 6, ""],
  ["Coconut water", "1 glass", 45, 0.5, 9, 0.5, "pre post"], ["Black coffee", "1 cup", 2, 0.3, 0, 0, "pre"], ["Tea with milk & sugar", "1 cup", 70, 2, 10, 2, ""],
  ["Samosa", "1 piece", 260, 4, 30, 14, ""], ["Vada", "1 vada", 135, 4, 15, 7, ""], ["Bajji / pakora", "3 pieces", 200, 4, 18, 13, ""], ["Biscuits", "4 biscuits", 160, 2, 24, 6, ""],
  ["Cola / soft drink", "1 can (330 ml)", 140, 0, 35, 0, ""], ["Fruit juice", "1 glass", 110, 1, 26, 0.3, ""], ["Chocolate", "25 g", 135, 2, 15, 8, ""], ["Ice cream", "1 scoop", 140, 2.5, 16, 7, ""],
  ["Pizza", "1 slice", 285, 12, 36, 10, ""], ["Burger", "1 burger", 350, 17, 35, 15, ""], ["Noodles", "1 plate", 380, 8, 55, 14, ""], ["Shawarma", "1 roll", 450, 25, 40, 20, ""],
];
const SLOTS = [["breakfast", "Breakfast", "🌅"], ["pre", "Pre-workout", "⚡"], ["post", "Post-workout", "💪"], ["lunch", "Lunch", "🍛"], ["snack", "Snacks", "🍎"], ["dinner", "Dinner", "🌙"]];
const slotName = k => SLOTS.find(s => s[0] === k)?.[1] || k;

// ---------------------------------------------------------------- pre / post workout guidance per goal
const GUIDE = {
  gain: { pre: ["60–90 min before: oats with milk + banana, or 2 rotis with dal", "30 min before: banana + a handful of dates or peanut butter toast"], post: ["Within 1–2 hours: 25–40 g protein + carbs", "e.g. rice + chicken or paneer, or a milk + banana shake, or 3 eggs + 2 rotis"] },
  lose: { pre: ["Light: a banana, an apple or black coffee 30–45 min before", "Don't train on a big heavy meal"], post: ["Protein first: egg whites, chicken, fish, paneer, tofu or a whey shake", "Add vegetables; keep oily and sugary food low"] },
  tone: { pre: ["Small carbs 45–60 min before: fruit, idli or toast", "Sip water before you start"], post: ["20–30 g protein + some carbs: dal-rice, curd, eggs, chicken", "Keep the meal balanced, not huge"] },
  strength: { pre: ["Carbs 1–2 hours before heavy days: rice, oats, roti, banana", "A little protein helps: curd, eggs, milk"], post: ["30–40 g protein + plenty of carbs", "e.g. biryani-size plate of rice with chicken, or a protein shake with milk + fruit"] },
  health: { pre: ["Something light if hungry: fruit, nuts or curd", "Drink water"], post: ["A normal balanced meal: protein, vegetables, whole grains", "Coconut water or buttermilk to rehydrate"] },
};

// ---------------------------------------------------------------- views
const ring = (val, max, col, r = 30) => { const L = 2 * Math.PI * r, k = Math.min(1, max ? val / max : 0); return `<svg viewBox="0 0 76 76"><circle cx="38" cy="38" r="${r}" class="trk"/><circle cx="38" cy="38" r="${r}" class="v" style="stroke:${col}" stroke-dasharray="${L}" stroke-dashoffset="${L * (1 - k)}"/></svg>`; };
/** card on the Today tab: eaten vs target, burned, protein */
export function todayCardHTML(d) {
  const t = target(d), e = eaten(d), b = burned(d), left = t.kcal - e.kcal;
  return `<div class="card fuel">
    <div class="fuel-top"><div class="fuel-ring">${ring(e.kcal, t.kcal, "#c6f432")}<div><b>${e.kcal.toLocaleString()}</b><small>of ${t.kcal.toLocaleString()}</small></div></div>
      <div class="fuel-kpis"><div><small>🔥 Burned in workout</small><b>${b.kcal} kcal</b></div>
        <div><small>${left >= 0 ? "Left to eat" : "Over target"}</small><b class="${left >= 0 ? "" : "warn"}">${Math.abs(left).toLocaleString()} kcal</b></div>
        <div><small>Protein</small><b>${e.p} / ${t.protein} g</b><div class="bar thin"><i style="width:${Math.min(100, e.p / t.protein * 100)}%"></i></div></div></div></div>
    <div class="fuel-btns"><button class="btn small ghost" data-food="pre">⚡ Pre-workout</button><button class="btn small ghost" data-food="post">💪 Post-workout</button><button class="btn small" data-food="diary">🍽️ Food diary</button></div>
  </div>`;
}
/** small block in the finish modal */
export function finishHTML(d) {
  const b = burned(d), g = GUIDE[C.S.plan.goal] || GUIDE.health;
  return `<div class="fuel-done"><b>🔥 ${b.kcal} kcal</b><small>burned in about ${b.minutes} min</small></div>
    <div class="fuel-tip"><b>💪 Post-workout meal</b><small>${C.esc(g.post[0])}</small><button class="btn small" data-food="post">Log what I eat</button></div>`;
}
/** Progress tab: last 7 days eaten vs burned */
export function weekHTML() {
  const days = [...Array(7)].map((_, i) => { const x = new Date(); x.setDate(x.getDate() - 6 + i); return C.dkey(x); });
  const rows = days.map(d => ({ d, e: eaten(d).kcal, b: burned(d).kcal, t: target(d).kcal }));
  const max = Math.max(500, ...rows.map(r => Math.max(r.e, r.t))) * 1.12;
  const any = rows.some(r => r.e || r.b);
  return `<h2 class="row between"><span>Calories · last 7 days</span><button class="btn small ghost" data-food="diary">Food diary</button></h2>
    <div class="card"><div class="kbars">${rows.map(r => `<div class="kb"><div class="kb-col"><i class="t" style="bottom:${r.t / max * 100}%"></i><i class="e" style="height:${r.e / max * 100}%"></i><i class="b" style="height:${r.b / max * 100}%"></i></div><small>${new Date(r.d + "T12:00").toLocaleDateString(undefined, { weekday: "narrow" })}</small></div>`).join("")}</div>
    <div class="kb-leg"><span><i class="e"></i>Eaten</span><span><i class="b"></i>Burned in workouts</span><span><i class="t"></i>Target</span></div>
    ${any ? "" : `<p class="muted" style="font-size:13px;margin:8px 0 0">Log your meals in the food diary to see eaten vs burned.</p>`}
    <p class="muted" style="font-size:12px;margin:8px 0 0">Daily needs ≈ ${Math.round(bmr() * 1.3).toLocaleString()} kcal (BMR ${bmr().toLocaleString()} × everyday activity) + workout. Estimates only.</p></div>`;
}

// ---------------------------------------------------------------- diary + add food
function add(d, item, slot, q) {
  const S = C.S; S.food ||= {}; S.food[d] ||= {};
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  S.food[d][id] = { n: item[0], u: item[1], kcal: item[2], p: item[3], c: item[4], f: item[5], q, slot, t: Date.now() };
  C.save(); C.track("gym_food_logged", { slot, kcal: Math.round(item[2] * q) });
}
function recents() {
  const seen = new Map();
  for (const d of Object.keys(C.S.food || {}).sort().reverse()) for (const x of Object.values(C.S.food[d])) if (!x.del && !seen.has(x.n)) seen.set(x.n, [x.n, x.u, x.kcal, x.p, x.c, x.f, ""]);
  return [...seen.values()].slice(0, 8);
}
export function openFood(slot = "diary", d = C.dkey()) {
  if (slot === "diary") return diary(d);
  addFood(d, slot);
}
function diary(d) {
  const S = C.S, F = S.food?.[d] || {}, t = target(d), e = eaten(d), b = burned(d), g = GUIDE[S.plan.goal] || GUIDE.health;
  const dt = new Date(d + "T12:00"), isToday = d === C.dkey();
  const list = SLOTS.map(([k, n, ic]) => {
    const items = Object.entries(F).filter(([, x]) => !x.del && x.slot === k);
    const sum = Math.round(items.reduce((a, [, x]) => a + x.kcal * x.q, 0));
    return `<div class="fd-slot"><div class="row between"><b>${ic} ${n}</b><span class="muted">${sum ? sum + " kcal" : ""}</span></div>
      ${items.map(([id, x]) => `<div class="fd-item"><div><span>${C.esc(x.n)}</span><small>${x.q !== 1 ? fq(x.q) + " × " : ""}${C.esc(x.u)} · ${Math.round(x.p * x.q)} g protein</small></div><b>${Math.round(x.kcal * x.q)}</b><button data-fdel="${id}" aria-label="Remove">✕</button></div>`).join("")}
      ${(k === "pre" || k === "post") && !items.length ? `<div class="fd-hint">${C.esc(g[k][0])}</div>` : ""}
      <button class="fd-add" data-fadd="${k}">+ Add food</button></div>`;
  }).join("");
  C.modal(`<div class="fd"><div class="row between"><button class="btn small ghost" id="fdPrev">‹</button><h3>${isToday ? "Today" : dt.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</h3><button class="btn small ghost" id="fdNext" ${isToday ? "disabled style='opacity:.35'" : ""}>›</button></div>
    <div class="fd-sum"><div><b>${e.kcal}</b><small>eaten</small></div><div><b>${b.kcal}</b><small>burned (workout)</small></div><div><b>${t.kcal}</b><small>target</small></div><div><b>${e.p}g</b><small>protein / ${t.protein}g</small></div></div>
    <div class="fd-macros"><span>Carbs ${e.c} g</span><span>Fat ${e.f} g</span><span>Net ${e.kcal - t.life - b.kcal >= 0 ? "+" : ""}${(e.kcal - t.life - b.kcal).toLocaleString()} kcal</span></div>
    ${list}
    <p class="muted" style="font-size:12px;margin-top:10px">Calories are estimates. For a personal diet plan, talk to a registered dietitian.</p>
    <button class="btn" id="fdClose" style="margin-top:10px">Done</button></div>`, c => {
    const sh = k => { const x = new Date(d + "T12:00"); x.setDate(x.getDate() + k); diary(C.dkey(x)); };
    $("#fdPrev", c).onclick = () => sh(-1); if (!isToday) $("#fdNext", c).onclick = () => sh(1);
    $("#fdClose", c).onclick = () => { C.closeModal(); C.render(); };
    c.querySelectorAll("[data-fadd]").forEach(x => x.onclick = () => addFood(d, x.dataset.fadd, true));
    c.querySelectorAll("[data-fdel]").forEach(x => x.onclick = () => { S.food[d][x.dataset.fdel] = { ...S.food[d][x.dataset.fdel], del: 1, t: Date.now() }; C.save(); diary(d); });
  });
}
const fq = q => (Math.round(q * 100) / 100).toString();
function addFood(d, slot, back = false) {
  const g = GUIDE[C.S.plan.goal] || GUIDE.health;
  let q = "", pick = null, tagged = slot === "pre" || slot === "post";
  const draw = c => {
    const qs = q.trim().toLowerCase();
    let L = qs ? FOODS.filter(f => f[0].toLowerCase().includes(qs)) : [...recents(), ...FOODS.filter(f => !tagged || f[6].includes(slot))];
    const seen = new Set(); L = L.filter(f => !seen.has(f[0]) && seen.add(f[0])).slice(0, 40);
    c.querySelector("#faList").innerHTML = L.map((f, i) => `<button class="fa-row" data-i="${i}"><div><span>${C.esc(f[0])}</span><small>${C.esc(f[1])} · ${f[3]} g protein</small></div><b>${f[2]}</b></button>`).join("")
      || `<div class="muted" style="padding:12px 0">No match. Add it as your own food below.</div>`;
    c.querySelectorAll(".fa-row").forEach(b => b.onclick = () => { pick = L[+b.dataset.i]; qty(c); });
  };
  const qty = c => {
    let n = 1;
    const box = c.querySelector("#faQty"); box.hidden = false;
    const upd = () => { box.querySelector("b").textContent = fq(n); box.querySelector("small").textContent = `${Math.round(pick[2] * n)} kcal · ${Math.round(pick[3] * n)} g protein`; };
    box.innerHTML = `<div class="fa-name">${C.esc(pick[0])}<small>${C.esc(pick[1])}</small></div>
      <div class="fa-step"><button data-q="-0.5">−</button><b></b><button data-q="0.5">+</button></div><small></small>
      <button class="btn" id="faOk">Add to ${slotName(slot)}</button>`;
    box.querySelectorAll("[data-q]").forEach(b => b.onclick = () => { n = Math.max(0.5, n + +b.dataset.q); upd(); });
    box.querySelector("#faOk").onclick = () => { add(d, pick, slot, n); C.toast(`Added ${pick[0]}`); back ? diary(d) : (C.closeModal(), C.render()); };
    upd(); box.scrollIntoView({ block: "nearest" });
  };
  C.modal(`<div class="fa"><h3>${slotName(slot)}</h3>
    ${tagged ? `<div class="fa-guide">${g[slot].map(x => `<p>• ${C.esc(x)}</p>`).join("")}</div>` : ""}
    <input class="in" id="faQ" placeholder="Search food (e.g. eggs, rice, dosa)" autocomplete="off">
    <div id="faQty" class="fa-qty" hidden></div>
    <div id="faList" class="fa-list"></div>
    <details class="fa-own"><summary>+ Add my own food</summary>
      <label class="f"><span>Name</span><input class="in" id="foN" maxlength="40" placeholder="e.g. Mom's chicken curry"></label>
      <div class="grid3"><label class="f"><span>Calories</span><input class="in" id="foK" type="number" inputmode="numeric"></label>
      <label class="f"><span>Protein (g)</span><input class="in" id="foP" type="number" inputmode="decimal"></label>
      <label class="f"><span>Amount</span><input class="in" id="foU" maxlength="20" placeholder="1 bowl"></label></div>
      <button class="btn small" id="foOk" style="margin-top:10px">Add</button></details>
    <button class="btn ghost" id="faCancel" style="margin-top:12px">${back ? "Back" : "Close"}</button></div>`, c => {
    draw(c);
    $("#faQ", c).oninput = e => { q = e.target.value; c.querySelector("#faQty").hidden = true; draw(c); };
    $("#faCancel", c).onclick = () => back ? diary(d) : C.closeModal();
    $("#foOk", c).onclick = () => {
      const n = $("#foN", c).value.trim(), k = parseFloat($("#foK", c).value), p = parseFloat($("#foP", c).value) || 0;
      if (!n || !(k >= 0 && k < 5000)) { C.toast("Enter a name and calories"); return; }
      add(d, [n, $("#foU", c).value.trim() || "1 serving", k, p, 0, 0], slot, 1); C.toast(`Added ${n}`); back ? diary(d) : (C.closeModal(), C.render());
    };
  });
}
/** merge two food maps (per item, last write wins) */
export function mergeFood(a = {}, b = {}) {
  const out = { ...a };
  for (const [d, items] of Object.entries(b || {})) { out[d] = { ...(out[d] || {}) }; for (const [k, v] of Object.entries(items || {})) if (!out[d][k] || (v.t || 0) > (out[d][k].t || 0)) out[d][k] = v; }
  return out;
}

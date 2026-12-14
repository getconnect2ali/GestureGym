// Goal-based weekly plans: recommended exercises per day, sets/reps by goal, and the full library for custom picks.
import { EX, PLAN as LEGACY } from "./exercises.js";
import { META, GROUPS } from "./library.js";

export const GOALS = [
  { id: "gain", icon: "💪", name: "Gain weight & muscle", desc: "Get bigger and stronger. Heavier weights, 8–12 reps, eat in a surplus." },
  { id: "lose", icon: "🔥", name: "Lose weight", desc: "Burn fat while keeping muscle. Circuits, HIIT and cardio." },
  { id: "tone", icon: "✨", name: "Get toned & fit", desc: "Lean and athletic. Mix of strength, core and conditioning." },
  { id: "strength", icon: "🏋️", name: "Build strength", desc: "Lift heavier on the big lifts. Low reps, long rests." },
  { id: "health", icon: "🌿", name: "Stay healthy & active", desc: "Feel good, move well. Easy full-body sessions and walking." },
];
export const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SLOTS_BY_DAYS = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };

// day blueprints: slots = [[groups], count]
const D = {
  chest: { title: "Chest", focus: "Chest + a little triceps", slots: [[["chest"], 4], [["triceps"], 1]] },
  back: { title: "Back", focus: "Lats, upper back, traps", slots: [[["back"], 5]] },
  legs: { title: "Legs", focus: "Quads, hamstrings, glutes, calves", slots: [[["legs"], 5]] },
  shoulders: { title: "Shoulders + Abs", focus: "All three delt heads, then core", slots: [[["shoulders"], 4], [["core"], 3]] },
  arms: { title: "Arms", focus: "Biceps, triceps, forearms", slots: [[["biceps"], 2], [["triceps"], 3]] },
  chestTri: { title: "Chest + Triceps", focus: "Pressing day", slots: [[["chest"], 3], [["triceps"], 2]] },
  backBi: { title: "Back + Biceps", focus: "Pulling day", slots: [[["back"], 3], [["biceps"], 2]] },
  upper: { title: "Upper body", focus: "Chest, back, shoulders, arms", slots: [[["chest"], 2], [["back"], 2], [["shoulders"], 1], [["biceps"], 1], [["triceps"], 1]] },
  lower: { title: "Lower body", focus: "Legs, glutes and core", slots: [[["legs"], 4], [["core"], 2]] },
  full: { title: "Full Body", focus: "Heavy compounds + core", slots: [[["legs"], 2], [["chest"], 1], [["back"], 1], [["shoulders"], 1], [["core"], 1]] },
  fullB: { title: "Full Body B", focus: "Different lifts, same muscles", slots: [[["legs"], 2], [["back"], 1], [["chest"], 1], [["biceps"], 1], [["core"], 1]], skip: 1 },
  fullC: { title: "Full Body C", focus: "Strength + core", slots: [[["legs"], 2], [["chest"], 1], [["back"], 1], [["triceps"], 1], [["core"], 1]], skip: 2 },
  fullHiit: { title: "Full Body + HIIT", focus: "Strength circuit, then intervals", slots: [[["legs"], 2], [["chest"], 1], [["back"], 1], [["hiit"], 2]] },
  upperHiit: { title: "Upper + HIIT", focus: "Upper body circuit + fat burn", slots: [[["chest"], 1], [["back"], 2], [["shoulders"], 1], [["hiit"], 2]] },
  lowerCardio: { title: "Lower + Cardio", focus: "Legs, glutes, then steady cardio", slots: [[["legs"], 4], [["cardio"], 1]] },
  cardioCore: { title: "Cardio + Core", focus: "Burn calories, train your abs", slots: [[["cardio"], 1], [["core"], 4], [["hiit"], 1]] },
  circuit: { title: "Fat-burn Circuit", focus: "Fast full-body circuit, short rests", slots: [[["full"], 2], [["legs"], 1], [["chest"], 1], [["hiit"], 2], [["core"], 1]] },
  longCardio: { title: "Long Cardio", focus: "Easy, longer session. Talk-test pace", slots: [[["cardio"], 2], [["core"], 2]] },
  squatDay: { title: "Squat Day", focus: "Heavy squats + accessories", pin: ["squat", "goblet_squat", "leg_press"], avoid: ["deadlift", "rdl", "kb_swing"], slots: [[["legs"], 3], [["core"], 1]] },
  benchDay: { title: "Bench Day", focus: "Heavy bench + upper accessories", pin: ["bench_press", "db_press", "pushup"], slots: [[["chest"], 2], [["triceps"], 1], [["shoulders"], 1], [["back"], 1]] },
  deadDay: { title: "Deadlift Day", focus: "Heavy pulls + back", pin: ["deadlift", "rdl", "kb_swing"], slots: [[["back"], 3], [["core"], 1]] },
  pressDay: { title: "Overhead Day", focus: "Shoulder press + upper back", pin: ["bb_ohp", "ohp"], slots: [[["shoulders"], 2], [["back"], 2], [["biceps"], 1]] },
  easyFull: { title: "Full Body", focus: "Gentle strength for every muscle", slots: [[["legs"], 2], [["chest"], 1], [["back"], 1], [["core"], 1]] },
  walkCore: { title: "Walk + Core", focus: "Brisk walk and core", slots: [[["cardio"], 1], [["core"], 3]] },
  mobility: { title: "Active Day", focus: "Light cardio and bodyweight", slots: [[["cardio"], 1], [["hiit"], 1], [["legs"], 1], [["core"], 1]] },
};
const TEMPLATES = {
  gain: { 3: ["full", "fullB", "fullC"], 4: ["upper", "lower", "upper", "lower"], 5: ["chestTri", "backBi", "legs", "shoulders", "full"], 6: ["chest", "back", "legs", "shoulders", "arms", "full"] },
  strength: { 3: ["squatDay", "benchDay", "deadDay"], 4: ["squatDay", "benchDay", "deadDay", "pressDay"], 5: ["squatDay", "benchDay", "deadDay", "pressDay", "arms"], 6: ["squatDay", "benchDay", "deadDay", "pressDay", "legs", "arms"] },
  lose: { 3: ["fullHiit", "cardioCore", "circuit"], 4: ["upperHiit", "lowerCardio", "circuit", "cardioCore"], 5: ["upperHiit", "lowerCardio", "cardioCore", "circuit", "longCardio"], 6: ["upperHiit", "lowerCardio", "cardioCore", "circuit", "fullHiit", "longCardio"] },
  tone: { 3: ["fullHiit", "upper", "lowerCardio"], 4: ["upper", "lowerCardio", "upperHiit", "cardioCore"], 5: ["upper", "lowerCardio", "cardioCore", "upperHiit", "circuit"], 6: ["chestTri", "backBi", "lowerCardio", "shoulders", "circuit", "cardioCore"] },
  health: { 2: ["easyFull", "walkCore"], 3: ["easyFull", "walkCore", "easyFull"], 4: ["easyFull", "walkCore", "easyFull", "mobility"], 5: ["easyFull", "walkCore", "easyFull", "mobility", "walkCore"], 6: ["easyFull", "walkCore", "easyFull", "mobility", "walkCore", "easyFull"] },
};
// sets x reps x rest by goal and exercise type
const DOSE = {
  gain: { compound: [4, "8–10", 90], isolation: [3, "10–12", 60], core: [3, "15", 45], hold: [3, "30–45 s", 45], hiit: [3, "30 s", 30], cardio: [1, "10 min", 0] },
  strength: { compound: [5, "5", 150], isolation: [3, "8", 90], core: [3, "12", 60], hold: [3, "45 s", 60], hiit: [3, "20 s", 40], cardio: [1, "10 min", 0] },
  lose: { compound: [3, "12", 45], isolation: [3, "15", 40], core: [3, "20", 30], hold: [3, "40 s", 30], hiit: [4, "40 s", 20], cardio: [1, "25 min", 0] },
  tone: { compound: [3, "12", 60], isolation: [3, "15", 45], core: [3, "15", 30], hold: [3, "45 s", 30], hiit: [3, "40 s", 30], cardio: [1, "15 min", 0] },
  health: { compound: [3, "10", 75], isolation: [2, "12", 60], core: [2, "12", 45], hold: [2, "30 s", 45], hiit: [2, "30 s", 45], cardio: [1, "20 min", 0] },
};
const TYPE_ORDER = { compound: 0, isolation: 1, hold: 2, core: 2, hiit: 3, cardio: 4 };

export const allowed = (id, place) => { const m = META[id]; return !!m && (place === "gym" || m[1] !== "gym"); };
export function dose(id, goal = "gain", level = "beginner") {
  const t = EX[id]?.type || "isolation", d = DOSE[goal]?.[t] || DOSE.gain[t] || [3, "10", 60];
  const sets = level === "beginner" && d[0] > 3 && t !== "cardio" ? d[0] - 1 : d[0];
  return [id, sets, d[1], d[2]];
}
// candidates for a group list, best first
export function candidates(groups, place, exclude = new Set()) {
  return Object.keys(META).filter(id => EX[id] && allowed(id, place) && !exclude.has(id) && META[id][0].some(g => groups.includes(g)))
    .sort((a, b) => (META[a][3] - META[b][3]) || (TYPE_ORDER[EX[a].type] - TYPE_ORDER[EX[b].type]));
}
function buildDay(bp, cfg, used) {
  const list = [], chosen = new Set();
  if (bp.pin) { const id = bp.pin.find(x => allowed(x, cfg.place)); if (id) { chosen.add(id); used.add(id); list.push(dose(id, cfg.goal, cfg.level)); } }
  for (const [groups, n] of bp.slots) {
    let c = candidates(groups, cfg.place, chosen).filter(id => !bp.avoid?.includes(id));
    // rotate a bit across days so Full Body A/B/C differ
    if (bp.skip) c = [...c.slice(bp.skip), ...c.slice(0, bp.skip)];
    // prefer exercises not used yet this week
    c.sort((a, b) => (used.has(a) ? 1 : 0) - (used.has(b) ? 1 : 0));
    for (const id of c.slice(0, n)) { chosen.add(id); used.add(id); list.push(dose(id, cfg.goal, cfg.level)); }
  }
  // order: compounds first, cardio last (hiit after strength)
  list.sort((a, b) => TYPE_ORDER[EX[a[0]].type] - TYPE_ORDER[EX[b[0]].type]);
  return list;
}
export function dayGroups(day) { return day.groups || []; }

/** cfg: {goal, days, place, level}. Returns a 7-day week. */
export function makePlan(cfg) {
  const goal = cfg.goal || "gain", days = Math.max(2, Math.min(6, cfg.days || 6)), place = cfg.place || "gym";
  if (goal === "gain" && days === 6 && place === "gym") {           // keep the original plan for continuity
    return { ...cfg, goal, days, place, week: LEGACY.map(d => ({ ...d, list: d.list.map(x => [...x]), groups: groupsOf(d.list) })), t: Date.now() };
  }
  const names = (TEMPLATES[goal] || TEMPLATES.gain)[days] || TEMPLATES[goal][Object.keys(TEMPLATES[goal]).pop()];
  const slots = SLOTS_BY_DAYS[days];
  const used = new Set();
  const week = DAY_NAMES.map((dn, i) => {
    const k = slots.indexOf(i);
    if (k < 0) return { day: dn, title: "Rest", focus: goal === "lose" ? "Rest or a 30–45 min walk" : "Recover: walk, stretch, sleep well", list: [], groups: [] };
    const bp = D[names[k]];
    return { day: dn, title: bp.title, focus: bp.focus, list: buildDay(bp, { goal, place, level: cfg.level }, used), groups: [...new Set(bp.slots.flatMap(s => s[0]))] };
  });
  return { ...cfg, goal, days, place, week, t: Date.now() };
}
function groupsOf(list) { return [...new Set(list.flatMap(([id]) => META[id]?.[0] || []))]; }

/** For the day editor: recommended (not yet in the day) and everything else, grouped by muscle. */
export function pickerLists(day, cfg) {
  const inDay = new Set(day.list.map(x => x[0]));
  const groups = day.groups?.length ? day.groups : groupsOf(day.list);
  const rec = candidates(groups.length ? groups : ["full", "legs", "chest", "back"], cfg.place || "gym", inDay).slice(0, 8);
  const byGroup = GROUPS.map(([g, name, icon]) => [g, name, icon, Object.keys(META).filter(id => EX[id] && META[id][0][0] === g || (META[id][0].includes(g) && g === "full"))
    .filter((id, i, a) => a.indexOf(id) === i).sort((a, b) => META[a][3] - META[b][3])]);
  return { rec, byGroup, inDay };
}
export const LIB_COUNT = Object.keys(META).filter(id => EX[id]).length;

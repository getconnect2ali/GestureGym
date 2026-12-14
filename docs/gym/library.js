// More exercises: machines, cable, bodyweight/home, core, cardio and HIIT. Same pose format as exercises.js.
import { EX } from "./exercises.js";

const W = "world", C = "chest";
const stand = { t: [0.115, 0.08, 0.03], s: W, pole: [0.15, 0, 1], foot: { out: 8 } };
const wide = { t: [0.17, 0.08, 0.05], s: W, pole: [0.35, 0, 1], foot: { out: 22 } };
const hang = { t: [0.21, -0.37, 0.04], s: C, pole: [0.1, 0, -1], tw: 90 };
const lyingLegs = { t: [0.21, 0.08, 0.66], s: W, pole: [0.25, 1, 0.4], foot: { out: 10 } };
const BENCH_P = [0, 0.555, 0.28], BENCH_R = [-90, 0, 0];
const SEAT_LEGS = { t: [0.2, 0.08, 0.48], s: W, pole: [0.3, 0.3, 1] };

// mirror a pose left <-> right
const mx = o => o && { ...o, t: [-o.t[0], o.t[1], o.t[2]], ...(o.pole ? { pole: [-o.pole[0], o.pole[1], o.pole[2]] } : {}) };
function mirror(f) {
  const m = { ...f };
  if (f.legL || f.legR) { m.legL = mx(f.legR); m.legR = mx(f.legL); }
  if (f.armL || f.armR) { m.armL = mx(f.armR); m.armR = mx(f.armL); }
  if (f.r) m.r = [f.r[0], -f.r[1], -f.r[2]];
  if (f.chest) m.chest = [f.chest[0], -f.chest[1], -f.chest[2]];
  if (f.spine) m.spine = [f.spine[0], -f.spine[1], -f.spine[2]];
  if (f.p) m.p = [-f.p[0], f.p[1], f.p[2]];
  return m;
}
// 4-frame gait loop (run / walk / march). y = floor height under the feet.
function gait({ stride = 0.32, lift = 0.24, bounce = 0.045, base = 0.955, lean = 8, arm = 0.22, y = 0, arms = null }) {
  const f0 = {
    p: [0, base + y, 0], r: [lean, 0, 0], neck: [-lean * 0.6, 0, 0],
    legL: { t: [0.1, 0.08 + y, stride], s: W, pole: [0.1, 0, 1], foot: { out: 4 } },
    legR: { t: [-0.1, 0.1 + y + lift, -stride * 0.85], s: W, pole: [-0.1, 0, 1], foot: { pitch: 45, out: 0 } },
    armL: arms ? arms : { t: [0.2, -0.24, -arm * 0.6], s: C, pole: [0.1, -0.3, -1], tw: 80 },
    armR: arms ? mx(arms) : { t: [-0.19, -0.02, arm + 0.05], s: C, pole: [-0.1, -0.5, -1], tw: 80 },
  };
  const f1 = {
    p: [0, base + y + bounce, 0], r: [lean, 0, 0], neck: [-lean * 0.6, 0, 0],
    legL: { t: [0.1, 0.08 + y + 0.01, -0.04], s: W, pole: [0.1, 0, 1], foot: { pitch: 10, out: 4 } },
    legR: { t: [-0.1, 0.1 + y + lift * 1.25, 0.08], s: W, pole: [-0.1, 0, 1], foot: { pitch: 25, out: 0 } },
    armL: arms ? arms : { t: [0.2, -0.18, 0.06], s: C, pole: [0.1, -0.3, -1], tw: 80 },
    armR: arms ? mx(arms) : { t: [-0.2, -0.18, 0.06], s: C, pole: [-0.1, -0.3, -1], tw: 80 },
  };
  return [f0, f1, mirror(f0), mirror(f1)];
}

Object.assign(EX, {
  // ---------------------------------------------------------------- CHEST
  db_press: {
    name: "Flat Dumbbell Press", equip: "Dumbbells + flat bench", primary: ["chest"], secondary: ["triceps", "shoulders"],
    props: ["bench", "db"], cam: { az: 58, el: 16, target: [0, 0.65, -0.05], dist: 3.6 },
    frames: [
      { p: BENCH_P, r: BENCH_R, neck: [8, 0, 0], arms: { t: [0.28, 0.15, 0.14], s: C, pole: [1, -0.7, -0.5], tw: 90 }, legs: lyingLegs },
      { p: BENCH_P, r: BENCH_R, neck: [8, 0, 0], arms: { t: [0.13, 0.22, 0.6], s: C, pole: [1, -0.5, -0.3], tw: 90 }, legs: lyingLegs },
    ],
    setup: ["Sit on the bench with dumbbells on your thighs, then lie back and bring them to chest level", "Feet flat, shoulder blades pinched"],
    cues: ["Press up and slightly in until arms are straight", "Lower slowly to the sides of your chest"],
    breathe: "In going down, out pressing up.", avoid: ["Bouncing at the bottom", "Flaring elbows straight out"],
  },
  incline_bb_press: {
    name: "Incline Barbell Press", equip: "Barbell + incline bench", primary: ["chest"], secondary: ["shoulders", "triceps"],
    props: ["incline", "bar"], benchAngle: 50, cam: { az: 58, el: 14, target: [0, 0.9, -0.1], dist: 3.9 },
    frames: [
      { p: [0, 0.6, 0.0], r: [-48, 0, 0], legs: { t: [0.2, 0.08, 0.5], s: W, pole: [0.3, 0.3, 1] }, arms: { t: [0.27, 0.2, 0.18], s: C, pole: [1, -0.7, -0.5], tw: 90 } },
      { p: [0, 0.6, 0.0], r: [-48, 0, 0], legs: { t: [0.2, 0.08, 0.5], s: W, pole: [0.3, 0.3, 1] }, arms: { t: [0.27, 0.28, 0.58], s: C, pole: [1, -0.5, -0.3], tw: 90 } },
    ],
    setup: ["Bench at 30–45°, eyes under the bar", "Grip a bit wider than shoulders"],
    cues: ["Lower the bar to your upper chest", "Press straight up over your shoulders"],
    breathe: "In going down, out pressing.", avoid: ["Lifting your hips", "Bar drifting toward your neck"],
  },
  chest_dip: {
    name: "Chest Dips", equip: "Dip bars", primary: ["chest", "triceps"], secondary: ["shoulders"],
    props: ["dipbars"], cam: { az: 70, el: 6, target: [0, 1.25, 0], dist: 4.4 },
    frames: [
      { p: [0, 1.12, -0.06], r: [24, 0, 0], neck: [-14, 0, 0], arms: { t: [0.27, 1.22, 0.06], s: W, pole: [0.4, 0.2, -1], tw: 90 },
        legs: { t: [0.1, 0.5, -0.45], s: W, pole: [0, 0, 1], foot: { pitch: 50, out: 0 } } },
      { p: [0, 1.36, 0.0], r: [14, 0, 0], neck: [-8, 0, 0], arms: { t: [0.27, 1.22, 0.06], s: W, pole: [0.2, 0, -1], tw: 90 },
        legs: { t: [0.1, 0.72, -0.42], s: W, pole: [0, 0, 1], foot: { pitch: 50, out: 0 } } },
    ],
    setup: ["Grip the bars and lift yourself up with straight arms", "Bend your knees and cross your feet behind you"],
    cues: ["Lean your chest forward a little", "Lower until your upper arms are about parallel to the floor", "Push back up"],
    breathe: "In going down, out pushing up.", avoid: ["Going too deep if your shoulders hurt", "Swinging"],
  },
  cable_crossover: {
    name: "Cable Crossover", equip: "Cable station (two high pulleys)", primary: ["chest"], secondary: ["shoulders"],
    props: ["cableTower", "grips"], cable: [[0.95, 2.0, -0.3], [-0.95, 2.0, -0.3]], cam: { az: 25, el: 8, target: [0, 1.1, 0], dist: 4.6 },
    frames: [
      { p: [0, 0.97, 0.02], r: [14, 0, 0], legs: { t: [0.12, 0.08, 0.22], s: W, pole: [0.1, 0, 1] }, arms: { t: [0.66, 0.3, 0.06], s: C, pole: [0.2, 0.4, -1], tw: 40, arc: true } },
      { p: [0, 0.97, 0.02], r: [14, 0, 0], legs: { t: [0.12, 0.08, 0.22], s: W, pole: [0.1, 0, 1] }, arms: { t: [0.07, -0.08, 0.52], s: C, pole: [0.6, 0.2, -1], tw: 40, arc: true } },
    ],
    setup: ["Set both pulleys high, take a handle in each hand", "Step forward, slight lean, soft elbows"],
    cues: ["Bring your hands together in a hugging arc in front of your hips", "Squeeze your chest, then open slowly"],
    breathe: "Out as hands meet, in as they open.", avoid: ["Bending the elbows a lot", "Letting the weight pull you back"],
  },
  machine_press: {
    name: "Machine Chest Press", equip: "Chest press machine", primary: ["chest"], secondary: ["triceps", "shoulders"],
    props: ["seatMachine", "grips"], cam: { az: 62, el: 8, target: [0, 1.0, 0.1], dist: 4.0 },
    frames: [
      { p: [0, 0.6, 0.0], r: [-6, 0, 0], legs: SEAT_LEGS, arms: { t: [0.27, 0.16, 0.08], s: C, pole: [1, -0.6, -0.4], tw: 90 } },
      { p: [0, 0.6, 0.0], r: [-6, 0, 0], legs: SEAT_LEGS, arms: { t: [0.2, 0.17, 0.6], s: C, pole: [1, -0.5, -0.3], tw: 90 } },
    ],
    setup: ["Adjust the seat so handles are at chest height", "Back flat against the pad"],
    cues: ["Push the handles forward until arms are almost straight", "Control them back"],
    breathe: "Out pushing, in returning.", avoid: ["Locking elbows hard", "Shrugging"],
  },
  pec_deck: {
    name: "Pec Deck (Machine Fly)", equip: "Pec deck machine", primary: ["chest"], secondary: ["shoulders"],
    props: ["seatMachine", "grips"], cam: { az: 20, el: 14, target: [0, 1.05, 0.05], dist: 4.0 },
    frames: [
      { p: [0, 0.6, 0.0], r: [-6, 0, 0], legs: SEAT_LEGS, arms: { t: [0.56, 0.3, 0.02], s: C, pole: [0.3, -1, -0.2], tw: 0, arc: true } },
      { p: [0, 0.6, 0.0], r: [-6, 0, 0], legs: SEAT_LEGS, arms: { t: [0.1, 0.3, 0.44], s: C, pole: [0.6, -1, 0], tw: 0, arc: true } },
    ],
    setup: ["Sit tall, handles level with your chest, slight bend in elbows"],
    cues: ["Bring the handles together in front of your chest", "Squeeze, then open slowly until you feel a stretch"],
    breathe: "Out closing, in opening.", avoid: ["Going too far back", "Using momentum"],
  },
  // ---------------------------------------------------------------- BACK
  pullup: {
    name: "Pull-ups", equip: "Pull-up bar (or assisted machine)", primary: ["lats"], secondary: ["biceps", "upperback", "forearms"],
    props: ["pullbar"], cam: { az: 150, el: 8, target: [0, 1.5, 0], dist: 5.0 },
    frames: [
      { p: [0, 1.17, 0.0], arms: { t: [0.36, 2.25, 0.0], s: W, pole: [1, -0.3, -0.2], tw: 90 }, legs: { t: [0.09, 0.36, -0.12], s: W, pole: [0, 0, 1], foot: { pitch: 30, out: 0 } } },
      { p: [0, 1.6, 0.04], r: [-6, 0, 0], neck: [-10, 0, 0], arms: { t: [0.36, 2.25, 0.0], s: W, pole: [0.6, -1, -0.4], tw: 90 }, legs: { t: [0.09, 0.8, -0.14], s: W, pole: [0, 0, 1], foot: { pitch: 30, out: 0 } } },
    ], tempo: [1.0, 0.4, 1.5, 0.4],
    setup: ["Hang from the bar, hands a bit wider than shoulders, palms away", "Start from straight arms"],
    cues: ["Pull your chest up toward the bar, elbows down to your sides", "Chin over the bar, then lower all the way"],
    breathe: "Out pulling up, in lowering.", avoid: ["Kicking and swinging", "Half reps"],
  },
  chinup: {
    name: "Chin-ups", equip: "Pull-up bar", primary: ["lats", "biceps"], secondary: ["upperback"],
    props: ["pullbar"], cam: { az: 30, el: 8, target: [0, 1.5, 0], dist: 5.0 },
    frames: [
      { p: [0, 1.17, 0.0], arms: { t: [0.18, 2.25, 0.0], s: W, pole: [0.3, -0.3, 1], tw: 0 }, legs: { t: [0.09, 0.36, -0.12], s: W, pole: [0, 0, 1], foot: { pitch: 30, out: 0 } } },
      { p: [0, 1.6, 0.04], r: [-6, 0, 0], neck: [-10, 0, 0], arms: { t: [0.18, 2.25, 0.0], s: W, pole: [0.2, -1, 0.6], tw: 0 }, legs: { t: [0.09, 0.8, -0.14], s: W, pole: [0, 0, 1], foot: { pitch: 30, out: 0 } } },
    ], tempo: [1.0, 0.4, 1.5, 0.4],
    setup: ["Hang with palms facing you, hands shoulder-width"],
    cues: ["Pull until your chin passes the bar", "Lower slowly to straight arms"],
    breathe: "Out up, in down.", avoid: ["Swinging", "Not going all the way down"],
  },
  straight_pulldown: {
    name: "Straight-arm Pulldown", equip: "Cable station + straight bar", primary: ["lats"], secondary: ["triceps", "abs"],
    props: ["cableTower", "cbar"], cable: [[0, 2.1, 0.85]], cam: { az: 75, el: 8, target: [0, 1.1, 0.3], dist: 4.4 },
    frames: [
      { p: [0, 0.94, -0.04], r: [22, 0, 0], neck: [-12, 0, 0], legs: { ...stand, t: [0.13, 0.08, 0.05], pole: [0.2, 0, 1] }, arms: { t: [0.24, 0.6, 0.42], s: C, pole: [0, 1, -1], tw: 90, arc: true } },
      { p: [0, 0.94, -0.04], r: [22, 0, 0], neck: [-12, 0, 0], legs: { ...stand, t: [0.13, 0.08, 0.05], pole: [0.2, 0, 1] }, arms: { t: [0.22, -0.3, 0.2], s: C, pole: [0, 1, -1], tw: 90, arc: true } },
    ],
    setup: ["Face a high pulley, hinge slightly forward, arms straight on the bar"],
    cues: ["Sweep the bar down to your thighs with straight arms", "Feel your lats squeeze, then let it rise slowly"],
    breathe: "Out pulling down, in returning.", avoid: ["Bending the elbows into a pushdown", "Rounding your back"],
  },
  face_pull: {
    name: "Face Pull", equip: "Cable station + rope", primary: ["shoulders", "upperback"], secondary: ["traps"],
    props: ["cableTower"], cable: [[0, 1.62, 0.95], [0, 1.62, 0.95]], cam: { az: 55, el: 10, target: [0, 1.3, 0.3], dist: 4.2 },
    frames: [
      { p: [0, 0.97, -0.08], r: [-6, 0, 0], legs: { ...stand, t: [0.13, 0.08, 0.12], pole: [0.2, 0, 1] }, arms: { t: [0.07, 0.3, 0.58], s: C, pole: [1, 0.5, -0.4], tw: 60 } },
      { p: [0, 0.97, -0.08], r: [-6, 0, 0], legs: { ...stand, t: [0.13, 0.08, 0.12], pole: [0.2, 0, 1] }, arms: { t: [0.3, 0.36, 0.16], s: C, pole: [1, 0.7, -0.2], tw: 60 } },
    ],
    setup: ["Rope at face height, grip both ends, step back to straighten arms"],
    cues: ["Pull the rope toward your forehead, elbows high and wide", "Pull the rope apart at the end, then return"],
    breathe: "Out pulling, in returning.", avoid: ["Elbows dropping", "Leaning back"],
  },
  back_ext: {
    name: "Superman Back Extension", equip: "Mat (home friendly)", primary: ["lowerback"], secondary: ["glutes", "upperback"],
    props: ["mat"], cam: { az: 80, el: 14, target: [0, 0.25, 0], dist: 3.4 },
    frames: [
      { p: [0, 0.11, 0.0], r: [90, 0, 0], neck: [-10, 0, 0], arms: { t: [0.2, 0.05, 1.0], s: W, pole: [0.3, 1, 0], tw: 90 }, legs: { t: [0.1, 0.06, -0.86], s: W, pole: [0, -1, 0], foot: { pitch: 70, out: 0 } } },
      { p: [0, 0.11, 0.0], r: [90, 0, 0], spine: [-12, 0, 0], chest: [-16, 0, 0], neck: [-14, 0, 0], arms: { t: [0.2, 0.36, 0.94], s: W, pole: [0.3, 1, 0], tw: 90 }, legs: { t: [0.1, 0.3, -0.82], s: W, pole: [0, -1, 0], foot: { pitch: 70, out: 0 } } },
    ], tempo: [0.9, 1.0, 1.1, 0.4],
    setup: ["Lie face down, arms stretched in front, legs straight"],
    cues: ["Lift your arms, chest and legs a few centimetres off the floor", "Hold, squeeze your back and glutes, lower slowly"],
    breathe: "Out lifting, in lowering.", avoid: ["Cranking your neck up", "Jerking"],
  },
  // ---------------------------------------------------------------- LEGS
  leg_press: {
    name: "Leg Press", equip: "Leg press machine", primary: ["quads", "glutes"], secondary: ["hamstrings", "calves"],
    props: ["legpress", "plate"], plateTilt: -0.78, cam: { az: 80, el: 10, target: [0, 0.75, 0.3], dist: 4.4 },
    frames: [
      { p: [0, 0.56, -0.08], r: [-45, 0, 0], arms: { t: [0.27, 0.46, -0.02], s: W, pole: [0, 1, 0], tw: 90 }, legs: { t: [0.15, 0.95, 0.42], s: W, pole: [0.3, 0.6, 0.4], foot: { pitch: -62, out: 8 } } },
      { p: [0, 0.56, -0.08], r: [-45, 0, 0], arms: { t: [0.27, 0.46, -0.02], s: W, pole: [0.3, 0.6, 0.4], tw: 90 }, legs: { t: [0.15, 1.2, 0.74], s: W, pole: [0.3, 0.6, 0.4], foot: { pitch: -62, out: 8 } } },
    ], pumpAtStart: false,
    setup: ["Sit with your back flat on the pad, feet shoulder-width on the platform"],
    cues: ["Lower the platform until knees are about 90°", "Push through your heels until legs are almost straight"],
    breathe: "In lowering, out pushing.", avoid: ["Locking your knees", "Lower back lifting off the pad"],
  },
  leg_ext: {
    name: "Leg Extension", equip: "Leg extension machine", primary: ["quads"], secondary: [],
    props: ["seatMachine", "roller"], rollerOff: [0, 0, 0.07], cam: { az: 80, el: 8, target: [0, 0.7, 0.3], dist: 3.8 },
    frames: [
      { p: [0, 0.6, 0.02], r: [-6, 0, 0], arms: { t: [0.26, 0.44, 0.08], s: W, pole: [0, 1, -0.3], tw: 90 }, legs: { t: [0.1, 0.13, 0.44], s: W, pole: [0, 0.2, 1], foot: { rel: 95 } } },
      { p: [0, 0.6, 0.02], r: [-6, 0, 0], arms: { t: [0.26, 0.44, 0.08], s: W, pole: [0, 1, -0.3], tw: 90 }, legs: { t: [0.1, 0.25, 0.72], s: W, pole: [0, 0.2, 1], foot: { rel: 95 } } },
      { p: [0, 0.6, 0.02], r: [-6, 0, 0], arms: { t: [0.26, 0.44, 0.08], s: W, pole: [0, 1, -0.3], tw: 90 }, legs: { t: [0.1, 0.55, 0.86], s: W, pole: [0, 0.2, 1], foot: { rel: 95 } } },
    ],
    setup: ["Knees at the edge of the seat, pad on your lower shins"],
    cues: ["Straighten your legs to lift the pad", "Squeeze your quads at the top, lower slowly"],
    breathe: "Out lifting, in lowering.", avoid: ["Swinging the weight up", "Lifting your hips"],
  },
  leg_curl: {
    name: "Lying Leg Curl", equip: "Leg curl machine", primary: ["hamstrings"], secondary: ["calves"],
    props: ["benchLong", "roller"], rollerOff: [0, 0.07, -0.02], cam: { az: 90, el: 12, target: [0, 0.6, -0.2], dist: 4.0 },
    frames: [
      { p: [0, 0.56, -0.02], r: [90, 0, 0], neck: [-20, 0, 0], arms: { t: [0.16, 0.44, 0.72], s: W, pole: [0.3, 1, 0], tw: 90 }, legs: { t: [0.1, 0.55, -1.0], s: W, pole: [0, -1, 0.1], foot: { rel: 80 } } },
      { p: [0, 0.56, -0.02], r: [90, 0, 0], neck: [-20, 0, 0], arms: { t: [0.16, 0.44, 0.72], s: W, pole: [0.3, 1, 0], tw: 90 }, legs: { t: [0.1, 0.84, -0.88], s: W, pole: [0, -1, 0.1], foot: { rel: 80 } } },
      { p: [0, 0.56, -0.02], r: [90, 0, 0], neck: [-20, 0, 0], arms: { t: [0.16, 0.44, 0.72], s: W, pole: [0, -1, 0.1], tw: 90 }, legs: { t: [0.1, 0.98, -0.58], s: W, pole: [0, -1, 0.1], foot: { rel: 80 } } },
    ],
    setup: ["Lie face down, pad just above your heels, knees past the bench edge"],
    cues: ["Curl your heels toward your glutes", "Lower slowly until legs are straight"],
    breathe: "Out curling, in lowering.", avoid: ["Lifting your hips off the pad", "Fast drops"],
  },
  bulgarian_split: {
    name: "Bulgarian Split Squat", equip: "Bench + dumbbells", primary: ["quads", "glutes"], secondary: ["hamstrings"],
    props: ["benchBack", "db"], cam: { az: 78, el: 8, target: [0, 0.75, -0.1], dist: 4.0 },
    frames: [
      { p: [0, 0.92, -0.08], arms: hang, legL: { t: [0.11, 0.08, 0.34], s: W, pole: [0, 0, 1], foot: { out: 4 } }, legR: { t: [-0.09, 0.5, -0.68], s: W, pole: [0, -0.2, 1], foot: { pitch: -10, out: 0 } } },
      { p: [0, 0.58, -0.12], r: [8, 0, 0], arms: hang, legL: { t: [0.11, 0.08, 0.34], s: W, pole: [0, 0, 1], foot: { out: 4 } }, legR: { t: [-0.09, 0.5, -0.68], s: W, pole: [0, -0.6, 1], foot: { pitch: -10, out: 0 } } },
    ],
    setup: ["Back foot laces-down on a bench, front foot a big step forward"],
    cues: ["Drop your back knee straight down", "Drive up through your front heel; switch legs each set"],
    breathe: "In down, out up.", avoid: ["Front knee caving in", "Front foot too close to the bench"],
  },
  step_up: {
    name: "Step-ups", equip: "Box or bench (+ dumbbells)", primary: ["quads", "glutes"], secondary: ["calves"],
    props: ["box", "db"], boxZ: 0.34, cam: { az: 70, el: 8, target: [0, 0.9, 0.1], dist: 4.4 },
    frames: [
      { p: [0, 0.96, -0.08], arms: hang, legL: { t: [0.1, 0.53, 0.32], s: W, pole: [0, 0, 1], foot: { out: 4 } }, legR: { t: [-0.1, 0.08, -0.08], s: W, pole: [0, 0, 1], foot: { out: 4 } } },
      { p: [0, 1.42, 0.26], arms: hang, legL: { t: [0.1, 0.53, 0.32], s: W, pole: [0, 0, 1], foot: { out: 4 } }, legR: { t: [-0.1, 0.62, 0.22], s: W, pole: [0, 0, 1], foot: { pitch: 30, out: 0 } } },
    ],
    setup: ["Stand facing a sturdy box, one foot fully on it"],
    cues: ["Push through the top foot to stand up on the box", "Step down slowly with control; switch legs"],
    breathe: "Out stepping up, in stepping down.", avoid: ["Pushing off the floor foot", "Box too high to start"],
  },
  sumo_squat: {
    name: "Sumo Squat (Kettlebell)", equip: "Kettlebell or dumbbell", primary: ["glutes", "quads"], secondary: ["hamstrings"],
    props: ["kb"], cam: { az: 30, el: 8, target: [0, 0.8, 0], dist: 4.2 },
    frames: [
      { p: [0, 0.97, 0], legs: { t: [0.3, 0.08, 0.06], s: W, pole: [0.7, 0, 1], foot: { out: 38 } }, arms: { t: [0.03, -0.38, 0.14], s: C, pole: [0.4, 0, -1], tw: 90 } },
      { p: [0, 0.64, -0.06], r: [10, 0, 0], neck: [-8, 0, 0], legs: { t: [0.3, 0.08, 0.06], s: W, pole: [0.8, 0, 1], foot: { out: 38 } }, arms: { t: [0.03, -0.38, 0.14], s: C, pole: [0.4, 0, -1], tw: 90 } },
    ],
    setup: ["Feet wide, toes out, weight held with both hands between your legs"],
    cues: ["Sit straight down, knees pushing out over your toes", "Stand up squeezing your glutes"],
    breathe: "In down, out up.", avoid: ["Knees caving in", "Leaning far forward"],
  },
  front_squat: {
    name: "Front Squat", equip: "Barbell + rack", primary: ["quads"], secondary: ["glutes", "abs", "upperback"],
    props: ["bar"], cam: { az: 62, el: 8, target: [0, 0.9, 0], dist: 4.3 },
    frames: [
      { p: [0, 0.985, 0], legs: wide, arms: { t: [0.22, 0.27, 0.17], s: C, pole: [0.3, 0.1, 1], tw: 0 } },
      { p: [0, 0.58, -0.16], r: [22, 0, 0], neck: [-18, 0, 0], legs: wide, arms: { t: [0.22, 0.27, 0.17], s: C, pole: [0.3, 0.1, 1], tw: 0 } },
    ],
    setup: ["Bar resting on the front of your shoulders, elbows high", "Feet shoulder-width"],
    cues: ["Squat down keeping your chest and elbows up", "Drive up through your whole foot"],
    breathe: "Big breath at the top, out near the top.", avoid: ["Elbows dropping", "Heels lifting"],
  },
  wall_sit: {
    name: "Wall Sit", equip: "A wall (home friendly)", primary: ["quads"], secondary: ["glutes"], hold: true, unit: "sec",
    props: ["wall"], cam: { az: 75, el: 8, target: [0, 0.6, 0], dist: 3.6 },
    frames: [
      { p: [0, 0.5, -0.2], legs: { t: [0.13, 0.08, 0.24], s: W, pole: [0.2, 0.2, 1] }, arms: { t: [0.24, -0.15, 0.3], s: C, pole: [0, 0, -1], tw: 90 } },
      { p: [0, 0.505, -0.2], legs: { t: [0.13, 0.08, 0.24], s: W, pole: [0.2, 0.2, 1] }, arms: { t: [0.24, -0.15, 0.3], s: C, pole: [0, 0, -1], tw: 90 } },
    ], tempo: [1.6, 0.4, 1.6, 0.4],
    setup: ["Back flat on the wall, slide down until thighs are parallel to the floor"],
    cues: ["Knees over ankles, weight in your heels", "Hold and keep breathing"],
    breathe: "Slow, steady breaths.", avoid: ["Knees past your toes", "Holding your breath"],
  },
  side_lunge: {
    name: "Side Lunge", equip: "Bodyweight or dumbbell", primary: ["quads", "glutes"], secondary: ["hamstrings"],
    props: ["mat"], cam: { az: 10, el: 8, target: [0, 0.8, 0], dist: 4.2 },
    frames: [
      { p: [0, 0.95, 0], legL: { t: [0.36, 0.08, 0.04], s: W, pole: [0.4, 0, 1], foot: { out: 20 } }, legR: { t: [-0.36, 0.08, 0.04], s: W, pole: [-0.4, 0, 1], foot: { out: 20 } }, arms: { t: [0.05, 0.05, 0.3], s: C, pole: [0.5, -1, 0], tw: 70 } },
      { p: [0.2, 0.6, -0.06], r: [20, 0, 0], legL: { t: [0.36, 0.08, 0.04], s: W, pole: [0.5, 0, 1], foot: { out: 20 } }, legR: { t: [-0.36, 0.08, 0.04], s: W, pole: [-0.4, 0, 1], foot: { out: 20 } }, arms: { t: [0.05, 0.05, 0.3], s: C, pole: [0.5, -1, 0], tw: 70 } },
    ],
    setup: ["Feet wide apart, toes slightly out"],
    cues: ["Shift your hips back and over one leg, bending that knee", "Keep the other leg straight; push back to the middle and switch sides"],
    breathe: "In going down, out coming up.", avoid: ["Knee caving in", "Heel lifting"],
  },
  kb_swing: {
    name: "Kettlebell Swing", equip: "Kettlebell", primary: ["glutes", "hamstrings"], secondary: ["lowerback", "shoulders", "abs"],
    props: ["kb"], cam: { az: 78, el: 8, target: [0, 0.9, 0.15], dist: 4.4 },
    frames: [
      { p: [0, 0.9, -0.16], r: [58, 0, 0], neck: [-30, 0, 0], legs: { t: [0.17, 0.08, 0.05], s: W, pole: [0.3, 0, 1], foot: { out: 15 } }, arms: { t: [0.03, 0.47, -0.08], s: W, pole: [0.3, 0, -1], tw: 90 } },
      { p: [0, 0.985, 0], r: [-3, 0, 0], legs: { t: [0.17, 0.08, 0.05], s: W, pole: [0.3, 0, 1], foot: { out: 15 } }, arms: { t: [0.03, 1.28, 0.62], s: W, pole: [0.3, -1, 0], tw: 90 } },
    ], tempo: [0.55, 0.15, 0.6, 0.1],
    setup: ["Feet a bit wider than hips, kettlebell held with both hands"],
    cues: ["Hinge and swing the bell back between your legs", "Snap your hips forward to float it to chest height. Arms just guide it"],
    breathe: "Sharp breath out as your hips snap forward.", avoid: ["Squatting instead of hinging", "Lifting with your arms or rounding your back"],
  },
  // ---------------------------------------------------------------- SHOULDERS
  arnold_press: {
    name: "Arnold Press", equip: "Dumbbells + upright bench", primary: ["shoulders"], secondary: ["triceps"],
    props: ["upright", "db"], cam: { az: 25, el: 6, target: [0, 1.05, 0], dist: 4.1 },
    frames: [
      { p: [0, 0.6, 0.0], r: [-6, 0, 0], legs: { t: [0.2, 0.08, 0.48], s: W, pole: [0.3, 0.3, 1] }, arms: { t: [0.15, 0.36, 0.22], s: C, pole: [0.2, -1, 0.5], tw: -10 } },
      { p: [0, 0.6, 0.0], r: [-6, 0, 0], legs: { t: [0.2, 0.08, 0.48], s: W, pole: [0.3, 0.3, 1] }, arms: { t: [0.3, 0.4, 0.08], s: C, pole: [1, -1, 0], tw: 70 } },
      { p: [0, 0.6, 0.0], r: [-6, 0, 0], legs: { t: [0.2, 0.08, 0.48], s: W, pole: [0.3, 0.3, 1] }, arms: { t: [0.17, 0.83, 0.06], s: C, pole: [1, -0.4, 0], tw: 90 } },
    ],
    setup: ["Sit tall, dumbbells in front of your shoulders, palms facing you"],
    cues: ["Press up while turning your palms to face forward", "Reverse the turn on the way down"],
    breathe: "Out pressing, in lowering.", avoid: ["Arching your back", "Rushing the twist"],
  },
  bb_ohp: {
    name: "Standing Barbell Press", equip: "Barbell", primary: ["shoulders"], secondary: ["triceps", "abs", "traps"],
    props: ["barS"], cam: { az: 62, el: 6, target: [0, 1.15, 0], dist: 4.4 },
    frames: [
      { legs: stand, neck: [-6, 0, 0], arms: { t: [0.25, 0.28, 0.2], s: C, pole: [0.4, -1, 0.3], tw: 90 } },
      { legs: stand, arms: { t: [0.25, 0.83, 0.04], s: C, pole: [0.6, -0.3, 0], tw: 90 } },
    ],
    setup: ["Bar on your front shoulders, grip just outside shoulder width", "Squeeze glutes and brace"],
    cues: ["Press the bar straight up, moving your head back out of the way", "Lock out overhead, then lower to your collarbone"],
    breathe: "Out pressing, in lowering.", avoid: ["Leaning back a lot", "Pressing the bar forward"],
  },
  upright_row: {
    name: "Upright Row", equip: "Barbell or EZ bar", primary: ["shoulders", "traps"], secondary: ["biceps"],
    props: ["cbar"], cam: { az: 40, el: 6, target: [0, 1.1, 0], dist: 4.2 },
    frames: [
      { legs: stand, arms: { t: [0.13, -0.36, 0.11], s: C, pole: [1, 0.3, 0], tw: 90 } },
      { legs: stand, arms: { t: [0.15, 0.13, 0.22], s: C, pole: [1, 0.2, -0.2], tw: 90 } },
    ],
    setup: ["Hold the bar in front of your thighs, hands a bit closer than shoulders"],
    cues: ["Lead with your elbows and lift the bar to chest height", "Lower slowly"],
    breathe: "Out lifting, in lowering.", avoid: ["Lifting above chest if shoulders pinch", "Swinging"],
  },
  // ---------------------------------------------------------------- ARMS
  preacher_curl: {
    name: "Preacher Curl", equip: "Preacher bench + EZ bar", primary: ["biceps"], secondary: ["forearms"],
    props: ["preacher", "cbar"], cam: { az: 80, el: 10, target: [0, 1.0, 0.2], dist: 3.8 },
    frames: [
      { p: [0, 0.76, -0.06], r: [12, 0, 0], legs: { t: [0.16, 0.08, 0.3], s: W, pole: [0.3, 0.3, 1] }, arms: { t: [0.17, 0.78, 0.66], s: W, pole: [0, -0.8, 0.6], tw: 0 } },
      { p: [0, 0.76, -0.06], r: [12, 0, 0], legs: { t: [0.16, 0.08, 0.3], s: W, pole: [0.3, 0.3, 1] }, arms: { t: [0.17, 1.02, 0.5], s: W, pole: [0, -0.8, 0.6], tw: 0 } },
      { p: [0, 0.76, -0.06], r: [12, 0, 0], legs: { t: [0.16, 0.08, 0.3], s: W, pole: [0.3, 0.3, 1] }, arms: { t: [0.17, 1.22, 0.3], s: W, pole: [0, -0.8, 0.6], tw: 0 } },
    ],
    setup: ["Sit with the backs of your upper arms flat on the pad"],
    cues: ["Curl the bar up toward your shoulders", "Lower slowly until arms are almost straight"],
    breathe: "Out curling, in lowering.", avoid: ["Lifting your elbows off the pad", "Dropping fast at the bottom"],
  },
  pushdown: {
    name: "Triceps Pushdown", equip: "Cable station + rope or bar", primary: ["triceps"], secondary: [],
    props: ["cableTower", "cbar"], cable: [[0, 2.05, 0.5]], cam: { az: 72, el: 8, target: [0, 1.1, 0.2], dist: 4.2 },
    frames: [
      { p: [0, 0.97, 0], r: [10, 0, 0], legs: { ...stand, t: [0.13, 0.08, 0.06] }, arms: { t: [0.13, 0.0, 0.3], s: C, pole: [0, 0, -1], tw: 90 } },
      { p: [0, 0.97, 0], r: [10, 0, 0], legs: { ...stand, t: [0.13, 0.08, 0.06] }, arms: { t: [0.13, -0.2, 0.3], s: C, pole: [0, 0, -1], tw: 90 } },
      { p: [0, 0.97, 0], r: [10, 0, 0], legs: { ...stand, t: [0.13, 0.08, 0.06] }, arms: { t: [0.13, -0.38, 0.1], s: C, pole: [0, 0.2, -1], tw: 90 } },
    ],
    setup: ["Face a high pulley, elbows tucked to your sides"],
    cues: ["Push the bar down until your arms are straight", "Only your forearms move; return slowly"],
    breathe: "Out pushing down, in returning.", avoid: ["Elbows drifting forward", "Leaning over the bar"],
  },
  skull_crusher: {
    name: "Skull Crusher", equip: "EZ bar + flat bench", primary: ["triceps"], secondary: [],
    props: ["bench", "cbar"], cam: { az: 75, el: 14, target: [0, 0.75, -0.2], dist: 3.8 },
    frames: [
      { p: BENCH_P, r: BENCH_R, neck: [8, 0, 0], legs: lyingLegs, arms: { t: [0.1, 0.56, 0.3], s: C, pole: [0.2, 0.3, 1], tw: 90 } },
      { p: BENCH_P, r: BENCH_R, neck: [8, 0, 0], legs: lyingLegs, arms: { t: [0.1, 0.3, 0.6], s: C, pole: [0.2, 0.3, 1], tw: 90 } },
    ],
    setup: ["Lie on the bench, bar straight up over your shoulders, narrow grip"],
    cues: ["Bend only your elbows to lower the bar toward your forehead", "Straighten back up"],
    breathe: "In lowering, out pressing.", avoid: ["Elbows flaring", "Going heavy too soon"],
  },
  close_grip_bench: {
    name: "Close-grip Bench Press", equip: "Barbell + flat bench", primary: ["triceps"], secondary: ["chest", "shoulders"],
    props: ["bench", "bar"], cam: { az: 62, el: 16, target: [0, 0.62, -0.05], dist: 3.6 },
    frames: [
      { p: BENCH_P, r: BENCH_R, neck: [8, 0, 0], arms: { t: [0.16, 0.12, 0.2], s: C, pole: [0.5, -1, -0.5], tw: 90 }, legs: lyingLegs },
      { p: BENCH_P, r: BENCH_R, neck: [8, 0, 0], arms: { t: [0.16, 0.2, 0.6], s: C, pole: [0.5, -1, -0.3], tw: 90 }, legs: lyingLegs },
    ],
    setup: ["Grip the bar about shoulder-width apart"],
    cues: ["Lower to your lower chest with elbows close to your body", "Press up"],
    breathe: "In down, out up.", avoid: ["Grip so narrow your wrists hurt", "Elbows flaring"],
  },
  // ---------------------------------------------------------------- CORE
  bicycle_crunch: {
    name: "Bicycle Crunch", equip: "Mat", primary: ["abs", "obliques"], secondary: [],
    props: ["mat"], cam: { az: 70, el: 16, target: [0, 0.3, 0.05], dist: 3.3 },
    frames: [
      { p: [0, 0.12, 0], r: [-90, 0, 0], spine: [16, 0, -10], chest: [20, 0, -18], neck: [16, 0, 0], arms: { t: [0.12, 0.4, 0.06], s: C, pole: [1, 0.2, 0] },
        legL: { t: [0.1, 0.32, 0.2], s: W, pole: [0, 1, 0.4], foot: { rel: 80 } }, legR: { t: [-0.1, 0.25, 0.85], s: W, pole: [0, 1, 0.2], foot: { rel: 80 } } },
      { p: [0, 0.12, 0], r: [-90, 0, 0], spine: [16, 0, 10], chest: [20, 0, 18], neck: [16, 0, 0], arms: { t: [0.12, 0.4, 0.06], s: C, pole: [1, 0.2, 0] },
        legR: { t: [-0.1, 0.32, 0.2], s: W, pole: [0, 1, 0.4], foot: { rel: 80 } }, legL: { t: [0.1, 0.25, 0.85], s: W, pole: [0, 1, 0.2], foot: { rel: 80 } } },
    ], tempo: [0.7, 0.2, 0.7, 0.2],
    setup: ["Lie on your back, hands lightly behind your head, legs lifted"],
    cues: ["Bring one knee in while turning the opposite elbow toward it", "Switch sides in a pedalling motion"],
    breathe: "Breathe out on each twist.", avoid: ["Pulling on your neck", "Rushing"],
  },
  russian_twist: {
    name: "Russian Twist", equip: "Mat (+ plate or ball)", primary: ["obliques", "abs"], secondary: [],
    props: ["mat"], cam: { az: 30, el: 14, target: [0, 0.35, 0.1], dist: 3.3 },
    frames: [
      { p: [0, 0.14, 0], r: [-40, 0, 0], chest: [6, 35, 0], neck: [10, -10, 0], arms: { t: [0.05, 0.05, 0.34], s: C, pole: [0.6, -1, 0], tw: 60 }, legs: { t: [0.12, 0.2, 0.52], s: W, pole: [0.2, 1, 0.3], foot: { rel: 85 } } },
      { p: [0, 0.14, 0], r: [-40, 0, 0], chest: [6, -35, 0], neck: [10, 10, 0], arms: { t: [0.05, 0.05, 0.34], s: C, pole: [0.6, -1, 0], tw: 60 }, legs: { t: [0.12, 0.2, 0.52], s: W, pole: [0.2, 1, 0.3], foot: { rel: 85 } } },
    ], tempo: [0.8, 0.15, 0.8, 0.15],
    setup: ["Sit, lean back a little, knees bent, feet just off the floor (or on it to start)"],
    cues: ["Turn your shoulders to tap your hands beside one hip, then the other", "Keep your chest up"],
    breathe: "Breathe out on each twist.", avoid: ["Rounding your back", "Only moving your arms"],
  },
  mountain_climber: {
    name: "Mountain Climbers", equip: "Bodyweight", primary: ["abs"], secondary: ["shoulders", "quads"],
    props: ["mat"], cam: { az: 72, el: 10, target: [0, 0.35, -0.1], dist: 3.6 },
    frames: [
      { p: [0, 0.45, -0.02], r: [72, 0, 0], neck: [-10, 0, 0], arms: { t: [0.22, 0.04, 0.46], s: W, pole: [0.6, 0.3, -1] },
        legL: { t: [0.08, 0.24, -0.22], s: W, pole: [0, -0.3, 1], foot: { pitch: 60, out: 0 } }, legR: { t: [-0.08, 0.16, -0.86], s: W, pole: [0, -1, 0.2], foot: { pitch: 75, out: 0 } } },
      { p: [0, 0.45, -0.02], r: [72, 0, 0], neck: [-10, 0, 0], arms: { t: [0.22, 0.04, 0.46], s: W, pole: [0.6, 0.3, -1] },
        legR: { t: [-0.08, 0.24, -0.22], s: W, pole: [0, -0.3, 1], foot: { pitch: 60, out: 0 } }, legL: { t: [0.08, 0.16, -0.86], s: W, pole: [0, -1, 0.2], foot: { pitch: 75, out: 0 } } },
    ], tempo: [0.35, 0.05, 0.35, 0.05],
    setup: ["Start in a high plank, hands under shoulders"],
    cues: ["Drive one knee toward your chest, then switch fast", "Keep hips level"],
    breathe: "Quick, steady breaths.", avoid: ["Hips bouncing high", "Hands drifting forward"],
  },
  side_plank: {
    name: "Side Plank", equip: "Mat", primary: ["obliques"], secondary: ["abs", "shoulders", "glutes"], hold: true, unit: "sec",
    props: ["mat"], cam: { az: 0, el: 10, target: [0, 0.35, 0], dist: 3.4 },
    frames: [
      { p: [0.0, 0.4, 0.0], r: [0, 0, -76], neck: [0, 0, 8], armL: { t: [0.47, 0.04, 0.28], s: W, pole: [0, -1, -0.3], tw: 90 }, armR: { t: [-0.2, -0.22, 0.04], s: C, pole: [-1, 0, -0.5], tw: 0 },
        legL: { t: [-0.86, 0.06, 0.04], s: W, pole: [0, 0, 1], foot: { pitch: 0, out: 0 } }, legR: { t: [-0.86, 0.15, -0.04], s: W, pole: [0, 0, 1], foot: { pitch: 0, out: 0 } } },
      { p: [0.0, 0.41, 0.0], r: [0, 0, -76], neck: [0, 0, 8], armL: { t: [0.47, 0.04, 0.28], s: W, pole: [0, -1, -0.3], tw: 90 }, armR: { t: [-0.2, -0.22, 0.04], s: C, pole: [-1, 0, -0.5], tw: 0 },
        legL: { t: [-0.86, 0.06, 0.04], s: W, pole: [0, 0, 1], foot: { pitch: 0, out: 0 } }, legR: { t: [-0.86, 0.15, -0.04], s: W, pole: [0, 0, 1], foot: { pitch: 0, out: 0 } } },
    ], tempo: [1.6, 0.4, 1.6, 0.4],
    setup: ["Lie on your side, elbow under your shoulder, feet stacked"],
    cues: ["Lift your hips so your body is a straight line", "Hold; switch sides each set"],
    breathe: "Slow, steady breaths.", avoid: ["Hips sagging", "Shoulder shrugged to your ear"],
  },
  dead_bug: {
    name: "Dead Bug", equip: "Mat", primary: ["abs"], secondary: [],
    props: ["mat"], cam: { az: 65, el: 18, target: [0, 0.35, 0], dist: 3.3 },
    frames: [
      { p: [0, 0.12, 0], r: [-90, 0, 0], neck: [10, 0, 0], armL: { t: [0.18, 0.62, 0.05], s: W, pole: [0.5, 0, -1] }, armR: { t: [-0.18, 0.12, -0.92], s: W, pole: [0, 1, 0] },
        legL: { t: [0.1, 0.12, 0.9], s: W, pole: [0, 1, 0.1], foot: { rel: 80 } }, legR: { t: [-0.1, 0.5, 0.42], s: W, pole: [0, 1, 0.5], foot: { rel: 80 } } },
      { p: [0, 0.12, 0], r: [-90, 0, 0], neck: [10, 0, 0], armR: { t: [-0.18, 0.62, 0.05], s: W, pole: [-0.5, 0, -1] }, armL: { t: [0.18, 0.12, -0.92], s: W, pole: [0, 1, 0] },
        legR: { t: [-0.1, 0.12, 0.9], s: W, pole: [0, 1, 0.1], foot: { rel: 80 } }, legL: { t: [0.1, 0.5, 0.42], s: W, pole: [0, 1, 0.5], foot: { rel: 80 } } },
    ], tempo: [1.0, 0.3, 1.0, 0.3],
    setup: ["Lie on your back, arms up, knees bent at 90° above your hips"],
    cues: ["Lower one arm behind you and the opposite leg toward the floor", "Bring them back and switch sides"],
    breathe: "Out as you extend, in as you return.", avoid: ["Lower back lifting off the floor", "Moving too fast"],
  },
  hanging_leg_raise: {
    name: "Hanging Leg Raise", equip: "Pull-up bar", primary: ["abs"], secondary: ["forearms", "obliques"],
    props: ["pullbar"], cam: { az: 80, el: 6, target: [0, 1.4, 0], dist: 5.0 },
    frames: [
      { p: [0, 1.17, 0.0], arms: { t: [0.34, 2.25, 0.0], s: W, pole: [1, -0.3, -0.2], tw: 90 }, legs: { t: [0.09, 0.33, 0.03], s: W, pole: [0, 0, 1], foot: { rel: 80 }, arc: true } },
      { p: [0, 1.17, 0.0], r: [-6, 0, 0], arms: { t: [0.34, 2.25, 0.0], s: W, pole: [1, -0.3, -0.2], tw: 90 }, legs: { t: [0.09, 1.04, 0.84], s: W, pole: [0, 0.4, 1], foot: { rel: 80 }, arc: true } },
    ],
    setup: ["Hang from the bar with straight arms"],
    cues: ["Raise your legs (straight or knees bent) up to hip height or higher", "Lower slowly without swinging"],
    breathe: "Out lifting, in lowering.", avoid: ["Swinging for momentum", "Dropping the legs"],
  },
  // ---------------------------------------------------------------- CARDIO
  treadmill: {
    name: "Treadmill Run", equip: "Treadmill (or outdoors)", primary: ["quads", "calves"], secondary: ["hamstrings", "glutes"], unit: "min",
    props: ["treadmill"], loop: true, period: 0.72, cam: { az: 70, el: 6, target: [0, 1.0, 0], dist: 4.6 },
    frames: gait({ y: 0.12 }),
    setup: ["Start walking at an easy pace, then build up", "Use the safety clip"],
    cues: ["Run tall, land softly under your hips", "Relaxed shoulders, arms swing forward and back"],
    breathe: "Rhythmic breathing; you should still be able to say a few words.", avoid: ["Holding the rails", "Overstriding"],
  },
  incline_walk: {
    name: "Incline Walk", equip: "Treadmill (incline 6–12%)", primary: ["glutes", "calves"], secondary: ["quads", "hamstrings"], unit: "min",
    props: ["treadmill"], loop: true, period: 1.1, cam: { az: 65, el: 6, target: [0, 1.0, 0], dist: 4.6 },
    frames: gait({ y: 0.12, stride: 0.26, lift: 0.08, bounce: 0.02, base: 0.975, lean: 6, arm: 0.12 }),
    setup: ["Set an incline of 6–12% and a brisk walking speed"],
    cues: ["Walk tall without holding the rails", "Push through your whole foot"],
    breathe: "Steady breathing. Great fat-burning zone.", avoid: ["Leaning on the handles", "Speed so fast you have to hold on"],
  },
  bike: {
    name: "Stationary Bike", equip: "Exercise bike", primary: ["quads"], secondary: ["hamstrings", "calves", "glutes"], unit: "min",
    props: ["bike"], loop: true, linear: true, period: 0.9, cam: { az: 75, el: 8, target: [0, 0.85, 0.15], dist: 4.0 },
    frames: [0, 1, 2, 3].map(k => {
      const a = k * Math.PI / 2, c = [0.35, 0.28], r = 0.16;
      const fL = [0.13, c[0] + r * Math.sin(a), c[1] + r * Math.cos(a)], fR = [-0.13, c[0] - r * Math.sin(a), c[1] - r * Math.cos(a)];
      return { p: [0, 0.96, -0.12], r: [28, 0, 0], neck: [-20, 0, 0],
        arms: { t: [0.22, 1.03, 0.5], s: W, pole: [0.5, -0.4, -1], tw: 90 },
        legL: { t: fL, s: W, pole: [0.15, 0.3, 1], foot: { rel: 95 } }, legR: { t: fR, s: W, pole: [-0.15, 0.3, 1], foot: { rel: 95 } } };
    }),
    setup: ["Seat height: a slight bend in your knee at the bottom of the pedal stroke"],
    cues: ["Pedal smoothly, push and pull through the full circle", "Add resistance for intervals"],
    breathe: "Steady breathing.", avoid: ["Seat too low (knee pain)", "Bouncing on the saddle"],
  },
  brisk_walk: {
    name: "Brisk Walk", equip: "Outdoors or indoors", primary: ["calves", "glutes"], secondary: ["quads", "hamstrings"], unit: "min",
    props: [], loop: true, period: 1.1, cam: { az: 65, el: 6, target: [0, 0.95, 0], dist: 4.4 },
    frames: gait({ stride: 0.26, lift: 0.08, bounce: 0.02, base: 0.975, lean: 4, arm: 0.12 }),
    setup: ["Comfortable shoes, stand tall"],
    cues: ["Walk fast enough that you're breathing harder but can still talk", "Swing your arms, push off your toes"],
    breathe: "Steady breathing.", avoid: ["Strolling too slowly to raise your heart rate", "Looking down at your phone"],
  },
  rower: {
    name: "Rowing Machine", equip: "Rower", primary: ["upperback", "quads"], secondary: ["lats", "glutes", "biceps"], unit: "min",
    props: ["rower"], cable: [[0, 0.42, 0.9]], cam: { az: 78, el: 8, target: [0, 0.6, 0.1], dist: 4.4 },
    frames: [
      { p: [0, 0.38, 0.16], r: [26, 0, 0], neck: [-16, 0, 0], arms: { t: [0.1, 0.5, 0.78], s: W, pole: [0.6, 0, -1], tw: 90 }, legs: { t: [0.13, 0.36, 0.7], s: W, pole: [0.2, 1, 0.4], foot: { pitch: -50, out: 0 } } },
      { p: [0, 0.38, -0.34], r: [-18, 0, 0], neck: [6, 0, 0], arms: { t: [0.1, 0.72, 0.02], s: W, pole: [0.6, -0.3, -1], tw: 90 }, legs: { t: [0.13, 0.36, 0.7], s: W, pole: [0.2, 1, 0.4], foot: { pitch: -50, out: 0 } } },
    ], tempo: [0.8, 0.2, 1.4, 0.2],
    setup: ["Strap your feet in, sit tall, hold the handle with straight arms"],
    cues: ["Push with your legs first, then lean back slightly, then pull the handle to your ribs", "Return: arms, body, then legs"],
    breathe: "Out on the drive, in on the return.", avoid: ["Pulling with arms first", "Rounding your back"],
  },
  // ---------------------------------------------------------------- HIIT
  jump_rope: {
    name: "Jump Rope", equip: "Skipping rope", primary: ["calves"], secondary: ["shoulders", "quads"], unit: "sec",
    props: ["rope"], loop: true, linear: true, period: 0.5, cam: { az: 50, el: 6, target: [0, 1.0, 0], dist: 4.6 },
    frames: [
      { p: [0, 0.975, 0], legs: { t: [0.1, 0.08, 0.03], s: W, pole: [0.1, 0, 1], foot: { out: 4 } }, arms: { t: [0.3, -0.24, 0.12], s: C, pole: [0.2, 0, -1], tw: 60 } },
      { p: [0, 1.06, 0], legs: { t: [0.1, 0.17, 0.02], s: W, pole: [0.1, 0, 1], foot: { pitch: 30, out: 4 } }, arms: { t: [0.3, -0.2, 0.14], s: C, pole: [0.2, 0, -1], tw: 60 } },
    ],
    setup: ["Rope handles at hip height, elbows close to your body"],
    cues: ["Small, quick jumps on the balls of your feet", "Turn the rope with your wrists"],
    breathe: "Steady, relaxed breathing.", avoid: ["Jumping too high", "Big arm circles"],
  },
  jumping_jacks: {
    name: "Jumping Jacks", equip: "Bodyweight", primary: ["calves", "shoulders"], secondary: ["quads", "glutes"], unit: "sec",
    props: ["mat"], cam: { az: 15, el: 6, target: [0, 1.0, 0], dist: 4.6 },
    frames: [
      { p: [0, 0.96, 0], legs: { t: [0.1, 0.08, 0.03], s: W, pole: [0.1, 0, 1], foot: { out: 6 } }, arms: { t: [0.22, -0.36, 0.04], s: C, pole: [0, 0, -1], tw: 90, arc: true } },
      { p: [0, 1.0, 0], legs: { t: [0.36, 0.08, 0.03], s: W, pole: [0.4, 0, 1], foot: { out: 20 } }, arms: { t: [0.3, 0.8, 0.05], s: C, pole: [0, 0, -1], tw: 90, arc: true } },
    ], tempo: [0.3, 0.05, 0.3, 0.05],
    setup: ["Stand tall, arms by your sides"],
    cues: ["Jump your feet wide while your arms swing overhead", "Jump back together"],
    breathe: "Steady breathing.", avoid: ["Landing on your heels", "Locked knees"],
  },
  burpee: {
    name: "Burpees", equip: "Bodyweight", primary: ["quads", "chest"], secondary: ["shoulders", "abs", "glutes"],
    props: ["mat"], loop: true, period: 2.4, cam: { az: 75, el: 8, target: [0, 0.6, -0.15], dist: 4.6 },
    frames: [
      { p: [0, 0.98, 0], legs: stand, arms: hang },
      { p: [0, 0.5, -0.05], r: [45, 0, 0], neck: [-25, 0, 0], legs: { t: [0.13, 0.08, 0.05], s: W, pole: [0.2, 0, 1] }, arms: { t: [0.22, 0.04, 0.42], s: W, pole: [0.4, 0.3, -1] } },
      { p: [0, 0.43, -0.0], r: [73, 0, 0], neck: [-10, 0, 0], legs: { t: [0.09, 0.16, -0.86], s: W, pole: [0, -1, 0.2], foot: { pitch: 75, out: 0 } }, arms: { t: [0.22, 0.04, 0.46], s: W, pole: [0.6, 0.3, -1] } },
      { p: [0, 0.5, -0.05], r: [45, 0, 0], neck: [-25, 0, 0], legs: { t: [0.13, 0.08, 0.05], s: W, pole: [0.2, 0, 1] }, arms: { t: [0.22, 0.04, 0.42], s: W, pole: [0.4, 0.3, -1] } },
      { p: [0, 1.2, 0.02], legs: { t: [0.11, 0.3, 0.02], s: W, pole: [0.1, 0, 1], foot: { pitch: 35, out: 6 } }, arms: { t: [0.22, 0.82, 0.08], s: C, pole: [0.3, 0, -1], tw: 90 } },
    ],
    setup: ["Stand with feet hip-width apart"],
    cues: ["Squat, hands down, jump your feet back to a plank", "Jump feet in, then explode up with arms overhead"],
    breathe: "Breathe out on the jump.", avoid: ["Sagging hips in the plank", "Landing stiff-legged"],
  },
  high_knees: {
    name: "High Knees", equip: "Bodyweight", primary: ["quads", "abs"], secondary: ["calves"], unit: "sec",
    props: ["mat"], cam: { az: 55, el: 6, target: [0, 1.0, 0], dist: 4.5 },
    frames: [
      { p: [0, 1.0, 0], legL: { t: [0.1, 0.56, 0.3], s: W, pole: [0.1, 0, 1], foot: { pitch: 30, out: 0 } }, legR: { t: [-0.1, 0.08, 0.0], s: W, pole: [-0.1, 0, 1], foot: { out: 4 } },
        armR: { t: [-0.19, 0.0, 0.28], s: C, pole: [-0.1, -0.5, -1], tw: 80 }, armL: { t: [0.2, -0.24, -0.12], s: C, pole: [0.1, -0.3, -1], tw: 80 } },
      { p: [0, 1.0, 0], legR: { t: [-0.1, 0.56, 0.3], s: W, pole: [-0.1, 0, 1], foot: { pitch: 30, out: 0 } }, legL: { t: [0.1, 0.08, 0.0], s: W, pole: [0.1, 0, 1], foot: { out: 4 } },
        armL: { t: [0.19, 0.0, 0.28], s: C, pole: [0.1, -0.5, -1], tw: 80 }, armR: { t: [-0.2, -0.24, -0.12], s: C, pole: [-0.1, -0.3, -1], tw: 80 } },
    ], tempo: [0.25, 0.02, 0.25, 0.02],
    setup: ["Stand tall, arms bent like running"],
    cues: ["Drive your knees up to hip height, one after the other, fast", "Stay on the balls of your feet"],
    breathe: "Quick, steady breaths.", avoid: ["Leaning back", "Low knees"],
  },
  box_jump: {
    name: "Box Jumps", equip: "Plyo box (start low)", primary: ["quads", "glutes"], secondary: ["calves"],
    props: ["box"], boxZ: 0.34, loop: true, period: 2.2, cam: { az: 75, el: 8, target: [0, 0.8, 0], dist: 4.6 },
    frames: [
      { p: [0, 0.98, -0.42], legs: { t: [0.12, 0.08, -0.4], s: W, pole: [0.2, 0, 1], foot: { out: 8 } }, arms: hang },
      { p: [0, 0.68, -0.5], r: [35, 0, 0], neck: [-20, 0, 0], legs: { t: [0.12, 0.08, -0.4], s: W, pole: [0.2, 0, 1], foot: { out: 8 } }, arms: { t: [0.2, -0.3, -0.28], s: C, pole: [0, 0, -1], tw: 90 } },
      { p: [0, 1.32, -0.1], r: [10, 0, 0], legs: { t: [0.12, 0.75, 0.08], s: W, pole: [0.2, 0, 1], foot: { pitch: 20, out: 8 } }, arms: { t: [0.22, 0.4, 0.35], s: C, pole: [0, -1, -1], tw: 90 } },
      { p: [0, 1.15, 0.22], r: [25, 0, 0], neck: [-15, 0, 0], legs: { t: [0.12, 0.53, 0.34], s: W, pole: [0.2, 0, 1], foot: { out: 8 } }, arms: { t: [0.2, -0.05, 0.35], s: C, pole: [0, -1, -1], tw: 90 } },
    ],
    setup: ["Stand a small step from a sturdy, low box"],
    cues: ["Swing your arms and jump onto the box, landing softly with bent knees", "Stand tall, then step (don't jump) down"],
    breathe: "Breathe out on the jump.", avoid: ["A box that's too high", "Jumping back down"],
  },
  squat_jump: {
    name: "Squat Jumps", equip: "Bodyweight", primary: ["quads", "glutes"], secondary: ["calves"],
    props: ["mat"], cam: { az: 60, el: 8, target: [0, 0.9, 0], dist: 4.5 },
    frames: [
      { p: [0, 0.6, -0.16], r: [30, 0, 0], neck: [-20, 0, 0], legs: wide, arms: { t: [0.2, -0.3, -0.2], s: C, pole: [0, 0, -1], tw: 90 } },
      { p: [0, 1.22, 0], legs: { t: [0.16, 0.3, 0.04], s: W, pole: [0.3, 0, 1], foot: { pitch: 40, out: 15 } }, arms: { t: [0.22, 0.78, 0.15], s: C, pole: [0.3, 0, -1], tw: 90 } },
    ], tempo: [0.45, 0.1, 0.55, 0.2],
    setup: ["Feet shoulder-width, arms ready"],
    cues: ["Squat down, then explode up as high as you can", "Land softly and go straight into the next squat"],
    breathe: "Breathe out on the jump.", avoid: ["Knees caving on landing", "Stiff landings"],
  },
  thruster: {
    name: "Dumbbell Thruster", equip: "Dumbbells", primary: ["quads", "shoulders"], secondary: ["glutes", "triceps", "abs"],
    props: ["db"], cam: { az: 55, el: 8, target: [0, 1.0, 0], dist: 4.5 },
    frames: [
      { p: [0, 0.58, -0.15], r: [24, 0, 0], neck: [-16, 0, 0], legs: wide, arms: { t: [0.3, 0.32, 0.1], s: C, pole: [0.6, -1, 0.3], tw: 70 } },
      { p: [0, 0.985, 0], legs: wide, arms: { t: [0.3, 0.32, 0.1], s: C, pole: [0.6, -1, 0.3], tw: 70 } },
      { p: [0, 0.985, 0], legs: wide, arms: { t: [0.18, 0.84, 0.06], s: C, pole: [1, -0.4, 0], tw: 70 } },
    ], tempo: [1.0, 0.2, 1.1, 0.2],
    setup: ["Dumbbells at your shoulders, feet shoulder-width"],
    cues: ["Squat down", "Drive up and use that push to press the dumbbells overhead in one move"],
    breathe: "Out as you press up.", avoid: ["Pressing before you stand", "Heels lifting"],
  },
  farmer_walk: {
    name: "Farmer's Walk", equip: "Heavy dumbbells or kettlebells", primary: ["forearms", "traps"], secondary: ["abs", "glutes"], unit: "sec",
    props: ["db"], loop: true, period: 1.2, cam: { az: 65, el: 6, target: [0, 0.95, 0], dist: 4.5 },
    frames: gait({ stride: 0.22, lift: 0.07, bounce: 0.015, base: 0.975, lean: 0, arms: hang }),
    setup: ["Pick up heavy weights, stand tall, shoulders down"],
    cues: ["Walk with short, steady steps", "Keep your core tight and don't let the weights swing"],
    breathe: "Steady breathing.", avoid: ["Leaning to one side", "Shrugging"],
  },
});

// ---------------------------------------------------------------- planning metadata
// [groups, place: "gym" | "both" | "home", type, priority (lower = recommended first), unit]
export const META = {
  bench_press: [["chest"], "gym", "compound", 1], incline_db_press: [["chest"], "gym", "compound", 2], db_press: [["chest"], "both", "compound", 3],
  incline_bb_press: [["chest"], "gym", "compound", 4], chest_dip: [["chest", "triceps"], "gym", "compound", 5], machine_press: [["chest"], "gym", "compound", 6],
  pushup: [["chest", "triceps"], "home", "compound", 2], db_fly: [["chest"], "both", "isolation", 7], cable_crossover: [["chest"], "gym", "isolation", 8],
  pec_deck: [["chest"], "gym", "isolation", 9], pullover: [["chest", "back"], "both", "isolation", 10],
  lat_pulldown: [["back"], "gym", "compound", 1], pullup: [["back", "biceps"], "both", "compound", 2], bb_row: [["back"], "gym", "compound", 3],
  one_arm_row: [["back"], "both", "compound", 4], seated_cable_row: [["back"], "gym", "compound", 5], chinup: [["back", "biceps"], "both", "compound", 6],
  straight_pulldown: [["back"], "gym", "isolation", 8], face_pull: [["shoulders", "back"], "gym", "isolation", 7], db_shrug: [["back", "shoulders"], "both", "isolation", 9],
  back_ext: [["back", "core"], "home", "isolation", 10],
  squat: [["legs"], "gym", "compound", 1], leg_press: [["legs"], "gym", "compound", 2], rdl: [["legs"], "gym", "compound", 3], goblet_squat: [["legs"], "both", "compound", 4],
  lunge: [["legs"], "both", "compound", 5], bulgarian_split: [["legs"], "both", "compound", 6], front_squat: [["legs"], "gym", "compound", 7],
  deadlift: [["legs", "back", "full"], "gym", "compound", 2], hip_thrust: [["legs"], "home", "isolation", 8], leg_ext: [["legs"], "gym", "isolation", 9],
  leg_curl: [["legs"], "gym", "isolation", 9], step_up: [["legs"], "both", "compound", 8], sumo_squat: [["legs"], "both", "compound", 8],
  side_lunge: [["legs"], "home", "compound", 10], wall_sit: [["legs"], "home", "hold", 11], calf_raise: [["legs"], "both", "isolation", 12],
  kb_swing: [["legs", "full", "hiit"], "both", "compound", 6],
  ohp: [["shoulders"], "both", "compound", 1], bb_ohp: [["shoulders"], "gym", "compound", 2], arnold_press: [["shoulders"], "both", "compound", 3],
  lateral_raise: [["shoulders"], "both", "isolation", 4], rear_fly: [["shoulders"], "both", "isolation", 5], front_raise: [["shoulders"], "both", "isolation", 6],
  upright_row: [["shoulders"], "gym", "isolation", 7],
  bb_curl: [["biceps"], "gym", "isolation", 1], hammer_curl: [["biceps"], "both", "isolation", 2], preacher_curl: [["biceps"], "gym", "isolation", 3],
  overhead_ext: [["triceps"], "both", "isolation", 1], pushdown: [["triceps"], "gym", "isolation", 2], skull_crusher: [["triceps"], "gym", "isolation", 3],
  close_grip_bench: [["triceps"], "gym", "compound", 4], kickback: [["triceps"], "both", "isolation", 5], bench_dip: [["triceps"], "home", "compound", 3],
  plank: [["core"], "home", "hold", 1], crunch: [["core"], "home", "core", 2], leg_raise: [["core"], "home", "core", 3], bicycle_crunch: [["core"], "home", "core", 4],
  russian_twist: [["core"], "home", "core", 5], dead_bug: [["core"], "home", "core", 6], side_plank: [["core"], "home", "hold", 7],
  hanging_leg_raise: [["core"], "gym", "core", 4], mountain_climber: [["core", "hiit"], "home", "hiit", 3],
  treadmill: [["cardio"], "gym", "cardio", 1], brisk_walk: [["cardio"], "home", "cardio", 1.5], incline_walk: [["cardio"], "gym", "cardio", 2], bike: [["cardio"], "gym", "cardio", 3], rower: [["cardio", "back"], "gym", "cardio", 4],
  jump_rope: [["hiit", "cardio"], "home", "hiit", 2], jumping_jacks: [["hiit", "cardio"], "home", "hiit", 3], burpee: [["hiit", "full"], "home", "hiit", 1],
  high_knees: [["hiit"], "home", "hiit", 4], squat_jump: [["hiit", "legs"], "home", "hiit", 5], box_jump: [["hiit", "legs"], "gym", "hiit", 6],
  thruster: [["full", "hiit"], "both", "compound", 4], farmer_walk: [["full"], "gym", "hold", 8],
};
for (const [id, m] of Object.entries(META)) if (EX[id]) { EX[id].g = m[0]; EX[id].place = m[1]; EX[id].type = m[2]; EX[id].pri = m[3]; if (m[2] === "cardio") EX[id].unit ||= "min"; if (m[2] === "hiit" && EX[id].unit === undefined && ["jump_rope", "jumping_jacks", "high_knees", "mountain_climber"].includes(id)) EX[id].unit = "sec"; if (m[2] === "hold") EX[id].unit ||= "sec"; }
EX.plank.unit = "sec";

export const GROUPS = [["chest", "Chest", "🫁"], ["back", "Back", "🔙"], ["legs", "Legs & glutes", "🦵"], ["shoulders", "Shoulders", "🏔️"], ["biceps", "Biceps", "💪"], ["triceps", "Triceps", "🔱"], ["core", "Core & abs", "🎯"], ["cardio", "Cardio", "🏃"], ["hiit", "HIIT / fat burn", "⚡"], ["full", "Full body", "🔥"]];

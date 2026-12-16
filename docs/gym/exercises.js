// Exercise library + weekly plan for Gym Tracker.
// Poses: p = pelvis position (m), r = pelvis rotation (deg, YXZ), spine/chest/neck/head = FK (deg).
// arms/legs = IK targets {t:[x,y,z], s:"world"|"chest"|"root", pole, tw (forearm twist), arc}; "arms"/"legs" mirror to both sides.

const W = "world", C = "chest";
const stand = { t: [0.115, 0.08, 0.03], s: W, pole: [0.15, 0, 1], foot: { out: 8 } };
const wide = { t: [0.17, 0.08, 0.05], s: W, pole: [0.35, 0, 1], foot: { out: 22 } };
const hang = { t: [0.21, -0.37, 0.04], s: C, pole: [0.1, 0, -1], tw: 90 };      // arms at sides, palms in
const lyingLegs = { t: [0.21, 0.08, 0.66], s: W, pole: [0.25, 1, 0.4], foot: { out: 10 } };
const BENCH_P = [0, 0.555, 0.28], BENCH_R = [-90, 0, 0];

export const EX = {
  // ---------------------------------------------------------------- CHEST
  bench_press: {
    name: "Barbell Bench Press", equip: "Barbell + flat bench", primary: ["chest"], secondary: ["triceps", "shoulders"],
    props: ["bench", "bar"], cam: { az: 62, el: 16, target: [0, 0.62, -0.05], dist: 3.6 },
    frames: [
      { p: BENCH_P, r: BENCH_R, neck: [8, 0, 0], arms: { t: [0.27, 0.15, 0.2], s: C, pole: [1, -0.7, -0.5], tw: 90 }, legs: lyingLegs },
      { p: BENCH_P, r: BENCH_R, neck: [8, 0, 0], arms: { t: [0.27, 0.22, 0.6], s: C, pole: [1, -0.5, -0.3], tw: 90 }, legs: lyingLegs },
    ], tempo: [1.0, 0.3, 1.6, 0.4],
    setup: ["Lie with eyes under the bar, feet flat on the floor", "Squeeze shoulder blades together and down", "Grip a little wider than shoulders, wrists straight"],
    cues: ["Lower the bar to your lower chest", "Elbows about 45° from your body, not flared out", "Press up and slightly back over your shoulders"],
    breathe: "Breathe in on the way down, out as you press.",
    avoid: ["Bouncing the bar off your chest", "Lifting your hips off the bench"],
  },
  incline_db_press: {
    name: "Incline Dumbbell Press", equip: "Dumbbells + incline bench (30–45°)", primary: ["chest"], secondary: ["shoulders", "triceps"],
    props: ["incline", "db"], benchAngle: 50, cam: { az: 58, el: 14, target: [0, 0.85, -0.1], dist: 3.7 },
    frames: [
      { p: [0, 0.6, 0.0], r: [-48, 0, 0], legs: { t: [0.2, 0.08, 0.5], s: W, pole: [0.3, 0.3, 1] }, arms: { t: [0.27, 0.14, 0.14], s: C, pole: [1, -0.7, -0.5], tw: 90 } },
      { p: [0, 0.6, 0.0], r: [-48, 0, 0], legs: { t: [0.2, 0.08, 0.5], s: W, pole: [0.3, 0.3, 1] }, arms: { t: [0.13, 0.26, 0.6], s: C, pole: [1, -0.5, -0.3], tw: 90 } },
    ],
    setup: ["Set the bench to 30–45°", "Sit back, dumbbells at the sides of your upper chest", "Feet flat, chest up"],
    cues: ["Press up and slightly in until arms are straight", "Lower slowly until you feel a stretch in the upper chest"],
    breathe: "In going down, out pressing up.",
    avoid: ["Arching your lower back off the pad", "Clanking the dumbbells at the top"],
  },
  db_fly: {
    name: "Dumbbell Fly", equip: "Dumbbells + flat bench", primary: ["chest"], secondary: ["shoulders"],
    props: ["bench", "db"], cam: { az: 20, el: 30, target: [0, 0.65, -0.1], dist: 3.7 },
    frames: [
      { p: BENCH_P, r: BENCH_R, neck: [8, 0, 0], arms: { t: [0.66, 0.2, 0.02], s: C, pole: [0.3, -0.3, -1], tw: 0, arc: true }, legs: lyingLegs },
      { p: BENCH_P, r: BENCH_R, neck: [8, 0, 0], arms: { t: [0.1, 0.22, 0.56], s: C, pole: [0.6, -0.3, -1], tw: 0, arc: true }, legs: lyingLegs },
    ], tempo: [1.2, 0.3, 1.7, 0.4],
    setup: ["Lie flat, dumbbells above your chest, palms facing each other", "Keep a soft bend in the elbows the whole time"],
    cues: ["Open your arms wide in an arc until you feel a chest stretch", "Hug a big tree to bring them back up"],
    breathe: "In as the arms open, out as you squeeze up.",
    avoid: ["Going too heavy and turning it into a press", "Dropping the elbows below the bench"],
  },
  pushup: {
    name: "Push-ups", equip: "Bodyweight", primary: ["chest"], secondary: ["triceps", "shoulders", "abs"],
    props: ["mat"], cam: { az: 70, el: 12, target: [0, 0.35, -0.15], dist: 3.6 },
    frames: [
      { p: [0, 0.255, 0.035], r: [82, 0, 0], neck: [-8, 0, 0], arms: { t: [0.23, 0.04, 0.47], s: W, pole: [0.6, 0.3, -1] }, legs: { t: [0.08, 0.16, -0.86], s: W, pole: [0, -1, 0.2], foot: { pitch: 75, out: 0 } } },
      { p: [0, 0.43, 0.0], r: [71, 0, 0], neck: [-10, 0, 0], arms: { t: [0.23, 0.04, 0.47], s: W, pole: [0.6, 0.3, -1] }, legs: { t: [0.08, 0.16, -0.86], s: W, pole: [0, -1, 0.2], foot: { pitch: 75, out: 0 } } },
    ], tempo: [0.9, 0.2, 1.3, 0.3],
    setup: ["Hands under shoulders, a bit wider", "Body in one straight line from head to heels", "Brace your stomach and squeeze your glutes"],
    cues: ["Lower your chest to just above the floor", "Elbows go back at about 45°", "Push the floor away to the top"],
    breathe: "In on the way down, out as you push.",
    avoid: ["Hips sagging or piking up", "Half reps"],
  },
  pullover: {
    name: "Dumbbell Pullover", equip: "One dumbbell + flat bench", primary: ["chest", "lats"], secondary: ["triceps"],
    props: ["bench", "db2"], cam: { az: 80, el: 14, target: [0, 0.7, -0.2], dist: 3.8 },
    frames: [
      { p: BENCH_P, r: BENCH_R, neck: [8, 0, 0], arms: { t: [0.05, 0.86, 0.02], s: C, pole: [1, 0.2, 0.3], arc: true }, legs: lyingLegs },
      { p: BENCH_P, r: BENCH_R, neck: [8, 0, 0], arms: { t: [0.05, 0.26, 0.56], s: C, pole: [1, 0, 0], arc: true }, legs: lyingLegs },
    ], tempo: [1.3, 0.3, 1.8, 0.4],
    setup: ["Lie on the bench holding one dumbbell over your chest with both hands", "Slight bend in the elbows"],
    cues: ["Lower the weight back behind your head in an arc", "Feel the stretch through chest and lats, then pull it back over your chest"],
    breathe: "Big breath in as it goes back, out as it comes over.",
    avoid: ["Bending the elbows a lot (that turns it into a triceps move)", "Letting your ribs flare"],
  },

  // ---------------------------------------------------------------- BACK
  lat_pulldown: {
    name: "Lat Pulldown", equip: "Cable lat machine", primary: ["lats"], secondary: ["biceps", "upperback"],
    props: ["lat", "latbar"], cam: { az: 38, el: 8, target: [0, 1.15, 0.1], dist: 4.4 },
    frames: [
      { p: [0, 0.6, -0.04], r: [-12, 0, 0], neck: [-8, 0, 0], arms: { t: [0.36, 1.62, 0.16], s: W, pole: [1, -0.4, -0.2], tw: 90 }, legs: { t: [0.15, 0.08, 0.5], s: W, pole: [0.2, 0.4, 1] } },
      { p: [0, 0.6, -0.04], r: [-16, 0, 0], neck: [-4, 0, 0], arms: { t: [0.36, 1.13, 0.15], s: W, pole: [0.6, -1, -0.4], tw: 90 }, legs: { t: [0.15, 0.08, 0.5], s: W, pole: [0.2, 0.4, 1] } },
    ],
    setup: ["Thighs tucked under the pad, grip wider than shoulders", "Sit tall and lean back slightly"],
    cues: ["Pull the bar to your upper chest", "Drive your elbows down to your back pockets", "Control it back up until arms are straight"],
    breathe: "Out as you pull, in as it goes up.",
    avoid: ["Swinging your body", "Pulling the bar behind your neck"],
  },
  bb_row: {
    name: "Barbell Bent-over Row", equip: "Barbell", primary: ["upperback", "lats"], secondary: ["biceps", "lowerback"],
    props: ["bar"], cam: { az: 38, el: 14, target: [0, 0.8, 0.05], dist: 4.1 },
    frames: [
      { p: [0, 0.9, -0.12], r: [52, 0, 0], neck: [-28, 0, 0], arms: { t: [0.24, 0.55, 0.26], s: W, pole: [0.3, 1, -0.4], tw: 90 }, legs: { ...stand, t: [0.13, 0.08, 0.05], pole: [0.2, 0, 1] } },
      { p: [0, 0.9, -0.12], r: [52, 0, 0], neck: [-28, 0, 0], arms: { t: [0.24, 0.79, 0.08], s: W, pole: [0.4, 1, -0.6], tw: 90 }, legs: { ...stand, t: [0.13, 0.08, 0.05], pole: [0.2, 0, 1] } },
    ],
    setup: ["Feet hip-width, soft knees", "Hinge at the hips until your torso is about 45°", "Back flat, bar hanging under your shoulders"],
    cues: ["Pull the bar to your belly button", "Squeeze your shoulder blades together at the top", "Lower with control"],
    breathe: "Out on the pull, in on the way down.",
    avoid: ["Rounding your lower back", "Standing up as you pull"],
  },
  one_arm_row: {
    name: "One-arm Dumbbell Row", equip: "Dumbbell + flat bench", primary: ["lats", "upperback"], secondary: ["biceps"],
    props: ["benchSide", "dbR"], cam: { az: -70, el: 14, target: [0, 0.65, 0.05], dist: 3.7 },
    frames: [
      { p: [0.04, 0.83, -0.12], r: [76, 0, 0], neck: [-25, 0, 0],
        armL: { t: [0.26, 0.47, 0.42], s: W, pole: [0.3, 0, -1], tw: 90 }, armR: { t: [-0.2, 0.4, 0.33], s: W, pole: [-0.3, 1, -0.3], tw: 70 },
        legL: { t: [0.2, 0.56, -0.58], s: W, pole: [0, -1, 0.3], foot: { pitch: -10, out: 0 } }, legR: { t: [-0.24, 0.08, 0.0], s: W, pole: [-0.2, 0, 1], foot: { out: 10 } } },
      { p: [0.04, 0.83, -0.12], r: [76, 0, 0], neck: [-25, 0, 0],
        armL: { t: [0.26, 0.47, 0.42], s: W, pole: [0.3, 0, -1], tw: 90 }, armR: { t: [-0.21, 0.74, 0.12], s: W, pole: [-0.2, 1, -0.6], tw: 70 },
        legL: { t: [0.2, 0.56, -0.58], s: W, pole: [0, -1, 0.3], foot: { pitch: -10, out: 0 } }, legR: { t: [-0.24, 0.08, 0.0], s: W, pole: [-0.2, 0, 1], foot: { out: 10 } } },
    ],
    setup: ["One knee and the same-side hand on the bench", "Back flat like a table, other foot on the floor"],
    cues: ["Pull the dumbbell up toward your hip", "Elbow travels close to your body", "Full stretch at the bottom"],
    breathe: "Out as you row, in as you lower.",
    avoid: ["Twisting your torso to lift", "Shrugging the shoulder up to your ear"],
  },
  seated_cable_row: {
    name: "Seated Cable Row", equip: "Low cable + V-handle", primary: ["upperback", "lats"], secondary: ["biceps"],
    props: ["row", "vhandle"], cam: { az: 78, el: 10, target: [0, 0.6, 0.35], dist: 4.0 },
    frames: [
      { p: [0, 0.5, 0.0], r: [14, 0, 0], neck: [-10, 0, 0], arms: { t: [0.06, 0.66, 0.66], s: W, pole: [0.4, -0.2, -1], tw: 90 }, legs: { t: [0.14, 0.33, 0.8], s: W, pole: [0.2, 1, 0.3], foot: { pitch: -60, out: 0 } } },
      { p: [0, 0.5, 0.0], r: [-6, 0, 0], neck: [-4, 0, 0], arms: { t: [0.06, 0.74, 0.2], s: W, pole: [0.3, -0.3, -1], tw: 90 }, legs: { t: [0.14, 0.33, 0.8], s: W, pole: [0.2, 1, 0.3], foot: { pitch: -60, out: 0 } } },
    ],
    setup: ["Sit tall, feet on the plate, knees slightly bent", "Arms straight, chest up"],
    cues: ["Pull the handle to your stomach", "Squeeze your shoulder blades together", "Let the arms go long without rounding your back"],
    breathe: "Out on the pull, in on the return.",
    avoid: ["Rocking back and forth", "Rounding your back at the stretch"],
  },
  db_shrug: {
    name: "Dumbbell Shrugs", equip: "Dumbbells", primary: ["traps"], secondary: ["forearms"],
    props: ["db"], cam: { az: 25, el: 8, target: [0, 1.0, 0], dist: 3.9 },
    frames: [
      { legs: stand, arms: hang, shrug: 0 },
      { legs: stand, arms: hang, shrug: 0.055 },
    ], tempo: [0.7, 0.6, 1.0, 0.3],
    setup: ["Stand tall, dumbbells at your sides, palms facing in"],
    cues: ["Lift your shoulders straight up toward your ears", "Hold one second, lower slowly"],
    breathe: "Out going up, in going down.",
    avoid: ["Rolling the shoulders", "Bending the elbows"],
  },

  // ---------------------------------------------------------------- LEGS
  squat: {
    name: "Barbell Back Squat", equip: "Barbell + rack", primary: ["quads", "glutes"], secondary: ["hamstrings", "lowerback", "abs"],
    props: ["bar"], cam: { az: 62, el: 8, target: [0, 0.85, 0], dist: 4.2 },
    frames: [
      { p: [0, 0.985, 0], neck: [0, 0, 0], legs: wide, arms: { t: [0.4, 0.27, -0.12], s: C, pole: [0.4, -1, -0.5], tw: 90 } },
      { p: [0, 0.57, -0.24], r: [38, 0, 0], neck: [-28, 0, 0], legs: wide, arms: { t: [0.4, 0.27, -0.12], s: C, pole: [0.4, -1, -0.5], tw: 90 } },
    ], tempo: [1.1, 0.3, 1.6, 0.3],
    setup: ["Bar on your upper back, not your neck", "Feet shoulder-width, toes slightly out", "Brace your core like someone will poke your stomach"],
    cues: ["Sit back and down, knees follow your toes", "Go until thighs are parallel to the floor", "Drive up through the whole foot"],
    breathe: "Big breath in at the top, hold it down, breathe out near the top.",
    avoid: ["Knees caving in", "Heels lifting", "Rounding your lower back at the bottom"],
  },
  rdl: {
    name: "Romanian Deadlift", equip: "Barbell or dumbbells", primary: ["hamstrings", "glutes"], secondary: ["lowerback", "forearms"],
    props: ["bar"], cam: { az: 40, el: 14, target: [0, 0.8, 0], dist: 4.2 },
    frames: [
      { p: [0, 0.975, 0], legs: { ...stand, t: [0.13, 0.08, 0.04] }, arms: { t: [0.22, 0.85, 0.08], s: W, pole: [0.2, 0, -1], tw: 90 } },
      { p: [0, 0.92, -0.2], r: [68, 0, 0], neck: [-30, 0, 0], legs: { ...stand, t: [0.13, 0.08, 0.04] }, arms: { t: [0.22, 0.48, 0.17], s: W, pole: [0.2, 0, -1], tw: 90 } },
    ], tempo: [1.1, 0.3, 1.7, 0.3],
    setup: ["Stand tall holding the bar at your thighs", "Knees soft, not locked"],
    cues: ["Push your hips back like closing a car door with your butt", "Slide the bar down your thighs until you feel a hamstring stretch", "Squeeze glutes to stand up"],
    breathe: "In as you hinge, out as you stand.",
    avoid: ["Rounding your back", "Turning it into a squat"],
  },
  lunge: {
    name: "Dumbbell Lunge", equip: "Dumbbells", primary: ["quads", "glutes"], secondary: ["hamstrings", "calves"],
    props: ["db"], cam: { az: 72, el: 8, target: [0, 0.8, 0], dist: 4.1 },
    frames: [
      { p: [0, 0.94, -0.05], arms: hang,
        legL: { t: [0.11, 0.08, 0.36], s: W, pole: [0, 0, 1], foot: { out: 4 } }, legR: { t: [-0.11, 0.14, -0.5], s: W, pole: [0, 0, 1], foot: { pitch: 38, out: 0 } } },
      { p: [0, 0.55, -0.05], arms: hang,
        legL: { t: [0.11, 0.08, 0.36], s: W, pole: [0, 0, 1], foot: { out: 4 } }, legR: { t: [-0.11, 0.14, -0.5], s: W, pole: [0, 0, 1], foot: { pitch: 50, out: 0 } } },
    ], tempo: [1.0, 0.2, 1.3, 0.4],
    setup: ["Dumbbells at your sides, step one foot forward into a long stance"],
    cues: ["Drop your back knee straight down toward the floor", "Front knee over the middle of your foot", "Push through the front heel to come up; switch legs each set"],
    breathe: "In going down, out coming up.",
    avoid: ["Front knee caving in", "Leaning far forward"],
  },
  hip_thrust: {
    name: "Glute Bridge", equip: "Mat (add a plate on hips later)", primary: ["glutes"], secondary: ["hamstrings", "lowerback"],
    props: ["mat"], cam: { az: 78, el: 12, target: [0, 0.3, -0.1], dist: 3.4 },
    frames: [
      { p: [0, 0.12, 0.0], r: [-90, 0, 0], neck: [18, 0, 0], arms: { t: [0.27, 0.04, 0.13], s: W, pole: [0, 1, 0], tw: -90 }, legs: { t: [0.15, 0.08, 0.42], s: W, pole: [0.1, 1, 0.3] } },
      { p: [0, 0.4, -0.1], r: [-128, 0, 0], neck: [40, 0, 0], arms: { t: [0.27, 0.04, 0.12], s: W, pole: [0, 1, 0], tw: -90 }, legs: { t: [0.15, 0.08, 0.42], s: W, pole: [0.1, 1, 0.3] } },
    ], tempo: [0.9, 0.8, 1.2, 0.3],
    setup: ["Lie on your back, knees bent, feet flat hip-width apart", "Arms flat beside you"],
    cues: ["Drive through your heels and lift your hips", "Squeeze glutes hard at the top, body in a straight line knees-to-shoulders", "Lower slowly"],
    breathe: "Out as you lift, in as you lower.",
    avoid: ["Arching your lower back instead of using glutes", "Pushing through your toes"],
  },
  calf_raise: {
    name: "Standing Calf Raise", equip: "Dumbbells (or a step)", primary: ["calves"], secondary: [],
    props: ["db"], cam: { az: 70, el: 4, target: [0, 0.7, 0], dist: 3.9 },
    frames: [
      { p: [0, 0.985, 0], arms: hang, legs: stand },
      { p: [0, 1.06, 0], arms: hang, legs: { ...stand, t: [0.115, 0.16, 0.0], foot: { pitch: 34, out: 8 } } },
    ], tempo: [0.7, 0.8, 1.1, 0.4],
    setup: ["Stand tall with dumbbells at your sides"],
    cues: ["Rise as high as you can onto the balls of your feet", "Pause at the top, lower all the way down"],
    breathe: "Out going up, in going down.",
    avoid: ["Bouncing", "Bending the knees"],
  },

  // ---------------------------------------------------------------- SHOULDERS + ABS
  ohp: {
    name: "Seated Dumbbell Shoulder Press", equip: "Dumbbells + upright bench", primary: ["shoulders"], secondary: ["triceps", "traps"],
    props: ["upright", "db"], cam: { az: 28, el: 6, target: [0, 1.05, 0], dist: 4.1 },
    frames: [
      { p: [0, 0.6, 0.0], r: [-6, 0, 0], legs: { t: [0.2, 0.08, 0.48], s: W, pole: [0.3, 0.3, 1] }, arms: { t: [0.32, 0.36, 0.06], s: C, pole: [1, -1, 0], tw: 90 } },
      { p: [0, 0.6, 0.0], r: [-6, 0, 0], legs: { t: [0.2, 0.08, 0.48], s: W, pole: [0.3, 0.3, 1] }, arms: { t: [0.17, 0.83, 0.06], s: C, pole: [1, -0.4, 0], tw: 90 } },
    ],
    setup: ["Sit with your back against the pad", "Dumbbells at ear level, palms forward"],
    cues: ["Press straight up until the arms are nearly straight", "Lower back to ear level with control"],
    breathe: "Out as you press, in as you lower.",
    avoid: ["Arching your back off the pad", "Locking out hard at the top"],
  },
  lateral_raise: {
    name: "Lateral Raise", equip: "Light dumbbells", primary: ["shoulders"], secondary: ["traps"],
    props: ["db"], cam: { az: 12, el: 6, target: [0, 1.05, 0], dist: 4.2 },
    frames: [
      { legs: stand, arms: { t: [0.24, -0.35, 0.08], s: C, pole: [0.2, 0.2, -1], tw: 80, arc: true } },
      { legs: stand, arms: { t: [0.72, 0.2, 0.1], s: C, pole: [0, 0.6, -1], tw: 80, arc: true } },
    ], tempo: [1.0, 0.3, 1.6, 0.3],
    setup: ["Stand tall, light dumbbells at your sides", "Slight bend in the elbows"],
    cues: ["Raise your arms out to the sides up to shoulder height", "Lead with your elbows, pinkies slightly up", "Lower slowly"],
    breathe: "Out going up, in coming down.",
    avoid: ["Swinging the weights", "Shrugging your shoulders up"],
  },
  front_raise: {
    name: "Front Raise", equip: "Dumbbells", primary: ["shoulders"], secondary: ["chest"],
    props: ["db"], cam: { az: 62, el: 6, target: [0, 1.05, 0.1], dist: 4.2 },
    frames: [
      { legs: stand, arms: { t: [0.17, -0.35, 0.14], s: C, pole: [0.2, 0, -1], tw: 0, arc: true } },
      { legs: stand, arms: { t: [0.17, 0.25, 0.58], s: C, pole: [0.2, -0.2, -1], tw: 0, arc: true } },
    ], tempo: [1.0, 0.3, 1.5, 0.3],
    setup: ["Stand tall, dumbbells in front of your thighs, palms facing you"],
    cues: ["Raise straight in front to shoulder height", "Arms almost straight", "Lower with control"],
    breathe: "Out going up, in going down.",
    avoid: ["Leaning back", "Going above shoulder height"],
  },
  rear_fly: {
    name: "Bent-over Rear Delt Fly", equip: "Light dumbbells", primary: ["shoulders", "upperback"], secondary: ["traps"],
    props: ["db"], cam: { az: 30, el: 22, target: [0, 0.85, 0.05], dist: 4.0 },
    frames: [
      { p: [0, 0.9, -0.14], r: [68, 0, 0], neck: [-30, 0, 0], legs: { ...stand, t: [0.13, 0.08, 0.05], pole: [0.2, 0, 1] }, arms: { t: [0.14, 0.08, 0.58], s: C, pole: [1, 0, -0.4], tw: 70, arc: true } },
      { p: [0, 0.9, -0.14], r: [68, 0, 0], neck: [-30, 0, 0], legs: { ...stand, t: [0.13, 0.08, 0.05], pole: [0.2, 0, 1] }, arms: { t: [0.7, 0.2, 0.12], s: C, pole: [0, 0.3, -1], tw: 70, arc: true } },
    ], tempo: [1.0, 0.4, 1.5, 0.3],
    setup: ["Hinge forward until your chest is nearly parallel to the floor", "Dumbbells hang under your chest, palms facing in"],
    cues: ["Raise your arms out wide like wings", "Squeeze the back of your shoulders", "Lower slowly"],
    breathe: "Out going up, in going down.",
    avoid: ["Using momentum", "Pulling with your arms bent a lot"],
  },
  crunch: {
    name: "Crunch", equip: "Mat", primary: ["abs"], secondary: ["obliques"],
    props: ["mat"], cam: { az: 76, el: 14, target: [0, 0.25, 0], dist: 3.2 },
    frames: [
      { p: [0, 0.12, 0], r: [-90, 0, 0], neck: [10, 0, 0], arms: { t: [0.12, 0.4, 0.06], s: C, pole: [1, 0.2, 0] }, legs: { t: [0.15, 0.08, 0.42], s: W, pole: [0.1, 1, 0.3] } },
      { p: [0, 0.12, 0], r: [-90, 0, 0], spine: [16, 0, 0], chest: [22, 0, 0], neck: [18, 0, 0], arms: { t: [0.12, 0.4, 0.06], s: C, pole: [1, 0.2, 0] }, legs: { t: [0.15, 0.08, 0.42], s: W, pole: [0.1, 1, 0.3] } },
    ], tempo: [0.8, 0.5, 1.1, 0.3],
    setup: ["Lie on your back, knees bent, feet flat", "Fingertips lightly behind your ears"],
    cues: ["Curl your shoulders off the floor by squeezing your abs", "Lower back stays on the mat"],
    breathe: "Out as you curl up, in as you lower.",
    avoid: ["Pulling your head with your hands", "Sitting all the way up"],
  },
  leg_raise: {
    name: "Lying Leg Raise", equip: "Mat", primary: ["abs"], secondary: ["obliques"],
    props: ["mat"], cam: { az: 70, el: 16, target: [0, 0.35, -0.15], dist: 3.7 },
    frames: [
      { p: [0, 0.12, -0.2], r: [-90, 0, 0], neck: [8, 0, 0], arms: { t: [0.25, 0.04, -0.06], s: W, pole: [0, 1, 0], tw: -90 }, legs: { t: [0.09, 0.17, 0.71], s: W, pole: [0, 1, 0.1], arc: true, foot: { rel: 70 } } },
      { p: [0, 0.12, -0.2], r: [-90, 0, 0], neck: [8, 0, 0], arms: { t: [0.25, 0.04, -0.06], s: W, pole: [0, 1, 0], tw: -90 }, legs: { t: [0.09, 0.95, -0.1], s: W, pole: [0, 0.3, -1], arc: true, foot: { rel: 70 } } },
    ], tempo: [1.1, 0.3, 1.8, 0.3],
    setup: ["Lie flat, legs straight, hands under or beside your hips"],
    cues: ["Keep legs straight and lift them to vertical", "Lower slowly, stop just above the floor"],
    breathe: "Out as legs rise, in as they lower.",
    avoid: ["Lower back lifting off the mat", "Dropping the legs fast"],
  },
  plank: {
    name: "Plank", equip: "Mat", primary: ["abs"], secondary: ["shoulders", "glutes", "obliques"], hold: true,
    props: ["mat"], cam: { az: 70, el: 12, target: [0, 0.25, -0.1], dist: 3.5 },
    frames: [
      { p: [0, 0.27, 0.0], r: [81, 0, 0], neck: [-6, 0, 0], arms: { t: [0.15, 0.04, 0.76], s: W, pole: [0.2, -1, -0.2], tw: 70 }, legs: { t: [0.08, 0.16, -0.9], s: W, pole: [0, -1, 0.2], foot: { pitch: 75, out: 0 } } },
      { p: [0, 0.278, 0.0], r: [81, 0, 0], neck: [-6, 0, 0], arms: { t: [0.15, 0.04, 0.76], s: W, pole: [0.2, -1, -0.2], tw: 70 }, legs: { t: [0.08, 0.16, -0.9], s: W, pole: [0, -1, 0.2], foot: { pitch: 75, out: 0 } } },
    ], tempo: [1.6, 0.4, 1.6, 0.4],
    setup: ["Forearms on the floor, elbows under shoulders", "Up on your toes, body in a straight line"],
    cues: ["Squeeze glutes and pull your belly button in", "Look at the floor, keep breathing"],
    breathe: "Slow, steady breaths. Don't hold your breath.",
    avoid: ["Hips sagging", "Hips too high"],
  },

  // ---------------------------------------------------------------- ARMS
  bb_curl: {
    name: "Barbell Curl", equip: "Barbell or EZ bar", primary: ["biceps"], secondary: ["forearms"],
    props: ["barS"], cam: { az: 58, el: 6, target: [0, 1.0, 0.05], dist: 4.0 },
    frames: [
      { legs: stand, arms: { t: [0.2, -0.36, 0.1], s: C, pole: [0, 0, -1], tw: 0 } },
      { legs: stand, arms: { t: [0.2, -0.17, 0.29], s: C, pole: [0, 0, -1], tw: 0 } },
      { legs: stand, arms: { t: [0.2, 0.17, 0.2], s: C, pole: [0, -0.3, -1], tw: 0 } },
    ],
    setup: ["Stand tall, grip shoulder-width, palms facing forward", "Elbows pinned to your sides"],
    cues: ["Curl the bar up to your shoulders", "Squeeze the biceps at the top", "Lower all the way down slowly"],
    breathe: "Out as you curl, in as you lower.",
    avoid: ["Swinging your back", "Elbows drifting forward"],
  },
  hammer_curl: {
    name: "Hammer Curl", equip: "Dumbbells", primary: ["biceps", "forearms"], secondary: [],
    props: ["db"], cam: { az: 50, el: 6, target: [0, 1.0, 0.05], dist: 4.0 },
    frames: [
      { legs: stand, arms: { t: [0.21, -0.36, 0.06], s: C, pole: [0, 0, -1], tw: 90 } },
      { legs: stand, arms: { t: [0.21, -0.17, 0.27], s: C, pole: [0, 0, -1], tw: 90 } },
      { legs: stand, arms: { t: [0.21, 0.16, 0.18], s: C, pole: [0, -0.3, -1], tw: 90 } },
    ],
    setup: ["Dumbbells at your sides, palms facing each other (like holding hammers)"],
    cues: ["Curl up keeping the palms facing in", "Elbows stay at your sides", "Lower slowly"],
    breathe: "Out going up, in going down.",
    avoid: ["Swinging", "Rushing the way down"],
  },
  overhead_ext: {
    name: "Overhead Triceps Extension", equip: "One dumbbell", primary: ["triceps"], secondary: [],
    props: ["db2"], cam: { az: 70, el: 6, target: [0, 1.15, 0], dist: 4.2 },
    frames: [
      { legs: stand, arms: { t: [0.05, 0.22, -0.2], s: C, pole: [0.25, 1, 0.3] } },
      { legs: stand, arms: { t: [0.05, 0.86, 0.06], s: C, pole: [0.3, 0.2, 1] } },
    ],
    setup: ["Hold one dumbbell overhead with both hands under the top plate", "Elbows point to the ceiling, close to your head"],
    cues: ["Lower the dumbbell behind your head", "Only your forearms move", "Straighten the arms back up"],
    breathe: "In as you lower, out as you press up.",
    avoid: ["Elbows flaring wide", "Arching your lower back"],
  },
  kickback: {
    name: "Triceps Kickback", equip: "Dumbbells", primary: ["triceps"], secondary: [],
    props: ["db"], cam: { az: 82, el: 10, target: [0, 0.85, 0], dist: 4.0 },
    frames: [
      { p: [0, 0.9, -0.14], r: [62, 0, 0], neck: [-28, 0, 0], legs: { ...stand, t: [0.13, 0.08, 0.05], pole: [0.2, 0, 1] }, arms: { t: [0.2, -0.17, 0.27], s: C, pole: [0, -0.2, -1], tw: 80 } },
      { p: [0, 0.9, -0.14], r: [62, 0, 0], neck: [-28, 0, 0], legs: { ...stand, t: [0.13, 0.08, 0.05], pole: [0.2, 0, 1] }, arms: { t: [0.2, -0.29, 0.21], s: C, pole: [0, 0, -1], tw: 80 } },
      { p: [0, 0.9, -0.14], r: [62, 0, 0], neck: [-28, 0, 0], legs: { ...stand, t: [0.13, 0.08, 0.05], pole: [0.2, 0, 1] }, arms: { t: [0.2, -0.36, -0.1], s: C, pole: [0, 0.3, -1], tw: 80 } },
    ], tempo: [0.9, 0.4, 1.3, 0.3],
    setup: ["Hinge forward, upper arms tight to your sides and parallel to the floor"],
    cues: ["Straighten your elbows to push the dumbbells back", "Squeeze the triceps, then bend back to 90°"],
    breathe: "Out on the kick, in on the return.",
    avoid: ["Upper arm dropping", "Swinging the weight"],
  },
  bench_dip: {
    name: "Bench Dips", equip: "Flat bench", primary: ["triceps"], secondary: ["chest", "shoulders"],
    props: ["benchX"], cam: { az: 70, el: 10, target: [0, 0.6, 0], dist: 3.7 },
    frames: [
      { p: [0, 0.34, -0.12], neck: [-6, 0, 0], arms: { t: [0.19, 0.48, -0.32], s: W, pole: [0.2, 0, -1], tw: 0 }, legs: { t: [0.13, 0.1, 0.55], s: W, pole: [0, 1, 0.3], foot: { pitch: -30, out: 4 } } },
      { p: [0, 0.6, -0.15], neck: [-6, 0, 0], arms: { t: [0.19, 0.48, -0.32], s: W, pole: [0.2, 0, -1], tw: 0 }, legs: { t: [0.13, 0.1, 0.55], s: W, pole: [0, 1, 0.3], foot: { pitch: -30, out: 4 } } },
    ], tempo: [1.0, 0.3, 1.4, 0.3],
    setup: ["Hands on the edge of a bench behind you, fingers forward", "Legs out in front, heels on the floor"],
    cues: ["Bend your elbows straight back to about 90°", "Press back up through your palms"],
    breathe: "In going down, out pushing up.",
    avoid: ["Going too deep (hurts shoulders)", "Elbows flaring out"],
  },

  // ---------------------------------------------------------------- FULL BODY
  deadlift: {
    name: "Deadlift", equip: "Barbell", primary: ["hamstrings", "glutes", "lowerback"], secondary: ["upperback", "traps", "quads", "forearms"],
    props: ["bar"], cam: { az: 76, el: 8, target: [0, 0.75, 0], dist: 4.1 },
    frames: [
      { p: [0, 0.63, -0.26], r: [57, 0, 0], neck: [-35, 0, 0], legs: { ...stand, t: [0.14, 0.08, 0.02], pole: [0.3, 0, 1] }, arms: { t: [0.24, 0.225, 0.07], s: W, pole: [0.2, 0, -1], tw: 90 } },
      { p: [0, 0.975, 0], legs: { ...stand, t: [0.14, 0.08, 0.02], pole: [0.3, 0, 1] }, arms: { t: [0.24, 0.8, 0.07], s: W, pole: [0.2, 0, -1], tw: 90 } },
    ], tempo: [1.2, 0.4, 1.4, 0.6],
    setup: ["Bar over the middle of your feet", "Hinge down, grip just outside your legs", "Chest up, back flat, shoulders over the bar"],
    cues: ["Push the floor away with your legs", "Keep the bar touching your legs all the way up", "Stand tall, squeeze glutes, then lower the same way"],
    breathe: "Breathe in and brace before each rep, out at the top.",
    avoid: ["Rounding your back", "Jerking the bar off the floor"],
  },
  goblet_squat: {
    name: "Goblet Squat", equip: "One dumbbell", primary: ["quads", "glutes"], secondary: ["abs", "hamstrings"],
    props: ["db2"], db2Up: true, cam: { az: 55, el: 8, target: [0, 0.8, 0], dist: 4.1 },
    frames: [
      { p: [0, 0.985, 0], legs: wide, arms: { t: [0.05, 0.06, 0.2], s: C, pole: [0.3, -1, 0.1] } },
      { p: [0, 0.55, -0.14], r: [24, 0, 0], neck: [-18, 0, 0], legs: wide, arms: { t: [0.05, 0.06, 0.2], s: C, pole: [0.3, -1, 0.1] } },
    ], tempo: [1.0, 0.3, 1.5, 0.4],
    setup: ["Hold one dumbbell upright against your chest", "Feet a little wider than shoulders, toes out"],
    cues: ["Sit down between your knees, chest up", "Elbows go inside your knees at the bottom", "Stand up through your heels"],
    breathe: "In going down, out coming up.",
    avoid: ["Heels lifting", "Chest dropping forward"],
  },
};

// ---------------------------------------------------------------- weekly plan (Mon..Sun)
// [exercise id, sets, reps label, rest seconds]
export const PLAN = [
  { day: "Mon", title: "Chest", focus: "Chest + a little triceps", list: [["bench_press", 4, "8–10", 90], ["incline_db_press", 3, "10", 90], ["db_fly", 3, "12", 60], ["pullover", 3, "12", 60], ["pushup", 3, "max", 60]] },
  { day: "Tue", title: "Back", focus: "Lats, upper back, traps", list: [["lat_pulldown", 4, "10", 90], ["bb_row", 4, "8–10", 90], ["one_arm_row", 3, "10 each", 60], ["seated_cable_row", 3, "12", 60], ["db_shrug", 3, "15", 60]] },
  { day: "Wed", title: "Legs", focus: "Quads, hamstrings, glutes, calves", list: [["squat", 4, "8–10", 120], ["rdl", 3, "10", 90], ["lunge", 3, "10 each", 75], ["hip_thrust", 3, "12", 60], ["calf_raise", 4, "15", 45]] },
  { day: "Thu", title: "Shoulders + Abs", focus: "All three delt heads, then core", list: [["ohp", 4, "10", 90], ["lateral_raise", 3, "12–15", 60], ["front_raise", 3, "12", 60], ["rear_fly", 3, "15", 60], ["crunch", 3, "15", 45], ["leg_raise", 3, "12", 45], ["plank", 3, "30–45 s", 45]] },
  { day: "Fri", title: "Arms", focus: "Biceps, triceps, forearms", list: [["bb_curl", 4, "10", 75], ["overhead_ext", 3, "12", 75], ["hammer_curl", 3, "12", 60], ["kickback", 3, "12", 60], ["bench_dip", 3, "12", 60]] },
  { day: "Sat", title: "Full Body", focus: "Heavy compounds + core", list: [["deadlift", 4, "6–8", 120], ["goblet_squat", 3, "12", 90], ["pushup", 3, "max", 60], ["one_arm_row", 3, "10 each", 60], ["plank", 3, "45 s", 45]] },
  { day: "Sun", title: "Rest", focus: "Recover: walk 20–30 min, stretch, sleep well", list: [] },
];

export const MUSCLE_NAMES = {
  chest: "Chest", shoulders: "Shoulders", triceps: "Triceps", biceps: "Biceps", forearms: "Forearms", lats: "Lats",
  upperback: "Upper back", traps: "Traps", lowerback: "Lower back", abs: "Abs", obliques: "Obliques",
  glutes: "Glutes", quads: "Quads", hamstrings: "Hamstrings", calves: "Calves",
};

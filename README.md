# Gesture Gym

**Version 0.2.0** · difficulty levels

**Train your hands, eyes & face.** Ten webcam mini games you play in the browser with blinks, glances, expressions and finger gestures. Built with Unity 2022.3 and MediaPipe. The camera feed never leaves the player's device.

What's inside:

- **Unwind**: 1, 3 or 5-minute camera-guided desk breaks (cyclic sighing, 20-20-20 eye rest, neck, shoulder and hand release), tailored to 9 professions.
- **Night Wind-down**: a 30-night bedtime program (6-a-minute breathing, a to-do list for tomorrow, muscle release and a Moonlight Stillness challenge) with milestones, a morning sleep check-in and a sleep log.
- **Difficulty levels**: Easy (default), Medium, Hard and Expert. Pick one on the home page or on the how-to-play card before each game. Easier levels slow the whole game down and add lives (Easy: 60% speed, +2 lives; Medium: 80%, +1; Hard: the original; Expert: 120%, one life less), so the games stay relaxing.
- **The arcade**: 10 gesture games, each with an animated how-to-play card that ticks off moves as the camera sees them.
- **Arcade game feel**: a 3-2-1 countdown, combos with a multiplier of up to x5, floating score popups and callouts (PERFECT, CLOSE CALL, GOLDEN), screen shake and hit-stop on big moments, heart lives with a last-life heartbeat, and a results card with 1–3 stars, max combo, accuracy and time. Each game adds its own twists, such as golden items, timing grades, waves, near-miss bonuses and a final-10-seconds rush. "Calm visuals" in Settings tones down the shake and flashes.
- **Profile**: activity history, streaks, personal bests and leaderboards. New players are asked for their name once, before their first game or reset, so their scores appear under it on the worldwide leaderboard. Soft generated background music.
- **Live tracking panel**: the home page shows you as dots (53 face points, both hands, upper body) while the camera is on.
- **Hand mouse** (Settings): control the menus with one hand. The cursor follows the point between thumb and index finger; pinch and let go to click, pinch and move to drag or scroll. It pauses during games; Esc turns it off.
- **Talk to the developer**: rate the game, pick a topic and send a message from the Feedback button or Settings.

Wellness exercises based on published research, not medical treatment.

| # | Game | Uses | Trains |
|---|------|------|--------|
| 01 | Blink Runner | Eyes | blink control |
| 02 | Stare Down | Eyes | gaze focus |
| 03 | Face Mimic | Face | expression range |
| 04 | Finger Ninja | Hands | fingertip speed |
| 05 | Shadow Puppets | Hands | hand-shape precision |
| 06 | Telekinesis | Eyes + Hands | eye–hand coordination |
| 07 | Mouth Monster | Face | jaw and head control |
| 08 | Peek-a-Boo Heist | Face (head) | head movement, head-coupled 3D |
| 09 | Air Orchestra | Hands | two-hand independence |
| 10 | Face-Off Duel | Face + Hands | combo memory (vs CPU) |

## How tracking works

`Assets/WebGLTemplates/GestureGym/tracking.js` loads MediaPipe Tasks Vision from jsDelivr, runs Face Landmarker (with blendshapes and iris) and Hand Landmarker (2 hands) on the GPU at ~30 fps, and sends one small JSON frame per tick to Unity via `SendMessage("InputHub", "OnFrame", json)`. `InputHub.cs` turns this into blink/brow/mouth/smile events, head pose, gaze, finger states, pinch and hand poses. A small mirrored preview with landmarks shows in the corner during games.

## Hand mouse

Turn it on in **Settings → Hand mouse**. `HandMouse.cs` follows the pinch point of one tracked hand (the same pinch used to lift crates in Telekinesis) and sends real pointer events through Unity's EventSystem, so buttons highlight, text fields focus and scroll views keep their momentum:

| Gesture | Does |
|---|---|
| Move your hand | moves the cursor (it snaps onto nearby buttons) |
| Pinch and let go | click |
| Pinch, hold and move | drag: pull the page up or down to scroll, or move a slider |
| **Esc** | turn it off |

It only controls the Gesture Gym page (a web page can't move the computer's real mouse pointer) and pauses during games, which use your hands.

## Mouse & keyboard fallback

| Input | Keys |
|---|---|
| Blink / eyes closed | tap / hold **Space** |
| Smile · mouth open · brows up · kiss | **1** · **2** or **M** · **3** · **4** |
| Lean head | **Arrow keys** |
| Hide (Heist) | **H** |
| Finger / gaze | **mouse**; left button = pinch |
| Fist · palm · point | **F** · **P** · **I** |
| Raise fingers (thumb…pinky) | hold **Q W E R T** |
| Drum (Orchestra) | **Space** or right-click |
| Back to arcade | **Esc** |

## Profile, activity & leaderboard

Every reset and every game is saved in the player's browser and shown on the **Profile** page (header button, or "See your profile & leaderboard" after a game): resets done, minutes active, average tension drop (from the before/after check-ins), day streak, a 7-day chart, recent activity, personal bests and a per-game leaderboard.

The **global leaderboard** runs on a free Supabase project (Postgres). This repo is already connected: `Backend.Url` and `Backend.AnonKey` in `Assets/GestureGym/Scripts/Core/Activity.cs` hold the project URL and its **publishable** key. Both are public by design, and row-level security limits them to adding and reading scores. Every finished game submits the score with its difficulty, each difficulty has its own board, the Profile page shows the top 10 players per game and level, and the results card shows the player's world rank ("#3 worldwide"). With the URL left empty, the leaderboard falls back to the player's own best runs on that device.

## Analytics (PostHog)

Cookie-free product analytics, no video and no session recording. The project key lives in `Assets/WebGLTemplates/GestureGym/index.html` (`window.GG_ANALYTICS`, EU region). Players can switch it off in **Settings ▸ Privacy ▸ Share usage stats**.

Each player shows up in PostHog under **People** with their random player id and the **name they typed on the Profile page** (`Player AB12` until they set one; `custom_name` tells you which). Every event below is linked to that person, so you can open a player and see their games, resets and nights.

Events: `$pageview`, `loading_started`, `game_loaded`, `load_failed`, `camera_failed`, `camera`, `app_open`, `game_start`, `howto_done`, `game_over`, `reset_start`, `reset_done`, `reset_feedback`, `night_plan_open`, `night_start`, `night_done`, `sleep_checkin`, `profile_open`, `settings_open`, `share_linkedin`, `feedback_open`, `feedback_rating`, `feedback_email`.

Leave `key` empty to build without analytics. Ad blockers may block PostHog; the game works either way.

## Contact

Gesture Gym is made by **Ali Hussain**. Feedback, bug reports and game ideas are welcome: **getconnect2ali@gmail.com**. In the game, use **Feedback** on the home screen, **Talk to the developer** in the footer, **Settings ▸ Contact the developer**, or **Send feedback** on any results card. The panel lets players rate the game, pick a topic and open a pre-filled email.

## References

Gesture Gym is a wellness game, not a medical treatment, and the app itself has not been clinically tested. The exercises are based on the published research below.

**Why it matters: work, stress and sleep**

- Virtanen M. et al. (2009). *Long working hours and sleep disturbances: the Whitehall II prospective cohort study.* Sleep 32(6):737–745. Working more than 55 hours a week was linked to new sleep problems, including shorter sleep and difficulty falling asleep. [Read](https://pmc.ncbi.nlm.nih.gov/articles/PMC2690560/)
- Åkerstedt T. (2006). *Psychosocial stress and impaired sleep.* Scandinavian Journal of Work, Environment & Health 32(6):493–501. A review linking stress to poor sleep, especially worrying about the next day's demands. [Read](https://www.sjweh.fi/article/1054)
- Lanaj K., Johnson R.E., Barnes C.M. (2014). *Beginning the workday yet already depleted? Consequences of late-night smartphone use and sleep.* Organizational Behavior and Human Decision Processes 124(1):11–23. Using a smartphone for work at night hurt sleep and left employees more drained and less engaged the next day. [Read](https://econpapers.repec.org/RePEc:eee:jobhdp:v:124:y:2014:i:1:p:11-23)
- Chang A.-M., Aeschbach D., Duffy J.F., Czeisler C.A. (2015). *Evening use of light-emitting eReaders negatively affects sleep, circadian timing, and next-morning alertness.* PNAS 112(4):1232–1237. Screen light before bed delayed sleep and lowered melatonin. This is why Night Wind-down dims the screen and ends in darkness. [Read](https://pmc.ncbi.nlm.nih.gov/articles/PMC4313820/)

**What the exercises are based on**

- Balban M.Y. et al. (2023). *Brief structured respiration practices enhance mood and reduce physiological arousal.* Cell Reports Medicine 4(1):100895. A randomised trial in which 5 minutes a day of cyclic sighing (a double inhale, then a long exhale) improved mood more than mindfulness meditation. Used in Unwind and Night Wind-down. [Read](https://pmc.ncbi.nlm.nih.gov/articles/PMC9873947/)
- Zaccaro A. et al. (2018). *How breath-control can change your life: a systematic review on psycho-physiological correlates of slow breathing.* Frontiers in Human Neuroscience 12:353. Breathing slower than 10 breaths a minute is linked to calmer heart and brain activity. This is the basis for the ~6 breaths-a-minute orb. [Read](https://pmc.ncbi.nlm.nih.gov/articles/PMC6137615/)
- Scullin M.K. et al. (2018). *The effects of bedtime writing on difficulty falling asleep: a polysomnographic study comparing to-do lists and completed activity lists.* Journal of Experimental Psychology: General 147(1):139–146. People who wrote a to-do list for 5 minutes before bed fell asleep faster, which is the idea behind Worry Park. [Read](https://pmc.ncbi.nlm.nih.gov/articles/PMC5758411/)
- Simon K.C., McDevitt E.A., Ragano R., Mednick S.C. (2022). *Progressive muscle relaxation increases slow-wave sleep during a daytime nap.* Journal of Sleep Research 31(5):e13574. Tensing and then releasing muscles before sleep led to more deep sleep. Used in the body-release steps. [Read](https://pmc.ncbi.nlm.nih.gov/articles/PMC9786620/)
- Albulescu P. et al. (2022). *"Give me a break!" A systematic review and meta-analysis on the efficacy of micro-breaks for increasing well-being and performance.* PLOS ONE 17(8):e0272460. Breaks of 10 minutes or less raised energy and reduced fatigue. This is why Unwind resets last 1–5 minutes. [Read](https://pmc.ncbi.nlm.nih.gov/articles/PMC9432722/)
- Talens-Estarelles C. et al. (2023). *The effects of breaks on digital eye strain, dry eye and binocular vision: testing the 20-20-20 rule.* Contact Lens and Anterior Eye 46(2):101744. Webcam-tracked 20-20-20 breaks reduced eye-strain and dry-eye symptoms. Used in the eye-rest step. [Read](https://pubmed.ncbi.nlm.nih.gov/35963776/)

using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

namespace GestureGym
{
    /// <summary>
    /// Shared HUD, scoring, lives, results card and world helpers for every game, plus the
    /// "game feel" layer: 3-2-1 countdown, combo and multiplier, floating score popups,
    /// callouts, screen shake, hit-stop, damage flash, hearts and an ambient background.
    /// </summary>
    public abstract class GameBase : MonoBehaviour
    {
        protected GameInfo Info;
        protected int Index;
        protected InputHub In { get { return InputHub.I; } }
        protected Camera Cam { get { return App.I.Cam; } }
        protected Transform World;
        protected RectTransform Layer;   // full-screen UI layer under the HUD, for UI-based games
        protected RectTransform HudRoot;
        protected int Score;
        protected int Lives = 3;
        protected bool Over;
        protected static readonly Color Gold = UIKit.Hex("#FFD166");

        protected virtual string[] Hints { get { return new string[0]; } }
        protected virtual bool ShowHandCursor { get { return false; } }
        protected virtual bool UsesLives { get { return true; } }
        /// <summary>Turn off for games that drive the camera themselves.</summary>
        protected virtual bool CanShake { get { return true; } }
        protected virtual bool Ambient { get { return true; } }
        /// <summary>Scores needed for 1, 2 and 3 stars on the results card.</summary>
        protected virtual int[] StarScores { get { return new[] { 10, 25, 50 }; } }

        // ---- game feel state ----
        protected int Combo, MaxCombo, Hits, Misses;
        /// <summary>x1, then +1 for every 5 hits in a row, up to x5.</summary>
        protected int Mult { get { return Mathf.Min(5, 1 + Combo / 5); } }
        /// <summary>Time scale the game wants outside hit-stops (Finger Ninja's slow-mo changes it).</summary>
        protected float BaseTimeScale = 1f;
        /// <summary>Seconds of real play (not counting pauses and the countdown).</summary>
        protected float PlayTime;

        Text scoreT, bestT, livesT, comboT, multT, announceT, countT;
        RectTransform comboBox;
        Image flashImg, vignetteImg, multPill;
        readonly List<Image> hearts = new List<Image>();
        float shakeT, shakeDur, shakeAmp, stopT, flashA, vigA, comboPunch, scorePunch, announceAt = -9f, announceDur = 1.3f, announceSize = 1f;
        float countdown = -1f, countPunch, heartbeatIn, glowPulse;
        Color flashCol = Color.white;
        Vector3 camBase; bool camStored;
        float shownScore; int heartsShown;
        bool started;
        class Pop { public RectTransform rt; public Text t; public float life, max; public Vector2 from; }
        readonly List<Pop> pops = new List<Pop>();
        class Mote { public Transform t; public float speed, phase; }
        readonly List<Mote> motes = new List<Mote>();
        SpriteRenderer glow;

        GameObject overPanel, rotateHint;
        SpriteRenderer[] cursors;
        Fx fx;
        float startTime;
        bool howTo;
        float scaleBeforeHowTo = 1f;
        /// <summary>True while the How-to card or the 3-2-1 countdown is showing; the game waits.</summary>
        protected bool Paused { get { return howTo || countdown > 0f; } }

        protected float HalfH { get { return Cam.orthographicSize; } }
        protected float HalfW { get { return Cam.orthographicSize * Cam.aspect; } }
        protected int Best { get { return PlayerPrefs.GetInt("best_" + Index, 0); } }

        public void Begin(GameInfo info, int index)
        {
            Info = info; Index = index;
            World = new GameObject("World").transform;
            World.SetParent(transform, false);
            fx = gameObject.AddComponent<Fx>();
            startTime = Time.unscaledTime;
            BuildHud();
            if (ShowHandCursor)
            {
                cursors = new SpriteRenderer[2];
                for (int i = 0; i < 2; i++) cursors[i] = Spr("Cursor", UIKit.Circle, UIKit.Sky, Vector2.zero, Vector2.one * 0.35f, 60);
            }
            Setup();
            baseLives = Lives;
            if (Ambient) BuildAmbient();
            ApplyDifficulty();
            camBase = Cam.transform.position; camStored = true;
            ShowHowTo(true);
        }

        /// <summary>Animated "How to play" card. Opens at the start of every game and from the ? button.</summary>
        protected void ShowHowTo(bool autoStart)
        {
            if (Over || howTo) return;
            howTo = true;
            scaleBeforeHowTo = Time.timeScale > 0f ? Time.timeScale : 1f;
            Time.timeScale = 0f;
            var keys = new List<string>();
            foreach (var h in Hints)
                if (h.StartsWith("Keys") || h.StartsWith("Mouse") || h.StartsWith("No camera"))
                    keys.Add(h.Replace("No camera: ", "").Replace("Keys: ", "keys ").Replace("Keys ", "keys "));
            var p = HowToPanel.Show(HudRoot, Info, Index, keys.Count > 0 ? string.Join(" · ", keys.ToArray()) : "use the keyboard and mouse.", autoStart, () =>
            {
                howTo = false;
                Time.timeScale = scaleBeforeHowTo;
                if (!started) { started = true; ApplyDifficulty(); StartCountdown(); }   // the level may have changed on the card
            });
            p.transform.SetAsLastSibling();
        }

        protected abstract void Setup();
        protected abstract void Tick(float dt);
        protected virtual void Cleanup() { }

        void Update()
        {
            float ud = Time.unscaledDeltaTime;
            if (cursors != null)
            {
                for (int i = 0; i < 2; i++)
                {
                    var h = i < In.Hands.Count ? In.Hands[i] : null;
                    cursors[i].enabled = h != null;
                    if (h == null) continue;
                    cursors[i].transform.localPosition = VP(h.Tip);
                    cursors[i].color = h.Pinch ? UIKit.Lime : UIKit.Sky;
                }
            }
            bool portrait = UIKit.Portrait;
            if (rotateHint != null && rotateHint.activeSelf != portrait) { rotateHint.SetActive(portrait); rotateHint.transform.SetAsLastSibling(); }

            if (stopT > 0f)
            {
                stopT -= ud;
                if (stopT <= 0f && !howTo) Time.timeScale = BaseTimeScale;
            }
            if (countdown > 0f && !howTo) UpdateCountdown(ud);
            // difficulty: every game runs on game time, so this one multiplier sets the pace everywhere
            if (!howTo && stopT <= 0f && !Over) Time.timeScale = BaseTimeScale * Difficulty.Pace;
            if (!Over && !portrait && !Paused) { PlayTime += Time.deltaTime; Tick(Time.deltaTime); }
            Feel(ud);
        }

        void LateUpdate()
        {
            if (!CanShake || !camStored || Cam == null) return;
            if (shakeT > 0f)
            {
                shakeT -= Time.unscaledDeltaTime;
                float k = Mathf.Clamp01(shakeT / Mathf.Max(0.01f, shakeDur));
                Cam.transform.position = camBase + (Vector3)(Random.insideUnitCircle * shakeAmp * k * k);
                if (shakeT <= 0f) Cam.transform.position = camBase;
            }
        }

        void OnDestroy()
        {
            Cleanup();
            Time.timeScale = 1f;
            if (camStored && CanShake && Cam != null) Cam.transform.position = camBase;
        }

        // =====================================================================
        // scoring
        // =====================================================================
        /// <summary>Plain score without combo (bonuses, time rewards).</summary>
        protected void AddScore(int n, bool sound = true)
        {
            Score += n;
            scorePunch = 1f;
            if (sound) App.I.Sfx.Good();
        }

        /// <summary>A successful action at a World-local position: builds the combo, multiplies the points and shows a popup.</summary>
        protected int Hit(Vector2 worldPos, int basePts = 1, Color? color = null, string word = null, bool sound = true)
        {
            Vector2 lp;
            WorldToLayer(worldPos, out lp);
            return HitAt(lp, basePts, color, word, sound);
        }

        /// <summary>Same as Hit for UI games; pos is relative to the screen centre in canvas units.</summary>
        protected int HitUI(Vector2 layerPos, int basePts = 1, Color? color = null, string word = null, bool sound = true)
        {
            return HitAt(layerPos, basePts, color, word, sound);
        }

        /// <summary>Same as Hit for a screen-space position (3D games).</summary>
        protected int HitScreen(Vector3 screenPos, int basePts = 1, Color? color = null, string word = null, bool sound = true)
        {
            Vector2 lp;
            RectTransformUtility.ScreenPointToLocalPointInRectangle(Layer, screenPos, UICam, out lp);
            return HitAt(lp, basePts, color, word, sound);
        }

        int HitAt(Vector2 lp, int basePts, Color? color, string word, bool sound)
        {
            if (Over) return 0;
            int multBefore = Mult;
            Combo++; Hits++;
            if (Combo > MaxCombo) MaxCombo = Combo;
            int pts = basePts * Mult;
            Score += pts;
            scorePunch = 1f; comboPunch = 1f; glowPulse = 1f;
            Color c = color ?? Info.Color;
            PopText(lp, (word != null ? word + "\n" : "") + "+" + pts, c, word != null ? 44 : 40);
            if (sound) App.I.Sfx.Tone(Juice.Ladder[Mathf.Min(Combo - 1, Juice.Ladder.Length - 1)], 0.11f, 0.3f);

            if (Mult > multBefore)
            {
                string[] words = { "", "", "NICE!", "GREAT!", "AWESOME!", "AMAZING!" };
                Announce(words[Mult] + "   x" + Mult, Mult >= 5 ? Gold : UIKit.Lime, 1f);
                Arp(new[] { 784f, 988f, 1175f, 1568f }, 0.07f);
                Flash(Color.white, 0.12f);
            }
            else if (Combo == 30 || Combo == 50 || (Combo > 50 && Combo % 25 == 0))
            {
                Announce(Combo == 30 ? "UNSTOPPABLE!" : Combo == 50 ? "LEGENDARY!" : "ON FIRE!", Gold, 1.1f);
                Arp(new[] { 1046.5f, 1318.5f, 1568f, 2093f }, 0.07f);
                Flash(Gold, 0.18f);
            }
            return pts;
        }

        /// <summary>A missed chance that doesn't cost a life (timed games): breaks the combo.</summary>
        protected void Miss(Vector2? worldPos = null, string word = "MISS")
        {
            if (Over) return;
            Misses++;
            if (worldPos.HasValue && word != null) { Vector2 lp; WorldToLayer(worldPos.Value, out lp); PopText(lp, word, UIKit.Muted, 28); }
            BreakCombo();
        }

        /// <summary>Ends the combo without counting a miss (e.g. a long pause).</summary>
        protected void BreakCombo()
        {
            if (Combo >= 5) { Announce("COMBO LOST", UIKit.Muted, 0.7f); App.I.Sfx.Tone(330, 0.15f, 0.25f); }
            Combo = 0;
        }

        protected void Hurt()
        {
            if (Over) return;
            Lives--;
            Misses++;
            BreakCombo();
            App.I.Sfx.Bad();
            Shake(0.28f, 0.35f);
            vigA = 0.75f;
            HitStop(0.07f);
            if (Lives <= 0) End();
        }

        protected void End(string title = null)
        {
            if (Over) return;
            Over = true;
            BaseTimeScale = 1f; stopT = 0f;
            Time.timeScale = 1f;
            int prevBest = Best;
            bool record = Score > prevBest;
            if (record) { PlayerPrefs.SetInt("best_" + Index, Score); PlayerPrefs.Save(); }
            bestT.text = Best.ToString();
            Activity.LogGame(Index, Score, Time.unscaledTime - startTime);
            StartCoroutine(EndSequence(title ?? "Game over", record, prevBest));
        }

        IEnumerator EndSequence(string title, bool record, int prevBest)
        {
            bool lost = title == "Game over" || title == "Defeated";
            Announce(title.ToUpper(), lost ? UIKit.Coral : UIKit.Lime, 1.5f);
            Shake(lost ? 0.35f : 0.15f, 0.5f);
            if (lost) Arp(new[] { 392f, 330f, 262f, 196f }, 0.12f);
            else Arp(new[] { 523f, 659f, 784f, 1046f, 1318f }, 0.08f);
            yield return new WaitForSecondsRealtime(1.2f);
            ShowOver(title, record, prevBest);
        }

        // =====================================================================
        // feel helpers games can call
        // =====================================================================
        protected void Shake(float amp = 0.15f, float dur = 0.25f)
        {
            if (Settings.CalmVisuals) amp *= 0.3f;   // "calm visuals" in Settings tones it down
            float current = shakeT > 0f ? shakeAmp * shakeT / Mathf.Max(0.01f, shakeDur) : 0f;
            if (amp < current) return;
            shakeAmp = amp; shakeDur = dur; shakeT = dur;
        }

        /// <summary>Freeze the action for a split second so a big moment lands.</summary>
        protected void HitStop(float seconds = 0.05f)
        {
            if (Over || howTo) return;
            stopT = Mathf.Max(stopT, seconds);
            Time.timeScale = 0.05f;
        }

        protected void Flash(Color c, float alpha = 0.2f) { if (Settings.CalmVisuals) alpha *= 0.4f; flashCol = c; flashA = Mathf.Max(flashA, alpha); }

        /// <summary>Big centred callout that pops in and fades.</summary>
        protected void Announce(string text, Color c, float size = 1f)
        {
            announceT.text = text; announceT.color = c;
            announceAt = Time.unscaledTime; announceSize = size;
            announceDur = 1.1f + size * 0.3f;
        }

        /// <summary>Floating text that rises and fades; pos relative to the screen centre.</summary>
        protected void PopText(Vector2 layerPos, string text, Color c, int size = 32)
        {
            var t = Juice.Outlined(UIKit.Label(Layer, text, size, c, FontStyle.Bold, TextAnchor.MiddleCenter));
            t.rectTransform.PlaceC(layerPos.x, layerPos.y, 420, size * 2.6f);
            t.lineSpacing = 0.85f;
            pops.Add(new Pop { rt = t.rectTransform, t = t, max = 0.95f, from = layerPos });
        }

        protected void PopWorld(Vector2 worldPos, string text, Color c, int size = 32)
        {
            Vector2 lp; WorldToLayer(worldPos, out lp); PopText(lp, text, c, size);
        }

        /// <summary>Quick rising arpeggio (or falling, if the notes go down).</summary>
        protected void Arp(float[] notes, float gap) { StartCoroutine(ArpRoutine(notes, gap)); }

        IEnumerator ArpRoutine(float[] notes, float gap)
        {
            foreach (var f in notes) { App.I.Sfx.Tone(f, 0.14f, 0.28f); yield return new WaitForSecondsRealtime(gap); }
        }

        protected bool WorldToLayer(Vector2 worldLocal, out Vector2 lp)
        {
            Vector3 sp = Cam.WorldToScreenPoint(World.TransformPoint(worldLocal));
            return RectTransformUtility.ScreenPointToLocalPointInRectangle(Layer, sp, UICam, out lp);
        }

        /// <summary>The camera the HUD canvas renders with (null for overlay canvases).</summary>
        Camera UICam
        {
            get
            {
                var c = HudRoot != null ? HudRoot.GetComponent<Canvas>() : null;
                return c == null || c.renderMode == RenderMode.ScreenSpaceOverlay ? null : c.worldCamera;
            }
        }

        // ---------- particles ----------
        /// <summary>World-space burst of particles + shockwave at a World-local position.</summary>
        protected void Burst(Vector2 pos, Color c, int n = 18, float speed = 6f, float size = 0.22f, bool ring = true)
        {
            fx.Burst(World, pos, c, n, speed, size, ring);
        }

        /// <summary>UI burst on the game layer; pos is relative to the screen centre in canvas units.</summary>
        protected void UIBurst(Vector2 pos, Color c, int n = 22)
        {
            fx.UIBurst(Layer, pos, c, n);
        }

        protected void UIBurstAtScreen(Vector3 screenPos, Color c, int n = 22)
        {
            Vector2 lp;
            if (RectTransformUtility.ScreenPointToLocalPointInRectangle(Layer, screenPos, UICam, out lp)) fx.UIBurst(Layer, lp, c, n);
        }

        // =====================================================================
        // per-frame feel
        // =====================================================================
        void StartCountdown()
        {
            countdown = 3f;
            CountBeat(3);
        }

        void CountBeat(int n)
        {
            countT.text = n.ToString();
            countPunch = 1f;
            App.I.Sfx.Tone(n == 0 ? 1046.5f : 523.3f, n == 0 ? 0.3f : 0.12f, 0.35f);
        }

        void UpdateCountdown(float ud)
        {
            int before = Mathf.CeilToInt(countdown);
            countdown -= ud;
            int after = Mathf.CeilToInt(countdown);
            if (countdown <= 0f)
            {
                countT.text = "";
                Announce("GO!", UIKit.Lime, 1.4f);
                App.I.Sfx.Tone(1046.5f, 0.3f, 0.35f);
                Flash(Info.Color, 0.12f);
            }
            else if (after != before) CountBeat(after);
        }

        void Feel(float ud)
        {
            // score ticks up and punches
            if (shownScore != Score)
            {
                float step = Mathf.Max(20f, Mathf.Abs(Score - shownScore) * 8f) * ud;
                shownScore = Mathf.MoveTowards(shownScore, Score, step);
            }
            scoreT.text = Mathf.RoundToInt(shownScore).ToString();
            scorePunch = Mathf.MoveTowards(scorePunch, 0f, ud * 4f);
            scoreT.rectTransform.localScale = Vector3.one * (1f + 0.28f * scorePunch);
            if (livesT != null) livesT.text = Mathf.Max(0, Lives).ToString();

            // combo widget
            comboPunch = Mathf.MoveTowards(comboPunch, 0f, ud * 4f);
            bool showCombo = Combo >= 2;
            comboBox.gameObject.SetActive(showCombo);
            if (showCombo)
            {
                comboT.text = Combo + " COMBO";
                multT.text = "x" + Mult;
                Color mc = Mult >= 5 ? Gold : Mult >= 3 ? UIKit.Coral : UIKit.Lime;
                multPill.color = mc;
                comboBox.localScale = Vector3.one * (1f + 0.18f * comboPunch);
            }

            // callout
            float at = Time.unscaledTime - announceAt;
            if (at < announceDur)
            {
                float s = at < 0.18f ? Mathf.Lerp(2.2f, 1f, Juice.EaseOutBack(at / 0.18f)) : 1f + (at - 0.18f) * 0.05f;
                announceT.rectTransform.localScale = Vector3.one * s * announceSize;
                float a = at > announceDur - 0.35f ? (announceDur - at) / 0.35f : 1f;
                announceT.color = UIKit.A(announceT.color, a);
            }
            else if (announceT.text.Length > 0) announceT.text = "";

            // countdown digit
            countPunch = Mathf.MoveTowards(countPunch, 0f, ud * 2.2f);
            countT.rectTransform.localScale = Vector3.one * (1f + 0.8f * countPunch * countPunch);
            countT.color = UIKit.A(Info.Color, 0.35f + 0.65f * countPunch);

            // popups
            for (int i = pops.Count - 1; i >= 0; i--)
            {
                var p = pops[i];
                if (p.rt == null) { pops.RemoveAt(i); continue; }
                p.life += ud;
                float k = p.life / p.max;
                float sc = p.life < 0.12f ? Mathf.Lerp(1.6f, 1f, p.life / 0.12f) : 1f;
                p.rt.localScale = Vector3.one * sc;
                p.rt.anchoredPosition = p.from + Vector2.up * (95f * (1f - (1f - k) * (1f - k)));
                p.t.color = UIKit.A(p.t.color, k > 0.6f ? (1f - k) / 0.4f : 1f);
                if (k >= 1f) { Destroy(p.rt.gameObject); pops.RemoveAt(i); }
            }

            // flash + damage vignette (+ heartbeat on the last life)
            flashA = Mathf.MoveTowards(flashA, 0f, ud * 1.6f);
            flashImg.color = UIKit.A(flashCol, flashA);
            vigA = Mathf.MoveTowards(vigA, 0f, ud * 1.4f);
            float danger = 0f;
            if (UsesLives && Lives == 1 && !Over && !Paused)
            {
                danger = 0.22f + 0.12f * Mathf.Sin(Time.unscaledTime * 6.5f);
                heartbeatIn -= ud;
                if (heartbeatIn <= 0f) { heartbeatIn = 0.95f; App.I.Sfx.Tone(65f, 0.12f, 0.35f); }
            }
            vignetteImg.color = UIKit.A(UIKit.Coral, Mathf.Max(vigA, danger));

            // hearts
            if (hearts.Count > 0)
            {
                int alive = Mathf.Max(0, Lives);
                for (int i = 0; i < hearts.Count; i++)
                {
                    bool on = i < alive;
                    var h = hearts[i];
                    float beat = on && alive == 1 ? 1f + 0.18f * Mathf.Max(0f, Mathf.Sin(Time.unscaledTime * 6.5f)) : 1f;
                    float target = on ? beat : 0.6f;
                    h.rectTransform.localScale = Vector3.one * Mathf.MoveTowards(h.rectTransform.localScale.x, target, ud * 4f);
                    h.color = on ? UIKit.Coral : UIKit.Line2;
                }
                if (alive < heartsShown && heartsShown - 1 < hearts.Count)
                {
                    var lost = hearts[heartsShown - 1];
                    lost.rectTransform.localScale = Vector3.one * 1.8f;
                    fx.UIBurst(HudRoot, ((Vector2)lost.rectTransform.position - (Vector2)HudRoot.position) / Mathf.Max(0.01f, HudRoot.lossyScale.x), UIKit.Coral, 12, 380f, 10f, false);
                }
                heartsShown = alive;
            }

            // ambient background
            if (glow != null)
            {
                glowPulse = Mathf.MoveTowards(glowPulse, 0f, ud * 2f);
                float heat = Mathf.Clamp01(Combo / 20f);
                glow.color = UIKit.A(Color.Lerp(Info.Color, Gold, heat * 0.6f), 0.035f + heat * 0.05f + glowPulse * 0.04f);
                glow.transform.localScale = Vector3.one * HalfH * (2.8f + 0.15f * Mathf.Sin(Time.unscaledTime * 0.7f) + glowPulse * 0.2f);
            }
            float drift = 1f + Mathf.Clamp01(Combo / 20f) * 2f;
            foreach (var m in motes)
            {
                var p = m.t.localPosition;
                p.y += m.speed * drift * ud;
                p.x += Mathf.Sin(Time.unscaledTime * 0.6f + m.phase) * 0.12f * ud;
                if (p.y > HalfH + 0.5f) { p.y = -HalfH - 0.5f; p.x = Random.Range(-HalfW, HalfW); }
                m.t.localPosition = p;
            }
        }

        void BuildAmbient()
        {
            var amb = new GameObject("Ambient").transform;
            amb.SetParent(transform, false);
            glow = Spr("Glow", UIKit.Circle, UIKit.A(Info.Color, 0.04f), Vector2.zero, Vector2.one * HalfH * 2.8f, -30, amb);
            for (int i = 0; i < 34; i++)
            {
                float s = Random.Range(0.04f, 0.13f);
                var sr = Spr("Mote", UIKit.Circle, UIKit.A(Color.Lerp(Info.Color, UIKit.Text, Random.value * 0.5f), Random.Range(0.05f, 0.2f)),
                    new Vector2(Random.Range(-HalfW, HalfW), Random.Range(-HalfH, HalfH)), Vector2.one * s, -20, amb);
                motes.Add(new Mote { t = sr.transform, speed = Random.Range(0.08f, 0.35f), phase = Random.value * 6f });
            }
        }

        int baseLives = 3;

        /// <summary>Lives for the chosen difficulty (easier levels add hearts, Expert takes one away).</summary>
        void ApplyDifficulty()
        {
            if (UsesLives) Lives = Mathf.Clamp(baseLives + Difficulty.ExtraLives, 1, Mathf.Max(5, baseLives));
            foreach (var h in hearts) if (h != null) Destroy(h.gameObject);
            hearts.Clear();
            BuildHearts();
        }

        void BuildHearts()
        {
            if (livesT == null) return;
            var box = livesT.transform.parent;
            livesT.gameObject.SetActive(false);
            int n = Mathf.Clamp(Lives, 1, 5);
            float size = n > 3 ? 20f : 26f, gap = n > 3 ? 24f : 34f;
            for (int i = 0; i < n; i++)
            {
                var d = UIKit.Dot(box, UIKit.Coral, "Heart");
                d.rectTransform.anchorMin = d.rectTransform.anchorMax = new Vector2(0, 1);
                d.rectTransform.pivot = new Vector2(0.5f, 0.5f);
                d.rectTransform.anchoredPosition = new Vector2(18 + size / 2f + i * gap, -52);
                d.rectTransform.sizeDelta = Vector2.one * size;
                hearts.Add(d);
            }
            heartsShown = n;
        }

        // ---------- world helpers ----------
        protected Vector2 VP(Vector2 vp) { return new Vector2((vp.x - 0.5f) * 2f * HalfW, (vp.y - 0.5f) * 2f * HalfH); }

        protected SpriteRenderer Spr(string name, Sprite s, Color c, Vector2 pos, Vector2 size, int order = 0, Transform parent = null)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent != null ? parent : World, false);
            go.transform.localPosition = pos;
            go.transform.localScale = new Vector3(size.x, size.y, 1f);
            var sr = go.AddComponent<SpriteRenderer>();
            sr.sprite = s; sr.color = c; sr.sortingOrder = order;
            return sr;
        }

        protected Transform Empty(string name, Vector2 pos, Transform parent = null)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent != null ? parent : World, false);
            go.transform.localPosition = pos;
            return go.transform;
        }

        protected static Rect RectOf(Transform t, float shrink = 0.85f)
        {
            Vector3 p = t.position, s = t.lossyScale * shrink;
            return new Rect(p.x - s.x * 0.5f, p.y - s.y * 0.5f, s.x, s.y);
        }

        protected static float DistToSegment(Vector2 p, Vector2 a, Vector2 b)
        {
            Vector2 ab = b - a;
            float t = ab.sqrMagnitude < 1e-6f ? 0f : Mathf.Clamp01(Vector2.Dot(p - a, ab) / ab.sqrMagnitude);
            return Vector2.Distance(p, a + ab * t);
        }

        // =====================================================================
        // HUD
        // =====================================================================
        void BuildHud()
        {
            var canvas = UIKit.MakeCanvas("HUD", 10);
            canvas.transform.SetParent(transform, false);
            HudRoot = (RectTransform)canvas.transform;
            Layer = UIKit.Node(HudRoot, "GameLayer").Stretch();

            // full-screen flash and damage vignette sit over the game but under the HUD
            flashImg = UIKit.Box(HudRoot, UIKit.A(Color.white, 0f), 0, "Flash");
            flashImg.rectTransform.Stretch();
            vignetteImg = UIKit.Box(HudRoot, UIKit.A(UIKit.Coral, 0f), 0, "Vignette");
            vignetteImg.sprite = Juice.Vignette;
            vignetteImg.rectTransform.Stretch();

            var back = UIKit.Btn(HudRoot, "<", UIKit.Card, UIKit.Text, 34, () => App.I.ShowMenu(), 16, UIKit.Line2);
            back.Rt().Place(32, 28, 64, 64);

            int num = Index + 1;
            UIKit.Label(HudRoot, (num < 10 ? "0" : "") + num + "  ·  " + Info.TagText.ToUpper() + " WORKOUT", 16, Info.Color, FontStyle.Bold).rectTransform.Place(116, 30, 700, 24);
            UIKit.Label(HudRoot, Info.Name, 36, UIKit.Text, FontStyle.Bold).rectTransform.Place(116, 54, 900, 44);

            // combo: "x3" pill + "12 COMBO", under the title
            comboBox = UIKit.Node(HudRoot, "Combo");
            comboBox.anchorMin = comboBox.anchorMax = new Vector2(0, 1);
            comboBox.pivot = new Vector2(0, 0.5f);
            comboBox.anchoredPosition = new Vector2(116, -128);
            comboBox.sizeDelta = new Vector2(320, 44);
            multPill = UIKit.Box(comboBox, UIKit.Lime, 999, "Mult");
            multPill.rectTransform.Place(0, 0, 64, 44);
            multT = UIKit.Label(multPill.transform, "x1", 24, UIKit.Bg, FontStyle.Bold, TextAnchor.MiddleCenter);
            multT.rectTransform.Stretch();
            comboT = Juice.Outlined(UIKit.Label(comboBox, "", 24, UIKit.Text, FontStyle.Bold, TextAnchor.MiddleLeft));
            comboT.rectTransform.Place(76, 0, 260, 44);
            comboBox.gameObject.SetActive(false);

            float right = 32;
            scoreT = StatBox("Score", UIKit.Text, ref right);
            bestT = StatBox("Best", UIKit.Lime, ref right);
            bestT.text = Best.ToString();
            if (UsesLives) livesT = StatBox("Lives", UIKit.Coral, ref right);
            UIKit.Btn(HudRoot, "?", UIKit.Card, UIKit.Text, 30, () => ShowHowTo(false), 16, UIKit.Line2).Rt().PlaceTR(right, 34, 64, 64);

            float x = 32;
            foreach (var h in Hints)
            {
                float w = h.Length * 10.5f + 44f;
                var chip = UIKit.BorderBox(HudRoot, UIKit.Card, UIKit.Line, 999, 0, 0, w, 48, "Hint");
                chip.transform.parent.Rt().PlaceBL(x, 28, w, 48);
                var t = UIKit.Label(chip.transform, h, 18, UIKit.Soft, FontStyle.Normal, TextAnchor.MiddleCenter);
                t.rectTransform.Stretch();
                x += w + 10;
            }

            announceT = Juice.Outlined(UIKit.Label(HudRoot, "", 64, UIKit.Lime, FontStyle.Bold, TextAnchor.MiddleCenter), 3f);
            announceT.rectTransform.PlaceC(0, 150, 1400, 110);
            countT = Juice.Outlined(UIKit.Label(HudRoot, "", 180, Info.Color, FontStyle.Bold, TextAnchor.MiddleCenter), 4f);
            countT.rectTransform.PlaceC(0, 0, 400, 260);

            // phones held upright: the arcade is landscape, ask to rotate (the game waits)
            var rh = UIKit.Box(HudRoot, UIKit.A(UIKit.Bg, 0.94f), 0, "RotateHint");
            rh.raycastTarget = true;
            rh.rectTransform.Stretch();
            UIKit.Label(rh.transform, "Turn your phone sideways", 40, UIKit.Text, FontStyle.Bold, TextAnchor.MiddleCenter).rectTransform.PlaceC(0, 40, 700, 60);
            UIKit.Label(rh.transform, "The arcade games are made for landscape. Unwind works either way.", 22, UIKit.Soft, FontStyle.Normal, TextAnchor.MiddleCenter).rectTransform.PlaceC(0, -30, 640, 80);
            UIKit.Btn(rh.transform, "Back", UIKit.Card, UIKit.Text, 20, () => App.I.ShowMenu(), 999, UIKit.Line2).Rt().PlaceC(0, -130, 180, 56);
            rotateHint = rh.gameObject;
            rotateHint.SetActive(false);
        }

        Text StatBox(string label, Color valueColor, ref float right)
        {
            var box = UIKit.BorderBox(HudRoot, UIKit.Card, UIKit.Line, 18, 0, 0, 150, 80, label);
            box.transform.parent.Rt().PlaceTR(right, 26, 150, 80);
            UIKit.Label(box.transform, label, 15, UIKit.Muted).rectTransform.Place(18, 10, 120, 20);
            var v = UIKit.Label(box.transform, "0", 32, valueColor, FontStyle.Bold);
            v.rectTransform.Place(18, 30, 130, 44);
            right += 162;
            return v;
        }

        // =====================================================================
        // results card
        // =====================================================================
        int StarsFor(int score)
        {
            var s = StarScores;
            return score >= s[2] ? 3 : score >= s[1] ? 2 : score >= s[0] ? 1 : 0;
        }

        void ShowOver(string title, bool record, int prevBest)
        {
            const float CW = 680, CH = 640;
            var root = UIKit.Box(HudRoot, UIKit.A(UIKit.Bg, 0.86f), 0, "GameOver");
            root.raycastTarget = true;
            root.rectTransform.Stretch();
            overPanel = root.gameObject;
            var card = UIKit.BorderBox(root.transform, UIKit.Card, UIKit.Line2, 28, 0, 0, CW, CH);
            var cardRt = card.transform.parent.Rt();
            cardRt.PlaceC(0, 0, CW, CH);
            var t = card.transform;

            int stars = StarsFor(Score);
            string[] ranks = { "Warm-up done", "Good workout", "Great form", "Gesture master" };
            UIKit.Label(t, title, 42, UIKit.Text, FontStyle.Bold, TextAnchor.UpperCenter).rectTransform.Place(0, 30, CW, 54);
            var rankT = UIKit.Label(t, ranks[stars].ToUpper(), 17, stars == 3 ? Gold : Info.Color, FontStyle.Bold, TextAnchor.UpperCenter);
            rankT.rectTransform.Place(0, 88, CW, 24);

            var starImgs = new Image[3];
            for (int i = 0; i < 3; i++)
            {
                var st = UIKit.Box(t, UIKit.Line2, 0, "Star");
                st.sprite = Juice.Star;
                st.rectTransform.PlaceC(0, 0, i == 1 ? 96 : 78, i == 1 ? 96 : 78);
                st.rectTransform.anchorMin = st.rectTransform.anchorMax = new Vector2(0.5f, 1f);
                st.rectTransform.anchoredPosition = new Vector2((i - 1) * 104f, i == 1 ? -170f : -180f);
                starImgs[i] = st;
            }

            var scoreBig = UIKit.Label(t, "0", 76, Info.Color, FontStyle.Bold, TextAnchor.UpperCenter);
            scoreBig.rectTransform.Place(0, 232, CW, 88);
            var bestLine = UIKit.Label(t, "Best  " + Mathf.Max(prevBest, Score), 19, UIKit.Soft, FontStyle.Normal, TextAnchor.UpperCenter);
            bestLine.rectTransform.Place(0, 322, CW, 26);
            Image ribbon = null;
            if (record)
            {
                ribbon = UIKit.Box(t, Gold, 999, "Ribbon");
                ribbon.rectTransform.Place(CW / 2f - 150, 318, 300, 36);
                UIKit.Label(ribbon.transform, prevBest > 0 ? "NEW PERSONAL BEST!" : "FIRST SCORE SAVED!", 18, UIKit.Bg, FontStyle.Bold, TextAnchor.MiddleCenter).rectTransform.Stretch();
                ribbon.gameObject.SetActive(false);
                bestLine.gameObject.SetActive(false);
            }

            // stats row
            int tries = Hits + Misses;
            string[] labels = { "Max combo", "Accuracy", "Time" };
            string[] values =
            {
                MaxCombo.ToString(),
                tries > 0 ? Mathf.RoundToInt(100f * Hits / tries) + "%" : "–",
                Mathf.FloorToInt(PlayTime / 60f) + ":" + Mathf.FloorToInt(PlayTime % 60f).ToString("00")
            };
            float sw = (CW - 80 - 24) / 3f;
            for (int i = 0; i < 3; i++)
            {
                var b = UIKit.BorderBox(t, UIKit.Bg, UIKit.Line, 16, 40 + i * (sw + 12), 372, sw, 76, "Stat");
                UIKit.Label(b.transform, labels[i], 14, UIKit.Muted, FontStyle.Normal, TextAnchor.UpperCenter).rectTransform.Place(0, 10, sw, 20);
                UIKit.Label(b.transform, values[i], 28, UIKit.Text, FontStyle.Bold, TextAnchor.UpperCenter).rectTransform.Place(0, 32, sw, 36);
            }

            UIKit.Btn(t, "Play again", UIKit.Lime, UIKit.Bg, 22, () => App.I.Play(Index)).Rt().Place(CW / 2f - 220, 476, 210, 64);
            UIKit.Btn(t, "Arcade", UIKit.Card, UIKit.Text, 22, () => App.I.ShowMenu(), 999, UIKit.Line2).Rt().Place(CW / 2f + 10, 476, 210, 64);
            var lbT = UIKit.Btn(t, "Profile & leaderboard", UIKit.Card, UIKit.Sky, 17, () => App.I.ShowProfile(Index)).GetComponentInChildren<Text>();
            lbT.transform.parent.Rt().Place(CW / 2f - 260, 568, 250, 40);
            UIKit.Btn(t, "Send feedback", UIKit.Card, UIKit.Sky, 17, () => FeedbackPanel.Show(HudRoot, "game_over")).Rt().Place(CW / 2f + 10, 568, 250, 40);

            StartCoroutine(RevealResults(root.rectTransform, cardRt, scoreBig, starImgs, stars, ribbon, record, lbT));
        }

        IEnumerator RevealResults(RectTransform root, RectTransform card, Text scoreBig, Image[] starImgs, int stars, Image ribbon, bool record, Text lbT)
        {
            // world rank: fetched after the score has had time to reach the leaderboard
            if (Backend.Enabled && Score > 0) StartCoroutine(ShowWorldRank(lbT));
            // card pops in
            for (float k = 0f; k < 1f; k += Time.unscaledDeltaTime / 0.28f)
            {
                card.localScale = Vector3.one * Mathf.LerpUnclamped(0.7f, 1f, Juice.EaseOutBack(k));
                yield return null;
            }
            card.localScale = Vector3.one;

            // score counts up
            float dur = Mathf.Clamp(0.4f + Score * 0.01f, 0.4f, 1.2f), tickIn = 0f;
            for (float e = 0f; e < dur; e += Time.unscaledDeltaTime)
            {
                float k = 1f - (1f - e / dur) * (1f - e / dur);
                scoreBig.text = Mathf.RoundToInt(Score * k).ToString();
                tickIn -= Time.unscaledDeltaTime;
                if (tickIn <= 0f && Score > 0) { tickIn = 0.05f; App.I.Sfx.Tone(600f + 600f * k, 0.03f, 0.12f); }
                yield return null;
            }
            scoreBig.text = Score.ToString();

            // stars pop one by one (card top sits CH/2 above the centre)
            for (int i = 0; i < 3; i++)
            {
                yield return new WaitForSecondsRealtime(0.22f);
                if (i >= stars) continue;
                var st = starImgs[i];
                st.color = Gold;
                App.I.Sfx.Tone(Juice.Ladder[3 + i * 2], 0.25f, 0.35f);
                Vector2 c = new Vector2(st.rectTransform.anchoredPosition.x, 320f + st.rectTransform.anchoredPosition.y);
                fx.UIBurst(root, c, Gold, 18, 500f, 12f, true);
                for (float k = 0f; k < 1f; k += Time.unscaledDeltaTime / 0.25f)
                {
                    st.rectTransform.localScale = Vector3.one * Mathf.LerpUnclamped(1.8f, 1f, Juice.EaseOutBack(k));
                    yield return null;
                }
                st.rectTransform.localScale = Vector3.one;
            }

            if (record && ribbon != null)
            {
                ribbon.gameObject.SetActive(true);
                Arp(new[] { 784f, 988f, 1175f, 1568f, 1976f }, 0.07f);
                Color[] confetti = { UIKit.Lime, UIKit.Coral, UIKit.Sky, Gold, UIKit.Purple };
                for (int i = 0; i < 6; i++)
                {
                    fx.UIBurst(root, new Vector2(Random.Range(-560f, 560f), Random.Range(-160f, 320f)), confetti[i % confetti.Length], 26, 700f, 14f, false);
                    yield return new WaitForSecondsRealtime(0.12f);
                }
            }
        }

        IEnumerator ShowWorldRank(Text lbT)
        {
            yield return new WaitForSecondsRealtime(1.5f);
            Backend.Top(Index, rows =>
            {
                if (rows == null || lbT == null) return;
                int rank = rows.FindIndex(r => r.player_id == Activity.PlayerId);
                if (rank >= 0)
                {
                    lbT.text = "#" + (rank + 1) + " worldwide on " + Difficulty.Name + " · see all";
                    lbT.color = rank == 0 ? Gold : UIKit.Lime;
                    if (rank == 0) App.I.Sfx.Tone(1568f, 0.2f, 0.3f);
                }
                else if (rows.Count >= 10) lbT.text = "Top 10 needs " + rows[rows.Count - 1].score + " · see all";
            });
        }

        protected Text Banner(string text, Color color)
        {
            var t = Juice.Outlined(UIKit.Label(Layer, text, 44, color, FontStyle.Bold, TextAnchor.MiddleCenter));
            t.rectTransform.PlaceC(0, 260, 1400, 70);
            return t;
        }
    }
}

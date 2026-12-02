using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;
using Random = UnityEngine.Random;

namespace GestureGym
{
    // =====================================================================
    // 04 · Finger Ninja — slash with your index finger, fist = slow-mo.
    // Multi-slice chains, golden fruit, juice splats, bomb hit-stop.
    // =====================================================================
    public class FingerNinja : GameBase
    {
        class Fruit { public Transform t; public Vector2 v; public float r; public bool bomb, gold; public Color c; }
        class Bit { public Transform t; public SpriteRenderer sr; public Vector2 v; public float life, max; public bool stain; }
        readonly List<Fruit> fruits = new List<Fruit>();
        readonly List<Bit> bits = new List<Bit>();
        readonly List<Vector3> pts = new List<Vector3>();
        LineRenderer trail;
        Vector2 prevTip; bool hadTip;
        float spawnIn = 1f, slowLeft, slowCd, lastSlice = -9f;
        int chain, sliced;
        Text slowT;
        static readonly Color[] FruitColors = { UIKit.Lime, UIKit.Coral, UIKit.Sky, UIKit.Hex("#FFD166"), UIKit.Purple };

        protected override bool ShowHandCursor { get { return true; } }
        protected override int[] StarScores { get { return new[] { 15, 45, 90 }; } }
        protected override string[] Hints { get { return new[] { "Slash with your index finger", "Slice 3+ in one swipe", "Fist = slow-mo", "No camera: drag the mouse, F = fist" }; } }

        protected override void Setup()
        {
            Lives = 3;
            var go = new GameObject("Trail");
            go.transform.SetParent(World, false);
            trail = go.AddComponent<LineRenderer>();
            trail.material = UIKit.SpriteMaterial;
            trail.widthCurve = new AnimationCurve(new Keyframe(0, 0.02f), new Keyframe(1, 0.26f));
            trail.startColor = UIKit.A(UIKit.Sky, 0f); trail.endColor = UIKit.Sky;
            trail.sortingOrder = 30; trail.positionCount = 0; trail.useWorldSpace = true;
            slowT = UIKit.Label(Layer, "", 20, UIKit.Sky, FontStyle.Bold, TextAnchor.MiddleCenter);
            slowT.rectTransform.PlaceC(0, 420, 600, 30);
            In.OnPose += OnPose;
        }

        protected override void Cleanup() { if (In != null) In.OnPose -= OnPose; }

        void OnPose(HandPose p)
        {
            if (p != HandPose.Fist || slowCd > 0f || Over || Paused) return;
            slowLeft = 3f; slowCd = 10f;
            BaseTimeScale = 0.4f; Time.timeScale = 0.4f;
            Announce("SLOW-MO", UIKit.Sky, 0.9f);
            Flash(UIKit.Sky, 0.15f);
            App.I.Sfx.Tone(330, 0.3f, 0.4f);
        }

        protected override void Tick(float dt)
        {
            float ud = Time.unscaledDeltaTime;
            if (slowLeft > 0f) { slowLeft -= ud; if (slowLeft <= 0f) { BaseTimeScale = 1f; Time.timeScale = 1f; } }
            if (slowCd > 0f) slowCd -= ud;
            slowT.text = slowLeft > 0f ? "SLOW-MO " + slowLeft.ToString("0.0") : slowCd > 0f ? "Slow-mo ready in " + Mathf.CeilToInt(slowCd) + "s" : "Make a fist for slow-mo";

            // blade: its colour heats up with the multiplier
            Color blade = Mult >= 5 ? Gold : Mult >= 3 ? UIKit.Coral : Mult >= 2 ? UIKit.Lime : UIKit.Sky;
            trail.startColor = UIKit.A(blade, 0f); trail.endColor = blade;
            var h = In.Primary;
            bool slicing = h != null && (!h.Synthetic || Input.GetMouseButton(0));
            if (slicing)
            {
                Vector2 tip = VP(h.Tip);
                if (!hadTip) { prevTip = tip; hadTip = true; pts.Clear(); }
                float speed = (tip - prevTip).magnitude / Mathf.Max(ud, 1e-3f);
                pts.Add(tip);
                if (pts.Count > 12) pts.RemoveAt(0);
                if (speed > 7f) Slice(prevTip, tip);
                prevTip = tip;
            }
            else { hadTip = false; if (pts.Count > 0) pts.RemoveAt(0); }
            trail.positionCount = pts.Count;
            trail.SetPositions(pts.ToArray());

            // a swipe ends 0.3 s after the last cut: 3+ fruit in one swipe pays a bonus
            if (chain > 0 && Time.unscaledTime - lastSlice > 0.3f)
            {
                if (chain >= 3)
                {
                    AddScore(chain * 2, false);
                    Announce(chain + " FRUIT SWIPE!  +" + chain * 2, Gold, 0.9f);
                    Arp(new[] { 880f, 1108f, 1318f }, 0.06f);
                }
                chain = 0;
            }

            // spawn: waves get bigger as you go
            spawnIn -= dt;
            if (spawnIn <= 0f)
            {
                int n = Random.Range(1, 2 + Mathf.Min(4, sliced / 8));
                for (int i = 0; i < n; i++) SpawnFruit();
                spawnIn = Random.Range(1.0f, 1.7f);
            }

            for (int i = fruits.Count - 1; i >= 0; i--)
            {
                var f = fruits[i];
                f.v.y -= 9f * dt;
                f.t.localPosition += (Vector3)(f.v * dt);
                f.t.Rotate(0, 0, (f.gold ? 220f : 90f) * dt);
                if (f.t.localPosition.y < -HalfH - 1.5f && f.v.y < 0f)
                {
                    if (!f.bomb) { PopWorld(new Vector2(f.t.localPosition.x, -HalfH + 0.8f), "DROPPED", UIKit.Coral, 24); Hurt(); }
                    Destroy(f.t.gameObject); fruits.RemoveAt(i);
                }
            }
            for (int i = bits.Count - 1; i >= 0; i--)
            {
                var b = bits[i];
                b.life -= dt;
                if (!b.stain) { b.v.y -= 9f * dt; b.t.localPosition += (Vector3)(b.v * dt); b.t.Rotate(0, 0, 200f * dt); }
                b.sr.color = UIKit.A(b.sr.color, Mathf.Clamp01(b.life / b.max) * (b.stain ? 0.22f : 1f));
                if (b.life <= 0f) { Destroy(b.t.gameObject); bits.RemoveAt(i); }
            }
        }

        void Slice(Vector2 a, Vector2 b)
        {
            for (int i = fruits.Count - 1; i >= 0; i--)
            {
                var f = fruits[i];
                if (DistToSegment(f.t.localPosition, a, b) > f.r) continue;
                if (f.bomb)
                {
                    Burst(f.t.localPosition, UIKit.Coral, 40, 11f, 0.32f); Burst(f.t.localPosition, UIKit.Text, 14, 6f, 0.18f, false);
                    PopWorld(f.t.localPosition, "BOOM!", UIKit.Coral, 44);
                    App.I.Sfx.Drum(0.9f);
                    HitStop(0.15f); Shake(0.55f, 0.5f); Flash(Color.white, 0.45f);
                    Hurt(); Hurt();
                }
                else
                {
                    sliced++;
                    chain = Time.unscaledTime - lastSlice < 0.3f ? chain + 1 : 1;
                    lastSlice = Time.unscaledTime;
                    Hit(f.t.localPosition, f.gold ? 5 : 1, f.gold ? Gold : f.c, f.gold ? "GOLDEN!" : chain >= 2 ? chain + "x" : null);
                    Burst(f.t.localPosition, f.c, f.gold ? 40 : 24, f.gold ? 11f : 8f);
                    Burst(f.t.localPosition, Color.white, 8, 5f, 0.12f, false);
                    if (f.gold) { HitStop(0.08f); Shake(0.18f, 0.25f); Flash(Gold, 0.2f); }
                    Vector2 dir = (b - a).normalized;
                    Vector2 perp = new Vector2(-dir.y, dir.x);
                    for (int k = -1; k <= 1; k += 2)
                    {
                        var sr = Spr("Half", UIKit.Circle, f.c, f.t.localPosition + (Vector3)(perp * k * f.r * 0.3f), new Vector2(f.r * 2f, f.r * 1.1f), 8);
                        sr.transform.right = dir;
                        bits.Add(new Bit { t = sr.transform, sr = sr, v = perp * k * 3f + dir * 2f, life = 0.9f, max = 0.9f });
                    }
                    // juice stain on the wall behind
                    var stain = Spr("Stain", UIKit.Circle, f.c, f.t.localPosition, Vector2.one * f.r * Random.Range(2.6f, 3.6f), -4);
                    bits.Add(new Bit { t = stain.transform, sr = stain, life = 2.5f, max = 2.5f, stain = true });
                }
                Destroy(f.t.gameObject); fruits.RemoveAt(i);
            }
        }

        void SpawnFruit()
        {
            float x = Random.Range(-HalfW + 2f, HalfW - 2f);
            bool bomb = sliced > 3 && Random.value < Mathf.Min(0.25f, 0.12f + sliced * 0.002f);
            bool gold = !bomb && sliced > 5 && Random.value < 0.07f;
            float r = gold ? 0.42f : Random.Range(0.45f, 0.65f);
            var root = Empty(bomb ? "Bomb" : "Fruit", new Vector2(x, -HalfH - 1f));
            Color c = gold ? Gold : FruitColors[Random.Range(0, FruitColors.Length)];
            if (bomb)
            {
                Spr("Ring", UIKit.Circle, UIKit.Coral, Vector2.zero, Vector2.one * r * 2.3f, 9, root);
                Spr("Core", UIKit.Circle, UIKit.Bg, Vector2.zero, Vector2.one * r * 1.9f, 10, root);
                Spr("Fuse", UIKit.Square, UIKit.Coral, new Vector2(0, r * 0.9f), new Vector2(0.1f, 0.35f), 11, root);
                Spr("Spark", UIKit.Circle, Gold, new Vector2(0, r * 1.15f), Vector2.one * 0.18f, 12, root);
            }
            else
            {
                if (gold) Spr("Halo", UIKit.Ring, UIKit.A(Gold, 0.7f), Vector2.zero, Vector2.one * r * 3.2f, 8, root);
                Spr("Skin", UIKit.Circle, c, Vector2.zero, Vector2.one * r * 2f, 9, root);
                Spr("Shine", UIKit.Circle, UIKit.A(Color.white, 0.35f), new Vector2(-r * 0.35f, r * 0.35f), Vector2.one * r * 0.5f, 10, root);
            }
            fruits.Add(new Fruit { t = root, r = r, bomb = bomb, gold = gold, c = c, v = new Vector2(-x * 0.15f + Random.Range(-1f, 1f), Random.Range(10.5f, 13f) * (gold ? 1.08f : 1f)) });
        }
    }

    // =====================================================================
    // 05 · Shadow Puppets — copy the hand shape before the wall arrives.
    // Faster match = more points; the wall heats up and trembles as time runs out.
    // =====================================================================
    public class ShadowPuppets : GameBase
    {
        struct Shape { public string name, code; public Shape(string n, string c) { name = n; code = c; } }
        // code = thumb, index, middle, ring, pinky: 1 up, 0 down, * either
        static readonly Shape[] Shapes =
        {
            new Shape("Fist", "*0000"), new Shape("Point", "*1000"), new Shape("Peace", "*1100"), new Shape("Three", "*1110"),
            new Shape("Four", "01111"), new Shape("High five", "11111"), new Shape("Rock on", "*1001"), new Shape("Call me", "10001"),
            new Shape("Thumbs up", "10000"), new Shape("Pinky up", "*0001"), new Shape("L-shape", "11000"),
        };
        static readonly string[] FingerNames = { "T", "I", "M", "R", "P" };

        RectTransform wall;
        Image wallFill, timeFill;
        Text wallName;
        readonly Image[] wallBars = new Image[5];
        readonly Image[] myBars = new Image[5];
        int cur = -1, cleared;
        float t, dur, hold, flash;

        protected override int[] StarScores { get { return new[] { 10, 30, 60 }; } }
        protected override string[] Hints { get { return new[] { "Copy the shape before the wall hits", "Faster = more points", "Keys: hold Q W E R T to raise fingers" }; } }

        protected override void Setup()
        {
            Lives = 3;
            var outer = UIKit.Box(Layer, UIKit.Line2, 36, "Wall");
            wall = outer.rectTransform;
            wall.PlaceC(0, 30, 720, 540);
            wallFill = UIKit.Box(outer.transform, UIKit.Card, 35, "Fill");
            wallFill.rectTransform.Stretch();
            wallFill.rectTransform.offsetMin = new Vector2(2, 2); wallFill.rectTransform.offsetMax = new Vector2(-2, -2);
            wallName = UIKit.Label(outer.transform, "", 56, UIKit.Text, FontStyle.Bold, TextAnchor.MiddleCenter);
            wallName.rectTransform.Place(0, 36, 720, 70);
            Bars(outer.transform, wallBars, 0, -40, 1f);
            var track = UIKit.Box(outer.transform, UIKit.Line, 999, "Time");
            track.rectTransform.Place(60, 500, 600, 10);
            timeFill = UIKit.Box(track.transform, UIKit.Lime, 999, "Fill");
            timeFill.rectTransform.anchorMin = Vector2.zero; timeFill.rectTransform.anchorMax = Vector2.one;
            timeFill.rectTransform.offsetMin = Vector2.zero; timeFill.rectTransform.offsetMax = Vector2.zero;

            var mine = UIKit.BorderBox(Layer, UIKit.Card, UIKit.Line, 24, 0, 0, 380, 300, "Mine");
            mine.transform.parent.Rt().PlaceBR(32, 110, 380, 300);
            UIKit.Label(mine.transform, "YOUR HAND", 15, UIKit.Muted, FontStyle.Bold).rectTransform.Place(24, 18, 300, 22);
            Bars(mine.transform, myBars, 0, -20, 0.55f);
            Next();
        }

        static void Bars(Transform p, Image[] bars, float cx, float cy, float scale)
        {
            for (int i = 0; i < 5; i++)
            {
                var b = UIKit.Box(p, UIKit.Sky, 999 * scale, "Finger");
                b.rectTransform.anchorMin = b.rectTransform.anchorMax = new Vector2(0.5f, 0.5f);
                b.rectTransform.pivot = new Vector2(0.5f, 0f);
                b.rectTransform.anchoredPosition = new Vector2(cx + (i - 2) * 100f * scale, cy - 120f * scale);
                b.rectTransform.sizeDelta = new Vector2(64f * scale, 240f * scale);
                bars[i] = b;
                UIKit.Label(p, FingerNames[i], Mathf.RoundToInt(22 * Mathf.Max(0.8f, scale)), UIKit.Muted, FontStyle.Bold, TextAnchor.MiddleCenter)
                    .rectTransform.PlaceC(cx + (i - 2) * 100f * scale, cy - 150f * scale, 60, 30);
            }
        }

        static void SetBar(Image b, char state, float scale, Color on)
        {
            float h = state == '1' ? 240f : state == '0' ? 70f : 150f;
            b.rectTransform.sizeDelta = new Vector2(64f * scale, h * scale);
            b.color = state == '*' ? UIKit.A(UIKit.Line2, 0.7f) : state == '1' ? on : UIKit.Line2;
        }

        void Next()
        {
            int n;
            do n = Random.Range(0, Shapes.Length); while (n == cur);
            cur = n;
            dur = Mathf.Max(2.0f, 4.5f - cleared * 0.1f);
            t = 0f; hold = 0f;
            wallName.text = Shapes[cur].name;
            for (int i = 0; i < 5; i++) SetBar(wallBars[i], Shapes[cur].code[i], 1f, UIKit.Sky);
            App.I.Sfx.Tone(392, 0.08f, 0.18f);
        }

        bool Match()
        {
            var h = In.Primary;
            if (h == null) return false;
            string code = Shapes[cur].code;
            for (int i = 0; i < 5; i++)
            {
                char c = code[i];
                if (c == '*') continue;
                if ((c == '1') != h.Ext[i]) return false;
            }
            return true;
        }

        protected override void Tick(float dt)
        {
            var h = In.Primary;
            for (int i = 0; i < 5; i++)
            {
                bool want = Shapes[cur].code[i] == '1', wantDown = Shapes[cur].code[i] == '0';
                bool up = h != null && h.Ext[i];
                bool right = (want && up) || (wantDown && !up) || Shapes[cur].code[i] == '*';
                SetBar(myBars[i], h == null ? '0' : (up ? '1' : '0'), 0.55f, right ? UIKit.Lime : UIKit.Coral);
            }

            t += dt;
            float k = t / dur;
            float s = Mathf.Lerp(0.35f, 1.15f, k);
            Vector2 jitter = k > 0.7f ? Random.insideUnitCircle * 6f * (k - 0.7f) / 0.3f : Vector2.zero;
            wall.localScale = Vector3.one * s;
            wall.anchoredPosition = new Vector2(0, 30) + jitter;
            timeFill.rectTransform.anchorMax = new Vector2(Mathf.Clamp01(1f - k), 1);
            timeFill.color = k < 0.5f ? UIKit.Lime : k < 0.8f ? Gold : UIKit.Coral;
            flash = Mathf.Max(0f, flash - dt * 3f);

            bool ok = Match();
            hold = ok ? hold + dt : 0f;
            Color urgency = Color.Lerp(UIKit.Card, Color.Lerp(UIKit.Card, UIKit.Coral, 0.35f), Mathf.Clamp01((k - 0.55f) / 0.45f));
            wallFill.color = Color.Lerp(ok ? Color.Lerp(UIKit.Card, UIKit.Lime, 0.3f) : urgency, UIKit.Lime, flash);
            if (hold > 0.25f)
            {
                cleared++;
                bool lightning = k < 0.4f, great = k < 0.7f;
                HitUI(wall.anchoredPosition, lightning ? 3 : great ? 2 : 1, lightning ? Gold : UIKit.Lime, lightning ? "LIGHTNING!" : great ? "GREAT" : k > 0.9f ? "PHEW!" : "OK");
                flash = 1f;
                UIBurst(wall.anchoredPosition, lightning ? Gold : UIKit.Lime, lightning ? 48 : 34);
                if (lightning) { Shake(0.1f, 0.15f); Flash(Gold, 0.1f); }
                if (cleared % 10 == 0) { Announce("FASTER WALLS!", UIKit.Sky, 0.9f); }
                Next(); return;
            }
            if (t >= dur)
            {
                PopText(wall.anchoredPosition + Vector2.up * 120f, "TOO SLOW", UIKit.Coral, 34);
                UIBurst(wall.anchoredPosition, UIKit.Coral, 30);
                Hurt(); Next();
            }
        }
    }

    // =====================================================================
    // 06 · Telekinesis — gaze to target, pinch to lift, flick to throw.
    // Bullseyes, time bonuses, a drifting target and a final-10-seconds rush.
    // =====================================================================
    public class Telekinesis : GameBase
    {
        readonly List<Rigidbody2D> crates = new List<Rigidbody2D>();
        readonly List<SpriteRenderer> crateSr = new List<SpriteRenderer>();
        Rigidbody2D held, hover;
        Transform ring, bull;
        SpriteRenderer gazeDot;
        float timeLeft = 60f, lastScoreAt, ringBaseX, ringBaseY, tickSecond = 99f;
        Text timerT;
        Vector2 lastHand;
        bool prevPinch;
        int dunks;
        const float RingR = 1.1f;

        protected override bool ShowHandCursor { get { return true; } }
        protected override bool UsesLives { get { return false; } }
        protected override int[] StarScores { get { return new[] { 6, 15, 28 }; } }
        protected override string[] Hints { get { return new[] { "Look at a crate to target it", "Pinch to lift, flick to throw", "Centre = BULLSEYE +2s", "Mouse: hover + drag" }; } }

        protected override void Setup()
        {
            Collider(new Vector2(0, -HalfH - 0.5f), new Vector2(HalfW * 2f + 4f, 1f));
            Collider(new Vector2(-HalfW - 0.5f, 0), new Vector2(1f, HalfH * 4f));
            Collider(new Vector2(HalfW + 0.5f, 0), new Vector2(1f, HalfH * 4f));
            Spr("Floor", UIKit.Square, UIKit.Line2, new Vector2(0, -HalfH + 0.02f), new Vector2(HalfW * 2f, 0.06f), 1);

            for (int i = 0; i < 4; i++)
            {
                var sr = Spr("Crate", UIKit.Square, UIKit.Sky, new Vector2(-HalfW + 1.5f + i * 1.4f, -HalfH + 0.6f), Vector2.one * 0.9f, 5);
                Spr("Band", UIKit.Square, UIKit.A(UIKit.Bg, 0.35f), Vector2.zero, new Vector2(1f, 0.18f), 6, sr.transform);
                sr.gameObject.AddComponent<BoxCollider2D>();
                var rb = sr.gameObject.AddComponent<Rigidbody2D>();
                rb.mass = 1f; rb.angularDrag = 1f;
                crates.Add(rb); crateSr.Add(sr);
            }

            ring = Empty("Ring", Vector2.zero);
            Spr("Outer", UIKit.Circle, UIKit.Lime, Vector2.zero, Vector2.one * RingR * 2.3f, 2, ring);
            Spr("Inner", UIKit.Circle, UIKit.Bg, Vector2.zero, Vector2.one * RingR * 1.9f, 3, ring);
            bull = Spr("Bull", UIKit.Ring, UIKit.A(Gold, 0.8f), Vector2.zero, Vector2.one * RingR * 0.8f, 4, ring).transform;
            MoveRing();

            gazeDot = Spr("Gaze", UIKit.Circle, UIKit.A(UIKit.Lime, 0.7f), Vector2.zero, Vector2.one * 0.25f, 40);
            timerT = Juice.Outlined(UIKit.Label(Layer, "", 44, UIKit.Text, FontStyle.Bold, TextAnchor.MiddleCenter));
            timerT.rectTransform.PlaceC(0, 470, 300, 56);
        }

        void Collider(Vector2 pos, Vector2 size)
        {
            var go = new GameObject("Wall");
            go.transform.SetParent(World, false);
            go.transform.localPosition = pos;
            go.AddComponent<BoxCollider2D>().size = size;
        }

        void MoveRing()
        {
            ringBaseX = Random.Range(0f, HalfW - 2f); ringBaseY = Random.Range(-1f, HalfH - 2f);
            ring.localPosition = new Vector2(ringBaseX, ringBaseY);
            ring.localScale = Vector3.one * 0.2f;
        }

        void Respawn(Rigidbody2D rb)
        {
            rb.position = new Vector2(Random.Range(-HalfW + 1.5f, -HalfW + 5f), -HalfH + 1.5f);
            rb.velocity = Vector2.zero; rb.angularVelocity = 0f; rb.gravityScale = 1f;
            if (held == rb) held = null;
        }

        protected override void Tick(float dt)
        {
            timeLeft -= dt;
            int sec = Mathf.CeilToInt(Mathf.Max(0f, timeLeft));
            timerT.text = sec.ToString();
            bool rush = timeLeft <= 10f;
            timerT.color = rush ? UIKit.Coral : UIKit.Text;
            timerT.rectTransform.localScale = Vector3.one * (rush ? 1f + 0.15f * Mathf.Max(0f, Mathf.Sin(timeLeft * Mathf.PI * 2f)) : 1f);
            if (rush && sec != (int)tickSecond) { tickSecond = sec; App.I.Sfx.Tone(sec <= 3 ? 880 : 660, 0.05f, 0.25f); }
            if (timeLeft <= 0f) { End("Time!"); return; }
            if (Combo > 0 && PlayTime - lastScoreAt > 10f) BreakCombo();

            // the target grows in, spins, and starts drifting once you're good
            ring.localScale = Vector3.one * Mathf.MoveTowards(ring.localScale.x, 1f, dt * 4f);
            bull.Rotate(0, 0, 90f * dt);
            if (dunks >= 6) ring.localPosition = new Vector2(ringBaseX + Mathf.Sin(PlayTime * 0.8f) * 1.2f, ringBaseY + Mathf.Cos(PlayTime * 0.6f) * 0.6f);

            Vector2 g = VP(In.Gaze);
            gazeDot.transform.localPosition = g;

            if (held == null)
            {
                hover = null; float best = 2.5f;
                foreach (var c in crates) { float d = Vector2.Distance(c.position, g); if (d < best) { best = d; hover = c; } }
            }
            for (int i = 0; i < crates.Count; i++)
            {
                bool isHeld = crates[i] == held;
                crateSr[i].color = isHeld ? UIKit.Lime : crates[i] == hover ? Color.Lerp(UIKit.Sky, UIKit.Lime, 0.5f + 0.3f * Mathf.Sin(Time.time * 10f)) : UIKit.Sky;
            }

            var h = In.Primary;
            bool pinch = h != null && h.Pinch;
            Vector2 hp = h != null ? VP(h.PinchPoint) : lastHand;
            if (pinch && !prevPinch && held == null)
            {
                Rigidbody2D target = hover;
                if (target == null)
                {
                    float best = 1.6f;
                    foreach (var c in crates) { float d = Vector2.Distance(c.position, hp); if (d < best) { best = d; target = c; } }
                }
                if (target != null) { held = target; held.gravityScale = 0f; App.I.Sfx.Tone(520, 0.08f, 0.3f); Burst(held.position, UIKit.Lime, 8, 3f, 0.1f); }
            }
            if (held != null)
            {
                if (pinch)
                {
                    held.velocity = Vector2.ClampMagnitude((hp - held.position) * 14f, 25f);
                    held.angularVelocity *= 0.9f;
                    if (Random.value < 0.4f) Burst(held.position, UIKit.A(UIKit.Lime, 0.6f), 1, 0.5f, 0.1f, false);
                }
                else
                {
                    held.gravityScale = 1f;
                    held.velocity = Vector2.ClampMagnitude(held.velocity * 1.15f, 25f);
                    if (held.velocity.magnitude > 8f) App.I.Sfx.Tone(300, 0.08f, 0.2f);
                    held = null;
                }
            }
            prevPinch = pinch; lastHand = hp;

            foreach (var c in crates)
            {
                float d = Vector2.Distance(c.position, ring.localPosition);
                if (c != held && d < RingR * 0.8f)
                {
                    dunks++;
                    bool bullseye = d < RingR * 0.35f;
                    Hit(ring.localPosition, bullseye ? 3 : 1, bullseye ? Gold : UIKit.Lime, bullseye ? "BULLSEYE" : "DUNK");
                    float bonus = bullseye ? 3f : 1.5f;
                    timeLeft += bonus;
                    PopWorld((Vector2)ring.localPosition + Vector2.down * 1.4f, "+" + bonus.ToString("0.#") + "s", UIKit.Sky, 26);
                    Burst(ring.localPosition, bullseye ? Gold : UIKit.Lime, bullseye ? 44 : 30, bullseye ? 11f : 9f, 0.28f);
                    if (bullseye) { HitStop(0.07f); Shake(0.15f, 0.2f); Flash(Gold, 0.15f); }
                    lastScoreAt = PlayTime;
                    if (dunks == 6) Announce("TARGET ON THE MOVE!", UIKit.Sky, 0.8f);
                    Respawn(c); MoveRing();
                }
                else if (c.position.y < -HalfH - 3f || Mathf.Abs(c.position.x) > HalfW + 3f || c.position.y > HalfH + 8f) Respawn(c);
            }
        }
    }

    // =====================================================================
    // 09 · Air Orchestra — right hand = pitch, left hand = volume, left pinch = drum.
    // PERFECT timing, combo multiplier, glowing notes, final-10-seconds rush.
    // =====================================================================
    public class AirOrchestra : GameBase
    {
        static readonly float[] Pitch = { 261.6f, 293.7f, 329.6f, 392f, 440f };
        static readonly Color[] LaneColors = { UIKit.Coral, Gold, UIKit.Lime, UIKit.Sky, UIKit.Purple };
        class Note { public Transform t; public SpriteRenderer sr; public int lane; public bool done; }
        readonly List<Note> notes = new List<Note>();
        readonly SpriteRenderer[] lanes = new SpriteRenderer[5];
        float[] laneY;
        float drumY, cursorX, beatIn = 1f, timeLeft = 60f, tickSecond = 99f, beatLen = 0.6f;
        int beat, melodyLane = 2;
        SpriteRenderer cursor, hitLine;
        Text timerT;
        bool prevLeftPinch;
        const float Speed = 5f;

        protected override bool ShowHandCursor { get { return true; } }
        protected override bool UsesLives { get { return false; } }
        protected override int[] StarScores { get { return new[] { 40, 100, 180 }; } }
        protected override string[] Hints { get { return new[] { "Right hand height = note", "Left hand open = louder", "Left pinch / Space = drum", "Mouse: move + right-click" }; } }

        protected override void Setup()
        {
            laneY = new float[5];
            for (int i = 0; i < 5; i++)
            {
                laneY[i] = -2.4f + i * 1.25f;
                lanes[i] = Spr("Lane", UIKit.Square, UIKit.Line, new Vector2(0, laneY[i]), new Vector2(HalfW * 2f, 0.05f), 0);
            }
            drumY = -HalfH + 1.6f;
            Spr("DrumLane", UIKit.Square, UIKit.A(UIKit.Coral, 0.5f), new Vector2(0, drumY), new Vector2(HalfW * 2f, 0.05f), 0);
            cursorX = -HalfW + 3f;
            hitLine = Spr("HitLine", UIKit.Square, UIKit.A(UIKit.Text, 0.2f), new Vector2(cursorX, 0), new Vector2(0.05f, HalfH * 2f), 1);
            cursor = Spr("Baton", UIKit.Circle, UIKit.Sky, new Vector2(cursorX, 0), Vector2.one * 0.6f, 20);
            timerT = Juice.Outlined(UIKit.Label(Layer, "", 44, UIKit.Text, FontStyle.Bold, TextAnchor.MiddleCenter));
            timerT.rectTransform.PlaceC(0, 470, 300, 56);
        }

        int CursorLane(float y)
        {
            int best = 0; float bd = 99f;
            for (int i = 0; i < 5; i++) { float d = Mathf.Abs(laneY[i] - y); if (d < bd) { bd = d; best = i; } }
            return best;
        }

        protected override void Tick(float dt)
        {
            timeLeft -= dt;
            int sec = Mathf.CeilToInt(Mathf.Max(0f, timeLeft));
            timerT.text = sec.ToString();
            bool rush = timeLeft <= 10f;
            timerT.color = rush ? UIKit.Coral : UIKit.Text;
            if (rush && sec != (int)tickSecond) { tickSecond = sec; if (sec == 10) Announce("FINAL 10 SECONDS!", UIKit.Coral, 0.8f); }
            if (timeLeft <= 0f) { End("Encore!"); return; }

            var right = In.RightHand;
            var left = In.LeftHand;
            float y = right != null ? Mathf.Lerp(-3f, 3.2f, Mathf.InverseLerp(0.2f, 0.85f, right.Tip.y)) : cursor.transform.localPosition.y;
            cursor.transform.localPosition = new Vector2(cursorX, Mathf.Lerp(cursor.transform.localPosition.y, y, 0.5f));
            int cl = CursorLane(cursor.transform.localPosition.y);
            cursor.color = LaneColors[cl];
            for (int i = 0; i < 5; i++) lanes[i].color = i == cl ? UIKit.A(LaneColors[i], 0.7f) : UIKit.Line;
            App.I.Sfx.Volume = left != null ? Mathf.Lerp(0.25f, 1f, left.Openness) : 0.9f;
            float pulse = Mathf.Clamp01(1f - (beatLen - beatIn) / 0.15f);
            hitLine.color = UIKit.A(UIKit.Text, 0.15f + 0.25f * pulse);

            bool leftPinch = left != null && left.Pinch;
            bool drum = Input.GetKeyDown(KeyCode.Space) || Input.GetMouseButtonDown(1) || (leftPinch && !prevLeftPinch);
            prevLeftPinch = leftPinch;
            if (drum) App.I.Sfx.Drum(0.5f);

            // tempo rises a little every 16 beats (and in the final rush)
            beatIn -= dt;
            if (beatIn <= 0f)
            {
                beatLen = Mathf.Max(0.42f, 0.6f - (beat / 16) * 0.03f - (rush ? 0.06f : 0f));
                beatIn = beatLen; beat++;
                bool isDrum = beat % 4 == 0;
                int lane;
                if (isDrum) lane = -1;
                else { melodyLane = Mathf.Clamp(melodyLane + Random.Range(-1, 2), 0, 4); lane = melodyLane; }
                var sr = isDrum
                    ? Spr("Drum", UIKit.Circle, UIKit.Coral, new Vector2(HalfW + 1f, drumY), Vector2.one * 0.7f, 10)
                    : Spr("Note", UIKit.Square, LaneColors[lane], new Vector2(HalfW + 1f, laneY[lane]), new Vector2(1.1f, 0.42f), 10);
                notes.Add(new Note { t = sr.transform, sr = sr, lane = lane });
            }

            for (int i = notes.Count - 1; i >= 0; i--)
            {
                var n = notes[i];
                n.t.localPosition += Vector3.left * Speed * dt;
                float dx = n.t.localPosition.x - cursorX;
                if (!n.done)
                {
                    if (n.lane >= 0 && Mathf.Abs(dx) < 0.45f && cl == n.lane)
                    {
                        n.done = true; Score1(n, Mathf.Abs(dx) < 0.2f); App.I.Sfx.Tone(Pitch[n.lane], 0.35f, 0.5f);
                    }
                    else if (n.lane < 0 && Mathf.Abs(dx) < 0.8f && drum)
                    {
                        n.done = true; drum = false; Score1(n, Mathf.Abs(dx) < 0.35f);
                    }
                    else if (dx < -0.8f) { n.done = true; Miss(n.t.localPosition, "MISS"); n.sr.color = UIKit.Line2; }
                }
                else if (n.sr.color != UIKit.Line2) n.t.localScale = Vector3.Lerp(n.t.localScale, n.t.localScale * 0.9f, dt * 10f);
                if (n.t.localPosition.x < -HalfW - 2f) { Destroy(n.t.gameObject); notes.RemoveAt(i); }
            }
        }

        void Score1(Note n, bool perfect)
        {
            Color c = n.lane < 0 ? UIKit.Coral : LaneColors[n.lane];
            Hit(n.t.localPosition, perfect ? 2 : 1, perfect ? Gold : c, perfect ? "PERFECT" : null, false);
            Burst(n.t.localPosition, c, perfect ? 22 : 14, perfect ? 6f : 5f, 0.18f);
            n.sr.color = UIKit.Text;
            n.t.localScale *= 1.3f;
        }

        protected override void Cleanup() { if (App.I != null) App.I.Sfx.Volume = 1f; }
    }
}

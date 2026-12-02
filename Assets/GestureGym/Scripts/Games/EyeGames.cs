using System.Collections.Generic;
using UnityEngine;
using Random = UnityEngine.Random;

namespace GestureGym
{
    // =====================================================================
    // 01 · Blink Runner — blink to jump, hold a blink to slide.
    // Coins in the air, close-call bonuses, speed-ups every 10 obstacles.
    // =====================================================================
    public class BlinkRunner : GameBase
    {
        class Obs { public Transform t; public bool scored, high, hit; public float minGap = 99f; }
        class Coin { public Transform t; public float phase; }
        readonly List<Obs> obs = new List<Obs>();
        readonly List<Coin> coins = new List<Coin>();
        readonly List<Transform> stripes = new List<Transform>();
        readonly List<Transform> hills = new List<Transform>();
        Transform player; SpriteRenderer playerSr;
        float groundY, y, vy, speed, spawnIn, inv, coinIn = 2.5f, squash, trailIn;
        int passed;
        bool grounded = true, wasSliding;

        protected override int[] StarScores { get { return new[] { 15, 40, 80 }; } }
        protected override string[] Hints { get { return new[] { "Blink = jump", "Hold a blink = slide", "Grab coins mid-air", "Keys: tap / hold Space" }; } }

        protected override void Setup()
        {
            groundY = -2.2f; speed = 7f; spawnIn = 1.6f; Lives = 3;
            for (int i = 0; i < 7; i++)
                hills.Add(Spr("Hill", UIKit.Circle, Color.Lerp(UIKit.Bg, UIKit.Card, 0.8f), new Vector2(-HalfW + i * 5f, groundY - 0.6f), new Vector2(Random.Range(5f, 7.5f), Random.Range(3.2f, 5f)), -6).transform);
            Spr("Ground", UIKit.Square, UIKit.Lime, new Vector2(0, groundY - 0.04f), new Vector2(HalfW * 2f + 2f, 0.08f), 2);
            Spr("Under", UIKit.Square, UIKit.Bg, new Vector2(0, groundY - HalfH * 0.5f - 0.1f), new Vector2(HalfW * 2f + 2f, HalfH), 1);
            for (int i = 0; i < 14; i++)
                stripes.Add(Spr("Stripe", UIKit.Square, UIKit.Line, new Vector2(-HalfW + i * 2.2f, groundY - 1.4f), new Vector2(0.08f, 2.6f), 2).transform);
            Spr("Moon", UIKit.Circle, UIKit.Card, new Vector2(HalfW * 0.6f, 2.6f), Vector2.one * 1.6f, -5);
            playerSr = Spr("Runner", UIKit.Circle, UIKit.Text, new Vector2(-HalfW + 3f, groundY + 0.5f), Vector2.one, 5);
            player = playerSr.transform;
            Spr("Eye", UIKit.Circle, UIKit.Bg, new Vector2(0.2f, 0.12f), Vector2.one * 0.2f, 6, player);
            In.OnBlink += Jump;
        }

        protected override void Cleanup() { if (In != null) In.OnBlink -= Jump; }

        void Jump()
        {
            if (Over || Paused || !grounded) return;
            vy = 11.5f; grounded = false;
            squash = -0.6f;   // stretch on take-off
            Burst(new Vector2(player.localPosition.x, groundY), UIKit.Soft, 8, 3f, 0.12f, false);
            App.I.Sfx.Tone(660, 0.08f, 0.3f);
        }

        protected override void Tick(float dt)
        {
            bool slide = grounded && In.EyesClosed && In.ClosedDuration > 0.3f;
            if (slide && !wasSliding) { App.I.Sfx.Tone(220, 0.1f, 0.2f); Burst(new Vector2(player.localPosition.x - 0.4f, groundY), UIKit.Sky, 6, 3f, 0.1f, false); }
            wasSliding = slide;
            if (!grounded)
            {
                vy -= 32f * dt; y += vy * dt;
                if (y <= 0f)
                {
                    y = 0f; vy = 0f; grounded = true; squash = 1f;
                    Burst(new Vector2(player.localPosition.x, groundY), UIKit.Soft, 10, 3.5f, 0.12f, false);
                    App.I.Sfx.Tone(180, 0.06f, 0.2f);
                }
            }
            squash = Mathf.MoveTowards(squash, 0f, dt * 6f);
            float h = slide ? 0.45f : 1f, w = slide ? 1.3f : 1f;
            float sq = squash * 0.3f;
            player.localScale = new Vector3(w * (1f + sq), h * (1f - sq), 1);
            player.localPosition = new Vector3(-HalfW + 3f, groundY + player.localScale.y * 0.5f + y, 0);
            player.localEulerAngles = new Vector3(0, 0, grounded ? 0f : Mathf.Clamp(vy * 1.5f, -15f, 15f));

            // speed trail
            trailIn -= dt;
            if (trailIn <= 0f && speed > 9f) { trailIn = 0.05f; Burst(player.localPosition + Vector3.left * 0.5f, UIKit.A(UIKit.Lime, 0.6f), 1, 1f, 0.12f, false); }

            foreach (var s in stripes)
            {
                var p = s.localPosition; p.x -= speed * dt;
                if (p.x < -HalfW - 1f) p.x += 14 * 2.2f;
                s.localPosition = p;
            }
            foreach (var hl in hills)
            {
                var p = hl.localPosition; p.x -= speed * 0.22f * dt;
                if (p.x < -HalfW - 4f) p.x += 7 * 5f;
                hl.localPosition = p;
            }

            spawnIn -= dt;
            if (spawnIn <= 0f) { Spawn(); spawnIn = Random.Range(1.0f, 1.9f) * 7f / speed + 0.3f; }

            coinIn -= dt;
            if (coinIn <= 0f) { SpawnCoins(); coinIn = Random.Range(2.5f, 4.2f); }

            Rect pr = RectOf(player);
            for (int i = obs.Count - 1; i >= 0; i--)
            {
                var o = obs[i];
                o.t.localPosition += Vector3.left * speed * dt;
                if (Mathf.Abs(o.t.localPosition.x - player.localPosition.x) < 0.9f)
                {
                    float gap = o.high
                        ? (o.t.localPosition.y - o.t.localScale.y * 0.5f) - (player.localPosition.y + player.localScale.y * 0.5f)
                        : (player.localPosition.y - player.localScale.y * 0.5f) - (o.t.localPosition.y + o.t.localScale.y * 0.5f);
                    o.minGap = Mathf.Min(o.minGap, gap);
                }
                if (inv <= 0f && RectOf(o.t).Overlaps(pr)) { inv = 1.2f; o.hit = true; Hurt(); Burst(player.localPosition, UIKit.Coral, 20, 6f); }
                if (!o.scored && o.t.localPosition.x < player.localPosition.x - 1f)
                {
                    o.scored = true;
                    if (!o.hit)
                    {
                        bool close = o.minGap < 0.45f;
                        Hit(player.localPosition + Vector3.up * 1.3f, close ? 2 : 1, close ? Gold : UIKit.Lime, close ? "CLOSE CALL" : null);
                        passed++;
                        speed += 0.15f;
                        if (passed % 10 == 0) { Announce("SPEED UP!", UIKit.Sky, 0.9f); Flash(UIKit.Sky, 0.1f); }
                    }
                }
                if (o.t.localPosition.x < -HalfW - 3f) { Destroy(o.t.gameObject); obs.RemoveAt(i); }
            }

            for (int i = coins.Count - 1; i >= 0; i--)
            {
                var c = coins[i];
                c.t.localPosition += Vector3.left * speed * dt;
                float spin = Mathf.Abs(Mathf.Cos(Time.time * 5f + c.phase));
                c.t.localScale = new Vector3(0.5f * Mathf.Max(0.15f, spin), 0.5f, 1f);
                if (Vector2.Distance(c.t.localPosition, player.localPosition) < 0.75f)
                {
                    Hit(c.t.localPosition, 1, Gold);
                    Burst(c.t.localPosition, Gold, 10, 4f, 0.14f);
                    Destroy(c.t.gameObject); coins.RemoveAt(i); continue;
                }
                if (c.t.localPosition.x < -HalfW - 2f) { Destroy(c.t.gameObject); coins.RemoveAt(i); }
            }

            if (inv > 0f) { inv -= dt; playerSr.color = UIKit.A(UIKit.Text, Mathf.Sin(Time.time * 30f) > 0 ? 1f : 0.3f); }
            else playerSr.color = slide ? UIKit.Sky : UIKit.Text;
        }

        void Spawn()
        {
            bool high = Score > 2 && Random.value < 0.4f;
            SpriteRenderer s = high
                ? Spr("Bar", UIKit.Square, UIKit.Sky, new Vector2(HalfW + 2f, groundY + 0.6f + 0.35f), new Vector2(2.4f, 0.7f), 3)
                : Spr("Block", UIKit.Square, UIKit.Coral, new Vector2(HalfW + 2f, groundY + 0.45f), new Vector2(0.8f, 0.9f), 3);
            obs.Add(new Obs { t = s.transform, high = high });
            // later on, sometimes a second block right behind the first
            if (!high && passed > 15 && Random.value < 0.3f)
                obs.Add(new Obs { t = Spr("Block", UIKit.Square, UIKit.Coral, new Vector2(HalfW + 3.1f, groundY + 0.35f), new Vector2(0.7f, 0.7f), 3).transform });
        }

        void SpawnCoins()
        {
            int n = Random.Range(3, 6);
            float baseY = groundY + Random.Range(1.6f, 2.6f);
            for (int i = 0; i < n; i++)
            {
                float arc = Mathf.Sin((i + 0.5f) / n * Mathf.PI) * 0.6f;
                var sr = Spr("Coin", UIKit.Circle, Gold, new Vector2(HalfW + 2f + i * 0.8f, baseY + arc), Vector2.one * 0.5f, 4);
                coins.Add(new Coin { t = sr.transform, phase = i * 0.6f });
            }
        }
    }

    // =====================================================================
    // 02 · Stare Down — look at a ghost to freeze it, stare to banish it.
    // Progress rings, golden ghosts, waves.
    // =====================================================================
    public class StareDown : GameBase
    {
        class Ghost { public Transform t; public SpriteRenderer body, ring; public Transform[] pupils; public int lane; public float stare, speed, need; public bool gold; }
        readonly List<Ghost> ghosts = new List<Ghost>();
        readonly SpriteRenderer[] laneBg = new SpriteRenderer[3];
        float[] laneX;
        float spawnIn = 1f, bottomY;
        int banished, wave = 1;
        SpriteRenderer gazeDot;

        protected override int[] StarScores { get { return new[] { 10, 25, 45 }; } }
        protected override string[] Hints { get { return new[] { "Look at a ghost to freeze it", "Stare to banish", "Gold ghosts = 3 pts", "No camera: mouse" }; } }

        protected override void Setup()
        {
            Lives = 3;
            laneX = new[] { -HalfW * 0.6f, 0f, HalfW * 0.6f };
            for (int i = 0; i < 3; i++)
                laneBg[i] = Spr("Lane", UIKit.Square, UIKit.A(UIKit.Lime, 0.04f), new Vector2(laneX[i], 0), new Vector2(HalfW * 0.55f, HalfH * 2f), 0);
            bottomY = -HalfH + 1.6f;
            Spr("Line", UIKit.Square, UIKit.Coral, new Vector2(0, bottomY - 0.6f), new Vector2(HalfW * 2f, 0.05f), 1);
            Spr("You", UIKit.Circle, UIKit.Text, new Vector2(0, -HalfH + 0.5f), Vector2.one * 0.8f, 2);
            gazeDot = Spr("Gaze", UIKit.Circle, UIKit.Lime, Vector2.zero, Vector2.one * 0.28f, 40);
            In.OnBlink += Release;
        }

        protected override void Cleanup() { if (In != null) In.OnBlink -= Release; }

        int GazeLane() { float x = In.Gaze.x; return x < 0.38f ? 0 : (x > 0.62f ? 2 : 1); }

        void Release()
        {
            if (Over || Paused) return;
            foreach (var g in ghosts) { g.stare = 0f; g.t.localPosition += Vector3.down * 0.5f; }
        }

        protected override void Tick(float dt)
        {
            int gl = GazeLane();
            for (int i = 0; i < 3; i++) laneBg[i].color = UIKit.A(UIKit.Lime, i == gl ? 0.13f : 0.04f);
            Vector2 gz = VP(In.Gaze);
            gazeDot.transform.localPosition = gz;

            if (ghosts.Count < 4 + wave)
            {
                spawnIn -= dt;
                if (spawnIn <= 0f) { SpawnGhost(); spawnIn = Mathf.Max(0.7f, 2.2f - banished * 0.04f - wave * 0.1f); }
            }

            for (int i = ghosts.Count - 1; i >= 0; i--)
            {
                var g = ghosts[i];
                Color baseC = g.gold ? Gold : UIKit.Text;
                bool frozen = g.lane == gl;
                float bob = Mathf.Sin(Time.time * 3f + i) * 0.06f;
                if (frozen)
                {
                    g.stare += dt;
                    float k = Mathf.Clamp01(g.stare / g.need);
                    g.body.color = Color.Lerp(baseC, UIKit.Lime, 0.6f + 0.4f * Mathf.Sin(Time.time * 20f) * k);
                    g.body.transform.localScale = new Vector3(1.2f * (1f - k * 0.35f) + Random.Range(-0.04f, 0.04f) * k, 1.2f * (1f - k * 0.35f), 1);
                    g.ring.color = UIKit.A(UIKit.Lime, 0.3f + 0.7f * k);
                    g.ring.transform.localScale = Vector3.one * Mathf.Lerp(2.4f, 1.1f, k);
                    if (g.stare >= g.need) { Banish(g); ghosts.RemoveAt(i); continue; }
                }
                else
                {
                    g.stare = Mathf.Max(0f, g.stare - dt);
                    g.body.color = baseC;
                    g.body.transform.localScale = new Vector3(1.2f, 1.2f + bob, 1);
                    g.ring.color = UIKit.A(UIKit.Lime, 0f);
                    g.t.localPosition += Vector3.down * g.speed * dt;
                    g.t.localPosition += Vector3.right * Mathf.Sin(Time.time * 2f + i) * 0.4f * dt;
                }
                // pupils look at your gaze
                Vector2 look = Vector2.ClampMagnitude((gz - (Vector2)g.t.localPosition) * 0.03f, 0.06f);
                foreach (var p in g.pupils) p.localPosition = new Vector3(p.localPosition.x > 0 ? 0.22f : -0.22f, 0.12f, 0) + (Vector3)look;

                if (g.t.localPosition.y < bottomY)
                {
                    Burst(g.t.localPosition, UIKit.Coral, 22, 6f);
                    Hurt(); Destroy(g.t.gameObject); ghosts.RemoveAt(i);
                }
            }
        }

        void SpawnGhost()
        {
            int lane = Random.Range(0, 3);
            bool gold = banished > 3 && Random.value < 0.12f;
            var root = Empty("Ghost", new Vector2(laneX[lane], HalfH + 0.8f));
            var ring = Spr("Ring", UIKit.Ring, UIKit.A(UIKit.Lime, 0f), Vector2.zero, Vector2.one * 2.4f, 4, root);
            var body = Spr("Body", UIKit.Circle, gold ? Gold : UIKit.Text, Vector2.zero, Vector2.one * 1.2f, 5, root);
            var pupils = new Transform[2];
            for (int s = 0; s < 2; s++)
            {
                Spr("Eye", UIKit.Circle, UIKit.Bg, new Vector2(s == 0 ? -0.22f : 0.22f, 0.12f), Vector2.one * 0.24f, 6, root);
                pupils[s] = Spr("Pupil", UIKit.Circle, gold ? UIKit.Coral : UIKit.Sky, new Vector2(s == 0 ? -0.22f : 0.22f, 0.12f), Vector2.one * 0.1f, 7, root).transform;
            }
            float speed = (0.8f + banished * 0.035f + wave * 0.05f) * (gold ? 1.35f : 1f);
            ghosts.Add(new Ghost { t = root, body = body, ring = ring, pupils = pupils, lane = lane, speed = speed, gold = gold, need = gold ? 1.4f : 1.1f });
        }

        void Banish(Ghost g)
        {
            banished++;
            bool high = g.t.localPosition.y > HalfH * 0.3f;   // stopped it early
            Hit(g.t.localPosition, g.gold ? 3 : 1, g.gold ? Gold : UIKit.Lime, g.gold ? "GOLDEN!" : high ? "EARLY!" : null);
            Burst(g.t.localPosition, g.gold ? Gold : UIKit.Lime, g.gold ? 40 : 26, g.gold ? 9f : 7f);
            if (g.gold) { HitStop(0.06f); Shake(0.12f, 0.2f); Flash(Gold, 0.15f); }
            Destroy(g.t.gameObject);
            if (banished % 12 == 0) { wave++; Announce("WAVE " + wave, UIKit.Lime, 1f); Arp(new[] { 523f, 659f, 784f }, 0.08f); }
        }
    }

    // =====================================================================
    // 03 · Face Mimic — copy each expression as it crosses the line.
    // PERFECT / GOOD timing grades, golden faces, a pulsing beat zone.
    // =====================================================================
    public class FaceMimic : GameBase
    {
        static readonly string[] Names = { "SMILE", "OPEN\nMOUTH", "RAISE\nBROWS", "KISS", "CLOSE\nEYES" };
        static readonly string[] Short = { "Smile", "Mouth", "Brows", "Kiss", "Eyes shut" };
        static readonly Color[] KindColors = { UIKit.Lime, UIKit.Coral, UIKit.Sky, UIKit.Purple, UIKit.Calm };
        class Target { public RectTransform rt; public int kind; public bool gold; }
        readonly List<Target> targets = new List<Target>();
        readonly UnityEngine.UI.Image[] meters = new UnityEngine.UI.Image[5];
        UnityEngine.UI.Image zone;
        float spawnIn = 1.2f, speed = 280f, zonePunch;
        const float HitX = -480f, StartX = 1100f;
        int lastKind = -1, spawned;

        protected override int[] StarScores { get { return new[] { 12, 35, 70 }; } }
        protected override string[] Hints { get { return new[] { "Match the face as it crosses the line", "Centre = PERFECT", "Keys: 1 smile · 2 mouth · 3 brows · 4 kiss · Space eyes" }; } }

        protected override void Setup()
        {
            Lives = 5;
            var lane = UIKit.Box(Layer, UIKit.A(UIKit.Card, 0.9f), 0, "Lane");
            lane.rectTransform.PlaceC(0, 40, 4000, 260);
            zone = UIKit.Box(Layer, UIKit.A(UIKit.Lime, 0.14f), 28, "HitZone");
            zone.rectTransform.PlaceC(HitX, 40, 230, 260);
            UIKit.Box(Layer, UIKit.A(UIKit.Lime, 0.5f), 0, "Centre").rectTransform.PlaceC(HitX, 40, 4, 260);
            UIKit.Label(Layer, "MATCH HERE", 16, UIKit.Lime, FontStyle.Bold, TextAnchor.MiddleCenter).rectTransform.PlaceC(HitX, 200, 230, 24);

            for (int i = 0; i < 5; i++)
            {
                float x = (i - 2) * 190f;
                var track = UIKit.Box(Layer, UIKit.Line, 999, "Meter");
                track.rectTransform.PlaceC(x, -250, 170, 12);
                meters[i] = UIKit.Box(track.transform, UIKit.Coral, 999, "Fill");
                meters[i].rectTransform.anchorMin = Vector2.zero; meters[i].rectTransform.anchorMax = new Vector2(0, 1);
                meters[i].rectTransform.offsetMin = Vector2.zero; meters[i].rectTransform.offsetMax = Vector2.zero;
                UIKit.Label(Layer, Short[i], 18, UIKit.Soft, FontStyle.Normal, TextAnchor.MiddleCenter).rectTransform.PlaceC(x, -222, 170, 26);
            }
        }

        float Level(int k)
        {
            switch (k)
            {
                case 0: return In.Smile / 0.5f;
                case 1: return In.Jaw / 0.4f;
                case 2: return In.Brow / 0.45f;
                case 3: return In.Pucker / 0.5f;
                default: return In.EyesClosed ? 1f : Mathf.Min(In.BlinkL, In.BlinkR) / Mathf.Max(0.01f, In.BlinkThreshold);
            }
        }

        bool Active(int k) { return Level(k) >= 1f; }

        protected override void Tick(float dt)
        {
            for (int i = 0; i < 5; i++)
            {
                float l = Mathf.Clamp01(Level(i));
                meters[i].rectTransform.anchorMax = new Vector2(l, 1);
                meters[i].color = l >= 1f ? UIKit.Lime : UIKit.Coral;
            }

            // the zone breathes with the beat and flashes on a hit
            zonePunch = Mathf.MoveTowards(zonePunch, 0f, dt * 3f);
            float beat = 0.5f + 0.5f * Mathf.Cos(Time.time * Mathf.PI * 2f / 0.8f);
            zone.color = UIKit.A(UIKit.Lime, 0.1f + 0.06f * beat + 0.35f * zonePunch);
            zone.rectTransform.localScale = new Vector3(1f + 0.08f * zonePunch, 1f + 0.04f * beat * 0.5f + 0.08f * zonePunch, 1f);

            spawnIn -= dt;
            if (spawnIn <= 0f)
            {
                int k;
                do k = Random.Range(0, 5); while (k == lastKind);
                lastKind = k; spawned++;
                bool gold = spawned > 6 && spawned % 9 == 0;
                var box = UIKit.Box(Layer, gold ? Gold : KindColors[k], 28, "Target");
                box.rectTransform.PlaceC(StartX, 40, 190, 190);
                UIKit.Label(box.transform, Names[k], 30, UIKit.Bg, FontStyle.Bold, TextAnchor.MiddleCenter).rectTransform.Stretch();
                if (gold) UIKit.Label(box.transform, "x3", 20, UIKit.Bg, FontStyle.Bold, TextAnchor.UpperRight).rectTransform.Place(110, 10, 64, 26);
                targets.Add(new Target { rt = box.rectTransform, kind = k, gold = gold });
                spawnIn = Mathf.Max(1.0f, 2.4f - Score * 0.03f);
                speed = Mathf.Min(540f, 280f + Score * 5f);
            }

            for (int i = targets.Count - 1; i >= 0; i--)
            {
                var tg = targets[i];
                var p = tg.rt.anchoredPosition; p.x -= speed * dt; tg.rt.anchoredPosition = p;
                float d = Mathf.Abs(p.x - HitX);
                tg.rt.localScale = Vector3.one * (d < 260f ? 1f + 0.12f * (1f - d / 260f) : 1f);
                if (d < 95f && Active(tg.kind))
                {
                    bool perfect = d < 38f;
                    int pts = (perfect ? 2 : 1) * (tg.gold ? 3 : 1);
                    HitUI(p, pts, tg.gold ? Gold : perfect ? UIKit.Lime : UIKit.Sky, perfect ? "PERFECT" : "GOOD");
                    UIBurst(p, tg.gold ? Gold : KindColors[tg.kind], perfect ? 34 : 22);
                    zonePunch = 1f;
                    if (perfect) Flash(UIKit.Lime, 0.06f);
                    Destroy(tg.rt.gameObject); targets.RemoveAt(i); continue;
                }
                if (p.x < HitX - 120f)
                {
                    PopText(new Vector2(HitX, 160f), "MISSED " + Short[tg.kind].ToUpper(), UIKit.Coral, 26);
                    Hurt(); Destroy(tg.rt.gameObject); targets.RemoveAt(i);
                }
            }
        }
    }
}

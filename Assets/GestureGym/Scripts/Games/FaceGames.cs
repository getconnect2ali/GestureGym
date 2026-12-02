using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;
using Random = UnityEngine.Random;

namespace GestureGym
{
    // =====================================================================
    // 07 · Mouth Monster — open wide to eat, tilt head to move, shut for poison.
    // =====================================================================
    public class MouthMonster : GameBase
    {
        class Item { public Transform t; public bool poison, bounced, gold; public Vector2 v; }
        readonly List<Item> items = new List<Item>();
        Transform monster, mouth, body;
        readonly List<Transform> pupils = new List<Transform>();
        SpriteRenderer bodySr;
        float spawnIn = 1f, chomp, sick;
        int eaten;

        protected override int[] StarScores { get { return new[] { 15, 40, 80 }; } }
        protected override string[] Hints { get { return new[] { "Open your mouth to eat", "Tilt your head to move", "Keep it shut for purple poison", "Keys: arrows + M" }; } }

        protected override void Setup()
        {
            Lives = 5;
            monster = Empty("Monster", new Vector2(0, -HalfH + 1.7f));
            bodySr = Spr("Body", UIKit.Circle, UIKit.Coral, Vector2.zero, Vector2.one * 2.6f, 5, monster);
            body = bodySr.transform;
            for (int s = -1; s <= 1; s += 2)
            {
                Spr("Eye", UIKit.Circle, UIKit.Text, new Vector2(0.5f * s, 0.55f), Vector2.one * 0.55f, 6, monster);
                pupils.Add(Spr("Pupil", UIKit.Circle, UIKit.Bg, new Vector2(0.5f * s, 0.55f), Vector2.one * 0.24f, 7, monster).transform);
            }
            mouth = Spr("Mouth", UIKit.Circle, UIKit.Bg, new Vector2(0, -0.4f), new Vector2(1.2f, 0.15f), 7, monster).transform;
        }

        protected override void Tick(float dt)
        {
            float steer = In.RollRel / 0.35f + (In.Head.x - In.HeadNeutral.x) * 2f;
            float tx = Mathf.Clamp(steer, -1f, 1f) * (HalfW - 1.6f);
            var mp = monster.localPosition;
            float vx = (tx - mp.x) * 10f;
            mp.x = Mathf.Lerp(mp.x, tx, 10f * dt);
            monster.localPosition = mp;
            monster.localEulerAngles = new Vector3(0, 0, Mathf.Clamp(-vx * 1.2f, -12f, 12f));

            bool open = In.Jaw > 0.35f;
            chomp = Mathf.MoveTowards(chomp, 0f, dt * 5f);
            sick = Mathf.MoveTowards(sick, 0f, dt * 1.2f);
            body.localScale = new Vector3(2.6f * (1f + 0.12f * chomp), 2.6f * (1f - 0.08f * chomp), 1f);
            bodySr.color = Color.Lerp(UIKit.Coral, UIKit.Purple, sick);
            mouth.localScale = new Vector3(1.2f, Mathf.Lerp(0.15f, 0.95f, Mathf.Clamp01(In.Jaw / 0.6f)), 1f);

            spawnIn -= dt;
            if (spawnIn <= 0f)
            {
                bool poison = eaten > 2 && Random.value < Mathf.Min(0.35f, 0.22f + eaten * 0.002f);
                bool gold = !poison && eaten > 5 && Random.value < 0.08f;
                var root = Empty(poison ? "Poison" : gold ? "Golden" : "Snack", new Vector2(Random.Range(-HalfW + 1.5f, HalfW - 1.5f), HalfH + 0.6f));
                if (gold) Spr("Halo", UIKit.Ring, UIKit.A(Gold, 0.7f), Vector2.zero, Vector2.one * 1.1f, 7, root);
                Spr("Ball", UIKit.Circle, poison ? UIKit.Purple : gold ? Gold : UIKit.Lime, Vector2.zero, Vector2.one * 0.7f, 8, root);
                if (poison) { Spr("X", UIKit.Square, UIKit.Bg, Vector2.zero, new Vector2(0.4f, 0.08f), 9, root).transform.localEulerAngles = new Vector3(0, 0, 45); Spr("X", UIKit.Square, UIKit.Bg, Vector2.zero, new Vector2(0.4f, 0.08f), 9, root).transform.localEulerAngles = new Vector3(0, 0, -45); }
                float fall = Mathf.Min(7.5f, 3f + eaten * 0.06f) * (gold ? 1.25f : 1f);
                items.Add(new Item { t = root, poison = poison, gold = gold, v = new Vector2(gold ? Random.Range(-1.5f, 1.5f) : 0f, -fall) });
                spawnIn = Mathf.Max(0.5f, 1.3f - eaten * 0.015f);
            }

            Vector2 mouthPos = (Vector2)monster.localPosition + new Vector2(0, -0.4f);
            Item nearest = null; float nd = 99f;
            for (int i = items.Count - 1; i >= 0; i--)
            {
                var it = items[i];
                if (it.bounced) it.v.y -= 12f * dt;
                if (it.gold && !it.bounced && Mathf.Abs(it.t.localPosition.x) > HalfW - 1f) it.v.x = -it.v.x;
                it.t.localPosition += (Vector3)(it.v * dt);
                it.t.Rotate(0, 0, 120f * dt);
                Vector2 d = (Vector2)it.t.localPosition - mouthPos;
                if (!it.bounced && !it.poison && d.magnitude < nd) { nd = d.magnitude; nearest = it; }
                if (!it.bounced && Mathf.Abs(d.x) < 1.1f && Mathf.Abs(d.y) < 0.6f)
                {
                    if (open)
                    {
                        if (it.poison)
                        {
                            Burst(it.t.localPosition, UIKit.Purple, 26, 7f);
                            PopWorld(it.t.localPosition, "POISON!", UIKit.Purple, 36);
                            sick = 1f; Hurt();
                        }
                        else
                        {
                            eaten++; chomp = 1f;
                            Hit(it.t.localPosition, it.gold ? 4 : 1, it.gold ? Gold : UIKit.Lime, it.gold ? "GOLDEN!" : null);
                            Burst(it.t.localPosition, it.gold ? Gold : UIKit.Lime, it.gold ? 30 : 16, it.gold ? 8f : 5f);
                            App.I.Sfx.Tone(140, 0.07f, 0.3f);
                            if (it.gold) { HitStop(0.06f); Shake(0.12f, 0.2f); Flash(Gold, 0.12f); }
                            if (eaten % 15 == 0) Announce("HUNGRIER!", UIKit.Coral, 0.9f);
                        }
                        Destroy(it.t.gameObject); items.RemoveAt(i); continue;
                    }
                    it.bounced = true;
                    it.v = new Vector2(d.x >= 0 ? 4f : -4f, 6f);
                    if (it.poison) { Hit(it.t.localPosition, 1, UIKit.Purple, "BLOCKED"); Burst(it.t.localPosition, UIKit.Purple, 10, 4f, 0.12f, false); }
                }
                if (it.t.localPosition.y < -HalfH - 1f || Mathf.Abs(it.t.localPosition.x) > HalfW + 2f)
                {
                    if (!it.poison && !it.bounced) { PopWorld(new Vector2(it.t.localPosition.x, -HalfH + 0.6f), "MISSED", UIKit.Coral, 24); Hurt(); }
                    Destroy(it.t.gameObject); items.RemoveAt(i);
                }
            }

            // eyes follow the closest snack
            Vector2 look = nearest != null ? Vector2.ClampMagnitude(((Vector2)nearest.t.localPosition - (Vector2)monster.localPosition) * 0.05f, 0.13f) : Vector2.zero;
            for (int s = 0; s < pupils.Count; s++) pupils[s].localPosition = new Vector3(s == 0 ? -0.5f : 0.5f, 0.55f, 0) + (Vector3)look;
        }
    }

    // =====================================================================
    // 08 · Peek-a-Boo Heist — head-coupled 3D window. Lean to peek, duck to hide.
    // =====================================================================
    public class PeekABooHeist : GameBase
    {
        const float W = 16f, Depth = 14f;
        float H;
        readonly List<Transform> keys = new List<Transform>();
        readonly List<float> seen = new List<float>();
        readonly List<Bounds> pillars = new List<Bounds>();
        Material backWall;
        Text banner, keysT;
        float guardIn = 8f, warnT = -1f, scanT = -1f, elapsed;
        bool caught;
        int found;
        Vector3 eye;
        static Mesh cubeMesh, sphereMesh;
        static Shader solid;

        protected override bool CanShake { get { return false; } }
        protected override bool Ambient { get { return false; } }
        protected override int[] StarScores { get { return new[] { 300, 700, 1000 }; } }
        protected override string[] Hints { get { return new[] { "Lean your head to look around pillars", "Keep a key in view to grab it", "GUARD! Duck out of frame", "Keys: arrows lean, H hide" }; } }

        protected override void Setup()
        {
            Lives = 3;
            H = W / Cam.aspect;
            Cam.orthographic = false;
            Cam.backgroundColor = UIKit.Bg;
            eye = new Vector3(0, 0, -15f);

            Solid("Floor", CubeMesh(), new Vector3(0, -H / 2f, Depth / 2f), new Vector3(W, 0.1f, Depth), UIKit.Hex("#1A1C23"));
            Solid("Ceiling", CubeMesh(), new Vector3(0, H / 2f, Depth / 2f), new Vector3(W, 0.1f, Depth), UIKit.Hex("#14161B"));
            Solid("WallL", CubeMesh(), new Vector3(-W / 2f, 0, Depth / 2f), new Vector3(0.1f, H, Depth), UIKit.Hex("#1E2129"));
            Solid("WallR", CubeMesh(), new Vector3(W / 2f, 0, Depth / 2f), new Vector3(0.1f, H, Depth), UIKit.Hex("#1E2129"));
            backWall = Solid("Back", CubeMesh(), new Vector3(0, 0, Depth), new Vector3(W, H, 0.1f), UIKit.Line);

            Vector3[] spots = { new Vector3(-4.5f, 0, 3.5f), new Vector3(4.5f, 0, 3.5f), new Vector3(-1.6f, 0, 6.5f), new Vector3(2.2f, 0, 8.5f), new Vector3(0.2f, 0, 4.2f) };
            for (int si = 0; si < spots.Length; si++)
            {
                var p = spots[si];
                var size = new Vector3(1.6f, H, 1.6f);
                Solid("Pillar", CubeMesh(), p, size, UIKit.Line2);
                pillars.Add(new Bounds(p, size));
                Vector3 dir = p - eye; dir.y = 0; dir.Normalize();
                Vector3 perp = new Vector3(dir.z, 0, -dir.x) * (si % 2 == 0 ? 0.9f : -0.9f);
                // tucked behind the pillar edge: lean the right way to see it
                Vector3 kp = p + dir * 1.5f + perp + new Vector3(0, Random.Range(-H * 0.25f, H * 0.25f), 0);
                Solid("Key", SphereMesh(), kp, Vector3.one * 0.55f, UIKit.Lime);
                keys.Add(World.GetChild(World.childCount - 1)); seen.Add(0f);
            }

            banner = Banner("", UIKit.Coral);
            keysT = UIKit.Label(Layer, "", 24, UIKit.Lime, FontStyle.Bold, TextAnchor.MiddleCenter);
            keysT.rectTransform.PlaceC(0, 470, 500, 34);
        }

        // ---- geometry without colliders or the Standard shader (both get stripped from WebGL builds) ----
        Material Solid(string name, Mesh mesh, Vector3 pos, Vector3 size, Color c)
        {
            if (solid == null) solid = Resources.Load<Shader>("GGSolid");
            var go = new GameObject(name);
            go.transform.SetParent(World, false);
            go.transform.position = pos;
            go.transform.localScale = size;
            go.AddComponent<MeshFilter>().sharedMesh = mesh;
            var mat = new Material(solid);
            mat.color = c;
            go.AddComponent<MeshRenderer>().sharedMaterial = mat;
            return mat;
        }

        static Mesh CubeMesh()
        {
            if (cubeMesh != null) return cubeMesh;
            var v = new List<Vector3>(); var n = new List<Vector3>(); var t = new List<int>();
            Vector3[] dirs = { Vector3.right, Vector3.left, Vector3.up, Vector3.down, Vector3.forward, Vector3.back };
            foreach (var d in dirs)
            {
                Vector3 a = Mathf.Abs(d.y) > 0.5f ? Vector3.forward : Vector3.up;
                Vector3 b = Vector3.Cross(d, a);
                int s = v.Count; Vector3 c = d * 0.5f;
                v.Add(c - a * 0.5f - b * 0.5f); v.Add(c + a * 0.5f - b * 0.5f); v.Add(c + a * 0.5f + b * 0.5f); v.Add(c - a * 0.5f + b * 0.5f);
                for (int k = 0; k < 4; k++) n.Add(d);
                t.AddRange(new[] { s, s + 1, s + 2, s, s + 2, s + 3 });
            }
            cubeMesh = new Mesh();
            cubeMesh.SetVertices(v); cubeMesh.SetNormals(n); cubeMesh.SetTriangles(t, 0);
            cubeMesh.RecalculateBounds();
            return cubeMesh;
        }

        static Mesh SphereMesh()
        {
            if (sphereMesh != null) return sphereMesh;
            const int lon = 16, lat = 10;
            var v = new List<Vector3>(); var t = new List<int>();
            for (int y = 0; y <= lat; y++)
                for (int x = 0; x <= lon; x++)
                {
                    float th = Mathf.PI * y / lat, ph = 2f * Mathf.PI * x / lon;
                    v.Add(new Vector3(Mathf.Sin(th) * Mathf.Cos(ph), Mathf.Cos(th), Mathf.Sin(th) * Mathf.Sin(ph)) * 0.5f);
                }
            for (int y = 0; y < lat; y++)
                for (int x = 0; x < lon; x++)
                {
                    int a = y * (lon + 1) + x, b = a + lon + 1;
                    t.AddRange(new[] { a, b, a + 1, a + 1, b, b + 1 });
                }
            sphereMesh = new Mesh();
            sphereMesh.SetVertices(v);
            var n = new List<Vector3>(); foreach (var p in v) n.Add(p.normalized);
            sphereMesh.SetNormals(n); sphereMesh.SetTriangles(t, 0);
            sphereMesh.RecalculateBounds();
            return sphereMesh;
        }

        /// <summary>Is the straight line from the eye to p blocked by a pillar?</summary>
        bool Blocked(Vector3 from, Vector3 to)
        {
            var ray = new Ray(from, to - from);
            float dist = Vector3.Distance(from, to);
            foreach (var b in pillars)
            {
                float hit;
                if (b.IntersectRay(ray, out hit) && hit < dist - 0.3f) return true;
            }
            return false;
        }

        bool Hidden()
        {
            if (Input.GetKey(KeyCode.H)) return true;
            return In.TrackingActive && (!In.FacePresent || In.Head.y < In.HeadNeutral.y - 0.15f);
        }

        void UpdateCamera()
        {
            Vector2 off = In.Head - In.HeadNeutral;
            float D = 15f;
            if (In.FacePresent) D = 15f * Mathf.Clamp(In.HeadSizeNeutral / Mathf.Max(0.01f, In.HeadSize), 0.6f, 1.6f);
            Vector3 target = new Vector3(off.x * W * 1.6f, off.y * H * 1.6f, -D);
            eye = Vector3.Lerp(eye, target, 0.35f);

            const float n = 0.1f;
            float d = -eye.z;
            float l = (-W / 2f - eye.x) * n / d, r = (W / 2f - eye.x) * n / d;
            float b = (-H / 2f - eye.y) * n / d, t = (H / 2f - eye.y) * n / d;
            Cam.transform.position = eye;
            Cam.transform.rotation = Quaternion.identity;
            Cam.projectionMatrix = Matrix4x4.Frustum(l, r, b, t, n, 80f);
        }

        protected override void Tick(float dt)
        {
            elapsed += dt;
            UpdateCamera();

            for (int i = 0; i < keys.Count; i++)
            {
                var k = keys[i];
                if (!k.gameObject.activeSelf) continue;
                Vector3 v = Cam.WorldToViewportPoint(k.position);
                bool inView = v.z > 0 && v.x > 0.03f && v.x < 0.97f && v.y > 0.03f && v.y < 0.97f;
                bool visible = inView && !Blocked(Cam.transform.position, k.position);
                seen[i] = visible ? seen[i] + dt : Mathf.Max(0f, seen[i] - dt);
                k.localScale = Vector3.one * (0.55f + seen[i] * 0.4f + Mathf.Sin(Time.time * 4f + i) * 0.04f);
                if (seen[i] >= 0.8f)
                {
                    Vector3 sp = Cam.WorldToScreenPoint(k.position);
                    UIBurstAtScreen(sp, UIKit.Lime, 30);
                    k.gameObject.SetActive(false); found++;
                    HitScreen(sp, 100, UIKit.Lime, "KEY " + found + "/" + keys.Count);
                    Flash(UIKit.Lime, 0.12f);
                    if (found == keys.Count - 1) Announce("ONE KEY LEFT!", UIKit.Lime, 0.9f);
                }
            }
            keysT.text = "Keys " + found + " / " + keys.Count;
            if (warnT >= 0f) banner.rectTransform.localScale = Vector3.one * (1f + 0.08f * Mathf.Abs(Mathf.Sin(Time.time * 12f)));
            else banner.rectTransform.localScale = Vector3.one;
            if (found == keys.Count)
            {
                int bonus = Mathf.Max(0, 600 - (int)(elapsed * 5f));
                if (bonus > 0) { AddScore(bonus, false); PopText(new Vector2(0, 40), "SPEED BONUS +" + bonus, Gold, 40); }
                End("Heist complete!"); return;
            }

            if (warnT < 0f && scanT < 0f)
            {
                guardIn -= dt;
                if (guardIn <= 0f) { warnT = 1.8f; banner.text = "GUARD COMING — HIDE!"; App.I.Sfx.Tone(220, 0.3f, 0.5f); Flash(UIKit.Coral, 0.12f); }
            }
            else if (warnT >= 0f)
            {
                warnT -= dt;
                if (warnT < 0f) { scanT = 1.4f; backWall.color = UIKit.Coral; caught = false; }
            }
            else
            {
                scanT -= dt;
                if (!caught && !Hidden()) { caught = true; banner.text = "SPOTTED!"; Hurt(); }
                if (scanT < 0f)
                {
                    if (!caught) { HitUI(new Vector2(0, 180), 50, UIKit.Sky, "UNSEEN"); }
                    backWall.color = UIKit.Line;
                    guardIn = Random.Range(6f, 10f);
                    banner.text = "";
                }
            }
        }
    }
    // =====================================================================
    // 10 · Face-Off Duel — cast spells with face + hand combos against a CPU wizard.
    // =====================================================================
    public class FaceOffDuel : GameBase
    {
        enum Tok { Blink, Brow, Mouth, Smile, Fist, Palm, Point }
        class Spell { public string name; public Tok[] seq; public int dmg, heal; public bool shield; public float cd, ready; }
        class Bolt { public Transform t; public Vector2 from, to; public float p; public int dmg; public bool toCpu; }

        readonly List<Spell> spells = new List<Spell>
        {
            new Spell { name = "Fireball", seq = new[] { Tok.Blink, Tok.Blink, Tok.Fist }, dmg = 15 },
            new Spell { name = "Shield", seq = new[] { Tok.Brow, Tok.Palm }, shield = true, cd = 4f },
            new Spell { name = "Heal", seq = new[] { Tok.Smile, Tok.Point }, heal = 12, cd = 6f },
            new Spell { name = "Mega blast", seq = new[] { Tok.Mouth, Tok.Fist, Tok.Palm }, dmg = 30, cd = 10f },
        };
        readonly List<KeyValuePair<Tok, float>> buffer = new List<KeyValuePair<Tok, float>>();
        readonly List<Bolt> bolts = new List<Bolt>();
        int hp = 100, cpuHp = 100;
        float shieldT, cpuIn = 4f, chargeT = -1f, elapsed;
        Transform me, cpu;
        SpriteRenderer shieldSr, cpuBody;
        Image hpFill, cpuFill;
        Text bufferT, castT;
        readonly Text[] spellRows = new Text[4];

        protected override bool UsesLives { get { return false; } }
        protected override int[] StarScores { get { return new[] { 100, 160, 220 }; } }
        protected override string[] Hints { get { return new[] { "Keys: Space blink · 3 brow · 2 mouth · 1 smile · F fist · P palm · I point" }; } }
        float cpuPunch, mePunch;
        bool enraged;

        protected override void Setup()
        {
            me = Empty("Me", new Vector2(-HalfW * 0.6f, -0.3f));
            Spr("Body", UIKit.Circle, UIKit.Lime, Vector2.zero, Vector2.one * 2.2f, 5, me);
            shieldSr = Spr("Shield", UIKit.Circle, UIKit.A(UIKit.Sky, 0.25f), Vector2.zero, Vector2.one * 3.4f, 6, me);
            cpu = Empty("Rival", new Vector2(HalfW * 0.6f, -0.3f));
            cpuBody = Spr("Body", UIKit.Circle, UIKit.Coral, Vector2.zero, Vector2.one * 2.2f, 5, cpu);
            foreach (var w in new[] { me, cpu })
                for (int s = -1; s <= 1; s += 2) Spr("Eye", UIKit.Circle, UIKit.Bg, new Vector2(0.35f * s, 0.25f), Vector2.one * 0.25f, 7, w);

            hpFill = Bar(-480, "YOU", UIKit.Lime);
            cpuFill = Bar(480, "RIVAL", UIKit.Coral);

            bufferT = UIKit.Label(Layer, "", 26, UIKit.Text, FontStyle.Bold, TextAnchor.MiddleCenter);
            bufferT.rectTransform.PlaceC(0, -170, 1000, 36);
            castT = UIKit.Label(Layer, "", 40, UIKit.Lime, FontStyle.Bold, TextAnchor.MiddleCenter);
            castT.rectTransform.PlaceC(0, 250, 1000, 54);

            var book = UIKit.BorderBox(Layer, UIKit.Card, UIKit.Line, 24, 0, 0, 900, 190, "Spellbook");
            book.transform.parent.Rt().PlaceC(0, -320, 900, 190);
            for (int i = 0; i < spells.Count; i++)
            {
                spellRows[i] = UIKit.Label(book.transform, "", 21, UIKit.Soft);
                spellRows[i].rectTransform.Place(32, 22 + i * 38, 840, 32);
            }

            In.OnBlink += OnBlink; In.OnBrow += OnBrow; In.OnMouth += OnMouth; In.OnSmile += OnSmile; In.OnPose += OnPose;
        }

        protected override void Cleanup()
        {
            if (In == null) return;
            In.OnBlink -= OnBlink; In.OnBrow -= OnBrow; In.OnMouth -= OnMouth; In.OnSmile -= OnSmile; In.OnPose -= OnPose;
        }

        Image Bar(float x, string label, Color c)
        {
            UIKit.Label(Layer, label, 18, UIKit.Muted, FontStyle.Bold, TextAnchor.MiddleCenter).rectTransform.PlaceC(x, 360, 400, 24);
            var track = UIKit.Box(Layer, UIKit.Line, 999, "HP");
            track.rectTransform.PlaceC(x, 330, 400, 18);
            var f = UIKit.Box(track.transform, c, 999, "Fill");
            f.rectTransform.anchorMin = Vector2.zero; f.rectTransform.anchorMax = Vector2.one;
            f.rectTransform.offsetMin = Vector2.zero; f.rectTransform.offsetMax = Vector2.zero;
            return f;
        }

        void OnBlink() { Push(Tok.Blink); }
        void OnBrow() { Push(Tok.Brow); }
        void OnMouth() { Push(Tok.Mouth); }
        void OnSmile() { Push(Tok.Smile); }
        void OnPose(HandPose p)
        {
            if (p == HandPose.Fist) Push(Tok.Fist);
            else if (p == HandPose.Palm || p == HandPose.Four) Push(Tok.Palm);
            else if (p == HandPose.Point || p == HandPose.LShape) Push(Tok.Point);
        }

        void Push(Tok t)
        {
            if (Over || Paused) return;
            buffer.Add(new KeyValuePair<Tok, float>(t, Time.time));
            App.I.Sfx.Tone(440 + (int)t * 60, 0.06f, 0.25f);
            foreach (var s in spells)
            {
                if (Time.time < s.ready || buffer.Count < s.seq.Length) continue;
                bool match = true;
                for (int i = 0; i < s.seq.Length; i++)
                    if (buffer[buffer.Count - s.seq.Length + i].Key != s.seq[i]) { match = false; break; }
                if (match) { Cast(s); buffer.Clear(); return; }
            }
        }

        void Cast(Spell s)
        {
            s.ready = Time.time + s.cd;
            castT.text = s.name.ToUpper() + "!";
            Announce(s.name.ToUpper() + "!", s.dmg >= 30 ? UIKit.Coral : s.shield ? UIKit.Sky : s.heal > 0 ? UIKit.Lime : Gold, s.dmg >= 30 ? 1.2f : 0.9f);
            Flash(s.shield ? UIKit.Sky : UIKit.Lime, 0.08f);
            if (s.heal > 0) PopWorld((Vector2)me.localPosition + Vector2.up * 1.6f, "+" + s.heal + " HP", UIKit.Lime, 32);
            if (s.dmg > 0) Fire(me.localPosition, cpu.localPosition, s.dmg, true, s.dmg >= 30 ? UIKit.Coral : UIKit.Lime);
            if (s.shield) shieldT = 3f;
            if (s.heal > 0) hp = Mathf.Min(100, hp + s.heal);
            App.I.Sfx.Tone(990, 0.2f, 0.4f);
        }

        void Fire(Vector2 from, Vector2 to, int dmg, bool toCpu, Color c)
        {
            var sr = Spr("Bolt", UIKit.Circle, c, from, Vector2.one * (dmg >= 30 ? 1f : 0.6f), 12);
            bolts.Add(new Bolt { t = sr.transform, from = from, to = to, dmg = dmg, toCpu = toCpu });
        }

        protected override void Tick(float dt)
        {
            elapsed += dt;
            buffer.RemoveAll(e => Time.time - e.Value > 3f);
            var sb = new System.Text.StringBuilder();
            foreach (var b in buffer) sb.Append(b.Key).Append("  ›  ");
            bufferT.text = buffer.Count > 0 ? sb.ToString().TrimEnd(' ', '›') : "Start a combo…";

            for (int i = 0; i < spells.Count; i++)
            {
                var s = spells[i];
                float left = s.ready - Time.time;
                string seq = string.Join(" + ", System.Array.ConvertAll(s.seq, x => x.ToString()));
                spellRows[i].text = "<b><color=#F2F2EE>" + s.name + "</color></b>   " + seq + (s.dmg > 0 ? "   ·  " + s.dmg + " dmg" : "") + (left > 0 ? "   <color=#FF7A59>(" + Mathf.CeilToInt(left) + "s)</color>" : "");
            }

            shieldT -= dt;
            shieldSr.enabled = shieldT > 0f;
            if (shieldT > 0f) shieldSr.transform.localScale = Vector3.one * (3.4f + 0.12f * Mathf.Sin(Time.time * 8f));
            cpuPunch = Mathf.MoveTowards(cpuPunch, 0f, dt * 3f);
            mePunch = Mathf.MoveTowards(mePunch, 0f, dt * 3f);
            cpu.localPosition = new Vector2(HalfW * 0.6f + Random.Range(-0.2f, 0.2f) * cpuPunch, -0.3f + Mathf.Sin(Time.time * 1.6f) * 0.12f);
            me.localPosition = new Vector2(-HalfW * 0.6f + Random.Range(-0.2f, 0.2f) * mePunch, -0.3f + Mathf.Sin(Time.time * 1.4f + 1f) * 0.12f);
            if (!enraged && cpuHp <= 50) { enraged = true; cpuBody.color = Color.Lerp(UIKit.Coral, UIKit.Purple, 0.4f); Announce("RIVAL ENRAGED!", UIKit.Coral, 1f); Shake(0.15f, 0.3f); }

            // rival AI
            if (chargeT >= 0f)
            {
                chargeT -= dt;
                cpuBody.transform.localScale = Vector3.one * (2.2f + Mathf.Sin(Time.time * 25f) * 0.15f);
                if (chargeT < 0f)
                {
                    cpuBody.transform.localScale = Vector3.one * 2.2f;
                    Fire(cpu.localPosition, me.localPosition, 12, false, UIKit.Coral);
                    cpuIn = Mathf.Max(enraged ? 1.6f : 2.2f, Random.Range(3.2f, 4.8f) - elapsed * 0.02f - (enraged ? 0.8f : 0f));
                }
            }
            else
            {
                cpuIn -= dt;
                if (cpuIn <= 0f) { chargeT = 1.4f; castT.text = "Rival is charging — shield up!"; }
            }

            for (int i = bolts.Count - 1; i >= 0; i--)
            {
                var b = bolts[i];
                b.p += dt * 1.4f;
                b.t.localPosition = Vector2.Lerp(b.from, b.to, b.p) + Vector2.up * Mathf.Sin(b.p * Mathf.PI) * 1.2f;
                if (b.p < 1f) continue;
                if (b.toCpu)
                {
                    cpuHp -= b.dmg; cpuPunch = 1f;
                    Hit(b.to + Vector2.up * 1.4f, b.dmg, b.dmg >= 30 ? UIKit.Coral : UIKit.Lime, "-" + b.dmg + " HP", false);
                    App.I.Sfx.Drum(0.6f);
                    Burst(b.to, b.dmg >= 30 ? UIKit.Coral : UIKit.Lime, b.dmg >= 30 ? 40 : 24, b.dmg >= 30 ? 10f : 7f);
                    HitStop(b.dmg >= 30 ? 0.12f : 0.05f); Shake(b.dmg >= 30 ? 0.4f : 0.15f, 0.3f);
                }
                else if (shieldT > 0f) { castT.text = "Blocked!"; App.I.Sfx.Tone(1200, 0.1f, 0.4f); Burst(b.to, UIKit.Sky, 20, 6f); Hit(b.to + Vector2.up * 1.4f, 5, UIKit.Sky, "BLOCKED"); }
                else
                {
                    hp -= b.dmg; mePunch = 1f; App.I.Sfx.Bad(); Burst(b.to, UIKit.Coral, 24, 7f);
                    Miss(b.to + Vector2.up * 1.4f, "-" + b.dmg + " HP");
                    Shake(0.3f, 0.35f); Flash(UIKit.Coral, 0.25f); HitStop(0.06f);
                }
                Destroy(b.t.gameObject); bolts.RemoveAt(i);
            }

            hpFill.rectTransform.anchorMax = new Vector2(Mathf.Clamp01(hp / 100f), 1);
            cpuFill.rectTransform.anchorMax = new Vector2(Mathf.Clamp01(cpuHp / 100f), 1);

            if (cpuHp <= 0) { AddScore(Mathf.Max(0, hp), false); End("You win!"); }
            else if (hp <= 0) End("Defeated");
        }
    }
}

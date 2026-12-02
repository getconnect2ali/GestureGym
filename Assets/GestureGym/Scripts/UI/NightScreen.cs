using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

namespace GestureGym
{
    /// <summary>Home of the 30-night Wind-down program: tonight's session, morning check-in, the 30-night path, milestones and a sleep log.</summary>
    public class NightScreen : MonoBehaviour
    {
        RectTransform col;
        float W, y;
        bool narrow;
        int sw, sh;
        readonly List<Chip> bedChips = new List<Chip>();

        public static GameObject Create()
        {
            var go = new GameObject("Night");
            go.AddComponent<NightScreen>().Build();
            return go;
        }

        float Pad { get { return narrow ? 24 : 36; } }

        void Build()
        {
            sw = Screen.width; sh = Screen.height;
            var cs = UIKit.CanvasSize();
            W = Mathf.Min(1200f, cs.x - 48f);
            narrow = W < 800f;
            var canvas = UIKit.MakeCanvas("NightCanvas", 0);
            canvas.transform.SetParent(transform, false);
            var root = (RectTransform)canvas.transform;
            UIKit.Box(root, NightProgram.Sky, 0, "Background").rectTransform.Stretch();
            // soft stars
            var rnd = new System.Random(5);
            for (int i = 0; i < 40; i++)
            {
                var s = UIKit.Dot(root, UIKit.A(NightProgram.Moon, 0.05f + (float)rnd.NextDouble() * 0.12f), "Star");
                float d = 2f + (float)rnd.NextDouble() * 3f;
                s.rectTransform.anchorMin = s.rectTransform.anchorMax = new Vector2((float)rnd.NextDouble(), (float)rnd.NextDouble());
                s.rectTransform.sizeDelta = Vector2.one * d;
            }

            var view = UIKit.Node(root, "Viewport").Stretch();
            view.gameObject.AddComponent<RectMask2D>();
            view.gameObject.AddComponent<Image>().color = new Color(0, 0, 0, 0);
            var content = UIKit.Node(view, "Content");
            content.anchorMin = new Vector2(0, 1); content.anchorMax = new Vector2(1, 1); content.pivot = new Vector2(0.5f, 1);
            var scroll = view.gameObject.AddComponent<ScrollRect>();
            scroll.content = content; scroll.viewport = view; scroll.horizontal = false;
            scroll.movementType = ScrollRect.MovementType.Clamped; scroll.scrollSensitivity = 60f;
            col = UIKit.Node(content, "Column");
            col.anchorMin = col.anchorMax = new Vector2(0.5f, 1); col.pivot = new Vector2(0.5f, 1);

            y = 32;
            Header();
            Morning();
            Tonight();
            Path();
            Milestones();
            SleepLogCard();
            UIKit.Label(col, "A wellness routine, not medical treatment. If poor sleep lasts for weeks or affects your days, talk to a doctor. Insomnia is very treatable, and CBT-I is the usual first treatment.", 15, UIKit.Muted)
                .rectTransform.Place(0, y, W, 50);
            y += 100;
            col.sizeDelta = new Vector2(W, y);
            content.sizeDelta = new Vector2(0, y);
        }

        Transform Card(string title, string sub, float h, Color accent)
        {
            var c = UIKit.BorderBox(col, UIKit.A(UIKit.Card, 0.92f), UIKit.Line, 28, 0, y, W, h, title);
            UIKit.Box(c.transform, accent, 999, "Accent").rectTransform.Place(Pad, 34, 10, 10);
            UIKit.Label(c.transform, title, 26, UIKit.Text, FontStyle.Bold).rectTransform.Place(Pad + 22, 22, W - Pad * 2, 34);
            if (sub != null) UIKit.Label(c.transform, sub, 16, UIKit.Muted).rectTransform.Place(Pad, 62, W - Pad * 2, 44);
            y += h + 24;
            return c.transform;
        }

        // ---------------------------------------------------------------- sections
        void Header()
        {
            UIKit.Btn(col, "<", UIKit.Card, UIKit.Text, 30, () => App.I.ShowMenu(), 16, UIKit.Line2).Rt().Place(0, y, 56, 56);
            UIKit.Label(col, "Night Wind-down", narrow ? 38 : 52, UIKit.Text, FontStyle.Bold).rectTransform.Place(76, y - 2, W - 76, 64);
            y += 78;
            UIKit.Label(col, "A short, camera-guided session before bed, built from research on breathing, muscle relaxation and bedtime worry. One night at a time, for 30 nights.", narrow ? 17 : 19, UIKit.Soft)
                .rectTransform.Place(0, y, Mathf.Min(W, 900), 56);
            y += narrow ? 90 : 76;
        }

        void Morning()
        {
            var e = NightProgram.PendingMorning;
            if (e == null) return;
            float h = narrow ? 430 : 300;
            var c = Card("Good morning. How did you sleep?", "After night " + e.night + ". Your answers build your sleep log below.", h, NightProgram.Moon);
            float ry = 112;
            var q = new List<Chip>();
            float x = Pad, cw = narrow ? (W - Pad * 2 - 8) / 2f : (W - Pad * 2 - 4 * 10) / 5f;
            for (int i = 0; i < 5; i++)
            {
                int v = i; Chip chip = null;
                chip = Chip.Create(c, NightProgram.Quality[i], NightProgram.Moon, () => { foreach (var o in q) o.Select(o == chip); NightProgram.Answer(e, v, -1); App.I.Sfx.Tone(392 + v * 40, 0.1f, 0.2f); Refresh(e); }, 17);
                if (narrow) chip.Button.Rt().Place(Pad + (i % 2) * (cw + 8), ry + (i / 2) * 56, cw, 48);
                else chip.Button.Rt().Place(x + i * (cw + 10), ry, cw, 50);
                chip.Select(e.quality == i);
                q.Add(chip);
            }
            ry += narrow ? 3 * 56 + 14 : 74;
            UIKit.Label(c, "Time to fall asleep", 17, UIKit.Soft, FontStyle.Bold).rectTransform.Place(Pad, ry, 300, 24);
            ry += 32;
            var l = new List<Chip>();
            float lw = narrow ? W - Pad * 2 : 200;
            for (int i = 0; i < 3; i++)
            {
                int v = i; Chip chip = null;
                chip = Chip.Create(c, NightProgram.Latency[i], UIKit.Lavender, () => { foreach (var o in l) o.Select(o == chip); NightProgram.Answer(e, -1, v); App.I.Sfx.Tone(330 + v * 40, 0.1f, 0.2f); Refresh(e); }, 17);
                chip.Button.Rt().Place(narrow ? Pad + i * ((W - Pad * 2) / 3f) : Pad + i * (lw + 10), ry, narrow ? (W - Pad * 2) / 3f - 8 : lw, 48);
                chip.Select(e.latency == i);
                l.Add(chip);
            }
            string todo = PlayerPrefs.GetString("night_todo", "");
            if (todo.Length > 0 && !narrow)
                UIKit.Label(c, "Last night you parked: " + todo.Replace("\n", "  ·  "), 15, UIKit.Muted).rectTransform.Place(Pad + 3 * (lw + 10) + 10, ry - 4, W - Pad * 2 - 3 * (lw + 10) - 10, 56);
        }

        void Update()
        {
            // reflow when the window is resized or a phone is rotated
            if (Screen.width != sw || Screen.height != sh) App.I.ShowNight();
        }

        void Refresh(SleepLog e)
        {
            if (e.quality >= 0 && e.latency >= 0) App.I.ShowNight();
        }

        void Tonight()
        {
            bool fin = NightProgram.Finished;
            int n = NightProgram.Current;
            var st = NightProgram.StageFor(n);
            float h = narrow ? 720 : 420;
            var c = UIKit.BorderBox(col, UIKit.A(UIKit.Card, 0.92f), UIKit.A(UIKit.Lavender, 0.45f), 30, 0, y, W, h, "Tonight").transform;
            y += h + 24;

            // moon progress ring
            float ring = narrow ? 220 : 260, rx = narrow ? (W - ring) / 2f : Pad + 10, ry = narrow ? 36 : (h - ring) / 2f - 10;
            var bg = UIKit.Node(c, "RingBg"); bg.Place(rx, ry, ring, ring);
            var bgi = bg.gameObject.AddComponent<Image>(); bgi.sprite = UIKit.Ring; bgi.color = UIKit.A(UIKit.Text, 0.07f); bgi.raycastTarget = false;
            var fill = UIKit.Node(c, "Ring").Place(rx, ry, ring, ring).gameObject.AddComponent<Image>();
            fill.sprite = UIKit.Ring; fill.type = Image.Type.Filled; fill.fillMethod = Image.FillMethod.Radial360;
            fill.fillOrigin = (int)Image.Origin360.Top; fill.fillClockwise = true; fill.raycastTarget = false;
            fill.color = UIKit.Lavender; fill.fillAmount = NightProgram.Done / (float)NightProgram.Nights;
            float m = ring * 0.42f;
            UIKit.Dot(c, NightProgram.Moon, "Moon").rectTransform.Place(rx + ring / 2f - m / 2f, ry + ring / 2f - m / 2f - 18, m, m);
            float phase = Mathf.Lerp(0.15f, 1.15f, NightProgram.Done / (float)NightProgram.Nights); // the moon fills up as nights add up
            UIKit.Dot(c, Color.Lerp(NightProgram.Sky, UIKit.Card, 0.92f), "Shadow").rectTransform.Place(rx + ring / 2f - m / 2f + m * phase * 0.9f, ry + ring / 2f - m / 2f - 18 - m * 0.06f, m, m);
            UIKit.Label(c, NightProgram.Done + " / 30", 24, UIKit.Text, FontStyle.Bold, TextAnchor.MiddleCenter).rectTransform.Place(rx, ry + ring / 2f + m / 2f - 6, ring, 32);
            UIKit.Label(c, "nights", 14, UIKit.Muted, FontStyle.Normal, TextAnchor.MiddleCenter).rectTransform.Place(rx, ry + ring / 2f + m / 2f + 24, ring, 20);

            float tx = narrow ? Pad : rx + ring + 48, tw = narrow ? W - Pad * 2 : W - tx - Pad, ty = narrow ? ry + ring + 28 : 40;
            string tag = fin ? "PROGRAM COMPLETE" : NightProgram.DoneTonight ? "DONE TONIGHT  ·  NIGHT " + n + " OF 30" : "TONIGHT  ·  NIGHT " + n + " OF 30";
            UIKit.Label(c, tag + "  ·  STAGE " + (Array.IndexOf(NightProgram.Stages, st) + 1) + " OF 4", 15, UIKit.Lavender, FontStyle.Bold).rectTransform.Place(tx, ty, tw, 22);
            ty += 34;
            UIKit.Label(c, fin ? "30 nights. You built a routine." : st.Name, narrow ? 38 : 48, UIKit.Text, FontStyle.Bold).rectTransform.Place(tx, ty, tw, 60);
            ty += narrow ? 58 : 64;
            UIKit.Label(c, st.Goal, 19, UIKit.Soft).rectTransform.Place(tx, ty, tw, 56);
            ty += 62;
            UIKit.Label(c, "About " + NightProgram.Minutes(n) + " min:  " + NightProgram.Outline(n), 16, UIKit.Muted).rectTransform.Place(tx, ty, tw, 48);
            ty += narrow ? 64 : 58;

            string label = fin ? "Do the night-30 routine" : NightProgram.DoneTonight ? "Replay tonight" : "Start night " + n;
            float bw = narrow ? tw : 250;
            UIKit.Btn(c, label, UIKit.Lavender, UIKit.Dusk, 21, () => App.I.StartNight(n)).Rt().Place(tx, ty, bw, 62);
            if (fin)
                UIKit.Btn(c, "Restart the 30 nights", UIKit.Card, UIKit.Text, 17, () => { NightProgram.Restart(); App.I.ShowNight(); }, 999, UIKit.Line2).Rt().Place(narrow ? tx : tx + bw + 14, narrow ? ty + 72 : ty, narrow ? tw : 240, 62);
            else if (NightProgram.DoneTonight)
                UIKit.Label(c, "Night " + Mathf.Min(30, n + 1) + " unlocks tomorrow evening.", 15, UIKit.Muted, FontStyle.Normal, TextAnchor.MiddleLeft).rectTransform.Place(narrow ? tx : tx + bw + 16, narrow ? ty + 70 : ty, narrow ? tw : tw - bw - 16, 62);
            ty += narrow ? (fin || NightProgram.DoneTonight ? 140 : 80) : 84;

            // bedtime
            UIKit.Label(c, "My bedtime", 16, UIKit.Soft, FontStyle.Bold).rectTransform.Place(tx, ty + 12, 140, 24);
            int[] times = { 21 * 60 + 30, 22 * 60, 22 * 60 + 30, 23 * 60, 23 * 60 + 30, 0 };
            float bx = tx + 130, cw = narrow ? (tw - 130 - 5 * 6) / 6f : 82;
            bedChips.Clear();
            foreach (var t in times)
            {
                int v = t; Chip chip = null;
                chip = Chip.Create(c, NightProgram.Clock(t), UIKit.Lavender, () => { NightProgram.Bedtime = v; foreach (var o in bedChips) o.Select(o == chip); App.I.Sfx.Tone(440, 0.08f, 0.2f); }, 15);
                chip.Button.Rt().Place(bx, ty, cw, 46);
                chip.Select(NightProgram.Bedtime == t);
                bedChips.Add(chip);
                bx += cw + 6;
            }
        }

        void Path()
        {
            int per = narrow ? 6 : 15;
            int rows = Mathf.CeilToInt(30f / per);
            float node = narrow ? 44 : 50, gap = (W - Pad * 2 - per * node) / Mathf.Max(1, per - 1);
            float h = 120 + rows * (node + 40) + 10;
            var c = Card("Your 30 nights", "Stages: Settle (1–7) · Release (8–14) · Quiet mind (15–21) · Deep rest (22–30). Missing a night never resets your progress.", h, UIKit.Lavender);
            int done = NightProgram.Done, cur = NightProgram.Current;
            for (int i = 1; i <= 30; i++)
            {
                int k = i - 1;
                float x = Pad + (k % per) * (node + gap), ny = 122 + (k / per) * (node + 40);
                bool isDone = i <= done, isCur = i == cur && !NightProgram.Finished && !NightProgram.DoneTonight;
                int night = i;
                bool milestone = Array.Exists(NightProgram.Milestones, m => m.Night == night);
                Image dot = UIKit.Dot(c, isDone ? UIKit.Lavender : isCur ? UIKit.A(UIKit.Lavender, 0.25f) : UIKit.A(UIKit.Text, 0.06f), "Night");
                dot.rectTransform.Place(x, ny, node, node);
                if (isCur || milestone)
                {
                    var r = UIKit.Node(c, "Ring").Place(x - 4, ny - 4, node + 8, node + 8).gameObject.AddComponent<Image>();
                    r.sprite = UIKit.Ring; r.color = milestone ? NightProgram.Moon : UIKit.Lavender; r.raycastTarget = false;
                }
                UIKit.Label(c, i.ToString(), 17, isDone ? UIKit.Dusk : UIKit.Soft, FontStyle.Bold, TextAnchor.MiddleCenter).rectTransform.Place(x, ny, node, node);
            }
            UIKit.Label(c, "Gold rings mark milestones.", 14, UIKit.Muted, FontStyle.Normal, TextAnchor.UpperRight).rectTransform.Place(W - Pad - 300, 28, 300, 20);
        }

        void Milestones()
        {
            var ms = NightProgram.Milestones;
            float rowH = narrow ? 110 : 84;
            float h = 96 + ms.Length * rowH;
            var c = Card("Milestones", null, h, NightProgram.Moon);
            int done = NightProgram.Done;
            for (int i = 0; i < ms.Length; i++)
            {
                var m = ms[i];
                bool open = done >= m.Night;
                float ry = 80 + i * rowH;
                UIKit.Dot(c, open ? NightProgram.Moon : UIKit.A(UIKit.Text, 0.08f), "Badge").rectTransform.Place(Pad, ry + 6, 44, 44);
                UIKit.Label(c, m.Night.ToString(), 16, open ? UIKit.Dusk : UIKit.Muted, FontStyle.Bold, TextAnchor.MiddleCenter).rectTransform.Place(Pad, ry + 6, 44, 44);
                UIKit.Label(c, m.Title + (open ? "" : "  ·  unlocks on night " + m.Night), 19, open ? UIKit.Text : UIKit.Muted, FontStyle.Bold).rectTransform.Place(Pad + 62, ry, W - Pad * 2 - 62, 26);
                UIKit.Label(c, open ? m.Tip + (m.Source != null ? "  (" + m.Source + ")" : "") : "Keep going to reveal this tip.", 15, open ? UIKit.Soft : UIKit.Muted)
                    .rectTransform.Place(Pad + 62, ry + 28, W - Pad * 2 - 62, rowH - 30);
            }
        }

        void SleepLogCard()
        {
            var all = NightProgram.Entries;
            var rated = new List<SleepLog>();
            foreach (var e in all) if (e.quality >= 0) rated.Add(e);
            int show = Mathf.Min(14, rated.Count);
            float h = show == 0 ? 160 : 400;
            var c = Card("Sleep log", show == 0 ? null : "How you said you slept the morning after each wind-down (last " + show + ").", h, UIKit.Calm);
            if (show == 0)
            {
                UIKit.Label(c, "Finish a wind-down tonight. Tomorrow morning we'll ask how you slept and start your log.", 17, UIKit.Muted).rectTransform.Place(Pad, 76, W - Pad * 2, 50);
                return;
            }
            float q = 0, fast = 0; int ql = 0;
            foreach (var e in rated) { q += e.quality; if (e.latency >= 0) { ql++; if (e.latency == 0) fast++; } }
            UIKit.Label(c, "Average: " + NightProgram.Quality[Mathf.Clamp(Mathf.RoundToInt(q / rated.Count), 0, 4)] + (ql > 0 ? "   ·   Asleep in under 15 min on " + Mathf.RoundToInt(fast * 100f / ql) + "% of nights" : ""), 17, UIKit.Soft, FontStyle.Bold)
                .rectTransform.Place(Pad, 108, W - Pad * 2, 26);
            float areaTop = 150, areaH = 170, bw = (W - Pad * 2) / 14f;
            for (int i = 0; i < show; i++)
            {
                var e = rated[rated.Count - show + i];
                float bh = Mathf.Lerp(16f, areaH, e.quality / 4f);
                float x = Pad + i * bw;
                UIKit.Box(c, UIKit.A(UIKit.Text, 0.05f), 10, "Track").rectTransform.Place(x + bw * 0.2f, areaTop, bw * 0.6f, areaH);
                UIKit.Box(c, Color.Lerp(UIKit.Coral, UIKit.Calm, e.quality / 4f), 10, "Bar").rectTransform.Place(x + bw * 0.2f, areaTop + areaH - bh, bw * 0.6f, bh);
                UIKit.Label(c, "N" + e.night, 13, UIKit.Muted, FontStyle.Normal, TextAnchor.MiddleCenter).rectTransform.Place(x, areaTop + areaH + 8, bw, 20);
            }
        }
    }
}

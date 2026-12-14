using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

namespace GestureGym
{
    /// <summary>
    /// Home page: hero with live tracking, Unwind (profession-based calm reset), the 10-game arcade,
    /// how-it-works and footer. Reflows for desktop, small laptops and phones (portrait or landscape).
    /// </summary>
    public class MenuScreen : MonoBehaviour
    {
        static readonly string[] FilterNames = { "All", "Eyes", "Face", "Hands" };
        static readonly int[] BodyPoints = { 0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28 };

        GameObject canvasGo;
        RectTransform col, grid, live, routineBox;
        ScrollRect scroll;
        float W, y, gamesY, contentH;
        bool narrow, phone;
        int filter;
        int sw, sh;
        readonly List<Chip> filterChips = new List<Chip>();
        readonly List<Chip> profChips = new List<Chip>();
        readonly List<Chip> lenChips = new List<Chip>();
        Text camStatus, liveLabel, startLabel;
        Image[] faceDots, handDots, bodyDots;
        Vector2[] staticFace, staticHand, staticBody;

        public static GameObject Create()
        {
            var go = new GameObject("Menu");
            go.AddComponent<MenuScreen>().Build();
            return go;
        }

        void Build()
        {
            sw = Screen.width; sh = Screen.height;
            filterChips.Clear(); profChips.Clear(); lenChips.Clear();
            var cs = UIKit.CanvasSize();
            float pad = cs.x < 900 ? 24f : 64f;
            W = Mathf.Min(1600f, cs.x - pad * 2);
            narrow = W < 1100f;
            phone = W < 720f;

            var canvas = UIKit.MakeCanvas("MenuCanvas", 0);
            canvasGo = canvas.gameObject;
            canvas.transform.SetParent(transform, false);
            var root = (RectTransform)canvas.transform;
            UIKit.Box(root, UIKit.Bg, 0, "Background").rectTransform.Stretch();

            var view = UIKit.Node(root, "Viewport").Stretch();
            view.gameObject.AddComponent<RectMask2D>();
            view.gameObject.AddComponent<Image>().color = new Color(0, 0, 0, 0);
            var content = UIKit.Node(view, "Content");
            content.anchorMin = new Vector2(0, 1); content.anchorMax = new Vector2(1, 1); content.pivot = new Vector2(0.5f, 1);
            content.anchoredPosition = Vector2.zero;
            scroll = view.gameObject.AddComponent<ScrollRect>();
            scroll.content = content; scroll.viewport = view; scroll.horizontal = false;
            scroll.movementType = ScrollRect.MovementType.Clamped; scroll.scrollSensitivity = 60f;

            col = UIKit.Node(content, "Column");
            col.anchorMin = col.anchorMax = new Vector2(0.5f, 1); col.pivot = new Vector2(0.5f, 1);
            col.anchoredPosition = Vector2.zero;

            y = 36;
            Header();
            GymBanner();
            Hero();
            bool evening = System.DateTime.Now.Hour >= 19 || System.DateTime.Now.Hour < 4 || NightProgram.NearBedtime;
            if (evening) Night();
            Unwind();
            if (!evening) Night();
            Games();
            Steps();
            Footer();
            contentH = y;
            col.sizeDelta = new Vector2(W, contentH);
            content.sizeDelta = new Vector2(0, contentH);
        }

        void ScrollTo(float targetY)
        {
            float view = ((RectTransform)scroll.viewport).rect.height;
            float max = Mathf.Max(1f, contentH - view);
            scroll.verticalNormalizedPosition = 1f - Mathf.Clamp01((targetY - 20f) / max);
        }

        // ---------------------------------------------------------------- header
        void Header()
        {
            var logo = UIKit.Box(col, UIKit.Lime, 16, "Logo");
            logo.rectTransform.Place(0, y, 56, 56);
            EyeGlyph(logo.transform, 28, 28, 40, UIKit.Bg, UIKit.Lime);
            UIKit.Label(col, "Gesture Gym", phone ? 26 : 30, UIKit.Text, FontStyle.Bold).rectTransform.Place(72, y + 11, 300, 40);

            float x = W;
            if (!phone)
            {
                x -= 220;
                UIKit.Btn(col, "Start a reset", UIKit.Calm, UIKit.Dusk, 20, StartReset).Rt().Place(x, y, 220, 56);
                x -= 160;
            }
            else x -= 140;
            UIKit.Btn(col, "Settings", UIKit.Bg, UIKit.Text, 19, () => App.I.ShowSettings(), 999, UIKit.Line2).Rt().Place(x, y, phone ? 140 : 145, 56);
            x -= phone ? 130 : 140;
            UIKit.Btn(col, "Profile", UIKit.Bg, UIKit.Text, 19, () => App.I.ShowProfile(0), 999, UIKit.Line2).Rt().Place(x, y, phone ? 120 : 130, 56);
            if (!phone)
            {
                x -= 150;
                UIKit.Btn(col, "Feedback", UIKit.Bg, UIKit.Sky, 19, () => FeedbackPanel.Show(col, "menu_header"), 999, UIKit.Line2).Rt().Place(x, y, 140, 56);
            }
            camStatus = UIKit.Label(col, "", 17, UIKit.Muted, FontStyle.Normal, TextAnchor.MiddleRight);
            camStatus.rectTransform.Place(x - 380, y, 360, 56);
            camStatus.gameObject.SetActive(W >= 1500);
            y += phone ? 100 : 124;
        }

        void StartReset() { App.I.StartUnwind(Settings.Profession, Settings.SessionMinutes); }

        // ---------------------------------------------------------------- gym tracker (one tap to switch)
        void OpenGym()
        {
            Backend.Track("gym_tracker_open", "{\"from\":\"menu\"}");
            GestureBridge.OpenUrl("gym/index.html");
        }

        void GymBanner()
        {
            float h = phone ? 112 : 100;
            var b = UIKit.Btn(col, "", UIKit.Card, UIKit.Text, 18, OpenGym, 26, UIKit.Line2);
            b.Rt().Place(0, y, W, h);
            var t = b.transform;
            var ic = UIKit.Box(t, UIKit.Lime, 18, "GymIcon");
            ic.rectTransform.Place(18, (h - 64) / 2, 64, 64);
            UIKit.Box(ic.transform, UIKit.Bg, 2, "Bar").rectTransform.Place(16, 29, 32, 6);
            UIKit.Box(ic.transform, UIKit.Bg, 3, "PlateL").rectTransform.Place(12, 19, 8, 26);
            UIKit.Box(ic.transform, UIKit.Bg, 3, "PlateR").rectTransform.Place(44, 19, 8, 26);
            UIKit.Box(ic.transform, UIKit.Bg, 2, "CapL").rectTransform.Place(6, 25, 6, 14);
            UIKit.Box(ic.transform, UIKit.Bg, 2, "CapR").rectTransform.Place(52, 25, 6, 14);
            float tx = 100, right = phone ? 56 : 200;
            UIKit.Label(t, "NEW  ·  GYM TRACKER", phone ? 13 : 14, UIKit.Lime, FontStyle.Bold).rectTransform.Place(tx, phone ? 18 : 20, W - tx - right, 22);
            UIKit.Label(t, phone ? "Weekly gym plan with a 3D form coach" : "Your weekly gym plan with a 3D form coach, sets, rest timer and body progress",
                phone ? 19 : 21, UIKit.Text, FontStyle.Bold).rectTransform.Place(tx, phone ? 42 : 46, W - tx - right, phone ? 54 : 32);
            if (phone)
                UIKit.Label(t, "\u203A", 44, UIKit.Lime, FontStyle.Bold, TextAnchor.MiddleCenter).rectTransform.Place(W - 52, 0, 40, h);
            else
            {
                UIKit.Box(t, UIKit.Lime, 999, "OpenPill").rectTransform.Place(W - 176, (h - 52) / 2, 154, 52);
                UIKit.Label(t, "Open  \u2192", 19, UIKit.Bg, FontStyle.Bold, TextAnchor.MiddleCenter).rectTransform.Place(W - 176, (h - 52) / 2, 154, 52);
            }
            y += h + (phone ? 28 : 40);
        }

        // ---------------------------------------------------------------- hero
        void Hero()
        {
            float top = y;
            float textW = narrow ? W : W - 600;
            UIKit.Label(col, phone ? "DESK BREAKS + WEBCAM ARCADE" : "DESK BREAKS + WEBCAM ARCADE  ·  RUNS IN YOUR BROWSER", phone ? 15 : 18, UIKit.Calm, FontStyle.Bold)
                .rectTransform.Place(0, y, textW, 26);
            y += 40;
            int hs = phone ? 54 : narrow ? 76 : 96;
            var h = UIKit.Label(col, "Reset your body\nin 3 minutes.", hs, UIKit.Text, FontStyle.Bold);
            h.lineSpacing = 0.92f;
            h.rectTransform.Place(0, y, textW, hs * 2.3f);
            y += hs * 2.3f + 16;
            var sub = "Calm, camera-guided desk breaks built on published research, for people with long, hectic workdays. Plus 10 playful games that train your hands, eyes and face. No download, works on your phone too.";
            int ss = phone ? 20 : 24;
            UIKit.Label(col, sub, ss, UIKit.Soft).rectTransform.Place(0, y, Mathf.Min(textW, 820), ss * 5);
            y += phone ? ss * 6.6f : ss * 4.6f;

            float bw = phone ? W : 300;
            var start = UIKit.Btn(col, "Start a " + Settings.SessionMinutes + "-min reset", UIKit.Calm, UIKit.Dusk, 22, StartReset);
            start.Rt().Place(0, y, bw, 66);
            startLabel = start.GetComponentInChildren<Text>();
            UIKit.Btn(col, "Play the arcade", UIKit.Bg, UIKit.Text, 22, () => ScrollTo(gamesY), 999, UIKit.Line2).Rt().Place(phone ? 0 : bw + 16, phone ? y + 78 : y, phone ? W : 250, 66);
            y += phone ? 160 : 94;
            UIKit.Label(col, "Your camera never leaves your device. Tracking runs locally.", phone ? 15 : 18, UIKit.Muted).rectTransform.Place(0, y, textW, 26);
            y += 50;

            float side = narrow ? Mathf.Min(W, 560f) : 560f;
            float px = narrow ? (W - side) * 0.5f : W - side, py = narrow ? y + 10 : top - 10;
            LivePanel(px, py, side);
            if (narrow) y = py + side + 60;
            else y = Mathf.Max(y, top + side) + 70;
        }

        void LivePanel(float x, float py, float side)
        {
            var panel = UIKit.BorderBox(col, UIKit.Card, UIKit.Line, 32, x, py, side, side, "LivePanel");
            live = panel.rectTransform;
            float g = (side - 3) / 4f;
            for (int i = 1; i < 4; i++)
            {
                UIKit.Box(live, UIKit.Line, 0, "GridH").rectTransform.Place(0, i * g, side - 3, 1);
                UIKit.Box(live, UIKit.Line, 0, "GridV").rectTransform.Place(i * g, 0, 1, side - 3);
            }
            liveLabel = UIKit.Label(live, "", 14, UIKit.Muted, FontStyle.Bold);
            liveLabel.rectTransform.Place(22, 18, side - 44, 40);

            staticFace = new[] { new Vector2(.44f, .74f), new Vector2(.56f, .74f), new Vector2(.5f, .68f), new Vector2(.46f, .62f), new Vector2(.54f, .62f), new Vector2(.5f, .61f), new Vector2(.5f, .63f),
                                 new Vector2(.5f, .86f), new Vector2(.5f, .56f), new Vector2(.4f, .7f), new Vector2(.6f, .7f), new Vector2(.44f, .77f), new Vector2(.56f, .77f) };
            // 40 more, smaller dots that fill in the face (same order as FACE_POINTS in tracking.js)
            var extra = new System.Collections.Generic.List<Vector2>();
            for (int k = 0; k < 18; k++)   // outline
            {
                float a = (80f - 20f * k) * Mathf.Deg2Rad;
                extra.Add(new Vector2(.5f + Mathf.Cos(a) * .1f, .71f + Mathf.Sin(a) * .15f));
            }
            extra.AddRange(new[] {
                new Vector2(.41f, .79f), new Vector2(.47f, .785f), new Vector2(.59f, .79f), new Vector2(.53f, .785f),                 // brows
                new Vector2(.41f, .74f), new Vector2(.47f, .74f), new Vector2(.44f, .755f), new Vector2(.44f, .727f),                 // eye
                new Vector2(.53f, .74f), new Vector2(.59f, .74f), new Vector2(.56f, .755f), new Vector2(.56f, .727f),                 // eye
                new Vector2(.5f, .72f), new Vector2(.5f, .665f), new Vector2(.478f, .655f), new Vector2(.522f, .655f),               // nose
                new Vector2(.5f, .642f), new Vector2(.5f, .592f), new Vector2(.474f, .635f), new Vector2(.526f, .635f), new Vector2(.474f, .6f), new Vector2(.526f, .6f) });  // lips
            var all = new System.Collections.Generic.List<Vector2>(staticFace);
            all.AddRange(extra);
            staticFace = all.ToArray();
            System.Func<int, bool> eyeDot = q => q < 2 || (q >= 35 && q <= 42);
            faceDots = Dots(staticFace.Length, q => eyeDot(q) ? UIKit.Lime : UIKit.Coral, q => q < 2 ? 14f : q < 13 ? 9f : 6f);
            staticBody = new[] { new Vector2(.5f, .68f), new Vector2(.34f, .45f), new Vector2(.66f, .45f), new Vector2(.24f, .3f), new Vector2(.76f, .3f), new Vector2(.2f, .14f), new Vector2(.8f, .14f),
                                 new Vector2(.39f, .08f), new Vector2(.61f, .08f), new Vector2(.39f, -1f), new Vector2(.61f, -1f), new Vector2(.39f, -1f), new Vector2(.61f, -1f) };
            bodyDots = Dots(BodyPoints.Length, q => UIKit.Lavender, q => 12f);
            staticHand = new Vector2[21];
            Vector2 wrist = new Vector2(.8f, .14f);
            float[] ang = { 160f, 120f, 95f, 75f, 55f };
            staticHand[0] = wrist;
            for (int f = 0; f < 5; f++)
                for (int j = 0; j < 4; j++)
                {
                    float rad = ang[f] * Mathf.Deg2Rad;
                    staticHand[1 + f * 4 + j] = wrist + new Vector2(Mathf.Cos(rad), Mathf.Sin(rad)) * (0.05f + j * (f == 0 ? 0.03f : 0.04f));
                }
            handDots = Dots(42, q => UIKit.Sky, q => (q % 21) == 8 ? 14f : 8f);

            float cx = 22;
            foreach (Cat c in new[] { Cat.Eyes, Cat.Face, Cat.Hands, Cat.Body })
            {
                float cw = c.ToString().Length * 9 + 40;
                var chip = UIKit.Box(live, UIKit.Bg, 999, "Chip");
                chip.rectTransform.PlaceBL(cx, 20, cw, 34);
                UIKit.Label(chip.transform, c.ToString(), 15, GameCatalog.ColorOf(c), FontStyle.Bold, TextAnchor.MiddleCenter).rectTransform.Stretch();
                cx += cw + 8;
            }
        }

        Image[] Dots(int n, System.Func<int, Color> color, System.Func<int, float> size)
        {
            var a = new Image[n];
            for (int i = 0; i < n; i++)
            {
                a[i] = UIKit.Dot(live, color(i));
                a[i].rectTransform.anchorMin = a[i].rectTransform.anchorMax = Vector2.zero;
                a[i].rectTransform.sizeDelta = Vector2.one * size(i);
            }
            return a;
        }

        // ---------------------------------------------------------------- unwind
        void Unwind()
        {
            UIKit.Label(col, "UNWIND  ·  FOR LONG, HECTIC WORKDAYS", phone ? 14 : 16, UIKit.Calm, FontStyle.Bold).rectTransform.Place(0, y, W, 22);
            y += 34;
            int ts = phone ? 40 : 56;
            UIKit.Label(col, "A calm reset, tailored to your work", ts, UIKit.Text, FontStyle.Bold).rectTransform.Place(0, y, W, ts * 2.4f);
            y += phone ? ts * 2.3f : ts * 1.35f;
            UIKit.Label(col, "Pick your work and we'll build a short routine of breathing, eye and stretch exercises from published research. No scores, no lives, no timers to beat. You can't do it wrong.", 20, UIKit.Muted)
                .rectTransform.Place(0, y, Mathf.Min(W, 960), 64);
            y += phone ? 120 : 84;

            float leftW = narrow ? W : W * 0.56f;
            float top = y;
            UIKit.Label(col, "I work as…", 18, UIKit.Soft, FontStyle.Bold).rectTransform.Place(0, y, 300, 24);
            y += 38;
            float x = 0, chipH = 52, gap = 10;
            for (int i = 0; i < Routines.All.Length; i++)
            {
                int k = i;
                float cw = Chip.WidthFor(Routines.All[i].Name, 18);
                if (x + cw > leftW) { x = 0; y += chipH + gap; }
                var chip = Chip.Create(col, Routines.All[i].Name, UIKit.Lavender, () => SetProfession(k), 18);
                chip.Button.Rt().Place(x, y, cw, chipH);
                profChips.Add(chip);
                x += cw + gap;
            }
            y += chipH + 30;
            UIKit.Label(col, "Length", 18, UIKit.Soft, FontStyle.Bold).rectTransform.Place(0, y, 300, 24);
            y += 38;
            int[] mins = { 1, 3, 5 };
            for (int i = 0; i < 3; i++)
            {
                int m = mins[i];
                var chip = Chip.Create(col, m + " min", UIKit.Calm, () => SetLength(m), 18);
                chip.Button.Rt().Place(i * 120, y, 110, chipH);
                lenChips.Add(chip);
            }
            y += chipH + 30;

            float boxW = narrow ? W : W - leftW - 32, boxX = narrow ? 0 : leftW + 32, boxY = narrow ? y : top;
            var box = UIKit.BorderBox(col, UIKit.Card, UIKit.Line, 28, boxX, boxY, boxW, 430, "Routine");
            routineBox = box.rectTransform;
            y = narrow ? boxY + 430 + 40 : Mathf.Max(y, boxY + 430) + 40;
            SetProfession(Settings.Profession, false);
            SetLength(Settings.SessionMinutes, false);

            Evidence();
        }

        void SetProfession(int k, bool sound = true)
        {
            Settings.Profession = k;
            for (int i = 0; i < profChips.Count; i++) profChips[i].Select(i == k);
            if (sound) App.I.Sfx.Tone(523, 0.08f, 0.2f);
            RefreshRoutine();
        }

        void SetLength(int m, bool sound = true)
        {
            Settings.SessionMinutes = m;
            int[] mins = { 1, 3, 5 };
            for (int i = 0; i < lenChips.Count; i++) lenChips[i].Select(mins[i] == m);
            if (startLabel != null) startLabel.text = "Start a " + m + "-min reset";
            if (sound) App.I.Sfx.Tone(587, 0.08f, 0.2f);
            RefreshRoutine();
        }

        void RefreshRoutine()
        {
            if (routineBox == null) return;
            for (int i = routineBox.childCount - 1; i >= 0; i--) Destroy(routineBox.GetChild(i).gameObject);
            int p = Settings.Profession, m = Settings.SessionMinutes;
            float bw = routineBox.rect.width > 0 ? routineBox.rect.width : 600f, pad = phone ? 24 : 32;
            UIKit.Label(routineBox, "YOUR " + m + "-MINUTE RESET", 14, UIKit.Calm, FontStyle.Bold).rectTransform.Place(pad, 26, bw - pad * 2, 20);
            UIKit.Label(routineBox, Routines.All[p].Name, 28, UIKit.Text, FontStyle.Bold).rectTransform.Place(pad, 52, bw - pad * 2, 36);
            UIKit.Label(routineBox, Routines.All[p].Focus, 16, UIKit.Muted).rectTransform.Place(pad, 92, bw - pad * 2, 44);
            var steps = Routines.Build(p, m);
            float ry = 146;
            for (int i = 0; i < steps.Count && i < 5; i++)
            {
                var s = steps[i];
                var d = UIKit.Dot(routineBox, s.Accent); d.rectTransform.Place(pad, ry + 9, 12, 12);
                UIKit.Label(routineBox, s.Title, 19, UIKit.Text).rectTransform.Place(pad + 26, ry, bw - pad * 2 - 110, 28);
                UIKit.Label(routineBox, "~" + Mathf.RoundToInt(s.Estimate / 5f) * 5 + "s", 16, UIKit.Muted, FontStyle.Normal, TextAnchor.UpperRight).rectTransform.Place(bw - pad - 80, ry + 2, 80, 26);
                ry += 36;
            }
            UIKit.Btn(routineBox, "Start reset", UIKit.Calm, UIKit.Dusk, 20, StartReset).Rt().Place(pad, 430 - 96, phone ? bw - pad * 2 : 220, 58);
            if (!phone) UIKit.Label(routineBox, "Done " + Settings.ResetsDone + " in this browser", 15, UIKit.Muted, FontStyle.Normal, TextAnchor.MiddleLeft).rectTransform.Place(pad + 240, 430 - 96, bw - pad * 2 - 240, 58);
        }

        void Evidence()
        {
            UIKit.Label(col, "Why it works", phone ? 26 : 30, UIKit.Text, FontStyle.Bold).rectTransform.Place(0, y, W, 40);
            y += 54;
            string[,] ev =
            {
                { "Cyclic sighing", "Long, exhale-focused breathing improved mood more than mindfulness meditation.", "Stanford · Cell Reports Medicine, 2023" },
                { "Micro-breaks", "Breaks of under 10 minutes raised energy and reduced fatigue across 22 studies.", "PLOS ONE meta-analysis, 2022" },
                { "20-20-20 rule", "Looking 20 feet away for 20 seconds rests eyes that blink less at screens.", "American Academy of Ophthalmology" },
                { "Muscle relaxation", "Tensing then releasing muscle groups reduced stress and anxiety in adults.", "Systematic review, 2024" },
            };
            Color[] cols = { UIKit.Calm, UIKit.Lavender, UIKit.Lime, UIKit.Coral };
            int per = phone ? 1 : narrow ? 2 : 4;
            float gap = 16, cw = (W - gap * (per - 1)) / per, ch = 190;
            for (int i = 0; i < 4; i++)
            {
                float cx = (i % per) * (cw + gap), cy = y + (i / per) * (ch + gap);
                var card = UIKit.BorderBox(col, UIKit.Card, UIKit.Line, 22, cx, cy, cw, ch, "Evidence");
                UIKit.Dot(card.transform, cols[i]).rectTransform.Place(22, 26, 12, 12);
                UIKit.Label(card.transform, ev[i, 0], 20, UIKit.Text, FontStyle.Bold).rectTransform.Place(44, 18, cw - 66, 28);
                UIKit.Label(card.transform, ev[i, 1], 16, UIKit.Soft).rectTransform.Place(22, 56, cw - 44, 80);
                UIKit.Label(card.transform, ev[i, 2], 13, UIKit.Muted, FontStyle.Italic).rectTransform.Place(22, ch - 38, cw - 44, 20);
            }
            y += Mathf.CeilToInt(4f / per) * (ch + gap) + 6;
            UIKit.Label(col, "Results vary from person to person. These are wellness exercises, not medical treatment. Move gently and stop if anything hurts.", 15, UIKit.Muted)
                .rectTransform.Place(0, y, W, 44);
            y += 90;
        }

        // ---------------------------------------------------------------- night wind-down
        void Night()
        {
            float h = phone ? 600 : 340;
            var card = UIKit.BorderBox(col, NightProgram.Sky, UIKit.A(UIKit.Lavender, 0.5f), 30, 0, y, W, h, "NightCard");
            card.gameObject.AddComponent<RectMask2D>();
            var t = card.transform;
            float pad = phone ? 24 : 48;
            float m = phone ? 110 : 170;
            float mx = phone ? pad + 10 : W - pad - m - 40, my = phone ? 34 : (h - m) / 2f - 14;
            UIKit.Dot(t, UIKit.A(NightProgram.Moon, 0.10f), "Glow").rectTransform.Place(mx - 26, my - 26, m + 52, m + 52);
            UIKit.Dot(t, NightProgram.Moon, "Moon").rectTransform.Place(mx, my, m, m);
            float phase = Mathf.Lerp(0.15f, 1.15f, NightProgram.Done / (float)NightProgram.Nights);
            UIKit.Dot(t, NightProgram.Sky, "Shadow").rectTransform.Place(mx + m * phase, my - m * 0.05f, m, m);
            if (phone) UIKit.Label(t, NightProgram.Done + " / 30 nights", 18, UIKit.Soft, FontStyle.Bold, TextAnchor.MiddleLeft).rectTransform.Place(mx + m + 40, my + m / 2f - 14, 240, 28);
            else UIKit.Label(t, NightProgram.Done + " / 30 nights", 18, UIKit.Soft, FontStyle.Bold, TextAnchor.MiddleCenter).rectTransform.Place(mx - 40, my + m + 18, m + 80, 26);

            float tx = pad, ty = phone ? my + m + 34 : 44, tw = phone ? W - pad * 2 : W - pad * 2 - m - 120;
            UIKit.Label(t, NightProgram.NearBedtime ? "IT'S ALMOST BEDTIME  ·  NIGHT WIND-DOWN" : "NIGHT WIND-DOWN  ·  30-NIGHT PROGRAM", phone ? 14 : 16, UIKit.Lavender, FontStyle.Bold).rectTransform.Place(tx, ty, tw, 22);
            ty += 36;
            int ts = phone ? 34 : 46;
            UIKit.Label(t, "Wind down, then sleep", ts, UIKit.Text, FontStyle.Bold).rectTransform.Place(tx, ty, tw, ts + 14);
            ty += ts + 18;
            UIKit.Label(t, "A short session before bed: slow breathing, muscle release, a to-do list for tomorrow and a moonlit stillness challenge. One night at a time, for 30 nights.", phone ? 17 : 19, UIKit.Soft)
                .rectTransform.Place(tx, ty, Mathf.Min(tw, 760), phone ? 110 : 60);
            ty += phone ? 120 : 82;
            int n = NightProgram.Current;
            string label = NightProgram.Finished ? "Tonight's routine" : NightProgram.DoneTonight ? "Replay tonight" : "Start night " + n;
            float bw = phone ? tw : 230;
            UIKit.Btn(t, label, UIKit.Lavender, UIKit.Dusk, 20, () => App.I.StartNight(n)).Rt().Place(tx, ty, bw, 60);
            UIKit.Btn(t, "See the 30-night plan", NightProgram.Sky, UIKit.Text, 19, () => App.I.ShowNight(), 999, UIKit.Line2).Rt().Place(phone ? tx : tx + bw + 14, phone ? ty + 70 : ty, phone ? tw : 260, 60);
            y += h + 60;
        }

        // ---------------------------------------------------------------- games
        void Games()
        {
            gamesY = y;
            UIKit.Label(col, "THE ARCADE", phone ? 14 : 16, UIKit.Lime, FontStyle.Bold).rectTransform.Place(0, y, W, 22);
            y += 34;
            int ts = phone ? 40 : 56;
            UIKit.Label(col, "The 10 workouts", ts, UIKit.Text, FontStyle.Bold).rectTransform.Place(0, y, W, ts + 14);
            y += ts + 18;
            UIKit.Label(col, "Each game trains one skill. Best on a laptop or a phone held sideways.", 20, UIKit.Muted).rectTransform.Place(0, y, W, 56);
            y += phone ? 70 : 44;

            float[] widths = { 90, 106, 106, 120 };
            float x = 0;
            for (int i = 0; i < FilterNames.Length; i++)
            {
                int idx = i;
                var c = Chip.Create(col, FilterNames[i], UIKit.Text, () => SetFilter(idx), 18);
                c.Button.Rt().Place(x, y, widths[i], 50);
                filterChips.Add(c);
                x += widths[i] + 10;
            }
            // difficulty, right-aligned (its own row on phones)
            float dw = 0; foreach (var nm in Difficulty.Names) dw += Chip.WidthFor(nm, 17) + 8;
            bool stack = phone || W < 1000f;
            float dy = stack ? y + 62 : y;
            float dx = stack ? 0 : W - dw + 8;
            if (!stack) UIKit.Label(col, "Difficulty", 17, UIKit.Muted, FontStyle.Bold, TextAnchor.MiddleRight).rectTransform.Place(dx - 110, dy, 100, 50);
            DifficultyChips.Build(col, dx, dy, 17, 50, null);
            y += stack ? 136 : 74;

            int n = Mathf.Clamp(Mathf.FloorToInt((W + 20f) / 320f), 1, 5);
            float rows = Mathf.Ceil(10f / n);
            grid = UIKit.Node(col, "Grid");
            grid.Place(0, y, W, rows * 500f);
            SetFilter(0);
            y += rows * 500f + 50;
        }

        void SetFilter(int f)
        {
            filter = f;
            for (int i = 0; i < filterChips.Count; i++) filterChips[i].Select(i == f);
            for (int i = grid.childCount - 1; i >= 0; i--) Destroy(grid.GetChild(i).gameObject);
            int per = Mathf.Clamp(Mathf.FloorToInt((W + 20f) / 320f), 1, 5);
            float cw = (W - 20f * (per - 1)) / per;
            int k = 0;
            for (int i = 0; i < GameCatalog.All.Length; i++)
            {
                var g = GameCatalog.All[i];
                if (f > 0 && !g.Has((Cat)(f - 1))) continue;
                Card(g, i, (k % per) * (cw + 20f), (k / per) * 500f, cw);
                k++;
            }
        }

        void Card(GameInfo g, int index, float x, float cy, float cw)
        {
            const float CardH = 480f;
            var card = UIKit.BorderBox(grid, UIKit.Card, UIKit.Line, 24, x, cy, cw, CardH, g.Name);
            var t = card.transform;
            int num = index + 1;
            UIKit.Label(t, (num < 10 ? "0" : "") + num, 16, UIKit.Muted, FontStyle.Bold).rectTransform.Place(24, 22, 60, 22);
            UIKit.Label(t, g.TagText, 16, g.Color, FontStyle.Bold, TextAnchor.UpperRight).rectTransform.Place(24, 22, cw - 48, 22);

            Color tint = Color.Lerp(UIKit.Card, g.Color, 0.1f);
            var icon = UIKit.Box(t, tint, 16, "IconArea");
            icon.rectTransform.Place(24, 58, cw - 48, 150);
            int k = 0;
            float spacing = 80f;
            float start = (cw - 48) * 0.5f - (g.Cats.Length - 1) * spacing * 0.5f;
            foreach (var c in g.Cats) { Glyph(icon.transform, c, start + k * spacing, 75, tint); k++; }

            UIKit.Label(t, g.Name, 28, UIKit.Text, FontStyle.Bold).rectTransform.Place(24, 228, cw - 48, 36);
            UIKit.Label(t, g.How, 17, UIKit.Soft).rectTransform.Place(24, 272, cw - 48, 96);
            UIKit.Label(t, "Trains <b><color=#F2F2EE>" + g.Trains + "</color></b>", 16, UIKit.Muted).rectTransform.Place(24, 370, cw - 48, 40);
            UIKit.Box(t, UIKit.Line, 0, "Rule").rectTransform.Place(24, 416, cw - 48, 1);
            UIKit.Label(t, g.Meta, 15, UIKit.Muted, FontStyle.Normal, TextAnchor.MiddleLeft).rectTransform.Place(24, 430, 160, 40);
            UIKit.Btn(t, "Play", UIKit.Line, UIKit.Text, 17, () => App.I.Play(index)).Rt().Place(cw - 24 - 90, 430, 90, 40);
        }

        // ---------------------------------------------------------------- steps & footer
        void Steps()
        {
            UIKit.Label(col, "How it works", phone ? 36 : 52, UIKit.Text, FontStyle.Bold).rectTransform.Place(0, y, W, 64);
            y += phone ? 64 : 84;
            string[] titles = { "Allow your camera", "Warm up in 10 seconds", "Reset or play" };
            string[] bodies =
            {
                "One browser prompt. Video is processed on your device and never uploaded.",
                "Relax your face, blink twice, show your palm. Fine-tune anything later in Settings.",
                "A calm 1–5 minute reset for your body, or a quick game. No camera? Mouse and keys work too."
            };
            Color[] colors = { UIKit.Lime, UIKit.Coral, UIKit.Sky };
            int per = narrow ? 1 : 3;
            float w = (W - 20 * (per - 1)) / per, h = narrow ? 180 : 230;
            for (int i = 0; i < 3; i++)
            {
                float bx = (i % per) * (w + 20), by = y + (i / per) * (h + 20);
                var box = UIKit.BorderBox(col, UIKit.Bg, UIKit.Line, 24, bx, by, w, h, "Step");
                UIKit.Label(box.transform, (i + 1).ToString(), 48, colors[i], FontStyle.Bold).rectTransform.Place(28, 18, 80, 60);
                UIKit.Label(box.transform, titles[i], 24, UIKit.Text, FontStyle.Bold).rectTransform.Place(narrow ? 100 : 28, narrow ? 26 : 92, w - (narrow ? 128 : 56), 32);
                UIKit.Label(box.transform, bodies[i], 18, UIKit.Soft).rectTransform.Place(narrow ? 100 : 28, narrow ? 66 : 132, w - (narrow ? 128 : 56), 90);
            }
            y += (3 / per) * (h + 20) + 40;
        }

        void Footer()
        {
            // who made it, and a direct line for feedback
            float dh = phone ? 250 : 150, dp = phone ? 24 : 36;
            var dev = UIKit.BorderBox(col, UIKit.Card, UIKit.Line, 24, 0, y, W, dh, "Developer");
            var av = UIKit.Box(dev.transform, UIKit.Lime, 999, "Avatar");
            av.rectTransform.Place(dp, 36, 72, 72);
            UIKit.Label(av.transform, "AH", 26, UIKit.Bg, FontStyle.Bold, TextAnchor.MiddleCenter).rectTransform.Stretch();
            float tw = W - dp * 2 - 92 - (phone ? 0 : 290);
            UIKit.Label(dev.transform, "Made by " + FeedbackPanel.Developer, phone ? 22 : 26, UIKit.Text, FontStyle.Bold).rectTransform.Place(dp + 92, 34, tw, 34);
            UIKit.Label(dev.transform, "Feedback, ideas or a bug? I'd love to hear from you: " + FeedbackPanel.Email, 17, UIKit.Soft).rectTransform.Place(dp + 92, 72, tw, phone ? 80 : 50);
            UIKit.Btn(dev.transform, "Talk to the developer", UIKit.Lime, UIKit.Bg, 19, () => FeedbackPanel.Show(col, "menu_footer")).Rt().Place(phone ? dp : W - dp - 270, phone ? dh - 82 : 46, phone ? W - dp * 2 : 270, 58);
            y += dh + 32;

            UIKit.Box(col, UIKit.Line, 0, "Rule").rectTransform.Place(0, y, W, 1);
            y += 28;
            UIKit.Label(col, "Gesture Gym v" + Application.version + " · free, made with Unity and MediaPipe. Wellness exercises, not medical advice.", 16, UIKit.Muted).rectTransform.Place(0, y, phone ? W : W - 320, 48);
            if (!phone) UIKit.Label(col, "Esc returns home", 16, UIKit.Muted, FontStyle.Normal, TextAnchor.UpperRight).rectTransform.Place(W - 300, y, 300, 28);
            y += 90;
        }

        // ---------------------------------------------------------------- glyphs
        static void EyeGlyph(Transform p, float cx, float cy, float w, Color fg, Color bg)
        {
            var outer = UIKit.Dot(p, fg); outer.rectTransform.Place(cx - w / 2, cy - w * 0.28f, w, w * 0.56f);
            var inner = UIKit.Dot(p, bg); inner.rectTransform.Place(cx - w / 2 + 4, cy - w * 0.28f + 4, w - 8, w * 0.56f - 8);
            var pupil = UIKit.Dot(p, fg); pupil.rectTransform.Place(cx - w * 0.14f, cy - w * 0.14f, w * 0.28f, w * 0.28f);
        }

        static void Glyph(Transform p, Cat c, float cx, float cy, Color bg)
        {
            Color fg = GameCatalog.ColorOf(c);
            if (c == Cat.Eyes) { EyeGlyph(p, cx, cy, 64, fg, bg); return; }
            if (c == Cat.Face)
            {
                UIKit.Dot(p, fg).rectTransform.Place(cx - 30, cy - 30, 60, 60);
                UIKit.Dot(p, bg).rectTransform.Place(cx - 26, cy - 26, 52, 52);
                UIKit.Dot(p, fg).rectTransform.Place(cx - 13, cy - 10, 8, 8);
                UIKit.Dot(p, fg).rectTransform.Place(cx + 5, cy - 10, 8, 8);
                UIKit.Box(p, fg, 3, "Mouth").rectTransform.Place(cx - 11, cy + 9, 22, 5);
                return;
            }
            float[] fx = { -17, -6, 5, 16 };
            float[] fh = { 26, 34, 32, 26 };
            for (int i = 0; i < 4; i++) UIKit.Box(p, fg, 5, "Finger").rectTransform.Place(cx + fx[i] - 4.5f, cy - 26 + (34 - fh[i]), 9, fh[i] + 8);
            UIKit.Box(p, fg, 10, "Palm").rectTransform.Place(cx - 22, cy + 4, 44, 26);
            var thumb = UIKit.Box(p, fg, 5, "Thumb");
            thumb.rectTransform.Place(cx - 34, cy - 2, 9, 26);
            thumb.rectTransform.localEulerAngles = new Vector3(0, 0, 35);
        }

        // ---------------------------------------------------------------- live
        void Update()
        {
            if (Screen.width != sw || Screen.height != sh)
            {
                // window resized or phone rotated: rebuild the layout
                Destroy(canvasGo);
                Build();
                return;
            }
            var inp = InputHub.I;
            if (inp == null) return;
            string s;
            switch (inp.Status)
            {
                case "running": s = inp.TrackingActive ? "Camera on · tracking" : "Camera on · no signal"; break;
                case "loading": s = "Starting camera…"; break;
                case "error": s = "Camera blocked · mouse & keys"; break;
                case "nocamera": s = "No camera · mouse & keys"; break;
                default: s = "Camera off"; break;
            }
            camStatus.text = s;

            bool liveOn = inp.TrackingActive;
            liveLabel.text = liveOn ? "LIVE TRACKING" : "CAMERA OFF · START A RESET OR GAME TO SEE YOURSELF TRACKED";
            Vector2 size = live.rect.size;

            for (int i = 0; i < faceDots.Length; i++)
            {
                bool show; Vector2 p;
                if (liveOn) { show = inp.FacePresent && i < inp.FacePoints.Length; p = show ? inp.FacePoints[i] : Vector2.zero; }
                else { show = true; p = staticFace[i]; }
                Put(faceDots[i], show, p, size);
            }
            for (int i = 0; i < bodyDots.Length; i++)
            {
                bool show; Vector2 p;
                if (liveOn) { int k = BodyPoints[i]; show = inp.BodyPresent && inp.BodyVis[k] > 0.5f; p = inp.Body[k]; }
                else { p = staticBody[i]; show = p.y >= 0f; }
                Put(bodyDots[i], show, p, size);
            }
            for (int i = 0; i < handDots.Length; i++)
            {
                int h = i / 21, j = i % 21;
                bool show; Vector2 p;
                if (liveOn)
                {
                    // skip weak or mostly off-screen detections (they used to show as bent hands)
                    show = h < inp.Hands.Count && !inp.Hands[h].Synthetic && inp.Hands[h].Score >= 0.5f && inp.Hands[h].OutFrac <= 0.3f;
                    p = show ? Raw(inp.Hands[h].P[j]) : Vector2.zero;
                }
                else { show = h == 0; p = staticHand[j]; }
                Put(handDots[i], show, p, size);
            }
        }

        static void Put(Image d, bool show, Vector2 p, Vector2 size)
        {
            show &= p.x > 0.02f && p.x < 0.98f && p.y > 0.02f && p.y < 0.98f;
            d.enabled = show;
            if (show) d.rectTransform.anchoredPosition = Vector2.Scale(p, size);
        }

        // undo the reach gain so dots line up with the face points
        static Vector2 Raw(Vector2 vp) { return new Vector2(0.5f + (vp.x - 0.5f) / 1.35f, 0.5f + (vp.y - 0.5f) / 1.35f); }
    }
}

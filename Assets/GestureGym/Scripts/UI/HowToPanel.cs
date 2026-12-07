using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;
using G = GestureGym.GestureIcon.G;

namespace GestureGym
{
    /// <summary>One move in a game's tutorial: the gesture(s) to make and what they do.</summary>
    public class HowStep
    {
        public G[] Icons; public string Do, Effect;
        public HowStep(string doText, string effect, params G[] icons) { Do = doText; Effect = effect; Icons = icons; }
    }

    public static class Tutorials
    {
        public static HowStep[] For(int game)
        {
            switch (game)
            {
                case 0: return new[] {
                    new HowStep("Blink", "Jump over the red blocks", G.Blink),
                    new HowStep("Hold your eyes shut", "Slide under the blue bars", G.HoldBlink) };
                case 1: return new[] {
                    new HowStep("Look at a ghost", "It freezes while you watch it", G.Gaze),
                    new HowStep("Keep staring 1 second", "Banish it for a point", G.Gaze),
                    new HowStep("Try not to blink", "Blinking lets them move again", G.Blink) };
                case 2: return new[] {
                    new HowStep("Smile", "", G.Smile),
                    new HowStep("Open mouth", "", G.MouthOpen),
                    new HowStep("Raise brows", "", G.Brows),
                    new HowStep("Kiss", "", G.Kiss),
                    new HowStep("Close eyes", "", G.EyesClosed) };
                case 3: return new[] {
                    new HowStep("Point and swipe fast", "Your fingertip slices fruit", G.Slash),
                    new HowStep("Make a fist", "Slow motion for 3 seconds", G.Fist),
                    new HowStep("Don't slice bombs", "Red rings cost two lives", G.Point) };
                case 4: return new[] {
                    new HowStep("Copy the shape on the wall", "Fist, point, peace, high five…", G.Point, G.Peace, G.Palm),
                    new HowStep("Hold it steady", "Match before the wall reaches you", G.Fist) };
                case 5: return new[] {
                    new HowStep("Look at a crate", "Targets it (it turns green)", G.Gaze),
                    new HowStep("Pinch", "Lifts the crate", G.Pinch),
                    new HowStep("Move, then let go", "Throw it into the ring", G.Slash) };
                case 6: return new[] {
                    new HowStep("Tilt your head", "Moves the monster", G.Tilt),
                    new HowStep("Open wide", "Eats the green snacks", G.MouthOpen),
                    new HowStep("Keep it shut", "Bounces purple poison away", G.MouthShut) };
                case 7: return new[] {
                    new HowStep("Lean your head", "Peek around the pillars", G.Lean),
                    new HowStep("Keep a key in view", "Grab it after a moment", G.Gaze),
                    new HowStep("Duck out of frame", "Hide when the guard comes", G.Duck) };
                case 8: return new[] {
                    new HowStep("Right hand up / down", "Picks the note lane", G.UpDown),
                    new HowStep("Open left hand", "Plays louder", G.Palm),
                    new HowStep("Left-hand pinch", "Hits the drum notes", G.Pinch) };
                case 9: return new[] {
                    new HowStep("Fireball", "Blink, blink, fist", G.Blink, G.Blink, G.Fist),
                    new HowStep("Shield", "Brows, then palm", G.Brows, G.Palm),
                    new HowStep("Heal", "Smile, then point", G.Smile, G.Point),
                    new HowStep("Mega blast", "Mouth, fist, palm", G.MouthOpen, G.Fist, G.Palm) };
            }
            return new HowStep[0];
        }

        public static string Footer(int game)
        {
            switch (game)
            {
                case 2: return "Copy each face as its card crosses the green line.";
                case 9: return "Cast combos within 3 seconds. Shield up when the rival charges.";
                default: return "";
            }
        }

        public static bool Seen(int game) { return PlayerPrefs.GetInt("howto_" + game, 0) > 0; }
        public static void MarkSeen(int game) { PlayerPrefs.SetInt("howto_" + game, 1); PlayerPrefs.Save(); }
    }

    /// <summary>"How to play" card shown when a game starts (and from the ? button). The game waits behind it.</summary>
    public class HowToPanel : MonoBehaviour
    {
        GameInfo info;
        int game;
        Action onStart;
        float countdown;
        Text diffText;
        Text startLabel;
        HowStep[] steps;
        readonly List<Image> stepFills = new List<Image>();
        readonly List<Text> stepDone = new List<Text>();
        readonly List<float> doneT = new List<float>();
        string keysHint;

        public static HowToPanel Show(RectTransform parent, GameInfo info, int game, string keysHint, bool autoStart, Action onStart)
        {
            var bg = UIKit.Box(parent, UIKit.A(UIKit.Bg, 0.93f), 0, "HowToPlay");
            bg.raycastTarget = true;
            bg.rectTransform.Stretch();
            var p = bg.gameObject.AddComponent<HowToPanel>();
            p.info = info; p.game = game; p.onStart = onStart; p.keysHint = keysHint;
            p.countdown = autoStart ? (Tutorials.Seen(game) ? 6f : 12f) : -1f;
            p.Build((RectTransform)bg.transform);
            return p;
        }

        void Build(RectTransform root)
        {
            steps = Tutorials.For(game);
            var cs = UIKit.CanvasSize();
            float W = Mathf.Min(1560f, cs.x - 80f), pad = 44f;
            int n = Mathf.Max(1, steps.Length);
            float gap = 18f, sw = (W - pad * 2 - gap * (n - 1)) / n;
            bool compact = n >= 5;
            float stepH = compact ? 300f : 340f;
            string footer = Tutorials.Footer(game);
            float H = 150 + stepH + 40 + (footer.Length > 0 ? 34 : 0) + 120 + 100;
            H = Mathf.Min(H, cs.y - 40f);

            var card = UIKit.BorderBox(root, UIKit.Card, UIKit.Line2, 32, 0, 0, W, H, "Card");
            card.transform.parent.Rt().PlaceC(0, 0, W, H);
            var c = card.transform;

            UIKit.Label(c, "HOW TO PLAY", 16, info.Color, FontStyle.Bold).rectTransform.Place(pad, 34, 400, 22);
            UIKit.Label(c, info.Name, 46, UIKit.Text, FontStyle.Bold).rectTransform.Place(pad, 58, W - pad * 2 - 260, 58);
            UIKit.Label(c, "Try each move now. It lights up when the camera sees it.", 18, UIKit.Muted, FontStyle.Normal, TextAnchor.UpperRight)
                .rectTransform.Place(W - pad - 420, 42, 420, 50);

            float y = 140;
            for (int i = 0; i < steps.Length; i++)
            {
                var s = steps[i];
                float x = pad + i * (sw + gap);
                var box = UIKit.BorderBox(c, UIKit.Bg, UIKit.Line, 24, x, y, sw, stepH, "Step");
                stepFills.Add(box);
                var bt = box.transform;

                // number badge
                UIKit.Label(bt, (i + 1).ToString(), 15, UIKit.Muted, FontStyle.Bold).rectTransform.Place(18, 14, 40, 20);

                // icons (several for combos, with + between)
                int k = s.Icons.Length;
                float iconArea = sw - 30f;
                float size = Mathf.Min(compact ? 150f : 170f, (iconArea - (k - 1) * 22f) / k);
                float total = k * size + (k - 1) * 22f;
                float ix = (sw - total) * 0.5f;
                float iconY = 30f + ((compact ? 160f : 180f) - size) * 0.5f;
                for (int j = 0; j < k; j++)
                {
                    var icon = GestureIcon.Create(bt, s.Icons[j], size, info.Color, j * 0.55f + i * 0.3f);
                    ((RectTransform)icon.transform).Place(ix + j * (size + 22f), iconY, size, size);
                    if (j < k - 1)
                        UIKit.Label(bt, "+", 30, UIKit.Muted, FontStyle.Bold, TextAnchor.MiddleCenter).rectTransform.Place(ix + j * (size + 22f) + size, iconY + size * 0.5f - 20, 22, 40);
                }

                float ty = compact ? 200f : 222f;
                UIKit.Label(bt, s.Do, compact ? 21 : 24, UIKit.Text, FontStyle.Bold, TextAnchor.UpperCenter).rectTransform.Place(10, ty, sw - 20, 34);
                if (s.Effect.Length > 0)
                    UIKit.Label(bt, s.Effect, compact ? 16 : 18, info.Color, FontStyle.Normal, TextAnchor.UpperCenter).rectTransform.Place(14, ty + 36, sw - 28, 48);

                var done = UIKit.Label(bt, "Nice!", 16, UIKit.Bg, FontStyle.Bold, TextAnchor.MiddleCenter);
                var pill = UIKit.Box(bt, info.Color, 999, "Done");
                pill.rectTransform.PlaceTR(14, 12, 74, 28);
                done.transform.SetParent(pill.transform, false);
                done.rectTransform.Stretch();
                pill.gameObject.SetActive(false);
                stepDone.Add(done);
                doneT.Add(-1f);
            }

            y += stepH + 24;
            if (footer.Length > 0)
            {
                UIKit.Label(c, footer, 19, UIKit.Soft, FontStyle.Normal, TextAnchor.UpperCenter).rectTransform.Place(pad, y, W - pad * 2, 28);
                y += 34;
            }

            // difficulty for this run (Easy is the relaxed default)
            UIKit.Label(c, "Difficulty", 18, UIKit.Text, FontStyle.Bold, TextAnchor.MiddleLeft).rectTransform.Place(pad, H - 186, 110, 50);
            DifficultyChips.Build(c, pad + 116, H - 186, 17, 50, () =>
            {
                if (diffText != null) diffText.text = Difficulty.Description;
                if (countdown > 0f) countdown = Mathf.Max(countdown, 5f);   // give time to read before auto-start
            });
            diffText = UIKit.Label(c, Difficulty.Description, 16, UIKit.Soft, FontStyle.Normal, TextAnchor.MiddleLeft);
            diffText.rectTransform.Place(pad, H - 128, W - pad * 2, 26);
            UIKit.Label(c, "No camera? " + keysHint, 16, UIKit.Muted).rectTransform.Place(pad, H - 84, W - pad * 2 - 300, 50);
            var start = UIKit.Btn(c, "Start", UIKit.Lime, UIKit.Bg, 24, Begin);
            start.Rt().Place(W - pad - 260, H - 96, 260, 66);
            startLabel = start.GetComponentInChildren<Text>();
            UpdateLabel();
        }

        void UpdateLabel()
        {
            if (startLabel != null) startLabel.text = countdown > 0f ? "Start  (" + Mathf.CeilToInt(countdown) + ")" : "Start";
        }

        void Begin()
        {
            if (onStart == null) return;
            int tried = 0; foreach (var d in doneT) if (d >= 0f) tried++;
            Backend.Track("howto_done", Backend.Props("game", game, "moves_tried", tried, "moves", steps.Length, "auto_start", countdown <= 0f && countdown > -1f));
            Tutorials.MarkSeen(game);
            App.I.Sfx.Chime(660f, 0.25f);
            var cb = onStart; onStart = null;
            Destroy(gameObject);
            cb();
        }

        void Update()
        {
            var In = InputHub.I;
            for (int i = 0; i < steps.Length; i++)
            {
                if (doneT[i] >= 0f) continue;
                foreach (var g in steps[i].Icons)
                {
                    if (!GestureIcon.Detect(g, In)) continue;
                    doneT[i] = Time.unscaledTime;
                    stepDone[i].transform.parent.gameObject.SetActive(true);
                    App.I.Sfx.Tone(660f + i * 110f, 0.12f, 0.25f);
                    break;
                }
            }
            for (int i = 0; i < stepFills.Count; i++)
            {
                if (doneT[i] < 0f) continue;
                float k = Mathf.Clamp01((Time.unscaledTime - doneT[i]) / 0.4f);
                stepFills[i].color = Color.Lerp(UIKit.Bg, Color.Lerp(UIKit.Bg, info.Color, 0.12f), k);
            }

            if (countdown > 0f)
            {
                countdown -= Time.unscaledDeltaTime;
                UpdateLabel();
                if (countdown <= 0f) Begin();
            }
            if (UnityEngine.Input.GetKeyDown(KeyCode.Return)) Begin();
        }
    }
}

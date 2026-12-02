using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

namespace GestureGym
{
    /// <summary>Settings: tracking, calibration, sensitivity, comfort, profession and privacy, all in one place.</summary>
    public class SettingsScreen : MonoBehaviour
    {
        RectTransform col;
        ScrollRect scroll;
        float W, y;
        bool narrow;
        Text camStatus, calStatus, focusT, clearLabel;
        readonly List<Chip> profChips = new List<Chip>();
        readonly List<Chip> lenChips = new List<Chip>();
        float clearArmed = -10f;

        public static GameObject Create()
        {
            var go = new GameObject("Settings");
            go.AddComponent<SettingsScreen>().Build();
            return go;
        }

        void Build()
        {
            var cs = UIKit.CanvasSize();
            W = Mathf.Min(1100f, cs.x - 48f);
            narrow = W < 760f;
            var canvas = UIKit.MakeCanvas("SettingsCanvas", 0);
            canvas.transform.SetParent(transform, false);
            var root = (RectTransform)canvas.transform;
            UIKit.Box(root, UIKit.Bg, 0, "Background").rectTransform.Stretch();

            var view = UIKit.Node(root, "Viewport").Stretch();
            view.gameObject.AddComponent<RectMask2D>();
            view.gameObject.AddComponent<Image>().color = new Color(0, 0, 0, 0);
            var content = UIKit.Node(view, "Content");
            content.anchorMin = new Vector2(0, 1); content.anchorMax = new Vector2(1, 1); content.pivot = new Vector2(0.5f, 1);
            scroll = view.gameObject.AddComponent<ScrollRect>();
            scroll.content = content; scroll.viewport = view; scroll.horizontal = false;
            scroll.movementType = ScrollRect.MovementType.Clamped; scroll.scrollSensitivity = 60f;

            col = UIKit.Node(content, "Column");
            col.anchorMin = col.anchorMax = new Vector2(0.5f, 1); col.pivot = new Vector2(0.5f, 1);
            col.anchoredPosition = Vector2.zero;

            y = 32;
            Header();
            Tracking();
            HandMouseCard();
            Calibration();
            Sensitivity();
            Comfort();
            Profession();
            Privacy();
            Contact();
            y += 48;
            col.sizeDelta = new Vector2(W, y);
            content.sizeDelta = new Vector2(0, y);
        }

        // ---------------------------------------------------------------- helpers
        Transform Card(string title, string sub, float h, Color accent)
        {
            var c = UIKit.BorderBox(col, UIKit.Card, UIKit.Line, 28, 0, y, W, h, title);
            float pad = narrow ? 24 : 36;
            UIKit.Box(c.transform, accent, 999, "Accent").rectTransform.Place(pad, 34, 10, 10);
            UIKit.Label(c.transform, title, 26, UIKit.Text, FontStyle.Bold).rectTransform.Place(pad + 22, 22, W - pad * 2, 34);
            if (sub != null) UIKit.Label(c.transform, sub, 17, UIKit.Muted).rectTransform.Place(pad, 62, W - pad * 2, 48);
            y += h + 24;
            return c.transform;
        }

        float Pad { get { return narrow ? 24 : 36; } }

        // ---------------------------------------------------------------- sections
        void Header()
        {
            UIKit.Btn(col, "<", UIKit.Card, UIKit.Text, 30, () => App.I.ShowMenu(), 16, UIKit.Line2).Rt().Place(0, y, 56, 56);
            UIKit.Label(col, "Settings", narrow ? 40 : 52, UIKit.Text, FontStyle.Bold).rectTransform.Place(76, y - 2, 500, 64);
            UIKit.Btn(col, "Done", UIKit.Lime, UIKit.Bg, 18, () => App.I.ShowMenu()).Rt().Place(W - 120, y + 4, 120, 50);
            y += 80;
            camStatus = UIKit.Label(col, "", 17, UIKit.Muted);
            camStatus.rectTransform.Place(2, y, W, 26);
            y += 44;
        }

        void Tracking()
        {
            float tileH = 168, gap = 16;
            int perRow = narrow ? 1 : 3;
            int rows = 3 / perRow;
            float h = 120 + rows * (tileH + gap) + 70;
            var c = Card("Tracking", "Choose what the camera may follow. Video is processed on your device and never uploaded.", h, UIKit.Lime);
            float tw = (W - Pad * 2 - gap * (perRow - 1)) / perRow;
            Tile(c, 0, "Face & eyes", "Blinks, gaze, expressions, head tilt", UIKit.Lime, Settings.UseFace, v => Settings.UseFace = v, tw, tileH, gap, perRow);
            Tile(c, 1, "Hands", "Fingers, pinch, fist and palm", UIKit.Sky, Settings.UseHands, v => Settings.UseHands = v, tw, tileH, gap, perRow);
            Tile(c, 2, "Whole body", "Shoulders, arms and posture for stretches", UIKit.Lavender, Settings.UseBody, v => Settings.UseBody = v, tw, tileH, gap, perRow);
            float ry = 120 + rows * (tileH + gap) + 4;
            UIKit.Label(c, "Show camera preview while playing", 19, UIKit.Text).rectTransform.Place(Pad, ry + 8, W - Pad * 2 - 100, 30);
            ToggleSwitch.Create(c, Settings.ShowPreview, UIKit.Lime, v => { Settings.ShowPreview = v; GestureBridge.SetPreview(false); }).Rt().Place(W - Pad - 72, ry, 72, 40);
        }

        void HandMouseCard()
        {
            float h = narrow ? 165 : 140;
            var c = Card("Hand mouse", "Control Gesture Gym with one hand: move to point, pinch to click, pinch and move to scroll. Works in the menus; it pauses during games. Esc turns it off.", h, UIKit.Lime);
            ToggleSwitch.Create(c, HandMouse.On, UIKit.Lime, v => { if (v != HandMouse.On) HandMouse.Toggle(); }).Rt().Place(W - Pad - 72, 22, 72, 40);
        }

        void Tile(Transform c, int i, string title, string desc, Color color, bool on, System.Action<bool> set, float tw, float th, float gap, int perRow)
        {
            float x = Pad + (i % perRow) * (tw + gap), ty = 120 + (i / perRow) * (th + gap);
            var tile = UIKit.BorderBox(c, UIKit.Bg, UIKit.Line, 22, x, ty, tw, th, title);
            var glow = UIKit.Dot(tile.transform, UIKit.A(color, 0.18f)); glow.rectTransform.Place(20, 20, 52, 52);
            UIKit.Dot(tile.transform, color).rectTransform.Place(34, 34, 24, 24);
            UIKit.Label(tile.transform, title, 21, UIKit.Text, FontStyle.Bold).rectTransform.Place(20, 86, tw - 40, 28);
            UIKit.Label(tile.transform, desc, 15, UIKit.Muted).rectTransform.Place(20, 116, tw - 40, 44);
            ToggleSwitch.Create(tile.transform, on, color, set).Rt().Place(tw - 92, 26, 72, 40);
        }

        void Calibration()
        {
            float bh = 54, gap = 12;
            int perRow = narrow ? 2 : 4;
            float h = 120 + 40 + (narrow ? 2 : 1) * (bh + gap) + bh + 40;
            var c = Card("Calibration", "A 10-second warm-up teaches the games your neutral face, blink and hand. Saved in this browser.", h, UIKit.Coral);
            calStatus = UIKit.Label(c, "", 18, UIKit.Soft);
            calStatus.rectTransform.Place(Pad, 116, W - Pad * 2, 28);
            float by = 160, bw = (W - Pad * 2 - gap * (perRow - 1)) / perRow;
            string[] names = { "Face & blink", "Hands", "Whole body", "Reset" };
            for (int i = 0; i < 4; i++)
            {
                int k = i;
                float bx = Pad + (i % perRow) * (bw + gap), byy = by + (i / perRow) * (bh + gap);
                UIKit.Btn(c, names[i], UIKit.Bg, UIKit.Text, 17, () => Calibrate(k), 999, UIKit.Line2).Rt().Place(bx, byy, bw, bh);
            }
            float fy = by + (narrow ? 2 : 1) * (bh + gap);
            UIKit.Btn(c, "Run full warm-up", UIKit.Coral, UIKit.Bg, 18, () => App.I.Calibrate(() => App.I.ShowSettings(), CalibrationScreen.Parts.All)).Rt().Place(Pad, fy, narrow ? W - Pad * 2 : 280, bh);
        }

        void Calibrate(int k)
        {
            if (k == 3) { Settings.ResetCalibration(InputHub.I); App.I.Sfx.Tone(330, 0.1f, 0.3f); return; }
            var part = k == 0 ? CalibrationScreen.Parts.Face : k == 1 ? CalibrationScreen.Parts.Hands : CalibrationScreen.Parts.Body;
            App.I.Calibrate(() => App.I.ShowSettings(), part);
        }

        void Sensitivity()
        {
            float rowH = narrow ? 96 : 70;
            float h = 120 + 4 * rowH + 20;
            var c = Card("Sensitivity", "If something feels too twitchy or too hard to trigger, nudge it here.", h, UIKit.Sky);
            Row(c, 0, rowH, "Blink detection", "More = lighter blinks count", Settings.BlinkSens, v => Settings.BlinkSens = v, UIKit.Lime);
            Row(c, 1, rowH, "Gaze & head turn", "More = smaller eye and head moves", Settings.GazeSens, v => Settings.GazeSens = v, UIKit.Lime);
            Row(c, 2, rowH, "Pinch", "More = looser pinch counts", Settings.PinchSens, v => Settings.PinchSens = v, UIKit.Sky);
            Row(c, 3, rowH, "Head & body movement", "More = smaller leans and shrugs count", Settings.MotionSens, v => Settings.MotionSens = v, UIKit.Lavender);
        }

        void Row(Transform c, int i, float rowH, string title, string hint, float value, System.Action<float> set, Color color)
        {
            float ry = 120 + i * rowH;
            UIKit.Label(c, title, 19, UIKit.Text, FontStyle.Bold).rectTransform.Place(Pad, ry, 320, 26);
            UIKit.Label(c, hint, 14, UIKit.Muted).rectTransform.Place(Pad, ry + 26, 340, 22);
            float sx = narrow ? Pad : Pad + 380, sw = narrow ? W - Pad * 2 : W - Pad * 2 - 380;
            float sy = narrow ? ry + 50 : ry + 2;
            SliderControl.Create(c, value, color, v => { }, v => { set(v); App.I.Sfx.Tone(440 + v * 440, 0.06f, 0.2f); }).Rt().Place(sx, sy, sw, 44);
        }

        void Comfort()
        {
            float h = narrow ? 120 + 96 + 96 + 70 + 120 : 120 + 70 + 70 + 70 + 80;
            var c = Card("Comfort", null, h, UIKit.Calm);
            float ry = 76;
            UIKit.Label(c, "Sound volume", 19, UIKit.Text, FontStyle.Bold).rectTransform.Place(Pad, ry + 8, 320, 26);
            float sx = narrow ? Pad : Pad + 380, sw = narrow ? W - Pad * 2 : W - Pad * 2 - 380;
            SliderControl.Create(c, Settings.Volume, UIKit.Calm, v => { }, v => { Settings.Volume = v; App.I.Sfx.Chime(528f, 0.3f); }).Rt().Place(sx, narrow ? ry + 40 : ry, sw, 44);
            ry += narrow ? 96 : 70;
            UIKit.Label(c, "Background music", 19, UIKit.Text, FontStyle.Bold).rectTransform.Place(Pad, ry + 8, 320, 26);
            SliderControl.Create(c, Settings.MusicVolume, UIKit.Lavender, v => Settings.MusicVolume = v, v => Settings.MusicVolume = v).Rt().Place(sx, narrow ? ry + 40 : ry, sw, 44);
            ry += narrow ? 96 : 70;
            UIKit.Label(c, "Calm visuals", 19, UIKit.Text, FontStyle.Bold).rectTransform.Place(Pad, ry + 2, 320, 26);
            UIKit.Label(c, "Slower, softer motion in Unwind", 14, UIKit.Muted).rectTransform.Place(Pad, ry + 28, 400, 22);
            ToggleSwitch.Create(c, Settings.CalmVisuals, UIKit.Calm, v => Settings.CalmVisuals = v).Rt().Place(W - Pad - 72, ry + 4, 72, 40);
            ry += 70;
            UIKit.Label(c, "Reset length", 19, UIKit.Text, FontStyle.Bold).rectTransform.Place(Pad, ry + 12, 320, 26);
            int[] mins = { 1, 3, 5 };
            float cx = narrow ? Pad : W - Pad - 3 * 110 - 20;
            float cy = narrow ? ry + 48 : ry;
            for (int i = 0; i < 3; i++)
            {
                int m = mins[i];
                var chip = Chip.Create(c, m + " min", UIKit.Calm, () => { Settings.SessionMinutes = m; foreach (var o in lenChips) o.Select(o.Label.text == m + " min"); }, 17);
                chip.Button.Rt().Place(cx + i * 120, cy, 110, 48);
                chip.Select(Settings.SessionMinutes == m);
                lenChips.Add(chip);
            }
        }

        void Profession()
        {
            float x = 0, rowY = 0, maxW = W - Pad * 2, chipH = 50, gap = 10;
            var widths = new float[Routines.All.Length];
            for (int i = 0; i < widths.Length; i++)
            {
                widths[i] = Chip.WidthFor(Routines.All[i].Name, 17);
                if (x + widths[i] > maxW) { x = 0; rowY += chipH + gap; }
                x += widths[i] + gap;
            }
            float chipsH = rowY + chipH;
            float h = 120 + chipsH + 70;
            var c = Card("Your work", "We tailor the Unwind reset to the strain your job puts on your body.", h, UIKit.Lavender);
            x = 0; rowY = 0;
            for (int i = 0; i < Routines.All.Length; i++)
            {
                int k = i;
                if (x + widths[i] > maxW) { x = 0; rowY += chipH + gap; }
                var chip = Chip.Create(c, Routines.All[i].Name, UIKit.Lavender, () => SetProfession(k), 17);
                chip.Button.Rt().Place(Pad + x, 120 + rowY, widths[i], chipH);
                profChips.Add(chip);
                x += widths[i] + gap;
            }
            focusT = UIKit.Label(c, "", 17, UIKit.Soft);
            focusT.rectTransform.Place(Pad, 120 + chipsH + 18, W - Pad * 2, 40);
            SetProfession(Settings.Profession, false);
        }

        void SetProfession(int k, bool sound = true)
        {
            Settings.Profession = k;
            for (int i = 0; i < profChips.Count; i++) profChips[i].Select(i == k);
            focusT.text = Routines.All[k].Focus + "  Reset: " + string.Join(" · ", Routines.StepNames(k, Settings.SessionMinutes));
            if (sound) App.I.Sfx.Tone(523, 0.08f, 0.2f);
        }

        void Privacy()
        {
            float h = narrow ? 420 : 260;
            var c = Card("Privacy & controls", null, h, UIKit.Muted);
            UIKit.Label(c, "Your camera never leaves your device: tracking runs locally in your browser and only numbers reach the game. Settings, calibration, activity and best scores are stored in this browser. With usage stats on, events tagged with your player name (never video) help improve Gesture Gym.\n\nNo camera? Mouse = finger and gaze, click = pinch, Space = blink, 1–4 = expressions, arrows = lean, F/P/I = fist/palm/point, U = shrug, Y = arms up, O = arms wide, L = look away.",
                16, UIKit.Soft).rectTransform.Place(Pad, 72, W - Pad * 2 - (narrow ? 0 : 230), 170);
            UIKit.Label(c, "Share usage stats", 15, UIKit.Soft).rectTransform.Place(narrow ? Pad : W - Pad - 200, narrow ? h - 142 : 150, narrow ? 260 : 200, 22);
            ToggleSwitch.Create(c, Settings.ShareStats, UIKit.Lime, v => Settings.ShareStats = v).Rt().Place(narrow ? W - Pad - 72 : W - Pad - 200, narrow ? h - 150 : 180, 72, 40);
            var b = UIKit.Btn(c, "Clear my data", UIKit.Bg, UIKit.Coral, 17, ClearData, 999, UIKit.Coral);
            b.Rt().Place(narrow ? Pad : W - Pad - 200, narrow ? h - 76 : 76, 200, 50);
            clearLabel = b.GetComponentInChildren<Text>();
        }

        void Contact()
        {
            float h = narrow ? 240 : 170;
            var c = Card("Contact the developer", null, h, UIKit.Sky);
            UIKit.Label(c, FeedbackPanel.Developer + " made Gesture Gym. Feedback, bug reports and game ideas are very welcome.", 17, UIKit.Soft).rectTransform.Place(Pad, 66, W - Pad * 2 - (narrow ? 0 : 280), 48);
            UIKit.Label(c, FeedbackPanel.Email, 19, UIKit.Sky, FontStyle.Bold).rectTransform.Place(Pad, narrow ? 118 : 116, W - Pad * 2, 28);
            UIKit.Btn(c, "Send feedback", UIKit.Lime, UIKit.Bg, 18, () => FeedbackPanel.Show(c, "settings")).Rt().Place(narrow ? Pad : W - Pad - 240, narrow ? h - 74 : 60, 240, 54);
        }

        void ClearData()
        {
            if (Time.unscaledTime - clearArmed > 3f) { clearArmed = Time.unscaledTime; clearLabel.text = "Tap again to clear"; return; }
            Settings.ClearAll();
            App.I.ShowSettings();
        }

        void Update()
        {
            var inp = InputHub.I;
            if (inp == null) return;
            string s;
            switch (inp.Status)
            {
                case "running": s = inp.TrackingActive ? "Camera on. Seeing: " + Seen(inp) : "Camera on, waiting for a signal"; break;
                case "loading": s = "Starting camera…"; break;
                case "error": s = "Camera blocked. Allow camera access in your browser, or play with mouse & keys."; break;
                case "nocamera": s = "No camera in this view. Mouse & keys work everywhere."; break;
                default: s = "Camera off. It starts when you begin a game, a reset or calibration."; break;
            }
            camStatus.text = s;
            calStatus.text = inp.Calibrated ? "Calibrated. Blink threshold " + inp.BlinkThresholdEffective.ToString("0.00") : "Not calibrated yet. Defaults are used until you warm up.";
            if (clearLabel != null && Time.unscaledTime - clearArmed > 3f) clearLabel.text = "Clear my data";
        }

        static string Seen(InputHub i)
        {
            var parts = new List<string>();
            if (i.FacePresent) parts.Add("face");
            if (i.Hands.Count > 0 && !i.Hands[0].Synthetic) parts.Add(i.Hands.Count == 2 ? "two hands" : "a hand");
            if (i.BodyPresent) parts.Add("body");
            return parts.Count == 0 ? "nobody yet, step into view" : string.Join(", ", parts.ToArray());
        }
    }
}

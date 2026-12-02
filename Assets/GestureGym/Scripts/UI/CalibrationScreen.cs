using System;
using UnityEngine;
using UnityEngine.UI;

namespace GestureGym
{
    /// <summary>
    /// Warm-up / calibration. Full run: neutral face → two blinks → open palm → relaxed shoulders.
    /// Settings can run any part on its own. Results are saved in this browser.
    /// </summary>
    public class CalibrationScreen : MonoBehaviour
    {
        [Flags] public enum Parts { Face = 1, Hands = 2, Body = 4, All = 7 }

        Action done;
        Parts parts;
        Text title, body, status, skipText;
        Image fill;
        int step; // 0 camera, 1 neutral, 2 blink, 3 palm, 4 body, 9 no camera
        float t, acc;
        Vector2 sHead, sEye; float sSize, sYaw, sPitch, sRoll, sBlink, sNeck; int samples, bodySamples;
        float peak; int blinks; bool closed;

        public static GameObject Create(Action done, Parts parts = Parts.All)
        {
            var go = new GameObject("Calibration");
            var c = go.AddComponent<CalibrationScreen>();
            c.done = done; c.parts = parts;
            c.Build();
            return go;
        }

        void Build()
        {
            var cs = UIKit.CanvasSize();
            var canvas = UIKit.MakeCanvas("CalibrationCanvas", 0);
            canvas.transform.SetParent(transform, false);
            var root = (RectTransform)canvas.transform;
            UIKit.Box(root, UIKit.Bg, 0, "Background").rectTransform.Stretch();

            float w = Mathf.Min(980f, cs.x - 40f), h = 560f;
            bool narrow = w < 700;
            var card = UIKit.BorderBox(root, UIKit.Card, UIKit.Line, 32, 0, 0, w, h);
            card.transform.parent.Rt().PlaceC(0, 20, w, h);
            var c = card.transform;
            float pad = narrow ? 32 : 56;
            UIKit.Label(c, "WARM-UP  ·  CALIBRATION", 16, UIKit.Lime, FontStyle.Bold).rectTransform.Place(pad, 52, 600, 24);
            title = UIKit.Label(c, "", narrow ? 38 : 50, UIKit.Text, FontStyle.Bold);
            title.rectTransform.Place(pad, 90, w - pad * 2, 130);
            body = UIKit.Label(c, "", 22, UIKit.Soft);
            body.rectTransform.Place(pad, 230, w - pad * 2, 110);

            var track = UIKit.Box(c, UIKit.Line, 999, "Track");
            track.rectTransform.Place(pad, 360, w - pad * 2, 14);
            fill = UIKit.Box(track.transform, UIKit.Lime, 999, "Fill");
            fill.rectTransform.anchorMin = Vector2.zero; fill.rectTransform.anchorMax = new Vector2(0, 1);
            fill.rectTransform.offsetMin = Vector2.zero; fill.rectTransform.offsetMax = Vector2.zero;

            status = UIKit.Label(c, "", 18, UIKit.Muted);
            status.rectTransform.Place(pad, 392, w - pad * 2, 28);

            var skip = UIKit.Btn(c, "Skip", UIKit.Card, UIKit.Text, 20, Finish, 999, UIKit.Line2);
            skip.Rt().Place(w - pad - 180, 460, 180, 60);
            skipText = skip.GetComponentInChildren<Text>();
            if (!narrow) UIKit.Label(c, "Sit about an arm's length away, in good light.", 18, UIKit.Muted, FontStyle.Normal, TextAnchor.MiddleLeft).rectTransform.Place(pad, 460, w - pad * 2 - 200, 60);

            Settings.Want(Has(Parts.Face), Has(Parts.Hands), Has(Parts.Body));
            Go(0);
        }

        bool Has(Parts p) { return (parts & p) != 0; }

        void Go(int s)
        {
            step = s; t = 0; acc = 0;
            switch (s)
            {
                case 0: Set("Starting your camera…", "Allow camera access when your browser asks. Video is processed on this device and never uploaded."); break;
                case 1: Set("Look at the centre and relax", "A neutral face, head upright, shoulders soft."); samples = 0; sHead = sEye = Vector2.zero; sSize = sYaw = sPitch = sRoll = sBlink = 0; break;
                case 2: Set("Blink twice", "Two normal blinks, so the games learn what a blink looks like for you."); peak = 0; blinks = 0; closed = false; break;
                case 3: Set("Show your open palm", "Hold one hand up, fingers spread, facing the camera."); break;
                case 4: Set("Relax your shoulders", "Sit back a little so your head and both shoulders are in view."); bodySamples = 0; sNeck = 0; break;
                case 9:
                    Set("No camera — no problem", "Play with mouse and keys: mouse = finger and gaze, click = pinch, Space = blink, 1–4 = expressions, arrows = lean, F/P/I = fist/palm/point, U/Y/O = shrug/arms up/arms wide.");
                    skipText.text = "Continue";
                    break;
            }
        }

        void Set(string a, string b) { title.text = a; body.text = b; }

        int NextAfter(int s)
        {
            if (s < 1 && Has(Parts.Face)) return 1;
            if (s < 3 && Has(Parts.Hands)) return 3;
            if (s < 4 && Has(Parts.Body)) return 4;
            return -1;
        }

        void Advance(int from)
        {
            int n = NextAfter(from);
            if (n < 0) Finish(); else Go(n);
        }

        void Update()
        {
            var inp = InputHub.I;
            t += Time.unscaledDeltaTime;
            float dt = Time.unscaledDeltaTime;
            float progress = 0;
            switch (step)
            {
                case 0:
                    status.text = "Status: " + inp.Status;
                    if (inp.TrackingActive) Advance(0);
                    else if (inp.Status == "error" || inp.Status == "nocamera" || t > 20f) Go(9);
                    progress = Mathf.Clamp01(t / 8f) * 0.3f;
                    break;
                case 1:
                    if (inp.FacePresent)
                    {
                        acc += dt;
                        sHead += inp.RawHead; sEye += inp.RawEye; sSize += inp.HeadSize; sYaw += inp.RawYaw; sPitch += inp.RawPitch; sRoll += inp.RawRoll; sBlink += inp.RawBlink; samples++;
                        status.text = "Face found. Hold still";
                    }
                    else status.text = "Looking for your face…";
                    progress = acc / 2f;
                    if (acc >= 2f && samples > 0)
                    {
                        float n = samples;
                        inp.HeadNeutral = sHead / n; inp.EyeNeutral = sEye / n; inp.HeadSizeNeutral = sSize / n;
                        inp.YawNeutral = sYaw / n; inp.PitchNeutral = sPitch / n; inp.RollNeutral = sRoll / n;
                        inp.BlinkThreshold = Mathf.Clamp(sBlink / n + 0.25f, 0.3f, 0.6f);
                        Go(2);
                    }
                    else if (t > 12f) Go(2);
                    break;
                case 2:
                    {
                        float b = inp.RawBlink;
                        float baseline = inp.BlinkThreshold - 0.25f;
                        peak = Mathf.Max(peak, b);
                        bool c = b > baseline + 0.2f;
                        if (c && !closed) { blinks++; App.I.Sfx.Tone(660, 0.08f, 0.3f); }
                        closed = c;
                        progress = blinks / 2f;
                        status.text = "Blinks: " + blinks + " / 2";
                        if (blinks >= 2 && !closed)
                        {
                            inp.BlinkThreshold = Mathf.Clamp((baseline + peak) * 0.5f, 0.25f, 0.7f);
                            Advance(2);
                        }
                        else if (t > 8f) Advance(2);
                    }
                    break;
                case 3:
                    {
                        bool palm = false;
                        foreach (var h in inp.Hands) if (!h.Synthetic && h.Ext[1] && h.Ext[2] && h.Ext[3] && h.Ext[4]) palm = true;
                        if (palm) acc += dt; else acc = Mathf.Max(0, acc - dt);
                        status.text = palm ? "Palm found!" : "Looking for your hand…";
                        progress = acc / 0.6f;
                        if (acc >= 0.6f || t > 8f) Advance(3);
                    }
                    break;
                case 4:
                    if (inp.BodyPresent && inp.BodyVis[11] > 0.5f && inp.BodyVis[12] > 0.5f)
                    {
                        acc += dt; sNeck += inp.NeckRatio; bodySamples++;
                        status.text = "Shoulders found. Stay relaxed";
                    }
                    else status.text = Settings.UseBody ? "Looking for your shoulders…" : "Whole-body tracking is off in Settings";
                    progress = acc / 2f;
                    if (acc >= 2f && bodySamples > 0) { inp.NeckNeutral = sNeck / bodySamples; Advance(4); }
                    else if (t > 10f) Advance(4);
                    break;
                case 9:
                    progress = 1;
                    status.text = "";
                    break;
            }
            int total = (Has(Parts.Face) ? 2 : 0) + (Has(Parts.Hands) ? 1 : 0) + (Has(Parts.Body) ? 1 : 0);
            int doneSteps = 0;
            if (step > 1 && Has(Parts.Face)) doneSteps++;
            if (step > 2 && Has(Parts.Face)) doneSteps++;
            if (step > 3 && Has(Parts.Hands)) doneSteps++;
            float overall = step == 9 ? 1f : step == 0 ? progress : (doneSteps + Mathf.Clamp01(progress)) / Mathf.Max(1, total);
            fill.rectTransform.anchorMax = new Vector2(Mathf.Clamp01(overall), 1);
        }

        void Finish()
        {
            var inp = InputHub.I;
            inp.Calibrated = true;
            if (step != 9 && step != 0) Settings.SaveCalibration(inp);
            App.I.Sfx.Good();
            done();
        }
    }
}

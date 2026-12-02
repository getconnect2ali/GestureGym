using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

namespace GestureGym
{
    /// <summary>
    /// The Unwind screen: check-in → guided exercises → check-out.
    /// Calm by design: no score, no lives, no failure, soft colours and sounds, pause any time.
    /// </summary>
    public class RelaxSession : MonoBehaviour
    {
        static readonly string[] Tension = { "Calm", "Okay", "A bit tense", "Tense", "Very tense" };

        int profession, minutes, before = -1, after = -1;
        List<RelaxStep> steps;
        int index = -1;
        enum Mode { CheckIn, Intro, Running, CheckOut }
        Mode mode;
        float introT;
        bool paused;
        float sessionStart;
        ActivityEntry logged;
        bool night;
        int nightNo;
        SleepLog nightLog;
        /// <summary>Moonlight stillness score (0..1) from tonight's challenge, -1 if none.</summary>
        public float ChallengeScore = -1f;
        public RectTransform StageRoot { get { return stage; } }
        public float OrbY { get; private set; }

        RectTransform root, stage, checkPanel, whyCard, headRoot, headTarget;
        Image orb, halo, ringImg;
        Image[] ambient = new Image[3];
        Image[] dots;
        Text mainT, subT, countT, feedbackT, whyT, sourceT, pauseLabel, stepLabel;
        Button pauseBtn, skipBtn;
        Vector2 cs;
        float orbSize = 0.4f, orbMax;
        Color orbColor = UIKit.Calm;

        public static GameObject Create(int profession, int minutes)
        {
            var go = new GameObject("Unwind");
            var s = go.AddComponent<RelaxSession>();
            s.profession = profession; s.minutes = minutes;
            s.Build();
            return go;
        }

        /// <summary>Tonight's step of the 30-night Wind-down program.</summary>
        public static GameObject CreateNight(int nightNo)
        {
            var go = new GameObject("Wind-down");
            var s = go.AddComponent<RelaxSession>();
            s.night = true; s.nightNo = nightNo; s.profession = Settings.Profession; s.minutes = NightProgram.Minutes(nightNo);
            s.Build();
            return go;
        }

        // ================================================================ layout
        void Build()
        {
            cs = UIKit.CanvasSize();
            var canvas = UIKit.MakeCanvas("UnwindCanvas", 0);
            canvas.transform.SetParent(transform, false);
            root = (RectTransform)canvas.transform;
            UIKit.Box(root, night ? NightProgram.Sky : UIKit.Dusk, 0, "Background").rectTransform.Stretch();
            for (int i = 0; i < 3; i++)
            {
                ambient[i] = UIKit.Dot(root, UIKit.A(i == 1 ? UIKit.Lavender : UIKit.Calm, 0.05f), "Ambient");
                ambient[i].rectTransform.PlaceC(0, 0, 700, 700);
            }

            // header
            stepLabel = UIKit.Label(root, night ? "NIGHT WIND-DOWN  ·  NIGHT " + nightNo + " OF 30  ·  " + NightProgram.StageFor(nightNo).Name.ToUpper() : "UNWIND  ·  " + Routines.All[profession].Name.ToUpper(), 16, night ? UIKit.Lavender : UIKit.Calm, FontStyle.Bold);
            stepLabel.rectTransform.Place(32, 34, 600, 24);
            UIKit.Btn(root, "End", UIKit.Dusk, UIKit.Text, 18, () => { if (night) App.I.ShowNight(); else App.I.ShowMenu(); }, 999, UIKit.Line2).Rt().PlaceTR(28, 24, 100, 48);

            // stage (exercise visuals)
            stage = UIKit.Node(root, "Stage").Stretch();
            orbMax = Mathf.Min(400f, cs.y * 0.36f, cs.x * 0.7f);
            float orbY = cs.y * (UIKit.Portrait ? 0.13f : 0.1f);
            OrbY = orbY;
            halo = UIKit.Dot(stage, UIKit.A(UIKit.Calm, 0.12f), "Halo");
            halo.rectTransform.PlaceC(0, orbY, 100, 100);
            orb = UIKit.Dot(stage, UIKit.Calm, "Orb");
            orb.rectTransform.PlaceC(0, orbY, 100, 100);
            var ringBg = UIKit.Node(stage, "RingBg").PlaceC(0, orbY, orbMax + 40, orbMax + 40);
            var rb = ringBg.gameObject.AddComponent<Image>(); rb.sprite = UIKit.Ring; rb.color = UIKit.A(UIKit.Text, 0.06f); rb.raycastTarget = false;
            ringImg = UIKit.Node(stage, "Ring").PlaceC(0, orbY, orbMax + 40, orbMax + 40).gameObject.AddComponent<Image>();
            ringImg.sprite = UIKit.Ring; ringImg.type = Image.Type.Filled; ringImg.fillMethod = Image.FillMethod.Radial360;
            ringImg.fillOrigin = (int)Image.Origin360.Top; ringImg.fillClockwise = true; ringImg.raycastTarget = false;
            countT = UIKit.Label(stage, "", 26, UIKit.Dusk, FontStyle.Bold, TextAnchor.MiddleCenter);
            countT.rectTransform.PlaceC(0, orbY, 300, 40);

            // head glyph for the neck stretch
            headRoot = UIKit.Node(stage, "Head").PlaceC(0, orbY, 180, 180);
            headTarget = UIKit.Node(stage, "HeadTarget").PlaceC(0, orbY, 180, 180);
            Face(headTarget, UIKit.A(UIKit.Text, 0.12f));
            Face(headRoot, UIKit.Coral);
            headRoot.gameObject.SetActive(false); headTarget.gameObject.SetActive(false);

            float w = Mathf.Min(cs.x - 48f, 980f);
            float mainY = orbY - orbMax * 0.5f - 90f;
            mainT = UIKit.Label(stage, "", UIKit.Portrait ? 38 : 46, UIKit.Text, FontStyle.Bold, TextAnchor.MiddleCenter);
            mainT.rectTransform.PlaceC(0, mainY, w, 110);
            subT = UIKit.Label(stage, "", 22, UIKit.Soft, FontStyle.Normal, TextAnchor.MiddleCenter);
            subT.rectTransform.PlaceC(0, mainY - 78, w, 60);
            feedbackT = UIKit.Label(stage, "", 19, UIKit.Muted, FontStyle.Normal, TextAnchor.MiddleCenter);
            feedbackT.rectTransform.PlaceC(0, mainY - 132, w, 30);

            dots = new Image[0];

            // why card
            bool tall = cs.y >= 800;
            var card = UIKit.BorderBox(stage, UIKit.Card, UIKit.Line, 22, 0, 0, w, tall ? 118 : 96, "Why");
            whyCard = (RectTransform)card.transform.parent;
            whyCard.anchorMin = whyCard.anchorMax = new Vector2(0.5f, 0); whyCard.pivot = new Vector2(0.5f, 0);
            whyCard.anchoredPosition = new Vector2(0, 96);
            UIKit.Label(card.transform, "WHY IT HELPS", 13, UIKit.Calm, FontStyle.Bold).rectTransform.Place(24, 14, 300, 18);
            whyT = UIKit.Label(card.transform, "", tall ? 17 : 15, UIKit.Soft);
            whyT.rectTransform.Place(24, 36, w - 48, 52);
            sourceT = UIKit.Label(card.transform, "", 13, UIKit.Muted, FontStyle.Italic);
            sourceT.rectTransform.Place(24, tall ? 90 : 72, w - 48, 20);

            // controls
            pauseBtn = UIKit.Btn(stage, "Pause", UIKit.Dusk, UIKit.Text, 18, TogglePause, 999, UIKit.Line2);
            pauseBtn.Rt().anchorMin = pauseBtn.Rt().anchorMax = pauseBtn.Rt().pivot = new Vector2(0.5f, 0);
            pauseBtn.Rt().anchoredPosition = new Vector2(-75, 28); pauseBtn.Rt().sizeDelta = new Vector2(140, 50);
            pauseLabel = pauseBtn.GetComponentInChildren<Text>();
            skipBtn = UIKit.Btn(stage, "Next", UIKit.Dusk, UIKit.Text, 18, NextStep, 999, UIKit.Line2);
            skipBtn.Rt().anchorMin = skipBtn.Rt().anchorMax = skipBtn.Rt().pivot = new Vector2(0.5f, 0);
            skipBtn.Rt().anchoredPosition = new Vector2(75, 28); skipBtn.Rt().sizeDelta = new Vector2(140, 50);

            steps = night ? NightProgram.Build(nightNo) : Routines.Build(profession, minutes);
            BuildDots();
            ShowCheck(true);
        }

        static void Face(RectTransform p, Color c)
        {
            var f = UIKit.Dot(p, c); f.rectTransform.Stretch();
            UIKit.Dot(p, UIKit.Dusk).rectTransform.PlaceC(-30, 22, 20, 20);
            UIKit.Dot(p, UIKit.Dusk).rectTransform.PlaceC(30, 22, 20, 20);
            UIKit.Box(p, UIKit.Dusk, 4, "Mouth").rectTransform.PlaceC(0, -32, 50, 8);
        }

        void BuildDots()
        {
            dots = new Image[steps.Count];
            float sp = 26f, x0 = -(steps.Count - 1) * sp * 0.5f;
            for (int i = 0; i < steps.Count; i++)
            {
                dots[i] = UIKit.Dot(root, UIKit.Line2, "StepDot");
                var r = dots[i].rectTransform;
                r.anchorMin = r.anchorMax = new Vector2(0.5f, 1); r.pivot = new Vector2(0.5f, 0.5f);
                r.anchoredPosition = new Vector2(x0 + i * sp, UIKit.Portrait ? -96 : -48); r.sizeDelta = Vector2.one * 12f;
            }
        }

        // ================================================================ check-in / check-out
        void ShowCheck(bool isBefore)
        {
            mode = isBefore ? Mode.CheckIn : Mode.CheckOut;
            stage.gameObject.SetActive(false);
            if (checkPanel != null) Destroy(checkPanel.gameObject);
            float w = Mathf.Min(cs.x - 48f, 900f);
            bool narrow = w < 700;
            float h = isBefore ? (narrow ? 700 : 520) : (narrow ? 700 : 560);
            if (night && !isBefore) h = narrow ? 900 : 600;
            var card = UIKit.BorderBox(root, UIKit.Card, UIKit.Line, 32, 0, 0, w, h, "Check");
            checkPanel = (RectTransform)card.transform.parent;
            checkPanel.PlaceC(0, -10, w, h);
            var t = card.transform;
            float pad = narrow ? 32 : 56, cw = w - pad * 2, y = 48;
            if (night) { NightCheck(t, isBefore, w, h, pad, cw, y, narrow); return; }

            if (isBefore)
            {
                var p = Routines.All[profession];
                UIKit.Label(t, (minutes <= 1 ? "1-MINUTE" : minutes + "-MINUTE") + " RESET  ·  " + p.Name.ToUpper(), 15, UIKit.Calm, FontStyle.Bold).rectTransform.Place(pad, y, cw, 22); y += 40;
                UIKit.Label(t, "How tense do you feel right now?", narrow ? 34 : 42, UIKit.Text, FontStyle.Bold).rectTransform.Place(pad, y, cw, 110); y += narrow ? 120 : 76;
                UIKit.Label(t, "No right answer. We'll ask again at the end so you can feel the difference.", 19, UIKit.Soft).rectTransform.Place(pad, y, cw, 56); y += 72;
                y = Scale(t, pad, y, cw, narrow, v => { before = v; StartSteps(); });
                UIKit.Label(t, "Move gently and stop if anything hurts. These are wellness exercises, not medical treatment.", 15, UIKit.Muted).rectTransform.Place(pad, h - 86, cw - 140, 50);
                UIKit.Btn(t, "Skip", UIKit.Card, UIKit.Text, 17, () => StartSteps(), 999, UIKit.Line2).Rt().Place(w - pad - 120, h - 92, 120, 48);
            }
            else
            {
                Settings.ResetsDone = Settings.ResetsDone + 1;
                logged = Activity.LogReset(profession, minutes, before, Time.unscaledTime - sessionStart);
                Backend.Track("reset_done", "{\"profession\":" + profession + ",\"minutes\":" + minutes + ",\"before\":" + before + "}");
                UIKit.Label(t, "RESET COMPLETE", 15, UIKit.Calm, FontStyle.Bold).rectTransform.Place(pad, y, cw, 22); y += 40;
                UIKit.Label(t, "Nice work. How tense do you feel now?", narrow ? 32 : 40, UIKit.Text, FontStyle.Bold).rectTransform.Place(pad, y, cw, 110); y += narrow ? 120 : 76;
                var result = UIKit.Label(t, "", 20, UIKit.Soft);
                result.rectTransform.Place(pad, y, cw, 60);
                y += 70;
                y = Scale(t, pad, y, cw, narrow, v =>
                {
                    after = v;
                    result.text = Result();
                    if (logged != null)
                    {
                        if (logged.after < 0) Backend.Track("reset_feedback", "{\"profession\":" + profession + ",\"before\":" + before + ",\"after\":" + v + "}");
                        logged.after = v; Activity.Save();
                    }
                });
                y += 10;
                float bw = narrow ? cw : (cw - 20) / 3f;
                UIKit.Btn(t, "Another round", UIKit.Calm, UIKit.Dusk, 18, () => App.I.StartUnwind(profession, minutes)).Rt().Place(pad, y, bw, 56);
                UIKit.Btn(t, "Share on LinkedIn", UIKit.Card, UIKit.Text, 18, Share, 999, UIKit.Line2).Rt().Place(narrow ? pad : pad + bw + 10, narrow ? y + 66 : y, bw, 56);
                UIKit.Btn(t, "Back to home", UIKit.Card, UIKit.Text, 18, () => App.I.ShowMenu(), 999, UIKit.Line2).Rt().Place(narrow ? pad : pad + (bw + 10) * 2, narrow ? y + 132 : y, bw, 56);
                UIKit.Label(t, "Resets completed in this browser: " + Settings.ResetsDone + ". A short break every 60–90 minutes adds up.", 15, UIKit.Muted)
                    .rectTransform.Place(pad, h - 56, cw, 40);
                App.I.Sfx.Chime(528f, 0.3f);
            }
        }

        // ================================================================ night wind-down
        void NightCheck(Transform t, bool isBefore, float w, float h, float pad, float cw, float y, bool narrow)
        {
            if (isBefore)
            {
                var st = NightProgram.StageFor(nightNo);
                UIKit.Label(t, "NIGHT " + nightNo + " OF 30  ·  " + st.Name.ToUpper() + "  ·  ABOUT " + NightProgram.Minutes(nightNo) + " MIN", 15, UIKit.Lavender, FontStyle.Bold).rectTransform.Place(pad, y, cw, 22); y += 40;
                UIKit.Label(t, "How wound up do you feel tonight?", narrow ? 34 : 42, UIKit.Text, FontStyle.Bold).rectTransform.Place(pad, y, cw, 110); y += narrow ? 120 : 76;
                UIKit.Label(t, "Dim your screen and get comfortable, ideally sitting on your bed. We'll ask again at the end.", 19, UIKit.Soft).rectTransform.Place(pad, y, cw, 56); y += 72;
                Scale(t, pad, y, cw, narrow, v => { before = v; StartSteps(); });
                UIKit.Label(t, "A wellness routine, not medical treatment. Move gently and stop if anything hurts.", 15, UIKit.Muted).rectTransform.Place(pad, h - 86, cw - 140, 50);
                UIKit.Btn(t, "Skip", UIKit.Card, UIKit.Text, 17, () => StartSteps(), 999, UIKit.Line2).Rt().Place(w - pad - 120, h - 92, 120, 48);
                return;
            }

            SleepLog e;
            var ms = NightProgram.Complete(nightNo, before, Time.unscaledTime - sessionStart, ChallengeScore, out e);
            nightLog = e;
            UIKit.Label(t, "NIGHT " + nightNo + " COMPLETE  ·  " + NightProgram.Done + " OF 30 NIGHTS", 15, UIKit.Lavender, FontStyle.Bold).rectTransform.Place(pad, y, cw, 22); y += 40;
            UIKit.Label(t, "How tense do you feel now?", narrow ? 32 : 40, UIKit.Text, FontStyle.Bold).rectTransform.Place(pad, y, cw, 110); y += narrow ? 120 : 70;
            var result = UIKit.Label(t, ChallengeScore >= 0f ? "Moonlight stillness: " + Mathf.RoundToInt(ChallengeScore * 100f) + "%" : "", 20, NightProgram.Moon);
            result.rectTransform.Place(pad, y, cw, 56);
            y += 64;
            y = Scale(t, pad, y, cw, narrow, v =>
            {
                after = v;
                result.text = Result() + (ChallengeScore >= 0f ? "  Stillness " + Mathf.RoundToInt(ChallengeScore * 100f) + "%." : "");
                if (nightLog != null) { nightLog.after = v; NightProgram.Save(); }
            });
            if (ms != null)
            {
                var box = UIKit.BorderBox(t, Color.Lerp(UIKit.Card, UIKit.Lavender, 0.1f), Color.Lerp(UIKit.Card, UIKit.Lavender, 0.5f), 20, pad, y, cw, narrow ? 150 : 110, "Milestone");
                UIKit.Label(box.transform, "MILESTONE UNLOCKED  ·  " + ms.Title.ToUpper(), 14, UIKit.Lavender, FontStyle.Bold).rectTransform.Place(22, 16, cw - 44, 20);
                UIKit.Label(box.transform, ms.Tip, 17, UIKit.Soft).rectTransform.Place(22, 42, cw - 44, narrow ? 100 : 60);
                y += (narrow ? 150 : 110) + 16;
                App.I.Sfx.Chime(660f, 0.3f);
            }
            float bw = narrow ? cw : (cw - 16) / 2f;
            UIKit.Btn(t, "Lights out", UIKit.Lavender, UIKit.Dusk, 20, LightsOut).Rt().Place(pad, y, bw, 58);
            UIKit.Btn(t, "My 30-night plan", UIKit.Card, UIKit.Text, 18, () => App.I.ShowNight(), 999, UIKit.Line2).Rt().Place(narrow ? pad : pad + bw + 16, narrow ? y + 68 : y, bw, 58);
            App.I.Sfx.Chime(440f, 0.25f);
        }

        void LightsOut()
        {
            if (checkPanel != null) Destroy(checkPanel.gameObject);
            Settings.Want(false, false, false);
            GestureBridge.SetPreview(false);
            App.I.Music.SetDuck(0.35f);
            var dark = UIKit.Box(root, Color.black, 0, "LightsOut");
            dark.raycastTarget = true;
            dark.rectTransform.Stretch();
            UIKit.Dot(dark.transform, UIKit.A(NightProgram.Moon, 0.55f), "Moon").rectTransform.PlaceC(0, 150, 96, 96);
            UIKit.Dot(dark.transform, Color.black, "Shade").rectTransform.PlaceC(26, 166, 86, 86);
            UIKit.Label(dark.transform, "Good night.", 46, UIKit.A(UIKit.Soft, 0.8f), FontStyle.Bold, TextAnchor.MiddleCenter).rectTransform.PlaceC(0, 20, 900, 70);
            UIKit.Label(dark.transform, "Put your device down now and let sleep come.\nWe'll ask how you slept in the morning.", 20, UIKit.Muted, FontStyle.Normal, TextAnchor.MiddleCenter).rectTransform.PlaceC(0, -60, 900, 80);
            UIKit.Btn(dark.transform, "Close", UIKit.A(UIKit.Card, 0.6f), UIKit.Muted, 16, () => App.I.ShowNight(), 999, UIKit.A(UIKit.Line2, 0.5f)).Rt().PlaceC(0, -180, 140, 46);
        }

        string Result()
        {
            if (before < 0) return "Thanks for checking in. Notice how your shoulders, jaw and breath feel now.";
            int d = before - after;
            if (d > 0) return "Tension: " + Tension[before] + " → " + Tension[after] + ". That's your nervous system settling.";
            if (d == 0) return "Same as before, and that's okay. Some days need a little longer. Try a 5-minute reset later.";
            return "Thanks for being honest. Be kind to yourself today. A longer break or a short walk may help.";
        }

        float Scale(Transform t, float pad, float y, float cw, bool narrow, System.Action<int> pick)
        {
            Color[] cols = { UIKit.Calm, UIKit.Calm, UIKit.Lavender, UIKit.Coral, UIKit.Coral };
            var chips = new List<Chip>();
            float x = pad, bw = narrow ? cw : (cw - 4 * 10) / 5f;
            for (int i = 0; i < 5; i++)
            {
                int v = i;
                Chip c = null;
                c = Chip.Create(t, Tension[i], cols[i], () =>
                {
                    foreach (var o in chips) o.Select(o == c);
                    App.I.Sfx.Tone(330 + v * 40, 0.12f, 0.2f);
                    pick(v);
                }, 17);
                chips.Add(c);
                if (narrow) { c.Button.Rt().Place(pad, y + i * 58, cw, 50); }
                else { c.Button.Rt().Place(x, y, bw, 56); x += bw + 10; }
            }
            return y + (narrow ? 5 * 58 + 16 : 76);
        }

        void Share()
        {
            string url = Application.absoluteURL;
            if (string.IsNullOrEmpty(url)) url = "https://github.com";
            Backend.Track("share_linkedin", Backend.Props("from", night ? "night" : "reset"));
            GestureBridge.OpenUrl("https://www.linkedin.com/sharing/share-offsite/?url=" + System.Uri.EscapeDataString(url));
        }

        // ================================================================ flow
        void StartSteps()
        {
            Destroy(checkPanel.gameObject); checkPanel = null;
            sessionStart = Time.unscaledTime;
            stage.gameObject.SetActive(true);
            App.I.EnsureCamera();
            index = -1;
            NextStep();
        }

        void NextStep()
        {
            if (index >= 0 && index < steps.Count) steps[index].End();
            index++;
            paused = false; pauseLabel.text = "Pause";
            for (int i = 0; i < dots.Length; i++) dots[i].color = i < index ? UIKit.Calm : i == index ? UIKit.Text : UIKit.Line2;
            if (index >= steps.Count) { Settings.Want(false, false, false); ShowCheck(false); return; }
            var s = steps[index];
            Settings.Want(s.Face, s.Hands, s.Body);
            mode = Mode.Intro; introT = 0;
            Say(s.Title, "Up next  ·  about " + Mathf.RoundToInt(s.Estimate / 5f) * 5 + " seconds" + (s.Safety != null ? "\n" + s.Safety : ""));
            whyT.text = s.Why;
            sourceT.text = s.Source;
            whyCard.gameObject.SetActive(cs.y >= 800);
            Count("");
            Ring(0);
            Feedback(index == 0 ? (night ? "Dim your screen and get comfortable." : "Get comfortable. Sit tall, shoulders soft.") : "Nice. Take a breath before the next one.", true);
            orbColor = s.Accent;
            App.I.Sfx.Chime(392f, 0.18f);
        }

        void TogglePause()
        {
            paused = !paused;
            pauseLabel.text = paused ? "Resume" : "Pause";
            if (paused) Feedback("Paused. Take all the time you need.", true);
        }

        void Update()
        {
            float dt = Time.deltaTime;
            float slow = Settings.CalmVisuals ? 0.4f : 1f;
            for (int i = 0; i < 3; i++)
            {
                float t = Time.time * 0.05f * slow + i * 2.1f;
                ambient[i].rectTransform.anchoredPosition = new Vector2(Mathf.Sin(t) * cs.x * 0.3f, Mathf.Cos(t * 0.8f) * cs.y * 0.25f);
                ambient[i].rectTransform.sizeDelta = Vector2.one * (600f + 200f * Mathf.Sin(t * 1.3f));
            }

            if (mode == Mode.Intro && !paused)
            {
                introT += dt;
                orbSize = 0.3f + Mathf.Sin(introT * 1.5f) * 0.04f;
                glow = false;
                if (introT > 4.5f) { mode = Mode.Running; steps[index].Begin(this); }
            }
            else if (mode == Mode.Running && !paused)
            {
                var s = steps[index];
                s.Step(dt);
                if (s.Done) NextStep();
            }

            if (mode == Mode.Intro || mode == Mode.Running)
                DrawOrb(orbSize, orbColor, glow);
        }

        // ================================================================ API for steps
        bool glow;
        float shownSize = 0.3f;

        public void Say(string main, string sub) { mainT.text = main; subT.text = sub; }
        public void Count(string s) { countT.text = s; }
        public void Ring(float p) { ringImg.fillAmount = Mathf.Clamp01(p); ringImg.color = UIKit.A(orbColor, 0.9f); }

        public void Feedback(string text, bool good)
        {
            feedbackT.text = text;
            feedbackT.color = good ? UIKit.Soft : UIKit.Muted;
        }

        public void Orb(float size01, Color c, bool good) { orbSize = size01; orbColor = c; glow = good; }

        public void Head(bool show, float tiltDeg, float targetDeg)
        {
            headRoot.gameObject.SetActive(show);
            headTarget.gameObject.SetActive(show && Mathf.Abs(targetDeg) > 1f);
            if (!show) return;
            headRoot.localEulerAngles = new Vector3(0, 0, -tiltDeg);
            headTarget.localEulerAngles = new Vector3(0, 0, -targetDeg);
        }

        void DrawOrb(float size01, Color c, bool good)
        {
            float speed = Settings.CalmVisuals ? 2f : 4f;
            shownSize = Mathf.Lerp(shownSize, size01, Time.deltaTime * speed);
            float d = Mathf.Lerp(orbMax * 0.3f, orbMax, shownSize);
            orb.rectTransform.sizeDelta = Vector2.one * d;
            orb.color = Color.Lerp(orb.color, good ? c : Color.Lerp(c, UIKit.Dusk, 0.25f), Time.deltaTime * 3f);
            halo.rectTransform.sizeDelta = Vector2.one * d * (good ? 1.35f : 1.18f);
            halo.color = UIKit.A(c, good ? 0.18f : 0.08f);
            countT.color = UIKit.Dusk;
        }
    }
}

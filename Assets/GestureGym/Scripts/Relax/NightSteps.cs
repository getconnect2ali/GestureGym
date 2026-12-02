using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

namespace GestureGym
{
    /// <summary>Slow-paced breathing at 6 breaths a minute: 4 s in, 6 s out. Eyes can stay closed; soft tones lead.</summary>
    public class NightBreathStep : RelaxStep
    {
        const float In_ = 4f, Out_ = 6f, Cycle = In_ + Out_;
        readonly float minutes;
        int cycles, lastPhase = -1;

        public NightBreathStep(float minutes) { this.minutes = minutes; }

        public override string Title { get { return "Slow breathing, 6 a minute"; } }
        public override string Why { get { return "Breathing at about 6 breaths a minute calms the body. In a 30-day trial, 15 minutes of it each evening improved self-rated sleep quality compared with scrolling social media."; } }
        public override string Source { get { return "Laborde et al., Journal of Clinical Medicine, 2019"; } }
        public override bool Face { get { return true; } }
        public override Color Accent { get { return UIKit.Lavender; } }
        public override float Estimate { get { return Mathf.Max(3, Mathf.RoundToInt(minutes * 6f * scale)) * Cycle; } }
        public override bool Done { get { return T >= cycles * Cycle; } }

        public override void Begin(RelaxSession s)
        {
            base.Begin(s);
            cycles = Mathf.Max(3, Mathf.RoundToInt(minutes * 6f * scale));
            lastPhase = -1;
        }

        protected override void Tick(float dt)
        {
            float c = T % Cycle;
            int phase = c < In_ ? 0 : 1;
            float size = phase == 0 ? Mathf.Lerp(0.28f, 1f, Smooth(c / In_)) : Mathf.Lerp(1f, 0.28f, Smooth((c - In_) / Out_));
            if (phase != lastPhase)
            {
                lastPhase = phase;
                int n = Mathf.FloorToInt(T / Cycle) + 1;
                if (phase == 0) { S.Say("Breathe in… 2… 3… 4", n <= 2 ? "Gently, through your nose" : "Let the tone lead you"); App.I.Sfx.Breath(true); }
                else { S.Say("And out… slowly… 5… 6", n <= 2 ? "Long and soft, like fogging a window" : "Let your body get heavier"); App.I.Sfx.Breath(false); }
            }
            bool good = true; string fb;
            if (!CameraOn || !In.FacePresent) fb = "You can close your eyes. A soft tone marks each breath.";
            else if (In.EyesClosed) fb = "Eyes closed. Lovely. Just follow the tones.";
            else { fb = "Close your eyes whenever you're ready"; good = false; }
            S.Orb(size, Accent, good);
            S.Feedback(fb, good);
            S.Count(Mathf.Min(cycles, Mathf.FloorToInt(T / Cycle) + 1) + " / " + cycles);
            S.Ring(T / (cycles * Cycle));
        }

        static float Smooth(float x) { x = Mathf.Clamp01(x); return x * x * (3f - 2f * x); }
    }

    /// <summary>
    /// The nightly challenge: stay still with your eyes closed while a slow body scan plays.
    /// Stillness fills the moon. Nobody fails: it always ends on time, the moon just glows less.
    /// </summary>
    public class MoonDriftStep : RelaxStep
    {
        readonly float seconds;
        float moonlight, motion, cueAt;
        int cue;
        Vector2 prevHead;
        bool hasPrev;
        public float Score { get { return T > 0f ? Mathf.Clamp01(moonlight / Mathf.Max(1f, Mathf.Min(T, seconds))) : 0f; } }

        static readonly string[,] Cues =
        {
            { "Close your eyes and get comfortable", "Lie back if you can. Let your body get heavy." },
            { "Notice your feet and legs", "Let them soften and sink down" },
            { "Your belly rises and falls", "No need to control it. Just notice." },
            { "Let your shoulders melt down", "Away from your ears, heavy and warm" },
            { "Soften your jaw, cheeks and forehead", "Let your tongue rest, teeth slightly apart" },
            { "Thoughts may come", "Let them drift past like clouds and come back to your breath" },
            { "Just rest here", "Nothing to do. Nowhere to be." },
        };

        public MoonDriftStep(float seconds) { this.seconds = seconds; }

        public override string Title { get { return "Moonlight stillness"; } }
        public override string Why { get { return "A gentle body scan with your eyes closed. Mindfulness practice improved sleep quality more than sleep-hygiene classes in a randomized trial of adults with poor sleep."; } }
        public override string Source { get { return "Black et al., JAMA Internal Medicine, 2015"; } }
        public override string Safety { get { return "Tonight's challenge: stay still and let the moon fill with light."; } }
        public override bool Face { get { return true; } }
        public override Color Accent { get { return NightProgram.Moon; } }
        public override float Estimate { get { return seconds; } }
        public override bool Done { get { return T >= seconds; } }

        public override void Begin(RelaxSession s)
        {
            base.Begin(s);
            moonlight = 0f; motion = 0f; cue = -1; cueAt = 0f; hasPrev = false;
            NextCue();
        }

        void NextCue()
        {
            cue = Mathf.Min(cue + 1, Cues.GetLength(0) - 1);
            S.Say(Cues[cue, 0], Cues[cue, 1]);
            cueAt = T + seconds / Cues.GetLength(0);
            if (cue > 0) App.I.Sfx.Chime(392f, 0.08f);
        }

        protected override void Tick(float dt)
        {
            if (T >= cueAt) NextCue();

            bool still;
            if (!CameraOn) still = true;                       // no camera: just enjoy it
            else if (!In.FacePresent) still = true;            // lying down out of frame counts
            else
            {
                var h = In.Head;
                if (hasPrev) motion = Mathf.Lerp(motion, (h - prevHead).magnitude / Mathf.Max(dt, 1e-3f), dt * 3f);
                prevHead = h; hasPrev = true;
                still = motion < 0.04f;
            }
            if (still) moonlight += dt;

            float score = Score;
            S.Orb(0.35f + 0.6f * score, Accent, still);
            S.Ring(T / seconds);
            S.Count(Mathf.RoundToInt(score * 100f) + "%");
            S.Feedback(!CameraOn ? "No camera needed. Just rest." :
                       still ? (In.FacePresent && In.EyesClosed ? "Still, eyes closed. The moon is glowing." : "Lovely and still") :
                       "Settle back in. No rush.", still);
        }

        public override void End() { S.ChallengeScore = Score; App.I.Sfx.Chime(330f, 0.12f); }
    }

    /// <summary>Write tomorrow's to-do list so it stops circling in your head.</summary>
    public class WorryParkStep : RelaxStep
    {
        bool finished;
        RectTransform panel;
        readonly List<InputField> fields = new List<InputField>();

        public override string Title { get { return "Park tomorrow's tasks"; } }
        public override string Why { get { return "Writing a specific to-do list for tomorrow at bedtime helped people fall asleep about 9 minutes faster than writing about what they had already done, in a sleep-lab study."; } }
        public override string Source { get { return "Scullin et al., Journal of Experimental Psychology: General, 2018"; } }
        public override Color Accent { get { return UIKit.Calm; } }
        public override float Estimate { get { return 90f; } }
        public override bool Done { get { return finished; } }

        public override void Begin(RelaxSession s)
        {
            base.Begin(s);
            finished = false; fields.Clear();
            S.Say("Write tomorrow's to-do list", "Be specific. Getting it out of your head helps it stop circling.");
            S.Feedback("Type up to three things, then tap Done", true);
            Build();
        }

        void Build()
        {
            var cs = UIKit.CanvasSize();
            float w = Mathf.Min(660f, cs.x - 60f), h = 330f;
            var card = UIKit.BorderBox(S.StageRoot, UIKit.Card, UIKit.Line2, 26, 0, 0, w, h, "TodoCard");
            panel = (RectTransform)card.transform.parent;
            panel.PlaceC(0, S.OrbY, w, h);
            var t = card.transform;
            UIKit.Label(t, "TOMORROW I WILL…", 14, UIKit.Calm, FontStyle.Bold).rectTransform.Place(28, 22, 400, 20);
            for (int i = 0; i < 3; i++)
            {
                var f = Field(t, i == 0 ? "e.g. Send the Q4 deck by 11 am" : i == 1 ? "Another task" : "One more (optional)");
                f.Rt().Place(28, 54 + i * 62, w - 56, 52);
                fields.Add(f);
            }
            UIKit.Btn(t, "Done", UIKit.Calm, UIKit.Dusk, 19, () => finished = true).Rt().Place(w - 28 - 160, h - 76, 160, 52);
            UIKit.Btn(t, "Skip tonight", UIKit.Card, UIKit.Soft, 16, () => finished = true, 999, UIKit.Line2).Rt().Place(w - 28 - 160 - 170, h - 76, 160, 52);
            UIKit.Label(t, "Stays on this device", 13, UIKit.Muted).rectTransform.Place(28, h - 60, 220, 20);
        }

        static InputField Field(Transform parent, string placeholder)
        {
            var bg = UIKit.Box(parent, UIKit.Bg, 14, "Todo");
            bg.raycastTarget = true;
            var text = UIKit.Label(bg.transform, "", 19, UIKit.Text, FontStyle.Normal, TextAnchor.MiddleLeft);
            text.supportRichText = false;
            text.rectTransform.Stretch(); text.rectTransform.offsetMin = new Vector2(16, 0); text.rectTransform.offsetMax = new Vector2(-16, 0);
            var ph = UIKit.Label(bg.transform, placeholder, 19, UIKit.Muted, FontStyle.Italic, TextAnchor.MiddleLeft);
            ph.rectTransform.Stretch(); ph.rectTransform.offsetMin = new Vector2(16, 0); ph.rectTransform.offsetMax = new Vector2(-16, 0);
            var f = bg.gameObject.AddComponent<InputField>();
            f.textComponent = text; f.placeholder = ph; f.targetGraphic = bg;
            f.characterLimit = 80; f.lineType = InputField.LineType.SingleLine;
            return f;
        }

        protected override void Tick(float dt)
        {
            S.Orb(0.3f, Accent, true);
            S.Count("");
            S.Ring(0f);
            int n = 0; foreach (var f in fields) if (f.text.Trim().Length > 0) n++;
            S.Feedback(n == 0 ? "Type up to three things, then tap Done" : n + (n == 1 ? " task" : " tasks") + " parked. They'll be here in the morning.", true);
            if (T > 300f) finished = true;
        }

        public override void End()
        {
            var lines = new List<string>();
            foreach (var f in fields) if (f != null && f.text.Trim().Length > 0) lines.Add(f.text.Trim());
            if (lines.Count > 0) { PlayerPrefs.SetString("night_todo", string.Join("\n", lines.ToArray())); PlayerPrefs.Save(); }
            if (panel != null) Object.Destroy(panel.gameObject);
        }
    }
}

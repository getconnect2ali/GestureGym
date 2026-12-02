using System;
using System.Collections.Generic;
using UnityEngine;

namespace GestureGym
{
    /// <summary>
    /// One guided exercise. Steps always move forward on time, so nobody can "fail";
    /// the camera only adds gentle feedback ("That's it — hold and breathe").
    /// </summary>
    public abstract class RelaxStep
    {
        public abstract string Title { get; }
        public abstract string Why { get; }
        public abstract string Source { get; }
        public virtual string Safety { get { return null; } }
        public virtual bool Face { get { return false; } }
        public virtual bool Hands { get { return false; } }
        public virtual bool Body { get { return false; } }
        public virtual Color Accent { get { return UIKit.Calm; } }
        public abstract float Estimate { get; }
        public abstract bool Done { get; }

        protected float scale = 1f;
        public void Scale(float s) { scale = s; }
        public float T { get; private set; }
        protected RelaxSession S;
        protected InputHub In { get { return InputHub.I; } }

        public virtual void Begin(RelaxSession s) { S = s; T = 0f; }
        public void Step(float dt) { T += dt; Tick(dt); }
        protected abstract void Tick(float dt);
        public virtual void End() { }

        protected bool CameraOn { get { return In.TrackingActive; } }
    }

    // ---------------------------------------------------------------- breathing
    /// <summary>Cyclic sighing: two inhales through the nose, one long exhale. ~7.5 breaths a minute.</summary>
    public class BreatheStep : RelaxStep
    {
        const float Cycle = 8f;
        int cycles = 6, lastPhase = -1;
        public override string Title { get { return "Cyclic sighing"; } }
        public override string Why { get { return "Exhale-focused cyclic sighing, 5 minutes a day, improved mood and lowered breathing rate more than mindfulness meditation in a Stanford randomized study."; } }
        public override string Source { get { return "Balban et al., Cell Reports Medicine, 2023"; } }
        public override bool Face { get { return true; } }
        public override bool Hands { get { return true; } }
        public override float Estimate { get { return Mathf.Round(6 * scale) * Cycle; } }
        public override bool Done { get { return T >= cycles * Cycle; } }

        public override void Begin(RelaxSession s) { base.Begin(s); cycles = Mathf.Max(3, Mathf.RoundToInt(6 * scale)); lastPhase = -1; }

        protected override void Tick(float dt)
        {
            float c = T % Cycle;
            int phase = c < 2f ? 0 : c < 3f ? 1 : 2;
            float size;
            if (phase == 0) size = Mathf.Lerp(0.25f, 0.8f, Smooth(c / 2f));
            else if (phase == 1) size = Mathf.Lerp(0.8f, 1f, Smooth(c - 2f));
            else size = Mathf.Lerp(1f, 0.25f, Smooth((c - 3f) / 5f));

            if (phase != lastPhase)
            {
                lastPhase = phase;
                if (phase == 0) { S.Say("Breathe in through your nose", "Slowly fill your lungs"); App.I.Sfx.Breath(true); }
                else if (phase == 1) S.Say("…and a little more", "A second short sip of air on top");
                else { S.Say("Long, slow sigh out", "Through your mouth, all the way out"); App.I.Sfx.Breath(false); }
            }

            bool good = false; string fb = "Just follow the circle. No camera needed.";
            var h = In.Primary;
            if (h != null && !h.Synthetic)
            {
                float target = Mathf.Lerp(0.25f, 0.8f, size);
                good = Mathf.Abs(h.Palm.y - target) < 0.22f;
                fb = good ? "Your hand is moving with your breath" : "Optional: raise a hand as you breathe in, lower it as you breathe out";
            }
            else if (In.FacePresent)
            {
                good = phase == 2 && In.Jaw > 0.08f;
                fb = phase == 2 ? (good ? "Lovely long exhale" : "Let the air out through softly parted lips") : "Breathing in through your nose";
                if (phase != 2) good = true;
            }
            S.Orb(size, Accent, good);
            S.Feedback(fb, good);
            S.Count("Breath " + Mathf.Min(cycles, Mathf.FloorToInt(T / Cycle) + 1) + " of " + cycles);
            S.Ring(0f);
        }

        static float Smooth(float x) { x = Mathf.Clamp01(x); return x * x * (3f - 2f * x); }
    }

    // ---------------------------------------------------------------- eyes
    /// <summary>20-20-20 eye break followed by slow, full blinks.</summary>
    public class EyeResetStep : RelaxStep
    {
        int phase; float acc, blinkStart; int blinks, target; bool wasClosed;
        public override string Title { get { return "20-20-20 eye break"; } }
        public override string Why { get { return "Eye doctors recommend the 20-20-20 rule: every 20 minutes, look about 20 feet away for 20 seconds. We blink about half as often at screens, so slow blinks help too."; } }
        public override string Source { get { return "American Academy of Ophthalmology"; } }
        public override bool Face { get { return true; } }
        public override Color Accent { get { return UIKit.Lime; } }
        public override float Estimate { get { return 20f + 20f * scale; } }
        public override bool Done { get { return phase == 2; } }

        public override void Begin(RelaxSession s)
        {
            base.Begin(s); phase = 0; acc = 0; blinks = 0; target = Mathf.RoundToInt(10 * scale);
            S.Say("Look at something far away", "About 6 metres / 20 feet: a window, a door, the far wall. We'll chime after 20 seconds.");
        }

        protected override void Tick(float dt)
        {
            if (phase == 0)
            {
                bool away = In.LookingAway || !CameraOn || !Settings.UseFace;
                if (away) acc += dt;
                S.Orb(0.35f + Mathf.Sin(T * 1.2f) * 0.03f, Accent, away);
                S.Ring(acc / 20f);
                S.Count(Mathf.CeilToInt(Mathf.Max(0f, 20f - acc)).ToString());
                S.Feedback(!CameraOn ? "Look away for 20 seconds. We'll chime." : away ? "Perfect, keep your eyes over there" : "Turn your eyes and head away from the screen",
                           away);
                if (acc >= 20f || T > 40f)
                {
                    phase = 1; blinkStart = T; wasClosed = false;
                    App.I.Sfx.Chime(528f);
                    S.Say("Welcome back. Now " + target + " slow blinks", "Close gently… pause… and open.");
                }
            }
            else if (phase == 1)
            {
                if (In.EyesClosed) wasClosed = true;
                else if (wasClosed) { wasClosed = false; blinks++; App.I.Sfx.Tone(392f + blinks * 12f, 0.25f, 0.12f); }
                float bt = T - blinkStart;
                if (!CameraOn) blinks = Mathf.Min(target, Mathf.FloorToInt(bt / 2.5f));
                S.Orb(In.EyesClosed ? 0.22f : 0.45f, Accent, In.EyesClosed);
                S.Ring(blinks / (float)target);
                S.Count(blinks + " of " + target);
                S.Feedback(CameraOn ? "Take your time. Full, gentle blinks" : "Blink slowly along with the circle", true);
                if (blinks >= target || bt > 30f * scale) phase = 2;
            }
        }
    }

    // ---------------------------------------------------------------- phased exercises
    /// <summary>A sequence of timed phases (tense / release, left / right…).</summary>
    public abstract class PhasedStep : RelaxStep
    {
        protected class Phase
        {
            public string Main, Sub, Ok, Hint;
            public float Dur, Orb = 0.6f;
            public Func<bool> Good;
            public bool Chime, BreathIn, BreathOut;
        }
        protected readonly List<Phase> phases = new List<Phase>();
        int index = -1; float pt;
        protected Phase Current { get { return index >= 0 && index < phases.Count ? phases[index] : null; } }
        protected float PhaseT { get { return pt; } }

        public override float Estimate { get { Build(); float s = 0; foreach (var p in phases) s += p.Dur; return s; } }
        public override bool Done { get { return index >= phases.Count; } }

        protected abstract void Build();
        /// <summary>Can the camera currently see what this exercise checks?</summary>
        protected abstract bool Visible { get; }
        protected virtual string NotVisible { get { return "Follow along. The camera is optional."; } }

        public override void Begin(RelaxSession s) { base.Begin(s); Build(); index = -1; Next(); }

        void Next()
        {
            index++; pt = 0f;
            var p = Current;
            if (p == null) return;
            S.Say(p.Main, p.Sub);
            if (p.Chime) App.I.Sfx.Chime(440f, 0.22f);
            if (p.BreathIn) App.I.Sfx.Breath(true);
            if (p.BreathOut) App.I.Sfx.Breath(false);
        }

        protected override void Tick(float dt)
        {
            var p = Current;
            if (p == null) return;
            pt += dt;
            bool good = p.Good != null && Visible && p.Good();
            string fb = p.Good == null ? (p.Ok ?? "") : !Visible ? NotVisible : good ? p.Ok : p.Hint;
            S.Feedback(fb, good || p.Good == null);
            S.Ring(pt / p.Dur);
            S.Count(Mathf.CeilToInt(Mathf.Max(0f, p.Dur - pt)).ToString());
            Visual(p, good);
            if (pt >= p.Dur) Next();
        }

        protected virtual void Visual(Phase p, bool good) { S.Orb(p.Orb, Accent, good); }

        protected int Reps(int baseReps) { return Mathf.Max(1, Mathf.RoundToInt(baseReps * scale)); }
    }

    /// <summary>Gentle side neck stretch, right then left.</summary>
    public class NeckStep : PhasedStep
    {
        public override string Title { get { return "Neck release"; } }
        public override string Why { get { return "In a randomized trial with office workers, simple neck and shoulder stretches done twice a day reduced neck pain."; } }
        public override string Source { get { return "Tunwattanapong et al., Clinical Rehabilitation, 2016"; } }
        public override string Safety { get { return "Move slowly and only as far as is comfortable. Stop if anything hurts."; } }
        public override bool Face { get { return true; } }
        public override Color Accent { get { return UIKit.Coral; } }
        protected override bool Visible { get { return In.FacePresent; } }

        protected override void Build()
        {
            phases.Clear();
            float hold = Mathf.Round(15f * scale);
            phases.Add(new Phase { Main = "Tilt your right ear toward your right shoulder", Sub = "Keep both shoulders low. Breathe slowly.", Dur = hold, Good = () => In.RollRel > 0.15f, Ok = "That's it. Hold and breathe", Hint = "Tilt a little further, only as far as is comfortable", BreathIn = true });
            phases.Add(new Phase { Main = "Back to the middle", Sub = "Lift your head slowly", Dur = 4f, Good = () => Mathf.Abs(In.RollRel) < 0.1f, Ok = "Nice and centred", Hint = "Bring your head upright" });
            phases.Add(new Phase { Main = "Now your left ear toward your left shoulder", Sub = "Let the weight of your head do the work", Dur = hold, Good = () => In.RollRel < -0.15f, Ok = "Lovely. Hold and breathe", Hint = "Tilt a little further, only as far as is comfortable", BreathIn = true });
            phases.Add(new Phase { Main = "Back to the middle", Sub = "Roll your shoulders back once", Dur = 4f, Good = () => Mathf.Abs(In.RollRel) < 0.1f, Ok = "Well done", Hint = "Bring your head upright", Chime = true });
        }

        protected override void Visual(Phase p, bool good)
        {
            S.Orb(0.62f, Accent, good);
            float target = p.Main.Contains("right") ? 25f : p.Main.Contains("left") ? -25f : 0f;
            float tilt = In.FacePresent ? In.RollRel * Mathf.Rad2Deg : target * Mathf.Clamp01(PhaseT / 2f);
            S.Head(true, tilt, target);
        }

        public override void End() { S.Head(false, 0, 0); }
    }

    /// <summary>Progressive muscle relaxation for the shoulders: shrug and hold, then drop.</summary>
    public class ShoulderStep : PhasedStep
    {
        public override string Title { get { return "Shoulder drop"; } }
        public override string Why { get { return "Progressive muscle relaxation (tense a muscle group, then let it go) reduced stress and anxiety across studies of adults in a 2024 systematic review."; } }
        public override string Source { get { return "Muhammad Khir et al., Psychology Research and Behavior Management, 2024"; } }
        public override bool Body { get { return true; } }
        public override Color Accent { get { return UIKit.Lavender; } }
        protected override bool Visible { get { return In.BodyPresent || Input.GetKey(KeyCode.U); } }
        protected override string NotVisible { get { return Settings.UseBody ? "Sit back a little so your shoulders are in view (optional)" : "Turn on Body tracking in Settings for live feedback"; } }

        protected override void Build()
        {
            phases.Clear();
            int reps = Reps(3);
            for (int i = 0; i < reps; i++)
            {
                phases.Add(new Phase { Main = "Lift your shoulders up to your ears", Sub = "Squeeze and hold the tension", Dur = 5f, Orb = 0.4f, Good = () => In.Shrug > 0.45f, Ok = "Good. Hold it", Hint = "Raise them higher toward your ears", BreathIn = true });
                phases.Add(new Phase { Main = "Let them drop", Sub = "Feel the difference as the tension melts away", Dur = 7f, Orb = 0.9f, Good = () => In.Shrug < 0.25f, Ok = "Heavy, loose shoulders", Hint = "Let them fall all the way down", BreathOut = true });
            }
        }
    }

    /// <summary>Progressive muscle relaxation for hands and wrists: tight fists, then spread wide.</summary>
    public class HandResetStep : PhasedStep
    {
        public override string Title { get { return "Hand & wrist reset"; } }
        public override string Why { get { return "Tensing then releasing muscles is a proven relaxation method, and short micro-breaks between tasks raised energy and reduced fatigue in a 2022 meta-analysis."; } }
        public override string Source { get { return "Albulescu et al., PLOS ONE, 2022 · Muhammad Khir et al., 2024"; } }
        public override bool Hands { get { return true; } }
        public override Color Accent { get { return UIKit.Sky; } }
        protected override bool Visible { get { return In.Primary != null; } }
        protected override string NotVisible { get { return "Hold your hands up in front of the camera (optional)"; } }

        static bool Open(Hand h) { int n = 0; for (int i = 1; i < 5; i++) if (h.Ext[i]) n++; return n >= 4; }

        protected override void Build()
        {
            phases.Clear();
            int reps = Reps(4);
            for (int i = 0; i < reps; i++)
            {
                phases.Add(new Phase { Main = "Make two tight fists", Sub = "Squeeze, feel your forearms work", Dur = 5f, Orb = 0.35f, Good = () => In.Primary.Pose == HandPose.Fist || In.Primary.Pose == HandPose.ThumbsUp, Ok = "Strong grip. Hold", Hint = "Curl all your fingers in", BreathIn = true });
                phases.Add(new Phase { Main = "Open wide, stretch your fingers", Sub = "Spread them as far as feels good", Dur = 5f, Orb = 0.95f, Good = () => Open(In.Primary), Ok = "Beautiful stretch", Hint = "Spread all five fingers", BreathOut = true });
            }
            phases.Add(new Phase { Main = "Slow wrist circles", Sub = "Five each way, loose and easy", Dur = Mathf.Round(12f * scale), Orb = 0.6f, Ok = "Loose and easy", Chime = true });
        }
    }

    /// <summary>Full-body reach and chest opener.</summary>
    public class ReachStep : PhasedStep
    {
        public override string Title { get { return "Reach & open"; } }
        public override string Why { get { return "Short movement micro-breaks during work boosted vigor and reduced fatigue across 22 studies."; } }
        public override string Source { get { return "Albulescu et al., PLOS ONE, 2022"; } }
        public override string Safety { get { return "Stand or sit tall. Only stretch as far as is comfortable."; } }
        public override bool Body { get { return true; } }
        public override Color Accent { get { return UIKit.Lavender; } }
        protected override bool Visible { get { return In.BodyPresent || Input.GetKey(KeyCode.Y) || Input.GetKey(KeyCode.O); } }
        protected override string NotVisible { get { return Settings.UseBody ? "Step back so your arms are in view (optional)" : "Turn on Body tracking in Settings for live feedback"; } }

        protected override void Build()
        {
            phases.Clear();
            int reps = Reps(3);
            for (int i = 0; i < reps; i++)
            {
                phases.Add(new Phase { Main = "Reach both arms up high", Sub = "Breathe in and grow tall", Dur = 7f, Orb = 1f, Good = () => In.ArmsUp, Ok = "Long and tall", Hint = "Lift your hands above your head", BreathIn = true });
                phases.Add(new Phase { Main = "Open your arms wide", Sub = "Breathe out, open your chest", Dur = 7f, Orb = 0.75f, Good = () => In.ArmsWide, Ok = "Chest open, shoulders back", Hint = "Stretch your arms out to the sides", BreathOut = true });
                phases.Add(new Phase { Main = "Rest", Sub = "Arms down, shoulders soft", Dur = 3f, Orb = 0.45f });
            }
        }
    }

    /// <summary>Progressive muscle relaxation for the face and jaw.</summary>
    public class FaceReleaseStep : PhasedStep
    {
        public override string Title { get { return "Face & jaw release"; } }
        public override string Why { get { return "We hold a lot of stress in the jaw and around the eyes. Progressive muscle relaxation, tensing then releasing, reduced stress in adults."; } }
        public override string Source { get { return "Muhammad Khir et al., Psychology Research and Behavior Management, 2024"; } }
        public override bool Face { get { return true; } }
        public override Color Accent { get { return UIKit.Coral; } }
        protected override bool Visible { get { return In.FacePresent || Input.anyKey; } }
        protected override string NotVisible { get { return "Follow along. The camera is optional."; } }

        protected override void Build()
        {
            phases.Clear();
            int reps = Reps(3);
            for (int i = 0; i < reps; i++)
            {
                phases.Add(new Phase { Main = "Scrunch your whole face", Sub = "Squeeze your eyes shut, tighten everything", Dur = 5f, Orb = 0.3f, Good = () => In.EyesClosed, Ok = "Hold the squeeze", Hint = "Squeeze your eyes tightly shut", BreathIn = true });
                phases.Add(new Phase { Main = "Let it all go", Sub = "Soften your forehead, let your jaw hang slightly open", Dur = 7f, Orb = 0.9f, Good = () => !In.EyesClosed && In.Jaw > 0.08f, Ok = "Soft face, loose jaw", Hint = "Unclench your teeth and let your jaw drop a little", BreathOut = true });
            }
        }
    }
}

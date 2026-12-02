using System;
using System.Collections.Generic;

namespace GestureGym
{
    /// <summary>Profession-based routines built from research-backed desk-break exercises.</summary>
    public static class Routines
    {
        public class Profession
        {
            public string Name, Focus;
            public Func<RelaxStep>[] Steps;
        }

        static RelaxStep Breathe() { return new BreatheStep(); }
        static RelaxStep Eyes() { return new EyeResetStep(); }
        static RelaxStep Neck() { return new NeckStep(); }
        static RelaxStep Shoulders() { return new ShoulderStep(); }
        static RelaxStep HandsStep() { return new HandResetStep(); }
        static RelaxStep Reach() { return new ReachStep(); }
        static RelaxStep Face() { return new FaceReleaseStep(); }

        public static readonly Profession[] All =
        {
            new Profession { Name = "Everyone", Focus = "A balanced reset for any long workday.", Steps = new Func<RelaxStep>[] { Breathe, Eyes, Shoulders, Neck } },
            new Profession { Name = "PR & Marketing", Focus = "Back-to-back calls and screens: breath, jaw, eyes, shoulders.", Steps = new Func<RelaxStep>[] { Breathe, Face, Eyes, Shoulders } },
            new Profession { Name = "Developer", Focus = "Keyboard all day: hands and wrists, eyes, neck.", Steps = new Func<RelaxStep>[] { HandsStep, Eyes, Neck, Breathe } },
            new Profession { Name = "Engineer", Focus = "Deep focus at a desk: neck, hands, eyes.", Steps = new Func<RelaxStep>[] { Neck, HandsStep, Eyes, Breathe } },
            new Profession { Name = "Designer & Writer", Focus = "Close screen work: eyes, hands, a full-body stretch.", Steps = new Func<RelaxStep>[] { Eyes, HandsStep, Reach, Breathe } },
            new Profession { Name = "Trainer", Focus = "On your feet and voice all day: breath, jaw, shoulders.", Steps = new Func<RelaxStep>[] { Breathe, Face, Shoulders, Reach } },
            new Profession { Name = "Educator", Focus = "Talking, standing, grading: breath, jaw, neck, posture.", Steps = new Func<RelaxStep>[] { Breathe, Face, Neck, Reach } },
            new Profession { Name = "Leader & Manager", Focus = "Decisions and meetings: calm breath, neck, open posture.", Steps = new Func<RelaxStep>[] { Breathe, Neck, Reach, Shoulders } },
            new Profession { Name = "Doctor & Healthcare", Focus = "A quick reset between patients: breath, hands, shoulders.", Steps = new Func<RelaxStep>[] { Breathe, HandsStep, Shoulders, Neck } },
        };

        /// <summary>Builds the session for a profession and length (1, 3 or 5 minutes).</summary>
        public static List<RelaxStep> Build(int profession, int minutes)
        {
            var p = All[Math.Max(0, Math.Min(All.Length - 1, profession))];
            var list = new List<RelaxStep>();
            if (minutes <= 1)
            {
                var b = new BreatheStep(); b.Scale(1.25f); list.Add(b); // one minute of cyclic sighing
                return list;
            }
            float scale = minutes >= 5 ? 1.5f : 1f;
            foreach (var f in p.Steps) { var s = f(); s.Scale(scale); list.Add(s); }
            if (minutes >= 5 && !(list[list.Count - 1] is BreatheStep)) list.Add(new BreatheStep()); // finish calm
            return list;
        }

        public static string[] StepNames(int profession, int minutes)
        {
            var steps = Build(profession, minutes);
            var names = new string[steps.Count];
            for (int i = 0; i < steps.Count; i++) names[i] = steps[i].Title;
            return names;
        }
    }
}

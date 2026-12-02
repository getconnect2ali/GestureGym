using System;
using System.Collections.Generic;
using UnityEngine;

namespace GestureGym
{
    [Serializable]
    public class SleepLog
    {
        public long t;                 // when the wind-down finished (unix seconds)
        public int night;
        public int before = -1, after = -1;
        public float stillness = -1f;  // 0..1 from Moonlight Stillness
        public int quality = -1;       // morning answer 0..4 (Poor … Great)
        public int latency = -1;       // 0 = under 15 min, 1 = 15–30, 2 = over 30
        public DateTime Local { get { return DateTimeOffset.FromUnixTimeSeconds(t).LocalDateTime; } }
    }

    [Serializable] class SleepLogData { public List<SleepLog> items = new List<SleepLog>(); }

    /// <summary>
    /// The 30-night Wind-down program: four stages that build up a bedtime routine from
    /// slow breathing, progressive muscle relaxation, a to-do list for tomorrow and a stillness challenge.
    /// One night counts per evening; missing a night never resets progress.
    /// </summary>
    public static class NightProgram
    {
        public const int Nights = 30;
        public static readonly Color Moon = UIKit.Hex("#F3E6B5");
        public static readonly Color Sky = UIKit.Hex("#08090F");

        public class Stage { public string Name, Goal; public int From, To; }
        public static readonly Stage[] Stages =
        {
            new Stage { Name = "Settle", From = 1, To = 7, Goal = "Slow your breathing and let your face and jaw soften." },
            new Stage { Name = "Release", From = 8, To = 14, Goal = "Park tomorrow's tasks, then release tension from your hands and shoulders." },
            new Stage { Name = "Quiet mind", From = 15, To = 21, Goal = "Longer slow breathing and a longer, still body scan." },
            new Stage { Name = "Deep rest", From = 22, To = 30, Goal = "Your full routine: list, breath, release and a long moonlit stillness." },
        };

        public class Milestone { public int Night; public string Title, Tip, Source; }
        public static readonly Milestone[] Milestones =
        {
            new Milestone { Night = 1, Title = "First night", Tip = "Dim your screen and make this session the last thing you do on a device tonight." },
            new Milestone { Night = 3, Title = "Three nights", Tip = "Start the wind-down at about the same time each evening. Regular sleep and wake times are linked with better health in large studies.", Source = "Sleep regularity research, SLEEP, 2024" },
            new Milestone { Night = 7, Title = "One week", Tip = "Keep your wake-up time steady on weekends too, give or take 30 minutes." },
            new Milestone { Night = 14, Title = "Two weeks", Tip = "Writing a specific to-do list at bedtime helped people fall asleep about 9 minutes faster than writing about finished tasks.", Source = "Scullin et al., J. Exp. Psychology: General, 2018" },
            new Milestone { Night = 21, Title = "Three weeks", Tip = "15 minutes of slow breathing each evening for 30 days improved self-rated sleep quality compared with scrolling social media.", Source = "Laborde et al., J. Clinical Medicine, 2019" },
            new Milestone { Night = 30, Title = "30 nights", Tip = "You built a bedtime routine. Keep the parts that work best for you." },
        };

        public static Stage StageFor(int night)
        {
            foreach (var s in Stages) if (night >= s.From && night <= s.To) return s;
            return Stages[Stages.Length - 1];
        }

        // ------------------------------------------------------------ the session for a given night
        public static List<RelaxStep> Build(int night)
        {
            night = Mathf.Clamp(night, 1, Nights);
            var list = new List<RelaxStep>();
            if (night <= 7)
            {
                list.Add(new NightBreathStep(3f));
                list.Add(Scaled(new FaceReleaseStep(), 0.67f));
                list.Add(new MoonDriftStep(90f + (night - 1) * 5f));
            }
            else if (night <= 14)
            {
                list.Add(new WorryParkStep());
                list.Add(new NightBreathStep(3f));
                list.Add(Scaled(new HandResetStep(), 0.5f));
                list.Add(Scaled(new ShoulderStep(), 0.67f));
                list.Add(new MoonDriftStep(150f + (night - 8) * 5f));
            }
            else if (night <= 21)
            {
                list.Add(new WorryParkStep());
                list.Add(new NightBreathStep(4f));
                list.Add(Scaled(new FaceReleaseStep(), 0.67f));
                list.Add(new MoonDriftStep(210f + (night - 15) * 10f));
            }
            else
            {
                list.Add(new WorryParkStep());
                list.Add(new NightBreathStep(5f));
                list.Add(Scaled(new ShoulderStep(), 0.67f));
                list.Add(Scaled(new FaceReleaseStep(), 0.67f));
                list.Add(new MoonDriftStep(Mathf.Min(420f, 280f + (night - 22) * 15f)));
            }
            return list;
        }

        static RelaxStep Scaled(RelaxStep s, float k) { s.Scale(k); return s; }

        public static int Minutes(int night)
        {
            float s = 0; foreach (var st in Build(night)) s += st.Estimate + 5f;
            return Mathf.Max(1, Mathf.RoundToInt(s / 60f));
        }

        public static string Outline(int night)
        {
            var names = new List<string>();
            foreach (var st in Build(night)) names.Add(st.Title);
            return string.Join("  ·  ", names.ToArray());
        }

        // ------------------------------------------------------------ progress
        /// <summary>Evening date: anything before 6 am belongs to the previous night.</summary>
        static string NightKey(DateTime local) { return local.AddHours(-6).ToString("yyyy-MM-dd"); }

        public static int Done { get { return PlayerPrefs.GetInt("night_done", 0); } }
        public static bool DoneTonight { get { return PlayerPrefs.GetString("night_last", "") == NightKey(DateTime.Now); } }
        public static bool Finished { get { return Done >= Nights; } }
        /// <summary>The night to play now (replays tonight's night if it's already done).</summary>
        public static int Current { get { return Mathf.Clamp(DoneTonight ? Done : Done + 1, 1, Nights); } }

        /// <summary>Bedtime in minutes after midnight (default 23:00).</summary>
        public static int Bedtime { get { return PlayerPrefs.GetInt("bedtime", 23 * 60); } set { PlayerPrefs.SetInt("bedtime", value); PlayerPrefs.Save(); } }
        public static string Clock(int minutes) { minutes = ((minutes % 1440) + 1440) % 1440; return (minutes / 60).ToString("00") + ":" + (minutes % 60).ToString("00"); }

        /// <summary>Minutes until bedtime (negative = past it), looking at the evening window only.</summary>
        public static int MinutesToBedtime()
        {
            var now = DateTime.Now; int m = now.Hour * 60 + now.Minute;
            int d = Bedtime - m;
            if (d > 720) d -= 1440; if (d < -720) d += 1440;
            return d;
        }
        public static bool NearBedtime { get { int d = MinutesToBedtime(); return d <= 90 && d >= -180; } }

        public static void Restart()
        {
            PlayerPrefs.SetInt("night_done", 0);
            PlayerPrefs.DeleteKey("night_last");
            PlayerPrefs.Save();
        }

        /// <summary>Record a finished wind-down. Returns a milestone if this night unlocked one.</summary>
        public static Milestone Complete(int night, int before, float seconds, float stillness, out SleepLog entry)
        {
            Milestone unlocked = null;
            if (!DoneTonight && Done < Nights)
            {
                int d = Done + 1;
                PlayerPrefs.SetInt("night_done", d);
                PlayerPrefs.SetString("night_last", NightKey(DateTime.Now));
                foreach (var m in Milestones) if (m.Night == d) unlocked = m;
            }
            entry = new SleepLog { t = DateTimeOffset.UtcNow.ToUnixTimeSeconds(), night = night, before = before, stillness = stillness };
            Log.items.Add(entry);
            if (Log.items.Count > 120) Log.items.RemoveAt(0);
            Save();
            Activity.Add(new ActivityEntry { kind = "night", name = "Night " + night + " wind-down", minutes = Mathf.Max(1, Mathf.RoundToInt(seconds / 60f)), before = before, seconds = seconds });
            Backend.Track("night_done", "{\"night\":" + night + ",\"before\":" + before + ",\"stillness\":" + Mathf.RoundToInt(Mathf.Max(0f, stillness) * 100f) + "}");
            return unlocked;
        }

        // ------------------------------------------------------------ sleep log + morning check-in
        static SleepLogData log;
        static SleepLogData Log
        {
            get
            {
                if (log == null)
                {
                    var s = PlayerPrefs.GetString("night_log_v1", "");
                    try { log = string.IsNullOrEmpty(s) ? null : JsonUtility.FromJson<SleepLogData>(s); } catch { log = null; }
                    if (log == null) log = new SleepLogData();
                    if (log.items == null) log.items = new List<SleepLog>();
                }
                return log;
            }
        }
        public static List<SleepLog> Entries { get { return Log.items; } }
        public static void Save() { PlayerPrefs.SetString("night_log_v1", JsonUtility.ToJson(Log)); PlayerPrefs.Save(); }
        public static void ClearAll() { log = new SleepLogData(); PlayerPrefs.DeleteKey("night_log_v1"); Restart(); }

        /// <summary>Last night's entry waiting for a "how did you sleep?" answer (asked 4–20 hours later).</summary>
        public static SleepLog PendingMorning
        {
            get
            {
                if (Log.items.Count == 0) return null;
                var e = Log.items[Log.items.Count - 1];
                double h = (DateTime.Now - e.Local).TotalHours;
                return (e.quality < 0 || e.latency < 0) && h >= 4 && h <= 20 ? e : null;
            }
        }

        public static void Answer(SleepLog e, int quality, int latency)
        {
            if (quality >= 0) e.quality = quality;
            if (latency >= 0) e.latency = latency;
            Save();
            if (e.quality >= 0 && e.latency >= 0)
                Backend.Track("sleep_checkin", "{\"night\":" + e.night + ",\"quality\":" + e.quality + ",\"latency\":" + e.latency + "}");
        }

        public static readonly string[] Quality = { "Poor", "So-so", "Okay", "Good", "Great" };
        public static readonly string[] Latency = { "Under 15 min", "15–30 min", "Over 30 min" };
    }
}

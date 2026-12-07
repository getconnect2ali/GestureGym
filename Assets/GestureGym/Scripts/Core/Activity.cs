using System;
using System.Collections;
using System.Collections.Generic;
using System.Text;
using UnityEngine;
using UnityEngine.Networking;

namespace GestureGym
{
    [Serializable]
    public class ActivityEntry
    {
        public long t;                 // unix seconds
        public string kind;            // "reset" or "game"
        public string name;
        public int game = -1, profession = -1, minutes;
        public int score;
        public int before = -1, after = -1;
        public float seconds;
        public DateTime Local { get { return DateTimeOffset.FromUnixTimeSeconds(t).LocalDateTime; } }
    }

    [Serializable] class ActivityData { public List<ActivityEntry> items = new List<ActivityEntry>(); }

    /// <summary>The player's own history, stored in this browser. Powers the Profile page.</summary>
    public static class Activity
    {
        const string Key = "activity_v1";
        const int Max = 400;
        static ActivityData data;

        static ActivityData D
        {
            get
            {
                if (data == null)
                {
                    var s = PlayerPrefs.GetString(Key, "");
                    try { data = string.IsNullOrEmpty(s) ? null : JsonUtility.FromJson<ActivityData>(s); } catch { data = null; }
                    if (data == null) data = new ActivityData();
                    if (data.items == null) data.items = new List<ActivityEntry>();
                }
                return data;
            }
        }

        public static List<ActivityEntry> All { get { return D.items; } }

        public static string PlayerName
        {
            get { return PlayerPrefs.GetString("player_name", ""); }
            set { PlayerPrefs.SetString("player_name", (value ?? "").Trim()); PlayerPrefs.Save(); Backend.Identify(); }
        }

        public static string DisplayName { get { return string.IsNullOrEmpty(PlayerName) ? "Player " + PlayerId.Substring(0, 4).ToUpper() : PlayerName; } }

        public static string PlayerId
        {
            get
            {
                var id = PlayerPrefs.GetString("player_id", "");
                if (string.IsNullOrEmpty(id)) { id = Guid.NewGuid().ToString("N"); PlayerPrefs.SetString("player_id", id); PlayerPrefs.Save(); }
                return id;
            }
        }

        public static ActivityEntry Add(ActivityEntry e)
        {
            e.t = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
            D.items.Add(e);
            if (D.items.Count > Max) D.items.RemoveRange(0, D.items.Count - Max);
            Save();
            return e;
        }

        public static void Save() { PlayerPrefs.SetString(Key, JsonUtility.ToJson(D)); PlayerPrefs.Save(); }

        public static void Clear() { data = new ActivityData(); PlayerPrefs.DeleteKey(Key); PlayerPrefs.Save(); }

        public static void LogGame(int index, int score, float seconds)
        {
            Add(new ActivityEntry { kind = "game", game = index, name = GameCatalog.All[index].Name, score = score, seconds = seconds });
            Backend.SubmitScore(index, score);
            Backend.Track("game_over", Backend.Props("game", index, "name", GameCatalog.All[index].Name, "score", score, "seconds", Mathf.RoundToInt(seconds), "best", Best(index)));
        }

        public static ActivityEntry LogReset(int profession, int minutes, int before, float seconds)
        {
            return Add(new ActivityEntry { kind = "reset", profession = profession, minutes = minutes, name = Routines.All[profession].Name + " reset", before = before, seconds = seconds });
        }

        // ---------------- stats ----------------
        public static int Count(string kind) { int n = 0; foreach (var e in All) if (e.kind == kind) n++; return n; }

        public static float MinutesActive()
        {
            float s = 0; foreach (var e in All) s += e.seconds; return s / 60f;
        }

        /// <summary>Average drop in self-rated tension (levels on a 5-point scale) over resets with both answers.</summary>
        public static float AvgDrop(out int samples)
        {
            float sum = 0; samples = 0;
            foreach (var e in All) if (e.kind == "reset" && e.before >= 0 && e.after >= 0) { sum += e.before - e.after; samples++; }
            return samples > 0 ? sum / samples : 0f;
        }

        public static int Best(int game)
        {
            int b = 0; foreach (var e in All) if (e.kind == "game" && e.game == game && e.score > b) b = e.score;
            return Mathf.Max(b, PlayerPrefs.GetInt("best_" + game, 0));
        }

        /// <summary>Consecutive days (ending today or yesterday) with any activity.</summary>
        public static int Streak()
        {
            var days = new HashSet<DateTime>();
            foreach (var e in All) days.Add(e.Local.Date);
            var d = DateTime.Now.Date;
            if (!days.Contains(d)) d = d.AddDays(-1);
            int n = 0;
            while (days.Contains(d)) { n++; d = d.AddDays(-1); }
            return n;
        }

        /// <summary>Active minutes for each of the last 7 days (index 6 = today).</summary>
        public static float[] Week()
        {
            var w = new float[7];
            var today = DateTime.Now.Date;
            foreach (var e in All)
            {
                int ago = (int)(today - e.Local.Date).TotalDays;
                if (ago >= 0 && ago < 7) w[6 - ago] += e.seconds / 60f;
            }
            return w;
        }

        public static string Ago(ActivityEntry e)
        {
            var span = DateTime.Now - e.Local;
            if (span.TotalMinutes < 1) return "just now";
            if (span.TotalHours < 1) return Mathf.FloorToInt((float)span.TotalMinutes) + " min ago";
            if (span.TotalDays < 1) return Mathf.FloorToInt((float)span.TotalHours) + " h ago";
            if (span.TotalDays < 7) return Mathf.FloorToInt((float)span.TotalDays) + " d ago";
            return e.Local.ToString("d MMM");
        }
    }

    [Serializable] public class ScoreRow { public string player_id; public string name; public int game; public int score; public int difficulty = 2; }
    [Serializable] class ScoreRows { public ScoreRow[] rows; }

    /// <summary>
    /// Optional online backend (Supabase, free tier): global leaderboard + anonymous usage events.
    /// Paste your project URL and anon key below — see README "Leaderboard & stats". Empty = offline mode.
    /// </summary>
    public static class Backend
    {
        public const string Url = "https://wsagsgnfwbappqnvbrhp.supabase.co";      // e.g. "https://abcdefgh.supabase.co"
        public const string AnonKey = "sb_publishable_Ysig1mA7QE0jQKYTh_VF7w_V6VgMHr_";  // Project Settings ▸ API ▸ anon public key

        public static bool Enabled { get { return !string.IsNullOrEmpty(Url) && !string.IsNullOrEmpty(AnonKey); } }

        static string Esc(string s) { return (s ?? "").Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\n", " "); }

        public static void SubmitScore(int game, int score)
        {
            if (!Enabled || score <= 0 || App.I == null) return;
            var body = "{\"player_id\":\"" + Activity.PlayerId + "\",\"name\":\"" + Esc(Activity.DisplayName) + "\",\"game\":" + game + ",\"score\":" + score + ",\"difficulty\":" + Difficulty.Level + "}";
            App.I.StartCoroutine(Send("POST", "/rest/v1/scores", body, null));
        }

        /// <summary>Anonymous event, only if the player allows usage stats in Settings.</summary>
        /// <summary>Small JSON object from key/value pairs: Props("game", 3, "name", "Blink Runner").</summary>
        public static string Props(params object[] kv)
        {
            var sb = new StringBuilder("{");
            for (int i = 0; i + 1 < kv.Length; i += 2)
            {
                if (i > 0) sb.Append(',');
                sb.Append('"').Append(Esc(kv[i].ToString())).Append("\":");
                var v = kv[i + 1];
                if (v is string) sb.Append('"').Append(Esc((string)v)).Append('"');
                else if (v is bool) sb.Append((bool)v ? "true" : "false");
                else if (v is float) sb.Append(((float)v).ToString("0.##", System.Globalization.CultureInfo.InvariantCulture));
                else sb.Append(Convert.ToString(v, System.Globalization.CultureInfo.InvariantCulture));
            }
            return sb.Append('}').ToString();
        }

        /// <summary>Tells analytics who this player is: their random player id and the name they typed in Profile ("Player AB12" until then).</summary>
        public static void Identify()
        {
            if (!Settings.ShareStats) return;
            GestureBridge.Identify(Activity.PlayerId, Props("name", Activity.DisplayName, "custom_name", !string.IsNullOrEmpty(Activity.PlayerName)));
        }

        /// <summary>Usage event, only if the player allows usage stats in Settings. Goes to PostHog (web) and Supabase if configured.</summary>
        public static void Track(string ev, string propsJson = "{}")
        {
            if (!Settings.ShareStats) return;
            if (string.IsNullOrEmpty(propsJson)) propsJson = "{}";
            GestureBridge.Track(ev, propsJson);
            if (!Enabled || App.I == null) return;
            var body = "{\"player_id\":\"" + Activity.PlayerId + "\",\"event\":\"" + Esc(ev) + "\",\"props\":" + (string.IsNullOrEmpty(propsJson) ? "{}" : propsJson)
                       + ",\"device\":\"" + (Application.isMobilePlatform ? "mobile" : "desktop") + "\"}";
            App.I.StartCoroutine(Send("POST", "/rest/v1/events", body, null));
        }

        /// <summary>Top players for a game (best score per player).</summary>
        /// <summary>Top 10 players (best score each) for a game. level: 0–3 one difficulty, -1 all levels, -2 the player's current level.</summary>
        public static void Top(int game, Action<List<ScoreRow>> done, int level = -2)
        {
            if (!Enabled || App.I == null) { done(null); return; }
            if (level == -2) level = Difficulty.Level;
            string filter = level >= 0 ? "&difficulty=eq." + level : "";
            App.I.StartCoroutine(Send("GET", "/rest/v1/scores?select=player_id,name,game,score,difficulty&game=eq." + game + filter + "&order=score.desc&limit=200", null, json =>
            {
                if (json == null) { done(null); return; }
                ScoreRows parsed = null;
                try { parsed = JsonUtility.FromJson<ScoreRows>("{\"rows\":" + json + "}"); } catch { }
                var best = new List<ScoreRow>();
                var seen = new HashSet<string>();
                if (parsed != null && parsed.rows != null)
                    foreach (var r in parsed.rows)
                        if (seen.Add(r.player_id ?? r.name)) { best.Add(r); if (best.Count >= 10) break; }
                done(best);
            }));
        }

        static IEnumerator Send(string method, string path, string body, Action<string> done)
        {
            var req = new UnityWebRequest(Url.TrimEnd('/') + path, method);
            if (body != null) req.uploadHandler = new UploadHandlerRaw(Encoding.UTF8.GetBytes(body));
            req.downloadHandler = new DownloadHandlerBuffer();
            req.SetRequestHeader("apikey", AnonKey);
            if (AnonKey.StartsWith("eyJ")) req.SetRequestHeader("Authorization", "Bearer " + AnonKey);   // legacy JWT keys only; publishable keys go in apikey
            req.SetRequestHeader("Content-Type", "application/json");
            if (method == "POST") req.SetRequestHeader("Prefer", "return=minimal");
            yield return req.SendWebRequest();
            bool ok = req.result == UnityWebRequest.Result.Success;
            if (!ok) Debug.LogWarning("Gesture Gym backend: " + req.error);
            if (done != null) done(ok ? req.downloadHandler.text : null);
            req.Dispose();
        }
    }
}

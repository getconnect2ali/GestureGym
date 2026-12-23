using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using UnityEngine;

namespace GestureGym
{
    /// <summary>Calls into tracking.js (see Plugins/WebGL/GestureBridge.jslib).</summary>
    public static class GestureBridge
    {
#if UNITY_WEBGL && !UNITY_EDITOR
        [DllImport("__Internal")] static extern void GG_Start();
        [DllImport("__Internal")] static extern void GG_SetPreview(int on);
        [DllImport("__Internal")] static extern void GG_SetTrackers(int face, int hands, int body);
        [DllImport("__Internal")] static extern void GG_OpenUrl(string url);
        [DllImport("__Internal")] static extern void GG_Track(string name, string json);
        [DllImport("__Internal")] static extern void GG_SetAnalytics(int on);
        [DllImport("__Internal")] static extern void GG_Identify(string id, string json);
        [DllImport("__Internal")] static extern void GG_Copy(string text);
        [DllImport("__Internal")] static extern void GG_SetDetail(int on);
        [DllImport("__Internal")] static extern string GG_AccountUsername();
        [DllImport("__Internal")] static extern void GG_AccountCheck(string u, string go, string method);
        [DllImport("__Internal")] static extern void GG_AccountClaim(string u, string name, string player, string go, string method);
        [DllImport("__Internal")] static extern void GG_AccountOpen(string mode, string player, string go, string method);
        /// <summary>Open the shared account screen (account.js): "onboard", "edit", "login" or "account".</summary>
        public static void AccountOpen(string mode, string player, string go, string method) { GG_AccountOpen(mode, player, go, method); }
        /// <summary>Unique username shared with the Gym Tracker (account.js). Empty if not created yet.</summary>
        public static string AccountUsername() { try { return GG_AccountUsername() ?? ""; } catch { return ""; } }
        public static void AccountCheck(string u, string go, string method) { GG_AccountCheck(u, go, method); }
        public static void AccountClaim(string u, string name, string player, string go, string method) { GG_AccountClaim(u, name, player, go, method); }
        /// <summary>Ask the tracker for the dense face outline (home page avatar).</summary>
        public static void SetDetail(bool on) { GG_SetDetail(on ? 1 : 0); }
        public static void Copy(string text) { GG_Copy(text); }
        public static void Identify(string id, string json) { GG_Identify(id, json); }
        public static void Track(string name, string json) { GG_Track(name, json); }
        public static void SetAnalytics(bool on) { GG_SetAnalytics(on ? 1 : 0); }
        public static void Start() { GG_Start(); }
        public static void SetPreview(bool on) { GG_SetPreview(on ? 1 : 0); }
        public static void SetTrackers(bool face, bool hands, bool body) { GG_SetTrackers(face ? 1 : 0, hands ? 1 : 0, body ? 1 : 0); }
        public static void OpenUrl(string url) { GG_OpenUrl(url); }
#else
        public static void Start() { if (InputHub.I != null) InputHub.I.Status = "nocamera"; }
        // editor: pretend the server said yes
        public static string AccountUsername() { return PlayerPrefs.GetString("acct_username", ""); }
        public static void AccountCheck(string u, string go, string method)
        { var g = GameObject.Find(go); if (g) g.SendMessage(method, "{\"username\":\"" + u + "\",\"status\":\"ok\"}"); }
        public static void AccountClaim(string u, string name, string player, string go, string method)
        { PlayerPrefs.SetString("acct_username", u); var g = GameObject.Find(go); if (g) g.SendMessage(method, "{\"ok\":true,\"username\":\"" + u + "\",\"name\":\"" + u + "\"}"); }
        public static void AccountOpen(string mode, string player, string go, string method)
        { Debug.Log("[account] the shared account screen only runs in the WebGL build (" + mode + ")"); var g = GameObject.Find(go); if (g) g.SendMessage(method, "{\"ok\":false}"); }
        public static void SetPreview(bool on) { }
        public static void SetTrackers(bool face, bool hands, bool body) { }
        public static void OpenUrl(string url) { Application.OpenURL(url); }
        public static void Copy(string text) { GUIUtility.systemCopyBuffer = text; }
        public static void SetDetail(bool on) { }
        public static void Track(string name, string json) { if (Debug.isDebugBuild) Debug.Log("[analytics] " + name + " " + json); }
        public static void SetAnalytics(bool on) { }
        public static void Identify(string id, string json) { if (Debug.isDebugBuild) Debug.Log("[analytics] identify " + id + " " + json); }
#endif
    }

    public enum Cat { Eyes, Face, Hands, Body }

    public class GameInfo
    {
        public string Name, How, Trains, Meta;
        public Cat[] Cats;
        public bool NeedsFace { get { return Has(Cat.Eyes) || Has(Cat.Face); } }
        public bool NeedsHands { get { return Has(Cat.Hands); } }
        public Type Type;
        public string TagText { get { return string.Join(" + ", Array.ConvertAll(Cats, c => c.ToString())); } }
        public Color Color { get { return GameCatalog.ColorOf(Cats[0]); } }
        public bool Has(Cat c) { return Array.IndexOf(Cats, c) >= 0; }
    }

    public static class GameCatalog
    {
        public static readonly GameInfo[] All =
        {
            new GameInfo { Name = "Blink Runner", Cats = new[] { Cat.Eyes }, Type = typeof(BlinkRunner), Trains = "blink control", Meta = "1 player · Simple to learn",
                How = "Blink to jump, hold a long blink to slide. Keep your eyes open to survive." },
            new GameInfo { Name = "Stare Down", Cats = new[] { Cat.Eyes }, Type = typeof(StareDown), Trains = "gaze focus", Meta = "1 player · Some practice",
                How = "Ghosts creep closer. Look straight at one to freeze it — the others keep moving." },
            new GameInfo { Name = "Face Mimic", Cats = new[] { Cat.Face }, Type = typeof(FaceMimic), Trains = "expression range", Meta = "1 player · Simple to learn",
                How = "Faces scroll in on the beat. Copy each expression before it reaches the line." },
            new GameInfo { Name = "Finger Ninja", Cats = new[] { Cat.Hands }, Type = typeof(FingerNinja), Trains = "fingertip speed", Meta = "1 player · Simple to learn",
                How = "Your index finger is the blade. Slash fruit, dodge bombs, fist for slow-mo." },
            new GameInfo { Name = "Shadow Puppets", Cats = new[] { Cat.Hands }, Type = typeof(ShadowPuppets), Trains = "hand-shape precision", Meta = "1 player · Some practice",
                How = "A wall flies at you with a shape cut out. Make that shape with your hand in time." },
            new GameInfo { Name = "Telekinesis", Cats = new[] { Cat.Eyes, Cat.Hands }, Type = typeof(Telekinesis), Trains = "eye–hand coordination", Meta = "1 player · Takes practice",
                How = "Look at an object to target it, pinch to lift, flick your hand to throw." },
            new GameInfo { Name = "Mouth Monster", Cats = new[] { Cat.Face }, Type = typeof(MouthMonster), Trains = "jaw and head control", Meta = "1 player · Simple to learn",
                How = "Open wide to eat falling snacks, tilt your head to move. Shut it for poison." },
            new GameInfo { Name = "Peek-a-Boo Heist", Cats = new[] { Cat.Face }, Type = typeof(PeekABooHeist), Trains = "head movement", Meta = "1 player · Some practice",
                How = "Lean your head to look around walls in 3D. Duck out of frame to hide from guards." },
            new GameInfo { Name = "Air Orchestra", Cats = new[] { Cat.Hands }, Type = typeof(AirOrchestra), Trains = "two-hand independence", Meta = "1 player · Takes practice",
                How = "Right hand sets pitch, left hand sets volume, a left pinch plays drums." },
            new GameInfo { Name = "Face-Off Duel", Cats = new[] { Cat.Face, Cat.Hands }, Type = typeof(FaceOffDuel), Trains = "combo memory", Meta = "vs CPU · Takes practice",
                How = "Cast spells with combos: double blink + fist, brow raise + palm. Beat the rival wizard." },
        };

        public static Color ColorOf(Cat c)
        {
            switch (c)
            {
                case Cat.Eyes: return UIKit.Lime;
                case Cat.Face: return UIKit.Coral;
                case Cat.Body: return UIKit.Lavender;
                default: return UIKit.Sky;
            }
        }
    }

    /// <summary>Tiny synthesiser so the build needs no audio assets.</summary>
    public class Sfx : MonoBehaviour
    {
        AudioSource src;
        readonly Dictionary<int, AudioClip> cache = new Dictionary<int, AudioClip>();
        AudioClip noise;
        /// <summary>Game-controlled multiplier (Air Orchestra); the player's volume comes from Settings.</summary>
        public float Volume = 1f;
        float Vol { get { return Volume * Settings.Volume; } }

        void Awake() { src = gameObject.AddComponent<AudioSource>(); src.playOnAwake = false; }

        public void Tone(float freq, float dur = 0.18f, float vol = 0.5f)
        {
            int key = Mathf.RoundToInt(freq * 10f) * 1000 + Mathf.RoundToInt(dur * 100f);
            AudioClip c;
            if (!cache.TryGetValue(key, out c)) { c = MakeTone(freq, dur); cache[key] = c; }
            src.PlayOneShot(c, vol * Vol);
        }

        public void Drum(float vol = 0.6f)
        {
            if (noise == null)
            {
                const int sr = 44100; int n = (int)(sr * 0.25f);
                var d = new float[n];
                var rnd = new System.Random(7);
                for (int i = 0; i < n; i++)
                {
                    float t = i / (float)sr;
                    d[i] = ((float)rnd.NextDouble() * 2f - 1f) * Mathf.Exp(-t * 22f) * 0.6f + Mathf.Sin(2f * Mathf.PI * 90f * t) * Mathf.Exp(-t * 12f) * 0.7f;
                }
                noise = AudioClip.Create("drum", n, 1, sr, false);
                noise.SetData(d, 0);
            }
            src.PlayOneShot(noise, vol * Vol);
        }

        public void Good() { Tone(880f, 0.12f, 0.35f); }

        /// <summary>Soft bell for calm mode.</summary>
        public void Chime(float freq = 528f, float vol = 0.3f) { Bell(freq, 2.2f, vol); }

        /// <summary>Very soft, slow-attack tone that marks inhale / exhale.</summary>
        public void Breath(bool inhale) { Swell(inhale ? 196f : 147f, inhale ? 2.0f : 3.0f, 0.18f); }

        void Bell(float f, float dur, float vol)
        {
            int key = -(Mathf.RoundToInt(f) * 100 + Mathf.RoundToInt(dur * 10));
            AudioClip c;
            if (!cache.TryGetValue(key, out c))
            {
                const int sr = 44100; int n = (int)(sr * dur);
                var d = new float[n];
                for (int i = 0; i < n; i++)
                {
                    float t = i / (float)sr;
                    float env = Mathf.Min(1f, t * 300f) * Mathf.Exp(-t * 2.2f);
                    d[i] = (Mathf.Sin(2f * Mathf.PI * f * t) * 0.6f + Mathf.Sin(2f * Mathf.PI * f * 2.76f * t) * 0.12f * Mathf.Exp(-t * 4f)) * env;
                }
                c = AudioClip.Create("bell", n, 1, sr, false); c.SetData(d, 0); cache[key] = c;
            }
            src.PlayOneShot(c, vol * Vol);
        }

        void Swell(float f, float dur, float vol)
        {
            int key = -(Mathf.RoundToInt(f) * 100 + Mathf.RoundToInt(dur * 10)) - 7;
            AudioClip c;
            if (!cache.TryGetValue(key, out c))
            {
                const int sr = 44100; int n = (int)(sr * dur);
                var d = new float[n];
                for (int i = 0; i < n; i++)
                {
                    float t = i / (float)sr;
                    float env = Mathf.Sin(Mathf.PI * Mathf.Clamp01(t / dur)); // slow in, slow out
                    d[i] = (Mathf.Sin(2f * Mathf.PI * f * t) * 0.5f + Mathf.Sin(2f * Mathf.PI * f * 1.5f * t) * 0.2f) * env * env;
                }
                c = AudioClip.Create("swell", n, 1, sr, false); c.SetData(d, 0); cache[key] = c;
            }
            src.PlayOneShot(c, vol * Vol);
        }
        public void Bad() { Tone(150f, 0.25f, 0.5f); }

        static AudioClip MakeTone(float f, float dur)
        {
            const int sr = 44100; int n = Mathf.Max(1, (int)(sr * dur));
            var d = new float[n];
            for (int i = 0; i < n; i++)
            {
                float t = i / (float)sr;
                float env = Mathf.Min(1f, t * 200f) * Mathf.Clamp01(1f - t / dur);
                d[i] = (Mathf.Sin(2f * Mathf.PI * f * t) * 0.7f + Mathf.Sin(4f * Mathf.PI * f * t) * 0.15f) * env;
            }
            var c = AudioClip.Create("tone", n, 1, sr, false);
            c.SetData(d, 0);
            return c;
        }
    }
}

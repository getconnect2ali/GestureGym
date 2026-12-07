using System;
using UnityEngine;

namespace GestureGym
{
    /// <summary>Everything the player can change in Settings, saved in this browser (PlayerPrefs).</summary>
    public static class Settings
    {
        public static event Action Changed;

        static bool B(string k, bool d) { return PlayerPrefs.GetInt("set_" + k, d ? 1 : 0) == 1; }
        static void SB(string k, bool v) { PlayerPrefs.SetInt("set_" + k, v ? 1 : 0); Save(); }
        static float F(string k, float d) { return PlayerPrefs.GetFloat("set_" + k, d); }
        static void SF(string k, float v) { PlayerPrefs.SetFloat("set_" + k, v); Save(); }
        static int I(string k, int d) { return PlayerPrefs.GetInt("set_" + k, d); }
        static void SI(string k, int v) { PlayerPrefs.SetInt("set_" + k, v); Save(); }
        static void Save() { PlayerPrefs.Save(); if (Changed != null) Changed(); }

        // ---- tracking (what the camera is allowed to look at) ----
        public static bool UseFace { get { return B("face", true); } set { SB("face", value); } }
        public static bool UseHands { get { return B("hands", true); } set { SB("hands", value); } }
        public static bool UseBody { get { return B("body", true); } set { SB("body", value); } }
        public static bool ShowPreview { get { return B("preview", true); } set { SB("preview", value); } }

        // ---- sensitivity, 0..1 (0.5 = default) ----
        public static float BlinkSens { get { return F("blink", 0.5f); } set { SF("blink", value); } }
        public static float GazeSens { get { return F("gaze", 0.5f); } set { SF("gaze", value); } }
        public static float PinchSens { get { return F("pinch", 0.5f); } set { SF("pinch", value); } }
        public static float MotionSens { get { return F("motion", 0.5f); } set { SF("motion", value); } }

        // ---- comfort ----
        public static float Volume { get { return F("volume", 0.8f); } set { SF("volume", value); } }
        public static float MusicVolume { get { return F("music", 0.5f); } set { SF("music", value); } }
        public static bool CalmVisuals { get { return B("calm", false); } set { SB("calm", value); } }
        public static int SessionMinutes { get { return I("minutes", 3); } set { SI("minutes", value); } }
        /// <summary>Arcade difficulty: 0 Easy (default) · 1 Medium · 2 Hard · 3 Expert. See <see cref="Difficulty"/>.</summary>
        public static int DifficultyLevel { get { return Mathf.Clamp(I("difficulty", 0), 0, 3); } set { SI("difficulty", Mathf.Clamp(value, 0, 3)); } }
        public static int Profession { get { return I("profession", 0); } set { SI("profession", value); } }

        /// <summary>Send usage events with the player name (never video).</summary>
        public static bool ShareStats { get { return B("stats", true); } set { SB("stats", value); GestureBridge.SetAnalytics(value); if (value) Backend.Identify(); } }

        // ---- progress ----
        public static int ResetsDone { get { return I("resets", 0); } set { SI("resets", value); } }

        /// <summary>Turn on only the trackers this screen needs, limited by what the player allows.</summary>
        public static void Want(bool face, bool hands, bool body)
        {
            GestureBridge.SetTrackers(face && UseFace, hands && UseHands, body && UseBody);
            GestureBridge.SetPreview(ShowPreview);
        }

        // ---- calibration persistence ----
        public static void SaveCalibration(InputHub h)
        {
            PlayerPrefs.SetInt("cal_ok", 1);
            PlayerPrefs.SetFloat("cal_blink", h.BlinkThreshold);
            PlayerPrefs.SetFloat("cal_hx", h.HeadNeutral.x); PlayerPrefs.SetFloat("cal_hy", h.HeadNeutral.y);
            PlayerPrefs.SetFloat("cal_hs", h.HeadSizeNeutral);
            PlayerPrefs.SetFloat("cal_yaw", h.YawNeutral); PlayerPrefs.SetFloat("cal_pitch", h.PitchNeutral); PlayerPrefs.SetFloat("cal_roll", h.RollNeutral);
            PlayerPrefs.SetFloat("cal_ex", h.EyeNeutral.x); PlayerPrefs.SetFloat("cal_ey", h.EyeNeutral.y);
            PlayerPrefs.SetFloat("cal_neck", h.NeckNeutral);
            PlayerPrefs.Save();
        }

        public static void LoadCalibration(InputHub h)
        {
            if (PlayerPrefs.GetInt("cal_ok", 0) != 1) return;
            h.Calibrated = true;
            h.BlinkThreshold = PlayerPrefs.GetFloat("cal_blink", h.BlinkThreshold);
            h.HeadNeutral = new Vector2(PlayerPrefs.GetFloat("cal_hx", 0.5f), PlayerPrefs.GetFloat("cal_hy", 0.5f));
            h.HeadSizeNeutral = PlayerPrefs.GetFloat("cal_hs", h.HeadSizeNeutral);
            h.YawNeutral = PlayerPrefs.GetFloat("cal_yaw", 0); h.PitchNeutral = PlayerPrefs.GetFloat("cal_pitch", 0); h.RollNeutral = PlayerPrefs.GetFloat("cal_roll", 0);
            h.EyeNeutral = new Vector2(PlayerPrefs.GetFloat("cal_ex", 0), PlayerPrefs.GetFloat("cal_ey", 0));
            h.NeckNeutral = PlayerPrefs.GetFloat("cal_neck", h.NeckNeutral);
        }

        public static void ResetCalibration(InputHub h)
        {
            PlayerPrefs.DeleteKey("cal_ok");
            h.Calibrated = false;
            h.BlinkThreshold = 0.45f; h.HeadNeutral = new Vector2(0.5f, 0.5f); h.HeadSizeNeutral = 0.22f;
            h.YawNeutral = h.PitchNeutral = h.RollNeutral = 0f; h.EyeNeutral = Vector2.zero; h.NeckNeutral = 0.75f;
            PlayerPrefs.Save();
        }

        public static void ClearAll()
        {
            PlayerPrefs.DeleteAll();
            PlayerPrefs.Save();
            Activity.Clear();
            NightProgram.ClearAll();
            if (InputHub.I != null) ResetCalibration(InputHub.I);
            if (Changed != null) Changed();
        }
    }

    /// <summary>
    /// Arcade difficulty. Every game runs on game time, so one pace multiplier slows (or speeds up) spawns,
    /// falling objects, enemies and timers in all 10 games at once; easier levels also add lives.
    /// Hard is the original tuning.
    /// </summary>
    public static class Difficulty
    {
        public static readonly string[] Names = { "Easy", "Medium", "Hard", "Expert" };
        static readonly string[] About =
        {
            "Slow and forgiving, with 2 extra lives. Just relax and play.",
            "A little quicker, with 1 extra life.",
            "The full-speed challenge.",
            "Faster, with one life less. For high scores.",
        };
        static readonly float[] Paces = { 0.6f, 0.8f, 1f, 1.2f };
        static readonly int[] Extra = { 2, 1, 0, -1 };
        public static readonly Color[] Colors = { UIKit.Calm, UIKit.Sky, UIKit.Coral, UIKit.Purple };

        public static int Level { get { return Settings.DifficultyLevel; } }
        public static string Name { get { return Names[Level]; } }
        public static string Description { get { return About[Level]; } }
        /// <summary>Game-time multiplier (Hard = 1).</summary>
        public static float Pace { get { return Paces[Level]; } }
        public static int ExtraLives { get { return Extra[Level]; } }
    }
}

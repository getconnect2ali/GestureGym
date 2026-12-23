using System;
using UnityEngine;

namespace GestureGym
{
    /// <summary>
    /// Switches between home, settings, calibration, Unwind and the arcade games. Lives on the "App" object in
    /// Main.unity (created by Gesture Gym ▸ 1. Setup Project); boots itself if a scene has none.
    /// Runtime screens are parented under the "Screens" child so the hierarchy stays readable.
    /// </summary>
    public class App : MonoBehaviour
    {
        public static App I;
        [Tooltip("Receives tracking frames from tracking.js. The GameObject must be named InputHub.")]
        public InputHub Input;
        public Camera Cam;
        [HideInInspector] public Sfx Sfx;
        [HideInInspector] public Music Music;
        [Tooltip("Skip the warm-up screen when testing in the Editor.")]
        public bool SkipCalibrationInEditor = false;
        Transform screens;
        GameObject current;
        bool inGame;
        /// <summary>A game or session is running (the eye mouse pauses, since games use blinks).</summary>
        public bool InGame { get { return inGame; } }

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void Boot()
        {
            if (I != null || FindObjectOfType<App>() != null) return;
            new GameObject("App").AddComponent<App>();
        }

        void Awake()
        {
            if (I != null && I != this) { Destroy(gameObject); return; }
            I = this;
            DontDestroyOnLoad(gameObject);
            Application.targetFrameRate = 60;

            if (Input == null) Input = FindObjectOfType<InputHub>();
            if (Input == null) Input = new GameObject("InputHub").AddComponent<InputHub>(); // name must match SendMessage target
            Input.gameObject.name = "InputHub";
            if (Input.transform.parent == null) DontDestroyOnLoad(Input.gameObject);
            InputHub.I = Input;

            if (Cam == null) Cam = Camera.main;
            if (Cam == null)
            {
                var c = new GameObject("Main Camera");
                c.tag = "MainCamera";
                Cam = c.AddComponent<Camera>();
                c.AddComponent<AudioListener>();
            }
            ResetCamera();

            Sfx = GetComponent<Sfx>();
            if (Sfx == null) Sfx = gameObject.AddComponent<Sfx>();
            Music = GetComponent<Music>();
            if (Music == null) Music = gameObject.AddComponent<Music>();
            UIKit.EnsureEventSystem();

            screens = transform.Find("Screens");
            if (screens == null) { screens = new GameObject("Screens").transform; screens.SetParent(transform, false); }
        }

        void Start()
        {
#if UNITY_EDITOR
            if (SkipCalibrationInEditor) Input.Calibrated = true;
#endif
            GestureBridge.SetAnalytics(Settings.ShareStats);
            Backend.Identify();
            Backend.Track("app_open", Backend.Props("mobile", Application.isMobilePlatform, "nights_done", NightProgram.Done, "returning", Activity.All.Count > 0));
            ShowMenu();
#if UNITY_WEBGL && !UNITY_EDITOR
            if (NamePrompt.Needed) Invoke(nameof(AskAccount), 0.8f);   // ask for name + username at the start
#endif
        }

        void AskAccount()
        {
            if (!NamePrompt.Needed || AccountUI.IsOpen) return;
            AccountUI.Open("onboard", r => { if (r.ok && !inGame) ShowMenu(); });
        }

        public void ResetCamera()
        {
            Cam.ResetProjectionMatrix();
            Cam.orthographic = true;
            Cam.orthographicSize = 5f;
            Cam.transform.position = new Vector3(0, 0, -10);
            Cam.transform.rotation = Quaternion.identity;
            Cam.clearFlags = CameraClearFlags.SolidColor;
            Cam.backgroundColor = UIKit.Bg;
            Cam.nearClipPlane = 0.1f;
            Cam.farClipPlane = 100f;
            if (Music != null) Music.SetDuck(1f);
        }

        void Swap(GameObject next)
        {
            if (current != null) Destroy(current);
            current = next;
            next.transform.SetParent(screens, false);
            Time.timeScale = 1f;
        }

        public void ShowMenu()
        {
            inGame = false;
            ResetCamera();
            GestureBridge.SetPreview(false);
            // the home page shows live tracking dots, so keep whatever is allowed running
            if (Input.Status == "running") { Settings.Want(true, true, true); GestureBridge.SetPreview(false); }
            Swap(MenuScreen.Create());
        }

        public void ShowSettings()
        {
            inGame = false;
            ResetCamera();
            GestureBridge.SetPreview(false);
            Swap(SettingsScreen.Create());
            Backend.Track("settings_open");
        }

        public void ShowProfile(int focusGame = 0)
        {
            inGame = false;
            ResetCamera();
            GestureBridge.SetPreview(false);
            Swap(ProfileScreen.Create(focusGame));
            Backend.Track("profile_open");
        }

        public void ShowNight()
        {
            inGame = false;
            ResetCamera();
            GestureBridge.SetPreview(false);
            Swap(NightScreen.Create());
            Backend.Track("night_plan_open", Backend.Props("nights_done", NightProgram.Done));
        }

        /// <summary>One night of the 30-night Wind-down program.</summary>
        public void StartNight(int night)
        {
            if (NamePrompt.Needed) { NamePrompt.Show("Wind-down night " + night, "Start", () => StartNight(night)); return; }
            inGame = true;
            EnsureCamera();
            ResetCamera();
            Swap(RelaxSession.CreateNight(night));
            Backend.Track("night_start", Backend.Props("night", night, "stage", NightProgram.StageFor(night).Name, "hour", System.DateTime.Now.Hour));
            GestureBridge.SetPreview(Settings.ShowPreview);
            Music.SetDuck(0.7f);
        }

        public void EnsureCamera()
        {
            if (Input.Status == "idle" || Input.Status == "error") GestureBridge.Start();
        }

        public void Calibrate(Action then, CalibrationScreen.Parts parts = CalibrationScreen.Parts.All)
        {
            inGame = false;
            EnsureCamera();
            ResetCamera();
            Swap(CalibrationScreen.Create(then ?? (Action)ShowMenu, parts));
            GestureBridge.SetPreview(Settings.ShowPreview);
        }

        /// <summary>Calm, research-based desk break. minutes: 1, 3 or 5.</summary>
        public void StartUnwind(int profession, int minutes)
        {
            if (NamePrompt.Needed) { NamePrompt.Show(minutes + "-minute reset", "Start my reset", () => StartUnwind(profession, minutes)); return; }
            inGame = true;
            EnsureCamera();
            ResetCamera();
            Swap(RelaxSession.Create(profession, minutes));
            Backend.Track("reset_start", Backend.Props("profession", Routines.All[profession].Name, "minutes", minutes));
            GestureBridge.SetPreview(Settings.ShowPreview);
        }

        public void Play(int index)
        {
            if (NamePrompt.Needed) { NamePrompt.Show(GameCatalog.All[index].Name, "Start playing", () => Play(index)); return; }
            EnsureCamera();
            var info = GameCatalog.All[index];
            if (!Input.Calibrated)
            {
                var parts = (info.NeedsFace ? CalibrationScreen.Parts.Face : 0) | (info.NeedsHands ? CalibrationScreen.Parts.Hands : 0);
                Calibrate(() => Play(index), parts);
                return;
            }
            ResetCamera();
            var go = new GameObject(info.Name);
            Swap(go);
            var game = (GameBase)go.AddComponent(info.Type);
            game.Begin(info, index);
            Backend.Track("game_start", Backend.Props("game", index, "name", info.Name, "difficulty", Difficulty.Name));
            Music.SetDuck(0.55f);
            inGame = true;
            Settings.Want(info.NeedsFace, info.NeedsHands, false);
        }

        void Update()
        {
            if (inGame && UnityEngine.Input.GetKeyDown(KeyCode.Escape)) ShowMenu();
        }
    }
}

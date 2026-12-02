using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.EventSystems;

namespace GestureGym.EditorTools
{
    /// <summary>
    /// Gesture Gym menu:
    ///  1. Setup Project — player settings + Main.unity with a clean hierarchy
    ///  2. Build for GitHub Pages — WebGL build into /docs
    ///  3. Build & Run (camera test) — WebGL build served on localhost so the webcam works on this Mac
    /// </summary>
    public static class GestureGymSetup
    {
        const string ScenePath = "Assets/Scenes/Main.unity";

        [MenuItem("Gesture Gym/1. Setup Project", priority = 1)]
        public static void Setup()
        {
            PlayerSettings.companyName = "Gesture Gym";
            PlayerSettings.productName = "Gesture Gym";
            PlayerSettings.runInBackground = true;
            PlayerSettings.colorSpace = ColorSpace.Gamma; // matches the design's colours and alpha blending
            PlayerSettings.WebGL.template = "PROJECT:GestureGym";
            PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Gzip;
            PlayerSettings.WebGL.decompressionFallback = true; // GitHub Pages can't set Content-Encoding headers
            PlayerSettings.WebGL.dataCaching = true;
            PlayerSettings.WebGL.exceptionSupport = WebGLExceptionSupport.ExplicitlyThrownExceptionsOnly;

            if (EditorUserBuildSettings.activeBuildTarget != BuildTarget.WebGL)
                EditorUserBuildSettings.SwitchActiveBuildTarget(BuildTargetGroup.WebGL, BuildTarget.WebGL);

            BuildScene();
            Debug.Log("Gesture Gym: project set up. Press Play to test with mouse & keys, or Gesture Gym ▸ 3 to test with your camera.");
        }

        static void BuildScene()
        {
            Directory.CreateDirectory("Assets/Scenes");
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            // Camera
            var camGo = new GameObject("Main Camera");
            camGo.tag = "MainCamera";
            var cam = camGo.AddComponent<Camera>();
            cam.orthographic = true; cam.orthographicSize = 5f;
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color32(0x0D, 0x0E, 0x12, 0xFF);
            camGo.transform.position = new Vector3(0, 0, -10);
            camGo.AddComponent<AudioListener>();

            // Light (used by the 3D Peek-a-Boo Heist room)
            var lightGo = new GameObject("Directional Light");
            var light = lightGo.AddComponent<Light>();
            light.type = LightType.Directional; light.intensity = 1.1f;
            lightGo.transform.rotation = Quaternion.Euler(40, -20, 0);

            // Gesture Gym systems
            var appGo = new GameObject("App");
            var app = appGo.AddComponent<App>();
            appGo.AddComponent<Sfx>();
            var screens = new GameObject("Screens");
            screens.transform.SetParent(appGo.transform, false);

            var hubGo = new GameObject("InputHub"); // must keep this exact name: tracking.js sends to it
            var hub = hubGo.AddComponent<InputHub>();

            var es = new GameObject("EventSystem");
            es.AddComponent<EventSystem>();
            es.AddComponent<StandaloneInputModule>();

            app.Input = hub;
            app.Cam = cam;
            EditorUtility.SetDirty(app);

            EditorSceneManager.SaveScene(scene, ScenePath);
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
            AssetDatabase.Refresh();
        }

        [MenuItem("Gesture Gym/2. Build for GitHub Pages (docs folder)", priority = 2)]
        public static void BuildPages()
        {
            string outDir = Path.GetFullPath(Path.Combine(Application.dataPath, "..", "docs"));
            if (Build(outDir, BuildOptions.None))
            {
                File.WriteAllText(Path.Combine(outDir, ".nojekyll"), "");
                Debug.Log("Gesture Gym: build ready in " + outDir + " — commit it and enable GitHub Pages on /docs.");
                EditorUtility.RevealInFinder(outDir);
            }
        }

        [MenuItem("Gesture Gym/3. Build & Run (camera test on this Mac)", priority = 3)]
        public static void BuildAndRun()
        {
            // Unity serves the build on http://localhost:<port>, which browsers treat as secure, so the webcam works.
            string outDir = Path.GetFullPath(Path.Combine(Application.dataPath, "..", "Builds", "WebGL"));
            Build(outDir, BuildOptions.AutoRunPlayer);
        }

        static bool Build(string outDir, BuildOptions options)
        {
            if (!File.Exists(ScenePath)) Setup();
            EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo();
            var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
            {
                scenes = new[] { ScenePath },
                locationPathName = outDir,
                target = BuildTarget.WebGL,
                options = options
            });
            if (report.summary.result != BuildResult.Succeeded)
            {
                Debug.LogError("Gesture Gym: build failed (" + report.summary.result + ")");
                return false;
            }
            return true;
        }
    }
}

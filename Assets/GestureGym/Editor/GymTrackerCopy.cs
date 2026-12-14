using System.IO;
using UnityEditor;
using UnityEditor.Callbacks;
using UnityEngine;

namespace GestureGym.EditorTools
{
    /// <summary>
    /// The Gym Tracker is a plain web page kept in docs/gym. After every WebGL build
    /// (Build, Build and Run, or the GitHub Pages build) copy it next to the game so the
    /// "Gym Tracker" button never hits a 404.
    /// </summary>
    public static class GymTrackerCopy
    {
        [PostProcessBuild(100)]
        public static void OnPostprocessBuild(BuildTarget target, string buildPath)
        {
            if (target != BuildTarget.WebGL) return;
            string src = Path.GetFullPath(Path.Combine(Application.dataPath, "..", "docs", "gym"));
            string dst = Path.GetFullPath(Path.Combine(buildPath, "gym"));
            if (!Directory.Exists(src)) { Debug.LogWarning("Gym Tracker: docs/gym not found, nothing copied."); return; }
            if (string.Equals(src, dst, System.StringComparison.OrdinalIgnoreCase)) return;   // GitHub Pages build: already in place
            Copy(src, dst);
            Debug.Log("Gym Tracker: copied to " + dst);
        }

        static void Copy(string from, string to)
        {
            Directory.CreateDirectory(to);
            foreach (var f in Directory.GetFiles(from))
            {
                if (f.EndsWith(".meta") || Path.GetFileName(f) == ".DS_Store") continue;
                File.Copy(f, Path.Combine(to, Path.GetFileName(f)), true);
            }
            foreach (var d in Directory.GetDirectories(from)) Copy(d, Path.Combine(to, Path.GetFileName(d)));
        }
    }
}

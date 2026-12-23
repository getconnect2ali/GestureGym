using System;
using UnityEngine;

namespace GestureGym
{
    /// <summary>
    /// Opens the account screens shared with the Gym Tracker (account.js, drawn in HTML over the game):
    /// create account (name + username), log in with a login code, edit, and the account panel with the code.
    /// One account and one login code work in both Gesture Gym and Gym Tracker, on any device.
    /// </summary>
    public class AccountUI : MonoBehaviour
    {
        [Serializable] public class Result { public bool ok, login, created, skipped, offline; public string username, name; }

        static AccountUI inst;
        Action<Result> done;
        public static bool IsOpen { get; private set; }

        public static void Open(string mode, Action<Result> then)
        {
            if (inst == null)
            {
                var go = new GameObject("GGAccountUI");
                DontDestroyOnLoad(go);
                inst = go.AddComponent<AccountUI>();
            }
            inst.done = then; IsOpen = true;
#if UNITY_WEBGL && !UNITY_EDITOR
            WebGLInput.captureAllKeyboardInput = false;   // let the HTML text fields receive typing
#endif
            Backend.Track("account_ui_open", Backend.Props("mode", mode));
            GestureBridge.AccountOpen(mode, Activity.PlayerId, "GGAccountUI", "OnResult");
        }

        /// <summary>Called from account.js when the screen closes.</summary>
        public void OnResult(string json)
        {
            IsOpen = false;
#if UNITY_WEBGL && !UNITY_EDITOR
            WebGLInput.captureAllKeyboardInput = true;
#endif
            Result r = null; try { r = JsonUtility.FromJson<Result>(json); } catch { }
            if (r == null) r = new Result();
            if (!string.IsNullOrEmpty(r.username)) NamePrompt.SetUser(r.username);
            if (r.ok) Backend.Track(r.login ? "account_login" : r.created ? "username_created" : "account_edit");
            var cb = done; done = null;
            if (cb != null) cb(r);
        }
    }
}

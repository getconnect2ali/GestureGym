using System;
using UnityEngine;
using UnityEngine.UI;

namespace GestureGym
{
    /// <summary>
    /// First-time players are asked for a name before their first game or reset. The name is used on the
    /// leaderboard and profile (and analytics, if usage stats are on). Asked once: after a name is saved
    /// it never shows again, and it can be changed any time in Profile.
    /// </summary>
    public class NamePrompt : MonoBehaviour
    {
        static string cachedUser;
        /// <summary>True until the player has a unique username (shared with the Gym Tracker).</summary>
        public static bool Needed
        {
            get
            {
                if (string.IsNullOrEmpty(cachedUser)) cachedUser = GestureBridge.AccountUsername();
                if (!string.IsNullOrEmpty(cachedUser) && Activity.PlayerName != cachedUser) Activity.PlayerName = cachedUser;
                return string.IsNullOrEmpty(cachedUser) && !offlineOk;
            }
        }
        static bool offlineOk;   // server unreachable: let them play this session with a local name
        public static string Username { get { if (string.IsNullOrEmpty(cachedUser)) cachedUser = GestureBridge.AccountUsername(); return cachedUser ?? ""; } }

        Action then;
        InputField field;
        Text status, goLabel;
        float checkAt = -1f; string lastChecked = "", available = ""; bool busy, offline;
        RectTransform card;
        float openT;

        /// <summary>Ask for a name, then run `then`. `what` names the thing that starts, e.g. "Blink Runner".</summary>
        public static void SetUser(string u) { cachedUser = u; if (!string.IsNullOrEmpty(u)) Activity.PlayerName = u; }

        public static void Show(string what, string button, Action then)
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            // same account screen as the Gym Tracker (HTML, account.js)
            bool profile = what == "profile";
            AccountUI.Open(profile && !string.IsNullOrEmpty(Username) ? "edit" : "onboard", r =>
            {
                if (r.ok) { if (then != null) then(); return; }
                if (!profile && (r.offline || r.skipped))
                {
                    offlineOk = true;   // play this session without an account; we ask again next time
                    if (then != null) then();
                }
            });
            return;
#endif
            var old = GameObject.Find("NamePrompt"); if (old) Destroy(old);
            var canvas = UIKit.MakeCanvas("NamePrompt", 800);
            canvas.gameObject.name = "NamePrompt";
            var p = canvas.gameObject.AddComponent<NamePrompt>();
            p.then = then;
            p.Build((RectTransform)canvas.transform, what, button);
            Backend.Track("name_prompt_open", Backend.Props("next", what));
        }

        void Build(RectTransform root, string what, string button)
        {
            var shade = UIKit.Box(root, UIKit.A(UIKit.Bg, 0.9f), 0, "Shade");
            shade.rectTransform.Stretch();
            shade.raycastTarget = true;

            var cs = UIKit.CanvasSize();
            float W = Mathf.Min(600f, cs.x - 40f), H = 470f, pad = W < 520 ? 28 : 44;
            var inner = UIKit.BorderBox(root, UIKit.Card, UIKit.Line2, 30, 0, 0, W, H, "Card");
            card = inner.transform.parent.Rt();
            card.PlaceC(0, 0, W, H);
            var c = inner.transform;
            float y = 40;

            UIKit.Btn(c, "×", UIKit.Bg, UIKit.Soft, 30, Close, 999, UIKit.Line2).Rt().Place(W - pad - 44, 28, 44, 44);

            // logo: the Gesture Gym eye on lime
            var logo = UIKit.Box(c, UIKit.Lime, 18, "Logo");
            logo.rectTransform.Place(pad, y, 64, 64);
            var outer = UIKit.Dot(logo.transform, UIKit.Bg); outer.rectTransform.PlaceC(0, 0, 44, 25);
            var white = UIKit.Dot(logo.transform, UIKit.Lime); white.rectTransform.PlaceC(0, 0, 36, 17);
            var pupil = UIKit.Dot(logo.transform, UIKit.Bg); pupil.rectTransform.PlaceC(0, 0, 13, 13);
            y += 88;

            UIKit.Label(c, "Create your username", W < 520 ? 28 : 32, UIKit.Text, FontStyle.Bold).rectTransform.Place(pad, y, W - pad * 2, 42);
            y += 48;
            UIKit.Label(c, "It's unique. Friends find you by it, and it shows on the leaderboards here and in Gym Tracker.", 16, UIKit.Muted)
                .rectTransform.Place(pad, y, W - pad * 2, 44);
            y += 60;

            field = NameField(c, pad, y, W - pad * 2, 64);
            var start = Activity.PlayerName ?? "";
            field.text = Clean(string.IsNullOrEmpty(Username) ? start.Replace(' ', '_') : Username);
            field.onValueChanged.AddListener(v => { var cl = Clean(v); if (cl != v) { field.text = cl; field.caretPosition = cl.Length; } checkAt = Time.unscaledTime + 0.45f; available = ""; Status("", UIKit.Muted); });
            y += 80;
            status = UIKit.Label(c, "", 15, UIKit.Coral, FontStyle.Normal, TextAnchor.UpperLeft);
            status.rectTransform.Place(pad + 4, y - 12, W - pad * 2, 22);
            y += 18;

            var go = UIKit.Btn(c, button, UIKit.Lime, UIKit.Bg, 21, Submit);
            go.Rt().Place(pad, y, W - pad * 2, 62);
            goLabel = go.GetComponentInChildren<Text>();
            checkAt = Time.unscaledTime + 0.2f;
            y += 62 + 36;

            card.sizeDelta = new Vector2(W, y);
            float fit = Mathf.Min(1f, (cs.y - 24f) / y);
            card.localScale = Vector3.one * fit * 0.9f;
            field.ActivateInputField();
        }

        static InputField NameField(Transform parent, float x, float y, float w, float h)
        {
            var bg = UIKit.BorderBox(parent, UIKit.Bg, UIKit.Lime, 16, x, y, w, h, "NameField");
            bg.raycastTarget = true;
            var text = UIKit.Label(bg.transform, "", 24, UIKit.Text, FontStyle.Bold, TextAnchor.MiddleLeft);
            text.supportRichText = false;
            text.rectTransform.Stretch(); text.rectTransform.offsetMin = new Vector2(46, 0); text.rectTransform.offsetMax = new Vector2(-20, 0);
            var at = UIKit.Label(bg.transform, "@", 24, UIKit.Muted, FontStyle.Bold, TextAnchor.MiddleLeft);
            at.rectTransform.Stretch(); at.rectTransform.offsetMin = new Vector2(20, 0);
            var ph = UIKit.Label(bg.transform, "username", 24, UIKit.Muted, FontStyle.Italic, TextAnchor.MiddleLeft);
            ph.rectTransform.Stretch(); ph.rectTransform.offsetMin = new Vector2(46, 0); ph.rectTransform.offsetMax = new Vector2(-20, 0);
            var f = bg.gameObject.AddComponent<InputField>();
            f.textComponent = text; f.placeholder = ph; f.targetGraphic = bg;
            f.characterLimit = 20; f.lineType = InputField.LineType.SingleLine;
            f.caretColor = UIKit.Lime; f.customCaretColor = true; f.caretWidth = 2;
            f.selectionColor = UIKit.A(UIKit.Sky, 0.35f);
            return f;
        }

        void Update()
        {
            openT += Time.unscaledDeltaTime;
            float s = openT < 0.25f ? Mathf.LerpUnclamped(0.9f, 1f, Juice.EaseOutBack(openT / 0.25f)) : 1f;
            card.localScale = Vector3.one * s * Mathf.Min(1f, (UIKit.CanvasSize().y - 24f) / card.sizeDelta.y);
            if (Input.GetKeyDown(KeyCode.Return) || Input.GetKeyDown(KeyCode.KeypadEnter)) Submit();
            if (Input.GetKeyDown(KeyCode.Escape)) Close();
            if (checkAt > 0 && Time.unscaledTime >= checkAt) { checkAt = -1; Check(); }
        }

        static string Clean(string v)
        {
            var sb = new System.Text.StringBuilder();
            foreach (var ch in (v ?? "").ToLowerInvariant()) if ((ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9') || ch == '_' || ch == '.') sb.Append(ch);
            return sb.Length > 20 ? sb.ToString(0, 20) : sb.ToString();
        }
        static bool Valid(string u) { return u.Length >= 3 && u.Length <= 20 && !u.StartsWith(".") && !u.StartsWith("_") && !u.EndsWith(".") && !u.EndsWith("_") && !u.Contains(".."); }
        void Status(string t, Color c) { status.text = t; status.color = c; }

        void Check()
        {
            var u = field.text;
            if (u.Length == 0) { Status("", UIKit.Muted); return; }
            if (!Valid(u)) { Status("3–20 letters, numbers, _ or . (not at the start or end)", UIKit.Coral); return; }
            if (u == Username) { available = u; Status("\u2713 That's you", UIKit.Lime); return; }
            lastChecked = u; Status("Checking…", UIKit.Muted);
            GestureBridge.AccountCheck(u, "NamePrompt", "OnCheck");
        }

        [Serializable] class CheckResult { public string username; public string status; }
        [Serializable] class ClaimResult { public bool ok; public string username; public string name; public string error; public bool offline; }

        public void OnCheck(string json)
        {
            var r = JsonUtility.FromJson<CheckResult>(json);
            if (r == null || r.username != field.text) return;
            if (r.status == "ok") { available = r.username; Status("\u2713 @" + r.username + " is available", UIKit.Lime); }
            else if (r.status == "taken") Status("@" + r.username + " is taken. Try another.", UIKit.Coral);
            else if (r.status == "invalid") Status("3–20 letters, numbers, _ or .", UIKit.Coral);
            else Status("Couldn't check right now. You can still try.", UIKit.Muted);
        }

        public void OnClaim(string json)
        {
            busy = false; goLabel.text = buttonText;
            var r = JsonUtility.FromJson<ClaimResult>(json);
            if (r != null && r.ok)
            {
                cachedUser = r.username; Activity.PlayerName = r.username;
                Backend.Track("username_created", Backend.Props("from", "first_play"));
                App.I.Sfx.Tone(784, 0.08f, 0.3f); App.I.Sfx.Tone(1047, 0.14f, 0.3f);
                var next = then; Destroy(gameObject); if (next != null) next();
                return;
            }
            offline = r != null && r.offline;
            Status((r != null ? r.error : "Something went wrong.") + (offline ? " Tap again to play anyway." : ""), UIKit.Coral);
            App.I.Sfx.Tone(330, 0.1f, 0.25f);
        }

        string buttonText;
        void Submit()
        {
            if (busy) return;
            string u = field.text;
            if (!Valid(u))
            {
                Status("Pick a username: 3–20 letters, numbers, _ or .", UIKit.Coral);
                App.I.Sfx.Tone(330, 0.1f, 0.25f);
                field.ActivateInputField();
                return;
            }
            if (offline)   // server unreachable: play now, claim next time
            {
                offlineOk = true; Activity.PlayerName = u;
                var n = then; Destroy(gameObject); if (n != null) n();
                return;
            }
            busy = true; if (buttonText == null) buttonText = goLabel.text; goLabel.text = "Creating…";
            GestureBridge.AccountClaim(u, u, Activity.PlayerId, "NamePrompt", "OnClaim");
        }

        void Close()
        {
            Backend.Track("name_prompt_close");
            Destroy(gameObject);
        }
    }
}

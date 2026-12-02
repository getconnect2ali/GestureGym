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
        public static bool Needed { get { return string.IsNullOrEmpty(Activity.PlayerName); } }

        Action then;
        InputField field;
        Text status;
        RectTransform card;
        float openT;

        /// <summary>Ask for a name, then run `then`. `what` names the thing that starts, e.g. "Blink Runner".</summary>
        public static void Show(string what, string button, Action then)
        {
            var canvas = UIKit.MakeCanvas("NamePrompt", 800);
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

            UIKit.Label(c, "What should we call you?", W < 520 ? 28 : 32, UIKit.Text, FontStyle.Bold).rectTransform.Place(pad, y, W - pad * 2, 42);
            y += 64;

            field = NameField(c, pad, y, W - pad * 2, 64);
            y += 80;
            status = UIKit.Label(c, "", 15, UIKit.Coral, FontStyle.Normal, TextAnchor.UpperLeft);
            status.rectTransform.Place(pad + 4, y - 12, W - pad * 2, 22);
            y += 14;

            var go = UIKit.Btn(c, button, UIKit.Lime, UIKit.Bg, 21, Submit);
            go.Rt().Place(pad, y, W - pad * 2, 62);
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
            text.rectTransform.Stretch(); text.rectTransform.offsetMin = new Vector2(20, 0); text.rectTransform.offsetMax = new Vector2(-20, 0);
            var ph = UIKit.Label(bg.transform, "Your name", 24, UIKit.Muted, FontStyle.Italic, TextAnchor.MiddleLeft);
            ph.rectTransform.Stretch(); ph.rectTransform.offsetMin = new Vector2(20, 0); ph.rectTransform.offsetMax = new Vector2(-20, 0);
            var f = bg.gameObject.AddComponent<InputField>();
            f.textComponent = text; f.placeholder = ph; f.targetGraphic = bg;
            f.characterLimit = 24; f.lineType = InputField.LineType.SingleLine;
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
            if (status.text.Length > 0 && field.text.Trim().Length >= 2) status.text = "";
        }

        void Submit()
        {
            string name = field.text.Trim();
            if (name.Length < 2)
            {
                status.text = "Type your name first (at least 2 letters).";
                App.I.Sfx.Tone(330, 0.1f, 0.25f);
                field.ActivateInputField();
                return;
            }
            Activity.PlayerName = name;
            Backend.Track("name_set", Backend.Props("from", "first_play"));
            App.I.Sfx.Tone(784, 0.08f, 0.3f); App.I.Sfx.Tone(1047, 0.14f, 0.3f);
            var next = then;
            Destroy(gameObject);
            if (next != null) next();
        }

        void Close()
        {
            Backend.Track("name_prompt_close");
            Destroy(gameObject);
        }
    }
}

using System;
using UnityEngine;
using UnityEngine.UI;

namespace GestureGym
{
    /// <summary>
    /// "Talk to the developer": who made Gesture Gym, a quick rating, a topic and a message box.
    /// Messages are sent straight to the developer's analytics inbox (PostHog event "feedback_message");
    /// players who switched usage stats off get a pre-filled email instead.
    /// </summary>
    public class FeedbackPanel : MonoBehaviour
    {
        public const string Developer = "Ali Hussain";
        public const string Email = "getconnect2ali@gmail.com";

        static readonly string[] Topics = { "Idea", "Bug", "Praise", "New game", "Other" };
        static readonly string[] RatingWords = { "Tap a star", "Needs work", "It's okay", "Good", "Really good", "Loved it!" };

        string from;
        int rating, topic;
        bool sent;
        readonly Image[] stars = new Image[5];
        readonly Image[] topicBg = new Image[Topics.Length];
        readonly Text[] topicT = new Text[Topics.Length];
        Text ratingT, copyT, sendT, statusT, countT;
        InputField message;
        RectTransform card;
        float openT, fit = 1f;

        /// <summary>Open the panel over whatever screen `anyChild` belongs to.</summary>
        public static FeedbackPanel Show(Component anyChild, string from)
        {
            var canvas = anyChild.GetComponentInParent<Canvas>();
            Transform parent = canvas != null ? canvas.rootCanvas.transform : anyChild.transform;
            var shade = UIKit.Box(parent, UIKit.A(UIKit.Bg, 0.88f), 0, "Feedback");
            shade.raycastTarget = true;
            shade.rectTransform.Stretch();
            shade.transform.SetAsLastSibling();
            var p = shade.gameObject.AddComponent<FeedbackPanel>();
            p.from = from;
            p.Build((RectTransform)shade.transform);
            Backend.Track("feedback_open", Backend.Props("from", from));
            return p;
        }

        void Build(RectTransform root)
        {
            var cs = UIKit.CanvasSize();
            float W = Mathf.Min(640f, cs.x - 40f);
            var inner = UIKit.BorderBox(root, UIKit.Card, UIKit.Line2, 28, 0, 0, W, 800, "Card");
            card = inner.transform.parent.Rt();
            card.PlaceC(0, 0, W, 800);
            var c = inner.transform;
            float pad = W < 520 ? 24 : 36, y = 28;

            UIKit.Btn(c, "×", UIKit.Bg, UIKit.Soft, 30, Close, 999, UIKit.Line2).Rt().Place(W - pad - 48, y - 4, 48, 48);

            // who's behind it
            var avatar = UIKit.Box(c, UIKit.Lime, 999, "Avatar");
            avatar.rectTransform.Place(pad, y, 60, 60);
            UIKit.Label(avatar.transform, "AH", 22, UIKit.Bg, FontStyle.Bold, TextAnchor.MiddleCenter).rectTransform.Stretch();
            UIKit.Label(c, "Talk to the developer", W < 520 ? 24 : 28, UIKit.Text, FontStyle.Bold).rectTransform.Place(pad + 76, y, W - pad * 2 - 136, 34);
            UIKit.Label(c, Developer + " · made Gesture Gym. I read every message.", 16, UIKit.Soft).rectTransform.Place(pad + 76, y + 36, W - pad * 2 - 76, 24);
            y += 80;

            // rating
            for (int i = 0; i < 5; i++)
            {
                int k = i + 1;
                var b = UIKit.Btn(c, "", UIKit.A(UIKit.Bg, 0f), UIKit.Text, 10, () => Rate(k), 12);
                b.Rt().Place(pad + i * 52, y, 48, 48);
                var s = UIKit.Box(b.transform, UIKit.Line2, 0, "Star");
                s.sprite = Juice.Star;
                s.rectTransform.PlaceC(0, 0, 40, 40);
                stars[i] = s;
            }
            ratingT = UIKit.Label(c, RatingWords[0], 17, UIKit.Soft, FontStyle.Normal, TextAnchor.MiddleLeft);
            ratingT.rectTransform.Place(pad + 5 * 52 + 10, y, W - pad * 2 - 5 * 52 - 10, 48);
            y += 60;

            // topic
            float x = pad;
            for (int i = 0; i < Topics.Length; i++)
            {
                int k = i;
                float w = Topics[i].Length * 10f + 36f;
                if (x + w > W - pad) { x = pad; y += 50; }
                var b = UIKit.Btn(c, Topics[i], UIKit.Bg, UIKit.Soft, 16, () => SetTopic(k), 999, UIKit.Line2);
                b.Rt().Place(x, y, w, 40);
                topicBg[i] = b.GetComponent<Image>();
                topicT[i] = b.GetComponentInChildren<Text>();
                x += w + 8;
            }
            y += 56;

            // message box
            message = MessageBox(c, pad, y, W - pad * 2, 132);
            countT = UIKit.Label(c, "0 / 1000", 13, UIKit.Muted, FontStyle.Normal, TextAnchor.UpperRight);
            countT.rectTransform.Place(W - pad - 120, y + 136, 120, 18);
            y += 160;

            var send = UIKit.Btn(c, "Send to Ali", UIKit.Lime, UIKit.Bg, 20, Send);
            send.Rt().Place(pad, y, W - pad * 2, 58);
            sendT = send.GetComponentInChildren<Text>();
            y += 66;
            statusT = UIKit.Label(c, Settings.ShareStats ? "Sent with your player name. No camera data is ever sent." : "Usage stats are off, so Send opens your email app instead.", 14, UIKit.Muted, FontStyle.Normal, TextAnchor.UpperCenter);
            statusT.rectTransform.Place(pad, y, W - pad * 2, 22);
            y += 34;

            // or email directly
            UIKit.Box(c, UIKit.Line, 0, "Rule").rectTransform.Place(pad, y, W - pad * 2, 1);
            y += 14;
            UIKit.Label(c, "Prefer email?", 15, UIKit.Muted).rectTransform.Place(pad, y + 10, 120, 24);
            var mailBtn = UIKit.Btn(c, Email, UIKit.Card, UIKit.Sky, 17, OpenEmail);
            mailBtn.Rt().Place(pad + 112, y, W - pad * 2 - 112 - 96, 44);
            mailBtn.GetComponentInChildren<Text>().alignment = TextAnchor.MiddleLeft;
            var copy = UIKit.Btn(c, "Copy", UIKit.Bg, UIKit.Text, 15, CopyEmail, 999, UIKit.Line2);
            copy.Rt().Place(W - pad - 86, y + 2, 86, 40);
            copyT = copy.GetComponentInChildren<Text>();
            y += 44 + 26;

            card.sizeDelta = new Vector2(W, y);
            fit = Mathf.Min(1f, (cs.y - 24f) / y);   // short phone screens: shrink the card to fit
            SetTopic(0, false);
            card.localScale = Vector3.one * 0.85f * fit;
        }

        /// <summary>A multi-line text box built from code (uGUI InputField).</summary>
        static InputField MessageBox(Transform parent, float x, float y, float w, float h)
        {
            var bg = UIKit.BorderBox(parent, UIKit.Bg, UIKit.Line2, 16, x, y, w, h, "Message");
            bg.raycastTarget = true;   // boxes ignore clicks by default; without this the field could never be focused
            var go = bg.gameObject;
            var input = go.AddComponent<InputField>();

            var text = UIKit.Label(go.transform, "", 18, UIKit.Text, FontStyle.Normal, TextAnchor.UpperLeft);
            text.rectTransform.Stretch();
            text.rectTransform.offsetMin = new Vector2(16, 12); text.rectTransform.offsetMax = new Vector2(-16, -12);
            text.supportRichText = false;
            text.horizontalOverflow = HorizontalWrapMode.Wrap;
            text.verticalOverflow = VerticalWrapMode.Truncate;

            var ph = UIKit.Label(go.transform, "Write your message… what you liked, what broke, or the game you want next.", 18, UIKit.Muted, FontStyle.Italic, TextAnchor.UpperLeft);
            ph.rectTransform.Stretch();
            ph.rectTransform.offsetMin = new Vector2(16, 12); ph.rectTransform.offsetMax = new Vector2(-16, -12);

            input.textComponent = text;
            input.placeholder = ph;
            input.targetGraphic = bg;
            input.lineType = InputField.LineType.MultiLineNewline;
            input.characterLimit = 1000;
            input.caretColor = UIKit.Lime;
            input.selectionColor = UIKit.A(UIKit.Sky, 0.35f);
            input.customCaretColor = true;
            return input;
        }

        void Update()
        {
            openT += Time.unscaledDeltaTime;
            if (card != null) card.localScale = Vector3.one * fit * (openT < 0.25f ? Mathf.LerpUnclamped(0.85f, 1f, Juice.EaseOutBack(openT / 0.25f)) : 1f);
            if (countT != null && message != null) countT.text = message.text.Length + " / 1000";
            if (Input.GetKeyDown(KeyCode.Escape)) Close();
        }

        void Rate(int k)
        {
            rating = k;
            for (int i = 0; i < 5; i++)
            {
                stars[i].color = i < k ? UIKit.Hex("#FFD166") : UIKit.Line2;
                stars[i].rectTransform.localScale = Vector3.one * (i == k - 1 ? 1.25f : 1f);
            }
            ratingT.text = RatingWords[k];
            App.I.Sfx.Tone(Juice.Ladder[Mathf.Clamp(k * 2 - 1, 0, Juice.Ladder.Length - 1)], 0.12f, 0.3f);
            Backend.Track("feedback_rating", Backend.Props("stars", k, "from", from));
        }

        void SetTopic(int k, bool sound = true)
        {
            topic = k;
            for (int i = 0; i < Topics.Length; i++)
            {
                topicBg[i].color = i == k ? UIKit.Sky : UIKit.Line2;   // the chip's border
                topicT[i].color = i == k ? UIKit.Sky : UIKit.Soft;
            }
            if (sound) App.I.Sfx.Tone(660, 0.06f, 0.2f);
        }

        void Send()
        {
            string msg = message.text.Trim();
            if (sent) return;
            if (msg.Length < 3 && rating == 0)
            {
                statusT.text = "Write a few words or tap a star first.";
                statusT.color = UIKit.Coral;
                App.I.Sfx.Tone(330, 0.1f, 0.25f);
                return;
            }
            if (!Settings.ShareStats) { OpenEmail(); return; }

            Backend.Track("feedback_message", Backend.Props(
                "message", msg, "stars", rating, "topic", Topics[topic], "from", from,
                "player", Activity.DisplayName, "version", Application.version, "device", Application.isMobilePlatform ? "mobile" : "desktop"));
            sent = true;
            message.interactable = false;
            sendT.text = "Sent. Thank you!";
            statusT.text = "Ali will read it soon. Want a reply? Add your email or LinkedIn in the message.";
            statusT.color = UIKit.Lime;
            App.I.Sfx.Tone(784, 0.1f, 0.3f);
            App.I.Sfx.Tone(1175, 0.18f, 0.3f);
        }

        void CopyEmail()
        {
            GestureBridge.Copy(Email);
            copyT.text = "Copied";
            App.I.Sfx.Tone(880, 0.08f, 0.25f);
        }

        void OpenEmail()
        {
            string msg = message != null ? message.text.Trim() : "";
            string subject = "Gesture Gym feedback: " + Topics[topic] + (rating > 0 ? " (" + rating + "/5)" : "");
            string body =
                "Hi Ali,\n\n" + (msg.Length > 0 ? msg : "[Write your message here]") + "\n\n" +
                "---\n" +
                "Rating: " + (rating > 0 ? rating + "/5" : "not given") + "\n" +
                "Topic: " + Topics[topic] + "\n" +
                "Player: " + Activity.DisplayName + "\n" +
                "Device: " + (Application.isMobilePlatform ? "mobile" : "desktop") + ", " + Screen.width + "x" + Screen.height + "\n";
            string url = "mailto:" + Email + "?subject=" + Uri.EscapeDataString(subject) + "&body=" + Uri.EscapeDataString(body);
            Backend.Track("feedback_email", Backend.Props("from", from, "stars", rating, "topic", Topics[topic]));
            GestureBridge.OpenUrl(url);
        }

        void Close()
        {
            Destroy(gameObject);
        }
    }
}

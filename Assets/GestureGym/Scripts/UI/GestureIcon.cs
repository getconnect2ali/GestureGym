using UnityEngine;
using UnityEngine.UI;

namespace GestureGym
{
    /// <summary>
    /// Small animated illustration of one gesture (face, eyes, head or hand), drawn from UI shapes.
    /// It loops between a relaxed pose and the gesture so players can see exactly what to do.
    /// </summary>
    public class GestureIcon : MonoBehaviour
    {
        public enum G
        {
            Blink, HoldBlink, Gaze, Smile, MouthOpen, MouthShut, Brows, Kiss, EyesClosed, Tilt, Lean, Duck,
            Fist, Palm, Point, Peace, Pinch, Slash, UpDown
        }

        public G Kind;
        Color accent;
        float offset;

        // face parts
        RectTransform face, frame;
        RectTransform[] eyes = new RectTransform[2], pupils = new RectTransform[2], brows = new RectTransform[2];
        Image mouthBar, mouthOpen, mouthOpenIn, smile, kiss;
        Text arrowL, arrowR;
        // hand parts
        RectTransform hand, trail;
        readonly RectTransform[] fingers = new RectTransform[5];
        Image contact, pinchRing;

        static readonly float[] FingerX = { -40f, -27f, -9f, 9f, 27f };
        static readonly float[] FingerLen = { 46f, 62f, 70f, 64f, 50f };
        static Sprite thickRing;

        public static bool IsFace(G g) { return g <= G.Duck; }

        public static GestureIcon Create(Transform parent, G kind, float size, Color accent, float timeOffset = 0f)
        {
            var root = UIKit.Node(parent, "Icon " + kind);
            root.sizeDelta = new Vector2(size, size);
            var art = UIKit.Node(root, "Art").PlaceC(0, 0, 200, 200);
            art.localScale = Vector3.one * (size / 200f);
            var gi = root.gameObject.AddComponent<GestureIcon>();
            gi.Kind = kind; gi.accent = accent; gi.offset = timeOffset;
            if (IsFace(kind)) gi.BuildFace(art); else gi.BuildHand(art);
            gi.Update();
            return gi;
        }

        // ------------------------------------------------------------------ building
        static Image Pill(Transform p, Color c, string name) { return UIKit.Box(p, c, 999, name); }

        static Sprite ThickRing
        {
            get
            {
                if (thickRing != null) return thickRing;
                const int s = 128;
                var t = new Texture2D(s, s, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear };
                var px = new Color32[s * s];
                float c = s * 0.5f, R = c - 1f, r = R - s * 0.11f;
                for (int y = 0; y < s; y++)
                    for (int x = 0; x < s; x++)
                    {
                        float d = Vector2.Distance(new Vector2(x + 0.5f, y + 0.5f), new Vector2(c, c));
                        float a = Mathf.Clamp01(R - d + 0.5f) * Mathf.Clamp01(d - r + 0.5f);
                        px[y * s + x] = new Color32(255, 255, 255, (byte)(a * 255));
                    }
                t.SetPixels32(px); t.Apply();
                thickRing = Sprite.Create(t, new Rect(0, 0, s, s), new Vector2(0.5f, 0.5f), s);
                return thickRing;
            }
        }

        static Image RingImg(Transform p, Color c, string name)
        {
            var rt = UIKit.Node(p, name);
            var img = rt.gameObject.AddComponent<Image>();
            img.sprite = ThickRing; img.color = c; img.raycastTarget = false;
            return img;
        }

        void BuildFace(RectTransform art)
        {
            Transform host = art;
            if (Kind == G.Duck)
            {
                // the camera frame: the head drops out of it
                var f = UIKit.Box(art, UIKit.A(accent, 0.5f), 26, "Frame");
                f.rectTransform.PlaceC(0, 0, 196, 196);
                var inner = UIKit.Box(f.transform, UIKit.Dusk, 24, "Inside");
                inner.rectTransform.Stretch(); inner.rectTransform.offsetMin = new Vector2(3, 3); inner.rectTransform.offsetMax = new Vector2(-3, -3);
                inner.gameObject.AddComponent<RectMask2D>();
                frame = inner.rectTransform;
                host = inner.transform;
            }
            face = UIKit.Node(host, "Face").PlaceC(0, 0, 160, 160);
            UIKit.Dot(face, UIKit.A(accent, 0.16f), "Head").rectTransform.PlaceC(0, 0, 156, 156);
            RingImg(face, accent, "Outline").rectTransform.PlaceC(0, 0, 156, 156);

            for (int i = 0; i < 2; i++)
            {
                float x = i == 0 ? -30 : 30;
                brows[i] = Pill(face, UIKit.Text, "Brow").rectTransform.PlaceC(x, 40, 30, 7);
                eyes[i] = Pill(face, UIKit.Text, "Eye").rectTransform.PlaceC(x, 12, 18, 24);
                pupils[i] = UIKit.Dot(eyes[i], UIKit.Dusk, "Pupil").rectTransform.PlaceC(0, -2, 10, 10);
            }

            mouthBar = Pill(face, UIKit.Text, "Mouth");
            mouthBar.rectTransform.PlaceC(0, -38, 40, 7);

            mouthOpen = UIKit.Dot(face, UIKit.Text, "MouthOpen");
            mouthOpen.rectTransform.PlaceC(0, -40, 34, 40);
            mouthOpenIn = UIKit.Dot(mouthOpen.transform, UIKit.Dusk, "Inside");
            mouthOpenIn.rectTransform.PlaceC(0, 0, 24, 30);

            var smileBox = UIKit.Node(face, "SmileMask").PlaceC(0, -44, 64, 30);
            smileBox.gameObject.AddComponent<RectMask2D>();
            smile = RingImg(smileBox, UIKit.Text, "Smile");
            smile.rectTransform.PlaceC(0, 15, 60, 60);

            kiss = RingImg(face, UIKit.Text, "Kiss");
            kiss.rectTransform.PlaceC(0, -38, 22, 22);

            if (Kind == G.Lean || Kind == G.Gaze)
            {
                arrowL = UIKit.Label(art, "←", 44, UIKit.A(accent, 0.9f), FontStyle.Bold, TextAnchor.MiddleCenter);
                arrowL.rectTransform.PlaceC(-92, -70, 40, 50);
                arrowR = UIKit.Label(art, "→", 44, UIKit.A(accent, 0.9f), FontStyle.Bold, TextAnchor.MiddleCenter);
                arrowR.rectTransform.PlaceC(92, -70, 40, 50);
            }
        }

        void BuildHand(RectTransform art)
        {
            if (Kind == G.Slash)
            {
                var tr = Pill(art, UIKit.A(accent, 0.35f), "Trail");
                trail = tr.rectTransform;
                trail.anchorMin = trail.anchorMax = new Vector2(0.5f, 0.5f);
                trail.pivot = new Vector2(1f, 0.5f);
            }
            if (Kind == G.UpDown)
            {
                UIKit.Label(art, "↑", 40, UIKit.A(accent, 0.9f), FontStyle.Bold, TextAnchor.MiddleCenter).rectTransform.PlaceC(78, 50, 40, 50);
                UIKit.Label(art, "↓", 40, UIKit.A(accent, 0.9f), FontStyle.Bold, TextAnchor.MiddleCenter).rectTransform.PlaceC(78, -50, 40, 50);
            }
            hand = UIKit.Node(art, "Hand").PlaceC(0, -10, 160, 160);
            if (Kind == G.Slash || Kind == G.UpDown) hand.localScale = Vector3.one * 0.72f;
            for (int i = 0; i < 5; i++)
            {
                var f = Pill(hand, accent, i == 0 ? "Thumb" : "Finger").rectTransform;
                f.anchorMin = f.anchorMax = new Vector2(0.5f, 0.5f);
                f.pivot = new Vector2(0.5f, 0f);
                f.anchoredPosition = i == 0 ? new Vector2(-38, -30) : new Vector2(FingerX[i], 2);
                f.sizeDelta = new Vector2(17, FingerLen[i]);
                fingers[i] = f;
            }
            var palm = UIKit.Box(hand, accent, 24, "Palm");
            palm.rectTransform.PlaceC(0, -30, 80, 72);
            // knuckle shading so a fist reads as a fist
            UIKit.Box(palm.transform, UIKit.A(UIKit.Dusk, 0.18f), 999, "Crease").rectTransform.PlaceC(6, 4, 50, 6);
            if (Kind == G.Pinch)
            {
                // thumb + index close into a loop (the "OK" shape); the dot marks where the tips touch
                pinchRing = RingImg(hand, accent, "Loop");
                pinchRing.rectTransform.PlaceC(-46, 22, 56, 56);
                contact = UIKit.Dot(hand, UIKit.Lime, "Touch");
                contact.rectTransform.PlaceC(-46, 48, 18, 18);
            }
        }

        // ------------------------------------------------------------------ animation
        /// <summary>0 = relaxed, 1 = gesture. Holds the gesture for most of the loop.</summary>
        static float Pose(float p)
        {
            if (p < 0.2f) return 0f;
            if (p < 0.35f) return Mathf.SmoothStep(0f, 1f, (p - 0.2f) / 0.15f);
            if (p < 0.85f) return 1f;
            return Mathf.SmoothStep(1f, 0f, (p - 0.85f) / 0.15f);
        }

        void Update()
        {
            float time = Time.unscaledTime + offset;
            if (IsFace(Kind)) AnimateFace(time); else AnimateHand(time);
        }

        void AnimateFace(float time)
        {
            float p = Mathf.Repeat(time / 2.2f, 1f), t = Pose(p);
            float eyeOpen = 1f, gazeX = 0f, browUp = 0f;
            float aBar = 1f, aOpen = 0f, aSmile = 0f, aKiss = 0f;
            face.anchoredPosition = Vector2.zero;
            face.localEulerAngles = Vector3.zero;

            switch (Kind)
            {
                case G.Blink:
                    {
                        float q = Mathf.Repeat(time / 1.3f, 1f);
                        eyeOpen = q > 0.55f && q < 0.72f ? 0f : 1f;
                        break;
                    }
                case G.HoldBlink:
                case G.EyesClosed: eyeOpen = 1f - t; break;
                case G.Gaze:
                    gazeX = Mathf.Sin(time * 2.2f);
                    if (arrowL != null) { arrowL.color = UIKit.A(accent, gazeX < -0.3f ? 1f : 0.25f); arrowR.color = UIKit.A(accent, gazeX > 0.3f ? 1f : 0.25f); }
                    break;
                case G.Smile: aSmile = t; aBar = 1f - t; eyeOpen = 1f - t * 0.35f; break;
                case G.MouthOpen: aOpen = t; aBar = 1f - t; break;
                case G.MouthShut: aOpen = 1f - t; aBar = t; break;
                case G.Brows: browUp = t; eyeOpen = 1f + t * 0.2f; break;
                case G.Kiss: aKiss = t; aBar = 1f - t; break;
                case G.Tilt:
                    face.localEulerAngles = new Vector3(0, 0, Mathf.Sin(time * 2.4f) * 18f);
                    break;
                case G.Lean:
                    {
                        float s = Mathf.Sin(time * 2f);
                        face.anchoredPosition = new Vector2(s * 26f, 0);
                        gazeX = -s * 0.3f;
                        if (arrowL != null) { arrowL.color = UIKit.A(accent, s < -0.4f ? 1f : 0.25f); arrowR.color = UIKit.A(accent, s > 0.4f ? 1f : 0.25f); }
                        break;
                    }
                case G.Duck:
                    face.anchoredPosition = new Vector2(0, -t * 150f);
                    break;
            }

            for (int i = 0; i < 2; i++)
            {
                float h = Mathf.Lerp(5f, 24f, Mathf.Clamp01(eyeOpen)) * (eyeOpen > 1f ? eyeOpen : 1f);
                eyes[i].sizeDelta = new Vector2(eyeOpen < 0.3f ? 24f : 18f, h);
                pupils[i].gameObject.SetActive(eyeOpen > 0.45f);
                pupils[i].anchoredPosition = new Vector2(gazeX * 4.5f, -2);
                brows[i].anchoredPosition = new Vector2(brows[i].anchoredPosition.x, 40 + browUp * 14f);
                brows[i].localEulerAngles = new Vector3(0, 0, (i == 0 ? -1 : 1) * browUp * 10f);
            }
            mouthBar.color = UIKit.A(UIKit.Text, aBar);
            mouthOpen.color = UIKit.A(UIKit.Text, aOpen);
            mouthOpenIn.color = UIKit.A(UIKit.Dusk, aOpen);
            mouthOpen.rectTransform.localScale = Vector3.one * Mathf.Lerp(0.4f, 1f, aOpen);
            smile.color = UIKit.A(UIKit.Text, aSmile);
            kiss.color = UIKit.A(UIKit.Text, aKiss);
            kiss.rectTransform.localScale = Vector3.one * Mathf.Lerp(0.5f, 1f, aKiss);
        }

        // thumb, index, middle, ring, pinky: 1 = extended
        static readonly float[] Open = { 1, 1, 1, 1, 1 }, Closed = { 0, 0, 0, 0, 0 },
            PointP = { 0, 1, 0, 0, 0 }, PeaceP = { 0, 1, 1, 0, 0 };

        void AnimateHand(float time)
        {
            float p = Mathf.Repeat(time / 2.2f, 1f), t = Pose(p);
            float[] from = Open, to = Open;
            bool pinch = false;
            hand.anchoredPosition = new Vector2(0, -10);
            switch (Kind)
            {
                case G.Fist: from = Open; to = Closed; break;
                case G.Palm: from = Closed; to = Open; break;
                case G.Point: from = Closed; to = PointP; break;
                case G.Peace: from = Closed; to = PeaceP; break;
                case G.Pinch: pinch = true; break;
                case G.Slash:
                    {
                        from = to = PointP; t = 1f;
                        float q = Mathf.Repeat(time / 1.2f, 1f);
                        float k = Mathf.SmoothStep(0f, 1f, Mathf.Clamp01(q / 0.45f));
                        Vector2 a = new Vector2(-60, -50), b = new Vector2(60, 40);
                        hand.anchoredPosition = Vector2.Lerp(a, b, k);
                        float len = Mathf.Lerp(0f, 120f, k) * (q < 0.6f ? 1f : Mathf.Clamp01(1f - (q - 0.6f) / 0.2f));
                        trail.anchoredPosition = hand.anchoredPosition + new Vector2(-14, 52);
                        trail.sizeDelta = new Vector2(len, 12);
                        trail.localEulerAngles = new Vector3(0, 0, Mathf.Atan2(b.y - a.y, b.x - a.x) * Mathf.Rad2Deg);
                        break;
                    }
                case G.UpDown:
                    from = to = Open; t = 1f;
                    hand.anchoredPosition = new Vector2(-10, -20 + Mathf.Sin(time * 2.2f) * 40f);
                    break;
            }

            for (int i = 0; i < 5; i++)
            {
                float e = Mathf.Lerp(from[i], to[i], t);
                var f = fingers[i];
                float len = Mathf.Lerp(i == 0 ? 20f : 16f, FingerLen[i], e);
                float rot = i == 0 ? Mathf.Lerp(64f, 36f, e) : 0f; // thumb tucks in when closed
                if (pinch && (i == 0 || i == 1))
                {
                    // thumb and index fold into the loop
                    len = Mathf.Lerp(i == 0 ? 46f : 62f, 14f, t);
                    rot = i == 0 ? Mathf.Lerp(36f, 50f, t) : Mathf.Lerp(0f, 30f, t);
                }
                f.sizeDelta = new Vector2(17, len);
                f.localEulerAngles = new Vector3(0, 0, rot);
            }
            if (pinchRing != null)
            {
                pinchRing.color = UIKit.A(accent, t);
                pinchRing.rectTransform.localScale = Vector3.one * Mathf.Lerp(0.6f, 1f, t);
            }
            if (contact != null)
            {
                contact.color = UIKit.A(UIKit.Lime, t);
                contact.rectTransform.localScale = Vector3.one * Mathf.Lerp(0.3f, 1.2f + Mathf.Sin(time * 8f) * 0.15f, t);
            }
        }

        // ------------------------------------------------------------------ live check
        /// <summary>Is the player doing this gesture right now? Used to tick steps off in the tutorial.</summary>
        public static bool Detect(G g, InputHub In)
        {
            if (In == null) return false;
            var h = In.Primary;
            switch (g)
            {
                case G.Blink: case G.HoldBlink: case G.EyesClosed: return In.EyesClosed;
                case G.Gaze: return In.FacePresent && Mathf.Abs(In.Gaze.x - 0.5f) > 0.18f;
                case G.Smile: return In.Smile > 0.5f;
                case G.MouthOpen: return In.Jaw > 0.35f;
                case G.MouthShut: return In.FacePresent && In.Jaw < 0.1f;
                case G.Brows: return In.Brow > 0.45f;
                case G.Kiss: return In.Pucker > 0.5f;
                case G.Tilt: return Mathf.Abs(In.RollRel) > 0.15f;
                case G.Lean: return In.FacePresent && Mathf.Abs(In.Head.x - In.HeadNeutral.x) > 0.08f;
                case G.Duck: return In.TrackingActive && (!In.FacePresent || In.Head.y < In.HeadNeutral.y - 0.15f);
                case G.Fist: return h != null && h.Pose == HandPose.Fist;
                case G.Palm: return h != null && (h.Pose == HandPose.Palm || h.Pose == HandPose.Four);
                case G.Point: return h != null && (h.Pose == HandPose.Point || h.Pose == HandPose.LShape);
                case G.Peace: return h != null && h.Pose == HandPose.Peace;
                case G.Pinch: return h != null && h.Pinch;
                case G.Slash: case G.UpDown: return h != null && !h.Synthetic;
            }
            return false;
        }

        public static string Name(G g)
        {
            switch (g)
            {
                case G.HoldBlink: return "Hold eyes shut";
                case G.EyesClosed: return "Close eyes";
                case G.MouthOpen: return "Open mouth";
                case G.MouthShut: return "Mouth shut";
                case G.Brows: return "Raise brows";
                case G.Tilt: return "Tilt head";
                case G.Lean: return "Lean head";
                case G.Duck: return "Duck down";
                case G.Gaze: return "Look";
                case G.UpDown: return "Hand up / down";
                default: return g.ToString();
            }
        }
    }
}

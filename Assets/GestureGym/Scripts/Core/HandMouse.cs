using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace GestureGym
{
    /// <summary>
    /// "Hand mouse": drive Gesture Gym's menus with one hand, the same pinch you use to lift crates in
    /// Telekinesis.
    ///  · The cursor follows the point between your thumb and index finger.
    ///  · Pinch and let go = click.
    ///  · Pinch, hold and move = drag: grab the page and pull it up or down to scroll (or drag a slider).
    ///  · When you are not pinching, the cursor is pulled onto nearby buttons so they are easy to hit.
    ///  · Esc, or the header button again, turns it off. It pauses itself during games, which use your hands.
    /// Real pointer events (enter, down, up, click, begin/drag/end) go through Unity's EventSystem, so
    /// buttons highlight, scroll views keep their momentum and text fields focus as if you used a mouse.
    /// It works inside the Gesture Gym page: a web page cannot move the computer's real mouse pointer.
    /// </summary>
    public class HandMouse : MonoBehaviour
    {
        public static HandMouse I;
        public static bool On { get { return I != null && I.on; } }

        bool on;
        Hand active;                        // the hand that drives the cursor (stays the same while it is seen)
        readonly OneEuro2 filter = new OneEuro2(1.2f, 4f);
        Vector2 cursor;                     // screen pixels
        float seenT = -10f, toastT, waitT;
        bool hasCursor;

        // pinch / drag state
        bool pinching, dragging;
        float pinchT;
        Vector2 pinchStart;
        PointerEventData ped;
        GameObject pressTarget, dragTarget, hovered;

        // overlay
        Canvas canvas;
        RectTransform root, cursorRt;
        Image ring, fillImg, core;
        Text toast;
        Image toastBg;
        static Sprite ringSprite, discSprite;

        public static void Toggle()
        {
            if (I == null) I = new GameObject("HandMouse").AddComponent<HandMouse>();
            if (I.on) I.Stop(); else I.Begin();
        }

        void Awake() { DontDestroyOnLoad(gameObject); }

        void Begin()
        {
            BuildOverlay();
            App.I.EnsureCamera();
            if (!Settings.UseHands) Settings.UseHands = true;
            GestureBridge.SetTrackers(Settings.UseFace, true, Settings.UseBody);
            on = true; waitT = 0f; hasCursor = false; filter.Reset();
            root.gameObject.SetActive(true);
            Toast("Hand mouse on  ·  pinch = click  ·  pinch and move = drag / scroll  ·  Esc to stop", 6f);
            Backend.Track("hand_mouse_on");
            App.I.Sfx.Tone(660, 0.08f, 0.25f); App.I.Sfx.Tone(990, 0.12f, 0.25f);
        }

        void Stop()
        {
            if (!on) return;
            Release(false);
            Hover(null);
            on = false;
            if (root != null) root.gameObject.SetActive(false);
            Backend.Track("hand_mouse_off");
            App.I.Sfx.Tone(520, 0.1f, 0.2f);
        }

        void Update()
        {
            if (!on) return;
            float dt = Time.unscaledDeltaTime, now = Time.unscaledTime;
            if (Input.GetKeyDown(KeyCode.Escape)) { Stop(); return; }
            var inp = InputHub.I;

            // pause during games (they use your hands)
            if (App.I != null && App.I.InGame)
            {
                Release(false); Hover(null);
                cursorRt.gameObject.SetActive(false);
                return;
            }

            if (inp != null && inp.Status == "error") Toast("The camera couldn't start. Allow camera access, or press Esc.", 0.5f);

            Hand h = PickHand(inp);
            if (h != null)
            {
                seenT = now;
                Vector2 vp = h.PinchPoint;
                Vector2 target = new Vector2(Mathf.Clamp01(vp.x) * Screen.width, Mathf.Clamp01(vp.y) * Screen.height);
                Vector2 f = filter.Filter(target / Screen.height, now) * Screen.height;
                if (!hasCursor) { cursor = f; hasCursor = true; }
                cursor = (pinching || dragging) ? f : Vector2.Lerp(cursor, Snap(f), 1f - Mathf.Exp(-dt * 16f));
            }
            bool visible = hasCursor && now - seenT < 0.5f;
            if (!visible)
            {
                Release(false);
                waitT += dt;
                if (waitT > 1.5f) Toast("Show one hand to the camera  ·  pinch to click", 0.4f);
            }
            else waitT = 0f;

            if (h != null)
            {
                if (h.Pinch && !pinching) Press();
                else if (h.Pinch && pinching) Move();
                else if (!h.Pinch && pinching) Release(true);
            }

            if (!pinching) Hover(visible ? RaycastAt(cursor) : null);

            // visuals
            cursorRt.gameObject.SetActive(visible);
            Vector2 local;
            RectTransformUtility.ScreenPointToLocalPointInRectangle(root, cursor, null, out local);
            cursorRt.anchoredPosition = local;
            bool over = hovered != null && ExecuteEvents.GetEventHandler<IPointerClickHandler>(hovered) != null;
            float squeeze = pinching ? 0.72f : 1f;
            cursorRt.localScale = Vector3.Lerp(cursorRt.localScale, Vector3.one * squeeze * (over && !pinching ? 1.12f : 1f), 1f - Mathf.Exp(-dt * 20f));
            ring.color = UIKit.A(pinching ? UIKit.Lime : over ? UIKit.Lime : UIKit.Sky, 0.9f);
            fillImg.color = UIKit.A(UIKit.Lime, pinching ? 0.85f : 0f);
            core.color = UIKit.A(pinching ? UIKit.Bg : Color.white, 0.95f);
            if (toastT > 0f) toastT -= dt;
            float ta = Mathf.Clamp01(toastT);
            toast.color = UIKit.A(UIKit.Text, ta);
            toastBg.color = UIKit.A(UIKit.Bg, 0.92f * ta);
            toastBg.rectTransform.sizeDelta = new Vector2(toast.preferredWidth + 56f, 52f);
        }

        /// <summary>Keep following the same hand; otherwise take the first real (camera) hand.</summary>
        Hand PickHand(InputHub inp)
        {
            if (inp == null || !inp.TrackingActive) return null;
            Hand best = null;
            foreach (var h in inp.Hands)
            {
                if (h.Synthetic || h.Score < 0.5f) continue;
                if (h == active) return h;
                if (best == null || (h.Pinch && !best.Pinch)) best = h;   // a pinching hand takes over
            }
            if (pinching) return null;   // the hand that is holding the pinch is gone for now
            active = best;
            return best;
        }

        // ---------------------------------------------------------------- pointer events
        void Press()
        {
            var es = EventSystem.current;
            if (es == null) return;
            pinching = true; dragging = false;
            pinchT = Time.unscaledTime;
            pinchStart = cursor;
            ped = new PointerEventData(es) { button = PointerEventData.InputButton.Left, position = cursor, pressPosition = cursor, eligibleForClick = true, useDragThreshold = true };
            var hit = RaycastAt(cursor);
            ped.pointerCurrentRaycast = ped.pointerPressRaycast = lastHit;
            pressTarget = null; dragTarget = null;
            if (hit != null)
            {
                pressTarget = ExecuteEvents.ExecuteHierarchy(hit, ped, ExecuteEvents.pointerDownHandler);
                if (pressTarget == null) pressTarget = ExecuteEvents.GetEventHandler<IPointerClickHandler>(hit);
                ped.pointerPress = pressTarget;
                ped.rawPointerPress = hit;
                dragTarget = ExecuteEvents.GetEventHandler<IDragHandler>(hit);
                if (dragTarget != null) ExecuteEvents.Execute(dragTarget, ped, ExecuteEvents.initializePotentialDrag);
            }
            App.I.Sfx.Tone(740, 0.04f, 0.18f);
        }

        void Move()
        {
            if (ped == null) return;
            Vector2 prev = ped.position;
            ped.position = cursor;
            ped.delta = cursor - prev;
            ped.pointerCurrentRaycast = lastHit;
            if (!dragging && dragTarget != null && (cursor - pinchStart).magnitude > Screen.height * 0.025f)
            {
                dragging = true;
                ped.dragging = true;
                ped.pointerDrag = dragTarget;
                ExecuteEvents.Execute(dragTarget, ped, ExecuteEvents.beginDragHandler);
                if (pressTarget != null) { ExecuteEvents.Execute(pressTarget, ped, ExecuteEvents.pointerUpHandler); pressTarget = null; }   // a drag is not a click
            }
            if (dragging) ExecuteEvents.Execute(dragTarget, ped, ExecuteEvents.dragHandler);
        }

        void Release(bool allowClick)
        {
            if (!pinching) return;
            pinching = false;
            if (ped == null) return;
            ped.position = cursor;
            if (dragging)
            {
                ExecuteEvents.Execute(dragTarget, ped, ExecuteEvents.endDragHandler);
                dragging = false;
                ped.dragging = false;
            }
            else if (pressTarget != null)
            {
                ExecuteEvents.Execute(pressTarget, ped, ExecuteEvents.pointerUpHandler);
                var hit = RaycastAt(cursor);
                var clickTarget = hit != null ? ExecuteEvents.GetEventHandler<IPointerClickHandler>(hit) : null;
                if (allowClick && clickTarget != null && clickTarget == pressTarget)
                {
                    ped.clickCount = 1; ped.clickTime = Time.unscaledTime;
                    EventSystem.current.SetSelectedGameObject(clickTarget, ped);
                    ExecuteEvents.Execute(clickTarget, ped, ExecuteEvents.pointerClickHandler);
                    Backend.Track("hand_mouse_click", Backend.Props("target", clickTarget.name));
                    App.I.Sfx.Tone(988, 0.05f, 0.22f);
                }
                else if (allowClick && pressTarget.GetComponent<InputField>() != null)
                    EventSystem.current.SetSelectedGameObject(pressTarget, ped);
            }
            pressTarget = null; dragTarget = null; ped = null;
        }

        void Hover(GameObject go)
        {
            var es = EventSystem.current;
            GameObject target = go != null ? ExecuteEvents.GetEventHandler<IPointerEnterHandler>(go) : null;
            if (target == hovered) return;
            if (es != null && hovered != null) ExecuteEvents.Execute(hovered, new PointerEventData(es), ExecuteEvents.pointerExitHandler);
            hovered = target;
            if (es != null && hovered != null) ExecuteEvents.Execute(hovered, new PointerEventData(es) { position = cursor }, ExecuteEvents.pointerEnterHandler);
        }

        readonly System.Collections.Generic.List<RaycastResult> hits = new System.Collections.Generic.List<RaycastResult>();
        RaycastResult lastHit;
        GameObject RaycastAt(Vector2 p)
        {
            var es = EventSystem.current;
            if (es == null) return null;
            hits.Clear();
            es.RaycastAll(new PointerEventData(es) { position = p }, hits);
            lastHit = hits.Count > 0 ? hits[0] : new RaycastResult();
            return hits.Count > 0 ? hits[0].gameObject : null;
        }

        /// <summary>Pull the cursor onto a nearby button (hands shake a little).</summary>
        Vector2 Snap(Vector2 p)
        {
            float best = Screen.height * 0.035f;
            Vector2 result = p;
            foreach (var s in Selectable.allSelectablesArray)
            {
                if (s == null || !s.IsActive() || !s.IsInteractable()) continue;
                var rt = s.transform as RectTransform;
                if (rt == null) continue;
                Rect r = ScreenRect(rt);
                if (r.width > Screen.width * 0.5f || r.height > Screen.height * 0.4f) continue;
                Vector2 c = new Vector2(Mathf.Clamp(p.x, r.xMin, r.xMax), Mathf.Clamp(p.y, r.yMin, r.yMax));
                float d = Vector2.Distance(c, p);
                if (d < best && d > 0.01f) { best = d; result = Vector2.Lerp(c, r.center, 0.3f); }
                else if (d <= 0.01f) return p;   // already on a button
            }
            return result;
        }

        static Rect ScreenRect(RectTransform rt)
        {
            var corners = new Vector3[4];
            rt.GetWorldCorners(corners);
            var cv = rt.GetComponentInParent<Canvas>();
            Camera cam = cv != null && cv.rootCanvas.renderMode != RenderMode.ScreenSpaceOverlay ? cv.rootCanvas.worldCamera : null;
            Vector2 a = RectTransformUtility.WorldToScreenPoint(cam, corners[0]), b = RectTransformUtility.WorldToScreenPoint(cam, corners[2]);
            return Rect.MinMaxRect(Mathf.Min(a.x, b.x), Mathf.Min(a.y, b.y), Mathf.Max(a.x, b.x), Mathf.Max(a.y, b.y));
        }

        void Toast(string s, float seconds) { if (toast != null) { toast.text = s; toastT = Mathf.Max(toastT, seconds); } }

        // ---------------------------------------------------------------- overlay
        void BuildOverlay()
        {
            if (canvas != null) return;
            canvas = UIKit.MakeCanvas("HandMouseOverlay", 900);
            canvas.transform.SetParent(transform, false);
            var gr = canvas.GetComponent<GraphicRaycaster>();
            if (gr != null) gr.enabled = false;   // the overlay never blocks clicks
            root = (RectTransform)canvas.transform;
            if (ringSprite == null) { ringSprite = Circle(true); discSprite = Circle(false); }

            cursorRt = UIKit.Node(root, "Cursor");
            cursorRt.anchorMin = cursorRt.anchorMax = new Vector2(0.5f, 0.5f);
            cursorRt.sizeDelta = new Vector2(52, 52);
            Img(cursorRt, discSprite, UIKit.A(UIKit.Bg, 0.35f), 46);
            fillImg = Img(cursorRt, discSprite, UIKit.A(UIKit.Lime, 0f), 40);
            ring = Img(cursorRt, ringSprite, UIKit.Sky, 48);
            core = Img(cursorRt, discSprite, Color.white, 10);

            toastBg = UIKit.Box(root, UIKit.A(UIKit.Bg, 0.92f), 999, "ToastBg");
            toastBg.rectTransform.anchorMin = toastBg.rectTransform.anchorMax = new Vector2(0.5f, 0f);
            toastBg.rectTransform.sizeDelta = new Vector2(980, 52);
            toastBg.rectTransform.anchoredPosition = new Vector2(0, 46);
            toast = UIKit.Label(root, "", 19, UIKit.Text, FontStyle.Bold, TextAnchor.MiddleCenter);
            toast.rectTransform.anchorMin = toast.rectTransform.anchorMax = new Vector2(0.5f, 0f);
            toast.rectTransform.sizeDelta = new Vector2(1400, 40);
            toast.rectTransform.anchoredPosition = new Vector2(0, 46);
            var sh = toast.gameObject.AddComponent<Shadow>(); sh.effectColor = new Color(0, 0, 0, 0.8f); sh.effectDistance = new Vector2(0, -2);
            foreach (var g in root.GetComponentsInChildren<Graphic>(true)) g.raycastTarget = false;
        }

        static Image Img(RectTransform parent, Sprite sp, Color c, float size)
        {
            var rt = UIKit.Node(parent, "Img");
            rt.anchorMin = rt.anchorMax = new Vector2(0.5f, 0.5f);
            rt.sizeDelta = new Vector2(size, size);
            var img = rt.gameObject.AddComponent<Image>();
            img.sprite = sp; img.color = c; img.raycastTarget = false;
            return img;
        }

        static Sprite Circle(bool ring)
        {
            const int N = 128;
            var tex = new Texture2D(N, N, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear };
            var px = new Color32[N * N];
            for (int y = 0; y < N; y++)
                for (int x = 0; x < N; x++)
                {
                    float d = Vector2.Distance(new Vector2(x + 0.5f, y + 0.5f), new Vector2(N / 2f, N / 2f)) / (N / 2f);
                    float a = ring ? Mathf.Clamp01(1f - Mathf.Abs(d - 0.86f) / 0.07f * 1.2f) : Mathf.Clamp01((1f - d) * 30f);
                    px[y * N + x] = new Color32(255, 255, 255, (byte)(a * 255));
                }
            tex.SetPixels32(px);
            tex.Apply(false, true);
            return Sprite.Create(tex, new Rect(0, 0, N, N), new Vector2(0.5f, 0.5f), 100f);
        }
    }
}

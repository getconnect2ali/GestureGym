using UnityEngine;
using UnityEngine.Events;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace GestureGym
{
    /// <summary>Palette, generated sprites and small helpers for building uGUI from code.</summary>
    public static class UIKit
    {
        public static readonly Color Bg = Hex("#0D0E12");
        public static readonly Color Card = Hex("#16181E");
        public static readonly Color Line = Hex("#262931");
        public static readonly Color Line2 = Hex("#3A3D46");
        public static readonly Color Text = Hex("#F2F2EE");
        public static readonly Color Soft = Hex("#C9CBD1");
        public static readonly Color Muted = Hex("#A3A6AE");
        public static readonly Color Lime = Hex("#C6F432");
        public static readonly Color Coral = Hex("#FF7A59");
        public static readonly Color Sky = Hex("#6FC3FF");
        public static readonly Color Purple = Hex("#B794F6");
        public static readonly Color Lavender = Hex("#B8A6F2");
        public static readonly Color Calm = Hex("#8ED6CB");
        public static readonly Color Dusk = Hex("#11131A");

        public static Color Hex(string h) { Color c; ColorUtility.TryParseHtmlString(h, out c); return c; }
        public static Color A(Color c, float a) { c.a = a; return c; }
        public static string Html(Color c) { return "#" + ColorUtility.ToHtmlStringRGB(c); }

        static Font font;
        public static Font Font
        {
            get
            {
                if (font == null) font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
                return font;
            }
        }

        static Sprite rounded, circle, square, ring;

        /// <summary>Thin annulus, for progress rings (use Image.Type.Filled, Radial360).</summary>
        public static Sprite Ring
        {
            get
            {
                if (ring == null)
                {
                    const int s = 256;
                    var t = new Texture2D(s, s, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear };
                    var px = new Color32[s * s];
                    float c = s * 0.5f, R = c - 1f, r = R - 10f;
                    for (int y = 0; y < s; y++)
                        for (int x = 0; x < s; x++)
                        {
                            float d = Vector2.Distance(new Vector2(x + 0.5f, y + 0.5f), new Vector2(c, c));
                            float a = Mathf.Clamp01(R - d + 0.5f) * Mathf.Clamp01(d - r + 0.5f);
                            px[y * s + x] = new Color32(255, 255, 255, (byte)(a * 255));
                        }
                    t.SetPixels32(px); t.Apply();
                    ring = Sprite.Create(t, new Rect(0, 0, s, s), new Vector2(0.5f, 0.5f), s);
                }
                return ring;
            }
        }
        static Material spriteMat;

        /// <summary>9-sliced rounded rectangle (24px corners).</summary>
        public static Sprite Rounded { get { if (rounded == null) rounded = MakeRounded(); return rounded; } }
        /// <summary>Anti-aliased circle; 1 world unit wide.</summary>
        public static Sprite Circle { get { if (circle == null) circle = MakeCircle(128); return circle; } }
        /// <summary>White square; 1 world unit wide.</summary>
        public static Sprite Square
        {
            get
            {
                if (square == null)
                {
                    var t = new Texture2D(4, 4, TextureFormat.RGBA32, false);
                    var px = new Color32[16];
                    for (int i = 0; i < 16; i++) px[i] = new Color32(255, 255, 255, 255);
                    t.SetPixels32(px); t.Apply();
                    square = Sprite.Create(t, new Rect(0, 0, 4, 4), new Vector2(0.5f, 0.5f), 4f);
                }
                return square;
            }
        }

        /// <summary>The default sprite material, for LineRenderers.</summary>
        public static Material SpriteMaterial
        {
            get
            {
                if (spriteMat == null)
                {
                    var go = new GameObject("tmp");
                    var sr = go.AddComponent<SpriteRenderer>();
                    spriteMat = sr.sharedMaterial;
                    Object.Destroy(go);
                }
                return spriteMat;
            }
        }

        static Sprite MakeRounded()
        {
            const int s = 64; const float r = 24f;
            var t = new Texture2D(s, s, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear };
            var px = new Color32[s * s];
            for (int y = 0; y < s; y++)
                for (int x = 0; x < s; x++)
                {
                    float fx = x + 0.5f, fy = y + 0.5f;
                    float dx = Mathf.Max(0f, Mathf.Max(r - fx, fx - (s - r)));
                    float dy = Mathf.Max(0f, Mathf.Max(r - fy, fy - (s - r)));
                    float d = Mathf.Sqrt(dx * dx + dy * dy);
                    float a = Mathf.Clamp01(r - d + 0.5f);
                    px[y * s + x] = new Color32(255, 255, 255, (byte)(a * 255));
                }
            t.SetPixels32(px); t.Apply();
            return Sprite.Create(t, new Rect(0, 0, s, s), new Vector2(0.5f, 0.5f), 100f, 0, SpriteMeshType.FullRect, new Vector4(r, r, r, r));
        }

        static Sprite MakeCircle(int s)
        {
            var t = new Texture2D(s, s, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear };
            var px = new Color32[s * s];
            float c = s * 0.5f, R = c - 1f;
            for (int y = 0; y < s; y++)
                for (int x = 0; x < s; x++)
                {
                    float d = Vector2.Distance(new Vector2(x + 0.5f, y + 0.5f), new Vector2(c, c));
                    float a = Mathf.Clamp01(R - d + 0.5f);
                    px[y * s + x] = new Color32(255, 255, 255, (byte)(a * 255));
                }
            t.SetPixels32(px); t.Apply();
            return Sprite.Create(t, new Rect(0, 0, s, s), new Vector2(0.5f, 0.5f), s);
        }

        // ---------- canvas & layout ----------

        public static Canvas MakeCanvas(string name, int order)
        {
            var go = new GameObject(name, typeof(RectTransform), typeof(Canvas), typeof(CanvasScaler), typeof(GraphicRaycaster));
            var c = go.GetComponent<Canvas>();
            c.renderMode = RenderMode.ScreenSpaceOverlay;
            c.sortingOrder = order;
            go.AddComponent<AdaptiveScaler>();
            ConfigureScaler(go.GetComponent<CanvasScaler>());
            EnsureEventSystem();
            return c;
        }

        // Phones in portrait get a narrow 760-wide canvas so text stays readable; small landscape
        // screens get 1280×720; desktops 1920×1080. Layouts read CanvasSize() and reflow.
        public static void ConfigureScaler(CanvasScaler cs)
        {
            cs.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            Vector2 r; float match;
            Reference(out r, out match);
            cs.referenceResolution = r;
            cs.matchWidthOrHeight = match;
        }

        static void Reference(out Vector2 r, out float match)
        {
            if (Screen.height > Screen.width) { r = new Vector2(760, 1350); match = 0f; }
            else if (Screen.height < 700) { r = new Vector2(1280, 720); match = 0.5f; }
            else { r = new Vector2(1920, 1080); match = 0.5f; }
        }

        /// <summary>Size of a full-screen canvas in reference units for the current screen.</summary>
        public static Vector2 CanvasSize()
        {
            Vector2 r; float match;
            Reference(out r, out match);
            float sw = Mathf.Max(1, Screen.width), sh = Mathf.Max(1, Screen.height);
            float logW = Mathf.Log(sw / r.x, 2), logH = Mathf.Log(sh / r.y, 2);
            float scale = Mathf.Pow(2, Mathf.Lerp(logW, logH, match));
            return new Vector2(sw / scale, sh / scale);
        }

        public static bool Portrait { get { return Screen.height > Screen.width; } }

        public static void EnsureEventSystem()
        {
            if (Object.FindObjectOfType<EventSystem>() != null) return;
            var es = new GameObject("EventSystem", typeof(EventSystem), typeof(StandaloneInputModule));
            Object.DontDestroyOnLoad(es);
        }

        public static RectTransform Node(Transform parent, string name)
        {
            var go = new GameObject(name, typeof(RectTransform));
            go.transform.SetParent(parent, false);
            return (RectTransform)go.transform;
        }

        /// <summary>Top-left anchored placement: x right, y down, in reference pixels.</summary>
        public static RectTransform Place(this RectTransform rt, float x, float y, float w, float h)
        {
            rt.anchorMin = rt.anchorMax = new Vector2(0, 1);
            rt.pivot = new Vector2(0, 1);
            rt.anchoredPosition = new Vector2(x, -y);
            rt.sizeDelta = new Vector2(w, h);
            return rt;
        }

        /// <summary>Top-right anchored placement; right = distance from the right edge.</summary>
        public static RectTransform PlaceTR(this RectTransform rt, float right, float y, float w, float h)
        {
            rt.anchorMin = rt.anchorMax = new Vector2(1, 1);
            rt.pivot = new Vector2(1, 1);
            rt.anchoredPosition = new Vector2(-right, -y);
            rt.sizeDelta = new Vector2(w, h);
            return rt;
        }

        public static RectTransform PlaceBL(this RectTransform rt, float x, float bottom, float w, float h)
        {
            rt.anchorMin = rt.anchorMax = new Vector2(0, 0);
            rt.pivot = new Vector2(0, 0);
            rt.anchoredPosition = new Vector2(x, bottom);
            rt.sizeDelta = new Vector2(w, h);
            return rt;
        }

        public static RectTransform PlaceBR(this RectTransform rt, float right, float bottom, float w, float h)
        {
            rt.anchorMin = rt.anchorMax = new Vector2(1, 0);
            rt.pivot = new Vector2(1, 0);
            rt.anchoredPosition = new Vector2(-right, bottom);
            rt.sizeDelta = new Vector2(w, h);
            return rt;
        }

        /// <summary>Centre-anchored placement.</summary>
        public static RectTransform PlaceC(this RectTransform rt, float x, float y, float w, float h)
        {
            rt.anchorMin = rt.anchorMax = rt.pivot = new Vector2(0.5f, 0.5f);
            rt.anchoredPosition = new Vector2(x, y);
            rt.sizeDelta = new Vector2(w, h);
            return rt;
        }

        public static RectTransform Stretch(this RectTransform rt)
        {
            rt.anchorMin = Vector2.zero; rt.anchorMax = Vector2.one;
            rt.pivot = new Vector2(0.5f, 0.5f);
            rt.offsetMin = Vector2.zero; rt.offsetMax = Vector2.zero;
            return rt;
        }

        // ---------- widgets ----------

        public static Image Box(Transform parent, Color color, float radius = 0f, string name = "Box")
        {
            var rt = Node(parent, name);
            var img = rt.gameObject.AddComponent<Image>();
            img.color = color;
            img.raycastTarget = false;
            if (radius > 0f)
            {
                img.sprite = Rounded;
                img.type = Image.Type.Sliced;
                img.pixelsPerUnitMultiplier = 24f / radius;
                if (radius >= 500f) rt.gameObject.AddComponent<Pill>();
            }
            return img;
        }

        /// <summary>Rounded box with a 1px border, returns the inner fill.</summary>
        public static Image BorderBox(Transform parent, Color fill, Color border, float radius, float x, float y, float w, float h, string name = "Card")
        {
            var outer = Box(parent, border, radius, name);
            outer.rectTransform.Place(x, y, w, h);
            var inner = Box(outer.transform, fill, Mathf.Max(1f, radius - 1f), "Fill");
            inner.rectTransform.Stretch();
            inner.rectTransform.offsetMin = new Vector2(1.5f, 1.5f);
            inner.rectTransform.offsetMax = new Vector2(-1.5f, -1.5f);
            return inner;
        }

        public static Image Dot(Transform parent, Color color, string name = "Dot")
        {
            var rt = Node(parent, name);
            var img = rt.gameObject.AddComponent<Image>();
            img.sprite = Circle;
            img.color = color;
            img.raycastTarget = false;
            return img;
        }

        public static Text Label(Transform parent, string text, int size, Color color, FontStyle style = FontStyle.Normal, TextAnchor anchor = TextAnchor.UpperLeft)
        {
            var rt = Node(parent, "Text");
            var t = rt.gameObject.AddComponent<Text>();
            t.font = Font;
            t.text = text;
            t.fontSize = size;
            t.color = color;
            t.fontStyle = style;
            t.alignment = anchor;
            t.horizontalOverflow = HorizontalWrapMode.Wrap;
            t.verticalOverflow = VerticalWrapMode.Overflow;
            t.supportRichText = true;
            t.raycastTarget = false;
            return t;
        }

        public static Button Btn(Transform parent, string text, Color bg, Color fg, int size, UnityAction onClick, float radius = 999f, Color? border = null)
        {
            Image img;
            if (border.HasValue)
            {
                img = Box(parent, border.Value, radius, "Button");
                var fill = Box(img.transform, bg, radius, "Fill");
                fill.rectTransform.Stretch();
                fill.rectTransform.offsetMin = new Vector2(1.5f, 1.5f);
                fill.rectTransform.offsetMax = new Vector2(-1.5f, -1.5f);
            }
            else img = Box(parent, bg, radius, "Button");
            img.raycastTarget = true;
            var b = img.gameObject.AddComponent<Button>();
            b.targetGraphic = img;
            var cb = b.colors;
            cb.highlightedColor = new Color(0.9f, 0.9f, 0.9f, 1f);
            cb.pressedColor = new Color(0.75f, 0.75f, 0.75f, 1f);
            b.colors = cb;
            if (onClick != null) b.onClick.AddListener(onClick);
            var t = Label(img.transform, text, size, fg, FontStyle.Bold, TextAnchor.MiddleCenter);
            t.rectTransform.Stretch();
            return b;
        }

        public static RectTransform Rt(this Component c) { return (RectTransform)c.transform; }
    }
}

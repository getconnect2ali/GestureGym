using UnityEngine;
using UnityEngine.UI;

namespace GestureGym
{
    /// <summary>Procedural sprites and small helpers for game feel (no art assets needed).</summary>
    public static class Juice
    {
        static Sprite star, vignette;

        /// <summary>Five-point star, anti-aliased, 1 world unit wide.</summary>
        public static Sprite Star
        {
            get
            {
                if (star != null) return star;
                const int s = 128;
                var t = new Texture2D(s, s, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear };
                var px = new Color32[s * s];
                var poly = new Vector2[10];
                for (int i = 0; i < 10; i++)
                {
                    float a = Mathf.PI / 2f + i * Mathf.PI / 5f;
                    float r = (i % 2 == 0 ? 0.48f : 0.2f) * s;
                    poly[i] = new Vector2(s * 0.5f + Mathf.Cos(a) * r, s * 0.47f + Mathf.Sin(a) * r);
                }
                for (int y = 0; y < s; y++)
                    for (int x = 0; x < s; x++)
                    {
                        // 4x supersampling for soft edges
                        int hit = 0;
                        for (int sy = 0; sy < 2; sy++)
                            for (int sx = 0; sx < 2; sx++)
                                if (Inside(poly, new Vector2(x + 0.25f + sx * 0.5f, y + 0.25f + sy * 0.5f))) hit++;
                        px[y * s + x] = new Color32(255, 255, 255, (byte)(hit * 255 / 4));
                    }
                t.SetPixels32(px); t.Apply();
                star = Sprite.Create(t, new Rect(0, 0, s, s), new Vector2(0.5f, 0.5f), s);
                return star;
            }
        }

        /// <summary>Transparent centre fading to opaque edges; stretch it over the screen.</summary>
        public static Sprite Vignette
        {
            get
            {
                if (vignette != null) return vignette;
                const int s = 128;
                var t = new Texture2D(s, s, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear };
                var px = new Color32[s * s];
                for (int y = 0; y < s; y++)
                    for (int x = 0; x < s; x++)
                    {
                        float dx = (x + 0.5f) / s * 2f - 1f, dy = (y + 0.5f) / s * 2f - 1f;
                        float d = Mathf.Sqrt(dx * dx + dy * dy) / 1.414f;
                        float a = Mathf.SmoothStep(0f, 1f, Mathf.InverseLerp(0.45f, 1f, d));
                        px[y * s + x] = new Color32(255, 255, 255, (byte)(a * 255));
                    }
                t.SetPixels32(px); t.Apply();
                vignette = Sprite.Create(t, new Rect(0, 0, s, s), new Vector2(0.5f, 0.5f), s);
                return vignette;
            }
        }

        static bool Inside(Vector2[] poly, Vector2 p)
        {
            bool c = false;
            for (int i = 0, j = poly.Length - 1; i < poly.Length; j = i++)
                if (((poly[i].y > p.y) != (poly[j].y > p.y)) &&
                    (p.x < (poly[j].x - poly[i].x) * (p.y - poly[i].y) / (poly[j].y - poly[i].y) + poly[i].x)) c = !c;
            return c;
        }

        /// <summary>Dark outline so popup text reads on any background.</summary>
        public static Text Outlined(Text t, float dist = 2f)
        {
            var o = t.gameObject.AddComponent<Outline>();
            o.effectColor = new Color(0, 0, 0, 0.65f);
            o.effectDistance = new Vector2(dist, -dist);
            return t;
        }

        public static float EaseOutBack(float k)
        {
            const float c1 = 1.70158f, c3 = c1 + 1f;
            k = Mathf.Clamp01(k) - 1f;
            return 1f + c3 * k * k * k + c1 * k * k;
        }

        /// <summary>Major pentatonic ladder for combo notes.</summary>
        public static readonly float[] Ladder = { 523.3f, 587.3f, 659.3f, 784f, 880f, 1046.5f, 1174.7f, 1318.5f, 1568f, 1760f };
    }
}

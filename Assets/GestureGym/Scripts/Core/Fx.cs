using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

namespace GestureGym
{
    /// <summary>Lightweight burst particles (world sprites and UI images), no ParticleSystem needed.</summary>
    public class Fx : MonoBehaviour
    {
        class P { public Transform t; public SpriteRenderer sr; public Vector2 v; public float life, max, size; public bool ring; }
        class U { public RectTransform rt; public Image img; public Vector2 v; public float life, max, size; public bool ring; }
        readonly List<P> ps = new List<P>();
        readonly List<U> us = new List<U>();

        /// <summary>World-space burst: droplets flying out plus a shockwave ring.</summary>
        public void Burst(Transform parent, Vector2 pos, Color c, int n = 18, float speed = 6f, float size = 0.22f, bool ring = true)
        {
            for (int i = 0; i < n; i++)
            {
                float a = Random.value * Mathf.PI * 2f, sp = speed * Random.Range(0.35f, 1f);
                var go = new GameObject("Spark");
                go.transform.SetParent(parent, false);
                go.transform.localPosition = pos;
                var sr = go.AddComponent<SpriteRenderer>();
                sr.sprite = UIKit.Circle; sr.sortingOrder = 70;
                sr.color = Color.Lerp(c, Color.white, Random.value * 0.35f);
                float s = size * Random.Range(0.5f, 1.4f);
                go.transform.localScale = Vector3.one * s;
                ps.Add(new P { t = go.transform, sr = sr, v = new Vector2(Mathf.Cos(a), Mathf.Sin(a)) * sp, life = 0f, max = Random.Range(0.45f, 0.85f), size = s });
            }
            if (ring)
            {
                var go = new GameObject("Shock");
                go.transform.SetParent(parent, false);
                go.transform.localPosition = pos;
                var sr = go.AddComponent<SpriteRenderer>();
                sr.sprite = UIKit.Ring; sr.sortingOrder = 69; sr.color = c;
                ps.Add(new P { t = go.transform, sr = sr, life = 0f, max = 0.35f, size = speed * 0.4f, ring = true });
            }
        }

        /// <summary>UI burst on a centre-anchored layer; pos is the anchored position from the centre.</summary>
        public void UIBurst(RectTransform layer, Vector2 pos, Color c, int n = 20, float speed = 650f, float size = 16f, bool ring = true)
        {
            for (int i = 0; i < n; i++)
            {
                float a = Random.value * Mathf.PI * 2f, sp = speed * Random.Range(0.35f, 1f);
                var img = UIKit.Dot(layer, Color.Lerp(c, Color.white, Random.value * 0.35f), "Spark");
                float s = size * Random.Range(0.5f, 1.4f);
                img.rectTransform.PlaceC(pos.x, pos.y, s, s);
                us.Add(new U { rt = img.rectTransform, img = img, v = new Vector2(Mathf.Cos(a), Mathf.Sin(a)) * sp, max = Random.Range(0.45f, 0.85f), size = s });
            }
            if (ring)
            {
                var r = UIKit.Node(layer, "Shock").PlaceC(pos.x, pos.y, 10, 10);
                var img = r.gameObject.AddComponent<Image>();
                img.sprite = UIKit.Ring; img.color = c; img.raycastTarget = false;
                us.Add(new U { rt = r, img = img, max = 0.35f, size = speed * 0.45f, ring = true });
            }
        }

        void Update()
        {
            float dt = Time.unscaledDeltaTime;
            for (int i = ps.Count - 1; i >= 0; i--)
            {
                var p = ps[i];
                if (p.t == null) { ps.RemoveAt(i); continue; }
                p.life += dt;
                float k = Mathf.Clamp01(p.life / p.max);
                if (p.ring) p.t.localScale = Vector3.one * Mathf.Lerp(0.2f, p.size, 1f - (1f - k) * (1f - k));
                else
                {
                    p.v.y -= 7f * dt; p.v *= 1f - dt * 1.5f;
                    p.t.localPosition += (Vector3)(p.v * dt);
                    p.t.localScale = Vector3.one * p.size * (1f - k * 0.7f);
                }
                p.sr.color = UIKit.A(p.sr.color, 1f - k);
                if (k >= 1f) { Destroy(p.t.gameObject); ps.RemoveAt(i); }
            }
            for (int i = us.Count - 1; i >= 0; i--)
            {
                var u = us[i];
                if (u.rt == null) { us.RemoveAt(i); continue; }
                u.life += dt;
                float k = Mathf.Clamp01(u.life / u.max);
                if (u.ring) u.rt.sizeDelta = Vector2.one * Mathf.Lerp(20f, u.size, 1f - (1f - k) * (1f - k));
                else
                {
                    u.v.y -= 900f * dt; u.v *= 1f - dt * 1.5f;
                    u.rt.anchoredPosition += u.v * dt;
                    u.rt.sizeDelta = Vector2.one * u.size * (1f - k * 0.7f);
                }
                u.img.color = UIKit.A(u.img.color, 1f - k);
                if (k >= 1f) { Destroy(u.rt.gameObject); us.RemoveAt(i); }
            }
        }
    }
}

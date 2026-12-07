using System;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace GestureGym
{
    /// <summary>iOS-style on/off switch drawn with UIKit shapes.</summary>
    public class ToggleSwitch : MonoBehaviour, IPointerClickHandler
    {
        Image track; RectTransform knob;
        bool value; Action<bool> onChange; Color on;

        public static ToggleSwitch Create(Transform parent, bool value, Color on, Action<bool> onChange)
        {
            var bg = UIKit.Box(parent, UIKit.Line2, 999, "Switch");
            bg.raycastTarget = true;
            var t = bg.gameObject.AddComponent<ToggleSwitch>();
            t.track = bg; t.on = on; t.onChange = onChange;
            var k = UIKit.Dot(bg.transform, UIKit.Text, "Knob");
            t.knob = k.rectTransform;
            t.knob.anchorMin = t.knob.anchorMax = new Vector2(0, 0.5f);
            t.knob.pivot = new Vector2(0, 0.5f);
            t.Set(value, false);
            return t;
        }

        public void Set(bool v, bool notify)
        {
            value = v;
            track.color = v ? on : UIKit.Line2;
            var r = ((RectTransform)transform).rect;
            float h = r.height > 0 ? r.height : 40f, w = r.width > 0 ? r.width : 72f;
            knob.sizeDelta = Vector2.one * (h - 8f);
            knob.anchoredPosition = new Vector2(v ? w - h + 4f : 4f, 0);
            knob.GetComponent<Image>().color = v ? UIKit.Bg : UIKit.Text;
            if (notify && onChange != null) onChange(v);
        }

        void OnRectTransformDimensionsChange() { if (track != null) Set(value, false); }
        public void OnPointerClick(PointerEventData e) { Set(!value, true); App.I.Sfx.Tone(value ? 660 : 440, 0.05f, 0.2f); }
    }

    /// <summary>Rounded slider 0..1 with a draggable knob.</summary>
    public class SliderControl : MonoBehaviour, IPointerDownHandler, IDragHandler, IPointerUpHandler
    {
        Image fill; RectTransform knob;
        float value; Action<float> onChange; Action<float> onRelease;

        public static SliderControl Create(Transform parent, float value, Color color, Action<float> onChange, Action<float> onRelease = null)
        {
            var hit = UIKit.Node(parent, "Slider");
            var hitImg = hit.gameObject.AddComponent<Image>();
            hitImg.color = new Color(0, 0, 0, 0);
            var s = hit.gameObject.AddComponent<SliderControl>();
            var track = UIKit.Box(hit, UIKit.Line, 999, "Track");
            track.rectTransform.anchorMin = new Vector2(0, 0.5f); track.rectTransform.anchorMax = new Vector2(1, 0.5f);
            track.rectTransform.sizeDelta = new Vector2(0, 10); track.rectTransform.anchoredPosition = Vector2.zero;
            s.fill = UIKit.Box(track.transform, color, 999, "Fill");
            s.fill.rectTransform.anchorMin = Vector2.zero; s.fill.rectTransform.anchorMax = new Vector2(value, 1);
            s.fill.rectTransform.offsetMin = Vector2.zero; s.fill.rectTransform.offsetMax = Vector2.zero;
            var k = UIKit.Dot(hit, UIKit.Text, "Knob");
            s.knob = k.rectTransform;
            s.knob.sizeDelta = Vector2.one * 30f;
            s.knob.anchorMin = s.knob.anchorMax = new Vector2(value, 0.5f);
            s.knob.anchoredPosition = Vector2.zero;
            s.onChange = onChange; s.onRelease = onRelease;
            s.value = value;
            return s;
        }

        void SetFrom(PointerEventData e)
        {
            Vector2 local;
            var rt = (RectTransform)transform;
            if (!RectTransformUtility.ScreenPointToLocalPointInRectangle(rt, e.position, e.pressEventCamera, out local)) return;
            float v = Mathf.Clamp01((local.x - rt.rect.xMin) / Mathf.Max(1f, rt.rect.width));
            value = Mathf.Round(v * 20f) / 20f;
            fill.rectTransform.anchorMax = new Vector2(value, 1);
            knob.anchorMin = knob.anchorMax = new Vector2(value, 0.5f);
            if (onChange != null) onChange(value);
        }

        public void OnPointerDown(PointerEventData e) { SetFrom(e); }
        public void OnDrag(PointerEventData e) { SetFrom(e); }
        public void OnPointerUp(PointerEventData e) { if (onRelease != null) onRelease(value); }
    }

    /// <summary>Lightweight selectable chip used for professions, lengths and filters.</summary>
    public class Chip
    {
        public Button Button; public Image Fill; public Text Label; Color accent;

        public static Chip Create(Transform parent, string text, Color accent, Action onClick, int size = 18)
        {
            var c = new Chip { accent = accent };
            c.Button = UIKit.Btn(parent, text, UIKit.Bg, UIKit.Text, size, () => onClick(), 999, UIKit.Line2);
            c.Fill = c.Button.transform.Find("Fill").GetComponent<Image>();
            c.Label = c.Button.GetComponentInChildren<Text>();
            return c;
        }

        public void Select(bool on)
        {
            Fill.color = on ? accent : UIKit.Bg;
            Label.color = on ? UIKit.Bg : UIKit.Text;
        }

        public static float WidthFor(string text, int size) { return text.Length * size * 0.56f + 44f; }
    }

    /// <summary>Easy · Medium · Hard · Expert chips. Returns the row's width.</summary>
    public static class DifficultyChips
    {
        public static float Build(Transform parent, float x, float y, int size, float h, Action changed)
        {
            var chips = new System.Collections.Generic.List<Chip>();
            float cx = x;
            for (int i = 0; i < Difficulty.Names.Length; i++)
            {
                int k = i;
                float w = Chip.WidthFor(Difficulty.Names[i], size);
                Chip c = null;
                c = Chip.Create(parent, Difficulty.Names[i], Difficulty.Colors[i], () =>
                {
                    Settings.DifficultyLevel = k;
                    for (int j = 0; j < chips.Count; j++) chips[j].Select(j == k);
                    App.I.Sfx.Tone(440f + k * 110f, 0.07f, 0.2f);
                    Backend.Track("difficulty_set", Backend.Props("level", Difficulty.Names[k]));
                    if (changed != null) changed();
                }, size);
                c.Button.Rt().Place(cx, y, w, h);
                c.Select(i == Difficulty.Level);
                chips.Add(c);
                cx += w + 8;
            }
            return cx - 8 - x;
        }
    }
}

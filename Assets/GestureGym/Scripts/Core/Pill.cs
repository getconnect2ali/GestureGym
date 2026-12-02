using UnityEngine;
using UnityEngine.UI;

namespace GestureGym
{
    /// <summary>Keeps a sliced rounded Image fully rounded (radius = half its short side) as it resizes.</summary>
    [RequireComponent(typeof(Image))]
    public class Pill : MonoBehaviour
    {
        void OnEnable() { Apply(); }
        void OnRectTransformDimensionsChange() { Apply(); }
        void Apply()
        {
            var img = GetComponent<Image>();
            var r = ((RectTransform)transform).rect;
            float rad = Mathf.Min(r.height, r.width) * 0.5f;
            if (img != null && rad > 0.5f) img.pixelsPerUnitMultiplier = 24f / rad;
        }
    }

    /// <summary>Re-picks the canvas reference resolution when the window or phone orientation changes.</summary>
    [RequireComponent(typeof(CanvasScaler))]
    public class AdaptiveScaler : MonoBehaviour
    {
        int w, h;
        void Update()
        {
            if (Screen.width == w && Screen.height == h) return;
            w = Screen.width; h = Screen.height;
            UIKit.ConfigureScaler(GetComponent<CanvasScaler>());
        }
    }
}

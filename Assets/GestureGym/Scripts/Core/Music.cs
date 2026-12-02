using System.Collections;
using UnityEngine;

namespace GestureGym
{
    /// <summary>
    /// Soft ambient background music, synthesised at start-up so the build needs no audio files.
    /// Slow warm pad chords (~60 BPM feel), a quiet bass and sparse pentatonic bells, in a seamless 64-second loop.
    /// Volume follows Settings.MusicVolume; it dips a little during arcade games and sits fuller in Unwind.
    /// </summary>
    public class Music : MonoBehaviour
    {
        const int Rate = 22050;
        const float LoopSeconds = 64f;
        AudioSource src;
        float duck = 1f, duckTarget = 1f;
        public bool Ready { get; private set; }

        // A gentle loop: Fmaj9 → Am7 → Dm9 → Cmaj7(add9) → Bbmaj7 → Fmaj7/A → Gm9 → Csus2. 8 s each.
        static readonly float[][] Chords =
        {
            new[] { 41f, 57f, 60f, 64f, 67f },   // F  A  C  E  G
            new[] { 45f, 57f, 60f, 64f, 67f },   // A  A  C  E  G
            new[] { 38f, 57f, 60f, 64f, 65f },   // D  A  C  E  F
            new[] { 36f, 55f, 59f, 62f, 64f },   // C  G  B  D  E
            new[] { 34f, 57f, 58f, 62f, 65f },   // Bb A  Bb D  F
            new[] { 33f, 57f, 60f, 64f, 65f },   // A  A  C  E  F
            new[] { 43f, 55f, 58f, 62f, 65f },   // G  G  Bb D  F
            new[] { 36f, 55f, 60f, 62f, 67f },   // C  G  C  D  G
        };
        // F major pentatonic, upper octave, for the bells
        static readonly float[] Bells = { 72f, 74f, 77f, 79f, 81f, 84f, 86f };

        static float Hz(float midi) { return 440f * Mathf.Pow(2f, (midi - 69f) / 12f); }

        void Awake()
        {
            src = gameObject.AddComponent<AudioSource>();
            src.loop = true; src.playOnAwake = false; src.volume = 0f; src.priority = 0;
        }

        IEnumerator Start()
        {
            int n = (int)(Rate * LoopSeconds);
            var buf = new float[n];
            // sine table: much cheaper than Mathf.Sin in WebAssembly
            const int TN = 4096;
            var sine = new float[TN];
            for (int i = 0; i < TN; i++) sine[i] = Mathf.Sin(2f * Mathf.PI * i / TN);

            float chordLen = LoopSeconds / Chords.Length;
            int budget = 0;
            for (int c = 0; c < Chords.Length; c++)
            {
                // each chord swells in over 3 s and fades over 5 s, overlapping its neighbours; indices wrap so the loop is seamless
                float start = c * chordLen - 2.5f, len = chordLen + 5f;
                int s0 = Mathf.RoundToInt(start * Rate), sl = Mathf.RoundToInt(len * Rate);
                var notes = Chords[c];
                for (int v = 0; v < notes.Length; v++)
                {
                    bool bass = v == 0;
                    float f = Hz(notes[v]);
                    float amp = bass ? 0.22f : 0.085f;
                    // three slightly detuned partials give a soft chorus
                    for (int d = 0; d < (bass ? 1 : 3); d++)
                    {
                        float fd = f * (d == 0 ? 1f : d == 1 ? 1.0021f : 0.9979f);
                        float step = fd * TN / Rate, ph = (v * 977 + d * 331) % TN;
                        float step2 = fd * 2f * TN / Rate, ph2 = ph;
                        for (int i = 0; i < sl; i++)
                        {
                            float t = i / (float)Rate;
                            float env = Mathf.Min(1f, t / 3f) * Mathf.Min(1f, (len - t) / 5f);
                            env = env * env * (3f - 2f * env);                 // smoothstep
                            float breathe = 0.85f + 0.15f * sine[(int)(t * 0.15f * TN + v * 600) % TN];
                            float sample = sine[(int)ph] + (bass ? 0f : 0.12f * sine[(int)ph2]);
                            int idx = (s0 + i) % n; if (idx < 0) idx += n;
                            buf[idx] += sample * amp * env * breathe;
                            ph += step; if (ph >= TN) ph -= TN;
                            ph2 += step2; if (ph2 >= TN) ph2 -= TN;
                        }
                        budget += sl;
                        if (budget > 400000) { budget = 0; yield return null; }
                    }
                }
            }

            // sparse bells: a few soft notes per chord, seeded so the loop is identical every time
            var rnd = new System.Random(11);
            for (int c = 0; c < Chords.Length; c++)
            {
                int count = 2 + rnd.Next(2);
                for (int b = 0; b < count; b++)
                {
                    float at = c * chordLen + 0.8f + (float)rnd.NextDouble() * (chordLen - 1.6f);
                    float f = Hz(Bells[rnd.Next(Bells.Length)]);
                    float dur = 4.5f, amp = 0.05f + (float)rnd.NextDouble() * 0.03f;
                    int s0 = Mathf.RoundToInt(at * Rate), sl = Mathf.RoundToInt(dur * Rate);
                    float step = f * TN / Rate, step2 = f * 3.01f * TN / Rate, ph = 0, ph2 = 0;
                    for (int i = 0; i < sl; i++)
                    {
                        float t = i / (float)Rate;
                        float env = Mathf.Min(1f, t * 40f) * Mathf.Exp(-t * 1.1f);
                        int idx = (s0 + i) % n;
                        buf[idx] += (sine[(int)ph] + 0.18f * sine[(int)ph2] * Mathf.Exp(-t * 3f)) * amp * env;
                        ph += step; if (ph >= TN) ph -= TN;
                        ph2 += step2; if (ph2 >= TN) ph2 -= TN;
                    }
                }
                yield return null;
            }

            // gentle one-pole low-pass (run twice round the loop so the wrap point is smooth), then normalise
            float y = 0f, a = 0.18f, peak = 0.001f;
            for (int pass = 0; pass < 2; pass++)
                for (int i = 0; i < n; i++) { y += a * (buf[i] - y); if (pass == 1) { buf[i] = y; peak = Mathf.Max(peak, Mathf.Abs(y)); } }
            float g = 0.8f / peak;
            for (int i = 0; i < n; i++) buf[i] *= g;
            yield return null;

            var clip = AudioClip.Create("ambient", n, 1, Rate, false);
            clip.SetData(buf, 0);
            src.clip = clip;
            src.Play();
            Ready = true;
        }

        /// <summary>1 = full (home, Unwind); lower values dip the music under game sounds.</summary>
        public void SetDuck(float v) { duckTarget = v; }

        void Update()
        {
            duck = Mathf.MoveTowards(duck, duckTarget, Time.unscaledDeltaTime * 0.5f);
            float target = Ready ? Settings.MusicVolume * 0.45f * duck : 0f;
            // slow fade-in the first time, quick follow afterwards
            src.volume = Mathf.MoveTowards(src.volume, target, Time.unscaledDeltaTime * (src.volume < target ? 0.12f : 0.6f));
        }
    }
}

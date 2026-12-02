using System;
using System.Collections.Generic;
using UnityEngine;

namespace GestureGym
{
    [Serializable] public class HandMsg { public float[] p; public float s = 1f; public int h = -1; }

    /// <summary>One tracking frame, sent from tracking.js as JSON. x is already mirrored (selfie view), y is top-down.</summary>
    [Serializable]
    public class FrameMsg
    {
        public float aspect = 1.333f;
        public int face, body;
        public float blinkL, blinkR, jaw, smile, brow, pucker;
        public float hx, hy, hs, yaw, pitch, roll, ex, ey;
        public float[] fp;
        public float[] fd;   // dense face outline for the home page avatar
        public float[] fm;   // full face mesh (478 points) for the home page dot avatar
        public float[] pose; // 33 × (x, y, visibility)
        public HandMsg[] hands;
    }

    public enum HandPose { None, Fist, Palm, Point, Peace, Three, Four, Rock, CallMe, ThumbsUp, Pinky, LShape, Other }

    public class Hand
    {
        /// <summary>Landmarks in viewport space (0..1, y up), mirrored, with reach gain applied.</summary>
        public readonly Vector2[] P = new Vector2[21];
        /// <summary>Landmarks in aspect-corrected camera space, for measuring.</summary>
        public readonly Vector2[] R = new Vector2[21];
        /// <summary>Finger extended: thumb, index, middle, ring, pinky.</summary>
        public readonly bool[] Ext = new bool[5];
        public bool Pinch;
        public HandPose Pose;
        public float Openness;
        public bool Synthetic;
        public bool Fresh;
        /// <summary>Handedness label from the tracker (0/1, -1 unknown) and its confidence.</summary>
        public int Side = -1;
        public float Score = 1f;
        /// <summary>Share of landmarks outside the camera frame (a half-visible hand is guessed, not seen).</summary>
        public float OutFrac;
        public Vector2 Tip { get { return P[8]; } }
        public Vector2 PinchPoint { get { return (P[4] + P[8]) * 0.5f; } }
        public Vector2 Palm { get { return P[9]; } }
    }

    /// <summary>
    /// Receives MediaPipe tracking from the browser and exposes it as simple values and events.
    /// Mouse and keyboard are always merged in, so everything is playable without a camera.
    /// Keys: Space eyes closed · 1 smile · 2/M mouth · 3 brows · 4 kiss · arrows lean/tilt head · L look away ·
    /// mouse = finger/gaze, left button = pinch · F fist · P palm · I point · Q W E R T fingers · H hide ·
    /// U shrug shoulders · Y arms up · O arms wide
    /// </summary>
    public class InputHub : MonoBehaviour
    {
        public static InputHub I;

        public string Status = "idle"; // idle | loading | running | error | nocamera
        public bool TrackingActive { get { return Status == "running" && Time.unscaledTime - lastFrame < 1f; } }

        // ---- face ----
        public bool FacePresent { get; private set; }
        public float BlinkL { get; private set; }
        public float BlinkR { get; private set; }
        public float Jaw { get; private set; }
        public float Smile { get; private set; }
        public float Brow { get; private set; }
        public float Pucker { get; private set; }
        public float Yaw { get; private set; }
        public float Pitch { get; private set; }
        public float Roll { get; private set; }
        /// <summary>Head tilt relative to the calibrated neutral, scaled by motion sensitivity (radians-ish).</summary>
        public float RollRel { get; private set; }
        public float HeadSize { get; private set; }
        public Vector2 Head { get; private set; }
        public Vector2 Gaze { get; private set; }
        public bool LookingAway { get; private set; }
        public Vector2[] FacePoints = new Vector2[0];
        /// <summary>Dense face outline (viewport, y up) for the home page avatar; see LiveAvatar.</summary>
        public Vector2[] FaceDense = new Vector2[0];
        /// <summary>Camera width / height.</summary>
        public float CamAspect = 1.333f;
        /// <summary>Full face mesh (viewport, y up; 478 points incl. irises) for the home page dot avatar.</summary>
        public Vector2[] FaceMesh = new Vector2[0];

        // raw values used by calibration
        public float RawBlink { get; private set; }
        public float RawYaw { get; private set; }
        public float RawPitch { get; private set; }
        public float RawRoll { get; private set; }
        public Vector2 RawEye { get; private set; }
        public Vector2 RawHead { get; private set; }

        // ---- body ----
        public bool BodyPresent { get; private set; }
        public readonly Vector2[] Body = new Vector2[33];   // viewport (y up), mirrored
        public readonly float[] BodyVis = new float[33];
        public float NeckRatio { get; private set; }        // nose-to-shoulder height / shoulder width
        public float Shrug { get; private set; }            // 0 relaxed … 1 shoulders up to ears
        public bool ArmsUp { get; private set; }
        public bool ArmsWide { get; private set; }

        // ---- calibration ----
        public bool Calibrated;
        public float BlinkThreshold = 0.45f;
        public Vector2 HeadNeutral = new Vector2(0.5f, 0.5f);
        public float HeadSizeNeutral = 0.22f;
        public float YawNeutral, PitchNeutral, RollNeutral;
        public Vector2 EyeNeutral;
        public float NeckNeutral = 0.75f;

        // ---- derived ----
        public bool EyesClosed { get; private set; }
        public float ClosedDuration { get; private set; }
        public float BlinkThresholdEffective { get { return Mathf.Clamp(BlinkThreshold * Mathf.Lerp(1.3f, 0.75f, Settings.BlinkSens), 0.15f, 0.85f); } }
        public bool MouthOpen { get { return Jaw > 0.35f; } }
        public Vector2 KeyHead;

        public event Action OnBlink, OnBrow, OnMouth, OnSmile;
        public event Action<HandPose> OnPose;

        public readonly List<Hand> Hands = new List<Hand>();
        public Hand Primary { get { return Hands.Count > 0 ? Hands[0] : null; } }
        public Hand RightHand { get { return Hands.Count > 0 ? Hands[0] : null; } }
        public Hand LeftHand { get { return Hands.Count > 1 ? Hands[1] : null; } }

        float lastFrame = -10f;
        FrameMsg pending;
        float tBlinkL, tBlinkR, tJaw, tSmile, tBrow, tPucker;
        readonly List<Hand> tracked = new List<Hand>();
        readonly Hand mouseHand = new Hand { Synthetic = true };
        float mouseActiveT = -10f;
        Vector3 lastMouse;
        bool prevBrow, prevMouth, prevSmile;
        HandPose stablePose = HandPose.None, candPose = HandPose.None;
        int candCount;
        Vector2 headFiltered = new Vector2(0.5f, 0.5f);
        bool tArmsUp, tArmsWide; float tShrug;
        readonly OneEuro2 gazeF = new OneEuro2(0.8f, 0.6f);
        readonly OneEuro2 headF = new OneEuro2(1.5f, 1.0f);
        const float Reach = 1.35f;

        float MotionGain { get { return Mathf.Lerp(0.6f, 1.7f, Settings.MotionSens); } }

        void Awake()
        {
            I = this;
            Head = new Vector2(0.5f, 0.5f);
            Gaze = new Vector2(0.5f, 0.5f);
            HeadSize = HeadSizeNeutral;
            Settings.LoadCalibration(this);
        }

        // ---------- called from JavaScript ----------
        public void OnFrame(string json)
        {
            try { pending = JsonUtility.FromJson<FrameMsg>(json); lastFrame = Time.unscaledTime; }
            catch (Exception e) { Debug.LogWarning("Bad tracking frame: " + e.Message); }
        }

        public void OnStatus(string s)
        {
            if (s != Status && (s == "running" || s == "error")) Backend.Track("camera", "{\"status\":\"" + s + "\"}");
            Status = s;
        }

        // ---------- per frame ----------
        void Update()
        {
            if (pending != null) { Apply(pending); pending = null; }
            if (!TrackingActive)
            {
                FacePresent = false; BodyPresent = false; tracked.Clear();
                tBlinkL = tBlinkR = tJaw = tSmile = tBrow = tPucker = 0f;
                tArmsUp = tArmsWide = false; tShrug = 0f;
            }

            float dt = Time.unscaledDeltaTime;

            // keyboard head lean / tilt
            Vector2 k = Vector2.zero;
            if (Input.GetKey(KeyCode.LeftArrow) || Input.GetKey(KeyCode.A)) k.x -= 1;
            if (Input.GetKey(KeyCode.RightArrow) || Input.GetKey(KeyCode.D)) k.x += 1;
            if (Input.GetKey(KeyCode.UpArrow)) k.y += 1;
            if (Input.GetKey(KeyCode.DownArrow)) k.y -= 1;
            if (k != Vector2.zero) KeyHead = Vector2.ClampMagnitude(KeyHead + k * dt * 0.9f, 0.4f);
            else KeyHead = Vector2.MoveTowards(KeyHead, Vector2.zero, dt * 0.6f);

            if (FacePresent)
            {
                Head = HeadNeutral + (headFiltered - HeadNeutral) * MotionGain;
                RollRel = (RawRoll - RollNeutral) * MotionGain;
                LookingAway = Mathf.Abs(RawYaw - YawNeutral) > 0.45f || Mathf.Abs(RawPitch - PitchNeutral) > 0.5f;
            }
            else
            {
                Head = HeadNeutral + KeyHead;
                Roll = RollNeutral + KeyHead.x * 0.8f;
                RollRel = KeyHead.x * 0.8f;
                Yaw = YawNeutral + KeyHead.x;
                HeadSize = HeadSizeNeutral;
                LookingAway = TrackingActive; // camera is on but can't see a face → you're looking away
                Vector3 m = Input.mousePosition;
                Gaze = new Vector2(Mathf.Clamp01(m.x / Mathf.Max(1, Screen.width)), Mathf.Clamp01(m.y / Mathf.Max(1, Screen.height)));
            }
            if (Input.GetKey(KeyCode.L)) LookingAway = true;

            // merge expressions with keys
            BlinkL = tBlinkL; BlinkR = tBlinkR;
            Smile = Mathf.Max(tSmile, Input.GetKey(KeyCode.Alpha1) ? 1f : 0f);
            Jaw = Mathf.Max(tJaw, (Input.GetKey(KeyCode.Alpha2) || Input.GetKey(KeyCode.M)) ? 1f : 0f);
            Brow = Mathf.Max(tBrow, Input.GetKey(KeyCode.Alpha3) ? 1f : 0f);
            Pucker = Mathf.Max(tPucker, Input.GetKey(KeyCode.Alpha4) ? 1f : 0f);

            // body (merged with keys)
            Shrug = Mathf.Max(tShrug, Input.GetKey(KeyCode.U) ? 1f : 0f);
            ArmsUp = tArmsUp || Input.GetKey(KeyCode.Y);
            ArmsWide = tArmsWide || Input.GetKey(KeyCode.O);

            // blink
            float thr = BlinkThresholdEffective;
            bool closed = Input.GetKey(KeyCode.Space) || (FacePresent && tBlinkL > thr && tBlinkR > thr);
            if (closed)
            {
                if (!EyesClosed) { EyesClosed = true; ClosedDuration = 0f; }
                else ClosedDuration += dt;
            }
            else
            {
                if (EyesClosed && ClosedDuration < 0.4f) Fire(OnBlink);
                EyesClosed = false; ClosedDuration = 0f;
            }

            // expression edges
            bool brow = Brow > (prevBrow ? 0.35f : 0.5f);
            if (brow && !prevBrow) Fire(OnBrow);
            prevBrow = brow;
            bool mouth = Jaw > (prevMouth ? 0.3f : 0.45f);
            if (mouth && !prevMouth) Fire(OnMouth);
            prevMouth = mouth;
            bool smile = Smile > (prevSmile ? 0.4f : 0.6f);
            if (smile && !prevSmile) Fire(OnSmile);
            prevSmile = smile;

            BuildHands();

            // stable pose events on the primary hand
            HandPose p = Primary != null ? Primary.Pose : HandPose.None;
            if (p == candPose) candCount++; else { candPose = p; candCount = 1; }
            if (candCount >= 3 && candPose != stablePose)
            {
                stablePose = candPose;
                if (stablePose != HandPose.None && stablePose != HandPose.Other && OnPose != null) OnPose(stablePose);
            }
        }

        static void Fire(Action a) { if (a != null) a(); }

        void Apply(FrameMsg m)
        {
            FacePresent = m.face == 1;
            float now = Time.unscaledTime;
            if (FacePresent)
            {
                tBlinkL = m.blinkL; tBlinkR = m.blinkR; tJaw = m.jaw; tSmile = m.smile; tBrow = m.brow; tPucker = m.pucker;
                RawBlink = Mathf.Min(m.blinkL, m.blinkR);
                RawYaw = m.yaw; RawPitch = m.pitch; RawRoll = m.roll; RawEye = new Vector2(m.ex, m.ey);
                Roll = m.roll; Yaw = m.yaw; Pitch = m.pitch; HeadSize = m.hs;
                RawHead = new Vector2(m.hx, 1f - m.hy);
                headFiltered = headF.Filter(RawHead, now);
                float g = Mathf.Lerp(0.6f, 1.7f, Settings.GazeSens);
                float gx = 0.5f + ((m.ex - EyeNeutral.x) * 0.35f + (m.yaw - YawNeutral) * 1.1f) * g;
                float gy = 0.5f - ((m.ey - EyeNeutral.y) * 0.35f + (m.pitch - PitchNeutral) * 1.6f) * g;
                Gaze = gazeF.Filter(new Vector2(Mathf.Clamp01(gx), Mathf.Clamp01(gy)), now);
                if (m.fp != null)
                {
                    int n = m.fp.Length / 2;
                    if (FacePoints.Length != n) FacePoints = new Vector2[n];
                    for (int i = 0; i < n; i++) FacePoints[i] = new Vector2(m.fp[i * 2], 1f - m.fp[i * 2 + 1]);
                }
                if (m.fd != null && m.fd.Length >= 2)
                {
                    int n = m.fd.Length / 2;
                    if (FaceDense.Length != n) FaceDense = new Vector2[n];
                    for (int i = 0; i < n; i++) FaceDense[i] = new Vector2(m.fd[i * 2], 1f - m.fd[i * 2 + 1]);
                }
                if (m.fm != null && m.fm.Length >= 2)
                {
                    int n = m.fm.Length / 2;
                    if (FaceMesh.Length != n) FaceMesh = new Vector2[n];
                    for (int i = 0; i < n; i++) FaceMesh[i] = new Vector2(m.fm[i * 2], 1f - m.fm[i * 2 + 1]);
                }
                else if (FaceMesh.Length > 0) FaceMesh = new Vector2[0];
            }
            else
            {
                tBlinkL = tBlinkR = tJaw = tSmile = tBrow = tPucker = 0f;
                FacePoints = new Vector2[0];
                FaceDense = new Vector2[0];
                FaceMesh = new Vector2[0];
                gazeF.Reset(); headF.Reset();
            }

            if (m.aspect > 0.1f) CamAspect = m.aspect;
            ApplyBody(m);

            // MediaPipe does not keep hands in a stable order, so match each new hand to the hand it was
            // last frame (same handedness label first, then nearest wrist). Smoothing by list position used to
            // blend the left hand into the right one whenever the order flipped (the "bent hand" glitch).
            int hc = m.hands != null ? m.hands.Length : 0;
            var prev = new List<Hand>(tracked);
            tracked.Clear();
            for (int h = 0; h < hc; h++)
            {
                var msg = m.hands[h];
                var src = msg != null ? msg.p : null;
                if (src == null || src.Length < 63) continue;
                Vector2 w = new Vector2(src[0] * m.aspect, src[1]);
                Hand hand = null; float best = 0.3f;
                for (int pass = 0; pass < 2 && hand == null; pass++)
                    foreach (var p in prev)
                    {
                        if (pass == 0 && (msg.h < 0 || p.Side != msg.h)) continue;
                        float d = Vector2.Distance(p.R[0], w);
                        if (d < best) { best = d; hand = p; }
                    }
                bool fresh = hand == null || best > 0.12f;   // new or teleported: snap instead of smoothing
                if (hand == null) hand = new Hand();
                prev.Remove(hand);
                hand.Side = msg.h; hand.Score = msg.s;
                int outside = 0;
                for (int i = 0; i < 21; i++)
                {
                    float x = src[i * 3], y = src[i * 3 + 1];
                    if (x < -0.02f || x > 1.02f || y < -0.02f || y > 1.02f) outside++;
                    hand.R[i] = new Vector2(x * m.aspect, y);
                    var vp = new Vector2(0.5f + (x - 0.5f) * Reach, 0.5f + ((1f - y) - 0.5f) * Reach);
                    hand.P[i] = fresh ? vp : Vector2.Lerp(hand.P[i], vp, 0.65f);
                }
                hand.OutFrac = outside / 21f;
                hand.Fresh = true;
                Measure(hand);
                tracked.Add(hand);
            }
            if (tracked.Count == 2 && tracked[0].P[0].x < tracked[1].P[0].x)
            {
                var t = tracked[0]; tracked[0] = tracked[1]; tracked[1] = t;
            }
        }

        void ApplyBody(FrameMsg m)
        {
            BodyPresent = m.body == 1 && m.pose != null && m.pose.Length >= 99;
            if (!BodyPresent) { tArmsUp = tArmsWide = false; tShrug = 0f; return; }
            for (int i = 0; i < 33; i++)
            {
                var vp = new Vector2(m.pose[i * 3], 1f - m.pose[i * 3 + 1]);
                Body[i] = Vector2.Lerp(Body[i], vp, 0.6f);
                BodyVis[i] = m.pose[i * 3 + 2];
            }
            float a = m.aspect;
            Vector2 sl = new Vector2(Body[11].x * a, Body[11].y), sr = new Vector2(Body[12].x * a, Body[12].y);
            Vector2 nose = new Vector2(Body[0].x * a, Body[0].y);
            Vector2 wl = new Vector2(Body[15].x * a, Body[15].y), wr = new Vector2(Body[16].x * a, Body[16].y);
            float sw = Mathf.Max(0.02f, Vector2.Distance(sl, sr));
            float shoulderY = (sl.y + sr.y) * 0.5f;
            bool shouldersSeen = BodyVis[11] > 0.5f && BodyVis[12] > 0.5f && BodyVis[0] > 0.5f;
            if (shouldersSeen)
            {
                NeckRatio = (nose.y - shoulderY) / sw;
                // relaxed posture is the highest neck ratio we've seen recently
                NeckNeutral = Mathf.Max(NeckNeutral - Time.unscaledDeltaTime * 0.01f, NeckRatio);
                float sens = Mathf.Lerp(0.26f, 0.12f, Settings.MotionSens);
                tShrug = Mathf.Clamp01((NeckNeutral - NeckRatio) / sens);
            }
            bool wristsSeen = BodyVis[15] > 0.5f && BodyVis[16] > 0.5f;
            tArmsUp = wristsSeen && wl.y > nose.y && wr.y > nose.y;
            tArmsWide = wristsSeen && Mathf.Abs(wl.x - wr.x) > sw * 2.2f
                        && Mathf.Abs(wl.y - shoulderY) < sw * 0.8f && Mathf.Abs(wr.y - shoulderY) < sw * 0.8f;
        }

        void Measure(Hand h)
        {
            var R = h.R;
            float palm = Vector2.Distance(R[0], R[9]) + 1e-4f;
            int[] tip = { 8, 12, 16, 20 }, pip = { 6, 10, 14, 18 };
            float open = 0f;
            for (int i = 0; i < 4; i++)
            {
                float dt = Vector2.Distance(R[tip[i]], R[0]);
                h.Ext[i + 1] = dt > Vector2.Distance(R[pip[i]], R[0]) * 1.15f;
                open += dt / palm;
            }
            h.Ext[0] = Vector2.Distance(R[4], R[5]) > palm * 0.6f && Vector2.Distance(R[4], R[0]) > Vector2.Distance(R[3], R[0]);
            float s = Mathf.Lerp(0.75f, 1.35f, Settings.PinchSens);
            float pd = Vector2.Distance(R[4], R[8]) / palm;
            h.Pinch = h.Pinch ? pd < 0.5f * s : pd < 0.3f * s;
            h.Openness = Mathf.Clamp01((open / 4f - 1.0f) / 0.9f);
            h.Pose = PoseOf(h.Ext);
        }

        public static HandPose PoseOf(bool[] e)
        {
            bool t = e[0], i = e[1], m = e[2], r = e[3], p = e[4];
            int n = (i ? 1 : 0) + (m ? 1 : 0) + (r ? 1 : 0) + (p ? 1 : 0);
            if (n == 0) return t ? HandPose.ThumbsUp : HandPose.Fist;
            if (i && m && r && p) return t ? HandPose.Palm : HandPose.Four;
            if (i && !m && !r && !p) return t ? HandPose.LShape : HandPose.Point;
            if (i && m && !r && !p) return HandPose.Peace;
            if (i && m && r && !p) return HandPose.Three;
            if (i && !m && !r && p) return HandPose.Rock;
            if (!i && !m && !r && p) return t ? HandPose.CallMe : HandPose.Pinky;
            return HandPose.Other;
        }

        void BuildHands()
        {
            Hands.Clear();
            Hands.AddRange(tracked);
            if (Hands.Count > 0) return;

            // synthetic mouse/keyboard hand
            Vector3 mp = Input.mousePosition;
            bool keys = Input.GetKey(KeyCode.Q) || Input.GetKey(KeyCode.W) || Input.GetKey(KeyCode.E) || Input.GetKey(KeyCode.R) || Input.GetKey(KeyCode.T)
                        || Input.GetKey(KeyCode.F) || Input.GetKey(KeyCode.P) || Input.GetKey(KeyCode.I);
            if ((mp - lastMouse).sqrMagnitude > 1f || Input.GetMouseButton(0) || keys) mouseActiveT = Time.unscaledTime;
            lastMouse = mp;
            if (Time.unscaledTime - mouseActiveT > 3f) return;

            var vp = new Vector2(Mathf.Clamp01(mp.x / Mathf.Max(1, Screen.width)), Mathf.Clamp01(mp.y / Mathf.Max(1, Screen.height)));
            for (int i = 0; i < 21; i++) mouseHand.P[i] = vp;
            mouseHand.Pinch = Input.GetMouseButton(0);
            mouseHand.Openness = mouseHand.Pinch ? 0f : 1f;
            bool any = false;
            KeyCode[] fk = { KeyCode.Q, KeyCode.W, KeyCode.E, KeyCode.R, KeyCode.T };
            for (int i = 0; i < 5; i++) { mouseHand.Ext[i] = Input.GetKey(fk[i]); any |= mouseHand.Ext[i]; }
            if (Input.GetKey(KeyCode.F)) { SetAll(mouseHand.Ext, false); mouseHand.Pose = HandPose.Fist; }
            else if (Input.GetKey(KeyCode.P)) { SetAll(mouseHand.Ext, true); mouseHand.Pose = HandPose.Palm; }
            else if (Input.GetKey(KeyCode.I)) { SetAll(mouseHand.Ext, false); mouseHand.Ext[1] = true; mouseHand.Pose = HandPose.Point; }
            else mouseHand.Pose = any ? PoseOf(mouseHand.Ext) : HandPose.None;
            Hands.Add(mouseHand);
        }

        static void SetAll(bool[] a, bool v) { for (int i = 0; i < a.Length; i++) a[i] = v; }
    }

    /// <summary>One Euro filter for 2D signals: smooth when still, responsive when moving.</summary>
    public class OneEuro2
    {
        readonly float minCut, beta, dCut = 1f;
        Vector2 x, dx; float t; bool init;
        public OneEuro2(float minCutoff, float beta) { minCut = minCutoff; this.beta = beta; }
        static float Alpha(float cutoff, float dt) { float tau = 1f / (2f * Mathf.PI * cutoff); return 1f / (1f + tau / dt); }
        public void Reset() { init = false; }
        public Vector2 Filter(Vector2 v, float now)
        {
            if (!init) { init = true; x = v; dx = Vector2.zero; t = now; return v; }
            float dt = Mathf.Max(1e-3f, now - t); t = now;
            Vector2 d = (v - x) / dt;
            dx = Vector2.Lerp(dx, d, Alpha(dCut, dt));
            float cut = minCut + beta * dx.magnitude;
            x = Vector2.Lerp(x, v, Alpha(cut, dt));
            return x;
        }
    }
}

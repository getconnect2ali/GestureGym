using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

namespace GestureGym
{
    /// <summary>Profile: name, headline stats, this week's activity, recent sessions, personal bests and leaderboards.</summary>
    public class ProfileScreen : MonoBehaviour
    {
        RectTransform col, boardBox;
        float W, y;
        bool narrow;
        int boardGame;
        int boardLevel = -1;   // leaderboard filter: -1 all levels, 0–3 one difficulty
        readonly List<Chip> levelChips = new List<Chip>();
        readonly List<Chip> gameChips = new List<Chip>();
        Text avatarLetter;

        public static GameObject Create(int focusGame = 0)
        {
            var go = new GameObject("Profile");
            var p = go.AddComponent<ProfileScreen>();
            p.boardGame = Mathf.Clamp(focusGame, 0, GameCatalog.All.Length - 1);
            p.Build();
            return go;
        }

        void Build()
        {
            var cs = UIKit.CanvasSize();
            W = Mathf.Min(1200f, cs.x - 48f);
            narrow = W < 800f;
            var canvas = UIKit.MakeCanvas("ProfileCanvas", 0);
            canvas.transform.SetParent(transform, false);
            var root = (RectTransform)canvas.transform;
            UIKit.Box(root, UIKit.Bg, 0, "Background").rectTransform.Stretch();

            var view = UIKit.Node(root, "Viewport").Stretch();
            view.gameObject.AddComponent<RectMask2D>();
            view.gameObject.AddComponent<Image>().color = new Color(0, 0, 0, 0);
            var content = UIKit.Node(view, "Content");
            content.anchorMin = new Vector2(0, 1); content.anchorMax = new Vector2(1, 1); content.pivot = new Vector2(0.5f, 1);
            var scroll = view.gameObject.AddComponent<ScrollRect>();
            scroll.content = content; scroll.viewport = view; scroll.horizontal = false;
            scroll.movementType = ScrollRect.MovementType.Clamped; scroll.scrollSensitivity = 60f;

            col = UIKit.Node(content, "Column");
            col.anchorMin = col.anchorMax = new Vector2(0.5f, 1); col.pivot = new Vector2(0.5f, 1);
            col.anchoredPosition = Vector2.zero;

            y = 32;
            Header();
            Identity();
            Stats();
            Week();
            Recent();
            Bests();
            Leaderboard();
            y += 60;
            col.sizeDelta = new Vector2(W, y);
            content.sizeDelta = new Vector2(0, y);
        }

        float Pad { get { return narrow ? 24 : 36; } }

        Transform Card(string title, string sub, float h, Color accent)
        {
            var c = UIKit.BorderBox(col, UIKit.Card, UIKit.Line, 28, 0, y, W, h, title);
            UIKit.Box(c.transform, accent, 999, "Accent").rectTransform.Place(Pad, 34, 10, 10);
            UIKit.Label(c.transform, title, 26, UIKit.Text, FontStyle.Bold).rectTransform.Place(Pad + 22, 22, W - Pad * 2, 34);
            if (sub != null) UIKit.Label(c.transform, sub, 16, UIKit.Muted).rectTransform.Place(Pad, 62, W - Pad * 2, 44);
            y += h + 24;
            return c.transform;
        }

        // ---------------------------------------------------------------- sections
        void Header()
        {
            UIKit.Btn(col, "<", UIKit.Card, UIKit.Text, 30, () => App.I.ShowMenu(), 16, UIKit.Line2).Rt().Place(0, y, 56, 56);
            UIKit.Label(col, "Your profile", narrow ? 40 : 52, UIKit.Text, FontStyle.Bold).rectTransform.Place(76, y - 2, 600, 64);
            UIKit.Btn(col, "Done", UIKit.Lime, UIKit.Bg, 18, () => App.I.ShowMenu()).Rt().Place(W - 120, y + 4, 120, 50);
            y += 96;
        }

        void Identity()
        {
            float h = narrow ? 270 : 170;
            var c = UIKit.BorderBox(col, UIKit.Card, UIKit.Line, 28, 0, y, W, h, "Identity").transform;
            var av = UIKit.Dot(c, UIKit.Lavender, "Avatar");
            av.rectTransform.Place(Pad, 36, 96, 96);
            avatarLetter = UIKit.Label(av.transform, "", 44, UIKit.Dusk, FontStyle.Bold, TextAnchor.MiddleCenter);
            avatarLetter.rectTransform.Stretch();
            Letter();

            float x = Pad + 120;
            UIKit.Label(c, "USERNAME", 13, UIKit.Muted, FontStyle.Bold).rectTransform.Place(x, 36, 400, 18);
            var user = NamePrompt.Username;
            float fw = Mathf.Min(420, W - x - Pad);
            UIKit.Label(c, string.IsNullOrEmpty(user) ? "Not created yet" : "@" + user, 26, string.IsNullOrEmpty(user) ? UIKit.Muted : UIKit.Text, FontStyle.Bold, TextAnchor.MiddleLeft)
                .rectTransform.Place(x, 60, fw - 150, 54);
            UIKit.Btn(c, string.IsNullOrEmpty(user) ? "Create" : "Edit", UIKit.Bg, UIKit.Lime, 17, () => NamePrompt.Show("profile", "Save username", () => App.I.ShowProfile(0)), 999, UIKit.Line2)
                .Rt().Place(x + fw - 120, 40, 120, 46);
            UIKit.Btn(c, "Login code", UIKit.Lime, UIKit.Bg, 17, () => AccountUI.Open("account", r => App.I.ShowProfile(0)), 999)
                .Rt().Place(x + fw - 140, 96, 140, 46);
            int first = Activity.All.Count > 0 ? 0 : -1;
            string since = first >= 0 ? "Active since " + Activity.All[0].Local.ToString("d MMM yyyy") : "No activity yet. Start a reset or a game.";
            string work = "Works as " + Routines.All[Settings.Profession].Name;
            var meta = UIKit.Label(c, since + "\n" + work, 16, UIKit.Soft);
            meta.rectTransform.Place(narrow ? Pad : x + 450, narrow ? 166 : 52, narrow ? W - Pad * 2 : W - x - 450 - Pad, 60);
            y += h + 24;
        }

        void Letter()
        {
            var n = Activity.DisplayName;
            avatarLetter.text = n.Length > 0 ? n.Substring(0, 1).ToUpper() : "?";
        }

        InputField NameField(Transform parent, string value)
        {
            var bg = UIKit.Box(parent, UIKit.Bg, 14, "NameField");
            bg.raycastTarget = true;
            var text = UIKit.Label(bg.transform, "", 22, UIKit.Text, FontStyle.Normal, TextAnchor.MiddleLeft);
            text.supportRichText = false;
            text.rectTransform.Stretch(); text.rectTransform.offsetMin = new Vector2(18, 0); text.rectTransform.offsetMax = new Vector2(-18, 0);
            var ph = UIKit.Label(bg.transform, "Add your name", 22, UIKit.Muted, FontStyle.Italic, TextAnchor.MiddleLeft);
            ph.rectTransform.Stretch(); ph.rectTransform.offsetMin = new Vector2(18, 0); ph.rectTransform.offsetMax = new Vector2(-18, 0);
            var f = bg.gameObject.AddComponent<InputField>();
            f.textComponent = text; f.placeholder = ph; f.targetGraphic = bg;
            f.characterLimit = 24; f.lineType = InputField.LineType.SingleLine;
            f.text = value;
            f.onEndEdit.AddListener(v => { Activity.PlayerName = v; Letter(); App.I.Sfx.Tone(523, 0.08f, 0.2f); });
            return f;
        }

        void Stats()
        {
            int samples;
            float drop = Activity.AvgDrop(out samples);
            string[] labels = { "Resets done", "Minutes active", "Avg. tension drop", "Day streak", "Games played" };
            string[] values =
            {
                Activity.Count("reset").ToString(),
                Mathf.RoundToInt(Activity.MinutesActive()).ToString(),
                samples > 0 ? (drop >= 0 ? "-" : "+") + Mathf.Abs(drop).ToString("0.0") : "–",
                Activity.Streak().ToString(),
                Activity.Count("game").ToString()
            };
            string[] notes = { "calm desk breaks", "resets + games", samples > 0 ? "levels, from " + samples + " check-ins" : "answer both check-ins", "days in a row", "arcade sessions" };
            Color[] cols = { UIKit.Calm, UIKit.Sky, UIKit.Lavender, UIKit.Coral, UIKit.Lime };
            int per = narrow ? 2 : 5;
            float gap = 16, tw = (W - gap * (per - 1)) / per, th = 150;
            for (int i = 0; i < 5; i++)
            {
                float x = (i % per) * (tw + gap), ty = y + (i / per) * (th + gap);
                var t = UIKit.BorderBox(col, UIKit.Card, UIKit.Line, 22, x, ty, tw, th, labels[i]).transform;
                UIKit.Label(t, labels[i].ToUpper(), 13, UIKit.Muted, FontStyle.Bold).rectTransform.Place(20, 20, tw - 40, 18);
                UIKit.Label(t, values[i], 48, cols[i], FontStyle.Bold).rectTransform.Place(20, 44, tw - 40, 60);
                UIKit.Label(t, notes[i], 14, UIKit.Muted).rectTransform.Place(20, 108, tw - 40, 30);
            }
            y += Mathf.Ceil(5f / per) * (th + gap) + 8;
        }

        void Week()
        {
            float h = 330;
            var c = Card("This week", "Minutes of resets and games per day.", h, UIKit.Calm);
            var w = Activity.Week();
            float max = 5f; foreach (var v in w) max = Mathf.Max(max, v);
            float areaX = Pad, areaW = W - Pad * 2, areaTop = 120, areaH = 150;
            float bw = areaW / 7f;
            var today = System.DateTime.Now.Date;
            for (int i = 0; i < 7; i++)
            {
                float bh = Mathf.Max(6f, areaH * (w[i] / max));
                var track = UIKit.Box(c, UIKit.Line, 12, "Track");
                track.rectTransform.Place(areaX + i * bw + bw * 0.25f, areaTop, bw * 0.5f, areaH);
                var bar = UIKit.Box(c, i == 6 ? UIKit.Calm : UIKit.A(UIKit.Calm, 0.6f), 12, "Bar");
                bar.rectTransform.Place(areaX + i * bw + bw * 0.25f, areaTop + areaH - bh, bw * 0.5f, bh);
                UIKit.Label(c, w[i] >= 1f ? Mathf.RoundToInt(w[i]) + "m" : "", 14, UIKit.Soft, FontStyle.Bold, TextAnchor.MiddleCenter).rectTransform.Place(areaX + i * bw, areaTop + areaH - bh - 24, bw, 20);
                string day = today.AddDays(i - 6).ToString("ddd");
                UIKit.Label(c, i == 6 ? "Today" : day, 14, i == 6 ? UIKit.Text : UIKit.Muted, FontStyle.Normal, TextAnchor.MiddleCenter).rectTransform.Place(areaX + i * bw, areaTop + areaH + 10, bw, 22);
            }
        }

        void Recent()
        {
            var items = Activity.All;
            int n = Mathf.Min(10, items.Count);
            float rowH = 64;
            float h = 110 + Mathf.Max(1, n) * rowH + 10;
            var c = Card("Recent activity", null, h, UIKit.Sky);
            if (n == 0)
            {
                UIKit.Label(c, "Nothing yet. Your resets and games will show up here.", 18, UIKit.Muted).rectTransform.Place(Pad, 80, W - Pad * 2, 30);
                return;
            }
            string[] tension = { "Calm", "Okay", "A bit tense", "Tense", "Very tense" };
            for (int i = 0; i < n; i++)
            {
                var e = items[items.Count - 1 - i];
                float ry = 76 + i * rowH;
                bool nightE = e.kind == "night", reset = e.kind == "reset" || nightE;
                Color col = nightE ? UIKit.Lavender : reset ? UIKit.Calm : GameCatalog.All[Mathf.Clamp(e.game, 0, 9)].Color;
                UIKit.Dot(c, UIKit.A(col, 0.2f)).rectTransform.Place(Pad, ry + 8, 40, 40);
                UIKit.Dot(c, col).rectTransform.Place(Pad + 13, ry + 21, 14, 14);
                string title = reset ? e.name + "  ·  " + e.minutes + " min" : e.name;
                string detail = reset
                    ? (e.before >= 0 && e.after >= 0 ? "Tension " + tension[e.before] + " → " + tension[e.after] : "Completed")
                    : "Score " + e.score;
                UIKit.Label(c, title, 19, UIKit.Text, FontStyle.Bold).rectTransform.Place(Pad + 58, ry + 6, W - Pad * 2 - 200, 26);
                UIKit.Label(c, detail, 15, UIKit.Muted).rectTransform.Place(Pad + 58, ry + 32, W - Pad * 2 - 200, 22);
                UIKit.Label(c, Activity.Ago(e), 15, UIKit.Muted, FontStyle.Normal, TextAnchor.UpperRight).rectTransform.Place(W - Pad - 140, ry + 10, 140, 22);
                if (i < n - 1) UIKit.Box(c, UIKit.Line, 0, "Rule").rectTransform.Place(Pad + 58, ry + rowH - 2, W - Pad * 2 - 58, 1);
            }
        }

        void Bests()
        {
            int per = narrow ? 2 : 5;
            float gap = 12, tw = (W - Pad * 2 - gap * (per - 1)) / per, th = 92;
            int rows = Mathf.CeilToInt(10f / per);
            float h = 110 + rows * (th + gap) + 10;
            var c = Card("Personal bests", "Your best score in each arcade game, on this device.", h, UIKit.Lime);
            for (int i = 0; i < 10; i++)
            {
                var g = GameCatalog.All[i];
                float x = Pad + (i % per) * (tw + gap), ty = 116 + (i / per) * (th + gap);
                var t = UIKit.BorderBox(c, UIKit.Bg, UIKit.Line, 18, x, ty, tw, th, g.Name).transform;
                UIKit.Label(t, g.Name, 15, UIKit.Muted, FontStyle.Bold).rectTransform.Place(16, 12, tw - 32, 20);
                int b = Activity.Best(i);
                UIKit.Label(t, b > 0 ? b.ToString() : "–", 32, g.Color, FontStyle.Bold).rectTransform.Place(16, 38, tw - 32, 44);
            }
        }

        void Leaderboard()
        {
            // game chips (flow), then the table
            float x = 0, rowY = 0, maxW = W - Pad * 2, chipH = 44, gap = 8;
            var widths = new float[10];
            for (int i = 0; i < 10; i++)
            {
                widths[i] = Chip.WidthFor(GameCatalog.All[i].Name, 15);
                if (x + widths[i] > maxW) { x = 0; rowY += chipH + gap; }
                x += widths[i] + gap;
            }
            float chipsH = rowY + chipH;
            float tableH = 11 * 50 + 20;
            float h = 110 + 64 + chipsH + 24 + tableH;
            var c = Card("Leaderboard", Backend.Enabled ? "Top players worldwide on all levels, or pick a difficulty. Your rows are highlighted." : "Global leaderboard is offline in this build, so here are your best runs on this device.", h, UIKit.Coral);
            // each difficulty has its own board
            UIKit.Label(c, "Difficulty", 16, UIKit.Muted, FontStyle.Bold, TextAnchor.MiddleLeft).rectTransform.Place(Pad, 112, 100, 44);
            float lx = Pad + 104;
            for (int i = -1; i < Difficulty.Names.Length; i++)
            {
                int k = i;
                string label = i < 0 ? "All" : Difficulty.Names[i];
                float lw = Chip.WidthFor(label, 15);
                var lc = Chip.Create(c, label, i < 0 ? UIKit.Text : Difficulty.Colors[i], () => SelectLevel(k), 15);
                lc.Button.Rt().Place(lx, 112, lw, 44);
                levelChips.Add(lc);
                lx += lw + 8;
            }
            for (int i = 0; i < levelChips.Count; i++) levelChips[i].Select(i - 1 == boardLevel);
            x = 0; rowY = 0;
            for (int i = 0; i < 10; i++)
            {
                int k = i;
                if (x + widths[i] > maxW) { x = 0; rowY += chipH + gap; }
                var chip = Chip.Create(c, GameCatalog.All[i].Name, GameCatalog.All[i].Color, () => SelectGame(k), 15);
                chip.Button.Rt().Place(Pad + x, 176 + rowY, widths[i], chipH);
                gameChips.Add(chip);
                x += widths[i] + gap;
            }
            boardBox = UIKit.Node(c, "Board").Place(Pad, 176 + chipsH + 24, W - Pad * 2, tableH);
            SelectGame(boardGame, false);
        }

        void SelectLevel(int level)
        {
            boardLevel = level;
            for (int i = 0; i < levelChips.Count; i++) levelChips[i].Select(i - 1 == level);
            App.I.Sfx.Tone(523, 0.06f, 0.2f);
            SelectGame(boardGame, false);
        }

        void SelectGame(int g, bool sound = true)
        {
            boardGame = g;
            for (int i = 0; i < gameChips.Count; i++) gameChips[i].Select(i == g);
            if (sound) App.I.Sfx.Tone(587, 0.06f, 0.2f);
            ClearBoard();
            if (Backend.Enabled)
            {
                Row(0, "", "Loading…", "", false);
                int asked = g, askedLevel = boardLevel;
                Backend.Top(g, rows =>
                {
                    if (this == null || boardBox == null || asked != boardGame || askedLevel != boardLevel) return;
                    ClearBoard();
                    if (rows == null) { Row(0, "", "Couldn't reach the leaderboard. Check your connection.", "", false); return; }
                    if (rows.Count == 0) { Row(0, "", "No " + (askedLevel < 0 ? "" : Difficulty.Names[askedLevel] + " ") + "scores yet. Be the first!", "", false); return; }
                    Header3();
                    for (int i = 0; i < rows.Count; i++)
                    {
                        // "All" mixes levels, so show which level each score was set on
                        string who = askedLevel < 0 ? rows[i].name + "  ·  " + Difficulty.Names[Mathf.Clamp(rows[i].difficulty, 0, 3)] : rows[i].name;
                        Row(i + 1, "#" + (i + 1), who, rows[i].score.ToString(), rows[i].player_id == Activity.PlayerId);
                    }
                }, boardLevel);
            }
            else
            {
                var mine = new List<ActivityEntry>();
                foreach (var e in Activity.All) if (e.kind == "game" && e.game == g) mine.Add(e);
                mine.Sort((a, b) => b.score.CompareTo(a.score));
                if (mine.Count == 0) { Row(0, "", "No runs yet. Play " + GameCatalog.All[g].Name + " to set a score.", "", false); return; }
                Header3();
                for (int i = 0; i < mine.Count && i < 10; i++)
                    Row(i + 1, "#" + (i + 1), Activity.DisplayName + "  ·  " + Activity.Ago(mine[i]), mine[i].score.ToString(), i == 0);
            }
        }

        void ClearBoard() { for (int i = boardBox.childCount - 1; i >= 0; i--) Destroy(boardBox.GetChild(i).gameObject); }

        void Header3()
        {
            float bw = boardBox.rect.width;
            UIKit.Label(boardBox, "RANK", 13, UIKit.Muted, FontStyle.Bold).rectTransform.Place(16, 0, 80, 20);
            UIKit.Label(boardBox, "PLAYER", 13, UIKit.Muted, FontStyle.Bold).rectTransform.Place(100, 0, 300, 20);
            UIKit.Label(boardBox, "SCORE", 13, UIKit.Muted, FontStyle.Bold, TextAnchor.UpperRight).rectTransform.Place(bw - 136, 0, 120, 20);
        }

        void Row(int i, string rank, string name, string score, bool me)
        {
            float bw = boardBox.rect.width, ry = i == 0 ? 8 : 26 + (i - 1) * 50;
            if (me) UIKit.Box(boardBox, UIKit.A(GameCatalog.All[boardGame].Color, 0.14f), 12, "Me").rectTransform.Place(0, ry, bw, 44);
            UIKit.Label(boardBox, rank, 20, i == 1 ? GameCatalog.All[boardGame].Color : UIKit.Soft, FontStyle.Bold, TextAnchor.MiddleLeft).rectTransform.Place(16, ry, 80, 44);
            UIKit.Label(boardBox, name, 19, me ? UIKit.Text : UIKit.Soft, me ? FontStyle.Bold : FontStyle.Normal, TextAnchor.MiddleLeft).rectTransform.Place(i == 0 ? 16 : 100, ry, bw - 260, 44);
            UIKit.Label(boardBox, score, 22, UIKit.Text, FontStyle.Bold, TextAnchor.MiddleRight).rectTransform.Place(bw - 156, ry, 140, 44);
        }
    }
}

// Gesture Gym analytics: PostHog, cookie-free. Players are named by their in-game player name.
// Set your project key in index.html (window.GG_ANALYTICS). Leave it empty to turn analytics off.
// No video or images are ever sent: only named events such as "game_over" with small numbers attached.
(function () {
  var cfg = window.GG_ANALYTICS || {};
  var optedOut = false;
  try { optedOut = localStorage.getItem("gg_stats_off") === "1"; } catch (e) {}
  var queue = [], who = null, ph = null, t0 = performance.now();
  var mobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));

  var GGA = window.GGA = {
    enabled: !!cfg.key && !optedOut,
    /** Send an event now, or queue it until PostHog has loaded. */
    track: function (name, props) {
      if (!GGA.enabled || !name) return;
      props = props || {};
      if (ph) ph.capture(name, props);
      else if (queue.length < 200) queue.push([name, props]);
    },
    /** Name this player in PostHog with the id and player name they chose in the game. */
    identify: function (id, props) {
      // share the player's id + name with the Gym Tracker page (same site), even when stats are off
      try { if (id) localStorage.setItem("gg_player", JSON.stringify({ id: id, name: (props && props.name) || "" })); } catch (e) {}
      if (!GGA.enabled || !id) return;
      if (ph) ph.identify(id, props || {});
      else who = [id, props || {}];
    },
    /** The in-game "Share usage stats" switch. Remembered for the next visit. */
    setEnabled: function (on) {
      try { localStorage.setItem("gg_stats_off", on ? "0" : "1"); } catch (e) {}
      GGA.enabled = !!cfg.key && on;
      if (ph) { if (on) ph.opt_in_capturing(); else ph.opt_out_capturing(); }
      else if (on && cfg.key && !loading) load();
    },
    /** Seconds since the page started loading. */
    since: function () { return Math.round((performance.now() - t0) / 100) / 10; }
  };

  var loading = false;
  function load() {
    loading = true;
    import("https://cdn.jsdelivr.net/npm/posthog-js@1/+esm").then(function (m) {
      var posthog = m.default || m.posthog;
      posthog.init(cfg.key, {
        api_host: cfg.host || "https://us.i.posthog.com",
        persistence: "localStorage",        // no cookies; keeps an anonymous id so return visits count
        person_profiles: "identified_only", // a person profile once the game names the player
        autocapture: false,                 // only the events we name ourselves
        capture_pageview: true,
        capture_pageleave: true,
        disable_session_recording: true,
        disable_surveys: true
      });
      posthog.register({ app: "gesture-gym", device: mobile ? "mobile" : "desktop" });
      ph = posthog;
      if (who) ph.identify(who[0], who[1]);
      queue.splice(0).forEach(function (q) { ph.capture(q[0], q[1]); });
    }).catch(function (e) {
      console.warn("Gesture Gym: analytics unavailable (blocked or offline).", e);
    });
  }

  if (GGA.enabled) load();
})();

mergeInto(LibraryManager.library, {
  GG_Start: function () {
    if (window.GG && window.GG.start) window.GG.start();
    else console.warn("Gesture Gym: tracking.js not loaded (use the GestureGym WebGL template).");
  },
  GG_SetPreview: function (on) {
    if (window.GG && window.GG.setPreview) window.GG.setPreview(!!on);
  },
  GG_SetTrackers: function (face, hands, body) {
    if (window.GG && window.GG.setTrackers) window.GG.setTrackers(!!face, !!hands, !!body);
  },
  GG_Track: function (name, json) {
    if (!window.GGA) return;
    var props = {};
    try { props = JSON.parse(UTF8ToString(json)); } catch (e) {}
    window.GGA.track(UTF8ToString(name), props);
  },
  GG_Identify: function (id, json) {
    if (!window.GGA || !window.GGA.identify) return;
    var props = {};
    try { props = JSON.parse(UTF8ToString(json)); } catch (e) {}
    window.GGA.identify(UTF8ToString(id), props);
  },
  GG_SetAnalytics: function (on) {
    if (window.GGA) window.GGA.setEnabled(!!on);
  },
  GG_SetDetail: function (on) {
    if (window.GG && window.GG.setDetail) window.GG.setDetail(!!on);
  },
  GG_Copy: function (text) {
    var s = UTF8ToString(text);
    // Safari only allows clipboard writes inside a click handler, and Unity runs button
    // clicks a frame later, so writeText can throw or reject. Never let that crash the game.
    function fallback() {
      var ok = false;
      try {
        var t = document.createElement("textarea");
        t.value = s; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
        document.body.appendChild(t); t.select();
        ok = document.execCommand("copy");
        document.body.removeChild(t);
      } catch (e) {}
      if (!ok) { try { window.prompt("Copy this email address:", s); } catch (e2) {} }
    }
    try {
      if (navigator.clipboard && window.isSecureContext) {
        var pr = navigator.clipboard.writeText(s);
        if (pr && pr.catch) pr.catch(fallback);
      } else fallback();
    } catch (e) { fallback(); }
  },
  GG_AccountUsername: function () {
    var u = ""; try { u = (window.GGAccount && GGAccount.username()) || ""; } catch (e) {}
    var size = lengthBytesUTF8(u) + 1, buf = _malloc(size); stringToUTF8(u, buf, size); return buf;
  },
  GG_AccountCheck: function (u, go, method) {
    if (window.GGAccount) GGAccount.unityCheck(UTF8ToString(u), UTF8ToString(go), UTF8ToString(method));
  },
  GG_AccountClaim: function (u, name, player, go, method) {
    var G = UTF8ToString(go), M = UTF8ToString(method);
    if (window.GGAccount) GGAccount.unityClaim(UTF8ToString(u), UTF8ToString(name), UTF8ToString(player), G, M);
    else if (window.unityInstance) unityInstance.SendMessage(G, M, JSON.stringify({ ok: false, error: "Accounts aren't loaded. Refresh the page.", offline: true }));
  },
  GG_AccountOpen: function (mode, player, go, method) {
    var G = UTF8ToString(go), M = UTF8ToString(method);
    if (window.GGAccount && GGAccount.unityOpen) GGAccount.unityOpen(UTF8ToString(mode), UTF8ToString(player), G, M);
    else if (window.unityInstance) unityInstance.SendMessage(G, M, JSON.stringify({ ok: false, offline: true }));
  },
  GG_OpenUrl: function (url) {
    var u = UTF8ToString(url);
    if (window.GG && window.GG.openUrl) window.GG.openUrl(u); else window.open(u, "_blank");
  }
});

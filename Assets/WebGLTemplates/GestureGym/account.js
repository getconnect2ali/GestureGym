// Gesture Gym account (shared by the game and the Gym Tracker, same site).
// One private 32-hex key per player lives in localStorage ("gg_account"). The server only trusts that key.
// Usernames are unique and claimed through Supabase functions (see supabase_social.sql).
(function () {
  var URL = window.GG_SUPA_URL || "https://wsagsgnfwbappqnvbrhp.supabase.co";
  var KEY = "sb_publishable_Ysig1mA7QE0jQKYTh_VF7w_V6VgMHr_";   // public publishable key (safe in the browser)
  var LS = "gg_account";

  function hex(n) {
    var a = new Uint8Array(n); (window.crypto || window.msCrypto).getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
  }
  function read() { try { return JSON.parse(localStorage.getItem(LS) || "null"); } catch (e) { return null; } }
  function write(a) { try { localStorage.setItem(LS, JSON.stringify(a)); } catch (e) {} return a; }

  function get() {
    var a = read();
    if (!a || !/^[0-9a-f]{32}$/.test(a.key || "")) {
      // reuse an existing Gym Tracker key so old backups stay attached
      var k = null; try { k = (JSON.parse(localStorage.getItem("gym_v1") || "{}") || {}).key; } catch (e) {}
      a = { key: /^[0-9a-f]{32}$/.test(k || "") ? k : hex(16), username: "", name: "" };
      write(a);
    }
    return a;
  }

  function rpc(fn, body) {
    return fetch(URL + "/rest/v1/rpc/" + fn, {
      method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify(body || {})
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) {
          var msg = (j && (j.message || j.hint)) || ("HTTP " + r.status);
          var err = new Error(msg); err.status = r.status; throw err;
        }
        return j;
      });
    });
  }

  function clean(u) { return String(u || "").trim().toLowerCase().replace(/^@/, ""); }
  function valid(u) { return /^[a-z0-9_.]{3,20}$/.test(u) && !/^[._]|[._]$/.test(u) && !/\.\./.test(u); }
  function errText(e) {
    var m = String(e && e.message || e);
    if (/username taken/.test(m)) return "That username is taken. Try another.";
    if (/username invalid/.test(m)) return "3–20 letters, numbers, _ or . only.";
    if (e && (e.status === 404 || /Could not find the function/.test(m))) return "Accounts aren't set up on the server yet.";
    if (/Failed to fetch|NetworkError|Load failed/.test(m)) return "You're offline. Try again in a moment.";
    return "Something went wrong. Try again.";
  }


  // ------------------------------------------------------------------ shared account screens
  // One look for both Gesture Gym and the Gym Tracker: create account (name + username), log in with
  // a login code on another device, edit, and an account panel that shows the login code.
  var CSS = "" +
    ".gga-wrap{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(6,7,9,.78);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Inter,sans-serif;color:#eef1ea;-webkit-text-size-adjust:100%;animation:ggaIn .18s ease-out}" +
    "@keyframes ggaIn{from{opacity:0}to{opacity:1}}@keyframes ggaUp{from{transform:translateY(14px) scale(.98);opacity:0}to{transform:none;opacity:1}}" +
    ".gga-card{position:relative;width:100%;max-width:420px;max-height:calc(100vh - 32px);overflow:auto;background:#15171c;border:1px solid #2a2e36;border-radius:24px;padding:26px 22px 20px;box-shadow:0 30px 80px rgba(0,0,0,.55);animation:ggaUp .22s ease-out;box-sizing:border-box}" +
    ".gga-card *{box-sizing:border-box}" +
    ".gga-x{position:absolute;right:14px;top:14px;width:36px;height:36px;border-radius:50%;border:1px solid #2a2e36;background:#0f1114;color:#9aa1a9;font-size:20px;line-height:1;cursor:pointer}" +
    ".gga-logo{width:54px;height:54px;border-radius:16px;background:#c6f432;display:flex;align-items:center;justify-content:center;margin-bottom:14px}" +
    ".gga-logo i{display:block;width:30px;height:17px;border-radius:50%;background:#0d0e12;position:relative}.gga-logo i:after{content:'';position:absolute;left:50%;top:50%;width:9px;height:9px;margin:-4.5px;border-radius:50%;background:#c6f432}" +
    ".gga-card h3{margin:0 0 6px;font-size:23px;line-height:1.2;font-weight:800;letter-spacing:-.3px}" +
    ".gga-card p{margin:0 0 4px;color:#9aa1a9;font-size:14px;line-height:1.45}" +
    ".gga-f{display:block;margin-top:14px}.gga-f>span{display:block;font-size:12.5px;font-weight:700;color:#9aa1a9;margin:0 0 6px;letter-spacing:.2px}" +
    ".gga-in{width:100%;height:50px;border-radius:14px;border:1.5px solid #2a2e36;background:#0d0e12;color:#eef1ea;font-size:17px;padding:0 14px;outline:none;-webkit-appearance:none;appearance:none;font-family:inherit}" +
    ".gga-in:focus{border-color:#c6f432}.gga-u{position:relative}.gga-u b{position:absolute;left:14px;top:0;line-height:50px;color:#6d747c;font-size:17px}.gga-u .gga-in{padding-left:32px}" +
    ".gga-msg{display:block;min-height:18px;margin-top:6px;font-size:13px;color:#9aa1a9}.gga-msg.good{color:#c6f432}.gga-msg.bad{color:#ff7a66}" +
    ".gga-btn{display:block;width:100%;height:52px;margin-top:18px;border:0;border-radius:15px;background:#c6f432;color:#0d0e12;font-size:17px;font-weight:800;cursor:pointer;font-family:inherit}" +
    ".gga-btn:disabled{opacity:.6}.gga-btn.ghost{background:#1e2127;color:#eef1ea;border:1px solid #2a2e36;margin-top:10px;font-weight:700}" +
    ".gga-link{display:block;width:100%;margin-top:12px;background:none;border:0;color:#c6f432;font-size:14.5px;font-weight:600;cursor:pointer;padding:6px;font-family:inherit}.gga-link.muted{color:#7d848c;font-weight:500}" +
    ".gga-me{display:flex;align-items:center;gap:14px;margin:4px 0 8px}.gga-av{width:56px;height:56px;border-radius:50%;background:#b9a7ff;color:#1b1630;font-size:24px;font-weight:800;display:flex;align-items:center;justify-content:center;flex:none}" +
    ".gga-me b{display:block;font-size:19px}.gga-me small{color:#9aa1a9;font-size:14.5px}" +
    ".gga-code{margin-top:8px;padding:14px;border-radius:14px;background:#0d0e12;border:1px dashed #3a3f48;font:600 16px ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.5px;word-break:break-all;text-align:center;color:#eef1ea}" +
    ".gga-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}.gga-row .gga-btn{margin-top:10px;height:46px;font-size:15px}" +
    ".gga-sec{margin-top:18px;padding-top:16px;border-top:1px solid #23262c}.gga-sec h4{margin:0 0 4px;font-size:15px}" +
    ".gga-warn{margin-top:10px;font-size:12.5px;color:#8b9198;line-height:1.4}";
  var open_ = null;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmt(k) { return (k || "").match(/.{1,4}/g).join("-"); }
  function emit(detail) { try { window.dispatchEvent(new CustomEvent("ggaccount", { detail: detail })); } catch (e) {} }
  function copyText(s) {
    try { if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(s); } catch (e) {}
    try { var t = document.createElement("textarea"); t.value = s; t.style.position = "fixed"; t.style.opacity = "0"; document.body.appendChild(t); t.select(); document.execCommand("copy"); document.body.removeChild(t); } catch (e) {}
    return Promise.resolve();
  }
  function shell(html, onClose) {
    if (!document.getElementById("gga-css")) { var st = document.createElement("style"); st.id = "gga-css"; st.textContent = CSS; document.head.appendChild(st); }
    close_(true);
    var w = document.createElement("div"); w.className = "gga-wrap";
    w.innerHTML = '<div class="gga-card" role="dialog" aria-modal="true">' + html + "</div>";
    // keep taps and keys inside the dialog (the game canvas must not react while typing)
    ["keydown", "keyup", "keypress"].forEach(function (t) { w.addEventListener(t, function (e) { e.stopPropagation(); }); });
    document.body.appendChild(w);
    open_ = { el: w, onClose: onClose };
    return w.firstChild;
  }
  function close_(silent) {
    if (!open_) return; var o = open_; open_ = null;
    o.el.remove(); if (!silent && o.onClose) o.onClose();
  }
  function usernameField(card, initial) {
    var u = card.querySelector("#ggaUser"), msg = card.querySelector("#ggaMsg"), t = 0, state = { status: "" };
    function run() {
      clearTimeout(t);
      var v = clean(u.value).replace(/[^a-z0-9_.]/g, ""); if (v !== u.value) u.value = v;
      if (!v) { msg.className = "gga-msg"; msg.textContent = ""; state.status = ""; return; }
      if (!valid(v)) { msg.className = "gga-msg bad"; msg.textContent = "3–20 letters, numbers, _ or ."; state.status = "invalid"; return; }
      if (v === GGAccount.username()) { msg.className = "gga-msg good"; msg.textContent = "✓ That's you"; state.status = "ok"; return; }
      msg.className = "gga-msg"; msg.textContent = "Checking…";
      t = setTimeout(function () {
        GGAccount.check(v).then(function (s) {
          if (v !== u.value) return; state.status = s;
          msg.className = "gga-msg " + (s === "ok" ? "good" : "bad");
          msg.textContent = s === "ok" ? "✓ @" + v + " is available" : s === "taken" ? "That username is taken" : "3–20 letters, numbers, _ or .";
        }).catch(function (e) { state.status = "error"; msg.className = "gga-msg bad"; msg.textContent = errText(e); });
      }, 350);
    }
    u.value = initial || ""; u.addEventListener("input", run); run();
    return { input: u, msg: msg, state: state };
  }

  /** mode: "onboard" | "login" | "edit" | "account". opts: { allowSkip, player, from }. done(result) */
  function openUI(mode, opts, done) {
    opts = opts || {}; done = done || function () {};
    var a = get(), result = { ok: false };
    var finish = function (r) { result = r || result; close_(true); done(result); };
    var onClose = function () { done(result); };

    if (mode === "onboard" || mode === "edit") {
      var edit = mode === "edit";
      var suggest = clean((opts.name || a.name || "").replace(/\s+/g, "_")).replace(/[^a-z0-9_.]/g, "").slice(0, 16);
      var c = shell('<button class="gga-x" aria-label="Close">×</button><div class="gga-logo"><i></i></div>' +
        "<h3>" + (edit ? "Edit your account" : "Create your account") + "</h3>" +
        "<p>" + (edit ? "Your username is unique. Friends find you by it." : "One account for Gesture Gym and Gym Tracker. Friends find you by your username, and it shows on the leaderboards.") + "</p>" +
        '<label class="gga-f"><span>Your name</span><input class="gga-in" id="ggaName" maxlength="30" autocomplete="name" placeholder="e.g. Ali Hussain" value="' + esc(opts.name || a.name || "") + '"></label>' +
        '<label class="gga-f"><span>Username</span><div class="gga-u"><b>@</b><input class="gga-in" id="ggaUser" maxlength="20" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="ali_fit"></div><small class="gga-msg" id="ggaMsg"></small></label>' +
        '<button class="gga-btn" id="ggaGo">' + (edit ? "Save" : "Create account") + "</button>" +
        (edit ? "" : '<button class="gga-link" id="ggaLogin">Already have an account? Log in with your code</button>') +
        (opts.allowSkip ? '<button class="gga-link muted" id="ggaSkip">Not now</button>' : ""), onClose);
      var uf = usernameField(c, a.username || suggest);
      var nameIn = c.querySelector("#ggaName"), go = c.querySelector("#ggaGo");
      c.querySelector(".gga-x").onclick = function () { close_(); };
      if (!edit) c.querySelector("#ggaLogin").onclick = function () { close_(true); openUI("login", opts, done); };
      if (opts.allowSkip) c.querySelector("#ggaSkip").onclick = function () { finish({ ok: false, skipped: true }); };
      go.onclick = function () {
        var name = nameIn.value.trim(), u = uf.input.value;
        if (!name) { nameIn.focus(); uf.msg.className = "gga-msg bad"; uf.msg.textContent = "Add your name"; return; }
        if (!valid(u)) { uf.msg.className = "gga-msg bad"; uf.msg.textContent = "Pick a username first"; uf.input.focus(); return; }
        if (uf.state.status === "taken") { uf.input.focus(); return; }
        go.disabled = true; go.textContent = edit ? "Saving…" : "Creating…";
        GGAccount.claim(u, name, opts.player || null).then(function (p) {
          emit({ type: edit ? "edit" : "created", key: get().key, username: p.username, name: p.name });
          finish({ ok: true, created: !edit, username: p.username, name: p.name });
        }).catch(function (e) {
          go.disabled = false; go.textContent = edit ? "Save" : "Create account";
          uf.msg.className = "gga-msg bad"; uf.msg.textContent = errText(e);
          if (/offline|set up/.test(errText(e)) && opts.allowOffline) { result = { ok: false, offline: true, username: u, name: name }; }
        });
      };
      setTimeout(function () { (nameIn.value ? uf.input : nameIn).focus(); }, 60);
      return;
    }

    if (mode === "login") {
      var c2 = shell('<button class="gga-x" aria-label="Close">×</button><div class="gga-logo"><i></i></div>' +
        "<h3>Log in with your code</h3><p>On your other device, open Profile and copy your login code. Paste it here to use the same account.</p>" +
        '<label class="gga-f"><span>Login code</span><input class="gga-in" id="ggaCode" placeholder="xxxx-xxxx-xxxx-…" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" style="font-family:ui-monospace,Menlo,monospace;font-size:15px"><small class="gga-msg" id="ggaMsg2"></small></label>' +
        '<button class="gga-btn" id="ggaGo2">Log in</button><button class="gga-link muted" id="ggaBack">Back</button>', onClose);
      var inp = c2.querySelector("#ggaCode"), m2 = c2.querySelector("#ggaMsg2"), go2 = c2.querySelector("#ggaGo2");
      c2.querySelector(".gga-x").onclick = function () { close_(); };
      c2.querySelector("#ggaBack").onclick = function () { close_(true); openUI(opts.back || "onboard", opts, done); };
      go2.onclick = function () {
        var k = inp.value.toLowerCase().replace(/[^0-9a-f]/g, "");
        if (k.length !== 32) { m2.className = "gga-msg bad"; m2.textContent = "That code doesn't look right. It has 32 letters and numbers."; return; }
        if (k === get().key) { m2.className = "gga-msg good"; m2.textContent = "You're already logged in with this code."; return; }
        go2.disabled = true; go2.textContent = "Checking…";
        Promise.all([
          rpc("gg_whoami", { p_key: k }).catch(function () { return null; }),
          rpc("gym_load", { p_key: k }).catch(function () { return null; }),
        ]).then(function (r) {
          var p = r[0], gym = r[1];
          if (!p && !gym) { go2.disabled = false; go2.textContent = "Log in"; m2.className = "gga-msg bad"; m2.textContent = "No account found for that code."; return; }
          var acc = get(); acc.key = k; acc.username = (p && p.username) || ""; acc.name = (p && p.name) || acc.name || ""; write(acc);
          emit({ type: "login", key: k, username: acc.username, name: acc.name });
          finish({ ok: true, login: true, username: acc.username, name: acc.name });
        }).catch(function (e) { go2.disabled = false; go2.textContent = "Log in"; m2.className = "gga-msg bad"; m2.textContent = errText(e); });
      };
      setTimeout(function () { inp.focus(); }, 60);
      return;
    }

    // account panel
    var shown = false;
    var c3 = shell('<button class="gga-x" aria-label="Close">×</button>' +
      '<div class="gga-me"><div class="gga-av">' + esc(((a.name || a.username || "?")[0] || "?").toUpperCase()) + "</div><div><b>" + esc(a.name || "No name yet") + "</b><small>" + (a.username ? "@" + esc(a.username) : "No username yet") + "</small></div></div>" +
      '<button class="gga-btn ghost" id="ggaEdit">' + (a.username ? "Edit name or username" : "Create username") + "</button>" +
      '<div class="gga-sec"><h4>Your login code</h4><p>Use it to log in to this same account on another phone or computer, in Gesture Gym and Gym Tracker. It works like a password, so never share it.</p>' +
      '<div class="gga-code" id="ggaCodeBox">••••-••••-••••-••••-••••-••••-••••-••••</div>' +
      '<div class="gga-row"><button class="gga-btn ghost" id="ggaShow">Show</button><button class="gga-btn" id="ggaCopy">Copy code</button></div></div>' +
      '<div class="gga-sec"><h4>Using another device?</h4><p>Log in here with the code from your other device.</p><button class="gga-btn ghost" id="ggaLogin2">Log in with a code</button>' +
      '<p class="gga-warn">Logging in switches this device to that account. Save this device\'s code first if you want to come back to it.</p></div>', onClose);
    c3.querySelector(".gga-x").onclick = function () { close_(); };
    c3.querySelector("#ggaEdit").onclick = function () { close_(true); openUI(a.username ? "edit" : "onboard", opts, done); };
    c3.querySelector("#ggaShow").onclick = function (e) { shown = !shown; c3.querySelector("#ggaCodeBox").textContent = shown ? fmt(get().key) : "••••-••••-••••-••••-••••-••••-••••-••••"; e.target.textContent = shown ? "Hide" : "Show"; };
    c3.querySelector("#ggaCopy").onclick = function (e) { copyText(fmt(get().key)); e.target.textContent = "Copied ✓"; setTimeout(function () { e.target.textContent = "Copy code"; }, 1600); };
    c3.querySelector("#ggaLogin2").onclick = function () { close_(true); openUI("login", Object.assign({}, opts, { back: "account" }), done); };
  }

  var GGAccount = {
    rpc: rpc, clean: clean, valid: valid, errText: errText,
    get: get,
    key: function () { return get().key; },
    username: function () { return get().username || ""; },
    setKey: function (k) { var a = get(); if (/^[0-9a-f]{32}$/.test(k) && k !== a.key) { a.key = k; a.username = ""; write(a); } return a; },
    setLocal: function (fields) { var a = get(); for (var f in fields) a[f] = fields[f]; return write(a); },
    /** "ok" | "taken" | "invalid" */
    check: function (u) {
      u = clean(u); if (!valid(u)) return Promise.resolve("invalid");
      if (u === GGAccount.username()) return Promise.resolve("ok");
      return rpc("gg_username_ok", { p_username: u });
    },
    /** create the account or change username/name. Resolves to the profile. */
    claim: function (u, name, player) {
      var a = get(); u = clean(u);
      if (!valid(u)) return Promise.reject(new Error("username invalid"));
      return rpc("gg_claim", { p_key: a.key, p_username: u, p_name: name || u, p_player: player || null }).then(function (p) {
        GGAccount.setLocal({ username: p.username, name: p.name });
        try { localStorage.setItem("gg_player", JSON.stringify({ id: player || (JSON.parse(localStorage.getItem("gg_player") || "{}").id || ""), name: p.username })); } catch (e) {}
        return p;
      });
    },
    /** shared account screens: GGAccount.ui("onboard" | "login" | "edit" | "account", opts, done) */
    ui: openUI,
    isOpen: function () { return !!open_; },
    close: function () { close_(); },
    formatKey: fmt,
    /** Unity bridge: open an account screen, report back {ok, username, name, login, skipped} */
    unityOpen: function (mode, player, go, method) {
      openUI(mode, { allowSkip: mode === "onboard", allowOffline: true, player: player || null }, function (r) {
        r = r || {}; r.username = r.username || GGAccount.username(); r.name = r.name || get().name || "";
        window.unityInstance && unityInstance.SendMessage(go, method, JSON.stringify(r));
      });
    },
    whoami: function () {
      return rpc("gg_whoami", { p_key: get().key }).then(function (p) {
        if (p) GGAccount.setLocal({ username: p.username, name: p.name });
        return p;
      });
    },
    /** Unity bridge: claim and report back to a GameObject method with a JSON string */
    unityClaim: function (u, name, player, go, method) {
      GGAccount.claim(u, name, player).then(function (p) {
        window.unityInstance && unityInstance.SendMessage(go, method, JSON.stringify({ ok: true, username: p.username, name: p.name }));
      }).catch(function (e) {
        window.unityInstance && unityInstance.SendMessage(go, method, JSON.stringify({ ok: false, error: errText(e), offline: /offline|set up/.test(errText(e)) }));
      });
    },
    unityCheck: function (u, go, method) {
      GGAccount.check(u).then(function (r) {
        window.unityInstance && unityInstance.SendMessage(go, method, JSON.stringify({ username: clean(u), status: r }));
      }).catch(function () {
        window.unityInstance && unityInstance.SendMessage(go, method, JSON.stringify({ username: clean(u), status: "error" }));
      });
    },
  };
  window.GGAccount = GGAccount;
})();

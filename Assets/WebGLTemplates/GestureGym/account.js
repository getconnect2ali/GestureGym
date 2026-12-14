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

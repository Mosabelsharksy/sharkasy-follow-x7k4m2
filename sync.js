/* Two-way sync of "sent" marks and notes through a private GitHub repo (state.json).
   Records are [value, timestamp, ...]; for every id the newest record wins. */
(function () {
  var REPO = "Mosabelsharksy/sharkasy-state", FILE = "state.json", TK = "st_tk";
  var API = "https://api.github.com/repos/" + REPO + "/contents/" + FILE;
  var cfg = null, timer = null, busy = false, again = false, started = false;

  function clean(s) { return String(s || "").replace(/[^A-Za-z0-9_]/g, ""); } // drops hidden RTL marks / spaces from pasted keys
  function token() { try { return clean(localStorage.getItem(TK)); } catch (e) { return ""; } }
  function headers() { return { Authorization: "Bearer " + token(), Accept: "application/vnd.github+json" }; }
  function enc(s) { var b = new TextEncoder().encode(s), bin = ""; b.forEach(function (x) { bin += String.fromCharCode(x); }); return btoa(bin); }
  function dec(s) { var bin = atob(s.replace(/\s/g, "")); return new TextDecoder().decode(Uint8Array.from(bin, function (c) { return c.charCodeAt(0); })); }
  function newer(a, b) { if (!a) return b; if (!b) return a; return b[1] > a[1] ? b : a; }

  var KEYS = ["s", "n", "r", "m", "f", "c"]; // sent, notes, replied, message2, follow-up, config
  function merge(a, b) {
    var out = {};
    KEYS.forEach(function (k) {
      out[k] = {};
      var x = a[k] || {}, y = b[k] || {};
      Object.keys(x).concat(Object.keys(y)).forEach(function (id) { out[k][id] = newer(x[id], y[id]); });
    });
    return out;
  }
  function sorted(o) { var r = {}; Object.keys(o || {}).sort().forEach(function (k) { r[k] = o[k]; }); return r; }
  function pack(o) { var r = { v: 2 }; KEYS.forEach(function (k) { r[k] = sorted(o[k]); }); return r; }
  function canon(o) { return JSON.stringify(pack(o)); }

  function cycle(tries) {
    return fetch(API + "?t=" + Date.now(), { headers: headers(), cache: "no-store" }).then(function (g) {
      if (g.status === 404) return { remote: {}, sha: undefined };
      if (g.status === 401 || g.status === 403) throw new Error("auth");
      if (!g.ok) throw new Error("get " + g.status);
      return g.json().then(function (j) {
        var r = {}; try { r = JSON.parse(dec(j.content)); } catch (e) {}
        return { remote: r, sha: j.sha };
      });
    }).then(function (x) {
      var local = cfg.get(), merged = merge(local, x.remote);
      if (canon(merged) !== canon(local)) cfg.set(merged);
      if (canon(merged) === canon(x.remote)) { cfg.onStatus("ok"); return; }
      var body = { message: "sync", content: enc(canon(merged)), sha: x.sha };
      return fetch(API, { method: "PUT", headers: headers(), body: JSON.stringify(body) }).then(function (p) {
        if (p.status === 409 || p.status === 422) { if (tries < 3) return cycle(tries + 1); throw new Error("conflict"); }
        if (p.status === 401 || p.status === 403) throw new Error("auth");
        if (!p.ok) throw new Error("put " + p.status);
        cfg.onStatus("ok");
      });
    });
  }

  function run() {
    if (!cfg) return Promise.resolve();
    if (!token()) { cfg.onStatus("off"); return Promise.resolve(); }
    if (busy) { again = true; return Promise.resolve(); }
    busy = true;
    return cycle(0).then(function () { window.Sync.info = "ok " + new Date().toLocaleTimeString() + " | " + Object.keys(cfg.get().s).length; }).catch(function (e) {
      window.Sync.info = "err: " + (e && e.message || e);
      cfg.onStatus(e && e.message === "auth" ? "auth" : "offline");
    }).then(function () {
      if (cfg.refresh) cfg.refresh();
      busy = false;
      if (again) { again = false; return run(); }
    });
  }

  window.Sync = {
    init: function (c) { cfg = c; },
    hasToken: function () { return !!token(); },
    setToken: function (v) { try { localStorage.setItem(TK, clean(v)); } catch (e) {} },
    run: run,
    touch: function () { clearTimeout(timer); timer = setTimeout(run, 1200); },
    start: function () {
      if (started) return; started = true;
      run();
      setInterval(function () { if (!document.hidden) run(); }, 30000);
      document.addEventListener("visibilitychange", function () { if (!document.hidden) run(); });
      window.addEventListener("online", run);
    }
  };
})();

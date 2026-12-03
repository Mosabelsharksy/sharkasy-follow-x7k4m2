(function () {
  var REPO = "Mosabelsharksy/sharkasy-follow-x7k4m2"; // set at deploy time
  var NOTES = "gn1", TOKEN = "gh_tk";
  var box = document.getElementById("fields");
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var store = {
    get: function (k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  function build() {
    box.innerHTML = Object.keys(DEFAULT_TEXTS).map(function (k) {
      var long = DEFAULT_TEXTS[k].length > 40;
      return '<div class="ed-field"><label>' + k + "</label>" +
        (long ? '<textarea data-k="' + k + '">' + esc(t(k)) + "</textarea>"
              : '<input data-k="' + k + '" value="' + esc(t(k)) + '">') + "</div>";
    }).join("");
  }

  function toast(msg, keep) {
    var el = document.getElementById("toast");
    el.textContent = msg; el.classList.add("show");
    if (!keep) setTimeout(function () { el.classList.remove("show"); }, 2600);
  }

  function b64(s) {
    var bytes = new TextEncoder().encode(s), bin = "";
    bytes.forEach(function (b) { bin += String.fromCharCode(b); });
    return btoa(bin);
  }

  function publish(obj, token) {
    var api = "https://api.github.com/repos/" + REPO + "/contents/overrides.json";
    var h = { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" };
    return fetch(api, { headers: h, cache: "no-store" }).then(function (g) {
      if (g.ok) return g.json().then(function (j) { return j.sha; });
      if (g.status === 404) return undefined;
      throw new Error("read " + g.status);
    }).then(function (sha) {
      return fetch(api, {
        method: "PUT", headers: h,
        body: JSON.stringify({ message: "edit texts", content: b64(JSON.stringify(obj, null, 2)), sha: sha })
      });
    }).then(function (p) { if (!p.ok) throw new Error("write " + p.status); });
  }

  function run(obj) {
    var token = document.getElementById("token").value.trim() || store.get(TOKEN);
    store.set(NOTES, document.getElementById("gnotes").value);
    if (!token) { toast(t("editor_error")); return Promise.resolve(false); }
    toast(t("editor_publishing"), true);
    return publish(obj, token).then(function () {
      store.set(TOKEN, token);
      document.getElementById("token").value = "";
      cacheOverrides(obj);
      toast(t("editor_published"));
      return true;
    }).catch(function () { toast(t("editor_error")); return false; });
  }

  document.getElementById("save").addEventListener("click", function () {
    var o = {};
    box.querySelectorAll("[data-k]").forEach(function (el) {
      if (el.value !== DEFAULT_TEXTS[el.dataset.k]) o[el.dataset.k] = el.value;
    });
    run(o);
  });

  document.getElementById("reset").addEventListener("click", function () {
    if (!confirm(t("editor_reset_confirm"))) return;
    run({}).then(function (ok) {
      if (!ok) return;
      Object.keys(DEFAULT_TEXTS).forEach(function (k) { TX[k] = DEFAULT_TEXTS[k]; });
      build();
    });
  });

  textsReady.then(function () {
    document.getElementById("gnotes").value = store.get(NOTES);
    if (store.get(TOKEN)) document.getElementById("token").placeholder = "••••••••";
    applyTexts();
    build();
  });
})();

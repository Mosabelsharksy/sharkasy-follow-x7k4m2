(function () {
  var LS = "st1", PAGE = 30;
  function load() {
    try { var s = JSON.parse(localStorage.getItem(LS)); if (s && s.sent && s.notes) return s; } catch (e) {}
    return { sent: {}, notes: {} };
  }
  var S = load();
  function persist() { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {} }

  // leads arrive encrypted (data.enc.js) and are filled in by unlock()
  var CATS = ["cafe", "repair", "gifts", "showroom"], LEADS = [], CAT_LIST = [];
  var cat = "all", flt = "todo", shown = PAGE;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };

  function startOfDay() { var d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function startOfWeek() { // week starts Saturday
    var d = new Date(); d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 1) % 7));
    return d.getTime();
  }
  function stats(list) {
    var sod = startOfDay(), sow = startOfWeek();
    var sent = list.filter(function (l) { return S.sent[l.id]; });
    return {
      total: list.length, sent: sent.length, rem: list.length - sent.length,
      today: sent.filter(function (l) { return S.sent[l.id] >= sod; }).length,
      week: sent.filter(function (l) { return S.sent[l.id] >= sow; }).length
    };
  }

  function waLink(l) {
    if (!l.phone) return "";
    var n = l.phone.replace(/\D/g, "");
    if (n.charAt(0) === "0") n = "20" + n.slice(1);
    return "https://wa.me/" + n + "?text=" + encodeURIComponent(t("wa_message_" + l.cat).replace("{name}", l.name));
  }

  function renderChips() {
    $("chips").innerHTML = ["all"].concat(CAT_LIST).map(function (c) {
      var pool = c === "all" ? LEADS : LEADS.filter(function (l) { return l.cat === c; });
      var rem = pool.filter(function (l) { return !S.sent[l.id]; }).length;
      return '<button class="chip' + (c === cat ? " on" : "") + '" data-cat="' + c + '">' + esc(t("cat_" + c)) + "<b>" + rem + "</b></button>";
    }).join("");
    $("seg").innerHTML = ["todo", "done", "all"].map(function (k) {
      return '<button class="' + (k === flt ? "on" : "") + '" data-flt="' + k + '">' + esc(t("filter_" + k)) + "</button>";
    }).join("");
  }

  var noteIcon = '<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>';

  function filtered() {
    return LEADS.filter(function (l) {
      if (cat !== "all" && l.cat !== cat) return false;
      var done = !!S.sent[l.id];
      return flt === "all" || (flt === "done" ? done : !done);
    });
  }

  function cardHtml(l, i) {
    var done = !!S.sent[l.id], note = S.notes[l.id] || "", wa = waLink(l);
    var meta = [t("cat_" + l.cat), l.city, t(l.type === "w" ? "type_w" : "type_p")];
    if (l.ksa) meta.push(t("tag_ksa"));
    var fbLabel = l.fb.indexOf("/search/") > -1 ? t("btn_facebook_search") : t("btn_facebook");
    return '<article class="card' + (done ? " done" : "") + '" data-id="' + l.id + '" style="animation-delay:' + Math.min(i, 8) * 40 + 'ms">' +
      '<div class="row"><div><h3>' + esc(l.name) + "</h3><small>" + esc(meta.join(" · ")) + "</small>" +
      (l.phone ? '<br><span class="phone">' + esc(l.phone) + "</span>" : "") + "</div>" +
      '<button class="note-btn' + (note ? " has" : "") + '" data-act="note">' + noteIcon + "</button></div>" +
      '<div class="acts"><a class="btn fb" href="' + esc(l.fb) + '" target="_blank" rel="noopener">' + esc(fbLabel) + "</a>" +
      (wa ? '<a class="btn wa" href="' + esc(wa) + '" target="_blank" rel="noopener">' + esc(t("btn_whatsapp")) + "</a>" : "") + "</div>" +
      '<button class="mark" data-act="mark">' + esc(t(done ? "btn_marked" : "btn_mark")) + (done ? " ✓" : "") + "</button>" +
      '<textarea class="note" placeholder="' + esc(t("note_placeholder")) + '"' + (note ? "" : " hidden") + ">" + esc(note) + "</textarea></article>";
  }

  function moreHtml(n) {
    return n > 0 ? '<button class="more" data-act="more">' + esc(t("more")) + " (" + n + ")</button>" : "";
  }

  function renderList() {
    var rows = filtered();
    if (!rows.length) { $("list").innerHTML = '<div class="empty">' + esc(t("empty")) + "</div>"; return; }
    $("list").innerHTML = rows.slice(0, shown).map(cardHtml).join("") + moreHtml(rows.length - shown);
  }

  function appendMore() {
    var rows = filtered(), from = shown, list = $("list");
    shown += PAGE;
    var b = list.querySelector(".more"); if (b) b.remove();
    list.insertAdjacentHTML("beforeend", rows.slice(from, shown).map(function (l, i) { return cardHtml(l, i); }).join("") + moreHtml(rows.length - shown));
  }

  function countUp(el, to) {
    var t0 = performance.now(), dur = 500;
    (function step(now) {
      var p = Math.max(0, Math.min(1, (now - t0) / dur));
      el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }

  function renderStats() {
    var s = stats(LEADS);
    var tiles = [["stat_sent", s.sent], ["stat_remaining", s.rem], ["stat_today", s.today], ["stat_week", s.week]];
    $("tiles").innerHTML = tiles.map(function (x, i) {
      return '<div class="tile" style="animation-delay:' + i * 60 + 'ms"><b data-n="' + x[1] + '">0</b><span>' + esc(t(x[0])) + "</span></div>";
    }).join("");
    $("tiles").querySelectorAll("b").forEach(function (b) { countUp(b, +b.dataset.n); });
    $("bycat").innerHTML = CAT_LIST.map(function (c, i) {
      var cs = stats(LEADS.filter(function (l) { return l.cat === c; }));
      var pct = cs.total ? Math.round(cs.sent / cs.total * 100) : 0;
      return '<div class="cat" style="animation-delay:' + i * 60 + 'ms"><div class="l"><span>' + esc(t("cat_" + c)) + "</span><span>" + cs.sent + " / " + cs.total +
        '</span></div><div class="bar"><i style="width:0" data-w="' + pct + '"></i></div></div>';
    }).join("");
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      $("bycat").querySelectorAll("i").forEach(function (i) { i.style.width = i.dataset.w + "%"; });
    }); });
  }

  function renderBar() { var s = stats(LEADS); $("bar").style.width = (s.total ? s.sent / s.total * 100 : 0) + "%"; }

  function show(v) {
    $("v-list").hidden = v !== "list";
    $("v-stats").hidden = v !== "stats";
    document.querySelectorAll("nav button").forEach(function (b) { b.classList.toggle("on", b.dataset.view === v); });
    if (v === "stats") renderStats();
    window.scrollTo(0, 0);
  }

  function renderAll() { renderChips(); renderList(); renderBar(); }

  document.addEventListener("click", function (e) {
    var el = e.target.closest("button");
    if (!el) return;
    if (el.dataset.view) return show(el.dataset.view);
    if (el.dataset.cat) { cat = el.dataset.cat; shown = PAGE; return renderAll(); }
    if (el.dataset.flt) { flt = el.dataset.flt; shown = PAGE; return renderAll(); }
    if (el.dataset.act === "more") return appendMore();
    var card = el.closest(".card");
    if (!card) return;
    var id = +card.dataset.id;
    if (el.dataset.act === "note") {
      var ta = card.querySelector("textarea");
      ta.hidden = !ta.hidden;
      if (!ta.hidden) ta.focus();
    } else if (el.dataset.act === "mark") {
      if (S.sent[id]) delete S.sent[id]; else S.sent[id] = Date.now();
      persist(); renderBar(); renderChips();
      if (flt === "all") { renderList(); return; }
      card.classList.add("leave");
      setTimeout(renderList, 280);
    }
  });

  document.addEventListener("input", function (e) {
    if (e.target.matches("textarea.note")) {
      var card = e.target.closest(".card"), id = card.dataset.id, v = e.target.value.trim();
      if (v) S.notes[id] = e.target.value; else delete S.notes[id];
      persist();
      card.querySelector(".note-btn").classList.toggle("has", !!v);
    }
  });

  // install button
  var dp = null, btn = $("install");
  var standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  btn.hidden = !!standalone;
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); dp = e; });
  window.addEventListener("appinstalled", function () { btn.hidden = true; });
  btn.addEventListener("click", function () {
    if (dp) { dp.prompt(); dp.userChoice.then(function () { dp = null; }); }
    else alert(t("install_help"));
  });

  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});

  // ---- lock: password is typed once per phone, then remembered there ----
  var DK = "dk";
  function b64(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  function decrypt(pw) {
    var E = window.ENC;
    return crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]).then(function (km) {
      return crypto.subtle.deriveKey({ name: "PBKDF2", salt: b64(E.salt), iterations: E.iter, hash: "SHA-256" }, km, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    }).then(function (key) {
      return crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(E.iv) }, key, b64(E.ct));
    }).then(function (buf) { return JSON.parse(new TextDecoder().decode(buf)); });
  }
  function unlock(pw) {
    return Promise.resolve().then(function () { return decrypt(pw); }).then(function (data) {
      try { localStorage.setItem(DK, pw); } catch (e) {}
      LEADS = data;
      CAT_LIST = CATS.filter(function (c) { return LEADS.some(function (l) { return l.cat === c; }); });
      document.body.classList.remove("locked");
      renderAll();
      return true;
    }, function () { return false; });
  }
  function showLock(err) { document.body.classList.add("locked"); $("lock-err").hidden = !err; }
  function tryLock() {
    var v = $("lock-pw").value.trim();
    if (v) unlock(v).then(function (ok) { if (!ok) showLock(true); });
  }
  $("lock-go").addEventListener("click", tryLock);
  $("lock-pw").addEventListener("keydown", function (e) { if (e.key === "Enter") tryLock(); });

  textsReady.then(function () {
    applyTexts();
    var saved = ""; try { saved = localStorage.getItem(DK) || ""; } catch (e) {}
    if (saved) unlock(saved).then(function (ok) { if (!ok) showLock(false); });
    else showLock(false);
  });
})();

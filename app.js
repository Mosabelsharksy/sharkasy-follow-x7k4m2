(function () {
  var LS = "st2", PAGE = 30;
  // state: s[id] = [1|0 sent, timestamp, sender]   n[id] = [note text, timestamp]
  function load() {
    try { var o = JSON.parse(localStorage.getItem(LS)); if (o && o.s && o.n) return o; } catch (e) {}
    return { s: {}, n: {} };
  }
  var S = load();
  function persist() { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {} }
  function isSent(id) { var r = S.s[id]; return !!(r && r[0] === 1); }
  function sentAt(id) { return isSent(id) ? S.s[id][1] : 0; }
  function noteOf(id) { var r = S.n[id]; return r ? r[0] : ""; }
  function getWho() {
    var w = null;
    try { w = localStorage.getItem("who"); } catch (e) {}
    if (w === null) {
      w = (window.prompt(t("who_ask")) || "").trim();
      try { localStorage.setItem("who", w); } catch (e) {}
    }
    return w;
  }

  // leads arrive encrypted (data.enc.js) and are filled in by unlock()
  var CATS = ["cafe", "repair", "gifts", "showroom", "realestate", "travel", "gym", "other"], LEADS = [], CAT_LIST = [], META = {};
  var cat = "all", flt = "todo", sc = "all", shown = PAGE, lastStatus = "wait";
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
    var sent = list.filter(function (l) { return isSent(l.id); });
    return {
      total: list.length, sent: sent.length, rem: list.length - sent.length,
      today: sent.filter(function (l) { return sentAt(l.id) >= sod; }).length,
      week: sent.filter(function (l) { return sentAt(l.id) >= sow; }).length
    };
  }

  function waNumber(p) {
    var n = String(p).replace(/\D/g, "");
    return n.charAt(0) === "0" ? "20" + n.slice(1) : n;
  }
  function waLink(l) {
    if (!l.phone) return "";
    return "https://wa.me/" + waNumber(l.phone) + "?text=" + encodeURIComponent(t("wa_message_" + l.cat).replace("{name}", l.name));
  }

  function renderChips() {
    $("chips").innerHTML = ["all"].concat(CAT_LIST).map(function (c) {
      var pool = c === "all" ? LEADS : LEADS.filter(function (l) { return l.cat === c; });
      var rem = pool.filter(function (l) { return !isSent(l.id); }).length;
      return '<button class="chip' + (c === cat ? " on" : "") + '" data-cat="' + c + '">' + esc(t("cat_" + c)) + "<b>" + rem + "</b></button>";
    }).join("");
    $("seg").innerHTML = ["todo", "done", "all"].map(function (k) {
      return '<button class="' + (k === flt ? "on" : "") + '" data-flt="' + k + '">' + esc(t("filter_" + k)) + "</button>";
    }).join("");
    if ($("seg2")) $("seg2").innerHTML = ["all", "strong", "medium", "weak"].map(function (k) {
      return '<button class="' + (k === sc ? "on" : "") + '" data-sc="' + k + '">' + esc(t("score_" + k)) + "</button>";
    }).join("");
  }

  var noteIcon = '<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>';

  function filtered() {
    return LEADS.filter(function (l) {
      if (cat !== "all" && l.cat !== cat) return false;
      if (sc !== "all" && l.score !== sc) return false;
      var done = isSent(l.id);
      return flt === "all" || (flt === "done" ? done : !done);
    });
  }

  function extraHtml(l) {
    var h = "";
    if (l.offer) h += '<p class="x offer"><b>' + esc(t("lbl_offer")) + ":</b> " + esc(l.offer) + "</p>";
    if (l.idea) h += '<p class="x idea"><b>' + esc(t("lbl_idea")) + ":</b> " + esc(l.idea) + "</p>";
    if (l.why) h += '<p class="x why">' + esc(l.why) + "</p>";
    return h;
  }

  function cardHtml(l, i) {
    var done = isSent(l.id), note = noteOf(l.id), wa = waLink(l);
    var meta = [t("cat_" + l.cat), l.city, t(l.type === "w" ? "type_w" : "type_p")];
    if (l.ksa) meta.push(t("tag_ksa"));
    if (l.uae) meta.push(t("tag_uae"));
    if (l.score) meta.push(t("score_" + l.score));
    meta = meta.filter(Boolean);
    var fbLabel = l.fb.indexOf("/search/") > -1 ? t("btn_facebook_search") : t("btn_facebook");
    return '<article class="card' + (done ? " done" : "") + '" data-id="' + l.id + '" style="animation-delay:' + Math.min(i, 8) * 40 + 'ms">' +
      '<div class="row"><div><h3>' + esc(l.name) + "</h3><small>" + esc(meta.join(" · ")) + "</small>" +
      (l.phone ? '<br><span class="phone">' + esc(l.phone) + "</span>" : "") +
      (l.ph2 ? ' <span class="phone">' + esc(l.ph2) + "</span>" : "") + extraHtml(l) + "</div>" +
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

  function statsVisible() { return !$("v-stats").hidden; }
  function show(v) {
    $("v-list").hidden = v !== "list";
    $("v-stats").hidden = v !== "stats";
    document.querySelectorAll("nav button").forEach(function (b) { b.classList.toggle("on", b.dataset.view === v); });
    if (v === "stats") renderStats();
    window.scrollTo(0, 0);
  }

  function renderAll() { renderChips(); renderList(); renderBar(); }
  function refresh() { renderAll(); if (statsVisible()) renderStats(); }

  // ---- report to WhatsApp ----
  function reportText() {
    var s = stats(LEADS), lr = 0, sod = startOfDay();
    try { lr = +(localStorage.getItem("lr") || 0); } catch (e) {}
    var L = [t("report_head") + " — " + new Date().toLocaleDateString("ar-EG")];
    L.push(t("stat_sent") + ": " + s.sent + " | " + t("stat_today") + ": " + s.today + " | " + t("stat_week") + ": " + s.week + " | " + t("stat_remaining") + ": " + s.rem);
    CAT_LIST.forEach(function (c) {
      var cs = stats(LEADS.filter(function (l) { return l.cat === c; }));
      L.push(t("cat_" + c) + ": " + cs.sent + "/" + cs.total);
    });
    var by = {};
    LEADS.forEach(function (l) {
      if (isSent(l.id) && sentAt(l.id) >= sod) { var w = S.s[l.id][2] || "؟"; by[w] = (by[w] || 0) + 1; }
    });
    var keys = Object.keys(by);
    if (keys.length) L.push(t("stat_today") + ": " + keys.map(function (k) { return k + " " + by[k]; }).join("، "));
    var fresh = LEADS.filter(function (l) { return isSent(l.id) && sentAt(l.id) > lr; })
      .sort(function (a, b) { return sentAt(a.id) - sentAt(b.id); });
    if (fresh.length) {
      L.push(""); L.push(t("report_names"));
      fresh.slice(0, 25).forEach(function (l) { L.push("- " + l.name.slice(0, 30)); });
      if (fresh.length > 25) L.push("+" + (fresh.length - 25) + " " + t("report_more"));
    }
    return L.join("\n");
  }

  function sendReport() {
    if (!META.report_phone) return;
    var url = "https://wa.me/" + waNumber(META.report_phone) + "?text=" + encodeURIComponent(reportText());
    try { localStorage.setItem("lr", String(Date.now())); } catch (e) {}
    window.open(url, "_blank", "noopener");
  }

  // ---- sync status ----
  function setStatus(st) {
    lastStatus = st;
    var key = { ok: "sync_ok", wait: "sync_wait", offline: "sync_offline", off: "sync_off", auth: "sync_auth" }[st];
    $("sync-status").textContent = t(key) + (window.Sync.info ? " [" + window.Sync.info + "]" : "");
    $("syncdot").className = "dot" + (st === "ok" ? " ok" : (st === "offline" || st === "auth" ? " bad" : ""));
    $("sync-token-row").hidden = !(st === "off" || st === "auth");
  }

  Sync.init({
    get: function () { return S; },
    set: function (m) {
      S = m; persist();
      var a = document.activeElement;
      if (a && a.tagName === "TEXTAREA") return; // don't steal focus while typing a note
      refresh();
    },
    onStatus: setStatus,
    refresh: function () { setStatus(lastStatus); }
  });

  document.addEventListener("click", function (e) {
    var el = e.target.closest("button");
    if (!el) return;
    if (el.id === "report") return sendReport();
    if (el.id === "sync-save") {
      var v = $("sync-token").value.trim();
      if (!v) return;
      Sync.setToken(v); $("sync-token").value = ""; setStatus("wait"); Sync.run();
      return;
    }
    if (el.dataset.view) return show(el.dataset.view);
    if (el.dataset.cat) { cat = el.dataset.cat; shown = PAGE; return renderAll(); }
    if (el.dataset.sc) { sc = el.dataset.sc; shown = PAGE; return renderAll(); }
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
      var was = isSent(id);
      S.s[id] = [was ? 0 : 1, Date.now(), was ? "" : getWho()];
      persist(); Sync.touch(); renderBar(); renderChips();
      if (flt === "all") { renderList(); return; }
      card.classList.add("leave");
      setTimeout(renderList, 280);
    }
  });

  document.addEventListener("input", function (e) {
    if (e.target.matches("textarea.note")) {
      var card = e.target.closest(".card"), id = card.dataset.id, v = e.target.value;
      S.n[id] = [v, Date.now()];
      persist(); Sync.touch();
      card.querySelector(".note-btn").classList.toggle("has", !!v.trim());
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
      LEADS = (Array.isArray(data) ? data : data.leads).filter(function (l) { return l.score !== "out"; });
      META = (!Array.isArray(data) && data.meta) || {};
      CAT_LIST = CATS.filter(function (c) { return LEADS.some(function (l) { return l.cat === c; }); });
      document.body.classList.remove("locked");
      $("report-box").hidden = !META.report_phone;
      renderAll();
      setStatus(Sync.hasToken() ? "wait" : "off");
      Sync.start();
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

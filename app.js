(function () {
  var LS = "st2", PAGE = 30;
  // state: s[id] = [1|0 sent, timestamp, sender]   n[id] = [note text, timestamp]
  function load() {
    var o = null;
    try { o = JSON.parse(localStorage.getItem(LS)); } catch (e) {}
    if (!o || !o.s || !o.n) o = { s: {}, n: {} };
    ["r", "m", "f", "c"].forEach(function (k) { o[k] = o[k] || {}; });
    return o;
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
    renderRates();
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
    $("v-batch").hidden = v !== "batch";
    document.querySelectorAll("nav button").forEach(function (b) { b.classList.toggle("on", b.dataset.view === v); });
    if (v === "stats") renderStats();
    if (v === "batch") renderBatch();
    window.scrollTo(0, 0);
  }

  function renderAll() { renderChips(); renderList(); renderBar(); }
  function refresh() { renderAll(); if (statsVisible()) renderStats(); if (!$("v-batch").hidden) renderBatch(); }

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

  // ---- batch mode: prepared messages, YOU press send. The app only logs which account sent what, and when ----
  var BT = { mode: 1, find: "", edits: {} }, CAP = 50, FOLLOW_DAYS = 3;
  function lsGet(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  // reply / message2 / follow-up flags live in the synced state: map[id] = [1, timestamp]
  function has(k, id) { var r = S[k][id]; return !!(r && r[0]); }
  function flag(k, id) { S[k][id] = [1, Date.now()]; persist(); Sync.touch(); }
  (function () { // move flags saved by v1.3 on this device into the synced state
    [["bt_rep", "r"], ["bt_m2", "m"]].forEach(function (p) {
      var old = lsGet(p[0], null); if (!old) return;
      for (var id in old) if (!S[p[1]][id]) S[p[1]][id] = [1, old[id]];
      persist(); try { localStorage.removeItem(p[0]); } catch (e) {}
    });
  })();
  function senders() { return (S.c.snd && S.c.snd[0]) || lsGet("snd", ["فيس 1", "فيس 2", "فيس 3", "فيس 4", "فيس 5", "واتس 1", "واتس 2", "واتس 3"]); }
  function curSender() { var s = senders(), c = lsGet("snd_cur", s[0]); return s.indexOf(c) > -1 ? c : s[0]; }
  function sentToday(name) {
    var sod = startOfDay(), n = 0;
    for (var id in S.s) { var r = S.s[id]; if (r && r[0] === 1 && r[1] >= sod && r[2] === name) n++; }
    return n;
  }
  function pick(arr, id) { return arr[id % arr.length]; }
  function bankKey(l, step) {
    if (step === 1) return l.cat === "repair" ? "m1_repair" : "m1";
    if (step === 3) return "follow";
    return l.cat === "repair" ? "m2_repair" : l.cat === "cafe" ? "m2_cafe" : "m2_site";
  }
  function variantOf(l) { var k = bankKey(l, 1); return k + ":" + (l.id % window.MSGS[k].length); }
  function msgFor(l, step) {
    var e = BT.edits[l.id + ":" + step];
    return e != null ? e : pick(window.MSGS[bankKey(l, step)], l.id).replace(/\{name\}/g, l.name);
  }
  var RANK = { strong: 0, medium: 1, weak: 2 };
  function newBatch() {
    var q = LEADS.filter(function (l) { return !isSent(l.id) && l.score !== "weak"; })
      .sort(function (a, b) { return (RANK[a.score] - RANK[b.score]) || (a.id - b.id); })
      .slice(0, 50).map(function (l) { return l.id; });
    lsSet("bt_q", q); return q;
  }
  function byId(id) { for (var i = 0; i < LEADS.length; i++) if (LEADS[i].id === id) return LEADS[i]; }
  function renderBatch() {
    var cur = curSender(), n = sentToday(cur), over = n >= CAP;
    var h = '<div class="bt-top"><select data-btsel="1">' + senders().map(function (s) {
      return "<option" + (s === cur ? " selected" : "") + ">" + esc(s) + "</option>"; }).join("") + "</select>" +
      '<button data-bt="rename">تعديل الأسماء</button></div>' +
      '<p class="bt-cap">اليوم من <b>' + esc(cur) + '</b>: <b class="' + (over ? "over" : "") + '">' + n + "/" + CAP + "</b>" + (over ? " — وصلت الحد، بدّل الحساب" : "") + "</p>" +
      '<div class="bt-top"><button data-bt="m1" class="' + (BT.mode === 1 ? "on" : "") + '">رسالة 1 (جدد)</button>' +
      '<button data-bt="m2" class="' + (BT.mode === 2 ? "on" : "") + '">رسالة 2 (ردّوا)</button>' +
      '<button data-bt="m3" class="' + (BT.mode === 3 ? "on" : "") + '">متابعة (' + dueFollow().length + ")</button></div>";
    if (BT.mode === 1) {
      var q = lsGet("bt_q", null) || newBatch();
      q = q.filter(function (id) { return !isSent(id); });
      lsSet("bt_q", q);
      if (!q.length) h += '<div class="bt-card"><p>الدفعة خلصت 🎉</p><div class="bt-acts"><button data-bt="newb">ابدأ دفعة 50 جديدة</button></div></div>';
      else {
        var l = byId(q[0]), fbS = l.fb.indexOf("/search/") > -1;
        h += '<p class="bt-cap">باقي في الدفعة: ' + q.length + "</p>" +
          '<div class="bt-card" data-id="' + l.id + '"><h3>' + esc(l.name) + "</h3><small>" + esc([t("cat_" + l.cat), l.city, l.score ? t("score_" + l.score) : ""].filter(Boolean).join(" · ")) + "</small>" +
          '<textarea id="bt-msg">' + esc(msgFor(l, 1)) + "</textarea>" +
          '<div class="bt-acts"><button data-bt="fb">' + (fbS ? "فيس (بحث): انسخ وافتح" : "فيس: انسخ وافتح") + "</button>" +
          (l.phone ? '<button data-bt="wa">واتس</button>' : "") + "</div>" +
          '<div class="bt-acts" style="margin-top:8px"><button class="ok" data-bt="sent">اتبعتت ✓ التالي</button><button class="sec" data-bt="skip">تخطي</button></div></div>';
      }
    } else if (BT.mode === 2) {
      var ready = LEADS.filter(function (l) { return has("r", l.id) && !has("m", l.id); });
      h += "<h2>ردّوا عليك — رسالة 2 (" + ready.length + ")</h2>";
      if (!ready.length) h += '<p class="bt-cap">لسه حد ما سجلتلوش رد.</p>';
      ready.forEach(function (l) { h += stepCard(l, 2); });
      h += "<h2>مستنيين رد</h2>" + '<input id="bt-find" placeholder="دوّر باسم المحل اللي رد" value="' + esc(BT.find) + '"><div id="bt-wait">' + waitRows() + "</div>";
    } else {
      var due = dueFollow();
      h += "<h2>محتاجين متابعة (" + due.length + ")</h2>" +
        '<p class="bt-cap">عدّى ' + FOLLOW_DAYS + " أيام ومردّوش. متابعة واحدة بس لكل محل.</p>";
      due.slice(0, 20).forEach(function (l) { h += stepCard(l, 3); });
      if (!due.length) h += '<p class="bt-cap">مفيش حد محتاج متابعة النهارده.</p>';
    }
    $("bt").innerHTML = h;
  }
  function who(l) { var r = S.s[l.id] || []; return [r[2], r[4]].filter(Boolean).join(" · "); }
  function stepCard(l, step) {
    var d = Math.floor((Date.now() - sentAt(l.id)) / 864e5);
    return '<div class="bt-card" data-id="' + l.id + '" data-step="' + step + '"><h3>' + esc(l.name) + "</h3><small>" + esc(who(l)) + (step === 3 ? " · من " + d + " يوم" : "") + "</small>" +
      "<textarea>" + esc(msgFor(l, step)) + "</textarea>" +
      '<div class="bt-acts"><button data-bt="fb2">فيس: انسخ وافتح</button>' + (l.phone ? '<button data-bt="wa2">واتس</button>' : "") +
      '</div><div class="bt-acts" style="margin-top:8px"><button class="ok" data-bt="' + (step === 2 ? "sent2" : "sentf") + '">اتبعتت ✓</button>' +
      (step === 3 ? '<button class="sec" data-bt="replied">رد عليا</button>' : "") + "</div></div>";
  }
  function waitRows() {
    var q = BT.find.trim().toLowerCase();
    return LEADS.filter(function (l) { return isSent(l.id) && !has("r", l.id) && (!q || l.name.toLowerCase().indexOf(q) > -1); })
      .sort(function (a, b) { return sentAt(b.id) - sentAt(a.id); }).slice(0, 25).map(function (l) {
        return '<div class="bt-row" data-id="' + l.id + '"><span>' + esc(l.name.slice(0, 32)) + " <small>" + esc(who(l)) + '</small></span><button data-bt="replied">رد عليا ✓</button></div>';
      }).join("");
  }
  function dueFollow() {
    var limit = Date.now() - FOLLOW_DAYS * 864e5;
    return LEADS.filter(function (l) { return isSent(l.id) && sentAt(l.id) <= limit && !has("r", l.id) && !has("f", l.id); })
      .sort(function (a, b) { return sentAt(b.id) - sentAt(a.id); });
  }
  // ---- what gets replies ----
  function renderRates() {
    var sent = LEADS.filter(function (l) { return isSent(l.id); });
    function table(title, keyOf, label) {
      var g = {};
      sent.forEach(function (l) {
        var k = keyOf(l); if (!k) return;
        g[k] = g[k] || [0, 0]; g[k][0]++; if (has("r", l.id)) g[k][1]++;
      });
      var keys = Object.keys(g).sort(function (a, b) { return g[b][1] / g[b][0] - g[a][1] / g[a][0] || g[b][0] - g[a][0]; });
      if (!keys.length) return "";
      return "<h3>" + title + "</h3>" + keys.map(function (k) {
        var n = g[k][0], y = g[k][1];
        return '<div class="bt-row"><span>' + esc(label(k)) + (n < 20 ? " <small>(عينة صغيرة)</small>" : "") + "</span><b>" + Math.round(y / n * 100) + "% <small>" + y + "/" + n + "</small></b></div>";
      }).join("");
    }
    var total = sent.filter(function (l) { return has("r", l.id); }).length;
    $("rates").innerHTML = "<h2>إيه اللي بيجيب رد</h2><p class=\"bt-cap\">ردّ " + total + " من " + sent.length + ". النسب دقيقة بس لو بتسجّل كل رد.</p>" +
      table("حسب النوع", function (l) { return l.cat; }, function (k) { return t("cat_" + k); }) +
      table("حسب الحساب", function (l) { return S.s[l.id][3] ? S.s[l.id][2] : ""; }, function (k) { return k; }) +
      table("حسب الرسالة الأولى", function (l) { return S.s[l.id][3] || ""; }, function (k) {
        var p = k.split(":"), m = (window.MSGS[p[0]] || [])[+p[1]] || k;
        return (p[0] === "m1_repair" ? "صيانة: " : "") + m.replace(/\s+/g, " ").slice(0, 40) + "…";
      });
  }
  function copyText(s) {
    try { if (navigator.clipboard) { navigator.clipboard.writeText(s); return; } } catch (e) {}
    var ta = document.createElement("textarea"); ta.value = s; document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e) {} ta.remove();
  }
  function btClick(el) {
    var a = el.dataset.bt, box = el.closest("[data-id]"), id = box ? +box.dataset.id : 0, l = id ? byId(id) : null;
    if (a === "m3") { BT.mode = 3; return renderBatch(); }
    var ta = box && box.querySelector("textarea"), txt = ta ? ta.value : "";
    if (a === "m1" || a === "m2") { BT.mode = a === "m1" ? 1 : 2; return renderBatch(); }
    if (a === "newb") { newBatch(); return renderBatch(); }
    if (a === "rename") {
      var v = window.prompt("أسماء الحسابات، مفصولة بفاصلة", senders().join("،"));
      if (v) { var arr = v.split(/[,،]/).map(function (x) { return x.trim(); }).filter(Boolean); if (arr.length) { S.c.snd = [arr, Date.now()]; persist(); Sync.touch(); lsSet("snd_cur", arr[0]); } }
      return renderBatch();
    }
    if (a === "fb" || a === "fb2") { copyText(txt); window.open(l.fb, "_blank", "noopener"); el.textContent = "اتنسخت ✓ الزق في الماسنجر"; return; }
    if (a === "wa" || a === "wa2") { window.open("https://wa.me/" + waNumber(l.phone) + "?text=" + encodeURIComponent(txt), "_blank", "noopener"); return; }
    if (a === "sent") {
      var cur = curSender();
      if (sentToday(cur) >= CAP && !window.confirm("وصلت " + CAP + " النهارده من " + cur + ". تكمل؟")) return;
      S.s[id] = [1, Date.now(), cur, variantOf(l), getWho()]; persist(); Sync.touch(); renderBar();
      return renderBatch();
    }
    if (a === "skip") { var q = lsGet("bt_q", []); q.push(q.shift()); lsSet("bt_q", q); return renderBatch(); }
    if (a === "replied") { flag("r", id); return renderBatch(); }
    if (a === "sent2") { flag("m", id); return renderBatch(); }
    if (a === "sentf") { flag("f", id); return renderBatch(); }
  }
  document.addEventListener("input", function (e) {
    var el = e.target;
    if (el.id === "bt-find") { BT.find = el.value; $("bt-wait").innerHTML = waitRows(); return; }
    if (el.tagName === "TEXTAREA" && el.closest("#bt")) {
      var box = el.closest("[data-id]"); BT.edits[box.dataset.id + ":" + (box.dataset.step || 1)] = el.value;
    }
  });
  document.addEventListener("change", function (e) {
    if (e.target.dataset && e.target.dataset.btsel) { lsSet("snd_cur", e.target.value); renderBatch(); }
  });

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
      if (a && (a.tagName === "TEXTAREA" || a.id === "bt-find")) return; // do not steal focus while typing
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
    if (el.dataset.bt) return btClick(el);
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

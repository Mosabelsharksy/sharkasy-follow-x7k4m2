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
  function getWho() { try { return localStorage.getItem("who") || ""; } catch (e) { return ""; } }

  // leads arrive encrypted (data.enc.js) and are filled in by unlock()
  var CATS = ["cafe", "repair", "gifts", "showroom", "realestate", "travel", "gym", "other", "reels", "teacher"], LEADS = [], CAT_LIST = [], META = {};
  var shown = PAGE, lastStatus = "wait";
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

  // ---- sections: add a new one here. A section whose cats have no leads shows as "soon" ----
  var SECTIONS = [
    { k: "repair", name: "أداة الصيانة", cats: ["repair"] },
    { k: "sites", name: "مواقع", cats: ["gifts", "cafe", "realestate", "showroom", "travel", "gym", "other"] },
    { k: "reels", name: "فيديوهات ريلز", cats: ["reels"] },
    { k: "teachers", name: "المدرسين", cats: ["teacher"] }
  ];
  var COUNTRIES = [["eg", "مصر"], ["ksa", "السعودية"], ["uae", "الإمارات"]];
  var TIERS = [["a", "أقل من ألف", 0, 1e3], ["b", "1 – 5 آلاف", 1e3, 5e3], ["c", "5 – 20 ألف", 5e3, 2e4], ["d", "20 – 100 ألف", 2e4, 1e5], ["e", "أكتر من 100 ألف", 1e5, 1e12], ["x", "مش معروف"]];
  var SORTS = [["def", "الترتيب العادي"], ["score", "الأقوى الأول"], ["fhi", "المتابعين: الأكتر الأول"], ["flo", "المتابعين: الأقل الأول"]];
  var CITIES = [["إسكندرية", /سكندرية/], ["القاهرة", /القاهرة|العاصمة الإدارية/], ["الجيزة", /الجيزة/], ["الشارقة", /الشارقة/], ["دبي", /دبي/], ["عجمان", /عجمان/], ["أبوظبي", /أبو ?ظبي/], ["الرياض", /الرياض/], ["جدة", /جدة/], ["الدمام", /الدمام/], ["المدينة المنورة", /المدينة المنورة/]];

  function blankF() { return { st: "todo", q: "", country: "all", tier: "all", sc: "all", city: "all", sort: "def" }; }
  var NAV = { sec: null, cat: null }, F = blankF(), panel = false;

  function country(l) { return l.ksa ? "ksa" : l.uae ? "uae" : "eg"; }
  // some Saudi pages carry an Egyptian city in the source data: do not show or filter by it
  function shownCity(l) { return country(l) !== "eg" && /القاهرة|سكندرية|الجيزة/.test(l.city || "") ? "" : l.city || ""; }
  function cityOf(l) {
    var c = shownCity(l);
    if (!c || c.indexOf("مش مكتوبة") > -1) return "";
    for (var i = 0; i < CITIES.length; i++) if (CITIES[i][1].test(c)) return CITIES[i][0];
    return c.split(/[،(]/)[0].trim();
  }
  function tierOf(l) {
    if (l.fn == null) return "x";
    for (var i = 0; i < TIERS.length; i++) if (l.fn >= TIERS[i][2] && l.fn < TIERS[i][3]) return TIERS[i][0];
    return "x";
  }
  function folText(l) {
    if (l.fn == null) return l.fol || "";
    return (l.fn >= 1000 ? Math.floor(l.fn / 100) / 10 + " ألف" : l.fn) + " متابع"; // round down: matches the tiers
  }
  function secOf(k) { return SECTIONS.filter(function (s) { return s.k === k; })[0]; }
  function pool(sec, c) {
    var s = secOf(sec);
    return LEADS.filter(function (l) { return (!s || s.cats.indexOf(l.cat) > -1) && (!c || c === "all" || l.cat === c); });
  }
  function secLabel(sec, c) {
    var s = secOf(sec);
    if (!s) return "كل حاجة";
    return c && c !== "all" ? t("cat_" + c) : s.name;
  }
  function match(l, f, skip) { // skip = the dimension being counted
    var done = isSent(l.id);
    if (skip !== "st" && (f.st === "todo" ? done : f.st === "done" ? !done : f.st === "rep" ? !has("r", l.id) : false)) return false;
    if (skip !== "country" && f.country !== "all" && country(l) !== f.country) return false;
    if (skip !== "tier" && f.tier !== "all" && tierOf(l) !== f.tier) return false;
    if (skip !== "sc" && f.sc !== "all" && l.score !== f.sc) return false;
    if (skip !== "city" && f.city !== "all" && cityOf(l) !== f.city) return false;
    var q = f.q.trim().toLowerCase();
    return !q || l.name.toLowerCase().indexOf(q) > -1 || String(l.phone || "").replace(/\s/g, "").indexOf(q) > -1;
  }
  function sortRows(rows, by) {
    if (by === "score") rows.sort(function (a, b) { return (RANK[a.score] - RANK[b.score]) || (a.id - b.id); });
    if (by === "fhi") rows.sort(function (a, b) { return (b.fn == null ? -1 : b.fn) - (a.fn == null ? -1 : a.fn); });
    if (by === "flo") rows.sort(function (a, b) { return (a.fn == null ? 1e12 : a.fn) - (b.fn == null ? 1e12 : b.fn); });
    return rows;
  }
  function filtered() { return sortRows(pool(NAV.sec, NAV.cat).filter(function (l) { return match(l, F); }), F.sort); }

  var ICONS = {
    repair: "M14.7 6.3a4 4 0 00-5.4 5.2L3 17.8V21h3.2l6.3-6.3a4 4 0 005.2-5.4l-2.8 2.8-2.9-.9-.9-2.9z",
    sites: "M3 5h18v14H3zM3 9h18M6 7h.01M9 7h.01",
    reels: "M4 4h16v16H4zM10 9l5 3-5 3z",
    teachers: "M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5",
    gifts: "M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C9 7 7 6 8 4s4 0 4 3c0-3 3-5 4-3s-1 3-4 3",
    cafe: "M4 9h13v6a5 5 0 01-5 5H9a5 5 0 01-5-5zM17 11h2a2.5 2.5 0 010 5h-2M8 3v3M12 3v3",
    realestate: "M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6",
    showroom: "M4 10l1-6h14l1 6M4 10c0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0M5 13v7h14v-7",
    travel: "M10 13l-7-3 2-2 7 1 5-5c2-2 5 0 3 3l-5 5 1 7-2 2-3-7-4 4v3l-2-3-3-2h3z",
    gym: "M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10",
    other: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"
  };
  function icon(k) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (ICONS[k] || ICONS.other) + '"/></svg>';
  }
  function pct(n, of) { return of && n ? Math.max(6, Math.min(100, Math.round(n / of * 100))) : 0; }
  function tile(go, key, name, list, i) {
    var attrs = ' data-c="' + key + '" style="--i:' + i + ";";
    if (!list.length) return '<div class="sq soon"' + attrs + '">' + icon(key) + "<span>" + esc(name) + "</span><b>قريباً</b></div>";
    var s = stats(list);
    return '<button class="sq"' + attrs + "--p:" + pct(s.sent, s.total) + '%" data-go="' + go + '">' + icon(key) + "<span>" + esc(name) + "</span><b>" + s.rem +
      "</b><small>لسه من " + s.total + (s.today ? " · النهارده " + s.today : "") + "</small></button>";
  }
  function todayStrip() { // today's count per sender; opens "حساباتي"
    var n = todayCounts(), total = 0;
    for (var k in n) total += n[k];
    return '<button class="today" data-view="acc"><div class="today-top"><b>' + total + '</b><span>رسالة النهارده من السبعة</span></div><div class="meter">' +
      ACC_KEYS.map(function (k) {
        return '<i class="' + (isWa(k) ? "wa" : "fb") + '" style="--p:' + pct(n[k] || 0, CAP) + '%" title="' + esc(account(k).name) + '"><em>' + (n[k] || (isWa(k) ? "☎" : "f")) + "</em></i>";
      }).join("") + "</div></button>";
  }
  var homeShown = null; // the deal-in animation plays only when the screen changes, not on every re-render
  function renderHome() {
    var s = secOf(NAV.sec), h, key = NAV.sec || "home";
    if (!s) {
      h = todayStrip() + '<div class="sqs main">' + SECTIONS.map(function (x, i) {
        return tile(x.k + (x.cats.length === 1 ? "|all" : "|"), x.k, x.name, pool(x.k), i + 1);
      }).join("") + "</div>" + '<button class="all-btn" data-go="all|all">دوّر في كل الليدز (' + LEADS.length + ")</button>";
    } else {
      h = '<div class="crumb"><button data-back="1">→ رجوع</button><h2>' + esc(s.name) + '</h2></div><div class="sqs">' +
        s.cats.filter(function (c) { return CAT_LIST.indexOf(c) > -1; }).map(function (c, i) { return tile(s.k + "|" + c, c, t("cat_" + c), pool(s.k, c), i); }).join("") +
        "</div>" + '<button class="all-btn" data-go="' + s.k + '|all">كل اللي في ' + esc(s.name) + " (" + pool(s.k).length + ")</button>";
    }
    $("home").classList.toggle("enter", homeShown !== key);
    homeShown = key;
    $("home").innerHTML = h;
  }

  function chipRow(title, dim, options) {
    var base = pool(NAV.sec, NAV.cat).filter(function (l) { return match(l, F, dim); });
    var keyOf = dim === "country" ? country : dim === "tier" ? tierOf : function (l) { return l.score; };
    var n = {};
    base.forEach(function (l) { n[keyOf(l)] = (n[keyOf(l)] || 0) + 1; });
    var live = options.filter(function (o) { return n[o[0]] || F[dim] === o[0]; });
    if (live.length < 2 && F[dim] === "all") return "";
    return '<p class="fl">' + title + '</p><div class="fchips">' + [["all", "الكل"]].concat(live).map(function (o) {
      return '<button class="' + (F[dim] === o[0] ? "on" : "") + '" data-f="' + dim + ":" + o[0] + '">' + esc(o[1]) + "<b>" + (o[0] === "all" ? base.length : n[o[0]] || 0) + "</b></button>";
    }).join("") + "</div>";
  }
  function selectRow(dim, options) {
    return '<select data-sel="' + dim + '">' + options.map(function (o) {
      return '<option value="' + esc(o[0]) + '"' + (F[dim] === o[0] ? " selected" : "") + ">" + esc(o[1]) + "</option>";
    }).join("") + "</select>";
  }
  function activeCount() { return ["country", "tier", "sc", "city"].filter(function (d) { return F[d] !== "all"; }).length + (F.sort !== "def" ? 1 : 0); }
  function renderFilters(total) {
    var n = activeCount(), todo = batchRows(NAV.sec, NAV.cat, F).length;
    $("crumb").innerHTML = '<button data-back="1">→ رجوع</button><h2>' + esc(secLabel(NAV.sec, NAV.cat)) + "</h2>";
    $("seg").innerHTML = [["todo", t("filter_todo")], ["done", t("filter_done")], ["all", t("filter_all")]].map(function (o) {
      return '<button class="' + (o[0] === F.st ? "on" : "") + '" data-f="st:' + o[0] + '">' + esc(o[1]) + "</button>";
    }).join("");
    var h = '<div class="fhead"><button data-fx="panel" class="' + (panel || n ? "on" : "") + '">فلترة' + (n ? " (" + n + ")" : "") + (panel ? " ▲" : " ▼") + "</button>" +
      (n || F.q ? '<button data-fx="clear">امسح</button>' : "") + "<span>" + total + " نتيجة</span></div>";
    if (panel) {
      var cityBase = pool(NAV.sec, NAV.cat).filter(function (l) { return match(l, F, "city"); }), cn = {};
      cityBase.forEach(function (l) { var c = cityOf(l); if (c) cn[c] = (cn[c] || 0) + 1; });
      var cities = Object.keys(cn).sort(function (a, b) { return cn[b] - cn[a]; }).map(function (c) { return [c, c + " (" + cn[c] + ")"]; });
      if (F.city !== "all" && !cn[F.city]) cities.unshift([F.city, F.city + " (0)"]);
      h += '<div class="fpanel">' + chipRow("البلد", "country", COUNTRIES) + chipRow("المتابعين", "tier", TIERS) +
        chipRow("التقييم", "sc", ["strong", "medium", "weak"].map(function (k) { return [k, t("score_" + k)]; })) +
        '<p class="fl">المدينة والترتيب</p><div class="fsel">' + selectRow("city", [["all", "كل المدن"]].concat(cities)) + selectRow("sort", SORTS) + "</div></div>";
    }
    if (todo) h += '<button class="mkbatch" data-fx="batch">ابعت دفعة من دول (' + Math.min(todo, 50) + ")</button>";
    $("fbar").innerHTML = h;
  }

  var noteIcon = '<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>';

  function vidLink(l) {
    return l.vid ? '<a class="pg vid" href="' + esc(l.vid) + '" target="_blank" rel="noopener">▶ الفيديو اللي هتشتغل عليه' + (l.vd ? " <bdi>" + esc(l.vd.split("-").reverse().join("/")) + "</bdi>" : "") + "</a>" : "";
  }
  function extraHtml(l) {
    var h = "";
    if (l.offer) h += '<p class="x offer"><b>' + esc(t("lbl_offer")) + ":</b> " + esc(l.offer) + "</p>";
    if (l.idea) h += '<p class="x idea"><b>' + esc(t("lbl_idea")) + ":</b> " + esc(l.idea) + "</p>";
    if (l.why) h += '<p class="x why">' + esc(l.why) + "</p>";
    return h + vidLink(l);
  }

  function cardHtml(l, i) {
    var done = isSent(l.id), note = noteOf(l.id), wa = waLink(l);
    function tag(x, cls) { return x ? "<em" + (cls ? ' class="' + cls + '"' : "") + ">" + esc(x) + "</em>" : ""; }
    var tags = tag(NAV.cat === "all" ? t("cat_" + l.cat) : "") + tag(l.score ? t("score_" + l.score) : "", "s-" + l.score) +
      tag(folText(l)) + tag(shownCity(l)) + tag(l.ksa ? t("tag_ksa") : "") + tag(l.uae ? t("tag_uae") : "") +
      tag(t(l.type === "w" ? "type_w" : "type_p")) + tag(done && S.s[l.id][2] ? "من " + accName(S.s[l.id][2]) : "", "by");
    var fbLabel = l.fb.indexOf("/search/") > -1 ? t("btn_facebook_search") : t("btn_facebook");
    return '<article class="card' + (done ? " done" : "") + '" data-id="' + l.id + '" data-c="' + l.cat + '" style="animation-delay:' + Math.min(i, 8) * 40 + 'ms">' +
      '<div class="row"><div><h3>' + esc(l.name) + '</h3><div class="tags">' + tags + "</div>" +
      (l.phone ? '<span class="phone">' + esc(l.phone) + "</span>" : "") +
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
    var browse = !!(NAV.sec && NAV.cat);
    $("home").hidden = browse; $("browse").hidden = !browse;
    if (!browse) return renderHome();
    homeShown = null;
    $("browse").dataset.c = NAV.cat === "all" ? NAV.sec : NAV.cat;
    if ($("q").value !== F.q) $("q").value = F.q;
    renderRows();
  }
  function renderRows() {
    var rows = filtered();
    renderFilters(rows.length);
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
    $("v-acc").hidden = v !== "acc";
    $("v-more").hidden = v !== "more";
    if (v === "batch") BT.mode = 1;
    $("sheet").hidden = true;
    document.querySelectorAll("nav button").forEach(function (b) { b.classList.toggle("on", b.dataset.view === (v === "batch" ? v : "more")); });
    if (v === "stats") renderStats();
    if (v === "batch") renderBatch();
    if (v === "acc") { ACC.open = ""; renderAcc(); }
    if (v === "list") { homeShown = null; renderAll(); }
    window.scrollTo(0, 0);
  }

  function renderAll() { renderList(); renderBar(); }
  function goTo(sec, c) {
    NAV = { sec: sec, cat: c }; F = blankF(); panel = false; shown = PAGE;
    try { history.pushState(NAV, ""); } catch (e) {}
    renderList(); window.scrollTo(0, 0);
  }
  function refresh() { renderAll(); if (statsVisible()) renderStats(); if (!$("v-batch").hidden) renderBatch(); if (!$("v-acc").hidden) renderAcc(); }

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
      if (isSent(l.id) && sentAt(l.id) >= sod) { var w = accName(S.s[l.id][2]) || "؟"; by[w] = (by[w] || 0) + 1; }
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
  // ---- the seven senders: 5 Facebook accounts + 2 phone numbers. Names only, never passwords ----
  var ACC_KEYS = ["fb1", "fb2", "fb3", "fb4", "fb5", "wa1", "wa2"], KIND = { 1: "رسالة أولى", 2: "رسالة 2", 3: "متابعة" };
  function isWa(k) { return k.charAt(0) === "w"; }
  function oldNames() { return (S.c.snd && S.c.snd[0]) || lsGet("snd", []); } // names typed in v1.3/v1.4
  function account(k) {
    var saved = ((S.c.acc && S.c.acc[0]) || {})[k] || {};
    return { k: k, name: saved.name || oldNames()[ACC_KEYS.indexOf(k)] || (isWa(k) ? "رقم " : "فيس ") + k.slice(2), num: saved.num || "" };
  }
  function accKey(v) { // value stored in a send record -> account key, or "" if unknown
    if (!v) return "";
    if (ACC_KEYS.indexOf(v) > -1) return v;
    var m = /^(فيس|واتس) (\d)$/.exec(v);
    if (m) { var k = (m[1] === "فيس" ? "fb" : "wa") + m[2]; return ACC_KEYS.indexOf(k) > -1 ? k : ""; }
    return ACC_KEYS[oldNames().indexOf(v)] || "";
  }
  function accName(v) { var k = accKey(v); return k ? account(k).name : (v || ""); }
  function curSender() { return accKey(lsGet("snd_cur", "fb1")) || "fb1"; }
  // ?acc=1..5 (desktop shortcut per Chrome profile) picks that Facebook sender on open
  var qAcc = /[?&]acc=([1-5])(&|$)/.exec(location.search);
  if (qAcc) lsSet("snd_cur", "fb" + qAcc[1]);
  function allSends() {
    var out = [];
    [["s", 1], ["m", 2], ["f", 3]].forEach(function (p) {
      for (var id in S[p[0]]) { var r = S[p[0]][id]; if (r && r[0] === 1) out.push({ id: +id, ts: r[1], kind: p[1], k: accKey(r[2]) }); }
    });
    return out;
  }
  function todayCounts() {
    var sod = startOfDay(), n = {};
    allSends().forEach(function (x) { if (x.ts >= sod) n[x.k] = (n[x.k] || 0) + 1; });
    return n;
  }
  function sentToday(k) { return todayCounts()[k] || 0; }
  function senderGrid(attr) {
    var cur = curSender(), n = todayCounts();
    return '<div class="snd">' + ACC_KEYS.map(function (k) {
      var count = n[k] || 0;
      return "<button " + attr + '="' + k + '" class="' + (isWa(k) ? "wa" : "fb") + (k === cur ? " on" : "") + (count >= CAP ? " over" : "") + '" style="--p:' + pct(count, CAP) + '%"><i>' +
        (isWa(k) ? "☎" : "f") + "</i><span>" + esc(account(k).name) + "</span><b>" + count + "/" + CAP + "</b></button>";
    }).join("") + "</div>";
  }
  function sendButtons(l, k) {
    var a = account(k), h;
    if (!isWa(k)) h = '<div class="bt-acts"><button data-bt="fb">' + (l.fb.indexOf("/search/") > -1 ? "انسخ وافتح (بحث فيس)" : "انسخ وافتح") + "</button></div>";
    else if (l.phone) h = '<div class="bt-acts"><button data-bt="wa">واتساب</button></div>';
    else h = '<p class="bt-warn">المحل ده مالوش رقم. اختار حساب فيس.</p>';
    return h + '<a class="pg" href="' + esc(l.fb) + '" target="_blank" rel="noopener">' + (l.fb.indexOf("/search/") > -1 ? "دوّر عليه في الفيس" : "صفحته على الفيس") + "</a>" +
      (l.fb.indexOf("/search/") > -1 ? "" : '<a class="pg" href="https://www.facebook.com/search/top?q=' + encodeURIComponent(l.name) + '" target="_blank" rel="noopener">الصفحة مش بتفتح؟ دوّر باسمه</a>');
  }
  function okToSend(l, k, first) {
    if (isWa(k) && !l.phone) { window.alert("المحل ده مالوش رقم. اختار حساب فيس."); return false; }
    if (sentToday(k) >= CAP && !window.confirm("وصلت " + CAP + " النهارده من " + account(k).name + ". تكمل؟")) return false;
    var orig = first ? "" : accKey((S.s[l.id] || [])[2]);
    return !orig || orig === k || window.confirm("أول رسالة للمحل ده اتبعتت من " + account(orig).name + ". تسجّل دي من " + account(k).name + "؟");
  }
  // sheet: "which account did you send from?" (list view)
  var sheetId = 0;
  function openSheet(id) {
    sheetId = id;
    $("sheet").innerHTML = '<div class="sheet-box"><h3>بعتّ لـ ' + esc(byId(id).name) + " من أنهي؟</h3>" + senderGrid('data-sheet="pick" data-k') +
      '<button class="sheet-x" data-sheet="x">إلغاء</button></div>';
    $("sheet").hidden = false;
  }
  function sheetClick(el) {
    if (el.dataset.sheet === "pick") {
      var k = el.dataset.k;
      if (!okToSend(byId(sheetId), k, true)) return;
      lsSet("snd_cur", k);
      S.s[sheetId] = [1, Date.now(), k, "", getWho()]; persist(); Sync.touch(); renderAll();
      toast("اتسجّلت من " + account(k).name + " ✓");
    }
    $("sheet").hidden = true;
  }
  // ---- "حساباتي": what each of the seven sent, and to whom ----
  var ACC = { open: "", n: 100 };
  function renderAcc() {
    var all = allSends().filter(function (x) { return byId(x.id); }), sod = startOfDay(), sow = startOfWeek(), h = "";
    function of(k) { return all.filter(function (x) { return x.k === (k === "?" ? "" : k); }).sort(function (a, b) { return b.ts - a.ts; }); }
    function nums(list) {
      return {
        today: list.filter(function (x) { return x.ts >= sod; }).length,
        week: list.filter(function (x) { return x.ts >= sow; }).length,
        total: list.length,
        rep: list.filter(function (x) { return x.kind === 1 && has("r", x.id); }).length
      };
    }
    if (!ACC.open) {
      h = "<h2>حساباتي</h2><div class=\"acc-grid\">" + ACC_KEYS.map(function (k) {
        var a = account(k), n = nums(of(k));
        return '<button class="acc-card ' + (isWa(k) ? "wa" : "fb") + '" data-acc="' + k + '" style="--p:' + pct(n.today, CAP) + "%;animation-delay:" + ACC_KEYS.indexOf(k) * 35 + 'ms"><i>' + (isWa(k) ? "☎" : "f") + "</i><span>" + esc(a.name) + "</span>" +
          (a.num ? "<small>" + esc(a.num) + "</small>" : "") + "<b>" + n.today + "<em>من " + CAP + " النهارده</em></b>" +
          "<small>الأسبوع " + n.week + " · الكل " + n.total + "</small></button>";
      }).join("") + "</div>";
      var un = of("?").length;
      if (un) h += '<button class="acc-un" data-acc="?">رسايل من غير حساب محدد: ' + un + "</button>";
      h += '<p class="bt-cap">دوس على أي مربع تشوف بعت لمين، وتغيّر اسمه. أسماء بس، متكتبش أي باسورد.</p>';
    } else {
      var k = ACC.open, list = of(k), n2 = nums(list);
      h = '<button class="acc-back" data-acc="back">→ رجوع</button><h2>' + esc(k === "?" ? "من غير حساب محدد" : account(k).name) + "</h2>";
      if (k !== "?") {
        h += '<div class="acc-edit"><label>الاسم<input id="acc-name" autocomplete="off" value="' + esc(account(k).name) + '"></label>' +
          (isWa(k) ? '<label>رقم التليفون<input id="acc-num" type="tel" inputmode="tel" autocomplete="off" value="' + esc(account(k).num) + '"></label>' : "") +
          '<button data-acc="save">حفظ</button></div>';
      }
      h += '<p class="bt-cap">النهارده ' + n2.today + " · الأسبوع " + n2.week + " · الكل " + n2.total + "</p>";
      h += list.slice(0, ACC.n).map(function (x) {
        var l = byId(x.id);
        return '<div class="bt-row"><span><a href="' + esc(l.fb) + '" target="_blank" rel="noopener">' + esc(l.name.slice(0, 34)) + "</a><br><small>" +
          esc(KIND[x.kind] + " · " + new Date(x.ts).toLocaleString("ar-EG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })) + "</small></span>" +
          "</div>";
      }).join("") || '<p class="bt-cap">لسه ما اتبعتش حاجة من هنا.</p>';
      if (list.length > ACC.n) h += '<button class="acc-un" data-acc="more">المزيد (' + (list.length - ACC.n) + ")</button>";
    }
    $("acc").innerHTML = h;
  }
  function accClick(el) {
    var v = el.dataset.acc;
    if (v === "back") ACC.open = "";
    else if (v === "more") ACC.n += 100;
    else if (v === "save") {
      var all = {}, old = (S.c.acc && S.c.acc[0]) || {}, key;
      for (key in old) all[key] = old[key];
      all[ACC.open] = { name: $("acc-name").value.trim(), num: $("acc-num") ? $("acc-num").value.trim() : "" };
      S.c.acc = [all, Date.now()]; persist(); Sync.touch();
      ACC.open = "";
    } else { ACC.open = v; ACC.n = 100; }
    renderAcc(); window.scrollTo(0, 0);
  }
  function pick(arr, id) { return arr[id % arr.length]; }
  function bankKey(l, step) {
    if (step === 1) return l.cat === "repair" ? "m1_repair" : l.cat === "reels" ? "m1_reels" : "m1";
    if (step === 3) return "follow";
    return l.cat === "reels" ? "m2_reels" : l.cat === "repair" ? "m2_repair" : l.cat === "cafe" ? "m2_cafe" : "m2_site";
  }
  function variantOf(l) { var k = bankKey(l, 1); return k + ":" + (l.id % window.MSGS[k].length); }
  function msgFor(l, step) {
    var e = BT.edits[l.id + ":" + step];
    return e != null ? e : pick(window.MSGS[bankKey(l, step)], l.id).replace(/\{name\}/g, l.name);
  }
  var RANK = { strong: 0, medium: 1, weak: 2 };
  function batchRows(sec, c, f) { // unsent leads of a choice; weak ones only if asked for
    var rows = pool(sec, c).filter(function (l) { return !isSent(l.id) && (f.sc !== "all" || l.score !== "weak") && match(l, f, "st"); });
    return sortRows(rows, f.sort === "def" ? "score" : f.sort);
  }
  function batchSpec() { return lsGet("bt_spec", null) || { sec: "all", cat: "all", f: blankF() }; }
  function specLabel(s) {
    var f = s.f, parts = [secLabel(s.sec, s.cat)];
    if (f.country !== "all") parts.push(COUNTRIES.filter(function (o) { return o[0] === f.country; })[0][1]);
    if (f.tier !== "all") parts.push(TIERS.filter(function (o) { return o[0] === f.tier; })[0][1] + " متابع");
    if (f.sc !== "all") parts.push(t("score_" + f.sc));
    if (f.city !== "all") parts.push(f.city);
    if (f.q) parts.push("بحث: " + f.q);
    return parts.join(" · ");
  }
  function newBatch(spec) {
    if (spec) lsSet("bt_spec", spec); else spec = batchSpec();
    var q = batchRows(spec.sec, spec.cat, spec.f).slice(0, 50).map(function (l) { return l.id; });
    lsSet("bt_q", q); return q;
  }
  function byId(id) { for (var i = 0; i < LEADS.length; i++) if (LEADS[i].id === id) return LEADS[i]; }
  // a send is logged when you come back to the app after opening the page / WhatsApp
  var PEND = lsGet("bt_pend", null), LAST = null;
  function setPend(p) { PEND = p; lsSet("bt_pend", p); }
  function logFirst(id, k, variant, name, ts) {
    S.s[id] = [1, ts, k, variant, name]; persist(); Sync.touch(); renderBar();
    LAST = { id: id, k: k }; BT.just = k; setPend(null);
  }
  function autoLog() {
    var p = PEND;
    if (!p || !p.left || Date.now() - p.left < 3000 || !byId(p.id)) return;
    if (isSent(p.id)) return setPend(null);
    logFirst(p.id, p.k, p.v, p.who, p.left);
    if (!$("v-batch").hidden) renderBatch();
  }
  document.addEventListener("visibilitychange", function () {
    if (!LEADS.length || !PEND) return;
    if (document.hidden) { PEND.left = Date.now(); setPend(PEND); } else autoLog();
  });

  function nextLead(cur) { // first queued lead this sender can reach; refills the queue by itself
    function find(q) {
      for (var i = 0; i < q.length; i++) { var l = byId(q[i]); if (l && !isSent(l.id) && (!isWa(cur) || l.phone)) return l; }
    }
    var q = (lsGet("bt_q", null) || newBatch()).filter(function (id) { return byId(id) && !isSent(id); });
    lsSet("bt_q", q);
    return find(q) || find(newBatch());
  }
  function senderChip(cur) {
    var a = account(cur);
    return '<button class="who ' + (isWa(cur) ? "wa" : "fb") + '" data-bt="pick"><i>' + (isWa(cur) ? "☎" : "f") + "</i><b>" + esc(a.name) + "</b><span>" + sentToday(cur) + " النهارده · غيّر ▾</span></button>";
  }
  function openPicker(title, body) {
    $("sheet").innerHTML = '<div class="sheet-box"><h3>' + title + "</h3>" + body + '<button class="sheet-x" data-sheet="x">إلغاء</button></div>';
    $("sheet").hidden = false;
  }
  function sendScreen(cur) {
    var n = todayCounts(), total = 0, spec = batchSpec(), l = nextLead(cur), h = senderChip(cur);
    for (var k in n) total += n[k];
    h += '<div class="sline"><span>النهارده: <b>' + total + '</b></span><button data-bt="scopes">من: ' + esc(specLabel(spec)) + " ▾</button></div>";
    if (LAST && isSent(LAST.id)) {
      var d = byId(LAST.id);
      h += '<div class="undo"><span>✓ ' + esc(d.name.slice(0, 26)) + ' <a href="' + esc(d.fb) + '" target="_blank" rel="noopener">صفحته</a></span><button data-bt="undo">ما اتبعتتش</button></div>';
    }
    if (!l) return h + '<div class="empty">مفيش حد تاني في الاختيار ده. غيّر «من» فوق.</div>';
    var pending = PEND && PEND.id === l.id;
    return h + '<div class="bt-card" data-c="' + l.cat + '" data-id="' + l.id + '"><h3>' + esc(l.name) + "</h3><small>" + esc([t("cat_" + l.cat), shownCity(l), folText(l), l.score ? t("score_" + l.score) : ""].filter(Boolean).join(" · ")) + "</small>" +
      (l.vid ? '<p class="x why">' + esc(l.why || "") + "</p>" + vidLink(l) : "") + '<textarea id="bt-msg">' + esc(msgFor(l, 1)) + "</textarea>" +
      (pending ? '<p class="bt-wait">ابعت وارجع، وهتتسجّل لوحدها.</p>' : "") + sendButtons(l, cur) +
      '<div class="bt-acts two">' + (pending ? '<button class="sec" data-bt="skip">ما اتبعتتش، هات غيره</button>' : "") + '<button class="ok" data-bt="sent">اتبعتت ✓</button></div></div>';
  }

  function renderBatch() {
    $("bt").innerHTML = (getWho() ? "" : '<input id="who-in" autocomplete="off" placeholder="' + esc(t("who_ask")) + '">') + sendScreen(curSender());
    if (BT.just) { // just logged a send
      var sq = $("bt").querySelector(".who"), card = $("bt").querySelector(".bt-card");
      if (sq) sq.classList.add("bump");
      if (card) card.classList.add("next");
      BT.just = "";
    }
  }
  var toastTimer = 0;
  function toast(msg) {
    var el = $("toast");
    el.textContent = msg; el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 1600);
  }
  function who(l) { var r = S.s[l.id] || []; return [accName(r[2]), r[4]].filter(Boolean).join(" · "); }
  function stepCard(l, step) {
    var d = Math.floor((Date.now() - sentAt(l.id)) / 864e5);
    return '<div class="bt-card" data-c="' + l.cat + '" data-id="' + l.id + '" data-step="' + step + '"><h3>' + esc(l.name) + "</h3><small>" + esc(who(l)) + (step === 3 ? " · من " + d + " يوم" : "") + "</small>" +
      "<textarea>" + esc(msgFor(l, step)) + "</textarea>" +
      sendButtons(l, curSender()) +
      '<div class="bt-acts" style="margin-top:8px"><button class="ok" data-bt="' + (step === 2 ? "sent2" : "sentf") + '">اتبعتت من ' + esc(account(curSender()).name) + " ✓</button>" +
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
    $("rates").innerHTML = ""; // reply tracking removed (C13)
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
    if (a === "scope") { newBatch({ sec: el.dataset.k, cat: "all", f: blankF() }); setPend(null); $("sheet").hidden = true; return renderBatch(); }
    if (a === "snd") { lsSet("snd_cur", el.dataset.k); $("sheet").hidden = true; return renderBatch(); }
    if (a === "pick") return openPicker("هتبعت من أنهي؟", senderGrid('data-bt="snd" data-k'));
    if (a === "scopes") return openPicker("هتبعت لمين؟", '<div class="fchips">' + [{ k: "all", name: "كل حاجة" }].concat(SECTIONS).filter(function (s) { return pool(s.k).length; }).map(function (s) {
      return '<button data-bt="scope" data-k="' + s.k + '">' + esc(s.name) + "</button>";
    }).join("") + '</div><p class="bt-cap">لفلترة أدق (بلد، متابعين، تقييم): المزيد ← الأقسام.</p>');
    if (a === "undo") {
      S.s[LAST.id] = [0, Date.now(), ""]; persist(); Sync.touch(); renderBar();
      lsSet("bt_q", [LAST.id].concat(lsGet("bt_q", []).filter(function (x) { return x !== LAST.id; })));
      LAST = null; return renderBatch();
    }
    if (a === "fb" || a === "wa") {
      var first = BT.mode === 1, k = curSender();
      if (first) {
        if (!okToSend(l, k, true)) return;
        setPend({ id: id, k: k, v: variantOf(l), who: getWho(), left: 0 });
      }
      if (a === "fb") { copyText(txt); window.open(l.fb, "_blank", "noopener"); }
      else window.open("https://wa.me/" + waNumber(l.phone) + "?text=" + encodeURIComponent(txt), "_blank", "noopener");
      if (first) renderBatch(); else if (a === "fb") el.textContent = "اتنسخت ✓ الزقها";
      return;
    }
    if (a === "sent" || a === "sent2" || a === "sentf") {
      var cur = curSender();
      if (!okToSend(l, cur, a === "sent")) return;
      if (a === "sent") logFirst(id, cur, variantOf(l), getWho(), Date.now());
      else { S[a === "sent2" ? "m" : "f"][id] = [1, Date.now(), cur, getWho()]; persist(); Sync.touch(); renderBar(); BT.just = cur; }
      toast("اتسجّلت من " + account(cur).name + " ✓");
      return renderBatch();
    }
    if (a === "skip") {
      setPend(null);
      var q = lsGet("bt_q", []).filter(function (x) { return x !== id; }); q.push(id);
      lsSet("bt_q", q); return renderBatch();
    }
    if (a === "replied") { flag("r", id); return renderBatch(); }
  }
  document.addEventListener("input", function (e) {
    var el = e.target;
    if (el.id === "who-in") { try { localStorage.setItem("who", el.value.trim()); } catch (x) {} return; }
    if (el.id === "bt-find") { BT.find = el.value; $("bt-wait").innerHTML = waitRows(); return; }
    if (el.tagName === "TEXTAREA" && el.closest("#bt")) {
      var box = el.closest("[data-id]"); BT.edits[box.dataset.id + ":" + (box.dataset.step || 1)] = el.value;
    }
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
      if (a && (a.tagName === "TEXTAREA" || a.tagName === "INPUT")) return; // do not steal focus while typing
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
    if (el.dataset.sheet) return sheetClick(el);
    if (el.dataset.acc) return accClick(el);
    if (el.dataset.view) {
      if (el.dataset.view === "list" && !$("v-list").hidden && NAV.sec) return goTo(null, null); // second tap = home
      return show(el.dataset.view);
    }
    if (el.dataset.go) { var g = el.dataset.go.split("|"); return goTo(g[0], g[1] || null); }
    if (el.dataset.back) return history.back();
    if (el.dataset.f) { var p = el.dataset.f.split(":"); F[p[0]] = p[1]; shown = PAGE; return renderRows(); }
    if (el.dataset.fx === "panel") { panel = !panel; return renderRows(); }
    if (el.dataset.fx === "clear") { var st = F.st; F = blankF(); F.st = st; $("q").value = ""; shown = PAGE; return renderRows(); }
    if (el.dataset.fx === "batch") { newBatch({ sec: NAV.sec, cat: NAV.cat, f: F }); BT.mode = 1; return show("batch"); }
    if (el.dataset.act === "more") return appendMore();
    var card = el.closest(".card");
    if (!card) return;
    var id = +card.dataset.id;
    if (el.dataset.act === "note") {
      var ta = card.querySelector("textarea");
      ta.hidden = !ta.hidden;
      if (!ta.hidden) ta.focus();
    } else if (el.dataset.act === "mark") {
      if (!isSent(id)) return openSheet(id);
      S.s[id] = [0, Date.now(), ""];
      persist(); Sync.touch(); renderBar();
      if (F.st !== "done") return renderList();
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

  document.addEventListener("input", function (e) {
    if (e.target.id === "q") { F.q = e.target.value; shown = PAGE; renderRows(); }
  });
  document.addEventListener("change", function (e) {
    var d = e.target.dataset.sel;
    if (d) { F[d] = e.target.value; shown = PAGE; renderRows(); }
  });
  // the phone's back button goes one level up instead of closing the app
  try { history.replaceState(NAV, ""); } catch (e) {}
  window.addEventListener("popstate", function (e) {
    if (document.body.classList.contains("locked")) return;
    NAV = e.state || { sec: null, cat: null }; F = blankF(); panel = false; shown = PAGE;
    show("list");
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
      show("batch"); autoLog(); // the phone may have reloaded the app while you were sending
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

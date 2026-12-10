/* Every visible word in the app lives here.
   Add a new key here -> it shows up automatically in edit.html. */
window.DEFAULT_TEXTS = {
  app_title: "المتابعة",
  tab_list: "القائمة",
  tab_stats: "الإحصائيات",
  install: "تحميل التطبيق",
  install_help: "افتح قائمة المتصفح واختار: إضافة إلى الشاشة الرئيسية",
  cat_all: "الكل",
  cat_cafe: "كافيهات",
  cat_repair: "محلات صيانة",
  cat_gifts: "هدايا وصفحات صغيرة",
  cat_reels: "فيديوهات ريلز",
  cat_teacher: "المدرسين",
  cat_showroom: "معارض",
  cat_realestate: "عقارات",
  cat_travel: "مكاتب سفر",
  cat_gym: "جيمات",
  cat_other: "خدمات ومتاجر",
  filter_todo: "لسه",
  filter_done: "اتبعت",
  filter_all: "الكل",
  btn_facebook: "فيسبوك",
  btn_facebook_search: "فيسبوك (بحث)",
  more: "كمّل",
  btn_whatsapp: "واتساب",
  btn_mark: "تم الإرسال",
  btn_marked: "اتبعت",
  note_placeholder: "ملاحظة",
  empty: "مفيش حاجة هنا",
  lock_placeholder: "كلمة السر",
  lock_btn: "فتح",
  lock_wrong: "كلمة السر غلط",
  who_ask: "اسمك إيه؟",
  report_btn: "ابعتلي واصل لحد دلوقتي",
  report_note: "ده مش عشان أراقبك، ده عشان ما نبعتش لنفس الشخص مرتين",
  report_head: "واصل",
  report_names: "اتبعتلهم من آخر مرة:",
  report_more: "وغيرهم",
  sync_ok: "متزامن",
  sync_wait: "بيتزامن...",
  sync_offline: "مش متصل، هيتزامن لما النت يرجع",
  sync_off: "المزامنة مش شغالة، حط المفتاح",
  sync_auth: "المفتاح غلط أو انتهى",
  sync_token_ph: "مفتاح المزامنة",
  sync_save: "حفظ",
  stat_sent: "اتبعت",
  stat_remaining: "فاضل",
  stat_today: "النهارده",
  stat_week: "الأسبوع ده",
  stats_by_cat: "حسب القسم",
  editor_title: "تعديل الكلام",
  editor_token: "مفتاح GitHub",
  editor_token_help: "بيتحط مرة واحدة وبيتحفظ على التلفون ده بس",
  editor_publishing: "بينشر...",
  editor_published: "اتنشر، هيظهر عند الكل خلال دقيقة",
  editor_error: "حصلت مشكلة، راجع المفتاح والنت",
  editor_general_notes: "ملاحظات",
  editor_save: "حفظ",
  editor_reset: "رجوع للأصل",
  editor_back: "رجوع",
  editor_saved: "اتحفظ",
  editor_reset_confirm: "ترجع كل الكلام للأصل؟",
  type_w: "شغل",
  type_p: "شخصي",
  tag_ksa: "السعودية",
  tag_uae: "الإمارات",
  score_all: "كل التقييم",
  score_strong: "قوي",
  score_medium: "متوسط",
  score_weak: "ضعيف",
  lbl_offer: "العرض",
  lbl_idea: "فكرة",
  wa_message_reels: "السلام عليكم، انا مصعب. شوفت فيديو الإعلان بتاعكم وعندي فكرة تخليه أقوى بالمونتاج، تحب أبعتلك التفاصيل؟",
  wa_message_cafe: "السلام عليكم، معاك مصعب. عندي عرض مناسب لـ {name}، تحب أبعتلك التفاصيل؟",
  wa_message_repair: "السلام عليكم، معاك مصعب. عندي عرض مناسب لـ {name}، تحب أبعتلك التفاصيل؟",
  wa_message_gifts: "السلام عليكم، معاك مصعب. عندي عرض مناسب لـ {name}، تحب أبعتلك التفاصيل؟",
  wa_message_showroom: "السلام عليكم، معاك مصعب. عندي عرض مناسب لـ {name}، تحب أبعتلك التفاصيل؟",
  wa_message_realestate: "السلام عليكم، معاك مصعب. عندي عرض مناسب لـ {name}، تحب أبعتلك التفاصيل؟",
  wa_message_travel: "السلام عليكم، معاك مصعب. عندي عرض مناسب لـ {name}، تحب أبعتلك التفاصيل؟",
  wa_message_gym: "السلام عليكم، معاك مصعب. عندي عرض مناسب لـ {name}، تحب أبعتلك التفاصيل؟",
  wa_message_other: "السلام عليكم، معاك مصعب. عندي عرض مناسب لـ {name}، تحب أبعتلك التفاصيل؟"
};

/* Edited texts live in overrides.json (written by edit.html through GitHub).
   Every phone loads it on start; the last good copy is cached for offline use. */
(function () {
  var CACHE_KEY = "txc";
  function cached() { try { return JSON.parse(localStorage.getItem(CACHE_KEY)) || {}; } catch (e) { return {}; } }
  window.TX = Object.assign({}, window.DEFAULT_TEXTS);
  window.textOverrides = {};
  window.t = function (k) { return window.TX[k] !== undefined ? window.TX[k] : k; };
  window.applyTexts = function () {
    document.querySelectorAll("[data-t]").forEach(function (el) { el.textContent = t(el.dataset.t); });
    document.querySelectorAll("[data-tp]").forEach(function (el) { el.placeholder = t(el.dataset.tp); });
  };
  window.cacheOverrides = function (o) { try { localStorage.setItem(CACHE_KEY, JSON.stringify(o)); } catch (e) {} };
  window.textsReady = fetch("overrides.json?t=" + Date.now(), { cache: "no-store" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (o) { window.cacheOverrides(o); return o; })
    .catch(function () { return cached(); })
    .then(function (o) { window.textOverrides = o || {}; Object.assign(window.TX, window.textOverrides); });
})();

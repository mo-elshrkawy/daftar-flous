// برامجي — حساب جوجل واحد لكل التطبيقات.
// التسجيل بيحصل مرة واحدة على مستوى «برامجي»، والجلسة بتتحفظ على نفس
// الأصل (localStorage) فأي تطبيق جوه برامجي — دفتر الفلوس، الراوتر،
// السكانر، الفريق، التقويم — يقراها على طول من غير تسجيل منفصل لكل تطبيق.
// مفيش توكنات ولا أسرار بتتحفظ هنا: علامة جلسة بس (الإيميل لو معروف
// ووقت آخر تأكيد)، وبيانات كل تطبيق ومفاتيح حفظه زي ما هي من غير لمس.
//
// التحقق الحالي شغال بالموجود فعلًا: جسر Apps Script المنشور لصاحب
// الحساب بس، فنجاح النداء دليل إن المتصفح مسجل بحساب الشغل. زرار
// التسجيل بيفتح نفس النشر في تبويب جديد، وجوجل بيطلب التسجيل مرة
// واحدة، وبرامجي بيأكد لوحده أول ما ترجع له.
//
// حد صريح: زرار تسجيل/خروج كامل جوه الصفحة (Google Identity Services)
// محتاج OAuth Client ID من Google Cloud بتاع صاحب الشغل. مكانه جاهز
// تحت (GOOGLE_CLIENT_ID) ولو اتحط بيشتغل على طول؛ لحد ما يتحط،
// التسجيل والخروج بيتموا عن طريق جوجل نفسه زي ما هو موصوف فوق،
// ومفيش ادعاء إن GIS شغال وهو مش شغال.
(function () {
  'use strict';

  // املاه بـ OAuth Client ID (Web) من Google Cloud، بأصل معتمد
  // https://mo-elshrkawy.github.io — وبس كده، الباقي جاهز.
  var GOOGLE_CLIENT_ID = '';

  var BACKEND_BASE = 'https://script.google.com/macros/s/AKfycbz7wWA6U3A9Asz00sz3lxgNaTYbX6c0FBsYHbrHuidyxK5h5zDiLFx89_9ibjsp6d1A7g/exec';
  var BACKEND_BRIDGE = BACKEND_BASE + '?bridge=1';
  var SESSION_KEY = 'baramji-google-session-v1';
  var SIGNED_OUT_KEY = 'baramji-auth-signed-out';
  var EMAIL_RETRY_KEY = 'baramji-auth-email-retry-at';
  var FRESH_MS = 12 * 60 * 60 * 1000; // تأكيد أحدث من كده يعدي على طول في التطبيقات الفرعية

  var state = 'checking'; // checking | in | out | waiting | offline-in | offline-out | unsure
  var session = readSession();
  var verifying = false;
  var listeners = [];

  function readSession() {
    try {
      var s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      return (s && typeof s === 'object' && s.verifiedAt) ? s : null;
    } catch (e) { return null; }
  }
  function saveSession(patch) {
    session = Object.assign({}, session || {}, patch, { verifiedAt: Date.now() });
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch (e) {}
    emit();
  }
  function clearSession() {
    session = null;
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
    emit();
  }
  function emit() {
    listeners.forEach(function (fn) { try { fn(session, state); } catch (e) {} });
    try {
      window.dispatchEvent(new CustomEvent('baramji-auth', { detail: { session: session, state: state } }));
    } catch (e) {}
    render();
  }
  function setState(next) { state = next; emit(); }
  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // ---------- النداء على جسر Apps Script ----------
  // في الصفحة الرئيسية الجسر موجود أصلًا (bridgeCall) فنستخدمه هو،
  // وفي باقي التطبيقات بنعمل جسرنا الخاص بنفس البروتوكول.
  var ownFrame = null, ownWindow = null, ownOrigin = null, ownSeq = 0, ownPending = {}, ownQueue = [];

  function callBackend(method, args, ok, fail) {
    if (typeof window.bridgeCall === 'function') { window.bridgeCall(method, args, ok, fail); return; }
    var send = function () {
      var id = 'a' + (++ownSeq);
      ownPending[id] = { ok: ok, fail: fail };
      ownWindow.postMessage({ type: 'baramji-call', id: id, method: method, args: args }, ownOrigin);
      setTimeout(function () {
        if (ownPending[id]) { delete ownPending[id]; if (fail) fail(new Error('الاتصال اتأخر.')); }
      }, 30000);
    };
    if (ownWindow) { send(); return; }
    ownQueue.push({ send: send, fail: fail });
    if (!ownFrame) {
      ownFrame = document.createElement('iframe');
      ownFrame.src = BACKEND_BRIDGE;
      ownFrame.title = 'الاتصال الآمن';
      ownFrame.style.display = 'none';
      document.body.appendChild(ownFrame);
      setTimeout(function () {
        if (ownWindow) return;
        var waiting = ownQueue.splice(0);
        if (ownFrame) { ownFrame.remove(); ownFrame = null; }
        waiting.forEach(function (x) { if (x.fail) x.fail(new Error('ما قدرناش نوصل لبياناتك على جوجل.')); });
      }, 20000);
    }
  }
  window.addEventListener('message', function (ev) {
    if (ev.origin !== 'https://script.google.com' &&
        !/^https:\/\/[a-z0-9-]+\.googleusercontent\.com$/.test(ev.origin)) return;
    var d = ev.data || {};
    if (d.type === 'baramji-ready' && ownFrame) {
      ownWindow = ev.source; ownOrigin = ev.origin;
      ownQueue.splice(0).forEach(function (x) { x.send(); });
      return;
    }
    if (d.type !== 'baramji-result' || !ownPending[d.id]) return;
    var p = ownPending[d.id]; delete ownPending[d.id];
    if (d.ok) { if (p.ok) p.ok(d.result); }
    else if (p.fail) p.fail(new Error(d.error || 'حصلت مشكلة.'));
  });

  function resetBridge() {
    // بعد تسجيل الدخول في تبويب تاني، إطار الجسر القديم ممكن يكون واقف
    // على صفحة تسجيل جوجل، فنعيد تحميله قبل التأكيد.
    if (ownFrame) { ownFrame.remove(); ownFrame = null; ownWindow = null; ownOrigin = null; ownQueue = []; }
    if (window.bridgeFrame && typeof window.bridgeCall === 'function') {
      try {
        window.bridgeReady = false; window.bridgeWindow = null; window.bridgeOrigin = null;
        if (window.bridgeTimer) { clearTimeout(window.bridgeTimer); window.bridgeTimer = null; }
        window.bridgeFrame.src = BACKEND_BRIDGE + '&retry=' + Date.now();
      } catch (e) {}
    }
  }

  // ---------- التأكيد ----------
  function verify(force) {
    if (verifying) return;
    if (!navigator.onLine) { setState(session ? 'offline-in' : 'offline-out'); return; }
    // تطبيق فرعي ومعانا تأكيد حديث: يشتغل على طول من غير أي نداء.
    if (!force && session && Date.now() - session.verifiedAt < FRESH_MS &&
        typeof window.bridgeCall !== 'function') {
      setState('in'); return;
    }
    verifying = true;
    if (!session) setState('checking');
    callBackend('getPrograms', [], function () {
      verifying = false;
      try { sessionStorage.removeItem(SIGNED_OUT_KEY); } catch (e) {}
      saveSession({ source: (session && session.source) || 'apps-script' });
      setState('in');
      maybeFetchEmail();
    }, function () {
      verifying = false;
      // ما قدرناش نأكد: لو فيه جلسة محفوظة ما نطردش صاحبها (أوفلاين
      // أو عطل مؤقت)، ونقول إن التأكيد لسه ما تمش. من غير جلسة،
      // الحالة صريحة: محتاج تسجيل.
      setState(session ? 'unsure' : 'out');
    });
  }

  // الإيميل بييجي من getAccount() في Apps Script. النشر الحالي لسه
  // ما فيهوش الدالة دي (محتاجة نشر النسخة الجديدة من حساب صاحب
  // الشغل)، فبنجرب مرة وبمهلة قصيرة، ولو ما ردتش بنكمل من غير
  // إيميل وما بنكررش المحاولة غير بعد يوم.
  function maybeFetchEmail() {
    if (session && session.email) return;
    var retryAt = 0;
    try { retryAt = Number(localStorage.getItem(EMAIL_RETRY_KEY) || 0); } catch (e) {}
    if (Date.now() < retryAt) return;
    var settled = false;
    var timer = setTimeout(function () {
      if (settled) return; settled = true;
      try { localStorage.setItem(EMAIL_RETRY_KEY, String(Date.now() + 24 * 60 * 60 * 1000)); } catch (e) {}
    }, 8000);
    callBackend('getAccount', [], function (r) {
      if (settled) return; settled = true; clearTimeout(timer);
      if (r && r.email) saveSession({ email: r.email, name: r.name || '' });
    }, function () {
      if (settled) return; settled = true; clearTimeout(timer);
      try { localStorage.setItem(EMAIL_RETRY_KEY, String(Date.now() + 24 * 60 * 60 * 1000)); } catch (e) {}
    });
  }

  // ---------- تسجيل وخروج ----------
  function signIn() {
    try { sessionStorage.removeItem(SIGNED_OUT_KEY); } catch (e) {}
    if (GOOGLE_CLIENT_ID && window.google && google.accounts && google.accounts.id) {
      google.accounts.id.prompt();
      return;
    }
    setState('waiting');
    window.open(BACKEND_BASE, '_blank', 'noopener');
  }
  function signOut() {
    if (!confirm('تخرج من حساب جوجل؟\nهيتمسح تسجيل برامجي على الجهاز ده، وهيتفتح خروج جوجل في تبويب جديد. بياناتك المحفوظة زي ما هي.')) return;
    var email = session && session.email;
    clearSession();
    try { sessionStorage.setItem(SIGNED_OUT_KEY, '1'); } catch (e) {}
    if (GOOGLE_CLIENT_ID && window.google && google.accounts && google.accounts.id) {
      google.accounts.id.disableAutoSelect();
      if (email) google.accounts.id.revoke(email, function () {});
    }
    setState('out');
    window.open('https://accounts.google.com/Logout', '_blank', 'noopener');
  }

  // أول ما ترجع لبرامجي بعد التسجيل في التبويب التاني، نأكد لوحدنا.
  function recheckOnReturn() {
    var signedOut = false;
    try { signedOut = sessionStorage.getItem(SIGNED_OUT_KEY) === '1'; } catch (e) {}
    if (signedOut) return;
    if (state === 'waiting' || state === 'out' || state === 'unsure') {
      resetBridge();
      setTimeout(function () { verify(true); }, 600);
    }
  }
  window.addEventListener('focus', recheckOnReturn);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) recheckOnReturn();
  });
  window.addEventListener('online', function () { verify(true); });
  window.addEventListener('offline', function () { setState(session ? 'offline-in' : 'offline-out'); });
  // جلسة اتسجلت أو اتمسحت في تطبيق/تبويب تاني: تنعكس هنا فورًا.
  window.addEventListener('storage', function (ev) {
    if (ev.key !== SESSION_KEY) return;
    session = readSession();
    setState(session ? 'in' : 'out');
  });

  // ---------- Google Identity Services (جاهز، بيشتغل لو اتحط Client ID) ----------
  function initGis() {
    if (!GOOGLE_CLIENT_ID) return;
    var s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = function () {
      if (!(window.google && google.accounts && google.accounts.id)) return;
      google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        auto_select: true,
        callback: function (resp) {
          try {
            var payload = JSON.parse(decodeURIComponent(escape(atob(
              resp.credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))));
            saveSession({ email: payload.email || '', name: payload.name || '', source: 'gis' });
            setState('in');
            verify(true); // التأكيد النهائي من جسر صاحب الحساب
          } catch (e) { setState('out'); }
        }
      });
      if (!session) google.accounts.id.prompt();
    };
    document.head.appendChild(s);
  }

  // ---------- شريط الحساب ----------
  function injectStyle() {
    if (document.getElementById('baramji-auth-style')) return;
    var st = document.createElement('style');
    st.id = 'baramji-auth-style';
    st.textContent =
      '.ba-card{display:flex;align-items:center;gap:12px;background:#16283D;border:1px solid #243A52;' +
      'border-radius:20px;padding:16px;margin:0 0 16px;color:#FFFFFF;font-size:16px;line-height:1.6}' +
      '.ba-dot{width:12px;height:12px;border-radius:50%;background:#9FB3C8;flex:0 0 12px}' +
      '.ba-dot.on{background:#14C8A8}.ba-dot.wait{background:#F5B544}.ba-dot.off{background:#E63950}' +
      '.ba-main{flex:1;min-width:0}.ba-main strong{display:block;font-size:17px}' +
      '.ba-main span{display:block;color:#9FB3C8;font-size:15px;overflow-wrap:anywhere}' +
      '.ba-btn{min-height:44px;border-radius:14px;border:1px solid #243A52;background:#1D334D;color:#FFFFFF;' +
      'font:inherit;font-weight:700;padding:8px 16px;cursor:pointer;flex:0 0 auto}' +
      '.ba-btn.primary{background:#0FA08C;border-color:#0FA08C}' +
      '.ba-btn:focus-visible{outline:3px solid #0FA08C;outline-offset:2px}' +
      '@media (prefers-reduced-motion:reduce){.ba-card *{transition:none!important}}';
    document.head.appendChild(st);
  }

  function accountLabel() {
    if (session && session.email) return esc(session.email);
    return 'حساب الشغل على جوجل';
  }

  function render() {
    injectStyle();
    document.querySelectorAll('[data-baramji-account]').forEach(function (el) {
      var html = '';
      if (state === 'in') {
        html = '<div class="ba-card" role="status"><span class="ba-dot on"></span>' +
          '<div class="ba-main"><strong>مسجل بجوجل</strong><span>' + accountLabel() +
          ' — نفس الحساب لكل تطبيقات برامجي</span></div>' +
          '<button type="button" class="ba-btn" data-ba-signout>خروج</button></div>';
      } else if (state === 'offline-in') {
        html = '<div class="ba-card" role="status"><span class="ba-dot wait"></span>' +
          '<div class="ba-main"><strong>مسجل بجوجل — أوفلاين دلوقتي</strong><span>' + accountLabel() +
          ' — شغلك محفوظ على الجهاز وهيتزامن لما النت يرجع</span></div>' +
          '<button type="button" class="ba-btn" data-ba-signout>خروج</button></div>';
      } else if (state === 'unsure') {
        html = '<div class="ba-card" role="status"><span class="ba-dot wait"></span>' +
          '<div class="ba-main"><strong>لسه ما تأكدناش من حساب جوجل</strong><span>' + accountLabel() +
          ' — بياناتك المحلية شغالة، والتأكيد هيتم أول ما الاتصال يظبط</span></div>' +
          '<button type="button" class="ba-btn" data-ba-recheck>أكّد تاني</button></div>';
      } else if (state === 'waiting') {
        html = '<div class="ba-card" role="status"><span class="ba-dot wait"></span>' +
          '<div class="ba-main"><strong>سجّل في التبويب اللي فتح</strong>' +
          '<span>مرة واحدة بس، وارجع هنا وهنأكد لوحدنا. بعدها كل تطبيقات برامجي هتشتغل بنفس الحساب على طول.</span></div>' +
          '<button type="button" class="ba-btn" data-ba-recheck>سجلت، أكّد</button></div>';
      } else if (state === 'checking') {
        html = '<div class="ba-card" role="status"><span class="ba-dot wait"></span>' +
          '<div class="ba-main"><strong>بنأكد حساب جوجل…</strong>' +
          '<span>تسجيل واحد لبرامجي كله، وكل تطبيق جواه بيشتغل بيه على طول.</span></div></div>';
      } else if (state === 'offline-out') {
        html = '<div class="ba-card" role="status"><span class="ba-dot off"></span>' +
          '<div class="ba-main"><strong>مش مسجل، ومفيش نت دلوقتي</strong>' +
          '<span>التطبيقات المحلية شغالة أوفلاين، والتسجيل بجوجل هيتم أول ما النت يرجع.</span></div></div>';
      } else {
        html = '<div class="ba-card" role="status"><span class="ba-dot off"></span>' +
          '<div class="ba-main"><strong>سجّل بجوجل مرة واحدة</strong>' +
          '<span>بعدها دفتر الفلوس وكل تطبيقات برامجي هتشتغل بنفس الحساب على طول، من غير تسجيل لكل تطبيق لوحده.</span></div>' +
          '<button type="button" class="ba-btn primary" data-ba-signin>تسجيل دخول بجوجل</button></div>';
      }
      if (el.innerHTML !== html) el.innerHTML = html;
    });
  }

  document.addEventListener('click', function (ev) {
    if (ev.target.closest && ev.target.closest('[data-ba-signin]')) signIn();
    else if (ev.target.closest && ev.target.closest('[data-ba-signout]')) signOut();
    else if (ev.target.closest && ev.target.closest('[data-ba-recheck]')) { resetBridge(); verify(true); }
  });

  window.BaramjiAuth = {
    getSession: function () { return session; },
    getState: function () { return state; },
    verify: verify,
    // نفس جسر Apps Script لأي تطبيق جوه برامجي (زي سحب أحداث التقويم
    // من جوجل): نداء واحد على حساب صاحب الشغل، من غير تسجيل منفصل.
    call: callBackend,
    signIn: signIn,
    signOut: signOut,
    onChange: function (fn) { listeners.push(fn); }
  };

  function start() {
    render();
    initGis();
    var signedOut = false;
    try { signedOut = sessionStorage.getItem(SIGNED_OUT_KEY) === '1'; } catch (e) {}
    if (signedOut && !session) { setState('out'); return; }
    verify(false);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();

(function () {
'use strict';
var AR_MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
var KEY = 'df.v1';
var CYCLE_START = 18;
var CHUNK = 3000;

function pad(n){ return n < 10 ? '0' + n : '' + n; }
function iso(d){ return d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()); }
function todayISO(){ return iso(new Date()); }
function parseISO(s){ var p = s.split('-'); return new Date(+p[0], +p[1]-1, +p[2]); }
function monthOf(s){ return s.slice(0,7); }
function monthLabel(k){ var p = k.split('-'); return AR_MONTHS[+p[1]-1] + ' ' + p[0]; }
function shiftMonth(k, d){ var p = k.split('-'); var x = new Date(+p[0], +p[1]-1+d, 1); return x.getFullYear() + '-' + pad(x.getMonth()+1); }
function monthName(k){ return AR_MONTHS[+k.split('-')[1]-1]; }
/* الدورة المالية: من يوم 18 لليوم 17 من الشهر اللي بعده */
function cycleKey(dateStr){
    var d = parseISO(dateStr), y = d.getFullYear(), m = d.getMonth();
    if (d.getDate() < CYCLE_START) { m--; if (m < 0) { m = 11; y--; } }
    return y + '-' + pad(m + 1);
}
function cycleStart(key){ var p = key.split('-'); return p[0] + '-' + pad(+p[1]) + '-' + pad(CYCLE_START); }
function cycleEnd(key){
    var p = key.split('-'), y = +p[0], m = +p[1];
    var d = new Date(y, m, CYCLE_START - 1);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}
function fmt(n){ var a = Math.abs(n); var s = Number.isInteger(a) ? a.toLocaleString('en-US') : a.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}); return n < 0 ? '-' + s : s; }
function money(n){ return fmt(n) + ' ج.م'; }
function dayDiff(a,b){ return Math.round((parseISO(a) - parseISO(b)) / 86400000); }
function shortDate(s){ var d = parseISO(s); return d.getDate() + ' ' + AR_MONTHS[d.getMonth()]; }
function daysWord(n){ if(n===1) return 'يوم'; if(n===2) return 'يومين'; if(n<=10) return n + ' أيام'; return n + ' يوم'; }
function relDay(s){ var d = dayDiff(s, todayISO()); if(d===0) return 'النهاردة'; if(d===-1) return 'امبارح'; if(d===1) return 'بكرة'; if(d<0) return 'متأخر ' + daysWord(-d); return 'بعد ' + daysWord(d); }
function countWord(n,one,two,few,many){ if(n===1) return one; if(n===2) return two; if(n<=10) return n + ' ' + few; return n + ' ' + many; }
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; }); }

/* ---------- storage: Telegram CloudStorage + localStorage cache ---------- */
var Storage = {
    cloud: null,
    local: false,
    mode: 'none',
    initLocal: function () {
        try { window.localStorage.setItem('__t','1'); window.localStorage.removeItem('__t'); this.local = true; }
        catch (e) { this.local = false; }
        this.refresh();
    },
    initCloud: function () {
        var w = window.Telegram && window.Telegram.WebApp;
        if (w && w.CloudStorage && w.initData) {
            this.cloud = w.CloudStorage;
            try { w.ready(); w.expand(); } catch (e) {}
        }
        this.refresh();
        return !!this.cloud;
    },
    refresh: function () { this.mode = this.cloud ? 'cloud' : (this.local ? 'local' : 'none'); return this.mode; },
    get: function (key, cb) {
        var self = this, settled = false;
        function done(v) { if (settled) return; settled = true; cb(v); }
        if (this.cloud) {
            var timer = setTimeout(function () { self.localGet(key, done); }, 2500);
            try {
                this.cloud.getItem(key, function (err, v) {
                    clearTimeout(timer);
                    if (!err) { done(v == null ? null : v); return; }
                    self.localGet(key, done);
                });
            } catch (e) { clearTimeout(timer); this.localGet(key, done); }
            return;
        }
        this.localGet(key, cb);
    },
    localGet: function (key, cb) { try { cb(window.localStorage.getItem(key)); } catch (e) { cb(null); } },
    set: function (key, val, cb) {
        var self = this, pending = 1, okLocal = false;
        if (this.cloud) {
            pending++;
            this.cloud.setItem(key, val, function (err) { if (!err) okLocal = true; pending--; if (pending === 0) cb && cb(okLocal); });
        }
        try { window.localStorage.setItem(key, val); okLocal = true; } catch (e) {}
        pending--;
        if (pending === 0) cb && cb(okLocal);
    },
    del: function (key, cb) {
        if (this.cloud) { this.cloud.removeItem(key, function () { cb && cb(); }); }
        try { window.localStorage.removeItem(key); } catch (e) {}
        if (!this.cloud) cb && cb();
    }
};

function saveData(data, cb) {
    var json = JSON.stringify(data);
    var chunks = [];
    for (var i = 0; i < json.length; i += CHUNK) chunks.push(json.slice(i, i + CHUNK));
    if (!chunks.length) chunks = [''];
    var done = 0, failed = false, total = chunks.length + 1;
    Storage.set(KEY + '.n', String(chunks.length), function (ok) { if (!ok) failed = true; done++; if (done === total) cb && cb(!failed); });
    chunks.forEach(function (c, idx) {
        Storage.set(KEY + '.' + idx, c, function (ok) { if (!ok) failed = true; done++; if (done === total) cb && cb(!failed); });
    });
}

function loadData(cb) {
    Storage.get(KEY + '.n', function (n) {
        var count = parseInt(n, 10);
        if (!count || count < 1) { cb(null); return; }
        var parts = new Array(count), done = 0, bad = false;
        for (var i = 0; i < count; i++) {
            (function (idx) {
                Storage.get(KEY + '.' + idx, function (v) {
                    if (v == null) bad = true; else parts[idx] = v;
                    done++;
                    if (done === count) {
                        if (bad) { cb(null); return; }
                        try { cb(JSON.parse(parts.join(''))); } catch (e) { cb(null); }
                    }
                });
            })(i);
        }
    });
}

function loadTelegram(cb) {
    if (window.Telegram && window.Telegram.WebApp) { cb(true); return; }
    var s = document.createElement('script');
    s.src = 'https://telegram.org/js/telegram-web-app.js';
    s.async = true;
    var finished = false;
    var done = function (ok) { if (finished) return; finished = true; cb(ok); };
    s.onload = function () { done(!!(window.Telegram && window.Telegram.WebApp)); };
    s.onerror = function () { done(false); };
    setTimeout(function () { done(!!(window.Telegram && window.Telegram.WebApp)); }, 2500);
    document.head.appendChild(s);
}

/* ---------- icons ---------- */
var P = {
    wallet: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18"/><circle cx="16.5" cy="14.5" r="1.2"/>',
    home: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
    chart: '<path d="M5 20V11"/><path d="M12 20V5"/><path d="M19 20v-6"/>',
    plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    check: '<path d="M5 12.5 10 17.5 19 7"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
    pencil: '<path d="M4 20h4L20 8l-4-4L4 16z"/>',
    basket: '<path d="M4 9h16l-1.6 10.2a1 1 0 0 1-1 .8H6.6a1 1 0 0 1-1-.8z"/><path d="M8.5 9 12 3.5 15.5 9"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="3"/><path d="M10.5 18.5h3"/>',
    users: '<circle cx="9" cy="9" r="3.2"/><path d="M3.5 20c0-3.2 2.5-5.5 5.5-5.5s5.5 2.3 5.5 5.5"/><path d="M16 6.4a3 3 0 0 1 0 5.9"/><path d="M17.5 14.9c2 .6 3.4 2.4 3.4 5.1"/>',
    cart: '<path d="M3 4h2.2l2.2 10.5h10L20 7H6"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
    bolt: '<path d="M13 2 5 14h6l-1 8 8-12h-6z"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    tag: '<path d="M4 12.5V5a1 1 0 0 1 1-1h7.5L20 11.5 12.5 19z"/><circle cx="8.5" cy="8.5" r="1.3"/>',
    'chevron-right': '<path d="M9 5l7 7-7 7"/>',
    'chevron-left': '<path d="M15 5l-7 7 7 7"/>',
    'arrow-down': '<path d="M12 5v14M6 13l6 6 6-6"/>',
    'arrow-up': '<path d="M12 19V5M6 11l6-6 6 6"/>',
    dots: '<circle cx="12" cy="5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="19" r="1.4"/>',
    upload: '<path d="M12 16V4"/><path d="M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>'
};
function icon(name, size){ return '<svg class="df-icon" width="' + (size||20) + '" height="' + (size||20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name]||'') + '</svg>'; }

/* ---------- state ---------- */
var S = {
    data: null,
    tab: 'home',
    add: { kind: 'expense', amount: '', budgetId: null, note: '', date: todayISO() },
    month: monthOf(todayISO()),
    showAll: false,
    showAllAdd: false,
    more: false,
    flash: null,
    error: null,
    ready: false
};

function txAll(){ return (S.data && S.data.tx) || []; }
function budgetsAll(){ return (S.data && S.data.budgets) || []; }
function spentBy(id){
    var cyc = cycleKey(todayISO());
    return txAll().filter(function(t){ return t.budgetId === id && t.type === 'expense' && cycleKey(t.date) === cyc; }).reduce(function(s,t){ return s + t.amount; }, 0);
}
function budgetById(id){ var b = budgetsAll().filter(function(x){ return x.id === id; }); return b.length ? b[0] : null; }

var TONES = {
    green: { icon: 'basket' }, gold: { icon: 'phone' }, blue: { icon: 'users' }, muted: { icon: 'tag' }
};
function look(b){
    var n = b.name || '';
    if (b.id === 'food' || /سوق|سمك|أكل/.test(n)) return { tone: 'green', icon: b.id === 'food' ? 'basket' : 'cart' };
    if (/تليفون|موبايل/.test(n)) return { tone: 'gold', icon: 'phone' };
    if (/جمعي/.test(n)) return { tone: 'blue', icon: 'users' };
    if (/كهرب|مياه|غاز/.test(n)) return { tone: 'gold', icon: 'bolt' };
    if (/قسط/.test(n)) return { tone: 'blue', icon: 'receipt' };
    if (/مصاريف/.test(n)) return { tone: 'muted', icon: 'wallet' };
    return { tone: 'muted', icon: 'tag' };
}
function order(b){
    var now = todayISO();
    if (b.id === 'food') return 0;
    if (b.status === 'active') return (b.start <= now && now <= b.end) ? 1 : 2;
    return 3;
}
function sortedBudgets(){
    return budgetsAll().slice().sort(function(a,b){ return order(a) - order(b) || b.amount - a.amount; });
}

/* ---------- views ---------- */
function header(){
    return '<header class="df-header"><div class="df-brand"><span class="df-logo">' + icon('wallet',20) + '</span>' +
        '<span class="df-brand-text"><span class="df-brand-title">دفتر فلوس</span><span class="df-brand-sub">بوت · تطبيق مصغّر</span></span></div>' +
        '<span class="df-header-dots">' + icon('dots',18) + '</span></header>';
}

function tabs(){
    var items = [['home','الرئيسية','home'],['budgets','الميزانيات','tag'],['add','حركة','plus'],['report','التقرير','chart']];
    return '<nav class="df-tabs" aria-label="أقسام الدفتر">' + items.map(function(it){
        return '<button type="button" class="df-tab' + (S.tab === it[0] ? ' is-active' : '') + '" data-act="tab" data-tab="' + it[0] + '">' + icon(it[2],22) + '<span>' + it[1] + '</span></button>';
    }).join('') + '</nav>';
}

function importCard(title, text){
    return '<section class="df-card df-import">' +
        '<span class="df-import-icon">' + icon('upload',22) + '</span>' +
        '<h2>' + esc(title) + '</h2>' +
        '<p>' + esc(text) + '</p>' +
        '<label class="df-primary df-primary-label">' + icon('upload',18) + ' استيراد بيانات قرشنات' +
        '<input type="file" accept=".json,application/json" data-act="import" hidden></label>' +
        (S.error ? '<p class="df-warn">' + esc(S.error) + '</p>' : '') +
        '</section>';
}

function budgetCard(b, compact){
    var l = look(b), spent = spentBy(b.id), pct = b.amount > 0 ? Math.round(spent / b.amount * 100) : 0, left = b.amount - spent;
    return '<article class="df-budget df-tone-' + l.tone + '">' +
        '<div class="df-budget-top"><span class="df-budget-icon">' + icon(l.icon,20) + '</span>' +
        '<div class="df-budget-main"><h3 class="df-budget-name">' + esc(b.name) + '</h3>' +
        '<p class="df-budget-line"><span>اتصرف</span> <bdi class="df-strong">' + fmt(spent) + '</bdi> <span class="df-dot-sep">·</span> <span>المتبقي</span> <bdi class="df-strong">' + fmt(Math.max(left,0)) + '</bdi></p></div>' +
        '<span class="df-pct' + (pct === 0 ? ' is-zero' : '') + '">' + pct + '%</span>' +
        '<button type="button" class="df-edit df-edit-lg" data-act="edit" data-kind="budget" data-id="' + esc(b.id) + '" aria-label="تعديل">' + icon('pencil',14) + '<span>تعديل</span></button></div>' +
        '<div class="df-bar"><span class="df-bar-fill" style="width:' + Math.min(pct,100) + '%"></span></div>' +
        '<div class="df-budget-foot"><span>الميزانية <bdi>' + money(b.amount) + '</bdi></span><span class="' + (left < 0 ? 'df-over' : '') + '">' + (left < 0 ? 'زيادة ' + money(-left) : 'فاضل ' + money(left)) + '</span></div>' +
        '<p class="df-budget-note">المدة · ' + shortDate(b.start) + ' – ' + shortDate(b.end) + '</p>' +
        '</article>';
}

function homeView(){
    if (!S.data) return importCard('ابدأ دفترك', 'استورد ملف قرشنات اللي محمد بعتهولك، وهتلاقي ميزانياتك وأقساطك وديونك وحركاتك جوه الدفتر على طول.');
    var tx = txAll(), month = cycleKey(todayISO());
    var monthTx = tx.filter(function(t){ return cycleKey(t.date) === month; });
    var spentMonth = monthTx.filter(function(t){ return t.type === 'expense'; }).reduce(function(s,t){ return s + t.amount; }, 0);
    var income = tx.filter(function(t){ return t.id.indexOf('u') === 0 && t.type === 'income'; }).reduce(function(s,t){ return s + t.amount; }, 0);
    var expense = tx.filter(function(t){ return t.id.indexOf('u') === 0 && t.type === 'expense'; }).reduce(function(s,t){ return s + t.amount; }, 0);
    var balance = (S.data.wallet ? S.data.wallet.balance : 0) + income - expense;
    var now = todayISO();
    var remainingLive = budgetsAll().reduce(function(s,b){ return s + Math.max(b.amount - spentBy(b.id), 0); }, 0);
    var list = sortedBudgets();
    var shown = S.showAll ? list : list.slice(0,4);
    var lastDate = monthTx.length ? monthTx.map(function(t){ return t.date; }).sort().slice(-1)[0] : null;
    var walletName = (S.data.wallet && S.data.wallet.name) || 'المحفظة';

    return '<div class="df-greeting"><div><h1 class="df-hello">أهلاً، ' + esc(S.data.owner || 'محمد') + '</h1>' +
        '<p class="df-hello-sub">' + monthTx.length + ' حركة في ' + monthName(month) + ' · ' + (lastDate ? 'آخر حركة ' + shortDate(lastDate) : 'لسه مفيش حركات') + '</p></div>' +
        '<span class="df-chip">' + monthLabel(month) + '</span></div>' +
        '<section class="df-wallet"><p class="df-wallet-label">رصيد المحفظة</p>' +
        '<p class="df-wallet-amount"><bdi>' + fmt(balance) + '</bdi> <span>ج.م</span></p>' +
        '<div class="df-wallet-stats"><div><p class="df-wallet-stat-label">اتصرف في ' + monthName(month) + '</p><p class="df-wallet-stat-value"><bdi>' + money(spentMonth) + '</bdi></p></div>' +
        '<div><p class="df-wallet-stat-label">متبقي في ميزانيات الشهر</p><p class="df-wallet-stat-value"><bdi>' + money(remainingLive) + '</bdi></p></div></div>' +
        '<p class="df-wallet-foot">' + (balance < 0 ? 'الرصيد سالب لأن الدخل مش مسجل في قرشنات · «' + esc(walletName) + '»' : (lastDate ? 'آخر حركة ' + shortDate(lastDate) + ' · «' + esc(walletName) + '»' : '«' + esc(walletName) + '»')) + '</p></section>' +
        '<div class="df-section-head"><h2>الميزانيات</h2><span class="df-head-acts"><button type="button" class="df-link" data-act="tab" data-tab="budgets">إدارة الميزانيات</button><button type="button" class="df-link" data-act="toggleAll">' + (S.showAll ? 'أقل' : 'عرض الكل (' + list.length + ')') + '</button></span></div>' +
        '<div class="df-budget-list">' + (shown.length ? shown.map(function(b){ return budgetCard(b, true); }).join('') : '<p class="df-empty">مفيش ميزانيات في الملف.</p>') + '</div>' +
        '<p class="df-fine">الدورة الشهرية من 18 لـ17 · الأرقام محسوبة من حركاتك. الاستيراد من قرشنات مرة واحدة بس.</p>';
}

function addView(){
    if (!S.data) return importCard('استورد الأول', 'عشان تسجل حركة على ميزانية، استورد ملف قرشنات الأول.');
    var a = S.add;
    var active = budgetsAll().filter(function(b){ return b.status === 'active'; }).sort(function(x,y){ return order(x) - order(y) || y.amount - x.amount; });
    if (!a.budgetId && active.length) a.budgetId = active[0].id;
    var shown = S.showAllAdd ? active : active.slice(0,4);
    var picked = budgetById(a.budgetId);
    var spentIn = picked ? spentBy(picked.id) : 0;
    var leftIn = picked ? picked.amount - spentIn : 0;
    var lastIn = picked ? txAll().filter(function(t){ return t.budgetId === picked.id; }).sort(function(x,y){ return x.date < y.date ? 1 : -1; })[0] : null;

    var picks = shown.map(function(b){
        var l = look(b);
        return '<button type="button" class="df-pick df-tone-' + l.tone + (a.budgetId === b.id ? ' is-on' : '') + '" data-act="pick" data-id="' + esc(b.id) + '"><span class="df-pick-dot"></span>' + esc(b.name) + '</button>';
    }).join('');

    return '<div class="df-segment" role="group" aria-label="نوع الحركة">' +
        '<button type="button" class="' + (a.kind === 'expense' ? 'is-on' : '') + '" data-act="kind" data-kind="expense">مصروف</button>' +
        '<button type="button" class="' + (a.kind === 'income' ? 'is-on' : '') + '" data-act="kind" data-kind="income">دخل</button></div>' +
        '<section class="df-amount-card"><label class="df-label" for="df-amount">المبلغ</label>' +
        '<div class="df-amount-row"><input id="df-amount" class="df-amount-input" inputmode="decimal" placeholder="0" value="' + esc(a.amount) + '" data-act="amount"><span class="df-amount-cur">ج.م</span></div>' +
        '<div class="df-quick">' + [50,100,500].map(function(n){ return '<button type="button" data-act="quick" data-n="' + n + '">+' + n + '</button>'; }).join('') + '</div></section>' +
        (a.kind === 'expense' ? '<div class="df-field-block"><p class="df-label">الميزانية</p><div class="df-budget-picks">' + picks + '</div>' +
            (active.length > 4 ? '<button type="button" class="df-link df-link-end" data-act="toggleAllAdd">' + (S.showAllAdd ? 'أقل' : 'كل الميزانيات (' + active.length + ')') + '</button>' : '') + '</div>' : '') +
        '<div class="df-field-block"><label class="df-label" for="df-note">ملاحظة</label><div class="df-field">' + icon('pencil',18) +
        '<input id="df-note" placeholder="فاكهة وخضار من السوق" value="' + esc(a.note) + '" data-act="note"></div></div>' +
        '<div class="df-field-block"><label class="df-label" for="df-date">التاريخ</label><div class="df-field">' + icon('calendar',18) +
        '<input id="df-date" type="date" value="' + esc(a.date) + '" data-act="date"></div></div>' +
        '<p class="df-last" id="df-hint">' + hintText(picked, lastIn, leftIn, a.kind) + '</p>' +
        (S.flash ? '<p class="df-flash" role="status">' + icon('check',16) + ' ' + esc(S.flash) + '</p>' : '') +
        (Storage.mode === 'none' ? '<p class="df-warn">مش قادر أوصل لتخزين التليجرام ولا المتصفح — الحركات مش هتتحفظ.</p>' : '') +
        '<button type="button" class="df-primary" data-act="save"' + (parseFloat(a.amount) > 0 ? '' : ' disabled') + '>' + icon('check',20) + ' حفظ الحركة</button>' +
        '<p class="df-fine" id="df-foot">' + footText(picked, leftIn, a.kind) + '</p>';
}

function hintText(picked, lastIn, leftIn, kind){
    if (kind === 'income') return 'الدخل بيزود رصيد المحفظة';
    if (!picked) return 'اختار ميزانية الأول';
    return lastIn ? 'آخر حركة في «' + esc(picked.name) + '»: <bdi>' + money(lastIn.amount) + '</bdi> · ' + relDay(lastIn.date)
        : 'لسه مفيش حركة في «' + esc(picked.name) + '» · هتبقى أول واحدة';
}
function footText(picked, leftIn, kind){
    return (kind === 'expense' && picked) ? 'هتتسجل في «' + esc(picked.name) + '» · فاضل فيها ' + money(Math.max(leftIn,0)) : 'هتتسجل في المحفظة';
}

var SLICE_COLORS = { green: '#1e6f5b', gold: '#c08a2e', blue: '#5b7488', muted: '#8fa39a' };
var NO_BUDGET = '#cfc8b8';

function donut(slices, total){
    var r = 54, c = 2 * Math.PI * r, off = 0;
    var rings = slices.map(function(s){
        var len = total > 0 ? (s.value / total) * c : 0;
        var dash = Math.max(len - 2, 0);
        var el = '<circle cx="70" cy="70" r="' + r + '" fill="none" stroke="' + s.color + '" stroke-width="20" stroke-dasharray="' + dash + ' ' + (c - dash) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 70 70)"/>';
        off += len;
        return el;
    }).join('');
    return '<svg class="df-donut" viewBox="0 0 140 140" width="140" height="140" role="img" aria-label="توزيع المصروف على الميزانيات">' +
        '<circle cx="70" cy="70" r="' + r + '" fill="none" stroke="#efece5" stroke-width="20"/>' + rings +
        '<text x="70" y="66" text-anchor="middle" class="df-donut-num">' + fmt(total) + '</text>' +
        '<text x="70" y="84" text-anchor="middle" class="df-donut-cap">ج.م الشهر ده</text></svg>';
}

function reportView(){
    if (!S.data) return importCard('التقرير فاضي', 'استورد ملف قرشنات الأول عشان تشوف توزيع المصروف والأقساط الجاية.');
    var month = S.month, tx = txAll();
    var monthTx = tx.filter(function(t){ return cycleKey(t.date) === month && t.type === 'expense'; });
    var total = monthTx.reduce(function(s,t){ return s + t.amount; }, 0);
    var prevKey = shiftMonth(month, -1);
    var prevTotal = tx.filter(function(t){ return cycleKey(t.date) === prevKey && t.type === 'expense'; }).reduce(function(s,t){ return s + t.amount; }, 0);
    var diff = prevTotal > 0 ? Math.round((total - prevTotal) / prevTotal * 100) : null;
    var months = [0,1,2,3,4,5].map(function(i){ return shiftMonth(month, i - 5); });
    var totals = months.map(function(m){ return tx.filter(function(t){ return cycleKey(t.date) === m && t.type === 'expense'; }).reduce(function(s,t){ return s + t.amount; }, 0); });
    var maxTotal = Math.max.apply(null, totals.concat([1]));

    var groups = {}, orderKeys = [];
    monthTx.forEach(function(t){
        var b = budgetById(t.budgetId);
        var key = b ? b.id : 'none';
        if (!groups[key]) { groups[key] = { name: b ? b.name : 'بدون ميزانية', value: 0, color: b ? SLICE_COLORS[look(b).tone] : NO_BUDGET }; orderKeys.push(key); }
        groups[key].value += t.amount;
    });
    var slices = orderKeys.map(function(k){ return groups[k]; }).sort(function(a,b){ return b.value - a.value; });
    var budgetSlices = slices.filter(function(s){ return s.name !== 'بدون ميزانية'; }).length;

    var monthStart = cycleStart(month);
    var insts = (S.data.installments || []).filter(function(i){ return i.status !== 'مسدد' && i.due >= monthStart; }).slice(0,3);
    var overdueOlder = (S.data.installments || []).filter(function(i){ return i.status !== 'مسدد' && i.due < monthStart; }).length;
    var instTotal = insts.reduce(function(s,i){ return s + (i.amount - i.paid); }, 0);

    var gifts = S.data.gifts || { given:0, received:0, givenTotal:0, receivedTotal:0 };
    var debts = S.data.debts || [];
    var owesMe = debts.filter(function(d){ return d.kind === 'owes_me'; }).reduce(function(s,d){ return s + Math.max(d.amount - d.paid, 0); }, 0);
    var iOwe = debts.filter(function(d){ return d.kind === 'i_owe'; }).reduce(function(s,d){ return s + d.amount; }, 0);

    var bars = months.map(function(m,i){
        var h = Math.max((totals[i] / maxTotal) * 100, 3);
        return '<div class="df-chart-col"><span class="df-chart-bar' + (m === month ? ' is-on' : '') + '" style="height:' + h + '%"></span><span class="df-chart-label">' + monthName(m) + '</span></div>';
    }).join('');

    var legend = slices.slice(0,5).map(function(s){
        return '<li><span class="df-legend-dot" style="background:' + s.color + '"></span><span class="df-legend-name">' + esc(s.name) + '</span><bdi class="df-legend-value">' + fmt(s.value) + '</bdi><span class="df-legend-pct">' + (total > 0 ? Math.round(s.value / total * 100) : 0) + '%</span></li>';
    }).join('');

    return '<div class="df-month-nav"><button type="button" aria-label="الشهر اللي فات" data-act="month" data-d="-1">' + icon('chevron-right',18) + '</button>' +
        '<span>' + monthLabel(month) + '</span><button type="button" aria-label="الشهر اللي جاي" data-act="month" data-d="1">' + icon('chevron-left',18) + '</button></div>' +
        '<section class="df-total-card"><p class="df-label">إجمالي المصروف</p><p class="df-total"><bdi>' + fmt(total) + '</bdi> <span>ج.م</span></p>' +
        (diff !== null ? '<p class="df-trend' + (diff > 0 ? ' is-up' : '') + '">' + icon(diff > 0 ? 'arrow-up' : 'arrow-down',14) + ' ' + (diff > 0 ? 'أعلى ' + diff + '%' : 'أقل ' + Math.abs(diff) + '%') + ' من ' + monthName(prevKey) + '</p>' : '') +
        '<div class="df-chart">' + bars + '</div></section>' +
        '<div class="df-section-head"><h2>التوزيع على الميزانيات</h2><span class="df-count">' + (budgetSlices === 0 ? 'كلها بدون ميزانية' : countWord(budgetSlices,'ميزانية واحدة','ميزانيتين','ميزانيات','ميزانية')) + '</span></div>' +
        '<section class="df-card">' + (slices.length === 0 ? '<p class="df-empty">مفيش مصروف مسجل في ' + monthLabel(month) + '.</p>' :
            '<div class="df-donut-wrap">' + donut(slices, total) + '<ul class="df-legend">' + legend + '</ul></div>') +
        (monthTx.some(function(t){ return !t.budgetId; }) ? '<p class="df-note">الحركات المستوردة من قرشنات مش مربوطة بميزانية، عشان كده بتظهر في «بدون ميزانية».</p>' : '') + '</section>' +
        '<div class="df-section-head"><h2>حركات الشهر</h2><span class="df-count">' + monthTx.length + '</span></div>' +
        '<section class="df-card df-installments">' + (monthTx.length === 0 ? '<p class="df-empty">مفيش حركات في الدورة دي.</p>' : monthTx.slice().sort(function(a,b){ return a.date < b.date ? 1 : -1; }).slice(0,25).map(function(t){
            var b = budgetById(t.budgetId);
            return '<div class="df-inst" data-edit="tx" data-id="' + esc(t.id) + '"><span class="df-budget-icon df-tone-' + (b ? look(b).tone : 'muted') + '">' + icon(t.type === 'income' ? 'wallet' : (b ? look(b).icon : 'tag'),20) + '</span><div class="df-inst-main"><h3>' + esc(t.note || (b ? b.name : 'حركة')) + '</h3><p>' + shortDate(t.date) + (b ? ' · ' + esc(b.name) : '') + '</p></div><bdi class="df-inst-amount">' + (t.type === 'income' ? '+' : '') + money(t.amount) + '</bdi><button type="button" class="df-edit" data-act="edit" data-kind="tx" data-id="' + esc(t.id) + '" aria-label="تعديل">' + icon('pencil',15) + '</button></div>';
        }).join('')) + '</section>' +
        '<div class="df-section-head"><h2>الأقساط الجاية</h2><span class="df-count">' + money(instTotal) + '</span></div>' +
        '<section class="df-card df-installments">' + (insts.length === 0 ? '<p class="df-empty">مفيش أقساط جاية.</p>' : insts.map(function(i){
            return '<div class="df-inst" data-edit="installment" data-id="' + i.n + '"><span class="df-budget-icon df-tone-gold">' + icon('receipt',20) + '</span><div class="df-inst-main"><h3>قسط ' + i.n + ' من ' + i.total + '</h3><p>' + shortDate(i.due) + ' · ' + relDay(i.due) + '</p></div><bdi class="df-inst-amount">' + money(i.amount - i.paid) + '</bdi><button type="button" class="df-edit" data-act="edit" data-kind="installment" data-id="' + i.n + '" aria-label="تعديل">' + icon('pencil',15) + '</button></div>';
        }).join('')) + (overdueOlder > 0 ? '<p class="df-note">' + overdueOlder + ' أقساط فاتوا قبل ' + monthLabel(month) + ' ولسه معلّقين.</p>' : '') + '</section>' +
        '<button type="button" class="df-more" data-act="more">' + (S.more ? 'إخفاء الديون والنقوط' : 'الديون والنقوط') + '</button>' +
        (S.more ? '<section class="df-card df-facts"><div><span>لي عند الناس</span><bdi>' + money(owesMe) + '</bdi></div><div><span>عليّ للناس</span><bdi>' + money(iOwe) + '</bdi></div></section>' +
            '<div class="df-section-head"><h2>الديون</h2><span class="df-count">' + debts.length + '</span></div><section class="df-card df-installments">' +
            (debts.length ? debts.map(function(d,ix){ return '<div class="df-inst" data-edit="debt" data-id="' + ix + '"><span class="df-budget-icon df-tone-' + (d.kind === 'owes_me' ? 'green' : 'blue') + '">' + icon(d.kind === 'owes_me' ? 'users' : 'wallet',20) + '</span><div class="df-inst-main"><h3>' + esc(d.name) + '</h3><p>' + (d.kind === 'owes_me' ? 'لي عند' : 'عليّ لـ') + ' · مدفوع ' + money(d.paid) + '</p></div><bdi class="df-inst-amount">' + money(d.amount) + '</bdi><button type="button" class="df-edit" data-act="edit" data-kind="debt" data-id="' + ix + '" aria-label="تعديل">' + icon('pencil',15) + '</button></div>'; }).join('') : '<p class="df-empty">مفيش ديون.</p>') +
            '</section>' +
            '<div class="df-section-head"><h2>النقوط</h2><span class="df-count">' + (gifts.list ? gifts.list.length : gifts.given + gifts.received) + '</span></div><section class="df-card df-installments">' +
            (gifts.list && gifts.list.length ? gifts.list.map(function(g,ix){ return '<div class="df-inst" data-edit="gift" data-id="' + ix + '"><span class="df-budget-icon df-tone-' + (g.dir === 'received' ? 'green' : 'gold') + '">' + icon('users',20) + '</span><div class="df-inst-main"><h3>' + esc(g.person) + '</h3><p>' + (g.dir === 'received' ? 'جاتلي' : 'دفعتها') + (g.returned ? ' · اتردت' : '') + (g.occ ? ' · ' + esc(g.occ) : '') + '</p></div><bdi class="df-inst-amount">' + money(g.amount) + '</bdi><button type="button" class="df-edit" data-act="edit" data-kind="gift" data-id="' + ix + '" aria-label="تعديل">' + icon('pencil',15) + '</button></div>'; }).join('') : '<p class="df-empty">النقوط محتاجة استيراد أحدث فيه التفاصيل.</p>') +
            '</section>' : '') +
        '<button type="button" class="df-more" data-act="reimport" style="margin-top:10px">استيراد ملف تاني</button>' +
        '<input type="file" accept=".json,application/json" data-act="import" hidden id="df-reimport">' +
        '<p class="df-fine">الحفظ: ' + (Storage.mode === 'cloud' ? 'Telegram CloudStorage' : Storage.mode === 'local' ? 'ذاكرة المتصفح' : 'مش متاح') + '</p>';
}

function budgetsView(){
    if (!S.data) return importCard('ابدأ دفترك', 'استورد ملف قرشنات الأول، وبعدها تقدر تضيف وتعدل ميزانياتك من هنا.');
    var list = sortedBudgets();
    var totalAmt = list.reduce(function(s,b){ return s + (+b.amount || 0); }, 0);
    var totalSpent = list.reduce(function(s,b){ return s + spentBy(b.id); }, 0);
    var totalLeft = list.reduce(function(s,b){ return s + Math.max(b.amount - spentBy(b.id), 0); }, 0);
    var cyc = cycleKey(todayISO());
    var rows = list.map(function(b){
        var l = look(b), spent = spentBy(b.id), left = b.amount - spent;
        var pct = b.amount > 0 ? Math.round(spent / b.amount * 100) : 0;
        return '<article class="df-budget df-tone-' + l.tone + '" data-edit="budget" data-id="' + esc(b.id) + '">' +
            '<div class="df-budget-top"><span class="df-budget-icon">' + icon(l.icon,20) + '</span>' +
            '<div class="df-budget-main"><h3 class="df-budget-name">' + esc(b.name) + '</h3>' +
            '<p class="df-budget-line"><span>الميزانية</span> <bdi class="df-strong">' + money(b.amount) + '</bdi> <span class="df-dot-sep">·</span> <span>اتصرف</span> <bdi class="df-strong">' + money(spent) + '</bdi> <span class="df-dot-sep">·</span> <span>فاضل</span> <bdi class="df-strong">' + money(Math.max(left,0)) + '</bdi></p></div>' +
            '<span class="df-pct' + (pct === 0 ? ' is-zero' : '') + '">' + pct + '%</span>' +
            '<button type="button" class="df-edit df-edit-lg" data-act="edit" data-kind="budget" data-id="' + esc(b.id) + '" aria-label="تعديل">' + icon('pencil',14) + '<span>تعديل</span></button></div>' +
            '<div class="df-bar"><span class="df-bar-fill" style="width:' + Math.min(pct,100) + '%"></span></div>' +
            '<div class="df-budget-foot"><span>' + shortDate(b.start) + ' – ' + shortDate(b.end) + '</span><span class="' + (left < 0 ? 'df-over' : '') + '">' + (left < 0 ? 'زيادة ' + money(-left) : 'فاضل ' + money(left)) + '</span></div>' +
            '</article>';
    }).join('');
    return '<div class="df-greeting"><div><h1 class="df-hello">ميزانياتك</h1>' +
        '<p class="df-hello-sub">' + list.length + ' ميزانية · الدورة من ' + CYCLE_START + ' لـ' + (CYCLE_START - 1) + '</p></div>' +
        '<span class="df-chip">' + monthLabel(cyc) + '</span></div>' +
        '<section class="df-card df-facts"><div><span>إجمالي الميزانيات</span><bdi>' + money(totalAmt) + '</bdi></div>' +
        '<div><span>اتصرف</span><bdi>' + money(totalSpent) + '</bdi></div>' +
        '<div><span>فاضل</span><bdi>' + money(totalLeft) + '</bdi></div></section>' +
        '<button type="button" class="df-primary" data-act="budgetNew">' + icon('plus',18) + ' ميزانية جديدة</button>' +
        (S.flash ? '<p class="df-flash">' + esc(S.flash) + '</p>' : '') +
        '<div class="df-section-head"><h2>كل الميزانيات</h2><span class="df-count">' + list.length + '</span></div>' +
        '<div class="df-budget-list">' + (list.length ? rows : '<p class="df-empty">مفيش ميزانيات لسه. اضغط «ميزانية جديدة».</p>') + '</div>' +
        '<p class="df-fine">اضغط على أي ميزانية أو على «تعديل» عشان تغير الاسم أو المبلغ أو المدة، أو تمسحها.</p>';
}

function view(){
    if (S.tab === 'budgets') return budgetsView();
    if (S.tab === 'add') return addView();
    if (S.tab === 'report') return reportView();
    return homeView();
}

function render(){
    var app = document.getElementById('app');
    app.innerHTML = '<div class="df-app" dir="rtl" lang="ar" data-store="' + Storage.mode + '">' + header() + '<main class="df-main">' + view() + '</main>' + tabs() + (S.sheet ? sheetView() : '') + '</div>';
}

/* ---------- actions ---------- */
function saveTx(){
    var a = S.add;
    var val = parseFloat(String(a.amount).replace(/[^\d.]/g, ''));
    if (!val || val <= 0) return;
    if (a.kind === 'expense' && !a.budgetId) return;
    var tx = { id: 'u' + Date.now(), type: a.kind, amount: val, budgetId: a.kind === 'income' ? null : a.budgetId, note: (a.note || '').trim(), date: a.date || todayISO() };
    S.data.tx = (S.data.tx || []).concat([tx]);
    var picked = budgetById(tx.budgetId);
    S.flash = 'اتسجلت ' + money(val) + (picked ? ' في «' + picked.name + '»' : '') + ' · ' + shortDate(tx.date);
    S.add.amount = ''; S.add.note = '';
    saveData(S.data, function (ok) { if (!ok) { S.flash = 'اتسجلت بس الحفظ فشل — جرب تاني.'; } render(); });
    render();
}

function importFile(file){
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function(){
        try {
            var obj = JSON.parse(String(reader.result));
            if (!obj || !Array.isArray(obj.tx) || !Array.isArray(obj.budgets)) throw new Error('shape');
            obj.installments = obj.installments || []; obj.debts = obj.debts || [];
            obj.gifts = obj.gifts || { given:0, received:0, givenTotal:0, receivedTotal:0 };
            obj.wallet = obj.wallet || { name: 'المحفظة', balance: 0 };
            obj.tx.forEach(function(t, i){ if (!t.id) t.id = 'i' + i; if (!t.type) t.type = 'expense'; });
            var mine = (S.data && S.data.tx ? S.data.tx : []).filter(function(t){ return String(t.id).indexOf('u') === 0; });
            if (mine.length) obj.tx = obj.tx.concat(mine);
            S.data = migrate(obj); S.error = null; S.flash = null;
            saveData(S.data, function(){ S.tab = 'home'; render(); });
            render();
        } catch (e) { S.error = 'الملف مش مقروء أو مش ملف دفتر فلوس.'; render(); }
    };
    reader.readAsText(file);
}

document.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-act]');
    if (!el) return;
    var act = el.getAttribute('data-act');
    if (act === 'tab') { S.tab = el.getAttribute('data-tab'); S.flash = null; render(); }
    else if (act === 'toggleAll') { S.showAll = !S.showAll; render(); }
    else if (act === 'toggleAllAdd') { S.showAllAdd = !S.showAllAdd; render(); }
    else if (act === 'kind') { S.add.kind = el.getAttribute('data-kind'); S.flash = null; render(); }
    else if (act === 'pick') { S.add.budgetId = el.getAttribute('data-id'); S.flash = null; render(); }
    else if (act === 'quick') { S.add.amount = String((parseFloat(S.add.amount) || 0) + parseFloat(el.getAttribute('data-n'))); S.flash = null; render(); document.getElementById('df-amount').focus(); }
    else if (act === 'save') { saveTx(); }
    else if (act === 'month') { S.month = shiftMonth(S.month, parseInt(el.getAttribute('data-d'),10)); render(); }
    else if (act === 'more') { S.more = !S.more; render(); }
    else if (act === 'reimport') { var ri = document.getElementById('df-reimport'); if (ri) ri.click(); }
    else if (act === 'edit') { openSheet(el.getAttribute('data-kind'), el.getAttribute('data-id')); }
    else if (act === 'budgetNew') { S.flash = null; openSheet('budgetNew', 'new'); }
    else if (act === 'cycleSnap') { if (S.sheet) { var ck = cycleKey(todayISO()); S.sheet.draft.start = cycleStart(ck); S.sheet.draft.end = cycleEnd(ck); S.sheet.error = null; render(); } }
    else if (act === 'closeSheet') { S.sheet = null; render(); }
    else if (act === 'sheetSave') { sheetSave(); }
    else if (act === 'sheetAskDelete') { S.sheet.confirm = true; render(); }
    else if (act === 'sheetDelete') { sheetDelete(); }
    else if (act === 'markPaid') { var ins = S.sheet && S.sheet.draft; if (ins) { ins.paid = ins.amount; S.sheet.draft = ins; } sheetSave(); }
});

document.addEventListener('input', function (ev) {
    var el = ev.target;
    var sf = el.getAttribute && el.getAttribute('data-f');
    if (sf && S.sheet) { S.sheet.draft[sf] = (el.type === 'checkbox') ? el.checked : el.value; S.sheet.error = null; }
    var act = el.getAttribute && el.getAttribute('data-act');
    if (!act) return;
    if (act === 'amount') {
        S.add.amount = el.value; S.flash = null;
        var btn = document.querySelector('[data-act="save"]');
        if (btn) btn.disabled = !(parseFloat(String(el.value).replace(/[^\d.]/g,'')) > 0);
        var picked = budgetById(S.add.budgetId);
        var foot = document.getElementById('df-foot');
        if (foot) foot.innerHTML = footText(picked, picked ? picked.amount - spentBy(picked.id) : 0, S.add.kind);
    } else if (act === 'note') { S.add.note = el.value; }
    else if (act === 'date') { S.add.date = el.value || todayISO(); render(); }
    var f = el.getAttribute && el.getAttribute('data-f');
    if (f && S.sheet) { S.sheet.draft[f] = (el.type === 'checkbox') ? el.checked : el.value; }
});

document.addEventListener('change', function (ev) {
    var el = ev.target;
    var cf = el.getAttribute && el.getAttribute('data-f');
    if (cf && S.sheet) { S.sheet.draft[cf] = (el.type === 'checkbox') ? el.checked : el.value; S.sheet.error = null; }
    if (el.getAttribute && el.getAttribute('data-act') === 'import' && el.files && el.files[0]) importFile(el.files[0]);
});

function boot(){
    var hash = (location.hash || '').replace('#','');
    if (hash === 'add' || hash === 'report') S.tab = hash;
    Storage.initLocal();
    Storage.initCloud();
    loadData(function (data) {
        if (data) {
            var before = JSON.stringify(data);
            S.data = migrate(data);
            if (JSON.stringify(S.data) !== before) saveData(S.data);
        }
        render();
        loadTelegram(function (ok) {
            if (!ok) return;
            if (!Storage.initCloud()) return;
            loadData(function (cloudData) {
                if (cloudData && JSON.stringify(cloudData) !== JSON.stringify(S.data)) {
                    S.data = migrate(cloudData);
                    render();
                } else if (!cloudData && S.data) {
                    saveData(S.data);
                }
            });
        });
    });
}


/* ---------- تعديل ومسح ---------- */
function fieldHtml(f, val){
    if (f.type === 'select') {
        return '<label class="df-sheet-field"><span>' + esc(f.label) + '</span><select data-f="' + f.key + '">' +
            f.options.map(function(o){ return '<option value="' + esc(o.v) + '"' + (String(val) === String(o.v) ? ' selected' : '') + '>' + esc(o.t) + '</option>'; }).join('') +
            '</select></label>';
    }
    if (f.type === 'check') {
        return '<label class="df-sheet-check"><input type="checkbox" data-f="' + f.key + '"' + (val ? ' checked' : '') + '><span>' + esc(f.label) + '</span></label>';
    }
    return '<label class="df-sheet-field"><span>' + esc(f.label) + '</span><input type="' + (f.type || 'text') + '"' + (f.type === 'number' ? ' inputmode="decimal"' : '') + ' data-f="' + f.key + '" value="' + esc(val == null ? '' : val) + '"></label>';
}

function openSheet(kind, id){
    var data = S.data, cfg = null;
    if (!data) return;
    if (kind === 'budget') {
        var b = budgetById(id); if (!b) return;
        cfg = { title: 'تعديل ميزانية', fields: [
            { key: 'name', label: 'الاسم' }, { key: 'amount', label: 'المبلغ', type: 'number' },
            { key: 'start', label: 'من تاريخ', type: 'date' }, { key: 'end', label: 'لـ تاريخ', type: 'date' }],
            draft: { name: b.name, amount: b.amount, start: b.start, end: b.end }, extra: 'cycleSnap' };
    } else if (kind === 'budgetNew') {
        var nc = cycleKey(todayISO());
        cfg = { title: 'ميزانية جديدة', fields: [
            { key: 'name', label: 'الاسم' }, { key: 'amount', label: 'المبلغ', type: 'number' },
            { key: 'start', label: 'من تاريخ', type: 'date' }, { key: 'end', label: 'لـ تاريخ', type: 'date' }],
            draft: { name: '', amount: '', start: cycleStart(nc), end: cycleEnd(nc) }, extra: 'cycleSnap' };
    } else if (kind === 'tx') {
        var t = txAll().filter(function(x){ return String(x.id) === String(id); })[0]; if (!t) return;
        cfg = { title: 'تعديل حركة', fields: [
            { key: 'amount', label: 'المبلغ', type: 'number' }, { key: 'date', label: 'التاريخ', type: 'date' },
            { key: 'budgetId', label: 'الميزانية', type: 'select', options: [{ v: '', t: 'بدون ميزانية' }].concat(budgetsAll().map(function(x){ return { v: x.id, t: x.name }; })) },
            { key: 'note', label: 'ملاحظة' }],
            draft: { amount: t.amount, date: t.date, budgetId: t.budgetId || '', note: t.note || '' } };
    } else if (kind === 'installment') {
        var ins = (data.installments || []).filter(function(x){ return String(x.n) === String(id); })[0]; if (!ins) return;
        cfg = { title: 'تعديل قسط', fields: [
            { key: 'amount', label: 'المبلغ', type: 'number' }, { key: 'paid', label: 'المدفوع', type: 'number' },
            { key: 'due', label: 'تاريخ الاستحقاق', type: 'date' }],
            draft: { amount: ins.amount, paid: ins.paid, due: ins.due }, extra: 'markPaid' };
    } else if (kind === 'debt') {
        var dd = (data.debts || [])[Number(id)]; if (!dd) return;
        cfg = { title: 'تعديل دين', fields: [
            { key: 'name', label: 'الاسم' }, { key: 'amount', label: 'المبلغ', type: 'number' },
            { key: 'paid', label: 'المدفوع', type: 'number' },
            { key: 'kind', label: 'النوع', type: 'select', options: [{ v: 'owes_me', t: 'لي عند شخص' }, { v: 'i_owe', t: 'عليّ لشخص' }] }],
            draft: { name: dd.name, amount: dd.amount, paid: dd.paid, kind: dd.kind } };
    } else if (kind === 'gift') {
        var gl = (data.gifts && data.gifts.list) || [];
        var gg = gl[Number(id)]; if (!gg) return;
        cfg = { title: 'تعديل نقوط', fields: [
            { key: 'person', label: 'الشخص' }, { key: 'amount', label: 'المبلغ', type: 'number' },
            { key: 'dir', label: 'الاتجاه', type: 'select', options: [{ v: 'received', t: 'جاتلي' }, { v: 'given', t: 'دفعتها' }] },
            { key: 'returned', label: 'اتردت', type: 'check' }],
            draft: { person: gg.person, amount: gg.amount, dir: gg.dir, returned: !!gg.returned } };
    }
    if (!cfg) return;
    cfg.kind = kind; cfg.id = id; cfg.confirm = false;
    S.sheet = cfg;
    render();
}

function sheetView(){
    var sh = S.sheet;
    if (!sh) return '';
    return '<div class="df-sheet-back" data-act="closeSheet"></div>' +
        '<div class="df-sheet" role="dialog" aria-label="' + esc(sh.title) + '">' +
        '<div class="df-sheet-head"><h2>' + esc(sh.title) + '</h2><button type="button" class="df-sheet-x" data-act="closeSheet" aria-label="قفل">×</button></div>' +
        (sh.note ? '<p class="df-budget-note">' + esc(sh.note) + '</p>' : '') +
        sh.fields.map(function(f){ return fieldHtml(f, sh.draft[f.key]); }).join('') +
        (sh.extra === 'markPaid' ? '<button type="button" class="df-more" data-act="markPaid" style="margin-top:10px">تسجيل دفع كامل</button>' : '') +
        (sh.extra === 'cycleSnap' ? '<button type="button" class="df-more" data-act="cycleSnap" style="margin-top:10px">خليها الدورة الشهرية ' + CYCLE_START + ' – ' + (CYCLE_START - 1) + '</button>' : '') +
        (sh.error ? '<p class="df-warn">' + esc(sh.error) + '</p>' : '') +
        '<button type="button" class="df-primary" data-act="sheetSave">حفظ</button>' +
        (sh.confirm
            ? '<button type="button" class="df-danger" data-act="sheetDelete">متأكد؟ امسح خالص</button>'
            : '<button type="button" class="df-danger-quiet" data-act="sheetAskDelete">مسح</button>') +
        '</div>';
}

function sheetSave(){
    var sh = S.sheet, d = sh.draft, data = S.data;
    if (!sh || !data) return;
    if (sh.kind === 'budget' || sh.kind === 'budgetNew') {
        var bname = String(d.name || '').trim(), bamt = parseFloat(d.amount);
        if (!bname || !(bamt > 0)) { sh.error = 'اكتب اسم ومبلغ أكبر من صفر.'; render(); return; }
        var bcyc = cycleKey(todayISO());
        var bstart = d.start || cycleStart(bcyc), bend = d.end || cycleEnd(bcyc);
        if (bend < bstart) { sh.error = 'تاريخ النهاية قبل البداية.'; render(); return; }
        if (sh.kind === 'budgetNew') {
            data.budgets = (data.budgets || []).concat([{ id: 'b' + Date.now(), name: bname, amount: bamt, start: bstart, end: bend, status: 'active', cyc: 1 }]);
            S.flash = 'اتضافت ميزانية «' + bname + '»';
        } else {
            var b = budgetById(sh.id); if (!b) return;
            b.name = bname; b.amount = bamt; b.start = bstart; b.end = bend; b.cyc = 1;
            S.flash = 'اتحفظت «' + bname + '»';
        }
    } else if (sh.kind === 'tx') {
        var t = txAll().filter(function(x){ return String(x.id) === String(sh.id); })[0]; if (!t) return;
        t.amount = parseFloat(d.amount) || t.amount; t.date = d.date || t.date;
        t.budgetId = d.budgetId || null; t.note = String(d.note || '');
    } else if (sh.kind === 'installment') {
        var ins = (data.installments || []).filter(function(x){ return String(x.n) === String(sh.id); })[0]; if (!ins) return;
        ins.amount = parseFloat(d.amount) || ins.amount; ins.paid = parseFloat(d.paid) || 0; ins.due = d.due || ins.due;
        ins.status = ins.paid >= ins.amount ? 'مسدد' : 'معلّق';
    } else if (sh.kind === 'debt') {
        var dd = (data.debts || [])[Number(sh.id)]; if (!dd) return;
        dd.name = String(d.name || '').trim() || dd.name; dd.amount = parseFloat(d.amount) || dd.amount;
        dd.paid = parseFloat(d.paid) || 0; dd.kind = d.kind || dd.kind;
    } else if (sh.kind === 'gift') {
        var gl = (data.gifts && data.gifts.list) || []; var gg = gl[Number(sh.id)]; if (!gg) return;
        gg.person = String(d.person || '').trim() || gg.person; gg.amount = parseFloat(d.amount) || gg.amount;
        gg.dir = d.dir || gg.dir; gg.returned = !!d.returned;
        recalcGifts(data);
    }
    S.sheet = null;
    saveData(data, function(){ render(); });
    render();
}

function recalcGifts(data){
    var gl = (data.gifts && data.gifts.list) || [];
    data.gifts = data.gifts || {};
    data.gifts.list = gl;
    data.gifts.given = gl.filter(function(g){ return g.dir === 'given'; }).length;
    data.gifts.received = gl.filter(function(g){ return g.dir === 'received'; }).length;
    data.gifts.givenTotal = gl.filter(function(g){ return g.dir === 'given'; }).reduce(function(s,g){ return s + (+g.amount || 0); }, 0);
    data.gifts.receivedTotal = gl.filter(function(g){ return g.dir === 'received'; }).reduce(function(s,g){ return s + (+g.amount || 0); }, 0);
}

function sheetDelete(){
    var sh = S.sheet, data = S.data;
    if (!sh || !data) return;
    if (sh.kind === 'tx') {
        data.tx = txAll().filter(function(x){ return String(x.id) !== String(sh.id); });
    } else if (sh.kind === 'budget') {
        data.budgets = budgetsAll().filter(function(b){ return b.id !== sh.id; });
        data.tx.forEach(function(t){ if (t.budgetId === sh.id) t.budgetId = null; });
    } else if (sh.kind === 'installment') {
        data.installments = (data.installments || []).filter(function(x){ return String(x.n) !== String(sh.id); });
    } else if (sh.kind === 'debt') {
        data.debts = (data.debts || []).filter(function(x, ix){ return ix !== Number(sh.id); });
    } else if (sh.kind === 'gift') {
        data.gifts.list = ((data.gifts && data.gifts.list) || []).filter(function(x, ix){ return ix !== Number(sh.id); });
        recalcGifts(data);
    }
    S.sheet = null;
    saveData(data, function(){ render(); });
    render();
}

function migrate(data){
    if (!data || !Array.isArray(data.budgets)) return data;
    var cyc = cycleKey(todayISO()), cs = cycleStart(cyc), ce = cycleEnd(cyc);
    data.budgets.forEach(function(b, i){
        if (!b.id) b.id = 'b' + i;
        if (!b.cyc || !b.start || !b.end) { b.start = cs; b.end = ce; b.cyc = 1; }
    });
    return data;
}

var lpTimer = null;
document.addEventListener('touchstart', function(ev){
    var el = ev.target.closest ? ev.target.closest('[data-edit]') : null;
    if (!el) return;
    lpTimer = setTimeout(function(){ openSheet(el.getAttribute('data-edit'), el.getAttribute('data-id')); }, 550);
}, { passive: true });
document.addEventListener('touchend', function(){ if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; } }, { passive: true });
document.addEventListener('touchmove', function(){ if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; } }, { passive: true });

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

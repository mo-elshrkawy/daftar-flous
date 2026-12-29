window.PAGES=window.PAGES||{};

var ICON={
board:'<rect x="5" y="4" width="14" height="17" rx="3"/><path d="M9 4.5V3h6v1.5M9 10h6M9 14h6M9 18h4"/>',
khatma:'<path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/>',
shoot:'<circle cx="12" cy="12" r="9"/><path d="M12 8l3 2.2-1.1 3.5h-3.8L9 10.2zM12 3v5M20.6 9.5L15 10.2M17.6 18.4L13.9 13.7M6.4 18.4l3.7-4.7M3.4 9.5L9 10.2"/>',
router:'<path d="M2.5 9a15 15 0 0 1 19 0M5.5 12.5a10.5 10.5 0 0 1 13 0M8.6 16a6 6 0 0 1 6.8 0"/><path d="M12 19.5h.01"/>',
we:'<path d="M5 20v-4M9.7 20v-8M14.3 20V8M19 20V4"/>',
voda:'<path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16.5 16.5 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
lines:'<path d="M5 20v-4M9.7 20v-8M14.3 20V8M19 20V4"/>',
calc:'<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 15.5h.01M12 15.5h.01M15.5 15.5h.01"/>',
clock:'<circle cx="12" cy="13" r="8"/><path d="M12 9.5V13l2.5 1.8M9 2.5L5.5 5M15 2.5L18.5 5"/>',
caller:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M8 10.5h5M10.5 8v5"/>',
fawry:'<path d="M6 3h12v18l-2-1.6L14 21l-2-1.6L10 21l-2-1.6L6 21z"/><path d="M9 8h6M9 12h6"/>',
gold:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.6"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>',
calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M8 15h.01M12 15h.01M16 15h.01"/>',
new:'<path d="M12 5v14M5 12h14"/>'};

/* [المفتاح، الاسم، الوصف، لون التمييز] — الألوان من نظام التصميم */
var PROGS=[
["board","بورد الطلبات","طلباتك بالترتيب","#B4A0C8"],
["khatma","الختمة","ورد وختمة كاملة","#7FB39A"],
["shoot","يلا شوت","مباريات ونتائج","#8FA8C8"],
["router","راوتر شيف","واي فاي وأجهزة","#8FAEC8"],
["lines","خطوطي","WE وفودافون، خطوط وباقاتك","#B8A6C8"],
["calc","آلة حاسبة","حسابات سريعة","#9AA7B0"],
["clock","منبه وساعة","منبه ومؤقّت","#C89F8F"],
["caller","كاشف الأرقام","أرقامك المحفوظة","#A6B89A"],
["fawry","My Fawry","فواتير ومدفوعات","#C8B58F"],
["calendar","التقويم","إجازات وأعياد وأحداث","#8FB0A6"],
["new","تطبيق جديد","اعمل تطبيقك بنفسك","#C6AE79"]];

function _rgba(h,a){var n=parseInt(h.slice(1),16);return "rgba("+((n>>16)&255)+","+((n>>8)&255)+","+(n&255)+","+a+")"}

(function(){
  var el=document.getElementById("progs");
  if(el){
    el.innerHTML=PROGS.filter(function(p){return p[0]!=="new"}).map(function(p){
      return '<button class="row" onclick="openApp(\''+p[0]+'\')">'
        +'<span class="ic" style="--tint:'+p[3]+';--tint-bg:'+_rgba(p[3],.14)+'"><svg class="icn" viewBox="0 0 24 24">'+ICON[p[0]]+'</svg></span>'
        +'<span class="row-txt"><b>'+p[1]+'</b><span>'+p[2]+'</span></span>'
        +'<span class="chev">‹</span></button>';
    }).join("");
  }
  var pw=document.getElementById("paddwrap");
  if(pw) pw.innerHTML='<button class="padd" onclick="openApp(\'new\')">+ أضف تطبيق</button>';
})();

function goNative(u){ try{ location.href=u; }catch(e){} }

var _FCSS=(function(){var o="";try{for(var i=0;i<document.styleSheets.length;i++){var rs=null;try{rs=document.styleSheets[i].cssRules}catch(e){continue}if(!rs)continue;for(var j=0;j<rs.length;j++){var t=rs[j].cssText||"";if(t.indexOf("@font-face")===0&&t.indexOf("IBM Plex Sans")>=0)o+=t}}}catch(e){}return o})();
function _injectFont(h){if(!_FCSS)return h;var st="<style>"+_FCSS+"</style>";var m=/<head[^>]*>/i.exec(h);if(m){var k=m.index+m[0].length;return h.slice(0,k)+st+h.slice(k)}return st+h}

function openApp(v,fromHistory){
 var APP_T={"lines":"خطوطي","calendar":"التقويم","board":"بورد الطلبات","calc":"الحاسبة","clock":"المنبه والساعة","caller":"كاشف الأرقام","fawry":"فوري","we":"WE","voda":"فودافون","router":"رواتر شيف","shoot":"يلا شوت","khatma":"الختمة","gold":"الدهب والعملات","currency":"الدهب والعملات"};
 var html,title;
 if(v==="gold"||v==="currency"||v==="goldcurrency")v="daftar";
 if(v==="daftar"){html=PAGES.daftar;title="دفتر الفلوس"}
 else if(v==="khatma"){html=PAGES.khatma;title="الختمة"}
 else{html=PAGES.apps.replace("__OPEN_PLACEHOLDER__",v==="apps"?"":v);title=v==="apps"?"مصنع تطبيقاتي":(APP_T[v]||v)}
 document.getElementById("home").style.display="none";
 var bar=document.getElementById("bar");bar.style.display="none";
 document.getElementById("barTitle").textContent=title;
 var f=document.getElementById("frame");f.style.display="block";f.srcdoc=_injectFont(html);window.scrollTo(0,0);
 if(!fromHistory){try{history.pushState({app:v},"","#app="+v)}catch(e){}}
}
try{var _open=new URLSearchParams(location.search).get("open");
 if(_open&&/^[a-z]+$/.test(_open))openApp(_open);
 else if(window.google&&google.script&&google.script.url)
  google.script.url.getLocation(function(l){
   var o=l&&l.parameter&&l.parameter.open;
   if(o&&/^[a-z]+$/.test(o))openApp(o)});}catch(e){}
window.addEventListener("popstate",function(e){
 var a=e.state&&e.state.app;
 if(a){openApp(a,true)}else{home()}
});
window.__appBack=function(){
 var f=document.getElementById("frame");
 if(f&&f.style.display!=="none"&&f.style.display!==""){home();return true}
 return false
};
function home(){document.getElementById("frame").style.display="none";document.getElementById("frame").srcdoc="";
 document.getElementById("bar").style.display="none";document.getElementById("home").style.display="block"}

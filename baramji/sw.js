// برامجي — الفتح ما يستناش الشبكة أبدًا: أي نسخة محفوظة تفتح فورًا،
// والتحديث في الخلفية. الكاش القديم ما بيتمسحش عشان يفضل بديل جاهز.
const C='baramji-v51',Q='noor-quran-v2',A=['./','./index.html','./manifest.webmanifest','./icon.svg','./icon-daftar.svg','./icon-router.svg','./router.html','./icon-scanner.svg','./scanner.html','./icon-calendar.svg','./calendar.html','./holidays-eg.json','./auth.js','./icon-messages.svg','./messages.html','./daftar.html','./comm.html','./icon-mushaf.svg','./mushaf.html','./icon-matches.svg','./matches.html','./icon-calculator.svg','./calculator.html','./icon-downloader.svg','./downloader.html','./icon-pdf.svg','./pdf.html'];
self.addEventListener('install',e=>e.waitUntil(
  Promise.all([caches.open(C).then(c=>Promise.allSettled(A.map(u=>c.add(u)))),caches.open(Q).then(c=>c.add('./mushaf.html').catch(()=>{}))]).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const url=new URL(e.request.url);
  if(url.origin!==location.origin)return;
  e.respondWith((async()=>{
    if(url.pathname.endsWith('/mushaf.html')){
      const q=await caches.open(Q);
      try{const r=await fetch(e.request);if(r&&r.ok)q.put(e.request,r.clone()).catch(()=>{});return r;}
      catch(_){const c=await q.match(e.request,{ignoreSearch:true});if(c)return c;throw _;}
    }
    const cache=await caches.open(C);
    let cached=await cache.match(e.request,{ignoreSearch:true});
    if(!cached)cached=await caches.match(e.request,{ignoreSearch:true});
    const network=fetch(e.request).then(r=>{
      if(r&&r.ok)cache.put(e.request,r.clone()).catch(()=>{});
      return r;
    }).catch(()=>null);
    const isHtml=e.request.mode==='navigate'||url.pathname.endsWith('.html');
    if(cached&&!isHtml)return cached;
    const fresh=await Promise.race([network,new Promise(res=>setTimeout(()=>res(null),2500))]);
    if(fresh)return fresh;
    if(cached)return cached;
    if(e.request.mode==='navigate'){
      const home=await caches.match('./index.html',{ignoreSearch:true});
      if(home)return home;
      return new Response('<!doctype html><html lang=ar dir=rtl><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><body style="background:#0A1626;color:#fff;font-family:sans-serif;text-align:center;padding:40px"><h2>برامجي</h2><p>النت ضعيف دلوقتي، دوس وحاول تاني</p><button onclick="location.reload()" style="background:#0FA08C;border:0;border-radius:12px;padding:14px 28px;font-size:18px;font-weight:700">افتح تاني</button>',{status:200,headers:{'Content-Type':'text/html;charset=utf-8'}});
    }
    return new Response('',{status:504});
  })());
});

// إشعارات Push: استقبال من سيرفرنا وعرضها، والدوس يفتح التطبيق.
self.addEventListener('push',e=>{
  let d={};
  try{d=e.data?e.data.json():{};}catch(_){d={body:e.data?e.data.text():''};}
  const title=d.title||'برامجي';
  e.waitUntil(self.registration.showNotification(title,{
    body:d.body||'',icon:'./icon-192.png',badge:'./icon-192.png',
    dir:'rtl',lang:'ar',tag:d.tag||'baramji',data:{url:d.url||'./'}
  }));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const url=new URL((e.notification.data&&e.notification.data.url)||'./',self.location.href).href;
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{
    for(const c of list){if(c.url.startsWith(self.registration.scope)&&'focus' in c){
      if('navigate' in c)c.navigate(url).catch(()=>{});return c.focus();}}
    return clients.openWindow(url);
  }));
});
self.addEventListener('pushsubscriptionchange',e=>{
  // المتصفح بدّل الاشتراك: نعيد الاشتراك بنفس المفتاح ونبلّغ الصفحات المفتوحة تحفظ الجديد.
  e.waitUntil(self.registration.pushManager.subscribe(e.oldSubscription?e.oldSubscription.options:{userVisibleOnly:true})
    .then(sub=>clients.matchAll({type:'window'}).then(list=>list.forEach(c=>c.postMessage({type:'push-subscription',subscription:sub.toJSON()}))))
    .catch(()=>{}));
});

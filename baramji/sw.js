// برامجي — فتح فوري من الكاش، وتحديث في الخلفية، وشغل كامل أوفلاين.
// الصفحة نفسها: كاش الأول (تفتح فورًا) مع تحديث في الخلفية،
// ولو مفيش كاش نستنى الشبكة. الخطوط تتحفظ بعد أول مرة.
const C='baramji-v23',A=['./','./index.html','./manifest.webmanifest','./icon.svg','./icon-daftar.svg','./icon-router.svg','./icon-scanner.svg','./scanner.html','./icon-team.svg','./team.html','./icon-calendar.svg','./calendar.html','./holidays-eg.json','./auth.js','./icon-messages.svg','./messages.html'];
self.addEventListener('install',e=>e.waitUntil(
  caches.open(C).then(c=>Promise.allSettled(A.map(u=>c.add(u)))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(
  caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x))))
    .then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const url=new URL(e.request.url);
  const isFont=url.hostname==='fonts.googleapis.com'||url.hostname==='fonts.gstatic.com'||url.hostname==='cdn.jsdelivr.net';
  if(url.origin!==location.origin&&!isFont)return;
  e.respondWith(caches.open(C).then(async cache=>{
    const cached=await cache.match(e.request,{ignoreSearch:url.origin===location.origin});
    const network=fetch(e.request).then(r=>{
      if(r&&(r.ok||r.type==='opaque'))cache.put(e.request,r.clone());
      return r;
    }).catch(()=>null);
    if(e.request.mode==='navigate'&&cached){
      e.waitUntil(network.catch(()=>{}));
      return cached;
    }else if(cached){
      // نرجّع الكاش فورًا ونحدّثه في الخلفية للفتحة الجاية.
      e.waitUntil(network.catch(()=>{}));
      return cached;
    }
    const fresh=await Promise.race([network,new Promise(res=>setTimeout(()=>res(null),4000))]);
    if(fresh)return fresh;
    // أوفلاين ومفيش نسخة للطلب ده: الصفحة الرئيسية بديل للتنقل.
    if(e.request.mode==='navigate'){
      const home=await cache.match('./index.html');
      if(home)return home;
    }
    return new Response('<!doctype html><html lang=ar dir=rtl><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><body style="background:#0A1626;color:#fff;font-family:sans-serif;text-align:center;padding:40px"><h2>برامجي</h2><p>النت ضعيف دلوقتي، دوس وحاول تاني</p><button onclick="location.reload()" style="background:#0FA08C;border:0;border-radius:12px;padding:14px 28px;font-size:18px;font-weight:700">افتح تاني</button>',{status:200,headers:{'Content-Type':'text/html;charset=utf-8'}});
  }));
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

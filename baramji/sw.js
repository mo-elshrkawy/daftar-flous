// برامجي — فتح فوري من الكاش، وتحديث في الخلفية، وشغل كامل أوفلاين.
// الصفحة نفسها: كاش الأول (تفتح فورًا) مع تحديث في الخلفية،
// ولو مفيش كاش نستنى الشبكة. الخطوط تتحفظ بعد أول مرة.
const C='baramji-v13',A=['./','./index.html','./manifest.webmanifest','./icon.svg','./scanner.html'];
self.addEventListener('install',e=>e.waitUntil(
  caches.open(C).then(c=>c.addAll(A)).then(()=>self.skipWaiting())));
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
    if(cached){
      // نرجّع الكاش فورًا ونحدّثه في الخلفية للفتحة الجاية.
      e.waitUntil(network.catch(()=>{}));
      return cached;
    }
    const fresh=await network;
    if(fresh)return fresh;
    // أوفلاين ومفيش نسخة للطلب ده: الصفحة الرئيسية بديل للتنقل.
    if(e.request.mode==='navigate'){
      const home=await cache.match('./index.html');
      if(home)return home;
    }
    return new Response('',{status:504,statusText:'Offline'});
  }));
});

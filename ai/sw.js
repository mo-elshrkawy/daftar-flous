// Ai — التحديث يوصل لوحده: نسخة جديدة تنزل من الشبكة على طول، والقديمة تتمسح، والصفحة المفتوحة تتجدد مرة واحدة.
const C='ai-v12',A=['./','./index.html','./manifest.webmanifest','./icon.svg'];
let hadOld=false;
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const keys=await caches.keys();
  hadOld=keys.some(k=>k.startsWith('ai-')&&k!==C);
  const cache=await caches.open(C);
  await Promise.allSettled(A.map(async u=>{
    const r=await fetch(u,{cache:'no-store'});
    if(r&&r.ok)await cache.put(u,r);
  }));
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith('ai-')&&k!==C).map(k=>caches.delete(k)));
  await self.clients.claim();
  if(hadOld){
    const wins=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    await Promise.allSettled(wins.map(w=>w.navigate(w.url)));
  }
})()));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const url=new URL(e.request.url);
  if(url.origin!==location.origin)return;
  e.respondWith((async()=>{
    const cache=await caches.open(C);
    if(e.request.mode==='navigate'){
      const network=fetch(e.request,{cache:'no-store'}).then(r=>{
        if(r&&r.ok)cache.put('./index.html',r.clone()).catch(()=>{});
        return r;
      }).catch(()=>null);
      const fresh=await Promise.race([network,new Promise(res=>setTimeout(()=>res(null),2000))]);
      if(fresh)return fresh;
      const cached=await cache.match('./index.html',{ignoreSearch:true});
      if(cached)return cached;
      const late=await network;
      if(late)return late;
      return new Response('<!doctype html><html lang=ar dir=rtl><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><body style="background:#0A1626;color:#fff;font-family:sans-serif;text-align:center;padding:40px"><h2>Ai</h2><p>النت ضعيف دلوقتي، دوس وحاول تاني</p><button onclick="location.reload()" style="background:#0FA08C;border:0;border-radius:12px;padding:14px 28px;font-size:18px;font-weight:700">افتح تاني</button>',{status:200,headers:{'Content-Type':'text/html;charset=utf-8'}});
    }
    const cached=await cache.match(e.request,{ignoreSearch:true});
    const network=fetch(e.request,{cache:'no-store'}).then(r=>{
      if(r&&r.ok)cache.put(e.request,r.clone()).catch(()=>{});
      return r;
    }).catch(()=>null);
    if(cached)return cached;
    const fresh=await network;
    return fresh||new Response('',{status:504});
  })());
});

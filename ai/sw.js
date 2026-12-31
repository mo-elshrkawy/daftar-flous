// Ai — الفتح ما يستناش الشبكة أبدًا: أي نسخة محفوظة تفتح فورًا، والتحديث في الخلفية.
const C='ai-v10',A=['./','./index.html','./manifest.webmanifest','./icon.svg'];
self.addEventListener('install',e=>e.waitUntil(
  caches.open(C).then(c=>Promise.allSettled(A.map(u=>c.add(u)))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const url=new URL(e.request.url);
  if(url.origin!==location.origin)return;
  e.respondWith((async()=>{
    const cache=await caches.open(C);
    let cached=await cache.match(e.request,{ignoreSearch:true});
    if(!cached)cached=await caches.match(e.request,{ignoreSearch:true});
    const network=fetch(e.request).then(r=>{
      if(r&&r.ok)cache.put(e.request,r.clone()).catch(()=>{});
      return r;
    }).catch(()=>null);
    if(cached)return cached;
    const fresh=await Promise.race([network,new Promise(res=>setTimeout(()=>res(null),2500))]);
    if(fresh)return fresh;
    if(e.request.mode==='navigate'){
      const home=await caches.match('./index.html',{ignoreSearch:true});
      if(home)return home;
      return new Response('<!doctype html><html lang=ar dir=rtl><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><body style="background:#0A1626;color:#fff;font-family:sans-serif;text-align:center;padding:40px"><h2>Ai</h2><p>النت ضعيف دلوقتي، دوس وحاول تاني</p><button onclick="location.reload()" style="background:#0FA08C;border:0;border-radius:12px;padding:14px 28px;font-size:18px;font-weight:700">افتح تاني</button>',{status:200,headers:{'Content-Type':'text/html;charset=utf-8'}});
    }
    return new Response('',{status:504});
  })());
});

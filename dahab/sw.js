// الدهب والعملة — الصفحة من الشبكة الأول بحد ثانيتين عشان التحديث يوصل،
// والمحفوظة بديل لو النت ضعيف. الكاش القديم بيتمسح عند تفعيل الجديد.
// مهم: ارفع رقم C مع كل نسخة جديدة — ده اللي بيخلّي المتصفح يلاقي سيرفس وركر جديد
// ويشغّل التحديث التلقائي عند المستخدم.
const C='dahab-v61',A=['./','./index.html','./manifest.webmanifest','./icon.svg'];
self.addEventListener('install',e=>e.waitUntil(
 caches.open(C).then(c=>Promise.allSettled(A.map(u=>fetch(u,{cache:'reload'}).then(r=>{if(r&&r.ok)return c.put(u,r);}))))
 .then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(
 caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('dahab-')&&k!==C).map(k=>caches.delete(k))))
 .then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const url=new URL(e.request.url);
 if(url.origin!==location.origin)return;
 e.respondWith((async()=>{
 const cache=await caches.open(C);
 if(e.request.mode==='navigate'){
  /* الصفحة نفسها: الشبكة الأول بحد ثانيتين عشان أي تحديث يوصل، والمحفوظة بديل لو النت ضعيف. */
  try{
   const r=await Promise.race([fetch(e.request,{cache:'no-cache'}),
    new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),2000))]);
   if(r&&r.ok){cache.put('./index.html',r.clone()).catch(()=>{});return r;}
   throw new Error('bad');
  }catch(_){
   const home=await cache.match('./index.html',{ignoreSearch:true});
   if(home)return home;
   return new Response(' الدهب والعملة النت ضعيف دلوقتي، افتح تاني ',{status:200,headers:{'Content-Type':'text/html;charset=utf-8'}});
  }
 }
 const cached=await cache.match(e.request,{ignoreSearch:true});
 if(cached)return cached;
 try{
 const r=await fetch(e.request);
 if(r&&r.ok)cache.put(e.request,r.clone()).catch(()=>{});
 return r;
 }catch(_){
 if(e.request.mode==='navigate'){
 const home=await caches.match('./index.html',{ignoreSearch:true});
 if(home)return home;
 return new Response(' الدهب والعملة النت ضعيف دلوقتي، دوس وحاول تاني افتح تاني ',{status:200,headers:{'Content-Type':'text/html;charset=utf-8'}});
 }
 return new Response('',{status:504});
 }
 })());
});

// إشعارات Push: استقبال من سيرفرنا وعرضها، والدوس يفتح التطبيق.
self.addEventListener('push',e=>{
 let d={};
 try{d=e.data?e.data.json():{};}catch(_){d={body:e.data?e.data.text():''};}
 const title=d.title||'الدهب والعملة';
 e.waitUntil(self.registration.showNotification(title,{
 body:d.body||'',icon:'./icon-192.png',badge:'./icon-192.png',
 dir:'rtl',lang:'ar',tag:d.tag||'dahab',data:{url:d.url||'./'}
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
 e.waitUntil(self.registration.pushManager.subscribe(e.oldSubscription?e.oldSubscription.options:{userVisibleOnly:true})
 .then(sub=>clients.matchAll({type:'window'}).then(list=>list.forEach(c=>c.postMessage({type:'push-subscription',subscription:sub.toJSON()}))))
 .catch(()=>{}));
});

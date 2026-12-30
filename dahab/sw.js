const C='dahab-v27',A=['./','./index.html','./manifest.webmanifest','./icon.svg'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>Promise.allSettled(A.map(u=>c.add(u)))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys()
  .then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x))))
  .then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{
    const x=r.clone();caches.open(C).then(c=>c.put(e.request,x));return r;
  }).catch(async()=>{const m=await caches.match(e.request);if(m)return m;if(e.request.mode==='navigate'){const h=await caches.match('./index.html');if(h)return h;}return new Response('',{status:504,statusText:'Offline'});}));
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
  // المتصفح بدّل الاشتراك: نعيد الاشتراك بنفس المفتاح ونبلّغ الصفحات المفتوحة تحفظ الجديد.
  e.waitUntil(self.registration.pushManager.subscribe(e.oldSubscription?e.oldSubscription.options:{userVisibleOnly:true})
    .then(sub=>clients.matchAll({type:'window'}).then(list=>list.forEach(c=>c.postMessage({type:'push-subscription',subscription:sub.toJSON()}))))
    .catch(()=>{}));
});

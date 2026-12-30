const C='dahab-v21',A=['./','./index.html','./manifest.webmanifest','./icon.svg',
'./widget.html','./widget-icon.svg','./widget-template.json','./widget-data.json','./widget-screenshot.svg'];
/* الويدجت: صفر استهلاك في الخلفية. مفيش timers ولا polling ولا fetch دوري؛
   البيانات بتيجي من الصفحة لما المستخدم يفتح التطبيق أو يحدّث بنفسه،
   وبتتخزن في الكاش عشان ويدجت ويندوز يعرضها من غير شبكة. */
const WC='dahab-widget-v1',WKEY='./widget-live-data.json';
const CACHE_FIRST=['/widget.html','/widget-icon.svg','/widget-template.json','/widget-data.json','/widget-screenshot.svg'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(A)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys()
  .then(k=>Promise.all(k.filter(x=>x!==C&&x!==WC).map(x=>caches.delete(x))))
  .then(()=>self.clients.claim()).then(()=>renderWidget())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  const path=new URL(e.request.url).pathname;
  if(CACHE_FIRST.some(p=>path.endsWith(p))){
    /* فتح الويدجت من الكاش فورًا، من غير أي طلب شبكة. */
    e.respondWith(caches.match(e.request,{ignoreSearch:true})
      .then(r=>r||fetch(e.request)));
    return;
  }
  e.respondWith(fetch(e.request).then(r=>{
    const x=r.clone();caches.open(C).then(c=>c.put(e.request,x));return r;
  }).catch(()=>caches.match(e.request)));
});
async function widgetPayload(){
  const cache=await caches.open(C);
  const tpl=await cache.match('./widget-template.json');
  if(!tpl)return null;
  const template=await tpl.text();
  const live=await (await caches.open(WC)).match(WKEY);
  if(live)return{template,data:await live.text()};
  const seed=await cache.match('./widget-data.json');
  return{template,data:seed?await seed.text():'{}'};
}
async function renderWidget(){
  if(!self.widgets||!self.widgets.updateByTag)return;
  try{
    const payload=await widgetPayload();
    if(payload)await self.widgets.updateByTag('dahab-widget',payload);
  }catch(e){}
}
self.addEventListener('message',e=>{
  const d=e.data;
  if(!d||d.type!=='dahab-widget-data'||!d.data)return;
  e.waitUntil(caches.open(WC)
    .then(c=>c.put(WKEY,new Response(JSON.stringify(d.data),
      {headers:{'Content-Type':'application/json'}})))
    .then(()=>renderWidget()));
});
self.addEventListener('widgetinstall',e=>e.waitUntil(renderWidget()));
self.addEventListener('widgetclick',e=>e.waitUntil(renderWidget()));

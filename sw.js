const C='glosor-v10';
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll([new Request('./',{cache:'reload'}),new Request('index.html',{cache:'reload'}),new Request('veckor/index.json',{cache:'reload'}),'manifest.webmanifest','icon-192.png'])))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;
  const fresh=e.request.mode==='navigate'||/\.(html|json|webmanifest)$|\/$/.test(new URL(e.request.url).pathname);
  const req=fresh?new Request(e.request,{cache:'no-cache'}):e.request;
  e.respondWith(fetch(req).then(r=>{const k=r.clone();caches.open(C).then(c=>c.put(e.request,k));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch(x){d={body:e.data&&e.data.text()}}
  e.waitUntil(self.registration.showNotification(d.title||'¡Buenos días!',{body:d.body||'Dagens ord väntar i appen.',icon:'icon-192.png',badge:'icon-192.png',tag:'glosor-morgon',renotify:true,data:{url:d.url||'/glosor/'}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const u=(e.notification.data&&e.notification.data.url)||'/glosor/';
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(ws=>{for(const w of ws){if('focus' in w){w.navigate&&w.navigate(u);return w.focus()}}return clients.openWindow(u)}))});

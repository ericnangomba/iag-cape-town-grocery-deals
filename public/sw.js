// Offline budget shell. Never cache catalogue data, APIs or purchase information.
const root=new URL(self.registration.scope);
const prefix='iag-shell-';
const cacheName=prefix+root.pathname+'-v1';
const paths=['manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','fonts/dm-sans-latin.woff2','fonts/plus-jakarta-sans-latin.woff2','fonts/ibm-plex-mono-400.woff2','fonts/ibm-plex-mono-500.woff2','fonts/ibm-plex-mono-600.woff2'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const response=await fetch(root,{cache:'reload'});
 if(!response.ok)throw Error('Cannot load app shell');
 const html=await response.clone().text();
 const assets=[...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m=>new URL(m[1],root)).filter(u=>u.origin===root.origin&&u.pathname.startsWith(root.pathname+'assets/'));
 if(!assets.length)throw Error('App shell is not built');
 const cache=await caches.open(cacheName);
 await cache.addAll([...paths.map(p=>new URL(p,root).href),...assets.map(a=>a.href)]);
 await cache.put(root,response);
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const names=await caches.keys();
 await Promise.all(names.filter(n=>n!==cacheName&&(n.startsWith(prefix+root.pathname+'-')||(root.pathname==='/'&&n.startsWith('ctdeals-preview-')))).map(n=>caches.delete(n)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||url.origin!==root.origin||!url.pathname.startsWith(root.pathname))return;
 if(event.request.mode==='navigate'&&[root.pathname,root.pathname+'index.html'].includes(url.pathname)){
  event.respondWith(fetch(event.request).catch(()=>caches.open(cacheName).then(c=>c.match(root)).then(r=>r||Response.error())));
 }else if(url.pathname.startsWith(root.pathname+'assets/')||paths.some(p=>url.pathname===root.pathname+p)){
  event.respondWith(caches.open(cacheName).then(c=>c.match(event.request)).then(r=>r||fetch(event.request)));
 }
});

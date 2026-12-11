/* Gestionale MOL: l'app (guscio) resta nel telefono e si apre subito anche senza rete; i dati arrivano dallo script (dietro PIN). */
const C='gm-2026-12-11j', F=['app.html','app.js','app.css','logo.png','config.js','manifest.webmanifest','index.html','Dashboard_Clienti.html','Configuratore_Preventivi_Completo.html','gest_app.js','app_mobile.css','conf_smart.css','conf_smart.js','icona-192.png','icona-512.png','icona-maskable-512.png','apple-touch-icon.png','favicon.png'];
self.addEventListener('install',e=>{ e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>(x.startsWith('gest-')||x.startsWith('gm-'))&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())); });
self.addEventListener('fetch',e=>{ const u=new URL(e.request.url); if(e.request.method!=='GET'||u.origin!==location.origin) return;
  e.respondWith(caches.open(C).then(async c=>{ const hit=await c.match(e.request,{ignoreSearch:true});
    const rete=fetch(e.request).then(r=>{ if(r.ok) c.put(e.request,r.clone()); return r; }).catch(()=>null);
    return hit||(await rete)||(e.request.mode==='navigate'?c.match('app.html'):Response.error()); })); });

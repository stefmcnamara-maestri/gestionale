/* App Gestionale (Dashboard + Preventivatore) sul telefono · Maestri Ombra Luce
 * - accesso con PIN (Stefano / Irene) verso lo script Gestionale.gs
 * - la cartella PLANETARIO su Google Drive diventa una "cartella" per il CRM (stessa interfaccia della cartella del PC)
 * - la pagina vera (Dashboard_Clienti.html o Configuratore_Preventivi_Completo.html) si scarica da PLANETARIO,
 *   resta salvata nel telefono e si riscarica solo quando cambia. */
(function(){
'use strict';
var API = window.GEST_API, PAGINA = window.GEST_PAGINA, TK = 'gest_tok', NM = 'gest_nome';
var $ = function(id){ return document.getElementById(id); };
function tok(){ try{ return localStorage.getItem(TK)||''; }catch(e){ return ''; } }
function msg(t){ var m=$('gsMsg'); if(m) m.textContent=t; }
function bar(p){ var b=document.querySelector('#gsBar i'); if(b) b.style.width=Math.round(p*100)+'%'; }
function errore(t){ var e=$('gsErr'); if(!e){ e=document.createElement('div'); e.id='gsErr'; document.body.appendChild(e); }
  e.style.cssText='display:block;position:fixed;left:10px;right:10px;bottom:10px;z-index:99999;background:#fdecea;color:#8a1c12;border-radius:10px;padding:12px 14px;font:13px/1.4 system-ui,sans-serif;white-space:pre-wrap;word-break:break-word';
  e.textContent=t; }

/* ---- indicatore di attività: barra in alto + avviso, così si vede che l'app sta lavorando ---- */
var ATT={n:0,t:null,txt:''};
function attStile(){ if(document.getElementById('attSt')) return; var s=document.createElement('style'); s.id='attSt';
  s.textContent='#attBar{position:fixed;left:0;right:0;top:0;height:3px;z-index:100000;overflow:hidden;pointer-events:none;opacity:0;transition:opacity .2s}#attBar.on{opacity:1}#attBar i{position:absolute;top:0;bottom:0;width:40%;background:#f39a3b;border-radius:3px;animation:attV 1.1s ease-in-out infinite}@keyframes attV{0%{left:-40%}100%{left:100%}}'
   +'#attPill{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom) + 96px);transform:translate(-50%,20px);z-index:100000;background:#1b1b1b;color:#fff;border-radius:99px;padding:10px 16px 10px 12px;font:600 14px/1.2 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;display:flex;gap:10px;align-items:center;box-shadow:0 8px 24px rgba(0,0,0,.25);opacity:0;pointer-events:none;transition:opacity .2s,transform .2s;max-width:88vw}#attPill.on{opacity:1;transform:translate(-50%,0)}#attPill b{width:18px;height:18px;border:2.5px solid rgba(255,255,255,.3);border-top-color:#f39a3b;border-radius:50%;animation:attG .8s linear infinite;flex:none}@keyframes attG{to{transform:rotate(360deg)}}';
  (document.head||document.documentElement).appendChild(s); }
function attEl(id,html){ var e=document.getElementById(id); if(!e&&document.body){ e=document.createElement('div'); e.id=id; e.innerHTML=html; document.body.appendChild(e); } return e; }
function attVia(txt,quieto){ attStile(); ATT.n++; if(!quieto){ ATT.np=(ATT.np||0)+1; ATT.txt=txt||'Carico…'; } var b=attEl('attBar','<i></i>'); if(b) b.classList.add('on');
  if(quieto) return; clearTimeout(ATT.t); ATT.t=setTimeout(function(){ if(!(ATT.np>0)) return; var p=attEl('attPill','<b></b><span></span>'); if(p){ p.querySelector('span').textContent=ATT.txt; p.classList.add('on'); } },350);
  var p0=document.getElementById('attPill'); if(p0&&p0.classList.contains('on')) p0.querySelector('span').textContent=ATT.txt; }
function attFine(quieto){ ATT.n=Math.max(0,ATT.n-1); if(!quieto) ATT.np=Math.max(0,(ATT.np||0)-1); var p=document.getElementById('attPill'); if(!(ATT.np>0)){ clearTimeout(ATT.t); if(p) p.classList.remove('on'); } if(ATT.n) return; var b=document.getElementById('attBar'); if(b) b.classList.remove('on'); }
function attAvvolgi(pr,txt,quieto){ attVia(txt,quieto); return Promise.resolve(pr).then(function(r){ attFine(quieto); return r; },function(e){ attFine(quieto); throw e; }); }

var ATT_TXT={gLeggi:'Carico i dati…',gScrivi:'Salvo…',gElimina:'Elimino…',gCartella:'Preparo la cartella…'};
function rpc(f,a){ return attAvvolgi(rpc0(f,a), ATT_TXT[f]||'Carico…', f==='gElenca'); }
/* ---------- chiamate allo script ---------- */
function rpc0(f, a){
  return fetch(API, {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body:JSON.stringify({f:f, a:a||[]}), redirect:'follow'})
    .then(function(r){ if(!r.ok) throw new Error('Server non raggiungibile ('+r.status+')'); return r.json(); }, function(){ var e=new Error('Connessione assente'); e.rete=true; throw e; })
    .then(function(j){ if(j && j.ok) return j.r; var e=new Error(j&&j.errore||'Errore dal server'); e.codice=j&&j.codice;
      if(e.codice==='login'){ try{ localStorage.removeItem(TK); }catch(_){} } throw e; });
}
window.GEST = { rpc: rpc, esci: function(){ try{ localStorage.removeItem(TK); }catch(e){} location.reload(); }, nome: function(){ try{ return localStorage.getItem(NM)||''; }catch(e){ return ''; } } };

/* ---------- PLANETARIO come cartella ---------- */
var LISTE = new Map(), CONT = new Map(), TTL = 60000;
/* copia dei file di PLANETARIO nel telefono (IndexedDB): si riscaricano solo se sul Drive sono cambiati */
var FDB=null; function fdb(){ return FDB||(FDB=db()); }
/* impronta dell'archivio senza la data generale "agg" (cambia a ogni salvataggio anche se i dati sono uguali) */
function impronta(u){ var t=new TextDecoder().decode(u).replace(/\n "agg": "[^"]*",?/, ''); return sha(new TextEncoder().encode(t)); }
function sha(u){ return crypto.subtle.digest('SHA-1', u).then(function(h){ return Array.from(new Uint8Array(h)).map(function(b){ return ('0'+b.toString(16)).slice(-2); }).join(''); }); }
var NOTI=new Map(), SALTA=null, INATTESA=new Map(), CODA=Promise.resolve(), INVIO=0;
/* salvataggi pesanti (archivio clienti e sue copie) in coda, in sottofondo: l'app non resta ferma ad aspettare il Drive */
function inCoda(p, u, dir){ var nuovo=!INATTESA.has(p); INATTESA.set(p,u); invalida(dir); if(!nuovo) return; INVIO++;
  CODA=CODA.then(function(){ var x=INATTESA.get(p); INATTESA.delete(p);
    var prova=function(t){ return attAvvolgi(rpc0('gScrivi',[tok(), p, byteAb64(x), {b64:true}]), 'Salvo sul Drive…').then(function(){
        return fdb().then(function(d){ scrivi(d,'f:'+p,{m:null, s:x.length, mine:true, wt:Date.now(), t:'application/json', buf:x.buffer.slice(x.byteOffset, x.byteOffset+x.byteLength)}); }); },
      function(e){ if(e.codice==='login'||t>=4) { errore('Salvataggio sul Drive non riuscito ('+p+'): '+(e.message||e)+'\nI dati restano nel telefono e si salvano alla prossima apertura.'); return; } return new Promise(function(r){ setTimeout(r,3000*(t+1)); }).then(function(){ return prova(t+1); }); }); };
    return prova(0); }).then(function(){ INVIO--; invalida(dir); CONT.delete(p); }, function(){ INVIO--; }); }
function guardiaUscita(){ window.addEventListener('beforeunload', function(e){ if(INVIO>0){ e.preventDefault(); e.returnValue='Salvataggio in corso'; return 'Salvataggio in corso'; } }); }
function unisciP(a,b){ return a ? a+'/'+b : b; }
function nonTrovato(n){ var e = new Error('Non trovato: '+n); e.name='NotFoundError'; return e; }
function lista(p, fresca){ var c=LISTE.get(p); if(c && !fresca && Date.now()-c.t<TTL) return c.pr;
  var pr = rpc('gElenca',[tok(), p]).catch(function(e){ LISTE.delete(p); if(e.codice==='nontrovato') throw nonTrovato(p); throw e; });
  LISTE.set(p,{t:Date.now(), pr:pr}); return pr; }
function invalida(p){ LISTE.delete(p); }
function b64aByte(s){ var b=atob(s), u=new Uint8Array(b.length); for(var i=0;i<b.length;i++) u[i]=b.charCodeAt(i); return u; }
function byteAb64(u){ var s='', k=0x8000; for(var i=0;i<u.length;i+=k) s+=String.fromCharCode.apply(null, u.subarray(i,i+k)); return btoa(s); }
async function leggiTutto(p){ var x=await rpc('gLeggi',[tok(), p, 0]), parti=[b64aByte(x.b64)];
  for(var i=1;i<x.tot;i++){ var y=await rpc('gLeggi',[tok(), p, i]); parti.push(b64aByte(y.b64)); } return {parti:parti, t:x.t, m:x.m}; }

function RFile(dir, nome){ this.kind='file'; this.name=nome; this._d=dir; this._p=unisciP(dir,nome); }
RFile.prototype.queryPermission = RFile.prototype.requestPermission = function(){ return Promise.resolve('granted'); };
RFile.prototype.isSameEntry = function(o){ return Promise.resolve(!!o && o._p===this._p); };
RFile.prototype.getFile = async function(){
  if(INATTESA.has(this._p)) return new File([INATTESA.get(this._p)], this.name, {type:'application/json', lastModified:Date.now()});
  var L = await lista(this._d), e = L.find(function(x){ return x.k==='f' && x.n===this.name; }, this); if(!e) throw nonTrovato(this.name);
  var c = CONT.get(this._p);
  if(!c || c.m!==e.m){ var d=await fdb(), pc=await leggi(d,'f:'+this._p);
    if(pc && pc.buf && (pc.m===e.m && pc.s===e.s || pc.mine && pc.s===e.s && e.m>=pc.wt-180000)){ c={m:e.m, parti:[pc.buf], t:pc.t};
      if(pc.m!==e.m){ pc.m=e.m; pc.mine=false; scrivi(d,'f:'+this._p,pc); } }
    else { var r=await leggiTutto(this._p); c={m:e.m, parti:r.parti, t:r.t};
      if(e.s < 25e6){ var ab=await new Blob(r.parti).arrayBuffer(); scrivi(d,'f:'+this._p,{m:e.m, s:e.s, t:r.t, buf:ab}); } }
    if(e.s < 25e6) CONT.set(this._p,c); }
  if(/(^|\/)DATI\/crm\.json$/.test(this._p)){ try{ NOTI.set(this._p, await impronta(new Uint8Array(await new Blob(c.parti).arrayBuffer()))); }catch(_){} }
  return new File(c.parti, this.name, {type:c.t||'', lastModified:e.m});
};
RFile.prototype.createWritable = async function(){ var self=this, pezzi=[];
  return { write: async function(d){ /* un Blob/File ha anch'esso .type ('application/pdf'): non va scambiato per un comando, altrimenti il PDF esce vuoto (0 byte) */
      var dati = function(x){ return typeof x==='string' || x instanceof Blob || x instanceof ArrayBuffer || ArrayBuffer.isView(x); };
      if(d && !dati(d) && typeof d==='object'){ if(d.type==='write') d=d.data; else return; } if(d==null) return; pezzi.push(d); },
    seek: async function(){}, truncate: async function(n){ if(!n) pezzi=[]; }, abort: async function(){ pezzi=[]; },
    close: async function(){ var b = new Blob(pezzi), u = new Uint8Array(await b.arrayBuffer()); if(!u.length && /\.pdf$/i.test(self._p)) throw new Error('PDF vuoto: non salvato');
      var crm=/(^|\/)DATI\/crm\.json$/.test(self._p), bk=/(^|\/)DATI\/backup\/crm_[^\/]*\.json$/.test(self._p);
      if(crm||bk){ var h=null; try{ h=await impronta(u); }catch(_){}
        if(crm){ if(h && NOTI.get(self._p)===h){ SALTA=h; return; } /* uguale a quello sul Drive: non lo rimando */
          if(h) NOTI.set(self._p,h); SALTA=null; CONT.delete(self._p); inCoda(self._p,u,self._d); return; }
        if(h && h===SALTA) return; inCoda(self._p,u,self._d); return; }
      await rpc('gScrivi',[tok(), self._p, byteAb64(u), {b64:true}]); CONT.delete(self._p); invalida(self._d); } };
};
function RDir(p, nome){ this.kind='directory'; this.name=nome; this._p=p; }
RDir.prototype.queryPermission = RDir.prototype.requestPermission = function(){ return Promise.resolve('granted'); };
RDir.prototype.isSameEntry = function(o){ return Promise.resolve(!!o && o._p===this._p && o.kind==='directory'); };
RDir.prototype.getDirectoryHandle = async function(n, o){ var L=await lista(this._p), p=unisciP(this._p,n);
  if(!L.some(function(x){ return x.k==='d' && x.n===n; })){ if(!(o&&o.create)) throw nonTrovato(n); await rpc('gCartella',[tok(), p]); invalida(this._p); }
  return new RDir(p, n); };
RDir.prototype.getFileHandle = async function(n, o){ var L=await lista(this._p);
  if(!L.some(function(x){ return x.k==='f' && x.n===n; }) && !(o&&o.create)) throw nonTrovato(n); return new RFile(this._p, n); };
RDir.prototype.removeEntry = async function(n){ await rpc('gElimina',[tok(), unisciP(this._p,n)]); invalida(this._p); LISTE.delete(unisciP(this._p,n)); CONT.delete(unisciP(this._p,n)); };
RDir.prototype.resolve = async function(h){ return h && h._p && h._p.indexOf(this._p)===0 ? h._p.slice(this._p.length).split('/').filter(Boolean) : null; };
RDir.prototype.entries = async function*(){ var L=await lista(this._p); for(var i=0;i<L.length;i++){ var x=L[i]; yield [x.n, x.k==='d' ? new RDir(unisciP(this._p,x.n), x.n) : new RFile(this._p, x.n)]; } };
RDir.prototype.values = async function*(){ for await (var e of this.entries()) yield e[1]; };
RDir.prototype.keys = async function*(){ for await (var e of this.entries()) yield e[0]; };
RDir.prototype[Symbol.asyncIterator] = RDir.prototype.entries;
window.CARTELLA_REMOTA = new RDir('', 'PLANETARIO');

/* ---------- memoria delle pagine nel telefono ---------- */
function db(){ return new Promise(function(ok){ try{ var r=indexedDB.open('gest_pagine',1); r.onupgradeneeded=function(){ r.result.createObjectStore('p'); }; r.onsuccess=function(){ ok(r.result); }; r.onerror=function(){ ok(null); }; }catch(e){ ok(null); } }); }
function leggi(d,k){ return new Promise(function(ok){ if(!d) return ok(null); try{ var q=d.transaction('p').objectStore('p').get(k); q.onsuccess=function(){ ok(q.result||null); }; q.onerror=function(){ ok(null); }; }catch(e){ ok(null); } }); }
function scrivi(d,k,v){ try{ d && d.transaction('p','readwrite').objectStore('p').put(v,k); }catch(e){} }

/* ---------- accesso con PIN ---------- */
function login(){ return new Promise(function(ok){
  var b=$('gsBoot'); b.innerHTML='<img src="'+window.GEST_LOGO+'" alt="Maestri Ombra Luce" class="gsLogo"><b class="gsTit">GESTIONALE</b>'+
    '<form id="gsF" class="gsCard"><h2>Accesso</h2><label>Chi sei<select id="gsU"><option value="stefano">Stefano</option><option value="irene">Irene</option></select></label>'+
    '<label>PIN<input id="gsP" type="password" inputmode="numeric" autocomplete="current-password" required></label><button>Entra</button><p id="gsE" role="alert"></p></form>';
  try{ var u=localStorage.getItem('gest_ultimo'); if(u) $('gsU').value=u; }catch(e){}
  $('gsP').focus();
  $('gsF').onsubmit=function(ev){ ev.preventDefault(); var bt=this.querySelector('button'); bt.disabled=true; bt.textContent='Controllo…'; $('gsE').textContent='';
    rpc('gLogin',[$('gsU').value, $('gsP').value]).then(function(r){ try{ localStorage.setItem(TK,r.token); localStorage.setItem(NM,r.nome); localStorage.setItem('gest_ultimo',$('gsU').value); }catch(e){}
      b.innerHTML='<img src="'+window.GEST_LOGO+'" alt="" class="gsLogo"><div id="gsBar"><i></i></div><div id="gsMsg">Ciao '+r.nome+'…</div>'; ok(); })
    .catch(function(e){ $('gsE').textContent=e.message; bt.disabled=false; bt.textContent='Entra'; $('gsP').select(); }); };
}); }

/* ---------- avvio: scarico (o riprendo) la pagina e la apro ---------- */
async function avvia(){
  if(!API){ errore('Manca l’indirizzo dello script Gestionale (config.js)'); return; }
  if(!tok()) await login();
  var d=await db(), c=await leggi(d,PAGINA), R=null;
  if(!c){ c=await dallApp(PAGINA); }
  if(c && navigator.onLine!==false){ /* copia già nel telefono: apro subito, il controllo delle novità va in sottofondo */
    var pr=rpc('gElenca',[tok(), '']); pr.catch(function(){});
    LISTE.set('',{t:Date.now(), pr:pr});
    pr.then(function(R2){ precarica(); var vf2=verFn(R2); if(c.v===vf2(PAGINA) && (c.deps||[]).every(function(n){ return c.dv[n]===vf2(n); })) return;
      if(c.s0 && vf2(PAGINA).split('-')[1]===String(c.s0) && (c.deps||[]).every(function(n){ return vf2(n)==='manca'; })){ c.v=vf2(PAGINA); c.dv={}; (c.deps||[]).forEach(function(n){ c.dv[n]='manca'; }); delete c.s0; scrivi(d,PAGINA,c); return; }
      setTimeout(function(){ scaricaPagina(R2,false).then(function(rec){ scrivi(d,PAGINA,rec); avvisoAgg(); }).catch(function(){}); }, 6000); },
      function(e){ if(e.codice==='login'){ try{ localStorage.removeItem(TK); }catch(_){} location.reload(); } });
    apri(c.h); return; }
  try{ R = await rpc('gElenca',[tok(), '']); }
  catch(e){ if(e.codice==='login'){ await login(); return avvia(); }
    if(!c) throw e; msg('Senza connessione: uso la copia salvata'); }
  /* versione = pagina + script che la pagina carica dalla cartella (es. Catalogo_ordini.js) */
  LISTE.set('',{t:Date.now(), pr:Promise.resolve(R)}); precarica();
  var vf=verFn(R), html;
  if(!R || (c && c.v===vf(PAGINA) && (c.deps||[]).every(function(n){ return c.dv[n]===vf(n); }))){ html=c.h; }
  else { var rec=await scaricaPagina(R,true); scrivi(d,PAGINA,rec); html=rec.h; }
  apri(html);
}
function verFn(R){ return function(n){ var x=R&&R.find(function(y){ return y.k==='f' && y.n===n; }); return x ? x.m+'-'+x.s : 'manca'; }; }
/* intanto che la pagina si apre, chiedo già al Drive gli elenchi che servono all'archivio */
function precarica(){ ['DATI','DATI/rilievi_esterni','DATI/backup'].forEach(function(p){ lista(p).catch(function(){}); }); }
/* pagina già pronta dentro l'app Android (prima installazione) */
async function dallApp(n){ if(!/MOLAndroid/.test(navigator.userAgent)) return null;
  try{ var m=await fetch('__apk/'+n+'.json'); if(!m.ok) return null; var meta=await m.json(); var r=await fetch('__apk/'+n); if(!r.ok) return null;
    return {v:'apk', s0:meta.s, h:await r.text(), deps:meta.deps||[], dv:{}}; }catch(e){ return null; } }
async function scaricaPagina(R, avanti){ var vf=verFn(R), html, deps;
    if(vf(PAGINA)==='manca') throw new Error('In PLANETARIO non trovo '+PAGINA);
    var lg=avanti?rpc:rpc0;
    if(avanti){ msg('Scarico l’app (solo la prima volta)…'); bar(.03); }
    var x=await lg('gLeggi',[tok(), PAGINA, 0]), parti=[b64aByte(x.b64)]; if(avanti) bar(1/x.tot);
    for(var i=1;i<x.tot;i++){ var y=await lg('gLeggi',[tok(), PAGINA, i]); parti.push(b64aByte(y.b64)); if(avanti) bar((i+1)/x.tot); }
    html = await new Blob(parti).text();
    deps=[]; html.replace(/<script src="([\w.-]+\.js)"><\/script>/g, function(m,n){ if(deps.indexOf(n)<0) deps.push(n); return m; });
    var dv={}, testi={};
    for(var k=0;k<deps.length;k++){ var n=deps[k]; dv[n]=vf(n); if(dv[n]==='manca'){ testi[n]=''; continue; } if(avanti) msg('Scarico '+n+'…');
      var z=await lg('gLeggi',[tok(), n, 0]), pz=[b64aByte(z.b64)]; for(var j=1;j<z.tot;j++){ var w=await lg('gLeggi',[tok(), n, j]); pz.push(b64aByte(w.b64)); }
      testi[n]=await new Blob(pz).text(); }
    html = html.replace(/<script src="([\w.-]+\.js)"><\/script>/g, function(m,n){ return n in testi ? '<script>'+testi[n].replace(/<\/script/gi,'<\\/script')+'<\/script>' : m; });
    return {v:vf(PAGINA), h:html, deps:deps, dv:dv}; }
function avvisoAgg(){ try{ var t=document.createElement('div'); t.textContent='✓ Aggiornamento scaricato: sarà attivo alla prossima apertura';
  t.style.cssText='position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom) + 150px);z-index:100001;background:#1b1b1b;color:#fff;border-radius:99px;padding:10px 16px;font:600 13px system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.25)';
  document.body.appendChild(t); setTimeout(function(){ t.remove(); },5000); }catch(e){} }
function apri(html){
  msg('Avvio…');
  /* dentro l'app: segno la modalità e il nome di chi usa il telefono, prima di tutti gli script della pagina */
  var pre = '<script>window.MODO_APP=true;window.CRM_OPERATORE_APP='+JSON.stringify(GEST.nome())+';<\/script><link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#ffffff"><link rel="apple-touch-icon" href="apple-touch-icon.png"><link rel="stylesheet" href="app_mobile.css">';
  if(/Configuratore/.test(PAGINA)) pre += '<link rel="stylesheet" href="conf_smart.css"><script src="conf_smart.js"><\/script>';
  html = html.replace(/<head([^>]*)>/i, function(m){ return m+pre; });
  document.open(); document.write(html); document.close();
  dopo();
}
/* invito a installare l'app (solo se aperta nel browser) */
window.addEventListener('beforeinstallprompt', function(e){ e.preventDefault(); window.__bip=e; if(window.__mostraInst) window.__mostraInst(); });
function installa(){ if(matchMedia('(display-mode: standalone)').matches || navigator.standalone || /MOLAndroid/.test(navigator.userAgent)) return;
  try{ if(sessionStorage.getItem('gestInstNo')) return; }catch(e){}
  var mostra=function(){ var o=document.getElementById('gestInst'); if(o) o.remove(); var d=document.createElement('div'); d.id='gestInst';
    d.style.cssText='position:fixed;left:10px;right:10px;bottom:calc(10px + env(safe-area-inset-bottom));z-index:99990;background:#1b1b1b;color:#fff;border-radius:14px;padding:12px 14px;display:flex;gap:12px;align-items:center;font:14px/1.35 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25)';
    d.innerHTML='<img src="icona-192.png" alt="" style="width:40px;height:40px;border-radius:10px;background:#fff;flex:none"><div style="flex:1"><b>Installa l’app Gestionale</b><br><span style="opacity:.8">'+(window.__bip?'Avrai l’icona sul telefono e si aprirà a schermo intero.':'Dal menu ⋮ di Chrome scegli <b>Installa app</b> (o <b>Aggiungi a schermata Home</b> → Installa).')+'</span></div>'+
      (window.__bip?'<button id="gestInstSi" style="background:#f39a3b;color:#1b1b1b;border:0;border-radius:10px;padding:10px 14px;font-weight:700;font-size:15px">Installa</button>':'')+'<button id="gestInstX" aria-label="Chiudi" style="background:none;border:0;color:#fff;font-size:22px;padding:4px 6px">×</button>';
    document.body.appendChild(d);
    d.querySelector('#gestInstX').onclick=function(){ d.remove(); try{ sessionStorage.setItem('gestInstNo','1'); }catch(e){} };
    var si=d.querySelector('#gestInstSi'); if(si) si.onclick=function(){ var e=window.__bip; window.__bip=null; e.prompt(); e.userChoice.then(function(){ d.remove(); }); }; };
  window.__mostraInst=mostra;
  window.addEventListener('beforeinstallprompt', function(e){ e.preventDefault(); window.__bip=e; mostra(); });
  window.addEventListener('appinstalled', function(){ var o=document.getElementById('gestInst'); if(o) o.remove(); });
  setTimeout(mostra, window.__bip?500:5000); }
/* link interni (dashboard ⇄ preventivatore) nella stessa finestra dell'app */
function dopo(){
  installa(); guardiaUscita(); try{ window.MOLAndroid&&MOLAndroid.pagina&&MOLAndroid.pagina(); }catch(e){}
  var interna=function(u){ try{ var x=new URL(u, location.href); return x.origin===location.origin && /\.html$/i.test(x.pathname) ? x : null; }catch(e){ return null; } };
  document.addEventListener('click', function(ev){ var a=ev.target.closest && ev.target.closest('a[target="_blank"]'); if(!a) return; var x=interna(a.getAttribute('href')); if(x){ ev.preventDefault(); location.href=x.href; } }, true);
  var wo=window.open; window.open=function(u,t,f){ var x=u && interna(u); if(x){ location.href=x.href; return window; } return wo.apply(window, arguments); };
}
avvia().catch(function(e){ msg(''); errore('Errore: '+(e.message||e)+'\nRiprova tra poco; se continua, manda una foto a Claude.'); });
})();

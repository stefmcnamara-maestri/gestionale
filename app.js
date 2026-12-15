/* Gestionale MOL · app per telefono (Stefano e Irene)
 * Leggera: all'apertura mostra subito l'ultima copia salvata nel telefono, poi si aggiorna dallo script Gestionale.gs.
 * Clienti e preventivi (contatti, fasi, note, PDF); i preventivi nuovi si fanno nel configuratore. */
(function(){
'use strict';
var API=window.GEST_API, TK='gest_tok', NM='gest_nome', DK='gm_dati', QK='gm_coda';
var FASI=[['richiesta','Richiesta ricevuta'],['preparato','Preventivo preparato'],['inviato','Preventivo inviato'],['accettato','Preventivo accettato'],['rilievo','Sopralluogo – rilievo esecutivo'],['acconto','Acconto pagato'],['ordine','Ordine al fornitore'],['conferma','Conferma d’ordine fornitore'],['merce','Merce arrivata'],['montprog','Montaggio programmato'],['montato','Montaggio eseguito'],['saldo','Saldo pagato'],['assistenza','Assistenza post-vendita']];
var FI={}; FASI.forEach(function(f,i){ FI[f[0]]=i; });
var $app=document.getElementById('app');
var ls={ get:function(k){ try{ return JSON.parse(localStorage.getItem(k)||'null'); }catch(e){ return null; } }, set:function(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} } };
var tok=function(){ try{ return localStorage.getItem(TK)||''; }catch(e){ return ''; } }, nome=function(){ try{ return localStorage.getItem(NM)||''; }catch(e){ return ''; } };
var esc=function(t){ return String(t==null?'':t).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); };
var eur=function(v){ return (+v||0).toLocaleString('it-IT',{style:'currency',currency:'EUR',maximumFractionDigits:0}); };
var dIt=function(d){ if(!d) return ''; var x=new Date(String(d).length<=10?d+'T12:00:00':d); return isNaN(x)?'':x.toLocaleDateString('it-IT',{day:'numeric',month:'short',year:'numeric'}); };
var dBreve=function(d){ var x=new Date(String(d).length<=10?d+'T12:00:00':d); if(isNaN(x)) return ''; var g=Math.round((Date.now()-x)/864e5); return g<=0?'oggi':g===1?'ieri':g<7?g+' giorni fa':g<60?Math.round(g/7)+' sett. fa':dIt(d); };
var ini=function(n){ return String(n||'?').replace(/[^A-Za-zÀ-ÿ0-9 ]/g,' ').split(/\s+/).filter(Boolean).slice(0,2).map(function(w){ return w[0].toUpperCase(); }).join('')||'?'; };
var COL=['#f39a3b','#2f7d6d','#1d4f91','#8a4baf','#c0392b','#3d6b2a','#b7791f','#4a5568'];
var colore=function(s){ var h=0; String(s).split('').forEach(function(c){ h=(h*31+c.charCodeAt(0))>>>0; }); return COL[h%COL.length]; };
var av=function(n,cls){ return '<span class="av '+(cls||'')+'" style="background:'+colore(n)+'">'+esc(ini(n))+'</span>'; };
function toast(t,bad){ var o=document.querySelector('.toast'); if(o) o.remove(); var d=document.createElement('div'); d.className='toast'+(bad?' bad':''); d.textContent=t; document.body.appendChild(d); setTimeout(function(){ d.remove(); },3200); }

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

var ATT_TXT={gClienti:'Aggiorno clienti e preventivi…',gModifica:'Salvo…',gLeggi:'Scarico il PDF…',gLogin:'Controllo il PIN…'};
function rpc(f,a,ms){ return attAvvolgi(rpc0(f,a,ms), ATT_TXT[f]||'Carico…', f==='gClienti'&&!!D); }
/* ---------------- script ---------------- */
function rpc0(f,a,ms){ var ctl=('AbortController' in window)?new AbortController():null, tm=ctl&&ms?setTimeout(function(){ ctl.abort(); },ms):null;
  return fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({f:f,a:a||[]}),redirect:'follow',signal:ctl?ctl.signal:undefined})
    .then(function(r){ clearTimeout(tm); if(!r.ok) throw new Error('Server non raggiungibile ('+r.status+')'); return r.json(); }, function(){ clearTimeout(tm); var e=new Error('Connessione assente'); e.rete=true; throw e; })
    .then(function(j){ if(j&&j.ok) return j.r; var e=new Error(j&&j.errore||'Errore dal server'); e.codice=j&&j.codice; if(e.codice==='login'){ try{ localStorage.removeItem(TK); }catch(_){} } throw e; }); }

/* ---------------- dati ---------------- */
var D=ls.get(DK)||null, carico=false, online=navigator.onLine!==false;
function cliente(id){ return D&&D.clienti.find(function(c){ return c.id===id; }); }
function fIdx(p){ var i=-1; (p.fasi||[]).forEach(function(f){ if(f.fatto && FI[f.k]>i) i=FI[f.k]; }); return i; }
function stato(p){ var i=fIdx(p);
  if(p.perso) return {t:'Perso',c:'perso',g:'persi'};
  if(p.sospeso && i<3) return {t:'Sospeso',c:'sosp',g:'aperti'};
  if(i>=11) return {t:i>=12?'Assistenza':'Saldato',c:'f3',g:'chiusi'};
  if(i>=4) return {t:FASI[i][1],c:'f4',g:'lavoro'};
  if(i===3) return {t:'Accettato',c:'f3',g:'lavoro'};
  if(i===2) return {t:'Inviato',c:'f2',g:'aperti'};
  return {t:i===1?'Da inviare':'Richiesta',c:'f1',g:'aperti'}; }
function dataFase(p,k){ var f=(p.fasi||[]).find(function(x){ return x.k===k&&x.fatto; }); return f&&f.data||''; }
function tuttiPrev(){ var L=[]; (D&&D.clienti||[]).forEach(function(c){ (c.preventivi||[]).forEach(function(p){ L.push({c:c,p:p}); }); }); return L; }
function daRicontattare(x){ var p=x.p; if(p.perso||fIdx(p)!==2) return false; var d=dataFase(p,'inviato')||p.data; return d && (Date.now()-new Date(d))/864e5>=7; }
function ultimaAtt(c){ return [c.agg].concat((c.preventivi||[]).map(function(p){ return p.agg; })).filter(Boolean).sort().pop()||c.creato||''; }

async function aggiorna(silenzioso){ if(carico||!tok()) return; carico=true; segnaStato();
  try{ var r=await rpc('gClienti',[tok()],40000); r.t=Date.now(); r.incarichi=(D&&D.incarichi)||[]; D=r; ls.set(DK,D); online=true; await svuota(); caricaInc(); svuotaInc(); if(!silenzioso) toast('✓ Aggiornato'); }
  catch(e){ if(e.codice==='login'){ carico=false; return login(); } online=!e.rete; if(!silenzioso || !D) toast(e.rete?'Senza rete: vedi l’ultima copia salvata':e.message,true); }
  carico=false; segnaStato(); ridisegna(); }
function segnaStato(){ var o=document.querySelector('.stato'); var q=(ls.get(QK)||[]).length+(ls.get(IQK)||[]).length, t=carico?'Aggiorno…':!online?'Offline'+(q?' · '+q+' da inviare':''):q?q+' modifiche da inviare':'';
  if(!t){ if(o) o.remove(); return; } if(!o){ o=document.createElement('div'); o.className='stato'; document.body.appendChild(o); } o.textContent=t; }

/* modifiche: subito sul telefono, poi allo script (anche più tardi, se manca la rete) */
function applica(c,op){ var ora=new Date().toISOString(), p=op.pid&&(c.preventivi||[]).find(function(x){ return x.id===op.pid; }); c.storico=c.storico||[];
  if(op.t==='nota') c.storico.push({id:'loc'+Date.now(),data:ora,tipo:'nota',testo:op.testo+' ('+nome()+', dal telefono)'});
  if(op.t==='fase'&&p){ p.fasi=p.fasi||[]; var f=p.fasi.find(function(x){ return x.k===op.k; }); if(!f){ f={k:op.k}; p.fasi.push(f); } f.fatto=!!op.fatto; if(f.fatto) f.data=f.data||ora; c.storico.push({id:'loc'+Date.now(),data:ora,tipo:'fase',testo:(op.fatto?'Fase completata: ':'Fase riaperta: ')+FASI[FI[op.k]][1]+' – preventivo '+(p.numero||'')}); }
  if(op.t==='perso'&&p){ p.perso=!!op.val; c.storico.push({id:'loc'+Date.now(),data:ora,tipo:'fase',testo:(op.val?'Preventivo perso: ':'Preventivo riaperto: ')+(p.numero||'')+(op.motivo?' · '+op.motivo:'')}); }
  if(op.t==='contatti'){ ['tel','email','indirizzo','cantiere'].forEach(function(k){ if(op[k]!=null) c[k]=op[k]; }); }
  if(op.t==='rilievo'&&p&&D){ D.rilievi=D.rilievi||[]; if(!D.rilievi.some(function(r){ return r.id===op.rid; })){ var nm=nomeRil(op.ril);
    D.rilievi.push({id:op.rid,c:c.id,pid:p.id,num:p.numero||'',stato:op.ril?'assegnato':'bozza',ril:nm,data:op.data||'',agg:ora});
    c.storico.push({id:'loc'+Date.now(),data:ora,tipo:'nota',testo:'Rilievo misure '+(nm?'assegnato a '+nm:'creato')+' per '+(p.numero||'')}); } }
  c.agg=ora; }
function nomeRil(id){ var R=(D&&D.rilevatori)||[]; if(id==='*') return R.map(function(x){ return x.nome; }).join(' e '); var x=R.find(function(y){ return y.id===id; }); return x?x.nome:''; }
var ST_RIL={bozza:'Da assegnare',assegnato:'Assegnato',corso:'In corso',completato:'Completato'};
function modifica(c,op){ applica(c,op); ls.set(DK,D); var Q=ls.get(QK)||[]; Q.push({id:c.id,op:op,t:Date.now()}); ls.set(QK,Q); ridisegna(); svuota().then(function(){ segnaStato(); }); }
var inviando=false;
async function svuota(){ if(inviando) return; inviando=true; var Q=ls.get(QK)||[];
  try{ while(Q.length){ var x=Q[0]; try{ var c=await rpc('gModifica',[tok(),x.id,x.op],30000); Q.shift(); ls.set(QK,Q);
        var i=D.clienti.findIndex(function(y){ return y.id===c.id; }); if(i>=0){ var rest=Q.filter(function(z){ return z.id===c.id; }); D.clienti[i]=c; rest.forEach(function(z){ applica(c,z.op); }); ls.set(DK,D); } }
      catch(e){ if(e.rete){ online=false; break; } if(e.codice==='login'){ break; } Q.shift(); ls.set(QK,Q); toast('Modifica non salvata: '+e.message,true); } } }
  finally{ inviando=false; segnaStato(); } }
window.addEventListener('online',function(){ online=true; svuota(); aggiorna(true); });
window.addEventListener('offline',function(){ online=false; segnaStato(); });
document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='visible' && D && Date.now()-(D.t||0)>120000) aggiorna(true); });

/* ---------------- navigazione ---------------- */
var tab='home', pila=[], filtroP='aperti', q='', qP='';
function vai(t){ tab=t; pila=[]; disegna('fade-in'); }
function apri(scr){ pila.push(scr); try{ history.pushState({gm:pila.length},''); }catch(e){} disegna('push-in'); }
function indietro(){ if(chiudiFoglio()) return; if(pila.length){ pila.pop(); disegna('pop-in'); } }
window.addEventListener('popstate',function(){ if(document.querySelector('.sheet-bg')){ chiudiFoglio(true); return; } if(pila.length){ pila.pop(); disegna('pop-in'); } });
var ICO={home:'<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',cli:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 4 6"/>',prev:'<path d="M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',altro:'<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'};
var svg=function(k){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+ICO[k]+'</svg>'; };
function barra(){ return '<nav class="nav">'+[['home','Home'],['cli','Clienti'],['piu','Nuovo'],['prev','Preventivi'],['altro','Altro']].map(function(x){
  return x[0]==='piu'?'<button type="button" class="piu" data-nuovo><span>＋</span>Nuovo</button>':'<button type="button" data-tab="'+x[0]+'" class="'+(tab===x[0]&&!pila.length?'on':'')+'">'+svg(x[0])+x[1]+'</button>'; }).join('')+'</nav>'; }
function disegna(anim){ var s=pila.length?pila[pila.length-1]:{t:tab}, h;
  if(s.t==='cliente') h=vCliente(s.id); else if(s.t==='cli') h=vClienti(); else if(s.t==='prev') h=vPreventivi(); else if(s.t==='altro') h=vAltro(); else if(s.t==='att') h=vAttivita(); else h=vHome();
  var y=anim?0:(document.querySelector('.scr')||{}).scrollTop||0;
  $app.innerHTML='<div class="scr '+(anim||'')+'">'+h.corpo+'</div><header class="top">'+h.testa+'</header>'+barra();
  var sc=$app.querySelector('.scr'); sc.scrollTop=y; sc.addEventListener('scroll',function(){ $app.querySelector('.top').classList.toggle('ombra',sc.scrollTop>4); },{passive:true});
  var inp=$app.querySelector('[data-q]'); if(inp&&inp.dataset.fuoco){ inp.focus(); try{ inp.setSelectionRange(inp.value.length,inp.value.length); }catch(e){} }
  segnaStato(); }
function ridisegna(){ if(!document.querySelector('.scr')) return; var a=document.activeElement, f=a&&a.matches&&a.matches('[data-q]'); disegna(''); if(f){ var i=$app.querySelector('[data-q]'); if(i){ i.focus(); try{ i.setSelectionRange(i.value.length,i.value.length); }catch(e){} } } }
var testa=function(tit,sx,dx){ return (sx||'')+'<h1>'+tit+'</h1>'+(dx||''); };
var ibAgg='<button type="button" class="ib" data-agg aria-label="Aggiorna">↻</button>';
var ibInd='<button type="button" class="ib" data-indietro aria-label="Indietro">‹</button>';

/* ---------------- schermate ---------------- */
function rigaCli(c){ var P=(c.preventivi||[]), ap=P.filter(function(p){ return stato(p).g!=='persi'; }), ult=P.slice().sort(function(a,b){ return String(b.data||'').localeCompare(String(a.data||'')); })[0], st=ult&&stato(ult);
  return '<button type="button" class="riga" data-cli="'+esc(c.id)+'">'+av(c.nome)+'<span class="rt"><b>'+esc(c.nome||'Senza nome')+'</b><small>'+esc([c.cantiere||c.indirizzo,c.tel].filter(Boolean).join(' · ')||c.codice||'')+'</small></span><span class="rd">'+(st?'<span class="pill '+st.c+'">'+esc(st.t)+'</span>':'')+'<small style="display:block;margin-top:3px">'+P.length+' prev.</small></span></button>'; }
function rigaPrev(x){ var st=stato(x.p);
  return '<button type="button" class="riga" data-prev="'+esc(x.c.id)+'|'+esc(x.p.id)+'">'+av(x.c.nome)+'<span class="rt"><b>'+esc(x.c.nome||'')+'</b><small>'+esc((x.p.numero||'')+' · '+dIt(x.p.data))+'</small></span><span class="rd"><b>'+eur(x.p.totale)+'</b><span class="pill '+st.c+'">'+esc(st.t)+'</span></span></button>'; }
function vHome(){ if(!D) return {testa:testa('Gestionale'),corpo:'<div class="spin"></div><p class="vuoto">Carico clienti e preventivi…</p>'};
  var P=tuttiPrev(), ap=P.filter(function(x){ return stato(x.p).g==='aperti'; }), ric=P.filter(daRicontattare), anno=String(new Date().getFullYear());
  var acc=P.filter(function(x){ var d=dataFase(x.p,'accettato'); return !x.p.perso && fIdx(x.p)>=3 && String(d||x.p.data).slice(0,4)===anno; }), lav=P.filter(function(x){ return stato(x.p).g==='lavoro'; });
  var rec=D.clienti.slice().sort(function(a,b){ return ultimaAtt(b).localeCompare(ultimaAtt(a)); }).slice(0,6);
  var oggi=new Date().toISOString().slice(0,10), EV=(D.eventi||[]).filter(function(e){ return String(e.inizio).slice(0,10)>=oggi; }).slice(0,5);
  var ora=new Date().getHours(), sal=ora<13?'Buongiorno':ora<18?'Buon pomeriggio':'Buonasera';
  return {testa:testa('<img class="logo" src="logo.png" alt="Maestri Ombra Luce">','',ibAgg), corpo:
    '<p style="margin:0 2px 14px;font-size:22px;font-weight:800">'+sal+(nome()?' '+esc(nome()):'')+'</p>'
    +'<div class="cerca"><span>🔎</span><input data-q="home" placeholder="Cerca cliente, telefono, numero…" value=""></div>'
    +'<div class="kpi"><button type="button" class="k ar" data-pf="aperti"><i>📝</i><b>'+ap.length+'</b><span>preventivi aperti · '+eur(ap.reduce(function(s,x){ return s+(+x.p.totale||0); },0))+'</span></button>'
    +'<button type="button" class="k ro" data-pf="ricontattare"><i>📞</i><b>'+ric.length+'</b><span>da ricontattare (inviati da 7+ gg)</span></button>'
    +'<button type="button" class="k ve" data-pf="lavoro"><i>✅</i><b>'+acc.length+'</b><span>accettati nel '+anno+' · '+eur(acc.reduce(function(s,x){ return s+(+x.p.totale||0); },0))+'</span></button>'
    +'<button type="button" class="k bl" data-pf="lavoro"><i>🛠</i><b>'+lav.length+'</b><span>lavori in corso</span></button></div>'
    +'<a class="riga" href="../rilievo-misure/v2/" style="margin:0 0 10px"><span class="av" style="background:#6b4fbb">📏</span><span class="rt"><b>Rilievi misure</b><small>Apri l\'app dei rilievi</small></span><span class="chev">›</span></a>'
    +'<button type="button" class="riga" data-aggcal style="margin:0 0 10px"><span class="av" style="background:#2f9e8f">📅</span><span class="rt"><b>Aggiungi a calendario</b><small>Montaggio, rilievo, sopralluogo o assistenza a chi vuoi</small></span><span class="chev">›</span></button>'
    +'<button type="button" class="riga" data-attiv style="margin:0 0 10px"><span class="av" style="background:#1e3a5f">👷</span><span class="rt"><b>Attività dipendenti</b><small>Cosa fa ogni installatore · cambia giorni e persone</small></span><span class="chev">›</span></button>'
    +(function(){ var S=FUR&&FUR.situazione(), t=S&&S.mancano!=null?(S.mancano<=0?'⚠ tagliando superato':S.mancano<=2000?'⚠ tagliando tra '+S.mancano.toLocaleString('it-IT')+' km':'prossimo tagliando tra '+S.mancano.toLocaleString('it-IT')+' km'):'km, tagliandi e storico interventi'; return '<button type="button" class="riga" data-furgone style="margin:0 0 10px"><span class="av" style="background:#2f6fb0">🚐</span><span class="rt"><b>Scheda furgone</b><small>'+esc(t)+'</small></span><span class="chev">›</span></button>'+'<button type="button" class="riga" data-raccolta style="margin:0 0 14px"><span class="av" style="background:#3a8f4b">♻️</span><span class="rt"><b>Raccolta differenziata</b><small>Calendario utenze non domestiche · Cerveteri</small></span><span class="chev">›</span></button>'; })()
    +(function(){ var I=incL().filter(function(x){ return statoInc(x)!=='chiuso'; }).sort(function(a,b){ return String(a.data||'9').localeCompare(String(b.data||'9')); }); return I.length?'<div class="sez"><h2>Lavori e assistenze aperte ('+I.length+')</h2></div>'+I.slice(0,5).map(function(x){ var cc=cliente(x.clienteId); return rigaInc(x).replace('<div class="r1"><b>','<div class="r1"><b>'+esc(cc?cc.nome:(x.cliente||{}).nome||'')+' · '); }).join(''):''; })()
    +(ric.length?'<div class="sez"><h2>Da ricontattare</h2><button type="button" data-pf="ricontattare">Tutti</button></div><div class="lista">'+ric.slice(0,4).map(rigaPrev).join('')+'</div>':'')
    +(EV.length?'<div class="sez"><h2>Prossimi appuntamenti</h2></div><div class="lista">'+EV.map(function(e){ var d=new Date(e.inizio); return '<div class="ev"><span class="d"><b>'+d.getDate()+'</b><span>'+d.toLocaleDateString('it-IT',{month:'short'})+'</span></span><span class="rt"><b>'+esc(e.titolo||'')+'</b><small>'+(e.tutto?'tutto il giorno':d.toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'}))+(e.luogo?' · '+esc(e.luogo):'')+'</small></span>'+(e.clienteId&&cliente(e.clienteId)?'<button type="button" class="ib" style="box-shadow:none;background:#f6f4ef" data-cli="'+esc(e.clienteId)+'">›</button>':'')+'</div>'; }).join('')+'</div>':'')
    +'<div class="sez"><h2>Clienti recenti</h2><button type="button" data-tab="cli">Tutti</button></div><div class="lista">'+rec.map(rigaCli).join('')+'</div>'
    +'<p class="ptr" style="margin-top:16px">'+(D.t?'Aggiornato '+new Date(D.t).toLocaleString('it-IT',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'')+'</p>'};
}
function filtraCli(s){ s=String(s||'').toLowerCase().trim(); if(!s) return D.clienti.slice(); var n=s.replace(/\D/g,'');
  return D.clienti.filter(function(c){ return [c.nome,c.codice,c.cantiere,c.indirizzo,c.email].concat((c.preventivi||[]).map(function(p){ return p.numero; })).join(' ').toLowerCase().indexOf(s)>=0 || (n.length>=4 && String(c.tel||'').replace(/\D/g,'').indexOf(n)>=0); }); }
function vClienti(){ if(!D) return vHome(); var L=filtraCli(q).sort(function(a,b){ return q?String(a.nome).localeCompare(String(b.nome),'it'):ultimaAtt(b).localeCompare(ultimaAtt(a)); });
  return {testa:testa('Clienti','',ibAgg), corpo:'<div class="cerca"><span>🔎</span><input data-q="cli" placeholder="Cerca nome, telefono, preventivo…" value="'+esc(q)+'"></div>'
    +(L.length?'<div class="lista">'+L.slice(0,120).map(rigaCli).join('')+'</div>'+(L.length>120?'<p class="ptr" style="margin-top:10px">… altri '+(L.length-120)+': cerca per trovarli</p>':''):'<p class="vuoto">Nessun cliente trovato.</p>')};
}
function vPreventivi(){ if(!D) return vHome(); var P=tuttiPrev(), s=qP.toLowerCase().trim();
  var G={aperti:function(x){ return stato(x.p).g==='aperti'; }, ricontattare:daRicontattare, lavoro:function(x){ return stato(x.p).g==='lavoro'; }, chiusi:function(x){ return stato(x.p).g==='chiusi'; }, persi:function(x){ return x.p.perso; }, tutti:function(){ return true; }};
  var NOMI=[['aperti','Aperti'],['ricontattare','Da ricontattare'],['lavoro','In lavorazione'],['chiusi','Chiusi'],['persi','Persi'],['tutti','Tutti']];
  var L=P.filter(G[filtroP]||G.aperti).filter(function(x){ return !s || [x.c.nome,x.p.numero,x.p.titolo].join(' ').toLowerCase().indexOf(s)>=0; }).sort(function(a,b){ return String(b.p.data||'').localeCompare(String(a.p.data||'')); });
  var tot=L.reduce(function(t,x){ return t+(+x.p.totale||0); },0);
  return {testa:testa('Preventivi','',ibAgg), corpo:'<div class="seg">'+NOMI.map(function(n){ return '<button type="button" data-pf="'+n[0]+'" class="'+(filtroP===n[0]?'on':'')+'">'+n[1]+'<b>'+P.filter(G[n[0]]).length+'</b></button>'; }).join('')+'</div>'
    +'<div class="cerca"><span>🔎</span><input data-q="prev" placeholder="Cerca cliente o numero…" value="'+esc(qP)+'"></div>'
    +(L.length?'<p class="ptr">'+L.length+' preventivi · '+eur(tot)+'</p><div class="lista">'+L.slice(0,150).map(rigaPrev).join('')+'</div>':'<p class="vuoto">Nessun preventivo in questo elenco.</p>')};
}
function telWa(t){ var n=String(t||'').replace(/\D/g,''); if(!n) return ''; if(n.indexOf('00')===0) n=n.slice(2); else if(n.length<=10 && n[0]==='3') n='39'+n; return n; }
function vCliente(id){ var c=cliente(id); if(!c) return {testa:testa('Cliente',ibInd),corpo:'<p class="vuoto">Cliente non trovato.</p>'};
  var P=(c.preventivi||[]).slice().sort(function(a,b){ return String(b.data||'').localeCompare(String(a.data||'')); }), ind=c.cantiere||c.indirizzo||'';
  var S=(c.storico||[]).slice().reverse().slice(0,25);
  return {testa:testa(esc(c.nome||'Cliente'),ibInd,'<button type="button" class="ib" data-modcli="'+esc(c.id)+'" aria-label="Modifica contatti">✏️</button>'), corpo:
    '<div class="hero">'+av(c.nome)+'<h2>'+esc(c.nome||'')+'</h2><p>'+esc([c.codice,c.origine].filter(Boolean).join(' · '))+'</p>'+(ind?'<p>📍 '+esc(ind)+'</p>':'')
    +'<div class="azioni"><a class="az '+(c.tel?'':'off')+'" href="tel:'+esc(String(c.tel||'').replace(/\s/g,''))+'"><span>📞</span>Chiama</a><a class="az '+(telWa(c.tel)?'':'off')+'" href="https://wa.me/'+telWa(c.tel)+'" target="_blank" rel="noopener"><span>💬</span>WhatsApp</a><a class="az '+(c.email?'':'off')+'" href="mailto:'+esc(c.email||'')+'"><span>✉️</span>Email</a><a class="az '+(ind?'':'off')+'" href="https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(ind)+'" target="_blank" rel="noopener"><span>🗺</span>Mappa</a></div></div>'
    +'<div class="sez"><h2>Preventivi ('+P.length+')</h2><button type="button" data-nuovoper="'+esc(c.id)+'">＋ Nuovo</button></div>'
    +(P.length?P.map(function(p){ var st=stato(p), i=fIdx(p); return '<button type="button" class="pc" data-prev="'+esc(c.id)+'|'+esc(p.id)+'"><div class="r1"><b>'+esc(p.numero||'Preventivo')+'</b><span class="pill '+st.c+'">'+esc(st.t)+'</span></div><div class="tot">'+eur(p.totale)+'</div><div class="tit">'+esc(dIt(p.data)+(p.titolo?' · '+p.titolo:''))+'</div><div class="prog"><i style="width:'+(p.perso?0:Math.max(4,(i+1)/12*100))+'%"></i></div></button>'; }).join(''):'<p class="vuoto">Ancora nessun preventivo.</p>')
    +(function(){ var I=incDi(c.id); return '<div class="sez"><h2>Lavori e assistenze ('+I.length+')</h2><button type="button" data-assnuova="'+esc(c.id)+'">＋ Assistenza</button></div>'+(I.length?I.map(rigaInc).join(''):'<p class="vuoto">Nessun lavoro o assistenza. Il lavoro da eseguire si manda dal preventivo.</p>'); })()
    +'<div class="sez"><h2>Storico</h2><button type="button" data-nota="'+esc(c.id)+'">＋ Nota</button></div>'
    +(S.length?'<div class="lista" style="padding:16px 14px 4px 18px"><ul class="tl">'+S.map(function(x){ return '<li class="'+(x.tipo==='fase'?'tlf':x.tipo==='nota'?'tln':'')+'"><small>'+esc(dBreve(x.data))+'</small><p>'+esc(x.testo||'')+'</p></li>'; }).join('')+'</ul></div>':'<p class="vuoto">Nessuna nota.</p>')};
}
function vAltro(){ return {testa:testa('Altro'), corpo:'<div class="lista">'
  +'<a class="riga" href="../rilievo-misure/v2/"><span class="av" style="background:#6b4fbb">📏</span><span class="rt"><b>Rilievi misure</b><small>Schede di rilievo, verbali, foto</small></span><span class="chev">›</span></a>'
  +'<div class="riga" style="opacity:.55"><span class="av" style="background:#8a8a8a">🛒</span><span class="rt"><b>Ecommerce</b><small>In preparazione · kit Somfy e vendite online</small></span></div>'
  +'<a class="riga" href="Configuratore_Preventivi_Completo.html"><span class="av" style="background:#f39a3b">＋</span><span class="rt"><b>Configuratore preventivi</b><small>Nuovo preventivo completo</small></span><span class="chev">›</span></a>'
  +'<a class="riga" href="Dashboard_Clienti.html?completa=1"><span class="av" style="background:#2f7d6d">▦</span><span class="rt"><b>Dashboard completa</b><small>Tutte le funzioni del PC (più pesante)</small></span><span class="chev">›</span></a>'
  +'<button type="button" class="riga" data-agg><span class="av" style="background:#1d4f91">↻</span><span class="rt"><b>Aggiorna i dati</b><small>'+(D&&D.t?'Ultimo: '+new Date(D.t).toLocaleString('it-IT'):'')+'</small></span></button>'
  +'<button type="button" class="riga" data-esci><span class="av" style="background:#b42318">⎋</span><span class="rt"><b>Esci</b><small>Accesso di '+esc(nome())+'</small></span></button></div>'
  +'<p class="ptr" style="margin-top:20px">Gestionale MOL · app '+VER+'</p>'}; }
var VER='2026-12-15a';
/* app Android: ritorno dal configuratore (che resta aperto in sottofondo) → tolgo l'avviso e aggiorno i dati */
window.MOL_RITORNO=function(){ document.querySelectorAll('.apro').forEach(function(e){ e.remove(); }); try{ aggiorna(true); }catch(e){} };

/* ---------------- fogli dal basso ---------------- */
function foglio(html){ chiudiFoglio(true); var bg=document.createElement('div'); bg.className='sheet-bg'; bg.innerHTML='<div class="sheet" role="dialog" aria-modal="true"><div class="grip"></div>'+html+'</div>'; document.body.appendChild(bg);
  try{ history.pushState({gmf:1},''); }catch(e){} bg.addEventListener('click',function(e){ if(e.target===bg) chiudiFoglio(); }); return bg; }
function chiudiFoglio(daStoria){ var bg=document.querySelector('.sheet-bg'); if(!bg) return false; var s=bg.querySelector('.sheet'); s.classList.add('via'); setTimeout(function(){ bg.remove(); },180); if(!daStoria){ try{ history.back(); }catch(e){} } return true; }
function foglioPrev(cid,pid){ var c=cliente(cid), p=c&&(c.preventivi||[]).find(function(x){ return x.id===pid; }); if(!p) return; var st=stato(p);
  var bg=foglio('<h3>'+esc(p.numero||'Preventivo')+' · '+eur(p.totale)+'</h3><p class="sub">'+esc(c.nome)+' · '+esc(dIt(p.data))+' · <span class="pill '+st.c+'">'+esc(st.t)+'</span></p>'
    +(p.titolo?'<p style="margin:0 0 12px;font-size:14px">'+esc(p.titolo)+'</p>':'')
    +((p.prodotti||[]).length?'<label class="lb">Prodotti</label>'+(p.prodotti||[]).map(function(x){ return '<div class="prod"><b>'+esc(x.titolo||'')+'</b>'+(x.sotto?'<small>'+esc(x.sotto)+'</small>':'')+'</div>'; }).join(''):'')
    +'<label class="lb">Fasi · tocca per segnare fatto / non fatto</label><div class="fasi">'+FASI.map(function(f){ var x=(p.fasi||[]).find(function(y){ return y.k===f[0]; }), on=x&&x.fatto;
      return '<button type="button" class="fase '+(on?'on':'')+'" data-fase="'+f[0]+'"><span class="ck">'+(on?'✓':'')+'</span><span class="ft">'+esc(f[1])+(on&&x.data?'<small>'+esc(dIt(x.data))+'</small>':'')+'</span></button>'; }).join('')+'</div>'
    +(function(){ var R=((D&&D.rilievi)||[]).filter(function(r){ return r.c===c.id&&r.pid===p.id; });
      return '<label class="lb">Rilievo misure</label>'+(R.length?R.map(function(r){ return '<div class="prod"><b>📐 '+esc(r.ril?r.ril:'Nessun rilevatore')+'</b><small>'+esc((ST_RIL[r.stato]||r.stato||'')+(r.data?' · 📅 '+dIt(r.data):''))+'</small></div>'; }).join(''):'')
        +'<div class="btns"><button type="button" class="btn pri" data-ril>📐 '+(R.length?'Manda un altro rilievo':'Manda al rilevatore')+'</button></div>'; })()
    +(function(){ var I=incDi(c.id,p.id); return '<label class="lb">Lavori e assistenze</label>'+I.map(function(x){ var st=ST_INC[statoInc(x)]||['','']; return '<button type="button" class="prod incr" data-incd="'+esc(x.id)+'"><b>'+(x.tipo==='assistenza'?'🔧 Assistenza':'🛠 Lavoro')+' · '+esc(st[0])+'</b><small>'+esc([x.rilevatore?x.rilevatore.nome:'nessun rilevatore', x.data?dIt(x.data)+(x.ora?' '+x.ora:''):''].filter(Boolean).join(' · '))+'</small></button>'; }).join('')
        +'<div class="btns two"><button type="button" class="btn pri" data-incl>🛠 Manda il lavoro</button><button type="button" class="btn" data-inca>🔧 Assistenza</button></div>'; })()
    +'<div class="btns two">'+(p.pdf&&c.cartella?'<button type="button" class="btn" data-pdf>📄 Apri PDF</button>':'')+'<a class="btn" href="Configuratore_Preventivi_Completo.html#cliente='+encodeURIComponent(c.id)+'&preventivo='+encodeURIComponent(p.id)+'">✏️ Modifica</a></div>'
    +'<div class="btns">'+(p.perso?'<button type="button" class="btn" data-perso="0">↺ Riapri il preventivo</button>':'<button type="button" class="btn red" data-perso="1">✕ Segna come perso</button>')+'</div>');
  bg.addEventListener('click',function(e){ var b=e.target.closest('button'); if(!b) return;
    if(b.dataset.fase){ var x=(p.fasi||[]).find(function(y){ return y.k===b.dataset.fase; }), on=!(x&&x.fatto); modifica(c,{t:'fase',pid:p.id,k:b.dataset.fase,fatto:on}); chiudiFoglio(); setTimeout(function(){ foglioPrev(cid,pid); },230); toast(on?'✓ '+FASI[FI[b.dataset.fase]][1]:'Fase riaperta'); return; }
    if(b.dataset.perso){ var val=b.dataset.perso==='1', mot=val?prompt('Perché è perso? (facoltativo)','')||'':''; if(val&&mot===null) return; modifica(c,{t:'perso',pid:p.id,val:val,motivo:mot}); chiudiFoglio(); toast(val?'Preventivo segnato come perso':'Preventivo riaperto'); return; }
    if(b.dataset.ril!==undefined){ chiudiFoglio(); setTimeout(function(){ foglioRilievo(cid,pid); },230); return; }
    if(b.dataset.incl!==undefined){ chiudiFoglio(); setTimeout(function(){ foglioInc({cid:cid,pid:pid,tipo:'lavoro'}); },230); return; }
    if(b.dataset.inca!==undefined){ chiudiFoglio(); setTimeout(function(){ foglioInc({cid:cid,pid:pid,tipo:'assistenza'}); },230); return; }
    if(b.dataset.incd){ var iid=b.dataset.incd; chiudiFoglio(); setTimeout(function(){ foglioDettInc(iid); },230); return; }
    if(b.dataset.pdf!==undefined) apriPdf('CLIENTI/'+c.cartella+'/'+p.pdf, b); }); }
/* ---------------- lavori da eseguire e assistenze (DATI/incarichi.json, tramite lo script) ----------------
   Li vede il rilevatore nell'app Rilievi (Agenda e Verbali, con il verbale già compilato). Iter: aperta → assegnata → eseguita → chiusa */
var IQK='gm_inc_coda', ST_INC={aperta:['Aperta','f1'],assegnato:['Assegnata','f2'],eseguito:['Eseguita','f3'],chiuso:['Chiusa','f4']};
function incL(){ return ((D&&D.incarichi)||[]).filter(function(x){ return !x.del; }); }
function incDi(cid,pid){ return incL().filter(function(x){ return x.clienteId===cid && (pid==null || x.prevId===pid); }).sort(function(a,b){ return String(b.agg||'').localeCompare(String(a.agg||'')); }); }
function statoInc(x){ var k=x.stato||'assegnato'; if(k==='assegnato'&&x.lavoro&&x.lavoro.stato==='completato') k='eseguito'; return k; }
async function caricaInc(){ if(!tok()) return; try{ var L=await rpc('gIncarichi',[tok()],30000); if(D){ D.incarichi=L||[]; (ls.get(IQK)||[]).forEach(applicaInc); ls.set(DK,D); ridisegna(); } }catch(e){} }
function applicaInc(op){ if(!D) return; var L=D.incarichi=D.incarichi||[], ora=new Date().toISOString(), x=L.find(function(y){ return y.id===op.id; });
  if(op.azione==='nuovo'){ if(x) return; var c=cliente(op.clienteId), p=c&&(c.preventivi||[]).find(function(y){ return y.id===op.prevId; });
    L.push({id:op.id,tipo:op.tipo,clienteId:op.clienteId,prevId:op.prevId||'',prevNum:p?p.numero||'':'',cliente:{nome:c?c.nome:'',tel:c?c.tel:'',indirizzo:c?(c.cantiere||c.indirizzo):''},prodotti:p?(p.prodotti||[]):[],
      problema:op.problema||'',data:op.data||'',ora:op.ora||'',note:op.note||'',urgenza:op.urgenza||'normale',stato:op.ril?'assegnato':(op.tipo==='assistenza'?'aperta':'assegnato'),
      rilevatore:op.ril?{id:op.ril,nome:nomeRil(op.ril)}:null,storia:[{data:ora,testo:'Creato dal telefono · in invio…'}],agg:ora}); return; }
  if(!x) return;
  if(op.azione==='assegna'){ x.rilevatore=op.ril?{id:op.ril,nome:nomeRil(op.ril)}:null; if(op.data!=null) x.data=op.data; if(op.ora!=null) x.ora=op.ora; if(op.note!=null) x.note=op.note; if(x.rilevatore&&x.stato==='aperta') x.stato='assegnato'; }
  if(op.azione==='chiudi'){ x.stato='chiuso'; x.esito=op.esito||''; }
  if(op.azione==='riapri'){ x.stato=x.rilevatore?'assegnato':'aperta'; }
  if(op.azione==='elimina'){ x.del=true; }
  x.agg=ora; }
function incOp(op){ applicaInc(op); ls.set(DK,D); var Q=ls.get(IQK)||[]; Q.push(op); ls.set(IQK,Q); ridisegna(); svuotaInc(); }
var inviandoI=false;
async function svuotaInc(){ if(inviandoI||!tok()) return; inviandoI=true; var Q=ls.get(IQK)||[];
  try{ while(Q.length){ var op=Q[0]; try{ var x=await rpc('gIncarico',[tok(),op],40000); Q.shift(); ls.set(IQK,Q);
        var L=D.incarichi=D.incarichi||[], i=L.findIndex(function(y){ return y.id===x.id; }); if(i>=0){ if(L[i].lavoro&&!x.lavoro) x.lavoro=L[i].lavoro; L[i]=x; } else L.push(x); Q.forEach(applicaInc); ls.set(DK,D); ridisegna(); }
      catch(e){ if(e.rete||e.codice==='login') break; Q.shift(); ls.set(IQK,Q); toast('Non salvato: '+e.message,true); caricaInc(); } } }
  finally{ inviandoI=false; segnaStato(); } }
function rigaInc(x){ var k=statoInc(x), st=ST_INC[k]||[k,'f1'];
  return '<button type="button" class="pc inc" data-inc="'+esc(x.id)+'"><div class="r1"><b>'+(x.tipo==='assistenza'?'🔧 Assistenza':'🛠 Lavoro')+(x.prevNum?' · '+esc(x.prevNum):'')+(x.urgenza==='alta'?' <span class="pill p">Urgente</span>':'')+'</b><span class="pill '+st[1]+'">'+esc(st[0])+'</span></div>'
    +'<div class="tit">'+esc([x.rilevatore?'👷 '+x.rilevatore.nome:'nessun rilevatore', x.data?'📅 '+dIt(x.data)+(x.ora?' '+x.ora:''):'', x.tipo==='assistenza'?(x.problema||''):((x.prodotti||[]).length+' prodotti')].filter(Boolean).join(' · '))+'</div></button>'; }
function scelteRil(sel,vuoto){ var R=(D&&D.rilevatori)||[], op=R.map(function(x){ return [x.id,'👷 '+x.nome]; }); if(R.length>1) op.push(['*','👥 '+(R.length===2?'Entrambi':'Tutti')]); if(vuoto) op.push(['','⏳ Più tardi']);
  return R.length?'<div class="rchips">'+op.map(function(o){ return '<button type="button" class="chipr'+(o[0]===sel?' on':'')+'" data-r="'+esc(o[0])+'">'+esc(o[1])+'</button>'; }).join('')+'</div>':'<p class="avviso">Non ci sono rilevatori con il PIN: aggiungili dal PC in Impostazioni › Rilevatori.</p>'; }
/* nuovo lavoro (dal preventivo), nuova assistenza (dalla scheda cliente o dal preventivo), oppure riassegna (id) */
function foglioInc(o){ var c=cliente(o.cid), x=o.id?incL().find(function(y){ return y.id===o.id; }):null; if(!c) return;
  var tipo=x?x.tipo:o.tipo, R=(D&&D.rilevatori)||[], scelta=x?(x.rilevatore?(x.rilevatore.id):''):(R.length===1?R[0].id:(tipo==='assistenza'?'':null)), urg=x?x.urgenza:'normale';
  var P=(c.preventivi||[]).filter(function(p){ return !p.perso; }), p=o.pid&&(c.preventivi||[]).find(function(y){ return y.id===o.pid; });
  var tit=x?'Manda a un rilevatore':(tipo==='assistenza'?'🔧 Nuova assistenza':'🛠 Lavoro da eseguire');
  var bg=foglio('<h3>'+tit+'</h3><p class="sub">'+esc(c.nome)+(p?' · '+esc(p.numero||''):x&&x.prevNum?' · '+esc(x.prevNum):'')+'</p>'
    +(!x&&tipo==='lavoro'&&p?'<label class="lb">Prodotti che vedrà il rilevatore (senza prezzi)</label>'+((p.prodotti||[]).length?(p.prodotti||[]).map(function(r){ return '<div class="prod"><b>'+(r.qty>1?r.qty+'× ':'')+esc(r.titolo||'')+'</b>'+(r.sotto?'<small>'+esc(r.sotto)+'</small>':'')+'</div>'; }).join(''):'<p class="avviso">Il preventivo non ha l’elenco prodotti: aprilo e salvalo una volta nel configuratore.</p>'):'')
    +(!x&&tipo==='assistenza'?'<label class="lb">Che problema c’è? *</label><textarea class="in" rows="3" data-pb placeholder="es. il motore non risponde al telecomando"></textarea>'
      +'<label class="lb">Su quale lavoro</label><select class="in" data-pv><option value="">— nessun preventivo —</option>'+P.map(function(y){ return '<option value="'+esc(y.id)+'"'+(p&&p.id===y.id?' selected':'')+'>'+esc((y.numero||'')+' · '+dIt(y.data)+(y.titolo?' · '+y.titolo.slice(0,40):''))+'</option>'; }).join('')+'</select>'
      +'<label class="lb">Urgenza</label><div class="rchips"><button type="button" class="chipr'+(urg!=='alta'?' on':'')+'" data-u="normale">Normale</button><button type="button" class="chipr'+(urg==='alta'?' on':'')+'" data-u="alta">🔴 Urgente</button></div>':'')
    +'<label class="lb">A chi lo mandi?</label>'+scelteRil(scelta,tipo==='assistenza'||!!x)
    +'<div class="two2"><div><label class="lb">Giorno</label><input class="in" type="date" data-d value="'+esc(x?x.data||'':'')+'"></div><div><label class="lb">Ora</label><input class="in" type="time" data-o value="'+esc(x?x.ora||'':'')+'"></div></div>'
    +'<label class="lb">Note per il rilevatore</label><textarea class="in" rows="2" data-n placeholder="es. citofono, materiali da portare">'+esc(x?x.note||'':'')+'</textarea>'
    +'<div class="btns"><button type="button" class="btn pri" data-ok>📤 '+(x?'Salva':tipo==='assistenza'?'Apri l’assistenza':'Manda il lavoro')+'</button></div>');
  bg.addEventListener('click',function(e){ var b=e.target.closest('[data-r]'); if(b){ scelta=b.dataset.r; bg.querySelectorAll('[data-r]').forEach(function(y){ y.classList.toggle('on',y===b); }); return; }
    var u=e.target.closest('[data-u]'); if(u){ urg=u.dataset.u; bg.querySelectorAll('[data-u]').forEach(function(y){ y.classList.toggle('on',y===u); }); } });
  bg.querySelector('[data-ok]').onclick=function(){ var d=bg.querySelector('[data-d]').value, h=bg.querySelector('[data-o]').value, n=bg.querySelector('[data-n]').value.trim();
    if(x){ incOp({azione:'assegna',id:x.id,ril:scelta||'',data:d,ora:h,note:n}); chiudiFoglio(); toast(scelta?'✓ Mandato a '+nomeRil(scelta):'✓ Salvato'); return; }
    if(tipo==='lavoro' && !scelta){ toast('Scegli a chi mandarlo',true); return; }
    var op={azione:'nuovo',id:'inc'+Date.now().toString(36),tipo:tipo,clienteId:c.id,prevId:p?p.id:'',ril:scelta||'',data:d,ora:h,note:n};
    if(tipo==='assistenza'){ op.problema=bg.querySelector('[data-pb]').value.trim(); if(!op.problema){ toast('Scrivi il problema',true); return; } op.prevId=bg.querySelector('[data-pv]').value; op.urgenza=urg; }
    incOp(op); chiudiFoglio(); toast(tipo==='assistenza'?'✓ Assistenza aperta'+(scelta?' e mandata a '+nomeRil(scelta):''):'✓ Lavoro mandato a '+nomeRil(scelta)); }; }
/* dettaglio con il suo iter */
function foglioDettInc(id){ var x=incL().find(function(y){ return y.id===id; }); if(!x) return; var c=cliente(x.clienteId)||{nome:(x.cliente||{}).nome}, k=statoInc(x);
  var passi=x.tipo==='assistenza'?['aperta','assegnato','eseguito','chiuso']:['assegnato','eseguito','chiuso'], ik=passi.indexOf(k);
  var bg=foglio('<h3>'+(x.tipo==='assistenza'?'🔧 Assistenza':'🛠 Lavoro da eseguire')+'</h3><p class="sub">'+esc(c.nome||'')+(x.prevNum?' · '+esc(x.prevNum):'')+'</p>'
    +'<div class="iter">'+passi.map(function(s,i){ return '<span class="'+(i<ik?'ok':i===ik?'on':'')+'"><i>'+(i<ik?'✓':i+1)+'</i>'+esc(ST_INC[s][0])+'</span>'; }).join('')+'</div>'
    +(x.problema?'<p class="avviso">⚠ '+esc(x.problema)+'</p>':'')
    +'<div class="prod"><b>👷 '+esc(x.rilevatore?x.rilevatore.nome:'Nessun rilevatore')+'</b><small>'+esc(x.data?dIt(x.data)+(x.ora?' alle '+x.ora:''):'Data da fissare')+'</small></div>'
    +((x.prodotti||[]).length?'<label class="lb">Prodotti</label>'+x.prodotti.map(function(r){ return '<div class="prod"><b>'+(r.qty>1?r.qty+'× ':'')+esc(r.titolo||'')+'</b>'+(r.sotto?'<small>'+esc(r.sotto)+'</small>':'')+'</div>'; }).join(''):'')
    +(x.note?'<label class="lb">Note per il rilevatore</label><p style="margin:0 0 8px;font-size:14px">'+esc(x.note)+'</p>':'')
    +(x.esito?'<label class="lb">Esito</label><p style="margin:0 0 8px;font-size:14px">'+esc(x.esito)+'</p>':'')
    +(x.lavoro&&x.lavoro.cartella?'<div class="btns"><a class="btn" href="'+esc(x.lavoro.cartella)+'" target="_blank" rel="noopener">📁 Foto e verbali del lavoro</a></div>':'')
    +'<label class="lb">Storia</label><ul class="tl" style="margin:0 0 8px 6px">'+(x.storia||[]).slice().reverse().map(function(s){ return '<li><small>'+esc(dBreve(s.data))+'</small><p>'+esc(s.testo||'')+'</p></li>'; }).join('')+'</ul>'
    +'<div class="btns two">'+(k!=='chiuso'?'<button type="button" class="btn" data-ia="assegna">👷 '+(x.rilevatore?'Cambia rilevatore / data':'Manda a un rilevatore')+'</button><button type="button" class="btn pri" data-ia="chiudi">✓ Chiudi</button>':'<button type="button" class="btn" data-ia="riapri">↺ Riapri</button>')+'</div>'
    +'<div class="btns"><button type="button" class="btn red" data-ia="elimina">🗑 Elimina</button></div>');
  bg.addEventListener('click',function(e){ var b=e.target.closest('[data-ia]'); if(!b) return; var a=b.dataset.ia;
    if(a==='assegna'){ chiudiFoglio(); setTimeout(function(){ foglioInc({cid:x.clienteId,id:x.id}); },230); return; }
    if(a==='chiudi'){ var es=prompt(x.tipo==='assistenza'?'Com’è andata? (facoltativo)':'Note di chiusura (facoltative)',''); if(es===null) return; incOp({azione:'chiudi',id:x.id,esito:es}); chiudiFoglio(); toast('✓ Chiuso'); return; }
    if(a==='riapri'){ incOp({azione:'riapri',id:x.id}); chiudiFoglio(); toast('Riaperto'); return; }
    if(a==='elimina'){ if(!confirm('Eliminare questo '+(x.tipo==='assistenza'?'intervento di assistenza':'lavoro')+'? Il rilevatore non lo vedrà più.')) return; incOp({azione:'elimina',id:x.id}); chiudiFoglio(); toast('Eliminato'); } }); }

/* assegna il rilievo esecutivo: a un rilevatore o a entrambi (lo vedono tutti e due nell'app Rilievi) */
function foglioRilievo(cid,pid){ var c=cliente(cid), p=c&&(c.preventivi||[]).find(function(x){ return x.id===pid; }); if(!p) return;
  var R=(D&&D.rilevatori)||[], scelta=R.length===1?R[0].id:'';
  var op=R.map(function(x){ return [x.id,'👷 '+x.nome]; }); if(R.length>1) op.push(['*','👥 '+(R.length===2?'Entrambi':'Tutti')+' ('+R.map(function(x){ return x.nome; }).join(' e ')+')']);
  var acc=(p.fasi||[]).some(function(f){ return f.k==='accettato'&&f.fatto; });
  var bg=foglio('<h3>📐 Rilievo misure</h3><p class="sub">'+esc(c.nome)+' · '+esc(p.numero||'')+'</p>'
    +(acc?'':'<p class="avviso">Il preventivo non risulta ancora accettato: puoi mandarlo lo stesso.</p>')
    +(R.length?'<label class="lb">A chi lo mandi?</label><div class="rchips">'+op.map(function(o){ return '<button type="button" class="chipr'+(o[0]===scelta?' on':'')+'" data-r="'+esc(o[0])+'">'+esc(o[1])+'</button>'; }).join('')+'</div>'
      :'<p class="avviso">Non ci sono rilevatori con il PIN: aggiungili dal PC in Impostazioni › Rilevatori.</p>')
    +'<label class="lb">Data del sopralluogo</label><input class="in" type="date" data-d>'
    +'<label class="lb">Note per il rilevatore</label><textarea class="in" rows="3" data-n placeholder="es. citofono, orari, cosa misurare"></textarea>'
    +'<div class="btns"><button type="button" class="btn pri" data-ok'+(R.length?'':' disabled')+'>📤 Manda il rilievo</button></div>');
  bg.addEventListener('click',function(e){ var b=e.target.closest('[data-r]'); if(!b) return; scelta=b.dataset.r; bg.querySelectorAll('[data-r]').forEach(function(x){ x.classList.toggle('on',x===b); }); });
  bg.querySelector('[data-ok]').onclick=function(){ if(!scelta){ toast('Scegli a chi mandarlo',true); return; }
    var o={t:'rilievo',pid:p.id,rid:'ril'+Date.now().toString(36),ril:scelta,data:bg.querySelector('[data-d]').value,note:bg.querySelector('[data-n]').value.trim()};
    modifica(c,o); chiudiFoglio(); toast('✓ Rilievo mandato a '+nomeRil(scelta)); }; }
async function apriPdf(path,b){ var t=b.textContent; b.disabled=true; b.textContent='⏳ Scarico…';
  try{ var x=await rpc('gLeggi',[tok(),path,0],60000), parti=[bin(x.b64)]; for(var i=1;i<x.tot;i++){ var y=await rpc('gLeggi',[tok(),path,i],60000); parti.push(bin(y.b64)); }
    var blob=new Blob(parti,{type:'application/pdf'}), nome=path.split('/').pop(); if(blob.size<200){ var ev=new Error('il file salvato è vuoto: riaprilo nel configuratore (✏️ Modifica) e salvalo di nuovo'); throw ev; } var u=URL.createObjectURL(blob), file=null; try{ file=new File([blob],nome,{type:'application/pdf'}); }catch(x){}
    var puo=!!(file&&navigator.canShare&&navigator.canShare({files:[file]}));
    var bg=foglio('<h3>📄 '+esc(nome)+'</h3><p class="sub">'+Math.max(1,Math.round(blob.size/1024))+' KB · pronto</p><div class="btns">'+(puo?'<button type="button" class="btn pri" data-sh>📤 Condividi (WhatsApp, email, Drive…)</button>':'')+'<a class="btn'+(puo?'':' pri')+'" href="'+u+'" download="'+esc(nome)+'">⬇️ Salva sul telefono</a><a class="btn" href="'+u+'" target="_blank" rel="noopener">👁 Apri</a></div>');
    var sh=bg.querySelector('[data-sh]'); if(sh) sh.onclick=function(){ navigator.share({files:[file],title:nome}).catch(function(e){ if(!e||e.name!=='AbortError') toast('Condivisione non riuscita: '+(e&&e.message||e),true); }); }; }
  catch(e){ toast(e.rete?'Serve la connessione per aprire il PDF':'PDF non disponibile: '+e.message,true); }
  b.disabled=false; b.textContent=t; }
function bin(s){ var b=atob(s), u=new Uint8Array(b.length); for(var i=0;i<b.length;i++) u[i]=b.charCodeAt(i); return u; }
function foglioNota(cid){ var c=cliente(cid); var bg=foglio('<h3>Nuova nota</h3><p class="sub">'+esc(c.nome)+'</p><textarea class="in" rows="4" placeholder="es. richiamare giovedì, vuole il colore antracite…"></textarea><div class="btns"><button type="button" class="btn pri" data-ok>Salva la nota</button></div>');
  var ta=bg.querySelector('textarea'); setTimeout(function(){ ta.focus(); },300);
  bg.querySelector('[data-ok]').onclick=function(){ var t=ta.value.trim(); if(!t){ toast('Scrivi la nota',true); return; } modifica(c,{t:'nota',testo:t}); chiudiFoglio(); toast('✓ Nota salvata'); }; }
function foglioContatti(cid){ var c=cliente(cid); var f=function(k,l,ty){ return '<label class="lb">'+l+'</label><input class="in" data-k="'+k+'" type="'+(ty||'text')+'" value="'+esc(c[k]||'')+'">'; };
  var bg=foglio('<h3>Contatti</h3><p class="sub">'+esc(c.nome)+'</p>'+f('tel','Telefono','tel')+f('email','Email','email')+f('indirizzo','Indirizzo')+f('cantiere','Cantiere / luogo del lavoro')+'<div class="btns"><button type="button" class="btn pri" data-ok>Salva</button></div>');
  bg.querySelector('[data-ok]').onclick=function(){ var op={t:'contatti'}; bg.querySelectorAll('[data-k]').forEach(function(i){ op[i.dataset.k]=i.value.trim(); }); modifica(c,op); chiudiFoglio(); toast('✓ Contatti salvati'); }; }
function foglioNuovo(){ var bg=foglio('<h3>Nuovo</h3><p class="sub">Il preventivo si fa nel configuratore: si apre a schermo intero (la prima volta ci mette un po’ a scaricarsi).</p><div class="btns"><a class="btn pri" href="Configuratore_Preventivi_Completo.html">📝 Nuovo preventivo</a><button type="button" class="btn" data-scegli>👤 Nuovo preventivo per un cliente…</button></div>');
  bg.querySelector('[data-scegli]').onclick=function(){ chiudiFoglio(); setTimeout(foglioScegli,230); }; }
function foglioScegli(){ var bg=foglio('<h3>Per quale cliente?</h3><div class="cerca" style="margin-top:10px"><span>🔎</span><input class="sq" placeholder="Cerca…"></div><div class="lista sl"></div>'), L=bg.querySelector('.sl'), i=bg.querySelector('.sq');
  var giro=function(){ L.innerHTML=filtraCli(i.value).slice(0,40).map(function(c){ return '<a class="riga" href="Configuratore_Preventivi_Completo.html#cliente='+encodeURIComponent(c.id)+'">'+av(c.nome)+'<span class="rt"><b>'+esc(c.nome)+'</b><small>'+esc(c.cantiere||c.tel||'')+'</small></span><span class="chev">›</span></a>'; }).join(''); };
  i.oninput=giro; giro(); setTimeout(function(){ i.focus(); },300); }

/* ---------------- tocchi ---------------- */
document.addEventListener('click',function(e){ var a=e.target.closest&&e.target.closest('a[href$=".html"],a[href*=".html#"],a[href*=".html?"]'); if(!a) return;
  var cfg=/Configuratore/.test(a.getAttribute('href')), o=document.createElement('div'); o.className='apro';
  o.innerHTML='<div class="spin"></div><b>'+(cfg?'Apro il configuratore…':'Apro la dashboard completa…')+'</b><span>'+(cfg?'La prima volta si scarica (circa 20 MB): può volerci un minuto.':'Un attimo…')+'</span>'; document.body.appendChild(o); });
function apriConf(u){ var o=document.createElement('div'); o.className='apro'; o.innerHTML='<div class="spin"></div><b>Apro il configuratore…</b><span>La prima volta si scarica (circa 20 MB): può volerci un minuto.</span>'; document.body.appendChild(o); setTimeout(function(){ location.href=u; },30); }
window.addEventListener('pageshow',function(){ document.querySelectorAll('.apro').forEach(function(x){ x.remove(); }); });
document.addEventListener('click',function(e){ var b=e.target.closest('[data-tab],[data-cli],[data-prev],[data-pf],[data-agg],[data-indietro],[data-nuovo],[data-nuovoper],[data-nota],[data-modcli],[data-esci],[data-inc],[data-assnuova]'); if(!b||b.closest('.sheet')&&!b.dataset.cli) return; var d=b.dataset;
  if(d.tab){ vai(d.tab); return; }
  if(d.cli){ chiudiFoglio(); apri({t:'cliente',id:d.cli}); return; }
  if(d.prev){ var k=d.prev.split('|'); foglioPrev(k[0],k[1]); return; }
  if(d.pf){ filtroP=d.pf; if(tab!=='prev'||pila.length) vai('prev'); else ridisegna(); return; }
  if(d.agg!==undefined){ aggiorna(false); return; }
  if(d.indietro!==undefined){ try{ history.back(); }catch(x){ indietro(); } return; }
  if(d.nuovo!==undefined){ apriConf('Configuratore_Preventivi_Completo.html#nuovo=1'); return; }
  if(d.nuovoper){ apriConf('Configuratore_Preventivi_Completo.html#nuovo=1&cliente='+encodeURIComponent(d.nuovoper)); return; }
  if(d.nota){ foglioNota(d.nota); return; }
  if(d.inc){ foglioDettInc(d.inc); return; }
  if(d.assnuova){ foglioInc({cid:d.assnuova,tipo:'assistenza'}); return; }
  if(d.modcli){ foglioContatti(d.modcli); return; }
  if(d.esci!==undefined){ if(confirm('Uscire dal Gestionale su questo telefono?')){ try{ localStorage.removeItem(TK); localStorage.removeItem(DK); }catch(x){} location.reload(); } } });
var tQ=null;
document.addEventListener('input',function(e){ var i=e.target; if(!i.dataset||!i.dataset.q) return; clearTimeout(tQ);
  tQ=setTimeout(function(){ if(i.dataset.q==='home'){ q=i.value; if(q.trim()){ tab='cli'; pila=[]; disegna(''); var n=$app.querySelector('[data-q]'); if(n){ n.focus(); n.setSelectionRange(n.value.length,n.value.length); } } return; }
    if(i.dataset.q==='cli') q=i.value; else qP=i.value; ridisegna(); },180); });

/* ---------------- accesso ---------------- */
function login(){ var u='stefano'; try{ u=localStorage.getItem('gest_ultimo')||u; }catch(e){}
  $app.innerHTML='<div class="login"><img src="logo.png" alt="Maestri Ombra Luce"><form class="card"><h2>Accesso</h2><p style="margin:0;color:var(--mut)">Gestionale · solo per Stefano e Irene</p><div class="chi"><button type="button" data-u="stefano">Stefano</button><button type="button" data-u="irene">Irene</button></div><input class="in" type="password" inputmode="numeric" autocomplete="current-password" placeholder="PIN" required><div class="btns"><button class="btn pri">Entra</button></div><p class="err" role="alert"></p></form></div>';
  var f=$app.querySelector('form'), set=function(x){ u=x; f.querySelectorAll('[data-u]').forEach(function(b){ b.classList.toggle('on',b.dataset.u===u); }); }; set(u);
  f.addEventListener('click',function(e){ var b=e.target.closest('[data-u]'); if(b) set(b.dataset.u); });
  f.onsubmit=function(ev){ ev.preventDefault(); var bt=f.querySelector('.btn.pri'), pin=f.querySelector('input').value; bt.disabled=true; bt.textContent='Controllo…'; f.querySelector('.err').textContent='';
    rpc('gLogin',[u,pin]).then(function(r){ try{ localStorage.setItem(TK,r.token); localStorage.setItem(NM,r.nome); localStorage.setItem('gest_ultimo',u); }catch(e){} disegna('fade-in'); aggiorna(true); })
      .catch(function(e){ f.querySelector('.err').textContent=e.message; bt.disabled=false; bt.textContent='Entra'; }); };
  setTimeout(function(){ f.querySelector('input').focus(); },200); }

if(!API){ $app.innerHTML='<p class="vuoto">Manca config.js</p>'; return; }
if(!tok()) login(); else { disegna('fade-in'); aggiorna(true); svuota(); }
/* ================== SCHEDA FURGONE (13/12/2026) · stessa interfaccia nell'app dei rilevatori e nell'app MOL ==================
   Dati in PLANETARIO/DATI/furgone.json → {v:1, veicolo:{nome,targa,modello,revisione,assicurazione,bollo,intervallo,note}, interventi:[{id,data,km,tipo,officina,costo,prossimoKm,note,autore,agg,del}], agg}
   opts: {leggi:()=>Promise<F>, op:(op)=>Promise<F>, chiave:'…' (copia locale), chi:()=>nome}
   op: {azione:'salva', iv:{…}} · {azione:'elimina', id} · {azione:'veicolo', v:{…}} */
window.FURGONE_UI=function(opts){
  var F=null, car=false, err='', vista='lista', sel=null, K=opts.chiave||'fur_copia', KQ=K+'_coda';
  try{ F=JSON.parse(localStorage.getItem(K)||'null'); }catch(e){}
  var TIPI=['Tagliando','Cambio olio','Gomme','Freni','Revisione','Riparazione','Carrozzeria','Lettura km','Segnalazione','Altro'];
  function e(t){ return String(t==null?'':t).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function km(n){ return n?Number(n).toLocaleString('it-IT')+' km':''; }
  function dIt(d){ if(!d) return 'senza data'; var x=new Date(d+'T12:00:00'); return isNaN(x)?d:x.toLocaleDateString('it-IT',{day:'numeric',month:'short',year:'numeric'}); }
  function giorni(d){ if(!d) return null; var x=new Date(d+'T12:00:00'); if(isNaN(x)) return null; return Math.round((x-new Date().setHours(12,0,0,0))/864e5); }
  function coda(){ try{ return JSON.parse(localStorage.getItem(KQ)||'[]'); }catch(e){ return []; } }
  function salvaCoda(Q){ try{ localStorage.setItem(KQ, JSON.stringify(Q)); }catch(e){} }
  function applica(G, o){ G=G||{v:1,veicolo:{nome:'Furgone'},interventi:[]}; G.interventi=G.interventi||[]; G.veicolo=G.veicolo||{nome:'Furgone'};
    if(o.azione==='salva'){ var i=G.interventi.findIndex(function(x){ return x.id===o.iv.id; }); if(i>=0) G.interventi[i]=Object.assign({},G.interventi[i],o.iv); else G.interventi.push(o.iv); }
    else if(o.azione==='elimina'){ G.interventi.forEach(function(x){ if(x.id===o.id){ x.del=true; x.agg=new Date().toISOString(); } }); }
    else if(o.azione==='veicolo'){ G.veicolo=Object.assign({},G.veicolo,o.v); }
    return G; }
  function memo(){ try{ localStorage.setItem(K, JSON.stringify(F)); }catch(e){} }
  function carica(){ if(car) return; car=true; err=''; disegna();
    invia().then(function(){ return opts.leggi(); }).then(function(G){ F=G||{v:1,veicolo:{nome:'Furgone'},interventi:[]}; coda().forEach(function(o){ F=applica(F,o); }); memo(); }, function(x){ err=(x&&x.message)||'Connessione assente'; })
      .then(function(){ car=false; disegna(); if(opts.dopo){ try{ opts.dopo(); }catch(e){} } }); }
  var inviando=false;
  function invia(){ if(inviando) return Promise.resolve(); var Q=coda(); if(!Q.length) return Promise.resolve(); inviando=true;
    var giro=function(){ var Q2=coda(); if(!Q2.length) return Promise.resolve(); return opts.op(Q2[0]).then(function(G){ var Q3=coda(); Q3.shift(); salvaCoda(Q3); if(G) F=G; return giro(); }); };
    return giro().catch(function(){}).then(function(){ inviando=false; }); }
  function fai(o){ F=applica(F,o); memo(); var Q=coda(); Q.push(o); salvaCoda(Q); disegna(); invia().then(function(){ coda().forEach(function(x){ F=applica(F,x); }); memo(); disegna(); }); }
  function lista(){ return ((F&&F.interventi)||[]).filter(function(x){ return !x.del; }).sort(function(a,b){ return String(b.data||'').localeCompare(String(a.data||'')) || (b.km||0)-(a.km||0); }); }
  function situazione(){ var L=lista(), V=(F&&F.veicolo)||{}, int=+V.intervallo||20000, ult=0; L.forEach(function(x){ if(+x.km>ult) ult=+x.km; });
    var tg=L.filter(function(x){ return /tagliando/i.test(x.tipo||''); }).sort(function(a,b){ return (b.km||0)-(a.km||0); })[0], pross=tg?(+tg.prossimoKm||((+tg.km||0)+int)):0;
    return {ult:ult, tg:tg, pross:pross, mancano:pross&&ult?pross-ult:null, int:int}; }
  function scad(n,d){ var g=giorni(d); if(g==null) return ''; var c=g<0?'fu-ko':g<=30?'fu-warn':'fu-ok';
    return '<div class="fu-sc '+c+'"><span>'+n+'</span><b>'+dIt(d)+'</b><small>'+(g<0?'scaduta da '+(-g)+' gg':g===0?'scade oggi':'tra '+g+' gg')+'</small></div>'; }
  function vLista(){ var V=(F&&F.veicolo)||{}, S=situazione(), L=lista();
    var stato=S.mancano==null?'':S.mancano<=0?'<span class="fu-ko">tagliando superato di '+km(-S.mancano)+'</span>':S.mancano<=2000?'<span class="fu-warn">mancano '+km(S.mancano)+'</span>':'<span class="fu-ok">mancano '+km(S.mancano)+'</span>';
    return '<div class="fu-card"><div class="fu-veic"><span class="fu-ic">🚐</span><div><b>'+e(V.nome||'Furgone')+(V.targa?' · '+e(V.targa):'')+'</b><small>'+e(V.modello||(V.targa?'':'Tocca ✏️ per aggiungere targa, modello e scadenze'))+'</small></div><button type="button" class="fu-ib" data-fuv aria-label="Modifica dati del furgone">✏️</button></div>'
      +'<div class="fu-kpi"><div><span>Ultimi km registrati</span><b>'+(S.ult?km(S.ult):'—')+'</b></div><div><span>Prossimo tagliando</span><b>'+(S.pross?km(S.pross):'—')+'</b>'+stato+'</div></div>'
      +(V.revisione||V.assicurazione||V.bollo?'<div class="fu-scs">'+scad('Revisione',V.revisione)+scad('Assicurazione',V.assicurazione)+scad('Bollo',V.bollo)+'</div>':'')
      +(V.note?'<p class="fu-note">'+e(V.note)+'</p>':'')+'</div>'
      +'<button type="button" class="fu-btn fu-pri" data-funuovo>＋ Registra km o intervento</button>'
      +(err?'<p class="fu-err">⚠ '+e(err)+(F?' · vedi l’ultima copia salvata':'')+'</p>':'')+(coda().length?'<p class="fu-err">'+coda().length+' modifiche da inviare: partono appena c’è campo.</p>':'')
      +'<h3 class="fu-h">Storico interventi ('+L.length+')</h3>'
      +(L.length?L.map(function(x){ return '<button type="button" class="fu-it" data-fuit="'+e(x.id)+'"><span class="fu-d"><b>'+e(dIt(x.data))+'</b><small>'+e(km(x.km))+'</small></span><span class="fu-t"><b>'+e(x.tipo||'Intervento')+(x.officina?' · '+e(x.officina):'')+'</b>'+(x.note?'<small>'+e(x.note)+'</small>':'')+(x.costo?'<small>'+Number(x.costo).toLocaleString('it-IT',{style:'currency',currency:'EUR'})+'</small>':'')+(x.autore?'<small class="fu-aut">'+e(x.autore)+'</small>':'')+'</span><em>›</em></button>'; }).join(''):(car?'<p class="fu-vuoto">Carico…</p>':'<p class="fu-vuoto">Nessun intervento registrato.</p>')); }
  function vForm(){ var x=sel||{}, nuovo=!x.id;
    return '<h3 class="fu-h">'+(nuovo?'Nuovo intervento':'Modifica intervento')+'</h3><div class="fu-form">'
      +'<label>Data<input type="date" data-f="data" value="'+e(x.data||new Date().toISOString().slice(0,10))+'"></label>'
      +'<label>Chilometri<input type="number" inputmode="numeric" data-f="km" value="'+e(x.km||'')+'" placeholder="es. 70500"></label>'
      +'<label>Tipo<select data-f="tipo">'+TIPI.map(function(t){ return '<option'+((x.tipo||'Lettura km')===t?' selected':'')+'>'+t+'</option>'; }).join('')+'</select></label>'
      +'<label>Officina / dove<input data-f="officina" value="'+e(x.officina||'')+'" placeholder="es. Bruno"></label>'
      +'<label>Costo € (facoltativo)<input type="number" inputmode="decimal" step="0.01" data-f="costo" value="'+e(x.costo||'')+'"></label>'
      +'<label>Prossimo tagliando a km (facoltativo)<input type="number" inputmode="numeric" data-f="prossimoKm" value="'+e(x.prossimoKm||'')+'" placeholder="vuoto = +'+situazione().int.toLocaleString('it-IT')+' km"></label>'
      +'<label class="fu-w">Note<textarea rows="3" data-f="note" placeholder="cosa è stato fatto, cosa segnala il cruscotto…">'+e(x.note||'')+'</textarea></label></div>'
      +'<button type="button" class="fu-btn fu-pri" data-fusalva>Salva</button>'+(nuovo?'':'<button type="button" class="fu-btn fu-del" data-fuelimina>Elimina intervento</button>')+'<button type="button" class="fu-btn" data-fulista>Annulla</button>'; }
  function vVeic(){ var V=(F&&F.veicolo)||{};
    return '<h3 class="fu-h">Dati del furgone</h3><div class="fu-form">'
      +'<label>Nome<input data-v="nome" value="'+e(V.nome||'Furgone')+'"></label><label>Targa<input data-v="targa" value="'+e(V.targa||'')+'"></label>'
      +'<label class="fu-w">Modello<input data-v="modello" value="'+e(V.modello||'')+'"></label>'
      +'<label>Scadenza revisione<input type="date" data-v="revisione" value="'+e(V.revisione||'')+'"></label><label>Scadenza assicurazione<input type="date" data-v="assicurazione" value="'+e(V.assicurazione||'')+'"></label>'
      +'<label>Scadenza bollo<input type="date" data-v="bollo" value="'+e(V.bollo||'')+'"></label><label>Tagliando ogni (km)<input type="number" data-v="intervallo" value="'+e(V.intervallo||20000)+'"></label>'
      +'<label class="fu-w">Note<textarea rows="2" data-v="note">'+e(V.note||'')+'</textarea></label></div>'
      +'<button type="button" class="fu-btn fu-pri" data-fuvsalva>Salva</button><button type="button" class="fu-btn" data-fulista>Annulla</button>'; }
  function disegna(){ var o=document.getElementById('fuOv'); if(!o) return;
    o.querySelector('.fu-body').innerHTML=vista==='form'?vForm():vista==='veic'?vVeic():vLista(); }
  function chiudi(){ var o=document.getElementById('fuOv'); if(o) o.remove(); document.documentElement.classList.remove('fu-aperto'); }
  function apri(){ chiudi(); var o=document.createElement('div'); o.id='fuOv'; o.innerHTML='<div class="fu-top"><button type="button" class="fu-ib" data-fuchiudi aria-label="Chiudi">‹</button><b>Scheda furgone</b><button type="button" class="fu-ib" data-fuagg aria-label="Aggiorna">↻</button></div><div class="fu-body"></div>';
    document.body.appendChild(o); document.documentElement.classList.add('fu-aperto'); vista='lista'; sel=null; disegna(); carica();
    o.addEventListener('click', function(ev){ var t=ev.target.closest('button'); if(!t) return; var d=t.dataset;
      if(d.fuchiudi!==undefined){ if(vista!=='lista'){ vista='lista'; disegna(); } else chiudi(); }
      else if(d.fuagg!==undefined) carica();
      else if(d.funuovo!==undefined){ sel=null; vista='form'; disegna(); o.querySelector('.fu-body').scrollTop=0; }
      else if(d.fuit){ sel=lista().find(function(x){ return x.id===d.fuit; })||null; vista='form'; disegna(); }
      else if(d.fuv!==undefined){ vista='veic'; disegna(); }
      else if(d.fulista!==undefined){ vista='lista'; disegna(); }
      else if(d.fusalva!==undefined){ var iv={}; o.querySelectorAll('[data-f]').forEach(function(i){ iv[i.dataset.f]=i.value.trim(); });
        if(!iv.km && !iv.note){ alert('Scrivi almeno i chilometri o una nota'); return; }
        ['km','prossimoKm'].forEach(function(k){ iv[k]=iv[k]?Math.round(+iv[k])||null:null; }); iv.costo=iv.costo?Math.round(+iv.costo*100)/100:null;
        iv.id=(sel&&sel.id)||('fu_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)); iv.autore=(opts.chi&&opts.chi())||''; iv.agg=new Date().toISOString();
        fai({azione:'salva', iv:iv}); vista='lista'; sel=null; disegna(); }
      else if(d.fuelimina!==undefined){ if(sel && confirm('Eliminare questo intervento dallo storico?')){ fai({azione:'elimina', id:sel.id}); vista='lista'; sel=null; disegna(); } }
      else if(d.fuvsalva!==undefined){ var v={}; o.querySelectorAll('[data-v]').forEach(function(i){ v[i.dataset.v]=i.value.trim(); }); v.intervallo=Math.round(+v.intervallo)||20000; fai({azione:'veicolo', v:v}); vista='lista'; disegna(); }
    }); }
  if(!document.getElementById('fuCss')){ var st=document.createElement('style'); st.id='fuCss'; st.textContent='html.fu-aperto,html.fu-aperto body{overflow:hidden}'
    +'#fuOv{position:fixed;inset:0;z-index:99990;background:#f6f4ef;display:flex;flex-direction:column;font:15px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;color:#222}'
    +'#fuOv .fu-top{display:flex;align-items:center;gap:10px;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px 10px;background:#fff;border-bottom:1px solid #e8e2d6}#fuOv .fu-top b{flex:1;font-size:18px}'
    +'#fuOv .fu-ib{border:0;background:#f1ede4;border-radius:12px;min-width:42px;height:42px;font-size:20px;cursor:pointer}'
    +'#fuOv .fu-body{flex:1;overflow:auto;padding:14px 14px calc(env(safe-area-inset-bottom,0px) + 30px);max-width:760px;width:100%;margin:0 auto;box-sizing:border-box}'
    +'#fuOv .fu-card{background:#fff;border-radius:16px;padding:14px;box-shadow:0 1px 3px rgba(0,0,0,.06);margin:0 0 12px}'
    +'#fuOv .fu-veic{display:flex;align-items:center;gap:12px}#fuOv .fu-veic>div{flex:1;display:flex;flex-direction:column}#fuOv .fu-veic small{color:#777}#fuOv .fu-ic{font-size:34px}'
    +'#fuOv .fu-kpi{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}#fuOv .fu-kpi>div{background:#f8f6f1;border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:2px}#fuOv .fu-kpi span{font-size:12px;color:#777}#fuOv .fu-kpi b{font-size:18px}'
    +'#fuOv .fu-ok{color:#2e8b57;font-weight:600;font-size:13px}#fuOv .fu-warn{color:#c47a00;font-weight:600;font-size:13px}#fuOv .fu-ko{color:#c62828;font-weight:700;font-size:13px}'
    +'#fuOv .fu-scs{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px}#fuOv .fu-sc{border-radius:10px;padding:8px;background:#f8f6f1;display:flex;flex-direction:column;font-size:12px}#fuOv .fu-sc b{font-size:13px;color:#222}'
    +'#fuOv .fu-note{margin:10px 0 0;color:#555;font-size:14px}'
    +'#fuOv .fu-btn{display:block;width:100%;border:1px solid #ddd5c6;background:#fff;border-radius:14px;padding:13px;font:600 16px system-ui,-apple-system,sans-serif;margin:0 0 10px;cursor:pointer;color:#222}#fuOv .fu-pri{background:#f39a3b;border-color:#f39a3b;color:#fff}#fuOv .fu-del{color:#c62828}'
    +'#fuOv .fu-h{margin:16px 2px 8px;font-size:15px;text-transform:uppercase;letter-spacing:.04em;color:#777}'
    +'#fuOv .fu-it{display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:#fff;border:0;border-radius:14px;padding:12px;margin:0 0 8px;box-shadow:0 1px 2px rgba(0,0,0,.05);font:inherit;color:inherit;cursor:pointer}'
    +'#fuOv .fu-d{display:flex;flex-direction:column;min-width:96px}#fuOv .fu-d small{color:#b25d00;font-weight:700}#fuOv .fu-t{flex:1;display:flex;flex-direction:column;gap:2px}#fuOv .fu-t small{color:#666;font-size:13px}#fuOv .fu-t .fu-aut{color:#999;font-size:12px}#fuOv .fu-it em{font-style:normal;color:#bbb;font-size:22px}'
    +'#fuOv .fu-form{display:grid;grid-template-columns:1fr 1fr;gap:10px;background:#fff;border-radius:16px;padding:14px;margin:0 0 12px}#fuOv .fu-form label{display:flex;flex-direction:column;gap:4px;font-size:13px;color:#666}#fuOv .fu-form .fu-w{grid-column:1/-1}'
    +'#fuOv .fu-form input,#fuOv .fu-form select,#fuOv .fu-form textarea{font:16px system-ui,-apple-system,sans-serif;padding:10px;border:1px solid #ddd5c6;border-radius:10px;background:#fff;color:#222;width:100%;box-sizing:border-box}'
    +'#fuOv .fu-err{color:#9a2c00;font-size:13px;margin:0 2px 10px}#fuOv .fu-vuoto{color:#777;text-align:center;padding:20px}'
    +'@media (max-width:420px){#fuOv .fu-form{grid-template-columns:1fr}#fuOv .fu-scs{grid-template-columns:1fr 1fr}}';
    document.head.appendChild(st); }
  return {apri:apri, carica:carica, situazione:function(){ return F?situazione():null; }, dati:function(){ return F; }, applica:applica};
};

/* scheda furgone nell'app MOL: stesso file DATI/furgone.json dei rilevatori, letto e scritto con gLeggi/gScrivi */
function furLeggiFile(){ return rpc0('gLeggi',[tok(),'DATI/furgone.json',0],20000).then(function(x){ return JSON.parse(new TextDecoder().decode(bin(x.b64))); }, function(e){ if(e&&(e.codice==='nontrovato'||/non trovato/i.test(e.message||''))) return {v:1,veicolo:{nome:'Furgone',intervallo:20000},interventi:[]}; throw e; }); }
var FUR=FURGONE_UI({chiave:'gm_furgone', chi:function(){ return nome()||''; }, dopo:function(){ if(!document.getElementById('fuOv')) ridisegna(); },
  leggi:function(){ if(!tok()) return Promise.reject(new Error('Rientra con il PIN')); return furLeggiFile(); },
  op:function(o){ if(!tok()) return Promise.reject(new Error('Rientra con il PIN')); return furLeggiFile().then(function(G){ G=FUR.applica(G,o); G.agg=new Date().toISOString(); return rpc0('gScrivi',[tok(),'DATI/furgone.json',JSON.stringify(G),{}],30000).then(function(){ return G; }); }); }});
document.addEventListener('click', function(e){ if(e.target.closest&&e.target.closest('[data-furgone]')){ e.preventDefault(); FUR.apri(); } });
/* calendario raccolta differenziata (utenze non domestiche, Cerveteri) — tile accanto a Furgone (14/12/2026) */
var RACCOLTA=(function(){
  var IMG='../rilievo-misure/v2/raccolta-cerveteri.jpg', PDF='../rilievo-misure/v2/raccolta-cerveteri.pdf';
  function stile(){ if(document.getElementById('racSt')) return; var st=document.createElement('style'); st.id='racSt';
    st.textContent='#racOv{position:fixed;inset:0;z-index:99990;background:#f6f4ef;display:flex;flex-direction:column;font:15px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;color:#222}'
    +'#racOv .rc-top{display:flex;align-items:center;gap:10px;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px 10px;background:#fff;border-bottom:1px solid #e8e2d6}#racOv .rc-top b{flex:1;font-size:18px}'
    +'#racOv .rc-ib{border:0;background:#f1ede4;border-radius:12px;min-width:42px;height:42px;font-size:20px;cursor:pointer;color:#222;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;padding:0 10px}'
    +'#racOv .rc-body{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;padding:10px 10px calc(env(safe-area-inset-bottom,0px) + 24px)}'
    +'#racOv .rc-body img{display:block;width:100%;max-width:900px;margin:0 auto;border-radius:10px;box-shadow:0 2px 10px rgba(0,0,0,.12);background:#fff;cursor:zoom-in}'
    +'#racOv.zoom .rc-body img{width:240%;max-width:none;cursor:zoom-out}'
    +'#racOv .rc-hint{text-align:center;color:#777;font-size:13px;margin:8px 0 0}'
    +'html.rc-aperto,html.rc-aperto body{overflow:hidden}';
    document.head.appendChild(st); }
  function chiudi(){ var o=document.getElementById('racOv'); if(o) o.remove(); document.documentElement.classList.remove('rc-aperto'); }
  function apri(){ chiudi(); stile(); var o=document.createElement('div'); o.id='racOv';
    o.innerHTML='<div class="rc-top"><button type="button" class="rc-ib" data-rcchiudi aria-label="Chiudi">‹</button><b>♻️ Raccolta differenziata</b><a class="rc-ib" href="'+PDF+'" target="_blank" rel="noopener" data-rcpdf aria-label="Apri il PDF">PDF</a><button type="button" class="rc-ib" data-rczoom aria-label="Ingrandisci">🔍</button></div>'
      +'<div class="rc-body"><img src="'+IMG+'" alt="Calendario di raccolta differenziata per utenze non domestiche, Cerveteri"><p class="rc-hint">Tocca il calendario o 🔍 per ingrandire. Utenze non domestiche · Cerveteri</p></div>';
    o.addEventListener('click', function(e){ var t=e.target;
      if(t.closest('[data-rcchiudi]')){ chiudi(); return; }
      if(t.closest('[data-rczoom]') || t.tagName==='IMG'){ o.classList.toggle('zoom'); return; }
      if(t.closest('[data-rcpdf]') && window.MOLAndroid && MOLAndroid.apri){ e.preventDefault(); try{ MOLAndroid.apri('https://stefmcnamara-maestri.github.io/rilievo-misure/v2/raccolta-cerveteri.pdf'); }catch(x){} } });
    document.body.appendChild(o); document.documentElement.classList.add('rc-aperto'); }
  return {apri:apri, chiudi:chiudi};
})();
document.addEventListener('click', function(e){ if(e.target.closest&&e.target.closest('[data-raccolta]')){ e.preventDefault(); RACCOLTA.apri(); } });
setTimeout(function(){ try{ if(tok()) FUR.carica(); }catch(e){} }, 4000);
/* ---------------- AGGIUNGI A CALENDARIO e ATTIVITÀ DEI DIPENDENTI (15/12/2026) ----------------
   Come nella Home del configuratore del PC: montaggio, rilievo, sopralluogo, assistenza; cliente in archivio o nuovo, nostro o conto terzi (NEW TIME o altro);
   uno o più giorni (anche non consecutivi), uno o più installatori. Lavori e assistenze: si cambiano giorni e persone, si toglie un giorno o l'assegnazione, si eliminano. */
var ATV={d:null,t:0,car:false};
var isoG=function(d){ return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2); };
var gF=function(g){ return new Date(g+'T12:00:00').toLocaleDateString('it-IT',{weekday:'short',day:'numeric',month:'short'}); };
function giorniDi(x){ if(x.giorni&&x.giorni.length) return x.giorni.slice().sort(); if(!x.data) return []; var L=[], d=new Date(x.data+'T12:00:00'), f=x.dataFine&&x.dataFine>x.data?x.dataFine:x.data; while(isoG(d)<=f&&L.length<62){ L.push(isoG(d)); d.setDate(d.getDate()+1); } return L; }
function giorniTxt(G,ora){ if(!G.length) return 'giorni da fissare'; return (G.length>3?gF(G[0])+' … '+gF(G[G.length-1])+' ('+G.length+' giorni)':G.map(gF).join(', '))+(ora?' · ore '+ora:''); }
async function caricaAtv(forza){ if(ATV.car||!tok()) return; if(!forza&&ATV.d&&Date.now()-ATV.t<60000) return; ATV.car=true;
  try{ ATV.d=await rpc('gAttivita',[tok()],30000); ATV.t=Date.now(); }catch(e){ toast('Attività non caricate: '+e.message,true); } ATV.car=false; ridisegna(); }
function assDi(x){ return (x.rilevatori&&x.rilevatori.length?x.rilevatori:(x.rilevatore&&x.rilevatore.id!=='*'?[x.rilevatore]:[])).filter(Boolean); }
function selGiorni(sel,uno){ var oggi=isoG(new Date()), S={}; (sel||[]).forEach(function(g){ S[g]=1; }); var b=new Date(oggi+'T12:00:00'); b.setDate(b.getDate()-((b.getDay()+6)%7));
  var h='<div class="gsel" data-uno="'+(uno?1:'')+'"><div class="gsg">'+['L','M','M','G','V','S','D'].map(function(w){ return '<span class="gsw">'+w+'</span>'; }).join('');
  for(var i=0;i<42;i++){ var d=new Date(b); d.setDate(d.getDate()+i); var k=isoG(d); h+='<button type="button" class="gsd'+(S[k]?' on':'')+(k===oggi?' oggi':'')+(k<oggi?' pass':'')+'" data-gs="'+k+'">'+(d.getDate()===1||i===0?'<small>'+d.toLocaleDateString('it-IT',{month:'short'})+'</small>':'')+d.getDate()+'</button>'; }
  return h+'</div><p class="gsr">'+(sel&&sel.length?esc(giorniTxt(sel.slice().sort())):'Tocca i giorni (anche non consecutivi)')+'</p></div>'; }
function leggiGiorni(bg){ return [].slice.call(bg.querySelectorAll('.gsd.on')).map(function(b){ return b.dataset.gs; }).sort(); }
function selPersone(sel){ var R=(ATV.d&&ATV.d.rilevatori)||(D&&D.rilevatori)||[]; return R.length?'<div class="rchips">'+R.map(function(r){ return '<button type="button" class="chipr'+((sel||[]).indexOf(r.id)>=0?' on':'')+'" data-pp="'+esc(r.id)+'">👷 '+esc(r.nome)+'</button>'; }).join('')+'</div>':'<p class="avviso">Nessun installatore con PIN.</p>'; }
function attivaScelte(bg){ bg.addEventListener('click',function(e){ var g=e.target.closest('[data-gs]'); if(g){ var box=g.closest('.gsel'); if(box.dataset.uno){ box.querySelectorAll('.gsd.on').forEach(function(x){ if(x!==g) x.classList.remove('on'); }); } g.classList.toggle('on'); var G=leggiGiorni(box); box.querySelector('.gsr').textContent=G.length?giorniTxt(G):'Tocca i giorni (anche non consecutivi)'; return; }
  var p=e.target.closest('[data-pp]'); if(p){ p.classList.toggle('on'); return; } var t=e.target.closest('[data-tt]'); if(t){ bg.querySelectorAll('[data-tt]').forEach(function(x){ x.classList.toggle('on',x===t); }); var uno=t.dataset.tt==='rilievo'||t.dataset.tt==='sopralluogo', box2=bg.querySelector('.gsel'); box2.dataset.uno=uno?1:''; if(uno){ var on=box2.querySelectorAll('.gsd.on'); for(var i=1;i<on.length;i++) on[i].classList.remove('on'); } return; }
  var di=e.target.closest('[data-di]'); if(di){ bg.querySelectorAll('[data-di]').forEach(function(x){ x.classList.toggle('on',x===di); }); bg.querySelector('[data-terzi]').hidden=di.dataset.di!=='terzi'; return; } }); }
function foglioCal(pre){ pre=pre||{}; if(!ATV.d) caricaAtv(false); var F=(ATV.d&&ATV.d.finali)||[], CO=((ATV.d&&ATV.d.committenti)||[]).map(function(c){ return c.nome; }); if(CO.indexOf('NEW TIME')<0) CO.unshift('NEW TIME');
  var bg=foglio('<h3>📅 Aggiungi a calendario</h3><p class="sub">Arriva nell’app Rilievi di chi scegli, nella dashboard e nel configuratore.</p>'
    +'<label class="lb">Tipo di attività</label><div class="rchips">'+[['montaggio','🛠 Montaggio'],['rilievo','📏 Rilievo'],['sopralluogo','🧭 Sopralluogo'],['assistenza','🔧 Assistenza']].map(function(t,i){ return '<button type="button" class="chipr'+(i===0?' on':'')+'" data-tt="'+t[0]+'">'+t[1]+'</button>'; }).join('')+'</div>'
    +'<label class="lb">Cliente *</label><input class="in" data-cn list="calCli" placeholder="cerca o scrivi un cliente nuovo" autocomplete="off"><datalist id="calCli">'+(D?D.clienti:[]).map(function(c){ return '<option value="'+esc(c.nome)+'">'; }).join('')+F.map(function(f){ return '<option value="'+esc(f.nome)+'">conto terzi '+esc(f.comm||'')+'</option>'; }).join('')+'</datalist><p class="gsr" data-ric></p>'
    +'<label class="lb">Telefono</label><input class="in" data-ct inputmode="tel"><label class="lb">Indirizzo del lavoro</label><input class="in" data-ci placeholder="via, numero, comune">'
    +'<label class="lb">Di chi è il lavoro</label><div class="rchips"><button type="button" class="chipr on" data-di="nostro">🏠 Nostro</button><button type="button" class="chipr" data-di="terzi">🤝 Conto terzi</button></div>'
    +'<div data-terzi hidden><label class="lb">Committente</label><div class="rchips">'+CO.map(function(n,i){ return '<button type="button" class="chipr'+(i===0?' on':'')+'" data-co="'+esc(n)+'">'+esc(n)+'</button>'; }).join('')+'<button type="button" class="chipr" data-co="__altro">Altro…</button></div><input class="in" data-coa placeholder="nome del committente" hidden></div>'
    +'<label class="lb">Cosa c’è da fare</label><textarea class="in" rows="2" data-cc></textarea>'
    +'<label class="lb">Giorni *</label>'+selGiorni(pre.giorni||[],false)+'<label class="lb">Ora di inizio</label><input class="in" type="time" value="08:00" data-co2>'
    +'<label class="lb">Manda a</label>'+selPersone(pre.pers?[pre.pers]:[])
    +'<label class="lb">Note per l’installatore</label><textarea class="in" rows="2" data-cno></textarea>'
    +'<div class="btns"><button type="button" class="btn pri" data-calok>📤 Aggiungi e invia</button></div>');
  attivaScelte(bg);
  bg.addEventListener('click',function(e){ var co=e.target.closest('[data-co]'); if(co){ bg.querySelectorAll('[data-co]').forEach(function(x){ x.classList.toggle('on',x===co); }); bg.querySelector('[data-coa]').hidden=co.dataset.co!=='__altro'; } });
  var nIn=bg.querySelector('[data-cn]'); nIn.addEventListener('input',function(){ var v=nIn.value.trim().toLowerCase(), c=D&&D.clienti.find(function(x){ return String(x.nome).toLowerCase()===v; }), f=!c&&F.find(function(x){ return String(x.nome).toLowerCase()===v; }), r=bg.querySelector('[data-ric]');
    if(c){ bg.querySelector('[data-ct]').value=c.tel||''; bg.querySelector('[data-ci]').value=c.cantiere||c.indirizzo||''; bg.querySelector('[data-di="nostro"]').click(); r.textContent='✓ Cliente in archivio ('+(c.codice||'')+')'; nIn.dataset.cid=c.id; }
    else if(f){ bg.querySelector('[data-ct]').value=f.tel||''; bg.querySelector('[data-ci]').value=f.indirizzo||''; bg.querySelector('[data-di="terzi"]').click(); var b=[].slice.call(bg.querySelectorAll('[data-co]')).find(function(x){ return x.dataset.co.toLowerCase()===String(f.comm||'').toLowerCase(); }); if(b) b.click(); r.textContent='✓ Cliente finale conto terzi'+(f.comm?' di '+f.comm:''); nIn.dataset.cid=''; }
    else { r.textContent=v.length>2?'Cliente nuovo: verrà creato. Scegli se è nostro o conto terzi.':''; nIn.dataset.cid=''; } });
  bg.querySelector('[data-calok]').addEventListener('click',async function(){ var b=this, q=function(s){ return bg.querySelector(s); }, di=q('[data-di].on').dataset.di, co=q('[data-co].on'), comm=co?(co.dataset.co==='__altro'?q('[data-coa]').value.trim():co.dataset.co):'';
    var op={azione:'crea', tipo:q('[data-tt].on').dataset.tt, nome:nIn.value.trim(), clienteId:nIn.dataset.cid||'', tel:q('[data-ct]').value, indirizzo:q('[data-ci]').value, di:di, comm:comm, cosa:q('[data-cc]').value, giorni:leggiGiorni(bg), ora:q('[data-co2]').value, note:q('[data-cno]').value,
      rils:[].slice.call(bg.querySelectorAll('[data-pp].on')).map(function(x){ return x.dataset.pp; })};
    if(!op.nome){ toast('Scrivi il nome del cliente',true); return; } if(!op.giorni.length){ toast('Scegli almeno un giorno',true); return; } if(di==='terzi'&&!comm){ toast('Scrivi il committente',true); return; }
    b.disabled=true; b.textContent='Invio…';
    try{ var r=await rpc('gCalendario',[tok(),op],60000); chiudiFoglio(); toast('✓ In calendario'+(op.rils.length?' e mandato':'')+(r&&r.nuovoCliente?' · cliente '+r.nuovoCliente+' creato':'')); caricaInc(); caricaAtv(true); aggiorna(true); }
    catch(e){ b.disabled=false; b.textContent='📤 Aggiungi e invia'; toast('Non salvato: '+e.message,true); } }); }
function foglioGestInc(id,giorno){ var x=incL().find(function(y){ return y.id===id; }); if(!x) return; var G=giorniDi(x), T=assDi(x).map(function(t){ return t.id; }), c=x.cliente||{};
  var bg=foglio('<h3>'+(x.tipo==='assistenza'?'🔧 Assistenza':'🛠 Montaggio')+' · '+esc(c.nome||'')+'</h3><p class="sub">'+(x.terzi?'🤝 conto terzi '+esc(x.terzi.nome||''):'🏠 nostro')+(c.cantiere||c.indirizzo?' · '+esc(c.cantiere||c.indirizzo):'')+'</p>'
    +'<label class="lb">Giorni</label>'+selGiorni(G,false)+'<label class="lb">Ora di inizio</label><input class="in" type="time" value="'+esc(x.ora||'')+'" data-go>'
    +'<label class="lb">Chi lo fa</label>'+selPersone(T)+'<label class="lb">Note</label><textarea class="in" rows="2" data-gn>'+esc(x.note||'')+'</textarea>'
    +'<div class="btns"><button type="button" class="btn pri" data-gk="salva">Salva</button></div>'
    +'<div class="btns two">'+(giorno&&G.length>1?'<button type="button" class="btn" data-gk="togli">🗓 Togli '+esc(gF(giorno))+'</button>':'')+(T.length?'<button type="button" class="btn" data-gk="sgancia">👷 Togli assegnazione</button>':'')+'</div>'
    +'<div class="btns"><button type="button" class="btn red" data-gk="elimina">🗑 Elimina</button></div>');
  attivaScelte(bg);
  bg.addEventListener('click',async function(e){ var b=e.target.closest('[data-gk]'); if(!b) return; var k=b.dataset.gk, op={azione:'modifica', id:x.id};
    if(k==='elimina'){ if(!confirm('Eliminare questo lavoro? Sparisce anche dall’app degli installatori.')) return; op.elimina=true; }
    else if(k==='togli') op.togli=giorno; else if(k==='sgancia') op.sgancia=true;
    else { op.giorni=leggiGiorni(bg); op.ora=bg.querySelector('[data-go]').value; op.note=bg.querySelector('[data-gn]').value; op.rils=[].slice.call(bg.querySelectorAll('[data-pp].on')).map(function(y){ return y.dataset.pp; }); if(!op.giorni.length){ toast('Scegli almeno un giorno',true); return; } }
    b.disabled=true; try{ await rpc('gCalendario',[tok(),op],40000); chiudiFoglio(); toast('✓ Salvato'); caricaInc(); }catch(err){ b.disabled=false; toast('Non salvato: '+err.message,true); } }); }
function foglioGestRil(id){ var r=((ATV.d&&ATV.d.rilievi)||[]).find(function(y){ return y.id===id; }); if(!r) return; var c=r.cliente||{}, ind=c.cantiere||c.indirizzo||'';
  var bg=foglio('<h3>'+(r.tipo==='sopralluogo'?'🧭 Sopralluogo':'📏 Rilievo')+' · '+esc(c.nome||'')+'</h3><p class="sub">'+esc(ST_RIL[r.stato]||r.stato)+(r.terzi?' · conto terzi '+esc(r.terzi.nome||''):'')+'</p>'
    +(ind?'<div class="btns"><a class="btn" href="https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(ind)+'" target="_blank" rel="noopener">📍 '+esc(ind)+'</a></div>':'')
    +(r.note?'<p style="font-size:14px;margin:0 0 8px">'+esc(r.note)+'</p>':'')
    +'<label class="lb">Giorno</label>'+selGiorni(r.dataApp?[r.dataApp]:[],true)+'<label class="lb">Ora</label><input class="in" type="time" value="'+esc(String(r.oraApp||'').slice(11,16))+'" data-ro>'
    +'<label class="lb">Chi lo fa</label>'+selPersone(assDi(r).map(function(t){ return t.id; }))
    +'<div class="btns two"><button type="button" class="btn pri" data-rk="salva">Salva</button><button type="button" class="btn red" data-rk="elimina">🗑 Elimina</button></div>');
  attivaScelte(bg);
  bg.addEventListener('click',async function(e){ var b=e.target.closest('[data-rk]'); if(!b) return; var op={azione:'rilievo', id:r.id};
    if(b.dataset.rk==='elimina'){ if(!confirm('Eliminare questo '+(r.tipo==='sopralluogo'?'sopralluogo':'rilievo')+'?')) return; op.elimina=true; }
    else { op.giorni=leggiGiorni(bg); op.ora=bg.querySelector('[data-ro]').value; op.rils=[].slice.call(bg.querySelectorAll('[data-pp].on')).map(function(y){ return y.dataset.pp; }); }
    b.disabled=true; try{ await rpc('gCalendario',[tok(),op],40000); chiudiFoglio(); toast('✓ Salvato'); caricaAtv(true); }catch(err){ b.disabled=false; toast('Non salvato: '+err.message,true); } }); }
function vAttivita(){ caricaAtv(false); var R=(ATV.d&&ATV.d.rilevatori)||(D&&D.rilevatori)||[], RI=(ATV.d&&ATV.d.rilievi)||[], I=incL().filter(function(x){ return statoInc(x)!=='chiuso'; }), oggi=isoG(new Date());
  var di=function(x,id){ return assDi(x).some(function(t){ return t.id===id; }); };
  var vRil=function(r){ var ok=r.stato==='completato'; return '<button type="button" class="pc atv'+(ok?' ok':'')+'" data-gril="'+esc(r.id)+'"><div class="r1"><b>'+(ok?'✓ ':'')+(r.tipo==='sopralluogo'?'🧭 Sopralluogo':'📏 Rilievo')+' · '+esc((r.cliente||{}).nome||'')+'</b></div><div class="tit">'+esc([r.dataApp?gF(r.dataApp)+(r.oraApp?' '+String(r.oraApp).slice(11,16):''):'data da fissare', r.terzi?'conto terzi '+r.terzi.nome:'', (r.cliente||{}).cantiere||(r.cliente||{}).indirizzo||''].filter(Boolean).join(' · '))+'</div></button>'; };
  var vInc=function(x){ var G=giorniDi(x), fut=G.filter(function(g){ return g>=oggi; }), ok=statoInc(x)==='eseguito'||(G.length&&!fut.length); return '<button type="button" class="pc atv'+(ok?' ok':'')+'" data-ginc="'+esc(x.id)+'"><div class="r1"><b>'+(ok?'✓ ':'')+(x.tipo==='assistenza'?'🔧 Assistenza':'🛠 Montaggio')+' · '+esc((x.cliente||{}).nome||'')+'</b></div><div class="tit">'+esc([giorniTxt(G,x.ora), x.terzi?'conto terzi '+x.terzi.nome:''].filter(Boolean).join(' · '))+'</div></button>'; };
  var h=R.map(function(t){ var L=RI.filter(function(r){ return di(r,t.id); }).map(vRil).concat(I.filter(function(x){ return di(x,t.id); }).map(vInc));
    return '<div class="sez"><h2>👷 '+esc(t.nome)+' ('+L.length+')</h2><button type="button" data-aggcal="'+esc(t.id)+'">＋ Assegna</button></div><div class="lista">'+(L.join('')||'<p class="vuoto" style="margin:4px 0">Nessuna attività.</p>')+'</div>'; }).join('');
  var NA=RI.filter(function(r){ return !assDi(r).length && r.stato!=='completato'; }).map(vRil).concat(I.filter(function(x){ return !x.rilevatore; }).map(vInc));
  if(NA.length) h+='<div class="sez"><h2>Da assegnare ('+NA.length+')</h2></div><div class="lista">'+NA.join('')+'</div>';
  return {testa:testa('Attività dipendenti',ibInd,'<button type="button" class="ib" data-atvagg aria-label="Aggiorna">↻</button>'), corpo:(ATV.d?'':'<div class="spin"></div>')+'<div class="btns" style="margin:0 0 6px"><button type="button" class="btn pri" data-aggcal>📅 Aggiungi a calendario</button></div>'+h}; }
document.addEventListener('click',function(e){ var t=e.target.closest&&e.target.closest('[data-aggcal],[data-attiv],[data-ginc],[data-gril],[data-atvagg]'); if(!t||t.closest('.sheet')) return; e.preventDefault();
  if(t.dataset.aggcal!==undefined){ foglioCal(t.dataset.aggcal?{pers:t.dataset.aggcal}:{}); return; }
  if(t.dataset.attiv!==undefined){ apri({t:'att'}); caricaAtv(true); return; }
  if(t.dataset.ginc){ foglioGestInc(t.dataset.ginc,''); return; }
  if(t.dataset.gril){ foglioGestRil(t.dataset.gril); return; }
  if(t.dataset.atvagg!==undefined){ caricaAtv(true); caricaInc(); } });
})();

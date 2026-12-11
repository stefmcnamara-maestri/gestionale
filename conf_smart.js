/* Configuratore in versione "smart" per il telefono (solo dentro l'app Gestionale MOL)
 * Stesso motore e stessi prezzi del configuratore del PC: cambia solo il modo di mostrarlo.
 * Passi: Cliente → Prodotto → Misure → Opzioni → Colori, barra in basso con prezzo e "Aggiungi", poi il carrello del preventivo. */
(function(){
'use strict';
if(!window.MODO_APP) return;
var H=document.documentElement; H.classList.add('smart');
var PASSI=[['cli','👤','Cliente'],['prod','🧩','Prodotto'],['mis','📏','Misure'],['opt','⚙️','Opzioni'],['col','🎨','Colori']];
var passo='cli', vista='conf', ultN=-1, ultAtt=false, pronto=false, modClick=0;
var g=function(n){ try{ return (0,eval)(n); }catch(e){ return undefined; } };   /* variabili del configuratore (let globali) */
var $=function(id){ return document.getElementById(id); };
var esc=function(t){ return String(t==null?'':t).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); };
var eurF=function(v){ try{ return g('eur')(v); }catch(e){ return (+v||0).toFixed(2)+' €'; } };
function righe(){ var q=g('quote'); return q&&q.righe||[]; }
/* schede prodotto in PDF (es. Schüco SoftSlide): sono già dentro il configuratore; nell'archivio le pagine non si salvano,
   quindi quando si riapre un preventivo le ripesco da lì, altrimenti il PDF esce senza scheda */
function schedeIncluse(){ try{ var S=g('SCHEDE_PDF')||[], q=g('quote'), n=0; ((q&&q.allegati)||[]).forEach(function(a){ if(a.schPdf && !(a.pagine||[]).length){ var x=S.find(function(z){ return z.id===a.schPdf; }); if(x&&x.pagine){ a.pagine=x.pagine.slice(); n++; } } }); return n; }catch(e){ return 0; } }
function tot(){ try{ return g('totali')(); }catch(e){ return {totale:0}; } }
function vibra(){ try{ navigator.vibrate&&navigator.vibrate(12); }catch(e){} }

function monta(){
  if(pronto||!$('pMacro')||!$('pCalc')||!g('quote')) return false; pronto=true;
  var top=document.createElement('div'); top.id='smTop';
  top.innerHTML='<button type="button" class="smIb" data-sm="esci" aria-label="Torna all’app">‹</button><div class="smTit"><b id="smTitolo">Nuovo preventivo</b><small id="smSub"></small></div><button type="button" class="smIb smCart" data-sm="cart" aria-label="Carrello del preventivo">🛒<i id="smN">0</i></button>';
  var st=document.createElement('nav'); st.id='smSteps';
  var bot=document.createElement('div'); bot.id='smBot';
  var cart=document.createElement('div'); cart.id='smCartV';
  document.body.appendChild(top); document.body.appendChild(st); document.body.appendChild(bot); document.body.appendChild(cart);
  /* se l'app ha aperto un preventivo esistente si parte dal carrello */
  var nuovo=/(^|[#&?])nuovo=1/.test(location.hash+location.search);
  if(righe().length && !nuovo) apriCarrello(); else { vai('cli',true); if(nuovo && righe().length){ var bn=$('bNuovoTop'); if(bn) bn.click(); } }
  /* stampa con schede: sul telefono niente anteprima del PC (non funziona), sempre il foglio PDF dell'app */
  window.__pdfSmart=pdfSmart; try{ (0,eval)('stampaPdf=function(){ return window.__pdfSmart(); }'); }catch(e){}
  setInterval(giro,400); giro();
  return true;
}
function vai(p,quiet){ passo=p; vista='conf'; H.dataset.sp=p; try{ if(!$('t-conf')||$('t-conf').hidden) g('setTab')('conf'); }catch(e){}
  window.scrollTo(0,0); disegnaPassi(); disegnaBarra(); if(!quiet) vibra(); }
function apriCarrello(){ vista='cart'; H.dataset.sp='cart'; window.scrollTo(0,0); disegnaCarrello(); disegnaBarra(); }
function apriExtra(){ vista='extra'; H.dataset.sp='extra'; try{ g('setTab')('prev'); }catch(e){} window.scrollTo(0,0); disegnaBarra(); }
function apriDoc(){ vista='doc'; H.dataset.sp='doc'; try{ g('setTab')('prev'); }catch(e){} window.scrollTo(0,0); adattaFoglio(); disegnaBarra(); }
function adattaFoglio(){ var s=document.querySelector('#sheet'); if(!s) return; s.style.zoom=Math.min(1,(window.innerWidth-24)/820); }

function fatto(p){ var q=g('quote')||{}, att=!!g('attivo');
  if(p==='cli') return !!(q.cliente&&q.cliente.nome);
  if(p==='prod') return att;
  if(p==='mis'){ var b=$('bAddNow'); return att && b && !b.disabled; }
  return false; }
function disegnaPassi(){ var st=$('smSteps'); if(!st) return; if(vista!=='conf'){ st.innerHTML=''; return; }
  var h=PASSI.map(function(p){ var on=p[0]===passo, ok=fatto(p[0]); return '<button type="button" data-sp="'+p[0]+'" class="'+(on?'on':'')+(ok?' ok':'')+'"><span>'+(ok&&!on?'✓':p[1])+'</span>'+p[2]+'</button>'; }).join('');
  if(st.innerHTML!==h) st.innerHTML=h; }
function disegnaBarra(){ var b=$('smBot'); if(!b) return; var h='', att=!!g('attivo');
  if(vista==='conf'){ var i=PASSI.findIndex(function(p){ return p[0]===passo; }), nx=PASSI[i+1];
    if(passo==='cli') h='<div class="smP"><small>'+(righe().length?righe().length+' prodotti nel preventivo':'Nuovo preventivo')+'</small><b>'+(fatto('cli')?esc((g('quote').cliente||{}).nome):'Cliente da indicare')+'</b></div><button type="button" class="smB pri" data-sp="prod">Scegli il prodotto ›</button>';
    else if(passo==='prod') h='<div class="smP"><small>Prodotto</small><b>'+(att?esc(nomeProd()):'Scegli un modello')+'</b></div><button type="button" class="smB pri" data-sp="mis" '+(att?'':'disabled')+'>Misure ›</button>';
    else { var a=$('bAddNow'), ok=a&&!a.disabled, pr=($('addNowP')||{}).innerText||'';
      h='<div class="smP"><small>'+esc(nomeProd())+'</small><b>'+esc(pr.replace(/^Totale:\s*/,'')||(a&&a.title)||'Completa le misure')+'</b></div>'+(nx?'<button type="button" class="smB" data-sp="'+nx[0]+'">'+nx[2]+' ›</button>':'')+'<button type="button" class="smB pri" data-sm="add" '+(ok?'':'disabled')+'>'+(g('editIdx')>=0?'✓ Aggiorna':'＋ Aggiungi')+'</button>'; } }
  else if(vista==='cart'){ var t=tot(); h='<div class="smP"><small>Totale IVA inclusa</small><b>'+eurF(t.totale)+'</b></div><button type="button" class="smB pri" data-sm="salva" '+(righe().length?'':'disabled')+'>💾 Salva</button>'; }
  else if(vista==='extra') h='<button type="button" class="smB" data-sm="cart">‹ Carrello</button><button type="button" class="smB pri" data-sm="doc">📄 Vedi il preventivo</button>';
  else h='<button type="button" class="smB" data-sm="cart">‹ Carrello</button><button type="button" class="smB pri" data-sm="pdf">🖨 PDF</button>';
  if(b.dataset.h!==h){ b.dataset.h=h; b.innerHTML=h; } }
function nomeProd(){ try{ var c=g('cfg')||{}; var t=(document.querySelector('#pDim h2')||{}).textContent||''; return t.trim()||c.nome||c.modello||'Prodotto'; }catch(e){ return 'Prodotto'; } }
function disegnaCarrello(){ var v=$('smCartV'); if(!v) return; var R=righe(), t=tot(), q=g('quote')||{};
  v.innerHTML='<div class="smCli"><span class="smAv">'+esc(((q.cliente||{}).nome||'?').split(/\s+/).slice(0,2).map(function(w){ return w[0]||''; }).join('').toUpperCase())+'</span><div><b>'+esc((q.cliente||{}).nome||'Cliente da indicare')+'</b><small>'+esc(q.numero||'numero assegnato al salvataggio')+'</small></div><button type="button" class="smLink" data-sp="cli">Modifica</button></div>'
   +'<h2 class="smH">Prodotti ('+R.length+')</h2>'
   +(R.length?R.map(function(l,i){ var p=0; try{ p=g('prezzoRiga')(l); }catch(e){}
      return '<div class="smRiga"><div class="smR1"><b>'+esc(l.titolo)+'</b><span>'+(l.omaggio?'omaggio':eurF(p))+'</span></div>'+(l.sotto?'<small>'+esc(l.sotto)+'</small>':'')
        +'<div class="smAz">'+(l.cfg?'<button type="button" data-edit="'+i+'">✏️ Modifica</button>':'')+'<button type="button" data-dup="'+i+'">⧉ Duplica</button><button type="button" class="rosso" data-delask="'+i+'">🗑 Togli</button></div></div>'; }).join('')
     :'<p class="smVuoto">Il carrello è vuoto: configura un prodotto e aggiungilo.</p>')
   +'<button type="button" class="smAdd" data-sp="prod">＋ Aggiungi un prodotto</button>'
   +(R.length?'<div class="smTot">'+(t.sc?'<div><span>Sconto</span><span>− '+eurF(t.sc)+'</span></div>':'')+'<div><span>Imponibile</span><span>'+eurF(t.imp)+'</span></div><div><span>IVA</span><span>'+eurF(t.iva)+'</span></div><div class="g"><span>Totale</span><span>'+eurF(t.totale)+'</span></div></div>'
     +'<button type="button" class="smExtra" data-sm="extra"><span>📎</span><span><b>Schede prodotto, informative e allegati</b><small>'+((q.allegati||[]).length?(q.allegati||[]).length+' allegati · ':'')+'anche sconto, pagamento, bonus e motivo</small></span><i>›</i></button>'
     +'<div class="smAzioni"><button type="button" data-sm="doc">📄 Vedi il preventivo</button><button type="button" data-sm="pdf">🖨 Stampa / PDF</button><button type="button" data-sm="avvisa">📣 Avvisa il cliente</button><button type="button" data-sm="nuovo">✚ Nuovo preventivo</button></div>':'');
  disegnaBarra(); }
function giro(){ if(window.print!==pdfSmart) window.print=pdfSmart; if(schedeIncluse()){ try{ g('salvaBozza')(); g('renderPrev')(); }catch(e){} } var R=righe(), n=R.length, att=!!g('attivo'), N=$('smN'); if(N){ N.textContent=n; N.hidden=!n; }
  var q=g('quote')||{}, T=$('smTitolo'), S=$('smSub'); if(T) T.textContent=q.numero||'Nuovo preventivo'; if(S) S.textContent=(q.cliente&&q.cliente.nome)||'';
  if(ultN>=0 && n>ultN && vista==='conf'){ ultN=n; apriCarrello(); vibra(); return; }
  if(n!==ultN){ ultN=n; if(vista==='cart') disegnaCarrello(); }
  if(att && !ultAtt && vista==='conf' && passo==='prod'){ ultAtt=att; setTimeout(function(){ vai('mis'); },250); return; }
  ultAtt=att;
  /* "Modifica" dal carrello: il configuratore torna al punto 1 → apro le misure */
  if(vista==='cart' && modClick && Date.now()-modClick<4000 && g('editIdx')>=0){ modClick=0; vai('mis'); return; }
  if((vista==='doc'||vista==='extra') && $('t-prev') && $('t-prev').hidden){ apriCarrello(); return; }
  disegnaPassi(); disegnaBarra(); }

document.addEventListener('click',function(e){ if(e.target.closest&&e.target.closest('#smCartV [data-edit]')) modClick=Date.now(); },true);
document.addEventListener('click',function(e){ var b=e.target.closest&&e.target.closest('[data-sp],[data-sm]'); if(!b||!b.closest('#smTop,#smSteps,#smBot,#smCartV')) return;
  if(b.dataset.sp){ vai(b.dataset.sp); return; }
  var a=b.dataset.sm, click=function(id){ var x=$(id); if(x) x.click(); };
  if(a==='esci'){ if(vista==='doc'||vista==='extra'){ apriCarrello(); return; } if(vista==='cart' || passo==='cli'){ if(window.MOLAndroid&&MOLAndroid.chiudiConf){ MOLAndroid.chiudiConf(); return; } location.href='app.html'; return; } var i=PASSI.findIndex(function(p){ return p[0]===passo; }); vai(PASSI[Math.max(0,i-1)][0]); return; }
  if(a==='cart'){ apriCarrello(); return; }
  if(a==='add'){ click('bAddNow'); return; }
  if(a==='salva'){ click('bSave'); return; }
  if(a==='pdf'){ click('bPrint'); return; }
  if(a==='avvisa'){ click('bAvvisa'); return; }
  if(a==='doc'){ apriDoc(); return; }
  if(a==='extra'){ apriExtra(); return; }
  if(a==='nuovo'){ click('bNuovoTop'); setTimeout(function(){ if(!righe().length) vai('cli'); },600); return; } });
window.addEventListener('resize',function(){ if(vista==='doc') adattaFoglio(); });
/* tasto indietro del telefono: un passo indietro invece di uscire */
try{ history.pushState({sm:1},''); }catch(e){}
window.addEventListener('popstate',function(){ if(document.querySelector('.modal,.dlg,[role="dialog"]:not([hidden])')) { try{ history.pushState({sm:1},''); }catch(e){} return; }
  if(vista==='doc'||vista==='extra'){ apriCarrello(); } else if(vista==='cart'){ vai('prod'); } else if(passo!=='cli'){ var i=PASSI.findIndex(function(p){ return p[0]===passo; }); vai(PASSI[Math.max(0,i-1)][0]); } else { location.href='app.html'; return; }
  try{ history.pushState({sm:1},''); }catch(e){} });
/* PDF: sul telefono la stampa del browser non funziona nell'app → creo il PDF vero e lo offro da condividere o salvare */
function foglioPdf(blob,nome){ var o=document.getElementById('smPdf'); if(o) o.remove(); o=document.createElement('div'); o.id='smPdf';
  var file=null; try{ file=new File([blob],nome,{type:'application/pdf'}); }catch(e){}
  var puo=!!(file&&navigator.canShare&&navigator.canShare({files:[file]})), url=URL.createObjectURL(blob);
  o.innerHTML='<div class="smSheet"><div class="smGrip"></div><b>📄 '+esc(nome)+'</b><small>'+Math.max(1,Math.round(blob.size/1024))+' KB · pronto</small>'
    +(puo?'<button type="button" class="smB pri" data-pdfsh>📤 Condividi (WhatsApp, email, Drive…)</button>':'')
    +'<a class="smB'+(puo?'':' pri')+'" href="'+url+'" download="'+esc(nome)+'">⬇️ Salva sul telefono</a><a class="smB" href="'+url+'" target="_blank" rel="noopener">👁 Apri</a><button type="button" class="smB" data-pdfx>Chiudi</button></div>';
  document.body.appendChild(o);
  o.addEventListener('click',function(e){ if(e.target===o||e.target.closest('[data-pdfx]')){ o.remove(); return; }
    if(e.target.closest('[data-pdfsh]')) navigator.share({files:[file],title:nome}).catch(function(x){ if(!x||x.name!=='AbortError') alert('Condivisione non riuscita: '+(x&&x.message||x)); }); }); }
async function pdfSmart(){ if(schedeIncluse()){ try{ g('salvaBozza')(); }catch(e){} } var f=g('pdfPreventivo'); if(typeof f!=='function'){ try{ return g('stampaPdf')(); }catch(e){ return; } }
  attesa(true); try{ var b=await f(); var nome=(function(){ try{ return g('nomeDoc')(); }catch(e){ return 'Preventivo'; } })()+'.pdf'; attesa(false); foglioPdf(b,nome); }
  catch(e){ attesa(false); alert('PDF non riuscito: '+(e&&e.message||e)); } }
function attesa(on){ var w=document.getElementById('smWait'); if(!on){ if(w) w.remove(); return; } if(w) return; w=document.createElement('div'); w.id='smWait'; w.innerHTML='<div class="smSpin"></div><b>Preparo il PDF…</b>'; document.body.appendChild(w); }
window.print=function(){ pdfSmart(); };
var t0=setInterval(function(){ if(monta()){ clearInterval(t0); try{ window.MOLAndroid&&MOLAndroid.confPronto&&MOLAndroid.confPronto(); }catch(e){} } },150);
/* app Android: il configuratore resta aperto in sottofondo; l'app chiede di aprire un preventivo (o uno nuovo) senza ricaricare la pagina */
window.MOL_APRI=function(h){ var P=new URLSearchParams(String(h||'').replace(/^#/,'')), cid=P.get('cliente'), pid=P.get('preventivo'), nuovo=P.get('nuovo')==='1';
  var CRM=g('CRM'); attesa0(true);
  return Promise.resolve(CRM&&CRM.avvia&&CRM.avvia()).catch(function(){}).then(function(){
    var c=cid&&CRM?CRM.cliente(cid):null, nP=g('nuovoPreventivo'), toast=g('toast')||function(){};
    (0,eval)('editIdx=-1;attivo=false;');
    var p=c&&pid?CRM.preventivo(c,pid):null, q;
    if(p&&p.quote){ q=Object.assign(nP(), JSON.parse(JSON.stringify(p.quote))); q.clienteId=c.id; window.__molQ=q; (0,eval)('quote=window.__molQ'); delete window.__molQ;
      try{ g('recuperaAllegati')(c,p); }catch(e){} toast('Preventivo '+(p.numero||'')+' aperto'); }
    else { try{ g('nuovoDaZero')(); }catch(e){ window.__molQ=nP(); (0,eval)('quote=window.__molQ'); delete window.__molQ; }
      q=g('quote');
      if(p){ q.id=p.id; if(p.titolo) q.motivo={titolo:'', testo:p.titolo}; }
      if(c){ q.clienteId=c.id; Object.assign(q.cliente,{nome:c.nome,indirizzo:c.indirizzo||'',tel:c.tel||'',email:c.email||'',cf:c.cf||'',cantiere:c.cantiere||''}); } }
    try{ g('salvaBozza')(); }catch(e){} try{ g('renderAll')(); }catch(e){ try{ g('renderMini')(); g('renderCliente')(); }catch(_){} }
    attesa0(false);
    if(p&&p.quote&&righe().length) apriCarrello(); else vai(c?'prod':'cli',true);
  }); };
function attesa0(on){ var w=document.getElementById('smWait'); if(!on){ if(w) w.remove(); return; } if(w) return; w=document.createElement('div'); w.id='smWait'; w.innerHTML='<div class="smSpin"></div><b>Apro…</b>'; document.body.appendChild(w); }
})();

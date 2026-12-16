'use strict';
// Onglet Gestion flux : une carte par entrée, ses items et leur débit.

const renderFlux=()=>{
  const D=derive(),IN=inlets(),G=suggest(D);
  const opts=sel=>IN.map(i=>'<option value="'+esc(i.key)+'"'+(i.key===sel?' selected':'')+'>'+esc(i.nom)+'</option>').join('');
  const total=S.flux.reduce((a,f)=>a+f.debit,0),unpl=[...D.fx.keys()].filter(k=>!D.loc.has(k)).length;
  const hOver=S.halls.filter((_,i)=>hallOver(D,i)).length,sHot=IN.filter(i=>D.inLoad.get(i.key)>i.cap*0.9).length;
  $('fluxTiles').innerHTML=tile(fmt(total)+' /min','débit total entrant')+tile(D.fx.size,'items différents reçus')+tile(unpl,'items sans conteneur',unpl>0)+tile(sHot,'entrées au-delà de 90 %',sHot>0)+tile(hOver,'halls en surcharge',hOver>0);
  $('fluxEmpty').innerHTML=S.flux.length?'':'Aucun flux pour l\'instant. Clique « Ajouter un item » sur une carte, ou <button data-a="demo">charge un exemple</button> pour voir l\'outil rempli.';
  const row=f=>{
    const k=norm(f.item),l=D.loc.get(k),id=esc(f.id),hot=l&&hallOver(D,l[0].hi),ik=inletKey(f),g=!l&&G.get(k);
    const info=l?'<small>'+esc(where(D,k))+(hot?' · <span class="x">hall saturé</span>':'')+'</small>':'<small class="w">Pas de conteneur</small>';
    return '<div class="fr'+(f.id===fresh?' new':'')+'" data-fid="'+id+'"><span class="grip" draggable="true" title="Glisser vers une autre entrée">'+(ico(f.item)||'<span aria-hidden="true">⋮⋮</span>')+'</span>'
      +'<span class="fn">'+goto(f.item,'<b title="'+esc(f.item)+'">'+esc(f.item)+'</b>')+info+'</span>'
      +'<input type="number" min="0" step="any" list="rates" inputmode="decimal" data-a="flux-debit" data-id="'+id+'" data-k="fd-'+id+'" value="'+f.debit+'" aria-label="Débit de '+esc(f.item)+' par minute" title="Débit /min">'
      +'<select class="mv" data-a="flux-src" data-id="'+id+'" aria-label="Déplacer '+esc(f.item)+' vers une autre entrée" title="Déplacer vers…"><option value="">⇄</option>'+IN.filter(i=>i.key!==ik).map(i=>'<option value="'+esc(i.key)+'">'+esc(i.nom)+'</option>').join('')+'</select>'
      +'<button data-a="flux-del" data-id="'+id+'" aria-label="Supprimer '+esc(f.item)+'" title="Supprimer">×</button>'
      +(l?'':'<div class="pl">'+(g?placeBtn(f.item,g):'')+placeSelect(f.item,g?'Autre hall…':'Placer dans un hall…')+'</div>')+'</div>';
  };
  const card=(key,nom,cap,list,s)=>{
    const load=list.reduce((a,f)=>a+f.debit,0),pct=cap?load/cap*100:0,c=pct>100?'x':pct>90?'w':'';
    return '<article class="inc card'+(c?c==='x'?' full':' hot':'')+'" data-in="'+esc(key)+'"><div class="ih"><h3>'+esc(nom)+(s&&!built(s)?' <span class="badge w">pas encore construite</span>':'')+'</h3><span class="v">'+fmt(load)+(cap?' / '+fmt(cap)+' /min · '+Math.round(pct)+' %':' /min')+'</span></div>'
      +(cap?'<div class="tr"><i class="'+c+'" style="width:'+Math.min(pct,100)+'%"></i><s style="left:90%"></s></div>':'<p class="hint" style="margin:0">Déplace ces items vers une entrée avec ⇄.</p>')
      +list.map(row).join('')+(s?'<button class="addf" data-addin="'+esc(key)+'">+ Ajouter un item</button>':'')+'</article>';
  };
  const byIn=new Map(IN.map(i=>[i.key,[]])),orph=[];
  S.flux.forEach(f=>(byIn.get(inletKey(f))||orph).push(f));
  $('inlets').innerHTML=IN.map(i=>card(i.key,i.nom,i.cap,byIn.get(i.key),i.s)).join('')+(orph.length?card('','Source supprimée',0,orph,null):'')||'<p class="hint">Aucune source : ajoute-en une dans Gestion répartiteurs.</p>';
  $('allSum').textContent='Tous les flux ('+S.flux.length+')';
  $('hallBars').innerHTML=S.halls.map((h,i)=>hallBars(D,i,'Hall '+hl(i)+(oneSide()?' · ':''))).join('');
  $('hallHint').textContent=oneSide()?'Chaque tapis a sa propre capacité : la voie 1 des sources alimente le tapis gauche, la voie 2 le droit. Une source à conteneur industriel partage ses items entre les deux ; une source à 2 conteneurs envoie chaque item sur sa seule voie.':'Capacité d\'un hall : ses 2 tapis.';
  const ord=new Map(S.sources.map((s,i)=>[s.id,i]));
  const rows=[...S.flux].sort((a,b)=>((ord.has(a.source)?ord.get(a.source):99)-(ord.has(b.source)?ord.get(b.source):99))||a.item.localeCompare(b.item,'fr'));
  $('fluxTable').innerHTML=rows.length?'<div class="scroll"><table class="stack"><thead><tr><th>Item</th><th>Débit /min</th><th>Source</th><th>Stocké dans</th><th></th></tr></thead><tbody>'+rows.map(f=>{
    const k=norm(f.item),w=where(D,k),id=esc(f.id),known=ord.has(f.source);
    return '<tr><td>'+ico(f.item)+'<b>'+esc(f.item)+'</b></td><td><input type="number" min="0" step="any" data-a="flux-debit" data-id="'+id+'" data-k="ft-'+id+'" value="'+f.debit+'" aria-label="Débit de '+esc(f.item)+'"></td><td><select data-a="flux-src" data-id="'+id+'" data-k="fs-'+id+'" aria-label="Source de '+esc(f.item)+'">'+(known?'':'<option value="" selected>Source supprimée</option>')+opts(inletKey(f))+'</select></td><td>'+(w?esc(w):'<span class="w">Pas de conteneur</span>')+'</td><td><button data-a="flux-del" data-id="'+id+'">Supprimer</button></td></tr>';
  }).join('')+'</tbody></table></div>':'<p class="hint" style="margin:0">Aucun flux.</p>';
};
RENDER.push(renderFlux);

// Fusionne si l'item existe déjà sur l'entrée d'arrivée.
const moveFlux=(f,p)=>{
  const sep=isSep(S.sources.find(s=>s.id===p.source));
  const same=S.flux.find(x=>x!==f&&norm(x.item)===norm(f.item)&&x.source===p.source&&(!sep||x.lane===p.lane));
  f.source=p.source;f.lane=p.lane;
  if(same){same.debit+=f.debit;S.flux.splice(S.flux.indexOf(f),1);}
};
// Ajout d'un item sur une entrée : il arrive à 0 /min, et son champ de débit (préfixe pre) est sélectionné.
const addTo=(key,item,pre)=>{
  if(pending){S=pending;pending=null;}
  const p=parseIn(key);item=canon(item).slice(0,60);
  if(!item||!S.sources.some(s=>s.id===p.source))return;
  let f=S.flux.find(x=>norm(x.item)===norm(item)&&inletKey(x)===key);
  if(!f){f={id:uid(),item,debit:0,source:p.source,lane:p.lane};S.flux.push(f);}
  fresh=f.id;refresh();
  setTimeout(()=>{const el=document.querySelector('[data-k="'+(pre||'fd-')+CSS.escape(f.id)+'"]');if(el){el.focus();try{el.select();}catch(e){}}},30);
};
ACT['flux-debit']=(el,id)=>{const f=S.flux.find(x=>x.id===id);if(!f)return false;f.debit=Math.max(0,Number(el.value)||0);};
ACT['flux-src']=(el,id)=>{const f=S.flux.find(x=>x.id===id),p=parseIn(el.value);if(!f||!p.source)return false;moveFlux(f,p);};
ACT['flux-del']=(el,id)=>{const i=S.flux.findIndex(x=>x.id===id);if(i<0)return false;const old=S.flux[i];S.flux.splice(i,1);undo('Flux « '+esc(old.item)+' » supprimé.',()=>S.flux.splice(i,0,old));};
ACT['demo']=()=>{const snap=JSON.stringify(S);demo();undo('Exemple chargé : 10 flux et 9 conteneurs. La poutre en acier n\'a volontairement pas de conteneur.',()=>{S=JSON.parse(snap);});};

$('inlets').addEventListener('click',e=>{const b=e.target.closest('[data-addin]');if(b)pkOpen(b,v=>addTo(b.dataset.addin,v));});
// Glisser un item par son icône vers une autre carte.
let dragId='';
const dropOff=()=>document.querySelectorAll('.inc.drop').forEach(c=>c.classList.remove('drop'));
$('inlets').addEventListener('dragstart',e=>{const g=e.target.closest('.grip');if(!g)return;const r=g.closest('.fr');dragId=r.dataset.fid;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',dragId);try{e.dataTransfer.setDragImage(r,20,20);}catch(_){}});
$('inlets').addEventListener('dragend',()=>{dragId='';dropOff();});
$('inlets').addEventListener('dragover',e=>{const c=e.target.closest('.inc[data-in]');if(!c||!dragId||!c.dataset.in)return;e.preventDefault();e.dataTransfer.dropEffect='move';if(!c.classList.contains('drop')){dropOff();c.classList.add('drop');}});
$('inlets').addEventListener('drop',e=>{
  const c=e.target.closest('.inc[data-in]');if(!c||!dragId||!c.dataset.in)return;
  e.preventDefault();dropOff();if(pending){S=pending;pending=null;}
  const f=S.flux.find(x=>x.id===dragId);dragId='';
  if(!f||inletKey(f)===c.dataset.in)return;
  fresh='';moveFlux(f,parseIn(c.dataset.in));refresh();
});

const demo=()=>{
  const by=n=>S.sources.find(s=>norm(s.nom)===norm(n))||S.sources[0];
  if(!S.sources.length)return;
  const ex=[['Plaque de fer',240,'Convoyeurs'],['Barre de fer',180,'Convoyeurs'],['Vis',600,'Convoyeurs'],['Béton',240,'Camions'],['Câble',120,'Camions'],['Fil électrique',300,'Camions'],['Plaque de fer renforcée',30,'Train'],['Rotor',20,'Train'],['Cadre modulaire',15,'Train'],['Poutre en acier',90,'Train']];
  ex.forEach(([i,d,s])=>S.flux.push({id:uid(),item:i,debit:d,source:by(s).id,lane:0}));
  const place=[[0,'Vis'],[0,'Plaque de fer'],[1,'Fil électrique'],[1,'Béton'],[2,'Barre de fer'],[2,'Câble'],[3,'Plaque de fer renforcée'],[3,'Rotor'],[3,'Cadre modulaire']];
  place.forEach(([h,it])=>{const H=S.halls[Math.min(h,S.halls.length-1)],i=H.items.findIndex(x=>!norm(x));if(i>=0)setSlot(H,i,it);});
};

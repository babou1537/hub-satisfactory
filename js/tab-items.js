'use strict';
// Onglet Items : tout le catalogue par rubrique, et la fiche de l'item choisi
// (stockage, chantier, flux entrants, réglages des répartiteurs).

const ITKEY='hubSatisfactory.items';
let itS={q:'',cat:'',f:'all',sel:''};
try{Object.assign(itS,JSON.parse(localStorage.getItem(ITKEY))||{});}catch(e){}
const itSave=()=>{try{localStorage.setItem(ITKEY,JSON.stringify({cat:itS.cat,f:itS.f,sel:itS.sel}));}catch(e){}};
const IT_F={all:'Tous',stock:'Stockés',recu:'Reçus',sans:'Sans conteneur'};
const itSelect=n=>{itS.sel=norm(n);itS.q='';itSave();};

const renderItems=()=>{
  const D=derive(),q=norm(itS.q);
  const keep=x=>{const k=norm(x.nom);
    if(q&&!k.includes(q)&&!norm(x.cat).includes(q))return false;
    return itS.f==='all'||(itS.f==='stock'&&D.loc.has(k))||(itS.f==='recu'&&D.fx.has(k))||(itS.f==='sans'&&D.fx.has(k)&&!D.loc.has(k));};
  const hits=ITEMS.filter(keep),n=c=>hits.filter(x=>x.cat===c).length;
  if(itS.cat&&!n(itS.cat))itS.cat='';
  if(document.activeElement!==$('itq'))$('itq').value=itS.q;
  $('itf').innerHTML=Object.entries(IT_F).map(([k,l])=>'<button data-itf="'+k+'" aria-pressed="'+(itS.f===k)+'">'+l+'</button>').join('');
  $('itCats').innerHTML=['',...CATS].map(c=>{const f=c&&ITEMS.find(x=>x.cat===c),k=c?n(c):hits.length;
    return '<button type="button" data-itcat="'+esc(c)+'" aria-pressed="'+(itS.cat===c)+'"'+(k?'':' disabled')+'>'+(f?'<img src="'+ICON+f.ic+'.png" alt="">':'')+'<span>'+esc(c||'Tout')+'</span><small>'+k+'</small></button>';}).join('');
  const show=hits.filter(x=>!itS.cat||x.cat===itS.cat);
  $('itGrid').innerHTML=show.length?(itS.cat?[itS.cat]:CATS).map(c=>{const xs=show.filter(x=>x.cat===c);if(!xs.length)return'';
    return '<h4>'+esc(c)+'</h4><div class="pk-grid">'+xs.map(x=>{const k=norm(x.nom),w=where(D,k),f=D.fx.get(k);
      return '<button type="button" class="pk-it'+(k===itS.sel?' cur':'')+(w||f?'':' idle')+'" data-it="'+esc(x.nom)+'" title="'+esc(x.nom)+'"><img src="'+ICON+x.ic+'.png" alt="" loading="lazy"><span>'+esc(x.nom)+'</span>'+(w?'<em>'+esc(w)+'</em>':'')+(f?'<small>'+fmt(f.total)+' /min</small>':'')+'</button>';}).join('')+'</div>';}).join(''):'<p class="hint">Aucun item ne correspond.</p>';
  $('itDetail').innerHTML=itemCard(D);
};
RENDER.push(renderItems);

const itemCard=D=>{
  const x=BY.get(itS.sel);
  if(!x)return '<p class="hint">Choisis un item dans la grille pour voir où il est stocké, d\'où il arrive et où en est son chantier.</p>';
  const k=itS.sel,l=D.loc.get(k)||[],fl=S.flux.filter(f=>norm(f.item)===k),tot=fl.reduce((a,f)=>a+f.debit,0),G=suggest(D).get(k);
  let h='<div class="idh"><img src="'+ICON+x.ic+'.png" alt=""><div><h3>'+esc(x.nom)+'</h3><span class="badge">'+esc(x.cat)+'</span></div></div>';
  // Stockage et chantier
  h+='<div><h4>Stockage</h4>';
  if(l.length){
    if(l.length>1)h+='<p class="x">En double : '+esc(where(D,k))+'. Seul le premier sur la voie reçoit les items.</p>';
    l.forEach(p=>{const hall=S.halls[p.hi],m=hall.ck[p.ci];
      h+='<p><b>Conteneur '+slotName(p.hi,p.ci)+'</b> · hall '+hl(p.hi)+', '+rank(p.hi)+' sur la voie</p>'
        +'<div class="iact"><button class="ckb'+(m===FULL_ITEM?' full':'')+'" style="width:auto" data-a="ck-open" data-t="slot" data-id="'+esc(hall.id)+'" data-i="'+p.ci+'"><span>'+(m===FULL_ITEM?'✓ En service':'Chantier '+nbits(m)+'/'+STEPS_ITEM.length)+'</span>'+prog(m,STEPS_ITEM.length)+'</button><button data-a="slot-clear" data-id="'+esc(hall.id)+'" data-i="'+p.ci+'">Libérer le conteneur</button></div>';});
    h+='<div class="bars" style="margin-top:10px">'+hallBars(D,l[0].hi,oneSide()?'Tapis ':'Hall '+hl(l[0].hi),['gauche','droit'])+'</div>';
  }else{
    h+='<p class="'+(fl.length?'w':'hint')+'">Pas de conteneur'+(fl.length?' : il part en quarantaine.':'.')+'</p>';
    if(G)h+='<p class="hint">'+esc(sugText(G))+'</p>';
    h+='<div class="iact">'+(G?placeBtn(x.nom,G):'')+placeSelect(x.nom,G?'Autre hall…':'Placer dans…')+'</div>';
  }
  h+='</div>';
  // Flux entrants
  const IN=inlets(),have=new Set(fl.map(inletKey));
  h+='<div><h4>Arrive par'+(fl.length?' · '+fmt(tot)+' /min':'')+'</h4>'
    +(fl.length?fl.map(f=>'<div class="ifr"><span>'+esc(inletName(f))+(S.sources.find(s=>s.id===f.source&&!built(s))?' <span class="badge w">pas construite</span>':'')+'</span><input type="number" min="0" step="any" list="rates" inputmode="decimal" data-a="flux-debit" data-id="'+esc(f.id)+'" data-k="it-'+esc(f.id)+'" value="'+f.debit+'" aria-label="Débit depuis '+esc(inletName(f))+'"><button data-a="flux-del" data-id="'+esc(f.id)+'" aria-label="Supprimer ce flux">×</button></div>').join(''):'<p class="hint">Aucun flux déclaré.</p>')
    +(IN.some(i=>!have.has(i.key))?'<div class="iact"><select data-a="item-add-in" data-item="'+esc(x.nom)+'" aria-label="Ajouter une entrée pour '+esc(x.nom)+'"><option value="">+ Ajouter une entrée…</option>'+IN.filter(i=>!have.has(i.key)).map(i=>'<option value="'+esc(i.key)+'">'+esc(i.nom)+'</option>').join('')+'</select></div>':'')+'</div>';
  // Réglages des répartiteurs
  if(l.length){
    const L=builtLanes(),p=l[0];
    h+='<div><h4>Répartiteurs</h4><p>Répartiteur du hall '+hl(p.hi)+' : '+(oneSide()?'sortie gauche sur les voies 1, droite sur les voies 2':'sorties gauche et droite')+'. Répartiteur de fin : centre.</p><p class="hint">'+(L.length?L.length+' voie'+(L.length>1?'s':'')+' construite'+(L.length>1?'s':'')+' : '+esc(L.map(v=>v.nom).join(', '))+'.':'Aucune voie construite pour l\'instant.')+'</p></div>';
  }
  return h;
};

ACT['item-add-in']=el=>{if(!el.value)return false;addTo(el.value,el.dataset.item,'it-');return false;};
$('itq').addEventListener('input',()=>{itS.q=$('itq').value;renderItems();});
$('itf').addEventListener('click',e=>{const b=e.target.closest('[data-itf]');if(!b)return;itS.f=b.dataset.itf;itSave();renderItems();});
$('itCats').addEventListener('click',e=>{const b=e.target.closest('[data-itcat]');if(!b)return;itS.cat=b.dataset.itcat;itSave();renderItems();$('itGrid').scrollTop=0;});
$('itGrid').addEventListener('click',e=>{
  const b=e.target.closest('[data-it]');if(!b)return;
  itS.sel=norm(b.dataset.it);itSave();renderItems();
  if(innerWidth<1000)$('itDetail').scrollIntoView({behavior:'smooth',block:'start'});
});

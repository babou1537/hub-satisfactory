'use strict';
// Onglet Gestion HUB : halls, conteneurs, chantier en cours et placement des items reçus.

// Ce qui reste à faire en jeu, dans l'ordre : les sources en construction, puis les conteneurs.
const pendingWork=()=>{
  const src=S.sources.filter(s=>s.ck!==FULL_SRC).map(s=>({t:'src',id:s.id,s}));
  const slots=[];S.halls.forEach((h,hi)=>h.items.forEach((it,ci)=>{if(norm(it)&&h.ck[ci]!==FULL_ITEM)slots.push({t:'slot',id:h.id,hi,ci,it,m:h.ck[ci]});}));
  return{src,slots};
};

const renderHub=()=>{
  const D=derive(),q=norm($('find').value),G=suggest(D);
  const slots=S.halls.reduce((a,h)=>a+h.items.length,0),used=S.halls.reduce((a,h)=>a+h.items.filter(x=>norm(x)).length,0);
  const unplaced=[...D.fx].filter(([k])=>!D.loc.has(k)).sort((a,b)=>b[1].total-a[1].total);
  const over=S.halls.filter((_,i)=>hallOver(D,i)).length,dups=[...D.loc.values()].filter(l=>l.length>1).length;
  const W=pendingWork(),done=used-W.slots.length;
  $('hubTiles').innerHTML=tile(used+' / '+slots,'conteneurs occupés')+tile(done+' / '+used,'conteneurs terminés en jeu',W.slots.length>0)+tile(unplaced.length,'items reçus sans conteneur',unplaced.length>0)+tile(over,'halls en surcharge',over>0)+(dups?tile(dups,'items en double',1):'');
  $('hallOrder').textContent='Ordre des halls sur la voie : '+S.halls.map(h=>h.l).join(' → ')+'. Change-le avec ↑ ↓ sur chaque hall.';
  // Chantier en cours
  const n=W.src.length+W.slots.length;
  $('chantier').hidden=!n;
  $('ckSum').textContent='Chantier en cours : '+[W.slots.length?W.slots.length+' conteneur'+(W.slots.length>1?'s':''):'',W.src.length?W.src.length+' source'+(W.src.length>1?'s':''):''].filter(Boolean).join(' et ')+' à terminer';
  $('ckList').innerHTML=W.src.map(w=>{const b=nextStep(w.s.ck,STEPS_SRC.length);
      return '<div class="cr"><span aria-hidden="true">⛭</span><span class="fn"><b>Source '+esc(w.s.nom||'Sans nom')+' <span class="badge">'+srcState(w.s)+'</span></b><small>'+prog(w.s.ck,STEPS_SRC.length)+' Étape '+(b+1)+' : '+esc(STEPS_SRC[b].t)+'</small></span><button data-a="ck-open" data-t="src" data-id="'+esc(w.id)+'">Checklist</button></div>';}).join('')
    +W.slots.map(w=>{const b=nextStep(w.m,STEPS_ITEM.length);
      return '<div class="cr">'+(ico(w.it)||'<span></span>')+'<span class="fn"><b>'+slotName(w.hi,w.ci)+' · '+esc(w.it)+'</b><small>'+prog(w.m,STEPS_ITEM.length)+' Étape '+(b+1)+' : '+esc(STEPS_ITEM[b].t)+'</small></span><button data-a="ck-open" data-t="slot" data-id="'+esc(w.id)+'" data-i="'+w.ci+'">Checklist</button></div>';}).join('');
  $('halls').innerHTML=S.halls.map((h,hi)=>{
    const id=esc(h.id);
    const list=[...new Set(h.items.map(x=>x.trim()).filter(Boolean))];
    return '<article class="hall card"><div class="hh"><h3>Hall '+hl(hi)+' <small class="pos">'+(hi+1)+'<sup>'+(hi?'e':'er')+'</sup> sur la voie</small></h3><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button data-a="hall-up" data-id="'+id+'" aria-label="Avancer le hall '+hl(hi)+' sur la voie"'+(hi?'':' disabled')+'>↑</button><button data-a="hall-down" data-id="'+id+'" aria-label="Reculer le hall '+hl(hi)+' sur la voie"'+(hi<S.halls.length-1?'':' disabled')+'>↓</button><label>Conteneurs<input type="number" min="1" max="16" step="1" data-a="hall-n" data-id="'+id+'" data-k="hn-'+id+'" value="'+h.items.length+'"></label><button data-a="hall-del" data-id="'+id+'">Supprimer ce hall</button></div></div>'
      +hallBars(D,hi,oneSide()?'Tapis ':'',['gauche','droit'])
      +'<div class="slots">'+h.items.map((it,ci)=>{
        const k=norm(it),dup=k&&D.loc.get(k).length>1,f=k?D.fx.get(k):null,hit=q&&k&&k.includes(q),m=h.ck[ci];
        const cls=!k?'':dup?'dup':f?'ok':'nf',info=!k?'Libre':dup?'En double : '+where(D,k):f?fmt(f.total)+' /min':'Aucun flux',x=BY.get(k),nm=slotName(hi,ci);
        const ckb=k?'<button class="ckb'+(m===FULL_ITEM?' full':'')+'" data-a="ck-open" data-t="slot" data-id="'+id+'" data-i="'+ci+'" title="Checklist de chantier"><span>'+(m===FULL_ITEM?'✓ En service':'Chantier '+nbits(m)+'/'+STEPS_ITEM.length)+'</span>'+prog(m,STEPS_ITEM.length)+'</button>':'';
        return '<div class="slot '+cls+(hit?' hit':'')+'"><span class="sl">'+nm+(k?goto(it,ico(it)):'')+(x?'<span class="cat">'+esc(x.cat)+'</span>':'')+'</span><input data-pick data-a="slot" data-id="'+id+'" data-i="'+ci+'" data-k="s-'+id+'-'+ci+'" value="'+esc(it)+'" placeholder="Libre" aria-label="Conteneur '+nm+'" autocomplete="off"><span class="sf">'+esc(info)+'</span>'+ckb+'</div>';
      }).join('')+'</div>'
      +'<div class="filt"><span>Filtre de ses répartiteurs sur chaque voie : '+list.length+' item(s)</span><button data-a="copy" data-copy="'+esc(list.join('\n'))+'">Copier la liste</button></div></article>';
  }).join('');
  const all=[...new Set(S.halls.flatMap(h=>h.items.map(x=>x.trim()).filter(Boolean)))];
  $('endCopy').dataset.copy=all.join('\n');
  $('endCopy').textContent='Copier le filtre du répartiteur de fin ('+all.length+' items)';
  $('found').textContent=q?(D.loc.has(q)?$('find').value.trim()+' : '+where(D,q):[...D.loc.keys()].filter(k=>k.includes(q)).map(k=>{const it=S.halls[D.loc.get(k)[0].hi].items[D.loc.get(k)[0].ci];return it+' : '+where(D,k);}).join(' · ')||'Aucun conteneur pour cet item.'):'';
  $('placeAll').hidden=!G.size;
  $('placeAll').textContent='Tout placer selon les suggestions ('+G.size+')';
  $('unplaced').innerHTML=unplaced.length?unplaced.map(([k,o])=>{const g=G.get(k);
    return '<div class="up"><span>'+goto(o.nom,ico(o.nom)+'<b>'+esc(o.nom)+'</b>')+' · '+fmt(o.total)+' /min'+(g?'<small>'+esc(sugText(g))+'</small>':'<small class="w">Plus aucun conteneur libre.</small>')+'</span>'+(g?placeBtn(o.nom,g):'<span></span>')+placeSelect(o.nom,'Autre hall…')+'</div>';}).join(''):'<p class="hint" style="margin:0">Tous les items reçus ont un conteneur.</p>';
};
RENDER.push(renderHub);

const hallBy=id=>S.halls.find(x=>x.id===id);
ACT['hall-n']=(el,id)=>{const h=hallBy(id);if(!h)return false;const n=Math.min(16,Math.max(1,parseInt(el.value,10)||1));h.items=h.items.slice(0,n);h.ck=h.ck.slice(0,n);while(h.items.length<n){h.items.push('');h.ck.push(0);}};
ACT['hall-up']=ACT['hall-down']=(el,id)=>{const i=S.halls.findIndex(x=>x.id===id),j=i+(el.dataset.a==='hall-up'?-1:1);if(i<0||j<0||j>=S.halls.length)return false;[S.halls[i],S.halls[j]]=[S.halls[j],S.halls[i]];};
ACT['hall-del']=(el,id)=>{const i=S.halls.findIndex(x=>x.id===id);if(i<0||S.halls.length<2)return false;const old=S.halls[i];S.halls.splice(i,1);undo('Hall '+old.l+' supprimé.',()=>S.halls.splice(i,0,old));};
ACT['slot']=(el,id)=>{const h=hallBy(id);if(!h)return false;setSlot(h,+el.dataset.i,el.value.trim()?canon(el.value).slice(0,60):'');};
ACT['slot-clear']=(el,id)=>{const h=hallBy(id);if(!h)return false;setSlot(h,+el.dataset.i,'');};
// Premier conteneur libre du hall choisi.
ACT['place']=el=>{const h=hallBy(el.value);if(!h)return false;const i=h.items.findIndex(x=>!norm(x));if(i<0)return false;setSlot(h,i,el.dataset.item);};
ACT['place-at']=(el,id)=>{const h=hallBy(id),i=+el.dataset.i;if(!h||norm(h.items[i]))return false;setSlot(h,i,el.dataset.item);};
ACT['place-all']=()=>{
  const D=derive(),G=suggest(D);if(!G.size)return false;const snap=JSON.stringify(S);
  G.forEach((g,k)=>{const h=S.halls[g.hi];if(!norm(h.items[g.ci]))setSlot(h,g.ci,D.fx.get(k).nom);});
  undo(G.size+' item'+(G.size>1?'s':'')+' placé'+(G.size>1?'s':'')+' selon les suggestions.',()=>{S=JSON.parse(snap);});
};

$('hallAdd').addEventListener('click',()=>{if(S.halls.length>=10){say('10 halls au maximum.');return;}S.halls.push({id:uid(),l:freeLetter(new Set(S.halls.map(h=>h.l))),items:Array(8).fill(''),ck:Array(8).fill(0)});refresh();});
$('find').addEventListener('input',renderHub);

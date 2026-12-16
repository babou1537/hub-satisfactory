'use strict';
// Sélecteur d'items façon jeu : rubriques à gauche, grille d'icônes, filtre par la saisie.
// S'ouvre au clic ou dès qu'on tape dans un champ data-pick ; choisir = remplir le champ + « change ».
// Ouvert depuis un bouton (pkOpen(bouton, rappel)), il a son propre champ de recherche et appelle le rappel.
const pk=$('picker');
let pkIn=null,pkCb=null,pkCat='',pkQ='';
const pkPlace=()=>{
  if(!pkIn)return;if(!pkIn.isConnected){pkClose();return;}
  const r=pkIn.getBoundingClientRect(),W=innerWidth,H=innerHeight,w=Math.min(760,W-16);
  const below=H-r.bottom>=300||H-r.bottom>=r.top,h=Math.min(460,(below?H-r.bottom:r.top)-14);
  pk.style.width=w+'px';pk.style.left=Math.min(Math.max(8,r.left),W-w-8)+'px';pk.style.height=Math.max(180,h)+'px';
  pk.style.top=below?(r.bottom+4)+'px':'auto';pk.style.bottom=below?'auto':(H-r.top+4)+'px';
};
const pkRender=()=>{
  const q=norm(pkQ),cur=pkCb?'':norm(pkIn.value),D=derive();
  const match=x=>!q||norm(x.nom).includes(q)||norm(x.cat).includes(q);
  const hits=ITEMS.filter(match),n=c=>hits.filter(x=>x.cat===c).length;
  if(pkCat&&!n(pkCat))pkCat='';
  $('pkCats').innerHTML=['',...CATS].map(c=>{const f=c&&ITEMS.find(x=>x.cat===c),k=c?n(c):hits.length;
    return '<button type="button" data-pkcat="'+esc(c)+'" aria-pressed="'+(pkCat===c)+'"'+(k?'':' disabled')+'>'+(f?'<img src="'+ICON+f.ic+'.png" alt="">':'')+'<span>'+esc(c||'Tout')+'</span>'+(q?'<small>'+k+'</small>':'')+'</button>';}).join('');
  const show=hits.filter(x=>!pkCat||x.cat===pkCat);
  const top='<div class="pk-top"><span>'+(q?show.length+' résultat'+(show.length>1?'s':'')+' · Entrée pour le premier':'Clique un item, ou tape pour filtrer')+'</span>'+(pkIn.dataset.a==='slot'&&pkIn.value?'<button type="button" data-pkv="">Libérer le conteneur</button>':'')+'</div>';
  $('pkBody').innerHTML=top+(show.length?(pkCat?[pkCat]:CATS).map(c=>{const xs=show.filter(x=>x.cat===c);if(!xs.length)return'';
    return '<h4>'+esc(c)+'</h4><div class="pk-grid">'+xs.map(x=>{const k=norm(x.nom),w=where(D,k);
      return '<button type="button" class="pk-it'+(k===cur?' cur':'')+'" data-pkv="'+esc(x.nom)+'" title="'+esc(x.nom+(w?' · '+w:''))+'"><img src="'+ICON+x.ic+'.png" alt="" loading="lazy"><span>'+esc(x.nom)+'</span>'+(w?'<em>'+esc(w)+'</em>':'')+'</button>';}).join('')+'</div>';}).join(''):'<p class="hint">Aucun item du catalogue ne correspond. Le texte saisi sera gardé tel quel.</p>');
};
const pkOpen=(el,cb)=>{
  pkIn=el;pkCb=cb||null;const x=pkCb?null:BY.get(norm(el.value));pkQ=pkCb||x?'':el.value;pkCat=x?x.cat:'';
  const sr=$('pkSearch');sr.hidden=!pkCb;sr.value='';
  pk.hidden=false;pkPlace();pkRender();
  const c=pk.querySelector('.pk-it.cur');if(c)c.scrollIntoView({block:'center'});else $('pkBody').scrollTop=0;
  if(pkCb)sr.focus();
};
const pkClose=()=>{pk.hidden=true;pkIn=null;pkCb=null;};
const pkPick=v=>{
  const inp=pkIn,cb=pkCb;pkClose();if(!inp)return;
  if(cb){cb(v);return;}
  inp.value=v;inp.dispatchEvent(new Event('input',{bubbles:true}));inp.dispatchEvent(new Event('change',{bubbles:true}));
};
$('pkSearch').addEventListener('input',()=>{pkQ=$('pkSearch').value;pkCat='';pkRender();$('pkBody').scrollTop=0;});
$('pkSearch').addEventListener('keydown',e=>{
  const b=pk.querySelector('.pk-it');
  if(e.key==='Enter'){e.preventDefault();if(b&&pkQ)pkPick(b.dataset.pkv);}
  else if(e.key==='ArrowDown'&&b){e.preventDefault();b.focus();}
});
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('input[data-pick]');if(t&&pkIn!==t)pkOpen(t);});
document.addEventListener('input',e=>{
  const t=e.target;if(!e.isTrusted||!t.matches('input[data-pick]'))return;
  if(pkIn!==t)pkOpen(t);pkQ=t.value;pkCat='';pkRender();$('pkBody').scrollTop=0;
});
document.addEventListener('keydown',e=>{
  const t=e.target;if(!t.matches||!t.matches('input[data-pick]'))return;
  if(pk.hidden||pkIn!==t){if(e.key==='ArrowDown'){e.preventDefault();pkOpen(t);}return;}
  if(e.key==='Escape'){e.preventDefault();pkClose();}
  else if(e.key==='Tab')pkClose();
  else if(e.key==='ArrowDown'){const b=pk.querySelector('.pk-it');if(b){e.preventDefault();b.focus();}}
  else if(e.key==='Enter'){
    const b=pk.querySelector('.pk-it');
    if(pkQ&&b&&!BY.has(norm(t.value))){e.preventDefault();pkPick(b.dataset.pkv);}else pkClose();
  }
});
pk.addEventListener('mousedown',e=>{if(e.target.closest('button'))e.preventDefault();});
pk.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.pkcat!==undefined){pkCat=b.dataset.pkcat;pkRender();$('pkBody').scrollTop=0;return;}
  if(b.dataset.pkv!==undefined)pkPick(b.dataset.pkv);
});
pk.addEventListener('keydown',e=>{
  if(e.key==='Escape'){const i=pkIn;pkClose();if(i)i.focus();return;}
  const b=e.target.closest('.pk-it');if(!b)return;
  const all=[...pk.querySelectorAll('.pk-it')],i=all.indexOf(b),cols=Math.max(1,Math.round(b.parentElement.clientWidth/b.offsetWidth));
  const d={ArrowRight:1,ArrowLeft:-1,ArrowDown:cols,ArrowUp:-cols}[e.key];
  if(d){e.preventDefault();const nx=all[i+d];if(nx)nx.focus();else if(i+d<0&&pkIn)(pkCb?$('pkSearch'):pkIn).focus();}
});
document.addEventListener('pointerdown',e=>{if(!pk.hidden&&!pk.contains(e.target)&&e.target!==pkIn)pkClose();});
document.addEventListener('focusin',e=>{if(!pk.hidden&&!pk.contains(e.target)&&e.target!==pkIn)pkClose();});
addEventListener('resize',pkPlace);
addEventListener('scroll',e=>{if(!pk.contains(e.target))pkPlace();},true);

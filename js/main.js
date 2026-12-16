'use strict';
// Démarrage : écouteurs communs, onglets et premier rendu. Chargé en dernier.

document.addEventListener('change',e=>{const a=e.target.dataset&&e.target.dataset.a;if(a&&e.target.tagName!=='BUTTON')act(a,e.target);});
document.addEventListener('click',e=>{
  const g=e.target.closest('[data-goto]');if(g)itSelect(g.dataset.goto);
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='undo'){if(undoFn){undoFn();undoFn=null;say('');refresh();}return;}
  const a=b.dataset.a;if(!a)return;
  if(a==='copy'){copy(b.dataset.copy||'',b);return;}
  act(a,b);
});

const show=()=>{
  const t=cur();
  TABS.forEach(x=>{$(x).hidden=x!==t;});
  document.querySelectorAll('nav a').forEach(a=>{if(a.getAttribute('href')==='#'+t)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  if(t==='items')renderItems();
  if(t==='repartiteurs'){size3d();if(dirty3d)build3d();}
};
addEventListener('hashchange',show);

RENDER.forEach(f=>f());show();tick();
if(S.savedAt)$('saved').textContent='Dernière sauvegarde : '+new Date(S.savedAt).toLocaleString('fr-FR');

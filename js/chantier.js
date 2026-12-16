'use strict';
// Checklist de chantier : les étapes à faire en jeu, dans l'ordre, pour un conteneur ou une source.
// Le dialogue #ckDlg montre l'élément ckOpen ({t:'slot',id,ci} ou {t:'src',id}) et se met à jour au rendu.

let ckOpen=null;
const ckTarget=()=>{
  if(!ckOpen)return null;
  if(ckOpen.t==='src'){const s=S.sources.find(x=>x.id===ckOpen.id);return s?{s,m:s.ck,steps:STEPS_SRC}:null;}
  const hi=S.halls.findIndex(h=>h.id===ckOpen.id),h=S.halls[hi];
  if(!h||!norm(h.items[ckOpen.ci]))return null;
  return{h,hi,ci:ckOpen.ci,it:h.items[ckOpen.ci],m:h.ck[ckOpen.ci],steps:STEPS_ITEM};
};
const lanesTxt=L=>L.length?L.map(l=>l.nom).join(', '):'';

// Ce qu'il faut faire concrètement à chaque étape d'un conteneur.
const itemDetails=T=>{
  const D=derive(),L=builtLanes(),nm=slotName(T.hi,T.ci),it='« '+T.it+' »',one=oneSide();
  const fl=S.flux.filter(f=>norm(f.item)===norm(T.it));
  const off=[...new Set(fl.map(f=>S.sources.find(s=>s.id===f.source)).filter(s=>s&&!built(s)))];
  const noLane='<span class="w">Aucune voie construite pour l\'instant : coche l\'étape 1 de tes sources dans Gestion répartiteurs.</span>';
  return[
    'Diriger '+esc(it)+' vers la colonne '+nm+' du hall '+hl(T.hi)+'.',
    'Relier la colonne '+nm+' au Digital Storage.',
    'Conteneur industriel modifié en haut de la colonne '+nm+' : le régler sur '+esc(it)+'.',
    L.length?'Ajouter '+esc(it)+' au répartiteur du hall '+hl(T.hi)+' ('+rank(T.hi)+' sur la voie), '+(one?'sortie gauche sur les voies 1, sortie droite sur les voies 2':'sorties gauche et droite')+'. '+L.length+' répartiteur'+(L.length>1?'s':'')+' : '+esc(lanesTxt(L))+'.':noLane,
    L.length?'Ajouter '+esc(it)+' au centre du répartiteur de fin de chaque voie construite ('+L.length+').':noLane,
    fl.length?'Arrive par : '+fl.map(f=>esc(inletName(f))+' ('+fmt(f.debit)+' /min)').join(', ')+'.'+(off.length?' <span class="w">Pas encore construite : '+esc(off.map(s=>s.nom).join(', '))+'.</span>':''):'<span class="w">Aucun flux déclaré pour cet item : ajoute-le dans Gestion flux.</span>'
  ];
};
const srcDetails=s=>{
  const v=S.config.v,n=[...new Set(S.halls.flatMap(h=>h.items.filter(x=>norm(x))))].length;
  return[
    v+' voie'+(v>1?'s':'')+(v>1?' empilées':'')+' : '+(isSep(s)?'2 petits conteneurs d\'entrée':'conteneur industriel d\'entrée')+', merger d\'entrée, un répartiteur programmable par hall ('+S.halls.length+'), répartiteur de fin, boucle avec son tampon.',
    'Sur chaque voie, le répartiteur de chaque hall reçoit les items du hall : '+esc(S.halls.map(h=>h.l+' ('+h.items.filter(x=>norm(x)).length+')').join(', '))+'. Copie les listes depuis Gestion HUB.',
    'Centre : les '+n+' items des halls (bouton « Copier le filtre du répartiteur de fin » dans Gestion HUB). Gauche : Non défini, vers la quarantaine. Droite : Overflow, vers le broyeur.',
    'Relier '+esc(s.nom||'la source')+' au conteneur d\'entrée par '+v+' convoyeur'+(v>1?'s':'')+'.'
  ];
};

const renderCk=()=>{
  const dlg=$('ckDlg');if(!dlg.open)return;
  const T=ckTarget();if(!T){dlg.close();return;}
  const isSrc=ckOpen.t==='src',det=isSrc?srcDetails(T.s):itemDetails(T),nx=nextStep(T.m,T.steps.length);
  const key=isSrc?'src-'+T.s.id:T.h.id+'-'+T.ci;
  $('ckHead').innerHTML=isSrc?'Source '+esc(T.s.nom||'Sans nom')+' <span class="badge">'+srcState(T.s)+'</span>':(ico(T.it)||'')+slotName(T.hi,T.ci)+' · '+esc(T.it);
  $('ckIntro').textContent=isSrc?'Coche chaque étape une fois faite en jeu. Dès l\'étape 1, ses voies comptent comme construites dans les checklists des conteneurs.':'Coche chaque étape une fois faite en jeu, dans l\'ordre. Changer l\'item de ce conteneur remet la liste à zéro.';
  let g='';
  $('ckSteps').innerHTML=T.steps.map((st,b)=>{
    const on=T.m>>b&1,head=st.g&&st.g!==g?'<li class="g">'+esc(g=st.g)+'</li>':'';
    return head+'<li class="'+(on?'done':b===nx?'next':'')+'"><label><input type="checkbox" data-a="ck" data-b="'+b+'" data-k="ck-'+esc(key)+'-'+b+'"'+(on?' checked':'')+'><span class="n">'+(b+1)+'</span><span><b>'+esc(st.t)+'</b><small>'+det[b]+'</small></span></label></li>';
  }).join('');
  const W=pendingWork(),others=[...W.src,...W.slots].filter(w=>!(w.t===ckOpen.t&&w.id===ckOpen.id&&(w.t==='src'||w.ci===ckOpen.ci)));
  $('ckNext').hidden=!others.length;
  $('ckNext').textContent=others.length?'Suivant à terminer : '+(others[0].t==='src'?'source '+(others[0].s.nom||''):slotName(others[0].hi,others[0].ci)+' '+others[0].it)+' →':'';
  $('ckCopy').hidden=isSrc;
  $('ckCopy').dataset.copy=isSrc?'':T.it;
};
RENDER.push(renderCk);

const ckSet=fn=>{const T=ckTarget();if(!T)return false;const m=fn(T.m,(1<<T.steps.length)-1);if(m===T.m)return false;if(ckOpen.t==='src')T.s.ck=m;else T.h.ck[T.ci]=m;};
ACT['ck']=el=>ckSet(m=>el.checked?m|1<<+el.dataset.b:m&~(1<<+el.dataset.b));
ACT['ck-all']=()=>ckSet((m,f)=>f);
ACT['ck-none']=()=>ckSet(()=>0);
ACT['ck-open']=(el,id)=>{
  ckOpen=el.dataset.t==='src'?{t:'src',id}:{t:'slot',id,ci:+el.dataset.i};
  const dlg=$('ckDlg');if(!dlg.open)dlg.showModal();renderCk();
  return false;
};
$('ckNext').addEventListener('click',()=>{
  const W=pendingWork(),o=[...W.src,...W.slots].find(w=>!(w.t===ckOpen.t&&w.id===ckOpen.id&&(w.t==='src'||w.ci===ckOpen.ci)));
  if(!o)return;ckOpen=o.t==='src'?{t:'src',id:o.id}:{t:'slot',id:o.id,ci:o.ci};renderCk();
});

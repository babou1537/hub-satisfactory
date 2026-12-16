'use strict';
// Données : export, import, partage en direct (Firebase) et sauvegardes automatiques.

// Import et export
$('exp').addEventListener('click',()=>{
  save();const txt=JSON.stringify(S,null,2);
  try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'application/json'}));a.download='hub-data.json';document.body.appendChild(a);a.click();a.remove();
  say('Fichier hub-data.json exporté. Si rien ne s\'est téléchargé, utilise Copier le JSON.');}
  catch(e){say('Téléchargement impossible ici : utilise Copier le JSON.');}
});
$('cpy').addEventListener('click',e=>{save();copy(JSON.stringify(S,null,2),e.currentTarget);});
$('impb').addEventListener('click',()=>$('imp').click());
const applyData=(d,label)=>{const n=sanitize(d);if(!n){say('Ce fichier ne ressemble pas à des données du HUB.');return false;}const old=S;S=n;undo(label+' <span class="hint">('+(n.savedAt?new Date(n.savedAt).toLocaleString('fr-FR'):'date inconnue')+')</span>',()=>{S=old;});refresh();return true;};
$('imp').addEventListener('change',()=>{
  const f=$('imp').files[0];if(!f)return;
  const rd=new FileReader();
  rd.onload=()=>{try{applyData(JSON.parse(rd.result),'Données importées depuis '+esc(f.name)+'.');}catch(e){say('Fichier JSON illisible.');}$('imp').value='';};
  rd.readAsText(f);
});

// Partage en direct. Tout tient dans hubs/<salle> :
//   data     : l'état complet (JSON, avec « by » = l'onglet qui l'a écrit, pour ignorer son propre écho)
//   snaps/<t>, snapIdx/<t> : les sauvegardes et leur index (« type|résumé »)
// On écrit avec update(), jamais set(), pour ne pas effacer les sauvegardes. La salle est un code secret
// porté par le lien (?salle=…) puis gardé dans le navigateur. Le dernier qui modifie écrase l'autre.
const RKEY='hubSatisfactory.salle',FBJS='https://www.gstatic.com/firebasejs/10.12.2/';
const okRoom=r=>/^[a-z0-9]{12,40}$/.test(r||'');
let room=new URLSearchParams(location.search).get('salle');
if(okRoom(room)){try{localStorage.setItem(RKEY,room);}catch(e){}}
else{room=null;try{room=localStorage.getItem(RKEY);}catch(e){}if(!okRoom(room))room=null;}
const liveLink=()=>location.origin+location.pathname+'?salle='+room+location.hash;
const setLive=t=>{$('livest').textContent=t;};
const busy=()=>{const a=document.activeElement;return!!(a&&a.dataset&&a.dataset.k);};
let pushT=0;
const pushLive=()=>{
  if(!ref)return;clearTimeout(pushT);
  pushT=setTimeout(()=>{ref.update({data:JSON.stringify(Object.assign({by:ME},S)),savedAt:S.savedAt,by:ME}).catch(e=>say('La base a refusé l\'enregistrement : '+esc(e.message)));},300);
};
const applyRemote=n=>{
  S=n;pending=null;
  try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}
  render(true);$('saved').textContent='Mis à jour depuis la base à '+hm();
};
document.addEventListener('focusout',()=>setTimeout(()=>{if(pending&&!busy())applyRemote(pending);},0));
const loadJs=src=>new Promise((ok,ko)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=ko;document.head.appendChild(s);});
const connect=()=>{
  setLive('Connexion…');
  loadJs(FBJS+'firebase-app-compat.js').then(()=>loadJs(FBJS+'firebase-database-compat.js')).then(()=>{
    const db=(firebase.apps.length?firebase.app():firebase.initializeApp(FB)).database();
    ref=db.ref('hubs/'+room);
    db.ref('.info/connected').on('value',s=>setLive(s.val()?'En direct':'Hors ligne, reconnexion…'));
    ref.child('snapIdx').on('value',s=>{snapIdx=s.val()||{};snapReady=true;renderBk();},()=>{});
    let first=true;
    ref.child('data').on('value',snap=>{
      let d=null;try{d=JSON.parse(snap.val());}catch(e){}
      if(first){first=false;if(!d||(hadLocal&&S.savedAt>(d.savedAt||''))){save();return;}}
      if(!d||d.by===ME)return;
      const n=sanitize(d);if(!n)return;
      if(busy())pending=n;else applyRemote(n);
    },e=>{setLive('Accès refusé');say('La base refuse l\'accès : vérifie les règles Firebase. '+esc(e.message));});
  }).catch(()=>{setLive('');say('Impossible de charger Firebase : la page continue en local.');});
};
$('live').hidden=!FB;
if(FB&&room){$('live').textContent='Copier le lien de partage';history.replaceState(null,'',liveLink());connect();}
$('live').addEventListener('click',e=>{
  const b=e.currentTarget;
  if(!room){
    let r='';while(r.length<16)r+=uid();room=r.slice(0,16);
    try{localStorage.setItem(RKEY,room);}catch(e){}
    history.replaceState(null,'',liveLink());b.textContent='Copier le lien de partage';connect();
  }
  copy(liveLink(),b);
  say('Lien de partage copié. Envoie-le à ton copain : tous ceux qui l\'ouvrent modifient le même HUB, en direct. Garde-le pour vous, c\'est la seule clé.');
});

// Sauvegardes automatiques : une copie de l'état au plus une fois par heure, au moment d'une modification.
// Avec le partage en direct, elles vont dans la base (48 gardées) ; sinon dans ce navigateur (12 gardées).
const SNAP_EVERY=3600e3,SNAPS_MAX=48,SNAPS_LOCAL=12,LSNAP='hubSatisfactory.snaps';
let snapIdx={},snapReady=false;
const snapSummary=()=>S.flux.length+' flux · '+S.halls.reduce((a,h)=>a+h.items.filter(x=>norm(x)).length,0)+' conteneurs occupés';
const localSnaps=()=>{try{return JSON.parse(localStorage.getItem(LSNAP))||[];}catch(e){return[];}};
const snapList=()=>(ref?Object.entries(snapIdx).map(([t,info])=>({t:+t,info:String(info)})):localSnaps().map(x=>({t:x.t,info:x.info}))).sort((a,b)=>b.t-a.t);
const snapshot=kind=>{
  const t=Date.now(),info=kind+'|'+snapSummary(),data=JSON.stringify(S);
  if(ref){
    // L'état courant part avec la sauvegarde : les règles exigent que « data » existe dans la salle.
    const up={data:JSON.stringify(Object.assign({by:ME},S)),savedAt:S.savedAt,by:ME,['snaps/'+t]:data,['snapIdx/'+t]:info},old=Object.keys(snapIdx).sort();
    old.slice(0,Math.max(0,old.length+1-SNAPS_MAX)).forEach(k=>{up['snaps/'+k]=null;up['snapIdx/'+k]=null;});
    snapIdx[t]=info;
    return ref.update(up).catch(e=>{delete snapIdx[t];say('Sauvegarde refusée par la base : '+esc(e.message));});
  }
  const L=localSnaps();L.push({t,info,data});
  while(L.length>SNAPS_LOCAL)L.shift();
  // Si le navigateur manque de place, on ne garde que les plus récentes.
  for(;L.length;L.shift()){try{localStorage.setItem(LSNAP,JSON.stringify(L));break;}catch(e){}}
  return Promise.resolve();
};
const autoSnap=()=>{
  if(ref&&!snapReady)return;
  const last=snapList()[0];
  if(!last||Date.now()-last.t>SNAP_EVERY)snapshot('auto').then(renderBk);
};
const KIND={auto:'Automatique',manuelle:'Manuelle','avant restauration':'Avant une restauration'};
const renderBk=()=>{
  if(!$('bkDlg').open)return;
  $('bkWhere').textContent=ref?'Dans la base partagée : une sauvegarde par heure d\'activité, les '+SNAPS_MAX+' dernières sont gardées. Ton copain voit les mêmes.':'Dans ce navigateur seulement : une par heure d\'activité, les '+SNAPS_LOCAL+' dernières. Active le partage en direct pour les garder dans la base.';
  $('bkList').innerHTML=snapList().map(r=>{const[k,sum]=r.info.split('|');
    return '<li><span><b>'+new Date(r.t).toLocaleString('fr-FR',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+'</b><small>'+esc(KIND[k]||k)+' · '+esc(sum||'')+'</small></span><button data-bk="'+r.t+'">Restaurer</button></li>';}).join('')
    ||'<li class="hint">Aucune sauvegarde pour l\'instant. La première se fera à la prochaine modification, ou avec le bouton ci-dessous.</li>';
};
const restore=t=>{
  const get=ref?ref.child('snaps/'+t).once('value').then(s=>s.val()):Promise.resolve((localSnaps().find(x=>x.t===t)||{}).data);
  get.then(str=>{
    let d=null;try{d=JSON.parse(str);}catch(e){}
    if(!d){say('Cette sauvegarde est illisible.');return;}
    snapshot('avant restauration').then(()=>{$('bkDlg').close();applyData(d,'Sauvegarde du '+esc(new Date(t).toLocaleString('fr-FR'))+' restaurée.');});
  }).catch(e=>say('Lecture de la sauvegarde impossible : '+esc(e.message)));
};
$('bkOpen').addEventListener('click',()=>{$('bkDlg').showModal();renderBk();});
$('bkNow').addEventListener('click',()=>{save();snapshot('manuelle').then(renderBk);});
$('bkList').addEventListener('click',e=>{const b=e.target.closest('[data-bk]');if(b)restore(+b.dataset.bk);});

// Sans partage en direct, hub-data.json (s'il est publié à côté de la page) sert de point de départ.
if(!(FB&&room))fetch('hub-data.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{
  const n=d&&sanitize(d);if(!n)return;
  if(!hadLocal){S=n;refresh();say('Données chargées depuis hub-data.json du dépôt.');return;}
  if(n.savedAt&&n.savedAt!==S.savedAt){
    say('Le dépôt contient une version du '+esc(new Date(n.savedAt).toLocaleString('fr-FR'))+'. <button id="loadRepo">La charger</button>');
    $('loadRepo').addEventListener('click',()=>applyData(n,'Version du dépôt chargée.'));
  }
}).catch(()=>{});

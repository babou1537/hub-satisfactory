'use strict';
// HUB Satisfactory : état, calculs et outils communs aux onglets. Chargé juste après items.js.

// Partage en direct (Firebase Realtime Database). Mettre null pour rester en local.
const FB={
  apiKey:"AIzaSyD-PBjwOQGxg44n_djjpF5Aiq2ihLqf2uY",
  authDomain:"hub-satisfactory.firebaseapp.com",
  databaseURL:"https://hub-satisfactory-default-rtdb.europe-west1.firebasedatabase.app",
  projectId:"hub-satisfactory",
  storageBucket:"hub-satisfactory.firebasestorage.app",
  messagingSenderId:"708930735273",
  appId:"1:708930735273:web:9af56d034501b6bbe06db8"
};
const SP={3:270,4:480,5:780,6:1200};
const KEY='hubSatisfactory.v1';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\s+/g,' ').trim();
const fmt=v=>(Math.round(v*10)/10).toLocaleString('fr-FR');
const uid=()=>Math.random().toString(36).slice(2,10);
const letter=i=>String.fromCharCode(65+i);
const BY=new Map(ITEMS.map(x=>[norm(x.nom),x]));
// Anciens noms approximatifs, pour les données déjà enregistrées.
const RENAME={"tige de fer":"Barre de fer","fil":"Fil électrique","poutre industrielle encastree":"Poutre en béton armé","feuille d'aluminium":"Tôle d'aluminium","boitier en aluminium":"Boîtiers en aluminium","carburant emballe":"Carburant conditionné"};
const canon=s=>{const k=norm(s);if(RENAME[k])return RENAME[k];const x=BY.get(k);return x?x.nom:String(s).trim();};
const ICON='icons/';
const icoSrc=n=>{const x=BY.get(norm(n));return x&&x.ic?ICON+x.ic+'.png':'';};
const ico=n=>{const s=icoSrc(n);return s?'<img class="ic" src="'+s+'" alt="" width="24" height="24" loading="lazy">':'';};
// Lien vers la fiche de l'item (onglet Items).
const goto=(n,inner)=>'<a class="goto" href="#items" data-goto="'+esc(n)+'" title="Fiche de l\'item">'+inner+'</a>';

// Un hall garde sa lettre (l) ; l'ordre de la liste est l'ordre des halls sur la voie.
const HALL_ORDER=['F','E','A','D','C','B'];
const hl=i=>S.halls[i]?S.halls[i].l:'?';
const freeLetter=used=>[...'ABCDEFGHIJ'].find(c=>!used.has(c));
const slotName=(hi,ci)=>hl(hi)+(ci+1);
const rank=i=>(i+1)+(i?'e':'er');

// Chantier : étapes à cocher dans l'ordre, pour chaque conteneur (son item) et pour chaque source.
// Les cases cochées sont un masque de bits : halls[].ck[i] pour un conteneur, sources[].ck pour une source.
const STEPS_ITEM=[
  {g:'Dans le HUB',t:'Configurer les répartiteurs intelligents du HUB'},
  {g:'Dans le HUB',t:'Connecter le Digital Storage'},
  {g:'Dans le HUB',t:'Configurer le conteneur Digital Storage'},
  {g:'Au dispatcheur',t:'Configurer les répartiteurs programmables des voies'},
  {g:'Au dispatcheur',t:'Configurer le répartiteur programmable de fin de ligne'},
  {g:'Au dispatcheur',t:'Connecter le nouvel item par son entrée source'}];
const STEPS_SRC=[
  {t:'Construire ses voies'},
  {t:'Régler les répartiteurs de hall de ses voies'},
  {t:'Régler le répartiteur de fin de ses voies'},
  {t:'Brancher la source au conteneur d\'entrée'}];
const FULL_ITEM=(1<<STEPS_ITEM.length)-1,FULL_SRC=(1<<STEPS_SRC.length)-1;
const nbits=m=>{let n=0;for(;m;m>>=1)n+=m&1;return n;};
const nextStep=(m,n)=>{for(let b=0;b<n;b++)if(!(m>>b&1))return b;return -1;};
const prog=(m,n)=>'<span class="prog" aria-hidden="true">'+Array.from({length:n},(_,b)=>'<i'+(m>>b&1?' class="on"':'')+'></i>').join('')+'</span>';
// Une source est construite dès que ses voies existent (étape 1) ; en service quand tout est coché.
const built=s=>!!(s&&s.ck&1);
const srcState=s=>!s.ck?'Prévue':s.ck===FULL_SRC?'En service':'En construction';

const defaults=()=>({version:4,savedAt:'',config:{p:3,ml:4,mh:4,v:2,o:1},sources:['Convoyeurs','Camions','Train'].map(n=>({id:uid(),nom:n,sep:false,ck:0})),halls:HALL_ORDER.map(l=>{const n=l<'C'?6:8;return{id:uid(),l,items:Array(n).fill(''),ck:Array(n).fill(0)};}),flux:[]});
const sanitize=d=>{
  if(!d||!Array.isArray(d.sources)||!Array.isArray(d.halls))return null;
  const cl=(v,a,b,df)=>{v=Number(v);return Number.isFinite(v)?Math.min(b,Math.max(a,Math.round(v))):df;};
  const str=(v,n)=>String(v??'').slice(0,n);
  const halls=d.halls.slice(0,10).map(h=>{
    const items=(Array.isArray(h&&h.items)?h.items:[]).slice(0,16).map(x=>{x=str(x,60);return x.trim()?canon(x):'';});
    const ck=Array.isArray(h&&h.ck)?h.ck:[];
    return{id:str(h&&h.id,20)||uid(),l:/^[A-J]$/.test(h&&h.l)?h.l:'',items,ck:items.map((x,i)=>x?cl(ck[i],0,FULL_ITEM,0):0)};
  });
  halls.forEach(h=>{if(!h.items.length){h.items=[''];h.ck=[0];}});
  // Lettres manquantes (données d'avant la version 3) : la position ; en double : la première libre.
  const used=new Set();halls.forEach(h=>{if(h.l&&!used.has(h.l))used.add(h.l);else h.l='';});
  halls.forEach((h,i)=>{if(!h.l){h.l=used.has(letter(i))?freeLetter(used):letter(i);used.add(h.l);}});
  // Passage en version 3 : les 6 halls d'origine prennent l'ordre de la partie sur la voie.
  if(!(d.version>=3)&&halls.length===HALL_ORDER.length&&halls.every((h,i)=>h.l===letter(i)))halls.sort((a,b)=>HALL_ORDER.indexOf(a.l)-HALL_ORDER.indexOf(b.l));
  const old=!(d.version>=2);
  return{version:4,savedAt:str(d.savedAt,40),config:{p:old?3:cl(d.config&&d.config.p,1,6,3),o:cl(d.config&&d.config.o,1,2,1),ml:cl(d.config&&d.config.ml,3,6,5),mh:cl(d.config&&d.config.mh,3,6,4),v:cl(d.config&&d.config.v,1,2,2)},
    sources:d.sources.slice(0,18).map(s=>({id:str(s&&s.id,20)||uid(),nom:str(s&&s.nom,40),sep:!!(s&&s.sep),ck:cl(s&&s.ck,0,FULL_SRC,0)})),
    halls:halls.length?halls:defaults().halls,
    flux:(Array.isArray(d.flux)?d.flux:[]).slice(0,600).map(f=>({id:str(f&&f.id,20)||uid(),item:canon(str(f&&f.item,60)),debit:Math.max(0,Number(f&&f.debit)||0),source:str(f&&f.source,20),lane:cl(f&&f.lane,0,1,0)}))};
};
// Changer l'item d'un conteneur remet sa checklist à zéro : tout est à refaire en jeu.
const setSlot=(h,i,v)=>{if(h.items[i]!==v){h.items[i]=v;h.ck[i]=0;}};

let S=null,hadLocal=false;
try{S=sanitize(JSON.parse(localStorage.getItem(KEY)));hadLocal=!!S;}catch(e){}
if(!S)S=defaults();
const ME=uid()+uid();
let ref=null,pending=null;
const hm=()=>new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
// pushLive et autoSnap viennent de sync.js.
const save=()=>{
  S.savedAt=new Date().toISOString();
  try{localStorage.setItem(KEY,JSON.stringify(S));$('saved').textContent='Enregistré à '+hm();}
  catch(e){$('saved').textContent=ref?'':'Pas de sauvegarde dans ce navigateur : pense à exporter';}
  pushLive();autoSnap();
};
const lanes=()=>S.sources.flatMap((s,si)=>Array.from({length:S.config.v},(_,j)=>({si,j,nom:(s.nom||'Source '+(si+1))+(S.config.v>1?' · '+(j+1):'')})));
const builtLanes=()=>lanes().filter(l=>built(S.sources[l.si]));
const maxSrc=()=>Math.floor(18/S.config.v);
const say=(html)=>{$('msg').innerHTML=html?'<div>'+html+'</div>':'';};
// Une source à 2 convoyeurs entre soit dans un conteneur industriel (ses 2 voies se partagent
// les items), soit dans 2 petits conteneurs (sep : chaque voie est une entrée indépendante).
const isSep=s=>S.config.v===2&&!!(s&&s.sep);
const inlets=()=>S.sources.flatMap(s=>{const nom=s.nom||'Sans nom',lane=SP[S.config.ml];
  return isSep(s)?[0,1].map(j=>({key:s.id+'|'+j,s,nom:nom+' · voie '+(j+1),cap:lane})):[{key:s.id,s,nom,cap:S.config.v*lane}];});
const inletKey=f=>isSep(S.sources.find(s=>s.id===f.source))?f.source+'|'+f.lane:f.source;
const inletName=f=>{const i=inlets().find(x=>x.key===inletKey(f));return i?i.nom:'Source supprimée';};
const parseIn=v=>{const[source,j]=String(v||'').split('|');return{source,lane:j==='1'?1:0};};
// En mode 1 sortie, la voie 1 alimente le tapis gauche de chaque hall et la voie 2 le droit.
const oneSide=()=>S.config.v===2&&S.config.o===1;
const hallOver=(D,i)=>oneSide()?D.side[i].some(v=>v>SP[S.config.mh]):D.hallLoad[i]>2*SP[S.config.mh];
const hallBars=(D,i,pre,lr)=>oneSide()?barRow(pre+(lr||['gauche','droite'])[0],D.side[i][0],SP[S.config.mh])+barRow(pre+(lr||['gauche','droite'])[1],D.side[i][1],SP[S.config.mh]):barRow(pre||'Charge',D.hallLoad[i],2*SP[S.config.mh]);

const derive=()=>{
  const loc=new Map(),fx=new Map();
  S.halls.forEach((h,hi)=>h.items.forEach((it,ci)=>{const k=norm(it);if(!k)return;if(!loc.has(k))loc.set(k,[]);loc.get(k).push({hi,ci});}));
  S.flux.forEach(f=>{const k=norm(f.item);if(!k)return;const o=fx.get(k)||{nom:f.item,total:0};o.total+=f.debit;fx.set(k,o);});
  const hallLoad=S.halls.map(()=>0),side=S.halls.map(()=>[0,0]);
  fx.forEach((o,k)=>{const l=loc.get(k);if(l)hallLoad[l[0].hi]+=o.total;});
  const sep=new Set(S.sources.filter(isSep).map(s=>s.id));
  S.flux.forEach(f=>{const l=loc.get(norm(f.item));if(!l)return;const sd=side[l[0].hi];if(sep.has(f.source))sd[f.lane]+=f.debit;else{sd[0]+=f.debit/2;sd[1]+=f.debit/2;}});
  const inLoad=new Map(inlets().map(i=>[i.key,0]));
  S.flux.forEach(f=>{const k=inletKey(f);if(inLoad.has(k))inLoad.set(k,inLoad.get(k)+f.debit);});
  return{loc,fx,hallLoad,side,inLoad};
};
const tile=(v,l,bad)=>'<div class="t"><b'+(bad?' class="bad"':'')+'>'+esc(v)+'</b><span>'+esc(l)+'</span></div>';
const barRow=(name,val,cap,mark)=>{
  const pct=cap?val/cap*100:0,cls=pct>100?'x':pct>(mark||100)?'w':'';
  return '<div class="br"><span>'+esc(name)+'</span><div class="tr"><i class="'+cls+'" style="width:'+Math.min(pct,100)+'%"></i>'+(mark?'<s style="left:'+mark+'%"></s>':'')+'</div><span class="v">'+fmt(val)+' / '+fmt(cap)+' · '+Math.round(pct)+' %</span></div>';
};
const freeHalls=()=>S.halls.map((h,hi)=>({hi,id:h.id,n:h.items.filter(x=>!norm(x)).length})).filter(x=>x.n);
const where=(D,k)=>{const l=D.loc.get(k);return l?l.map(p=>slotName(p.hi,p.ci)).join(', '):'';};
const placeSelect=(item,label)=>'<select data-a="place" data-item="'+esc(item)+'" aria-label="Placer '+esc(item)+'"><option value="">'+(label||'Placer dans…')+'</option>'+freeHalls().map(f=>'<option value="'+esc(f.id)+'">Hall '+hl(f.hi)+' ('+f.n+' libre'+(f.n>1?'s':'')+')</option>').join('')+'</select>';

// Placement suggéré des items reçus sans conteneur, du plus gros débit au plus petit : chacun va dans
// le hall le moins chargé après lui (tapis par tapis en mode 1 sortie), sans le saturer si possible.
// Les halls de 6 conteneurs ou moins (A, B) sont gardés aux gros débits (au moins un demi-tapis).
// À égalité, on préfère un hall qui a déjà des items de la même rubrique.
const suggest=D=>{
  D=D||derive();
  const belt=SP[S.config.mh],one=oneSide(),cap=one?belt:2*belt;
  const free=S.halls.map(h=>h.items.map((x,i)=>norm(x)?-1:i).filter(i=>i>=0));
  const load=S.halls.map((_,i)=>one?[...D.side[i]]:[D.hallLoad[i]]);
  const cats=S.halls.map(h=>new Set(h.items.map(x=>BY.get(norm(x))).filter(Boolean).map(x=>x.cat)));
  const sep=new Set(S.sources.filter(isSep).map(s=>s.id));
  const res=new Map();
  [...D.fx].filter(([k])=>!D.loc.has(k)).sort((a,b)=>b[1].total-a[1].total).forEach(([k,o])=>{
    let add=[o.total];
    if(one){add=[0,0];S.flux.forEach(f=>{if(norm(f.item)!==k)return;if(sep.has(f.source))add[f.lane]+=f.debit;else{add[0]+=f.debit/2;add[1]+=f.debit/2;}});}
    const big=o.total>=belt/2,x=BY.get(k);
    let best=null;
    S.halls.forEach((h,hi)=>{
      if(!free[hi].length)return;
      const after=load[hi].map((v,j)=>v+add[j]),r=Math.max(...after)/cap;
      const sc=r+(r>1?10:0)+(big!==(h.items.length<=6)?0.5:0)-(x&&cats[hi].has(x.cat)?0.05:0);
      if(!best||sc<best.sc)best={hi,sc,after,r};
    });
    if(!best)return;
    const ci=free[best.hi].shift();load[best.hi]=best.after;if(x)cats[best.hi].add(x.cat);
    res.set(k,{hi:best.hi,ci,id:S.halls[best.hi].id,pct:Math.round(best.r*100),over:best.r>1,big});
  });
  return res;
};
const sugText=g=>'Suggestion : '+slotName(g.hi,g.ci)+', hall '+hl(g.hi)+' à '+g.pct+' % après'+(g.over?' (saturé)':'')+(g.big?' · gros débit':'');
const placeBtn=(item,g)=>'<button class="sug" data-a="place-at" data-id="'+esc(g.id)+'" data-i="'+g.ci+'" data-item="'+esc(item)+'" title="'+esc(sugText(g))+'">Placer en '+slotName(g.hi,g.ci)+'</button>';

// Rendu et actions : chaque onglet ajoute son rendu à RENDER et ses actions à ACT (data-a="…").
const ACT={},RENDER=[];
let fresh='';
const TABS=['repartiteurs','hub','flux','items'];
const cur=()=>{const h=location.hash.slice(1);return TABS.includes(h)?h:'repartiteurs';};
const keepFocus=fn=>{const a=document.activeElement,k=a&&a.dataset&&a.dataset.k;fn();if(k){const el=document.querySelector('[data-k="'+CSS.escape(k)+'"]');if(el&&el!==document.activeElement)el.focus();}};
let dirty3d=true;
const render=keepCam=>{keepFocus(()=>RENDER.forEach(f=>f()));dirty3d=true;if(cur()==='repartiteurs')build3d(keepCam);};
const refresh=()=>{save();setTimeout(render,0);};
// Une action renvoie false quand elle n'a rien changé : pas de sauvegarde.
const act=(a,el)=>{
  const fn=ACT[a];if(!fn)return;
  if(pending){S=pending;pending=null;}
  fresh='';
  if(fn(el,el.dataset.id)===false)return;
  refresh();
};
let undoFn=null;
const undo=(txt,fn)=>{undoFn=fn;say(txt+' <button id="undo">Annuler</button>');};
const copy=(txt,b)=>{
  if(!txt){say('Rien à copier : aucun item placé.');return;}
  if(!navigator.clipboard){say('Copie impossible dans ce navigateur.');return;}
  navigator.clipboard.writeText(txt).then(()=>{const t=b.textContent;b.textContent='Copié';setTimeout(()=>{b.textContent=t;},1400);},()=>say('Copie refusée par le navigateur.'));
};

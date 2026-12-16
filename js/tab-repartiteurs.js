'use strict';
// Onglet Gestion répartiteurs : sources, réglages du dispatcheur et vue 3D.

const renderSources=()=>{
  const lane=SP[S.config.ml];
  const mode=(s,i)=>S.config.v!==2?'':'<select class="smode" data-a="src-sep" data-id="'+esc(s.id)+'" data-k="sm-'+esc(s.id)+'" aria-label="Entrée de la source '+(i+1)+'"><option value="0"'+(s.sep?'':' selected')+'>Conteneur industriel : '+fmt(2*lane)+'/min partagés</option><option value="1"'+(s.sep?' selected':'')+'>2 conteneurs : 2 × '+fmt(lane)+'/min séparés</option></select>';
  const state=s=>'<button class="st'+(s.ck===FULL_SRC?' full':s.ck?' part':'')+'" data-a="ck-open" data-t="src" data-id="'+esc(s.id)+'" title="Checklist de construction"><span>'+srcState(s)+'</span>'+prog(s.ck,STEPS_SRC.length)+'</button>';
  $('srcList').innerHTML=S.sources.map((s,i)=>'<div class="srow"><span class="n">'+(i+1)+'</span><input data-a="src-nom" data-id="'+esc(s.id)+'" data-k="src-'+esc(s.id)+'" value="'+esc(s.nom)+'" aria-label="Nom de la source '+(i+1)+'"><button data-a="src-up" data-id="'+esc(s.id)+'" aria-label="Monter">↑</button><button data-a="src-down" data-id="'+esc(s.id)+'" aria-label="Descendre">↓</button><button data-a="src-del" data-id="'+esc(s.id)+'" aria-label="Supprimer la source">×</button>'+mode(s,i)+state(s)+'</div>').join('')||'<p class="hint">Aucune source.</p>';
  $('srcAdd').hidden=S.sources.length>=maxSrc();
  $('cp').value=S.config.p;$('cml').value=S.config.ml;$('cmh').value=S.config.mh;$('cv').value=S.config.v;$('co').value=S.config.o;$('co').disabled=S.config.v!==2;
  const{ml,mh}=S.config,nl=S.sources.length*S.config.v,nh=2*S.halls.length,inp=nl*SP[ml],out=nh*SP[mh];
  const bal=nl+' voie'+(nl>1?'s':'')+' pour '+nh+' tapis de hall : '+(inp===out?'équilibré.':inp<out?'les halls ont plus de capacité que l\'entrée ('+Math.round(inp/out*100)+' %).':'l\'entrée dépasse les halls ('+Math.round(inp/out*100)+' %).');
  $('warn').textContent=bal+(ml===mh?' Même niveau partout : charge chaque voie à 85-90 % pour laisser de la place à la boucle.':'');
};
RENDER.push(renderSources);

const srcIdx=id=>S.sources.findIndex(s=>s.id===id);
ACT['src-nom']=(el,id)=>{const i=srcIdx(id);if(i<0)return false;S.sources[i].nom=el.value.trim().slice(0,40);};
ACT['src-sep']=(el,id)=>{
  const i=srcIdx(id);if(i<0)return false;const s=S.sources[i];s.sep=el.value==='1';
  // En séparant, on répartit les flux existants sur la voie la moins chargée.
  if(s.sep){const ld=[0,0];S.flux.filter(f=>f.source===s.id).sort((x,y)=>y.debit-x.debit).forEach(f=>{f.lane=ld[0]<=ld[1]?0:1;ld[f.lane]+=f.debit;});}
};
ACT['src-up']=ACT['src-down']=(el,id)=>{const i=srcIdx(id),j=i+(el.dataset.a==='src-up'?-1:1);if(i<0||j<0||j>=S.sources.length)return false;[S.sources[i],S.sources[j]]=[S.sources[j],S.sources[i]];};
ACT['src-del']=(el,id)=>{const i=srcIdx(id);if(i<0)return false;const old=S.sources[i];S.sources.splice(i,1);undo('Source « '+esc(old.nom)+' » supprimée.',()=>S.sources.splice(i,0,old));};

$('cv').addEventListener('change',()=>{S.config.v=+$('cv').value;if(S.sources.length>maxSrc())say('Plus de '+maxSrc()+' sources : la vue 3D n\'affiche que les '+maxSrc()+' premières.');refresh();});
$('srcAdd').addEventListener('click',()=>{if(S.sources.length>=maxSrc())return;const s={id:uid(),nom:'Source '+(S.sources.length+1),sep:false,ck:0};S.sources.push(s);refresh();setTimeout(()=>{const el=document.querySelector('[data-k="src-'+s.id+'"]');if(el){el.focus();el.select();}},20);});
$('cp').addEventListener('change',()=>{S.config.p=Math.min(6,Math.max(1,parseInt($('cp').value,10)||1));refresh();});
$('co').addEventListener('change',()=>{S.config.o=+$('co').value;refresh();});
$('cml').addEventListener('change',()=>{S.config.ml=+$('cml').value;refresh();});
$('cmh').addEventListener('change',()=>{S.config.mh=+$('cmh').value;refresh();});

// Vue 3D. Les voies d'une source pas encore construite sont transparentes.
const LC=[0x4aa3df,0xe0c341,0x3fbf8f,0xd4537e,0x9b7fe0,0x7cc242];
const SPL=0xfa9549,END=0xc4621b,SMALL=0x7fb0d9,MG=0x8a8f98,BUF=0xb04a3a,Q=0x555a61,CL=0xb3b3b3,HALL=0x2f9e8f,GHOST=0.2;
const view=$('view'),lab=$('lab');
let ren=null,sc,cam,ctl,root;
const labels=[],fit={};
const mats={};
let mat,geo,box,seg,L;
if(window.THREE&&THREE.OrbitControls){
  ren=new THREE.WebGLRenderer({antialias:true,alpha:true});
  ren.setPixelRatio(Math.min(devicePixelRatio,2));view.insertBefore(ren.domElement,lab);
  sc=new THREE.Scene();cam=new THREE.PerspectiveCamera(38,1,0.1,3000);
  ctl=new THREE.OrbitControls(cam,ren.domElement);ctl.enableDamping=true;ctl.autoRotateSpeed=0.6;
  sc.add(new THREE.AmbientLight(0xffffff,0.75));const dl=new THREE.DirectionalLight(0xffffff,0.55);dl.position.set(20,40,25);sc.add(dl);
  root=new THREE.Group();sc.add(root);
  fit.pos=new THREE.Vector3();fit.tgt=new THREE.Vector3();
  mat=(c,o)=>{const k=c+'_'+(o||1);return mats[k]||(mats[k]=new THREE.MeshLambertMaterial({color:c,transparent:!!o,opacity:o||1,depthWrite:!o||o>0.5}));};
  geo=new THREE.BoxGeometry(1,1,1);
  box=(w,h,d,c,x,y,z,o)=>{const m=new THREE.Mesh(geo,mat(c,o));m.scale.set(w,h,d);m.position.set(x,y,z);root.add(m);};
  seg=(a,b,c,t,o)=>{t=t||0.32;box(Math.abs(b[0]-a[0])+t,Math.abs(b[1]-a[1])+t,Math.abs(b[2]-a[2])+t,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,o);};
  L=(t,x,y,z,s)=>{const d=document.createElement('div');d.className='lb'+(s?' s':'');d.textContent=t;lab.appendChild(d);labels.push({d,p:new THREE.Vector3(x,y,z)});};
}else{$('empty3d').hidden=false;$('empty3d').textContent='La vue 3D n\'a pas pu se charger (three.js). Le reste de l\'outil fonctionne.';}

const groups=n=>{if(n<=3)return[n];if(n%3===0)return Array(n/3).fill(3);if(n%2===0)return Array(n/2).fill(2);const tw=n%3===1?2:1,g=Array((n-tw*2)/3).fill(3);for(let i=0;i<tw;i++)g.push(2);return g;};
const tree=N=>{
  const shares=Array(N).fill(1),levels=[];
  let nodes=[...Array(N)].map((_,k)=>({idx:[k],ch:null,k}));
  while(nodes.length>1){const next=[];let i=0;for(const g of groups(nodes.length)){const ch=nodes.slice(i,i+g);i+=g;const idx=ch.flatMap(c=>c.idx);idx.forEach(j=>{shares[j]/=g;});next.push({idx,ch});}levels.push(next);nodes=next;}
  return{levels,shares,root:nodes[0]};
};

const build3d=keepCam=>{
  dirty3d=false;
  const LN=lanes().slice(0,18),N=LN.length,H=S.halls.length;
  const one=S.config.v===2&&S.config.o===1;
  const sides=k=>one?[LN[k].j===0?1:-1]:[1,-1];
  const K={};[1,-1].forEach(s=>{K[s]=LN.map((_,k)=>k).filter(k=>sides(k).includes(s));});
  const TS={1:tree(Math.max(K[1].length,1)),'-1':tree(Math.max(K[-1].length,1))};
  stats3d(TS,K,N,H,LN,one);
  if(!ren)return;
  sc.remove(root);root=new THREE.Group();sc.add(root);lab.textContent='';labels.length=0;
  $('empty3d').hidden=N>0;if(!N)return;
  const v=S.config.v,ns=Math.ceil(N/v),p=Math.min(S.config.p,ns),RS=8;
  const fl=k=>Math.floor(LN[k].si/p)*v+LN[k].j,zr=k=>(LN[k].si%p)*RS,zMax=(p-1)*RS,F=Math.ceil(ns/p)*v;
  const dx=0.55,halfW=(N-1)/2*dx,sp=Math.max(4.6,2*halfW+2.6),hx=i=>(i-(H-1)/2)*sp;
  const lv=Math.max(TS[1].levels.length,TS[-1].levels.length),y0=0.6,zs=1.1;
  const zMin=-(1.6+lv*zs),hallZ=zMax+1.6+lv*zs+3.4;
  const x0=hx(0)-sp/2-2.5,x1=hx(H-1)+sp/2+1,yF=f=>4+f*3.2,top=yF(F-1);
  box(x1-x0+22,0.15,hallZ-zMin+10,0x888780,(x0+x1)/2-3,-0.1,(hallZ+zMin)/2,0.12);
  for(let f=0;f<F;f++)box(x1-x0+10,0.12,zMax+10,0x888780,(x0+x1)/2+1,yF(f)-0.6,zMax/2-0.6,0.07);
  for(let k=0;k<N;k++){
    const y=yF(fl(k)),Z=zr(k),c=LC[LN[k].si%LC.length],zl=Z-3.8,o=built(S.sources[LN[k].si])?undefined:GHOST;
    seg([x0-3.7,y,Z],[x0-1.6,y,Z],c,0,o);box(1.2,1.2,1.2,MG,x0-1,y,Z,o);seg([x0-0.4,y,Z],[x1,y,Z],c,0,o);
    for(let i=0;i<H;i++){
      const x=hx(i),xo=x+(k-(N-1)/2)*dx;box(1.3,1.3,1.3,SPL,x,y,Z,o);
      for(const s of sides(k)){const zc=Z+s*1.6;if(Math.abs(xo-x)>0.01)seg([x,y,Z+s*0.65],[xo,y,Z+s*0.65],CL,0.26,o);seg([xo,y,Z+s*0.65],[xo,y,zc],CL,0.26,o);seg([xo,y,zc],[xo,y0,zc],CL,0.24,o);}
    }
    box(1.4,1.4,1.4,END,x1+0.7,y,Z,o);seg([x1+1.4,y,Z],[x1+2.8,y,Z],CL,0,o);box(1.6,1.4,1.6,Q,x1+3.6,y,Z,o);
    seg([x1+0.7,y,Z-0.7],[x1+0.7,y,zl],CL,0,o);seg([x1+0.7,y,zl],[x0-1,y,zl],CL,0,o);seg([x0-1,y,zl],[x0-1,y,Z-0.6],CL,0,o);
    box(2.8,1.8,2.2,BUF,x0+4,y,zl,o);
    if(k===N-1){L("Merger d'entrée",x0-1,y+0.9,Z);L('Fin',x1+0.7,y+1,Z);L('Quarantaine',x1+3.6,y+1,Z);L('Tampon',x0+4,y+1.2,zl);L('Boucle',(x0+x1)/2,y+0.5,zl);}
  }
  const bySrc=new Map();LN.forEach((l,k)=>{if(!bySrc.has(l.si))bySrc.set(l.si,[]);bySrc.get(l.si).push(k);});
  bySrc.forEach((ks,si)=>{
    const c=LC[si%LC.length],ys=ks.map(k=>yF(fl(k))),lo=Math.min(...ys),hi=Math.max(...ys),ym=(lo+hi)/2,Z=zr(ks[0]),h=hi-lo+1.8;
    const s=S.sources[si],sep=isSep(s),o=built(s)?undefined:GHOST;
    if(sep)ys.forEach(y=>box(2,1.3,2,SMALL,x0-5,y,Z,o));else box(2.6,h,2.6,0xd9a441,x0-5,ym,Z,o);
    box(2.4,h,2.4,c,x0-10.5,ym,Z,o);
    ys.forEach(y=>seg([x0-9.3,y,Z],[x0-6.3,y,Z],c,0,o));
    L((s.nom||'Source '+(si+1))+(built(s)?'':' (prévue)'),x0-10.5,hi+1.2,Z,1);
    if(si===LN[N-1].si)L(sep?'2 conteneurs':"Conteneur d'entrée",x0-5,hi+1.2,Z);
  });
  for(let i=0;i<H;i++){
    const x=hx(i);
    for(const s of[1,-1]){
      const Ks=K[s];if(!Ks.length)continue;
      const T=TS[s],pos=new Map(),zb=s===1?zMax+1.6:-1.6;
      Ks.forEach((k,idx)=>{const lx=x+(k-(N-1)/2)*dx,lz=zr(k)+s*1.6;if(Math.abs(lz-zb)>0.01)seg([lx,y0,lz],[lx,y0,zb],CL,0.26);pos.set(idx,{x:lx,z:zb});});
      const P=n=>n.ch?pos.get(n):pos.get(n.k);
      T.levels.forEach((lev,l)=>{const z=zb+s*(l+1)*zs;for(const n of lev){const cs=n.ch.map(P),mx=cs.reduce((a,c)=>a+c.x,0)/cs.length;for(const c of cs){seg([c.x,y0,c.z],[c.x,y0,z],CL,0.26);if(Math.abs(c.x-mx)>0.01)seg([c.x,y0,z],[mx,y0,z],CL,0.26);}box(0.9,0.9,0.9,MG,mx,y0,z);pos.set(n,{x:mx,z});}});
      const rp=P(T.root);
      if(s===1)seg([rp.x,y0,rp.z],[rp.x,y0,hallZ-1.6],CL,0.3);
      else{const xs=x-sp/2+0.6;seg([rp.x,y0,rp.z],[xs,y0,rp.z],CL,0.3);seg([xs,y0,rp.z],[xs,y0,hallZ-1.6],CL,0.3);}
    }
    box(Math.min(sp*0.75,6),2.4,3,HALL,x,1.2,hallZ,0.9);L('Hall '+hl(i),x,2.8,hallZ,1);
  }
  if(lv)L('Arbre de mergers',hx(0),1.5,zMin);
  const D=Math.max(x1-x0+20,top*1.5,zMax+30,30);
  fit.tgt.set((x0+x1)/2-3,top*0.42,zMax/2+1);fit.pos.set(fit.tgt.x+D*0.5,top*0.6+D*0.42,D*0.95);
  if(!keepCam){cam.position.copy(fit.pos);ctl.target.copy(fit.tgt);ctl.update();}
};

const stats3d=(TS,K,N,H,LN,one)=>{
  const{ml,mh,v}=S.config,lane=SP[ml],hall=SP[mh],ns=new Set(LN.map(l=>l.si)).size,p=Math.min(S.config.p,Math.max(ns,1)),F=ns?Math.ceil(ns/p)*v:0;
  const nsep=[...new Set(LN.map(l=>l.si))].filter(si=>isSep(S.sources[si])).length,nb=S.sources.filter(built).length;
  const mc=s=>K[s].length>1?TS[s].levels.reduce((a,l)=>a+l.length,0):0;
  const mt=H*(mc(1)+mc(-1)),lifts=H*(K[1].length+K[-1].length);
  $('t3d').textContent=ns+' source'+(ns>1?'s':'')+' × '+v+' convoyeur'+(v>1?'s':'')+' = '+N+' voie'+(N>1?'s':'')+', '+H+' hall'+(H>1?'s':'')+', '+F+' étage'+(F>1?'s':'')+' · '+nb+' source'+(nb>1?'s':'')+' construite'+(nb>1?'s':'');
  $('cards3d').innerHTML=tile(N*H+N,'répartiteurs programmables ('+N*H+' de hall, '+N+' de fin)')+tile(N+mt,'mergers ('+N+" d'entrée, "+mt+' dans les arbres)')+tile(ns-nsep+N,'conteneurs industriels ('+(ns-nsep)+" d'entrée, "+N+' de boucle)')+(nsep?tile(2*nsep,"conteneurs simples d'entrée ("+nsep+' source'+(nsep>1?'s':'')+' à voies séparées)'):'')+tile(lifts,'ascenseurs')+tile(fmt(N*lane)+' /min','entrée max, Mk'+ml)+tile(fmt(2*H*hall)+' /min','capacité des halls, Mk'+mh);
  if(!N){$('tree').textContent='';$('bars3d').innerHTML='';return;}
  const desc=T=>T.levels.length?T.levels.map(l=>l.map(n=>n.ch.length).join('+')).join(' → '):'aucun merger';
  const share=k=>{let t=0;[1,-1].forEach(s=>{const i=K[s].indexOf(k);if(i>=0)t+=TS[s].shares[i]*hall;});return t;};
  const sh=LN.map((_,k)=>share(k)),mx=Math.max(...sh),mn=Math.min(...sh);
  $('tree').textContent=(one?'Chaque voie alimente un seul collecteur par hall (voie 1 à gauche, voie 2 à droite). ':'Chaque voie alimente les 2 collecteurs de chaque hall. ')+'Arbre par collecteur : '+desc(TS[1])+'. '+(mx-mn<1e-6?'Toutes les voies ont la même part.':'Parts inégales.');
  $('bars3d').innerHTML=sh.map((s,k)=>'<div class="br"><span>'+esc(LN[k].nom)+'</span><div class="tr"><i style="width:'+(s/mx*100)+'%;background:var(--acc)"></i></div><span class="v">'+fmt(s)+' /min par hall · '+(s/(2*hall)*100).toFixed(1)+' %</span></div>').join('');
};

const size3d=()=>{if(!ren)return;const w=view.clientWidth,h=view.clientHeight;if(!w)return;ren.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix();};
new ResizeObserver(size3d).observe(view);
$('rot').addEventListener('click',()=>{if(!ren)return;ctl.autoRotate=!ctl.autoRotate;$('rot').textContent=ctl.autoRotate?'Arrêter':'Rotation auto';});
$('reset').addEventListener('click',()=>{if(!ren)return;cam.position.copy(fit.pos);ctl.target.copy(fit.tgt);ctl.update();});
const v3=ren?new THREE.Vector3():null;
const tick=()=>{
  requestAnimationFrame(tick);
  if(!ren||cur()!=='repartiteurs')return;
  ctl.update();ren.render(sc,cam);
  const w=view.clientWidth,h=view.clientHeight;
  for(const o of labels){v3.copy(o.p).project(cam);if(v3.z>1){o.d.style.display='none';continue;}o.d.style.display='block';o.d.style.left=((v3.x+1)/2*w)+'px';o.d.style.top=((1-v3.y)/2*h)+'px';}
};

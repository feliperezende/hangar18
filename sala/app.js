import * as THREE from 'three';
import {VERT,FRAG,GLASS,BEAM_V,BEAM_F,DUST_V,DUST_F} from './shaders.js';
import {CAT,insert,label,icon,counter,fmt,br,num} from './art.js';

const $=id=>document.getElementById(id),V3=THREE.Vector3,Q=THREE.Quaternion,M4=THREE.Matrix4;
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,touch=matchMedia('(pointer:coarse)').matches,test=location.search.includes('teste');
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mixf=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t);
// Same storage keys as the list player, so progress and favourites are shared on the same site.
const load=k=>{try{return JSON.parse(localStorage.getItem(k))||{}}catch{return{}}},save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const seen=load('h18seen'),favs=load('h18fav'),pos=load('h18pos');
const LAST=125; // "Despedida": the tape left in the deck

// ------------------------------------------------------------------ loading
let got=0;const need=6.4e6,bar=$('enter').querySelector('i'),btxt=$('enter').querySelector('span');
const tick=n=>{got+=n;const k=Math.min(.99,got/need);bar.style.transform=`scaleX(${k})`;btxt.textContent=`Carregando ${Math.round(k*100)}%`};
async function bytes(url){const r=await fetch(url);if(!r.ok)throw Error(url+' '+r.status);if(!r.body){const b=new Uint8Array(await r.arrayBuffer());tick(b.length);return b}
  const rd=r.body.getReader(),p=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;p.push(value);n+=value.length;tick(value.length)}const o=new Uint8Array(n);n=0;for(const q of p){o.set(q,n);n+=q.length}return o}
async function inflate(b){return b[0]===31&&b[1]===139?new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()):b}
const json=async u=>JSON.parse(new TextDecoder().decode(await bytes(u)));

let R;try{R=new THREE.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'})}catch{}
const fail=t=>{$('intro').textContent=t;$('enter').hidden=true;$('how').textContent='O player em lista funciona em qualquer navegador:'};
if(!R)fail('Este navegador não conseguiu abrir a sala em 3D.');else main().catch(e=>{console.error(e);fail('A sala não carregou. Verifique a conexão e recarregue a página.')});

async function main(){
R.outputColorSpace=THREE.LinearSRGBColorSpace;R.setClearColor(0x050607,1);
const A='assets/';
$('how').textContent=touch?'Círculo à esquerda para andar, arraste para olhar, toque nas coisas.':'W A S D para andar, arraste para olhar, clique nas coisas. F acende a lanterna.';
const tex=async(n,o={})=>{const b=await bytes(A+n),img=await createImageBitmap(new Blob([b]),{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'}).catch(()=>null);
  let t;if(img){t=new THREE.Texture(img);t.flipY=false}else{const i=new Image();i.src=URL.createObjectURL(new Blob([b]));await i.decode();t=new THREE.Texture(i)}
  t.wrapS=t.wrapT=o.rep?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping;if(o.wrapS)t.wrapS=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=o.an||4;t.needsUpdate=true;return t};
const names=['atlas','map','cal','papers','deckface','crt','sign','doors','vu','frost','poster','clock'],T={};
const [eps,meta,raw]=await Promise.all([json(A+'episodes.json'),json(A+'room.json?v=4'),bytes(A+'room.bin?v=4').then(inflate),
  tex('noise.png',{rep:1}).then(t=>T.noise=t),tex('env_idle.jpg',{wrapS:1,an:1}).then(t=>T.e0=t),tex('env_air.jpg',{wrapS:1,an:1}).then(t=>T.e1=t),
  ...names.map(n=>tex(n+(n==='papers'?'.jpg?v=2':'.jpg'),{an:n==='atlas'?8:4}).then(t=>T[n]=t)),
  Promise.race([Promise.all(['84px Anton','700 30px "Archivo Narrow"','700 30px Cousine'].map(f=>document.fonts.load(f,'Aã0'))),new Promise(r=>setTimeout(r,4000))]).catch(()=>{})]);

// ------------------------------------------------------------------ materials
const mats=new Float32Array(meta.mats.length*16);meta.mats.forEach((m,i)=>mats.set(m,i*16));
const mt=new THREE.DataTexture(mats,4,meta.mats.length,THREE.RGBAFormat,THREE.FloatType);mt.needsUpdate=true;
const mid=n=>meta.matNames.indexOf(n);
const IDLE=[1,1,1.9,1,0,.09],AIR=[.78,.85,1.2,3.4,1,1],G=IDLE.slice(),on=[1,1,1,1,1,1];
const U={uNoise:{value:T.noise},uEnv0:{value:T.e0},uEnv1:{value:T.e1},uAir:{value:0},uExp:{value:2.9},uTime:{value:0},uRes:{value:new THREE.Vector2(1,1)},uG:{value:G},uS:{value:meta.scale},uT:{value:meta.tint.map(t=>new V3(...t))},uFp:{value:new V3},uFd:{value:new V3(0,0,-1)},uFi:{value:0},uMats:{value:mt}};
const white=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);white.needsUpdate=true;
const mat=(o={})=>new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:VERT,fragmentShader:o.frag||FRAG,side:THREE.DoubleSide,transparent:!!o.frag,depthWrite:!o.frag,
  uniforms:{...U,uLo:{value:o.lo||new V3},uExt:{value:o.ext||new V3(1,1,1)},uUv:{value:o.uv||new THREE.Vector4(0,0,1,1)},uTape:{value:0},uOutA:{value:-1},uOutB:{value:-1},uHover:{value:-1},uPush:{value:new V3},
    uMap:{value:o.map||white},uHasMap:{value:o.map?1:0},uCut:{value:o.cut||0},uLive:{value:o.live||0},uE:{value:o.E||new V3},uCrt:{value:o.crt||0},uDirt:{value:o.dirt||0}}});
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(45,1,.03,60);scene.matrixWorldAutoUpdate=true;
const C={},buf=raw.buffer.byteLength===raw.length?raw.buffer:raw.slice().buffer;
for(const c of meta.chunks){const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(new Uint16Array(buf,c.p,c.nv*4),4,true));g.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(buf,c.n,c.nv*4),4,true));
  if(c.u!==undefined)g.setAttribute('uv',new THREE.BufferAttribute(new Uint16Array(buf,c.u,c.nv*2),2,true));
  if(c.b!==undefined){const ib=new THREE.InterleavedBuffer(new Uint8Array(buf,c.b,c.nv*8),8);g.setAttribute('b0',new THREE.InterleavedBufferAttribute(ib,4,0,true));g.setAttribute('b1',new THREE.InterleavedBufferAttribute(ib,4,4,true))}
  g.setIndex(new THREE.BufferAttribute(c.big?new Uint32Array(buf,c.f,c.ni):new Uint16Array(buf,c.f,c.ni),1));
  const o={lo:new V3(...c.lo),ext:new V3(...c.ext)};if(c.ulo)o.uv=new THREE.Vector4(...c.ulo,...c.ue);
  const k=c.name;if(k.startsWith('t_'))o.map=T[k.slice(2)];if(k==='tapes')o.map=T.atlas;if(k==='t_crt')o.crt=1;if(k==='glass'){o.frag=GLASS;o.dirt=.55}if(k==='doorglass'){o.frag=GLASS;o.dirt=.06}
  C[k]={g,o};if(k.startsWith('dyn'))continue;
  const m=new THREE.Mesh(g,mat(o));m.frustumCulled=false;m.matrixAutoUpdate=false;if(o.frag)m.renderOrder=k==='glass'?1:2;C[k].m=m;scene.add(m)}
const tapes=C.tapes.m.material.uniforms;tapes.uTape.value=1;tapes.uOutA.value=LAST;
const count=new THREE.CanvasTexture(counter('000'));C.t_count.m.material.uniforms.uMap.value=count;C.t_count.m.material.uniforms.uHasMap.value=1;

// quads and small live pieces
function quad(w,h,matName){const g=new THREE.BufferGeometry(),id=mid(matName)/65535;g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-w/2,-h/2,0,id,w/2,-h/2,0,id,-w/2,h/2,0,id,w/2,h/2,0,id]),4));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array([0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0]),4));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array([0,0,1,0,0,1,1,1]),2));g.setIndex([0,1,2,1,3,2]);return g}
const mesh=(g,m)=>{const x=new THREE.Mesh(g,m);x.frustumCulled=false;return x};
const D=meta.dims,rec=Object.fromEntries(Object.entries(meta.rec).map(([k,v])=>[k,new M4().fromArray(v)])),homes=meta.homes.map(h=>new M4().fromArray(h));
const parts=m=>{const p=new V3,q=new Q,s=new V3;m.decompose(p,q,s);return{p,q}};
function canvasTex(c){const t=new THREE.CanvasTexture(c);t.anisotropy=8;t.minFilter=THREE.LinearMipmapLinearFilter;return t}
function Unit(){const E=new V3(.3,.28,.25),u={E,i:-1},k=(n,x)=>mat({...C[n].o,live:1,E,...x});
  u.box=new THREE.Group;u.cas=new THREE.Group;u.cm=mat({map:white,live:1,E});u.lm=mat({map:white,live:1,E});
  u.box.add(mesh(C.dyn_case.g,k('dyn_case')));const a=mesh(quad(D.tw-.007,D.th-.007,'atlas'),u.cm);a.position.z=D.td/2+.0005;u.box.add(a);
  u.cas.add(mesh(C.dyn_cass.g,k('dyn_cass')));const b=mesh(quad(D.KW-.004,D.KH-.004,'atlas'),u.lm);b.position.z=D.KD/2+.0004;u.cas.add(b);
  u.hubs=[390,810].map(x=>{const h=mesh(C.dyn_hub.g,k('dyn_hub'));h.position.set((x/1200-.5)*(D.KW-.004),(.5-361/768)*(D.KH-.004),D.KD/2+.0007);u.cas.add(h);return h});
  u.set=i=>{u.i=i;for(const[m,c]of[[u.cm,insert(eps[i])],[u.lm,label(eps[i])]]){if(m.uniforms.uMap.value!==white)m.uniforms.uMap.value.dispose();m.uniforms.uMap.value=canvasTex(c)}u.box.visible=u.cas.visible=true};
  u.clear=()=>{u.i=-1;u.box.visible=u.cas.visible=false};u.clear();scene.add(u.box,u.cas);return u}
let deckU=Unit(),handU=Unit();deckU.set(LAST);
const put=(o,m)=>{const{p,q}=parts(m);o.position.copy(p);o.quaternion.copy(q)};put(deckU.cas,rec.deck);put(deckU.box,rec.desk);
{const m=mat({map:canvasTex(label(null)),live:1,E:new V3(.05,.05,.055)}),g=new THREE.Group;g.add(mesh(C.dyn_cass.g,mat({...C.dyn_cass.o,live:1,E:new V3(.05,.05,.055)})));const b=mesh(quad(D.KW-.004,D.KH-.004,'atlas'),m);b.position.z=D.KD/2+.0004;g.add(b);put(g,rec.blank);scene.add(g)}
const zAxis=new V3().setFromMatrixColumn(rec.deck,2);
const needles=[0,1].map(k=>{const g=new THREE.Group,n=mesh(quad(.0013,.0462,'black'),mat({live:1,E:new V3(.02,.02,.02)}));n.position.set(0,.0344,.0009);const pv=new THREE.Group;pv.position.y=-.0442;pv.add(n);g.add(pv);put(g,rec['vu'+k]);scene.add(g);return pv});
const keys=[0,1,2,3,4,5].map(k=>{const m=C['key'+k].m,q=mesh(quad(.0135,.0135,k?'key':'keyred'),mat({map:canvasTex(icon(k)),cut:1,live:1,E:new V3(.22,.2,.17)}));q.material.uniforms.uHasMap.value=2;const g=new THREE.Group;put(g,rec['key'+k]);q.position.z=.0115;g.add(q);scene.add(g);return{m,g,p0:g.position.clone(),d:0,t:0}});
// key icons use their own texture as colour
keys.forEach(k=>k.g.children[0].geometry.attributes.position.array.forEach((v,i,a)=>{if(i%4===3)a[i]=mid('atlas')/65535}));
const hinge=rec.hinge,hingeInv=hinge.clone().invert();let doorA=0;
const setDoor=a=>{doorA=a;const m=hinge.clone().multiply(new M4().makeRotationX(a)).multiply(hingeInv);for(const n of['door','doorglass']){C[n].m.matrix.copy(m);C[n].m.matrixWorldNeedsUpdate=true}};

// moonbeam, dust and glows
const L=meta.lights,beamU={uK:{value:.2},uTime:U.uTime,uNoise:U.uNoise};
{const a=new V3(...L.moon.slice(0,3)),b=new V3(...L.moon.slice(3)),d=b.clone().sub(a),t0=(4.42-2.7)/4.42,p0=a.clone().addScaledVector(d,t0),len=b.distanceTo(p0),g=new THREE.CylinderGeometry(.21,.55,len,40,1,true);g.translate(0,0,0);
 const y=g.attributes.position;const m=new THREE.Mesh(g,new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:BEAM_V.replace('vH=position.y;',`vH=position.y/${len.toFixed(3)}+.5;`),fragmentShader:BEAM_F,uniforms:beamU,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));
 m.position.copy(p0).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new V3(0,1,0),d.clone().normalize().negate());m.renderOrder=3;scene.add(m)}
const dustU={uTime:U.uTime,uPx:{value:4},uFi:U.uFi,uFp:U.uFp,uFd:U.uFd,uMoon:{value:1}};
{const n=700,p=new Float32Array(n*3),s=new Float32Array(n*3);for(let i=0;i<n;i++){const m=i<380;const t=Math.random();p[i*3]=m?mixf(1.62,1.13,t)+(Math.random()-.5)*1:-2.5+Math.random()*5;p[i*3+1]=m?2.7*(1-t):Math.random()*2.6;p[i*3+2]=m?mixf(-1.13,-1.45,t)+(Math.random()-.5)*1:-3.3+Math.random()*4.7;for(let k=0;k<3;k++)s[i*3+k]=Math.random()}
 const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('seed',new THREE.BufferAttribute(s,3));const m=new THREE.Points(g,new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:DUST_V,fragmentShader:DUST_F,uniforms:dustU,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));m.frustumCulled=false;m.renderOrder=5;scene.add(m)}
const gt=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),k=g.createRadialGradient(64,64,0,64,64,64);k.addColorStop(0,'rgba(255,255,255,1)');k.addColorStop(.18,'rgba(255,255,255,.42)');k.addColorStop(.5,'rgba(255,255,255,.10)');k.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=k;g.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)})();
const glow=(p,w,h,col,gi,k,z)=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:gt,color:col,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false,fog:false}));s.position.set(...p);s.scale.set(w,h,1);s.renderOrder=4;scene.add(s);return{s,gi,k,z}};
const glows=[glow([L.lamp[0]+.03,L.lamp[1]-.03,L.lamp[2]+.06],.55,.42,0xffc27a,1,.55),glow([.32,2.46,-3.24],1.5,.85,0xff3a22,4,.42),glow([6.75,3.6,-25.8],3.4,11,0x9fc0ff,0,.34),glow([.62,.25,-11.2],9,2.2,0x38ff9a,3,.075),glow([3.0,.7,-11.6],3,2,0x38ff9a,3,.10)];

// ------------------------------------------------------------------ player
const P={x:.55,z:1.05,y:1.76,yaw:.2116,pitch:-.1296,vx:0,vz:0,ty:1.62,step:0},keysDown={},stick={x:0,y:0};let walkTo=null,glide=null,entered=false,sit=false;
const BOX=[[-1.03,1.63,-3.4,-2.43],[-2.6,-2.16,-2.36,-.30],[-2.16,-.14,.60,1.5]],CIR=[[-.80,-1.98,.34],[1.28,-1.45,.42],[2.22,-2.95,.28]],RAD=.21;
function collide(){P.x=clamp(P.x,-2.36,2.34);P.z=clamp(P.z,-3.12,1.26);
  for(const[a,b,c,d]of BOX){const nx=clamp(P.x,a,b),nz=clamp(P.z,c,d),dx=P.x-nx,dz=P.z-nz,r=Math.hypot(dx,dz);if(r<RAD){if(r>1e-5){P.x=nx+dx/r*RAD;P.z=nz+dz/r*RAD}else{const o=[[P.x-a,-1,0],[b-P.x,1,0],[P.z-c,0,-1],[d-P.z,0,1]].sort((p,q)=>p[0]-q[0])[0];P.x+=o[1]*(o[0]+RAD);P.z+=o[2]*(o[0]+RAD)}}}
  for(const[a,b,c]of CIR){const dx=P.x-a,dz=P.z-b,r=Math.hypot(dx,dz)||1e-4;if(r<c+RAD){P.x=a+dx/r*(c+RAD);P.z=b+dz/r*(c+RAD)}}}
const lookAng=(fx,fy,fz,x,y,z)=>{const dx=x-fx,dy=y-fy,dz=z-fz;return[Math.atan2(-dx,-dz),Math.atan2(dy,Math.hypot(dx,dz))]};
function go(x,y,z,lx,ly,lz,dur=1.4){return new Promise(res=>{const[yw,pt]=lookAng(x,y,z,lx,ly,lz);let dy=(yw-P.yaw)%(2*Math.PI);if(dy>Math.PI)dy-=2*Math.PI;if(dy<-Math.PI)dy+=2*Math.PI;walkTo=null;P.vx=P.vz=0;
  if(glide)glide.res();glide={t:0,dur:calm?.01:dur,a:[P.x,P.y,P.z,P.yaw,P.pitch],b:[x,y,z,P.yaw+dy,pt],res};P.ty=y})}
const deckView=()=>innerWidth<innerHeight?go(.05,1.42,-1.36,-.01,.72,-2.70):go(.02,1.21,-1.98,-.01,.81,-2.75);
const tw=[];const tween=(dur,fn)=>new Promise(res=>tw.push({t:0,dur:calm?.01:dur,fn,res}));
const wait=s=>tween(s,()=>{});
const fly=(o,to,dur,arc=0)=>{const a=parts(new M4().compose(o.position,o.quaternion,new V3(1,1,1)));return tween(dur,k=>{const e=ease(k),b=typeof to==='function'?to():parts(to);o.position.lerpVectors(a.p,b.p,e);o.position.y+=Math.sin(Math.PI*e)*arc;o.quaternion.slerpQuaternions(a.q,b.q,e)})};

// where the tape in hand floats, above the card at the bottom
let foot=0;const hp={d:.5,x:0,y:0,port:false};
function layout(){const w=innerWidth,h=innerHeight,p=['tape','deck','place'].map($).find(e=>!e.hidden);foot=p?p.offsetHeight+16:0;document.documentElement.style.setProperty('--foot',(foot+20)+'px');
  const t=2*Math.tan(cam.fov*Math.PI/360),as=w/h,free=clamp(1-(foot+70)/h,.25,1);hp.port=as<1;const gw=hp.port?.175:.285,gh=hp.port?.20:.15;hp.d=clamp(Math.max(gw/(t*as*.86),gh/(t*free*.88)),.34,1.1);hp.y=hp.d*t/2*((foot-56)/h)}
function handPose(which){const c=which==='box',a=hp.port?(c?[-.012,.047,0]:[.014,-.047,.03]):(c?[-.058,.016,0]:[.062,-.020,.035]);const m=new M4().makeTranslation(a[0],a[1]+hp.y,a[2]-hp.d).multiply(new M4().makeRotationFromEuler(new THREE.Euler(c?.02:-.03,c?.16:-.12,c?-.05:.045)));
  const s=Math.sin(U.uTime.value*.9+(c?0:1))*.0012*(calm?0:1);m.elements[13]+=s;return parts(new M4().multiplyMatrices(cam.matrixWorld,m))}

// ------------------------------------------------------------------ sound
let AC,master,snd=true,drone,hum;
function sound(){if(AC||test)return;try{AC=new(window.AudioContext||window.webkitAudioContext)}catch{return}master=AC.createGain();master.gain.value=snd?1:0;master.connect(AC.destination);
  const n=AC.createBuffer(1,AC.sampleRate*4,AC.sampleRate),d=n.getChannelData(0);let b=0;for(let i=0;i<d.length;i++){b=(b+.02*(Math.random()*2-1))/1.02;d[i]=b*3.2}const s=AC.createBufferSource();s.buffer=n;s.loop=true;const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=260;hum=AC.createGain();hum.gain.value=.10;s.connect(f).connect(hum).connect(master);s.start();
  const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=120;g.gain.value=.0035;o.connect(g).connect(master);o.start();
  drone=AC.createGain();drone.gain.value=0;const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=150;for(const q of[41,41.6,61.7]){const w=AC.createOscillator();w.type='sawtooth';w.frequency.value=q;w.connect(lp);w.start()}const lfo=AC.createOscillator(),lg=AC.createGain();lfo.frequency.value=.07;lg.gain.value=60;lfo.connect(lg).connect(lp.frequency);lfo.start();lp.connect(drone).connect(master)}
function hit(f=900,dur=.05,vol=.22,q=1.2){if(!AC||!snd)return;const n=AC.createBuffer(1,AC.sampleRate*dur|0,AC.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3);const s=AC.createBufferSource(),b=AC.createBiquadFilter(),g=AC.createGain();s.buffer=n;b.type='bandpass';b.frequency.value=f;b.Q.value=q;g.gain.value=vol;s.connect(b).connect(g).connect(master);s.start()}
const clunk=()=>{hit(240,.12,.6);setTimeout(()=>hit(1500,.03,.25),35)},click=()=>{hit(1900,.025,.28);hit(420,.05,.3)};

// ------------------------------------------------------------------ messages
let sayT;function say(t,ms=4200,link){const s=$('say');s.textContent=t;if(link){const a=document.createElement('a');a.href=link[1];a.target='_blank';a.rel='noreferrer';a.textContent=link[0];s.append(' ',a)}s.classList.add('on');clearTimeout(sayT);sayT=setTimeout(()=>s.classList.remove('on'),ms)}

// ------------------------------------------------------------------ tape and deck
const au=$('au');let busy=false,hand=-1,deck=LAST,ready=false,ghost=null,saveT=0,rate=1;
const title=e=>(e.n?num(e)+' ':'')+e.t;
const playing=()=>ready&&(ghost?ghost.on:!au.paused&&!au.muted);
const now=()=>ghost?ghost.t:au.currentTime||0,total=()=>ghost?eps[deck].s:(isFinite(au.duration)&&au.duration)||eps[deck].s;
const show=(id,v=true)=>{for(const k of['tape','deck','place'])if(k!==id||!v)$(k).hidden=true;if(id&&v)$(id).hidden=false;requestAnimationFrame(layout)};
const panel=()=>show(hand>=0?'tape':ready?'deck':null);
function star(){const f=favs[eps[hand]?.u];$('tfav').textContent=f?'★':'☆';$('tfav').setAttribute('aria-pressed',!!f)}
function tapePanel(){const e=eps[hand],c=CAT[e.c];$('tape').style.setProperty('--cat',c[1]);$('tcat').textContent=c[0];$('tnum').textContent=num(e);$('tnum').style.fontSize=e.n?'':'30px';$('ttit').textContent=e.t;$('tmeta').textContent=[br(e.d),fmt(e.s),e.p&&e.p[2],e.dec&&(e.dec<1900?'caso do século XIX':'caso dos anos '+(e.dec<2000?String(e.dec).slice(2):e.dec))].filter(Boolean).join(' · ');$('tdesc').textContent=e.x;
  const p=pos[e.u]||0;$('tplay').textContent=p>30&&p<e.s-30?`Continuar em ${clock(p)}`:'Tocar a fita';star()}
const clock=s=>{s=Math.max(0,Math.floor(s||0));const h=Math.floor(s/3600),m=Math.floor(s/60)%60,q=String(s%60).padStart(2,'0');return h?`${h}:${String(m).padStart(2,'0')}:${q}`:`${m}:${q}`};
async function take(i){if(busy||i===hand)return;if(i===deck){say('Essa fita já está no gravador.');await deckView();return}busy=true;
  $('say').classList.remove('on');if(hand>=0)await back();hand=i;handU.set(i);tapes.uOutB.value=i;tapes.uHover.value=-1;put(handU.box,homes[i]);put(handU.cas,homes[i]);hit(700,.08,.3);tapePanel();show('tape');layout();
  const l=k=>()=>handPose(k);await Promise.all([fly(handU.box,l('box'),.85,.04),wait(.25).then(()=>fly(handU.cas,l('cas'),.75,.02))]);handU.held=true;busy=false}
async function back(){handU.held=false;const h=homes[hand];await Promise.all([fly(handU.cas,()=>({p:handU.box.position.clone(),q:handU.box.quaternion.clone()}),.3),wait(.12).then(()=>fly(handU.box,h,.55,.04))]);hit(520,.06,.3);handU.clear();tapes.uOutB.value=-1;hand=-1}
async function putBack(){if(busy||hand<0)return;busy=true;show(null);await back();busy=false;panel()}
const front=()=>{const m=rec.deck.clone();m.setPosition(new V3().setFromMatrixPosition(rec.deck).addScaledVector(zAxis,.16).add(new V3(0,.03,0)));return m};
function stopAudio(){keep();ready=false;ghost=null;au.pause()}
async function eject(){if(deck<0)return;stopAudio();press(5);clunk();await tween(.3,k=>setDoor(.95*ease(k)));const u=deckU,i=deck;deck=-1;await fly(u.cas,front(),.35);await Promise.all([fly(u.cas,homes[i],.8,.10),fly(u.box,homes[i],.8,.14)]);u.clear();tapes.uOutA.value=-1;hit(520,.06,.3)}
function start(){ // must run inside a tap: unlocks audio muted, sound comes in when the deck closes
  const e=eps[hand>=0?hand:deck];au.src=e.u;au.preload='auto';au.muted=true;au.playbackRate=rate;const p=au.play();if(p)p.catch(()=>{});
  if(navigator.mediaSession){try{navigator.mediaSession.metadata=new MediaMetadata({title:e.t,artist:'Hangar 18',album:CAT[e.c][0],artwork:[{src:e.u.replace(/audio\.mp3$/,'image.jpg?size=Large')}]});navigator.mediaSession.setActionHandler('play',()=>toggle(true));navigator.mediaSession.setActionHandler('pause',()=>toggle(false));navigator.mediaSession.setActionHandler('seekbackward',()=>skip(-15));navigator.mediaSession.setActionHandler('seekforward',()=>skip(30))}catch{}}}
function roll(){const e=eps[deck],p=pos[e.u]||0,at=p>5&&p<e.s-10?p:0;ready=true;$('dtit').textContent=title(e);
  const bad=au.error||au.networkState===3;if(bad)haunt(at);else{const set=()=>{try{au.currentTime=at}catch{}au.muted=false;if(au.paused)au.play().catch(()=>{if(!au.error)say('Toque em Continuar para ouvir.')})};au.readyState>0?set():(au.muted=false,at&&au.addEventListener('loadedmetadata',set,{once:true}))}
  seen[e.u]=1;save('h18seen',seen);save('h18last',{url:e.u,t:Date.now()});panel()}
function haunt(at){if(ghost)return;ghost={t:at||0,on:true};say('O áudio deste episódio não carregou aqui.',12000,['Abrir o MP3',eps[deck].u])}
au.addEventListener('error',()=>{if(ready&&au.src)haunt(now())});
async function playHand(){if(busy||hand<0)return;busy=true;start();const i=hand;show(null);const g=deckView();if(deck>=0){await wait(.5);await eject()}else await tween(.3,k=>setDoor(.95*ease(k)));await g;
  handU.held=false;await Promise.all([fly(handU.box,rec.desk,.75,.05),wait(.32).then(()=>fly(handU.cas,front(),.65,.02))]);hit(900,.07,.35);await fly(handU.cas,rec.deck,.4);await tween(.28,k=>setDoor(.95*(1-ease(k))));clunk();
  [deckU,handU]=[handU,deckU];deck=i;hand=-1;tapes.uOutA.value=i;tapes.uOutB.value=-1;await wait(.25);press(2);click();roll();busy=false}
function press(k){keys[k].t=1;setTimeout(()=>keys[k].t=0,k===2?260:180)}
function toggle(v){if(!ready)return;const w=v===undefined?!playing():v;if(ghost)ghost.on=w;else if(w){au.muted=false;au.play().catch(()=>{})}else au.pause();if(!w)keep();click();press(w?2:4)}
function skip(s){if(!ready)return;const t=clamp(now()+s,0,total()-1);if(ghost)ghost.t=t;else try{au.currentTime=t}catch{}click();press(s<0?1:3)}
function keep(){if(deck>=0&&ready&&!ghost){pos[eps[deck].u]=now();save('h18pos',pos)}}
au.addEventListener('ended',()=>{pos[eps[deck].u]=0;save('h18pos',pos);clunk();const n=eps[deck+1];say(n?`Fim da fita. A próxima é ${title(n)}.`:'Fim da última fita.',7000)});
addEventListener('pagehide',keep);
async function key(k){if(k===0){click();press(0);return say('A tecla de gravar ainda desce. Não há mais ninguém para gravar.')}
  if(k===5){if(busy||deck<0)return;busy=true;await eject();await tween(.3,q=>setDoor(.95*(1-ease(q))));busy=false;panel();return}
  if(deck<0){click();press(k);return say('O gravador está vazio. Escolha uma fita na estante.')}
  if(!ready){if(k===2){start();press(2);click();await wait(.3);roll()}else{click();press(k)}return}
  if(k===1)skip(-15);if(k===2&&!playing())toggle(true);if(k===3)skip(30);if(k===4)toggle(false)}

// ------------------------------------------------------------------ map pins, grouped by place
const mapM=new M4().fromArray(meta.map.m),spots=[];
for(const e of eps){if(!e.p)continue;const[la,lo]=e.p,x=(lo+76)/44-.5,y=.5-(7.5-la)/43;if(Math.abs(x)>.48||Math.abs(y)>.48)continue;let s=spots.find(q=>Math.hypot(q.la-la,q.lo-lo)<.42);if(!s)spots.push(s={la,lo,x:x*meta.map.w,y:y*meta.map.h,l:[],n:e.p[2]});s.l.push(e)}
{const g=new THREE.SphereGeometry(.0088,14,10),n=g.attributes.position.count,p=new Float32Array(n*4),q=new Float32Array(n*4);for(let i=0;i<n;i++){for(let k=0;k<3;k++){p[i*4+k]=g.attributes.position.array[i*3+k];q[i*4+k]=g.attributes.normal.array[i*3+k]}p[i*4+3]=mid('pin')/65535}g.setAttribute('position',new THREE.BufferAttribute(p,4));g.setAttribute('normal',new THREE.BufferAttribute(q,4));
 const m=mat({live:1,E:new V3(.10,.11,.12)});for(const s of spots){const o=mesh(g,m);o.position.set(s.x,s.y,.018).applyMatrix4(mapM);scene.add(o);s.w=o.position.clone();s.o=o}}
function place(s){$('ptit').textContent=s.n;$('plist').replaceChildren(...s.l.map(row));show('place')}
function row(e){const li=document.createElement('li'),b=document.createElement('button'),n=document.createElement('span'),t=document.createElement('span'),m=document.createElement('small');b.className='rowb';b.style.setProperty('--c',CAT[e.c][1]);n.className='num';n.textContent=e.n?num(e):'·';t.className='t';t.textContent=e.t;m.textContent=[br(e.d),fmt(e.s),e.p&&e.p[2]].filter(Boolean).join(' · ');t.append(m);b.append(n,t);if(seen[e.u])b.classList.add('seen');b.onclick=()=>fetchTape(e.i);li.append(b);return li}
async function fetchTape(i){$('cat').hidden=true;$('place').hidden=true;closeDoc();if(busy)return;const h=new V3().setFromMatrixPosition(homes[i]);
  if(i===deck){await deckView();return say('Essa fita está no gravador. Aperte play.')}
  if(h.x<-2.2)await go(-1.42,1.62,clamp(h.z,-2.05,.25),h.x,h.y+.02,h.z,1.5);else await deckView();await take(i)}

// ------------------------------------------------------------------ things you can point at
const items=[];const add=(m,h,label,act,far=9)=>items.push({inv:m.clone().invert(),h,label,act,far});
const at=(x,y,z,ry=0)=>new M4().makeRotationY(ry).setPosition(x,y,z);
homes.forEach((m,i)=>add(m,[D.tw/2,D.th/2+.004,D.td/2+.006],()=>i===hand||i===deck?null:title(eps[i]),()=>take(i)));homes.forEach((_,i)=>items[i].tape=i);
['Gravar','Voltar 15 s','Play','Avançar 30 s','Pausar','Ejetar'].forEach((t,k)=>add(rec['key'+k],[.0135,.0145,.016],()=>t,()=>key(k),2.2));
add(at(.02,.881,-2.78,-.0873),[.31,.107,.165],()=>Math.abs(P.x-.03)<.3&&P.y<1.5&&P.z<-1.2?null:'Gravador',()=>deckView());
add(at(-.75,1.12,-2.9),[.34,.36,.22],()=>on[1]?'Apagar a luminária':'Acender a luminária',()=>{on[1]=on[1]?0:1;click()});
add(at(-2.22,2.33,-1.33),[.13,.09,1],()=>on[2]?'Apagar a luz da estante':'Acender a luz da estante',()=>{on[2]=on[2]?0:1;click()});
add(at(1.36,.925,-2.86,-.384),[.19,.17,.2],()=>'Monitor',()=>say('CAM 02. A imagem do hangar parou às 03:18:18 de 27/06/2022.'));
items.push({map:true,label:h=>{const s=near(h);return s?`${s.n}: ${s.l.length} ${s.l.length>1?'fitas':'fita'}`:'Mapa de avistamentos'},act:h=>{const s=near(h);if(Math.hypot(P.x-1.35,P.z+1.42)>.75||!s)return go(1.42,1.62,-1.36,2.6,1.60,-1.42);place(s)},inv:mapM.clone().invert(),h:[meta.map.w/2,meta.map.h/2,.03],far:9});
const near=h=>{let b=null,d=touch?.085:.05;for(const s of spots){const q=s.w.distanceTo(h);if(q<d){d=q;b=s}}return b};
add(at(2.58,1.66,-.52),[.03,.2,.16],()=>'Calendário',()=>say('Junho de 2022. O último dia riscado é 26. O 27 está circulado: é a data de Despedida.'));
add(at(.25,1.86,1.46),[.17,.17,.04],()=>'Relógio',()=>say('Parado às 03:18.'));
add(at(1.55,1.1,1.47),[.55,1.1,.05],()=>'Porta',()=>{hit(180,.16,.7);say('Trancada. A luz do corredor continua acesa.')});
add(at(-1.15,.5,1.05),[1,.42,.45],()=>'Sentar para ouvir',()=>{sit=true;go(-.85,1.02,.98,.35,1.28,-3.4,1.6)});
add(rec.blank,[.075,.05,.02],()=>'Fita sem rótulo',()=>say('Sem rótulo e toda desenrolada. Esta não toca mais.'));
add(at(.62,1.3,-13.6),[3.6,1.35,3.6],()=>'?',()=>say('Alguém começou a puxar a lona. Não terminou.'),40);items[items.length-1].out=true;
// papers and photos: every one is real or a typed card, and opens with its source
const LIC={'CC BY-SA 4.0':'by-sa/4.0','CC BY-SA 3.0':'by-sa/3.0','CC BY-SA 2.0':'by-sa/2.0','CC BY 3.0':'by/3.0'},lnk=(t,u)=>{const a=document.createElement('a');a.href=u;a.target='_blank';a.rel='noreferrer';a.textContent=t;return a};
let docT=0;$('doc')?.addEventListener('click',e=>{if(performance.now()-docT<450){e.stopPropagation();e.preventDefault()}},true); // the tap that opens it must not also press what appears under the finger
function openDoc(d){docT=performance.now();$('dpic').src=`assets/docs/${d.id}.jpg`;$('dpic').alt=d.t;$('dimg').className='';$('dttl').textContent=d.t;$('dtxt').textContent=d.x;
  const c=$('dcred');if(d.k==='ficha')c.textContent='Ficha escrita para esta sala, a partir das descrições dos episódios.';else{c.replaceChildren(`Crédito: ${d.by}${/[.!]$/.test(d.by)?"":"."} `,LIC[d.li]?lnk(d.li,`https://creativecommons.org/licenses/${LIC[d.li]}/deed.pt`):d.li,'. ',lnk('Original no Wikimedia Commons',encodeURI(d.u).replace(/\?/g,'%3F')),'. Imagem recortada; na sala, aparece envelhecida.')}
  $('dh3').textContent=d.e.length>1?'Fitas ligadas a isto':'Fita ligada a isto';$('dlist').replaceChildren(...d.e.map(i=>row(eps[i])));$('doc').hidden=false;$('tip').hidden=true;hit(3200,.09,.12,.7);$('dtx').scrollTop=0;$('dclose').focus({preventScroll:true})}
const closeDoc=()=>{if($('doc')?.hidden!==false)return;$('doc').hidden=true;$('dpic').removeAttribute('src');view.focus({preventScroll:true})};
if($('doc')){$('dclose').onclick=closeDoc;$('dpic').onclick=()=>{const b=$('dimg'),z=b.classList.toggle('z');if(z){b.scrollLeft=(b.scrollWidth-b.clientWidth)/2;b.scrollTop=0}};$('dimg').onclick=e=>{if(e.target===$('dimg'))closeDoc()}}
for(const d of $('doc')?meta.docs||[]:[]){const m=new M4().fromArray(d.m),lie=d.m[9]>.7&&d.m[13]<.2;add(m,[d.w/2+.008,d.h/2+.008,.03],()=>d.t,()=>openDoc(d),lie?2.5:4)}
const ray=new THREE.Raycaster,nd=new THREE.Vector2;
function aim(cx,cy){nd.set(cx/innerWidth*2-1,1-cy/innerHeight*2);ray.setFromCamera(nd,cam);const o=ray.ray.origin,d=ray.ray.direction,lo=new V3,ld=new V3;let best=null,bt=1e9;
  for(const it of items){lo.copy(o).applyMatrix4(it.inv);ld.copy(d).transformDirection(it.inv);let a=-1e9,b=1e9,ok=true;for(let k=0;k<3;k++){const O=lo.getComponent(k),q=ld.getComponent(k),h=it.h[k];if(Math.abs(q)<1e-8){if(Math.abs(O)>h)ok=false;continue}let t0=(-h-O)/q,t1=(h-O)/q;if(t0>t1)[t0,t1]=[t1,t0];a=Math.max(a,t0);b=Math.min(b,t1)}
    if(!ok||a>b||b<0||a>bt||a>it.far)continue;if(it.out){const t=(-3.4-o.z)/d.z,x=o.x+d.x*t,y=o.y+d.y*t;if(d.z>-.01||x<-1.28||x>1.92||y<.95||y>2.24)continue}const hitp=o.clone().addScaledVector(d,Math.max(a,0)),t=it.label(hitp);if(!t)continue;bt=a;best={it,t,p:hitp}}
  const tf=d.y<-.02?-o.y/d.y:1e9;if(tf<bt&&tf<7){const p=o.clone().addScaledVector(d,tf);if(Math.abs(p.x)<2.5&&p.z>-2.4&&p.z<1.4&&!BOX.some(([a,b,c,e])=>p.x>a&&p.x<b&&p.z>c&&p.z<e))best=best&&best.it.out?best:best||{floor:p}}
  return best}
function hover(cx,cy){const h=entered&&!busy?aim(cx,cy):null;const t=$('tip');tapes.uHover.value=h?.it?.tape??-1;if(h?.it?.tape!==undefined)tapes.uPush.value.setFromMatrixColumn(homes[h.it.tape],2).multiplyScalar(.022);
  $('view').classList.toggle('hot',!!h?.it);if(h?.it&&!touch){t.hidden=false;t.textContent=h.t;const w=t.offsetWidth;t.style.transform=`translate(${clamp(cx+16,8,innerWidth-w-8)}px,${clamp(cy+18,8,innerHeight-44)}px)`}else t.hidden=true;return h}
function tap(cx,cy){const h=hover(cx,cy);if(!h){return}if(h.it){sit=false;h.it.act(h.p);return}if(hand<0||!busy){walkTo={x:h.floor.x,z:h.floor.z,t:0};P.ty=1.62;glide=null;sit=false}}

// ------------------------------------------------------------------ input
const view=$('view');let ptr=null,mx=innerWidth/2,my=innerHeight/2;
view.addEventListener('pointerdown',e=>{if(!entered||ptr)return;ptr={id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,m:false,t:performance.now()};try{view.setPointerCapture(e.pointerId)}catch{}view.focus({preventScroll:true});mx=e.clientX;my=e.clientY});
view.addEventListener('pointermove',e=>{if(!entered)return;mx=e.clientX;my=e.clientY;if(!ptr){hover(mx,my);return}if(e.pointerId!==ptr.id)return;if(!ptr.m&&Math.hypot(e.clientX-ptr.sx,e.clientY-ptr.sy)>(touch?10:5)){ptr.m=true;view.classList.add('drag');$('tip').hidden=true;tapes.uHover.value=-1;if(glide&&!busy){glide.res();glide=null}}
  if(ptr.m&&!(busy&&glide)){const k=cam.fov*Math.PI/180/innerHeight*1.15;P.yaw+=(e.clientX-ptr.x)*k;P.pitch=clamp(P.pitch+(e.clientY-ptr.y)*k,-1.35,1.25)}ptr.x=e.clientX;ptr.y=e.clientY});
const up=e=>{if(!ptr||e.pointerId!==ptr.id)return;const p=ptr;ptr=null;view.classList.remove('drag');if(!p.m&&e.type==='pointerup')tap(e.clientX,e.clientY)};view.addEventListener('pointerup',up);view.addEventListener('pointercancel',up);let over=false;view.addEventListener('pointerenter',()=>over=true);view.addEventListener('pointerleave',()=>{over=false;if(!ptr){$('tip').hidden=true;tapes.uHover.value=-1}});
const st=$('stick'),kn=st.querySelector('i');let sp=null;const sm=e=>{const r=st.getBoundingClientRect(),x=e.clientX-r.left-56,y=e.clientY-r.top-56,l=Math.hypot(x,y),q=Math.min(1,l/46),a=l?q/l:0;stick.x=x*a;stick.y=y*a;kn.style.transform=`translate(${stick.x*40}px,${stick.y*40}px)`};
st.addEventListener('pointerdown',e=>{sp=e.pointerId;st.setPointerCapture(sp);sm(e);e.preventDefault()});st.addEventListener('pointermove',e=>{if(e.pointerId===sp)sm(e)});for(const t of['pointerup','pointercancel'])st.addEventListener(t,()=>{sp=null;stick.x=stick.y=0;kn.style.transform=''});
const typing=()=>document.activeElement?.tagName==='INPUT'&&document.activeElement.type!=='range';
addEventListener('keydown',e=>{if(!entered||e.ctrlKey||e.metaKey||e.altKey)return;if($('doc')?.hidden===false){if(e.key==='Escape')closeDoc();return}if(e.key==='Escape'){if(!$('cat').hidden)return closeCat();if(!$('place').hidden)return panel();return putBack()}if(typing()||!$('cat').hidden)return;const k=e.code;
  if(/^(Key[WASDQE]|Arrow)/.test(k)&&document.activeElement?.type!=='range'){keysDown[k]=1;if(k.startsWith('Arrow'))e.preventDefault()}if(e.repeat)return;if(k==='KeyF')lantern();if(k==='KeyC'){openCat();e.preventDefault()}if(k==='Space'&&document.activeElement?.tagName!=='BUTTON'){e.preventDefault();ready?toggle():hand>=0?playHand():0}});
addEventListener('keyup',e=>{keysDown[e.code]=0});addEventListener('blur',()=>{for(const k in keysDown)keysDown[k]=0});
let lamp=false;const lantern=()=>{lamp=!lamp;$('blan').setAttribute('aria-pressed',lamp);click()};
$('blan').onclick=lantern;$('bsom').onclick=()=>{snd=!snd;$('bsom').setAttribute('aria-pressed',snd);if(master)master.gain.value=snd?1:0};$('bsom').title='Som ambiente da sala';
$('tplay').onclick=playHand;$('tback').onclick=$('tput').onclick=putBack;$('tfav').onclick=()=>{const u=eps[hand].u;favs[u]?delete favs[u]:favs[u]=1;save('h18fav',favs);star()};
$('dplay').onclick=()=>toggle();$('dback').onclick=()=>skip(-15);$('dfwd').onclick=()=>skip(30);$('dej').onclick=()=>key(5);$('dspd').onclick=()=>{const l=[1,1.25,1.5,1.75,2];rate=l[(l.indexOf(rate)+1)%l.length];au.playbackRate=rate;$('dspd').textContent=String(rate).replace('.',',')+'×'};
let seeking=false;$('seek').oninput=e=>{seeking=true;$('dcur').textContent=clock(e.target.value/1000*total())};$('seek').onchange=e=>{seeking=false;const t=e.target.value/1000*total();if(ghost)ghost.t=t;else try{au.currentTime=t}catch{}};
$('pclose').onclick=panel;

// ------------------------------------------------------------------ catalogue
let filt='';const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const CH=[['','Todas'],...Object.entries(CAT).map(([k,v])=>[k,v[0]]),['*','Favoritas']];
$('chips').replaceChildren(...CH.map(([k,l])=>{const b=document.createElement('button');b.textContent=l;if(CAT[k])b.style.setProperty('--c',CAT[k][1]);b.setAttribute('aria-pressed',k==='');b.onclick=()=>{filt=k;[...$('chips').children].forEach(q=>q.setAttribute('aria-pressed',q===b));list()};return b}));
function list(){const q=norm($('q').value.trim()),l=eps.filter(e=>(!filt||(filt==='*'?favs[e.u]:e.c===filt))&&(!q||norm(`${e.n||''} ${num(e)} ${e.t} ${e.p?e.p[2]:''}`).includes(q)));if(l.length)$('clist').replaceChildren(...l.map(row));else{const p=document.createElement('li');p.style.padding='16px 4px';p.textContent=filt==='*'&&!q?'Nenhuma favorita ainda. Marque a estrela com uma fita na mão.':'Nenhuma fita com esse nome.';$('clist').replaceChildren(p)}}
$('q').oninput=list;const openCat=()=>{list();$('cat').hidden=false;$('tip').hidden=true;if(!touch)$('q').focus()},closeCat=()=>{$('cat').hidden=true;view.focus({preventScroll:true})};$('bcat').onclick=()=>$('cat').hidden?openCat():closeCat();$('cclose').onclick=closeCat;

// ------------------------------------------------------------------ frame
let scale=1,slow=0,frames=0,fov=45;
function size(){const w=innerWidth,h=innerHeight;R.setPixelRatio(Math.min(devicePixelRatio||1,touch?2:1.75)*scale);R.setSize(w,h,false);cam.aspect=w/h;const b=R.getDrawingBufferSize(U.uRes.value);dustU.uPx.value=b.y*.0052;layout()}
addEventListener('resize',size);size();
let vu=[0,0],lastMin=-1,flick=1;const q1=new Q,eu=new THREE.Euler(0,0,0,'YXZ');
function frame(dt,draw=true){const t=U.uTime.value+=dt;
  for(let i=tw.length-1;i>=0;i--){const a=tw[i];a.t+=dt;const k=Math.min(1,a.t/a.dur);a.fn(k);if(k>=1){tw.splice(i,1);a.res()}}
  // move
  const kx=(keysDown.KeyD||0)-(keysDown.KeyA||0)+stick.x,kz=(keysDown.KeyW||keysDown.ArrowUp||0)-(keysDown.KeyS||keysDown.ArrowDown||0)-stick.y,kr=(keysDown.ArrowLeft||keysDown.KeyQ||0)-(keysDown.ArrowRight||keysDown.KeyE||0);
  if(kr&&!glide)P.yaw+=kr*dt*1.7;const moving=(kx||kz)&&!busy;if(moving){walkTo=null;if(glide){glide.res();glide=null}P.ty=1.62;sit=false}
  if(glide){const g=glide;g.t+=dt;const k=ease(Math.min(1,g.t/g.dur));[P.x,P.y,P.z,P.yaw,P.pitch]=g.a.map((a,i)=>mixf(a,g.b[i],k));if(g.t>=g.dur){glide=null;g.res()}}
  else if(entered){let wx=0,wz=0;const s=Math.sin(P.yaw),c=Math.cos(P.yaw);if(moving){const l=Math.max(1,Math.hypot(kx,kz));wx=(kx*c-kz*s)/l;wz=(-kx*s-kz*c)/l}else if(walkTo){const dx=walkTo.x-P.x,dz=walkTo.z-P.z,r=Math.hypot(dx,dz);walkTo.t+=dt;if(r<.08||walkTo.t>5)walkTo=null;else{const f=Math.min(1,r*3)/r;wx=dx*f;wz=dz*f}}
    const a=1-Math.exp(-dt*9);P.vx=mixf(P.vx,wx*1.75,a);P.vz=mixf(P.vz,wz*1.75,a);const ox=P.x,oz=P.z;P.x+=P.vx*dt;P.z+=P.vz*dt;if(!sit)collide();const d=Math.hypot(P.x-ox,P.z-oz);if(walkTo&&walkTo.t>.4&&d<.002)walkTo=null;const p0=P.step;P.step+=d;if(Math.floor(P.step/.68)>Math.floor(p0/.68))hit(130+Math.random()*60,.09,.32,.8);P.y=mixf(P.y,P.ty,1-Math.exp(-dt*5))}
  fov=mixf(fov,entered?(innerWidth<innerHeight?64:56):45,1-Math.exp(-dt*2));cam.fov=fov;const bob=calm?0:Math.sin(P.step/.68*Math.PI*2)*.011*Math.min(1,Math.hypot(P.vx,P.vz));
  cam.position.set(P.x,P.y+bob,P.z);eu.set(P.pitch,P.yaw,0);cam.quaternion.setFromEuler(eu);cam.updateProjectionMatrix();cam.updateMatrixWorld();
  // lights
  const air=playing(),k=1-Math.exp(-dt*1.6);U.uAir.value=mixf(U.uAir.value,air?1:0,k);if(Math.random()<dt*.22)flick=.35+Math.random()*.4;flick=mixf(flick,1,1-Math.exp(-dt*14));
  for(let i=0;i<6;i++){const g=(air?AIR:IDLE)[i]*on[i];G[i]=mixf(G[i],g,i===4&&air?1-Math.exp(-dt*7):i===1||i===2?1-Math.exp(-dt*12):k)}
  const strip=G[2],seep=G[3];if(!calm){G[2]*=flick;G[3]*=1+.13*Math.sin(t*.8)+.05*Math.sin(t*2.3)}
  for(const g of glows)g.s.material.opacity=clamp(g.k*G[g.gi],0,1);beamU.uK.value=.16*G[0];dustU.uMoon.value=G[0];
  U.uFi.value=mixf(U.uFi.value,lamp?1.5:0,1-Math.exp(-dt*14));U.uFp.value.set(.12,-.14,0).applyQuaternion(cam.quaternion).add(cam.position);nd.set((touch?0:mx/innerWidth*2-1),(touch?0:1-my/innerHeight*2));const f=new V3(nd.x,nd.y,.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(3).add(cam.position).sub(U.uFp.value).normalize();U.uFd.value.lerp(f,1-Math.exp(-dt*12)).normalize();
  // deck
  if(ghost&&ghost.on&&ready)ghost.t+=dt*rate;const mt2=now();const m=Math.floor(mt2/60)%1000;if(m!==lastMin){lastMin=m;count.image=counter(String(m).padStart(3,'0'));count.needsUpdate=true}
  for(let i=0;i<2;i++){const w=air?clamp(.50+.17*Math.sin(t*7.3+i)+.13*Math.sin(t*12.7+i*2.1)+.10*Math.sin(t*3.1)-.5*Math.max(0,Math.sin(t*.9+Math.sin(t*.37)*2)-.72),.02,.93):0;vu[i]=mixf(vu[i],w,1-Math.exp(-dt*(w>vu[i]?16:7)));needles[i].rotation.z=(48-96*vu[i])*Math.PI/180}
  if(deck>=0&&air)for(const h of deckU.hubs)h.rotation.z-=dt*2.1*rate;keys.forEach((q,i)=>{const d=q.t||(i===2&&air)?1:0;q.d=mixf(q.d,d,1-Math.exp(-dt*28));const v=zAxis.clone().multiplyScalar(-.006*q.d);q.m.matrix.makeTranslation(v.x,v.y,v.z);q.m.matrixWorldNeedsUpdate=true;q.g.position.copy(q.p0).add(v)});
  deckU.E.set(.60,.45,.30).multiplyScalar(Math.max(.26,G[5]*.95)).addScalar(.03*G[1]);if(handU.i>=0){handU.E.set(.30,.285,.25)}
  if(handU.held){for(const n of['box','cas']){const h=handPose(n);handU[n].position.copy(h.p);handU[n].quaternion.copy(h.q)}}
  if(drone&&AC)drone.gain.value=mixf(drone.gain.value,air?.012:.004,k);if(hum)hum.gain.value=air?.05:.10;
  if(ready&&!seeking&&(frames&7)===0){$('dcur').textContent=clock(mt2);$('ddur').textContent=clock(total());$('seek').value=mt2/total()*1000;$('dplay').textContent=air?'Pausar':'Continuar';if(Date.now()-saveT>4000&&air){saveT=Date.now();keep()}}
  if(over&&!touch&&!ptr&&entered&&frames%6===0)hover(mx,my);
  frames++;if(draw)R.render(scene,cam);G[2]=strip;G[3]=seep}
let lt=0;function loop(n){const dt=Math.min(.05,(n-lt)/1000||.016);const real=n-lt;lt=n;if(document.hidden)return requestAnimationFrame(loop);frame(dt);
  // drop resolution if this device can't keep up
  if(entered&&frames>90){slow=mixf(slow,real,.03);if(slow>30&&scale>.5){scale=Math.max(.5,scale-.15);slow=18;frames=0;size()}}requestAnimationFrame(loop)}
frame(.016);
bar.style.transform='scaleX(1)';btxt.textContent='Entrar';$('enter').disabled=false;
$('enter').onclick=()=>{if(entered)return;entered=true;sound();AC?.resume?.();$('start').classList.add('go');setTimeout(()=>$('start').hidden=true,1200);$('top').hidden=false;$('stick').hidden=false;view.focus({preventScroll:true});layout();setTimeout(()=>say(touch?'As fitas estão na estante à esquerda. Toque em uma.':'As fitas estão na estante à esquerda. Clique em uma.',6000),1500)};
if(test)window.sala={openDoc,items,meta,frame,P,take,playHand,fetchTape,key,go,place,spots,aim,tap,on,G,lantern,cam,R,get s(){return{busy,hand,deck,ready,playing:playing(),ghost}},scene,U};else requestAnimationFrame(loop);
}

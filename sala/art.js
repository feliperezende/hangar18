// Draws the paper insert and the cassette label for the tape in hand, from the episode data.
export const CAT={B:['Casos no Brasil','#3a6b48','#d6aa3c'],I:['Casos internacionais','#2c547a','#c45c3e'],P:['Bate-papos e entrevistas','#b24a2c','#e2aa5c'],T:['Temas e teorias','#5c3e68','#ce8c80'],E:['Especiais e relatos','#c48e28','#783c2c'],A:['Avisos','#962622','#282422']};
const SHORT={B:'CASOS NO BRASIL',I:'CASOS INTERNACIONAIS',P:'BATE-PAPO',T:'TEMAS E TEORIAS',E:'ESPECIAIS E RELATOS',A:'AVISOS'};
const PAPER='#ded0b0',INK='#26211e',RED='#962622',N='"Archivo Narrow","Liberation Sans Narrow",sans-serif',M='Cousine,"Liberation Mono",monospace',A='Anton,sans-serif';
export const fmt=s=>{const h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?h+'h'+String(m).padStart(2,'0'):m+' min'};
export const br=d=>d.split('-').reverse().join('/');
export const num=e=>e.n?String(e.n).padStart(3,'0'):e.i===125?'FIM':'AVISO';
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]};
function wear(g,w,h,seed){let s=seed*9301+7;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  g.globalCompositeOperation='multiply';for(let i=0;i<9;i++){const x=r()*w,y=r()*h,q=(.12+.25*r())*w,k=g.createRadialGradient(x,y,0,x,y,q);k.addColorStop(0,'rgba(150,112,62,'+(.10+.16*r())+')');k.addColorStop(1,'rgba(150,112,62,0)');g.fillStyle=k;g.fillRect(0,0,w,h)}
  for(const[a,b,c,d]of[[0,0,0,.1],[0,1,0,.9],[0,0,.07,0],[1,0,.93,0]]){const k=g.createLinearGradient(a*w,b*h,c*w,d*h);k.addColorStop(0,'rgba(120,84,44,.42)');k.addColorStop(1,'rgba(120,84,44,0)');g.fillStyle=k;g.fillRect(0,0,w,h)}
  g.globalCompositeOperation='source-over'}
const tx=(g,s,x,y,f,c,a='left')=>{g.font=f;g.fillStyle=c;g.textAlign=a;g.textBaseline='middle';g.fillText(s,x,y)};
export function insert(e){const W=1024,H=656,s=2,[c,g]=mk(W,H),[,c1,c2]=CAT[e.c],v=e.i%3;g.fillStyle=PAPER;g.fillRect(0,0,W,H);g.scale(s,s);const R=(f,x,y,X,Y)=>{g.fillStyle=f;g.fillRect(x,y,X-x,Y-y)},P=(f,...p)=>{g.fillStyle=f;g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.fill()};
  R(c1,0,0,512,64);
  if(v===0)for(let k=0;k<3;k++)R(k?c2:c1,0,70+k*9,512,74+k*9);
  else if(v===1){P(c2,330,64,392,0,424,0,362,64);P(PAPER,376,64,438,0,450,0,388,64);R(c1,0,70,512,74)}
  else{R(c2,0,70,512,82);g.lineWidth=5;g.strokeStyle=PAPER;g.beginPath();g.arc(446,32,20,0,7);g.stroke();g.fillStyle=PAPER;g.beginPath();g.arc(446,32,10,0,7);g.fill()}
  tx(g,'HANGAR 18',18,33,'700 30px '+N,PAPER);const n=num(e),d=/^\d/.test(n);tx(g,n,18,170,(d?104:74)+'px '+A,c1);
  const x0=d?196:204,w=494-x0;let z=27,L;for(;z>14;z--){g.font='700 '+z+'px '+M;L=[];let cur='';for(const k of e.t.split(' ')){const t=(cur+' '+k).trim();if(g.measureText(t).width<=w)cur=t;else{L.push(cur);cur=k}}L.push(cur);L=L.filter(Boolean);if(L.length*(z+6)<=132&&L.every(q=>g.measureText(q).width<=w))break}
  L.forEach((q,i)=>tx(g,q,x0,166-(L.length-1)*(z+6)/2+i*(z+6),'700 '+z+'px '+M,INK));
  R('#786854',18,245,494,247);R('#aa987c',18,287,494,288.5);tx(g,e.p?e.p[2]:CAT[e.c][0],18,268,'700 21px '+N,INK);tx(g,br(e.d),18,309,'700 18px '+M,RED);tx(g,fmt(e.s),494,309,'700 18px '+M,INK,'right');
  g.setTransform(1,0,0,1,0,0);wear(g,W,H,e.i+3);return c}
export function label(e){const W=1200,H=768,[c,g]=mk(W,H),[,c1,c2]=e?CAT[e.c]:['','#6a5a48','#8a7a60'];const R=(f,x,y,X,Y)=>{g.fillStyle=f;g.fillRect(x,y,X-x,Y-y)},rr=(f,x,y,X,Y,r)=>{g.fillStyle=f;g.beginPath();g.roundRect(x,y,X-x,Y-y,r);g.fill()},ci=(f,x,y,r)=>{g.fillStyle=f;g.beginPath();g.arc(x,y,r,0,7);g.fill()};
  R('#2e2b29',0,0,W,H);rr('#e0d3b4',60,44,1140,590,26);R(c1,60,300,1140,430);R(c2,60,440,1140,456);R(c1,60,466,1140,474);
  if(e){tx(g,'A',92,108,'84px '+A,c1);let z=50;g.font='700 50px '+M;while(g.measureText(e.t).width>925&&z>18){z-=2;g.font='700 '+z+'px '+M}tx(g,e.t,180,104,'700 '+z+'px '+M,'#241f1d');tx(g,'HANGAR 18  '+(e.n?'EP '+num(e):''),92,176,'700 34px '+M,RED);tx(g,br(e.d)+'  '+fmt(e.s),1110,176,'700 34px '+M,'#241f1d','right');tx(g,SHORT[e.c],1110,532,'700 38px '+N,c1,'right')}
  R('#8c7a62',180,141,1110,144);R('#8c7a62',92,205,1110,208);tx(g,'STEREO',92,532,'700 38px '+N,c1);
  rr('#1e1c1b',300,236,900,486,60);g.save();g.beginPath();g.roundRect(480,262,240,198,14);g.clip();R('#423a32',480,262,720,460);ci('#342118',390,361,155);ci('#342118',810,361,165);R('#60564a',596,262,604,460);g.restore();ci('#121110',390,361,66);ci('#121110',810,361,66);
  g.fillStyle='#36322f';g.beginPath();g.moveTo(250,768);g.lineTo(300,620);g.lineTo(900,620);g.lineTo(950,768);g.fill();g.strokeStyle='#181615';g.lineWidth=5;g.stroke();
  for(const[x,y]of[[34,34],[1166,34],[34,734],[1166,734],[600,690]]){ci('#706a62',x,y,15);g.strokeStyle='#1e1c1a';g.lineWidth=4;g.beginPath();g.moveTo(x-9,y-9);g.lineTo(x+9,y+9);g.moveTo(x-9,y+9);g.lineTo(x+9,y-9);g.stroke()}
  for(const x of[400,520,680,800])ci('#100f0e',x,729,17);wear(g,W,H,(e?e.i:200)+31);return c}
export function icon(k){const[c,g]=mk(96,96);g.fillStyle=k===0?'#f3dcc4':'#26211e';const p=(...a)=>{g.beginPath();for(let i=0;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);g.fill()};
  if(k===0){g.beginPath();g.arc(48,48,22,0,7);g.fill()}if(k===1){p(50,22,50,74,16,48);p(82,22,82,74,48,48)}if(k===2)p(30,18,30,78,78,48);if(k===3){p(46,22,46,74,80,48);p(14,22,14,74,48,48)}if(k===4){g.fillRect(24,22,17,52);g.fillRect(55,22,17,52)}if(k===5){p(20,56,76,56,48,22);g.fillRect(20,64,56,12)}return c}
export function counter(t){const[c,g]=mk(300,90);g.fillStyle='#121110';g.fillRect(0,0,300,90);[...t].forEach((q,k)=>{g.fillStyle='#22201e';g.fillRect(12+k*96,8,84,74);tx(g,q,54+k*96,48,'700 66px '+M,'#e6decc','center')});return c}

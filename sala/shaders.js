// One lit shader for the whole room. Light was baked per vertex in six groups
// (cold light, lamp, strip light, hangar glow, on-air sign, deck), so each can be dimmed live.
export const VERT=`
precision highp float;precision highp int;
in vec4 position;in vec4 normal;in vec2 uv;in vec4 b0;in vec4 b1;
uniform mat4 modelMatrix,viewMatrix,projectionMatrix;uniform vec3 uLo,uExt;uniform vec4 uUv;
uniform float uTape,uOutA,uOutB,uHover;uniform vec3 uPush;
out vec3 vP,vN;out vec2 vUv;out vec4 vA,vB;flat out int vM;
void main(){
  vec3 p=uLo+position.xyz*uExt;vM=int(position.w*65535.+.5);
  if(uTape>.5){float id=floor(normal.w*127.+.5);if(id==uHover)p+=uPush;if(id==uOutA||id==uOutB){gl_Position=vec4(2.,2.,2.,1.);return;}}
  vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal.xyz;vUv=uUv.xy+uv*uUv.zw;vA=b0;vB=b1;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const COMMON=`
precision highp float;precision highp int;
uniform vec3 cameraPosition;uniform sampler2D uNoise,uEnv0,uEnv1;uniform float uAir,uExp,uTime;uniform vec2 uRes;
uniform float uG[6];uniform float uS[6];uniform vec3 uT[5];uniform vec3 uFp,uFd;uniform float uFi;
out vec4 outc;
vec2 pr(vec3 p,vec3 n){n=abs(n);return n.x>.8?p.zy:n.y>.8?p.xz:n.z>.8?p.xy:p.xy+p.z*vec2(.71,.53);}
float soft(float n){return .5+(n-.5)*.62;}
vec3 baked(vec4 a,vec4 b){a*=a;b*=b;
  return a.rgb*uS[0]*uG[0]+uT[0]*a.a*uS[1]*uG[1]+uT[1]*b.r*uS[2]*uG[2]+uT[2]*b.g*uS[3]*uG[3]+uT[3]*b.b*uS[4]*uG[4]+uT[4]*b.a*uS[5]*uG[5];}
vec3 env(vec3 p,vec3 r,float rough){
  vec3 lo=vec3(-2.6,0.,-3.4),hi=vec3(2.6,2.72,1.5),t=max((lo-p)/r,(hi-p)/r);float d=min(t.x,min(t.y,t.z));vec3 q=normalize(p+r*max(d,0.)-vec3(.25,1.45,-1.25));
  vec2 u=vec2(atan(q.z,q.x)/6.2831853,1.-acos(clamp(q.y,-1.,1.))/3.14159265);float l=rough*6.5;
  vec3 c=mix(textureLod(uEnv0,u,l).rgb,textureLod(uEnv1,u,l).rgb,uAir);return c*c*8.;}
vec3 torch(vec3 p,vec3 n,out vec3 l){vec3 d=uFp-p;float r=length(d);l=d/r;float c=dot(-l,uFd);float a=smoothstep(.900,.985,c)*(.75+.25*smoothstep(.975,.999,c))+.05*smoothstep(.6,.95,c);
  return vec3(1.,.90,.72)*uFi*a/(r*r*.55+.55);}
vec3 film(vec3 x){x*=uExp;vec2 q=gl_FragCoord.xy/uRes*2.-1.;x*=1.-.36*pow(dot(q*q,vec2(.8,.7)),1.3);
  x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);
  x=clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.);x=mix(12.92*x,1.055*pow(max(x,vec3(1e-6)),vec3(1./2.4))-.055,step(.0031308,x));
  float g=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453)-.5;return x+g*.045*(1.-.5*x);}
vec3 haze(vec3 c,vec3 p){if(p.z>-3.62)return c;float d=length(p-cameraPosition)*clamp((-3.62-p.z)/max(cameraPosition.z-p.z,.01),0.,1.);
  float f=1.-exp(-d*.040);vec3 fog=vec3(.030,.037,.046)*uG[0]*(.7+.5*smoothstep(0.,6.,p.y))+vec3(.0012,.011,.005)*uG[3]*exp(-p.y*.9);return mix(c,fog,f);}
`;
export const FRAG=COMMON+`
uniform sampler2D uMats,uMap;uniform float uHasMap,uCut,uLive,uHover;uniform vec3 uE;
in vec3 vP,vN;in vec2 vUv;in vec4 vA,vB;flat in int vM;
void main(){
  vec4 a=texelFetch(uMats,ivec2(0,vM),0),b=texelFetch(uMats,ivec2(1,vM),0),c=texelFetch(uMats,ivec2(2,vM),0),e=texelFetch(uMats,ivec2(3,vM),0);
  vec3 V=normalize(cameraPosition-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;
  vec3 al=a.rgb;float ro=a.a,me=b.r,f0=b.g,dust=b.b,gr=b.a;vec3 tx=vec3(1.);
  float eg=e.a,ut=0.;if(eg>=9.5){eg-=10.;ut=1.;}
  if(uHasMap>.5&&ut>.5){vec4 t=texture(uMap,vUv);if(uCut>.5&&t.a<.5)discard;tx=pow(t.rgb,vec3(2.2));}
  al*=tx;
  vec3 q=vec3(vP.x,vP.y*(c.g>0.?c.g:1.),vP.z);
  if(uLive<.5&&gr>0.){float g=soft(texture(uNoise,pr(q,N)*c.r/8.).r),g2=soft(texture(uNoise,pr(vP,N)*c.r*7.3/32.).g);float k=gr*(smoothstep(.42,.72,g)*.75+smoothstep(.5,.8,g2)*.35);
    al*=(1.-clamp(k,0.,.92))*mix(vec3(1.),vec3(1.05,.95,.78),clamp(k*1.2,0.,1.));ro=clamp(ro+(g-.5)*.35*gr,.03,1.);}
  float wet=0.;if(c.b>0.&&N.y>.7){float g=soft(texture(uNoise,vP.xz*.85/8.+.31).b);wet=c.b*smoothstep(c.a,c.a+.09,g);al*=1.-.45*wet;ro=mix(ro,.05,wet);N=normalize(mix(N,vec3(0.,1.,0.),wet));}
  if(uLive<.5&&dust>0.&&N.y>.24){float g=texture(uNoise,vP.xz*9./8.).r,g2=texture(uNoise,vP.xz*60./32.).g;float k=clamp(dust*smoothstep(.25,.95,N.y)*(.35+.75*smoothstep(.3,.7,g))*(.75+.5*g2)*(1.-wet),0.,.92);
    al=mix(al,vec3(.30,.27,.23),k);ro=mix(ro,.95,k);me*=1.-k;}
  vec3 E=uLive>.5?uE*(.62+.38*N.y+.25*max(0.,dot(N,V))):baked(vA,vB);
  vec3 L;vec3 T=torch(vP,N,L);float nl=max(dot(N,L),0.);
  vec3 F0=mix(vec3(f0),al,me);float nv=max(dot(N,V),.02);
  vec4 r=ro*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a4=min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y;vec2 ab=vec2(-1.04,1.04)*a4+r.zw;vec3 Fs=F0*ab.x+ab.y;
  float le=dot(E,vec3(.3,.6,.1)),so=le/(le+.018);
  vec3 col=al*(1.-me)*(E+T*nl*.55);
  if(vP.z>-3.55)col+=env(vP,reflect(-V,N),ro)*Fs*so;
  else{vec3 R=reflect(-V,N);float sh=mix(260.,3.,sqrt(ro));for(int i=0;i<3;i++){vec3 lp=vec3(.62,.35,-13.6)+(i==0?vec3(1.7,0.,1.6):i==1?vec3(-1.7,0.,1.6):vec3(2.9,.1,2.));vec3 d=lp-vP;float m=length(d);col+=vec3(.10,1.,.44)*uG[3]*pow(max(dot(R,d/m),0.),sh)*sh*.012*Fs/(1.+m*.4);}}
  vec3 H=normalize(L+V);float al2=max(ro*ro,.02);al2*=al2;float nh=max(dot(N,H),0.),dn=nh*nh*(al2-1.)+1.;col+=T*nl*F0*min(al2/(dn*dn)*.25/(nv*.8+.2),6.);
  int gi=int(eg+.5);float gs=gi==0?1.:gi==5?max(.32,uG[5]):uG[gi];vec3 em=e.rgb*(ut>.5?tx:vec3(1.))*gs;
  if(uCrt>.5){em*=.80+.20*sin(vUv.y*480.*3.14159);em*=.93+.07*sin(uTime*47.)+.35*smoothstep(.06,.0,abs(fract(vUv.y+uTime*.11)-.5));}
  col+=em;if(uLive>1.5)col*=1.;
  outc=vec4(film(haze(col,vP)),1.);
}`.replace('uniform vec3 uE;','uniform vec3 uE;uniform float uCrt;');
export const GLASS=COMMON+`
uniform float uDirt;in vec3 vP,vN;in vec2 vUv;in vec4 vA,vB;flat in int vM;
void main(){vec3 V=normalize(cameraPosition-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;
  float g=soft(texture(uNoise,vP.xy*vec2(2.2,1.1)/8.).r),f=texture(uNoise,vP.xy*vec2(26.,7.)/32.).g;
  float ex=max(smoothstep(.40,0.,min(vUv.x,1.-vUv.x))*.35,smoothstep(.35,0.,vUv.y)*.9+smoothstep(.25,0.,1.-vUv.y)*.3);
  float d=clamp(uDirt*(smoothstep(.35,.75,g)*.5+ex*.9*f+.05),0.,.7);vec3 L,T=torch(vP,N,L);
  float F=.04+.96*pow(1.-abs(dot(N,V)),5.);vec3 c=vec3(.24,.23,.20)*(baked(vA,vB)+T*.10)*d+env(vP,reflect(-V,N),.03)*F;
  float a=clamp(d+F,0.,.95);outc=vec4(film(c/max(a,.02)),a);}`;
export const BEAM_V=`precision highp float;in vec3 position,normal;uniform mat4 modelMatrix,viewMatrix,projectionMatrix;out vec3 vP,vN;out float vH;
void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;vH=position.y;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const BEAM_F=`precision highp float;in vec3 vP,vN;in float vH;uniform vec3 cameraPosition;uniform float uK,uTime;uniform sampler2D uNoise;out vec4 outc;
void main(){vec3 V=normalize(cameraPosition-vP);float e=abs(dot(normalize(vN),V));float n=texture(uNoise,vP.xy*.11+vec2(uTime*.004,uTime*.002)).r;float near=smoothstep(.1,1.1,length(cameraPosition-vP));
  float k=pow(e,2.2)*(.62+.38*vH)*(.7+.6*n)*uK*near*smoothstep(0.,.25,vP.y);outc=vec4(vec3(.52,.68,.92)*k,1.);}`;
export const DUST_V=`precision highp float;in vec3 position;in vec3 seed;uniform mat4 viewMatrix,projectionMatrix;uniform float uTime,uPx,uFi,uMoon;uniform vec3 uFp,uFd;out float vK;
void main(){vec3 p=position+vec3(sin(uTime*.11+seed.x*40.),sin(uTime*.07+seed.y*40.),cos(uTime*.09+seed.z*40.))*.14;
  vec3 a=vec3(1.925,4.42,-.925),d=normalize(vec3(1.13,0.,-1.45)-a);float t=dot(p-a,d),r=length(p-a-d*t);float moon=smoothstep(t*.13,t*.08,r)*uMoon;
  vec3 q=p-uFp;float m=length(q);float tor=smoothstep(.93,.99,dot(q/m,uFd))*min(uFi,1.)*.9/(1.+m);float lamp=.5*smoothstep(.75,.2,length(p-vec3(-.52,1.2,-2.78)));
  vK=(moon*.85+tor+lamp)*(.45+.55*sin(uTime*(.4+seed.x)+seed.y*30.));vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(uPx*(.5+seed.z)/-v.z,1.,7.);}`;
export const DUST_F=`precision mediump float;in float vK;out vec4 outc;void main(){vec2 q=gl_PointCoord*2.-1.;float a=smoothstep(1.,.1,dot(q,q))*vK;if(a<.004)discard;outc=vec4(vec3(1.,.95,.86)*a*.6,1.);}`;

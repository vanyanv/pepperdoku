// Shows one card of the pack: a printed object with depth, foil and an edge. Plain WebGL2, one context for all cards, one pass.
//   const c = await-less: mountCard(canvas, card, { assets: './a/' });  c.size(340, 480); each frame: c.render(performance.now())
//   c.tilt(x, y)        -1..1, where the finger is; the card leans that way on a spring. tilt(null) lets go.
//   c.press(x, y, down) 0..1 on the canvas: the finger is a lamp
//   c.flip(back?)       turns it over (or to the side asked for)
//   c.film(video, amt)  0..1: the film opens from the middle and the print falls away
//   c.window(true)      the picture is cut out (see-through), for a 3D scene behind the canvas
//   c.pose              { m, ox, oy, scale } for whoever draws something in the same space
//   c.ready             a promise: true, or false when only the flat picture can be shown
const VS = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const FS = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
uniform vec2 uRes;uniform vec3 uView,uKey;uniform mat3 uM;uniform vec4 uTune,uAt,uFilm,uWin;uniform vec3 uInk,uNum,uCore;
uniform float uT,uDeep,uSink,uThick,uBack,uLamp,uSee,uNz,uHasNum,uHasArt,uHole,uGrain,uVid,uZoom,uHoleY;uniform vec4 uEyes;uniform int uShape,uKind,uFoil,uNFoil,uPFoil;
uniform float uLoop;uniform vec4 uPic,uHer;uniform sampler2D tArt,tBg,tGeo,tTex,tNum,tInk,tMask,tFilm;out vec4 o;
#define K vec3(.059,.051,.055)
float sat(float x){return clamp(x,0.,1.);}vec3 sat(vec3 x){return clamp(x,0.,1.);}
uvec2 h2(ivec2 p){uvec2 q=uvec2(p)*uvec2(1597334673u,3812015801u);uint n=(q.x^q.y)*1597334673u;return uvec2(n,n*48271u^(n>>15));}
vec2 hash(ivec2 p){uvec2 h=h2(p);h^=h>>14;return vec2(h&0xffffu)/65535.;}
float vn(vec2 p){ivec2 i=ivec2(floor(p));vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i).x,hash(i+ivec2(1,0)).x,f.x),mix(hash(i+ivec2(0,1)).x,hash(i+ivec2(1,1)).x,f.x),f.y);}
float fbm(vec2 p){return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15;}
/* cells: xy = random of the nearest, z = distance to the crack */
vec3 cells(vec2 p){ivec2 b=ivec2(floor(p));vec2 f=fract(p),mr;float d=9.,e=9.;ivec2 id;
 for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){ivec2 g=ivec2(i,j);vec2 r=vec2(g)+.1+.8*hash(b+g)-f;float q=dot(r,r);if(q<d){e=d;d=q;mr=r;id=b+g;}else e=min(e,q);}
 return vec3(hash(id+77),sqrt(e)-sqrt(d));}
/* a wavelength in nm as light */
vec3 wave(float l){vec3 x=(l-vec3(608.,540.,455.))/vec3(56.,48.,40.);return exp(-x*x)*vec3(1.,.92,1.1)+vec3(.28,0.,.0)*exp(-pow((l-425.)/24.,2.));}
/* a ruled mirror: grooves along t. Orders one to three of the grating equation, and the plain mirror image */
vec3 grate(vec3 V,vec3 L,vec2 t,vec2 n,float d,float w){vec2 h=L.xy+V.xy+n;float a=dot(h,t),b=abs(dot(h,vec2(-t.y,t.x)))*d;
 return exp(-a*a/w)*(wave(b)+.75*wave(b*.5)+.55*wave(b*.3333)+vec3(.8)*exp(-b*b/9e3));}
/* the room the card is held in: two strip lights, a window, a dark floor */
float room(vec3 r,float s){float a=dot(r.xy,vec2(-.42,.9)),b=dot(r.xy,vec2(.92,.38));
 return .12+.08*sat(r.y+.4)+1.75*exp(-pow((a-.17)/(.07+s),2.))*(.07/(.07+s*.55))+1.3*exp(-pow((b-.27)/(.045+s),2.))*(.045/(.045+s*.4))+.6*exp(-pow((a+.34)/(.10+s),2.))+.5*exp(-pow((b+.36)/(.05+s),2.));}
/* the die-cut tops, as a height over the distance from the middle: 3 her ears, 5 a crown. The same two lines are in card-print.js (topOf) */
vec2 topOf(float a){if(uShape==3){if(a>.405)return vec2(.69-(a-.405)*1.55,1.55);float t=sat((a-.2)/.205);return vec2(.575+.115*pow(t,1.22),.684*pow(t,.22));}
 float c=a<.1175?0.:a<.3525?.235:.47,k=a<.1175?.685:a<.3525?.650:.685,t=sat(1.-abs(a-c)/.1175);return vec2(mix(.560,k,pow(t,1.35)),(k-.56)*1.35*pow(t,.35)/.1175);}
float sd2(vec2 p){float a=abs(p.x);if(uShape==2){vec2 q=vec2(a,abs(p.y))-vec2(.40,.56)+.11;return length(max(q,0.))+min(max(q.x,q.y),0.)-.11;}
 if(uShape==4){vec2 q=vec2(a,abs(p.y))-vec2(.5,.7);return max(max(q.x,q.y),.062-length(q));}
 vec2 q=vec2(a,abs(p.y))-vec2(.5,.7)+.034,t=topOf(a);float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.034;if(p.y>0.)d=a-.5;
 d=max(d,(p.y-t.x)/sqrt(1.+t.y*t.y));
 if(uShape==5)d=min(d,min(min(length(vec2(a,p.y-.680))-.020,length(vec2(a-.235,p.y-.645))-.018),length(vec2(a-.472,p.y-.676))-.020));
 if(uHole>.5)d=max(d,.030-length(p-vec2(0,uHoleY)));return d;}
float sd(vec2 p){if(uShape>1)return sd2(p);vec2 q=abs(p)-vec2(.5,.7)+.034;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.034;if(uHole>.5){d=max(d,(abs(p.x)+p.y-1.057)*.7071);d=max(d,.030-length(p-vec2(0,uHoleY)));}return d;}
vec2 gx,gy; // how fast the picture runs under a dot, taken once: inside branches a chip may not work it out itself
vec4 T(sampler2D s,vec2 u){return textureGrad(s,u,gx,gy);}
float geo(vec2 u,float k){return textureLod(tGeo,vec2((clamp(u.x,.004,.996)+k)*.25,u.y),0.).r;}
float etch(vec2 u){return textureGrad(tTex,vec2(clamp(u.x,.003,.997)*.5,u.y),gx*vec2(.5,1),gy*vec2(.5,1)).r;}
float near(vec2 u,float l){return textureLod(tTex,vec2(clamp(u.x,.004,.996)*.5+.5,u.y),l).r;}
/* where a look at u lands on a hilly sheet: a walk of twelve steps, then one straight line */
vec2 walk(vec2 u,vec2 q,float k){const float N=12.;float s=1./N,z=0.,a=0.,pz=0.,pa=1.-geo(u,k);
 for(float i=1.;i<=N;i++){z=i*s;a=1.-geo(u+q*z,k);if(a<=z)break;pz=z;pa=a;}float x=pa-pz,y=z-a;return u+q*mix(pz,z,sat(x/max(x+y,1e-4)));}
/*LIVING*/
void main(){
 vec2 px=(gl_FragCoord.xy-.5*uRes)*uView.x;float aa=uView.x*1.1;
 vec3 ro=vec3(0,0,uView.y)*uM,rd=normalize(vec3(px,-uView.y))*uM; // into card space
 float sg=uBack>.5?-1.:1.,h=uThick*.5;vec2 a=(ro+rd*((sg*h-ro.z)/rd.z)).xy,b=(ro+rd*((-sg*h-ro.z)/rd.z)).xy;
 {vec2 k=vec2(1.,-1./1.4);gx=dFdx(a)*k;gy=dFdy(a)*k;}
 float d=sd(a),cov=sat(.5-d/aa);vec4 col=vec4(0);
 if(cov<1.){ // the side of the card, and its shadow
  float m=9.,mt=0.;for(float i=0.;i<=6.;i++){float s=sd(mix(a,b,i/6.));if(s<m){m=s;mt=i/6.;}}
  float e=sat(.5-m/aa);vec3 wo=ro+rd*((-.11-ro.z)/rd.z);float s=sd(wo.xy*.985-vec2(.018,-.035));
  float sh=.42*(1.-smoothstep(-.07,.085,s))+.22*(1.-smoothstep(-.02,.022,sd(b)));sh=min(sh,.6);col=vec4(0,0,0,sh);
  if(e>0.){vec2 g=normalize(vec2(sd(mix(a,b,mt)+vec2(.002,0))-m,sd(mix(a,b,mt)+vec2(0,.002))-m)+1e-5);vec3 wn=uM*vec3(g,0);
   vec3 c=mix(uCore,uInk*.75,smoothstep(.28,.3,mt)*(1.-smoothstep(.7,.72,mt))*.9*smoothstep(5.,9.,length(a-b)/aa));c*=.42+.62*sat(dot(wn,vec3(-.35,.75,.55)))+.35*pow(sat(dot(wn,vec3(.8,.1,.6))),4.);col=mix(col,vec4(c,1.),e);}
 }
 if(cov<=0.){o=col;return;}
 vec2 p=a;if(uBack>.5)p.x=-p.x;vec3 V=-rd;if(uBack>.5)V=vec3(-V.x,V.y,-V.z);
 vec2 u=vec2(p.x+.5,.5-p.y/1.4),q=vec2(-V.x,V.y/1.4)/max(V.z,.25);
 vec3 kp=uKey;vec3 L0=normalize(kp-vec3(p,0.));float kd=length(kp.xy-p);
 vec2 ls=vec2(-L0.x,L0.y/1.4)*.03; // the way shadows fall
 // --- film
 float fa=0.,ring=0.;vec2 fu=u;if(uFilm.x>0.){float r=length(p*vec2(1.,.86))+(vn(p*9.+uT*.3)-.5)*.07,R=uFilm.x*1.02;fa=smoothstep(R,R-.1,r);ring=exp(-pow((r-R+.02)/.035,2.))*(1.-uFilm.x);fu=.5+(u-.5)*(1.-.32*uFilm.x*uFilm.x);}
 // --- the print on top
 vec4 I=T(tInk,fu);vec3 M=T(tMask,fu).rgb;float iw=1.-smoothstep(.55,1.,uFilm.x);I*=iw;
 vec2 e1=vec2(.0016,0),e2=vec2(0,.0016/1.4);
 vec3 c;float f=0.,rel=1.,gloss=.25,wall=0.,alpha=1.;vec2 n=vec2(0),g=vec2(1,0);int kind=uPFoil;vec3 metal=vec3(.96,.97,1.);float lum=1.;
 float nmg=0.;vec2 au=.5+((u-uWin.xy)*uWin.zw-.5)*uZoom;float fg=0.;vec3 shine=vec3(0);
 // --- the cut edge of a window
 float sink=uSink;vec2 qs=q;
 if(sink>0.&&I.a<.99&&uBack<.5){float z=0.;for(float i=1.;i<=14.;i++){z=i/14.*sink;if(textureLod(tInk,u+q*z,0.).a>.5){wall=1.;float zz=(i-.5)/14.;vec2 w=u+q*z;float wx=textureLod(tInk,w+vec2(.012,0),2.).a-textureLod(tInk,w-vec2(.012,0),2.).a,wy=textureLod(tInk,w+vec2(0,.012),2.).a-textureLod(tInk,w-vec2(0,.012),2.).a;vec2 wn=normalize(vec2(-wx,wy)+1e-4);
   c=(uKind==4?uInk*.62:uCore)*(.62+.5*dot(wn,normalize(vec2(-.4,-.8)))*-1.)*(1.-.62*zz);break;}}au=.5+((u+q*sink-uWin.xy)*uWin.zw-.5)*uZoom;}
 if(uHasArt>.5&&wall<.5&&uBack<.5&&(I.a<.995||M.b>.02)){
  vec2 qd=q*uDeep,uf=walk(au,qd,0.);
#ifdef LIVE
  k=vec2(-V.x,V.y)*.9;t=uT;
#endif
#ifdef SWAY
  vec2 hu=((uf-uHer.xy)*uHer.zw-vec2(.5,.5956))/1.22+.5,hs=sway(hu);uf+=(hs-hu)*1.22/uHer.zw;
#endif
  fg=smoothstep(.16,.58,near(uf,0.));vec2 ub=fg>.996?au:walk(au,qd,1.);
  // far
  vec2 w=ub;float hole=smoothstep(.02,.16,near(ub,3.));vec3 far=mix(T(tArt,ub).rgb,textureLod(tBg,ub,0.).rgb,hole);
  if(uLoop>0.)far=mix(far,T(tFilm,(ub-uPic.xy)*uPic.zw).rgb,uLoop);
#ifdef LIVE
  {vec3 was=far;mk=fg;far=lv_far((ub-uPic.xy)*uPic.zw,far);
#ifdef SWAY
  far+=gc*near(ub,5.)*near(ub,6.)*(.22+.05*sin(t*1.9));
#endif
  shine=max(far-was,0.)*(1.-fg);}
#endif
  c=far;f=1.;kind=uFoil;vec2 wu=ub;float nm=0.;
  float shf=0.;
  if(uHasNum>.5){
   vec2 un=au+qd*uNz;float ns=textureLod(tNum,un+ls*1.1,1.).r;c*=1.-.6*smoothstep(.36,.62,ns);
   float ex=.02;for(float i=0.;i<=8.;i++){vec2 x=au+q*(uDeep*uNz+ex*i/8.);float s=textureLod(tNum,x,0.).r;if(s>.355){ // 0.5 is the edge of the face, below it the outline
     float lx=8.*max(abs(gx.x),abs(gy.y));float cv=i<.5?smoothstep(.355-lx,.355+lx,s):1.;
     if(i<.5){float face=smoothstep(.5-lx*.6,.5+lx*.6,s);vec3 nc=uNum;nc=mix(nc,nc*mix(vec3(1.),sqrt(far)*1.35,1.),uSee);vec2 sl=vec2(textureLod(tNum,x+e1*2.,0.).r-textureLod(tNum,x-e1*2.,0.).r,-(textureLod(tNum,x+e2*2.,0.).r-textureLod(tNum,x-e2*2.,0.).r));
       float bev=smoothstep(.86,.52,s);n=-sl*3.2*bev*face;vec3 fc=mix(K,nc,face);c=mix(c,fc,cv);f=mix(f,face*.95,cv);nm=cv;kind=cv>.5?uNFoil:kind;metal=vec3(1.);}
     else{c=mix(K*.6,uNum*.34,.35);f=0.;nm=1.;}
     wu=x;break;}}
   shf=near(un+ls*1.6,4.)*.62;c*=1.-shf*nm*(1.-fg);
  }
  vec3 fc=T(tArt,uf).rgb;if(uLoop>0.)fc=mix(fc,T(tFilm,(uf-uPic.xy)*uPic.zw).rgb,uLoop);
#ifdef SWAY
  {vec3 w=cloth(hs,vec4(fc,1.));shine+=max(w-fc,0.)*fg;fc=w;}
#endif
#ifdef LIVE
#ifndef SWAY
  if(fg>.004){vec3 w=lv_far((uf-uPic.xy)*uPic.zw,fc);shine+=max(w-fc,0.)*fg;fc=w;}
#endif
#endif
  c=mix(c,fc,fg);
#ifdef SWAY
  {vec4 w=lv_near((au+qd*-.4-uPic.xy)*uPic.zw);c=c*(1.-w.a)+w.rgb;shine=shine*(1.-w.a)+w.rgb*.5;}
#endif
  if(fg>.5){kind=uFoil;wu=uf;n=vec2(0);nm=0.;f=1.;}
  nmg=nm;
  // what the etching does here
  if(nm<.5||uNFoil!=6){float e0=etch(wu);vec2 dx=vec2(etch(wu+e1)-e0,etch(wu+e2)-e0);n+=-vec2(dx.x,-dx.y)*uTune.z*(nm>.5?.3:1.);}
  float c2=geo(wu,2.)*2.-1.,s2=geo(wu,3.)*2.-1.,an=.5*atan(s2,c2);g=vec2(cos(an),-sin(an));
  if(nm<.5){lum=max(c.r,max(c.g,c.b))*.6+dot(c,vec3(.3,.59,.11))*.4;f=uTune.x*smoothstep(uTune.y,uTune.y+.38,lum)*mix(1.,uTune.w,fg);}
  if(nm<.5){float lime=smoothstep(.22,.42,c.g-c.b)*(kind==3?smoothstep(.88,.98,c.g/max(c.r,.01)):smoothstep(.72,.88,c.g/max(c.r,.01)));f*=1.-.94*lime;n*=1.-.8*lime;}if(nm<.5)n*=mix(.35,1.,sat(f*1.3)); // the color of her eyes is hers
  c*=1.-.5*smoothstep(.0,1.,textureLod(tInk,u+ls*(1.+sink*9.),4.).a)*(1.-I.a)*iw;
  if(uSink>0.)c*=.94;
 }
 else if(wall<.5&&uBack<.5&&I.a<.99){alpha=0.;c=vec3(0);}
 float art=1.,big=0.; // art: 0 on the print, big: 1 on the numeral
 if(uHasNum>.5&&wall<.5&&uBack<.5&&kind==uNFoil&&nmg>.5)big=1.;
 if(I.a>0.&&wall<.5||I.a>.5){float sb=M.b*(1.-smoothstep(.42,.48,M.g)),st=1.-fg*sb;float ia=I.a*st;vec3 ic=I.rgb/max(I.a,1e-3);float hx=T(tMask,fu+e1).g-T(tMask,fu-e1).g,hy=T(tMask,fu+e2).g-T(tMask,fu-e2).g;
  if(sb>.02)ic*=1.-.45*near(au+ls*.9,3.)*sb;
  c=mix(c,ic,ia);alpha=mix(alpha,1.,ia);if(ia>.5){n=-vec2(hx,-hy)*.55;f=M.r;kind=uPFoil;art=0.;big=0.;wall=0.;g=normalize(vec2(1.,.35));metal=vec3(1.);
   float gr=vn(p*340.)*.6+vn(p*vec2(90.,520.))*.4;if(uGrain>0.){c*=1.13+(gr-.5)*.16*uGrain;n+=(vec2(vn(p*300.+9.),gr)-.5)*.12*uGrain;gloss=.05;}}}
 if(uEyes.w>0.&&uBack<.5){vec2 e=vec2(abs(p.x-uEyes.x)-uEyes.z*.52,p.y-uEyes.y)/uEyes.w,l=clamp((uKey.xy-uEyes.xy)*vec2(.55,.35),-.42,.42);l.x*=sign(p.x-uEyes.x);float w=mix(.40,.13,sat(uLamp*1.4*exp(-kd*kd*2.)+smoothstep(.95,.5,uKey.z)*.5)),r=length(vec2((e.x-l.x*.5)/w,(e.y-l.y*.35)/.62));float k=(1.-smoothstep(.93,1.03,r))*smoothstep(.5,.8,M.b)*smoothstep(.93,.97,M.g);c=mix(c,K,k);f*=1.-k;float hi=1.-smoothstep(.10,.13,length(e-l*.5-vec2(-.13,.20)));c=mix(c,vec3(1.),hi*k);}
 // --- eyelet
 if(uHole>.5){float r=length(p-vec2(0,uHoleY));if(r<.062){float k=smoothstep(.062,.060,r);vec2 v=(p-vec2(0,uHoleY))/max(r,1e-4);c=mix(c,vec3(1.,.80,.42),k);n=v*sin((r-.030)/.032*3.14159*1.-1.5708)*-.9;f=1.;kind=8;art=0.;}else c*=mix(.55,1.,smoothstep(.062,.082,r));}
 // --- light
 vec3 VV=V;vec3 L1=normalize(vec3(-.55,.62,.9))*uM,L2=normalize(vec3(.75,.12,.8))*uM;if(uBack>.5){L1=vec3(-L1.x,L1.y,-L1.z);L2=vec3(-L2.x,L2.y,-L2.z);}
 vec3 res=c*(.86+.20*exp(-kd*kd*2.2)+uLamp*.42*exp(-kd*kd*9.));res*=1.+clamp(dot(n,L0.xy+vec2(-.35,.55)),-.55,.7)*(art>.5?.75:1.1);
 if(f>.004&&wall<.5){
  vec2 t=g,nn=n;float dn=1900.,w=.16,mir=.8,dif=.8,rough=.16,sp=0.;vec3 tint=metal,add=vec3(0);vec2 P=p;
  if(kind==1){nn=n*1.6;w=.12;dif=1.0;mir=.75;}
  else if(kind==2){vec3 v=cells(P*vec2(9.,8.)+3.),v2=cells(P*vec2(23.,19.)+vec2(v.xy*9.));float an=v2.x*6.283;t=vec2(cos(an),sin(an));nn=n*.5+(v.xy-.5)*.42+(v2.xy-.5)*.34;w=.2;dif=1.05;mir=.7;rough=.05;dn=2300.;add+=(smoothstep(.05,.0,v.z)*.5+smoothstep(.07,.0,v2.z)*.16)*vec3(.8,.95,1.);}
  else if(kind==3){vec3 v=cells(P*3.4+fbm(P*7.)*.7);float cr=vn(P*26.)+vn(P*61.)*.5;vec2 cn=vec2(vn(P*31.+4.)-.5,vn(P*29.+8.)-.5);nn=n*1.3+cn*.42+(v.xy-.5)*.16;tint=vec3(1.18,.86,.40);mir=1.35;dif=.10;rough=.10;c*=1.-.35*smoothstep(.035,.0,v.z);f*=.82+.25*cr;t=normalize(g+vec2(.4,.1));w=.3;}
  else if(kind==4){dif=.5;mir=.42;nn=n*.9;w=.16;for(float k=0.;k<3.;k++){float sc=k<.5?34.:k<1.5?72.:130.;vec2 x=P*sc+k*17.;ivec2 id=ivec2(floor(x));vec2 r=hash(id+int(k)*91),r2=hash(id+int(k)*91+513);vec2 q2=fract(x)-.5-(r-.5)*.5;float sz=mix(.10,.30,r2.x*r2.x);
     float shape=k<.5?1.-smoothstep(.0,sz*1.35,sqrt(abs(q2.x))*sqrt(abs(q2.y))*2.4+dot(abs(q2),vec2(.55))):1.-smoothstep(sz*.7,sz,length(q2));vec2 fl=(r2-.5)*.95;vec2 hh=L0.xy+VV.xy+fl,h1=L1.xy+VV.xy+fl,h3=L2.xy+VV.xy+fl;
     float s=exp(-dot(hh,hh)*42.)+exp(-dot(h1,h1)*42.)+exp(-dot(h3,h3)*42.)+.06;vec3 cc=mix(vec3(1.),wave(430.+220.*fract(r.x*7.+dot(hh,vec2(1.3,.9)))),.55)*1.5;add+=shape*s*cc*(k<.5?2.4:k<1.5?1.5:.9)*step(r2.y,.8);}}
  else if(kind==5){vec2 rp=mat2(.966,.259,-.259,.966)*P;float st=vn(vec2(rp.x*150.,rp.y*5.+vn(rp*vec2(40.,1.))*3.)),fl=fbm(P*2.6+vec2(uT*.012,-uT*.02)+n*.8);float th=230.+780.*fl+n.x*160.+60.*st;float ct=sqrt(1.-(1.-VV.z*VV.z)*.51);vec3 ph=4.*3.14159*1.4*th*ct/vec3(640.,535.,455.);vec3 film=.5-.5*cos(ph);tint=mix(vec3(dot(film,vec3(.33))),film,.72)*1.5+.08;nn=n*1.1+vec2((st-.5)*.34,0.)+(vec2(fbm(P*4.+3.),fbm(P*4.+11.))-.5)*.4;mir=1.35;dif=.12;rough=.13;}
  else if(kind==6){nn=n*2.2;dif=.0;mir=.62;rough=.035;tint=vec3(1.);}
  else if(kind==7){vec2 r=P-uAt.xy;float R=length(r);t=normalize(vec2(-r.y,r.x)+1e-5);nn=n*.7+r/max(R,1e-3)*sin(R*300.)*.10;w=.05;dn=1700.;dif=1.15;mir=.55;tint=metal;add+=.0;}
  else if(kind==9){float st=vn(vec2(P.x*230.+P.y*4.,P.y*2.4)),sb=vn(vec2(P.x*70.,P.y*1.1+9.));nn=n*1.5+vec2((st-.5)*.22+(sb-.5)*.42,(sb-.5)*.2);tint=vec3(.86,.95,1.08);mir=1.75;dif=.22;rough=.05;t=vec2(.05,1.);w=.3;c*=.80;}
  else if(kind==8){mir=1.5;dif=0.;rough=.06;}
  else if(kind==10){float br=vn(vec2(P.x*26.,P.y*420.))*.6+vn(vec2(P.x*9.,P.y*190.))*.4;nn=n*2.1+vec2(0.,(br-.5)*.20)+(vec2(fbm(P*2.3+5.),fbm(P*2.3+19.))-.5)*.35;mir=1.9;dif=.10;rough=.09;tint=vec3(1.12,1.,.82);}
  if(big>.5){nn+=(vec2(fbm(p*3.1+2.),fbm(p*3.1+31.))-.5)*.5;}
  vec3 di=grate(VV,L0,t,nn,dn,w)*(1.+uLamp)+grate(VV,L1,t,nn,dn,w)*.8+grate(VV,L2,t,nn,dn,w)*.7;
  vec3 N=normalize(vec3(nn*.5,1.)),R=reflect(-VV,N);if(uBack>.5)R=vec3(-R.x,R.y,-R.z);R=uM*R;float rm=room(R,rough);
  // ink printed on metal: what the metal sends back goes through the ink, so dark stays dark
  vec3 ink=pow(c,vec3(.72));float lift=smoothstep(0.,.5,lum);
  if(kind==6){float s=rm*.62+uLamp*.9*exp(-kd*kd*30.);res+=f*(vec3(.30)*s*s+ink*.22*s*s)*mix(.45,1.,lift);}
  else{float bl=dot(c,vec3(.3,.59,.11));float base=big>.5?.60-.20*bl:art>.5?.80:.98;res=mix(res,res*(base-.22*min(mir,1.)),f*.9)+f*ink*(1.-.45*lum*lum*(1.-big))*(1.-.42*bl*big)*(tint*rm*mir*(.62+.25*big)+di*dif*(.85+.3*big)+add*.8)*mix(.5,1.,lift)+f*add*.10;}
 }
 // the clear coat over everything but bare paper
 if(wall<.5&&uGrain<.5){vec3 R=uM*(uBack>.5?reflect(-VV,vec3(0,0,1))*vec3(-1,1,-1):reflect(-VV,normalize(vec3(n*.12,1.))));float fr=.035+.5*pow(1.-VV.z,4.);res+=fr*room(R,.03)*1.1;}
 res+=uLamp*.10*exp(-kd*kd*26.);
 if(fa>0.){vec2 v=u;v=.5+(v-.5)*uFilm.zw;vec3 fc=uVid>.5?T(tFilm,v).rgb:c;res=mix(res,fc,fa);alpha=max(alpha,fa);}
 res+=min(shine,1.)*.5*art*(1.-I.a)*alpha;
 res+=ring*(uInk*1.2+wave(440.+200.*vn(p*6.+uT)))*.7;
 res=res/(1.+max(vec3(0.),res-.82)*.55); // soft shoulder
 float edge=smoothstep(-.010,-.001,d);res+=edge*.16*sat(dot(normalize(p+1e-4),normalize(L1.xy+1e-4)))*alpha;
 vec4 s=vec4(sat(res),1.)*alpha;o=mix(col,s,cov);
}`;
const FOIL = { none: 0, etch: 1, ice: 2, leaf: 3, stars: 4, oil: 5, varnish: 6, lathe: 7, steel: 9, gold: 10 },
  KIND = { paper: 0, etched: 1, life: 2, outfit: 3, box: 4, own: 5 };
// what the kinds are made of: thickness, depth of the picture, how far the window is sunk, foil of the print, paper grain, where the window is (x, y, width, height)
const BODY = {
  paper: [0.01, 0.05, 0.022, 'lathe', 1, [0.072, 0.042, 0.856, 0.645]],
  etched: [0.013, 0.075, 0, 'etch', 0, [0.034, 0.0243, 0.932, 0.9286]],
  life: [0.019, 0.115, 0, 'etch', 0],
  outfit: [0.012, 0.08, 0, 'etch', 0],
  box: [0.085, 0.16, 0.17, 'etch', 0, [0.08, 0.049, 0.84, 0.678]],
  back: [0.013, 0, 0, 'lathe', 0],
};
const SHAPE = { tag: 1, pillow: 2, ears: 3, plaque: 4, crown: 5 },
  ZOOM = { etched: 0.975, box: 0.97, own: 1 };
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255),
  mix = (a, b, t) => a + (b - a) * t,
  clamp = (x, a, b) => Math.max(a, Math.min(b, x));
let G = null,
  B = null,
  dead = false; // the chip, and the chip while it still builds its first program
/** a program, and later the places of its numbers: asking for them waits until the chip has built it */
function link(gl, text) {
  const sh = (t, s) => {
      const x = gl.createShader(t);
      gl.shaderSource(x, s);
      gl.compileShader(x);
      return x;
    },
    p = gl.createProgram(),
    f = sh(gl.FRAGMENT_SHADER, text);
  gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(p, f);
  gl.bindAttribLocation(p, 0, 'p');
  gl.linkProgram(p);
  return { p, f, u: null, at: performance.now() };
}
function known(gl, m) {
  if (!gl.getProgramParameter(m.p, gl.LINK_STATUS)) {
    console.warn('card: ', gl.getShaderInfoLog(m.f) || gl.getProgramInfoLog(m.p));
    m.bad = true;
    return false;
  }
  gl.useProgram(m.p);
  const u = (m.u = {});
  for (let i = gl.getProgramParameter(m.p, gl.ACTIVE_UNIFORMS); i--;) {
    const n = gl.getActiveUniform(m.p, i).name;
    u[n] = gl.getUniformLocation(m.p, n);
  }
  ['tArt', 'tBg', 'tGeo', 'tTex', 'tNum', 'tInk', 'tMask', 'tFilm'].forEach((n, i) => gl.uniform1i(u[n], i));
  return true;
}
/** the program with what lives in this card, once it is there. Until then the one without. It is built beside the page */
function best(g, card) {
  const c = card.living;
  if (!c || calmQ?.matches) return g.base;
  let m = g.more.get(c);
  if (!m) {
    g.more.set(
      c,
      (m = link(
        g.gl,
        FS.replace('/*LIVING*/', () => c),
      )),
    );
    if (g.more.size > 6) {
      const [k, old] = g.more.entries().next().value;
      g.more.delete(k);
      g.gl.deleteProgram(old.p);
    }
    return g.base;
  }
  if (m.u) return m;
  if (m.bad || (g.par ? !g.gl.getProgramParameter(m.p, g.par.COMPLETION_STATUS_KHR) : performance.now() - m.at < 500))
    return g.base;
  return known(g.gl, m) ? m : g.base;
}
function start() {
  if (G || B || dead) return;
  const cv = document.createElement('canvas'),
    gl = cv.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
  if (!gl) {
    dead = true;
    return;
  }
  B = { cv, gl, base: null, par: gl.getExtension('KHR_parallel_shader_compile') };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  B.base = link(gl, FS);
}
function boot() {
  if (G || dead) return G;
  start();
  if (!B) return null;
  const { cv, gl, base, par } = B;
  B = null;
  if (!known(gl, base)) {
    dead = true;
    return null;
  }
  gl.useProgram(base.p);
  const blank = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, blank);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  const an = gl.getExtension('EXT_texture_filter_anisotropic'),
    g = { cv, gl, p: base.p, base, more: new Map(), par, blank, an, tex: new Map(), lost: false };
  cv.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    g.lost = true;
    if (G === g) G = null;
  });
  return (G = g);
}
/** the same without holding up the page: waits until the chip says that it is done */
async function wake() {
  start();
  for (let i = 0; i < 400 && B; i++) {
    if (B.par ? B.gl.getProgramParameter(B.base.p, B.par.COMPLETION_STATUS_KHR) : i > 15) break;
    await new Promise(r => setTimeout(r, 25));
  }
  return !!boot();
}
async function bitmap(url) {
  const r = await fetch(url);
  if (!r.ok) throw Error(url + ' ' + r.status);
  const b = await r.blob();
  if (window.createImageBitmap)
    try {
      return await createImageBitmap(b, { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' });
    } catch {}
  const i = new Image();
  i.src = URL.createObjectURL(b);
  await i.decode();
  URL.revokeObjectURL(i.src);
  return i;
}
/** Work for the chip, a little at a time: a big picture sent in one go makes the phone miss a few */
let queue = [],
  busy = false;
const beat = () =>
  new Promise(r => setTimeout(r, 8)); /* not with a picture of the page: asking for one makes the page draw it */
async function work() {
  if (busy) return;
  busy = true;
  while (queue.length) {
    await beat();
    const t = performance.now();
    do queue.shift()();
    while (queue.length && performance.now() - t < 1.5);
  }
  busy = false;
}
const soon = f =>
  new Promise((y, n) => {
    queue.push(() => {
      try {
        y(f());
      } catch (e) {
        n(e);
      }
    });
    work();
  });
const ROWS = 128;
/** kind: 'c' color, 'a' color with see-through, 'g' gray. Shared between cards, dropped with the last one */
function texture(g, url, kind, make) {
  let t = g.tex.get(url);
  if (t) {
    t.n++;
    return t;
  }
  g.tex.set(url, (t = { n: 1, id: g.gl.createTexture(), url }));
  t.done = soon(() =>
    !t.n || g.lost ? null : make ? make(g, t) : bitmap(url),
  ) /* eight at once are 20 ms on a slow phone */
    .then(async b => {
      if (!t.n || g.lost || !b) return;
      if (make && window.HTMLCanvasElement && b instanceof HTMLCanvasElement && window.createImageBitmap)
        try {
          b = await createImageBitmap(b, { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' });
        } catch {}
      const gl = g.gl,
        T = gl.TEXTURE_2D,
        whole = b.height,
        strips = window.ImageBitmap && b instanceof ImageBitmap;
      const set = () => {
          gl.activeTexture(gl.TEXTURE0 + 9);
          gl.bindTexture(T, t.id);
          gl.pixelStorei(
            gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,
            kind === 'a' && !(window.ImageBitmap && b instanceof ImageBitmap),
          );
          gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
          gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        },
        F = kind === 'g' ? gl.RED : gl.RGBA,
        I =
          kind === 'g'
            ? gl.R8
            : gl.RGBA8; /* color goes as it is, with its unused fourth part: taking that out costs the page more than it saves */
      if (strips) {
        await soon(() => {
          if (!t.n || g.lost) return;
          set();
          gl.texStorage2D(T, 1 + Math.floor(Math.log2(Math.max(b.width, whole))), I, b.width, whole);
        });
        for (let y = 0; y < whole; y += ROWS)
          await soon(() => {
            if (!t.n || g.lost) return;
            set();
            gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y);
            gl.texSubImage2D(T, 0, 0, y, b.width, Math.min(ROWS, whole - y), F, gl.UNSIGNED_BYTE, b);
            gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
          });
        if (!t.n || g.lost) return;
        set();
      } else {
        set();
        gl.texImage2D(T, 0, I, F, gl.UNSIGNED_BYTE, b);
      }
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.generateMipmap(T);
      gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
      gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      if (g.an) gl.texParameterf(T, g.an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      if (!make) b.close?.();
    });
  return t;
}
/** which picture of a film is there: it has 24 a second, the screen up to 120 */
const shows = new WeakMap(),
  fresh = v => {
    if (!v.requestVideoFrameCallback) return v.currentTime ?? 0;
    let s = shows.get(v);
    if (!s) {
      shows.set(v, (s = { n: 1 }));
      const next = () => {
        s.n++;
        v.requestVideoFrameCallback(next);
      };
      v.requestVideoFrameCallback(next);
    }
    return v.paused ? -v.currentTime - 1 : s.n;
  };
const drop = (g, t) => {
  if (--t.n) return;
  g.gl.deleteTexture(t.id);
  g.tex.delete(t.url);
};
const less = window.matchMedia?.('(prefers-reduced-motion: reduce)'),
  calmQ = {
    get matches() {
      return !!less?.matches || document.documentElement.classList.contains('calm');
    },
  }; // the class is set by calmer() in screens.js
const NEED = (c, dir) => {
  const a = {},
    p = dir + c.id;
  if (c.art !== false)
    Object.assign(a, {
      tArt: [p + '-art.webp', 'c'],
      tBg: [p + '-bg.webp', 'c'],
      tGeo: [p + '-geo.webp', 'g'],
      tTex: [p + '-tex.webp', 'g'],
    });
  if (c.num || (c.kind === 'life' && !c.set)) a.tNum = [p + '-num.webp', 'g'];
  return Object.assign(a, {
    tInk: [p + '-ink.webp', 'a'],
    tMask: [p + '-mask.webp', 'c'],
    bInk: [dir + 'back-ink.webp', 'a'],
    bMask: [dir + 'back-mask.webp', 'c'],
  });
};

export function mountCard(
  canvas,
  card,
  { assets = './a/', still = false, sway = true, room = 0.86, source, plain: flatOf } = {},
) {
  const ctx = canvas.getContext('2d'),
    calm = () => still || calmQ?.matches;
  let g = boot(),
    tex = null,
    up = false,
    gone = false,
    flat = null,
    flatBack = null,
    film = null,
    fAmt = 0,
    fTex = null,
    fSeen = -1,
    cut = false,
    W = 340,
    H = 480,
    D = 1,
    last = 0,
    q = 1,
    slow = 0,
    fast = 0,
    avg = 16,
    trial = 0,
    capped = false,
    held = false,
    idle = 1,
    lamp = 0,
    lampTo = 0,
    kx = -0.24,
    ky = 0.42,
    kz = 0.95,
    tx = 0,
    ty = 0,
    kX = -0.24,
    kY = 0.42;
  const s = { x: 0, y: 0, vx: 0, vy: 0, f: 0, vf: 0, to: 0 },
    B = card.body || BODY[card.kind],
    hexes = { ink: hex(card.ink || '#dcec3a'), num: hex(card.nink || card.ink || '#dcec3a') };
  const load = () => {
    up = false;
    const mine = g;
    tex = {};
    for (const [k, [url, kind, make]] of Object.entries(source ? source(g) : NEED(card, assets)))
      tex[k] = texture(g, url, kind, make);
    return Promise.all(Object.values(tex).map(t => t.done)).then(() => {
      if (mine === g) up = true;
      return true;
    });
  };
  const plain = () =>
    flatOf
      ? flatOf()
          .then(([a, b]) => {
            flat = a;
            flatBack = b;
            return false;
          })
          .catch(() => false)
      : bitmap(`${assets}${card.id}-flat.webp`)
          .then(b => {
            flat = b;
            return bitmap(assets + 'back-flat.webp').then(b => {
              flatBack = b;
            });
          })
          .catch(() => {})
          .then(() => false);
  const ready = g
    ? load().catch(e => {
        console.warn(e);
        return plain();
      })
    : plain();
  const size = (w, h, dpr = Math.min(window.devicePixelRatio || 1, 3)) => {
    W = w;
    H = h;
    D = dpr;
    canvas.width = Math.round(W * D);
    canvas.height = Math.round(H * D);
  };
  /** one step of a spring, at a fixed pace so that it feels the same on every phone */
  function move(dt) {
    const c = calm(),
      free = !held && !c && sway;
    idle = mix(idle, free ? 1 : 0, 1 - Math.exp(-dt * (free ? 1.2 : 9)));
    const t = last / 1000,
      sx = Math.sin(t * 0.62) * 0.26 + Math.sin(t * 0.37 + 1) * 0.12,
      sy = Math.sin(t * 0.49 + 0.6) * 0.2;
    const X = tx + sx * idle,
      Y = ty + sy * idle,
      st = c ? 60 : 150,
      da = c ? 16 : held ? 19 : 13;
    for (let n = Math.ceil(dt / 0.008), i = 0, h = dt / n; i < n; i++) {
      s.vx += ((X - s.x) * st - s.vx * da) * h;
      s.x += s.vx * h;
      s.vy += ((Y - s.y) * st - s.vy * da) * h;
      s.y += s.vy * h;
      s.vf += ((s.to - s.f) * 78 - s.vf * (c ? 18 : 13.5)) * h;
      s.f += s.vf * h;
    }
    const k = 1 - Math.exp(-dt * 12);
    lamp = mix(lamp, lampTo, k);
    kx = mix(kx, kX, k);
    ky = mix(ky, kY, k);
    kz = mix(kz, lampTo ? 0.42 : 0.95, k);
  }
  const pose = { m: [1, 0, 0, 0, 1, 0, 0, 0, 1], cam: 3.4, unit: 0 };
  function render(t = performance.now()) {
    if (gone) return;
    const dt = last ? clamp((t - last) / 1000, 0, 0.05) : 0.016,
      gap = t - last;
    last = t;
    if (!g || g.lost) {
      if (dead) {
        if (flat) paint((Math.round(s.to / Math.PI) & 1 && flatBack) || flat);
        return;
      }
      g = boot();
      if (!g) return;
      fTex = null;
      load();
      return;
    }
    if (!up) {
      move(dt);
      return;
    }
    // if frames come late, draw fewer dots; if there is time, more. A phone that saves power gives 30 frames whatever we draw: then fewer dots don't help, and we go back
    if (gap > 4 && gap < 200) {
      avg = mix(avg, gap, 0.06);
      if (gap > 21) {
        fast = 0;
        if (++slow > 14 && q > 0.55 && !capped) {
          if (!trial) trial = avg;
          q = Math.max(0.55, q - 0.12);
          slow = 0;
          if (q < 0.7) {
            if (avg > trial * 0.88) {
              q = 1;
              capped = true;
            }
            trial = 0;
          }
        }
      } else {
        slow = Math.max(0, slow - 0.5);
        if (++fast > 240 && q < 1) {
          q = Math.min(1, q + 0.08);
          fast = 0;
        }
      }
    }
    move(dt);
    draw(q);
  }
  function draw(q) {
    const { gl, cv } = g,
      M = best(g, card),
      u = M.u,
      w = Math.max(2, Math.round(W * D * q)),
      h = Math.max(2, Math.round(H * D * q));
    if (cv.width < w || cv.height < h) {
      cv.width = Math.max(cv.width, w);
      cv.height = Math.max(cv.height, h);
    }
    const ay = s.x * 0.42 + s.f,
      ax = -s.y * 0.36,
      cy = Math.cos(ay),
      sy = Math.sin(ay),
      cx = Math.cos(ax),
      sx = Math.sin(ax),
      rz = s.x * s.y * -0.03,
      m = pose.m; // rotY * rotX, column by column
    const a = [cy, 0, -sy, sy * sx, cx, cy * sx, sy * cx, -sx, cy * cx],
      cz = Math.cos(rz),
      sz = Math.sin(rz);
    for (let i = 0; i < 9; i += 3) {
      m[i] = cz * a[i] - sz * a[i + 1];
      m[i + 1] = sz * a[i] + cz * a[i + 1];
      m[i + 2] = a[i + 2];
    }
    const view = Math.max(1 / room, ((1.4 / room) * W) / H),
      back = m[8] < 0,
      L = tex;
    pose.unit = W / view; // card widths to css pixels
    gl.useProgram(M.p);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    const bind = (i, x) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, x || g.blank);
    };
    const hasArt = L.tArt && !cut;
    bind(0, L.tArt?.id);
    bind(1, L.tBg?.id);
    bind(2, L.tGeo?.id);
    bind(3, L.tTex?.id);
    bind(4, L.tNum?.id);
    bind(5, back ? L.bInk.id : L.tInk.id);
    bind(6, back ? L.bMask.id : L.tMask.id);
    let vid = 0,
      vx = 1,
      vy = 1;
    if (film && fAmt > 0) {
      if (film.readyState >= 2 || film.width) {
        if (!fTex) {
          fTex = gl.createTexture();
          bind(7, fTex);
          for (const [k, v] of [
            [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
            [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
            [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
            [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
          ])
            gl.texParameteri(gl.TEXTURE_2D, k, v);
          fSeen = -1;
        } else bind(7, fTex);
        const at = fresh(film);
        if (at !== fSeen) {
          try {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, film);
            fSeen = at;
          } catch {}
        }
        vid = fSeen >= 0 ? 1 : 0;
        const r = (film.videoWidth || film.width) / (film.videoHeight || film.height) / (5 / 7);
        r > 1 ? (vx = 1 / r) : (vy = r);
      } else bind(7, null);
    } else bind(7, null);
    const F = back ? BODY.back : B,
      P = back ? F[3] : card.pfoil || F[3],
      num = !!L.tNum && !back,
      at = card.at || [0.5, 0.4],
      tu = card.tune || [1, 0.3, 1, 1];
    gl.uniform2f(u.uRes, w, h);
    gl.uniform3f(u.uView, view / w, pose.cam, 0);
    gl.uniformMatrix3fv(u.uM, false, m);
    const mir = back ? -1 : 1;
    gl.uniform3f(u.uKey, back ? 0.24 : kx - s.x * 0.5 * mir * (1 - lamp), ky + s.y * 0.5 * (1 - lamp), kz);
    gl.uniform4f(u.uTune, ...tu);
    back ? gl.uniform4f(u.uAt, 0.1, 0.28, 0, 0) : gl.uniform4f(u.uAt, at[0] - 0.5, 0.7 - at[1] * 1.4, 0, 0);
    gl.uniform4f(u.uFilm, back || card.pic ? 0 : fAmt, 0, vx, vy);
    gl.uniform1f(u.uLoop, card.pic && vid ? fAmt : 0);
    gl.uniform4f(u.uPic, ...(card.pic || [0, 0, 1, 1]));
    gl.uniform4f(u.uHer, ...(card.her || card.pic || [0, 0, 1, 1]));
    gl.uniform3f(u.uInk, ...(back ? [0.86, 0.925, 0.227] : hexes.ink));
    gl.uniform3f(u.uNum, ...hexes.num);
    gl.uniform3f(u.uCore, ...(card.core || [0.97, 0.95, 0.9]));
    const wy = card.cy ?? 0.5,
      k = F[5];
    k && !back
      ? gl.uniform4f(u.uWin, k[0], k[1] - wy * (k[2] - k[3]) - (card.lift || 0) * k[2], 1 / k[2], 1 / k[2])
      : gl.uniform4f(u.uWin, 0, 0, 1, 1);
    gl.uniform1f(u.uT, calm() ? 0 : (last / 1000) % 3600);
    gl.uniform1f(u.uDeep, F[1] * (card.deep || 1));
    gl.uniform1f(u.uSink, F[2]);
    gl.uniform1f(u.uThick, B[0]);
    gl.uniform1f(u.uBack, +back);
    gl.uniform1f(u.uLamp, lamp);
    gl.uniform1f(u.uSee, card.see || 0);
    gl.uniform1f(u.uNz, card.nz ?? 0.5);
    gl.uniform1f(u.uHasNum, +num);
    gl.uniform1f(u.uHasArt, +!!hasArt);
    gl.uniform1f(u.uHole, +(card.kind === 'outfit' || !!card.hole));
    gl.uniform1f(u.uHoleY, card.hole ?? 0.622);
    gl.uniform1i(u.uShape, SHAPE[card.shape] || 0);
    gl.uniform1f(u.uZoom, ZOOM[card.kind] ?? 0.955);
    gl.uniform4f(u.uEyes, ...(card.eyes && !back ? card.eyes : [0, 0, 0, 0]));
    gl.uniform1f(u.uGrain, F[4]);
    gl.uniform1f(u.uVid, vid);
    gl.uniform1i(u.uKind, KIND[card.kind] ?? 5);
    gl.uniform1i(u.uFoil, FOIL[card.foil] || 0);
    gl.uniform1i(u.uNFoil, FOIL[card.nfoil] ?? 1);
    gl.uniform1i(u.uPFoil, FOIL[P]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(cv, 0, cv.height - h, w, h, 0, 0, canvas.width, canvas.height);
  }
  function paint(b) {
    const w = canvas.width,
      h = canvas.height,
      k = Math.min(w * room, (h * room * 5) / 7) / b.width,
      x = (w - b.width * k) / 2,
      y = (h - b.height * k) / 2;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(b, x, y, b.width * k, b.height * k);
  }
  size(canvas.clientWidth || W, canvas.clientHeight || H);
  return {
    card,
    ready,
    size,
    render,
    pose,
    tilt(x, y) {
      if (x == null) {
        held = false;
        tx = ty = 0;
        return;
      }
      held = true;
      const k = calm() ? 0.35 : 1;
      tx = clamp(x, -1, 1) * k;
      ty = clamp(-y, -1, 1) * k;
    },
    press(x, y, down) {
      lampTo = down ? 1 : 0;
      const v = Math.max(1 / room, ((1.4 / room) * W) / H);
      if (down) {
        kX = clamp((x - 0.5) * v, -0.6, 0.6);
        kY = clamp(((0.5 - y) * v * H) / W, -0.8, 0.8);
      } else {
        kX = -0.24;
        kY = 0.42;
      }
    },
    flip(to) {
      const now = Math.round(s.to / Math.PI) & 1;
      if (to === undefined || !!to !== !!now) s.to += Math.PI;
      if (calm()) {
        s.f = s.to;
        s.vf = 0;
      }
    },
    /** by hand: the card turns after the finger, to this many radians. where: how far it really is */
    turn(a) {
      s.to = a;
      if (calm()) {
        s.f = a;
        s.vf = 0;
      }
    },
    get where() {
      return s.f;
    },
    film(v, amt = 0) {
      film = v;
      fAmt = clamp(amt, 0, 1);
    },
    window(on) {
      cut = !!on;
    },
    /** moves the lamp that is always on, in card widths from the middle: for photographs */
    light(x, y) {
      kx = kX = x;
      ky = kY = y;
    },
    /** straight to a pose, without the spring: for pictures and tests */
    set(x, y, back = 0) {
      s.x = tx = x;
      s.y = ty = -y;
      s.vx = s.vy = 0;
      s.f = s.to = back ? Math.PI : 0;
      held = true;
      idle = 0;
    },
    get quality() {
      return q;
    },
    draw: () => {
      if (up) draw(1);
      else if (flat) paint(flat);
    },
    dispose() {
      if (gone) return;
      gone = true;
      if (g && !g.lost && tex) {
        for (const t of Object.values(tex)) drop(g, t);
        if (fTex) g.gl.deleteTexture(fTex);
      }
      tex = null;
      flat?.close?.();
      flatBack?.close?.();
    },
  };
}
/** is there a graphics chip we can use? */
export const canShine = () => !!boot();
/** the shared context and its helpers, for live.js, which makes a card's pictures on the phone */
export const shared = { boot, wake, bitmap };

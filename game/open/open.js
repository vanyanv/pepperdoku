// The seven ways a pack opens: a page of its own, in a frame. shop.js sends the cards and shows them again afterwards.
// It knows nothing about odds or treats. It hears { do: 'warm' | 'hold' | 'open' | 'stop' | 'free' } and says { pack: 'ready' | 'plain' |
// 'playing' | 'opened' }. Whatever goes wrong in here ends with 'opened', and then shop.js shows the five cards itself.
import{AURA,HER,SHAPES,VS,lamp,light,outfit}from'../world.js';import{pacer}from'../pace.js';
{
const $=i=>document.getElementById(i),R=['Regular','Rare','Super rare','Full art','Legendary','Gold','Secret Baby','Outfit','Ultra rare','Mega rare'],MD=[0,0,1,2,0,3,0,4,5,6],LOOK=[0,1,1,0,2,0,3,0,0,0];
let calm=false;{const q=matchMedia('(prefers-reduced-motion:reduce)'),f=()=>{let on=false;try{on=parent.document.documentElement.classList.contains('calm')}catch{}calm=q.matches||on;document.documentElement.classList.toggle('calm',calm)};f();q.addEventListener('change',f);addEventListener('message',f)/* before the listener below: the switch in Settings counts for the next pack */}
/* cover: ice, paper, glitter, foil */
const PACKS=[['Snowed In','snow','cobalt',0,1],['Christmas','xmas','tomato',1,1],['The Day After','after','pink',2,2],['Classic','classic','leaf',3,0],['Deluxe','deluxe','marigold',3,2],['World Tour','tour','sky',1,0],['Make Believe','dream','violet',2,2]].map(([name,img,ink,cover,amb],i)=>({name,img:`a/w${img}.webp`,ink:`var(--${ink})`,cover,pat:i,amb,i}));
const RAY=['#4f7dff','#ffbe14','#ff8cbe','#2fbf6b','#ff5a36'],PAW='<path d="M50 48c-15 0-29 17-29 31 0 9 7 13 15 13 6 0 9-2 14-2s8 2 14 2c8 0 15-4 15-13 0-14-14-31-29-31z"/><ellipse cx="15" cy="43" rx="10" ry="14" transform="rotate(-22 15 43)"/><ellipse cx="37" cy="22" rx="10.500" ry="15" transform="rotate(-7 37 22)"/><ellipse cx="63" cy="22" rx="10.500" ry="15" transform="rotate(7 63 22)"/><ellipse cx="85" cy="43" rx="10" ry="14" transform="rotate(22 85 43)"/>';
const KIN={lizzy:'Pepper’s mom',jack:'Pepper’s dad'},mega=c=>KIN[c.id]?`${KIN[c.id]}. Mega rare`:'Mega rare';
let up=false,run=0,buzzes=true;const S={},imgs={};let mode='',N=null;
const buzz=p=>{if(buzzes)try{navigator.vibrate?.(p)}catch{}},/* in braces: Safari takes a last call in place of its caller, and then the message seems to come from the page it goes to */tell=pack=>{parent.postMessage({pack},location.origin)};
/* nothing in here waits longer than this for the network */
const late=(p,ms=2500)=>Promise.race([p,new Promise((_,no)=>setTimeout(no,ms,Error('late')))]);
/* work done ahead leaves room for a finger on the screen behind it: small steps, one after the other whoever asks, each in a quiet moment and none while
   something moves there (shop.js says 'hold'). Steps that take next to nothing share a moment. Once this page is on the screen itself, every step only lets a picture in between */
let moved=-1e3,till=0,line=Promise.resolve();const nap=ms=>new Promise(r=>setTimeout(r,ms)),quiets=async()=>{if(performance.now()<till)return;for(;;){if(up||innerWidth)await nap(12);else{await nap(16);/* a frame for the page around it between two steps: what swipes or sways there would stop */await new Promise(r=>self.requestIdleCallback?requestIdleCallback(r,{timeout:120}):setTimeout(r,24));if(performance.now()-moved<300){await nap(60);continue}}till=performance.now()+3;return}},rest=()=>line=line.then(quiets);
/* the big card, drawn by the graphics chip: scene, foil, frame, Pepper, words, cover */

/* one program for every card, and a small one for each outfit in the pack: only the effects it needs, and what is known about it is written in */
const FS=c=>`precision highp float;varying vec2 cc0;uniform sampler2D B,F,T,V,Z,C;uniform float cov,amb,pat,r,shiny,frost,t;uniform vec2 k;uniform vec3 fc;float mk=0.;
${c?`#define FIT
#define md 4.
#define dep 0.
#define vid 0.
#define ol ${c.o}.
#define PL ${c.world?1:0}.
#define SHADE .42
${c.world?'#define PLACE':''}
${c.world&&c.o>1?'#define HALO':''}`:`uniform float md,fx,lv,dep,vid;
#define ol -1.
#define PL 0.
#define SHADE (is(7.)?.12:.42)`}
${SHAPES}
float box(vec2 p,vec2 b,float q){vec2 d=abs(p)-b+q;return length(max(d,0.))+min(max(d.x,d.y),0.)-q;}
vec4 facet(vec2 p){vec2 g=floor(p),f=fract(p),best=vec2(0);float a=9.,b=9.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 o=vec2(float(i),float(j)),s=h2(g+o),d=o+s-f;float l=dot(d,d);if(l<a){b=a;a=l;best=s;}else if(l<b)b=l;}return vec4(best,sqrt(b)-sqrt(a),a);}
float paw(vec2 p){float d=length((p-vec2(0.,.12))*vec2(1.,1.2))-.2;d=min(d,length(p-vec2(-.27,-.06))-.085);d=min(d,length(p-vec2(-.1,-.24))-.09);d=min(d,length(p-vec2(.1,-.24))-.09);return min(d,length(p-vec2(.27,-.06))-.085);}
vec4 pattern(vec2 q){vec2 p=q*(pat<1.5?7.:pat<2.5?9.:pat<3.5?8.:1.);if(pat<1.5){float s=(q.x+q.y)*11.;return vec4(h1(vec2(floor(s),2.)),h1(vec2(floor(s),5.)),abs(fract(s)-.5)*.6,0.);}
if(pat<2.5){float row=floor(p.y);p.x+=mod(row,2.)*.5;vec2 g=floor(p),h=h2(g);float d=length(fract(p)-.5)-(.16+.3*h.x);return d<0.?vec4(h,-d,0.):vec4(.1,.1,.2,0.);}
if(pat<3.5){float row=floor(p.y);p.x+=mod(row,2.)*.5;vec2 g=floor(p),h=h2(g);float d=paw((fract(p)-.5)*1.05);return d<0.?vec4(h,-d*2.,0.):vec4(.12,.12,.2,0.);}
float an=atan(q.y-.62,q.x-.36)*9.;return vec4(h1(vec2(floor(an),1.)),h1(vec2(floor(an),7.)),abs(fract(an)-.5)*.5,0.);}
${c?HER+outfit(c)+(c.world?AURA(c.o):''):`bool is(float n){return abs(fx-n)<.5;}
float pixp(){float x=mod(t,6.5);return x<1.6?pow(sin(x/1.6*3.1416),.7):0.;}
vec2 pixl(vec2 u){float x=pixp();if(x<.04)return u;float n=floor(mix(240.,44.,min(1.,x*1.5)));vec2 g=vec2(n*.75,n);return (floor(u*g)+.5)/g;}
vec2 lift(vec2 u){if(is(3.)){u-=.5;float a=sin(t*.7)*.05;u=mat2(cos(a),-sin(a)*1.333,sin(a)*.75,cos(a))*u;u+=.5;u.y+=sin(t*.9)*.014;u.x+=cos(t*.6)*.008;}
if(is(2.))u.y+=sin(t*1.4)*.004;
if(is(4.)){float j=abs(sin(t*2.2));u.y+=(j-.5)*.02;u=pixl(u);}
if(is(1.)){u.y+=abs(sin(t*2.))*.005;}
return u;}
vec3 scene(vec2 u){vec2 s=u*vec2(.75,1.);
if(is(1.)){vec2 C=vec2(.5,.4)*vec2(.75,1.),d=s-C;float r=length(d*vec2(1.,1.02)),fa=smoothstep(.27,.02,r),m=smoothstep(.285,.255,r);float p0=fract(t*.13),p1=fract(t*.13+.5),w=abs(p0*2.-1.);vec3 o=vec3(0.);
for(int i=0;i<2;i++){float ph=i<1?p0:p1,a=-(ph-.5)*(1.1+3.2*fa),z=1.+(ph-.5)*.22;vec2 e=mat2(cos(a),-sin(a),sin(a),cos(a))*d*z;o+=texture2D(B,(C+e)/vec2(.75,1.)).rgb*(i<1?1.-w:w);}
vec3 b=mix(texture2D(B,u).rgb,o,m);return b;}
if(is(2.)){float h=smoothstep(.25,.9,u.y);u.x+=sin(u.y*46.-t*5.)*.0022*h+sin(u.y*19.-t*3.)*.0025*h;u.y+=sin(u.x*30.+t*4.)*.0016*h;return texture2D(B,u).rgb;}
if(is(3.)){u.x+=sin(u.y*15.+t*1.1)*.0045;u.y+=sin(u.x*12.+t*.9)*.0045;return texture2D(B,u).rgb;}
if(is(4.)){u=pixl(u);float g=step(.985,fract(sin(floor(t*9.)*7.1)*43.));float row=floor(u.y*24.);u.x+=g*(h1(vec2(row,floor(t*9.)))-.5)*.05;float e=.0022+g*.008+pixp()*.006;return vec3(texture2D(B,u+vec2(e,0.)).r,texture2D(B,u).g,texture2D(B,u-vec2(e,0.)).b);}
if(is(5.)){vec2 C=vec2(.4995,.371)*vec2(.75,1.),d=s-C;float r=length(d),a=t*.16,m=smoothstep(.2795,.2765,r);vec2 e=mat2(cos(a),-sin(a),sin(a),cos(a))*d;return mix(texture2D(B,u).rgb,texture2D(B,(C+e)/vec2(.75,1.)).rgb,m);}
if(is(7.)){float x=mod(t*.21,4.),i=floor(x),n=mod(i+1.,4.),p=smoothstep(.55,.98,x-i);float l=u.x*.7+u.y*.5+(vn(u*vec2(9.,12.))-.5)*.3;float e=p*1.7-.25,w=smoothstep(e+.02,e-.02,l);vec2 v=clamp(u,.004,.996)*.5;vec3 A=texture2D(B,v+vec2(mod(i,2.),floor(i*.5))*.5).rgb,N=texture2D(B,v+vec2(mod(n,2.),floor(n*.5))*.5).rgb;return mix(A,N,w)+vec3(1.,.9,.6)*smoothstep(.06,0.,abs(l-e))*step(.001,p)*step(p,.999)*.8;}
if(is(22.)){float h=smoothstep(.45,.9,u.y);u.x+=sin(u.y*30.+t*2.4)*.003*h;u.y+=sin(u.x*17.+t*1.9)*.004*h;}
if(is(25.)||is(28.)){float h=smoothstep(is(28.)?.58:.7,.85,u.y)*(1.-mk);u.x+=sin(u.y*60.-t*2.4)*.0035*h;}
if(is(34.)){float h=1.-mk*.6;u.x+=sin(u.y*7.+t*1.3)*.006*h;u.y+=sin(u.x*9.+t*1.6)*.006*h;}
if(is(39.)){float h=smoothstep(.55,.85,u.y)*(1.-mk);u.x+=sin(u.y*50.-t*2.)*.003*h;}
if(is(27.)||is(38.)){u.x+=sin(u.y*24.-t*3.)*.0014*(1.-mk);}
if(is(23.)){float h=1.-mk;u.x+=sin(u.y*11.-t*1.7)*.006*h;u.y+=sin(u.x*13.+t*1.2)*.004*h;}
return texture2D(B,u).rgb;}
float rain(vec2 p,float s){p.x+=p.y*.12;p.y-=t*2.1;vec2 g=vec2(floor(p.x*s),0.);p.y+=h1(g)*9.;g.y=floor(p.y*2.6);float h=h1(g+3.);return smoothstep(.09,.0,abs(fract(p.x*s)-.5))*smoothstep(0.,.3,fract(p.y*2.6))*smoothstep(.55,.3,fract(p.y*2.6))*step(.62,h);}
vec3 live(vec2 u,vec3 b){vec2 s=u*vec2(.75,1.);float L=dot(b,vec3(.33)),bk=1.-.88*mk;vec3 o=vec3(0.);
if(is(20.)){float bl=clamp((b.b-b.r)*2.,0.,1.);b*=1.+bl*(.5*vn(s*vec2(14.,10.)+vec2(0.,t*2.2))+.25*sin(t*3.+u.x*9.)-.1);o=vec3(.35,.75,1.)*(mots(s,10.,.14,.05,.08)+mots(s+3.,18.,.22,.04,.09))*1.2;}
if(is(21.)){float ft=max(petal(s,4.,.05),petal(s+5.,7.,.08));b=mix(b,vec3(1.,.98,.95),ft*bk*.9);o=vec3(1.,.93,.75)*(mots(s,9.,-.03,.04,.06)+spark(s,13.));b*=1.+.1*sin(t*1.2+u.x*4.);}
if(is(22.)){float f1=flash(0.),f2=flash(1.6);b*=1.+(f1+f2)*(1.-mk*.5)*1.2;o=vec3(.7,.85,1.)*(bolt(s,floor(t/3.7)+4.,.12)*f1+bolt(s,floor((t+1.6)/3.7)+17.,.63)*f2)+vec3(.6,.75,.85)*(rain(s,34.)+rain(s*1.7+3.,30.)*.6)*.45;}
if(is(23.)){float sm=vn(vec2(s.x*7.+sin(s.y*6.+t)*.6,s.y*5.+t*.7))*vn(vec2(s.x*13.-t*.3,s.y*9.+t));float pu=clamp((min(b.r,b.b)-b.g)*2.2,0.,1.);b*=1.+pu*(sm*1.5-.2);o=vec3(1.,.8,.4)*(mots(s,12.,.07,.06,.07)+spark(s,15.)*1.2)+vec3(.8,.4,1.)*mots(s+4.,8.,.1,.07,.09);}
if(is(24.)){o=vec3(.75,1.,.45)*(mots(s,8.,.025,.09,.1)+mots(s+6.,14.,.04,.07,.08))*1.3;b*=1.+clamp((b.g-b.r)*2.,0.,1.)*.35*sin(t*1.4+u.x*6.+u.y*4.);o+=vec3(.7,1.,.6)*pow(.5+.5*sin((u.x+u.y*.5)*26.+sin(t*.3)*2.),4.)*smoothstep(.7,0.,u.y)*.09;}
if(is(25.)){float w=pow(.5+.5*sin((u.x*.8+u.y)*7.-t*1.1),6.);o=hue(u.x*.9+u.y*.4+t*.06)*w*.3*(.3+L)+vec3(1.)*(spark(s,14.)+spark(s+3.,22.))*1.1+vec3(1.,.8,1.)*mots(s,10.,.05,.04,.06);}
if(is(26.)){float y=smoothstep(.5,.02,u.y);float a=vn(vec2(s.x*5.+t*.15,t*.12))*.5+vn(vec2(s.x*13.-t*.2,3.))*.3;float cu=pow(.5+.5*sin(s.x*30.+a*12.+t*.5),2.)*smoothstep(.0,.16,u.y-a*.25)*y;o=mix(vec3(.2,1.,.6),vec3(.7,.35,1.),clamp(1.-u.y*2.4+a*.3,0.,1.))*cu*.65+flakes(s,9.,.09)*.8;}
if(is(27.)){vec2 e=s-vec2(.375,.36);float an=atan(e.y,e.x),ho=clamp((b.r-b.b)*1.3-.3,0.,1.);b*=1.+ho*(.22*sin(t*2.)+.25*vn(s*11.+vec2(0.,t)));o=vec3(1.,.75,.3)*(pow(.5+.5*sin(an*11.+t*.45),4.)*smoothstep(.1,.4,length(e))*.28+mots(s,12.,.1,.05,.07)*1.1);}
if(is(28.)){o=vec3(.85,.93,1.)*(spark(s,12.)+spark(s+2.,20.)*1.3)*1.2+vec3(1.,.85,.5)*mots(s,9.,.03,.04,.05);float gd=gold(b);b*=1.+gd*.4*sin(t*1.5+u.y*9.);float x=mod(t,5.);if(x<1.){vec2 e=s-vec2(.78-x*.9,.04+x*.26);vec2 dr=normalize(vec2(.9,-.26));float al=dot(e,dr),ac=abs(dot(e,vec2(-dr.y,dr.x)));o+=smoothstep(.005,0.,ac)*smoothstep(.2,0.,al)*step(0.,al)*(1.-x);}}
if(is(30.)){float gd=gold(b)*(1.-.6*mk),w=pow(.5+.5*sin((u.x*.9+u.y*.6)*8.-t*1.5+k.x*3.),5.);b+=vec3(1.,.85,.5)*gd*w*.75;o=vec3(1.,.92,.7)*(spark(s,13.)+mots(s,10.,.03,.04,.05))*.95;}
if(is(31.)){vec2 g=vec2(66.,88.);vec2 p=floor(u*g);float n=h1(p+floor(t*3.+h1(p)*3.));o=vec3(1.,.95,.6)*step(.992,n)*.9;b*=.96+.04*sin(u.y*640.);}
if(is(32.)){float sa=max(b.r,max(b.g,b.b))-min(b.r,min(b.g,b.b));float bz=sin(t*31.)*sin(t*2.7)>.86?.35:1.;float si=step(u.x,.5)>.5?bz:1.;b*=mix(1.,si*(1.12+.12*sin(t*3.)),clamp(sa*1.8-.2,0.,1.));}
if(is(35.)){o=vec3(.75,.85,1.)*(rain(s,38.)+rain(s*1.6+3.,34.)*.6)*.6;}
if(is(36.)){vec2 e=s-vec2(.375,.34);float an=atan(e.y,e.x),l=length(e);float h=h1(vec2(floor(an*26.),4.));o=vec3(.7,.85,1.)*smoothstep(.2,0.,abs(fract(an*26.)-.5))*smoothstep(.16,0.,abs(fract(h*7.+t*(.35+h*.3))-l*1.4))*step(.5,h)*smoothstep(.05,.25,l)*step(u.y,.62);}
if(is(37.)){float p=max(petal(s,5.,.08),petal(s+7.,8.,.12));b=mix(b,vec3(1.,.72,.84),p*(1.-.92*mk)*.95);}
if(is(38.)){float st=vn(vec2(s.x*8.+sin(s.y*7.+t)*.5,s.y*5.+t*.9))*vn(vec2(s.x*15.-t*.3,s.y*9.+t*1.4));o=vec3(1.,.97,.92)*pow(st,1.4)*.75*smoothstep(.85,.45,u.y);}
if(is(39.)){float ho=clamp((b.r-b.b)*1.5-.35,0.,1.);b*=1.+ho*.7*(vn(s*9.+vec2(t*1.3,t*.9))-.4);o=vec3(1.,.75,.35)*mots(s,9.,.03,.05,.08);}
if(is(29.)){vec2 e=s-vec2(.21,.43);float an=atan(e.y,e.x),be=smoothstep(.26,0.,abs(an+.05-sin(t*.7)*.3))*smoothstep(.02,.2,length(e))*step(0.,e.x);o=vec3(1.,.86,.5)*(be*.42+smoothstep(.13,0.,length(e))*(.3+.2*sin(t*2.))+mots(s,10.,.03,.03,.05)*.5);}if(is(33.)){vec2 e=s-vec2(.12,.42);float an=atan(e.y,e.x),l=length(e),h=h1(vec2(floor(an*22.),4.));o=mix(vec3(.45,.8,1.),vec3(1.,.6,.25),step(.6,h1(vec2(floor(an*22.),9.))))*smoothstep(.3,0.,abs(fract(an*22.)-.5))*smoothstep(.22,0.,abs(fract(h*7.+t*(.7+h*.6))-l*1.1))*step(.35,h)*smoothstep(.06,.25,l)*1.2;}if(is(40.)){o=vec3(1.,.85,.6)*mots(s,8.,.03,.04,.06)*.8;b*=1.+.12*sin(t*.9+u.x*5.);}
return b+o*bk;}
vec3 glow(vec2 u,vec3 b){vec2 s=u*vec2(.75,1.);float L=dot(b,vec3(.33));
if(is(1.)){float r=length(s-vec2(.375,.4));b*=1.+.35*smoothstep(.07,0.,abs(r-.31))*(.5+.5*sin(t*2.));b+=vec3(.7,.55,1.)*mots(s,9.,.05,.03,.06)*.9;b+=vec3(1.,.8,.5)*smoothstep(.45,.75,u.y)*.08*(1.+sin(t*2.));}
if(is(2.)){float hot=clamp((b.r-b.b)*1.4-.2,0.,1.);b*=1.+hot*(.35*sin(t*2.6+u.x*7.)+.2*vn(s*12.+vec2(0.,t*2.)));b+=vec3(1.,.5,.12)*(mots(s,11.,.17,.05,.07)+mots(s+3.,19.,.26,.04,.09))*1.3;}
if(is(3.)){float pk=clamp((b.r-.38)*2.,0.,1.);b*=1.+pk*.55*sin(t*1.7+u.y*8.+u.x*5.);float a=atan(s.x-.4,s.y+.25);b+=vec3(.35,.8,.75)*pow(.5+.5*sin(a*34.+sin(t*.4)*3.),3.)*smoothstep(.75,0.,u.y)*.2;b+=vec3(.75,.95,1.)*(ring(s,6.,.06)+ring(s+5.,11.,.1)*.7)*.8;}
if(is(4.)){float x=pixp();b*=.93+.07*sin(u.y*900.);b+=vec3(.4,.7,1.)*smoothstep(.02,0.,abs(fract(u.y-t*.13)-.5))*.18;b=mix(b,floor(b*5.+.5)/5.,x*.8);b+=vec3(1.,.4,.9)*L*.25*(.5+.5*sin(t*3.));}
if(is(5.)){vec2 d=s-vec2(.375,.371);float r=length(d),an=atan(d.y,d.x);b*=1.+.35*smoothstep(.29,.2,r)*sin(an*3.-t*1.2);vec3 ray=hue(an*1.3+t*.05);b+=ray*pow(.5+.5*sin(an*9.-t*.5),3.)*smoothstep(.05,.4,d.y)*.26;b+=vec3(1.,.95,.8)*mots(s,14.,-.015,.02,.045)*.7;}
if(is(6.)){float f1=flash(0.),f2=flash(1.6);b*=1.+(f1+f2)*1.1;b+=vec3(.6,.75,1.)*(bolt(s,floor((t)/3.7)+2.,.14)*f1+bolt(s,floor((t+1.6)/3.7)+31.,.62)*f2);vec2 d=s-vec2(.38,.395);float an=atan(d.y,d.x);float on=pow(.5+.5*cos(an-t*2.2),14.);b+=vec3(1.,.8,.35)*on*smoothstep(.055,.02,abs(length(d)-.222))*(.25+L);}
if(is(7.)){float x=mod(t*.21,4.);float a=max(0.,1.-abs(x-.35)*1.6)+max(0.,1.-abs(x-4.35)*1.6),m=max(0.,1.-abs(x-1.4)*1.5),o=max(0.,1.-abs(x-2.4)*1.4),w=max(0.,1.-abs(x-3.4)*1.4);float p=max(petal(s,5.,.09),petal(s+7.,8.,.13));b=mix(b,mix(vec3(1.,.76,.87),vec3(.93,.45,.12),step(.01,o)),p*min(1.,(a+o)*1.4));b+=vec3(1.,.95,.6)*mots(s,10.,.03,.05,.06)*m+flakes(s,8.,.09)*w*.9+flakes(s+4.,14.,.06)*w*.6;}
if(is(8.)){float st=vn(vec2(s.x*9.+sin(s.y*7.+t)*.5,s.y*6.+t*1.1))*vn(vec2(s.x*17.-t*.3,s.y*10.+t*1.7));float z=smoothstep(.42,.05,u.x)*smoothstep(.98,.78,u.y)*smoothstep(.3,.75,u.y);b+=vec3(1.,.96,.9)*pow(st,1.5)*z*1.5;b+=vec3(1.,.6,.2)*mots(s,16.,.3,.05,.09)*smoothstep(.55,.1,u.x)*smoothstep(.45,.8,u.y);float nb=step(.79,u.x)*step(u.y,.5);b*=1.+nb*clamp((max(b.r,b.b)-b.g)*1.6,0.,1.)*(.55*sign(sin(t*7.)*sin(t*2.3))+.3);b*=1.+.12*step(u.y,.3)*step(u.x,.5)*L*sin(t*11.);}
if(is(9.)){b+=vec3(1.,.9,.85)*(ring(s,7.,.09)+ring(s+3.,12.,.15)*.6)*.4;}
if(is(10.)){b+=vec3(1.,.95,.85)*(spark(s+2.,11.)+spark(s,19.))*.9*smoothstep(.75,.35,u.y);float x=mod(t,5.);if(x<1.){vec2 e=s-vec2(.8-x*.95,.03+x*.28);vec2 dr=normalize(vec2(.95,-.28));float al=dot(e,dr),ac=abs(dot(e,vec2(-dr.y,dr.x)));b+=vec3(1.,.97,.85)*smoothstep(.005,0.,ac)*smoothstep(.2,0.,al)*step(0.,al)*(1.-x);}}
if(is(11.)){vec2 d=s-vec2(.375,.245);float an=atan(d.y,d.x),r=length(d);b+=vec3(1.,.85,.5)*pow(.5+.5*sin(an*12.+t*.35),4.)*smoothstep(.12,.3,r)*smoothstep(.75,.25,r)*.2;b+=vec3(1.,.85,.45)*mots(s,10.,.05,.05,.05)*.8;}
if(is(12.)){vec2 d=s-vec2(.635,.345);float r=length(d);b*=1.+lv*.35;b+=vec3(1.,.8,.4)*(smoothstep(.028,0.,abs(fract(r*4.-t*1.6)-.5)*.25)*.5*smoothstep(.5,.05,r)*lv+smoothstep(.2,0.,r)*lv*.35);b+=hue(h1(floor(s*6.))+t*.1)*mots(s,6.,.12,.06,.05)*(.25+lv);}
return b;}
vec3 shine(vec2 u,vec4 f){vec3 b=f.rgb;if(is(2.)){float hot=clamp((b.r-b.b)*1.5-.25,0.,1.);b*=1.+hot*(.22*sin(t*2.6+u.y*13.)+.35*vn(vec2(u.x*15.,u.y*18.+t*2.6))-.1);}
if(is(4.)){float x=pixp();b=mix(b,floor(b*5.+.5)/5.,x*.7);}
if(is(5.)){float l=smoothstep(.95,.3,u.y);b+=hue(u.x*1.4+t*.12)*f.a*.09*l*(.6+.4*sin(t+u.x*9.));}
if(is(6.)){float q=flash(0.)+flash(1.6);b*=1.+q*.7;b+=vec3(.35,.55,1.)*clamp((b.b-b.r)*3.,0.,1.)*(.6+.6*sin(t*17.+u.y*30.))*.6;}
return min(b,vec3(f.a));}`}
void main(){vec2 c=(cc0-.5)*1.17+.5;vec2 q=vec2(c.x*5./7.,c.y),pc=(c-.5)*vec2(5./7.,1.);float sd=box(pc,vec2(5./14.,.5),.012);float A=smoothstep(.0015,-.0015,sd);bool mega=md>5.5,ultra=md>4.5&&md<5.5,out_=md>.5&&md<1.5||md>3.5&&md<4.5;if(A<=0.&&!out_){gl_FragColor=vec4(0);return;}
vec2 a=(c-.5)*vec2(.952,1.)*(md>1.5&&md<2.5||mega?.97:.93)+.5;vec2 ub=a+k*vec2(.026,.022),uf=a-k*vec2(.02,.016);if(out_)uf=(c-vec2(.5,md>3.5?.46:.48))*vec2(.952,1.)*(md>3.5?.8:.865)+vec2(.5,md>3.5?.5:.5)-k*vec2(.03,.026);if(md>1.5&&md<2.5){ub=a+k*vec2(.012,.01);uf=a-k*vec2(.012,.01);}
if(ultra){ub=a+k*vec2(.034,.028);uf=a-k*vec2(.03,.022);}if(mega)ub=a+k*vec2(.012,.01);if(dep>.5){mk=texture2D(F,a).r;ub=a+k*mix(vec2(.016,.013),vec2(-.007,-.006),mk);}
#ifdef FIT
uf=sway(uf);vec4 f=her(uf);if(f.a>0.)f.rgb=cloth(uf,f);float sh=her(uf+vec2(-.012,-.02)-k*.02).a;
#ifdef PLACE
vec3 b=vec3(0.);if(f.a<.999)b=place(ub,texture2D(B,bend(ub)).rgb);
#else
vec3 b=texture2D(B,ub).rgb;
#endif
#else
if(is(9.))ub.y+=.125;if(is(12.))ub.y+=.03;if(fx>.5)uf=lift(uf);vec4 f=dep<.5?texture2D(F,uf):vec4(0);vec3 b=fx>.5?scene(ub):texture2D(B,ub).rgb;float sh=dep<.5?texture2D(F,uf+vec2(-.012,-.02)-k*.02).a:0.;
if(vid>.5){float m=texture2D(F,ub).a;b=texture2D(V,ub).rgb;f=dep>.5?vec4(0):vec4(b*m,m);sh=0.;}
if(fx>19.5)b=live(ub,b);else if(fx>.5){b=glow(ub,b);f.rgb=shine(uf,f);}
#endif
if(uf.x<0.||uf.x>1.||uf.y<0.||uf.y>1.)f=vec4(0);if(out_&&c.y>(md>3.5?.974:.944))f=vec4(0);float ag=0.;vec3 au=vec3(1.);
#ifdef HALO
ag=aura(uf,f.a);au=halo(uf);
#endif
if(A<=0.){float w=step(c.y,md>3.5?.974:.944),e=min(min(c.x,1.-c.x),min(c.y,1.-c.y))+.082;ag*=smoothstep(0.,.05,e);gl_FragColor=(f+vec4(au*ag,ag*.75)*.8)*w*(1.-smoothstep(0.,.35,frost));return;}if(out_)sh*=1.-smoothstep(.8,.86,c.y);b*=1.-SHADE*sh*(1.-f.a);
float band=dot(q,vec2(.8,.6))*2.2+k.x*.9-k.y*.6;vec4 fa=vec4(0.);if(r>.5||shiny>.5)fa=shiny>.5&&pat>.5?pattern(q):facet(q*(shiny>.5?30.:40.)+3.);float tilt=dot(fa.xy-.5,k*2.2+vec2(sin(t*.4),cos(t*.33))*.35);
vec3 foil=vec3(0);float g=spark(q,16.)+.7*spark(q+7.7,27.);
if(r<.5)foil=vec3(.9,.97,1.)*g*.85;
else if(r<1.5)foil=hue(band)*pow(.5+.5*sin(band*9.),4.)*.42+hue(band+fa.x*.2)*g*1.1;
else if(r<2.5)foil=hue(band*.7+fa.x*.25)*(.06+.34*pow(max(0.,.5+tilt*2.),3.))*.6+vec3(1.,.93,.7)*g*1.2;
else{float lu=dot(b,vec3(.33));foil=hue(band+fa.x*.4)*(.1+.8*pow(max(0.,.5+tilt*2.2),3.))*smoothstep(.16,.5,lu)*.8+vec3(1.,.95,.8)*g*1.3;}
if(shiny>.5)foil=foil*.7+(pat>.5&&pat<1.5?.6:1.)*hue(band*.8+fa.x*.6+fa.y*.3)*(.07+.4*pow(clamp(.5+tilt*2.,0.,1.1),2.))+smoothstep(.06,0.,fa.z)*.16*hue(band*2.);
foil*=1.-.85*mk;if(dep>.5&&shiny<.5&&r>1.5)foil*=.42*smoothstep(.12,.5,dot(b,vec3(.33)));vec3 col=1.-(1.-b)*(1.-clamp(foil,0.,1.)*(1.-f.a));
if(md>1.5&&md<2.5){float lu=dot(b,vec3(.33));float e=abs(fract(lu*7.+(q.x*.6+q.y)*13.)-.5);float li=smoothstep(.2,.02,e)*smoothstep(.22,.5,lu);float sw=pow(.5+.5*sin(band*3.2),3.)*smoothstep(.08,.3,lu);col=1.-(1.-col)*(1.-hue(band*.9+lu)*(li*.34*sw+.07*sw)*(1.-max(f.a,mk)*.8));}
if(md>2.5&&md<3.5){float lu=dot(b,vec3(.4,.4,.2));float sw=pow(.5+.5*sin(band*2.6+lu*2.),4.);vec3 gg=b*b*vec3(1.25,1.02,.55)*1.25+vec3(1.,.86,.5)*(sw*lu*.95+pow(lu,4.)*.5);col=mix(gg+vec3(1.,.95,.75)*g*1.2,b,max(f.a,mk));}
if(md>3.5&&md<4.5){col=b*(1.-.35*sh*(1.-f.a))+vec3(1.)*g*.6*(1.-f.a);if(ol>3.5){float an=atan(uf.y-.6,(uf.x-.5)*.75);col+=au*(pow(.5+.5*sin(an*9.+t*.5),4.)*.16+mots(uf*vec2(.75,1.),11.,.07,.05,.07)*.9)*(PL>.5?.35:1.)*(1.-f.a);}col=1.-(1.-clamp(col,0.,1.))*(1.-clamp(au*ag*1.15,0.,1.));}
vec3 fl=amb<.5?vec3(0.):amb<1.5?vec3(1.):vec3(1.,.8,.35)*1.3;col+=fl*flakes(q+k*.03,9.,.05)*.5*(1.-f.a)*(1.-mk);
float bo=smoothstep(-.0215,-.0205,sd),ln=smoothstep(-.0262,-.0252,sd);float st=.5+.5*sin((q.x+q.y)*9.+k.x*5.-k.y*4.);
float dt=0.;vec3 me=r<.5?vec3(1.):r<1.5?hue(band*1.1+st*.15)*.55+.5:r<2.5?mix(vec3(.9,.56,.08),vec3(1.,.97,.72),pow(st,2.)):hue(band*1.5+fa.x*.35)*.6+.45;if(shiny>.5)me=hue(band*1.6+fa.x*.3)*.6+.45;
if(md>.5&&md<1.5){float s2=box(pc-vec2(0.,-.012),vec2(5./14.-.05,.5-.062),.004);bo=smoothstep(-.0005,.0005,s2);ln=smoothstep(-.0055,-.0045,s2);vec2 dq=q*34.;dq.x+=mod(floor(dq.y),2.)*.5;float dd=smoothstep(.36,.3,length(fract(dq)-.5));me=mix(vec3(1.,.353,.212),mix(vec3(1.,.8,.25),hue(band*1.2+h1(floor(dq))*.4)*.6+.45,.55),dd*(.35+.65*pow(.5+.5*sin(band*4.+h1(floor(dq))*5.),2.)));if(shiny>.5)me=hue(band*1.6+dd*.3)*.6+.45;}
if(md>1.5&&md<2.5){ln=smoothstep(-.0085,-.0075,sd);bo=0.;}
if(md>2.5&&md<3.5)me=mix(vec3(.62,.38,.05),vec3(1.,.95,.62),pow(.5+.5*sin((q.x-q.y)*10.+k.x*6.+k.y*4.),2.));
if(md>3.5&&md<4.5){float i=step(.5,fract((q.x+q.y)*8.+t*.1));me=ol<.5?mix(vec3(1.),vec3(.87),i):ol<1.5?mix(vec3(.31,.49,1.),vec3(.62,.76,1.),i):ol<2.5?mix(vec3(1.,.353,.212),vec3(1.,.72,.2),i):ol<3.5?mix(vec3(.85,.5,.05),vec3(1.,.96,.7),pow(.5+.5*sin((q.x-q.y)*12.+t*1.4+k.x*6.),3.)):ol<4.5?mix(vec3(.45,.22,1.),hue(q.x*.9+q.y*.6+t*.14+k.x*.4)*.75+.35,.62)+pow(.5+.5*sin((q.x+q.y)*14.-t*2.),8.)*.35:mix(hue(q.y*1.2-t*.12+k.x*.5)*.5+.5,vec3(1.,.93,.68),pow(.5+.5*sin((q.x+q.y)*10.+t*1.3),2.))+spark(q,30.)*.9;if(shiny>.5)me=mix(me,hue(band*1.6)*.6+.45,.5);}if(ultra){float fl2=vn(q*3.+vec2(t*.25,-t*.2)+k),w=q.x*.9+q.y*.6+fl2*.9+t*.12+k.x*.5;me=mix(vec3(.45,.22,1.),hue(w)*.75+.35,.62);float br=pow(.5+.5*sin(w*14.),6.);me+=br*.35+spark(q,30.)*.9;}if(mega){float s3=box(pc,vec2(5./14.-.021,.5-.021),.02);bo=max(smoothstep(.0035,.0025,abs(s3)),bo);ln=smoothstep(.0075,.0065,abs(s3))*(1.-bo);float w=atan(pc.y,pc.x)*2.+t*.8+k.x*4.-k.y*3.;me=mix(vec3(.75,.48,.1),vec3(1.,.95,.74),pow(.5+.5*sin(w*2.),2.))+pow(.5+.5*sin(w),24.)*.6;float ed=smoothstep(-.06,-.002,sd);if(ed>0.){vec4 dm=facet(q*44.);col+=(hue(dm.x+band)*.5+.5)*pow(max(0.,.5+dot(dm.xy-.5,k*3.+vec2(sin(t*.8),cos(t*.6)))),6.)*ed*ed*.3*(1.-bo)*smoothstep(.8,.3,dot(b,vec3(.33)));}bo*=.96;}col=mix(col,vec3(.06,.05,.055),ln);col=mix(col,me,bo);if(out_)col*=1.-.4*sh*(1.-f.a)*bo;
col=mix(col,f.rgb/max(f.a,.001),f.a*(vid<.5?1.:0.));
#ifdef PLACE
vec4 n2=near(a-k*.05)*step(a.y,.875)*(1.-bo);col=col*(1.-n2.a)+n2.rgb;
#endif

if(shiny>.5)col+=foil*f.a*.07;
vec4 tx=texture2D(T,c-k*vec2(.006,.004));col=col*(1.-tx.a)+tx.rgb;
col+=fl*flakes(q-k*.05+4.,5.,.09)*.7;
vec2 gp=c-.5-vec2(-k.x,-k.y)*.6;float gla=.12*exp(-dot(gp,gp)*5.);col+=gla;
if(frost>.001){float z=texture2D(Z,c).r;if(z>0.){float fr=0.;vec4 i1=facet(q*6.),i2=facet(q*17.+2.);float ice=.55+.25*i1.z+.3*smoothstep(.1,0.,i1.z)+.2*i2.z;float edge=(i1.x-.5)*.35+(i2.x-.5)*.25;fr=smoothstep(.42,.58,z*frost+edge*(1.-abs(z*2.-1.)));float low=.55*i1.y+.25*i2.y+.2*i2.z;vec3 ic;vec3 cc=texture2D(C,c).rgb;
if(cov<.5){float wm=clamp((fc.r-fc.b)*1.3,0.,1.);ic=mix(fc*mix(vec3(.16,.27,.4),vec3(.46,.28,.3),wm),fc*mix(vec3(.62,.8,.95),vec3(1.,.93,.9),wm),low);ic+=smoothstep(.09,0.,i1.z)*.34+smoothstep(.12,0.,i2.z)*.12;ic+=fc*.38*pow(.5+.5*sin(band*4.+i1.x*3.),5.)+g*.7+gla*.5;}
else if(cov<1.5){fr=smoothstep(.5,.51,z*frost+edge*.5*(1.-abs(z*2.-1.)));float lip=smoothstep(.47,.5,z*frost+edge*.5*(1.-abs(z*2.-1.)))-smoothstep(.62,.66,z*frost+edge*.5*(1.-abs(z*2.-1.)));vec4 cr=facet(q*4.+9.);float li=.86+.22*dot(cr.xy-.5,vec2(.8,.7)+k)+.18*smoothstep(.05,.0,cr.z);ic=cc*li;ic+=.22*pow(max(0.,sin(band*3.+cr.x*4.)),8.);ic=mix(ic,vec3(.98,.96,.93),clamp(lip,0.,1.)*step(z,.995));}
else if(cov<2.5){vec2 gc=q*230.;float n=h1(floor(gc)),n2=h1(floor(q*85.)+5.);float dot1=smoothstep(.62,.2,length(fract(gc)-.5+(n-.5)*vec2(.45,-.4)));float tw=pow(.5+.5*sin(n*60.+dot(k,vec2(8.,6.))*(n+.5)+t*1.3),14.),t2=pow(.5+.5*sin(n2*70.+dot(k,vec2(7.,9.))+t*.9),30.)*smoothstep(.5,.1,length(fract(q*85.)-.5));float sw=.5+.5*sin(band*4.+q.y*3.);ic=fc*(.5+.22*n+.22*sw)*(.78+.22*dot1)+tw*.35*dot1+t2*.9+g*.8;fr=smoothstep(.3,.7,z*frost+(n-.5)*.7*(1.-abs(z*2.-1.))+edge*.3);}
else{float pw=cc.r;float sh2=.5+.5*sin(band*5.+pw*1.2);vec3 mt=fc*(.5+.5*pow(sh2,1.5))+.5*pow(sh2,9.);ic=mix(mt,mt*.62+fc*.05,pw)+.09*(h1(floor(q*420.))-.5);fr=smoothstep(.45,.52,z*frost+edge*.25*(1.-abs(z*2.-1.))+(h1(floor(vec2(q.x*60.,q.y*220.)))-.5)*.3*(1.-abs(z*2.-1.)));}
col=mix(col,ic,fr*.985);}}
gl_FragColor=vec4(clamp(col,0.,1.)*A,A);if(out_&&c.y<(md>3.5?.974:.944))gl_FragColor+=f*(1.-A)*(1.-smoothstep(0.,.35,frost));}`;

const cv=$('gl');let G,cur=null,shiny=false,frost=0,frostTo=0,drag=null,k=[0,0],kt=[0,0],cleared=0,onClear=null,loopOn=false,cover=null;
const cache=new Map;
const get=p=>fetch(p).then(r=>{if(!r.ok)throw Error(r.status);return r.blob()});
/* decoded away from the page's own thread, where the browser can */
const pic=async p=>{const b=await get(p);if(self.createImageBitmap)try{return await createImageBitmap(b,{premultiplyAlpha:'premultiply'})}catch{}const i=new Image,u=i.src=URL.createObjectURL(b);try{await i.decode();return i}finally{URL.revokeObjectURL(u)}};
const tex=(src,pre)=>{const x=G.createTexture();G.activeTexture(G.TEXTURE0);G.bindTexture(G.TEXTURE_2D,x);for(const[a,b]of[[G.TEXTURE_WRAP_S,G.CLAMP_TO_EDGE],[G.TEXTURE_WRAP_T,G.CLAMP_TO_EDGE],[G.TEXTURE_MIN_FILTER,G.LINEAR],[G.TEXTURE_MAG_FILTER,G.LINEAR]])G.texParameteri(G.TEXTURE_2D,a,b);G.pixelStorei(G.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!!pre);if(src)G.texImage2D(G.TEXTURE_2D,0,G.RGBA,G.RGBA,G.UNSIGNED_BYTE,src);else G.texImage2D(G.TEXTURE_2D,0,G.RGBA,1,1,0,G.RGBA,G.UNSIGNED_BYTE,new Uint8Array(4));return x};
/* a picture goes to a chip in bands, each in a moment of its own: whole, one takes longer than a frame. y: how far down it lies in a picture h high that is empty above it */
const lay=async(g,src,y=0,h=src.height)=>{const w=src.width,H=src.height,n=self.createImageBitmap?Math.ceil(w*H/12e4):1,b=Math.ceil(H/n),x=g.createTexture(),put=(p,at)=>{g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,x);g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);if(p&&n<2&&!y)g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,p);else if(p)g.texSubImage2D(g.TEXTURE_2D,0,0,at,g.RGBA,g.UNSIGNED_BYTE,p);else g.texImage2D(g.TEXTURE_2D,0,g.RGBA,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null)};
await rest();g.bindTexture(g.TEXTURE_2D,x);for(const[a,b]of[[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE],[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR]])g.texParameteri(g.TEXTURE_2D,a,b);if(n>1||y)put();if(n<2)put(src,y);else for(let i=0;i<H;i+=b){if(i)await rest();const p=await createImageBitmap(src,0,i,w,Math.min(b,H-i));put(p,y+i);p.close()}return x};
let blank,zt,ct;const zc=document.createElement('canvas');zc.width=75;zc.height=105;const zx=zc.getContext('2d',{willReadFrequently:true}),NAMES=['B','F','T','V','Z','C'];
/* the big shader takes a while: it is started early, and only looked at when it is done */
let made=null,lost=false,P=null;const kits=new Map,link=(key,fs)=>{if(kits.has(key))return kits.get(key);const S=(ty,s)=>{const o=G.createShader(ty);G.shaderSource(o,s);G.compileShader(o);return o},P=G.createProgram();G.attachShader(P,S(G.VERTEX_SHADER,VS));G.attachShader(P,S(G.FRAGMENT_SHADER,fs));G.bindAttribLocation(P,0,'p');G.linkProgram(P);const t={P,U:null};kits.set(key,t);return t};
function start(){if(G||lost)return!!G;G=cv.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false});if(!G){lost=true;return false}P=link('',FS());return true}
const built=async t=>{const x=G.getExtension('KHR_parallel_shader_compile');for(let i=0;x&&i<200&&!G.getProgramParameter(t.P,x.COMPLETION_STATUS_KHR);i++)await new Promise(r=>setTimeout(r,25))};
/* true when it can draw. Its places for numbers are looked up once */
const fine=t=>{if(t.U)return true;if(!G.getProgramParameter(t.P,G.LINK_STATUS)){console.warn(G.getProgramInfoLog(t.P)||'no program');return false}G.useProgram(t.P);t.U={};for(const n of[...NAMES,'k','t','r','shiny','vid','frost','fc','cov','amb','md','pat','fx','lv','dep'])t.U[n]=G.getUniformLocation(t.P,n);NAMES.forEach((n,i)=>G.uniform1i(t.U[n],i));return true};
const kit=c=>c.r===7?(c.world&&c.o>1&&lamp(G),0)||link(c.world?c.id:'flat'+c.o,FS(c)):P;
function init(){if(made!==null)return made;if(!start()||!fine(P))return made=false;
G.bindBuffer(G.ARRAY_BUFFER,G.createBuffer());G.bufferData(G.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),G.STATIC_DRAW);G.enableVertexAttribArray(0);G.vertexAttribPointer(0,2,G.FLOAT,false,0,0);blank=tex();zt=tex(zc);ct=blank;return made=true}
/* a chip puts a program together when it first draws with it, and that takes a few frames: so it does that once ahead, one dot large and where nobody sees it */
let spoon=null;const taste=t=>{if(t.ate||G.isContextLost())return;t.ate=true;if(!spoon){const x=tex();spoon=G.createFramebuffer();G.bindFramebuffer(G.FRAMEBUFFER,spoon);G.framebufferTexture2D(G.FRAMEBUFFER,G.COLOR_ATTACHMENT0,G.TEXTURE_2D,x,0)}else G.bindFramebuffer(G.FRAMEBUFFER,spoon);for(let i=0;i<6;i++){G.activeTexture(G.TEXTURE0+i);G.bindTexture(G.TEXTURE_2D,blank)}G.viewport(0,0,1,1);G.useProgram(t.P);G.drawArrays(G.TRIANGLE_STRIP,0,4);G.bindFramebuffer(G.FRAMEBUFFER,null)};
const SLAB=['#fff','#4f7dff','#ff5a36','','#ffbe14','gold','#ff8cbe','#fff','#a06bff',''];
const star=(x,X,Y,s)=>{x.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,q=i%2?s*.45:s;x.lineTo(X+Math.cos(a)*q,Y+Math.sin(a)*q)}x.closePath();x.fill()};
/* only the part of the card that has words: from 980 down */
function words(c){if(c.r===9){const o=document.createElement('canvas');o.width=1000;o.height=420;const x=o.getContext('2d');x.translate(0,-980);const g=x.createLinearGradient(0,980,0,1400);g.addColorStop(0,'rgba(8,3,24,0)');g.addColorStop(1,'rgba(8,3,24,.8)');x.fillStyle=g;x.fillRect(36,980,928,384);x.textAlign='center';x.font='900 expanded 176px Anybody';x.lineJoin='round';const m=x.createLinearGradient(150,1100,850,1290);[[0,'#c98a1b'],[.22,'#fff6d2'],[.42,'#f0bd45'],[.6,'#fffbe8'],[.8,'#e0a02c'],[1,'#fff0bd']].forEach(a=>m.addColorStop(...a));x.lineWidth=26;x.strokeStyle='#160a2c';x.strokeText(c.name,500,1256);x.fillStyle=m;x.fillText(c.name,500,1256);x.font='800 normal 42px Anybody';x.lineWidth=12;x.strokeText(mega(c),500,1338);x.fillStyle='#fff';x.fillText(mega(c),500,1338);return o}
const o=document.createElement('canvas');o.width=1000;o.height=420;const x=o.getContext('2d');x.translate(0,-980);const full=c.r===3,pop=c.r===2,L=pop?72:36,B=pop?1322:1364,top=pop?1138:1174;if(!full){x.fillStyle='#0f0d0e';x.fillRect(L,top,1000-L*2,B-top);let s=SLAB[rank(c)];if(c.r===7&&c.o>4){s=x.createLinearGradient(0,top,1000,B);[[0,'#ffffff'],[.38,'#ffe7a8'],[.7,'#ffd1ee'],[1,'#cfe4ff']].forEach(a=>s.addColorStop(...a))}if(s==='gold'){s=x.createLinearGradient(0,top,1000,B);[[0,'#a86a08'],[.28,'#ffe9a0'],[.5,'#dda022'],[.68,'#fff3c0'],[1,'#b87608']].forEach(a=>s.addColorStop(...a))}x.fillStyle=s;pop?x.fillRect(L+7,top+7,986-L*2,B-top-14):x.fillRect(L,top+7,1000-L*2,B-top-7)}
else{const g=x.createLinearGradient(0,1040,0,1400);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.62)');x.fillStyle=g;x.fillRect(0,1040,1000,360)}
const ink=full?'#fff':'#0f0d0e',put=(s,X,Y,w)=>{if(full){x.lineJoin='round';x.lineWidth=w;x.strokeStyle='#0f0d0e';x.strokeText(s,X,Y)}x.fillStyle=ink;x.fillText(s,X,Y)};x.textBaseline='alphabetic';
const W=['expanded','semi-expanded','normal','semi-condensed','condensed','extra-condensed','ultra-condensed'];let s=104,ok=0;for(;!ok&&s>50;s-=6)for(const w of W){x.font=`900 ${w} ${s}px Anybody`;if(x.measureText(c.name).width<=1000-L*2-52){ok=1;break}}
const y=B-79;put(c.name,L+26,y,20);x.font='700 semi-condensed 40px Anybody';put(c.kind,L+28,B-23,11);x.textAlign='right';put(c.tag,1000-L-26,B-23,11);if(c.r===7){const u=[1,2,3,2,4,5][c.o];x.textAlign='left';let X=L+62+x.measureText(c.kind).width;for(let i=0;i<u;i++,X+=40)c.o<3?print(x,X,B-37,34):star(x,X,B-37,19)}return o}
/* a paw, as on the small cards: one to three paws, then stars, say how rare */
const print=(x,X,Y,s)=>{for(const[a,b,w,h]of[[0,.17,.27,.22],[-.36,-.08,.1,.14],[-.13,-.3,.11,.15],[.13,-.3,.11,.15],[.36,-.08,.1,.14]]){x.beginPath();x.ellipse(X+a*s,Y+b*s,w*s,h*s,0,0,7);x.fill()}};
/* the finest outfits have a place of their own, the others stand on flat rays */
async function stand(c){if(c.world)return Promise.all([pic(c.b),wears(c)]);const b=document.createElement('canvas');b.width=500;b.height=667;const x=b.getContext('2d');x.scale(.5,.5);x.fillStyle=c.ray;x.fillRect(0,0,1000,1333);x.fillStyle='rgba(255,255,255,.26)';for(let i=0;i<15;i++){const a=i*Math.PI*2/15;x.beginPath();x.moveTo(500,800);x.lineTo(500+Math.cos(a)*1800,800+Math.sin(a)*1800);x.lineTo(500+Math.cos(a+.21)*1800,800+Math.sin(a+.21)*1800);x.fill()}
return[b,await wears(c)]}
const wears=async c=>imgs['f'+c.id]||=await pic(c.f);
async function load(c){if(cache.has(c.id)){const p=cache.get(c.id);cache.delete(c.id);cache.set(c.id,p);return p}const pr=(async()=>{const K=kit(c);await Promise.all(['900 80px Anybody','700 semi-condensed 40px Anybody'].map(f=>document.fonts.load(f)));const[b,f]=await(c.r===7?stand(c):Promise.all([pic(c.b),c.f?pic(c.f):null]));await built(K);await rest();if(!fine(K))throw Error('no program');const o={K,B:await lay(G,b)};b.close?.();o.F=f?await lay(G,f):tex();if(c.r===7)await FX.lay('sil'+c.id,f);else f?.close?.();await rest();o.T=await lay(G,words(c),980,1400);if(c.r&&(c.p.cover===1||c.p.cover===3)){await rest();o.C=await lay(G,paint(c.p.cover,c.r))}/* her outline, made soft once */if(c.world&&c.o>1){await built({P:lamp(G)});await rest();o.V=light(G,o.F)}await rest();taste(K);
if(c.film&&!calm)get(c.film).then(b=>{if(cache.get(c.id)!==pr)return;const v=document.createElement('video');v.muted=v.loop=v.playsInline=true;v.src=o.u=URL.createObjectURL(b);o.v=v;o.V=tex();if(cur?.c===c)v.play().catch(()=>{})}).catch(()=>{});return o})();cache.set(c.id,pr);pr.catch(()=>{if(cache.get(c.id)===pr)cache.delete(c.id)});
if(cache.size>8)forget([...cache.keys()].find(i=>i!==cur?.c.id&&i!==c.id));return pr}
const forget=id=>{const p=cache.get(id);cache.delete(id);delete imgs['f'+id];const K=kits.get(id);if(K){kits.delete(id);if(!G.isContextLost())G.deleteProgram(K.P)}p?.then(o=>{o.v?.pause();if(o.u)URL.revokeObjectURL(o.u);if(!G.isContextLost())if(o.C===ct)ct=blank;for(const n of['B','F','T','V','C'])o[n]&&G.deleteTexture(o[n]);FX.drop('sil'+id)}).catch(()=>{})};
/* what hides the card: its color gives the rarity away */
const TINT=[[.82,.93,1],[.35,.72,1],[1,.55,.35],[.4,1,.62],[1,.8,.3],[1,.68,.12],[1,.5,.85],[1,1,1],[.68,.45,1],[1,1,1]],GLIT=[[.93,.86,.95],[.3,.5,1],[1,.35,.2],[.18,.8,.42],[1,.75,.12],[.8,.52,.08],[1,.4,.75],[1,1,1],[.55,.25,1],[1,1,1]],WRAP=[['#fff','#0f0d0e'],['#4f7dff','#fff'],['#ff5a36','#fff'],['#2fbf6b','#fff'],['#ffbe14','#0f0d0e'],['#d79a1a','#fff3c0'],['#ff8cbe','#fff'],['#ff5a36','#fff'],['#8b4dff','#fff'],['#ffe7a8','#6b4300']];
function paint(kind,r){const o=document.createElement('canvas');o.width=500;o.height=700;const x=o.getContext('2d');const paw=(X,Y,s,a)=>{x.save();x.translate(X,Y);x.rotate(a);x.beginPath();x.ellipse(0,s*.28,s*.42,s*.34,0,0,7);x.fill();for(const[a,b,t]of[[-.5,-.1,-.3],[-.18,-.42,-.1],[.18,-.42,.1],[.5,-.1,.3]]){x.beginPath();x.ellipse(a*s,b*s,s*.15,s*.2,t,0,7);x.fill()}x.restore()};
if(kind===1){const[a,b]=WRAP[r];x.fillStyle=a;x.fillRect(0,0,500,700);if(r===7)for(let i=0;i<24;i++){x.fillStyle=RAY[i%5];x.beginPath();x.moveTo(i*70-600,700);x.lineTo(i*70-530,700);x.lineTo(i*70-110,0);x.lineTo(i*70-180,0);x.fill()}x.save();x.translate(250,350);x.rotate(-.5);x.fillStyle=b;x.globalAlpha=.16;for(let i=-10;i<10;i++)x.fillRect(i*74,-600,26,1200);x.restore();x.fillStyle=b;for(let j=0;j<7;j++)for(let i=0;i<5;i++)paw(50+i*110+(j%2)*55-28,46+j*104,40,(i*7+j*5)%3*.3-.3);x.fillStyle=b;x.fillRect(214,0,72,700);x.fillStyle=a;x.fillRect(224,0,8,700);x.fillRect(268,0,8,700)}
else{x.fillStyle='#000';x.fillRect(0,0,500,700);x.fillStyle='#fff';for(let j=0;j<9;j++)for(let i=0;i<6;i++)paw(40+i*92+(j%2)*46-20,40+j*80,30,(i*5+j*3)%4*.25-.35)}return o}
/* fewer dots when frames get slow: the picture stays, and so does the pace. by: that part of the way in a 60th of a second, the same on every screen */
const pace=pacer('gl','fx');let then=0,step=1;const by=f=>1-(1-f)**step;
const room=()=>{const d=pace.dots('gl'),w=Math.round(S.cw*1.17*d),h=Math.round(S.cw*1.638*d);/* as in open.css */if(w&&(cv.width!==w||cv.height!==h)){cv.width=w;cv.height=h}return w};
function draw(now){pace.frame(now,'gl');const gap=now-then;then=now;step=gap<200?gap*.06:1;if(!room())return;const w=cv.width,h=cv.height;
const t=now/1000;if(!drag&&!calm)kt=[Math.sin(t*.9)*.62,Math.sin(t*.63+1)*.5];for(const i of[0,1])k[i]+=(kt[i]-k[i])*by(drag?.22:.06);frost+=(frostTo-frost)*by(.09);if(frostTo===0&&frost<.01)frost=0;
cv.style.transform=`rotateX(${-k[1]*13}deg) rotateY(${k[0]*17}deg)`;G.viewport(0,0,w,h);const o=cur.o,v=o.v&&o.v.readyState>=2&&!o.v.paused;[o.B,o.F,o.T,v?o.V:blank,zt,ct].forEach((x,i)=>{G.activeTexture(G.TEXTURE0+i);G.bindTexture(G.TEXTURE_2D,x)});
if(v){G.activeTexture(G.TEXTURE3);G.pixelStorei(G.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);if(fresh(o)){G.texImage2D(G.TEXTURE_2D,0,G.RGB,G.RGB,G.UNSIGNED_BYTE,o.v)}}
if(frost){G.activeTexture(G.TEXTURE4);G.pixelStorei(G.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);G.texImage2D(G.TEXTURE_2D,0,G.RGBA,G.RGBA,G.UNSIGNED_BYTE,zc)}
if(cur.c.world&&cur.c.o>1){G.activeTexture(G.TEXTURE3);G.bindTexture(G.TEXTURE_2D,o.V)}
const kind=cur.c.p.cover,U=o.K.U;G.useProgram(o.K.P);G.uniform2f(U.k,k[0],k[1]);G.uniform1f(U.t,calm?2:t%600);G.uniform1f(U.r,LOOK[cur.c.r]);G.uniform1f(U.md,MD[cur.c.r]);G.uniform1f(U.pat,cur.c.p.pat);G.uniform1f(U.fx,cur.c.fx||0);G.uniform1f(U.lv,level());G.uniform1f(U.dep,+!!cur.c.dep);G.uniform1f(U.shiny,+shiny);G.uniform1f(U.vid,+!!v);G.uniform1f(U.frost,frost);G.uniform1f(U.cov,kind);G.uniform1f(U.amb,cur.c.r>4?0:cur.c.p.amb);G.uniform3fv(U.fc,cur.c.r===7||cur.c.r===9?[0,.33,.67].map(o=>.62+.38*Math.cos(6.283*(t*.35+o))):(kind?GLIT:TINT)[cur.c.r]);G.drawArrays(G.TRIANGLE_STRIP,0,4)}
/* a film has 24 pictures a second, and its clock moves on every frame: only a new picture goes to the chip. Where nobody says when that is, 30 a second are enough */
const fresh=o=>{const v=o.v,tells=v.requestVideoFrameCallback;if(tells&&!o.asked){const f=()=>{o.next=true;v.requestVideoFrameCallback(f)};o.asked=true;v.requestVideoFrameCallback(f)}const at=v.currentTime;if(!o.next&&Math.abs(at-o.at)<(tells?.12:.03))return false;o.next=false;o.at=at;return true};
/* nobody sees the card while the dark covers all of it: drawn once, then left alone until something opens */
const covered=()=>mode==='night'&&N&&!N.done&&N.t>.45&&!(N.kind==='claw'?N.st.length:N.kind==='curtain'&&N.p>0);
const loop=n=>{if(!up||cv.hidden||!cur){loopOn=false;return}if(!cur.drawn||!covered()){draw(n);cur.drawn=true}requestAnimationFrame(loop)};
/* one card plays a tune, and glows with it */
let AC,an,tune,src,lvl=0;const ears=()=>{const A=window.AudioContext||window.webkitAudioContext;if(!A)return;AC||=new A;if(AC.state!=='running')AC.resume?.().catch?.(()=>{})};for(const e of['click','touchend','pointerup'])addEventListener(e,ears,{capture:true,passive:true});
const getTune=()=>tune||=fetch('a/tune.mp3').then(r=>{if(!r.ok)throw r.status;return r.arrayBuffer()}).then(b=>new Promise((y,n)=>AC.decodeAudioData(b,y,n)));
const hush=()=>{const s=src;src=null;if(s?.g){s.g.gain.setTargetAtTime(0,AC.currentTime,.06);setTimeout(()=>{try{s.n.stop()}catch{}},400)}};
async function play(then){hush();ears();if(!AC)return;const me=src={};try{const b=await getTune();if(src!==me)return;const n=AC.createBufferSource(),g=AC.createGain();if(!an){an=AC.createAnalyser();an.fftSize=512;an.connect(AC.destination)}g.gain.value=.8;n.buffer=b;n.connect(g);g.connect(an);n.start();me.n=n;me.g=g;n.onended=()=>{if(src===me){src=null;then?.()}}}catch{tune=null;if(src===me)src=null}}
const lb=new Uint8Array(256),level=()=>{let v=0;if(src?.n&&an){an.getByteTimeDomainData(lb);for(const x of lb)v+=(x-128)**2;v=Math.min(1,Math.sqrt(v/256)/38)}lvl+=(v-lvl)*by(v>lvl?.5:.12);return lvl};
/* how rare it is, also for an outfit */
const rank=c=>c.r===7?[0,1,2,4,8,9][c.o]:c.r;
const big=c=>{const m=$('mid'),r=c?rank(c):0;m.className=r>7?'big':'';m.style.setProperty('--ray2',r===9?'#ffd36b':'#a06bff');if(r>7)ink(r===9?'#1a0d3d':'#1c0a45')};
const ink=c=>$('dlg').style.setProperty('--ink',c);
let turn=0;async function show(c,hide){if(!init())throw 0;const me=++turn,o=await load(c);if(me!==turn)return;for(const p of cache.values())p.then(x=>x.v&&x!==o&&x.v.pause()).catch(()=>{});cur={c,o};o.v?.play().catch(()=>{});
ct=hide&&o.C||blank;
zx.globalCompositeOperation='source-over';zx.fillStyle='#fff';zx.fillRect(0,0,75,105);frost=frostTo=hide?1:0;cleared=0;cv.hidden=false;cv.setAttribute('role','img');cv.setAttribute('aria-label',hide?'A hidden card':`${c.name}, ${c.kind}`);if(!loopOn){loopOn=true;requestAnimationFrame(loop)}
if(!calm&&!hide&&mode==='night')cv.animate([{scale:'1.18',rotate:'-3deg'},{scale:'.97',rotate:'1deg'},{scale:'1',rotate:'0deg'}],{duration:240,easing:'steps(5)'})}
/* dragging tilts the card, or rubs the cover away */
const at=e=>{const b=$('mid').getBoundingClientRect(),w=cv.clientWidth/1.17,h=cv.clientHeight/1.17;return[(e.clientX-b.left-b.width/2)/w+.5,(e.clientY-b.top-b.height/2)/h+.5]};
let lp=null;const wipe=(x,y)=>{const n=lp?Math.max(1,Math.ceil(Math.hypot((x-lp[0])*75,(y-lp[1])*105)/6)):1;for(let i=1;i<=n;i++){const X=(lp?lp[0]+(x-lp[0])*i/n:x)*75,Y=(lp?lp[1]+(y-lp[1])*i/n:y)*105,g=zx.createRadialGradient(X,Y,2,X,Y,16);g.addColorStop(0,'rgba(0,0,0,1)');g.addColorStop(.6,'rgba(0,0,0,.8)');g.addColorStop(1,'rgba(0,0,0,0)');zx.fillStyle=g;zx.fillRect(0,0,75,105)}lp=[x,y];const d=zx.getImageData(0,0,75,105).data;let m=0;for(let i=0;i<d.length;i+=16)m+=d[i]<90;cleared=m/(d.length/16);if(cleared>.45&&frostTo)melt()};
const melt=()=>{if(!frostTo)return;frostTo=0;onClear?.();onClear=null};
const move=e=>{const[x,y]=at(e);drag[2]+=Math.abs(e.clientX-drag[0])+Math.abs(e.clientY-drag[1]);drag[0]=e.clientX;drag[1]=e.clientY;kt=[Math.max(-1,Math.min(1,(x-.5)*2)),Math.max(-1,Math.min(1,(y-.5)*2))];if(frostTo)wipe(x,y)};
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,0];lp=null;move(e)};cv.onpointermove=e=>drag&&move(e);cv.onpointerup=cv.onpointercancel=()=>{if(drag&&drag[2]<8&&frostTo)melt();drag=lp=null;if(calm)kt=[0,0]};
/* where things are is only looked up when something changed its size. In every frame it made the browser lay the page out in the middle of drawing */
let seat=null;const sit=()=>{const f=$('fx'),m=$('mid');seat={w:f.clientWidth,h:f.clientHeight,cy:m.offsetTop+m.offsetHeight/2}};if(self.ResizeObserver){const o=new ResizeObserver(()=>{seat=null});for(const i of['fx','t','mid','bar'])o.observe($(i))}
/* one small sprite and mesh drawer for everything that flies, tears and shatters */
const FX=(()=>{const cv=$('fx'),g=cv.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false});if(!g)return null;
const VS='attribute vec2 p,q;attribute vec4 c;attribute vec2 m;uniform vec2 s;varying vec2 u;varying vec4 k;varying vec2 n;void main(){u=q;k=c;n=m;gl_Position=vec4(p.x/s.x*2.-1.,1.-p.y/s.y*2.,0,1);}',FS='precision mediump float;uniform sampler2D t;varying vec2 u;varying vec4 k;varying vec2 n;void main(){vec4 x=texture2D(t,u);gl_FragColor=vec4(mix(x.rgb,vec3(x.a),n.y)*k.rgb*k.a,x.a*k.a*(1.-n.x));}';
const sh=(t,s)=>{const o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(o));return o};
let pr,su,buf;const MAX=9000,V=new Float32Array(MAX*10),tx={};let n=0,cur='',W=1,H=1,er=false;
const setup=()=>{pr=g.createProgram();g.attachShader(pr,sh(g.VERTEX_SHADER,VS));g.attachShader(pr,sh(g.FRAGMENT_SHADER,FS));g.linkProgram(pr);g.useProgram(pr);su=g.getUniformLocation(pr,'s');buf=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,buf);g.bufferData(g.ARRAY_BUFFER,V.byteLength,g.DYNAMIC_DRAW);[['p',2,0],['q',2,8],['c',4,16],['m',2,32]].forEach(([a,z,o])=>{const l=g.getAttribLocation(pr,a);g.enableVertexAttribArray(l);g.vertexAttribPointer(l,z,g.FLOAT,false,40,o)});g.enable(g.BLEND)};
const flush=()=>{if(!n)return;g.bindTexture(g.TEXTURE_2D,tx[cur]||null);g.bufferSubData(g.ARRAY_BUFFER,0,V.subarray(0,n*10));g.drawArrays(g.TRIANGLES,0,n);n=0};
const F={cv,w:0,h:0,
tex(name,src){if(!tx[name])tx[name]=g.createTexture();g.bindTexture(g.TEXTURE_2D,tx[name]);for(const[a,b]of[[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE],[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR]])g.texParameteri(g.TEXTURE_2D,a,b);g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,src)},
has:k=>!!tx[k],
begin(){const d=pace.dots('fx');if(!seat)sit();F.w=W=seat.w;F.h=H=seat.h;const a=Math.round(W*d),b=Math.round(H*d);if(cv.width!==a||cv.height!==b){cv.width=a;cv.height=b}g.viewport(0,0,a,b);g.uniform2f(su,W,H);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);er=false;g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA)},
end:flush,
erase(on){if(on===er)return;flush();er=on;g.blendFunc(on?g.ZERO:g.ONE,g.ONE_MINUS_SRC_ALPHA)},
use(k){if(k!==cur){flush();cur=k}},
v(x,y,u,v,c,add=0,w=0){if(n>=MAX-3&&n%3===0)flush();const o=n++*10;V[o]=x;V[o+1]=y;V[o+2]=u;V[o+3]=v;V[o+4]=c[0];V[o+5]=c[1];V[o+6]=c[2];V[o+7]=c[3];V[o+8]=add;V[o+9]=w},
quad(P,U,c,add,w,c2){const d=c2||c;F.v(P[0],P[1],U[0],U[1],c,add,w);F.v(P[2],P[3],U[2],U[1],c,add,w);F.v(P[4],P[5],U[2],U[3],d,add,w);F.v(P[0],P[1],U[0],U[1],c,add,w);F.v(P[4],P[5],U[2],U[3],d,add,w);F.v(P[6],P[7],U[0],U[3],d,add,w)},
img(k,x,y,w,h,r=0,c=[1,1,1,1],add=0,wh=0,U=[0,0,1,1]){F.use(k);const a=Math.cos(r),b=Math.sin(r),X=w/2,Y=h/2;F.quad([x-X*a+Y*b,y-X*b-Y*a,x+X*a+Y*b,y+X*b-Y*a,x+X*a-Y*b,y+X*b+Y*a,x-X*a-Y*b,y-X*b+Y*a],U,c,add,wh)},
spr(k,x,y,w,h,r,c,add,wh){F.img('at',x,y,w,h,r,c,add,wh??1,AT[k])},
line(x0,y0,x1,y1,w,c,add,k='solid',w1=w){const l=Math.hypot(x1-x0,y1-y0)||1,a=-(y1-y0)/l/2,b=(x1-x0)/l/2;F.use('at');F.quad([x0+a*w,y0+b*w,x1+a*w1,y1+b*w1,x1-a*w1,y1-b*w1,x0-a*w,y0-b*w],AT[k],c,add,1)}};
/* the little shapes, two rows of eight */
const AT={};F.ready=async()=>{await rest();setup();await rest();const A=document.createElement('canvas');A.width=1024;A.height=256;const x=A.getContext('2d'),cell=(i,k,f)=>{const X=i%8*128,Y=(i>>3)*128;x.save();x.beginPath();x.rect(X+1,Y+1,126,126);x.clip();x.translate(X+64,Y+64);x.fillStyle=x.strokeStyle='#fff';x.lineCap=x.lineJoin='round';f();x.restore();AT[k]=[(X+2)/1024,(Y+2)/256,(X+126)/1024,(Y+126)/256]};
const rad=(s)=>{const r=x.createRadialGradient(0,0,0,0,0,62);s.forEach(a=>r.addColorStop(a[0],`rgba(255,255,255,${a[1]})`));return r};
cell(0,'solid',()=>x.fillRect(-64,-64,128,128));AT.solid=[60/1024,60/256,68/1024,68/256];
cell(1,'dot',()=>{x.fillStyle=rad([[0,1],[.25,.55],[.6,.14],[1,0]]);x.fillRect(-64,-64,128,128)});
cell(2,'spark',()=>{x.fillStyle=rad([[0,.9],[.2,.25],[.5,0]]);x.fillRect(-64,-64,128,128);x.fillStyle='#fff';x.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,r=i%2?7:60;x.lineTo(Math.cos(a)*r,Math.sin(a)*r)}x.fill()});
cell(3,'flake',()=>{x.lineWidth=8;for(let i=0;i<6;i++){x.save();x.rotate(i*Math.PI/3);x.beginPath();x.moveTo(0,0);x.lineTo(0,-54);x.moveTo(0,-30);x.lineTo(-15,-45);x.moveTo(0,-30);x.lineTo(15,-45);x.stroke();x.restore()}});
cell(4,'paw',()=>{x.translate(-52,-54);x.scale(1.04,1.04);x.fill(new Path2D('M50 48c-15 0-29 17-29 31 0 9 7 13 15 13 6 0 9-2 14-2s8 2 14 2c8 0 15-4 15-13 0-14-14-31-29-31z'));for(const[a,b,r,s,t]of[[15,43,10,14,-22],[37,22,10.5,15,-7],[63,22,10.5,15,7],[85,43,10,14,22]]){x.beginPath();x.ellipse(a,b,r,s,t*Math.PI/180,0,7);x.fill()}});
cell(5,'ring',()=>{x.lineWidth=7;x.beginPath();x.arc(0,0,54,0,7);x.stroke()});
cell(6,'heart',()=>{x.beginPath();x.moveTo(0,48);x.bezierCurveTo(-80,-8,-44,-62,0,-26);x.bezierCurveTo(44,-62,80,-8,0,48);x.fill()});
cell(7,'star',()=>{x.lineWidth=10;x.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?25:52;x.lineTo(Math.cos(a)*r,Math.sin(a)*r)}x.closePath();x.fill();x.stroke()});
cell(8,'streak',()=>{const l=x.createLinearGradient(0,-60,0,60);[[0,0],[.35,.25],[.5,1],[.65,.25],[1,0]].forEach(a=>l.addColorStop(a[0],`rgba(255,255,255,${a[1]})`));x.fillStyle=l;x.fillRect(-64,-64,128,128)});
cell(9,'puff',()=>{x.fillStyle=rad([[0,.9],[.55,.75],[.8,.3],[1,0]]);x.fillRect(-64,-64,128,128)});
cell(10,'flame',()=>{x.beginPath();x.moveTo(0,-58);x.bezierCurveTo(40,-14,44,20,26,42);x.bezierCurveTo(14,58,-14,58,-26,42);x.bezierCurveTo(-44,20,-40,-14,0,-58);x.fill()});
cell(11,'curl',()=>{x.lineWidth=17;x.lineCap='butt';x.beginPath();x.moveTo(-58,0);x.bezierCurveTo(-34,-50,-12,-40,0,0);x.bezierCurveTo(12,40,34,50,58,0);x.stroke()});
cell(12,'tri',()=>{x.beginPath();x.moveTo(-50,44);x.lineTo(50,30);x.lineTo(-6,-52);x.fill()});
await F.lay('at',A)};F.AT=AT;
/* the same as tex, in steps. The old picture stays until the new one is whole */
F.lay=async(k,src)=>{const x=await lay(g,src);g.deleteTexture(tx[k]||null);tx[k]=x};F.drop=k=>{g.deleteTexture(tx[k]||null);delete tx[k]};F.same=(k,as)=>{tx[k]=tx[as]};
const canv=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return c};F.canv=canv;
F.free=()=>g.getExtension('WEBGL_lose_context')?.loseContext();
return F})(),AT=FX?.AT||{};
/* flying bits */
const bits=[],bit=(k,x,y,o={})=>{if(bits.length>430)bits.shift();const b={k,x,y,vx:0,vy:0,g:0,d:.6,r:Math.random()*6.3,vr:(Math.random()-.5)*8,s:14,q:1,life:1,age:0,c:[1,1,1],a:1,add:0,flip:0,sw:0,grow:0,...o};bits.push(b);return b};
const BC=[1,1,1,1],runBits=dt=>{for(let i=bits.length;i--;){const b=bits[i];b.age+=dt;if(b.age>b.life){bits.splice(i,1);continue}if(b.age<0)continue;const f=Math.exp(-b.d*dt);b.vx*=f;b.vy=b.vy*f+b.g*dt;b.x+=(b.vx+(b.sw?Math.sin(b.age*4+b.r)*b.sw:0))*dt;b.y+=b.vy*dt;b.r+=b.vr*dt;const u=b.age/b.life,a=b.a*Math.min(1,(1-u)*3.2)*Math.min(1,b.age*30),s=b.s*(1+b.grow*u);FX.spr(b.k,b.x,b.y,s,s*b.q*(b.flip?Math.cos(b.age*b.flip+b.r)*.9+.1:1),b.r,(BC[0]=b.c[0],BC[1]=b.c[1],BC[2]=b.c[2],BC[3]=a,BC),b.add)}};
const R1=(a=1,b=0)=>b+Math.random()*(a-b),hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255),cl=(x,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,ease=t=>1-(1-cl(t))**3,back=t=>{t=cl(t)-1;return 1+t*t*(2.4*t+1.4)},io=t=>{t=cl(t);return t*t*(3-2*t)},seg=(t,a,b)=>cl((t-a)/(b-a));
const burst=(k,x,y,n,v,o={})=>{for(let i=0;i<n;i++){const a=o.dir!=null?o.dir+(Math.random()-.5)*(o.spread||1):Math.random()*6.283,s=v*(.25+Math.random()*.9),{dir,spread,sz=14,col,...r}=o;bit(Array.isArray(k)?k[i%k.length]:k,x+R1(12,-12),y+R1(12,-12),{vx:Math.cos(a)*s,vy:Math.sin(a)*s,s:sz*R1(1.3,.5),life:R1(1.3,.6),c:col?(Array.isArray(col[0])?col[i%col.length]:col):[1,1,1],...r})}};
/* turn a flat point in space */
const rot3=(x,y,a,b,c)=>{let X=x*Math.cos(c)-y*Math.sin(c),Y=x*Math.sin(c)+y*Math.cos(c),Z=0;let y2=Y*Math.cos(a),z2=Y*Math.sin(a);let x3=X*Math.cos(b)+z2*Math.sin(b),z3=-X*Math.sin(b)+z2*Math.cos(b);const p=900/(900+z3);return[x3*p,y2*p,z3]};
/* every sound is made on the spot, no files */
const SND=(()=>{let on=true,m,nb;const ok=()=>{if(!on||!AC||AC.state!=='running')return false;if(!m){m=AC.createGain();m.gain.value=.55;const c=AC.createDynamicsCompressor();m.connect(c);c.connect(AC.destination);nb=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}return true};
const env=(g,t,a,d,v)=>{g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d)};
const tone=(f,d=.3,v=.2,o={})=>{if(!ok())return;const t=AC.currentTime+(o.at||0),s=AC.createOscillator(),g=AC.createGain();s.type=o.type||'sine';s.frequency.setValueAtTime(f,t);if(o.to)s.frequency.exponentialRampToValueAtTime(o.to,t+d);env(g,t,o.a||.004,d,v);s.connect(g);g.connect(m);s.start(t);s.stop(t+d+.1)};
const noise=(d=.2,f=2000,v=.3,o={})=>{if(!ok())return;const t=AC.currentTime+(o.at||0),s=AC.createBufferSource(),b=AC.createBiquadFilter(),g=AC.createGain();s.buffer=nb;s.loop=true;b.type=o.type||'bandpass';b.Q.value=o.q||1;b.frequency.setValueAtTime(f,t);if(o.to)b.frequency.exponentialRampToValueAtTime(o.to,t+d);env(g,t,o.a||.003,d,v);s.connect(b);b.connect(g);g.connect(m);s.start(t,Math.random()*.5);s.stop(t+d+.1)};
const hold=(f,v,am)=>{if(!ok())return{set(){},stop(){}};const s=AC.createBufferSource(),b=AC.createBiquadFilter(),g=AC.createGain();s.buffer=nb;s.loop=true;b.type='lowpass';b.frequency.value=f;g.gain.value=.0001;s.connect(b);b.connect(g);g.connect(m);let l;if(am){l=AC.createOscillator();const q=AC.createGain(),z=AC.createGain();l.frequency.value=am;q.gain.value=.5;z.gain.value=.5;l.connect(q);q.connect(z.gain);g.disconnect();g.connect(z);z.connect(m);l.start()}s.start();return{set(x,y){g.gain.setTargetAtTime(Math.max(.0001,v*x),AC.currentTime,.05);if(y)b.frequency.setTargetAtTime(y,AC.currentTime,.05)},stop(){g.gain.setTargetAtTime(.0001,AC.currentTime,.08);s.stop(AC.currentTime+.6);l?.stop(AC.currentTime+.6)}}};
const chord=(n,d=.9,v=.1,gap=.06,type='triangle')=>n.forEach((f,i)=>tone(f,d,v,{at:i*gap,type}));
return{tone,noise,hold,chord,get on(){return on},set on(v){on=v;if(m)m.gain.value=v?.55:0},
crack(p){noise(.13,3800+p*900,.5,{q:.7});noise(.05,900,.5);for(let i=0;i<5;i++)tone(2400+R1(2600),.09,.05,{at:.02+i*.03})},
shatter(){noise(.5,5200,.5,{q:.5,to:1800});noise(.25,300,.6,{type:'lowpass'});for(let i=0;i<16;i++)tone(1900+R1(4200),.22,.05,{at:R1(.55)})},
pop(){tone(190,.16,.6,{to:60});noise(.18,1600,.55,{q:.6});noise(.5,4200,.16,{at:.04,a:.02})},
rip(s=1){noise(.2,1300*s,.42,{q:.8,to:3400*s});noise(.12,500,.2)},zip(){noise(.42,900,.28,{q:1.6,to:5200,a:.02});tone(500,.4,.07,{to:1500})},
click(i){noise(.03,2600,.4,{q:3});tone(i%2?210:180,.06,.22,{type:'square'})},bolt(){tone(90,.3,.55,{to:48});noise(.12,700,.45)},
thud(){tone(110,.22,.5,{to:46});noise(.1,320,.35,{type:'lowpass'})},ting(i=0){const P=[523,587,659,784,880,1047,1175,1319];tone(P[i%8]*2,.7,.12);tone(P[i%8]*4,.4,.04)},
whoosh(){noise(.5,500,.3,{to:2600,a:.12,q:.8})},mew(s=1){for(const[a,v]of[[1,.16],[2,.06]]){tone(620*s*a,.12,v,{to:980*s*a,type:'triangle'});tone(980*s*a,.24,v,{at:.1,to:560*s*a,type:'triangle'})}}}})();
/* seven packs, seven ways in. Each scene: draw(t,dt), and what a finger does. p runs 0 to 1, then go() */
const VMIN=()=>Math.min(FX.w,FX.h*.62);
const box0=()=>{const ar=S.ar,h=Math.min(FX.h*.60,FX.w*.70/ar,640),w=h*ar;return{x:FX.w/2,y:FX.h*.5+4,w,h}};
const shake=v=>{S.sh=Math.max(S.sh,v)};
/* the pack as a soft sheet: f moves every point of it */
/* its points and colors go through two lists that stay: hundreds of small ones a frame had to be cleared away in the middle of it */const GP=new Float64Array(5*25*17),C4=[0,0,0,0],CORNER=[0,1,2,0,2,3];
const sheet=(f,o={})=>{const nx=o.nx||10,ny=o.ny||16,b=S.b,U0=o.u0??0,U1=o.u1??1,V0=o.v0??0,V1=o.v1??1,c=o.c||[1,1,1],a=o.a??1;FX.use('pack');let n=0;for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const u=mix(U0,U1,i/nx),v=mix(V0,V1,j/ny),z=f(u,v);GP[n++]=z[0];GP[n++]=z[1];GP[n++]=z[2]??1;GP[n++]=u;GP[n++]=v}
C4[3]=a;const w=o.w||0,R=nx+1;for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)for(const k of CORNER){const z=5*((j+(k>1))*R+i+(k===1||k===2)),l=GP[z+2];C4[0]=c[0]*l;C4[1]=c[1]*l;C4[2]=c[2]*l;FX.v(GP[z],GP[z+1],GP[z+3],GP[z+4],C4,0,w)}};
const flat=(u,v)=>[S.b.x+(u-.5)*S.b.w,S.b.y+(v-.5)*S.b.h,1];
const breathe=(u,v)=>{const s=1+Math.sin(S.t*2.2)*.008;return[S.b.x+(u-.5)*S.b.w*s,S.b.y+(v-.5)*S.b.h*s+Math.sin(S.t*1.7)*3,1+.05*Math.sin(S.t*1.3+u*3+v*2)]};
const shadow=(k=1,a=.34)=>FX.spr('dot',S.b.x,S.b.y+S.b.h*.53,S.b.w*1.35*k,S.b.h*.16*k,0,[0,0,0,a]);
const glowAt=(x,y,s,a)=>FX.spr('dot',x,y,s,s,0,[...S.glow,a],1);
/* a slice of the pack: polygon of points in 0..1, thrown through the air */
const poly=(pts,X,Y,ax,ay,az,o={})=>{const cx=pts.reduce((a,p)=>a+p[0],0)/pts.length,cy=pts.reduce((a,p)=>a+p[1],0)/pts.length,c=o.c||[1,1,1],a=o.a??1,s=o.s||1,Q=pts.map(p=>{const r=rot3((p[0]-cx)*S.b.w*s,(p[1]-cy)*S.b.h*s,ax,ay,az);return[X+r[0],Y+r[1],p[0],p[1]]}),l=.72+.28*Math.cos(ax)*Math.cos(ay)+(o.l||0);for(const k of o.tex||['pack']){FX.use(k);for(let i=1;i<Q.length-1;i++)for(const q of[Q[0],Q[i],Q[i+1]])FX.v(q[0],q[1],q[2],q[3],[c[0]*l,c[1]*l,c[2]*l,a*(k==='ice'?.8:1)],0,o.w||0)}};
const SC=[];

/* Snowed In: frozen solid. Knock on it three times */
SC[0]={verb:'Crack the ice',say:'Knock on the ice, three times',bits:['flake','dot','spark'],cols:[[1,1,1],[.75,.92,1]],
init(){S.hits=[];S.cr=[];S.need=3;const g=[],nx=6,ny=9;for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)g.push([i/nx+(i%nx?R1(.07,-.07):0),j/ny+(j%ny?R1(.05,-.05):0)]);S.tri=[];for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,q=[g[a],g[a+1],g[a+nx+2],g[a+nx+1]];S.tri.push(...((i+j)%2?[[q[0],q[1],q[2]],[q[0],q[2],q[3]]]:[[q[0],q[1],q[3]],[q[1],q[2],q[3]]]))}
S.tri=S.tri.map(p=>({p,x:(p[0][0]+p[1][0]+p[2][0])/3-.5,y:(p[0][1]+p[1][1]+p[2][1])/3-.5,a:R1(3,-3),b:R1(3,-3),c:R1(2,-2),d:R1(.12),v:R1(1.25,.7)}))},
down(x,y){if(S.go)return;const b=S.b;x=cl(x,b.x-b.w*.45,b.x+b.w*.45);y=cl(y,b.y-b.h*.45,b.y+b.h*.45);S.hits.push([x,y,S.t]);S.p=S.hits.length/S.need;shake(8+S.hits.length*5);SND.crack(S.hits.length);SND.thud();
for(let i=0;i<8;i++){let a=i*.785+R1(.5,-.5),X=x,Y=y;const L=[[X,Y]],n=5+S.hits.length*2;for(let k=0;k<n;k++){a+=R1(.6,-.6);const l=b.w*R1(.13,.05);X+=Math.cos(a)*l;Y+=Math.sin(a)*l;L.push([X,Y])}S.cr.push({L,t:S.t,w:R1(5,2.5)});if(i%2){let B=a+1,x2=L[2][0],y2=L[2][1];const M=[[x2,y2]];for(let k=0;k<4;k++){B+=R1(.7,-.7);x2+=Math.cos(B)*b.w*.07;y2+=Math.sin(B)*b.w*.07;M.push([x2,y2])}S.cr.push({L:M,t:S.t+.05,w:2})}}
burst('tri',x,y,16,330,{g:900,sz:20,col:[[.85,.96,1],[.6,.84,1]],a:.9,flip:9});burst('dot',x,y,12,190,{sz:26,col:[1,1,1],a:.6});if(S.hits.length>=S.need){SND.shatter();shake(26);go()}},
ghost:t=>{const k=Math.floor(t/.62)%3,b=S.b;return[b.x+[-.16,.2,-.02][k]*b.w,b.y+[-.2,.02,.24][k]*b.h,t%.62<.12]},
draw(){const b=S.b,B=[b.x-b.w*.56,b.y-b.h*.535,b.w*1.12,b.h*1.07];if(!S.go){shadow(1.1);const f=S.p*.012;sheet((u,v)=>[...flat(u,v).slice(0,2),.86+.1*S.p]);glowAt(b.x,b.y,b.w*2.1,S.p*.28);FX.img('ice',b.x,b.y,B[2],B[3],0,[1,1,1,.86-.12*S.p]);const inB=q=>q[0]>B[0]&&q[0]<B[0]+B[2]&&q[1]>B[1]&&q[1]<B[1]+B[3];
for(const c of S.cr){const n=(S.t-c.t)*46;for(let i=0;i<c.L.length-1&&i<n;i++){const p=c.L[i],q=c.L[i+1];if(!inB(p)||!inB(q))break;const w=c.w*(1-i/c.L.length*.7);FX.line(p[0]+2,p[1]+2,q[0]+2,q[1]+2,w*1.5,[.1,.25,.5,.35]);FX.line(...p,...q,w*5,[...S.glow,.32+.3*S.p],1,'streak');FX.line(...p,...q,w,[1,1,1,.97])}}
const s=(S.t*.35)%1.6;FX.line(B[0]+B[2]*(s-.35),B[1]+B[3],B[0]+B[2]*(s+.05),B[1],26,[1,1,1,.16*seg(s,0,.2)*(1-seg(s,.8,1.1))],1,'streak');return}
const t=S.gt;if(t<.09){const w=t/.09;sheet((u,v)=>[...flat(u,v).slice(0,2),1],{w});}
for(const q of S.tri){const u=Math.max(0,t-.03),r=Math.hypot(q.x,q.y)+.12,X=b.x+q.x*b.w*(1+u*3.6*q.v),Y=b.y+q.y*b.h*(1+u*2.1*q.v)-u*260*q.v+u*u*1150;if(Y>FX.h+80)continue;poly(q.p,X,Y,q.a*u*2.2,q.b*u*2.2,q.c*u*1.6,{tex:['pack','ice'],a:1-seg(t,.75,1.15),l:.12})}
FX.spr('dot',b.x,b.y,b.w*(1+t*5),b.w*(1+t*5),0,[...mixc(S.glow,[1,1,1],.5),.7*(1-seg(t,0,.5))],1);if(!S.x){S.x=1;burst('puff',b.x,b.y+b.h*.2,26,520,{sz:120,col:[1,1,1],a:.75,d:3,grow:.8});burst('flake',b.x,b.y,40,620,{sz:22,g:160,d:1.4,sw:40})}},
idle(dt){if(Math.random()<dt*14)bit('flake',R1(FX.w),-14,{vy:R1(80,40),vx:R1(20,-20),d:0,s:R1(17,7),life:9,a:.85,sw:24})}};

/* Christmas: a present. Pull the bow loose and the paper folds open */
SC[1]={verb:'Untie the bow',say:'Pull the ribbon loose',bits:['spark','star','flake'],cols:[[1,.82,.3],[1,1,1],[.35,.8,.45]],
init(){S.h=[S.b.w*.17,S.b.h*.2];S.hv=[0,0];S.grab=0},
rest(){return[S.b.w*.17,S.b.h*.2]},
down(x,y){if(S.go)return;S.grab=1;S.g0=[x-S.h[0],y-S.h[1]]},
move(x,y){if(!S.grab||S.go)return;S.h=[x-S.g0[0],y-S.g0[1]];const r=this.rest(),p=cl(Math.hypot(S.h[0]-r[0],S.h[1]-r[1])/(S.b.w*.62));if(Math.floor(p*9)>Math.floor(S.p*9)){SND.noise(.06,1200+p*2600,.2,{q:3});SND.ting(Math.floor(p*9))}S.p=p;if(p>=1){S.dir=Math.atan2(S.h[1]-r[1],S.h[0]-r[0]);SND.zip();go()}},
up(){S.grab=0},
ghost:t=>{const k=cl((t%1.5)/.95),b=S.b,r=[b.w*.17,b.h*.2];return[b.x+r[0]+io(k)*b.w*.66,b.y-b.h*.02+r[1]+io(k)*b.h*.14,t%1.5<1]},
draw(t,dt){const b=S.b,gold=[1,.78,.24],dk=[.72,.46,.08];
for(let i=0;i<13;i++){const x=FX.w*(i+.5)/13,y=S.top+22+Math.sin((i+.5)/13*Math.PI*3)**2*26,on=S.p*13>i||S.go,c=[[1,.35,.21],[1,.78,.2],[.3,.8,.45],[.35,.55,1]][i%4];if(i)FX.line(FX.w*(i-.5)/13,S.top+22+Math.sin((i-.5)/13*Math.PI*3)**2*26-9,x,y-9,2.5,[.08,.05,.05,1]);FX.spr('flame',x,y,17,24,Math.PI,on?[...c,1]:[...c.map(v=>v*.4),1]);if(on)FX.spr('dot',x,y,64,64,0,[...c,.55+.2*Math.sin(t*5+i)],1)}
const band=(x0,y0,x1,y1,w,a=1)=>{FX.line(x0+3,y0+5,x1+3,y1+5,w,[0,0,0,.25*a]);FX.line(x0,y0,x1,y1,w,[...dk,a]);FX.line(x0,y0,x1,y1,w*.8,[...gold,a]);FX.line(x0,y0,x1,y1,w*.34,[1,.93,.6,a])};
if(!S.go){if(!S.grab){const r=this.rest();for(const i of[0,1]){S.hv[i]+=((r[i]-S.h[i])*160-S.hv[i]*13)*dt;S.h[i]+=S.hv[i]*dt}S.p=cl(Math.hypot(S.h[0]-r[0],S.h[1]-r[1])/(b.w*.62))}
shadow();const q=S.p*.05,w=b.w*.115,cy=b.y-b.h*.02;sheet((u,v)=>{const z=breathe(u,v),k=Math.exp(-((u-.5)**2+(v-.48)**2)*14);return[z[0]+S.h[0]*q*k*2,z[1]+S.h[1]*q*k,z[2]]});band(b.x,b.y-b.h*.495,b.x,b.y+b.h*.495,w);band(b.x-b.w*.49,cy,b.x+b.w*.49,cy,w);glowAt(b.x,cy,b.w*(.8+S.p),.15+.5*S.p);
const hx=b.x+S.h[0],hy=cy+S.h[1],n=12;let px=b.x,py=cy;for(let i=1;i<=n;i++){const k=i/n,sag=Math.sin(k*Math.PI)*(1-S.p)*20,x=mix(b.x,hx,k)+Math.sin(k*9+t*3)*4*(1-S.p),y=mix(cy,hy,k)+sag;band(px,py,x,y,w*.62);px=x;py=y}FX.spr('dot',hx,hy,80,80,0,[1,1,1,.35+.2*Math.sin(t*6)],1);
const k=1-S.p*.55;FX.img('bow',b.x+S.h[0]*S.p*.18,cy+S.h[1]*S.p*.18,b.w*.62*k,b.w*.5*(1-S.p*.3),Math.sin(t*2)*.02+S.p*.25,[1,1,1,1]);return}
const g=S.gt,T=seg(g,.18,.8),cy=b.y;if(!S.x&&g>.2){S.x=1;SND.chord([523,659,784,1047,1319],.9,.12,.07);burst(['spark','star'],b.x,b.y,60,430,{sz:26,g:140,col:SC[1].cols})}
if(g>.1){const a=1-seg(g,.8,1.15);FX.spr('dot',b.x,b.y,b.w*2.6*T,b.w*2.6*T,0,[...mixc(S.glow,[1,.9,.6],.4),.8*a],1)}
const C=[b.x,cy],V=[[0,0],[1,0],[1,1],[0,1]];for(const i of[0,2,3,1]){const A=V[i],B=V[(i+1)%4],th=io(seg(g,.16+i*.05,.7+i*.05))*2.75,pa=flat(...A),pb=flat(...B),hx=(pa[0]+pb[0])/2,hy=(pa[1]+pb[1])/2,k=Math.cos(th),z=1+.16*Math.sin(th),f=seg(g,.8,1.2),ox=(hx-b.x)*f*2.2,oy=(hy-b.y)*f*1.6;const tip=[hx+(C[0]-hx)*k*z+ox,hy+(C[1]-hy)*k*z+oy],bk=k<0,c=bk?[1*(.6+.3*-k),.78*(.6+.3*-k),.28*(.6+.3*-k),1-f]:[.6+.4*k,.6+.4*k,.6+.4*k,1-f];if(f>=1)continue;FX.use('pack');FX.v(pa[0]+ox,pa[1]+oy,...A,c,0,+bk);FX.v(pb[0]+ox,pb[1]+oy,...B,c,0,+bk);FX.v(...tip,.5,.5,c,0,+bk)}
const e=ease(g*1.5),dx=Math.cos(S.dir)*FX.w*1.3*e,dy=Math.sin(S.dir)*FX.w*1.1*e;let q0=null;for(let i=0;i<=22;i++){const k=i/22,x=b.x+dx-Math.cos(S.dir)*k*b.h*.9+Math.sin(k*11-g*16)*26*(k+.3),y=cy+dy-Math.sin(S.dir)*k*b.h*.9+Math.cos(k*9-g*15)*22*(k+.3);if(q0)band(...q0,x,y,b.w*.08*(1-k*.3),1-seg(g,.55,.9));q0=[x,y]}},
idle(dt){if(Math.random()<dt*7)bit('flake',R1(FX.w),-14,{vy:R1(70,35),d:0,s:R1(15,7),life:10,a:.7,sw:18})}};

/* The Day After: still full of party. Shake it until it pops */
SC[2]={verb:'Shake it till it pops',say:'Grab it and shake',bits:['solid','curl','spark'],cols:[[1,.35,.21],[.31,.49,1],[1,.75,.08],[.18,.75,.42],[1,1,1]],
init(){S.o=[0,0];S.ov=[0,0];S.tg=[0,0];S.last=null},
down(x,y){if(S.go)return;S.last=[x,y];S.g0=[x-S.tg[0],y-S.tg[1]]},
move(x,y){if(!S.last||S.go)return;const d=Math.abs(x-S.last[0])+Math.abs(y-S.last[1])*.7;S.last=[x,y];S.tg=[x-S.g0[0],y-S.g0[1]];const o=S.p;S.p=cl(S.p+d/(FX.w*3.1));if(Math.floor(S.p*14)>Math.floor(o*14)){SND.noise(.07,2200+S.p*2500,.24,{q:.8});SND.tone(160+S.p*420,.09,.13,{type:'triangle',to:220+S.p*600});burst('solid',S.b.x+S.o[0]+R1(1,-1)*S.b.w*.5,S.b.y+S.o[1]-S.b.h*.48,5,320,{dir:-1.57,spread:1.4,g:700,sz:10,q:.55,flip:9,col:SC[2].cols})}if(S.p>=1){SND.pop();shake(30);go()}},
up(){S.last=null;S.tg=[0,0]},
ghost:t=>[S.b.x+Math.sin(t*12)*S.b.w*.42,S.b.y+Math.cos(t*7)*12,1],
draw(t,dt){const b=S.b;for(const i of[0,1]){S.ov[i]+=((S.tg[i]-S.o[i])*190-S.ov[i]*12)*dt;S.o[i]+=S.ov[i]*dt}const r=cl(S.ov[0]/2600,-.42,.42);if(!S.last&&!S.go)S.p=Math.max(0,S.p-dt*.05);
const sh=(e)=>(u,v)=>{const X=(u-.5)*b.w,Y=(v-.5)*b.h,q=Math.sin(u*Math.PI)*Math.sin(v*Math.PI),k=1+S.p*.13*q+e,j=S.p>.55?Math.sin(t*70+v*9)*S.p*2.6:0,lag=(v-.1)*-S.ov[0]*.024;const a=r*.6;return[b.x+S.o[0]+X*k*Math.cos(a)-Y*Math.sin(a)+lag+j,b.y+S.o[1]+X*k*Math.sin(a)+Y*(1+e-S.p*.03)*Math.cos(a),.9+.24*q*S.p+.06*Math.sin(t*2+u*4)]};
if(!S.go){shadow();sheet(sh(0));glowAt(b.x+S.o[0],b.y+S.o[1]-b.h*.47,b.w*1.25*S.p,.9*S.p);if(S.p>.3)FX.line(b.x+S.o[0]-b.w*.45,b.y+S.o[1]-b.h*.47,b.x+S.o[0]+b.w*.45,b.y+S.o[1]-b.h*.47,16*S.p,[...S.glow,S.p],1,'streak');return}
const g=S.gt;if(!S.x){S.x=1;const y=b.y-b.h*.42;burst('solid',b.x,y,150,1050,{dir:-1.57,spread:2.1,g:760,d:1.5,sz:13,q:.55,flip:10,col:SC[2].cols,life:2.1});burst('curl',b.x,y,22,900,{dir:-1.57,spread:2.3,g:520,d:1.6,sz:54,q:.5,vr:7,life:1.8,col:SC[2].cols});burst('puff',b.x,y,12,420,{dir:-1.57,spread:2,sz:110,a:.6,d:3});}
FX.spr('ring',b.x,b.y-b.h*.35,b.w*5*ease(g*1.6),b.w*5*ease(g*1.6),0,[1,1,1,.8*(1-seg(g,0,.45))]);
const n=9;for(let i=0;i<n;i++){const u0=i/n,u1=(i+1)/n,m=(u0+u1)/2-.5,e=ease(g*1.35);sheet((u,v)=>{const cu=e*(1-v)*2.6,x=(u-.5)*b.w,y=(v-.5)*b.h;return[b.x+x+m*b.w*e*(1-v)*2.3+Math.sin(v*8+i+g*9)*16*e,b.y+y+Math.sin(cu)*b.h*.25*e+g*g*880-e*30,.8+.35*Math.cos(cu*2+v*4)]},{u0,u1,nx:1,ny:14,a:1-seg(g,.75,1.15)})}},
idle(dt){if(Math.random()<dt*5)bit('solid',R1(FX.w),-14,{vy:R1(110,60),d:0,s:R1(11,6),q:.5,flip:5,life:9,sw:30,c:SC[2].cols[Math.random()*4|0]})}};

/* Classic: claws out. Any line you like, three claws follow it */
SC[3]={verb:'Claw it open',say:'Swipe across it, any way you like',bits:['paw','spark'],cols:[[1,1,1],[1,.85,.45],[.7,1,.85]],
init(){S.tr=[];S.dn=0},down(x,y){if(S.go)return;S.tr=[[x,y]];S.dn=1;S.p=0},
move(x,y){if(!S.dn||S.go)return;const l=S.tr[S.tr.length-1];if(Math.hypot(x-l[0],y-l[1])<5)return;S.tr.push([x,y]);const a=S.tr[0],d=Math.hypot(x-a[0],y-a[1]);const o=S.p;S.p=cl(d/(S.b.w*1.02));if(Math.floor(S.p*7)>Math.floor(o*7)){SND.noise(.07,1400+S.p*1500,.35,{q:.9});burst('tri',x,y,4,240,{g:800,sz:12,flip:8,col:[[.9,.85,.7],[.3,.7,.68]]})}if(S.p>=1)this.cut()},
up(){S.dn=0;if(!S.go){if(S.p>.62)this.cut();else{S.p=0;S.tr=[]}}},
cut(){const b=S.b,a=S.tr[0],z=S.tr[S.tr.length-1],A=[(a[0]-b.x)/b.w+.5,(a[1]-b.y)/b.h+.5],n=[-(z[1]-a[1]),z[0]-a[0]],L=Math.hypot(...n);n[0]/=L;n[1]/=L;S.n=n;let parts=[[[0,0],[1,0],[1,1],[0,1]]];const N=[n[0]*b.w,n[1]*b.h],off=(p)=>(p[0]-A[0])*N[0]+(p[1]-A[1])*N[1],gap=b.h*.12;
for(const k of[-1,0,1]){const o=[];for(const q of parts)for(const s of[1,-1]){const r=[];for(let i=0;i<q.length;i++){const u=q[i],v=q[(i+1)%q.length],d=s*(off(u)-k*gap),e=s*(off(v)-k*gap);if(d>=0)r.push(u);if(d*e<0){const f=d/(d-e);r.push([mix(u[0],v[0],f),mix(u[1],v[1],f)])}}if(r.length>2)o.push(r)}parts=o}
S.parts=parts.map((p,i)=>{const cx=p.reduce((s,q)=>s+q[0],0)/p.length,cy=p.reduce((s,q)=>s+q[1],0)/p.length;return{p,cx,cy,d:off([cx,cy])/b.h}}).sort((q,r)=>q.d-r.d);SND.rip();setTimeout(()=>SND.rip(1.3),70);shake(16);go()},
ghost:t=>{const k=cl((t%1.25)/.62),b=S.b;return[b.x+mix(-.56,.56,io(k))*b.w,b.y+mix(-.22,.1,io(k))*b.h,t%1.25<.68]},
draw(t){const b=S.b,draw3=(a)=>{for(const o of[-1,0,1]){const n=S.tr.length;if(n<2)return;const f=S.tr[0],z=S.tr[n-1],L=Math.hypot(z[0]-f[0],z[1]-f[1])||1,nx=-(z[1]-f[1])/L*b.h*.12*o,ny=(z[0]-f[0])/L*b.h*.12*o;for(let i=1;i<n;i++){const w=(q)=>13*Math.sin(Math.PI*cl(q/n*.94+.03))**.6,p=S.tr[i-1],q=S.tr[i];FX.line(p[0]+nx,p[1]+ny,q[0]+nx,q[1]+ny,w(i-1)*3.4,[...S.glow,.75*a],1,'streak',w(i)*3.4);FX.line(p[0]+nx,p[1]+ny,q[0]+nx,q[1]+ny,w(i-1),[1,1,1,a],0,'solid',w(i))}}};
if(!S.go){shadow();sheet((u,v)=>{const z=breathe(u,v);if(S.tr.length){const q=S.tr[S.tr.length-1],d=Math.hypot(q[0]-z[0],q[1]-z[1]),k=Math.exp(-d*d/5200);z[1]+=k*9;z[2]-=k*.2}return z});draw3(1);return}
const g=S.gt;if(!S.x){S.x=1;burst(['paw','spark'],b.x,b.y,34,480,{sz:28,g:260,col:SC[3].cols})}
FX.spr('dot',b.x,b.y,b.w*2.4*ease(g*3),b.w*2.4*ease(g*3),0,[...S.glow,.6*(1-seg(g,.3,.8))],1);
S.parts.forEach((q,i)=>{const s=i%2?1:-1,e=ease(g*2.2),k=seg(g,.28,1),mid=i-(S.parts.length-1)/2,X=b.x+(q.cx-.5)*b.w+S.n[1]*s*46*e+S.n[0]*mid*56*e+s*k*k*b.w*1.5,Y=b.y+(q.cy-.5)*b.h-S.n[0]*s*46*e+S.n[1]*mid*46*e+k*k*FX.h*.85;poly(q.p,X+5,Y+8,k*1.2*s,k*.6,s*(e*.05+k*k*1.1),{c:[0,0,0],a:.3*(1-k),w:1});poly(q.p,X,Y,k*1.2*s,k*.6,s*(e*.05+k*k*1.1),{a:1-seg(g,.8,1.1)})});if(g<.3)draw3(1-g/.3)},
idle(){}};

/* Deluxe: a safe. Turn the lock */
SC[4]={verb:'Turn the lock',say:'Turn the gold lock all the way round',bits:['spark','dot','star'],cols:[[1,.82,.3],[1,.95,.7]],
init(){S.a=0;S.la=null;S.k=0},down(x,y){if(S.go)return;S.la=Math.atan2(y-S.b.y,x-S.b.x)},
move(x,y){if(S.la==null||S.go)return;const a=Math.atan2(y-S.b.y,x-S.b.x);let d=a-S.la;if(d>Math.PI)d-=6.2832;if(d<-Math.PI)d+=6.2832;S.la=a;S.a+=d;S.p=cl(Math.abs(S.a)/5.9);const k=Math.floor(S.p*12);if(k>S.k){S.k=k;SND.click(k);if(k%3===0){SND.bolt();shake(7);const i=k/3-1,c=[[-1,-1],[1,-1],[1,1],[-1,1]][i];if(c)burst('spark',S.b.x+c[0]*S.b.w*.4,S.b.y+c[1]*S.b.h*.4,10,240,{sz:20,col:SC[4].cols})}}if(S.p>=1){SND.bolt();SND.chord([196,294,392,587,784],1.6,.13,.09);shake(14);go()}},
up(){S.la=null},ghost:t=>{const a=-1.57+t*3.6,r=S.b.w*.27;return[S.b.x+Math.cos(a)*r,S.b.y+Math.sin(a)*r,1]},
draw(t,dt){const b=S.b,R=b.w*.36;if(!S.go){if(S.la==null&&S.p<1&&S.a)S.a*=1-dt*.6,S.p=cl(Math.abs(S.a)/5.9);shadow();const w=S.p*b.w*.016;for(const s of[0,1])sheet((u,v)=>{const z=breathe(u,v);return[z[0]+(s?w:-w),z[1],z[2]]},{u0:s*.5,u1:s*.5+.5,nx:5});FX.line(b.x,b.y-b.h*.48,b.x,b.y+b.h*.48,8+S.p*44,[...S.glow,S.p],1,'streak');
for(let i=0;i<4;i++){const c=[[-1,-1],[1,-1],[1,1],[-1,1]][i],k=ease(seg(S.p,.25*i+.13,.25*i+.25)),x=b.x+c[0]*(b.w*.39+k*22),y=b.y+c[1]*b.h*.39;FX.spr('solid',x+3,y+4,b.w*.2,17,0,[0,0,0,.4]);FX.spr('solid',x,y,b.w*.2,17,0,[.62,.42,.06,1]);FX.spr('solid',x,y-1,b.w*.2-5,11,0,[1,.8,.28,1]);FX.spr('solid',x,y-4,b.w*.2-7,3,0,[1,.96,.75,1])}
FX.spr('dot',b.x+4,b.y+10,R*2.5,R*2.5,0,[0,0,0,.6]);FX.img('dial',b.x,b.y,R*2,R*2,S.a);glowAt(b.x,b.y,R*(1+S.p*1.6),.12+.45*S.p);for(let i=0;i<12;i++){const a=-1.57+i*Math.PI/6,on=S.p*12>i;FX.spr('dot',b.x+Math.cos(a)*R*1.16,b.y+Math.sin(a)*R*1.16,on?26:12,on?26:12,0,on?[...S.glow,1]:[1,1,1,.45],+on)}return}
const g=S.gt,th=io(seg(g,.12,.95))*1.9,a=1-seg(g,.9,1.3);if(!S.x){S.x=1;burst('spark',b.x,b.y,60,360,{sz:24,g:90,life:1.6,col:SC[4].cols})}for(let i=0;i<14;i++){const A=i*.449+g*.35,l=FX.h*.8*ease(g*1.2);FX.use('at');const c=[...mixc(S.glow,[1,.85,.4],.35),.42*a],d=[c[0],c[1],c[2],0],w=.09;FX.v(b.x,b.y,AT.solid[0],AT.solid[1],c,1,1);FX.v(b.x+Math.cos(A-w)*l,b.y+Math.sin(A-w)*l,AT.solid[0],AT.solid[1],d,1,1);FX.v(b.x+Math.cos(A+w)*l,b.y+Math.sin(A+w)*l,AT.solid[0],AT.solid[1],d,1,1)}
glowAt(b.x,b.y,b.w*3*ease(g*2),.8*a);for(const s of[-1,1]){sheet((u,v)=>{const x=Math.abs(u-.5)*2,k=1-x,z=k*Math.sin(th)*b.w*.5,P=900/(900-z);return[b.x+s*(b.w*.5-k*b.w*.5*Math.cos(th))*P+s*seg(g,.8,1.3)*b.w,b.y+(v-.5)*b.h*P,.5+.5*Math.abs(Math.cos(th))]},{u0:s<0?0:.5,u1:s<0?.5:1,nx:5,a})}
const k=seg(g,0,.35);if(k<1){FX.img('dial',b.x,b.y,R*2*(1+k*.7),R*2*(1+k*.7),S.a+k*1.4,[1,1,1,1-k])}},
idle(dt){if(Math.random()<dt*5)bit('spark',R1(FX.w),R1(FX.h),{d:0,vy:-14,s:R1(20,9),life:1.8,c:[1,.85,.4],add:1,vr:1})}};

/* World Tour: hold the burner and fly it up through the clouds */
SC[5]={verb:'Fly it up',say:'Press and hold to fire the burner',bits:['spark','heart','flake'],cols:[[1,.55,.45],[.35,.85,.8],[1,.9,.5]],
init(){S.on=0;S.v=0;S.al=0},down(){if(S.go)return;S.on=1;S.s?.stop();S.s=SND.hold(500,.5)},move(){},up(){S.on=0;S.s?.set(0)},
ghost:t=>[S.b.x+S.b.w*.02,S.b.y+S.b.h*.7,1],
draw(t,dt){const b=S.b;if(!S.go){S.v+=((S.on?.42:-.12)-S.v)*Math.min(1,dt*3);S.p=Math.max(0,S.p+S.v*dt);S.s?.set(S.on?.5+S.p*.4:0,500+S.p*900);if(S.p>=1){S.p=1;S.s?.stop();S.s=null;SND.pop();SND.chord([392,494,587,784,988],1,.12,.08);shake(18);go()}}S.al=Math.max(S.al*0+S.p,S.go?1:0);$('sky').style.transform=`translateY(${(S.al*66.6).toFixed(2)}%)`;
const wob=Math.sin(t*1.9)*.035*(1+S.p),up=Math.sin(t*1.4)*7-S.p*b.h*.06,sq=S.p*.22;if(!S.go){
if(S.on||S.p>0){const n=S.on?1:.35;for(let i=0;i<3;i++)FX.spr('flame',b.x+Math.sin(t*31+i*2)*4,b.y+b.h*(.61+i*.012)+up,b.w*(.24-i*.06)*n,b.w*(.52-i*.13)*n*(1+.16*Math.sin(t*43+i)),Math.PI*0,[[1,.45,.12,.95],[1,.75,.2,1],[1,.97,.8,1]][i]);FX.spr('dot',b.x,b.y+b.h*.6,b.w*1.6*n,b.w*1.6*n,0,[1,.6,.2,.5],1);if(S.on&&Math.random()<dt*40)bit('dot',b.x+R1(16,-16),b.y+b.h*.66,{vy:R1(260,120),vx:R1(50,-50),s:R1(16,6),c:[1,.7,.3],add:1,life:.5})}
sheet((u,v)=>{const q=Math.sin(u*Math.PI)*Math.sin(v*Math.PI*.9+.15),X=(u-.5)*b.w*(1+sq*Math.sin(v*Math.PI*.8+.35)),Y=(v-.5)*b.h*(1-sq*.12);return[b.x+X*Math.cos(wob)-Y*Math.sin(wob)+Math.sin(v*6+t*3)*S.p*3,b.y+Y*Math.cos(wob)+X*Math.sin(wob)+up,.9+q*sq*.9]});glowAt(b.x,b.y+up,b.w*2.1,.4*S.p);if(S.v>.05&&Math.random()<dt*12*S.v*2.4)bit('streak',R1(FX.w),-30,{vy:900,d:0,s:70,q:.2,r:1.57,vr:0,a:.35,life:1.2});return}
const g=S.gt;if(!S.x){S.x=1;burst(['heart','spark'],b.x,b.y,44,560,{sz:26,g:240,col:SC[5].cols});burst('puff',b.x,b.y,14,380,{sz:130,a:.7,d:3})}
FX.spr('ring',b.x,b.y,b.w*4.4*ease(g*1.7),b.w*4.4*ease(g*1.7),0,[1,1,1,.8*(1-seg(g,0,.5))]);const n=8;for(let i=0;i<n;i++){const A=i/n*6.283+.2,B=A+6.283/n,e=ease(g*1.5),f=q=>{const c=Math.cos(q),s=Math.sin(q),m=.5/Math.max(Math.abs(c),Math.abs(s));return[.5+c*m,.5+s*m]},M=(A+B)/2;poly([[.5,.5],f(A),f(M),f(B)],b.x+Math.cos(M)*b.w*(.25+e*1.05),b.y+Math.sin(M)*b.h*(.25+e*.55)+g*g*620,g*5*Math.sin(M),g*4*Math.cos(M),g*(i%2?2:-2),{a:1-seg(g,.6,1)})}},
idle(){}};

/* Make Believe: draw the star, the pack becomes the door */
SC[6]={verb:'Draw the star',say:'Join the stars, one after the other',bits:['spark','star','dot'],cols:[[1,.9,.5],[.8,.6,1],[1,1,1]],
init(){S.k=0;S.cur=null;S.lit=[]},pt(i){const b=S.b,r=Math.min(FX.w*.42,b.w*.74),a=-1.5708+(i*2%5)*1.25664;return[b.x+Math.cos(a)*r,b.y+Math.sin(a)*r*1.12]},
touch(x,y){while(S.k<6){const q=this.pt(S.k%5);if(Math.hypot(x-q[0],y-q[1])>46)return;SND.ting(S.k);SND.ting(S.k+2);burst('spark',...q,12,220,{sz:24,col:SC[6].cols});S.lit[S.k]=S.t;S.k++;S.p=S.k/6;if(S.k===6){SND.chord([523,659,784,988,1175,1568],1.5,.1,.06,'sine');SND.whoosh();shake(8);go()}}},
down(x,y){if(S.go)return;S.cur=[x,y];this.touch(x,y)},move(x,y){if(S.go||!S.cur)return;const o=S.cur,n=Math.ceil(Math.hypot(x-o[0],y-o[1])/16);for(let i=1;i<=n;i++)this.touch(mix(o[0],x,i/n),mix(o[1],y,i/n));S.cur=[x,y];/* as many on a screen or a finger with 120 a second as with 60 */const t=performance.now(),q=Math.min(1,(t-(S.mt||0))*.06);S.mt=t;if(Math.random()<.7*q)bit('spark',x+R1(10,-10),y+R1(10,-10),{vy:R1(80,10),s:R1(26,10),life:.7,c:SC[6].cols[Math.random()*3|0],add:1})},up(){S.cur=null},
ghost:t=>{const k=(t%4.2)/.75,i=Math.min(4,Math.floor(k)),f=io(cl(k-i));const s=SC[6],b=S.auto?0:Math.max(0,S.k-1);if(S.auto||b===0){const p=s.pt(i),q=s.pt((i+1)%5);return[mix(p[0],q[0],f),mix(p[1],q[1],f),1]}const p=s.pt(b%5),q=s.pt((b+1)%5),z=io((t%1.1)/1.1);return[mix(p[0],q[0],z),mix(p[1],q[1],z),1]},
draw(t,dt){const b=S.b,gd=[1,.86,.4],ln=(p,q,a)=>{FX.line(...p,...q,34,[...S.glow,.55*a],1,'streak');FX.line(...p,...q,6,[...gd,a]);FX.line(...p,...q,2.4,[1,1,1,a])};const g=S.go?S.gt:0,a=1-seg(g,.25,.6);
if(!S.go){shadow();sheet(breathe)}else{const e=io(seg(g,.12,.85));if(e<1)sheet((u,v)=>{const X=(u-.5)*b.w,Y=(v-.5)*b.h,r=Math.hypot(X,Y)/b.h,A=Math.atan2(Y,X)+e*e*(8*(1-r)+3),R=Math.hypot(X,Y)*(1-e)**1.1;return[b.x+Math.cos(A)*R,b.y+Math.sin(A)*R,1+e*.8]},{nx:16,ny:24,w:e*.55,c:mixc([1,1,1],S.glow,e*.6)});for(let i=0;i<3;i++){const k=seg(g,.3+i*.1,1.05);FX.spr('ring',b.x,b.y,b.w*(.1+k*3),b.w*(.1+k*3),g*3,[...S.glow,.9*(1-k)*+(k>0)],1)}glowAt(b.x,b.y,b.w*(.6+e*2.2),.9*seg(g,.1,.7)*(1-seg(g,.95,1.3)));S.drip=(S.drip||0)+dt*180;const drops=S.drip|0;S.drip-=drops;if(g<.8)for(let i=0;i<drops;i++){const A=R1(6.28),r=b.w*R1(.9,.3);bit('spark',b.x+Math.cos(A)*r,b.y+Math.sin(A)*r,{vx:-Math.cos(A)*r*1.9-Math.sin(A)*200,vy:-Math.sin(A)*r*1.9+Math.cos(A)*200,s:R1(26,10),life:.5,c:SC[6].cols[i%3],add:1})}if(!S.x&&g>.8){S.x=1;burst(['spark','star'],b.x,b.y,60,620,{sz:28,life:1.2,col:SC[6].cols})}}
for(let i=1;i<S.k;i++){const p=this.pt((i-1)%5),q=this.pt(i%5);ln(p,q,a)}if(S.cur&&S.k&&!S.go)ln(this.pt((S.k-1)%5),S.cur,.7);
for(let i=0;i<5;i++){const p=this.pt(i),on=S.k>i,nx=S.k%5===i&&S.k<6,s=on?44:nx?50+8*Math.sin(t*6):34;FX.spr('star',...p,s+9,s+9,0,[.09,.05,.2,a]);FX.spr('star',...p,s,s,0,[...(on||nx?gd:[1,1,1]),a]);if(on||nx)FX.spr('dot',...p,110,110,0,[...gd,(on?.6:.4)*a],1)}},
idle(dt){if(Math.random()<dt*8)bit('spark',R1(FX.w),R1(FX.h),{d:0,vy:-8,s:R1(20,7),life:1.6,c:SC[6].cols[Math.random()*3|0],add:1,vr:1})}};
const mixc=(a,b,t)=>[0,1,2].map(i=>mix(a[i],b[i],t));

/* how the three cards leave the pack, one path each: [x, y, size, turn] */
const FLY=[
(k,i,o)=>[mix(S.b.x,o[0],ease(k)),mix(S.b.y+S.b.h*.5,o[1],back(k))-Math.sin(k*3.14)*S.b.h*.22,mix(.5,1,ease(k)),o[2]+(1-ease(k))*[-2,3,1.5][i]],
(k,i,o)=>[mix(S.b.x,o[0],io(k)),mix(S.b.y+20,o[1],ease(k)),mix(.35,1,back(k)),o[2]*io(k)],
(k,i,o)=>[mix(S.b.x,o[0],k),mix(S.b.y-S.b.h*.3,o[1],k*k)-Math.sin(k*3.14)*S.b.h*.3,mix(.4,1,ease(k)),o[2]+(1-k)*[9,-7,8][i]],
(k,i,o)=>[mix(S.b.x+[-1,1,-1][i]*S.b.w*1.8,o[0],back(k)),o[1],1,o[2]+(1-ease(k))*[-.8,.8,-.5][i]],
(k,i,o)=>[mix(S.b.x,o[0],io(seg(k,.35,1))),mix(S.b.y,o[1],io(k)),mix(.05,1,ease(k)),o[2]*io(k)],
(k,i,o)=>[o[0]+Math.sin(k*7+i*2)*34*(1-k),mix(-S.b.h*(.35+i*.16),o[1],1-(1-k)**1.7),1,o[2]+Math.sin(k*7+i*2)*.22*(1-k)],
(k,i,o)=>{const a=(1-ease(k))*7+i*2.09,r=S.b.w*1.05*Math.sin(Math.min(1,k*1.2)*3.14);return[mix(S.b.x,o[0],k)+Math.cos(a)*r*.8,mix(S.b.y,o[1],k)+Math.sin(a)*r*.6,mix(.05,1,ease(k)),o[2]+(1-ease(k))*6]}];
const FLYT=[.75,.8,1.15,.6,1.1,1.5,1.2],FLYAT=[.12,.42,.18,.3,.38,.3,.72];
/* the rare moment: the lights go out, and Pepper's eyes open in the color of what she found */
const EYE=[[.3477,.418],[.6309,.4134]],BEY=[[.2236,.3896],[.5273,.4668]],WILD=[.8,1,.18];
const NIGHT={
start(c){const r=c.r;N={c,r,t:0,ink:hex(GLOW[rank(c)]),st:[],cur:null,len:0,p:0,k:0,done:0,purr:SND.hold(210,.55,24),stars:[...Array(70)].map(()=>[Math.random(),Math.random(),R1(16,5),R1(6)]),ox:0,kind:r===6?'baby':r===7?'curtain':r===9?'sky':'claw'};if(r===7){if(!FX.has('sil'+c.id))FX.tex('sil'+c.id,imgs['f'+c.id]);FX.same('sil','sil'+c.id)}S.auto=0;SND.tone(70,1.1,.5,{to:38});say('','');bar();
setTimeout(()=>{if(!N||N.c!==c||N.done)return;say({baby:'Psst. Who’s there?',curtain:'Someone got dressed up',sky:'Hold the light',claw:'She found something'}[N.kind],{baby:'Boop her, three times',curtain:'Pull the curtain open',sky:'Press and hold, light every pearl',claw:'Claw the dark away'}[N.kind]);bar(['Do it for me',()=>{if(S.auto)return;S.auto=1;S.at=0;S.adown=0}]);N.ready=1},N.kind==='claw'?1450:N.kind==='sky'?1500:700)},
spot(){return[[.8,.72],[.2,.42],[.5,.6]][Math.min(2,N.k)]},
down(x,y){if(!N.ready||N.done)return;N.cur=[x,y];if(N.kind==='claw')N.st.push([[x,y]]);if(N.kind==='baby'){const q=this.spot(),s=Math.min(FX.w,480);if(Math.hypot(x-q[0]*FX.w,y-q[1]*FX.h)<s*.36){N.k++;N.bt=N.t;SND.mew(1.15+N.k*.12);burst(['heart','spark'],q[0]*FX.w,q[1]*FX.h,14,300,{sz:26,g:120,col:[[1,.55,.78],[1,1,1]]});if(N.k===3)this.finish()}}if(N.kind==='sky')N.on=1},
move(x,y){if(!N.cur||N.done)return;const o=N.cur;if(N.kind==='claw'){const s=N.st[N.st.length-1],l=s[s.length-1],d=Math.hypot(x-l[0],y-l[1]);if(d<7)return;if(s.length===1||N.len%170+d>170){SND.rip(.85+N.len/2600);shake(9)}s.push([x,y]);N.len+=d;bit('tri',x+R1(40,-40),y+R1(40,-40),{vy:80,g:900,s:R1(16,7),c:N.ink,flip:8,life:.9});if(N.len>FX.w*2.1)this.finish()}
if(N.kind==='curtain'){N.p=cl(N.p+Math.abs(x-o[0])/(FX.w*.75));N.cur=[x,y];if(Math.floor(N.p*8)>N.k){N.k++;SND.noise(.09,1900,.16,{q:2})}if(N.p>=.8)this.finish()}},
up(){N&&(N.cur=null,N.on=0)},
ghost(t){const w=FX.w,h=FX.h;if(N.kind==='claw'){const k=Math.floor(t/.62),f=io(cl((t%.62)/.4)),L=[[.12,.3,.9,.52],[.88,.24,.14,.6],[.2,.66,.86,.34],[.5,.2,.52,.75]][k%4];return[mix(L[0],L[2],f)*w,mix(L[1],L[3],f)*h,t%.62<.45]}if(N.kind==='baby'){const q=this.spot();return[q[0]*w,q[1]*h,t%.8<.14]}if(N.kind==='curtain'){const f=io(cl((t%1.3)/1));return[mix(.5,.95,f)*w,h*.5,t%1.3<1.05]}return[w*.5,h*.8,1]},
finish(){if(N.done)return;N.done=1;N.ft=N.t;N.purr.stop();const c=N.c,r=rank(c),plain=N.r===7&&c.o<2;buzz(r>7?[30,40,60,40,120]:[30,40,60]);say(c.name,c.r===9?mega(c):c.kind);cv.setAttribute('aria-label',c.name);const base=r>7?262:r===5?294:330;SND.chord([1,1.25,1.5,2,2.5,3].map(k=>base*k),r>7?2.2:1.3,.13,r>7?.13:.075);SND.whoosh();if(r===2||r===4)SND.thud();shake(r===9?6:20);
S.shown=1;$('bg').style.setProperty('--win',plain?c.ray:GLOW[r]);$('bg').classList.add('win');$('bg').classList.toggle('plain',plain);$('bg').classList.toggle('five',c.o>4);if(r>7)big(c);if(c.id==='trumpet')setTimeout(()=>play(),500);slam(r,plain);if(!calm)cv.animate([{scale:'.72'},{scale:'1.09',offset:.55},{scale:'1'}],{duration:620,easing:'cubic-bezier(.2,.8,.3,1)'});
const T=SC[S.p0.i],col=[...T.cols,N.ink];for(let i=0;i<70;i++)bit(T.bits[i%T.bits.length],FX.w/2+R1(150,-150),FX.h/2+R1(200,-200),{vx:R1(560,-560),vy:R1(-140,-780),g:640,d:.9,s:R1(30,12),flip:T.bits[0]==='solid'?9:0,q:T.bits[i%T.bits.length]==='solid'?.5:1,life:R1(2.1,1.1),c:col[i%col.length]});
if(r===5)for(let i=0;i<120;i++)bit('solid',R1(FX.w),R1(-10,-FX.h*.9),{vy:R1(260,120),d:0,s:R1(17,6),q:.7,flip:R1(9,4),life:4,sw:40,c:[[1,.8,.25],[1,.95,.65],[.8,.55,.1]][i%3]});if(r===2)for(let i=0;i<14;i++)bit('paw',FX.w*(.12+.76*((i%2)*.75+R1(.25))),FX.h*(1.02-i*.075),{s:62,r:R1(.3,-.3),vr:0,c:[1,1,1],life:1.1,age:-i*.055});if(r===3)for(let i=0;i<4;i++)bit('ring',FX.w/2,FX.h/2,{s:120,grow:9,vr:0,c:N.ink,life:1,age:-i*.13});if(r===6)for(let i=0;i<34;i++)bit('heart',R1(FX.w),FX.h+R1(200),{vy:R1(-150,-420),d:.1,s:R1(38,14),sw:40,r:0,vr:0,life:3,c:[[1,.55,.78],[1,.85,.92]][i%2]});if(N.r===7&&c.world){const l=c.glow||[1,1,1];for(let i=0;i<14+c.o*14;i++)bit(i%3?'spark':'dot',FX.w/2+R1(170,-170),FX.h/2+R1(230,-230),{vx:R1(120,-120),vy:R1(-30,-210),d:.3,s:R1(40,12),add:1,age:-R1(.8),life:R1(2.2,1.2),c:i%4?l:[1,1,1]});if(c.o>2)for(let i=0;i<c.o;i++)bit('ring',FX.w/2,FX.h/2,{s:120,grow:9,vr:0,c:l,life:1,age:-i*.13})}
if(r===9)for(let i=0;i<50;i++)bit('spark',R1(FX.w),R1(FX.h),{s:R1(48,16),d:0,vy:-12,add:1,age:-R1(1.6),life:1.4,c:[1,.93,.7]});
setTimeout(()=>{if(N&&N.done&&up)bar(['See them all',leave])},900)},
face(open,a,tint,shut,fade=1,y=.46){const s=Math.min(FX.w*1.28,FX.h*.72,760),x=FX.w/2,Y=FX.h*y,X0=x-s*.489,Y0=Y-s*.44;if(a>0){FX.use(shut?'shut':'night');for(let j=0;j<8;j++){const v=j/8,w=(j+1)/8,f=q=>a*(1-seg(q,.55,.95)),A=fade,al=q=>A*(1-seg(q,.7,.97)),c=(k,q)=>[k,k,k,al(q)];FX.quad([X0,Y0+v*s,X0+s,Y0+v*s,X0+s,Y0+w*s,X0,Y0+w*s],[0,v,1,w],c(f(v),v),0,0,c(f(w),w))}}if(shut)return;
for(const[i,[u,v]]of EYE.entries()){const R=.083,k=1.1,cx=X0+u*s,cy=Y0+v*s,U=[u-R,v-R,u+R,v+R];if(open<=0)continue;FX.img('eye'+i,cx,cy,R*2*s*k,R*2*s*k*open);FX.img('iris',cx,cy,R*2*s*k,R*2*s*k*open,0,[...tint,.93],0,0,U);FX.spr('dot',cx,cy,s*.42,s*.42*(.3+.7*open),0,[...tint,.34*open],1)}},
draw(dt){const w=FX.w,h=FX.h,t=N.t+=dt,g=N.done?t-N.ft:0,ink=N.ink,o=ease(t/.22);N.purr.set?.(N.done?0:Math.min(1,t));
if(N.kind==='claw'){const opn=t<.5?0:t<.95?ease(seg(t,.5,.7)):t<1.1?Math.abs(seg(t,.95,1.1)*2-1):1,tint=mixc(WILD,ink,io(seg(t,1.12,1.4)));if(!N.ch&&t>1.12){N.ch=1;SND.ting(3);SND.tone(330,.8,.2,{to:660});shake(7)}
if(!N.done){FX.spr('solid',w/2,h/2,w+80,h+80,0,[.035,.025,.04,o]);this.face(opn,.62*seg(t,.75,1.5),tint);if(N.ch){const k=t-1.12;for(const q of EYE){const s=Math.min(w*1.28,h*.72,760);FX.spr('ring',w/2-s*.489+q[0]*s,h*.46-s*.44+q[1]*s,s*(.15+k*2.4),s*(.15+k*2.4),0,[...ink,.9*(1-cl(k*1.3))],1)}}
const ga=(er)=>{for(const s of N.st){const n=s.length;if(n<2)continue;const f=s[0],z=s[n-1],L=Math.hypot(z[0]-f[0],z[1]-f[1])||1;for(const o of[-1,0,1]){const nx=-(z[1]-f[1])/L*50*o,ny=(z[0]-f[0])/L*50*o,W=q=>(o?21:28)*Math.sin(Math.PI*cl(q/n*.94+.03))**.55;for(let i=1;i<n;i++){const p=s[i-1],q=s[i];if(er)FX.line(p[0]+nx,p[1]+ny,q[0]+nx,q[1]+ny,W(i-1),[1,1,1,1],0,'solid',W(i));else{FX.line(p[0]+nx,p[1]+ny,q[0]+nx,q[1]+ny,W(i-1)*3.2,[...ink,.7],1,'streak',W(i)*3.2);FX.line(p[0]+nx,p[1]+ny,q[0]+nx,q[1]+ny,W(i-1)+9,[...ink,1],0,'solid',W(i)+9)}}}}};ga(0);FX.erase(1);ga(1);FX.erase(0)}
else if(g<1.25){const l=N.st[N.st.length-1]||[[0,h*.3],[w,h*.6]],f=l[0],z=l[l.length-1],A=Math.atan2(z[1]-f[1],z[0]-f[0]),D=Math.hypot(w,h),n=N.r===8?0:7,ca=Math.cos(A),sa=Math.sin(A),a=N.r===5?[.86,.6,.12]:[.035,.025,.04];
if(N.r===8){if(!N.sh){N.sh=[];for(let j=0;j<9;j++)for(let i=0;i<6;i++)for(const k of[0,1])N.sh.push({x:(i+(k?.66:.33))/6,y:(j+(k?.66:.33))/9,k,a:R1(4,-4),b:R1(4,-4),v:R1(1.6,.7),h:R1()})}const d=Math.max(0,g-.12);FX.use('at');for(const q of N.sh){const dx=q.x-.5,dy=q.y-.5,X=q.x*w+dx*w*d*2.4*q.v,Y=q.y*h+dy*h*d*1.7*q.v+d*d*300,sw=w/6*.62,sh=h/9*.62,P=q.k?[[1,-1],[1,1],[-1,1]]:[[-1,-1],[1,-1],[-1,1]],hu=k=>.5+.5*Math.cos(6.28*(q.h+q.x+d*.7+k)),li=seg(g,0,.14),c=[mix(.04,hu(0),li),mix(.03,hu(.33),li),mix(.06,hu(.67),li),1-seg(g,.6,1.15)];for(const p of P){const e=rot3(p[0]*sw,p[1]*sh,q.a*d*1.6,q.b*d*1.6,0);FX.v(X+e[0],Y+e[1],AT.solid[0],AT.solid[1],c,0,1)}}}
else for(let i=0;i<n;i++){const q=(i-(n-1)/2)*D/n,s=i%2?1:-1,e=seg(g,.18+Math.abs(i-3)*.03,1.05),m=e*e*D*1.25*s,cx=w/2-sa*q+ca*m,cy=h/2+ca*q+sa*m;FX.spr('solid',cx,cy,D*1.5,D/n+12-e*30,A,[...ink,1]);FX.spr('solid',cx,cy,D*1.5,D/n+2-e*30,A,[...a,1])}
if(g<.34)this.face(0,.62,ink,1,1-seg(g,.2,.34))}}
else if(N.kind==='baby'){const pk=[1,.55,.8];if(!N.done){FX.spr('solid',w/2,h/2,w+80,h+80,0,[.13,.06,.2,o]);for(const s of N.stars)FX.spr('spark',s[0]*w,s[1]*h,s[2],s[2],0,[1,.8,.95,o*(.45+.4*Math.sin(t*2+s[3]))]);for(let i=0;i<=N.k&&i<3;i++){const now=i===N.k,u=t-(N.bt||.35)-(i?.28:0),q=[[.8,.72],[.2,.42],[.5,.6]][i],k=now?back(cl(u*3)):0;if(k<=0)continue;const s=Math.min(w,480)*.62*k,b=Math.sin(t*5)*.05;FX.spr('dot',q[0]*w,q[1]*h,s*2,s*2,0,[...pk,.5],1);FX.img('baby',q[0]*w,q[1]*h+s*.03,s,s*(1+Math.sin(t*4)*.02),b+[-.16,.16,0][i])}}else{const q=[.5,.6],k=io(seg(g,.1,.85)),r=k*Math.hypot(w,h);if(k<1){FX.spr('solid',w/2,h/2,w+80,h+80,0,[.13,.06,.2,1]);FX.use('at');const X=q[0]*w,Y=mix(q[1]*h,h/2,k),ci=(R,c)=>{for(let i=0;i<48;i++){const A=i*.1309,B=A+.1309;for(const p of[[X,Y],[X+Math.cos(A)*R,Y+Math.sin(A)*R],[X+Math.cos(B)*R,Y+Math.sin(B)*R]])FX.v(p[0],p[1],AT.solid[0],AT.solid[1],c,0,1)}};ci(r+16,[...pk,1]);FX.erase(1);ci(r,[1,1,1,1]);FX.erase(0);const s=Math.min(w,480)*.62*(1+g*.5);if(g<.5)FX.img('baby',q[0]*w,q[1]*h-Math.sin(g*6.28)*90,s,s,g*1.2,[1,1,1,1-seg(g,.3,.5)])}}}
else if(N.kind==='curtain'){const O=N.done?mix(N.p,1.35,io(g/1)):N.p,ap=ease(t/.4);if(g<1.05){const gap=O*w*.62,F=6,sw=w/2+30;FX.use('at');for(const s of[-1,1])for(let i=0;i<F;i++){const x0=w/2+s*(gap+(i/F)*(sw-gap*.55)),x1=w/2+s*(gap+((i+1)/F)*(sw-gap*.55)),c=hex(RAY[(i+(s>0?2:0))%5]),y=-h*(1-ap)*1.1,W=q=>Math.sin(t*2.4+q)*(q?6:2),wa=W(i),wb=W(i+1),wm=(wa+wb)/2,sh=k=>[c[0]*k,c[1]*k,c[2]*k,1],m=(x0+x1)/2;FX.quad([x0,y-20,m,y-20,m+wm,y+h+20,x0+wa,y+h+20],AT.solid,sh(.62),0,1);FX.quad([m,y-20,x1,y-20,x1+wb,y+h+20,m+wm,y+h+20],AT.solid,sh(1),0,1)}
const a=ap*(1-seg(O,.1,.6));FX.spr('dot',w/2,h*.5,w*1.5,w*1.5,0,[1,1,1,.5*a],1);const i=imgs['f'+N.c.id],H=Math.min(h*.62,w*1.26),W=H*(i.width/i.height);FX.img('sil',w/2,h*.52+Math.sin(t*3)*4,W,H,Math.sin(t*2)*.025,[.03,.02,.05,.94*a]);
for(const s of[-1,1]){const A=Math.sin(t*1.5+s)*.35,X=w/2+s*w*.42,Lx=w/2+Math.sin(t*1.5+s)*w*.3,c=[1,1,.85,.26*ap*(1-seg(g,.2,.8))],d=[1,1,.85,0];FX.use('at');FX.v(X,-20,AT.solid[0],AT.solid[1],c,1,1);FX.v(Lx-w*.26,h*.9,AT.solid[0],AT.solid[1],d,1,1);FX.v(Lx+w*.26,h*.9,AT.solid[0],AT.solid[1],d,1,1)}}}
else{if(!N.done){N.p=cl(N.p+dt*(N.on?.36:-.1)*(N.ready?1:0));const k=Math.floor(N.p*22);if(k>N.k){N.k=k;SND.ting(k%8);if(k%3===0)bit('ring',w/2,h/2,{s:S.cw*1.2,grow:1.2,vr:0,c:[1,.9,.6],life:.8,a:.5})}if(N.p>=1)this.finish()}
const d=[.05,.025,.13],A=1-seg(g,.05,.1);const rr=N.done?io(seg(g,0,1.5)):0;if(!N.done||rr<1){FX.spr('solid',w/2,h/2,w+80,h+80,0,[...d,o]);for(const s of N.stars)FX.spr('spark',s[0]*w,s[1]*h,s[2]*(1+N.p),s[2]*(1+N.p),0,[1,.93,.75,o*(.15+.85*N.p)*(.6+.4*Math.sin(t*2+s[3]))]);const op=t<.6?0:ease(seg(t,.6,1));const sh=N.p>.3||N.done;this.face(sh?0:op,.5*seg(t,.8,1.6),[1,.82,.4],sh,N.done?0:1-seg(N.p,.7,.98));if(N.done){const ci=(R,c)=>{FX.use('at');for(let i=0;i<60;i++){const A=i*.10472,B=A+.10472;for(const p of[[w/2,h/2],[w/2+Math.cos(A)*R,h/2+Math.sin(A)*R*1.3],[w/2+Math.cos(B)*R,h/2+Math.sin(B)*R*1.3]])FX.v(p[0],p[1],AT.solid[0],AT.solid[1],c,0,1)}},R=rr*Math.hypot(w,h)*.8;ci(R+14,[1,.88,.55,1]);FX.erase(1);ci(R,[1,1,1,1]);FX.erase(0)}}
const cw=S.cw*1.06,ch=S.cw*1.4*1.045,per=2*(cw+ch),n=52,fa=1-seg(g,.9,1.6);if(fa>0)for(let i=0;i<n;i++){let q=i/n*per;const P=q<cw?[-cw/2+q,-ch/2]:q<cw+ch?[cw/2,-ch/2+q-cw]:q<2*cw+ch?[cw/2-(q-cw-ch),ch/2]:[-cw/2,ch/2-(q-2*cw-ch)],on=N.p*n>i||N.done,x=S.cx+P[0],y=S.cy+P[1];FX.spr('dot',x,y,on?17:8,on?17:8,0,on?[1,.97,.88,fa]:[1,1,1,.28*o*fa]);FX.spr('puff',x,y,on?13:6,on?13:6,0,on?[1,.96,.86,fa]:[1,1,1,.2*o*fa]);if(on)FX.spr('dot',x,y,40,40,0,[1,.85,.5,.5*fa],1)}}
}};
let left=true;
/* the end of every opening, also of one that went wrong */
const leave=()=>{if(left)return;left=true;up=false;run++;turn++;mode='';nextCard=null;bits.length=0;hush();N?.purr.stop();N=null;S.s?.stop();S.s=null;$('pile').innerHTML='';slam.an?.cancel();$('bg').innerHTML='';cv.hidden=true;cur=null;tell('opened');setTimeout(()=>{if(!up){for(const c of S.hand||[])if(!ahead.has(c.id))forget(c.id);AC?.suspend?.().catch(()=>{})}},600)};
const GLOW=['#ffffff','#5b8bff','#ff6a3c','#3dff8f','#ffd02e','#ffb21a','#ff86c8','#ffffff','#a878ff','#ffe9a8'];
const say=(a,b='')=>{$('t').children[0].textContent=a;$('t').children[1].textContent=b},bar=(...b)=>{const a=document.activeElement,mine=!a||a===document.body||$('bar').contains(a);$('bar').replaceChildren(...b.map(([n,f])=>{const x=document.createElement('button');x.textContent=n;x.onclick=f;return x}));if(mine&&up)setTimeout(()=>{if(up)$('bar').firstChild?.focus({preventScroll:true})})};
const slam=(r,suit)=>{const e=$('slam'),l=(suit?'Outfit':R[r]).split(' '),n=Math.max(...l.map(w=>w.length));e.innerHTML=l.map(w=>`<span>${w}</span>`).join('');e.style.setProperty('--c',GLOW[r]);e.style.fontSize=n>5?`min(${(168/n).toFixed(1)}vw,170px)`:'';e.className=suit?'five':'';if(calm)return;slam.an=e.animate([{transform:'translate(-50%,-50%) scale(3.4) rotate(-14deg)',opacity:0},{transform:'translate(-50%,-50%) scale(.94) rotate(-6deg)',opacity:1,offset:.13},{transform:'translate(-50%,-50%) scale(1) rotate(-6deg)',opacity:1,offset:.2},{transform:'translate(-50%,-50%) scale(1.03) rotate(-6deg)',opacity:1,offset:.7},{transform:'translate(-50%,-120%) scale(.8) rotate(-2deg)',opacity:0}],{duration:1900,delay:380,fill:'backwards',easing:'cubic-bezier(.2,.7,.3,1)'})};
/* flat scenery behind every pack */
const hill=(c,y,a)=>`<path fill="${c}" d="M0 ${y}Q100 ${y-a} 200 ${y}T400 ${y}V800H0z"/>`,svg=s=>`<svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${s}</svg>`,sun=(x,y,n,r,c)=>`<g fill="${c}">${[...Array(n)].map((_,i)=>{const a=i*2*Math.PI/n,b=a+Math.PI/n;return`<path d="M${x} ${y}L${x+Math.cos(a)*r} ${y+Math.sin(a)*r}L${x+Math.cos(b)*r} ${y+Math.sin(b)*r}z"/>`}).join('')}</g>`;
const BG=[svg(`<circle cx="310" cy="190" r="70" fill="#dfe9ff"/>${hill('#3a63e0',560,60)}${hill('#2c50c4',640,-50)}${hill('#fff',715,36)}<path fill="#1c378f" d="M40 640l22-70 22 70zM52 600l10-40 10 40zM330 625l26-84 26 84z"/>`),svg(`${[...Array(12)].map((_,i)=>`<path fill="#e8421f" d="M${i*80-420} 800h40L${i*80+60} 0h-40z"/>`).join('')}<path fill="#1f7a45" d="M0 720q50-40 100 0t100 0 100 0 100 0v80H0z"/>`),svg(sun(200,340,16,900,'#ff74b0')+`<path fill="#ffbe14" d="M0 740l40-22 40 22 40-22 40 22 40-22 40 22 40-22 40 22 40-22 40 22v60H0z"/>`),svg(`<g fill="#27a65c">${[...Array(15)].map((_,i)=>`<g transform="translate(${(i%3)*150+(Math.floor(i/3)%2)*75-30} ${Math.floor(i/3)*165+20}) rotate(${i*37%50-25}) scale(1.05)">${PAW}</g>`).join('')}</g>`),svg(`<rect width="400" height="800" fill="#ffbe14"/>${[0,1,2,3,4].map(i=>`<circle cx="200" cy="390" r="${430-i*62}" fill="${i%2?'#ffbe14':'#f0a800'}"/>`).join('')}<path fill="#0f0d0e" d="M0 730h400v70H0z"/><g fill="#ffbe14">${[...Array(9)].map((_,i)=>`<circle cx="${i*50}" cy="765" r="9"/>`).join('')}</g>`),
`<div id="sky"><svg viewBox="0 0 400 2400" preserveAspectRatio="none" aria-hidden="true"><path fill="#1b2c78" d="M0 0h400v800H0z"/><path fill="#3f62d8" d="M0 800h400v560H0z"/><path fill="#35c3d8" d="M0 1360h400v1040H0z"/><g fill="#fff">${[...Array(34)].map((_,i)=>`<circle cx="${i*97%400}" cy="${i*61%780}" r="${1.5+i%3}"/>`).join('')}<circle cx="300" cy="150" r="46" fill="#ffe28a"/><circle cx="280" cy="140" r="42" fill="#1b2c78"/></g><g fill="#fff">${[[60,1500,1],[330,1640,1.2],[120,1240,1.5],[300,1120,1.1],[20,1000,1.3],[350,1380,.9],[200,1760,.8],[250,900,1.2]].map(([x,y,s])=>`<path transform="translate(${x} ${y}) scale(${s})" d="M-80 20a28 28 0 0 1 20-48 42 42 0 0 1 78-8 34 34 0 0 1 52 56z"/>`).join('')}</g><path fill="#1c8ea3" d="M0 2230l50-40 30 24 20-60h16l20 60 60-70 60 90 40-50 20 20v-90l14-26 14 26v110l56-20v230H0z"/><path fill="#ffbe14" d="M0 2330q100-40 200 0t200 0v80H0z"/></svg></div>`,
svg(`<path fill="#7c43e6" d="M0 0h400v800H0z"/>${sun(200,390,12,900,'#8a52f0')}<path fill="#ffe28a" d="M60 90a46 46 0 1 0 50 62 38 38 0 0 1-50-62z"/>${hill('#4a1fa8',690,50)}${hill('#35127f',745,-30)}`)];
/* pictures drawn once, for the pack that needs them: the ice, the bow, the lock */
const ART={0:()=>FX.lay('ice',FX.canv(420,700,(x,w,h)=>{x.beginPath();x.moveTo(26,8);x.lineTo(w-34,3);x.lineTo(w-5,30);x.lineTo(w-3,h-40);x.lineTo(w-28,h-5);x.lineTo(34,h-3);x.lineTo(4,h-26);x.lineTo(6,34);x.closePath();x.save();x.clip();const g=x.createLinearGradient(0,0,w,h);[[0,'rgba(225,246,255,.72)'],[.35,'rgba(150,212,255,.34)'],[.6,'rgba(214,241,255,.5)'],[1,'rgba(96,170,240,.62)']].forEach(a=>g.addColorStop(...a));x.fillStyle=g;x.fillRect(0,0,w,h);for(let i=0;i<34;i++){const X=Math.random()*w,Y=Math.random()*h,s=40+Math.random()*130;x.fillStyle=`rgba(255,255,255,${Math.random()*.16})`;x.beginPath();x.moveTo(X,Y);x.lineTo(X+s,Y-s*.4);x.lineTo(X+s*.5,Y+s*.9);x.fill()}for(let i=0;i<46;i++){x.fillStyle=`rgba(255,255,255,${.2+Math.random()*.5})`;x.beginPath();x.arc(Math.random()*w,Math.random()*h,1+Math.random()*4,0,7);x.fill()}x.fillStyle='rgba(255,255,255,.75)';x.beginPath();x.moveTo(26,60);x.lineTo(44,44);x.lineTo(50,h*.5);x.lineTo(30,h*.6);x.fill();x.fillRect(w-34,h*.52,9,h*.28);x.restore();x.lineWidth=7;x.strokeStyle='rgba(255,255,255,.95)';x.stroke()})),
1:()=>FX.lay('bow',FX.canv(480,380,x=>{x.translate(240,170);x.lineJoin='round';const L=(s)=>{x.save();x.scale(s,1);const g=x.createLinearGradient(0,-90,200,60);g.addColorStop(0,'#fff0a8');g.addColorStop(.45,'#ffc83a');g.addColorStop(1,'#b87608');x.fillStyle=g;x.strokeStyle='#5b3602';x.lineWidth=9;x.beginPath();x.moveTo(20,10);x.lineTo(120,190);x.lineTo(150,150);x.lineTo(196,168);x.lineTo(60,-6);x.closePath();x.stroke();x.fill();x.beginPath();x.moveTo(0,0);x.bezierCurveTo(60,-150,220,-140,214,-20);x.bezierCurveTo(210,70,80,60,0,0);x.stroke();x.fill();x.fillStyle='rgba(110,62,0,.55)';x.beginPath();x.moveTo(34,-8);x.bezierCurveTo(80,-84,172,-84,170,-22);x.bezierCurveTo(166,26,90,26,34,-8);x.fill();x.restore()};L(1);L(-1);const g=x.createLinearGradient(0,-40,0,46);g.addColorStop(0,'#fff3b8');g.addColorStop(1,'#d99412');x.fillStyle=g;x.strokeStyle='#5b3602';x.lineWidth=9;x.beginPath();x.roundRect(-40,-40,80,84,24);x.stroke();x.fill()})),
4:()=>FX.lay('dial',FX.canv(512,512,x=>{x.translate(256,256);const G=(r,a)=>{const g=x.createLinearGradient(-r,-r,r,r);a.forEach(q=>g.addColorStop(...q));return g},D=(r,f)=>{x.fillStyle=f;x.beginPath();x.arc(0,0,r,0,7);x.fill()};x.fillStyle=G(250,[[0,'#ffeeb0'],[.4,'#e0a01c'],[.6,'#ffe07a'],[1,'#8a5604']]);x.beginPath();for(let i=0;i<48;i++){const a=i*Math.PI/24,r=i%2?236:250;x.lineTo(Math.cos(a)*r,Math.sin(a)*r)}x.fill();D(214,'#1a1206');D(206,G(206,[[0,'#8a5604'],[.45,'#ffd45a'],[1,'#fff0b8']]));D(170,'#140e06');x.fillStyle='#ffd45a';for(let i=0;i<24;i++){x.save();x.rotate(i*Math.PI/12);x.fillRect(-3,-164,6,i%6?14:26);x.restore()}x.fillStyle=G(130,[[0,'#fff3c0'],[.5,'#ffc83a'],[1,'#b87608']]);x.save();x.translate(-112,-118);x.scale(2.24,2.24);x.fill(new Path2D('M50 48c-15 0-29 17-29 31 0 9 7 13 15 13 6 0 9-2 14-2s8 2 14 2c8 0 15-4 15-13 0-14-14-31-29-31z'));for(const[a,b,r,s,t]of[[15,43,10,14,-22],[37,22,10.5,15,-7],[63,22,10.5,15,7],[85,43,10,14,22]]){x.beginPath();x.ellipse(a,b,r,s,t*Math.PI/180,0,7);x.fill()}x.restore();D(0,'#000');x.fillStyle='#ff5a36';x.beginPath();x.moveTo(-15,-250);x.lineTo(15,-250);x.lineTo(0,-212);x.fill()}))};
let darkness=null;const dark=()=>darkness||=(async()=>{const[night,shut,iris,baby]=await Promise.all(['night','night-shut','night-iris','baby'].map(n=>pic(`a/${n}.webp`)));await FX.lay('night',night);await FX.lay('shut',shut);await FX.lay('iris',iris);await rest();
await FX.lay('baby',FX.canv(512,512,x=>{x.drawImage(baby,0,0);x.globalCompositeOperation='destination-in';const g=x.createRadialGradient(215,215,0,215,215,290);g.addColorStop(.84,'#000');g.addColorStop(.99,'#0000');x.fillStyle=g;x.fillRect(0,0,512,512)}));
for(const[i,[u,v]]of EYE.entries()){await rest();await FX.lay('eye'+i,FX.canv(192,192,x=>{const s=768,R=.083*s;x.drawImage(night,u*s-R,v*s-R,R*2,R*2,0,0,192,192);x.globalCompositeOperation='destination-in';const g=x.createRadialGradient(96,96,70,96,96,95);g.addColorStop(0,'#000');g.addColorStop(1,'#0000');x.fillStyle=g;x.fillRect(0,0,192,192)}))}for(const i of[night,shut,iris,baby])i.close?.()})();dark.lost=()=>{darkness=null};

const SPECIAL=c=>c.r>(c.p.i===6?3:c.p.i===4?2:1);
const flat2=(w=innerWidth,h=innerHeight)=>h<540&&w>h;
/* a phone on its side has the words left of the card and the buttons right of it */
const cardW=(w=innerWidth,h=innerHeight)=>Math.round(flat2(w,h)?Math.min(w*.36,(h-28)/1.4):Math.min(w*.86,Math.max(400,Math.min(540,h*.47)),(h-(163+52*S.tx)-(S.st+S.sb)*.6)/1.4)),size=()=>{if(!innerWidth)return;S.cw=cardW();document.documentElement.style.setProperty('--w',S.cw+'px');S.top=flat2()?0:$('t').getBoundingClientRect().bottom};addEventListener('resize',()=>{if(up)size()});
const stage=w=>{cv.hidden=w!=='gl';if(w==='fx'&&S.i<0)$('pile').innerHTML='';$('fx').style.pointerEvents=w==='fx'?'auto':'none'};
const resetBg=p=>{const b=$('bg');b.className='';b.innerHTML=BG[p.i]+'<i></i>'};
const go=()=>{if(S.go)return;S.go=1;S.gt=0;S.auto=0;S.p=1;buzz([20,30,50]);say(S.p0.name,'');bar()};
async function begin(p,hand){const me=++run;left=false;up=true;AC?.resume?.();hush();N?.purr.stop();N=null;S.s?.stop();bits.length=0;big();shiny=false;ink(p.ink);resetBg(p);cur=null;slam.an?.cancel();stage('fx');say(p.name,'');bar();mode='';
Object.assign(S,{p0:p,hand,i:-1,t:0,p:0,go:0,gt:0,x:0,sh:0,auto:0,at:0,adown:0,idle:0,used:0,s:null,glow:hex(GLOW[rank(hand.at(-1))]),fan:0,in:0});
await new Promise(r=>requestAnimationFrame(r));if(me!==run)return;tell('playing');if(!FX||!init())return leave();
let ar;try{ar=await late(covers(p),1500)}catch{return me===run&&leave()}if(me!==run)return;S.ar=ar;for(const c of hand)load(c).catch(()=>{});dark().catch(()=>dark.lost());FX.same('pack','p'+p.i);size();room();/* before anything moves, not when the first card turns */FX.begin();FX.end();S.b=box0();
if(calm){say(p.name,SC[p.i].verb);bar(['Open it',()=>one(0)],['Skip',leave]);mode='still';loopFx();return}
SC[p.i].init();say(p.name,SC[p.i].say);bar(['Do it for me',()=>{if(S.go||S.auto)return;SC[p.i].up?.();S.auto=1;S.at=0;S.adown=0}],['Skip',leave]);mode='scene';SND.whoosh();loopFx()}
/* one clock for all of it */
let last=0,on=false;const loopFx=()=>{if(!on){on=true;last=performance.now();requestAnimationFrame(tick)}};
function tick(now){const dt=Math.max(0,Math.min(.034,(now-last)/1000));last=now;if(!up||(!mode&&!bits.length)){on=false;FX.begin();FX.end();return}
pace.frame(now,'fx');
FX.begin();const c=S.p0&&SC[S.p0.i];S.b=box0();S.cx=FX.w/2;S.cy=seat.cy;S.sh*=Math.exp(-dt*7);const q=S.sh>.4?S.sh:0;/* 60 jolts a second, on a faster screen too */S.jt=(S.jt||0)+dt;if(!q||calm){if(S.jolt)$('st').style.transform=S.jolt=''}else if(!S.jolt||S.jt>.0155){S.jt=0;$('st').style.transform=S.jolt=`translate(${R1(q,-q)*.5}px,${R1(q,-q)*.5}px)`}
if(mode==='still'&&S.i<0)sheet(flat);
if(mode==='scene'||mode==='night'){const A=mode==='night'?NIGHT:c;if(S.auto&&!(mode==='scene'?S.go||S.in<1:N.done||!N.ready)){S.at+=dt;const[x,y,d]=A.ghost(S.at);if(d&&!S.adown){S.adown=1;A.down(x,y)}else if(d)A.move?.(x,y);else if(S.adown){S.adown=0;A.up?.()}}}
if(mode==='scene'){S.t+=dt;if(S.go)S.gt+=dt;c.idle?.(dt);const k=S.in=Math.min(1,S.t/.5);if(k<1){const b=S.b,z=back(k);S.b={...b,y:b.y-(1-z)*FX.h*.9};}
if(!S.go||S.gt<1.35)c.draw(S.t,dt);runBits(dt);if(S.go){const i=S.p0.i,t=S.gt-FLYAT[i];if(t>0){const w=S.cw*.5,n=S.hand.length,sp=Math.min(.92/(n-1),.46),F=[...Array(n)].map((_,q)=>{const e=(q-(n-1)/2)*sp;return[e,.03+e*e*.34,e*.27]}),T=FLYT[i],z=t-T-.36-n*.02;for(let j=0;j<n;j++){const o=[FX.w/2+F[j][0]*w*1.35,S.b.y+F[j][1]*w,F[j][2]],k=cl((t-j*.055)/T);if(k<=0)continue;let[x,y,s,r]=FLY[i](k,j%3,o);if(z>0){const e=io(z/.3);if(j===0){x=mix(x,S.cx,e);y=mix(y,S.cy,e);s=mix(s,2,e);r*=1-e}else y+=e*e*FX.h}const u=w*s,v=u*1.4;if(i===5&&k<.96){const a=1-seg(k,.75,.96),cy=y-v*.5-u*.75;for(const g of[-1,1])FX.line(x+g*u*.48,cy+u*.12,x+g*u*.36,y-v*.5,2,[1,1,1,a]);for(let n=0;n<6;n++){const A=Math.PI+n*.5236,B=A+.5236,q=[[1,.35,.21],[1,1,1]][n%2];FX.use('at');for(const p of[[x,cy+u*.14],[x+Math.cos(A)*u*.52,cy+u*.14+Math.sin(A)*u*.46],[x+Math.cos(B)*u*.52,cy+u*.14+Math.sin(B)*u*.46]])FX.v(p[0],p[1],AT.solid[0],AT.solid[1],[...q,a],0,1)}}
if(j===n-1&&rank(S.hand.at(-1)))FX.spr('dot',x,y,u*2.1,v*1.75,0,[...S.glow,.85],1);FX.img('back'+i,x+4,y+7,u,v,r,[0,0,0,.28],0,1);FX.img('back'+i,x,y,u,v,r)}if(z>.3){mode='';one(0)}}}}
else if(mode==='night'){NIGHT.draw(dt);runBits(dt);if(N.done&&N.t-N.ft>1.7&&!bits.length)mode=''}else runBits(dt);
/* a paw shows the way when nobody does anything */
const A=mode==='night'?NIGHT:mode==='scene'?c:0;if(A&&!(mode==='scene'?S.go||S.in<1:N.done||!N.ready)){if(S.used)S.idle=0;else S.idle+=dt;if(S.idle>.7||S.auto){const[x,y,d]=S.auto?A.ghost(S.at):A.ghost(S.idle-.7),z=d?50:62;FX.spr('paw',x+2,y+z*.35+3,z+13,z+13,-.2,[.06,.05,.06,1]);FX.spr('paw',x,y+z*.35,z,z,-.2,[1,1,1,1])}}
FX.end();requestAnimationFrame(tick)}
const fx=$('fx'),who=()=>mode==='night'?NIGHT:mode==='scene'&&S.in>=1?SC[S.p0.i]:0,xy=e=>{const b=fx.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]};
fx.onpointerdown=e=>{const w=who();if(!w||S.auto)return;fx.setPointerCapture(e.pointerId);S.used=1;S.idle=0;w.down(...xy(e))};fx.onpointermove=e=>{const w=who();if(!w||!S.used||S.auto)return;for(const m of e.getCoalescedEvents?.().length?e.getCoalescedEvents():[e])w.move?.(...xy(m))};fx.onpointerup=fx.onpointercancel=()=>{if(S.auto)return;who()?.up?.();S.used=0;S.idle=-1.2};
const HUE=['','Blue','Orange','Green','Yellow','Gold','Pink','Every color','Violet','Living'],THING=['frost','paper','glitter','foil'],VERB=['Wipe the frost off','Rip the paper off','Brush the glitter off','Scratch the foil off'];
/* plain cards lie face up: a tap or a flick sends each one away. Rares hide under a cover. The best one gets the dark */
/* what is left of the pack lies face down behind the card. Face down, Pepper has her back to you */
const pile=(n,p)=>{$('pile').innerHTML=Array.from({length:Math.min(n,5)},(_,k)=>`<img src="a/back${p}.webp" alt="" style="--k:${Math.min(n,5)-1-k}">`).join('')};
const turnUp=async(me,go)=>{const b=$('pile').lastElementChild;if(calm||!b){b?.remove();return go()}SND.noise(.09,2600,.12,{to:900,q:.7});await b.animate([{transform:'perspective(900px) rotateY(0)'},{transform:'perspective(900px) rotateY(90deg) scale(1.06)'}],{duration:130,easing:'cubic-bezier(.5,0,1,.7)',fill:'forwards'}).finished.catch(()=>{});b.remove();if(me!==run)return;const s=go();cv.animate([{transform:'perspective(900px) rotateY(-90deg) scale(1.06)'},{transform:'perspective(900px) rotateY(0)'}],{duration:170,easing:'cubic-bezier(0,.4,.3,1)'});return s};
let nextCard=null;const flick=async d=>{const f=nextCard;if(!f)return;nextCard=null;SND.noise(.12,1700,.25,{to:4200,q:.8});if(!calm){const a=cv.animate([{translate:'0 0',rotate:'0deg'},{translate:`${d*115}vw -12vh`,rotate:`${d*24}deg`}],{duration:170,easing:'cubic-bezier(.5,0,.9,.6)',fill:'forwards'});await a.finished.catch(()=>{});cv.hidden=true;a.cancel()}f()};
{let s=null;cv.addEventListener('pointerdown',e=>{s=[e.clientX,e.clientY,e.timeStamp,!!nextCard]});cv.addEventListener('pointerup',e=>{if(!s||!s[3])return;const x=e.clientX-s[0],y=e.clientY-s[1],q=e.timeStamp-s[2];if(Math.hypot(x,y)<9||(q<420&&Math.hypot(x,y)>46))flick(x<-9?-1:1)})}
async function one(i){if(!up)return;const end=leave,c=S.hand[i],n=S.hand.length,me=run,lastOne=i===n-1;S.i=i;hush();big();nextCard=null;$('bg').classList.remove('win');stage('gl');if(S.hand[i+1])load(S.hand[i+1]).catch(()=>{});load(S.hand[n-1]).catch(()=>{});if(c.id==='trumpet'&&AC)getTune().catch(()=>tune=null);pile(n-i,c.p.i);const next=()=>lastOne?end():one(i+1),count=`Card ${i+1} of ${n}`;
if(lastOne&&SPECIAL(c)){cv.hidden=true;setTimeout(()=>{if(me===run)$('pile').innerHTML=''},calm?0:320);if(calm){say(c.name,c.r===9?mega(c):c.kind);if(rank(c)>7)big(c);bar(['See them all',end]);try{await show(c)}catch{}return}
stage('fx');try{await late(Promise.all([dark(),load(c),c.r===7?wears(c):0]))}catch{return me===run&&end()}if(me!==run)return;mode='night';NIGHT.start(c);loopFx();setTimeout(()=>{if(me===run&&up){$('gl').hidden=false;show(c).catch(end)}},300);const w=setInterval(()=>{if(me!==run||!up)return clearInterval(w);if(N?.done){clearInterval(w);$('fx').style.pointerEvents='none'}},60);return}
const free=()=>{say(c.name,`${c.kind}, ${count.toLowerCase()}`);cv.setAttribute('aria-label',c.name);bar([lastOne?'See them all':'Next card',()=>flick(1)],...(lastOne?[]:[['Show all',end]]));nextCard=next};
cv.hidden=true;if(i&&!calm)say(count);try{await late(load(c))}catch{return me===run&&next()}if(me!==run)return;if(!c.r||calm){await turnUp(me,()=>{free();return show(c).catch(next)});SND.ting(i);return}
onClear=()=>{SND.ting(c.r*2);SND.ting(2+c.r*3);if(!calm){burst(SC[c.p.i].bits,S.cx,S.cy,26,520,{sz:24,g:420,life:1.1,col:SC[c.p.i].cols});loopFx()}free()};await turnUp(me,async()=>{try{await show(c,1)}catch{return next()}if(me!==run)return;say(`${HUE[c.r]} ${THING[c.p.cover]}! ${c.kind}`,VERB[c.p.cover]);bar(['Do it for me',melt],['Show all',end])})}
$('x').onclick=leave;addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();leave()}});
$('snd').onclick=()=>quiet(!SND.on);
document.addEventListener('visibilitychange',()=>{if(document.hidden){hush();S.s?.set(0);AC?.suspend?.().catch(()=>{})}else AC?.resume?.().catch(()=>{})});
const quiet=on=>{SND.on=on;$('snd').setAttribute('aria-pressed',on);$('snd').setAttribute('aria-label',on?'Sound is on':'Sound is off')};
/* the pack and the back of its cards */
const laid={},once=(k,f)=>laid[k]||=f().catch(e=>{delete laid[k];throw e}),covers=async p=>{const i=p.i,b='back'+i;return(await Promise.all([once('p'+i,async()=>{const q=await pic(p.img),ar=q.width/q.height;await FX.lay('p'+i,q);q.close?.();return ar}),once(b,async()=>{const q=await pic(`a/${b}.webp`);await FX.lay(b,q);q.close?.()}),ART[i]&&once('art'+i,async()=>{await rest();await ART[i]()})]))[0]};

/* ---------- what shop.js asks for ---------- */
const ahead=new Set;const card=(p,c)=>({...c,p:PACKS[p]});let warming=0;
/* w, h: how large this page will be. It has no size of its own yet, but its two canvases can have theirs, so the tap doesn't wait for that. A wrong guess is put right when it opens */
async function warm({p,cards:l,w,h,st,sb,tx}){const me=++warming;ahead.clear();for(const c of l)ahead.add(c.id);const on=()=>me===warming&&!up;try{if(w&&h){await rest();if(!on())return;Object.assign(S,{st,sb,tx});S.cw=cardW(w,h);room();await rest();if(!on())return;const d=pace.dots('fx'),f=$('fx'),a=Math.round(w*d),b=Math.round((flat2(w,h)?h:h-72-sb)*d);if(f.width!==a||f.height!==b){f.width=a;f.height=b}}await covers(PACKS[p]);if(!on())return;for(const q of PACKS)if(q.i!==p){FX.drop('p'+q.i);delete laid['p'+q.i]}for(const c of[l[0],l[4]])if(on()&&c)await load(card(p,c));if(on()&&!calm)await dark();for(const c of l.slice(1,4))if(on())await load(card(p,c))}catch{}}
const free=()=>{up=false;warming++;run++;mode='';FX?.free();G?.getExtension('WEBGL_lose_context')?.loseContext();AC?.close?.().catch(()=>{})};
const DO={warm,open:m=>{warming++;ahead.clear();const r=document.documentElement.style;Object.assign(S,{st:m.st,sb:m.sb,tx:m.tx});r.setProperty('--sat',m.st+'px');r.setProperty('--sab',m.sb+'px');r.setProperty('--tx',m.tx);buzzes=m.buzz;quiet(!m.mute);document.documentElement.classList.toggle('night',!!m.night);begin(PACKS[m.p],m.cards.map(c=>card(m.p,c))).catch(leave)},fit:m=>{Object.assign(S,{st:m.st,sb:m.sb});const r=document.documentElement.style;r.setProperty('--sat',m.st+'px');r.setProperty('--sab',m.sb+'px');if(up)size()},stop:leave,free,hold(){moved=performance.now()}};
addEventListener('message',e=>{if(e.source===parent&&e.origin===location.origin)DO[e.data?.do]?.(e.data)});
/* a mistake in here, or a graphics chip that gives up, must not cost anybody their cards */
addEventListener('error',()=>{if(up)leave()});addEventListener('unhandledrejection',()=>{if(up)leave()});for(const c of[cv,$('fx')])c.addEventListener('webglcontextlost',e=>{e.preventDefault();if(up)leave();tell('plain')});
if(parent===window)location.replace('../');else if(!FX)tell('plain');else(async()=>{await FX.ready();await rest();if(!start())return tell('plain');await built(P);await rest();tell(init()?'ready':'plain')})().catch(()=>tell('plain'));
}

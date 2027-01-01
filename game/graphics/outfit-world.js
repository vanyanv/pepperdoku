// What the finest outfits stand in and are made of: fire, snow, petals, stars, and cloth that shimmers, for the graphics chip.
// Drawn by the opening (screens/packs/opening/), and by live() below on the card and in the wardrobe. Every outfit gets a small program of its
// own with only its own effects in it, so it is ready soon and costs little. The numbers are those of the cards thread's list.json:
// `world` is the place (0: none, she stands on flat ink), `fx` how her clothes move, `glow` the color of her light.

import { pacer } from './draw-pace.js';
import { outfitPepper, outfitPicture, outfitScene } from '../art.js';

/** Small shapes and noises. t is the time, k how the card is tilted. Most cells of a pattern are empty: those are left at once. */
export const SHAPES = `float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h2(vec2 p){float n=h1(p);return vec2(n,h1(p+n+3.1));}
vec3 hue(float x){return .55+.45*cos(6.2832*(x+vec3(0.,.33,.67)));}
float spark(vec2 p,float s){vec2 g=floor(p*s),f=fract(p*s)-.5;vec2 h=h2(g);if(h.y<.45)return 0.;f-=(h-.5)*.7;float on=pow(max(0.,sin(h.x*40.+dot(k,vec2(9.,7.))*(h.y+.4)+t*.7)),18.);if(on<.001)return 0.;float d=length(f);return on*(smoothstep(.16,0.,d)+.8*smoothstep(.45,0.,abs(f.x)+abs(f.y)*9.)+.8*smoothstep(.45,0.,abs(f.y)+abs(f.x)*9.))*step(.45,h.y);}
float flakes(vec2 p,float s,float v){p.x+=sin(p.y*3.+t*.6)*.03;p.y-=t*v;vec2 g=floor(p*s),f=fract(p*s)-.5,h=h2(g);if(h.y<.62)return 0.;f-=(h-.5)*.6;return smoothstep(.02+.09*h.x,0.,length(f))*step(.62,h.y);}
float vn(vec2 p){vec2 g=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(g),h1(g+vec2(1.,0.)),f.x),mix(h1(g+vec2(0.,1.)),h1(g+1.),f.x),f.y);}
float mots(vec2 p,float s,float v,float sw,float z){p.x+=sin(p.y*4.+t*.8)*sw;p.y+=t*v;vec2 g=floor(p*s),f=fract(p*s)-.5,h=h2(g);if(h.y<.55)return 0.;f-=(h-.5)*.6;return smoothstep(z*(.4+h.x),0.,length(f))*step(.55,h.y)*(.6+.4*sin(t*3.+h.x*40.));}
float petal(vec2 p,float s,float v){p.x+=sin(p.y*3.+t*.7)*.06+t*.03;p.y-=t*v;vec2 g=floor(p*s),f=fract(p*s)-.5,h=h2(g);if(h.y<.6)return 0.;f-=(h-.5)*.5;float a=t*(h.x+.4)*2.+h.y*6.;f=mat2(cos(a),-sin(a),sin(a),cos(a))*f;f.y*=1.8+1.2*sin(t*2.+h.x*9.);return smoothstep(.15,.11,length(f))*step(.6,h.y);}
float ring(vec2 p,float s,float v){p.x+=sin(p.y*5.+t)*.02;p.y+=t*v;vec2 g=floor(p*s),f=fract(p*s)-.5,h=h2(g);if(h.y<.62)return 0.;f-=(h-.5)*.45;float R=.1+.14*h.x,d=length(f);return (smoothstep(.03,0.,abs(d-R))*.7+smoothstep(R,0.,d)*.12+smoothstep(.06,0.,length(f+R*.4))*.9)*step(.62,h.y);}
float bolt(vec2 s,float sd,float x0){float y=s.y;float x=x0+(vn(vec2(y*7.,sd))-.5)*.22*smoothstep(0.,.25,y+.05)+(vn(vec2(y*26.,sd+9.))-.5)*.05;float d=abs(s.x-x);return (.0022/(d+.0006)+smoothstep(.09,0.,d)*.4)*smoothstep(.66,.5,y);}
float flash(float o){float x=mod(t+o,3.7);return x<.7?pow(1.-x/.7,2.)*(.55+.45*sin(x*60.)):0.;}
float gold(vec3 b){return clamp((min(b.r,b.g*1.25)-b.b)*2.2-.25,0.,1.);}
float cape(vec2 u,float x0,float x1){return smoothstep(x0,x1,abs(u.x-.5));}`;
const MORE = `float fire(vec2 s,float h){float y=max(0.,.86-s.y);if(y>h*2.19)return 0.;float n=vn(vec2(s.x*8.+sin(s.y*7.+t*1.3)*.45,s.y*4.2+t*1.9))*.6+vn(vec2(s.x*19.+sin(s.y*13.-t*2.)*.3,s.y*8.+t*3.3))*.4;float d=vn(vec2(s.x*38.,s.y*17.+t*5.));return clamp((n-.5)*2.5+(d-.5)*.55+.66-y/h,0.,1.);}
float fl(float f){return smoothstep(.03,.2,f);}
vec3 heat(float f){return f<.45?mix(vec3(.62,.04,.01),vec3(1.,.36,.03),f/.45):mix(vec3(1.,.36,.03),vec3(1.,.93,.5),(f-.45)/.4);}
float fan(vec2 e,float n,float v){float a=atan(e.y,e.x);return pow(.5+.5*sin(a*n+t*v),5.);}
float cone(vec2 s,vec2 o,float a,float w){vec2 e=s-o;float d=atan(e.x,abs(e.y))-a;return smoothstep(w,0.,abs(d))*smoothstep(1.15,.1,length(e));}
float wing(vec2 s,float n,float v){vec2 g=vec2(s.x*n,s.y*n+t*v*n);vec2 i=floor(g),p=fract(g)-.5;float h=h1(i+3.);if(h<.6)return 0.;p+=vec2(sin(t*.9+h*20.),cos(t*.7+h*31.))*.2;p.x=abs(p.x)/(.3+.7*abs(sin(t*7.+h*9.)));float d=min(length((p-vec2(.09,-.05))*vec2(1.,1.3))-.085,length(p-vec2(.07,.06))-.055);return smoothstep(.02,-.02,d)*step(.6,h);}
float bat(vec2 s,float y,float v,float z){vec2 p=s-vec2(mod(t*v+z,1.5)-.35,y+sin(t*1.3+z*7.)*.03);p/=.06;p.x=abs(p.x);float f=sin(t*9.+z*5.)*.35;float w=smoothstep(.12,.0,abs(p.y+p.x*f)-.32*(1.-p.x)*step(p.x,1.)*(.7+.3*abs(sin(p.x*9.))))*step(p.x,1.);return max(w,smoothstep(.3,.2,length(p)));}`;
/** The place, around her: b is the painting, o light on top of it. */
const PLACE = {
  1: `float f=fire(s+vec2(0.),1.05*(.62+abs(u.x-.5)*1.5));b=mix(b,heat(f),fl(f)*.95);o=vec3(1.,.55,.15)*(mots(s,9.,.25,.06,.1)+mots(s+3.,16.,.35,.06,.12))*1.6;`,
  2: `b*=1.+.35*vn(s*6.+vec2(t*.2,t*.1));o=vec3(.7,.92,1.)*(vn(vec2(s.x*3.-t*.25,s.y*8.))*smoothstep(.45,1.,u.y)*.75+cone(s,vec2(.42,.1),sin(t*.4)*.12,.2)*.4+spark(s,14.)*1.3)+flakes(s,8.,.08);`,
  3: `float w=wing(s,5.,.05),w2=wing(s+4.,8.,.08);vec3 c1=hue(h1(floor(vec2(s.x*5.,s.y*5.+t*.25)))*.35+.5+t*.03)*.6+.5;b=mix(b,c1,w);b=mix(b,vec3(1.,.8,.95),w2*.8);o=vec3(1.,.8,1.)*mots(s,11.,.05,.09,.08)*1.3;`,
  4: `o=vec3(1.,.85,.5)*(cone(s,vec2(.0,-.1),.65+sin(t*.35)*.1,.14)+cone(s,vec2(.1,-.15),.42+sin(t*.27+1.)*.1,.1))*.75+vec3(1.,.9,.6)*(mots(s,10.,.03,.05,.07)+spark(s,13.))*1.2;`,
  5: `float ca=pow(.5+.5*sin(s.x*22.+3.*vn(s*6.+t*.4)+t),3.)*pow(.5+.5*sin(s.y*19.-t*.8+4.*vn(s*5.-t*.3)),2.);b+=vec3(.4,1.,.95)*ca*.35;o=vec3(.8,1.,1.)*(ring(s,5.,.14)+ring(s+5.,9.,.2)+ring(s+9.,14.,.26)*.7)*.9+vec3(.5,1.,.95)*(cone(s,vec2(.3,-.15),sin(t*.3)*.25,.1)+cone(s,vec2(.55,-.15),sin(t*.23+2.)*.25,.08))*.35;`,
  6: `float f=fire(s,.8*(.4+abs(u.x-.5)*1.7));b=mix(b,heat(f),fl(f)*.85);b=mix(b,vec3(1.,.2,.12),max(petal(s,5.,.14),petal(s+7.,8.,.2)));o=vec3(1.,.4,.1)*mots(s,12.,.2,.05,.09);`,
  7: `o=vec3(.85,.95,1.)*(fan(e,14.,.25)*smoothstep(.5,.1,l)*.25+spark(s,11.)*1.6+spark(s+2.,19.)*1.3)+flakes(s,6.,.09)+flakes(s+3.,10.,.06);`,
  8: `o=vec3(1.,.93,.75)*(cone(s,vec2(.08,-.08),.38+sin(t*.8)*.24,.11)+cone(s,vec2(.67,-.08),-.38+sin(t*.8+1.6)*.24,.11))*.75+vec3(1.,.9,.7)*mots(s,10.,.03,.03,.05);b=mix(b,vec3(.95,.05,.15),max(petal(s,5.,.12),petal(s+7.,8.,.17)));`,
  9: `vec2 e2=s-vec2(.375,.3);o=vec3(1.,.72,.25)*fan(e2,12.,.35)*smoothstep(.75,.1,length(e2))*.5;float sa2=vn(vec2(s.x*4.-t*1.5,s.y*16.))*vn(vec2(s.x*12.-t*2.6,s.y*30.));b=mix(b,vec3(1.,.82,.48),smoothstep(.45,1.,u.y)*sa2*1.3);o+=vec3(1.,.9,.5)*spark(s,13.);`,
  10: `float sm=vn(vec2(s.x*4.+t*.25,s.y*6.))*smoothstep(.35,1.,u.y);b=mix(b,vec3(.5,.25,.95),sm*.75);float ba=max(max(bat(s,.12,.16,0.),bat(s,.26,-.13,.7)),bat(s,.06,.2,1.1));b=mix(b,vec3(.05,.02,.12),ba);o=vec3(.9,.7,1.)*(spark(s,12.)+mots(s,9.,.07,.06,.08))*1.3;`,
  11: `o=vec3(.75,.88,1.)*(cone(s,vec2(.1,1.05),.25+sin(t*.6)*.3,.09)+cone(s,vec2(.68,1.05),-.3+sin(t*.5+2.)*.3,.09))*.7;float r1=mod(t*.6,1.);for(int i=0;i<2;i++){float z=fract(t*.45+float(i)*.5),y=floor(t*.45+float(i)*.5);vec2 c2=vec2(.12+.5*h1(vec2(y,float(i))),.12+.2*h1(vec2(float(i)+3.,y)));vec2 p=s-c2;float an=floor(atan(p.y,p.x)*3.5);o+=(hue(h1(vec2(y,2.)))*.6+.5)*smoothstep(.02,0.,abs(length(p)-z*.2))*(1.-z)*(.4+h1(vec2(an,y)))*smoothstep(.45,.1,abs(fract(atan(p.y,p.x)*3.5)-.5))*2.;}`,
  12: `o=vec3(.85,.93,1.)*(spark(s,9.)*1.5+spark(s+2.,16.)*1.4+spark(s+5.,26.));for(int i=0;i<2;i++){float x=mod(t*.8+float(i)*1.7,3.6);vec2 p=s-vec2(.85-x*1.1,.02+float(i)*.22+x*.35);vec2 d=normalize(vec2(1.1,-.35));float al=dot(p,d);o+=vec3(.7,.9,1.)*smoothstep(.006,0.,abs(dot(p,vec2(-d.y,d.x))))*smoothstep(.3,0.,al)*step(0.,al)*1.4;}`,
  13: `b=mix(b,vec3(1.,.68,.8),max(max(petal(s,4.,.09),petal(s+7.,7.,.13)),petal(s+3.,10.,.16)));o=vec3(1.,.9,.7)*cone(s,vec2(.0,-.1),.6+sin(t*.3)*.08,.16)*.4;`,
  14: `vec2 p=s-vec2(.5,.08);float an=atan(p.y,p.x)*7.+t*.5,ra=log(length(p)+.05)*7.;vec2 g=vec2(an,ra);float h=h1(floor(g));o=(hue(h+t*.1)*.8+.2)*smoothstep(.42,.12,length(fract(g)-.5))*step(.45,h)*(.4+.4*sin(t*2.+h*30.))*.8;o+=hue(t*.12)*(cone(s,vec2(.5,.02),-.35+sin(t*.7)*.5,.07)+cone(s,vec2(.5,.02),.1+sin(t*.9+2.)*.5,.06))*.55;vec2 g2=floor((s+vec2(sin(t+s.y*5.)*.02,-t*.12))*14.);b=mix(b,hue(h1(g2))*.7+.35,max(petal(s,6.,.12),petal(s+4.,9.,.17)));`,
  15: `float bz=sin(t*29.)*sin(t*2.3)>.8?.55:1.;b*=bz*(1.05+.1*sin(t*2.));float st=vn(vec2(s.x*6.+sin(s.y*6.+t)*.5,s.y*4.+t*.8))*vn(vec2(s.x*13.,s.y*8.+t*1.3));o=vec3(1.,.95,.88)*pow(st,1.3)*1.1*smoothstep(1.05,.3,u.y);float f=fire(vec2(s.x,s.y+.02),.45*smoothstep(.5,.0,u.x));b=mix(b,heat(f),fl(f)*.85);o+=vec3(1.,.8,.4)*mots(s,10.,.12,.05,.08);`,
  16: `float an=atan(e.y,e.x),sp=pow(.5+.5*sin(an*3.-log(l+.02)*6.+t*1.1),3.);b+=(hue(l*1.6+an*.16-t*.1)*.6+.2)*sp*smoothstep(.5,.15,l)*.75;o=vec3(1.)*(spark(s,10.)*1.7+spark(s+2.,17.)*1.6+spark(s+4.,27.)*1.2)+vec3(.8,.6,1.)*mots(s,9.,.05,.09,.07);`,
  17: `o=vec3(1.,.85,.55)*(cone(s,vec2(.3,-.12),.1+sin(t*.3)*.15,.12)*.5+mots(s,10.,.05,.05,.07)*1.3);b=mix(b,vec3(.85,.15,.15),petal(s,5.,.1));`,
  18: `vec2 g=vec2(s.x*7.,s.y*7.-t*.5);vec2 i=floor(g),p=fract(g)-.5;float h=h1(i);p+=vec2(sin(t+h*20.)*.2,0.);p.x/=.45+.55*abs(cos(t*2.+h*12.));float j=smoothstep(.12,.09,abs(p.x)+abs(p.y))*step(.68,h);b=mix(b,hue(h*7.)*.75+.35+.4*step(p.x,0.),j);o=vec3(1.,.88,.55)*(cone(s,vec2(.375,-.15),sin(t*.4)*.15,.2)*.5+spark(s,13.)*1.3);`,
  19: `vec2 p=s-vec2(.375,.4);float q3=length(p);o=vec3(1.,.8,.35)*(fan(p,10.,.4)*.75+fan(p,17.,-.3)*.4)*smoothstep(.75,.05,q3)+vec3(1.,.9,.6)*(smoothstep(.02,0.,abs(q3-fract(t*.25)*.6))*(1.-fract(t*.25))*.5+mots(s,9.,.06,.05,.09));b*=.86;`,
  20: `float w=pow(.5+.5*sin((u.x*.8+u.y)*8.-t*1.2),5.);o=hue(u.x*1.1+u.y*.6+t*.08)*(w*.5+fan(e,9.,.3)*.22)+vec3(1.)*(spark(s,9.)*1.8+spark(s+3.,16.)*1.6);`,
  21: `float f=fire(s,.95*(.5+abs(u.x-.5)*1.6));b=mix(b,mix(vec3(.3,.02,.75),vec3(.9,.5,1.),smoothstep(.2,1.,f)),fl(f)*.85);float f1=flash(0.),f2=flash(1.6);b*=1.+(f1+f2)*.7;o=vec3(.8,.6,1.)*(bolt(s,floor(t/3.7)+4.,.12)*f1+bolt(s,floor((t+1.6)/3.7)+17.,.6)*f2)+vec3(.75,.35,1.)*mots(s,11.,.18,.06,.1)*1.3;`,
  22: `vec2 p=s-vec2(.375,.42);float a=atan(p.y,p.x)*9.,q3=length(p),h=h1(vec2(floor(a),4.));o=mix(vec3(.15,.6,1.),vec3(.85,.35,1.),step(.7,h1(vec2(floor(a),8.))))*smoothstep(.5,.1,abs(fract(a)-.5))*smoothstep(.2,0.,abs(fract(h*7.+t*(1.1+h))-q3*1.4))*step(.25,h)*smoothstep(.05,.2,q3)*1.5;`,
  23: `vec3 go=vec3(1.,.78,.2);b=mix(b,go*(1.+.3*sin(t*3.+s.x*30.)),max(petal(s,4.,.09),max(petal(s+7.,7.,.13),petal(s+3.,10.,.16))));o=vec3(1.,.85,.5)*(cone(s,vec2(.5,-.12),-.2+sin(t*.35)*.15,.16)*.55+spark(s,12.)*1.2);`,
  24: `float a=vn(vec2(s.x*5.+t*.15,t*.12))*.5+vn(vec2(s.x*13.-t*.2,3.))*.3,cu=pow(.5+.5*sin(s.x*26.+a*12.+t*.6),2.)*smoothstep(0.,.18,u.y-a*.2)*smoothstep(.62,.05,u.y);o=mix(vec3(.15,1.,.6),vec3(.75,.35,1.),clamp(1.-u.y*2.2+a*.4,0.,1.))*cu*1.1+vec3(1.)*(spark(s,11.)*1.6+spark(s+3.,20.))+flakes(s,8.,.07)*.9;`,
};
/** How the painting itself moves. */
const BEND = {
  1: `return u+vec2(sin(u.y*40.+t*5.),0.)*.0035*u.y;`,
  5: `return u+vec2(sin(u.y*14.+t*1.3),cos(u.x*11.+t))*.006;`,
  16: `float l=length(e),a=1.-smoothstep(.2,.42,l);float q2=sin(t*.35)*1.1*a;e=mat2(cos(q2),-sin(q2),sin(q2),cos(q2))*e;return e/vec2(.75,1.)+vec2(.5,.47);`,
  17: `return u+vec2(sin(u.x*20.+t*2.2)*.006,0.)*smoothstep(.55,.2,u.y);`,
};
/** What drifts by in front of her. */
const NEAR = {
  1: `float f=fire(vec2(s.x+3.,s.y),.2*(.5+abs(u.x-.5)*1.6));return vec4(heat(f),1.)*fl(f)*.85;`,
  2: `float f=min(1.,flakes(s+7.,5.,.13))*(.3+.7*fc2);return vec4(f)*.9;`,
  3: `if(fc2==0.)return vec4(0.);float w=wing(s+9.,5.5,.07)*fc2;return vec4(hue(t*.05+u.y*.4+.5)*.6+.45,1.)*w*.9;`,
  4: `float f=min(1.,mots(s+5.,5.,.05,.05,.05)*1.5);return vec4(1.,.85,.45,1.)*f*.8;`,
  5: `if(fc2==0.)return vec4(0.);float f=min(1.,ring(s+2.,5.5,.2))*fc2;return vec4(.8,1.,1.,1.)*f*.75;`,
  6: `float f=fire(s+vec2(3.,0.),.13);return vec4(heat(f),1.)*fl(f)*.7;`,
  7: `float f=min(1.,flakes(s+7.,5.,.13))*(.3+.7*fc2);return vec4(f)*.9;`,
  8: `if(fc2==0.)return vec4(0.);float f=petal(s+2.,6.5,.17)*fc2;return vec4(vec3(.9,.1,.14),1.)*f*.9;`,
  9: `float f=min(1.,mots(s+5.,5.,.05,.05,.05)*1.5);return vec4(1.,.85,.45,1.)*f*.8;`,
  10: `float f=bat(s*.55,.42,.1,.4);return vec4(.05,.02,.12,1.)*f;`,
  13: `if(fc2==0.)return vec4(0.);float f=petal(s+2.,6.5,.17)*fc2;return vec4(vec3(1.,.72,.84),1.)*f*.9;`,
  14: `if(fc2==0.)return vec4(0.);float f=petal(s+2.,8.,.18)*fc2;return vec4(hue(h1(floor(s*4.)))*.7+.35,1.)*f*.9;`,
  15: `if(u.x<.4){float f=fire(s+vec2(3.,0.),.13);return vec4(heat(f),1.)*fl(f)*.7;}`,
  17: `if(fc2==0.)return vec4(0.);float f=petal(s+2.,6.5,.17)*fc2;return vec4(vec3(.9,.1,.14),1.)*f*.9;`,
  18: `if(fc2==0.)return vec4(0.);float f=petal(s+2.,8.,.18)*fc2;return vec4(hue(h1(floor(s*4.)))*.7+.35,1.)*f*.9;`,
  19: `float f=min(1.,mots(s+5.,5.,.05,.05,.05)*1.5);return vec4(1.,.85,.45,1.)*f*.8;`,
  21: `float f=fire(s+vec2(3.,0.),.2*(.5+abs(u.x-.5)*1.6));return vec4(mix(vec3(.4,.05,.9),vec3(.9,.6,1.),f),1.)*fl(f)*.75;`,
  23: `if(fc2==0.)return vec4(0.);float f=petal(s+2.,6.5,.17)*fc2;return vec4(vec3(1.,.8,.25),1.)*f*.9;`,
  24: `float f=min(1.,flakes(s+7.,5.,.13))*(.3+.7*fc2);return vec4(f)*.9;`,
};
/** How her clothes move. */
const SWAY = {
  41: `u.x+=sin(u.y*24.-t*5.)*.006*lo*cape(u,.08,.3);u.y+=sin(u.x*20.+t*4.)*.004*cape(u,.12,.35);`,
  42: `u.x+=sin(u.y*13.-t*3.2)*.009*cape(u,.12,.4)*smoothstep(.35,.8,u.y);`,
  43: `float w=smoothstep(.1,.4,abs(v.x))*smoothstep(1.,.6,u.y);u.x=.5+v.x*(1.+.16*w*pow(.5+.5*sin(t*4.2),1.5));u.y+=.012*sin(t*4.2)*w;`,
  44: `u.x+=sin(u.y*11.-t*2.)*.004*lo;`,
  45: `u.x+=sin(u.y*9.-t*1.6)*.007*lo;`,
  46: `u.x+=sin(u.y*11.-t*2.)*.004*lo;`,
  47: `float a=sin(t*.6)*.06;v.x*=.75;v=mat2(cos(a),-sin(a),sin(a),cos(a))*v;v.x/=.75;u=v+.5+vec2(cos(t*.5)*.01,sin(t*.8)*.02);`,
  48: `u.x+=sin(u.y*13.-t*3.2)*.009*cape(u,.12,.4)*smoothstep(.35,.8,u.y);u.y+=sin(t*1.3)*.012;`,
  49: `u.x+=sin(u.y*11.-t*2.)*.004*lo;`,
  50: `u.x+=sin(u.y*11.-t*2.)*.004*lo;`,
  51: `u.x+=sin(u.y*13.-t*3.2)*.009*cape(u,.12,.4)*smoothstep(.35,.8,u.y);`,
  52: `u.x+=sin(u.y*11.-t*2.)*.004*lo;`,
  54: `u.x+=sin(u.y*13.-t*3.2)*.009*cape(u,.12,.4)*smoothstep(.35,.8,u.y);`,
};
/** How her clothes shimmer. */
const CLOTH = {
  41: `float ho=clamp((b.r-b.b)*1.5-.3,0.,1.);b*=1.+ho*(.6*vn(vec2(u.x*15.,u.y*15.+t*2.8))+.2*sin(t*4.+u.y*11.)-.18);`,
  42: `b+=(vec3(.55,.3,.9)*vn(s*7.+vec2(t*.16,-t*.1))*.45+vec3(1.)*(spark(s+t*.012,24.)+spark(s*1.4-t*.01,30.))*1.5)*bl*f.a;`,
  43: `float w=smoothstep(.1,.25,abs(u.x-.5));b+=hue(u.x*1.5+u.y+t*.22)*sa*w*.26*(.5+.5*sin(t*4.2))*f.a;`,
  44: `float w=pow(.5+.5*sin((u.x+u.y)*13.-t*2.2),8.);b+=vec3(.8,.95,1.)*(w*.45*clamp((b.b-b.r)*3.+.15,0.,1.)+spark(s,26.)*sa*1.6)*f.a;`,
  45: `vec2 g=s*30.;g.x+=mod(floor(g.y),2.)*.5;float n=h1(floor(g));b+=hue(n*.5+u.y*1.3-t*.25)*sa*.32*(.4+.6*sin(t*2.+n*12.))*f.a;`,
  46: `float w=pow(.5+.5*sin((u.x+u.y)*13.-t*2.2),8.);b+=vec3(.8,.95,1.)*(w*.45*clamp((b.b-b.r)*3.+.15,0.,1.)+spark(s,26.)*sa*1.6)*f.a;`,
  47: `float gd=gold(b),w=pow(.5+.5*sin((u.x*.9+u.y*.6)*11.-t*2.2+k.x*3.),6.);b+=(vec3(1.,.9,.6)*gd*w*.9+vec3(1.)*spark(s,24.)*gd*1.2+vec3(1.)*w*sa*.3)*f.a;`,
  48: `b+=vec3(.7,.4,1.)*bl*(.25+.25*sin(t*2.+u.y*8.))*f.a+vec3(1.,.95,.7)*spark(s,24.)*bl*f.a;`,
  49: `float gd=gold(b),w=pow(.5+.5*sin((u.x*.9+u.y*.6)*11.-t*2.2+k.x*3.),6.);b+=(vec3(1.,.9,.6)*gd*w*.9+vec3(1.)*spark(s,24.)*gd*1.2+vec3(1.)*w*sa*.08)*f.a;`,
  50: `float gd=gold(b),w=pow(.5+.5*sin((u.x*.9+u.y*.6)*11.-t*2.2+k.x*3.),6.);b+=(vec3(1.,.9,.6)*gd*w*.9+vec3(1.)*spark(s,24.)*gd*1.2+vec3(1.)*w*sa*.08)*f.a;`,
  51: `float gd=gold(b),w=pow(.5+.5*sin((u.x*.9+u.y*.6)*11.-t*2.2+k.x*3.),6.);b+=(vec3(1.,.9,.6)*gd*w*.9+vec3(1.)*spark(s,24.)*gd*1.2+vec3(1.)*w*sa*.3)*f.a;`,
  52: `float gd=gold(b),w=pow(.5+.5*sin((u.x*.9+u.y*.6)*11.-t*2.2+k.x*3.),6.);b+=(vec3(1.,.9,.6)*gd*w*.9+vec3(1.)*spark(s,24.)*gd*1.2+vec3(1.)*w*sa*.08)*f.a;`,
  54: `vec2 g=floor(s*21.);float n=h1(g);b*=1.+sa*(1.1*pow(.5+.5*sin(t*1.7+n*6.28),5.)-.12);b+=vec3(1.)*spark(s,26.)*sa*1.5*f.a;`,
  55: `b+=vec3(.2,.7,1.)*bl*pow(.5+.5*sin(u.y*17.-t*7.),4.)*1.2*f.a;`,
};
/** The gleam that runs over her clothes, one of four. */
const GLEAM = [
    `g2=pow(.5+.5*sin(length(u-vec2(.5,.55))*24.-t*2.6),6.);`,
    `g2=pow(.5+.5*sin((u.x*.9+u.y*.7)*12.-t*2.4+k.x*4.),7.);`,
    `vec2 g3=s*26.;g3.x+=mod(floor(g3.y),2.)*.5;g2=pow(.5+.5*sin(h1(floor(g3))*20.+t*2.6+k.x*6.),6.)*smoothstep(.5,.2,length(fract(g3)-.5));`,
    `g2=pow(.5+.5*sin(u.y*17.-t*2.8+sin(u.x*9.)*1.3),7.);`,
  ],
  GLEAMS = `float cl=smoothstep(.36,.46,u.y),lm=max(b.r,max(b.g,b.b));b+=(gc*.7+.3)*g2*cl*smoothstep(.2,.55,lm)*.34*f.a+vec3(1.)*spark(s,22.)*cl*smoothstep(.3,.6,lm)*.9*f.a;`;

const vec = v => `vec3(${v.map(x => (+x).toFixed(3)).join(',')})`;
/** The functions for one outfit: sway(u), cloth(u, f), and in a place also bend(u), place(u, b) and near(u). u: 0 to 1 over her picture or the painting. Without `place` only the first two: less to build. gc is the color of her light. */
export const outfit = ({ world: w = 0, fx = 0, glow }, place = true) => `${w && place ? MORE : ''}
const vec3 gc=${vec(glow || [1, 0.8, 0.4])};
vec2 sway(vec2 u){vec2 v=u-.5;float lo=smoothstep(.45,.9,u.y);${SWAY[fx] || ''}return u;}
vec3 cloth(vec2 u,vec4 f){vec3 b=f.rgb;${
  fx > 40
    ? `vec2 s=u*vec2(.75,1.);float bl=clamp((b.b-b.g*.9-.03)*3.5,0.,1.),sa=clamp((max(b.r,max(b.g,b.b))-min(b.r,min(b.g,b.b)))*2.4-.35,0.,1.);
{${CLOTH[fx] || ''}}${w ? `{float g2;${GLEAM[w % 4]}${GLEAMS}}` : ''}`
    : ''
}return min(b,vec3(f.a));}
${
  w && place
    ? `vec2 bend(vec2 u){vec2 e=(u-vec2(.5,.47))*vec2(.75,1.);${BEND[w] || ''}return u;}
vec3 place(vec2 u,vec3 b){vec2 s=u*vec2(.75,1.);vec2 e=s-vec2(.375,.45);float l=length(e);vec3 o=vec3(0.);${PLACE[w]}return b+o;}
vec4 near(vec2 u){vec2 s=u*vec2(.75,1.);float fc2=smoothstep(.24,.33,length((u-vec2(.5,.4))*vec2(.75,1.)));${NEAR[w] || ''}return vec4(0.);}`
    : ''
}`;
/** Where her picture art/cards/large/o_<id>-f.webp has the point u of the space the effects were made in. */
export const HER = 'vec4 her(vec2 u){return texture2D(F,(u-.5)*1.22+vec2(.5,.5956));}';
/** The light around her, for legendary and better. o: how rare, 3 to 5 (2: a trace). Her outline, made soft, is in V: see light(). */
export const AURA = o =>
  o < 2
    ? ''
    : `float aura(vec2 u,float a){return a<1.?pow(texture2D(V,(u+.1)/1.2).a,1.25)*(1.-a)*(.95+.3*sin(t*1.9)):0.;}
vec3 halo(vec2 u){return ${o > 3 ? `mix(gc,hue(u.x*.8+u.y*.6-t*.16)*.7+.35,${o > 4 ? '.55' : '.28'})` : 'gc'};}`;
/** Her outline made soft takes 14 looks at her picture for every dot. It never changes, so it is made once, small, and kept as a picture.
 *  lamp(g) starts building the program for it, light(g, F, at) makes the picture. at: where F has the point u, as in HER: u * at.xy + at.zw. */
const lamps = new WeakMap(),
  LAMP = `precision highp float;varying vec2 q;uniform sampler2D F;uniform vec4 h;void main(){vec2 u=q*1.2-.1;float g=0.;for(int i=0;i<7;i++){float n=float(i)*.8976;vec2 o=vec2(cos(n),sin(n));g+=texture2D(F,(u+o*.026)*h.xy+h.zw).a+texture2D(F,(u+o*.06)*h.xy+h.zw).a*.7;}gl_FragColor=vec4(g/11.9);}`;
const link = (g, vs, fs) => {
  const P = g.createProgram();
  for (const [type, s] of [
    [g.VERTEX_SHADER, vs],
    [g.FRAGMENT_SHADER, fs],
  ]) {
    const o = g.createShader(type);
    g.shaderSource(o, s);
    g.compileShader(o);
    g.attachShader(P, o);
    g.deleteShader(o);
  }
  g.bindAttribLocation(P, 0, 'p');
  g.linkProgram(P);
  return P;
};
export const lamp = g => {
  let P = lamps.get(g);
  if (!P)
    lamps.set(
      g,
      (P = link(g, 'attribute vec2 p;varying vec2 q;void main(){q=p*.5+.5;gl_Position=vec4(p,0,1);}', LAMP)),
    );
  return P;
};
export function light(g, F, at = [1.22, 1.22, -0.11, -0.0144]) {
  const P = lamp(g),
    x = g.createTexture(),
    b = g.createFramebuffer(),
    W = 384,
    H = 512;
  g.activeTexture(g.TEXTURE3);
  g.bindTexture(g.TEXTURE_2D, x);
  smooth(g);
  g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, W, H, 0, g.RGBA, g.UNSIGNED_BYTE, null);
  g.bindFramebuffer(g.FRAMEBUFFER, b);
  g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, x, 0);
  g.bindTexture(g.TEXTURE_2D, F);
  g.useProgram(P);
  g.uniform1i(g.getUniformLocation(P, 'F'), 3);
  g.uniform4fv(g.getUniformLocation(P, 'h'), at);
  g.viewport(0, 0, W, H);
  g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
  g.bindFramebuffer(g.FRAMEBUFFER, null);
  g.deleteFramebuffer(b);
  g.viewport(0, 0, g.canvas.width, g.canvas.height);
  return x;
}
const smooth = g => {
  for (const [a, b] of [
    [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE],
    [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE],
    [g.TEXTURE_MIN_FILTER, g.LINEAR],
    [g.TEXTURE_MAG_FILTER, g.LINEAR],
  ])
    g.texParameteri(g.TEXTURE_2D, a, b);
};
export const VS =
  'attribute vec2 p;varying vec2 cc0;void main(){cc0=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0,1);}';

/* ---------- one living picture on the page: on a card, or on what she wears in the wardrobe ---------- */
// There is never more than one, and it gives the graphics memory back soon after the last one. What it covers is complete without it,
// so whenever it can't be drawn, or shouldn't move, nobody misses anything.
const HEAD = 'precision highp float;varying vec2 cc0;uniform sampler2D B,F,V;uniform vec2 k;uniform float t;';
/** On a card. The canvas is 1.24 x 1.18 frames large. p: 0 to 1 over the frame. She may step out of it on three sides. */
const CARD = (t, o) => `${HEAD}${SHAPES}${HER}${outfit(t)}${AURA(o)}
void main(){vec2 p=cc0*vec2(1.24,1.18)-vec2(.12,.14),a=p*.87+vec2(.065,0.),uf=((a-.5)/.93+vec2(0.,.04))*.8+.5-k*vec2(.03,.026);float in_=step(0.,p.x)*step(p.x,1.)*step(0.,p.y)*step(p.y,1.);
uf=sway(uf);vec4 f=her(uf)*step(p.y,1.);if(f.a>0.)f.rgb=cloth(uf,f);vec3 au=vec3(0.);${o > 1 ? 'float ag=aura(uf,f.a);vec2 q=min(cc0,1.-cc0);ag*=smoothstep(0.,.07,min(q.x,q.y))*step(p.y,1.);au=halo(uf)*ag;' : 'float ag=0.;'}
if(in_<.5){gl_FragColor=f+vec4(au,ag*.75)*.8;return;}
vec3 b=vec3(0.);if(f.a<.999){vec2 ub=clamp(a+k*vec2(.026,.022),0.,1.);b=place(ub,texture2D(B,bend(ub)).rgb);float sh=her(uf+vec2(-.012,-.02)-k*.02).a*(1.-f.a);b*=1.-.42*sh;b+=.6*spark(p*vec2(.75,1.),16.)*(1.-f.a);
${o > 3 ? 'b+=au/max(ag,.001)*(pow(.5+.5*sin(atan(uf.y-.6,(uf.x-.5)*.75)*9.+t*.5),4.)*.16+mots(uf*vec2(.75,1.),11.,.07,.05,.07)*.9)*.35*(1.-f.a);' : ''}}
b=1.-(1.-clamp(b,0.,1.))*(1.-clamp(au*1.15,0.,1.));b=b*(1.-f.a)+f.rgb;vec4 n=near(a-k*.05);b=b*(1.-n.a)+n.rgb;gl_FragColor=vec4(clamp(b,0.,1.),1.);}`;
/** In the wardrobe: only light on top of her picture. The poster behind her keeps its ink. */
const POSTER = (
  t,
  o,
) => `${HEAD}${SHAPES}vec4 her(vec2 u){return texture2D(F,(u*vec2(1000.,1333.)-vec2(56.,-4.))/vec2(918.,1154.));}${outfit(t, false)}${AURA(o)}
void main(){vec2 u=(cc0*vec2(918.,1154.)+vec2(56.,-4.))/vec2(1000.,1333.);vec4 f=her(u);vec3 c=f.a>0.?max(cloth(u,f)-f.rgb,0.):vec3(0.);float e=smoothstep(0.,.06,min(min(cc0.x,1.-cc0.x),min(cc0.y,1.-cc0.y)));
vec2 y0=(cc0*vec2(500.,629.)-vec2(200.,236.))/vec2(46.,38.),y1=(cc0*vec2(500.,629.)-vec2(286.,242.))/vec2(48.,38.);c*=smoothstep(.75,1.,min(dot(y0,y0),dot(y1,y1))); // not on her eyes: they move, and they are no gold (living-pepper.js)
vec4 r=vec4(c,0.);${o > 1 ? 'float ag=aura(u,f.a)*e;r+=vec4(halo(u)*ag,ag*.75)*.8;' : ''}${o > 3 ? 'float m=f.a<1.?mots(u*vec2(.75,1.),11.,.07,.05,.07)*(1.-f.a)*e:0.;r+=vec4((halo(u)*.5+.5)*m,m);' : ''}
gl_FragColor=min(r,1.);}`;

const less = matchMedia('(prefers-reduced-motion:reduce)'),
  calm = {
    get matches() {
      return less.matches || document.documentElement.classList.contains('calm');
    },
  }; // the class is set by calmer() in screens.js
let G = null,
  cv = null,
  dead = false,
  now = null,
  resting = 0,
  stay = null,
  aim = [],
  line = 0,
  rush = '';
const made = new Map(),
  pics = new Map();
const key = (t, card) => (card ? 'c' : 'p') + t.id;
const off = () => calm.matches || navigator.connection?.saveData || dead;
function chip() {
  if (G) return true;
  if (dead) return false;
  cv = document.createElement('canvas');
  cv.className = 'living';
  cv.setAttribute('aria-hidden', 'true');
  G = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!G) {
    dead = true;
    return false;
  }
  const mine = G;
  cv.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    if (G === mine) {
      G = null;
      made.clear();
      pics.clear();
      now?.stop();
    }
  });
  G.bindBuffer(G.ARRAY_BUFFER, G.createBuffer());
  G.bufferData(G.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), G.STATIC_DRAW);
  G.enableVertexAttribArray(0);
  G.vertexAttribPointer(0, 2, G.FLOAT, false, 0, 0);
  return true;
}
/** Gives everything back, unless something moves or a page that asked for it (see ready) is still there. */
function empty() {
  if (now) return;
  if (stay?.()) {
    resting = setTimeout(empty, 6000);
    return;
  }
  stay = null;
  aim = [];
  line++;
  const g = G;
  G = null;
  made.clear();
  pics.clear();
  hand?.terminate();
  hand = null;
  for (const f of waiting.values()) f(null);
  waiting.clear();
  if (g) {
    cv.width = cv.height = 1;
    g.getExtension('WEBGL_lose_context')?.loseContext();
    cv = null;
  }
}
const later = () => {
  clearTimeout(resting);
  resting = setTimeout(empty, 6000);
};
const nap = ms => new Promise(r => setTimeout(r, ms));
/** Waits for a moment when the page has nothing to do: getting ready for what may come must not get in the way of a finger. */
const rest = () =>
  new Promise(r => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 400 }) : setTimeout(r, 30)));
/** For what somebody waits for: the start of the next frame, after it was drawn. A hidden page has no frames. */
const frame = () =>
  new Promise(r => {
    const t = setTimeout(r, 60);
    requestAnimationFrame(() =>
      setTimeout(() => {
        clearTimeout(t);
        r();
      }),
    );
  });
/** Waits until a program is built, next to the page, not in its way. quick(): is somebody waiting for it? */
const built = async (g, P, quick) => {
  const x = g.getExtension('KHR_parallel_shader_compile'),
    from = performance.now();
  if (!x) while (G === g && performance.now() - from < (quick() ? 120 : 400)) await nap(20); // nobody can say when it is done, and asking too early would hold up the page
  for (let i = 0; x && i < 600 && G === g && !g.getProgramParameter(P, x.COMPLETION_STATUS_KHR); i++)
    await nap(quick() ? 6 : 25);
  if (G !== g) throw Error('gone');
};
/** The program of that name, built once. Gives a promise, the same one to everybody who asks. */
const program = (id, code) => {
  let m = made.get(id);
  if (m) {
    made.delete(id);
    made.set(id, m);
    return m;
  }
  const g = G,
    quick = () => rush === id;
  let P;
  m = (async () => {
    P = link(g, VS, code());
    await built(g, P, quick);
    if (!quick()) {
      await rest();
      if (G !== g) throw Error('gone');
    }
    if (!g.getProgramParameter(P, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(P) || 'no program');
    g.useProgram(P);
    const m = { P, k: g.getUniformLocation(P, 'k'), t: g.getUniformLocation(P, 't') };
    for (const [i, n] of ['B', 'F', 'V'].entries()) g.uniform1i(g.getUniformLocation(P, n), i);
    return m;
  })();
  made.set(id, m);
  m.catch(() => {
    if (made.get(id) === m) made.delete(id);
  });
  if (made.size > 40) {
    const [old, q] = made.entries().next().value;
    made.delete(old);
    q.then(
      q => {
        if (G === g) g.deleteProgram(q.P);
      },
      () => {},
    );
  }
  return m; // all outfits in the wardrobe, and the last few cards
};
/** Pictures are decoded, made smaller and cut into strips next to the page (picture-worker.js). Gives null where that can't be done. */
let hand = null,
  asked = 0;
const waiting = new Map(),
  STRIP = 240;
const strips = (blob, w, h) =>
  new Promise(done => {
    const lost = () => {
      hand?.terminate();
      hand = null;
      for (const f of waiting.values()) f(null);
      waiting.clear();
    };
    try {
      if (!hand) {
        hand = new Worker(new URL('./picture-worker.js', import.meta.url));
        hand.onmessage = e => {
          const f = waiting.get(e.data.id);
          waiting.delete(e.data.id);
          f?.(e.data.strips ? e.data : null);
        };
        hand.onerror = lost;
      }
      waiting.set(++asked, done);
      hand.postMessage({ id: asked, blob, w, h, strip: STRIP });
    } catch {
      waiting.delete(asked);
      done(null);
    }
  });
const ROOM = 16e6; // bytes of textures that are kept: eight outfits in the wardrobe, or three cards
/** A picture as a texture: a promise, the same one to everybody who asks. w, h: smaller than it is. It goes to the chip a strip at a time, so that no frame waits
 *  for the whole. When nobody wants it any more (it left `aim`) the work stops half-way. id: whose it is; the one in `rush` is waited for. */
const texture = (src, id, w, h) => {
  let e = pics.get(src);
  if (e) {
    pics.delete(src);
    pics.set(src, e);
    return e.p;
  }
  const g = G,
    quick = () => rush === id;
  e = { size: 0, x: null };
  const go = () => {
    if (G !== g) throw Error('gone');
    if (!aim.includes(src)) {
      if (pics.get(src) === e) pics.delete(src);
      if (e.x) g.deleteTexture(e.x);
      throw Error('gone');
    }
  };
  e.p = (async () => {
    const r = await fetch(src);
    if (!r.ok) throw Error(r.status);
    const blob = await r.blob();
    go();
    const cut = await strips(blob, w, h);
    go();
    let i;
    if (!cut) {
      i = new Image();
      const u = (i.src = URL.createObjectURL(blob));
      try {
        await i.decode();
      } finally {
        URL.revokeObjectURL(u);
      }
      go();
    }
    if (!quick()) {
      await rest();
      go();
    }
    const x = (e.x = g.createTexture()),
      bind = () => {
        g.activeTexture(g.TEXTURE3);
        g.bindTexture(g.TEXTURE_2D, x);
        g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !cut);
      };
    bind();
    smooth(g);
    if (cut) {
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, cut.W, cut.H, 0, g.RGBA, g.UNSIGNED_BYTE, null);
      for (const [n, s] of cut.strips.entries()) {
        if (n) {
          await (quick() ? (n % 2 ? nap(0) : frame()) : rest());
          go();
          bind();
        }
        g.texSubImage2D(g.TEXTURE_2D, 0, 0, n * STRIP, g.RGBA, g.UNSIGNED_BYTE, s);
        s.close();
      }
    } else g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, i);
    e.size = (cut?.W || i.width) * (cut?.H || i.height) * 4;
    const all = q => q.size && q.size + (q.x.glow ? 786432 : 0);
    let sum = 0;
    for (const q of pics.values()) sum += all(q);
    for (const [old, q] of pics) {
      if (sum <= ROOM) break;
      if (!q.size || aim.includes(old)) continue;
      pics.delete(old);
      sum -= all(q);
      g.deleteTexture(q.x);
      if (q.x.glow) g.deleteTexture(q.x.glow);
    }
    return x;
  })();
  pics.set(src, e);
  e.p.catch(() => {
    if (pics.get(src) === e) pics.delete(src);
  });
  return e.p;
};
const files = (t, card) => (card ? [outfitPepper(t.id), outfitScene(t.id)] : [outfitPicture(t.id)]);
const build = (t, card, o) => program(key(t, card), () => (card ? CARD : POSTER)(t, o));
const FIT = [1000 / 918, 1333 / 1154, -56 / 918, 4 / 1154],
  softs = new WeakMap(),
  soft = g => {
    let p = softs.get(g);
    if (!p) {
      softs.set(g, (p = built(g, lamp(g), () => true)));
      p.catch(() => {});
    }
    return p;
  }; // the program behind light(), built
/** All an outfit needs to move: its program, its pictures, and the light around her. What is there already comes at once. */
async function kit(t, card, o) {
  const g = G,
    L = o > 1 && soft(g),
    [f, b] = files(t, card),
    id = key(t, card),
    her = card ? texture(f, id) : texture(f, id, 496, 624),
    place = b && texture(b, id),
    P = build(t, card, o);
  for (const p of [her, place, P]) p?.catch(() => {});
  const F = await her,
    tx = [await place, F],
    p = await P;
  if (!o || o < 2) return { P: p, tx };
  if (!F.glow) {
    await L;
    if (G !== g) throw Error('gone');
    F.glow ||= light(g, F, card ? undefined : FIT);
  }
  tx.push(F.glow);
  return { P: p, tx };
}
/**
 * The wardrobe says early what it is about to show, so that it moves the moment it is there. t: the outfit somebody just asked for; near: the ones next to it, whose
 * pictures are on the way anyway; all: every outfit it has, for their programs; here(): true while the page is there, the chip is kept that long. Only t is hurried,
 * the others wait for when(): until then something bigger is being built.
 */
export async function ready(t, near, all, here, when) {
  if (off()) return;
  const my = ++line,
    on = q => q.world && my === line && here(),
    hers = q => files(q)[0],
    o = q => q.kind - 10;
  stay = here;
  rush = key(t);
  later();
  aim = [...(now ? files(now.t, now.card) : []), ...[t, ...near].filter(q => q.world).map(hers)];
  try {
    if (t.world) {
      if (!G) {
        await frame();
        if (my !== line || !here() || !chip()) return;
      }
      await kit(t, false, o(t)).catch(() => {});
    }
    await when?.();
    if (my !== line || !here() || !chip()) return;
    await rest();
    for (const q of near) if (on(q)) await kit(q, false, o(q)).catch(() => {});
    if (on(t)) build(t, true, o(t)).catch(() => {}); // for the card in the corner
    const l = all.filter(q => q.world && !made.has(key(q)));
    await Promise.all(
      [1, 2, 3].map(async () => {
        while (l.length) {
          await rest();
          const q = l.shift();
          if (!q || !on(q) || !G) return;
          await build(q, false, o(q));
        }
      }),
    ); // three at a time: most of it is waiting
  } catch (e) {
    if (e.message?.includes('ERROR')) console.warn(e.message);
  }
}
const pace = pacer('living');
/** The one that moves now ends: another card is on its way, and comes to life when it lies still. */
export const over = () => now?.stop();
/**
 * Brings an outfit to life inside `host`: { card: true } on a card's picture, otherwise on the poster in the wardrobe. o: how rare, 0 to 5.
 * It stops by itself when the host leaves the page. Gives back { stop, tilt } or null when there is nothing to move.
 */
export function live(host, t, { card = false, o = t.kind - 10 } = {}) {
  now?.stop();
  if (!t.world || off()) return null;
  clearTimeout(resting);
  let first;
  const me = {
    stop,
    t,
    card,
    first: new Promise(r => {
      first = r;
    }) /* it moves, or it never will */,
    tilt: (x, y) => {
      hold = x || y ? [x, y] : null;
    },
  };
  now = me;
  let hold = null,
    k = [0, 0],
    g,
    P,
    tx,
    on = false,
    shown = false,
    raf = 0,
    seen = true,
    last = 0,
    W = 0,
    H = 0;
  const size = new ResizeObserver(([e]) => {
      W = e.contentRect.width;
      H = e.contentRect.height;
      if (on && !shown && now === me) {
        cancelAnimationFrame(raf);
        draw(performance.now());
      }
    }),
    eye = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      if (seen) wake();
    });
  const page = host.closest('.scr'),
    cover = new MutationObserver(() => {
      wake();
      if (page.hidden)
        setTimeout(() => {
          if (page.hidden && now === me) stop();
        }, 6000);
    }),
    sheet = document.querySelector('#sheet'),
    away = () => !seen || document.hidden || page?.inert || (sheet && !sheet.hidden); // under a sheet it stands still, from its first moment (the page gets inert when the sheet lies still); on a page that was left it ends
  const wake = () => {
    if (on && !raf && now === me && !away()) {
      raf = requestAnimationFrame(draw);
    }
  };
  function stop() {
    first();
    if (now === me) now = null;
    cancelAnimationFrame(raf);
    raf = 0;
    on = false;
    size.disconnect();
    eye.disconnect();
    cover.disconnect();
    document.removeEventListener('visibilitychange', wake);
    host.classList.remove('alive');
    if (cv?.parentNode === host) cv.remove();
    if (!now) later();
  }
  function draw(n) {
    raf = 0;
    if (now !== me) return;
    if (!host.isConnected || calm.matches) return stop();
    if (away()) return;
    raf = requestAnimationFrame(draw);
    if (n - last < 9 || !W) return; // 120 a second would be twice the work for nothing; 90 and 100 stay as they are, half of that is under 60
    pace.frame((last = n), 'living'); // a slow phone gets fewer dots, not fewer pictures
    const most = card ? 1 : 0.6,
      d = Math.min(pace.dots('living', most), Math.sqrt((card ? 1e6 : 7.5e5) / (W * H))),
      w = Math.max(1, Math.round(W * d)),
      h = Math.max(1, Math.round(H * d));
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    const s = n / 1000,
      to = hold || [Math.sin(s * 0.9) * 0.62, Math.sin(s * 0.63 + 1) * 0.5];
    for (const i of [0, 1]) k[i] += (to[i] - k[i]) * (hold ? 0.22 : 0.06);
    g.viewport(0, 0, w, h);
    g.useProgram(P.P);
    tx.forEach((x, i) => {
      g.activeTexture(g.TEXTURE0 + i);
      g.bindTexture(g.TEXTURE_2D, x);
    });
    g.uniform2f(P.k, k[0], k[1]);
    g.uniform1f(P.t, s % 600);
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    if (!shown) {
      shown = true;
      first();
      host.classList.add('alive');
      last = n + 60;
    } // her picture is new on the screen, too: a second frame right behind it would make the page wait for it
  }
  function start() {
    g.clearColor(0, 0, 0, 0);
    g.clear(g.COLOR_BUFFER_BIT); // the last outfit is still on it. The first picture is drawn as soon as the size is known, in this same frame
    host.append(cv);
    size.observe(cv);
    eye.observe(host);
    if (page) cover.observe(page, { attributes: true, attributeFilter: ['inert', 'hidden'] });
    if (sheet) cover.observe(sheet, { attributes: true, attributeFilter: ['hidden'] });
    document.addEventListener('visibilitychange', wake);
    on = true;
    wake();
  }
  rush = key(t, card);
  if (card || !aim.includes(files(t)[0])) aim = files(t, card);
  if (card) line++; // on a card nobody waits for the wardrobe any more
  (async () => {
    if (!G) {
      await frame();
      if (now !== me) return;
      if (!chip()) return stop();
    }
    g = G;
    const mine = () => now === me && host.isConnected && G === g,
      full = kit(t, card, o);
    let done = false;
    full.then(
      () => {
        done = true;
      },
      () => {
        done = true;
      },
    );
    await Promise.race([full, frame()]);
    // On a slow line the page shows a small picture of her first: then that one moves until the sharp one is here
    for (let i; !card && !done && mine(); await Promise.race([full, nap(50)]))
      if ((i = [...host.querySelectorAll('img')].find(i => i.complete && i.naturalWidth && i.naturalWidth < 500))) {
        const p = await build(t, card, o);
        if (o > 1) await soft(g);
        if (done || !mine()) break;
        const x = g.createTexture();
        g.activeTexture(g.TEXTURE3);
        g.bindTexture(g.TEXTURE_2D, x);
        g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        smooth(g);
        g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, i);
        P = p;
        tx = [null, x];
        if (o > 1) tx.push(light(g, x, FIT));
        const own = tx;
        start();
        full
          .catch(() => {})
          .then(() => {
            if (G === g) for (const y of own) if (y) g.deleteTexture(y);
          });
        break;
      }
    ({ P, tx } = await full);
    if (!mine()) return stop();
    if (!on) start();
  })().catch(e => {
    if (e.message?.includes('ERROR')) console.warn(e.message);
    stop();
  });
  return me;
}

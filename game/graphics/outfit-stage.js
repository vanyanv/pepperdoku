// Pepper in an outfit, alive, in the place it belongs to: her clothes catch the light, the place moves around her, and the finger is a lamp.
//   const m = mountOutfit(canvas, 'storm');  await m.ready;  m.size(w, h, dpr);  each frame: m.render(now)
//   m.tilt(x, y)            -1..1: how the phone is held     m.press(x, y, down)  0..1 on the canvas     m.burst()  her light goes off once, strong
//   m.reveal(v)             0: only her outline in the dark, 1: all of her. Anything between: the light climbs up her clothes
//   m.dispose()             gives everything back            m.ready               a promise: false when only a still picture can be shown
// In calm mode render() draws one still picture. Pictures: art/cards/large/s_<id>-r.webp the place, art/cards/large/s_<id>-h.webp she, cut out, art/cards/depth/s_<id>.webp how near everything is (left she, right the place).
// An older outfit takes art/cards/large/o_<id>-b.webp and art/outfits/<id>.webp instead.
import { soft } from './card-prep.js';
import { SHAPES, outfit } from './outfit-world.js';
import { item } from '../data/pieces.js';
import { outfitPicture, outfitScene, stageDepth, stagePepper, stageScene } from '../art.js';

const HEX = { tomato: '#ff5a36', cobalt: '#4f7dff', marigold: '#ffbe14', pink: '#ff8fc0', leaf: '#3fbf6a' }; // the posters' inks

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
/** glow: the color of her light. at: [middle, feet, height] of her, in parts of the picture's height, measured from the middle and the bottom.
 *  bend: how the place moves. back: light behind her (o), or a change of the place (b). her: her clothes. near: what flies by in front, a color with its cover.
 *  In all of them: s = place on the screen (0..1 across at 3:4), u = the same on her, t = seconds, F = flash 0..1, gc = her light, e = what shines on her by itself */
export const STAGES = {
  storm: {
    eyes: [0.577, 0.308, 0.406, 0.31, 0.045, 0.031],
    glow: '#d8f03a',
    at: [0, 0.1, 0.74],
    foil: 1,
    back: 'float f1=flash(0.),f2=flash(1.9);b*=.82+(f1+f2)*1.1;o=vec3(.85,1.,.35)*(bolt(s,floor(t/3.7)+4.,.1)*f1+bolt(s,floor((t+1.9)/3.7)+17.,.66)*f2)*1.6;',
    her: 'float fl0=flash(0.)+flash(1.9);b+=e*(.35+1.3*vn(vec2(t*9.,2.))+2.*fl0)*vec3(.9,1.,.4);b+=rim*vec3(.8,1.,.35)*fl0*1.4;',
    near: 'vec2 r=vec2(s.x*46.+s.y*9.,s.y*2.6-t*5.4);vec2 g=floor(r);float h=h1(g);float a=step(.72,h)*smoothstep(.12,.0,abs(fract(r.x)-.5))*smoothstep(0.,.5,fract(r.y))*.34;return vec4(vec3(.8,.95,.75)*(1.+2.*(flash(0.)+flash(1.9))),1.)*a;',
  },
  glass: {
    eyes: [0.315, 0.302, 0.5, 0.302, 0.05, 0.029],
    glow: '#ff8a3a',
    at: [0, 0.075, 0.78],
    foil: 2,
    back: 'float an=atan(s.y-.28,s.x-.375);float r=vn(vec2(an*7.+t*.12,t*.1))*vn(vec2(an*17.-t*.17,4.));o=hue(an*.9+t*.03)*r*1.15*smoothstep(1.1,.1,length(s-vec2(.375,.28)));b*=.92+.12*sin(t*.8);',
    her: 'vec2 g=floor(u*vec2(26.,34.)+vn(u*9.)*2.);float q=h1(g);b*=1.+sat*(1.25*pow(.5+.5*sin(t*1.5+q*6.28+K.x*5.),4.)-.12);b+=hue(q+u.y+K.x*.6)*sat*.2;b+=e*.45*(.6+.4*sin(t*2.));',
    near: 'vec4 c=vec4(0.);for(float i=0.;i<2.;i++){vec2 p=s*(3.6+i*2.6)+vec2(sin(t*.2+i)*.3,t*(.10+.07*i));vec2 g=floor(p),f=fract(p)-.5,h=h2(g+i*31.);if(h.y>.66){f-=(h-.5)*.5;float a=t*(.5+h.x)+h.x*9.;f=mat2(cos(a),-sin(a),sin(a),cos(a))*f;f.x/=.25+.75*abs(cos(t*1.3+h.x*20.));float d=max(abs(f.x)*1.3+f.y*.7,-f.y)-.13*(.5+h.x);float m=smoothstep(.02,-.01,d);c+=vec4(hue(h.x*3.+t*.1)*(.55+1.3*pow(abs(sin(t*1.3+h.x*20.)),12.)),1.)*m*.72;}}return c;',
  },
  koi: {
    eyes: [0.556, 0.223, 0.407, 0.223, 0.04, 0.023],
    glow: '#ffcf6a',
    at: [0, 0.075, 0.77],
    foil: 1,
    bend: 'vec2 d=s-vec2(.375,.45);float l=length(d);float a=.09*sin(t*.35-l*5.)*smoothstep(.75,.15,l);d=mat2(cos(a),-sin(a),sin(a),cos(a))*d;d+=.006*vec2(sin(s.y*23.+t*1.6),cos(s.x*19.+t*1.3));return d+vec2(.375,.45);',
    back: 'float ca=pow(.5+.5*sin(s.x*24.+4.*vn(s*7.+t*.5)+t),3.)*pow(.5+.5*sin(s.y*21.-t*.9+4.*vn(s*6.-t*.3)),2.);o=vec3(1.,.86,.5)*ca*.42+vec3(1.,.9,.6)*spark(s,12.)*1.2;',
    sway: 1.6,
    her: 'float bl=clamp((b.b-b.r*.9)*3.,0.,1.),ca=pow(.5+.5*sin(u.x*38.+5.*vn(u*11.+t*.7)+t*1.4),4.)+pow(.5+.5*sin(u.y*44.-t*2.+5.*vn(u*9.-t*.4)),5.);b+=vec3(.7,1.,.95)*ca*bl*.42;float go=clamp((b.r-b.b)*2.-.4,0.,1.);b*=1.+go*.35*sin(t*2.+u.y*20.);',
    near: 'return leaves(s,vec3(.93,.36,.5),vec3(1.,.86,.9))+vec4(.85,1.,1.,1.)*ring(s+2.,8.,.16)*.35*(1.-face);',
  },
  moon: {
    eyes: [0.444, 0.392, 0.618, 0.397, 0.042, 0.022],
    glow: '#ffe9ae',
    at: [0, 0.08, 0.78],
    foil: 1,
    back: 'o=vec3(1.,.95,.78)*(cone(s,vec2(.04,1.05),.32+sin(t*.4)*.24,.07)+cone(s,vec2(.72,1.05),-.34+sin(t*.33+2.)*.24,.07))*.5+vec3(1.,.96,.85)*spark(s,11.)*1.2;b*=1.+.08*sin(t*.9);',
    sway: 1.2,
    her: 'b+=e*(.28+.22*sin(t*1.4));float w=pow(.5+.5*sin((u.x*.9+u.y*.6)*13.-t*1.8+K.x*4.),8.);b+=vec3(1.,.95,.8)*w*smoothstep(.45,.8,lum)*.35;',
    near: 'vec4 c=vec4(0.);float m=vn(vec2(s.x*3.+t*.09,s.y*7.))*vn(vec2(s.x*7.-t*.07,s.y*13.))*smoothstep(.62,1.05,s.y);c=vec4(.75,.8,.95,1.)*m*.9;vec2 p=s*7.;p.y-=t*.55;p.x+=sin(p.y*.7+t)*.2;vec2 g=floor(p),f=fract(p)-.5,h=h2(g);if(h.y>.80){f-=(h-.5)*.5;float a=atan(f.y,f.x)+t*(h.x-.5)*3.,r=length(f);float q=smoothstep(.02,-.02,r-.10*(.55+.45*cos(a*5.)));c=c*(1.-q)+vec4(1.,.88,.45,1.)*q*(1.1+.5*sin(t*4.+h.x*9.));}return c;',
  },
  diver: {
    eyes: [0.299, 0.353, 0.433, 0.353, 0.035, 0.023],
    glow: '#7dffe8',
    at: [0, 0.075, 0.78],
    foil: 3,
    bend: 'return s+vec2(sin(s.y*13.+t*1.1),cos(s.x*11.+t*.9))*.0055;',
    back: 'b*=.86+.2*sin(t*.7);o=vec3(.65,1.,.25)*exp(-dot(s-vec2(.375,.5),s-vec2(.375,.5))*7.)*(.3+.22*sin(t*.7))+vec3(.45,.95,1.)*mots(s,12.,.03,.05,.06)*1.3;',
    sway: 0.9,
    her: 'float cy=clamp((min(b.g,b.b)-b.r)*2.6-.55,0.,1.);b+=cy*vec3(.35,1.,.95)*1.5*pow(.5+.5*sin(u.y*15.-t*4.2),5.);b+=hue(vn(u*22.)*.5+u.y*1.2+K.x*.8-t*.05)*sat*.24;b+=e*(.35+.35*sin(t*1.7));',
    near: 'float f=min(1.,ring(s,4.2,.13)+ring(s+5.,7.5,.2)*.8)*(1.-face);float m=mots(s+3.,7.,-.03,.06,.05);return vec4(.75,1.,.98,1.)*f*.8+vec4(.6,1.,.75,1.)*m*.5;',
  },
  mech: {
    eyes: [0.358, 0.243, 0.506, 0.243, 0.038, 0.026],
    glow: '#33e8ff',
    at: [0, 0.08, 0.7],
    foil: 2,
    back: 'float q=length((s-vec2(.375,.93))*vec2(1.,3.4));o=vec3(.2,.95,1.)*(smoothstep(.02,0.,abs(q-fract(t*.45)*.62))*(1.-fract(t*.45))+smoothstep(.02,0.,abs(q-fract(t*.45+.5)*.62))*(1.-fract(t*.45+.5)))*.9;vec2 r=vec2(s.y*40.,s.x*1.5-t*1.9);float h=h1(floor(r));o+=mix(vec3(1.,.15,.6),vec3(.2,.9,1.),step(.86,h))*step(.8,h)*smoothstep(.3,0.,abs(fract(r.x)-.5))*fract(r.y)*smoothstep(.62,.45,abs(s.y-.36)*4.)*.9;b*=.93+.1*step(.2,h1(vec2(floor(t*7.),1.)));',
    her: 'float cy=clamp((min(b.g,b.b)-b.r)*2.4-.5,0.,1.);b+=cy*vec3(.2,.9,1.)*(.25+1.5*pow(.5+.5*sin(u.y*11.-t*5.),6.));b+=e*.4*(1.+.5*sin(t*3.1));',
    near: 'vec2 r=vec2(s.x*50.+s.y*7.,s.y*2.4-t*6.);vec2 g=floor(r);float h=h1(g);float a=step(.76,h)*smoothstep(.1,.0,abs(fract(r.x)-.5))*smoothstep(0.,.5,fract(r.y))*.42;vec4 c=vec4(mix(vec3(1.,.45,.8),vec3(.5,.95,1.),h1(g+5.)),1.)*a;float m=vn(vec2(s.x*4.-t*.3,s.y*6.-t*.5))*vn(vec2(s.x*9.+t*.2,s.y*12.-t*.9))*smoothstep(.66,1.1,s.y);return c+vec4(.55,.5,.75,1.)*m*.9;',
  },
  garden: {
    eyes: [0.559, 0.193, 0.417, 0.193, 0.038, 0.023],
    glow: '#ffd9a0',
    at: [0, 0.06, 0.8],
    foil: 1,
    back: 'float w=vn(vec2(s.x*70.,s.y*7.-t*2.6))*vn(vec2(s.x*31.,s.y*4.-t*1.9));o=vec3(1.,.97,.9)*w*.55*smoothstep(.13,.02,abs(s.x-.375))*smoothstep(.75,.3,s.y)+vec3(1.,.85,.55)*(cone(s,vec2(.12,-.1),.5+sin(t*.3)*.08,.14)*.35+mots(s,10.,.04,.06,.07)*1.1);',
    sway: 1.1,
    her: 'float wt=smoothstep(.62,.85,min(b.r,min(b.g,b.b)));b+=wt*vec3(.9,1.,1.)*vn(vec2(u.x*90.,u.y*18.-t*5.))*.5;b+=e*(.2+.25*sin(t*1.9+u.x*9.));b+=vec3(1.)*spark(u*vec2(.75,1.),20.)*sat*.9;',
    near: 'return leaves(s,vec3(.94,.5,.66),vec3(1.,.93,.95));',
  },
  clock: {
    eyes: [0.413, 0.312, 0.563, 0.31, 0.039, 0.024],
    glow: '#ffbf5a',
    at: [0, 0.06, 0.8],
    foil: 2,
    back: 'vec2 q=s-vec2(.375,.34);float a=atan(q.y,q.x),l=length(q);o=vec3(1.,.84,.5)*(pow(.5+.5*sin(a*12.+t*.35),6.)*.3+pow(.5+.5*sin(a*7.-t*.22),9.)*.3)*smoothstep(.75,.08,l);b*=1.+.16*(vn(vec2(t*5.,s.x*7.))-.5)*smoothstep(.55,.9,s.y)*2.;o+=vec3(1.,.8,.4)*mots(s,9.,.035,.05,.08)*1.2;',
    her: 'float go=gold(b),w=pow(.5+.5*sin((u.x*.9+u.y*.7)*12.-t*2.2+K.x*5.),8.);b+=vec3(1.,.82,.45)*go*w*1.1;b*=1.+go*.2*sin(t*3.+floor(u.y*22.)*1.7);b+=vec3(1.,.95,.8)*spark(u*vec2(.75,1.),22.)*go*1.6;b+=e*.35*(.6+.4*sin(t*2.1));',
    near: 'float f=min(1.,mots(s+5.,4.6,.05,.05,.05)*1.5);return vec4(1.,.82,.42,1.)*f*.85;',
  },
  sin_roller: {
    eyes: [0.28, 0.313, 0.422, 0.301, 0.042, 0.032],
    glow: '#ffcf5c',
    at: [0.02, 0.13, 0.62],
    foil: 1,
    back: 'float hb=smoothstep(.45,.95,max(b.r,b.g*1.3));b+=b*hb*1.1*pow(.5+.5*sin(s.y*70.-t*5.),4.)*step(.27,abs(s.x-.375));o=vec3(1.,.86,.5)*(cone(s,vec2(.375,-.05),sin(t*.35)*.5,.10)*.34+cone(s,vec2(.375,-.05),sin(t*.29+2.)*.6,.08)*.3+spark(vec2(s.x,s.y*1.1),17.)*smoothstep(.3,.05,s.y)*1.8+mots(s,9.,-.03,.05,.06)*.9);',
    sway: 1.1,
    her: 'float go=gold(b),w=pow(.5+.5*sin((u.x*.9+u.y*.7)*12.-t*2.1+K.x*5.),8.);b+=vec3(1.,.84,.5)*go*w*1.1;float gr=clamp((b.g-max(b.r,b.b))*4.-.3,0.,1.);b+=vec3(.3,1.,.55)*gr*(.25+.9*pow(.5+.5*sin(t*1.9),6.))*step(.45,u.y);b+=e*.3*(.6+.4*sin(t*2.1));b+=vec3(1.,.95,.8)*spark(u*vec2(1.,1.),22.)*go*1.5;',
    near: 'vec4 c=vec4(0.);for(float i=0.;i<2.;i++){vec2 p=s*(3.4+i*2.5)+vec2(i*.37,-t*(.42+.2*i));vec2 g=floor(p),f=fract(p)-.5,h=h2(g+i*17.);if(h.y>.70){f-=(h-.5)*.42;float w=abs(cos(t*(1.5+h.x*2.)+h.x*20.));f.x/=.16+.84*w;float r=.14*(.65+.5*h.x),d=length(f),m=smoothstep(r,r-.02,d);vec3 q=mix(vec3(.62,.33,.05),vec3(1.,.84,.40),clamp(.5-f.y*3.+f.x*2.,0.,1.));q*=.82+.5*smoothstep(.02,0.,abs(d-r*.74));vec2 z=vec2(abs(f.x),f.y)/r;float pw=min(length((z-vec2(0.,.2))*vec2(.9,1.15))-.27,min(length(z-vec2(.42,-.10))-.13,length(z-vec2(.16,-.38))-.14));q*=1.-.5*smoothstep(.05,-.05,pw);q+=vec3(1.,.95,.7)*pow(w,16.)*.28;c=c*(1.-m)+vec4(q,1.)*m;}}return c*(1.-face);',
  },
  sin_devil: {
    eyes: [0.265, 0.383, 0.433, 0.374, 0.049, 0.036],
    glow: '#ff5a2a',
    at: [0.02, 0.13, 0.66],
    foil: 2,
    bend: 'return s+vec2(sin(s.y*31.-t*3.1),cos(s.y*23.-t*2.4))*.0032*smoothstep(.05,.8,s.y);',
    back: 'float ho=clamp((b.r-b.b)*1.5-.35,0.,1.);b*=1.+ho*(.55*sin(t*1.6+s.y*9.)+.5*vn(vec2(s.x*9.,s.y*9.+t*1.3)));o=vec3(1.,.32,.08)*(vn(vec2(s.x*4.,s.y*5.+t*.7))*vn(vec2(s.x*9.,s.y*8.+t*1.3))*smoothstep(.35,.95,s.y)*.42)+vec3(1.,.55,.18)*mots(s,11.,.16,.06,.07)*1.5;',
    sway: 0.9,
    her: 'float la=clamp((b.r-b.b)*1.7-.45,0.,1.)*sat;b+=vec3(1.,.42,.08)*la*(.18+1.25*pow(.5+.5*sin(u.y*13.+vn(u*8.)*5.+t*2.6),5.));b+=e*.45*(.7+.5*sin(t*2.7));',
    near: 'float m=mots(s+3.,5.5,.22,.08,.075),n=mots(s+8.,9.,.34,.05,.06);float f=min(1.,m*1.3+n)*(1.-face);return vec4(mix(vec3(1.,.35,.08),vec3(1.,.85,.4),m),1.)*f*.95;',
  },
  sin_halo: {
    eyes: [0.321, 0.339, 0.453, 0.331, 0.043, 0.025],
    glow: '#ffe2a0',
    at: [0.0, 0.07, 0.82],
    foil: 3,
    bend: 'return s+vec2(sin(t*.22+s.y*5.)*.006*smoothstep(.12,.36,abs(s.x-.375)),sin(t*.31+s.x*6.)*.004);',
    back: 'float an=atan(s.y+.05,s.x+.05);float r=vn(vec2(an*13.+t*.16,t*.12))*vn(vec2(an*31.-t*.2,3.));o=vec3(1.,.84,.5)*r*.95*smoothstep(1.05,.05,length(s))+vec3(1.,.93,.75)*(mots(s,10.,.03,.06,.07)*1.1+spark(s,12.)*1.1);b*=.95+.07*sin(t*.7);',
    sway: 1.5,
    her: 'float pe=smoothstep(.50,.82,min(b.r,min(b.g,b.b)));b+=(hue(vn(u*7.)*.7+u.y*1.3+u.x+K.x*.9-t*.06)-.35)*pe*.34;float w=pow(.5+.5*sin((u.x*.8-u.y)*12.+t*1.7+K.x*4.),9.);b+=vec3(1.,.95,.8)*w*(pe*.45+gold(b)*.9);b+=vec3(1.)*spark(u*vec2(.75,1.),24.)*pe*1.3;b+=e*.25;b+=gc*smoothstep(.17,.0,u.y)*gold(b)*(.6+.5*sin(t*2.2));',
    near: 'vec4 c=vec4(0.);for(float i=0.;i<2.;i++){vec2 p=s*(2.9+i*2.);p.x+=sin(p.y*1.6+t*.9+i*2.)*.22;p.y-=t*(.20+.10*i);vec2 g=floor(p),f=fract(p)-.5,h=h2(g+i*23.);if(h.y>.62){f-=(h-.5)*.4;float a=sin(t*1.1+h.x*9.)*.9+h.x*6.;f=mat2(cos(a),-sin(a),sin(a),cos(a))*f;f.y-=f.x*f.x*1.1;float L=.17*(.7+.5*h.x),x=f.x/L,w=.30*L*(1.-x*x)*(.75+.35*x);float m=smoothstep(.012,-.006,abs(f.y)-w)*step(abs(x),1.);m*=.82+.18*step(.12,fract(x*7.+abs(f.y)*40.));vec3 q=mix(vec3(.86,.78,.86),vec3(1.,.98,.94),smoothstep(-.02,.02,-f.y))+vec3(.25,.16,0.)*smoothstep(.5,1.,-x);c=c*(1.-m)+vec4(q,1.)*m;}}return c*(1.-face)*.96;',
  },
  sin_queen: {
    eyes: [0.22, 0.232, 0.334, 0.233, 0.034, 0.029],
    glow: '#ff5a78',
    at: [0.045, 0.07, 0.66],
    foil: 2,
    back: 'o=vec3(1.,.42,.46)*(cone(s,vec2(.375,-.12),sin(t*.4)*.12,.26)*.5+cone(s,vec2(.375,-.12),sin(t*.31+2.)*.5,.09)*.42)+vec3(1.,.7,.6)*(mots(s,10.,.04,.06,.07)*1.1+spark(s,12.)*1.2);b*=.94+.1*sin(t*.8);',
    sway: 1.2,
    her: 'float cd=smoothstep(.46,.74,min(b.r,min(b.g*1.05,b.b*1.15))),w=pow(.5+.5*sin((u.x+u.y*.7)*15.-t*2.5+K.x*5.),8.);b+=hue(u.x*1.4+u.y*.9-t*.07+K.x)*cd*w*.6;b+=vec3(1.,.95,.85)*spark(u,24.)*cd*1.5;float rd=clamp((b.r-max(b.g,b.b))*2.-.5,0.,1.);b+=vec3(1.,.12,.2)*rd*(.10+.55*pow(.5+.5*sin(t*2.2),8.));b+=vec3(1.,.84,.5)*gold(b)*w*.9;b+=e*.25;',
    near: 'vec4 c=vec4(0.);for(float i=0.;i<2.;i++){vec2 p=s*(2.7+i*2.1);p.x+=sin(p.y*1.3+t*.8+i)*.16;p.y-=t*(.30+.16*i);vec2 g=floor(p),f=fract(p)-.5,h=h2(g+i*29.);if(h.y>.66){f-=(h-.5)*.38;float a=t*(h.x-.5)*2.4+h.x*6.;f=mat2(cos(a),-sin(a),sin(a),cos(a))*f;float w=cos(t*(1.1+h.x*1.4)+h.x*20.),q=abs(w);f.x/=.14+.86*q;float R=.135*(.7+.45*h.x),d=max(abs(f.x)*1.38,abs(f.y))-R,m=smoothstep(.008,-.008,d);vec2 z=f/(R*.44);z.y=-z.y+.15;float k3=z.x*z.x+z.y*z.y-1.;float he=smoothstep(.04,-.04,k3*k3*k3-z.x*z.x*z.y*z.y*z.y);vec3 v=mix(vec3(.98,.93,.86),w>0.?vec3(.86,.05,.13):vec3(.98,.93,.86),he);if(w<0.)v=mix(vec3(.62,.05,.12),vec3(.95,.76,.42),smoothstep(.012,0.,abs(d+.022)));v*=.62+.42*q;c=c*(1.-m)+vec4(v,1.)*m;}}return c*(1.-face);',
  },
};
/** An older outfit: her fitting picture in its own place (outfit-world.js), or, when it has none, on a stage in her color with one lamp. */
const ALONE = `vec3 place(vec2 u,vec3 b){vec2 s=u*vec2(.75,1.);float fl=smoothstep(.80,.86,s.y);b*=.34+.8*exp(-dot(s-vec2(.375,.42),s-vec2(.375,.42))*5.)+fl*.12;vec2 q=(s-vec2(.375,.90))/vec2(.30,.055);b+=b*1.4*smoothstep(1.,.75,dot(q,q));b+=gc*(cone(s,vec2(.375,-.25),sin(t*.4)*.05,.30)*.22+mots(s,9.,.03,.05,.05)*.35);return b;}`;
export const stageOf = id => {
  const own = STAGES[id.replace(/^w9_/, '')];
  if (own) return own;
  const t = item(id);
  if (!t) return null;
  const old = !!t.world,
    glow = t.glow
      ? '#' +
        t.glow
          .map(v =>
            Math.round(v * 255)
              .toString(16)
              .padStart(2, '0'),
          )
          .join('')
      : '#fff2d0';
  return {
    glow,
    at: [-0.005, 0.115, old ? 1.02 : 0.96],
    eyes: [0.396, 0.3846, 0.572, 0.3846, 0.054, 0.043],
    fit: true,
    room: old,
    ink: HEX[t.ink],
    sway: old ? 0.5 : 0.3,
    foil: t.kind > 14 ? 3 : t.kind > 13 ? 2 : 1,
    quiet: old ? 1 : 0.45,
    old:
      outfit(old ? t : { world: 0, fx: t.fx, glow: t.glow || [1, 0.95, 0.82] })
        .replace('float fire(', 'float fire0(')
        .replace(/([^ ])fl\(/g, '$1fl1(')
        .replace(/([^ 3])heat\(/g, '$1heat1(')
        .replace('smoothstep(.5,.0,u.x)', '(1.-smoothstep(0.,.5,u.x))')
        .replace(/petal\(/g, 'leaf1(') + (old ? '' : ALONE),
    bend: old ? 'return bend(s/vec2(.75,1.))*vec2(.75,1.);' : '',
    back: 'b=place(s/vec2(.75,1.),b);',
    near: old ? 'vec4 n=near(s/vec2(.75,1.));return n*(1.-face);' : '',
    her: 'vec4 q0=vec4(b,1.);b=mix(b,cloth(u,q0),smoothstep(.36,.42,u.y)*.75+.25);',
  };
};
const VS = `#version 300 es
layout(location=0) in vec2 p;out vec2 c;void main(){c=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}`;
const LEAF = `float face;vec3 leaf(vec2 p,float s,float v){p.x+=sin(p.y*3.+t*.7)*.06+t*.03;p.y-=t*v;vec2 g=floor(p*s),f=fract(p*s)-.5,h=h2(g);if(h.y<.5)return vec3(0.);f-=(h-.5)*.5;float a=t*(h.x+.4)*1.7+h.y*6.;f=mat2(cos(a),-sin(a),sin(a),cos(a))*f;f.y*=1.55+.65*sin(t*2.+h.x*9.);float e=.095*(1.-.30*smoothstep(.035,0.,abs(f.y))*smoothstep(.02,.09,f.x));float w=mix(1.,.45,smoothstep(.02,-.10,f.x));float l=length(vec2(f.x,f.y/w));return vec3(smoothstep(e,e-.014,l),clamp(.62+f.x*3.4-abs(f.y)*3.,0.,1.),h.x);}
vec4 leaves(vec2 s,vec3 d,vec3 l){vec4 c=vec4(0.);for(float i=0.;i<3.;i++){vec3 q=leaf(s+i*3.7,4.6+i*2.3,.07+i*.035);q.x*=1.-face;c=mix(c,vec4(mix(d,l,q.y)*(.8+.35*q.z),1.),q.x);}return c;}
float leaf1(vec2 p,float s,float v){return leaf(p,s*1.05,v).x;}
float fire(vec2 s,float h){float y=max(0.,.94-s.y);if(h<.001||y>h*1.6)return 0.;vec2 p=vec2(s.x*8.5,s.y*2.3+t*1.35);p.x+=(vn(vec2(s.x*4.,s.y*5.+t*1.7))-.5)*1.5;float n=vn(p)*.62+vn(p*vec2(2.3,2.1)+vec2(3.,t*.9))*.38;float f=n*1.5-.28-y/h*.78-.6*(1.-smoothstep(0.,.3,h));return clamp(f,0.,1.)*.8;}
float fl1(float f){return smoothstep(.0,.45,f)*.9;}
vec3 heat1(float f){return mix(mix(vec3(.75,.08,.01),vec3(1.,.42,.05),smoothstep(0.,.3,f)),vec3(1.,.86,.45),smoothstep(.3,.7,f));}`;
const CONE = `float cone(vec2 s,vec2 o,float a,float w){vec2 e=s-o;float d=atan(e.x,abs(e.y))-a;return smoothstep(w,0.,abs(d))*smoothstep(1.15,.1,length(e));}`;
const FS = S => `#version 300 es
precision highp float;precision highp int;in vec2 c;out vec4 O;uniform sampler2D R,H,D,L;uniform vec2 k,A;uniform vec3 P,B,X;uniform float t,V;uniform vec3 Z;
#define K k
const vec4 EY=vec4(${S.eyes.slice(0, 4).map(v => v.toFixed(4))});const vec2 ER=vec2(${S.eyes.slice(4).map(v => v.toFixed(4))});
${SHAPES}
${LEAF}
${S.old && S.room ? '' : CONE}
${S.old || `const vec3 gc=vec3(${hex(S.glow).map(v => v.toFixed(3))});`}
vec2 bend_(vec2 s){${S.bend || 'return s;'}}
vec4 near_(vec2 s){${S.near || 'return vec4(0.);'}}
float dr(vec2 u){return texture(D,vec2(clamp(u.x,.004,.996)*.5+.5,u.y)).r;}float dh(vec2 u){return texture(D,vec2(clamp(u.x,.004,.996)*.5,u.y)).r;}
float lm(vec3 v){return dot(v,vec3(.3,.59,.11));}
vec4 her(vec2 u){return u.x<0.||u.y<0.||u.x>1.||u.y>1.?vec4(0.):texture(H,u);}
void main(){
 // y: 0 top, 1 bottom. s: the same, with the place's own width of .75
 vec2 s=vec2((c.x-.5)*A.x+.375,(c.y-.5)*A.y+.5);
 // the place: near things in it move more
 vec2 r=bend_(s);r=(r-vec2(.375,.5))*.93+vec2(.375,.5);for(int i=0;i<2;i++){float d=dr(r/vec2(.75,1.));r=(bend_(s)-vec2(.375,.5))*.93+vec2(.375,.5)-k*(.010+.030*d)*vec2(.75,1.);}
 vec3 b=texture(R,r/vec2(.75,1.)).rgb,o=vec3(0.);{${S.back || ''}}
 // she: breathing, her clothes swaying, and nearer than the place
 vec2 u=vec2((s.x-.375-B.x)/(B.z*X.x)+.5,(s.y-(1.-B.y-B.z))/B.z);float br=sin(t*1.5);u.y=1.-(1.-u.y)/(1.+.007*br);u.x=.5+(u.x-.5)/(1.+.005*br*smoothstep(1.,.4,u.y));
 vec2 v=u-.5;u.x+=${(S.sway || 0.7).toFixed(2)}*(sin(u.y*11.-t*2.1+v.x*3.)*.0052+sin(u.y*23.-t*3.3)*.0018)*smoothstep(.10,.42,abs(v.x))*smoothstep(.2,.75,u.y);u.x+=v.x>.22?sin(t*1.25+u.y*3.)*.006*smoothstep(.22,.45,v.x):0.;
 vec2 u0=u+k*vec2(.022,.014);u=u0;for(int i=0;i<2;i++)u=u0-k*(dh(u)-.5)*vec2(.060,.038);
 {vec2 fc=(u-vec2((EY.x+EY.z)*.5,EY.y+.02))/vec2(.24,.17);u-=Z.xy*vec2(.013,.009)*exp(-dot(fc,fc));}
 vec4 f=her(u);for(int i=0;i<2;i++){vec2 c0=i==0?EY.xy:EY.zw,q=(u-c0)/ER;float d=dot(q,q),y=-1.25+2.5*Z.z+q.x*q.x*.25;if(d<1.7&&Z.z>.01){vec4 fur=her(vec2(u.x,c0.y-ER.y*1.5+q.y*ER.y*.12));float m=smoothstep(1.7,1.25,d)*smoothstep(.06,-.06,q.y-y);f=mix(f,vec4(fur.rgb*(.92-.45*smoothstep(.22,.0,abs(q.y-y))),fur.a),m);}}
 float a=f.a;vec4 g=texture(L,(u+.15)/1.3);
 float pulse=.86+.14*sin(t*1.7);
 // her shadow on the place, and her light around her
 b*=1.-.42*smoothstep(.05,.9,g.a)*(1.-a)*smoothstep(.1,.9,s.y);{vec2 q=(s-vec2(.375+B.x,1.-B.y))/vec2(B.z*X.x*.46,.035);b*=1.-.75*exp(-dot(q,q));}
 o+=gc*pow(g.a,1.5)*(1.-a)*.30*pulse*V;
 // the finger: a lamp, and a push that sends a wave through the picture
 vec2 m=s-vec2((P.x-.5)*A.x+.375,(P.y-.5)*A.y+.5);float ml=length(m),lamp=exp(-ml*ml*16.)*P.z;o+=gc*lamp*.22;
 b=1.-(1.-clamp(b,0.,1.))*(1.-clamp(o*mix(.35,1.,V),0.,1.));
 if(a>.003){vec3 z=f.rgb/a;b*=1.-a;vec3 w=b;{vec3 b=z;float lum=lm(b),hi=max(b.r,max(b.g,b.b)),sat=clamp((hi-min(b.r,min(b.g,b.b)))*2.1-.22,0.,1.)*smoothstep(.12,.4,hi);vec3 e=b*pow(clamp(sat*hi*1.25-.25,0.,1.),2.);
  // the shape of her: from how near it is, and from the brush
  vec2 q=vec2(.006,0.);vec2 n=vec2(dh(u+q.xy)-dh(u-q.xy),dh(u+q.yx)-dh(u-q.yx))*5.;vec2 q2=vec2(.0022,0.);n+=vec2(lm(her(u+q2.xy).rgb)-lm(her(u-q2.xy).rgb),lm(her(u+q2.yx).rgb)-lm(her(u-q2.yx).rgb))*.95;vec3 N=normalize(vec3(-n,1.));
  float edge=smoothstep(.92,.45,g.a)*smoothstep(0.,.5,1.-g.a);vec3 rl=textureLod(R,r/vec2(.75,1.)-N.xy*.16,5.).rgb;vec3 rim=vec3(edge)*(.35+.65*clamp(length(N.xy)*1.6,0.,1.));b+=rim*(rl*1.5+gc*.25)*pulse*${S.fit ? '.45' : '1.'};
  // two lights: one goes round slowly, one is the finger
  vec3 l1=normalize(vec3(sin(t*.55+.6)*.75+k.x*1.2,-.55+k.y*.9,.75)),l2=normalize(vec3(-m*3.2,.45));float s1=pow(max(dot(N,normalize(l1+vec3(0,0,1.))),0.),34.),s2=pow(max(dot(N,normalize(l2+vec3(0,0,1.))),0.),22.)*lamp*2.4;
  float stuff=max(sat,smoothstep(.42,.8,lum));vec3 tint=${S.foil === 1 ? 'mix(vec3(1.),b/max(hi,.05),.5)' : S.foil === 2 ? 'mix(b/max(hi,.05),hue(dot(N.xy,vec2(1.6,1.1))+u.y*.8+k.x*.5),.35)*1.15' : 'hue(dot(N.xy,vec2(2.2,1.5))+u.y*1.4+k.x*.7)*1.2'};b*=.93+.14*dot(N,l1);b+=tint*(s1*.75+s2)*stuff+gc*lamp*(.10+.3*lum);
  // a gleam that runs over everything that is not fur
  float gl=pow(.5+.5*sin((u.x*.8+u.y)*7.-t*1.15+k.x*3.),26.);b+=tint*gl*stuff*.42;
  {${S.her || ''}}
  // her eyes keep their own color
  float eye=smoothstep(.10,.26,min(z.r,z.g)-z.b)*smoothstep(.75,.92,z.g/max(z.r,.01))*smoothstep(.42,.36,u.y)*smoothstep(.3,.12,abs(v.x));b=mix(b,z*1.06,eye);
  // the light climbs up her: dark, a bright line, then all of her
  float y=1.-u.y+.05*(vn(u*9.+t*.6)-.5)+.02*(vn(u*31.-t)-.5),up=V*1.35-.15;float lit=smoothstep(up+.02,up-.10,y);b=mix(rim*gc*.9+z*.03,b,lit)+gc*(.35*exp(-pow((y-up)*16.,2.))+1.3*exp(-pow((y-up)*110.,2.)))*step(.001,V)*step(V,.999);
  w+=b*a;}b=w;}
 // light that spills over from what shines
 b+=g.rgb*(.42+.22*sin(t*1.7))*V;
 face=smoothstep(.19,.13,length((s-vec2(.375+B.x+((EY.x+EY.z)*.5-.5)*B.z*X.x,1.-B.y-B.z*(1.-EY.y)))/vec2(B.z*1.15,B.z)));vec4 nr=near_(s-k*.05);nr*=mix(.4,1.,V);b=b*(1.-min(nr.a,1.))+nr.rgb;
 // once, strong: her light goes off
 if(X.y>0.){float z=X.y;vec2 q=s-vec2(.375+B.x,1.-B.y-B.z*.55);float l=length(q),an=atan(q.y,q.x);b+=gc*(exp(-l*3.2)*pow(1.-z,3.)*1.3*(1.-a*.94)+smoothstep(.045,0.,abs(l-z*1.1))*(1.-z)*mix(.6,.18,a));for(float i=0.;i<3.;i++){float n=26.+i*15.,c0=floor(an/6.2832*n),h=h1(vec2(c0,i+X.z)),h3=h1(vec2(c0+7.,i+X.z));float rr=(1.-pow(1.-z,2.4))*(.35+.75*h),aa=(c0+.25+.5*h3)/n*6.2832;vec2 pp=vec2(cos(aa),sin(aa))*rr+vec2(0.,z*z*.28);float d=length(q-pp);b+=mix(gc,vec3(1.),.45)*(smoothstep(.0075,0.,d)*2.+.00012/(d*d+.00012)*.8)*(1.-z)*step(.25,h3);}}
 vec2 vg=c-.5;b*=1.-.42*dot(vg,vg)*1.4;b*=mix(.30,1.,smoothstep(0.,.5,V));O=vec4(clamp(b,0.,1.),1.);
}`;
const less = matchMedia('(prefers-reduced-motion:reduce)'),
  calm = () => less.matches || document.documentElement.classList.contains('calm');
async function load(u) {
  const r = await fetch(u);
  if (!r.ok) throw Error(u);
  const b = await r.blob();
  if (window.createImageBitmap)
    try {
      return await createImageBitmap(b, { premultiplyAlpha: 'premultiply' });
    } catch {}
  const i = new Image(),
    o = (i.src = URL.createObjectURL(b));
  await i.decode();
  URL.revokeObjectURL(o);
  return i;
}
/** a large picture goes to the chip in strips, each in a frame of its own */
const beat = () =>
  new Promise(r => {
    const t = setTimeout(r, 60);
    requestAnimationFrame(() => {
      clearTimeout(t);
      r();
    });
  });
const flat = ink => {
  const c = document.createElement('canvas');
  c.width = 12;
  c.height = 16;
  const x = c.getContext('2d');
  x.fillStyle = ink || '#444';
  x.fillRect(0, 0, 12, 16);
  return c;
};
/** Her pictures on their way, before there is anything to draw them with: fetched and unpacked beside the page. For mountOutfit(…, { pics }) */
export const ahead = (id, stage = stageOf(id), dir = '') => {
  const l = !stage
      ? []
      : stage.fit
        ? [stage.room && outfitScene(id), outfitPicture(id), stageDepth(id)]
        : [stageScene(id), stagePepper(id), stageDepth(id)],
    p = Promise.all(l.map(f => (f ? load(dir + f) : flat(stage.ink))));
  p.catch(() => {});
  return Object.assign(p, { stage, her: l[1] });
};
export function mountOutfit(
  cv,
  id,
  { dir = '', pause = async () => {}, pics = ahead(id, undefined, dir), stage = pics.stage, revealed = 1 } = {},
) {
  const g = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  let u = null,
    tex = [],
    up = false,
    gone = false,
    A = [0.75, 1],
    k = [0, 0],
    to = null,
    lamp = 0,
    on = false,
    lid = 0,
    next = 2600,
    blink = -1e4,
    look = [0, 0],
    px = 0.5,
    py = 0.4,
    V = revealed,
    boom = -1,
    seed = 1,
    last = 0,
    still = false,
    wide = 0.75,
    low = 1,
    full = 1,
    size = null;
  const sh = (t, s) => {
      const x = g.createShader(t);
      g.shaderSource(x, s);
      g.compileShader(x);
      return x;
    },
    put = (i, f) => {
      const x = g.createTexture();
      tex[i] = x;
      g.activeTexture(g.TEXTURE0 + i);
      g.bindTexture(g.TEXTURE_2D, x);
      f();
      dress(i);
    },
    dress = i => {
      g.generateMipmap(g.TEXTURE_2D);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, i ? g.CLAMP_TO_EDGE : g.MIRRORED_REPEAT);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, i ? g.CLAMP_TO_EDGE : g.MIRRORED_REPEAT);
    };
  cv.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    up = false;
  });
  const ready = (async () => {
    if (!g || !stage) return false;
    try {
      await beat();
      if (gone) return false; // the drawing place itself, the program, every picture, the first look: each in a frame of its own
      const P = g.createProgram(),
        v = sh(g.VERTEX_SHADER, VS),
        f = sh(g.FRAGMENT_SHADER, FS(stage));
      g.attachShader(P, v);
      g.attachShader(P, f);
      g.linkProgram(P);
      const par = g.getExtension('KHR_parallel_shader_compile');
      const [r, h, d] = await pics;
      for (let i = 0; par && i < 400 && !gone && !g.getProgramParameter(P, par.COMPLETION_STATUS_KHR); i++)
        await new Promise(r => setTimeout(r, 8));
      if (gone) return false;
      if (!g.getProgramParameter(P, g.LINK_STATUS)) throw Error('stage: ' + g.getShaderInfoLog(f));
      await pause();
      const strips = async (i, b, pic) => {
        if (!(window.ImageBitmap && b instanceof ImageBitmap)) {
          await pause();
          return pic(i, b, i === 1);
        }
        const x = (tex[i] = g.createTexture()),
          T = g.TEXTURE_2D,
          w = b.width,
          h = b.height,
          on = () => {
            g.activeTexture(g.TEXTURE0 + i);
            g.bindTexture(T, x);
            g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
          };
        await beat();
        if (gone) return;
        on();
        g.texStorage2D(T, 1 + Math.floor(Math.log2(Math.max(w, h))), g.RGBA8, w, h);
        for (let y = 0; y < h; y += 240) {
          if (y) await beat();
          if (gone) return;
          on();
          g.pixelStorei(g.UNPACK_SKIP_ROWS, y);
          g.texSubImage2D(T, 0, 0, y, w, Math.min(240, h - y), g.RGBA, g.UNSIGNED_BYTE, b);
          g.pixelStorei(g.UNPACK_SKIP_ROWS, 0);
        }
        dress(i);
      };
      const pic = (i, b, p) =>
        put(i, () => {
          g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!p && !(window.ImageBitmap && b instanceof ImageBitmap));
          g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, b);
        });
      await strips(0, r, pic);
      await strips(1, h, pic);
      await strips(2, d, pic);
      await pause();
      wide = h.width / h.height;
      const [W, H, px, l, w] = await soft(dir + pics.her, h, pause);
      if (stage.fit) ((low = l), (full = w));
      await beat();
      if (gone) return false;
      put(3, () => {
        g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, W, H, 0, g.RGBA, g.UNSIGNED_BYTE, px);
      });
      for (const b of [r, h, d]) b.close?.();
      await beat();
      if (gone) return false;
      const q = g.createBuffer();
      g.bindBuffer(g.ARRAY_BUFFER, q);
      g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
      g.enableVertexAttribArray(0);
      g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
      g.useProgram(P);
      u = n => (u[n] ??= g.getUniformLocation(P, n));
      'RHDL'.split('').forEach((n, i) => g.uniform1i(g.getUniformLocation(P, n), i));
      for (const n of 'kAPBXtVZ') u(n);
      up = true;
      return true;
    } catch (e) {
      if (/ERROR/.test(e.message)) console.warn(e.message);
      return false;
    }
  })();
  const draw = now => {
    if (!up) return;
    const t = (now / 1000) % 3600,
      b = boom < 0 ? 0 : (now - boom) / 1500;
    if (b >= 1) boom = -1;
    // the place always covers the picture, and all of her stays in it
    const a = cv.width / cv.height,
      tall = Math.min(1, 0.75 / a),
      [mx, fy, h] = stage.at,
      S = Math.min(
        h,
        (tall * (stage.fit ? (a > 0.75 ? 0.7 : 0.77) : a > 0.75 ? 0.78 : 0.85)) / low,
        (a * tall) / (wide * full * 0.97),
      ),
      foot = fy - (1 - low) * S;
    A = [a * tall, tall];
    g.viewport(0, 0, cv.width, cv.height);
    g.uniform2f(u('k'), ...k);
    g.uniform2f(u('A'), ...A);
    g.uniform3f(u('P'), px, py, lamp);
    g.uniform3f(u('B'), mx, foot * tall + (1 - tall) / 2, S);
    g.uniform3f(u('X'), wide, b > 0 && b < 1 ? b : 0, seed);
    g.uniform1f(u('t'), still ? 2.2 : t);
    g.uniform1f(u('V'), V);
    g.uniform3f(u('Z'), ...(still ? [0, 0] : look), lid);
    g.drawArrays(g.TRIANGLES, 0, 3);
  };
  return {
    ready,
    draw,
    stage,
    size(w, h, dpr = Math.min(2, devicePixelRatio || 1)) {
      const m = Math.min(dpr, Math.sqrt(1.5e6 / (w * h))),
        n = `${w}|${h}|${m}`;
      if (n === size) return;
      size = n;
      cv.width = Math.round(w * m);
      cv.height = Math.round(h * m);
      still = false;
    },
    render(now) {
      if (!up || gone) return;
      if (calm()) {
        if (!still) {
          still = true;
          k = [0, 0];
          lamp = lid = 0;
          draw(now);
        }
        return;
      }
      still = false;
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      const aim = to || [Math.sin((now / 1000) * 0.7) * 0.5, Math.sin((now / 1000) * 0.47 + 1) * 0.4];
      for (const i of [0, 1]) k[i] += (aim[i] - k[i]) * (1 - Math.exp(-dt * (to ? 9 : 2.5)));
      if (now > next) {
        blink = now;
        next = now + (Math.random() < 0.2 ? 260 : 2200 + Math.random() * 3600);
      }
      {
        const b = (now - blink) / 210;
        lid = b < 1 ? Math.sin(Math.PI * Math.min(1, b)) ** 0.6 : 0;
      }
      if (next - now > 9000) next = now + 2000;
      {
        const w =
          on || lamp > 0.3
            ? [clamp((px - 0.5) * 2.4, -1, 1), clamp((py - 0.4) * 2.4, -1, 1)]
            : [Math.sin(now / 2300) * 0.6, Math.sin(now / 3100 + 1) * 0.4];
        for (const i of [0, 1]) look[i] += (w[i] - look[i]) * (1 - Math.exp(-dt * 6));
      }
      lamp += (+on - lamp) * (1 - Math.exp(-dt * (on ? 14 : 3.5)));
      draw(now);
    },
    tilt(x, y) {
      to = x == null ? null : [clamp(x, -1, 1), clamp(y, -1, 1)];
    },
    press(x, y, down) {
      px = x;
      py = y;
      on = !!down;
    },
    burst() {
      if (!calm()) {
        boom = performance.now();
        seed = Math.random() * 50;
      }
    },
    reveal(v) {
      V = clamp(v, 0, 1);
      still = false;
    },
    set(x, y, l = 0) {
      k = [x, y];
      lid = l;
    },
    dispose() {
      gone = true;
      up = false;
      for (const x of tex) g?.deleteTexture(x);
      g?.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

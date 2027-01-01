// Browser adaptation of src/render.cjs in the source ZIP.
import {makeMotion} from './motion.mjs';
import {lettering} from './lettering.mjs';

function tint(palette, original, selected) {
  if (selected === original) return palette;
  const color = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const base = color(original), target = color(selected);
  return palette.map(hex => '#' + color(hex).map((value, i) => {
    const result = Math.min(255, Math.max(0, value + target[i] - base[i]));
    return result.toString(16).padStart(2, '0');
  }).join(''));
}

export function makeRenderer(cutouts, keyframes, style) {
  const scene = makeMotion(cutouts, keyframes, style);
  const size = 720;
  const clamp = x => Math.max(0, Math.min(1, x));
  const smooth = x => { x=clamp(x); return x*x*(3-2*x); };
  const easeOut = x => 1-(1-clamp(x))**3;
  const lerp = (a,b,x) => (1-x)*a+b*x;
  const f = x => x.toFixed(2);
  const tau = Math.PI*2;
  const gold = tint(['#fff4bb','#f8cd72','#e7a64e','#ffe188','#fff0a8'], '#f8cd72', style.gold);
  const teal = tint(['#e1fff2','#a6f4d7','#48d3c2','#7aebd2','#68bcae'], '#48d3c2', style.teal);
  const layout = { lettering:179, digits:304, zeroX:300, zeroY:253, sourceX:354, sourceY:394 };
  function rnd(seed){
   return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  }
  function dot(x,y,r,color,alpha=1){
   if(alpha<=0||r<=0)return '';
   return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${color}" opacity="${f(alpha)}"/>`;
  }
  function line(x,y,X,Y,color,width,alpha){
   if(alpha<=0)return '';
   return `<path d="M${f(x)} ${f(y)}L${f(X)} ${f(Y)}" stroke="${color}" stroke-width="${f(width)}" stroke-linecap="round" opacity="${f(alpha)}"/>`;
  }
  function glint(x,y,r,color,a=1,rot=0){
   if(a<=0||r<=0)return '';
   return `<path d="M0 -1 Q.13 -.15 .68 0 Q.13 .15 0 1 Q-.16 .15 -.68 0 Q-.15 -.15 0 -1Z" transform="translate(${f(x)} ${f(y)}) rotate(${rot}) scale(${f(r)})" fill="${color}" opacity="${f(a)}"/>`;
  }
  function ellipse(x,y,rx,ry,fill,alpha){
   return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}" opacity="${f(alpha)}"/>`;
  }
  function defs(){
   return `<defs>
   <linearGradient id="gold" x1="0%" y1="0%" x2="20%" y2="100%">
     <stop stop-color="#f9d783"/>
     <stop offset=".28" stop-color="#fff3be"/>
     <stop offset=".54" stop-color="#efd188"/>
     <stop offset=".83" stop-color="#efba62"/>
     <stop offset="1" stop-color="#d69543"/>
   </linearGradient>
   <radialGradient id="goldHalo"><stop stop-color="#e7a34c" stop-opacity=".66"/><stop offset=".48" stop-color="#dc9b42" stop-opacity=".25"/><stop offset="1" stop-color="#e2a44a" stop-opacity="0"/></radialGradient>
   <radialGradient id="tealHalo"><stop stop-color="#70eacf" stop-opacity=".53"/><stop offset=".5" stop-color="#59cda9" stop-opacity=".22"/><stop offset="1" stop-color="#4cbaa5" stop-opacity="0"/></radialGradient>
   <radialGradient id="headlineBackdrop"><stop stop-color="#051722" stop-opacity=".36"/><stop offset="1" stop-color="#051722" stop-opacity="0"/></radialGradient>
   <linearGradient id="footerFade" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="#061724" stop-opacity="0"/><stop offset="1" stop-color="#061724" stop-opacity=".68"/></linearGradient>
   </defs>`;
  }
  function shell(config){
   const random=rnd(config.seed);
   const particles=Array.from({length:config.count},(_,i)=>{
    const a=tau*i/config.count+(random()-.5)*.23;
    return {
     a, speed:.57+.52*random(), delay:.074*random(),
     life:1.08+.89*random(), width:1.14+1.65*random(),
     trail:13+random()*32, phase:tau*random(),
     jewel:i%7===0,color:config.colors[i%config.colors.length]
    };
   });
   return {...config,particles};
  }
  const fireworks=[
   shell({x:149,y:142,start:style.goldAt,radius:134,count:53,seed:43,colors:gold,halo:'goldHalo'}),
   shell({x:575,y:135,start:style.tealAt,radius:127,count:49,seed:53,colors:teal,halo:'tealHalo'}),
   shell({x:77,y:274,start:style.goldAt+1.14,radius:47,count:19,seed:34,colors:teal,halo:'tealHalo'}),
   shell({x:653,y:267,start:style.tealAt+1.11,radius:43,count:17,seed:63,colors:gold,halo:'goldHalo'})
  ];
  function flight(t,b){
   const duration=.85;
   const p=clamp((t-b.start+duration)/duration);
   const start=b.x<360?b.x+66:b.x-77;
   return [lerp(start,b.x,p)+Math.sin(p*Math.PI)*15,b.y+(1-p)**1.38*380];
  }
  function burst(t,b){
   const dt=t-b.start;
   if(dt<-.85||dt>2.07)return '';
   if(dt<0){
    const [x,y]=flight(t,b);
    let tail='';
    for(let i=1;i<=9;i++){
     const [px,py]=flight(t-i*.014,b);
     const [qx,qy]=flight(t-(i-1)*.014,b);
     tail+=line(px,py,qx,qy,b.colors[i%5],3.1-i*.21,(1-i/10)*.75);
    }
    return tail+ellipse(x,y,13,21,`url(#${b.halo})`,.8)+dot(x,y,2.2,b.colors[0],.98);
   }
   const impact=(1-clamp(dt/.38))**2;
   let text=ellipse(b.x,b.y,32+dt*99,28+dt*87,`url(#${b.halo})`,.85*impact)+glint(b.x,b.y,20*impact,b.colors[0],impact);
   for(const p of b.particles){
    const age=dt-p.delay;
    if(age<0||age>p.life)continue;
    const r=b.radius*p.speed*(1-Math.exp(-2.9*age));
    const grav=44*age**1.65;
    const ux=Math.cos(p.a), uy=Math.sin(p.a);
    const x=b.x+ux*r, y=b.y+uy*r+grav;
    const a=clamp((1-age/p.life)**.69*(.82+.18*Math.cos(17*age+p.phase)));
    for(let j=0;j<4;j++){
     const step=p.trail*(1-.29*age)/4;
     const j0=r-(j+1)*step, j1=r-j*step;
     if(j1<0)continue;
     text+=line(b.x+ux*Math.max(0,j0),b.y+uy*Math.max(0,j0)+grav-(j+1)*2.4,b.x+ux*j1,b.y+uy*j1+grav-j*2.4,p.color,p.width*(1-.12*j),a*(1-.19*j));
    }
    text+=dot(x,y,p.width*.83,p.color,a);
    if(p.jewel && age<.73)text+=ellipse(x,y,7,7,`url(#${b.halo})`,a*.81);
    if(p.jewel){
     text+=glint(x,y,p.width*3.4,p.color,a*(.55+.45*Math.cos(12*age+p.phase)),21);
     text+=dot(x+ux*9,y+uy*9-3,p.width*.39,p.color,a*.85);
    }
   }
   return text;
  }
  const random=rnd(1023);
  const floating=Array.from({length:54},(_,i)=>({x:35+650*random(),y:365+323*random(),seed:random(),phase:tau*random(),r:.55+random()*2,tint:i%3===0?teal:gold}));
  function embers(t){
   return floating.map((p,i)=>{
    const x=p.x+12*Math.sin(t*.88+p.phase);
    const y=p.y-16*Math.sin(t*.68+p.phase);
    const a=(.5+.5*Math.cos(t*2+p.phase))**3*(.3+p.seed*.47)*(.45+.55*smooth((t-1.2)/1.4));
    return (i%8===0?glint(x,y,p.r*2.4,p.tint[1],a):dot(x,y,p.r,p.tint[1],a));
   }).join('');
  }
  function zeroPoint(a,rx=43,ry=52){
   return [layout.zeroX+rx*Math.cos(a),layout.zeroY+ry*Math.sin(a)];
  }
  function ring(t){
   const progress=smooth((t-.49)/1.20);
   if(progress===0||t>2.16)return '';
   const tail=(1-smooth((t-1.77)/.4));
   const a0=-Math.PI/2;
   const end=a0+tau*progress;
   const points=Array.from({length:90},(_,i)=>zeroPoint(lerp(a0,end,i/89)));
   let text='';
   const path='M'+points.map(p=>p.map(f).join(' ')).join('L');
   text+=`<path d="${path}" fill="none" stroke="#dd903d" stroke-width="8" opacity="${f(tail*.21)}"/><path d="${path}" fill="none" stroke="#ffe69c" stroke-width="2.3" stroke-linecap="round" opacity="${f(tail*.96)}"/>`;
   for(let i=0;i<22;i++){
    const a=end-i*.095;
    if(a<a0)break;
    const [x,y]=zeroPoint(a,43+4*Math.sin(i*7.1),52+4*Math.cos(i*7.7));
    text+=dot(x,y,.8+(i%4)*.5,gold[i%5],tail*(1-i/23));
   }
   const [x,y]=zeroPoint(end);
   return text+ellipse(x,y,32,30,'url(#goldHalo)',tail*.87)+glint(x,y,13,gold[0],tail);
  }
  function comet(t){
   const u=(t-.10)/.44;
   if(u<0||u>1.06)return '';
   const loc=p=>[
    lerp(layout.sourceX,layout.zeroX,easeOut(p)) + 80*Math.sin(Math.PI*clamp(p)),
    lerp(layout.sourceY,layout.zeroY-51,easeOut(p))
   ];
   const [x,y]=loc(u);
   let text='';
   for(let i=0;i<14;i++){
    const p=u-i*.06;
    if(p<0||p>1)continue;
    const [X,Y]=loc(p);
    text+=dot(X+Math.sin(i*2)*i*.43,Y,2.9-.15*i,gold[i%5],(1-i/15)*(1-smooth((u-.88)/.18)));
   }
   return text+ellipse(x,y,22,28,'url(#goldHalo)',.8*(1-smooth((u-.91)/.15)))+glint(x,y,8,gold[0],1-smooth((u-.91)/.15));
  }
  function year(t,out){
   let result='';
   const z=smooth((t-1.62)/.61)*out;
   if(z)result+=`<g opacity="${f(z)}" transform="translate(${layout.zeroX} ${layout.zeroY})">
   <path d="M1 -54C32 -54 46 -29 46 0C46 31 27 54 -1 54C-30 54 -47 31 -47 0C-47 -31 -29 -54 1 -54ZM-1 -49C-22 -51 -30 -29 -30 0C-30 30 -20 50 0 50C19 50 30 32 30 0C30 -32 20 -49 -1 -49Z" fill-rule="evenodd" fill="url(#gold)" stroke="#eac378" stroke-width=".65"/>
   </g>`;
   const number=[
    {digit:'2',x:187,start:1.79},
    {digit:'2',x:417,start:1.88},
    {digit:'7',x:531,start:1.98}
   ];
   for(const {digit,x,start} of number){
    const y=smooth((t-start)/.54);
    if(!y)continue;
    result+=`<g opacity="${f(y*out)}" transform="translate(${x} ${f(layout.digits+19*(1-y))}) scale(1.03 1.19)">
      <g fill="url(#gold)">${lettering[digit]}</g></g>`;
   }
   return result;
  }
  function title(t,out){
   const a=smooth((t-1.77)/.61)*out;
   if(!a)return '';
   return `<g opacity="${f(a)}">
   <g fill="#fff3db" transform="translate(360 ${layout.lettering+4*(1-a)})">${lettering.title}</g>
   <path d="M190 322q36 2 70 0m201 0q31 2 69 0" fill="none" stroke="#e6b464" stroke-width="1" opacity=".60"/>
   ${glint(360,323,9,'#f8d180',.92)}${dot(343,323,1.5,'#edbf78',.82)}${dot(377,323,1.5,'#edbf78',.82)}
   </g>`;
  }
  function shot(t,pixels){
   const revealTime=t-(style.revealAt-1.77);
   const leaving=1-smooth((t-6.22)/.7);
   const lPulse=.19*Math.exp(-10*(t-style.goldAt-.05)**2)+.065*Math.exp(-7*(t-2.90)**2);
   const rPulse=.18*Math.exp(-11*(t-style.tealAt-.05)**2)+.06*Math.exp(-9*(t-3.14)**2);
   const glyphs=year(revealTime,leaving)+title(revealTime,leaving);
   const shines=[{x:235,y:165,tm:3.83},{x:329,y:219,tm:4.31},{x:535,y:252,tm:4.83}].map(o=>{
    const a=Math.max(0,1-Math.abs(t-o.tm)/.34)**2;
    return glint(o.x,o.y,14*a,'#fff5c1',a);
   }).join('');
   return `<svg xmlns="http://www.w3.org/2000/svg" width="${pixels}" height="${pixels}" viewBox="0 0 ${size} ${size}">${defs()}
    ${ellipse(360,268,320,201,'url(#headlineBackdrop)',.78*smooth((t-1.0)/1.0)*leaving)}
    ${scene(t)}
    ${ellipse(172,478,195,164,'url(#goldHalo)',lPulse)}
    ${ellipse(561,477,195,170,'url(#tealHalo)',rPulse)}
    ${fireworks.map(b=>burst(t,b)).join('')}
    ${embers(t)}
    ${comet(revealTime)}${ring(revealTime)}${glyphs}${shines}
    <rect y="668" height="52" width="720" fill="url(#footerFade)"/>
    <g fill="#fff1ce" opacity=".90" transform="translate(361 698)">${lettering.brand}</g>
   </svg>`;
  }
  return shot;
}

// Browser adaptation of src/motion.cjs in the source ZIP.
export function makeMotion(cutout, keyframes, style) {
  const clamp=x=>Math.max(0,Math.min(x,1));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
  const lerp=(a,b,x)=>a+(b-a)*x;
  const f=x=>x.toFixed(2);
  function sprite(name,transform){
   return `<image width="720" height="720" href="${cutout[name]}" transform="${transform}"/>`;
  }
  function glint(x,y,r,color,a){
   return `<path d="M0 -1 Q.15 -.15 .78 0 Q.15 .15 0 1 Q-.15 .15 -.78 0 Q-.15 -.15 0 -1Z" transform="translate(${f(x)} ${f(y)}) scale(${f(r)})" fill="${color}" opacity="${f(clamp(a))}"/>`;
  }
  function oval(x,y,w,h,fill,a){
   return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(w)}" ry="${f(h)}" fill="${fill}" opacity="${f(clamp(a))}"/>`;
  }
  function hop(t,start,len){
   const u=clamp((t-start)/len);
   return Math.sin(Math.PI*u)**1.28;
  }
  function track(t,keys){
   let first=keys.findIndex(key=>key[0]>t)-1;
   if(t<keys[0][0])return keys[0].slice(1);
   if(t>=keys.at(-1)[0])return keys.at(-1).slice(1);
   first=Math.max(0,first);
   const i=first;
   const k0=keys[Math.max(0,i-1)],k1=keys[i],k2=keys[i+1],k3=keys[Math.min(keys.length-1,i+2)];
   const w=(t-k1[0])/(k2[0]-k1[0]);
   const out=[];
   for(let j=1;j<k1.length;j++){
    const pd=k2[0]-k1[0];
    const v1=(k2[j]-k0[j])/(k2[0]-k0[0])*pd;
    const v2=(k3[j]-k1[j])/(k3[0]-k1[0])*pd;
    const a=2*(k1[j]-k2[j])+v1+v2, b=3*(k2[j]-k1[j])-2*v1-v2;
    out.push(((a*w+b)*w+v1)*w+k1[j]);
   }
   return out;
  }
  function vehicle(t){
   const start=keyframes.departure, enter=keyframes.arrival;
   const departEnd=start.at(-1)[0], arrivalStart=enter[0][0], arriveEnd=enter.at(-1)[0];
   if(t<start[0][0])return start[0].slice(1);
   if(t<=departEnd)return track(t,start);
   if(t<arrivalStart)return start.at(-1).slice(1);
   if(t<arriveEnd)return track(t,enter);
   const idle=ease((t-arriveEnd)/.28);
   const phase=(t-arriveEnd)*2.7;
   const ending=1-ease((t-6.3)/.6);
   return [0,Math.sin(phase)*5.4*idle*ending,Math.sin(phase+1)*1.25*idle*ending,1];
  }
  function transformVehicle(t){
   const [dx,dy,angle,scale]=vehicle(t);
   return `translate(${f(350+dx)} ${f(475+dy)}) rotate(${f(angle)}) scale(${f(scale)}) translate(-350 -475)`;
  }
  function transformedPoint(x,y,t){
   const [dx,dy,a,s]=vehicle(t);
   const ar=a*Math.PI/180;
   const u=(x-350)*s,v=(y-475)*s;
   return [350+dx+Math.cos(ar)*u-Math.sin(ar)*v,475+dy+Math.sin(ar)*u+Math.cos(ar)*v];
  }
  function glow(t){
   let tail='';
   for(let j=1;j<=23;j++){
    const lag=j*.023;
    const ago=t-lag;
    if(ago<.28||ago>2.95||Math.abs(ago-keyframes.arrival[0][0])<.055)continue;
    if(t>keyframes.arrival[0][0] && ago<keyframes.departure.at(-1)[0])continue;
    const [x,y]=transformedPoint(260,529,ago);
    const strength=(1-j/24)*Math.min(1,Math.abs(vehicle(ago)[0])/78+.1)*.9;
    const tint=j%3===0?'#f5ca79':'#8ee7cf';
    const rad=1.15+(j%5)*.43;
    tail+=oval(x-4-j*.65,y+Math.sin(j*1.8)*5,rad,rad,tint,strength);
    if(j%5===0)tail+=glint(x-4-j*.65,y+Math.sin(j)*9,4.2,tint,strength*.7);
    if(j<11 && j%3===0)tail+=oval(x-11,y,20,11,'url(#tealHalo)',strength*.48);
   }
   const jet=t*18*Math.PI/7;
   for(const [i,[x,y]] of [[311,553],[392,553]].entries()){
    const [X,Y]=transformedPoint(x,y,t);
    const pulse=.65+.26*Math.sin(jet+i)**2;
    tail+=oval(X,Y+6,30,28,'url(#tealHalo)',pulse*.85);
    tail+=oval(X,Y+1,16,5,'url(#tealHalo)',pulse);
    for(let j=0;j<6;j++){
     const q=(t*2+j/6+.3*i)%1;
     const drift=Math.sin(j*14+q*3)*22*q+q*(t<2.8?-13:0);
     tail+=oval(X+drift,Y+q*37,1.7*(1-q)+.19,1.5*(1-q)+.19,'#9cf3dc',pulse*(1-q)*.85);
    }
   }
   return tail;
  }
  function sparkleOnLens(t){
   const oldShift=style.tealAt-1.99;
   const p=hop(t,2.12+oldShift,.53);
   const q=hop(t,3.02,.29)*.67;
   return glint(495,415,16*(p+q),'#fff5cd',p+q)+glint(504,408,6.5*p,'#c3ffe1',p*.83);
  }
  function blink(t){
   const youngShift=style.goldAt-1.75;
   const b=Math.max(hop(t,1.73+youngShift,.20),hop(t,3.65,.20),hop(t,5.25,.18));
   if(b<.06)return '';
   const eyes=[
    [181,533,16.7,18.5,-20,'#a8a950'],
    [219,519,11.8,18.5,-33,'#c2bd64']
   ];
   return eyes.map(([x,y,rx,ry,angle,color])=>{
     return `<g opacity="${f(clamp(b*1.23))}" transform="translate(${x} ${y}) rotate(${angle})">
     <ellipse rx="${rx}" ry="${ry}" fill="${color}"/>
     <path d="M${-rx*.76} 2Q0 12 ${rx*.76} 2" fill="none" stroke="#66582e" stroke-width="1.65" stroke-linecap="round"/>
     </g>`;
   }).join('');
  }
  function scene(t){
   const youngShift=style.goldAt-1.75, oldShift=style.tealAt-1.99;
   const youngStartle=hop(t,1.69+youngShift,.34);
   const youngHop=hop(t,2.25+youngShift,.62);
   const youngBounce=hop(t,2.74+youngShift,.43);
   const youngAwake=ease((t-1.92-youngShift)/.36)*(1-ease((t-5.63)/.84));
   const y=-23*youngStartle-31*youngHop-8*youngBounce;
   const x=-7*youngStartle+5*youngHop-2*youngBounce;
   const turn=-5*youngStartle-7*youngAwake+4*youngHop;
   const sx=1+.011*youngHop-.04*youngStartle;
   const sy=1-.031*hop(t,1.54+youngShift,.22)+.023*youngHop;
   const young=`translate(${f(144+x)} ${f(629+y)}) rotate(${f(turn)}) scale(${f(sx)} ${f(sy)}) translate(-144 -629)`;
   const anticipation=.58*hop(t,1.85+oldShift,.30);
   const lift=ease((t-1.92-oldShift)/.53)*(1-ease((t-5.25)/1.0));
   const nod=hop(t,2.33+oldShift,.75)-.47*hop(t,3.11+oldShift,.48);
   const old=`translate(${f(584-3.5*lift)} ${f(626-2*anticipation)}) rotate(${f(2.8*anticipation+3.5*lift-3.4*nod)}) translate(-584 -626)`;
   const hand=`rotate(${f(-24*(1-lift)+3.8*nod)} 519 505)`;
   let text=`<defs><radialGradient id="groundShade"><stop stop-color="#00141b" stop-opacity=".9"/><stop offset=".61" stop-color="#001420" stop-opacity=".5"/><stop offset="1" stop-color="#001420" stop-opacity="0"/></radialGradient></defs>`;
   text+=oval(142+x,631,92+(-y*.29),21,'url(#groundShade)',.78+.012*y);
   text+=oval(589-3.5*lift,630,93,22,'url(#groundShade)',.84);
   const [dx,dy]=vehicle(t);
   if(Math.abs(dx)<255)text+=oval(355+dx,612,104,22,'url(#groundShade)',.51*clamp(1+dy/160));
   text+=glow(t);
   text+=`<g transform="${young}">${sprite('young','')}${blink(t)}</g>`;
   text+=`<g transform="${old}"><g transform="${hand}">${sprite('arm','')}${sparkleOnLens(t)}</g>${sprite('old','')}</g>`;
   text+=sprite('pip',transformVehicle(t));
   return text;
  }
  return scene;
}

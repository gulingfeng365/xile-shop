// Local fictional scenery stylizations. No weapons, particles with trajectories,
// authoritative actors, world fixtures, hit detection or case effects.
// These visual-only helpers intentionally have no imported map/equipment
// code. The deployed Pages gallery does not ship the map's armory renderer.
function displayCueAge(localAge,eventAt,clock){
 if(clock===undefined)return localAge;
 if(clock?.paused!==false||![1.5,50].includes(clock.rate)||
    !Number.isSafeInteger(eventAt)||eventAt<0||!Number.isFinite(clock.worldMs)||
    clock.worldMs<eventAt||clock.worldMs>Number.MAX_SAFE_INTEGER)return Infinity;
 return Math.max(localAge,(clock.worldMs-eventAt)/clock.rate)
}
function displayFxReducedMotion(){
 return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true
}
function drawDisplayHaze(ctx,x,y,radius,alpha,pigment){
 ctx.globalAlpha=alpha;ctx.fillStyle=pigment;
 ctx.beginPath();ctx.ellipse(x,y,radius,radius*.65,-.23,0,2*Math.PI);ctx.fill()
}

const variant=(id,label,geometry,tone)=>Object.freeze({id,label,geometry,tone});
const types=Object.freeze({
 burst:Object.freeze([
  variant('burst-orbit','星环','ring-pair','#efae73'),
  variant('burst-petal','绽瓣','petals','#efa67c'),
  variant('burst-tail','彗尾','dashes','#eebb7c'),
  variant('burst-cross','回声','soft-cross','#ecb288'),
  variant('burst-rosette','花火','rosette','#e5b485')
 ]),
 haze:Object.freeze([
  variant('haze-bank','薄云','bank','#b6c3cd'),
  variant('haze-rise','棉云','rise','#afc7cf'),
  variant('haze-curl','雾旋','curl','#b4b4c6'),
  variant('haze-low','伏雾','low','#b7c8ca'),
  variant('haze-lobes','散云','lobes','#bec2cc')
 ]),
 discomfort:Object.freeze([
  variant('discomfort-vignette','眼涩提示','inside-edge','#a9b1c5'),
  variant('discomfort-wave','轻雾提示','wave','#a6b9c4'),
  variant('discomfort-leaf','护眼提示','leaf','#bac0a6'),
  variant('discomfort-corners','视野提示','corners','#adb2ce'),
  variant('discomfort-dots','注意提示','beads','#b4bbc6')
 ]),
 alert:Object.freeze([
  variant('alert-frame','震响提示','frame','#d7c589'),
  variant('alert-bell','钟响提示','bell','#d5bc8d'),
  variant('alert-corner','短响提示','diamond','#dbca9c'),
  variant('alert-emblem','警示标','shield','#c7c4a0'),
  variant('alert-underline','提示条','underline','#e2c89d')
 ])
});
export const gameFieldVariants=Object.freeze(Object.entries(types).flatMap(([kind,list])=>
 list.map(x=>Object.freeze({...x,kind}))));
const known=new Map(gameFieldVariants.map(v=>[v.id,v]));

// Timings are display frame timings. Silence mode never produces blur,
// high-alpha frames, abrupt bright overlays, or a flashing animation.
const frames=Object.freeze({burst:760,haze:1600,discomfort:1050,alert:820});
const bounded=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
export function fieldCueVisual(preset,{age,eventAt,clock,enabled=true,reduced=false}={}){
 const v=known.get(preset);
 if(!v||!enabled||!bounded(age,0,6000))return null;
 const since=displayCueAge(age,eventAt,clock),limit=frames[v.kind];
 if(since>=limit)return null;
 const t=since/limit;
 return {preset:v.id,kind:v.kind,geometry:v.geometry,tone:v.tone,
  radius:reduced?19:14+(v.kind==='haze'?9:14)*t,
  opacity:(v.kind==='alert'?.27:v.kind==='discomfort'?.22:.34)*(1-t),
  softened:v.kind==='discomfort'&&!reduced}
}

const drawn=(ctx,angle,width,offset)=>{
 ctx.save();ctx.rotate(angle);ctx.beginPath();ctx.moveTo(offset,0);ctx.lineTo(offset+width,0);ctx.stroke();ctx.restore()
};
const poly=(ctx,points)=>{
 ctx.beginPath();ctx.moveTo(...points[0]);for(const point of points.slice(1))ctx.lineTo(...point);ctx.closePath();ctx.stroke()
};
const conf=Object.freeze({
 bank:[[0,0,14],[12,-5,11],[-9,1,8]],rise:[[1,-8,13],[-3,5,11],[8,-17,7]],
 curl:[[1,3,12],[8,-7,10],[-6,-5,7]],low:[[-11,7,10],[3,6,14],[11,4,7]],
 lobes:[[-9,-8,8],[10,3,11],[0,9,8],[7,-11,6]]
});
const ring=(c,x,y,r)=>{
 c.beginPath();c.ellipse(x,y,r,r*.63,0,0,2*Math.PI);c.stroke()
};

export function drawFieldCue(ctx,id,x,y,timing={}){
 if(!bounded(x,-100000000,100000000)||!bounded(y,-100000000,100000000))return false;
 const a=fieldCueVisual(id,{reduced:displayFxReducedMotion(),...timing});
 if(!a)return false;
 const r=a.radius,s=a.geometry;
 ctx.save();ctx.translate(x,y);ctx.strokeStyle=a.tone;ctx.globalAlpha=a.opacity;ctx.lineWidth=2;
 try{
  if(a.kind==='haze'){
   for(const [u,v,size] of conf[s])drawDisplayHaze(ctx,u,v,size*r/19,a.opacity*.41,a.tone)
  }else if(a.kind==='burst'){
   if(s==='ring-pair'){ring(ctx,0,0,r);ring(ctx,0,0,r*.58)}
   else if(s==='petals')for(let i=0;i<5;i++)ring(ctx,Math.cos(i*1.26)*9,Math.sin(i*1.26)*9,8);
   else if(s==='dashes')for(let i=0;i<6;i++)drawn(ctx,(i-2.5)*.55,r*.58,8);
   else if(s==='soft-cross')for(let i=0;i<4;i++)drawn(ctx,i*Math.PI/2,r*.67,5);
   else{
    ring(ctx,0,0,r*.39);
    for(let i=0;i<8;i++)drawn(ctx,i*Math.PI/4,r*.24,r*.76)
   }
  }else if(a.kind==='discomfort'){
   // A local optional vignette drawn with soft translucent edges. The HUD,
   // page, or other characters' world view are unaffected.
   if(a.softened&&typeof ctx.filter==='string')ctx.filter='blur(1.4px)';
   if(s==='inside-edge'){ring(ctx,0,0,r);ring(ctx,0,0,r*.7)}
   else if(s==='wave'){drawn(ctx,.28,r*1.4,-r*.7);drawn(ctx,-.28,r*1.4,-r*.7)}
   else if(s==='leaf')poly(ctx,[[0,-r],[-r*.66,0],[0,r*.45],[r*.49,0]]);
   else if(s==='corners')for(let i=0;i<4;i++)drawn(ctx,i*Math.PI/2+.3,r*.43,r*.67);
   else for(let i=0;i<3;i++)ring(ctx,(i-1)*11,0,3+i)
  }else{
   // One low-opacity sign, not a white flash or a repeated frame change.
   if(s==='frame')ctx.strokeRect(-r,-r*.56,2*r,r*1.12);
   else if(s==='bell')poly(ctx,[[0,-r],[-r*.63,r*.42],[r*.63,r*.42]]);
   else if(s==='diamond')poly(ctx,[[0,-r*.8],[r,0],[0,r*.8],[-r,0]]);
   else if(s==='shield')poly(ctx,[[-r*.9,-r*.58],[r*.9,-r*.58],[r*.67,r*.19],[0,r*.71],[-r*.67,r*.19]]);
   else{drawn(ctx,0,r*1.7,-r*.85);ring(ctx,0,-5,4)}
  }
  return true
 }finally{ctx.restore()}
}

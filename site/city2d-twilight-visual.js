// Rendering-only dusk/dawn interpolation. Never use a light mix as time,
// headlamp control, access, hit geometry, or a map state.
export const visualLightMix=value=>value===true?1:value===false?0:Number.isFinite(value)?Math.max(0,Math.min(1,value)):0;
// A bounded 1%-colour bucket for the existing orbit sprite LRU. The old
// endpoints are retained verbatim; no unbounded per-frame cache keys.
export const orbitLightMix=value=>Math.round(visualLightMix(value)*100)/100;
export function twilightColor(day,night,value){
 const mix=visualLightMix(value);
 if(mix===0||day===night)return day;
 if(mix===1)return night;
 const a=parseInt(day.slice(1),16),b=parseInt(night.slice(1),16);
 const part=shift=>Math.round((a>>shift&255)*(1-mix)+(b>>shift&255)*mix);
 return '#'+((part(16)<<16)|(part(8)<<8)|part(0)).toString(16).padStart(6,'0')
}
// Reuse the original lamp's one paint pass, including fractional camera
// transforms and anti-aliasing. The forwarding context substitutes only
// its day-lens fill; all original outlines and drawing methods stay intact.
const lampContexts=new WeakMap();
export function drawStreetLightTwilight(c,p,x,y,value,draw){
 const mix=visualLightMix(value);
 if(mix===0||mix===1){draw(c,p,x,y,mix===1);return}
 let state=lampContexts.get(c);
 if(!state){
  state={color:'#e8d7aa',methods:new Map()};
  state.proxy=new Proxy(c,{
   get(target,key){
    const v=Reflect.get(target,key,target);
    if(typeof v!=='function')return v;
    if(!state.methods.has(v))state.methods.set(v,v.bind(target));
    return state.methods.get(v)
   },
   set(target,key,value){return Reflect.set(target,key,key==='fillStyle'&&value==='#e8d7aa'?state.color:value,target)}
  });
  lampContexts.set(c,state)
 }
 state.color=twilightColor('#e8d7aa','#ffd984',mix);
 draw(state.proxy,p,x,y,false)
}
// A bounded twilight-only raster LRU. Six entries maximum; total
// backing pixels (including its cutout) <= a single 362×8192 allocation.
// The original tower's 20-entry and orbit's 20M-pixel LRUs are unchanged.
const mixed=new Map(),maxHeight=8192,maxEntries=6;
let used=0,cutout;
function release(entry){used-=entry.H;entry.b.width=entry.b.height=0}
function clearTwilight(){
 if(!mixed.size&&!cutout)return;
 for(const entry of mixed.values())release(entry);
 mixed.clear();if(cutout){cutout.width=cutout.height=0;cutout=null}
}
function makeRoom(extra,protect){
 while(mixed.size&&used+(cutout?.height||0)+extra>maxHeight){
  const item=[...mixed].find(([,entry])=>entry!==protect);
  if(!item)return false;
  mixed.delete(item[0]);release(item[1])
 }
 return used+(cutout?.height||0)+extra<=maxHeight
}
function paintMixed(c,b,W,H,left,top,lot,u,v,x,y,target,focus,fade){
 if(!fade){c.drawImage(b,left,top,W,H);return}
 // Exactly the existing north-facing renderer's *paint* mask. Blend first
 // and feather once: multiplying by the same mask commutes with a
 // premultiplied endpoint blend. No path, hit or ownership geometry here.
 const hides=(a,b)=>b<v-6&&b>v-H&&Math.abs(a-u-14)<lot.w*1.16;
 const player=hides(x,y),goal=target&&hides(target[0],target[1]);
 const holes=focus.filter(([u,v])=>hides(u,v));
 if(!player&&!goal&&!holes.length){c.drawImage(b,left,top,W,H);return}
 const points=holes.map(([a,b])=>[a,b,247]);
 if(player)points.push([x,y,277]);
 if(goal)points.push([target[0],target[1],175]);
 const start=Math.max(0,Math.floor(Math.min(...points.map(([,b,r])=>b-top-21-r))));
 const end=Math.min(H,Math.ceil(Math.max(...points.map(([,b,r])=>b-top-21+r))));
 const height=end-start;
 if(!cutout||cutout.height<height){
  const h=Math.max(384,height);
  // Never evict the raster being painted, including when a moving view
  // requires a taller feathered strip than the previous frame.
  const keep=[...mixed.values()].find(entry=>entry.b===b);
  const extra=h-(cutout?.height||0);
  if(!makeRoom(extra,keep))return false;
  cutout??=document.createElement('canvas');cutout.width=W;cutout.height=h
 }
 if(start)c.drawImage(b,0,0,W,start,left,top,W,start);
 if(end<H)c.drawImage(b,0,end,W,H-end,left,top+end,W,H-end);
 const g=cutout.getContext('2d');
 g.save();g.clearRect(0,0,W,height);g.drawImage(b,0,-start);
 g.globalCompositeOperation='destination-out';
 for(const [a,v,r] of points){
  const X=a-left,Y=v-top-start-21;
  const fade=g.createRadialGradient(X,Y,0,X,Y,r);
  fade.addColorStop(0,'rgba(0,0,0,.98)');fade.addColorStop(.48,'rgba(0,0,0,.91)');fade.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=fade;g.fillRect(X-r,Y-r,2*r,2*r)
 }
 g.restore();c.drawImage(cutout,0,0,W,height,left,top+start,W,height)
}
export function drawElevationTwilight(c,tile,lot,x,y,value,target,focus=[],fade=true,draw,extent){
 const mix=orbitLightMix(value);
 const ordinary=()=>draw(c,tile,lot,x,y,mix>=.5,target,focus,fade);
 if(mix===0||mix===1){clearTwilight();ordinary();return}
 const W=362,H=extent(lot);
 if(!Number.isInteger(H)||H<1||H>maxHeight){ordinary();return}
 const u=tile.x+lot.u,v=tile.y+lot.v,left=u-157,top=v-H+14;
 const key=JSON.stringify([lot.plotId,lot.id,lot.use,lot.w,lot.tower,u,v,H]);
 let entry=mixed.get(key);
 if(entry)mixed.delete(key);
 if(!entry){
  if(mixed.size>=maxEntries){const [id,art]=mixed.entries().next().value;mixed.delete(id);release(art)}
  if(!makeRoom(H)){ordinary();return}
  const b=document.createElement('canvas');b.width=W;b.height=H;
  entry={b,H,mix:null};used+=H
 }
 mixed.set(key,entry);
 if(entry.mix!==mix){
  const g=entry.b.getContext('2d');
  g.save();g.clearRect(0,0,W,H);g.translate(-left,-top);
  g.globalCompositeOperation='source-over';g.globalAlpha=1-mix;
  draw(g,tile,lot,x,y,false,null,[],false);
  g.globalCompositeOperation='lighter';g.globalAlpha=mix;
  draw(g,tile,lot,x,y,true,null,[],false);
  g.restore();entry.mix=mix
 }
 if(paintMixed(c,entry.b,W,H,left,top,lot,u,v,x,y,target,focus,fade)===false)ordinary()
}

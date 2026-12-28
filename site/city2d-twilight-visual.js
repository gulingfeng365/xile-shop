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

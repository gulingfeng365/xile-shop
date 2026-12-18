import {drawFieldCue,gameFieldVariants} from './city2d-field-cue.js';

const pureDisplayItem='range-glow-launcher';
const groups=Object.freeze({burst:'焰环',haze:'烟景',discomfort:'柔化提示',alert:'安静警示'});
const labels=new Map(gameFieldVariants.map(v=>[v.id,v]));
export const ownsFieldPreview=owned=>Array.isArray(owned)&&owned.includes(pureDisplayItem);

// This is a preview of visual art for an already-owned fictional item. The
// read callback is the existing private inventory read, not a spend or firing
// callback. There is no command endpoint or world position in the preview.
export function bindRangeFieldPreview({host,choice,canvas,button,status,readOwned,
 active=()=>!document.hidden,frame=requestAnimationFrame,cancel=cancelAnimationFrame}){
 if(!host||!choice||!canvas||!button||!status)return null;
 const c=canvas.getContext('2d');
 if(!c)return null;
 let allowed=false,ticket=0,schedule=null;
 const doc=host.ownerDocument;
 for(const [kind,label] of Object.entries(groups)){
  const group=doc.createElement('optgroup');group.label=label;
  for(const v of gameFieldVariants.filter(x=>x.kind===kind)){
   const opt=doc.createElement('option');opt.value=v.id;opt.textContent=v.label;group.append(opt)
  }
  choice.append(group)
 }
 const clear=()=>c.clearRect(0,0,canvas.width,canvas.height);
 function stop(){
  ticket++;
  if(schedule!==null){cancel(schedule);schedule=null}
  button.disabled=false;clear()
 }
 function setOwned(list){
  stop();allowed=active()&&ownsFieldPreview(list);
  host.hidden=!allowed;
  if(!allowed)host.open=false;
  status.textContent=''
 }
 function valid(n){return allowed&&active()&&host.open&&n===ticket}
 choice.addEventListener('change',()=>{stop();status.textContent=''});
 host.addEventListener('toggle',()=>{if(!host.open){stop();status.textContent=''}});
 button.addEventListener('click',async()=>{
  stop();
  const id=choice.value,n=ticket,kind=labels.get(id);
  if(!kind||!valid(n))return;
  button.disabled=true;status.textContent='正在核对流光道具归属…';
  try{
   const owned=await readOwned();
   if(!valid(n))return;
   if(!ownsFieldPreview(owned)){setOwned([]);return}
   status.textContent='仅预览：'+groups[kind.kind]+' · '+kind.label+'，不消耗物品。';
   let start;
   function paint(now){
    schedule=null;
    if(!valid(n)){clear();return}
    if(start===undefined)start=now;
    clear();
    if(drawFieldCue(c,id,canvas.width*.5,canvas.height*.55,{age:Math.max(0,now-start)}))
     schedule=frame(paint);
    else button.disabled=false
   }
   schedule=frame(paint)
  }catch{
   if(valid(n)){stop();status.textContent='暂时无法核对归属，未播放预览。'}
  }
 });
 return {setOwned};
}

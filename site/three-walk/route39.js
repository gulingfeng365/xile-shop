// One source of landmark names, doors and target URLs: geometry.places.
// Load the same obstacle-aware pedestrian planner as the compatibility map.
import '/explore-waypoint.js?v=m47-room1';
// Every authored landmark has a procedural interior fallback. External pages
// remain available through their existing URLs after leaving the room.
// Every generated place has a deterministic local doorway. Keep the route
// layer open so the 3D walker can enter any building, including new districts.
export const isLocal=place=>Boolean(place?.url&&place?.kind&&Number.isFinite(place?.doorX)&&Number.isFinite(place?.front));
export function mountRoutes({view,pose,places,canWalk,bounds,onOpen,onChange}){
  const $=id=>document.getElementById(id);
  const local=places.filter(isLocal).sort((a,b)=>b.z-a.z);
  // Draw the left/right storefronts in actual north-to-south street order.
  const west=local.filter(b=>b.x<0),east=local.filter(b=>b.x>=0);
  const planner=window.XileWaypoints;
  const button=document.createElement('button');
  button.type='button';button.id='walk-route';button.textContent='路线';
  button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-keyshortcuts','M');
  const label=document.createElement('div');
  label.id='exp-waypoint-label';label.hidden=true;
  const dialog=document.createElement('dialog');
  dialog.id='walk-destinations';dialog.setAttribute('aria-labelledby','walk-route-heading');
  dialog.innerHTML='<header><strong id="walk-route-heading">银杏路 · 步行导航</strong><button type="button" id="walk-route-close">关闭</button></header>'+
   '<p>北 ↑　选择目的地，跟随指引步行到门前。</p><div class="local-stops"></div>'+
   '<button type="button" id="exp-clear-waypoint" hidden>结束导航</button>'+
   '<details><summary>原有服务页面 · 直接前往</summary><div class="outside-stops"></div></details>';
  $('hud').append(button,label);
  view.append(dialog);
  let door=null,paused=false;
  const coordinate=b=>({x:b.doorX,z:b.front+(b.south?1.35:-1.35)});
  planner.configure({
    bounds,
    walkable:canWalk,
    resolve:(href,target)=>target?.x!==undefined?{x:target.x,z:target.z}:coordinate(local.find(b=>b.url===href)),
    canArrive:href=>door?.url===href&&door.id===planner.goal()?.placeId
  });
  const pairs=[];
  for(let i=0;i<Math.max(west.length,east.length);i++){
    if(west[i])pairs.push(west[i]);
    if(east[i])pairs.push(east[i]);
  }
  function travel(near,hidden){
    door=near;paused=hidden;
    button.hidden=paused;label.hidden=paused||!planner.goal();
    if(label.hidden)return;
    planner.travel(pose,pose.a,performance.now());
    if(label.textContent.startsWith('暂时没有'))
      label.textContent='此处暂时无法规划，请移动后重选目的地。';
    // Many Android/system fonts omit the corner arrows. Use a readable instruction.
    const direction={'↰':'左转','↱':'右转','↓':'回头','↑':'直行'}[label.textContent[0]];
    if(direction)label.textContent=direction+label.textContent.slice(1);
  }
  for(const b of pairs){
    const option=document.createElement('button');
    option.type='button';option.textContent=b.name;option.dataset.route=b.url;option.dataset.placeId=b.id;
    option.addEventListener('click',()=>{
      planner.set({name:b.name,href:b.url,placeId:b.id,...coordinate(b)},pose);
      dialog.close();travel(door,paused);onChange();
    });
    dialog.querySelector('.local-stops').append(option);
  }
  for(const b of places.filter(p=>!p.lotId&&p.url)){
    const link=document.createElement('a');
    link.href=b.url;link.textContent=b.name+' ↗';dialog.querySelector('.outside-stops').append(link);
  }
  function open(){
    if(button.hidden||document.fullscreenElement!==view||document.querySelector('dialog[open]'))return;
    onOpen();const goal=planner.goal();
    for(const option of dialog.querySelectorAll('[data-route]'))option.setAttribute('aria-pressed',String(option.dataset.placeId===goal?.placeId));
    dialog.querySelector('details').open=false;dialog.showModal();dialog.scrollTop=0;
  }
  button.addEventListener('click',open);
  $('walk-route-close').addEventListener('click',()=>dialog.close());
  $('exp-clear-waypoint').addEventListener('click',()=>{planner.reset();label.hidden=true;dialog.close();});
  dialog.addEventListener('close',()=>button.focus({preventScroll:true}));
  function key(e){
    if(view.dataset.interior==='true'||e.ctrlKey||e.altKey||e.metaKey)return;
    const k=e.key.toLowerCase();
    if(dialog.open){
      if(!e.repeat&&(k==='m'||k==='escape')){e.preventDefault();dialog.close();}
      e.stopImmediatePropagation();return;
    }
    if(!e.repeat&&k==='m'&&!document.querySelector('dialog[open]')&&!button.hidden){e.preventDefault();open();}
  }
  window.addEventListener('keydown',key,true);
  return {travel,dispose(){
    window.removeEventListener('keydown',key,true);
    if(dialog.open)dialog.close();
    planner.reset();planner.configure(null);
    button.remove();label.remove();dialog.remove();
  }};
}

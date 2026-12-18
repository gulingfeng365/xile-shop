// Isolation dependency probe only. Never import this module from site/ or a Worker.
// All actor positions and outcomes below belong to a disposable game scene.
import {blocker,lakeFooting,lakePace,lakeReturnPoint,parkLakeSurface} from '../../site/city2d-geometry.js';

const fixtureTag='shore-aid-demo';
const status={
 idle:'离线演示：可发出岸边援助请求。',
 waiting:'离线演示：等待同一地图的岸边测试 NPC 回应。',
 guiding:'离线演示：同一地图的测试 NPC 已回应，角色正在向岸边移动。',
 exited:'离线演示：角色已实际离开水域。',
 blocked:'离线演示：路线受阻，角色未离开水域。',
 outside:'离线演示：角色不在实际湖面，未发出请求。',
};
const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)?{x:p.x,y:p.y}:null;
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

export function createLakeShoreAidFixture({world,mapId,start}){
 if(!world?.at||typeof mapId!=='string'||!mapId)throw new TypeError('disposable map required');
 let actor=point(start);
 if(!actor)throw new TypeError('fixture start required');
 const lake=world.at(actor.x,actor.y);
 const onLakeTile=p=>world.at(p.x,p.y)?.key===lake?.key;
 const water=p=>onLakeTile(p)?lakeFooting(world.at(p.x,p.y),p.x,p.y):null;
 const clear=(p,final=false)=>onLakeTile(p)&&blocker('street',p.x,p.y,world,true,!final)===undefined;
 const shore=()=>lakeReturnPoint(world.at(actor.x,actor.y),actor.x,actor.y,(x,y,final)=>clear({x,y},final));
 let phase=water(actor)?'idle':'outside',guide=null,resident=null;

 function view(){
  return {mode:fixtureTag,mapId,tileKey:lake?.key,actor:{...actor},water:water(actor)?.kind??null,
   resident:resident?{...resident}:null,phase,status:status[phase],canRequest:phase==='idle'};
 }
 function request(){
  if(phase!=='idle'||!water(actor))return false;
  phase='waiting';
  return true;
 }
 function hear(npc){
  const p=point(npc);
  // Same fictional map, visible same-tile dry NPC, and near a genuinely reachable bank.
  if(phase!=='waiting'||npc?.mode!==fixtureTag||npc.mapId!==mapId||typeof npc.name!=='string'||
     !npc.name.trim()||!p||!clear(p,true)||water(p))return false;
  const to=shore();
  if(!to||gap(p,to)>24)return false;
  guide=to;resident={...p,name:npc.name.trim()};phase='guiding';
  return true;
 }
 function step(dt){
  if(phase!=='guiding'||!Number.isFinite(dt)||dt<=0)return false;
  const previous=actor,dist=gap(guide,previous),foot=water(previous);
  if(!foot||!clear(guide,true)){phase='blocked';return false;}
  // Demo pacing only. Never publish or persist this position.
  const scale=Math.min(1,Math.min(.04,dt)*37*lakePace(foot,true)/Math.max(.01,dist));
  const next={x:previous.x+(guide.x-previous.x)*scale,y:previous.y+(guide.y-previous.y)*scale};
  const dry=!water(next);
  if(!clear(next,dry)||gap(next,previous)<=1e-8){phase='blocked';return false;}
  actor=next;
  if(dry)phase='exited';
  return true;
 }
 return {request,hear,step,view,shore};
}

export function bindLakeShoreAidFixture(root,flow,{npcPreview=null}={}){
 const display=root.querySelector('[data-aid-status]'),button=root.querySelector('[data-aid-request]');
 const actor=root.querySelector('[data-aid-player]'),resident=root.querySelector('[data-aid-npc]');
 if(!display||!button||!actor||!resident)throw new Error('fixture UI incomplete');
 const [cx,cy,rx,ry]=parkLakeSurface;
 let projection=null;
 function place(node,p,fx,fy){
  node.style.left=((p.x-fx-cx)/(rx*2)*73+50)+'%';
  node.style.top=((p.y-fy-cy)/(ry*2)*66+50)+'%';
 }
 function paint(){
  const v=flow.view(),frame=root.getAttribute('data-fixture-origin')?.split(',').map(Number);
  if(display.textContent!==v.status)display.textContent=v.status;
  button.disabled=!v.canRequest;
  root.setAttribute('data-aid-phase',v.phase);
  if(frame?.length===2&&frame.every(Number.isFinite)){
   place(actor,v.actor,...frame);
   const visibleNpc=v.resident??(npcPreview?.mode===fixtureTag&&npcPreview.mapId===v.mapId?point(npcPreview):null);
   if(visibleNpc){place(resident,visibleNpc,...frame);resident.hidden=false;}
  }
  projection=v;
  return v;
 }
 button.addEventListener('click',()=>{flow.request();paint();});
 paint();
 return {paint,view:()=>projection};
}

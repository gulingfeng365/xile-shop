// Only the active room exists. Street, corridor and home coordinates never mix.
import {lots} from './lots.js?v=south1';
import {createInterior} from './interiors.js?v=south1';

export const residences=lots.map(lot=>({...lot,url:'/explore?visit='+lot.id}));
export const doorstep=lot=>({x:lot.doorX,z:lot.front+1.35,a:Math.PI,pitch:0});
export function mountHousing({scene,view,onSwitch,onMenu,free}){
  const {pose}=scene, hud=view.querySelector('#hud');
  const status=document.createElement('div');
  status.id='house-status';status.hidden=true;hud.append(status);
  const menu=document.createElement('dialog');
  menu.id='house-lift';menu.setAttribute('aria-labelledby','lift-title');
  menu.innerHTML='<header><strong id="lift-title"></strong><button type="button">关闭</button></header><p></p><div></div>';
  view.append(menu);
  menu.querySelector('button').onclick=()=>menu.close();
  const contact=document.createElement('button');
  contact.type='button';contact.id='house-contact';contact.hidden=true;
  contact.textContent='联系街坊';view.querySelector('#room-actions').append(contact);
  contact.onclick=()=>{
    if(!active||active.floor!==1||document.fullscreenElement!==view)return;
    view.querySelector('#weather-panel').close();onMenu();
    const {lot}=active;
    let h=0;for(const c of lot.id)h=(h*31+c.charCodeAt(0))%146;
    const npcId='NPC-'+String(1+h).padStart(3,'0');
    const place={lotId:lot.id,id:lot.id,name:lot.name,url:'/residence/'+lot.id};
    window.dispatchEvent(new CustomEvent('xile:interior-interact',{detail:{place,npcId,action:'talk'}}));
    window.XileNpcInteractionHud?.open(place.url,npcId);
  };
  let active=null,room=null,street=null;
  const inside=()=>!!room;
  const distance=b=>Math.hypot(b.x-pose.x,b.z-pose.z);
  function near(){
    if(!room)return null;
    let best=null;
    for(const door of room.exits)if(!best||distance(door)<distance(best))best=door;
    return best&&distance(best)<=1.36?best:null;
  }
  function setRoom(lot,floor,unit=0,arrival=null){
    const next=createInterior(lot,floor,unit);
    const at=next.exits.find(d=>arrival&&d.action===arrival.action&&d.unit===arrival.unit);
    const spawn=at&&next.canWalk(at.x,at.z)?{x:at.x,z:at.z,a:at.arrivalYaw??(at.a+Math.PI),pitch:at.arrivalPitch??0}:next.spawn;
    if(!room)street={...pose};
    const prev=room;
    try{scene.showInterior(next)}
    catch(err){next.dispose();scene.showInterior(prev);throw err}
    room=next;active={lot,floor,unit};
    prev?.dispose();
    Object.assign(pose,spawn);
    const where=unit?floor+'0'+unit+' 室':floor===1&&lot.kind==='tower'?'一层大堂':floor+' 层';
    status.textContent=lot.name+' · '+where;
    status.hidden=false;contact.hidden=floor!==1;
    view.querySelector('#weather-open').textContent=floor===1?'街坊':'楼内';
    Object.assign(view.dataset,{building:lot.id,floor:String(floor),unit:String(unit)});
    onSwitch({entered:!prev,lot});
  }
  function leave(){
    if(!room)return;
    if(menu.open)menu.close();
    scene.showInterior(null);room.dispose();room=null;
    // The arrival point faces away from the building. All doors have a clear landing.
    const landing=doorstep(active.lot);
    Object.assign(pose,free(landing.x,landing.z)?{...landing,a:0}:street);
    street=active=null;
    for(const k of ['building','floor','unit'])delete view.dataset[k];
    status.hidden=true;contact.hidden=true;
    view.querySelector('#weather-open').textContent='街景';
    onSwitch({entered:false});
  }
  function lift(){
    const {floor,lot}=active;
    onMenu();
    menu.querySelector('strong').textContent=lot.name+(lot.kind==='tower'?' · 电梯':' · 楼梯');
    menu.querySelector('p').textContent='当前在 '+floor+' 层，选择要去的楼层。';
    const buttons=menu.querySelector('div');buttons.replaceChildren();
    for(let n=1;n<=lot.floors;n++){
      const b=document.createElement('button');b.type='button';
      b.textContent=n===1?'1 出口':String(n);b.dataset.floor=n;
      b.disabled=n===floor;b.setAttribute('aria-label',n+' 楼'+(n===1?' 出口':''));
      b.onclick=()=>{
        if(!menu.open||active?.lot!==lot||active.floor!==floor||document.fullscreenElement!==view)return;
        menu.close();setRoom(lot,n,0,{action:'lift'});
      };
      buttons.append(b);
    }
    menu.showModal();
  }
  function activate(target){
    if(!target||menu.open||document.fullscreenElement!==view)return;
    if(room&&!room.exits.includes(target))return;
    if(!room){setRoom(target,1);return;}
    const {lot,floor,unit}=active;
    if(target.action==='street')leave();
    if(target.action==='lift')lift();
    if(target.action==='unit')setRoom(lot,floor,target.unit);
    if(target.action==='hall')setRoom(lot,floor,0,{action:'unit',unit});
  }
  function dispose(){
    if(menu.open)menu.close();
    menu.remove();status.remove();contact.remove();
    view.querySelector('#weather-open').textContent='街景';
    room?.dispose();room=active=street=null;
    for(const k of ['building','floor','unit'])delete view.dataset[k];
  }
  return {inside,near,activate,leave,dispose,canWalk:(x,z)=>room.canWalk(x,z)};
}

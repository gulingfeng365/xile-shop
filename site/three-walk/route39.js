// Names, door positions and links all come from the same world data.
import '/explore-waypoint.js?v=m47-south';

export function mountRoutes({view,pose,places,bounds,canWalk,onOpen,onChange,onTransfer}){
  const $=id=>document.getElementById(id);
  const planner=window.XileWaypoints;
  const button=document.createElement('button');
  button.type='button';button.id='walk-route';button.textContent='路线';
  button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-keyshortcuts','M');
  const label=document.createElement('div');
  label.id='exp-waypoint-label';label.hidden=true;
  const dialog=document.createElement('dialog');
  dialog.id='walk-destinations';dialog.setAttribute('aria-labelledby','walk-route-heading');
  dialog.innerHTML=`<header><strong id="walk-route-heading">银杏路 · 步行导航</strong><button type="button" id="walk-route-close">关闭</button></header>
    <p>选一个门牌，沿提示走到门前。点进门按钮或按 E。</p>
    <button type="button" id="exp-clear-waypoint" hidden>结束导航</button>
    <button type="button" id="walk-legacy">从当前位置切换到兼容街景</button>
    <span id="walk-legacy-status" role="status"></span>
    <div class="walk-tabs" role="group" aria-label="街区分类"></div>
    <div class="walk-options"></div>
    <details><summary>商店和公共设施 · 直接前往</summary><div class="outside-stops"></div></details>`;
  $('hud').append(button,label);
  view.append(dialog);
  const transfer=$('walk-legacy');
  transfer.hidden=!onTransfer;
  transfer.addEventListener('click',()=>{$('walk-legacy-status').textContent=onTransfer()||'';});
  let door=null,paused=false;
  const coordinate=b=>({x:b.doorX,z:b.front+(b.south?1.35:-1.35)});
  // Distinguish the two /bank doors without changing their service link.
  const keyOf=b=>b.url==='/bank'?b.url+'#'+b.id:b.url;
  const byKey=new Map(places.map(b=>[keyOf(b),b]));
  planner.configure({
    bounds,walkable:canWalk,
    resolve:href=>byKey.has(href)?coordinate(byKey.get(href)):null,
    canArrive:href=>!!door&&keyOf(door)===href&&door.id===planner.goal()?.placeId
  });
  function travel(near,hidden){
    door=near;paused=hidden;
    button.hidden=paused;label.hidden=paused||!planner.goal();
    if(label.hidden)return;
    planner.travel(pose,pose.a,performance.now());
    if(label.textContent.startsWith('暂时没有'))label.textContent='此处暂时无法规划，请移动后重选目的地。';
    const direction={'↰':'左转','↱':'右转','↓':'回头','↑':'直行'}[label.textContent[0]];
    if(direction)label.textContent=direction+label.textContent.slice(1);
  }
  const services=places.filter(b=>!b.lotId);
  const groups=[['地标',services],['高层',places.filter(b=>b.residence?.kind==='tower')],['居民房',places.filter(b=>b.residence?.kind==='house')]];
  const tabs=[],lists=[];
  function select(i){
    tabs.forEach((btn,n)=>{btn.setAttribute('aria-pressed',String(n===i));lists[n].hidden=n!==i;});
  }
  for(const [title,group] of groups){
    const tab=document.createElement('button'), list=document.createElement('div');
    tab.type='button';tab.textContent=title+' '+group.length;
    const n=tabs.length;tab.onclick=()=>select(n);list.className='local-stops';
    dialog.querySelector('.walk-tabs').append(tab);dialog.querySelector('.walk-options').append(list);
    tabs.push(tab);lists.push(list);
    for(const b of group){
      const option=document.createElement('button');
      option.type='button';option.textContent=b.name;option.dataset.route=keyOf(b);option.dataset.placeId=b.id;
      if(b.lotId){
        const floors=document.createElement('small');floors.textContent=b.residence.floors+' 层';
        option.append(floors);
      }
      option.addEventListener('click',()=>{
        planner.set({name:b.name,href:keyOf(b),placeId:b.id,...coordinate(b)},pose);
        dialog.close();travel(door,paused);onChange();
      });
      list.append(option);
    }
  }
  for(const b of services){
    const link=document.createElement('a');
    link.href=b.url;link.textContent=b.name+' ↗';dialog.querySelector('.outside-stops').append(link);
  }
  function open(){
    if(button.hidden||document.fullscreenElement!==view||document.querySelector('dialog[open]'))return;
    onOpen();$('walk-legacy-status').textContent='';const goal=planner.goal();
    let group=pose.z< -14.8?1:0;
    for(const option of dialog.querySelectorAll('[data-route]')){
      const picked=option.dataset.placeId===goal?.placeId;
      option.setAttribute('aria-pressed',String(picked));
      if(picked)group=lists.indexOf(option.parentElement);
    }
    select(group);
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

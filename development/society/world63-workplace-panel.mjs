// Indoor wayfinding consumes the same furniture and public actions as the
// current scene. It cannot enter a building, update a character or check in.
import {workplaceLayout} from './world63-workplace-layout.mjs';

const same=(a,b)=>Array.isArray(a)&&b[0]===a[0]&&b[1]===a[1];
const sq=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

export function roomDirectory({lot,floor,room,points,fixtures,walkable}) {
  if (!lot || lot.tower || lot.site || lot.closed || lot.terminal || lot.rebuilt ||
      !Number.isSafeInteger(floor) || floor<1 || floor>3 || room!==lot.plotId+':'+floor ||
      !fixtures?.services?.[lot.use] || typeof walkable!=='function') return null;
  const id=lot.plotId;
  const district=id==='district-'+lot.city+'-'+lot.sector && lot.sector!=null;
  const school=id==='school' || (lot.schoolIndex!=null && fixtures.schools[lot.schoolIndex]?.id===id);
  const fire=id==='post-'+lot.city+'-2' && lot.branch===2;
  const firm=Number.isSafeInteger(lot.firm) && lot.firm>=0 && /^front-\d+-\d+$/.test(id);
  const shop=fixtures.isDevelopment && ['生鲜小店','社区诊所','社区学堂'].includes(lot.name);
  const top=school ? 3 : firm ? (lot.h>=140 ? 3 : 2) : Math.min(lot.levels??(fire?2:1),lot.sector!=null && lot.h>=140 ? 3 : 2);
  if (!(district||fire||school||firm||shop) || !Number.isSafeInteger(top) || floor>top) return null;
  const layout=workplaceLayout(lot,floor,fixtures);
  if (!same(points?.exit,layout.landing) || !same(points.service,[420,250])) return null;
  const staff=[],targets=[];
  for (const s of layout.stations) {
    if (!walkable(...s.position)) continue;
    if (s.kind==='staff') {
      staff.push(s);
      continue;
    }
    if (s.action && !same(points[s.action],s.position)) continue;
    // An unlabelled floor mark must not masquerade as a host interaction.
    if (!s.action && Object.values(points).some(p=>sq(p,s.position)<29)) continue;
    targets.push({...s,title:s.action?points[s.action][2]:s.title});
  }
  for (const [action,p] of [['stairs',layout.stairs],['exit',layout.landing]]) {
    if (action==='stairs' && floor>=top) continue;
    if (same(points[action],p) && walkable(...p))
      targets.push({key:action,action,title:points[action][2],position:p,kind:'passage'});
  }
  if (!targets.some(s=>s.action==='exit')) return null;
  const walls=district&&lot.sector===5&&floor===2 ? [[30,418,300,43],[455,418,355,43]] : [];
  const tables=[...fixtures.furniture];
  if (school && floor===3) tables.push(fixtures.libraryTable.box);
  return {room,name:lot.name,floor,targets,staff,walls,tables};
}

// Only current floor coordinates are read, never the names, account IDs,
// schedules or attendance of other visitors. The server remains authoritative.
export function checkFloorPoint(directory,target,{position,people,room,points,walkable}) {
  if (!directory || directory.room!==room || !directory.targets.includes(target) ||
      !Array.isArray(people) || !Array.isArray(position) || !position.every(Number.isFinite) ||
      (target.action && !same(points?.[target.action],target.position)) ||
      !walkable(...target.position)) return 'changed';
  // The normal in-room walker stops on a ten-unit cell. A visual position
  // inside its half-diagonal does not confer an employee attendance stamp.
  if (sq(position,target.position)<=Math.SQRT2*5) return 'here';
  if (people.some(p=>Number.isFinite(p?.[0])&&Number.isFinite(p?.[1])&&sq(p,target.position)<17)) return 'busy';
  return 'available';
}

function floorMap(directory,position) {
  const svg=(tag,attrs)=> {
    const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
    return el;
  };
  const panel=svg('svg',{viewBox:'0 60 840 490',width:'100%',role:'img',
    'aria-label':directory.name+' '+directory.floor+' 楼。蓝色是你，绿色是可走到的位置，棕色是工作区。'});
  const box=([x,y,width,height],fill,rx=10)=>panel.append(svg('rect',{x,y,width,height,rx,fill}));
  box([0,60,840,490],'#f0ebda',28);
  box([30,90,780,435],'#fffaf0',18);
  directory.tables.forEach(b=>box(b,'#e4dac4'));
  directory.walls.forEach(b=>box(b,'#a6aba2',3));
  directory.staff.forEach(({position:[x,y]})=>box([x-10,y-10,20,20],'#a46738',5));
  const marker=(p,r,fill,stroke='#fff')=>panel.append(svg('circle',{cx:p[0],cy:p[1],r,fill,stroke,'stroke-width':4}));
  for(const [i,s] of directory.targets.entries()){
    const [x,y]=s.position;
    const close=directory.targets.find(other=>other!==s && sq(other.position,s.position)<54);
    const spot=close?[x+Math.sign(x-close.position[0])*11,y+Math.sign(y-close.position[1])*11]:s.position;
    marker(spot,25,s.kind==='passage'?'#446359':'#15634e');
    const digit=svg('text',{x:spot[0],y:spot[1]+12,fill:'white','font-size':36,'font-weight':700,'text-anchor':'middle'});
    digit.textContent=String(i+1);
    panel.append(digit);
  }
  const onPoint=directory.targets.some(s=>sq(s.position,position)<25);
  marker(position,onPoint?33:15,onPoint?'none':'#265ebe',onPoint?'#265ebe':'#fff');
  return panel;
}

export function appendFloorGuide(host,api) {
  // Built only when the room shortcuts change. No timers or frame loop.
  const current=api.snapshot();
  if (!current || !roomDirectory(current)) return;
  const back=()=>api.dialog.close();
  const open=()=>{
    if (!entry.isConnected || api.paused() || api.dialog.open) return;
    const scene=api.snapshot();
    const directory=scene && scene.points===current.points && roomDirectory(scene);
    if (!directory) return api.tell('楼层已变化，请重新查看。');
    api.stop();
    const {title,body,rides,visit,dialog}=api;
    title.textContent=directory.name+' · '+directory.floor+' 楼';
    body.textContent=directory.targets.some(s=>!s.action)?
      '蓝色是你。点选地点步行前往，座位仅供停留。':'蓝色是你。点选下方地点，步行前往。';
    visit.hidden=true;
    visit.removeAttribute('href');
    const container=document.createElement('section');
    container.setAttribute('aria-label','本层工作点');
    container.style.cssText='grid-column:1/-1;min-width:0;text-align:left';
    const map=floorMap(directory,scene.position);
    map.style.cssText='display:block;max-height:25dvh;margin:0 auto 10px';
    container.append(map);
    const grid=document.createElement('div');
    grid.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px';
    container.append(grid);
    const note=document.createElement('p');
    note.setAttribute('role','status');
    note.style.cssText='font-size:13px;line-height:1.55;margin:10px 2px 0;color:#5d5140';
    const areas=directory.staff.map(s=>s.title);
    note.textContent=areas.length?'棕色为员工工作区 · '+areas.join('、'):'按出口或楼梯标记离开本层。';
    container.append(note);
    for(const [i,target] of directory.targets.entries()){
      const label=target.title;
      const go=api.button((i+1)+'  '+label,()=>{
        if (!dialog.open || !container.isConnected) return;
        const now=api.snapshot();
        const status=now && now.points===scene.points && !api.paused(dialog) ?
          checkFloorPoint(directory,target,now) : 'changed';
        if(status==='changed'){
          back();
          api.tell('楼层或通道已变化，请重新查看。');
          return;
        }
        if(status==='busy'){
          note.textContent=label+'附近有人，请稍候或选择其他位置。';
          return;
        }
        back();
        if(status==='here') return api.tell('已在'+label+'。');
        api.plan(target.action||'',...target.position);
      });
      go.setAttribute('aria-label','走到'+label);
      go.style.minHeight='44px';
      go.dataset.floorPoint=target.key;
      grid.append(go);
    }
    rides.replaceChildren(container);
    dialog.showModal();
    dialog.scrollTop=0;
  };
  const entry=api.button('楼层图',open);
  entry.setAttribute('aria-label','查看本层工作点');
  entry.setAttribute('aria-haspopup','dialog');
  entry.dataset.workplace='directory';
  host.append(entry);
}

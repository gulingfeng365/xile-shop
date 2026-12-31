import {familyRuralFloorPlan} from './city2d-rural-family-interior.js?v=rural-feeder-typed-ruralFeederTyped595v1';
// Physical, unassigned rural house interior. No ownership or sleep transaction.
// Independent walls, beds and route stops are in the real walking scene.
const within=(p,[x,y,w,h],pad=0)=>p[0]>=x+pad&&p[0]<=x+w-pad&&p[1]>=y+pad&&p[1]<=y+h-pad;
const intersects=(p,[x,y,w,h],pad=8)=>p[0]>=x-pad&&p[0]<=x+w+pad&&p[1]>=y-pad&&p[1]<=y+h+pad;
const grid=p=>p.map(x=>Math.round(x/10)*10);
const frozen=x=>Object.freeze(x);
export function ruralInteriorPlan(lot,n=1){
 if(lot?.ruralHousingProfile==='family'||lot?.ruralHousingProfile==='spacious')return familyRuralFloorPlan(lot,n);
 if(n!==1)return null;
 if(!lot||lot.use!=='residential'||lot.residentialRegistrationPending!==true||typeof lot.ruralSettlement!=='string'||!/^road-\d+$/.test(lot.plotId)||lot.levels!==1||lot.units!==1||!Number.isFinite(lot.w)||!Number.isFinite(lot.footprint)||lot.w<112||lot.footprint<104)return null;
 const scale=Math.min(680/lot.w,418/lot.footprint),w=lot.w*scale,h=lot.footprint*scale,left=420-w/2,top=510-h,right=left+w,bottom=510;
 const beds=Number(lot.plotId.slice(5))%2?2:1,partition=top+h*.64,corridor=44;
 const box=[left,top,w,h],walls=[[left,partition,420-corridor-left,8],[420+corridor,partition,right-420-corridor,8]];
 const items=[],bedW=22*scale,bedH=45*scale,bedY=top+44;
 for(let i=0;i<beds;i++)items.push({id:'rural-bed-'+(i+1),kind:'bed',label:'单人床位 '+(i+1),box:[i===0?left+22:right-22-bedW,bedY,bedW,bedH]});
 const tableW=16*scale,tableH=12*scale;
 items.push({id:'rural-table',kind:'table',label:'餐桌',box:[left+25,partition+36,tableW,tableH]});
 const canWalk=(x,y)=>Number.isFinite(x)&&Number.isFinite(y)&&within([x,y],box,10)&&!walls.some(b=>intersects([x,y],b))&&!items.some(b=>intersects([x,y],b.box));
 const exit=[420,490];if(!canWalk(...exit))return null;
 // Match actual reachable walking cells rather than placing interaction pins inside furniture.
 const cells=[],seen=new Set(),todo=[exit];while(todo.length){const p=todo.shift(),id=p.join(':');if(seen.has(id)||!canWalk(...p))continue;seen.add(id);cells.push(p);for(const [dx,dy] of [[10,0],[-10,0],[0,10],[0,-10]])todo.push([p[0]+dx,p[1]+dy])}
 const stops={exit:[...exit,'出口','走出'+lot.name,[388,498,64,10]]};
 const used=new Set([exit.join(':')]);
 for(const item of items){
  const [x,y,w,h]=item.box,c=[x+w/2,y+h/2];
  const p=cells.filter(q=>!used.has(q.join(':'))&&((q[0]>=x&&q[0]<=x+w&&Math.min(Math.abs(q[1]-y),Math.abs(q[1]-y-h))<=30)||(q[1]>=y&&q[1]<=y+h&&Math.min(Math.abs(q[0]-x),Math.abs(q[0]-x-w))<=30))).sort((a,b)=>Math.hypot(a[0]-c[0],a[1]-c[1])-Math.hypot(b[0]-c[0],b[1]-c[1]))[0];
  if(!p)return null;used.add(p.join(':'));stops[item.id]=[...p,item.label,item.kind==='bed'?'查看床位（尚未登记）':'查看餐桌（尚未登记）',item.box];
 }
 const bedroom=grid([420,partition-25]);if(!seen.has(bedroom.join(':')))return null;
 stops['rural-bedroom']=[...bedroom,'卧室','查看独立卧室',[405,partition-36,30,20]];
 return {box,walls,items,stops,canWalk,sleepingCapacity:beds,bedroomCount:1,roomCount:2,physicalFootprintM2:Math.round(lot.w*lot.footprint/576*10)/10,unassigned:true}
}
export function makeRuralInteriorView(lot,n=1){
 const plan=ruralInteriorPlan(lot,n);if(!plan)return null;
 const art=document.createElement('canvas');art.width=1680;art.height=1120;
 const c=art.getContext('2d');c.scale(2,2);const [left,top,w,h]=plan.box;
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 const label=(v,x,y,size=15,color='#513d30')=>{c.fillStyle=color;c.font=size+'px sans-serif';c.textAlign='center';c.fillText(v,x,y)};
 rect(0,0,840,560,'#344b3e');rect(left-8,top-8,w+16,h+16,'#6f563a');rect(left,top,w,h,'#dec69c');
 for(let y=top+4;y<top+h;y+=20){c.strokeStyle='#b69b75';c.beginPath();c.moveTo(left,y);c.lineTo(left+w,y);c.stroke()}
 rect(left,top,w,38,'#795338');label(lot.name,420,top+25,16,'#fff3d4');
 for(const b of plan.walls)rect(...b,'#72583c');
 for(const i of plan.items){const [x,y,w,h]=i.box;if(i.kind==='bed'){
  rect(x+3,y+4,w,h,'#9c876b');rect(x,y,w,h,'#795337');rect(x+4,y+5,w-8,h-10,'#f2eadb');rect(x+8,y+12,w-16,h*.24,'#fffaf0');rect(x+6,y+h*.4,w-12,h*.53,'#789fa3');label(i.label,x+w/2,y+h+23,13)
 }else if(i.kind==='stairs'){
  rect(x,y,w,h,'#795337');for(let j=1;j<7;j++)rect(x+3,y+j*h/7,w-6,3,'#efd6a1');label(i.label,x+w/2,y-6,13)
 }else{rect(x+4,y+4,w,h,'#9c876b');rect(x,y,w,h,'#795337');rect(x+4,y+4,w-8,h-8,'#c69962');label('餐桌',x+w/2,y+h+18,13)}}
 if(plan.labels)for(const [name,x,y]of plan.labels)label(name,x,y,14);else{label('卧室',420,top+63,14);label('起居区',420,plan.walls[0][1]+36,14)}
 if(plan.stops.exit){rect(388,498,64,10,'#b68553');label('出口',420,528,15,'#fff3d4')}else label('本层须经楼梯返回一层',420,528,15,'#fff3d4');
 label('独立床位 '+plan.sleepingCapacity+' · '+(plan.physicalGrossAreaM2??plan.physicalFootprintM2)+' m²'+(plan.levels>1?' · '+n+'F':'')+' · 尚未完成正式入住登记',420,50,18,'#fff3d4');
 return {plan,art,stops:plan.stops,canWalk:plan.canWalk}
}

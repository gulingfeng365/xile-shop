// Pure physically partitioned rural family/spacious floor layouts. The
// whole-house title remains a single #101; upper floors are not extra households.
const hit=(p,[x,y,w,h],pad=8)=>p[0]>=x-pad&&p[0]<=x+w+pad&&p[1]>=y-pad&&p[1]<=y+h+pad;
const round=p=>p.map(v=>Math.round(v/10)*10);
export function familyRuralFloorPlan(lot,n=1){
 const spacious=lot?.ruralHousingProfile==='spacious',family=lot?.ruralHousingProfile==='family';if(!spacious&&!family)return null;
 if(lot.residentialRegistrationPending!==true||lot.use!=='residential'||lot.units!==1||lot.levels!==(spacious?2:1)||!Number.isInteger(n)||n<1||n>lot.levels||lot.w<192||lot.footprint<160)return null;
 const scale=Math.min(680/lot.w,418/lot.footprint),w=lot.w*scale,h=lot.footprint*scale,left=420-w/2,top=510-h,right=left+w,bottom=510,partition=top+h*.64,doors=[left+w*.25,left+w*.75],opening=36;
 const walls=[[left,partition,doors[0]-opening-left,8],[doors[0]+opening,partition,doors[1]-opening-doors[0]-opening,8],[doors[1]+opening,partition,right-doors[1]-opening,8],[416,top+38,8,partition-top-38]];
 const odd=Number(lot.plotId.slice(5))%2,counts=spacious&&n===1?[1,1]:[2,odd?2:1],items=[];
 const bw=22*scale,bh=45*scale,by=top+47;
 for(let r=0;r<2;r++){const lo=r===0?left:420,hi=r===0?420:right;for(let i=0;i<counts[r];i++)items.push({id:'rural-bed-'+(r*2+i+1),kind:'bed',label:'卧室 '+(r+1)+' · 单人床位 '+(i+1),box:[i===0?lo+16:hi-16-bw,by,bw,bh]})}
 const tbox=[left+25,partition+35,16*scale,12*scale];items.push({id:'rural-table',kind:'table',label:n===2?'二楼起居桌':'餐桌',box:tbox});
 if(spacious)items.push({id:n===1?'rural-stairs-up':'rural-stairs-down',kind:'stairs',label:n===1?'上二层':'下一层',box:[right-24-21*scale,bottom-20-34*scale,21*scale,34*scale]});
 const box=[left,top,w,h],canWalk=(x,y)=>Number.isFinite(x)&&Number.isFinite(y)&&x>=left+10&&x<=right-10&&y>=top+10&&y<=bottom-10&&!walls.some(b=>hit([x,y],b))&&!items.some(b=>hit([x,y],b.box));
 const ground=[420,490];if(!canWalk(...ground))return null;
 const cells=[],seen=new Set(),todo=[ground];while(todo.length){const p=todo.shift(),id=p.join(':');if(seen.has(id)||!canWalk(...p))continue;seen.add(id);cells.push(p);for(const [dx,dy] of [[10,0],[-10,0],[0,10],[0,-10]])todo.push([p[0]+dx,p[1]+dy])}
 const stops=n===1?{exit:[...ground,'出口','走出'+lot.name,[388,498,64,10]]}:{},used=new Set(n===1?[ground.join(':')]:[]);
 for(const i of items){const [x,y,w,h]=i.box,c=[x+w/2,y+h/2],p=cells.filter(q=>!used.has(q.join(':'))&&((q[0]>=x&&q[0]<=x+w&&Math.min(Math.abs(q[1]-y),Math.abs(q[1]-y-h))<=30)||(q[1]>=y&&q[1]<=y+h&&Math.min(Math.abs(q[0]-x),Math.abs(q[0]-x-w))<=30))).sort((a,b)=>Math.hypot(a[0]-c[0],a[1]-c[1])-Math.hypot(b[0]-c[0],b[1]-c[1]))[0];if(!p)return null;used.add(p.join(':'));stops[i.id]=[...p,i.label,i.kind==='bed'?'查看床位（尚未登记）':i.kind==='stairs'?i.label:'查看起居桌（尚未登记）',i.box]}
 for(let r=0;r<2;r++){const p=round([doors[r],partition-25]);if(!seen.has(p.join(':')))return null;stops['rural-bedroom-'+(r+1)]=[...p,'卧室 '+(r+1),'查看独立卧室',[p[0]-15,p[1]-10,30,20]]}
 const entry=n===1?ground:stops['rural-stairs-down']?.slice(0,2);if(!entry||!canWalk(...entry))return null;
 const beds=counts[0]+counts[1],area=lot.w*lot.footprint/576;
 return {box,walls,items,stops,entry,canWalk,sleepingCapacity:beds,wholeHouseCapacity:spacious?5+odd:beds,bedroomCount:2,roomCount:3,physicalFootprintM2:Math.round(area*10)/10,physicalGrossAreaM2:Math.round(area*lot.levels*10)/10,floor:n,levels:lot.levels,unassigned:true,labels:[['卧室 1',doors[0],top+65],['卧室 2',doors[1],top+65],['起居区',420,partition+36]]}
}

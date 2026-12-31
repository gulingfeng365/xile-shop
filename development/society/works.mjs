import {national,blockKey,across,deep} from '../../site/city2d-grid.js';
import {nearestSeat} from '../../site/city2d-nation.js';
import {inspect,workId,plans,workFloors} from '../../site/city2d-works.js';
import {cities} from '../../site/city2d-jobs.js';
import {placeSnapshot} from './places.mjs';
import {makeCityPlace} from '../../site/city2d-place.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';

function dispatch(job,when,who){
 job.phase='building';job.authority=who;
 job.until=when+plans[job.kind].minutes*60000;
 delete job.before
}
export function settleWorks(s,now){
 let changed=false;
 for(const job of Object.values(s.works||{})){
  if(job.phase==='requested'&&now>=job.until){
   dispatch(job,job.until,'路政与建设窗口值班员');changed=true
  }
  if(job.phase==='building'&&now>=job.until){
   job.phase='done';delete job.until;
   if(job.place)job.place={...job.place,state:job.kind==='remove'?'removed':job.place.use==='residential'?'available':'active'};
   changed=true
  }
 }
 return changed
}
function authorized(s,p,city){
 const f=s.firms[p.firm];
 return f?.open&&!f.publicOffice&&!f.sealed&&f.city===city&&f.sector===0&&!p.suspended
}
export function worksOrder(s,p,a,spot,check){
 const {i,j,slot,kind}=a;
 check(national&&[i,j,slot].every(Number.isSafeInteger)&&i>=0&&i<across&&j>=0&&j<deep&&slot>=0&&slot<=4,'请核对街区编号');
 const key=blockKey(i,j),id=workId(key,slot);
 const record=s.works?.[id];
 if(a.op==='dispatch'){
  check(record?.phase==='requested'&&record.number===a.number&&authorized(s,p,record.city),'需要本市政务人员身份及有效申请');
  dispatch(record,s.now,'本市政务人员');
  return [0,'已派施工队开工']
 }
 check(a.op==='apply'&&Object.hasOwn(plans,kind)&&spot?.room==='street','请在街上提交项目');
 check(!record||record.phase==='done','此处已有工程');
 check((record?.number??0)===a.revision,'地块已变更，请刷新');
 if(slot===4)for(const neighbor of [j-1,j+1])
  check(!s.works?.[workId(blockKey(i,neighbor),4)],'相邻路口已有项目，请选择其他街段');
 // Reconstruct the same four lots as the renderer, without trusting client costs or classifications.
 const world=expand(region(simulate(0)),0,()=>{});
 world.syncWorks(s.works);world.syncPlaces(placeSnapshot(s));
 const block=inspect(world,i,j);
 check(block&&block.city===nearestSeat(spot.x,spot.y),'请在所属城市办理');
 const {city}=block;
 const parcel=block.lots.find(q=>q.slot===slot),lot=parcel?.lot,doorXY=parcel?.doorXY;
 const plan=plans[kind];
 check(slot===4?kind===block.road:lot&&(kind==='remove'?lot.use:!lot.use&&plan.use),'地块用途已变化或已有专用设施');
 check(slot===4||doorXY,'当前地块没有可核对的入口');
 const contractor=s.firms.find(f=>f.city===city&&f.sector===9&&f.open&&!f.sealed&&f.stock);
 check(contractor,'本市施工队缺少建材或停业');
 const number=s.workSerial=(s.workSerial||0)+1,placeHistory=[...(record?.placeHistory||[])];
 let place=null;
 if(slot!==4&&doorXY&&cities[city]?.id){
  const sourceBlock={i,j,slot,key};
  if(kind==='remove'){
   const levels=lot.tower?.floors??lot.levels;
   place=record?.place||makeCityPlace({buildingId:'legacy:'+lot.plotId,settlementId:cities[city].id,
    floors:Number.isSafeInteger(levels)&&levels>0?levels:0,
    floorsKnown:Number.isSafeInteger(levels)&&levels>0,capacity:0,capacityKnown:false,occupancyKnown:false,
    doorXY,state:'active',revision:record?.number??0,sourcePlotId:lot.plotId,sourceBlock,
    legacyAddress:lot.plotId,identityQuality:'legacy-plot-address'});
  }else{
   if(record?.kind==='remove'&&record.place)placeHistory.push({...record.place,state:'removed'});
   place=makeCityPlace({buildingId:'city-work:'+lot.plotId+':'+number,settlementId:cities[city].id,
    floors:workFloors(kind),floorsKnown:workFloors(kind)>0,capacity:0,capacityKnown:false,occupancyKnown:false,
    doorXY,state:'available',revision:number,sourcePlotId:lot.plotId,sourceBlock,legacyAddress:lot.plotId,
    identityQuality:'city-work',use:plan.use});
  }
 }
 const job={key,i,j,city,slot,kind,number,
  door:lot?.plotId,doorXY,phase:'requested',until:s.now+300000,builder:contractor.name,before:record,
  ...(place?{place}:{}),...(placeHistory.length?{placeHistory}:{})};
 if(authorized(s,p,city))dispatch(job,s.now,'本市政务人员');
 (s.works??={})[id]=job;
 contractor.stock--;contractor.cash+=plan.cost;
 return [-plan.cost,plan.name+' · '+(job.phase==='building'?'已开工':'已递交本市窗口，预计 5 游戏分钟内派工')]
}

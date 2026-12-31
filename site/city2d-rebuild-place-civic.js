// Worker-side, public facilities only. The authoritative pages determine
// rights and eligibility. Map aliases cannot declare polling stations.
import {territories} from './city2d-territories.js';
import {pin,rows} from './city2d-rebuild-place-civic-data.js';

const expected=Object.keys(pin);
const none=Object.freeze([]);
const names=new Map(territories.map(t=>[t.id,t]));
const links=Object.freeze([
  Object.freeze({label:'选举服务',href:'/elections'}),
  Object.freeze({label:'市政厅',href:'/city-hall'})
]);
const sites=Object.freeze(rows.map(([id,district,x,y,municipal])=>Object.freeze({
  id,district,city:names.get(district).parentId,point:Object.freeze([x,y]),kind:municipal?'municipal':'reception'
})));
const byDoor=new Map(sites.map(r=>[r.id,r]));
export function civicEntrances(current){
  return current&&expected.every(k=>current[k]===pin[k])?sites:none;
}

export function civicService(lot,current){
  const row=byDoor.get(lot?.id);
  if(!row||!civicEntrances(current).length)return null;
  const municipal=row.kind==='municipal';
  if(lot.district!==row.district||lot.spec?.kind!=='service'||
      lot.spec.type!==(municipal?'municipal-service':'civic')||
      !row.point.every((v,k)=>v===lot.point?.[k]))return null;
  const label=names.get(municipal?row.city:row.district).name+(municipal?' · 选举服务入口':' · 政务接待');
  const detail=municipal?'市政服务中心 · 可前往选举页面':'社区政务接待 · 可查询市政和选举信息';
  return {kind:row.kind,label,detail,links,status:'选举资格、投票地点和办理时间以正式选举页面核验为准。'};
}

// Exact surveyed interchange pairs only. A nearby label, planned bus,
// ward centre or arbitrary bus icon is not a public-transport entrance.
const entries=new Map([
 ['杏林书院',{mode:'公交',route:'city-physical-bus:apricot-civic-feeder',from:'喜乐市政厅',to:'杏花北苑',label:'杏花北苑社区接驳 · 喜乐市政厅站'}],
 ['杏林广场',{mode:'地铁',route:'喜乐 2 号线',from:'喜乐市政厅',to:'银杏路',label:'喜乐 2 号线 · 喜乐市政厅站'}]
]);
const finite=p=>[p?.x,p?.y].every(Number.isFinite);
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

export function tramTransferWalk(station,here,{operating,tramAt,destinationAt,prove}={}){
 const link=entries.get(station);
 if(!link||!finite(here)||typeof operating!=='function'||typeof tramAt!=='function'||
    typeof destinationAt!=='function'||typeof prove!=='function'||!operating(link))return null;
 const start=tramAt(station),end=destinationAt(link);
 if(!finite(start)||!finite(end)||!start.id?.startsWith('tram-')||!end.id||start.id===end.id||
    gap(start,here)>=29||gap(start,end)<1||
    (link.mode==='地铁'&&!end.id.startsWith('metro-'))||
    (link.mode==='公交'&&end.id!=='civic-feeder:hall'))return null;
 const proof=prove(here,end);
 const last=proof?.points?.at(-1);
 if(!Number.isFinite(proof?.distance)||proof.distance<gap(here,end)-1e-6||
    !Array.isArray(last)||Math.hypot(last[0]-end.x,last[1]-end.y)>.01)return null;
 return {link,point:{x:end.x,y:end.y,name:link.label,exactFootPoint:true,walkingProof:proof},distance:proof.distance};
}

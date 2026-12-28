// Self-contained for the nonced document. The browser keeps one running
// aggregate, never the individual parts or any person identifiers. An error
// permanently closes the current counter. Results are only available after
// the final, contiguous, matching part and all geographic subtotals agree.
export function createStatisticsCounter(selection) {
  const {area,population,period}=selection;
  const regional=['housed','onDuty','commuted','travelled','commuting','moving'];
  const all=[...regional,'materialized','excluded','recordedHomes','appointed','checkedIn'];
  const modes=['walked','car','bus','tram','commuteWalk','commuteCar','commuteBus','commuteTram'];
  const limits=new Set(),byArea=new Map();
  const integer=n=>Number.isSafeInteger(n)&&n>=0;
  const size=c=>population==='scheduled'?c.admitted:c.modelPopulation;
  const check=ok=>{if(!ok)throw Error('inconsistent statistics parts')};
  const sum=(before,row,keys)=>{
    check(integer(row?.covered)&&row.covered>0);
    const subset=(n,d)=>n===null || integer(n)&&integer(d)&&n<=d;
    check(subset(row.commuted,row.travelled) && subset(row.moving,row.travelled) &&
      subset(row.commuting,row.commuted) && subset(row.commuting,row.moving));
    const result={covered:(before?.covered??0)+row.covered};
    for(const key of keys){
      const value=row[key];
      check(value===null || integer(value)&&value<=row.covered);
      result[key]=(value===null || before?.[key]===null)?null:(before?.[key]??0)+value;
    }
    return result;
  };
  let basis,tag,total,events,next=1,closed=false;
  return function accept(data,etag){
    check(!closed);
    closed=true;
    check(data?.ok===true && data.readOnly===true && data.section==='population-part' &&
      data.number===next && data.area===area && data.population===population && data.period===period);
    if (next===1){
      ({basis,total}=data);
      tag=etag;
      check(/^"[0-9a-f]{64}"$/.test(tag) && basis?.schema==='world63-statistics-v1' &&
        basis.area===area && basis.cohort?.territoryId===area && Array.isArray(basis.children));
      for(const c of basis.children){
        check(typeof c.territoryId==='string' && integer(size(c)) && !byArea.has(c.territoryId));
        byArea.set(c.territoryId,{size:size(c),sum:null});
      }
    } else check(data.basis===undefined);
    check(tag===etag && data.total===total && integer(data.size) && data.size>0 &&
      data.size===size(basis.cohort) && data.size<=25000000 && total===Math.ceil(data.size/131072));
    const {events:row,byArea:groups}=data.part;
    check(row.period===period && row.covered===Math.min(131072,data.size-(next-1)*131072));
    for(const v of row.limited??[]){
      check(v==='shifts' && row.onDuty===null);
      limits.add(v);
    }
    if(next===1 && Object.hasOwn(row,'walked'))all.push(...modes);
    check(all.includes('walked')===Object.hasOwn(row,'walked'));
    if(Object.hasOwn(row,'walked')){
      for(let i=0;i<4;i++){
        const travellers=row[modes[i]],workers=row[modes[i+4]];
        check(travellers===null || integer(row.travelled)&&travellers<=row.travelled);
        check(workers===null || integer(row.commuted)&&workers<=row.commuted&&integer(travellers)&&workers<=travellers);
      }
    }
    events=sum(events,row,all);
    let subtotal=null;
    for(const [id,values] of Object.entries(groups)){
      const child=byArea.get(id);
      check(!!child);
      child.sum=sum(child.sum,values,regional);
      check(child.sum.covered<=child.size);
      subtotal=sum(subtotal,values,regional);
    }
    if (byArea.size)for(const key of ['covered',...regional])check(subtotal?.[key]===row[key]);
    if(next++<total){
      closed=false;
      return null;
    }
    check(events.covered===data.size);
    const areas={};
    for(const [id,child] of byArea){
      check((child.sum?.covered??0)===child.size);
      areas[id]=child.sum??{covered:0,housed:null,onDuty:null,commuted:null,travelled:null,commuting:null,moving:null};
    }
    if(limits.size)events.limited=[...limits];
    return {...basis,ok:true,section:'population',readOnly:true,population,period,
      batches:total,events:{...events,period},byArea:areas};
  };
}

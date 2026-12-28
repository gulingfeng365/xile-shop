// Sources supply complete monthly *aggregates*, never retail orders or
// household IDs. Reconcile the data before deriving any public statistic.
import {add,requireInt} from './money.mjs';
import {checkStocks} from './stock.mjs';
import {canonical,cohorts,insist,shape,validId,validMonth} from './revisions.mjs';

const total=(rows,fn)=>rows.reduce((n,q)=>add(n,fn(q)),0);
const complete=(rows,fn)=>rows.length&&rows.every(q=>fn(q)!=null)?total(rows,fn):null;
const validUnit=k=>typeof k==='string'&&/^[a-zA-Z0-9_-]{1,72}$/.test(k);
const oneOf=(x,seen)=>{insist(validUnit(x)&&!seen.has(x),'invalid or duplicate key');seen.add(x)};
const pos=x=>requireInt(x,1);
const nullable=x=>x===null||requireInt(x)>=0;
const integerFields=(v,keys)=>{
  shape(v,keys);
  for(const x of Object.values(v))requireInt(x);
};

export function geography(territories){
  const group=t=>territories.filter(r=>r.tier===t);
  const layers=new Map();
  const index=new Map(territories.map(r=>[r.id,r]));
  insist(territories.length===372&&index.size===372&&group('district').length===296&&
    group('city').length===63&&group('state').length===12&&group('federal').length===1,'incomplete registry');
  const rank=['district','city','state','federal'];
  for(const r of group('district')){
    const chain=[];
    let cursor=r;
    for(const level of rank){
      insist(cursor?.tier===level&&validUnit(cursor.id),'invalid parent');
      chain.push(cursor.id);
      cursor=index.get(cursor.parentId);
    }
    layers.set(r.id,chain);
  }
  insist(new Set([...layers.values()].flat()).size===372,'orphan geography');
  return layers;
}

function verifyBase(base,period){
  shape(base,'id since lines');
  insist(validId(base.id)&&validMonth(base.since)&&base.since<=period&&Array.isArray(base.lines)&&
    base.lines.length>=1&&base.lines.length<=512,'index base');
  const codes=new Map();
  for(const line of base.lines){
    shape(line,'product unit price weight');
    insist(validUnit(line.product)&&validUnit(line.unit)&&!codes.has(line.product),'basket items');
    pos(line.price);
    if(line.weight!==null)pos(line.weight);
    codes.set(line.product,line.unit);
  }
  return codes;
}

export function verifyObservation(event,registry){
  const {period}=event.scope,p=event.payload;
  shape(p,'settled unit basis rows');
  insist(p.settled===true&&p.unit==='cent-v2'&&Array.isArray(p.rows)&&p.rows.length<=registry.size,'settlement unit');
  const codes=verifyBase(p.basis,period),seen=new Set(),stocks=[];
  for(const r of p.rows){
    shape(r,'district population labour firms production goods');
    const {district,population:h,labour:l,firms:f,production:v,goods}=r;
    oneOf(district,seen);
    insist(registry.has(district),'not a leaf');
    if(h!==null){
      integerFields(h,'opening births deaths arrivals departures closing');
      insist(add(h.opening,h.births,h.arrivals,-h.deaths,-h.departures)===h.closing,'population flow');
    }
    if(l!==null){
      shape(l,'employed seekers labourForce paidWorkers payroll');
      requireInt(l.employed);requireInt(l.paidWorkers);
      nullable(l.payroll);nullable(l.seekers);nullable(l.labourForce);
      if(l.payroll>0)pos(l.paidWorkers);
      if(l.labourForce!==null){
        insist(l.employed<=l.labourForce,'labour bound');
        if(l.seekers!==null)insist(add(l.employed,l.seekers)===l.labourForce,'labour definition');
      }
    }
    if(f!==null){
      integerFields(f,'opening entries closures insolvent closing');
      insist(add(f.opening,f.entries,-f.closures)===f.closing&&f.insolvent<=f.closures,'firm flow');
    }
    if(v!==null){
      shape(v,'output intermediate productTax productSubsidy');
      for(const amount of Object.values(v))nullable(amount);
    }
    if(goods===null)continue;
    insist(Array.isArray(goods)&&goods.length<=codes.size,'goods');
    const products=new Set();
    for(const g of goods){
      shape(g,'product unit opening output sales loss closing movements gross refunds');
      oneOf(g.product,products);
      insist(codes.get(g.product)===g.unit&&Array.isArray(g.movements)&&Array.isArray(g.refunds),'commodity coverage');
      for(const k of ['opening','output','sales','loss','closing','gross'])requireInt(g[k]);
      insist((g.sales===0)===(g.gross===0),'incompatible sales');
      for(const m of g.movements)shape(m,'reference from to units');
      const periods=new Set();
      // The owner has already deduplicated business IDs. This is the
      // cohort's refund sum by original month, not a second refund ledger.
      for(const line of g.refunds){
        shape(line,'original amount');
        insist(validMonth(line.original)&&line.original<=period&&!periods.has(line.original),'refund period');
        periods.add(line.original);pos(line.amount);
      }
      stocks.push({...g,period,district});
    }
  }
  if(stocks.length)checkStocks(stocks);
  if(p.rows.length===registry.size&&p.rows.every(r=>r.population))
    insist(total(p.rows,r=>r.population.arrivals)===total(p.rows,r=>r.population.departures),'net internal migration');
}

const monthNo=s=>Number(s.slice(0,4))*12+Number(s.slice(-2))-1;
function confirmContinuity(previous,current){
  if(!previous||monthNo(previous.scope.period)+1!==monthNo(current.scope.period))return;
  const before=new Map(previous.payload.rows.map(q=>[q.district,q]));
  for(const q of current.payload.rows){
    const prior=before.get(q.district);
    if(!prior)continue;
    for(const key of ['firms','population'])if(q[key]&&prior[key])
      insist(q[key].opening===prior[key].closing,'opening does not match close');
    for(const g of q.goods??[]){
      const old=prior.goods?.find(a=>a.product===g.product);
      if(old)insist(g.unit===old.unit&&g.opening===old.closing,'inventory discontinuity');
    }
  }
}

function priceAndSales(rows,basis){
  const equal=basis.lines.some(q=>q.weight===null);
  let weight=0,baseWeight=0,index=0,gross=0,refunds=0,observed=0;
  const volumes=[],matched=[];
  const samples=rows.map(q=>new Map(q.goods?.map(g=>[g.product,g])));
  for(const line of basis.lines){
    const part=samples.map(m=>m.get(line.product)).filter(Boolean);
    const sold=total(part,g=>g.sales),paid=total(part,g=>g.gross);
    const w=equal?1:line.weight;
    observed+=part.length;
    baseWeight=add(baseWeight,w);
    gross=add(gross,paid);
    refunds=add(refunds,total(part,g=>total(g.refunds,q=>q.amount)));
    const price=sold?paid/sold:null;
    volumes.push({product:line.product,unit:line.unit,reporting:part.length,units:part.length?sold:null,
      stock:part.length?total(part,g=>g.closing):null,price});
    if(price===null)continue;
    matched.push([line.product,rows.filter((_,i)=>samples[i].has(line.product)).map(q=>q.district)]);
    weight=add(weight,w);index+=w*price/line.price;
  }
  return {price:weight?Number((100*index/weight).toFixed(10)):null,weight,baseWeight,equal,sample:equal||weight!==baseWeight||
    observed!==basis.lines.length*rows.length,volumes,matched,sales:observed?gross:null,
    refunds:observed?refunds:null,netSales:observed?add(gross,-refunds):null};
}

function summarize(e,rows,expected,previous){
  const {scope:{period,cohort},payload:{basis}}=e;
  const p=priceAndSales(rows,basis);
  const full=rows.length===expected;
  const same=previous&&monthNo(previous.period)+1===monthNo(period)&&previous.base===basis.id&&
    previous.sampleKey===canonical(p.matched)&&previous.coverage.reported===rows.length&&
    previous.districtKey===rows.map(q=>q.district).join('/');
  const measure=key=>complete(rows,r=>r.production?.[key]);
  const output=measure('output'),intermediate=measure('intermediate');
  const tax=measure('productTax'),subsidy=measure('productSubsidy');
  const valueAdded=output!==null&&intermediate!==null?add(output,-intermediate):null;
  // A partial sample or an estimate is never a national market GDP.
  const gdp=full&&cohort==='activity'&&valueAdded!==null&&tax!==null&&subsidy!==null?
    add(valueAdded,tax,-subsidy):null;
  const employed=complete(rows,r=>r.labour?.employed),labourForce=complete(rows,r=>r.labour?.labourForce);
  const seekers=complete(rows,r=>r.labour?.seekers);
  const change=same&&employed!==null&&previous.employed!==null?add(employed,-previous.employed):null;
  return {period,cohort,revision:e.revision,worldMs:e.worldMs,base:basis.id,
    kind:cohort==='approved-model'?'estimate':'observation',currency:'cent-v2',
    districtKey:rows.map(q=>q.district).join('/'),sampleKey:canonical(p.matched),
    coverage:{reported:rows.length,expected,complete:full},sample:p.sample||!full,
    weighting:p.equal?'equal-sample':'base-expenditure',weight:p.weight,baseWeight:p.baseWeight,
    sampleBreak:!same,index:p.price,indexChange:same&&p.price!==null&&previous.index>0?p.price/previous.index-1:null,
    sales:p.sales,refunds:p.refunds,netSales:p.netSales,volumes:p.volumes,
    residents:complete(rows,r=>r.population?.closing),paidWorkers:complete(rows,r=>r.labour?.paidWorkers),
    payroll:complete(rows,r=>r.labour?.payroll),employed,employmentChange:change,seekers,labourForce,
    jobSearchShare:labourForce>0&&seekers!==null?seekers/labourForce:null,
    firms:complete(rows,r=>r.firms?.closing),entries:complete(rows,r=>r.firms?.entries),
    closures:complete(rows,r=>r.firms?.closures),insolvent:complete(rows,r=>r.firms?.insolvent),
    output,intermediate,productTax:tax,productSubsidy:subsidy,valueAdded,gdp};
}

// Build the requested geography directly from disjoint districts. Always
// recheck the complete funded-refund history, including earlier months.
// Only derived rows strictly before the first changed month may be reused.
export function timeline(events,registry,area,cohort,previous=null){
  insist(cohorts.includes(cohort),'cohort');
  const included=new Set([...registry].filter(([,parents])=>parents.includes(area)).map(([id])=>id));
  insist(included.size>0,'unknown area');
  const knownBases=new Map(),paid=new Map(),series=[];
  const source=events.filter(e=>e.scope.cohort===cohort);
  const prior=previous?.area===area&&previous?.cohort===cohort?previous.rows:[];
  let last=null,changed=null;
  for(const [i,e] of source.entries()){
    const {period}=e.scope;
    const {basis,rows}=e.payload;
    insist(!last||last.scope.period<period,'out of order month');
    const encoded=canonical(basis);
    if(knownBases.has(basis.id))insist(knownBases.get(basis.id)===encoded,'weight revision without new base');
    knownBases.set(basis.id,encoded);
    confirmContinuity(last,e);
    for(const q of rows)for(const g of q.goods??[]){
      const key=m=>[q.district,g.product,g.unit,m].join('/');
      paid.set(key(period),g.gross);
      for(const a of g.refunds){
        const original=key(a.original);
        insist(paid.has(original)&&paid.get(original)>=a.amount,'unfunded refund');
        paid.set(original,paid.get(original)-a.amount);
      }
    }
    const stamp=canonical([e.source,e.eventId,e.revision]);
    if(changed===null&&prior[i]?.sourceStamp!==stamp)
      changed=prior[i]?.period<period?prior[i].period:period;
    if(changed===null)series.push(prior[i]);
    else{
      const sample=rows.filter(r=>included.has(r.district)).sort((a,b)=>a.district.localeCompare(b.district));
      series.push({...summarize(e,sample,included.size,series.at(-1)),sourceStamp:stamp});
    }
    last=e;
  }
  if(changed===null&&prior.length>source.length)changed=prior[source.length].period;
  return {area,cohort,rows:series,recomputedFrom:changed};
}

// Don't emit event references, coverage membership or raw measurements to
// an owner-side page. A public release is more restrictive still.
export function view(row){
  const {sourceStamp,sampleKey,districtKey,...allowed}=row;
  return structuredClone(allowed);
}

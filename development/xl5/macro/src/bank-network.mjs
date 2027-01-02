// Read-only coverage model, not a financial institution registry of record.
// Parent geography describes service areas, never ownership or a common account.
const brands=[
  ['yuandan','原耽银行','existing-account'],
  ['wangxian','忘羡银行','directory-only'],
  ['xueyang','薛洋银行','directory-only'],
  ['xile-commercial','喜乐商业银行','candidate'],
  ['federal-industry','联邦工商银行','candidate'],
  ['federal-agriculture','联邦农业银行','candidate'],
  ['minfeng','民丰银行','candidate'],
  ['changxin','长信银行','candidate'],
  ['wanjia','万家储蓄银行','candidate']
];
// Pairs minimize total centre-to-centre distance on the R849 map.
// The larger state supplies the proposed name, not an ownership right.
const servicePairs=[['YD-XL','YD-JH'],['YD-HT','YD-YL'],['YD-QL','YD-YJ'],
  ['YD-JC','YD-FY'],['YD-CG','YD-BC'],['YD-XL2','YD-SY']];
export const directoryPin='fdecacaf9b149b3110b6e381967dc321d7d016ba';
const validate=(ok,msg)=>{if(!ok)throw Error('xl5_macro_bank: '+msg)};
const tiers=['national','state','city','cooperative'];
const cityName=c=>c.name.replace(/市$/,'');
const ascending=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
const total=(rows,key)=>rows.reduce((s,r)=>s+r[key],0);
const dimensions=['branches','staff','positions'];
const counts=rows=>Object.fromEntries(dimensions.map(k=>[k,total(rows,k)]));

export function bankNetwork({territories,directory,markets,establishment}){
  const central=directory('YD').find(r=>r.id==='YD/central-bank');
  validate(central?.territory==='YD'&&central.name==='中央银行','missing central bank');
  const regions=new Map(territories.map(r=>[r.id,r]));
  const area=t=>territories.filter(r=>r.tier===t).sort(ascending);
  const states=area('state'),cities=area('city'),districts=area('district');
  validate(regions.size===territories.length&&states.length===12&&cities.length===63&&districts.length===296,
    'national territorial scope required');
  const banks=[],byId=new Map(),offices=[],visited=new Set();
  function record(id,name,tier,scope,source='candidate'){
    validate(!byId.has(id)&&regions.has(scope),'duplicate institution or invalid region');
    const bank={id,name,tier,scope,source,branches:0,staff:0,positions:0};
    byId.set(id,bank);banks.push(bank);return bank;
  }
  const nationwide=brands.map(([id,name,source])=>record(id,name,'national','YD',source));
  const regional=new Map();
  for(const [home,second] of servicePairs){
    const s=regions.get(home);
    validate(s?.tier==='state'&&regions.get(second)?.tier==='state'&&home!==second&&
      !regional.has(home)&&!regional.has(second),'invalid state pair');
    const bank=record('state/'+home,s.name+'银行','state',home);
    bank.serviceStates=[home,second];
    bank.serviceNames=bank.serviceStates.map(code=>regions.get(code).name);
    regional.set(home,bank);regional.set(second,bank);
  }
  validate(regional.size===states.length,'incomplete state coverage');
  for(const c of cities){
    validate(regions.get(c.parentId)?.tier==='state','city parent');
    record('city/'+c.id,cityName(c)+'银行','city',c.id);
  }
  const byDistrict=new Map(),seen=new Set();
  const financial=markets.filter(m=>m.sector===3);
  for(const m of financial){
    validate(!byDistrict.has(m.id)&&regions.get(m.id)?.tier==='district','labour district');
    const branches=[];
    for(let i=0;i<m.units;i++){
      const f=establishment(m.key,i);
      validate(f?.id&&f.sector===3&&f.city===m.city&&!visited.has(f.id),'workplace mismatch');
      visited.add(f.id);
      if(f.form!=='银行')continue; // credit cooperatives and insurers stay separate
      validate(Number.isSafeInteger(f.staff)&&Number.isSafeInteger(f.slots)&&f.staff>=0&&f.staff<=f.slots,
        'invalid workplace size');
      branches.push({id:f.id,district:m.id,staff:f.staff,positions:f.slots});
    }
    validate(branches.length>0,'missing bank workplaces');
    byDistrict.set(m.id,branches);
  }
  validate(byDistrict.size===296,'incomplete employment data');
  const cityRows=[];
  function assign(office,bank,city){
    const area=bank.scope;
    const covered=bank.tier==='state'?bank.serviceStates.includes(city.parentId):
      [office.district,city.id,'YD'].includes(area);
    validate(!seen.has(office.id)&&covered,'office coverage');
    seen.add(office.id);
    const label=regions.get(office.district).name;
    const branch={...office,city:city.id,state:city.parentId,bank:bank.id,
      name:bank.name+' · '+label+'第'+(bank.branches+1)+'支行'};
    bank.branches++;bank.staff+=office.staff;bank.positions+=office.positions;
    offices.push(branch);
  }
  for(const c of cities){
    const start=offices.length;
    const local=byId.get('city/'+c.id),state=regional.get(c.parentId);
    const open=[];
    for(const d of districts.filter(r=>r.parentId===c.id)){
      const list=byDistrict.get(d.id);
      const coop=record('coop/'+d.id,cityName(c)+d.name.replace(/区$/,'')+'合作银行','cooperative',d.id);
      // Each local cooperative keeps one existing point. Small districts
      // share access to wider networks through the city, not phantom branches.
      const [first,...rest]=list;
      assign(first,coop,c);
      for(const branch of rest)open.push({branch,coop});
    }
    open.sort((a,b)=>b.branch.positions-a.branch.positions||ascending(a.branch,b.branch));
    const anchors=[local,nationwide[0],state,nationwide[1],nationwide[2]];
    validate(open.length>=3,'insufficient city coverage');
    // Keep all city and cooperative assignments. Every ten remaining
    // sites now include six national locations and one regional location.
    // Rotate through all nine brands before repeating a brand in the city.
    let brand=3;
    for(const [i,{branch,coop}] of open.entries()){
      const seat=(i-anchors.length)%10;
      const bank=i<anchors.length?anchors[i]:seat===3||seat===6?local:
        seat===4?state:seat===9?coop:nationwide[brand++%nationwide.length];
      assign(branch,bank,c);
    }
    const list=offices.slice(start);
    cityRows.push({id:c.id,name:c.name,state:c.parentId,local:local.id,branches:list.length,
      staff:total(list,'staff'),positions:total(list,'positions'),represented:new Set(list.map(r=>r.bank)).size});
  }
  validate(new Set(banks.map(b=>b.name)).size===banks.length&&banks.every(b=>b.branches>0),'bank identity');
  const totals=tiers.map(tier=>{
    const group=banks.filter(b=>b.tier===tier);
    return {tier,banks:group.length,...counts(group)};
  });
  validate(visited.size===total(financial,'units')&&seen.size===total(totals,'branches')&&
    total(offices,'staff')===total(banks,'staff')&&total(offices,'positions')===total(banks,'positions'),
    'duplicate branch or staff');
  return {formal:false,kind:'isolated-service-area-estimate',directoryPin,
    central:{id:central.id,name:central.name,retail:false},banks,totals,cities:cityRows,offices};
}

// Never infer or switch an account from location. An active salary
// instruction must be verified by the original service for this worker,
// period and bank. No automatic routing to a different brand on failure.
export async function salaryDestination(network,scope,readApproved){
  if(!scope||typeof readApproved!=='function'||!['worker','world','epoch','period'].every(k=>
    typeof scope[k]==='string'&&scope[k].trim().length>0))return null;
  const {worker,world,epoch,period}=scope;
  let match;
  try{match=await readApproved({worker,world,epoch,period})}catch{return null}
  if(!match||match.worker!==worker||match.world!==world||match.epoch!==epoch||match.period!==period||
    match.active!==true||match.salaryEnabled!==true||match.frozen!==false||match.verified!==true||
    !brands.some(([id,,source])=>id===match.bank&&source==='existing-account')||
    !network?.banks?.some(b=>b.id===match.bank&&b.source==='existing-account'))return null;
  return {bank:match.bank};
}

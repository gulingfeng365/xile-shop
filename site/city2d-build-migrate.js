// Keep this import pinned to the original codec when adding another generator.
import {generate,delta,restore as decode,validate} from './city2d-build-model.js';

export const v1=Object.freeze({version:1,generate,delta,decode,validate});
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
function check(ok,reason){
 if(!ok)throw new Error(reason);
}
function canonical(value){
 if(Array.isArray(value))return value.map(canonical);
 if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));
 return value;
}
function same(a,b){
 return JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
}
// Compare by stable identity. A user may reorder objects before saving.
function ordered(plan){
 const sort=rows=>[...rows].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 return {...plan,items:sort(plan.items),walls:sort(plan.walls)};
}
function verifyAssets(base,plan,assets){
 const extras=new Map(plan.items.map(i=>[i.id,i.kind]));
 for(const item of base.items){
  check(extras.get(item.id)===item.kind,'模板家具丢失或品类已变');
  extras.delete(item.id);
 }
 for(const id of extras.keys())check(uuid.test(id),'家具资产编号无效');
 if(assets===undefined)return;
 const seen=new Set();
 for(const {id,actor,sold} of assets){
  check(typeof id==='string'&&uuid.test(id)&&typeof actor==='string'&&actor.length>0&&
   (sold===0||sold===1)&&!seen.has(id),'资产登记无效或重复');
  seen.add(id);
  check(extras.delete(id)===(sold===0),'已售资产重现或在册资产丢失');
 }
 check(!extras.size,'缺少资产登记');
}

export function makeRegistry(...entries){
 const codecs=new Map();
 for(const entry of entries){
  check(Number.isSafeInteger(entry.version)&&entry.version>0&&!codecs.has(entry.version),'生成器版本无效或重复');
  codecs.set(entry.version,Object.freeze({...entry}));
 }
 function get(version){
  check(codecs.has(version),'户型版本不支持');
  return codecs.get(version);
 }
 function restore(unit,d,assets,version=d===null?1:d?.v){
  const codec=get(version);
  check(d===null||d?.v===version,'户型版本不匹配');
  const base=codec.generate(unit);
  const plan=codec.decode(unit,d);
  check(plan.v===version&&base.v===version,'生成器版本不匹配');
  if(codec.decode!==decode){
   const problem=codec.validate(plan);
   check(!problem,problem);
  }
  verifyAssets(base,plan,assets);
  // Re-encode to catch duplicate / ignored rows, unknown keys and phantom deletions.
  const expected=structuredClone(codec.delta(unit,plan));
  if(d!==null){
   for(const key of ['items','walls']){
    if(!Array.isArray(d[key]))continue;
    const rows=new Map(d[key].map(row=>[row[0],row]));
    check(rows.size===d[key].length,'增量编号重复');
    if(expected?.[key]){
     const byId=new Map(expected[key].map(row=>[row[0],row]));
     check(byId.size===rows.size,'增量对象不匹配');
     expected[key]=d[key].map(row=>byId.get(row[0]));
    }
   }
  }
  check(same(d,expected),'户型增量异常');
  return plan;
 }
 // Mapping is an explicit bijection for every baseline object, including
 // deleted walls. Purchased UUIDs and user-made partitions are never renamed.
 function remap(unit,d,assets,from,to,ids){
  check(Array.isArray(assets),'需要资产登记');
  const before=restore(unit,d,assets,from);
  const source=get(from).generate(unit),target=get(to).generate(unit);
  const mapping=new Map(Object.entries(ids));
  check(mapping.size===source.items.length+source.walls.length,'模板编号映射数量错误');
  for(const key of ['items','walls']){
   const remaining=new Map(target[key].map(o=>[o.id,o]));
   for(const obj of source[key]){
    const next=mapping.get(obj.id);
    check(remaining.has(next)&&remaining.get(next).kind===obj.kind,'模板编号不匹配或重号');
    remaining.delete(next);
   }
   check(!remaining.size,'目标模板对象未映射');
  }
  const reserved=new Set(mapping.values());
  function rename(obj){
   check(mapping.has(obj.id)||!reserved.has(obj.id),'目标编号与自建对象冲突');
   return {...obj,id:mapping.get(obj.id)??obj.id};
  }
  const after={...before,v:to,items:before.items.map(rename),walls:before.walls.map(rename)};
  const problem=get(to).validate(after);
  check(!problem,problem);
  const diff=get(to).delta(unit,after);
  const roundTrip=restore(unit,diff,assets,to);
  check(same(ordered(roundTrip),ordered(after)),'迁移后图纸不一致');
  return diff;
 }
 return Object.freeze({restore,remap});
}
export const {restore}=makeRegistry(v1);

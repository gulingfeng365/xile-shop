// A local design is a shopping list plus geometry. Never carry an instance,
// actor, balance, sale instruction or storage inventory across addresses.
export function designOf(plan){
 const {v,floor,paper,ceiling,labels}=plan;
 return {v,floor,paper,ceiling,labels:{...labels},
  walls:plan.walls.map(({x,y,vertical,length,door})=>({x,y,vertical,length,door})),
  items:plan.items.filter(o=>!o.stored).map(({kind,x,y,r})=>({kind,x,y,r}))}
}
export function fitDesign(base,design,uuid=()=>crypto.randomUUID()){
 if(design.v!==1||!Array.isArray(design.items)||!Array.isArray(design.walls)||
    design.items.length>100||design.walls.length>64)throw Error('图纸版本或尺寸无效');
 const {v,floor,paper,ceiling,labels}=design;
 const walls=design.walls.map(({x,y,vertical,length,door})=>({x,y,vertical,length,door,id:uuid()}));
 const items=structuredClone(base.items),used=new Set();
 for(const {kind,x,y,r} of design.items){
  let item=items.find(o=>o.kind===kind&&!used.has(o.id));
  if(!item){item={kind,id:uuid()};items.push(item)}
  Object.assign(item,{x,y,r,stored:false});used.add(item.id)
 }
 for(const item of items)if(!used.has(item.id))item.stored=true;
 return {v,floor,paper,ceiling,labels:{...labels},items,walls}
}

// Resolve only disjoint changes. Treat each furniture or wall as indivisible,
// so a move cannot resurrect a sold chair or silently reopen a closed door.
const same=(a,b)=>a===b||!!a&&!!b&&typeof a==='object'&&typeof b==='object'&&
 Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&a[k]===b[k]);
function resolve(original,draft,live){
 if(same(draft,original)||same(draft,live))return live;
 if(!same(original,live))throw Error('同一处有两份修改，请手动核对');
 return draft
}
export function combine(original,draft,live,validate){
 for(const plan of [original,draft,live]){
  const error=validate(plan);
  if(error)throw Error(error)
 }
 const next=structuredClone(live);
 for(const key of ['floor','paper','ceiling'])next[key]=resolve(original[key],draft[key],live[key]);
 for(const key of ['items','walls']){
  const [a,b,c]=[original,draft,live].map(p=>new Map(p[key].map(o=>[o.id,o])));
  next[key]=[...new Set([...c.keys(),...b.keys(),...a.keys()])]
   .map(id=>resolve(a.get(id),b.get(id),c.get(id))).filter(Boolean)
 }
 for(const id of new Set([...Object.keys(original.labels),...Object.keys(draft.labels)])){
  const name=resolve(original.labels[id],draft.labels[id],live.labels[id]);
  if(name===undefined)delete next.labels[id];else next.labels[id]=name
 }
 const error=validate(next);
 if(error)throw Error(error);
 return structuredClone(next)
}

// Optional, isolated copy strategy for the pinned #26 engines. Mutable
// accounts are always cloned normally. Only owned, recursively frozen
// entries of settled arrays / receipt maps can cross a month boundary.
const settled=new WeakSet(),normalised=new WeakSet();
const entry=(value,clone,json)=>{
  if(!value||typeof value!=='object')throw TypeError('invalid archive entry');
  if((json?normalised:settled).has(value))return value;
  const copy=clone(value);
  function freeze(x){
    if(x===null||typeof x!=='object'||Object.isFrozen(x))return;
    if(!Array.isArray(x)&&Object.getPrototypeOf(x)!==Object.prototype)
      throw TypeError('expected a plain archive record');
    Object.freeze(x);
    for(const key in x)if(Object.hasOwn(x,key))freeze(x[key]);
  }
  freeze(copy);
  settled.add(copy);
  if(json)normalised.add(copy);
  return copy;
};
const national={state:['history','receipts'],population:['history'],fiscal:['ledger','receipts'],
  households:['history','receipts'],housing:['history','receipts'],fiscalRisk:['history','receipts']};
const groups={national,...Object.fromEntries(Object.entries(national).map(([k,v])=>[k,{state:v}]))};

export function cloneAdvance(state,scope,clone){
  const layout=Object.hasOwn(groups,scope)?groups[scope]:null;
  if(!layout||scope==='state')throw TypeError('unknown advance scope');
  const shell={...state},restore=[];
  // Replace the original fields in place to preserve property order and
  // therefore the exact JSON checkpoint, including historic key order.
  for(const [path,keys] of Object.entries(layout)){
    const slot=path==='state'?shell:(shell[path]={...state[path]});
    for(const key of keys){
      const input=slot[key];
      const json=scope==='fiscal'||scope==='households';
      const take=v=>entry(v,clone,json);
      if(key==='receipts'){
        if(!input||Object.getPrototypeOf(input)!==Object.prototype)
          throw TypeError('invalid receipt index');
        restore.push([path,key,Object.fromEntries(Object.entries(input).map(([k,v])=>[k,take(v)]))]);
      }else{
        if(!Array.isArray(input))throw TypeError('invalid history list');
        restore.push([path,key,input.map(take)]);
      }
      slot[key]=null;
    }
  }
  const next=clone(shell);
  for(const [path,key,records] of restore)(path==='state'?next:next[path])[key]=records;
  return next;
}

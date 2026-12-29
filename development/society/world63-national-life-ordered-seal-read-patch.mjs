// Exact historical core patch: parallelize ONLY immutable checkpoint/group GETs
// in the existing ordered sealing functions. All original validation, guard,
// deterministic aggregation, street writes, CAS and publication order remain.
const EXPECT='f8f037ce4d1268ddce28899c8b7859c62311ff6a95fc22175a4e56ad5078f2c6';
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
const HELPER=String.raw`
// Ordered bounded reads. At most window retained data objects, including the
// row currently consumed. Failed promises are drained on all exits.
async function* __g10OrderedSealReads(rows,load,sizeBound,window,budget){
 const pending=new Map();let next=0,used=0;
 function fill(reserved=0,reservedCount=0){
  while(next<rows.length&&pending.size+reservedCount<window){
   const row=rows[next],cost=sizeBound(row);
   if(!Number.isSafeInteger(cost)||cost<1)throw Error('invalid-seal-read-size');
   if((pending.size||reservedCount)&&used+reserved+cost>budget)break;
   const pos=next++;used+=cost;
   pending.set(pos,{cost,promise:Promise.resolve().then(()=>load(row)).then(value=>({ok:true,value}),error=>({ok:false,error}))});
  }
 }
 try{
  for(let index=0;index<rows.length;index++){
   fill();const entry=pending.get(index);
   if(!entry)throw Error('missing-seal-read-window');
   const response=await entry.promise;pending.delete(index);used-=entry.cost;
   if(!response.ok)throw response.error;
   fill(entry.cost,1);
   yield [rows[index],response.value];
  }
 }finally{await Promise.all([...pending.values()].map(x=>x.promise));pending.clear()}
}
`;
const anchors=[
 ['for(let X of P){let{bytes:F,hash:G}=await l(h,X.district),{report:N,audit:E}=await L5(F,M,X)','for await(let [X,{bytes:F,hash:G}] of __g10OrderedSealReads(P,X=>l(h,X.district),X=>K3(X),2,20*1024*1024)){let{report:N,audit:E}=await L5(F,M,X)'],
 ['for(let _=0;_<V3;_++){let U=q1((await l(h,"group-"+_)).bytes)','for await(let [_,{bytes:__g10GroupBytes}] of __g10OrderedSealReads(Array.from({length:V3},(_,i)=>i),i=>l(h,"group-"+i),()=>4194304,3,12*1024*1024)){let U=q1(__g10GroupBytes)']
];
export async function patchOrderedNationalLifeSealReads(core){
 if(typeof core!=='string'||await sha(core)!==EXPECT||core.includes('__g10OrderedSealReads'))throw Error('wrong-exact-historical-core');
 let output=HELPER+core;
 for(const [old,next] of anchors){if(output.split(old).length!==2)throw Error('ambiguous-seal-read-anchor');output=output.replace(old,next)}
 return {core:output,beforeSHA:EXPECT,afterSHA:await sha(output),changedAnchors:2};
}

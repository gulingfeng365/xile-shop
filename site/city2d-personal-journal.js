// A short-lived display of this logged-in player's recorded events.
// No polling, local storage, credentials beyond the existing same-site cookie,
// or client-provided player ID.
const endpoint='/api/world/world63/society?feed=personal-journal';
const number=n=>Number.isSafeInteger(n)&&n>=0;
const entries=(v,check)=>Array.isArray(v)&&v.length<=20&&v.every(check);
const smallText=s=>typeof s==='string'&&s.length>0&&s.length<=100;
function decode(value){
 if(value?.coverage!=='recorded-only'||
    !entries(value.appointmentHistory,x=>smallText(x?.name)&&number(x.at)&&['kept','cancelled'].includes(x.status))||
    !entries(value.employmentHistory,x=>['job.started','work.paid','job.left'].includes(x?.kind)&&
      number(x.worldMs)&&number(x.firm)&&number(x.role)&&(x.amountMinor===undefined||number(x.amountMinor)))||
    !entries(value.lineageHistory,x=>number(x?.worldMs)&&number(x.fromGeneration)&&number(x.generation)&&
      ['new','relative'].includes(x.method)))
  throw new Error('Invalid private journal response');
 return {
  visits:value.appointmentHistory.map(({name,status})=>({name,status})),
  jobs:value.employmentHistory.map(({firm,role,kind,amountMinor,settlement})=>({firm,role,kind,amountMinor,settlement})),
  lineage:value.lineageHistory.map(({fromGeneration,generation,method})=>({fromGeneration,generation,method}))
 };
}

export function createJournalReader(fetcher){
 let state={status:'idle'},current;
 function reset(){
  const old=current;
  current=null;state={status:'idle'};
  old?.abort();
 }
 return {
  state:()=>state,reset,
  async load(onChange=()=>{}){
   if(current)return;
   const request=new AbortController();
   current=request;
   state={status:'busy'};onChange();
   try{
    const res=await fetcher(endpoint,{method:'GET',cache:'no-store',redirect:'error',credentials:'same-origin',
     headers:{'X-Xile-Map-Mode':'national-63'},signal:AbortSignal.any([request.signal,AbortSignal.timeout(4500)])});
    if(!res.ok)throw new Error('Private journal unavailable');
    const data=decode(await res.json());
    if(request!==current)return;
    state={status:'ready',data};
   }catch{
    if(request!==current)return;
    state={status:'error'};
   }
   current=null;onChange();
  }
 };
}

// Read-only account monitoring, not an authorization or billing feed. Never
// combine Workers and Pages sums, turn missing rows into zero, or convert this
// object to the quota ledger's 'account-billing' attestation.
const metrics=Object.freeze({workers:['requests','errors','cpuTimeUs','startupCpuTimeUs','subrequests'],
 d1:['rowsRead','rowsWritten'],pages:['requests']});
const datasets=Object.freeze({workers:'workersInvocationsAdaptive',
 d1:'d1AnalyticsAdaptiveGroups',pages:'pagesFunctionsInvocationsAdaptiveGroups'});
const iso=t=>new Date(t).toISOString().replace('.000Z','Z');
export async function readC38AccountActivity({request,accountTag,from,to}={}){
 if(typeof request!=='function'||typeof accountTag!=='string'||!/^[0-9a-f]{32}$/.test(accountTag)||
    ![from,to].every(x=>Number.isSafeInteger(x)&&x>0&&x%1000===0)||
    to<=from||to>Date.now()||to-from>86400000)throw Error('c38-activity-window');
 const window='(limit:1,filter:{datetime_geq:"'+iso(from)+'",datetime_lt:"'+iso(to)+'"})';
 const fields=Object.keys(datasets).map(k=>k+': '+datasets[k]+window+'{sum{ '+metrics[k].join(' ')+' }}');
 const query='query C38Activity($accountTag: string!) { viewer { accounts(filter:{accountTag:$accountTag}) { '+fields.join(' ')+' } } }';
 let res;
 try{res=await request({method:'POST',path:'/graphql',body:{query,variables:{accountTag}}});}
 catch{throw Error('c38-activity-unavailable');}
 const list=res?.data?.viewer?.accounts;
 if((res?.errors!=null&&(!Array.isArray(res.errors)||res.errors.length))||
    !Array.isArray(list)||list.length!==1||!list[0])throw Error('c38-activity-partial');
 const out={scope:'adaptive-monitoring-only',authorizes:false,from:iso(from),to:iso(to),fetchedAt:Date.now()};
 for(const k of Object.keys(datasets)){
  const group=list[0][k];
  if(!Array.isArray(group)||group.length>1)throw Error('c38-activity-partial');
  const sums=group[0]?.sum;
  out[k]=Object.freeze(Object.fromEntries(metrics[k].map(key=>{
   const v=sums?.[key];return [key,Number.isFinite(v)&&v>=0&&v<=Number.MAX_SAFE_INTEGER?v:null];
  })));
 }
 return Object.freeze(out);
}

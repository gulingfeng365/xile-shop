// Standalone, read-only planning helper. Not connected to billing or production.
// Usage: node ops/cloudflare-budget.mjs usage.json [proposed.json]
// Self-test: node ops/cloudflare-budget.mjs --self-test
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
export const LIMITS={
  "worker_requests": 10000000,
  "worker_cpu_ms": 30000000,
  "d1_rows_read": 25000000000,
  "d1_rows_written": 50000000,
  "d1_storage_bytes": 5000000000,
  "do_requests": 1000000,
  "do_gb_seconds": 400000
};
export function assess(used, proposed={}, fraction=.8){
  if(!used||typeof used!=="object"||Array.isArray(used)||!proposed||typeof proposed!=="object"||Array.isArray(proposed))throw Error("Expected usage and proposed objects");
  if(!Number.isFinite(fraction)||fraction<=0||fraction>1)throw Error("Invalid budget fraction");
  const valid=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=Number.MAX_SAFE_INTEGER;
  for(const k of Object.keys(proposed)){if(!Object.hasOwn(LIMITS,k)||!valid(proposed[k]))throw Error("Invalid estimate: "+k)}
  const rows=Object.entries(LIMITS).map(([metric,included])=>{
    const budget=Math.floor(included*fraction),current=used[metric],next=proposed[metric]??0;
    if(!valid(current))return {metric,included,budget,used:null,proposed:next,remaining:null,status:"unknown"};
    const projected=current+next;
    return {metric,included,budget,used:current,proposed:next,remaining:Math.max(0,budget-current),projected,status:projected>included?"over_included":projected>budget?"over_budget":projected>=budget*.875?"warning":"ok"};
  });
  return {admit:rows.every(r=>r.status==="ok"||r.status==="warning"),rows};
}
function selfTest(){
  const zero=Object.fromEntries(Object.keys(LIMITS).map(k=>[k,0]));
  const a=assess(zero,{d1_rows_written:40000000});if(!a.admit)throw Error("budget boundary");
  const b=assess(zero,{d1_rows_written:40000001});if(b.admit||b.rows.find(r=>r.metric==="d1_rows_written").status!=="over_budget")throw Error("budget reject");
  const c=assess({...zero,worker_cpu_ms:30000001});if(c.admit)throw Error("overage reject");
  const d=assess({});if(d.admit||d.rows.some(r=>r.status!=="unknown"))throw Error("missing snapshot must fail closed");
  let threw=false;try{assess(zero,{d1_rows_written:-1})}catch(e){threw=true}if(!threw)throw Error("invalid input");
  threw=false;try{assess(zero,{untracked:1})}catch(e){threw=true}if(!threw)throw Error("unknown metric");
  if(!assess({...zero,worker_requests:7000000}).rows.some(r=>r.status==="warning"))throw Error("warning threshold");
  for(const spoof of [JSON.parse('{"constructor":1}'),JSON.parse('{"__proto__":1}')]){
    threw=false;try{assess(zero,spoof)}catch(e){threw=true}if(!threw)throw Error("inherited metric");
  }
  return "9 checks passed";
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  if(process.argv[2]==="--self-test"){console.log(selfTest());}
  else {
    try {const used=JSON.parse(readFileSync(process.argv[2],"utf8"));const proposed=process.argv[3]?JSON.parse(readFileSync(process.argv[3],"utf8")):{};const report=assess(used,proposed);console.log(JSON.stringify(report,null,2));process.exitCode=report.admit?0:2;}
    catch(e){console.error(e.message);process.exitCode=1;}
  }
}

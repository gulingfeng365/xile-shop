import { WorkflowEntrypoint } from 'cloudflare:workers';
const validId=/^c38-ref-[a-f0-9-]{36}$/;
const isHash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const ensure=(v,m)=>{if(!v)throw new Error('official-v3-projection:'+m);};
const opts={retries:{limit:3,delay:'10 seconds',backoff:'exponential'},timeout:'8 minutes'};
export async function runOfficialV3Projection(input,step,projection){
 ensure(input&&Object.keys(input).length===1&&typeof input.id==='string'&&validId.test(input.id),'exact new official contest ID required');
 const {id}=input;
 const width=16;
 const validate=(p,first,total)=>{const n=p?.totalParts;ensure(p?.id===id&&Number.isInteger(n)&&n>=500&&n<=2000&&(total===undefined||n===total)&&p.first===first&&p.next===Math.min(first+width,n)&&Array.isArray(p.missing)&&p.missing.every((v,i)=>Number.isInteger(v)&&v>=first&&v<p.next&&(!i||p.missing[i-1]<v)),'invalid or changed authority checkpoint');return n;};
 const frozen=await step.do('Validate exact owner-authorized projection plan',opts,async()=>{const p=await projection.missingParts(id,{first:0,limit:width});return {total:validate(p,0)};});
 for(let first=0;first<frozen.total;first+=width){await step.do('Project verified roster parts '+first,opts,async()=>{
  const pos=await projection.missingParts(id,{first,limit:width});validate(pos,first,frozen.total);
  for(let k=0;k<pos.missing.length;k+=4){const jobs=pos.missing.slice(k,k+4);const rs=await Promise.allSettled(jobs.map(j=>projection.projectPart(id,j)));ensure(rs.every((z,i)=>z.status==='fulfilled'&&z.value?.id===id&&z.value?.part===jobs[i]&&z.value?.status==='ready'),'one or more roster parts unavailable');}
  const check=await projection.missingParts(id,{first,limit:width});validate(check,first,frozen.total);ensure(check.missing.length===0,'checkpoint not persisted');return {next:check.next};
 });}
 return step.do('Assemble private station projection candidate only',opts,async()=>{const p=await projection.assemble(id);ensure(p?.id===id&&p.parts===frozen.total&&p.physicalStations===2080&&isHash(p.partitionRoot)&&p.status==='candidate-only','verified projection is unavailable');return {id,parts:p.parts,physicalStations:p.physicalStations,partitionRoot:p.partitionRoot,status:'candidate-only'};});
}
export class C38VerifiedV3ProjectionFlow extends WorkflowEntrypoint { async run(event,step){const x=typeof event.payload==='string'?JSON.parse(event.payload):event.payload;if(!x||!validId.test(x.id??'')||Object.keys(x).length!==1)throw Error('exact new official contest ID required');
 const {id}=x;await step.do('Verify and record two independent V3 station attestations',opts,async()=>{
 const authority=this.env.V3_ATTEST_AUTHORITY;await authority.prepareCrosswalk(id);
 const proofs=await Promise.all([this.env.V3_DIRECTORY.attest(id),this.env.V3_ROLL_WITNESS.attest(id)]);
 const saved=await authority.registerCrosswalk(id,proofs);
 ensure(saved?.verified===true&&saved.id===id,'independent V3 crosswalk not verified');return {id,verified:true};
 });const projected=await runOfficialV3Projection(x,step,this.env.PROJECTION);
 const authority=this.env.V3_INDEX_AUTHORITY;
 const index=await step.do('Sign exact 2080 station index',opts,async()=>{
  await authority.prepareIndex(id);
  const proofs=await Promise.all([this.env.V3_DIRECTORY.attestIndex(id),this.env.V3_ROLL_WITNESS.attestIndex(id)]);
  const response=await authority.registerIndex(id,proofs);
  ensure(response?.verified===true&&response.id===id&&isHash(response.planRoot),'independent station index missing');
  return response;
 });
 const parts=await step.do('Sign exact frozen ballot partition',opts,async()=>{
  await authority.preparePartition(id);
  const proof=await Promise.all([this.env.V3_DIRECTORY.attestPartition(id),this.env.V3_ROLL_WITNESS.attestPartition(id)]);
  const out=await authority.registerPartition(id,proof);
  ensure(out?.verified===true&&out.id===id&&out.planRoot===index.planRoot&&out.partitionRoot===projected.partitionRoot,'signed station partition not verified');
  return out;
 });
 return {...projected,status:'independently-certified-station-plan',planRoot:parts.planRoot};} }
export default {fetch(){return new Response(null,{status:404,headers:{'cache-control':'no-store'}});}};

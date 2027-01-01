// Optional source-only extension of #2347 on the same R1244 parent.
// First build the independently verified #2347 batch, then append only the
// original modern society gzip slot. Any overlap is a hard error.
import {createHash} from 'node:crypto';
import {composeR1244ReleaseBatch} from './compose-r1244-release-batch.mjs';
import {composeR1244IndustryPack,appendR1244IndustryToOwnerBatch,industryPackPin} from './fixtures/r1244-modern-national-industry-directory-pack.mjs';
const sha=value=>createHash('sha256').update(value,'utf8').digest('hex');
const must=(v,message)=>{if(!v)throw Error('R1244 batch+industry: '+message)};
function owner(raw){
 must(typeof raw==='string','multipart source');
 const n=raw.indexOf('\r\n'),boundary=raw.slice(0,n),separator='\r\n'+boundary;
 must(n>2&&n<=72&&/^--[A-Za-z0-9'()+_,.\/:=?-]+$/.test(boundary),'boundary');
 const key='Content-Disposition: form-data; name="'+industryPackPin.module+'"; filename="'+industryPackPin.module+'"';
 must(raw.split(key).length===2,'owner part uniqueness');
 const h=raw.indexOf(key),start=raw.indexOf('\r\n\r\n',h)+4,end=raw.indexOf(separator,start);
 must(start>h&&end>start&&raw.slice(h,start).includes('Content-Type: application/javascript+module'),'owner MIME');
 return {start,end,body:raw.slice(start,end)};
}
export function composeR1244ReleaseBatchWithIndustry(raw,independentComposers){
 const parent=owner(raw),directory=composeR1244IndustryPack(parent.body);
 const base=composeR1244ReleaseBatch(raw,independentComposers);
 must(base.proof?.sourceOnly===true&&base.proof?.parts===71&&base.rollback(base.content)===raw,'original batch inverse');
 const stage=owner(base.content),append=appendR1244IndustryToOwnerBatch(stage.body,directory);
 const content=base.content.slice(0,stage.start)+append.candidate+base.content.slice(stage.end),pin=sha(content);
 const rollback=next=>{
  must(sha(next)===pin,'combined multipart changed');
  const p=owner(next),old=append.rollback(p.body);
  const before=next.slice(0,p.start)+old+next.slice(p.end);
  must(before===base.content,'industry interval inverse');
  const original=base.rollback(before);must(original===raw,'combined multipart inverse');return original;
 };
 must(rollback(content)===raw,'combined inverse verification');
 return Object.freeze({content,rollback,proof:Object.freeze({...base.proof,industry:true,industryAsset:industryPackPin.asset,
   industryAssetSha256:industryPackPin.candidateSha256,combinedModernOwnerSha256:sha(append.candidate),
   exactSignedBundle:true,sourceOnly:true,releaseAuthorized:false,officialQa:false,exactInverse:true})});
}

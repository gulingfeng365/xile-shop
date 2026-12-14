// Offline authoring aid. Does not sign, write to D1, or open an election.
import {normalizeTerritoryManifest,territoryManifestRoot} from './chamber-directory.mjs';
const reference='ba04700f1aefa96583fc2cca9bd999bd586d1f98f3fb75adfdb7bbbe6e332210';
const counts=Object.freeze({federal:1,state:12,city:63,district:296});
const encoder=new TextEncoder();
const fail=(message)=>{throw Error('territory-authoring:'+message);};
const sha256=async(value)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(value))),n=>n.toString(16).padStart(2,'0')).join('');
export async function prepareOwnerReviewedTerritories({source,revision,version,fromWorldMs,untilWorldMs=null}={}){
 if(source?.format!=='xile-game-territory-owner-approval/1'||source?.planningVersion!=='0.2'||source?.status!=='owner-approved-names'||source?.digest?.value!==reference||!Array.isArray(source.rows)||source.rows.length!==372)fail('exact-owner-reviewed-source-required');
 const rows=source.rows.map(x=>{
  if(!(x&&Object.hasOwn(counts,x.tier)&&typeof x.name==='string'&&x.name.length>0&&x.name===x.name.normalize('NFC')))fail('invalid-source-row');
  return {id:x.id,parentId:x.parentId,tier:x.tier,name:x.name};
 });
 if(await sha256(JSON.stringify(rows))!==reference)fail('source-digest-mismatch');
 for(const [tier,expected] of Object.entries(counts))if(rows.filter(r=>r.tier===tier).length!==expected)fail('wrong-tier-count');
 const manifest=normalizeTerritoryManifest({format:'xile-official-territory-directory/1',revision,version,basisDigest:reference,fromWorldMs,untilWorldMs,units:rows.map(({id,parentId,tier})=>({id,parentId,tier}))});
 const root=await territoryManifestRoot(manifest);
 return Object.freeze({format:'xile-territory-unsigned-handoff/1',status:'unsigned-not-for-activation',sourceBasisDigest:reference,counts,root,manifest,
  signerRoles:Object.freeze(['territory-registrar','election-auditor'])});
}

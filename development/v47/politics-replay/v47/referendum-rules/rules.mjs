// Eligibility/roll verification is upstream. A result never establishes its
// own authority, modifies a ballot, or changes an old publication.
const modes=new Set(['combined-majority','parallel-majorities','report-only']);
const asCount=(x,n)=>{if(!Number.isSafeInteger(x)||x<0)throw new TypeError(n+' must be a nonnegative safe integer');return x;};
const sum=(a,b)=>asCount(a+b,'sum');
const bp=(numerator,denominator)=>!denominator?null:Number((BigInt(numerator)*10000n+BigInt(denominator)/2n)/BigInt(denominator));
const exactAtLeast=(numerator,denominator,threshold)=>denominator>0&&BigInt(numerator)*10000n>=BigInt(denominator)*BigInt(threshold);
function tally(d,name){
 if(!d||typeof d!=='object')return null;
 const registered=asCount(d.registered,name+' registered'),yes=asCount(d.yes,name+' yes'),no=asCount(d.no,name+' no'),
  invalid=asCount(d.invalid,name+' invalid'),blank=asCount(d.blank,name+' blank');
 const valid=sum(yes,no),cast=sum(sum(valid,invalid),blank);
 if(cast>registered||('cast' in d&&d.cast!==cast)||('valid' in d&&d.valid!==valid))throw new RangeError(name+' ballot arithmetic mismatch');
 return {registered,yes,no,valid,invalid,blank,cast,notCast:registered-cast,
   supportBp:bp(yes,valid),turnoutBp:bp(cast,registered),hasMajority:valid>0?yes>no:null};
}
const aggregate=(a,b)=>a&&b?tally(Object.fromEntries(
 ['registered','yes','no','invalid','blank'].map(k=>[k,sum(a[k],b[k])])
),'combined'):null;
const ck=t=>typeof t==='string'&&/^[a-z0-9-]{3,32}$/i.test(t);
export function certifiedPreview({publication,player,npc}={}){
 if(!publication||!ck(publication.ruleVersion)||publication.closed!==true||publication.rollFrozen!==true)
   return {state:'not-certified',outcome:null,detail:'Publication is not closed and frozen.'};
 if(!modes.has(publication.mode))return {state:'rule-not-selected',outcome:null};
 const h=tally(player,'player'),n=tally(npc,'npc');
 const counts={player:h,npc:n};
 if(!h||!n)return {state:'incomplete-tally',outcome:null,counts};
 if(publication.audit!==true)return {state:'awaiting-audit',outcome:null,counts};
 if(publication.mode==='report-only')return {state:'report-only',outcome:null,counts};
 const rule=publication.quorum;
 if(!rule||!Array.isArray(rule.chambers)||!Number.isInteger(rule.basisPoints)||rule.basisPoints<0||rule.basisPoints>10000)
   return {state:'quorum-rule-not-selected',outcome:null,counts};
 if(publication.mode==='parallel-majorities'&&(rule.chambers.length!==2||
    !rule.chambers.includes('player')||!rule.chambers.includes('npc')))
   return {state:'quorum-rule-mismatch',outcome:null,counts};
 if(publication.mode==='combined-majority'&&(rule.chambers.length!==1||rule.chambers[0]!=='combined'))
   return {state:'quorum-rule-mismatch',outcome:null,counts};
 const combined=aggregate(h,n);
 // A chapter with zero valid choices never passes. A double majority requires
 // a real numerator/denominator in both chambers, not an implicit 0% value.
 const groups=publication.mode==='parallel-majorities'?[h,n]:[combined];
 const legal=groups.every(x=>exactAtLeast(x.cast,x.registered,rule.basisPoints));
 const nonEmpty=groups.every(x=>x.valid>0);
 if(!legal||!nonEmpty)return {state:'cannot-decide',outcome:null,counts,detail:!legal?'turnout':'no-valid-vote'};
 return {state:'computed',outcome:groups.every(x=>x.hasMajority===true)?'pass':'does-not-pass',
   counts,...(publication.mode==='combined-majority'?{combined}:{}),ruleVersion:publication.ruleVersion};
}

// Arithmetic planning ceiling only: no actual demand, use, vacancy or ownership is asserted.
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const exact=(x,h)=>{if(sha(x)!==h)throw Error('original planning proof mismatch '+h);return JSON.parse(x);};
export function composeLocalParkingCeiling({modelProjectionBytes,groundFourBytes,ground62Bytes,sharedBytes}){
 const m=exact(modelProjectionBytes,'a235cc433b06c7ffc67a81bdedfa37d3b7494c3aa3ef39c724bfdc184e08b65c'),a=exact(groundFourBytes,'8cef9b11ef4a875a27a87aaaaf5c4e1e0724c446da5ce0cc90720279331b3ebf'),b=exact(ground62Bytes,'d8305b81624150d94601c3031a573d473cdc94d11f33e5ad195c068754319b4f'),c=exact(sharedBytes,'abb1e1eb0fae2f2d52eed7834814f37c4e1cdc64d8272847d6113ad221f6c882');
 const g=new Map([...a.report,...b.report].map(r=>[r.district,r.stalls])),shared=new Map(c.report.map(r=>[r.district,r.finalSharedStalls]));
 if(g.size!==66||shared.size!==66||m.positiveDistricts.length!==66||m.positiveDistricts.some(r=>!g.has(r.district)||!shared.has(r.district)))throw Error('district coverage incomplete');
 const districts=m.positiveDistricts.map(x=>{const ground=g.get(x.district),sh=shared.get(x.district),gap=x.modeledDifference;return {...x,ground,shared:sh,planarTotal:ground+sh,referenceLocalRelief:Math.min(gap,ground+sh),referenceResidual:Math.max(0,gap-ground-sh),actualRights:null};});
 const sum=f=>districts.reduce((n,x)=>n+f(x),0);
 if(sum(x=>x.ground)!==78130||sum(x=>x.shared)!==430527)throw Error('planar non-overlapping total differs');
 return {scope:'optimistic same-district mathematical ceiling, not actual supply or demand; only distinct original block planar alternatives',districts,totals:{modelPositiveReference:sum(x=>x.modeledDifference),planarNonOverlappingTotal:sum(x=>x.planarTotal),referenceLocalRelief:sum(x=>x.referenceLocalRelief),referenceResidual:sum(x=>x.referenceResidual),districtsOverReference:districts.filter(x=>x.planarTotal>x.modeledDifference).length},actualVehicles:null,actualDemand:null,actualParkingSupply:null,actualRights:null,mayActivate:false};
}

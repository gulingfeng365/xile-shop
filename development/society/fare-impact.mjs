// Game-only simulation. Assigns demand and public feedback to a settled fare
// revision, not to a proposal or each read. It never inflicts injuries.
const ID=/^[a-z0-9][a-z0-9:_-]{0,79}$/;
const key=v=>typeof v==='string'&&ID.test(v);
const nn=v=>Number.isSafeInteger(v)&&v>=0;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
function scoreFrom(id){
 let h=2166136261;for(const char of id){h^=char.codePointAt(0);h=Math.imul(h,16777619)}
 return (h>>>0)/4294967296
}
export function assessFareChange({lineId,revision,phase,previousFare,newFare,standardFare=1,regularRiders,
 alternativeShare,commuterDependence,publicOffice,activationWorldMs,mobilization=0.5}={}){
 if(phase!=='effective'||!key(lineId)||!nn(revision)||revision===0||!nn(previousFare)||!nn(newFare)||
    !nn(standardFare)||standardFare===0||!nn(regularRiders)||!nn(activationWorldMs)||
    ![alternativeShare,commuterDependence,mobilization].every(x=>Number.isFinite(x)&&x>=0&&x<=1))return null;
 const eventId=`fare:${lineId}:${revision}`;
 // Relation to a city's normal price as well as the last approved price;
 // not an automatic crowd reaction at any particular currency amount.
 const ratio=(newFare+standardFare)/(previousFare+standardFare);
 const burden=Math.log1p(newFare/standardFare);
 const shock=Math.log(ratio);
 const pressure=clamp(shock*.35+(burden-Math.log1p(previousFare/standardFare))*.2,0,1);
 const elasticity=.23+alternativeShare*.39-commuterDependence*.14;
 const sentiment=shock>0?-Math.round(pressure*38):Math.round(clamp(-shock*.35,0,.45)*28);
 const projectedRiders=Math.round(regularRiders*clamp(Math.exp(-shock*elasticity),.06,1.2));
 const complaints=Math.min(regularRiders,Math.round(regularRiders*pressure*(.08+.22*commuterDependence)));
 const office=key(publicOffice)?publicOffice:null;
 const likelihood=pressure*(.33+.55*mobilization)*(.55+.45*commuterDependence);
 const attendees=office&&complaints>4&&likelihood>scoreFrom(eventId)
  ?Math.min(complaints,Math.round(complaints*(.12+.23*mobilization))):0;
 return Object.freeze({eventId,lineId,revision,activationWorldMs,projectedRiders,complaints,sentiment,
    protest:attendees>=3?Object.freeze({kind:'public-office-protest',office,estimatedPeople:attendees}):null,
    effectsRequireEvidence:['personal-abuse','object-contact','altercation','injury']});
}

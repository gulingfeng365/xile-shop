// Procedural crosswalk approved by the owner for national referendums only.
// It never designates statutory constituency, counts people, or signs authority.
export const nationwideStationId='national-online';
export const nationwideStationScope='nationwide-referendum-only';
export const nationwideStationVersion='xile-national-station-policy-v1';
export function c38NationalStationId(i){
 if(!Number.isSafeInteger(i)||i<0||i>127)throw Error('national-station:invalid-signed-station-index');
 return 'c38-station-'+String(i+1).padStart(3,'0');
}
export function approvedNationalStationDirectory(scope){
 if(scope!==nationwideStationScope)throw Error('national-station:cannot-define-chamber-constituency');
 return Object.freeze([
   ...Array.from({length:128},(_,i)=>Object.freeze({id:c38NationalStationId(i),name:'第 '+String(i+1)+' 投票站',sourceIndex:i})),
   Object.freeze({id:nationwideStationId,name:'全国线上投票站',sourceIndex:null})
 ]);
}

// Actual sidecar dormant private routine; preserve previous immutable sealed day when next day partial. Source-only.
import{createHash}from'node:crypto';
export const sourcePins=Object.freeze({"oldSHA":"e9b894d5d30bd2999f1903b35959baa6ed0eaf22ba0b587e50437ec2ff4abf74","newSHA":"628af6bc34bf23cb51ddc4cfa0da7e36693ee75d3040f070768c963082a5ccc9","oldBytes":334645,"newBytes":334670,"originalAt":329612,"inverse":true,"otherModulePins":[{"n":"world63-national-life-mobility-historical-day1.mjs","sha":"47a05e8d5d6feb26af335f3e24d3be1bf785e5fe1e8c869de74c9f0bf9c152c6"},{"n":"national-life.mjs","sha":"f8f037ce4d1268ddce28899c8b7859c62311ff6a95fc22175a4e56ad5078f2c6"},{"n":"world63-national-life-immutable-complete-only.mjs","sha":"ae63ca980ad1a4c81b3f53af9e503dce6343c705e92e443202c16c9e69a7b223"}]});
export const edit=Object.freeze({"start":329612,"end":329645,"old":"||H.offset!==0||!D2(H.closedHash)","replacement":"||!O(H.offset,0,296)||!D2(H.closedHash)||!D2(H.reportHash)"});
const h=s=>createHash('sha256').update(s,'utf8').digest('hex');
export function stageOriginalPrivateRoutinePreviousSeal(source){
 if(typeof source!=='string'||h(source)!==sourcePins.oldSHA||source.slice(edit.start,edit.end)!==edit.old||source.indexOf(edit.old)!==edit.start||source.lastIndexOf(edit.old)!==edit.start)throw Error('exact original sidecar source required');
 const result=source.slice(0,edit.start)+edit.replacement+source.slice(edit.end);
 if(h(result)!==sourcePins.newSHA||result.slice(0,edit.start)+edit.old+result.slice(edit.start+edit.replacement.length)!==source)throw Error('exact inverse required');
 return result;
}

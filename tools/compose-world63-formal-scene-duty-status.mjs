import {createHash} from 'node:crypto';
// Pure source composition against actual official R1244 packed local scene;
// no route registration, data, grants, deployment or game runtime.
const originalSha='b9f1594e29a85f1250cc05cbc19d861c6fd66d14dcfe1ed52b79259768c7b395';
const old='occupationKnown:!!e.current?.occupation,attendanceVerified:!!e.current?.attendance';
const replacement="...(()=>{const c=e.current,job=c?.occupation,a=c?.attendance,key=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x,occupationKnown=e.materialized===true&&!!job&&key(job.employerId)&&Number.isSafeInteger(job.sector)&&job.sector>=0&&job.sector<12&&key(job.roleKey)&&key(job.assignmentId),attendanceVerified=occupationKnown&&c.lifeState!=='incapacitated'&&!!a&&a.duty==='on-duty'&&a.assignmentId===job.assignmentId&&key(a.siteId)&&key(a.proofReceipt)&&Number.isSafeInteger(a.worldMs)&&a.worldMs>=o.epochAt&&a.worldMs<=o.worldMs&&Number.isSafeInteger(a.revision)&&a.revision>0&&Number.isSafeInteger(e.overlayRevision)&&a.revision<=e.overlayRevision;return{occupationKnown,attendanceVerified}})()";
export function composeVerifiedFormalSceneDutyStatus(original){
 if(typeof original!=='string'||createHash('sha256').update(original,'utf8').digest('hex')!==originalSha)throw Error('exact official local scene module required');
 const i=original.indexOf(old);if(i<0||i!==original.lastIndexOf(old)||!original.slice(i-2000,i).includes('function U9(t,e,o,n)'))throw Error('exact original actual-projection field marker unavailable');
 return original.slice(0,i)+replacement+original.slice(i+old.length);
}

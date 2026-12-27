// Source-only host adapter review. This is not a runnable production Worker
// until both original protected gateways and seven physical isolated pilot
// databases are independently authorized and identified. No new route, DB,
// role, wage, asset, shared map, deployment, or account operations here.
import {createHash} from 'node:crypto';
import {integrateAcademicHost,academicHostHook,academicAssetPath} from './xl32-g08-academic-host.mjs';
import {integrateCampusHost,campusHostHook,campusAssetPath} from './xl32-g08-campus-live-host.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const count=(s,k)=>s.split(k).length-1;
export const reviewedEducationPanelSource=Object.freeze({host:'f4166002671355214c0023bc8dbc78307222f8138f77184bd920fdb847aae418',afterHost:'363eeb37bcfc66eb7eb9875e6bd824dffd969fc568950d418e9b85d01c9f1a85',campus:'a0d15e63e75809bfde2948fa4f5f95b1b3ec2ad3020de11dd0cff70abe50ce69',academic:'de67d23bd19707c50e02feca839597b8fa65b06305b13231ccd4f2370fd91f45'});
const calls=['\n    appendCampusTeam(box);','\n    appendAcademicTeam(box);'];
export function reverseEducationPanelHost(patched,{expectedAfter,expectedBefore}={}){
 if(typeof patched!=='string'||sha(patched)!==expectedAfter||[campusHostHook,academicHostHook,...calls].some(k=>count(patched,k)!==1))throw Error('exact education panel inverse pin mismatch');
 let before=patched;for(const k of [campusHostHook,academicHostHook,...calls])before=before.replace(k,'');
 if(sha(before)!==expectedBefore)throw Error('education host rollback source drift');
 return before;
}
export function composeEducationPanelHostForReview(host,{campusSource,academicSource,expectedHost=reviewedEducationPanelSource.host}={}){
 if(typeof host!=='string'||sha(host)!==expectedHost||typeof campusSource!=='string'||sha(campusSource)!==reviewedEducationPanelSource.campus||typeof academicSource!=='string'||sha(academicSource)!==reviewedEducationPanelSource.academic)throw Error('exact education source pin mismatch');
 if(host.includes('appendCampusTeam(')||host.includes('appendAcademicTeam('))throw Error('already contains pilot mounts');
 const patched=integrateCampusHost(integrateAcademicHost(host)),after=sha(patched);
 if(expectedHost===reviewedEducationPanelSource.host&&after!==reviewedEducationPanelSource.afterHost)throw Error('reviewed host composition changed');
 if(reverseEducationPanelHost(patched,{expectedAfter:after,expectedBefore:expectedHost})!==host)throw Error('education exact inverse mismatch');
 return {host:patched,assets:{[academicAssetPath]:academicSource,[campusAssetPath]:campusSource},manifest:{sourceOnly:true,active:false,requiresSeparateApprovedGateways:true,before:expectedHost,after,exactReverse:true}};
}

// Exact local read-only source clip, not an operational route or title.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {streetRect,sideSetback} from '../../../site/city2d-rebuild-block.js';
import {clip} from '../../../site/city2d-rebuild-physics.js';
import {national,metre} from '../../../site/city2d-grid.js';
const sha=b=>createHash('sha256').update(b).digest('hex'),ck=(x,m)=>{if(!x)throw Error(m)};
export function verifyLastCivicIndustrialSourceDelta({civicRaw,industrialRaw}={}){
 ck(national&&metre===24,'exact static original native source required');
 ck(sha(readFileSync(new URL('../../../site/city2d-rebuild-block.js',import.meta.url)))==='8dff50fb2c198b468118f01e7bc55abb241b9e2f51af06f3f70037d5a0559c98'&&sha(readFileSync(new URL('../../../site/city2d-rebuild-physics.js',import.meta.url)))==='da549375f6f5f247389088101fd3bd26faebe20db6011f3e09f197b320482744','exact native geometry source');
 const c=Buffer.from(civicRaw),i=Buffer.from(industrialRaw),n=JSON.parse(c),m=JSON.parse(i);
 ck(sha(c)==='9e32e4f5b405f611f62844d32f1bf599dfaecb6ccffc2f17c627d073e94575b7'&&sha(i)==='e361e32a9b428943f91d81a912b9aa270dfb5b564fe16e6d13eeb8381ce69c12'&&n.mayActivate===false&&m.mayActivate===false,'exact source-only inputs');
 ck(n.rows.length===1&&n.rows[0].district==='YD-XL2-02-D01'&&n.rows[0].originalCivicId==='district-59-0','exact original site owner');
 const p=n.rows[0].proposal,rows=m.newReplacements.filter(r=>r.district==='YD-XL2-02-D01'),paths=[p.originalForward.points,p.originalReverse.points,p.actualUnsignedRestoredCandidateForward.points,p.actualUnsignedRestoredCandidateReverse.points,p.proposedSameSideConnector];
 let nsegments=0,hit=0,direct=0,out=[];
 for(const r of rows){const q=r.q,[x,y,w,h]=streetRect(...q),inner=[x+sideSetback,y+sideSetback,w-2*sideSetback,h-2*sideSetback],a=p.q,dx=Math.min(a[0]+a[2],q[0]+q[2])-Math.max(a[0],q[0]),dy=Math.min(a[1]+a[3],q[1]+q[3])-Math.max(a[1],q[1]);let hcount=0,count=0;for(const path of paths)for(let j=1;j<path.length;j++){count++;if(clip(inner,path[j-1],path[j],8))hcount++;}nsegments+=count;hit+=hcount;direct+=Number(dx>0&&dy>0);out.push({kind:r.kind,q,inner,checks:count,clip8Hits:hcount,directOverlap:dx>0&&dy>0});}
 ck(rows.length===9&&paths.length===5&&nsegments===423&&hit===0&&direct===0,'local original source path conflict');
 return {scope:'one-last-xl2-civic-vs-nine-current-industrial-source-path-clip',sourceOnly:true,mayActivate:false,formalWriteAuthorized:false,actualLandRights:null,civicProofRawSHA:sha(c),industrialOverlayRawSHA:sha(i),district:'YD-XL2-02-D01',civicOriginalId:n.rows[0].originalCivicId,civicQ:p.q,industrialCurrentNewCount:rows.length,pathCount:paths.length,clip8SegmentChecks:nsegments,clip8Hits:hit,directOverlaps:direct,rows:out};
}

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const [oldPath,newPath]=process.argv.slice(2);if(!oldPath||!newPath)throw Error('baseline and candidate fixture traces required');
const old=JSON.parse(readFileSync(oldPath,'utf8')),fresh=JSON.parse(readFileSync(newPath,'utf8'));
const stats={},sum=(x,y)=>x+y,reads=c=>c.first+c.all+c.raw+c.batchReadStatements;let baseline=0,candidate=0,n=0,writes=0,batches=0,oldWall=0,newWall=0;let groups={};
for(const i of Object.keys(old)){const a=old[i],b=fresh[i];assert(b);assert.deepEqual(a.digest,b.digest,'final 20 table digest '+i);assert.equal(a.trace.length,b.trace.length);let o=0,r=0;
for(let j=0;j<a.trace.length;j++){const x=a.trace[j],y=b.trace[j];assert.equal(x.action,y.action);assert.deepEqual(x.view,y.view,'exact response '+i+':'+j);for(const k of ['run','batch','batchWriteStatements','batchReadStatements'])assert.equal(x.counts[k],y.counts[k],'unchanged database action count '+i+':'+j+':'+k);assert.ok(reads(y.counts)<=reads(x.counts),'read reduction fails '+i+':'+j);const z=groups[x.action]??={n:0,old:0,new:0,oldMax:0,newMax:0};z.n++;z.old+=reads(x.counts);z.new+=reads(y.counts);z.oldMax=Math.max(z.oldMax,reads(x.counts));z.newMax=Math.max(z.newMax,reads(y.counts));o+=reads(x.counts);r+=reads(y.counts);writes+=x.counts.run+x.counts.batchWriteStatements;batches+=x.counts.batch;oldWall+=x.wallMs;newWall+=y.wallMs;n++}
stats[i]={actions:a.trace.length,oldReads:o,newReads:r,saved:o-r};baseline+=o;candidate+=r}
assert.equal(Object.keys(fresh).length,Object.keys(old).length);assert.equal(n,316);assert.ok(candidate<baseline);
console.log(JSON.stringify({actions:n,baselineReads:baseline,candidateReads:candidate,reduction:baseline-candidate,percent:Math.round((baseline-candidate)*10000/baseline)/100,writes,batches,allSixFinal20TablesAndEveryResponseIdentical:true,perSchool:stats,perAction:groups,oldLocalWallMs:oldWall,newLocalWallMs:newWall},null,2));

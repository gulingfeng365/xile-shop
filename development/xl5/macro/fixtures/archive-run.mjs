// Paired CPU/RSS experiment with identical output checks in both modes.
// It compares all records to the committed, independently rebuilt table.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {withEngine,seed,pin} from '../src/engine.mjs';
import {scenarioInputs,scenarioSession} from '../src/simulation.mjs';
import {adaptEngine} from '../src/overlay.mjs';
import {withArchiveCopies} from './archive-engine.mjs';
import {check} from '../src/calibration.mjs';

export async function benchmark(mode,scenario,horizon,restart=false){
  const full=mode==='copy';
  check((full||mode==='archive')&&Number.isInteger(horizon)&&horizon>=1&&horizon<=120,'timing arguments');
  const raw=gunzipSync(readFileSync(new URL('../evidence/operating/periods.jsonl.gz',import.meta.url)));
  const periods=raw.toString().trim().split('\n').filter(x=>JSON.parse(x).series==='operating-'+scenario);
  check(horizon<=periods.length,'missing comparison');
  const digest=createHash('sha256');
  for(const f of ['archive-run.mjs','archive-engine.mjs','../src/archive-clone.mjs'])
    digest.update(readFileSync(new URL(f,import.meta.url)));
  const levels=[],start=performance.now(),cpu=process.cpuUsage();
  const stats=()=>{const u=process.cpuUsage(cpu);return {elapsedMs:Math.round(performance.now()-start),
    cpuMs:Math.round((u.user+u.system)/1000),peakRssKiB:process.resourceUsage().maxRSS}};
  return withEngine(async ctx=>{
    const p=await scenarioInputs(ctx.source,'operating');
    let s=scenarioSession(ctx,p,scenario),checksum=null,rows=0;
    while(s.index<horizon){
      const {record,accounts}=s.advance(),i=s.index;
      check(JSON.stringify(record)===periods[i-1],'different record '+i);
      rows+=accounts.leaves.length+accounts.cities.length+accounts.states.length+1;
      if(i===6){
        const saved=s.save();checksum=saved.checksum;
        if(restart)s=scenarioSession(ctx,p,scenario,JSON.parse(JSON.stringify(saved)));
      }
      if([1,6,12,24,60,120].includes(i)||i===horizon){
        s.retry();
        const sample={i,...stats(),chain:s.chain};
        console.error(sample.i,sample.elapsedMs,sample.cpuMs,sample.peakRssKiB);
        levels.push(sample);
      }
    }
    return {formal:false,mode,pin,seed,scenario,horizon,restart,checksum,root:s.root,
      runner:digest.digest('hex'),chain:s.chain,levels,rows,node:process.version,arch:process.arch,
      platform:process.platform,...stats()};
  },full?adaptEngine:withArchiveCopies);
}
if(import.meta.main)console.log(JSON.stringify(await benchmark(process.argv[2],process.argv[3],Number(process.argv[4]),
  process.argv[5]==='resume'),null,2));

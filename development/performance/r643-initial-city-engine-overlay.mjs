// Source-only exact browser asset composer. No account/production requests or deployment.
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
const HASH=s=>createHash('sha256').update(s).digest('hex');
const BASES=new Set(["c904ca8a5a7c9dee103504228771bddadb63426b4ea1834b90a03e44aebb1c1b",'e20c987205d3f11ded7ce589e940eb84a7678393c248c4655a36a4a03eeee16e']);
const KEY='/city2d-engine.mjs';
const EXPECT={before:'6594b4df24c45dd82f11d6ea728c27a76cb0023da0dcc3b5c1d92dda6fc17ea9',after:'c5168ab5374ee9225e82d495c8d3ea29d14b79843932c05414fe95868116e550'};
const hooks=[
  {
    "before": "  const verticalRoads = roads.filter(road => road.roadId.startsWith('road-grid-v-'));\n  let developedCount = 0;",
    "after": "  const verticalRoads = roads.filter(road => road.roadId.startsWith('road-grid-v-'));\n  // Vertical road distance depends only on the plot column, never its row.\n  const accessByColumn = Array.from({ length: grid.columns }, (_, column) => {\n    const x = -44 + column * grid.plotSpacingX;\n    const nearest = verticalRoads.reduce((best, road) => {\n      const distance = Math.abs(road.points[0][0] - (x + grid.plotWidth / 2));\n      return !best || distance < best.distance ? { road, distance } : best;\n    }, null);\n    return nearest?.road.roadId || 'road-ginkgo';\n  });\n  let developedCount = 0;"
  },
  {
    "before": "      const nearest = verticalRoads.reduce((best, road) => {\n        const distance = Math.abs(road.points[0][0] - (x + grid.plotWidth / 2));\n        return !best || distance < best.distance ? { road, distance } : best;\n      }, null);\n      const accessRoadId = originalFixture ? (column % 4 < 2 ? 'road-lane-north' : 'road-lane-south') : nearest?.road.roadId || 'road-ginkgo';",
    "after": "      const accessRoadId = originalFixture ? (column % 4 < 2 ? 'road-lane-north' : 'road-lane-south') : accessByColumn[column];"
  },
  {
    "before": "  const buildings = [];\n  plots.forEach(plot => {\n    if (plot.developmentState !== 'developed' || plot.landUse === 'park') return;\n    buildings.push(buildingFor(plot, buildingOrdinal(plots, plot.plotId), startWorldMs, rand));\n  });",
    "after": "  const buildings = [];\n  // initialPlots supplies unique IDs in order. Count every non-park plot,\n  // including undeveloped plots, to retain exactly the old building ordinal.\n  let ordinal = 0;\n  plots.forEach(plot => {\n    if (plot.landUse === 'park') return;\n    ordinal += 1;\n    if (plot.developmentState !== 'developed') return;\n    buildings.push(buildingFor(plot, ordinal, startWorldMs, rand));\n  });"
  }
];
const fail=s=>{throw Error(s)};
export function composeInitialCityCandidate(worker,{expectedWorkerSHA}={}){
 // An integrator may pass a separately verified exact SHA after other source-only overlays.
 // This does not trust an arbitrary input or relax the exact engine asset hash.
 if(typeof worker!=='string')fail('worker must be text');
 const baseline=HASH(worker);
 if(expectedWorkerSHA!==undefined?(!/^[a-f0-9]{64}$/.test(expectedWorkerSHA)||expectedWorkerSHA!==baseline):!BASES.has(baseline))fail('wrong exact worker baseline');
 const candidates=[...worker.matchAll(/"(\/[^"\r\n]+)"\s*:\s*"([A-Za-z0-9+/=]+)"/g)];
 const assets=new Map(candidates.filter(r=>Buffer.from(r[2],'base64').subarray(0,2).equals(Buffer.from([31,139]))).map(r=>[r[1],r[2]]));
 if(!assets.size||candidates.filter(r=>r[1]===KEY).length!==1||(!expectedWorkerSHA&&assets.size!==261))fail('unexpected asset graph');
 const oldGzip=assets.get(KEY),before=gunzipSync(Buffer.from(oldGzip,'base64')).toString('utf8');
 if(HASH(before)!==EXPECT.before)fail('wrong source digest');
 let after=before;
 for(const h of hooks){if(after.split(h.before).length!==2)fail('non-unique old anchor');after=after.replace(h.before,h.after)}
 let undo=after;
 for(const h of hooks.slice().reverse()){if(undo.split(h.after).length!==2)fail('non-unique new anchor');undo=undo.replace(h.after,h.before)}
 if(undo!==before||HASH(after)!==EXPECT.after)fail('asset round trip failed');
 const newGzip=gzipSync(Buffer.from(after),{level:9}).toString('base64');
 let from=JSON.stringify(oldGzip),to=JSON.stringify(newGzip);
 if(worker.split(from).length!==2||worker.includes(to))fail('non-unique gzip body');
 const output=worker.replace(from,to);
 if(output.split(to).length!==2||output.replace(to,from)!==worker)fail('worker round trip failed');
 const updated=new Map([...output.matchAll(/"(\/[^"\r\n]+)"\s*:\s*"([A-Za-z0-9+/=]+)"/g)].filter(r=>Buffer.from(r[2],'base64').subarray(0,2).equals(Buffer.from([31,139]))).map(r=>[r[1],r[2]]));
 if(updated.size!==assets.size||updated.get(KEY)!==newGzip||[...assets].some(([k,v])=>k!==KEY&&updated.get(k)!==v))fail('unrelated packed asset changed');
 return {worker:output,asset:KEY,beforeSHA:EXPECT.before,afterSHA:EXPECT.after,beforeWorkerSHA:baseline,afterWorkerSHA:HASH(output),unchangedPackedAssetCount:assets.size-1,rollback:worker};
}

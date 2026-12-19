// Isolated fixture only, never embed this in a deployed Worker.
// Fixture assets must be served from localhost/127.0.0.1/[::1].
// Start the real map entry with the approved fixture, not a custom waypoint.
// Before loading the isolated tab use addInitScript(() => {
//   globalThis.__qaWalkSamples = [];
//   globalThis.__qaWalkRead = record => {
//     if (globalThis.__qaWalkSamples.length < 16) globalThis.__qaWalkSamples.push(record);
//   };
// });
// Diff only these three source anchors in the isolated /city2d-journey-guide.js response,
// apply identically to both pinned R137 and the otherwise exact 7a7e327 test Worker.
// Compare only same-kind samples with same entry and goal (no footpoint change),
// equal full paths and same traffic/scene conditions. Report missing match as HOLD.
// This brackets actual synchronous continueWalk/replan calls (includes their refresh),
// not a browser frame estimate. Detailed points are copied after the perf range.
const probe="// ISOLATED QA HARNESS ONLY — insert inside journeyGuide, after let job=null.\n let qaWalkSequence=0;\n function qaContinue(kind,run,marker){\n  if(typeof location==='undefined'||!['localhost','127.0.0.1','[::1]'].includes(location.hostname)||typeof globalThis.__qaWalkRead!=='function')return run(marker);\n  if(marker?.mode!=='步行'||marker?.transit!==true)return run(marker);\n  const id='qa-walk-'+(++qaWalkSequence),entry=currentPosition(),goal=[marker.x,marker.y];\n  performance.mark(id+'-in');\n  let result;\n  try{return result=run(marker)}\n  finally{\n   performance.mark(id+'-out');\n   performance.measure(id,id+'-in',id+'-out');\n   const points=Array.isArray(result)?result.map(([x,y])=>[x,y]):[];\n   const elapsed=performance.getEntriesByName(id,'measure').at(-1)?.duration;\n   performance.clearMarks(id+'-in');performance.clearMarks(id+'-out');performance.clearMeasures(id);\n   // QA capture only; array copied after the measured synchronous range.\n   try{globalThis.__qaWalkRead({kind,entry,goal,elapsed,remainingAtEntry:Math.hypot(entry[0]-goal[0],entry[1]-goal[1]),\n    endpoint:points.at(-1)??null,points})}catch{}\n  }\n }";
function replaceExactly(source,a,b){
 if(source.split(a).length!==2)throw new Error('QA source anchor missing or not unique');
 return source.replace(a,b);
}
export function addIsolatedContinueWalkProbe(source){
 const within='export function journeyGuide({';
 const start=source.indexOf(within),end=source.indexOf('// Long travel never',start);
 if(start<0||end<0||source.split(within).length!==2)throw new Error('unrecognized journey guide');
 let module=source.slice(start,end);
 module=replaceExactly(module,' let job=null;',' let job=null;\n'+probe);
 module=replaceExactly(module,'job.walk=start(job.marker)??null;',"job.walk=qaContinue('retry/replan',start,job.marker)??null;");
 module=replaceExactly(module,'job.walk=continueWalk(job.marker)??null;',"job.walk=qaContinue('continue/normal-end',continueWalk,job.marker)??null;");
 return source.slice(0,start)+module+source.slice(end);
}

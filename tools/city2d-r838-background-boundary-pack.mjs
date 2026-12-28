// Pure, exact packed Worker transform; no deployment or external writes.
const changes=[
 [
  "import {autoNavElapsedSeconds,integrateElapsedSteps} from './city2d-auto-nav-progress.js?v=w63owner2-r149-pr71';",
  "import {autoNavElapsedSeconds,integrateElapsedSteps,autoNavSampleElapsed} from './city2d-auto-nav-progress.js?v=w63owner2-r149-pr71-r838-background-boundary';"
 ],
 [
  "let autoNavTimer=null,lastAutoNavAdvance=0;\nfunction advanceAutoNavByElapsed(elapsedSeconds){\n if(!autoNavKeepsMoving()||car||cycleRide||roadTrip||!(elapsedSeconds>0))return;\n // Riding never integrates walking inputs. Reconcile once when visible,\n // before a connector can start or an arrival can clear the saved seat.\n if(silverRide){if(!document.hidden)updateSilverBus();return}\n for(const dt of integrateElapsedSteps(elapsedSeconds))update(dt);\n transitGuide?.tick({manual:false});\n updateAutoTrip();updateSilverBus();updateMetro2();\n if(coastService)updateCoastRide();\n canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y);\n}\nfunction pumpAutoNavBackground(){\n if(!document.hidden||!autoNavKeepsMoving())return;\n const now=performance.now();\n const elapsed=autoNavElapsedSeconds(now-(lastAutoNavAdvance||now));\n lastAutoNavAdvance=now;\n advanceAutoNavByElapsed(elapsed);\n rememberStreetView(true);\n}\nfunction syncAutoNavBackground(){\n if(document.hidden&&autoNavKeepsMoving()){\n  lastAutoNavAdvance=performance.now();\n  if(autoNavTimer==null)autoNavTimer=setInterval(pumpAutoNavBackground,120);\n  return;\n }\n if(autoNavTimer!=null){clearInterval(autoNavTimer);autoNavTimer=null}\n if(lastAutoNavAdvance){\n  const elapsed=autoNavElapsedSeconds(performance.now()-lastAutoNavAdvance);\n  lastAutoNavAdvance=0;\n  advanceAutoNavByElapsed(elapsed);\n  last=performance.now();\n }\n}\n",
  "let autoNavTimer=null,lastAutoNavAdvance=null;\n// The background timer bypasses frame(), so it must independently keep the\n// same painted character/scene. It is never allowed to restore a stale view.\nfunction backgroundAutoNavSample(){\n const route=autoTrip??(waypoint?.transit?waypoint:null)??silverRide;\n const scope=world63OwnerPlay?society?.visualReturnScope():'local';\n const ready=!!route&&mapEntryPainted&&!!world&&(!world63OwnerPlay||\n  !!scope&&scope===visualScope&&society?.sessionRejected()===false&&\n  society?.visualReturnPending()===false&&!visualReturn?.locked())&&\n  (!ruralTerrain||indoor()||ruralRegionReady(x,y,{view:true}))&&\n  (!!silverRide||!footRoutePaused());\n return {at:performance.now(),route,scope,ready};\n}\nfunction advanceAutoNavByElapsed(elapsedSeconds){\n if(!autoNavKeepsMoving()||car||cycleRide||roadTrip||!(elapsedSeconds>0)||!backgroundAutoNavSample().ready)return;\n // Riding never integrates walking inputs. Reconcile once when visible,\n // before a connector can start or an arrival can clear the saved seat.\n if(silverRide){if(!document.hidden)updateSilverBus();return}\n for(const dt of integrateElapsedSteps(elapsedSeconds))update(dt);\n transitGuide?.tick({manual:false});\n updateAutoTrip();updateSilverBus();updateMetro2();\n if(coastService)updateCoastRide();\n canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y);\n}\nfunction pumpAutoNavBackground(){\n if(!document.hidden)return;\n if(!autoNavKeepsMoving()){\n  clearInterval(autoNavTimer);autoNavTimer=null;lastAutoNavAdvance=null;return\n }\n const now=backgroundAutoNavSample();\n const elapsed=autoNavSampleElapsed(lastAutoNavAdvance,now);\n lastAutoNavAdvance=now;\n advanceAutoNavByElapsed(elapsed);\n if(now.ready)rememberStreetView(true);\n}\nfunction syncAutoNavBackground(){\n // A previous paint is not a current open door. A visible frame must\n // enumerate the bus again before an automatic or manual boarding.\n renderedBuses.clear();\n if(document.hidden&&autoNavKeepsMoving()){\n  lastAutoNavAdvance=backgroundAutoNavSample();\n  if(autoNavTimer==null)autoNavTimer=setInterval(pumpAutoNavBackground,120);\n  return;\n }\n if(autoNavTimer!=null){clearInterval(autoNavTimer);autoNavTimer=null}\n if(lastAutoNavAdvance){\n  const elapsed=autoNavSampleElapsed(lastAutoNavAdvance,backgroundAutoNavSample());\n  lastAutoNavAdvance=null;\n  advanceAutoNavByElapsed(elapsed);\n  last=performance.now();\n }\n}\n"
 ],
 [
  " lastAutoNavAdvance=0;\n tell('已取消自动出行，可继续手动操作。');return true;",
  " lastAutoNavAdvance=null;\n tell('已取消自动出行，可继续手动操作。');return true;"
 ],
 [
  "return (!document.hidden||!!autoTrip)&&!silverRide&&!!queue&&!!bus&&society?.live()===true&&!society.boardingIssue()&&",
  "return !document.hidden&&!silverRide&&!!queue&&!!bus&&society?.live()===true&&!society.boardingIssue()&&"
 ]
];
const helper="\n// Only elapsed real time between two ready observations of the same route\n// owner and role scope is usable. A blocked or changed interval is discarded,\n// never replayed after the identity/scene/overlay becomes valid again.\nexport function autoNavSampleElapsed(before,after){\n if(!before?.ready||!after?.ready||!before.route||before.route!==after.route||\n    !before.scope||before.scope!==after.scope)return 0;\n return autoNavElapsedSeconds(after.at-before.at);\n}\n";
const sha=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))).map(x=>x.toString(16).padStart(2,'0')).join('');
export const r838BackgroundBoundaryPin={
 "mainSha": "1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d",
 "assetCount": 266,
 "assets": {
  "/city2d-auto-nav-progress.js": "b524e47b1862c5d7e7f2da142fe018f3a249a527221c95500ef9b5824ee5922e",
  "/city2d.js": "3e2c3aeaef0dbb2e6d5a5fdf4f7362c5821408db12e5e6fe51252fd54fe0f719",
  "/open-world.html": "8a0cf05f99a7d141f3c06e35ea535707d40433105730d2da96308003652fdfb6"
 }
};
export async function composeR838BackgroundBoundary(main,pin=r838BackgroundBoundaryPin){
 if(await sha(main)!==pin.mainSha)throw Error('main baseline mismatch');
 const at=[...main.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)];
 if(at.length!==pin.assetCount)throw Error('asset inventory mismatch');
 let next=main;const old=[],assets={};
 for(const path of ['/city2d-auto-nav-progress.js','/city2d.js','/open-world.html']){
  const entries=at.filter(x=>x[1]===path);if(entries.length!==1)throw Error('asset '+path);const a=entries[0];
  const t=await new Response(new Blob([Uint8Array.from(atob(a[2]),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  if(await sha(t)!==pin.assets[path])throw Error('asset baseline mismatch '+path);
  let n=t;
  if(path.endsWith('progress.js')){if(n.includes('export function autoNavSampleElapsed'))throw Error('already applied');n+=helper}
  else if(path==='/city2d.js'){for(const [x,y] of changes){if(n.split(x).length!==2)throw Error('city anchor '+x.slice(0,80));n=n.replace(x,y)}}
  else{const r=/\/world63-assets\/city2d\.js\?v=[^"']+/g;if([...n.matchAll(r)].length!==1||n.includes('-r838-background-boundary'))throw Error('shell anchor');n=n.replace(r,x=>x+'-r838-background-boundary')}
  const data=new Uint8Array(await new Response(new Blob([n]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';
  for(let i=0;i<data.length;i+=30000)b+=String.fromCharCode(...data.slice(i,i+30000));
  const slot=a[0].replace(a[2],btoa(b));if(next.split(a[0]).length!==2)throw Error('packed slot');next=next.replace(a[0],slot);old.push([slot,a[0]]);assets[path]={before:await sha(t),after:await sha(n)};
 }
 let inverse=next;for(const [a,b] of old.reverse())inverse=inverse.replace(a,b);
 if(inverse!==main)throw Error('inverse mismatch');return {main:next,proof:{mainBefore:pin.mainSha,mainAfter:await sha(next),count:at.length,inverse:true,assets}};
}

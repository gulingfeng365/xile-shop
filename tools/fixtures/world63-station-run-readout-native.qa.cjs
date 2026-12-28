const assert=require('node:assert/strict'),z=require('node:zlib'),vm=require('node:vm'),crypto=require('node:crypto');
function digest(s){return crypto.createHash('sha256').update(s).digest('hex')}
async function run(data){
 const {pin,cityGzip,shellGzip,composer}=data,city=z.gunzipSync(Buffer.from(cityGzip,'base64')).toString(),shell=z.gunzipSync(Buffer.from(shellGzip,'base64')).toString();
 assert.equal(digest(city),pin.citySha);assert.equal(digest(shell),pin.shellSha);
 const mod=await import('data:text/javascript;base64,'+Buffer.from(composer).toString('base64'));
 const patch=mod.patchBusPlatformReadout(city,shell);new vm.SourceTextModule(patch.city);
 function source(s){const i=s.indexOf('function openManualBusMenu(){'),k=s.indexOf('function updateStationPrompt(){',i);assert(i>=0&&k>i);return s.slice(i,k)}
 function stationWait(s){const i=s.indexOf('function stationWaitText('),k=s.indexOf('function busSignText(',i);assert(i>=0&&k>i);return s.slice(i,k)}
 assert.equal(stationWait(city),stationWait(patch.city));
 const base={route:'line/a',atStop:'本站',nextStop:'下一站',stopped:true,cycle:3,x:100,y:150,vehicleId:'unit-a',groundRevision:'geom1'};
 function harness(s){
  let t=1000,scope='scope-a',live=true,rejected=false,issue=null,arrival=t,hidden=false,seen={...base},run={...base};
  let ss=0,waitReads=0,calls=0,waitClicks=0,close,refresh,cleared=false;
  const row=(label,action)=>({textContent:label,style:{},action});
  const el={title:{},body:{},visit:{removeAttribute(){}},rides:{replaceChildren(...rows){this.rows=rows}}};
  const legs=[{from:'本站',to:'下一站',line:{name:'甲路',route:'line/a'}},{from:'本站',to:'下一站',throughTo:'终点',line:{name:'甲路',route:'line/a'}},{from:'本站',to:'另一站',line:{name:'甲路',route:'line/a'}}];
  const ctx={manualBusChoices:()=>legs,clearInput(){},$:k=>el[k],button:row,modal:{close(){close?.()},showModal(){},addEventListener(k,cb){assert.equal(k,'close');close=cb}},tell(){},setInterval(f,ms){assert.equal(ms,1000);refresh=f;return 9},clearInterval(id){assert.equal(id,9);cleared=true},
  doc:{},document:{get hidden(){return hidden}},society:{trafficTime:()=>t,visualReturnScope:()=>scope,live:()=>live,sessionRejected:()=>rejected,boardingIssue:()=>issue},
  cross:{journey:()=>null,next:()=>{waitReads++;return arrival}},apricotLocal:{journey:()=>null,nextArrival:()=>null},silverRightBus:{key:'none'},world63OwnerPlay:true,apricotBus:{key:'none'},civicFeeder:{key:'none'},qingheBus:{nextArrival:()=>null},regionalBus:{nextArrival:()=>null},campusFederalValidation:{nextArrival:()=>null},xuelinValidation:{nextArrival:()=>null},
  world:{},silverTraffic(route,time){assert.equal(route,'line/a');assert.equal(time,t);ss++;return run},renderedBuses:{get(route){assert.equal(route,'line/a');return seen}},silverService:{wait(){waitClicks++;return true}}};
  vm.createContext(ctx);
  vm.runInContext(stationWait(s)+'\n'+(s.includes('function stationRunReadout(')?s.slice(s.indexOf('function stationRunReadout('),s.indexOf('function openManualBusMenu(){')):'')+source(s)+'\nopenManualBusMenu()',ctx);
  return {el,refresh:()=>refresh(),get stats(){return {ss,waitReads,waitClicks,cleared}},set(v){if('t'in v)t=v.t;if('scope'in v)scope=v.scope;if('live'in v)live=v.live;if('rejected'in v)rejected=v.rejected;if('issue'in v)issue=v.issue;if('arrival'in v)arrival=v.arrival;if('hidden'in v)hidden=v.hidden;if('seen'in v)seen=v.seen;if('run'in v)run=v.run},texts:()=>el.rides.rows.slice(0,3).map(r=>r.textContent),close:()=>close(),click:()=>el.rides.rows[0].action()};
 }
 const old=harness(city);old.set({seen:null});old.refresh();assert(old.texts()[0].includes('已到站'));assert(!old.el.body.textContent.includes('未知'));
 const h=harness(patch.city);assert(h.el.body.textContent.includes('正式客流、余座和满载数据尚未接通，当前未知'));assert(h.texts()[0].includes('已见同班实车停靠'));assert(h.texts()[1].includes('已见同班实车停靠'));assert(h.texts()[2].includes('班表到站，实车待核对'));
 assert.deepEqual(h.stats,{ss:1,waitReads:1,waitClicks:0,cleared:false});
 let mismatches=0;
 for(const seen of [null,{...base,route:'line/b'},{...base,atStop:'他站'},{...base,nextStop:'反向'},{...base,cycle:2},{...base,cycle:undefined},{...base,vehicleId:'unit-b'},{...base,groundRevision:'old'}, {...base,stopped:false},{...base,layover:true},{...base,x:103},{...base,x:NaN},{...base,alightOnly:true}]){
  h.set({seen});h.refresh();assert(h.texts()[0].includes('实车待核对'));mismatches++
 }
 h.set({seen:{...base,alightOnly:true},run:{...base,alightOnly:true}});h.refresh();assert(h.texts()[0].includes('仅下客'));
 h.set({seen:null,run:{...base},arrival:62001});h.refresh();assert(h.texts()[0].includes('预计等候 1 分 2 秒（现实时间）'));
 h.set({arrival:null});h.refresh();assert(h.texts()[0].includes('到站时间待核对'));
 let unavailable=0;
 for(const v of [{scope:'other'},{scope:'scope-a',live:false},{live:true,rejected:true},{rejected:false,issue:'同步中'},{issue:null,hidden:true},{hidden:false,t:NaN}]){
  const count=h.stats.ss;h.set(v);h.refresh();assert(h.texts().every(s=>s.includes('行车时钟待核对')));assert.equal(h.stats.ss,count);unavailable++;
 }
 h.set({t:1000,scope:'scope-a',live:true,rejected:false,issue:null,hidden:false,seen:{...base},arrival:1000});h.refresh();
 assert(h.texts()[0].includes('已见同班实车停靠'));assert.equal(h.stats.waitClicks,0);
 h.click();assert.equal(h.stats.waitClicks,1);assert(h.stats.cleared);
 console.log('ACTUAL_STATION_QA '+JSON.stringify({pins:true,oldFalseAtStop:true,oldScheduleExactUnchanged:true,newSameRunProjection:true,exactDirection:true,mismatchRejected:mismatches,alightOnly:true,eta:true,unknownEta:true,missingClockRejected:unavailable,dedupPerSecond:true,explicitOccupancyUnknown:true,originalClickPreserved:true,timerCleared:true,actualCityESMSyntax:true,formalWrites:0,boarded:0,fees:0,domMode:'native minimal DOM using actual menu and station wait code; no Chromium or production scene'}));
}
const readline=require('node:readline').createInterface({input:process.stdin,terminal:false});let chunks=[];readline.on('line',line=>{if(line==='END'){readline.close();run(JSON.parse(Buffer.from(chunks.join(''),'base64'))).catch(e=>{console.error(e);process.exitCode=1})}else chunks.push(line)});

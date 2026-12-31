// Native isolated execution of exact current Finder controller bodies.
// No browser, movement, transport booking, fee, live player, or database.
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const names=['autoPublicTrip','walkTrip','navigate','motorwayMode'];
const exact=(s,start,end)=>{const a=s.indexOf(start),b=s.indexOf(end,a+start.length);assert.ok(a>=0&&b>a,start);return s.slice(a,b)};
function dom(){
 const all=[],doc={createElement:tag=>new E(tag)},root=new E('dialog');
 classDummy();
 function classDummy(){}
 function E(tag){this.tagName=tag.toUpperCase();this.children=[];this.parent=null;this.hidden=false;this.disabled=false;this.type='';this.name='';this.id='';this.value='';this.attrs={};this.style={};this._checked=false;all.push(this)}
 Object.defineProperty(E.prototype,'checked',{get(){return this._checked},set(v){if(v&&this.type==='radio'&&this.name)for(const x of all)if(x!==this&&x.type==='radio'&&x.name===this.name)x._checked=false;this._checked=!!v}});
 E.prototype.remove=function(){if(this.parent){this.parent.children=this.parent.children.filter(x=>x!==this);this.parent=null}};
 E.prototype.append=function(...xs){for(const x of xs){if(typeof x==='object'){x.remove();x.parent=this}this.children.push(x)}};
 E.prototype.replaceChildren=function(...xs){for(const x of this.children)if(x&&typeof x==='object')x.parent=null;this.children=[];this.append(...xs)};
 E.prototype.before=function(x){x.remove();const p=this.parent;assert.ok(p);p.children.splice(p.children.indexOf(this),0,x);x.parent=p};
 E.prototype.after=function(x){x.remove();const p=this.parent;assert.ok(p);p.children.splice(p.children.indexOf(this)+1,0,x);x.parent=p};
 E.prototype.contains=function(x){return this===x||this.children.some(v=>typeof v==='object'&&v.contains(x))};
 E.prototype.querySelectorAll=function(sel){const out=[];const scan=x=>{if(typeof x!=='object')return;if(sel==='input[value]:enabled'&&x.tagName==='INPUT'&&x.value&&!x.disabled)out.push(x);x.children.forEach(scan)};scan(this);return out};
 E.prototype.setAttribute=function(n,v){this.attrs[n]=String(v)};
 const mode=doc.createElement('label');mode.id='mode';const arrow=doc.createElement('input');arrow.type='checkbox';arrow.id='navigate';mode.append(arrow,' 自驾指路，保留当前位置');root.append(mode);
 const $=id=>all.find(x=>x.id===id);
 return {doc,root,mode,arrow,$,all,button:n=>{const x=doc.createElement('button');x.textContent=n;return x}};
}
function initUi(source){
 const d=dom(),code=exact(source,"if(national){\n const label=document.createElement('label'),input=document.createElement('input');",'function fillNearbyDestinationShortcuts');
 const fn=new Function('env',`with(env){let refreshPublicCoastMode=null;${code}; return refreshPublicCoastMode}`);
 fn({national:true,world63OwnerPlay:true,document:d.doc,$:d.$,publicTripModes:['公交','地铁','高铁','普通铁路'],bulkTransitModes:v=>({enabled:v.length>0,all:v.every(Boolean),next:!v.every(Boolean)}),coastScope:()=>null,society:null,coastService:null,button:d.button,fillRoadGuide:()=>{}});
 return d;
}
const choose=(controls,id)=>{for(const name of names)controls[name].checked=name===id};
function selectEnv(id,{scope=true,active={},blocked=false}={}){
 const controls=Object.fromEntries(names.map(n=>[n,{id:n,checked:n===id,disabled:false}]));
 const calls=[],intro={textContent:''};
 const env={world63OwnerPlay:scope,blockIndoorFinderRoute:()=>!!active.indoor,
 resolveMapAccess:(name,point)=>blocked?null:{name,point},unreachableDestinationCaption:()=> '目标入口不可用',
 walkable:()=>!blocked,car:!!active.car,cab:!!active.cab,cycleRide:!!active.cycleRide,passage:!!active.passage,silverRide:!!active.silverRide,bridgeRide:!!active.bridgeRide,coastRide:!!active.coastRide,roadTrip:!!active.roadTrip,
 autoTrip:null,transitGuide:null,cancelAutoTrip:()=>calls.push('cancel'),canvas:{dataset:{}},performance:{now:()=>1},
 $:n=>controls[n]??(n==='travel'?{close:()=>calls.push('close')}:intro),tell:t=>calls.push({kind:'message',text:t}),
 offerAutomaticTrip:(name,u,v)=>calls.push({kind:'public',name,x:u,y:v}),guideWalkingDestination:(name,u,v)=>calls.push({kind:'walk',name,x:u,y:v}),setWaypoint:p=>calls.push({kind:'direction',...p})};
 return {controls,calls,intro,env};
}
const movementCalls=c=>c.calls.filter(x=>['public','walk','direction','road'].includes(x?.kind));
async function runFinderMode(input,composer){
 assert.equal(sha(input.city),input.pin.citySha);assert.equal(sha(input.shell),input.pin.shellSha);const patch=composer.patchFinderModes(input.city,input.shell);
 assert.equal(sha(patch.city),input.afterCity);assert.equal(sha(patch.shell),input.afterShell);
 const oldUi=initUi(input.city),newUi=initUi(patch.city);
 assert.equal(oldUi.$('mode').hidden,true);assert.equal(oldUi.$('destinationModes').contains(oldUi.arrow),false);
 assert.equal(newUi.$('mode').hidden,false);assert.equal(newUi.$('destinationModes').contains(newUi.arrow),true);
 for(const n of names){const e=newUi.$(n);assert.equal(e.type,'radio');assert.equal(e.name,'destinationMode');assert.ok(newUi.$('destinationModes').contains(e))}
 const filters=newUi.$('publicModeFilters').querySelectorAll('input[value]:enabled');assert.equal(filters.length,2);assert.ok(filters.every(x=>x.checked));
 for(const n of names){newUi.$(n).checked=true;assert.deepEqual(names.filter(x=>newUi.$(x).checked),[n]);assert.equal(composer.formalFinderMode(newUi.$),n)}
 const reopen=exact(patch.city,'  const previous=world63OwnerPlay?formalFinderMode($):null;',"  $('tripIntro').textContent=lookupOnly?");
 const restore=new Function('env',`with(env){${reopen}; return formalFinderMode($)}`);
 for(const n of names){newUi.$(n).checked=true;const restored=restore({world63OwnerPlay:true,national:true,lookupOnly:false,shortcut:null,formalFinderMode:composer.formalFinderMode,$:newUi.$,car:false,cab:false,cycleRide:false,passage:false,silverRide:false,bridgeRide:false,coastRide:false,clearInput(){},refreshPublicCoastMode(){}});assert.equal(restored,n);assert.equal(newUi.$('publicModeFilters').hidden,n!=='autoPublicTrip')}
 const pre='function selectFormalDestination(name,point){',end='function publicAreaGround(u,v){',oldCode=exact(input.city,pre,end),newCode=exact(patch.city,'function formalFinderMode(readControl){',end),run=(code,c)=>new Function('env',`with(env){${code};selectFormalDestination('村屋访客入口',[12530156,5161252])}`)(c.env);
 const old=selectEnv('navigate');run(oldCode,old);assert.equal(movementCalls(old)[0]?.kind,'walk','actual R806/807 bug: manual self-drive wrongly starts walking');
 for(const [mode,result]of [['autoPublicTrip','public'],['walkTrip','walk'],['navigate','direction'],['motorwayMode','direction']]){
  const c=selectEnv(mode);run(newCode,c);assert.deepEqual(movementCalls(c),[{kind:result,name:'村屋访客入口',x:12530156,y:5161252}],mode);
  if(result==='direction')assert.ok(c.calls.some(x=>x.kind==='message'));
 }
 const none=selectEnv(null);run(newCode,none);assert.equal(movementCalls(none).length,0);assert.match(none.intro.textContent,/请选择且只选/);
 const ambiguous=selectEnv('navigate');ambiguous.controls.autoPublicTrip.checked=true;run(newCode,ambiguous);assert.equal(movementCalls(ambiguous).length,0);
 const disabled=selectEnv('walkTrip');disabled.controls.walkTrip.disabled=true;run(newCode,disabled);assert.equal(movementCalls(disabled).length,0);
 const blocked=selectEnv('navigate',{blocked:true});run(newCode,blocked);assert.equal(movementCalls(blocked).length,0);assert.equal(blocked.intro.textContent,'目标入口不可用');
 for(const status of ['cab','cycleRide','passage','silverRide','bridgeRide','coastRide','roadTrip','indoor']){
  const c=selectEnv('navigate',{active:{[status]:true}});run(newCode,c);assert.equal(movementCalls(c).length,0,status)
 }
 const driver=selectEnv('navigate',{active:{car:true}});run(newCode,driver);assert.equal(movementCalls(driver)[0]?.kind,'direction');
 for(const n of ['autoPublicTrip','walkTrip']){const c=selectEnv(n,{active:{car:true}});run(newCode,c);assert.equal(movementCalls(c).length,0,n)}
 // Execute exact current Finder result and civic callback branches. Existing
 // beginRoad call boundary is simulated, never creates a synthetic trip.
 const helper=exact(patch.city,'function formalFinderMode(readControl){','function selectFormalDestination(name,point){');
 const selector=exact(patch.city,' const select=entry=>{',' let shownMatches=');
 const civic=exact(patch.city,"   const planRoute=button('查看到这里的路线',()=>{","   planRoute.dataset.civicDestination=");
 let roadCalls=0,ordinaryCalls=0;
 for(const mode of names){
  const c=selectEnv(mode),entry={key:'physical-rural-visit:road-597308753#101',city:12,name:'辰湾区新村9',near:[12530156,5161252]},resolve=()=>({name:entry.name,point:entry.near,city:12});
  const nav={...c.env,count:c.intro,matched:[entry],deferRuralRoute:()=>false,finderEntrance:resolve,x:1,y:2,nearestSeat:()=>0,beginRoad:(city,r)=>{assert.equal(city,12);assert.deepEqual(r().point,entry.near);c.calls.push({kind:'road'})},selectFormalDestination:()=>c.calls.push({kind:'normal'}),selectLegacyDistrict:()=>assert.fail('legacy branch'),button:(_n,fn)=>{fn();return{}},shortcut:{resolve}};
  new Function('env',`with(env){${helper}${selector};select(env.entry)}`)({...nav,entry});
  new Function('env',`with(env){${helper}${civic}}`)(nav);
  const expected=mode==='motorwayMode'?'road':'normal';
  assert.equal(c.calls.filter(x=>x?.kind===expected).length,2,mode);
  assert.equal(c.calls.filter(x=>x?.kind===(expected==='road'?'normal':'road')).length,0,mode);
  if(expected==='road')roadCalls+=2;else ordinaryCalls+=2;
 }
 const denied=selectEnv('motorwayMode',{active:{bridgeRide:true}}),entry={city:12,name:'辰湾区新村9',near:[12530156,5161252]};
 new Function('env',`with(env){${helper}${selector};select(env.entry)}`)({...denied.env,entry,count:denied.intro,x:1,y:2,nearestSeat:()=>0,deferRuralRoute:()=>false,finderEntrance:()=>({name:entry.name,point:entry.near}),beginRoad:()=>assert.fail('active ride must not enter road planner'),selectFormalDestination:()=>assert.fail('active ride must not fall back')});
 assert.match(denied.intro.textContent,/正在乘车/);
 // Explicitly ensure same-city motorway is not handed off to cross-city start.
 const same=selectEnv('motorwayMode');new Function('env',`with(env){${helper}${selector};select(env.entry)}`)({...same.env,entry,count:same.intro,x:1,y:2,nearestSeat:()=>12,deferRuralRoute:()=>false,finderEntrance:()=>({name:entry.name,point:entry.near}),beginRoad:()=>assert.fail('same city'),selectFormalDestination:()=>same.calls.push({kind:'normal'})});assert.equal(same.calls.filter(x=>x.kind==='normal').length,1);
 assert.doesNotThrow(()=>new (require('node:vm').SourceTextModule)(patch.city));
 return {exactInputs:true,oldManualStartsWalk:true,fourRadioSameFieldset:true,eachModeRestoredDespiteCheckedFilters:4,explicitModeRouting:4,oldAndNewExactSelect:true,crossCityRoadOnly:roadCalls,selectedOtherModesHandoff:ordinaryCalls,mixedMissingDisabledRejected:3,activeTravelRejected:8,blockedDestinationRejected:1,manualDriverPointerOnly:true,walkingPublicBlockedWhileDriving:2,sameCityMotorwayDirectionOnly:true,actualNewCityESMSyntax:true,movementExecuted:0,feeExecuted:0,formalWrites:0,domMode:'native minimal DOM model and actual controller, not Chromium'};
}
module.exports={runFinderMode};
if(require.main===module){let s='';process.stdin.setEncoding('utf8');process.stdin.on('data',x=>s+=x);process.stdin.on('end',async()=>{try{const p=JSON.parse(s),c=await import('../world63-finder-mode-packed.mjs');console.log(JSON.stringify(await runFinderMode(p,c)))}catch(e){console.error(e.message);process.exitCode=1}})}

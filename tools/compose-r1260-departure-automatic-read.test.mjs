// Pure static source decision test, not actual game/run; original exact pose helper literal.
import assert from'node:assert/strict';
import{edits}from'./compose-r1260-departure-automatic-read.mjs';
const poseHelper="const validPose=p=>!!p&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&Number.isFinite(p.angle);\nfunction atOrdinaryDrive(q,p){\n if(!q||!validPose(p)||p.x!==q.pose.x||p.y!==q.pose.y)return false;\n // Equivalent floating-point angle normalization is not physical motion.\n const d=p.angle-q.pose.angle;return Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))<=1e-9;\n}\n";
const departure=edits.find(e=>e.label==='original departure read and frame pump'),newSource=departure.after,oldSource=departure.before;
const helper=newSource.slice(newSource.indexOf('function mayPumpRegisteredDeparture'),newSource.indexOf('function pumpRegisteredDepartureRead'));
const mayPump=new Function(poseHelper+'\n'+helper+';return mayPumpRegisteredDeparture')();
const digest='a'.repeat(64),session={scope:digest},c={scope:digest,key:'original-key',cid:'source-role',generation:1,pose:{x:10,y:11,angle:0}},hold={scope:digest,key:c.key,claim:c,session,map:digest,autoAfter:1000};
const context={hold,current:true,authorityReady:true,hidden:false,online:true,busy:false,scope:digest,key:c.key,cid:c.cid,generation:1,session,map:digest,pose:c.pose,now:1000};const cases=[];
function run(label,h=hold,values=context,expected=false){assert.equal(!!mayPump(h,values),expected,label);cases.push({label,expected})}
run('same original actor map and held pose due',hold,context,true);
run('same original definite refusal may read', {...hold,refused:true},{...context,hold:null},false);const refused={...hold,refused:true};run('same identity definite refused outcome also read',refused,{...context,hold:refused},true);
for(const [label,v]of [['not current',{current:false}],['no authority ready',{authorityReady:false}],['hidden foreground',{hidden:true}],['offline',{online:false}],['other parking business in progress',{busy:true}],['different scope',{scope:'b'.repeat(64)}],['different key',{key:'other'}],['different role',{cid:'other'}],['different generation',{generation:2}],['different current session scope',{session:{scope:'b'.repeat(64)}}],['different signed map',{map:'b'.repeat(64)}],['moved original pose',{pose:{...c.pose,x:12}}],['different actual angle',{pose:{...c.pose,angle:1}}],['before due',{now:999}],['invalid monotonic clock',{now:NaN}],['new hold not same item',{hold:{...hold}}]])run(label,hold,{...context,...v});
const already={...hold,autoBusy:true};run('already one read in flight',already,{...context,hold:already});const noClaim={...hold,claim:null};run('no original verified claim',noClaim,{...context,hold:noClaim});const malformed={...hold,claim:{...c,pose:null}};run('invalid old original pose',malformed,{...context,hold:malformed});
const equivalent={...context,pose:{...c.pose,angle:2*Math.PI}};run('same angle modulo full turn',hold,equivalent,true);run('same actual map scope with reconstructed session object',hold,{...context,session:{scope:digest}},true);
const pump=newSource.slice(newSource.indexOf('function pumpRegisteredDepartureRead'),newSource.indexOf('async function beginRegisteredParkingMotion'));
assert.equal(pump.includes('clearInput'),false);assert.equal(pump.includes('society.compete'),false);assert.equal(pump.includes('setCar('),false);assert.match(pump,/readRegisteredDeparture\(hold\)/);assert.match(pump,/Math\.min\(15000/);assert.match(pump,/hold\.autoBusy=true/);cases.push({label:'background only one existing read, no input clear or new POST',expected:true});
const oldAct="society.compete({type:'vehicleParking',op:'depart',plate:title.plate,purchased:title.purchased,scope,pickupId:permit.id})";
assert.equal(oldSource.split(oldAct).length,2);assert.equal(newSource.split(oldAct).length,2);
const nativeConfirmation=oldSource.slice(oldSource.indexOf('  if(hold.refused===true){'),oldSource.indexOf("   tell('已重新核对原正式车辆出发位置"));
assert.ok(newSource.includes(nativeConfirmation),'original true authority/pose/receipt and original refusal release untouched');cases.push({label:'existing accepted and refused owner confirmation preserved, original depart once',expected:true});
assert.ok(edits.every(e=>!e.after.includes('retryRegisteredDepartureRead')&&!e.after.includes('核对出发')));
assert.ok(edits.find(e=>e.label==='automatic frame read only').after.includes('pumpRegisteredDepartureRead();throttle=0;return'));
assert.ok(edits.find(e=>e.label==='prevent no-claim new mount and remove manual retry shortcut').after.includes('registeredPickupPermit.scope===society?.visualReturnScope()'));
cases.push({label:'no manual departure check button and no new claimless mount',expected:true});
console.log(JSON.stringify({count:cases.length,cases,pureSourceOnly:true}));

import {createHash} from 'node:crypto';
export const base='f567ee0c498207990e7943f7c364b31742e1bb4a31d48705c5687e0fbcbdb11e',candidate='b7adb5f74dec38521bdcee3404fd1db948042b49454d5b00c42d9af8c9591c8d',pilotModule='82b46042f445bd91e19b715b8090a9acb5fc88016063e537d47ff19d3dde57a4';
export const steps=[["import{createTrialCity2OccupationPilotGateway as _xileCreatePopPilotGateway}from\"./pop-pilot-runtime.mjs\";\nvar C={env:{CITY_NATIONAL:\"1\"}};var h0=","var C={env:{CITY_NATIONAL:\"1\"}};var h0="],["const _xileProtectedPopPilot=_xileCreatePopPilotGateway({authorize:A2});","let __xl5PopPilotGatewayPending;async function _xileProtectedPopPilot(r,o){const pending=__xl5PopPilotGatewayPending??=import(\"./pop-pilot-runtime.mjs\").then(M=>M.createTrialCity2OccupationPilotGateway({authorize:A2}));let gateway;try{gateway=await pending}catch{if(__xl5PopPilotGatewayPending===pending)__xl5PopPilotGatewayPending=undefined;return j0(\"独立职业试点暂不可用。\",503)}return gateway(r,o)}"]];
const sha=s=>createHash('sha256').update(s).digest('hex');
const exact=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique deferred pilot anchor');return s.replace(a,b)};
function assetObject(s){
 const i=s.indexOf('var fp={')+7,z=s.indexOf('},uS=qc(fp);',i)+1;
 if(i===6||z<1)throw Error('asset object missing');
 const a=s.slice(i,z);
 if(Object.keys(JSON.parse(a)).length!==271||sha(a)!=='1f1dc4074d3cb76691de8d9997681369b707dab291db685310f16d8e40f06cd7')throw Error('asset object changed');
 return a;
}
export function prepareR882DeferredPilot(main,pilot=null){
 if(sha(main)!==base||pilot!==null&&sha(pilot)!==pilotModule)throw Error('wrong R882 baseline');
 const before=assetObject(main),out=steps.reduce((s,[a,b])=>exact(s,a,b),main);
 if(sha(out)!==candidate||before!==assetObject(out)||undoR882DeferredPilot(out)!==main)throw Error('candidate or inverse mismatch');
 return out;
}
export function undoR882DeferredPilot(main){
 if(sha(main)!==candidate)throw Error('wrong candidate');
 const out=[...steps].reverse().reduce((s,[a,b])=>exact(s,b,a),main);
 if(sha(out)!==base)throw Error('inverse mismatch');return out;
}

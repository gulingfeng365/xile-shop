import test from 'node:test';import assert from 'node:assert/strict';import {services,translate} from '../development/society/world63-pop-multi-service-registry.mjs';import {pilotPanel} from '../development/society/world63-pop-multi-service-panel.mjs';const m=services.media, id='local-scene-action-123';
test('media movement is server-selected, per-role and never permits caller-supplied origin, coordinates, person or arbitrary destination',async()=>{
 for(const r of ['reporter','editor'])for(const a of ['start-commute','advance-commute','check-in','wait-for-shift','service-task']){
  const req={action:a,requestId:id,...(a==='service-task'?{choice:'newsdesk'}:{})},intent=translate(m,r,req);assert.deepEqual(intent,{action:a,requestId:id,...(a==='service-task'?{task:'newsdesk'}:{})});
  for(const extra of [{role:'reporter'},{selection:1},{target:[1,2]},{worldMs:1},{uid:'x'},{revision:0},{choice:'other-room'},{requestId:'bad'}])assert.equal(translate(m,r,{...req,...extra}),null);
  assert.equal(translate(m,'reader',req),null);
 }
 assert.equal(translate(m,'reporter',{action:'listen',requestId:id}),null);assert.equal(translate(m,'editor',{action:'file',choice:'news'}),null);
 const html=await pilotPanel(m).text();assert.match(html,/newsdesk/);assert.match(html,/service-task/);
});

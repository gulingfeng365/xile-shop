import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mountGameDrivingExam} from './city2d-driving-exam.js';
test('native panel only confirms opaque real exam step, keeps original user current scope',async()=>{
 let valid=true,phase=0;const calls=[],waypoints=[],nodes=[],ref='a'.repeat(64);
 const root={isConnected:true,append(e){nodes.push(e)}},document={createElement(tag){return {tag,textContent:'',disabled:false,style:{},setAttribute(){}}}};
 const fetcher=async(url,q)=>{calls.push({url,q});if(q.method==='POST'){assert.deepEqual(JSON.parse(q.body),{actionRef:ref});phase=1;return Response.json({ok:true,checkpoint:0})}return Response.json(phase?{ready:false,progress:{checkpoint:0,checkpointTotal:4},nextPoint:{x:3,y:4,angle:0},action:null}:{ready:true,progress:null,nextPoint:{x:1,y:2,angle:0},action:{kind:'start',actionRef:ref}})};
 const v=mountGameDrivingExam({root,document,fetcher,current:()=>valid,showWaypoint:p=>waypoints.push(p)});assert.ok(v);await v.refresh();
 const buttons=nodes.filter(n=>n.tag==='button');assert.equal(buttons[2].disabled,false);buttons[1].onclick();assert.deepEqual(waypoints,[{x:1,y:2,angle:0}]);
 buttons[2].onclick();await new Promise(r=>setTimeout(r,5));assert.equal(calls.filter(c=>c.q.method==='POST').length,1);assert.equal(buttons[2].disabled,true);
 valid=false;buttons[1].onclick();assert.equal(waypoints.length,1);v.close();assert.equal(buttons[0].disabled,true);
});

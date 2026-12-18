import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const get=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const pocket=get('city2d-pocket.js'),society=get('city2d-society.js'),map=get('city2d.js');
const helpSource=pocket.match(/^ const mapRoleHelp=.*\n(?:[ ]+[^\n]+\n)+?(?= function syncOwnerEquipment)/m)?.[0];
const proofSource=society.match(/^ const mapRoleSetupConfirmed=.*$/m)?.[0];
const acceptedSource=society.match(/^    mapSetupScope=world63OwnerPlay[^\n]+\n     result.visualReturnScope\?\?null:null;/m)?.[0];
assert.ok(helpSource&&proofSource&&acceptedSource);
const roleHelp=Function('box',[
 "const {data,canManage,status,result,visualReturnScope,sessionRejected,world63OwnerPlay}=box;",
 "const res={status},command=null;let mapSetupScope=null;",
 acceptedSource,proofSource,"const roleSetupConfirmed=mapRoleSetupConfirmed;",helpSource,
 "return mapRoleHelp(data,canManage)"
].join('\n'));
const scope='a'.repeat(64);
const others='b'.repeat(64);
const check=(opts)=>roleHelp({
 data:null,canManage:false,status:200,result:{admission:'new-player',readOnly:true,visualReturnScope:scope},
 visualReturnScope:scope,sessionRejected:false,world63OwnerPlay:true,...opts
});
const setup='请在官网账户完成角色建档；此处不会为你创建另一个角色。';
const unknown='暂未核对到当前地图角色。请确认官网登录状态后重试。';

test('only an accepted new-player reply for the current live scope invites setup',()=>{
 assert.equal(check({}),setup);
 assert.equal(check({visualReturnScope:others}),unknown);
 assert.equal(check({result:{admission:'world-not-ready',readOnly:true,visualReturnScope:scope}}),unknown);
 assert.equal(check({result:{admission:'new-player',visualReturnScope:scope}}),unknown);
});
test('unconfirmed, rejected, and failed reads are not missing saves',()=>{
 assert.equal(check({visualReturnScope:null}),unknown);
 assert.equal(check({sessionRejected:true}),unknown);
 assert.equal(check({status:401}),unknown);
 assert.equal(check({status:503}),unknown);
});
test('an existing paused role keeps the original view-only text',()=>{
 assert.equal(check({data:{me:{}}}),'世界暂停，可查看原有装备，暂不能领用、取出或收纳。');
 assert.equal(check({data:{me:{}},canManage:true}),'可以前往单位一楼的物品柜查看可领用物品。');
 assert.match(map,/roleSetupConfirmed:\(\)=>society\?\.mapRoleSetupConfirmed\(\)===true/);
});

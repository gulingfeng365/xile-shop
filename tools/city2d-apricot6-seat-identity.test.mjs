import test from 'node:test';
import assert from 'node:assert/strict';
import {formalRoleReadPath,wireApricot6ColdResume} from '../site/city2d-apricot6-seat-identity.js';
import {apricot6ActiveSeatPath} from '../site/city2d-apricot6-cold-resume.js';

const key='1'.repeat(64),other='2'.repeat(64);
const role={readOnly:true,preview:false,visualReturnScope:'a'.repeat(64),me:{cid:'role-a',generation:1},seatSessionBinding:key};
const route='apricot-north-bus:06';
const seat={ok:true,state:'riding',paused:false,route,vehicleId:route,cycle:7,from:'杏花北苑',to:'杏花北苑西南站',
 vehicle:{x:100,y:200,angle:1,stopped:false},seatSessionBinding:key};
const response=data=>({status:200,redirected:false,json:async()=>data});
function fixture({first=role,after=role,middle=seat}={}){
 const rows=new Map(),orders=[];
 const wire=wireApricot6ColdResume({
  storage:()=>({getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)}),
  canApply:()=>true,
  fetchImpl:async(path,opt)=>{
   orders.push(path);
   assert.deepEqual(opt,{method:'GET',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'X-Xile-Map-Mode':'national-63'}});
   if(path===formalRoleReadPath)return response(orders.length===1?first:after);
   assert.equal(path,apricot6ActiveSeatPath);return response(middle)
  }
 });
 return {wire,rows,orders};
}
test('exact binding matches for role, seat and second role read; no token output or storage',async()=>{
 const t=fixture(),result=await t.wire.check();
 assert.equal(result.attachment.view,'exterior-vehicle-follow');
 assert.deepEqual(t.orders,[formalRoleReadPath,apricot6ActiveSeatPath,formalRoleReadPath]);
 assert.equal(t.wire.rememberConfirmedSeat(result.attachment),true);
 assert.equal(JSON.stringify(result).includes(key),false);
 assert.equal([...t.rows.values()].some(s=>s.includes(key)||s.includes('seatSessionBinding')),false);
 assert.equal((await t.wire.check()).attachment,null);
});
test('old seat response cannot attach after logout/relogin as the exact same role, or change to another life',async()=>{
 for(const after of [{...role,seatSessionBinding:other},{...role,me:{cid:'role-b',generation:1}},{...role,me:{cid:'role-a',generation:2}}]){
  const t=fixture({after});assert.deepEqual(await t.wire.check(),{status:'rejected',attachment:null});
  assert.deepEqual(t.orders,[formalRoleReadPath,apricot6ActiveSeatPath,formalRoleReadPath]);
 }
});
test('interleaved different-session seat is rejected even if the starting and ending role would match',async()=>{
 const t=fixture({middle:{...seat,seatSessionBinding:other}});
 assert.deepEqual(await t.wire.check(),{status:'rejected',attachment:null});
 assert.deepEqual(t.orders,[formalRoleReadPath,apricot6ActiveSeatPath]);
});
test('each missing binding fails closed, requiring all three authoritative responses',async()=>{
 const missingRole={...role,seatSessionBinding:undefined},missingSeat={...seat,seatSessionBinding:undefined};
 for(const arg of [{first:missingRole},{middle:missingSeat},{after:missingRole}]){
  assert.deepEqual(await fixture(arg).wire.check(),{status:'pending',attachment:null});
 }
});
